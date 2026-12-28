// Takes the old lettering off a page and leaves the drawing: only the strokes of the letters are painted
// over, in the color of the paper around them, never a whole box.
const kept = new WeakMap(); // bubble -> its patch
const MOST = 1000; // longest side of a patch, in pixels

/** A patch for one bubble: { canvas, x, y, w, h, paper }, placed in shares of the page. Null when the picture is not there yet. */
export function cleaned(picture, W, H, b) {
  if (kept.has(b)) return kept.get(b);
  if (!W || !H || !b.ink) return null;
  const letter = (b.letter || 0.011) * H;
  const edge = Math.max(4, letter * 0.45);
  const left = Math.max(0, Math.floor(b.ink.x * W - edge));
  const top = Math.max(0, Math.floor(b.ink.y * H - edge));
  const wide = Math.min(W, Math.ceil((b.ink.x + b.ink.w) * W + edge)) - left;
  const tall = Math.min(H, Math.ceil((b.ink.y + b.ink.h) * H + edge)) - top;
  if (wide < 4 || tall < 4) return null;
  const k = Math.min(1, MOST / Math.max(wide, tall));
  const w = Math.round(wide * k);
  const h = Math.round(tall * k);
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let data;
  try { ctx.drawImage(picture, left, top, wide, tall, 0, 0, w, h); data = ctx.getImageData(0, 0, w, h); } catch { return null; }
  const px = data.data;
  const light = (i) => (px[i * 4] * 3 + px[i * 4 + 1] * 6 + px[i * 4 + 2]) / 10;
  // Where the letters were read. Without that, the whole of the old lettering counts.
  const near = new Uint8Array(w * h);
  const core = new Uint8Array(w * h);
  const boxes = (b.boxes || []).filter(Boolean);
  const pad = letter * k * 0.16;
  for (const [x, y, bw, bh] of boxes.length > 1 ? boxes : [[b.ink.x, b.ink.y, b.ink.w, b.ink.h]]) {
    for (const [map, more] of [[near, pad], [core, 0]]) {
      const x1 = Math.min(w, Math.ceil(((x + bw) * W - left) * k + more));
      const y1 = Math.min(h, Math.ceil(((y + bh) * H - top) * k + more));
      for (let yy = Math.max(0, Math.floor((y * H - top) * k - more)); yy < y1; yy++) map.fill(1, yy * w + Math.max(0, Math.floor((x * W - left) * k - more)), yy * w + Math.max(0, x1));
    }
  }
  // The paper: what most of the ground between the letters looks like.
  const tones = new Uint32Array(26);
  for (let i = 0; i < w * h; i++) if (near[i]) tones[Math.min(25, Math.floor(light(i) / 10))]++;
  let most = b.dark ? 0 : 25;
  for (let t = 0; t < 26; t++) if ((b.dark ? t < 10 : t > 14) && tones[t] > tones[most]) most = t;
  const sum = [0, 0, 0, 0];
  for (let i = 0; i < w * h; i++) if (near[i] && Math.min(25, Math.floor(light(i) / 10)) === most) { for (let c = 0; c < 3; c++) sum[c] += px[i * 4 + c]; sum[3]++; }
  const paper = sum[3] ? sum.slice(0, 3).map((v) => Math.round(v / sum[3])) : b.dark ? [0, 0, 0] : [255, 255, 255];
  const ground = (paper[0] * 3 + paper[1] * 6 + paper[2]) / 10;
  const isInk = b.dark ? (i) => light(i) > Math.max(110, ground + 60) : (i) => light(i) < Math.min(165, ground - 55);
  // Strokes that hang together are one shape. A letter lies where letters were read; a line of the drawing runs out of the patch.
  const gone = new Uint8Array(w * h);
  const seen = new Uint8Array(w * h);
  const line = new Int32Array(w * h);
  const some = (letter * k) ** 2 * 0.2;
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || !isInk(start)) { seen[start] = 1; continue; }
    let end = 0;
    let inside = 0;
    let deep = 0;
    let runsOut = false;
    seen[start] = 1;
    line[end++] = start;
    for (let at = 0; at < end; at++) {
      const i = line[at];
      const x = i % w;
      const y = (i - x) / w;
      inside += near[i];
      deep += core[i];
      if ((x === 0 && left > 0) || (y === 0 && top > 0) || (x === w - 1 && left + wide < W) || (y === h - 1 && top + tall < H)) runsOut = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const j = i + dy * w + dx;
        if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h || seen[j]) continue;
        seen[j] = 1;
        if (isInk(j)) line[end++] = j;
      }
    }
    const letterlike = !runsOut && (inside >= end * 0.6 || !b.loose);
    // A letter that touches the drawing goes where it was read; a mere line passing by stays whole.
    if (letterlike || deep > some) for (let at = 0; at < end; at++) if (letterlike || core[line[at]]) gone[line[at]] = 1;
  }
  // A little wider than the stroke, for its soft edge.
  const r = Math.max(2, Math.round(letter * k * 0.09));
  for (let pass = 0; pass < 2; pass++) {
    const [step, count, run] = pass ? [w, h, w] : [1, w, h];
    const from = gone.slice();
    for (let a = 0; a < run; a++) {
      const base = pass ? a : a * w;
      let left2 = 0;
      for (let c = 0; c < count; c++) { left2 = from[base + c * step] ? r + 1 : left2 - 1; if (left2 > 0) gone[base + c * step] = 1; }
      left2 = 0;
      for (let c = count - 1; c >= 0; c--) { left2 = from[base + c * step] ? r + 1 : left2 - 1; if (left2 > 0) gone[base + c * step] = 1; }
    }
  }
  // The faint smudge a small picture file leaves around its letters goes too.
  for (let i = 0; i < w * h; i++) if (near[i] && !gone[i] && Math.abs(light(i) - ground) < 30) gone[i] = 1;
  for (let i = 0; i < w * h; i++) {
    px[i * 4] = paper[0]; px[i * 4 + 1] = paper[1]; px[i * 4 + 2] = paper[2];
    px[i * 4 + 3] = gone[i] ? 255 : 0;
  }
  ctx.putImageData(data, 0, 0);
  const patch = { canvas, x: left / W, y: top / H, w: wide / W, h: tall / H, paper: `rgb(${paper})` };
  kept.set(b, patch);
  return patch;
}
