// Finding speech bubbles and reading them, all on the device.
// To swap in another engine (manga-ocr, for example) replace `recognize`:
// it takes a canvas with black text on white and returns { blocks, confidence },
// where blocks go down to symbols, each with its text and its place on the canvas.

import { findLettering, separator, letterHeight } from './text-finder.js';
import { readLines, readerState } from './line-reader.js';
import { mendEnglish, worthSaying } from './read-fix.js';
import { readingOrder, smallPage } from './order.js';

export const LANGUAGES = {
  ja: { name: 'Japanese', data: 'jpn', vertical: 'jpn_vert', spaces: false, script: /[\u3040-\u30ff\u4e00-\u9fff]/ },
  ko: { name: 'Korean', data: 'kor', spaces: true, script: /[\uac00-\ud7af]/ },
  zh: { name: 'Chinese', data: 'chi_sim', spaces: false, script: /[\u4e00-\u9fff]/ },
  en: { name: 'English', data: 'eng', spaces: true, script: /[A-Za-z]/ },
  // Books only: these are not read from pictures.
  ar: { name: 'Arabic', spaces: true },
  es: { name: 'Spanish', spaces: true },
  fr: { name: 'French', spaces: true },
  pt: { name: 'Portuguese', spaces: true },
  de: { name: 'German', spaces: true },
};

const url = (path) => new URL(path, document.baseURI).href;
const workers = new Map();

function loadWorker(code) {
  if (!workers.has(code)) {
    const made = (async () => {
      const res = await fetch(url(`lang/${code}.json`));
      if (!res.ok) throw new Error('The language data did not load');
      const { base64 } = await res.json();
      const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      return Tesseract.createWorker([{ code, data }], 1, {
        workerPath: url('vendor/worker.min.js'),
        corePath: url('vendor/tesseract-core-simd-lstm.wasm.js'),
        workerBlobURL: false,
        cacheMethod: 'none',
      });
    })();
    made.catch(() => workers.delete(code));
    workers.set(code, made);
  }
  return workers.get(code);
}

async function recognize(canvas, code, vertical, line = false) {
  busy++;
  try {
    const worker = await loadWorker(code);
    await worker.setParameters({ tessedit_pageseg_mode: vertical ? '5' : line ? '7' : '6', preserve_interword_spaces: '0' });
    const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
    return { blocks: data.blocks || [], confidence: data.confidence };
  } finally { busy--; }
}
let busy = 0;
/** Stops the readers of Japanese, Korean and Chinese when they have nothing to do. */
export function rest() {
  if (busy) return;
  for (const made of workers.values()) made.then((w) => w.terminate()).catch(() => {});
  workers.clear();
}

function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

const brightness = (d, i) => (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;

// A bubble is a bright, closed, fairly solid shape with several bits of ink in it.
export function findBubbles(image) {
  const W = Math.min(700, image.width);
  const H = Math.round((image.height * W) / image.width);
  const canvas = canvasOf(W, H);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;
  const light = new Uint8Array(W * H);
  for (let i = 0; i < light.length; i++) light[i] = brightness(px, i * 4) > 222 ? 1 : 0;

  const seen = new Uint8Array(W * H);
  const stack = [];
  const bubbles = [];
  for (let start = 0; start < light.length; start++) {
    if (!light[start] || seen[start]) continue;
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    const members = [];
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop();
      const x = p % W;
      const y = (p - x) / W;
      members.push(p);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0 && light[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack.push(p - 1); }
      if (x < W - 1 && light[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack.push(p + 1); }
      if (y > 0 && light[p - W] && !seen[p - W]) { seen[p - W] = 1; stack.push(p - W); }
      if (y < H - 1 && light[p + W] && !seen[p + W]) { seen[p + W] = 1; stack.push(p + W); }
    }
    const share = members.length / (W * H);
    if (share < 0.003 || share > 0.2 || x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1) continue;

    // Fill the holes, so the mask covers the text as well as the paper.
    const w = x1 - x0 + 3;
    const h = y1 - y0 + 3;
    const cell = new Uint8Array(w * h);
    for (const p of members) {
      const x = p % W;
      cell[((p - x) / W - y0 + 1) * w + (x - x0 + 1)] = 1;
    }
    const outside = [0];
    cell[0] = 2;
    while (outside.length) {
      const p = outside.pop();
      const x = p % w;
      if (x > 0 && !cell[p - 1]) { cell[p - 1] = 2; outside.push(p - 1); }
      if (x < w - 1 && !cell[p + 1]) { cell[p + 1] = 2; outside.push(p + 1); }
      if (p >= w && !cell[p - w]) { cell[p - w] = 2; outside.push(p - w); }
      if (p < w * (h - 1) && !cell[p + w]) { cell[p + w] = 2; outside.push(p + w); }
    }
    let ink = 0;
    let ix0 = w, iy0 = h, ix1 = 0, iy1 = 0;
    let marks = 0;
    for (let p = 0; p < cell.length; p++) {
      if (cell[p]) continue;
      marks++;
      const hole = [p];
      cell[p] = 3;
      while (hole.length) {
        const q = hole.pop();
        ink++;
        const hx = q % w;
        const hy = (q - hx) / w;
        if (hx < ix0) ix0 = hx;
        if (hx > ix1) ix1 = hx;
        if (hy < iy0) iy0 = hy;
        if (hy > iy1) iy1 = hy;
        for (const n of [q - 1, q + 1, q - w, q + w]) if (!cell[n]) { cell[n] = 3; hole.push(n); }
      }
    }
    const solid = (members.length + ink) / (w * h);
    const inkShare = ink / (members.length + ink);
    if (solid < 0.5 || marks < 2 || marks > 400 || inkShare < 0.015 || inkShare > 0.5) continue;
    bubbles.push({ solid, x: x0 / W, y: y0 / H, w: (x1 - x0 + 1) / W, h: (y1 - y0 + 1) / H, mask: { cell, w, h },
      ink: { x: (x0 + ix0 - 1) / W, y: (y0 + iy0 - 1) / H, w: (ix1 - ix0 + 1) / W, h: (iy1 - iy0 + 1) / H } });
  }
  return bubbles;
}

// Cuts one area out, whitens everything outside the bubble, and enlarges small text.
function crop(image, area, more = 1) {
  const sx = area.x * image.width;
  const sy = area.y * image.height;
  const sw = area.w * image.width;
  const sh = area.h * image.height;
  // Letters are read best at about 38 pixels tall.
  const wanted = area.letter ? 38 / (area.letter * image.height) : 1700 / image.width;
  const scale = Math.min(5, Math.max(1, wanted * more), 1900 / Math.max(sw, sh));
  const pad = 24;
  const canvas = canvasOf(sw * scale + pad * 2, sh * scale + pad * 2);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, sx, sy, sw, sh, pad, pad, sw * scale, sh * scale);
  if (area.dark) {
    const shot = ctx.getImageData(pad, pad, Math.round(sw * scale), Math.round(sh * scale));
    for (let i = 0; i < shot.data.length; i += 4) for (let c = 0; c < 3; c++) shot.data[i + c] = 255 - shot.data[i + c];
    ctx.putImageData(shot, pad, pad);
  }
  if (area.mask) {
    const { cell, w, h } = area.mask;
    const shot = ctx.getImageData(pad, pad, Math.round(sw * scale), Math.round(sh * scale));
    for (let y = 0; y < shot.height; y++) {
      const my = 1 + Math.min(h - 3, Math.floor((y / shot.height) * (h - 2)));
      for (let x = 0; x < shot.width; x++) {
        const mx = 1 + Math.min(w - 3, Math.floor((x / shot.width) * (w - 2)));
        const m = my * w + mx;
        // The neighbours are checked too, so no trace of the outline is left.
        if (cell[m] === 2 || cell[m - 1] === 2 || cell[m + 1] === 2 || cell[m - w] === 2 || cell[m + w] === 2) {
          const i = (y * shot.width + x) * 4;
          shot.data[i] = shot.data[i + 1] = shot.data[i + 2] = 255;
        }
      }
    }
    ctx.putImageData(shot, pad, pad);
  }
  ctx.fillStyle = '#fff';
  for (const o of area.hide || []) ctx.fillRect(pad + (o.x * image.width - sx) * scale, pad + (o.y * image.height - sy) * scale, o.w * image.width * scale, o.h * image.height * scale);
  return { canvas, scale, pad, sx, sy };
}

function runs(counts) {
  const out = [];
  let from = -1;
  for (let i = 0; i <= counts.length; i++) {
    if (counts[i] > 0 && from < 0) from = i;
    if (!counts[i] && from >= 0) { out.push({ from, to: i, size: i - from }); from = -1; }
  }
  return out;
}

// Furigana are thin columns beside the real ones, and they confuse the reader.
function dropFurigana(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const px = ctx.getImageData(0, 0, width, height).data;
  const counts = new Uint32Array(width);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (brightness(px, (y * width + x) * 4) < 140) counts[x]++;
  const columns = runs(counts);
  const widest = Math.max(0, ...columns.map((c) => c.size));
  ctx.fillStyle = '#fff';
  columns.forEach((c, i) => {
    const near = (o) => o && o.size > widest * 0.6 && Math.min(Math.abs(o.from - c.to), Math.abs(c.from - o.to)) < widest * 0.4;
    if (c.size > widest * 0.15 && c.size < widest * 0.55 && near(columns[i - 1])) ctx.fillRect(c.from - 1, 0, c.size + 2, height);
  });
}

const union = (a, b) => (a && b ? { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } : a || b);

// Turns what was read into clean text, with a box (or null) for every character of it.
function compose(blocks, lang) {
  let text = '';
  let row = -1;
  const boxes = [];
  const rows = []; // which line each character came from
  const push = (chars, box) => { for (let i = 0; i < chars.length; i++) { boxes.push(box); rows.push(row); } text += chars; };
  const drop = () => { text = text.slice(0, -1); boxes.pop(); rows.pop(); };
  for (const line of blocks.flatMap((b) => b.paragraphs.flatMap((p) => p.lines))) {
    if (lang.spaces && text.endsWith('-')) drop();
    else if (lang.spaces && text) push(' ', null);
    row++;
    line.words.forEach((word, n) => {
      if (lang.spaces && n) push(' ', null);
      for (const { text: raw, bbox } of word.symbols) {
        let c = raw.trim();
        if (!c) continue;
        if (lang.spaces) {
          push(c === '|' ? 'I' : c, bbox);
          continue;
        }
        if (/^[|_~=<>[\]{}\\/]$/.test(c)) continue;
        // Runs of dots are one ellipsis.
        if (/^[.．…・]$/.test(c) && /[.．…・]$/.test(text)) {
          const box = union(boxes.at(-1), bbox);
          drop();
          push('…', box);
          continue;
        }
        // A long-vowel mark can't start a word, so before kanji it is really 一.
        if (/^[\u4e00-\u9fff]/.test(c) && /(^|[^\u3040-\u30ffー])ー$/.test(text)) text = `${text.slice(0, -1)}一`;
        push(c, bbox);
      }
    });
  }
  return { text, boxes, rows };
}

// For vertical text the engine's own positions are wrong, so they are measured:
// columns from the ink, then even steps down each column, as manga is lettered.
function verticalBoxes(canvas, text, rows) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const px = ctx.getImageData(0, 0, width, height).data;
  const dark = (x, y) => brightness(px, (y * width + x) * 4) < 140;
  const counts = new Uint32Array(width);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (dark(x, y)) counts[x]++;
  let columns = runs(counts);
  const widest = Math.max(0, ...columns.map((c) => c.size));
  // A letter can have a gap inside it. Gaps between columns are wider.
  columns = columns.reduce((out, c) => {
    const last = out.at(-1);
    if (last && c.from - last.to < widest * 0.2 && c.to - last.from < widest * 1.3) { last.to = c.to; last.size = last.to - last.from; } else out.push({ ...c });
    return out;
  }, []).filter((c) => c.size > widest * 0.3).reverse();
  for (const c of columns) {
    c.top = height;
    c.bottom = 0;
    for (let y = 0; y < height; y++) for (let x = c.from; x < c.to; x++) if (dark(x, y)) { c.top = Math.min(c.top, y); c.bottom = Math.max(c.bottom, y + 1); break; }
  }
  if (!columns.length) return rows.map(() => null);
  const wide = Math.max(...columns.map((c) => c.size));
  let lengths = Array.from({ length: Math.max(-1, ...rows) + 1 }, (_, n) => rows.filter((r) => r === n).length).filter(Boolean);
  if (lengths.length !== columns.length) {
    // The lines do not match what is on the page, so share the letters out by height.
    const total = columns.reduce((sum, c) => sum + c.bottom - c.top, 0);
    let left = text.length;
    lengths = columns.map((c, i) => {
      const n = i === columns.length - 1 ? left : Math.min(left, Math.round((text.length * (c.bottom - c.top)) / total));
      left -= n;
      return n;
    });
  }
  const steps = columns.map((c, i) => (lengths[i] > 1 ? (c.bottom - c.top) / lengths[i] : 0));
  const step = Math.min(wide * 1.5, Math.max(wide * 0.9, ...steps));
  return columns.flatMap((c, i) => {
    const middle = (c.from + c.to) / 2;
    return Array.from({ length: lengths[i] }, (_, n) => ({ x0: middle - wide / 2, x1: middle + wide / 2, y0: c.top + n * step, y1: c.top + (n + 1) * step }));
  });
}

/** Lays the lines of a bubble side by side, since a short last line is easily missed when they are stacked.
 *  Gives the long line and how to get back: [{ from, to, dx, dy }]. Null when there is one line or it is not clear. */
function unrolled(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const px = ctx.getImageData(0, 0, width, height).data;
  const counts = new Uint32Array(height);
  const lefts = new Int32Array(height).fill(width);
  const rights = new Int32Array(height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (px[(y * width + x) * 4] < 128) { counts[y]++; if (x < lefts[y]) lefts[y] = x; if (x > rights[y]) rights[y] = x; }
  let rows = runs(counts);
  const tall = Math.max(0, ...rows.map((l) => l.size));
  if (tall < 12) return null;
  // Dots and dashes can stand apart from their line.
  rows = rows.reduce((out, l) => {
    const last = out.at(-1);
    if (last && (l.size < tall * 0.45 || last.size < tall * 0.45) && l.from - last.to < tall * 0.4) { last.to = l.to; last.size = last.to - last.from; } else out.push({ ...l });
    return out;
  }, []).filter((l) => l.size > tall * 0.45);
  if (rows.length < 2 || rows.length > 12 || tall > middle(rows.map((l) => l.size)) * 1.7) return null;
  for (const l of rows) { l.left = width; l.right = 0; for (let y = l.from; y < l.to; y++) { l.left = Math.min(l.left, lefts[y]); l.right = Math.max(l.right, rights[y] + 1); } }
  const gap = Math.round(tall * 0.62);
  const pad = 24;
  const long = canvasOf(rows.reduce((sum, l) => sum + l.right - l.left + gap, 0) + pad * 2, tall + pad * 2);
  const out = long.getContext('2d', { willReadFrequently: true });
  out.fillStyle = '#fff';
  out.fillRect(0, 0, long.width, long.height);
  let x = pad;
  const back = rows.map((l) => {
    const y = pad + Math.round((tall - l.size) / 2);
    out.drawImage(canvas, l.left, l.from, l.right - l.left, l.size, x, y, l.right - l.left, l.size);
    const piece = { from: x - gap / 2, to: x + l.right - l.left + gap / 2, dx: l.left - x, dy: l.from - y };
    x += l.right - l.left + gap;
    return piece;
  });
  return { canvas: long, back };
}
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

export async function readArea(image, area, code) {
  const lang = LANGUAGES[code];
  let best = null;
  const attempt = async (cut, data, vertical) => {
    let source = cut.canvas;
    if (vertical) {
      source = canvasOf(cut.canvas.width, cut.canvas.height);
      source.getContext('2d', { willReadFrequently: true }).drawImage(cut.canvas, 0, 0);
      dropFurigana(source);
    }
    const long = !vertical && lang.spaces && unrolled(source);
    const found = await recognize(long ? long.canvas : source, data, vertical, !!long);
    const { text: raw, boxes: given, rows } = compose(found.blocks, lang);
    // A word cut at the end of a line: TREA- SURE.
    const text = long ? raw.replace(/(?<=\p{L}{2})- (?=\p{L}{2})/gu, (cut) => '\u0000'.repeat(cut.length)) : raw;
    if (long) given.forEach((b, i) => { const p = b && long.back.find((q) => b.x0 < q.to); if (p) given[i] = { x0: b.x0 + p.dx, x1: b.x1 + p.dx, y0: b.y0 + p.dy, y1: b.y1 + p.dy }; });
    const boxes = vertical ? verticalBoxes(source, text, rows) : given.filter((_, i) => text[i] !== '\u0000');
    let confidence = lang.script.test(text) ? found.confidence : 0;
    let clean = null;
    if (code === 'en' && confidence) {
      clean = await mendEnglish(text.replaceAll('\u0000', ''));
      // Real words count for more than how sure the reader says it is.
      confidence = confidence * 0.45 + clean.good * 55;
    }
    if (!best || confidence > best.confidence) best = { text: clean?.text ?? text.replaceAll('\u0000', ''), boxes: clean && clean.text !== text.replaceAll('\u0000', '') ? [] : boxes, confidence, cut };
  };
  const first = crop(image, area);
  const letter = area.letter || letterHeight(first.canvas, first.scale, image.height);
  if (lang.vertical) {
    await attempt(first, lang.vertical, true);
    if (best.confidence < 60) await attempt(first, lang.data, false);
  } else {
    // The letters' own height decides how much they are enlarged.
    const cut = area.letter || !letter ? first : crop(image, { ...area, letter });
    await attempt(cut, lang.data, false);
    // Scenery reads as nonsense at any size, so only what is nearly words gets another look.
    if (best.confidence < 84 && best.confidence > 30) await attempt(crop(image, { ...area, letter }, 1.45), lang.data, false);
    if (best.confidence < 72 && best.confidence > 40) await attempt(crop(image, { ...area, letter }, 0.72), lang.data, false);
  }
  const { scale, pad, sx, sy } = best.cut;
  // From the enlarged cut-out back to shares of the page.
  const back = (b) => b && [(b.x0 - pad) / scale + sx, (b.y0 - pad) / scale + sy, (b.x1 - b.x0) / scale, (b.y1 - b.y0) / scale]
    .map((v, i) => Number((v / (i % 2 ? image.height : image.width)).toFixed(5)));
  return { text: best.text, confidence: best.confidence, letter, boxes: best.boxes.map(back) };
}

// Below this it is usually a face or scenery, not writing.
const MIN_CONFIDENCE = 62;
const MIN_LOOSE = 72;
// A line or two in the drawing can look like letters. Two of them alone have to be something people say.
const says = (text) => { const letters = text.replace(/[^\p{L}]/gu, ''); return letters.length > 2 || /^(no|oh|ah|ow|oi|ha|he|hi|eh|uh|um|hm|go|ok|me|my|we|us|so|yo)$/i.test(letters); };

// Reads a whole page. `onStep(done, total)` reports real progress.
export async function readPage(image, code, rtl, onStep, title = '', names = null) {
  const found = await bubblesOf(image, code, rtl, onStep, title, names);
  const { bubbles: sorted, sure } = readingOrder(found, smallPage(image), rtl);
  // Every bubble has a name of its own, so that what is said in it always finds the way back.
  sorted.forEach((b, i) => { b.id = `b${i + 1}`; });
  sorted.sure = sure;
  return sorted;
}
async function bubblesOf(image, code, rtl, onStep, title, names) {
  if (code === 'en') try { const found = await readLines(image, rtl, title, names); readerState.quick = true; return found; } catch (error) { console.warn('Line reader', error); Object.assign(readerState, { quick: false, why: String(error?.message || error).slice(0, 120) }); } // the older reader below still works
  let areas = findBubbles(image);
  if (LANGUAGES[code].spaces) areas = areas.flatMap(separator(image));
  const found = [];
  const keep = (area, { text, boxes, confidence, letter }) => found.push({ x: area.x, y: area.y, w: area.w, h: area.h, ink: area.ink, text, boxes, confidence, letter, ...(area.loose && { loose: true }), ...(area.dark && { dark: true }), ...((area.solid > 0.86 || area.part) && { square: true }) });
  onStep(0, areas.length);
  for (const [i, area] of areas.entries()) {
    const read = await readArea(image, area.read ? { ...area.read, letter: area.letter, hide: area.hide } : area, code);
    if (read.text && read.confidence >= MIN_CONFIDENCE) keep(area, read);
    onStep(i + 1, areas.length);
  }
  // Then whatever is lettered outside a closed bubble. It has to look more like words to count.
  if (LANGUAGES[code].spaces) for (const area of findLettering(image, found).slice(0, 40)) {
    const read = await readArea(image, { ...area.ink, letter: area.letter, dark: area.dark }, code);
    if (read.text && read.confidence >= MIN_LOOSE && says(read.text)) keep(area, read);
  }
  return code === 'en' ? worthSaying(found, title) : found;
}

export function splitWords(text, code) {
  if (typeof Intl.Segmenter !== 'function') {
    return LANGUAGES[code]?.spaces !== false ? text.split(/(\s+)/).filter(Boolean) : [...text];
  }
  return [...new Intl.Segmenter(code, { granularity: 'word' }).segment(text)].map((s) => s.segment);
}

export const isWord = (part) => /[\p{L}\p{N}]/u.test(part);
