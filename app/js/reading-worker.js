// Finds lines of lettering on a page and reads them, on the device.
// The models are PP-OCRv6 tiny (finding) and small (reading) by PaddlePaddle, Apache 2.0, cut down for phones.
import * as ort from '../vendor/ort.wasm.min.mjs';
import { askApp, packed, unpacker } from './native.js';

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('../vendor/', import.meta.url).href;
const options = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
let finder;
let reader;
let letters;
let app = ''; // the key to the iPhone app's own engine, when there is one

async function start({ find, read, letters: given, engine, megabytes, native }) {
  letters = given;
  if (native) { app = native; await Promise.all([askApp('open/find', null, app), askApp('open/read', null, app)]); return 0; }
  self.yallaModule = engine;
  self.yallaMegabytes = megabytes;
  if (find) finder = await ort.InferenceSession.create(new Uint8Array(find), options);
  reader = await ort.InferenceSession.create(new Uint8Array(read), options);
  return self.yallaGiven;
}

const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];

/** Where lines of lettering are: [{ x0, y0, x1, y1, score }] in the picture's own pixels. Sides are multiples of 32. */
async function mapOf({ px, w, h }) {
  if (app) return new Float32Array(await askApp('find', packed([w, h, px]), app));
  const data = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) data[c * w * h + i] = (px[i * 4 + 2 - c] / 255 - MEAN[c]) / SPREAD[c];
  const out = await finder.run({ [finder.inputNames[0]]: new ort.Tensor('float32', data, [1, 3, h, w]) });
  return out[finder.outputNames[0]].data;
}
async function find({ px, w, h }) {
  const map = await mapOf({ px, w, h });
  const seen = new Uint8Array(w * h);
  const stack = [];
  const boxes = [];
  for (let s = 0; s < map.length; s++) {
    if (seen[s] || map[s] <= 0.2) continue;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0, sum = 0;
    seen[s] = 1; stack.push(s);
    while (stack.length) {
      const p = stack.pop();
      const x = p % w;
      const y = (p - x) / w;
      n++; sum += map[p];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < map.length && !seen[q] && map[q] > 0.2) { seen[q] = 1; stack.push(q); }
    }
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    if (Math.min(bw, bh) < 3 || sum / n < 0.4) continue;
    // The model marks the middle of a line, so the box grows back to its letters.
    const grow = (bw * bh * 1.4) / (2 * (bw + bh));
    boxes.push({ x0: Math.max(0, x0 - grow), y0: Math.max(0, y0 - grow), x1: Math.min(w, x1 + 1 + grow), y1: Math.min(h, y1 + 1 + grow), score: sum / n });
  }
  return boxes;
}

const TALL = 48;
/** Reads strips 48 pixels tall: [{ letters: [{ c, p, at, else: [[c, p]] }], score }]. `at` runs from 0 to 1 along the strip. */
async function read({ strips }) {
  const result = [];
  const given = app && unpacker(await askApp('read', packed([strips.length, ...strips.flatMap(({ px, w }) => [w, px])]), app));
  const answer = async ({ px, w }) => {
    if (app) { const dims = [1, given.whole(), given.whole()]; return { dims, data: given.floats(dims[1] * dims[2]) }; }
    const data = new Float32Array(w * TALL * 3);
    for (let i = 0; i < w * TALL; i++) for (let c = 0; c < 3; c++) data[c * w * TALL + i] = px[i * 4 + 2 - c] / 127.5 - 1;
    return (await reader.run({ [reader.inputNames[0]]: new ort.Tensor('float32', data, [1, 3, TALL, w]) }))[reader.outputNames[0]];
  };
  for (const strip of strips) {
    const out = await answer(strip);
    const [, steps, size] = out.dims;
    const line = [];
    let last = 0;
    for (let t = 0; t < steps; t++) {
      let best = 0;
      const row = t * size;
      for (let k = 1; k < size; k++) if (out.data[row + k] > out.data[row + best]) best = k;
      const p = out.data[row + best];
      if (best && best !== last) {
        const others = [];
        for (let k = 0; k < size; k++) if (k !== best && out.data[row + k] > 0.004) others.push([letters[k], out.data[row + k]]);
        line.push({ c: letters[best], p, at: (t + 0.5) / steps, to: (t + 1) / steps, else: others.sort((a, b) => b[1] - a[1]).slice(0, 4) });
      } else if (best) line.at(-1).to = (t + 1) / steps;
      last = best;
    }
    result.push({ letters: line, score: line.length ? line.reduce((n, l) => n + l.p, 0) / line.length : 0 });
  }
  return result;
}

let turn = Promise.resolve(); // one at a time
self.onmessage = ({ data: { id, type, ...rest } }) => {
  turn = turn.then(async () => {
    try { self.postMessage({ id, result: await { start, find, read }[type](rest) }); } catch (error) { self.postMessage({ id, error: String(error?.message || error) }); }
  });
};
