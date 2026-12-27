// Finding speech bubbles and reading them, all on the device.
// To swap in another engine (manga-ocr, for example) replace `recognize`:
// it takes a canvas with black text on white and returns { blocks, confidence },
// where blocks go down to symbols, each with its text and its place on the canvas.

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

async function recognize(canvas, code, vertical) {
  const worker = await loadWorker(code);
  await worker.setParameters({ tessedit_pageseg_mode: vertical ? '5' : '6', preserve_interword_spaces: '0' });
  const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
  return { blocks: data.blocks || [], confidence: data.confidence };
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
    bubbles.push({ x: x0 / W, y: y0 / H, w: (x1 - x0 + 1) / W, h: (y1 - y0 + 1) / H, mask: { cell, w, h },
      ink: { x: (x0 + ix0 - 1) / W, y: (y0 + iy0 - 1) / H, w: (ix1 - ix0 + 1) / W, h: (iy1 - iy0 + 1) / H } });
  }
  return bubbles;
}

// Cuts one area out, whitens everything outside the bubble, and enlarges small text.
function crop(image, area) {
  const sx = area.x * image.width;
  const sy = area.y * image.height;
  const sw = area.w * image.width;
  const sh = area.h * image.height;
  const scale = Math.min(4, Math.max(1, 1700 / image.width), 1800 / Math.max(sw, sh));
  const pad = 24;
  const canvas = canvasOf(sw * scale + pad * 2, sh * scale + pad * 2);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, sx, sy, sw, sh, pad, pad, sw * scale, sh * scale);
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

export async function readArea(image, area, code) {
  const lang = LANGUAGES[code];
  const { canvas: upright, scale, pad, sx, sy } = crop(image, area);
  let best = null;
  const attempt = async (data, vertical) => {
    let source = upright;
    if (vertical) {
      source = canvasOf(upright.width, upright.height);
      source.getContext('2d', { willReadFrequently: true }).drawImage(upright, 0, 0);
      dropFurigana(source);
    }
    const found = await recognize(source, data, vertical);
    const { text, boxes: given, rows } = compose(found.blocks, lang);
    const boxes = vertical ? verticalBoxes(source, text, rows) : given;
    const confidence = lang.script.test(text) ? found.confidence : 0;
    if (!best || confidence > best.confidence) best = { text, boxes, confidence };
  };
  if (lang.vertical) {
    await attempt(lang.vertical, true);
    if (best.confidence < 60) await attempt(lang.data, false);
  } else {
    await attempt(lang.data, false);
  }
  // From the enlarged cut-out back to shares of the page.
  const back = (b) => b && [(b.x0 - pad) / scale + sx, (b.y0 - pad) / scale + sy, (b.x1 - b.x0) / scale, (b.y1 - b.y0) / scale]
    .map((v, i) => Number((v / (i % 2 ? image.height : image.width)).toFixed(5)));
  return { ...best, boxes: best.boxes.map(back) };
}

// Below this it is usually a face or scenery, not writing.
const MIN_CONFIDENCE = 62;

// Reads a whole page. `onStep(done, total)` reports real progress.
export async function readPage(image, code, rtl, onStep) {
  const areas = findBubbles(image);
  const found = [];
  onStep(0, areas.length);
  for (const [i, area] of areas.entries()) {
    const { text, boxes, confidence } = await readArea(image, area, code);
    if (text && confidence >= MIN_CONFIDENCE) found.push({ x: area.x, y: area.y, w: area.w, h: area.h, ink: area.ink, text, boxes, confidence });
    onStep(i + 1, areas.length);
  }
  // Reading order: rows from the top, then the book's own direction.
  return found.sort((a, b) => {
    const overlap = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (overlap > Math.min(a.h, b.h) * 0.5) return rtl ? b.x - a.x : a.x - b.x;
    return a.y - b.y;
  });
}

export function splitWords(text, code) {
  if (typeof Intl.Segmenter !== 'function') {
    return LANGUAGES[code]?.spaces !== false ? text.split(/(\s+)/).filter(Boolean) : [...text];
  }
  return [...new Intl.Segmenter(code, { granularity: 'word' }).segment(text)].map((s) => s.segment);
}

export const isWord = (part) => /[\p{L}\p{N}]/u.test(part);
