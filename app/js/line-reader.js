// Reads a comic page line by line: finds every line of lettering, reads it, and puts the lines of one bubble together.
import { appEngine, engineFailed } from './native.js';
import { keptFiles, engineFor, isPhone } from './kept-files.js';
import { findBubbles } from './ocr.js';
import { roomFor } from './text-finder.js';
import { loadCommon, loadSpelling, isEffect, isKnown, mendEnglish, worthSaying } from './read-fix.js';

const url = (path) => new URL(path, document.baseURI).href;
let team = []; // two workers where there are cores to spare, so a page takes half as long
let calls = new Map();
let count = 0;
function stop(error) {
  for (const w of team) w.terminate();
  team = [];
  calls.forEach(({ reject }) => reject(error));
  calls = new Map();
}
/** Stops the reader when it has nothing to do. The next page starts it again. */
export function rest() { if (calls.size || !team.length) return; ready = null; stop(); }
// A phone can end a worker without a word. When one stays silent this long, it is started again.
const PATIENCE = { start: 60000, find: 40000, read: 60000 };
const call = (type, data, transfer = [], who = 0) => new Promise((resolve, reject) => {
  const id = ++count;
  const timer = setTimeout(() => { ready = null; stop(new Error(`The text reader went silent (${type})`)); }, PATIENCE[type]);
  const over = (done) => (value) => { clearTimeout(timer); done(value); };
  calls.set(id, { resolve: over(resolve), reject: over(reject) });
  team[who].postMessage({ id, type, ...data }, transfer);
});
/** How the last page was read, for the options: { quick, why, memory }. */
export const readerState = { quick: true, why: '', memory: 0 };
let ready = null;
let news = () => {};
/** Starts the reader before it is needed. `onProgress(mb, total)` runs while its files download. */
export function prepare(onProgress = null) {
  if (onProgress) news = onProgress;
  ready ||= (async () => {
    const native = appEngine();
    const [{ find, read }, letters, engine] = native ? [{}, await fetch(url('models/reading/latin.json')).then((r) => r.json())] : await Promise.all([keptFiles(['find', 'read', 'engine'], (mb, total) => news(mb, total)), fetch(url('models/reading/latin.json')).then((r) => r.json()), engineFor()]);
    const hire = () => {
      const worker = new Worker(url('js/reading-worker.js'), { type: 'module' });
      worker.onmessage = ({ data: { id, result, error } }) => { const w = calls.get(id); calls.delete(id); error ? w?.reject(new Error(error)) : w?.resolve(result); };
      worker.onerror = (event) => { ready = null; stop(new Error(event.message || 'The text reader stopped')); };
      return worker;
    };
    team = [hire()];
    if (native) {
      try { readerState.memory = await call('start', { letters, native }); return; } catch (error) { engineFailed(error); team[0]?.terminate(); team = []; ready = null; return prepare(); }
    }
    const helped = !isPhone() && navigator.hardwareConcurrency > 3;
    // The files move to the worker, so a phone does not hold them twice.
    readerState.memory = await call('start', { find, read, letters, engine, megabytes: 384 }, helped ? [find] : [find, read]);
    // A helper, where there is room for one. The page can be read without it.
    if (helped) {
      const helper = hire();
      team.push(helper);
      try { await call('start', { find: null, read, letters, engine, megabytes: 256 }, [], 1); } catch (error) { console.warn('Reading with one worker', error); if (!team.length) throw error; helper.terminate(); team = team.filter((w) => w !== helper); }
    }
  })().catch((error) => { ready = null; stop(error); throw error; });
  return ready;
}
async function readStrips(strips) {
  // The longest first, each to whoever has less to do.
  const piles = team.map(() => ({ work: 0, list: [] }));
  strips.map((s, i) => [s, i]).sort((a, b) => b[0].w - a[0].w).forEach(([s, i]) => { const pile = piles.reduce((a, b) => (b.work < a.work ? b : a)); pile.work += s.w + 90; pile.list.push([s, i]); });
  const out = [];
  await Promise.all(piles.map(async ({ list }, who) => { if (list.length) (await call('read', { strips: list.map(([s]) => s) }, list.map(([s]) => s.px.buffer), who)).forEach((result, k) => { out[list[k][1]] = result; }); }));
  return out;
}

const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const penOf = (c) => { const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return x; };
const TALL = 48;

/** The rows of ink in a cut-out: [{ from, to, left, right }], and whether it is white on black. */
function rowsIn(canvas) {
  const { width: w, height: h } = canvas;
  const px = penOf(canvas).getImageData(0, 0, w, h).data;
  let bright = 0;
  for (let i = 0; i < w * h; i++) bright += px[i * 4 + 1];
  const dark = bright / (w * h) < 110;
  const ink = (x, y) => (px[(y * w + x) * 4 + 1] < 128) !== dark;
  const rows = [];
  let row = null;
  for (let y = 0; y <= h; y++) {
    let left = w, right = -1;
    if (y < h) for (let x = 0; x < w; x++) if (ink(x, y)) { if (x < left) left = x; if (x > right) right = x; }
    if (right >= 0) { row ||= { from: y, to: y, left: w, right: 0 }; row.to = y + 1; row.left = Math.min(row.left, left); row.right = Math.max(row.right, right + 1); } else if (row) { rows.push(row); row = null; }
  }
  return { rows, dark };
}

const cutOut = (image, b) => { const c = canvasOf(b.x1 - b.x0, b.y1 - b.y0); const x = penOf(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(image, b.x0, b.y0, c.width, c.height, 0, 0, c.width, c.height); return c; };

/** Letters stacked one under another are laid side by side, the way the reader knows them. */
function unstacked(canvas, { rows, dark }) {
  const tall = Math.max(...rows.map((r) => r.to - r.from));
  const gap = Math.max(2, Math.round(tall / 5));
  const pad = Math.round(tall / 3);
  const out = canvasOf(rows.reduce((n, r) => n + r.right - r.left + gap, 0) + pad * 2, tall + pad);
  const x = penOf(out);
  x.fillStyle = dark ? '#000' : '#fff';
  x.fillRect(0, 0, out.width, out.height);
  let at = pad;
  const back = rows.map((r) => { x.drawImage(canvas, r.left, r.from, r.right - r.left, r.to - r.from, at, pad / 2 + (tall - (r.to - r.from)) / 2, r.right - r.left, r.to - r.from); const place = { from: at, to: at + r.right - r.left, row: r }; at = place.to + gap; return place; });
  return { canvas: out, back };
}

/** A line set level and cut close to its letters, which a loose or slanted box leaves too small to read. Null when it was like that already. */
function levelled(canvas) {
  const { width: w, height: h } = canvas;
  const px = penOf(canvas).getImageData(0, 0, w, h).data;
  const dots = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 1] < 110) dots.push([x, y]);
  // Ink that fills half of the cut-out is a drawing.
  if (dots.length < 20 || dots.length > w * h * 0.5) return null;
  let best = { sharp: 0, k: 0 };
  let flat = null;
  for (let k = -0.24; k <= 0.241; k += 0.02) {
    const rows = new Uint32Array(h * 2);
    for (const [x, y] of dots) { const at = Math.round(y - (x - w / 2) * k + h / 2); if (at >= 0 && at < h * 2) rows[at]++; }
    let sharp = 0;
    for (const n of rows) sharp += n * n;
    if (Math.abs(k) < 0.01) flat = { sharp, k: 0, rows };
    if (sharp > best.sharp) best = { sharp, k, rows };
  }
  if (Math.abs(best.k) < 0.03 || best.sharp < flat.sharp * 1.08) best = flat;
  // The tallest band of rows with ink in them is the line. What strays in from above and below is left out.
  const some = Math.max(...best.rows) * 0.06;
  let band = [0, 0];
  let from = -1;
  best.rows.forEach((n, y) => { if (n > some && from < 0) from = y; if ((n <= some || y === best.rows.length - 1) && from >= 0) { if (y - from > band[1] - band[0]) band = [from, y]; from = -1; } });
  const tall = band[1] - band[0];
  if (tall < 6 || !best.k && tall > h * 0.72) return null;
  const pad = Math.round(tall * 0.18);
  const out = canvasOf(w, tall + pad * 2);
  const x = penOf(out);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, out.width, out.height);
  x.setTransform(1, -best.k, 0, 1, 0, (w / 2) * best.k + h / 2 - band[0] + pad);
  x.drawImage(canvas, 0, 0);
  return out;
}
const middleOf = (list) => { const s = [...list].sort((a, b) => a - b); return s[s.length >> 1] || 0; };
/** How much two short words look alike, from 0 to 1. */
function alike(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let last = row[0]; row[0] = i; for (let j = 1; j <= b.length; j++) { const keep = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1)); last = keep; } }
  return 1 - row[b.length] / Math.max(a.length, b.length);
}
/** One row of letters standing free in a cut-out, about `tall` high and nearest to the line it was looked for from. */
function loneRow(canvas, tall, up) {
  const { width: w, height: h } = canvas;
  const px = penOf(canvas).getImageData(0, 0, w, h).data;
  const seen = new Uint8Array(w * h);
  const marks = [];
  let light = 0;
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 1] > 200) light++;
  if (light < w * h * 0.6) return null;
  const stack = [];
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || px[s * 4 + 1] > 128) continue;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    seen[s] = 1; stack.push(s);
    while (stack.length) {
      const p = stack.pop(); const x = p % w; const y = (p - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const q = ny * w + nx; if (!seen[q] && px[q * 4 + 1] <= 128) { seen[q] = 1; stack.push(q); } }
    }
    const mh = y1 - y0 + 1;
    if (x0 <= 0 || x1 >= w - 1 || y0 <= 0 || y1 >= h - 1 || mh < tall * 0.62 || mh > tall * 1.5 || x1 - x0 > tall * 1.6) continue;
    marks.push({ x0, y0, x1: x1 + 1, y1: y1 + 1 });
  }
  if (!marks.length || marks.length > 14) return null;
  const first = marks.reduce((a, b) => (up ? b.y1 > a.y1 : b.y0 < a.y0) ? b : a);
  const row = marks.filter((m) => over(m.y0, m.y1, first.y0, first.y1) > tall * 0.4);
  return { x0: Math.min(...row.map((m) => m.x0)), x1: Math.max(...row.map((m) => m.x1)), y0: Math.min(...row.map((m) => m.y0)), y1: Math.max(...row.map((m) => m.y1)) };
}
/** Two to six dots side by side in a cut-out, and nothing else of their size: { y0, y1 }, or null. */
function dotsIn(canvas, tall) {
  const { width: w, height: h } = canvas;
  if (w < 6 || h < 4) return null;
  const px = penOf(canvas).getImageData(0, 0, w, h).data;
  const seen = new Uint8Array(w * h);
  const marks = [];
  const stack = [];
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || px[s * 4 + 1] > 140) continue;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    seen[s] = 1; stack.push(s);
    while (stack.length) {
      const p = stack.pop(); const x = p % w; const y = (p - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && !seen[q] && px[q * 4 + 1] <= 140) { seen[q] = 1; stack.push(q); }
    }
    const size = Math.max(x1 - x0, y1 - y0) + 1;
    if (x0 > 0 && x1 < w - 1 && y0 > 0 && y1 < h - 1 && size <= tall * 0.3 && size >= tall * 0.06) marks.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, size });
  }
  const row = marks.filter((m) => marks.every((o) => Math.abs(o.y - m.y) < tall * 0.12)).sort((a, b) => a.x - b.x);
  if (row.length < 2 || row.length > 6 || row.length !== marks.length || row.at(-1).x - row[0].x > tall * 2.2) return null;
  return { y0: row[0].y - row[0].size, y1: row[0].y + row[0].size };
}
const over = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);

/** The words of a line put right with what else each letter could have been. */
function spell(words, line) {
  const out = [];
  let word = [];
  const close = () => { if (word.length) out.push(...fix(words, word)); word = []; };
  for (const l of line) { if (l.c === ' ') { close(); out.push(l); } else word.push(l); }
  close();
  return out;
}
const textOf = (list) => list.map((l) => l.c).join('');
const core = (text) => text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
// Thin strokes that are easily one letter instead of two.
const SHORT = /^(i|a|is|it|in|on|no|so|to|we|he|me|my|be|do|go|if|of|or|at|an|as|up|us|by|am|oh|ah|hi|ok|uh|um|eh|ow|ha|ya|mr|dr|ma|pa|yo|oi|hm|huh|i'm|i'd|la|le)$/i;
const known = (words, w) => (w.length < 3 ? SHORT.test(w) : isKnown(words, w));
const SPLITS = [['LI', 'U'], ['UI', 'U'], ['IU', 'U'], ['II', 'U'], ['LU', 'U'], ['UU', 'U'], ['VV', 'W'], ['RN', 'M'], ['IN', 'M'], ['IVI', 'M']];
function fix(words, word) {
  const now = core(textOf(word));
  if (!now || known(words, now) || (/^\d+$/.test(now) && now.length > 1 && now !== '15')) return word;
  let best = null;
  const consider = (list, cost) => { const c = core(textOf(list)); if (c.length && known(words, c) && (!best || cost > best.cost)) best = { list, cost }; };
  const options = word.map((l) => l.else.filter(([c, p]) => c && c !== ' ' && p > 0.004));
  word.forEach((l, i) => {
    for (const [c, p] of options[i]) {
      const one = word.map((o, k) => (k === i ? { ...o, c } : o));
      consider(one, Math.log(p / l.p));
      word.forEach((m, j) => { if (j > i) for (const [d, q] of options[j]) consider(one.map((o, k) => (k === j ? { ...o, c: d } : o)), Math.log(p / l.p) + Math.log(q / m.p)); });
    }
  });
  const text = textOf(word);
  for (const [from, to] of SPLITS) for (let at = text.indexOf(from); at >= 0; at = text.indexOf(from, at + 1)) if (text.length === word.length) consider([...word.slice(0, at), { ...word[at], c: to, to: word[at + from.length - 1].to }, ...word.slice(at + from.length)], -4);
  return best && best.cost > -7 ? best.list : word;
}

/** FORGIVEME, lettered downwards, has lost its spaces. */
function spaced(words, spelling, all) {
  for (let i = 0; i < all.length;) {
    let end = i;
    while (end < all.length && /\p{L}|'/u.test(all[end].c)) end++;
    const run = textOf(all.slice(i, end));
    if (run.length > 2 && !isKnown(spelling, run) && !/^['’]|['’]$/.test(run)) {
      const best = [{ n: 0 }];
      for (let e = 1; e <= run.length; e++) for (let s = Math.max(0, e - 14); s < e; s++) {
        const w = run.slice(s, e);
        if (!best[s] || !(w.length > 1 ? words.has(w.toLowerCase()) : /^[AI]$/.test(w))) continue;
        const n = best[s].n + 1 + (w.length < 3 ? 0.6 : 0);
        if (!best[e] || n < best[e].n) best[e] = { n, s };
      }
      if (best[run.length] && best[run.length].n <= Math.max(2, run.length / 2.4)) for (let e = run.length; e > 0; e = best[e].s) if (best[e].s) { all.splice(i + best[e].s, 0, { c: ' ', box: null }); end++; }
    }
    i = end + 1;
  }
}

/** Reads a page. Gives bubbles the way readPage does. */
export async function readLines(image, rtl, title = '', names = null, debug = null) {
  await prepare();
  const common = await loadCommon();
  const words = new Set([...await loadSpelling(), ...(names?.keys() || [])]);
  const W = image.width;
  const H = image.height;
  const areas = findBubbles(image);
  const inside = (area, x, y) => {
    const px = (x / W - area.x) / area.w, py = (y / H - area.y) / area.h;
    if (px < 0 || py < 0 || px >= 1 || py >= 1) return false;
    const { cell, w, h } = area.mask;
    return cell[(1 + Math.min(h - 3, Math.floor(py * (h - 2)))) * w + 1 + Math.min(w - 3, Math.floor(px * (w - 2)))] !== 2;
  };
  // Long strips are looked at piece by piece.
  const part = Math.min(H, Math.round(W * 1.7));
  let lines = [];
  for (let top = 0; top < H; top += Math.round(part * 0.88)) {
    const tall = Math.min(part, H - top);
    if (top && tall < part * 0.12) break;
    const r = Math.min(3, 1280 / Math.max(W, tall));
    const w = Math.max(32, Math.round((W * r) / 32) * 32);
    const h = Math.max(32, Math.round((tall * r) / 32) * 32);
    const shot = canvasOf(w, h);
    const x = penOf(shot);
    x.fillStyle = '#fff';
    x.fillRect(0, 0, w, h);
    x.drawImage(image, 0, top, W, tall, 0, 0, w, h);
    const px = x.getImageData(0, 0, w, h).data;
    for (const b of await call('find', { px, w, h }, [px.buffer])) {
      const line = { x0: (b.x0 * W) / w, x1: (b.x1 * W) / w, y0: top + (b.y0 * tall) / h, y1: top + (b.y1 * tall) / h };
      // The same line, seen in two pieces of the strip, counts once.
      const twin = top && lines.find((l) => over(l.y0, l.y1, line.y0, line.y1) > 0.5 * Math.min(l.y1 - l.y0, line.y1 - line.y0) && over(l.x0, l.x1, line.x0, line.x1) > 0.5 * Math.min(l.x1 - l.x0, line.x1 - line.x0));
      if (twin) { if (line.y1 - line.y0 > twin.y1 - twin.y0) Object.assign(twin, line); } else lines.push(line);
    }
    if (top + tall >= H) break;
  }
  // A bubble with something in it where nothing was found is looked at again, larger.
  for (const a of areas) {
    if (lines.some((l) => inside(a, (l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2)) || a.w * W < 24 || a.h * H < 24 || a.ink.w * W < 14) continue;
    const [bw, bh] = [a.w * W, a.h * H];
    const r = Math.min(4, 416 / Math.max(bw, bh));
    const w = Math.max(64, Math.round((bw * r) / 32) * 32);
    const h = Math.max(64, Math.round((bh * r) / 32) * 32);
    const shot = canvasOf(w, h);
    const x = penOf(shot);
    x.drawImage(image, a.x * W, a.y * H, bw, bh, 0, 0, w, h);
    const px = x.getImageData(0, 0, w, h).data;
    for (const b of await call('find', { px, w, h }, [px.buffer])) if (b.y1 - b.y0 < h * 0.7) lines.push({ x0: a.x * W + (b.x0 * bw) / w, x1: a.x * W + (b.x1 * bw) / w, y0: a.y * H + (b.y0 * bh) / h, y1: a.y * H + (b.y1 * bh) / h, again: true });
  }
  const flat = lines.filter((l) => l.x1 - l.x0 > (l.y1 - l.y0) * 1.5);
  const usual = middleOf((flat.length > 3 ? flat : lines).map((l) => l.y1 - l.y0));
  for (const l of lines) l.home = areas.findIndex((a) => inside(a, (l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2));

  // Several lines caught in one box are taken apart; letters under each other are one word.
  lines = lines.flatMap((l) => {
    const w = l.x1 - l.x0;
    const h = l.y1 - l.y0;
    if (w > W * 0.8 || h > H * 0.6 || (w * h) / (W * H) > 0.06) return [];
    if (h < usual * 1.7 && h < w * 1.9) return [l];
    const cut = cutOut(image, l);
    const found = rowsIn(cut);
    const big = Math.max(0, ...found.rows.map((r) => r.to - r.from));
    const rows = found.rows.reduce((out, r) => { const last = out.at(-1); if (last && r.from - last.to < 2 && r.to - r.from < big * 0.3) { last.to = r.to; last.left = Math.min(last.left, r.left); last.right = Math.max(last.right, r.right); } else out.push({ ...r }); return out; }, []);
    if (rows.length < 2) return [l];
    const full = rows.filter((r) => r.to - r.from > big * 0.5);
    if (full.length > 1 && middleOf(full.map((r) => (r.right - r.left) / (r.to - r.from))) > 1.7) return full.map((r) => ({ ...l, x0: l.x0 + r.left - 3, x1: l.x0 + r.right + 3, y0: l.y0 + r.from - 3, y1: l.y0 + r.to + 3 }));
    return h > w * 1.9 && rows.length > 2 ? [{ ...l, stack: unstacked(cut, { rows, dark: found.dark }) }] : [l];
  });
  // The same line can be found on its own and inside a larger box.
  const size = (l) => (l.x1 - l.x0) * (l.y1 - l.y0);
  // A sound drawn aslant has a box that covers the speech beside it, and must not swallow it.
  const slanting = (o, l) => !o.stack && o.y1 - o.y0 > (l.y1 - l.y0) * 2.2 && l.x1 - l.x0 > (l.y1 - l.y0) * 1.2;
  lines = lines.filter((l) => !lines.some((o) => o !== l && size(o) > size(l) && !slanting(o, l) && Math.max(0, over(o.x0, o.x1, l.x0, l.x1)) * Math.max(0, over(o.y0, o.y1, l.y0, l.y1)) > size(l) * 0.6));
  // One line can be found in two halves.
  lines.sort((a, b) => a.x0 - b.x0);
  lines = lines.reduce((out, l) => {
    const h = l.y1 - l.y0;
    const at = !l.stack && out.find((o) => !o.stack && o.home === l.home && over(o.y0, o.y1, l.y0, l.y1) > 0.6 * Math.max(h, o.y1 - o.y0) && l.x0 - o.x1 < h * 0.7);
    if (at) { at.x1 = Math.max(at.x1, l.x1); at.y0 = Math.min(at.y0, l.y0); at.y1 = Math.max(at.y1, l.y1); } else out.push(l);
    return out;
  }, []);

  // A line that runs through two bubbles side by side is cut where the lines above and below part ways.
  lines = lines.flatMap((l) => {
    const h = l.y1 - l.y0;
    if (l.stack || l.x1 - l.x0 < h * 3) return [l];
    const near = lines.filter((o) => o !== l && !o.stack && o.home === l.home && Math.abs((o.y0 + o.y1 - l.y0 - l.y1) / 2) < h * 3.2);
    const cut = cutOut(image, l);
    const { width: w, height: t } = cut;
    const px = penOf(cut).getImageData(0, 0, w, t).data;
    const gaps = [];
    let from = -1;
    for (let x = 0; x < w; x++) {
      let ink = false;
      for (let y = Math.round(t * 0.15); y < t * 0.85 && !ink; y++) ink = px[(y * w + x) * 4 + 1] < 128;
      if (!ink && from < 0) from = x;
      if (ink && from >= 0) { if (from > 0 && x - from > Math.min(h, usual) * 0.16) gaps.push([l.x0 + from, l.x0 + x]); from = -1; }
    }
    const at = gaps.sort((a, b) => b[1] - b[0] - a[1] + a[0]).find(([a, b]) => {
      const mid = (a + b) / 2;
      // Each half has to stand under or over the lines on its own side. A first word is not a bubble.
      const under = (o, x0, x1) => over(o.x0, o.x1, x0, x1) > 0.4 * Math.min(o.x1 - o.x0, x1 - x0);
      const left = near.filter((o) => o.x1 < mid + h * 0.2 && o.x1 > mid - h * 3.5 && under(o, l.x0, a));
      const right = near.filter((o) => o.x0 > mid - h * 0.2 && o.x0 < mid + h * 3.5 && under(o, b, l.x1));
      return left.some((o) => right.some((q) => Math.abs(o.y0 + o.y1 - q.y0 - q.y1) < h * 1.7)) && !near.some((o) => o.x0 < mid - h * 0.5 && o.x1 > mid + h * 0.5 && Math.abs(o.y0 - l.y0) < h * 1.4 && !left.length);
    });
    return at ? [{ ...l, x1: at[0] + 2 }, { ...l, x0: at[1] - 2 }] : [l];
  });

  const stripOf = (l) => {
    const from = l.stack ? l.stack.canvas : l.level || image;
    const [sx, sy, sw, sh] = l.stack || l.level ? [0, 0, from.width, from.height] : [l.x0, l.y0, l.x1 - l.x0, l.y1 - l.y0];
    const w = Math.min(2400, Math.max(TALL, Math.ceil((sw * TALL) / sh)));
    const c = canvasOf(w, TALL);
    const x = penOf(c);
    x.fillStyle = '#fff';
    x.fillRect(0, 0, w, TALL);
    x.drawImage(from, sx, sy, sw, sh, 0, 0, w, TALL);
    return { px: x.getImageData(0, 0, w, TALL).data, w };
  };
  const take = async (list) => { const read = await readStrips(list.map(stripOf)); list.forEach((l, i) => {
    l.letters = l.stack ? read[i].letters.filter((o) => o.c !== ' ') : read[i].letters;
    l.raw = textOf(l.letters);
    l.letters = spell(words, l.letters);
    l.text = textOf(l.letters).trim();
    l.score = read[i].score;
    const place = (o) => {
      if (!l.stack) return { x0: l.x0 + o.at * (l.x1 - l.x0) - (l.y1 - l.y0) * 0.3, x1: l.x0 + o.at * (l.x1 - l.x0) + (l.y1 - l.y0) * 0.3, y0: l.y0, y1: l.y1 };
      const at = o.at * l.stack.canvas.width;
      const { row } = l.stack.back.reduce((a, b) => (Math.abs((b.from + b.to) / 2 - at) < Math.abs((a.from + a.to) / 2 - at) ? b : a));
      return { x0: l.x0 + row.left, x1: l.x0 + row.right, y0: l.y0 + row.from, y1: l.y0 + row.to };
    };
    for (const o of l.letters) o.box = place(o);
  }); };
  await take(lines);
  // A slanted line that was hard to read is set level and read again.
  const again = lines.filter((l) => !l.stack && l.score < 0.84 && l.x1 - l.x0 > (l.y1 - l.y0) * 1.4).map((l) => {
    const h = l.y1 - l.y0;
    const box = { x0: Math.max(0, l.x0 - h * 0.12), x1: Math.min(W, l.x1 + h * 0.12), y0: Math.max(0, l.y0 - h * 0.12), y1: Math.min(H, l.y1 + h * 0.12) };
    const level = levelled(cutOut(image, box));
    return level && { ...l, level, first: l };
  }).filter(Boolean);
  if (again.length) await take(again);
  for (const { first, level, ...l } of again) if (l.score > first.score + 0.04 && /\p{L}{2}/u.test(l.text)) Object.assign(first, l);
  // The title and the website in the margin say nothing.
  const bare = (t) => t.toUpperCase().replace(/[^A-Z]/g, '');
  const head = bare(title);
  const margin = (l) => { const t = bare(l.text); return head.length > 4 && t.length > 3 && t.length < head.length + 3 && alike(t, head) > 0.72 || /^\W*[a-z]{0,9}(reader|eader|ader)?\.?net\W*$|mangar|\.com\b|https?:/i.test(l.text) && !/ \w+ /.test(l.text); };
  // Nor does the number of the page.
  const numbered = (l) => l.home < 0 && /^\W*\d{1,4}\W*$/.test(l.text) && (l.y0 > H * 0.94 || l.y1 < H * 0.06);
  lines = lines.filter((l) => !margin(l) && !numbered(l));
  // A line that was missed stands right above or below one that was not: most often a lone I.
  const extra = [];
  // A lone I or a row of dots caught together with the outline of its bubble reads as nothing. It is looked at afresh.
  lines = lines.filter((l) => !(l.score < 0.5 && l.home >= 0 && l.text.length < 3 && lines.some((o) => o !== l && o.home === l.home && o.score > 0.9 && over(o.x0, o.x1, l.x0, l.x1) > 0 && Math.min(Math.abs(o.y0 - l.y1), Math.abs(l.y0 - o.y1)) < o.y1 - o.y0)));
  for (const l of lines) {
    if (l.stack || l.score < 0.8 || !/[A-Za-z]{2}/.test(l.text) || /^SFX/i.test(l.text)) continue;
    const h = l.y1 - l.y0;
    for (const up of [true, false]) {
      const box = { x0: Math.max(0, l.x0 - h * 0.3), x1: Math.min(W, l.x1 + h * 0.3), y0: Math.max(0, up ? l.y0 - h * 1.15 : l.y1 - h * 0.12), y1: Math.min(H, up ? l.y0 + h * 0.12 : l.y1 + h * 1.15) };
      if (box.y1 - box.y0 < h * 0.5 || [...lines, ...extra].some((o) => o !== l && over(o.x0, o.x1, box.x0, box.x1) > 0 && over(o.y0, o.y1, box.y0, box.y1) > h * 0.32)) continue;
      const mark = loneRow(cutOut(image, box), h * 0.62, up);
      if (!mark) continue;
      const m = { x0: box.x0 + mark.x0, x1: box.x0 + mark.x1, y0: box.y0 + mark.y0, y1: box.y0 + mark.y1 };
      const mid = (m.x0 + m.x1) / 2;
      const home = areas.findIndex((a) => inside(a, mid, (m.y0 + m.y1) / 2));
      if (home !== l.home) continue;
      if ([...lines, ...extra].some((o) => over(o.x0, o.x1, m.x0, m.x1) > 0 && over(o.y0, o.y1, m.y0, m.y1) > (m.y1 - m.y0) * 0.4)) continue;
      const pad = (m.y1 - m.y0) * 0.25;
      extra.push({ by: l.text, x0: m.x0 - pad, x1: m.x1 + pad, y0: m.y0 - pad, y1: m.y1 + pad, home, thin: m.x1 - m.x0 < (m.y1 - m.y0) * 0.5, slim: m.x1 - m.x0 < (m.y1 - m.y0) * 0.8, middle: Math.abs(mid - (l.x0 + l.x1) / 2) < Math.max(h, (l.x1 - l.x0) * 0.3), up });
    }
  }
  await take(extra);
  for (const l of extra) {
    const word = l.text.replace(/[^\p{L}']/gu, '');
    // An I with its two feet is wider, and has to be read as one.
    if (l.thin || l.slim && /^[I1l|T]$/.test(l.text.trim())) { if (!l.up || !l.middle || l.home < 0 && isEffect(l.by, words)) continue; l.text = 'I'; l.score = 0.95; l.letters = [{ c: 'I', p: 1, at: 0.5, to: 1, else: [], box: { x0: l.x0, y0: l.y0, x1: l.x1, y1: l.y1 } }]; lines.push(l); } else if (l.score > 0.7 && word.length > 1 && word.split(/\s+/).every((w) => common.has(w.toLowerCase())) || l.score > 0.8 && /^A$/.test(word)) lines.push(l);
  }
  // Three dots on a line of their own, under the words they belong to.
  for (const l of lines) {
    const h = l.y1 - l.y0;
    if (l.stack || l.home < 0 || l.score < 0.8 || /[.…!?,]\s*$/.test(l.text) || lines.some((o) => o !== l && o.home === l.home && o.y0 > l.y0 + h * 0.4 && o.y0 - l.y1 < h * 1.4 && over(o.x0, o.x1, l.x0, l.x1) > 0)) continue;
    const wide = Math.max(l.x1 - l.x0, h * 2);
    const mid = (l.x0 + l.x1) / 2;
    const dots = dotsIn(cutOut(image, { x0: Math.max(0, mid - wide * 0.7), x1: Math.min(W, mid + wide * 0.7), y0: l.y1 - h * 0.1, y1: Math.min(H, l.y1 + h * 1.5) }), h);
    if (!dots) continue;
    const box = { x0: mid - h * 0.7, x1: mid + h * 0.7, y0: l.y1 + dots.y0 - h * 0.1, y1: l.y1 + dots.y1 - h * 0.1 };
    for (let i = 0; i < 3; i++) l.letters.push({ c: '.', p: 1, at: 1, to: 1, else: [], box });
    l.text = `${l.text.trimEnd()}...`;
    l.foot = box.y1 + h * 0.1; // the dots are painted over with the rest
  }
  debug?.push(...lines.map((l) => ({ raw: l.raw, text: l.text, score: l.score, home: l.home, stack: !!l.stack, box: [l.x0, l.y0, l.x1, l.y1].map(Math.round) })));
  const good = lines.filter((l) => l.text && l.score > 0.5 && (l.score > 0.72 || /[A-Za-z]{2}|[!?]/.test(l.text) || known(common, core(l.text))));

  const wide = (a, y) => {
    const { cell, w, h } = a.mask;
    const row = 1 + Math.max(0, Math.min(h - 3, Math.floor(((y / H - a.y) / a.h) * (h - 2))));
    let n = 0;
    for (let x = 1; x < w - 1; x++) if (cell[row * w + x] !== 2) n++;
    return n;
  };
  /** How narrow the bubble gets between two of its lines, against how wide it is at them. */
  const neck = (a, one, two) => {
    let least = Infinity;
    for (let k = 0; k <= 8; k++) least = Math.min(least, wide(a, one.y1 + ((two.y0 - one.y1) * k) / 8));
    return least / Math.max(1, Math.min(Math.max(wide(a, one.y0), wide(a, one.y0 - (one.y1 - one.y0))), Math.max(wide(a, two.y1), wide(a, two.y1 + (two.y1 - two.y0)))));
  };
  // Lines under each other in the same bubble are said together.
  const groups = [];
  for (const l of good.sort((a, b) => a.y0 - b.y0)) {
    const h = l.y1 - l.y0;
    const near = groups.map((g) => {
      const last = g.lines.reduce((a, b) => (b.y1 > a.y1 ? b : a));
      if (!!last.stack !== !!l.stack) return null;
      if (l.stack) return last.home === l.home && over(last.y0, last.y1, l.y0, l.y1) > 0 && Math.max(l.x0 - g.x1, g.x0 - l.x1) < (l.x1 - l.x0) * 1.2 ? { g, gap: 0 } : null;
      const H2 = last.y1 - last.y0;
      const gap = l.y0 - last.y1;
      const same = last.home === l.home;
      const homely = same && l.home >= 0;
      if (!same && l.home >= 0 && last.home >= 0) return null;
      const across = over(g.x0, g.x1, l.x0, l.x1);
      const thin = Math.min(g.x1 - g.x0, l.x1 - l.x0);
      if (gap > Math.max(h, H2) * (homely ? 1.5 : 0.8) || gap < -0.7 * Math.min(h, H2) || across < thin * 0.35) return null;
      // Letterers centre their lines, so a line well to the side belongs to the bubble next door.
      const aside = Math.abs((l.x0 + l.x1 - g.x0 - g.x1) / 2);
      if (homely && gap > Math.max(h, H2) * 0.12 && aside > Math.max(h * 1.3, Math.max(g.x1 - g.x0, l.x1 - l.x0) * 0.28)) return null;
      // Bubbles that touch above each other are joined by a narrow neck.
      if (homely && gap > h * 0.35 && neck(areas[l.home], last, l) < 0.7) return null;
      const like = h / H2;
      return like > 0.5 && like < 2 || Math.min(l.text.length, last.text.length) < 3 && gap < Math.max(h, H2) ? { g, gap } : null;
    }).filter(Boolean).sort((a, b) => a.gap - b.gap)[0];
    if (near) { const { g } = near; g.lines.push(l); g.x0 = Math.min(g.x0, l.x0); g.x1 = Math.max(g.x1, l.x1); g.y0 = Math.min(g.y0, l.y0); g.y1 = Math.max(g.y1, l.y1); } else groups.push({ lines: [l], x0: l.x0, x1: l.x1, y0: l.y0, y1: l.y1 });
  }

  const share = (b) => ({ x: b.x0 / W, y: b.y0 / H, w: (b.x1 - b.x0) / W, h: (b.y1 - b.y0) / H });
  const room = roomFor(image);
  const alone = new Map();
  for (const g of groups) { const { home } = g.lines[0]; if (home >= 0) alone.set(home, (alone.get(home) || 0) + 1); }
  const found = [];
  for (const g of groups) {
    if (g.lines[0].stack) g.lines.sort((a, b) => (rtl ? b.x0 - a.x0 : a.x0 - b.x0)); else g.lines.sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1);
    const all = [];
    for (const l of g.lines) {
      while (l.letters.length && l.letters[0].c === ' ') l.letters.shift();
      while (l.letters.length && l.letters.at(-1).c === ' ') l.letters.pop();
      const cut = all.length > 2 && all.at(-1).c === '-' && /\p{L}/u.test(all.at(-2).c) && /\p{L}/u.test(l.letters[0]?.c || '');
      // “BA- / BOON” is one word; “THREE-PACE” and “U-OOO” keep theirs.
      const seam = /(\p{L}+)$/u.exec(textOf(all))?.[1];
      const next = /^(\p{L}+)/u.exec(l.text)?.[1];
      // The dash itself can be lost: BAST / ARD.
      const torn = seam && next && seam.length + next.length > 5 && (!isKnown(words, seam) || !isKnown(words, next)) && isKnown(words, seam + next);
      if (cut) all.pop(); else if (torn) { /* one word */ } else if (all.length) all.push({ c: ' ', box: null });
      all.push(...l.letters);
    }
    all.splice(0, all.length, ...spell(words, all));
    spaced(common, words, all);
    const plain = textOf(all);
    // What was read without a doubt is not guessed at: a name cut short, or an animal, is no spelling mistake.
    const sure = new Set();
    let run = [];
    for (const l of [...all, { c: ' ' }]) { if (l.c !== ' ') { run.push(l); continue; } if (run.length > 2 && run.every((o) => o.p > 0.9 || !/\p{L}/u.test(o.c))) sure.add(core(textOf(run))); run = []; }
    const { text, good: real } = await mendEnglish(plain, words, sure);
    const score = g.lines.reduce((n, l) => n + l.score * l.text.length, 0) / Math.max(1, g.lines.reduce((n, l) => n + l.text.length, 0));
    const home = g.lines[0].home;
    const letter = middleOf(g.lines.map((l) => (l.stack ? (l.x1 - l.x0) * 0.62 : (l.y1 - l.y0) * 0.62))) / H;
    const mark = rowsIn(cutOut(image, g));
    const area = home >= 0 && alone.get(home) === 1 ? areas[home] : null;
    const ink = share({ x0: g.x0, y0: g.y0, x1: g.x1, y1: Math.max(g.y1, ...g.lines.map((l) => l.foot || 0)) });
    const space = area ? { x: area.x, y: area.y, w: area.w, h: area.h } : share(room(g, letter * H, mark.dark, groups.filter((o) => o !== g)));
    found.push({ ...space, ink, text, boxes: placed(text, plain, all).map((b) => b && Object.values(share(b)).map((v) => Number(v.toFixed(5)))), confidence: score * 45 + real * 55, sure: score, real, raw: g.lines.map((l) => l.raw).join(' '), letter, lines: g.lines.length,
      ...(!area && { loose: true }), ...(home >= 0 && { closed: true }), ...(mark.dark && { dark: true }), ...((!area || area.solid > 0.86) && { square: true }) });
  }
  const lettersOf = (b) => b.text.replace(/[^\p{L}]/gu, '');
  // Sounds are part of the drawing and stay as the artist drew them.
  const speech = middleOf(found.filter((b) => b.closed && b.text.split(' ').length > 2).map((b) => b.letter));
  const drawn = (b) => isEffect(b.text, words) && (!b.closed || b.letter > speech * 1.25 || b.w * b.h > b.ink.w * b.ink.h * 9);
  const every = found.map(lettersOf).join('');
  if ((every.match(/[A-Z]/g) || []).length > every.length * 0.8) for (const b of found) if ((lettersOf(b).match(/[A-Z]/g) || []).length > lettersOf(b).length * 0.5) b.text = b.text.toUpperCase();
  // In a closed bubble somebody speaks, even if it is a name or a noise. Elsewhere it has to be words, or be very clear.
  const kept = worthSaying(found.filter((b) => lettersOf(b) && !drawn(b) && (b.confidence > 52 && (b.real > 0.3 || !b.loose) || b.sure > 0.93 && !b.dark || !b.loose && b.sure > 0.7 && lettersOf(b).length > 2)), title);
  return kept.sort((a, b) => {
    const both = over(a.y, a.y + a.h, b.y, b.y + b.h);
    if (both > Math.min(a.h, b.h) * 0.5) return rtl ? b.x - a.x : a.x - b.x;
    return a.y - b.y;
  });
}

/** A box for every letter of the mended text, by matching its words with the words that were read. */
function placed(text, plain, all) {
  if (text === plain) return all.map((l) => l.box);
  const wordsOf = (t) => [...t.matchAll(/\S+/g)].map((m) => ({ at: m.index, size: m[0].length }));
  const now = wordsOf(text);
  const was = wordsOf(plain);
  const out = Array(text.length).fill(null);
  if (now.length !== was.length) return [];
  now.forEach((n, i) => { for (let k = 0; k < n.size; k++) out[n.at + k] = all[was[i].at + Math.min(was[i].size - 1, Math.floor((k * was[i].size) / n.size))]?.box || null; });
  return out;
}
