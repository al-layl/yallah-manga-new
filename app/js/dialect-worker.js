// Spoken Arabic, on the device: turns English lines into a dialect with a small model
// (guymorlan/English2Dialect, MIT, shrunk for phones), run by ONNX Runtime.
import * as ort from '../vendor/ort.wasm.min.mjs';
import { askApp, packed, unpacker } from './native.js';

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('../vendor/', import.meta.url).href;

const END = 0;
const UNKNOWN = 1;
const PAD = 2;
const LAYERS = 6;
const LONGEST = 96;
let encoder;
let decoder;
let pieces; // piece -> [id, score]
let shown; // id -> piece
let longest = 0;
let app = ''; // the key to the iPhone app's own engine, when there is one

async function start({ encoder: e, decoder: d, vocab }, engine, native) {
  app = native || '';
  self.yallaModule = engine;
  self.yallaMegabytes = 512;
  const { source, target } = JSON.parse(new TextDecoder().decode(vocab));
  pieces = new Map(source.map(([piece, score], id) => [piece, [id, score]]).slice(3));
  longest = Math.max(...source.map(([piece]) => piece.length));
  shown = target;
  if (app) { await Promise.all([askApp('open/encoder', null, app), askApp('open/decoder', null, app)]); return; }
  const options = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
  encoder = await ort.InferenceSession.create(new Uint8Array(e), options);
  decoder = await ort.InferenceSession.create(new Uint8Array(d), options);
}

/** Cuts text into the pieces the model knows, choosing the likeliest cut. */
function cut(text) {
  const line = `▁${text.normalize('NFKC').trim().replace(/\s+/g, '▁')}`;
  const best = Array(line.length + 1).fill(null);
  best[0] = { score: 0 };
  for (let i = 0; i < line.length; i++) {
    if (!best[i]) continue;
    for (let n = 1; n <= Math.min(longest, line.length - i); n++) {
      const found = pieces.get(line.slice(i, i + n));
      if (!found && n > 1) continue;
      const score = best[i].score + (found ? found[1] : -30);
      if (!best[i + n] || score > best[i + n].score) best[i + n] = { score, from: i, id: found ? found[0] : UNKNOWN };
    }
  }
  const ids = [];
  for (let at = line.length; at > 0; at = best[at].from) ids.unshift(best[at].id);
  return ids.slice(0, 200);
}

const whole = (values, dims) => new ort.Tensor('int64', BigInt64Array.from(values, BigInt), dims);

const clean = (row) => row.map((id) => (id === UNKNOWN ? '' : shown[id])).join('').replaceAll('▁', ' ').replace(/\s+([.،؟!…])/g, '$1').trim();
const BEAMS = 4;

/** Follows the likeliest few wordings at once and gives them best first: [{ text, score }]. */
async function run(line) {
  const ids = [...cut(line), END];
  const width = ids.length;
  const { last_hidden_state: one } = await encoder.run({ input_ids: whole(ids, [1, width]), attention_mask: whole(ids.map(() => 1), [1, width]) });
  const many = new Float32Array(one.data.length * BEAMS);
  for (let b = 0; b < BEAMS; b++) many.set(one.data, b * one.data.length);
  const seen = new ort.Tensor('float32', many, [BEAMS, width, one.dims[2]]);
  const mask = whole(Array(BEAMS * width).fill(1), [BEAMS, width]);
  const past = {};
  for (let i = 0; i < LAYERS; i++) for (const side of ['decoder', 'encoder']) for (const part of ['key', 'value'])
    past[`past_key_values.${i}.${side}.${part}`] = new ort.Tensor('float32', new Float32Array(BEAMS * 8 * 64), [BEAMS, 8, 1, 64]);
  let beams = Array.from({ length: BEAMS }, (_, i) => ({ row: [], sum: i ? -Infinity : 0, last: PAD }));
  const done = [];
  const longestOut = Math.min(LONGEST, width * 3 + 8);
  for (let step = 0; step < longestOut; step++) {
    const answer = await decoder.run({ input_ids: whole(beams.map((b) => b.last), [BEAMS, 1]), encoder_attention_mask: mask, encoder_hidden_states: seen, use_cache_branch: new ort.Tensor('bool', [step > 0], [1]), ...past });
    const { data, dims } = answer.logits;
    const size = dims[2];
    const next = [];
    beams.forEach((beam, b) => {
      if (beam.sum === -Infinity) return;
      const at = b * size;
      let top = -Infinity;
      for (let id = 0; id < size; id++) if (data[at + id] > top) top = data[at + id];
      let total = 0;
      for (let id = 0; id < size; id++) total += Math.exp(data[at + id] - top);
      const less = top + Math.log(total);
      const best = []; // the few best pieces to go on with
      for (let id = 0; id < size; id++) {
        if (id === PAD) continue;
        const v = data[at + id];
        if (best.length < BEAMS + 1) { best.push([v, id]); best.sort((x, y) => y[0] - x[0]); } else if (v > best[BEAMS][0]) { best[BEAMS] = [v, id]; best.sort((x, y) => y[0] - x[0]); }
      }
      for (const [v, id] of best) next.push({ from: b, id, sum: beam.sum + v - less });
    });
    next.sort((x, y) => y.sum - x.sum);
    const going = [];
    for (const n of next) {
      if (n.id === END) { if (going.length < BEAMS) done.push({ row: beams[n.from].row, score: n.sum / (step + 1) }); } else if (going.length < BEAMS) going.push({ from: n.from, row: [...beams[n.from].row, n.id], sum: n.sum, last: n.id });
      if (going.length === BEAMS) break;
    }
    if (done.length >= BEAMS || !going.length) break;
    while (going.length < BEAMS) going.push({ ...going[0], sum: -Infinity });
    const order = going.map((g) => g.from);
    for (let i = 0; i < LAYERS; i++) for (const side of step ? ['decoder'] : ['decoder', 'encoder']) for (const part of ['key', 'value']) {
      const now = answer[`present.${i}.${side}.${part}`];
      const name = `past_key_values.${i}.${side}.${part}`;
      if (side === 'encoder' || order.every((from, b) => from === b)) { past[name] = now; continue; }
      const each = now.data.length / BEAMS;
      const moved = new Float32Array(now.data.length);
      order.forEach((from, b) => moved.set(now.data.subarray(from * each, (from + 1) * each), b * each));
      past[name] = new ort.Tensor('float32', moved, now.dims);
    }
    beams = going;
  }
  if (!done.length) done.push(...beams.filter((b) => b.sum > -Infinity).map((b) => ({ row: b.row, score: b.sum / b.row.length })));
  return done.sort((a, b) => b.score - a.score).map(({ row, score }) => ({ text: clean(row), score })).filter((d) => d.text);
}

/** The same, all lines at once, by the iPhone app itself. */
async function runInApp(lines) {
  const given = unpacker(await askApp('say', packed([lines.length, ...lines.flatMap((line) => { const ids = [...cut(line), END]; return [ids.length, Int32Array.from(ids)]; })]), app));
  return lines.map(() => Array.from({ length: given.whole() }, () => { const score = given.part(); return { score, text: clean([...given.wholes(given.whole())]) }; }).filter((d) => d.text));
}

self.onmessage = async ({ data: { id, type, ...rest } }) => {
  try {
    let result = null;
    if (type === 'start') await start(rest.files, rest.engine, rest.native);
    if (type === 'translate') {
      result = app ? await runInApp(rest.lines) : [];
      if (!app) for (const line of rest.lines) result.push(await run(line));
    }
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: String(error?.message || error) });
  }
};
