// Finds lettering by its letters, for text that is not in a closed white bubble: open caption boxes,
// bubbles with a gap in their outline, white letters on black, and words set straight on the picture.
const WIDE = 1100;

function lightOf(image, invert) {
  const W = Math.min(WIDE, Math.max(700, image.width));
  const H = Math.round((image.height * W) / image.width);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;
  const light = new Uint8Array(W * H);
  for (let i = 0; i < light.length; i++) { const v = (px[i * 4] * 299 + px[i * 4 + 1] * 587 + px[i * 4 + 2] * 114) / 1000; light[i] = invert ? 255 - v : v; }
  return { light, W, H };
}

/** Every separate mark that is the size and shape a letter could be. */
function marksIn({ light, W, H }) {
  const seen = new Uint8Array(W * H);
  const out = [];
  const stack = [];
  const tall = H > W * 2.2 ? W * 1.45 : H; // long strips are measured by their width
  const least = Math.max(5, tall * 0.0055);
  const most = tall * 0.05;
  for (let start = 0; start < light.length; start++) {
    if (seen[start] || light[start] > 118) continue;
    let x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0;
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop();
      const x = p % W;
      const y = (p - x) / W;
      n++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx;
        if (!seen[q] && light[q] <= 118) { seen[q] = 1; stack.push(q); }
      }
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (h < least || h > most || w > h * 2.6 || w < 1 || n < h * 0.7 || n > w * h * 0.93 && w > h * 0.5) continue;
    // Letters stand on clear ground: a ring around the mark is nearly all light.
    let clear = 0, ring = 0;
    const gap = Math.max(2, Math.round(h * 0.16));
    for (let x = x0 - gap; x <= x1 + gap; x += 2) for (const y of [y0 - gap, y1 + gap]) if (x >= 0 && x < W && y >= 0 && y < H) { ring++; if (light[y * W + x] > 185) clear++; }
    if (ring && clear / ring < 0.72) continue;
    out.push({ x0, y0, x1, y1, w, h, n });
  }
  return out;
}

const join = (a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
const middleOf = (list) => { const s = [...list].sort((a, b) => a - b); return s[s.length >> 1]; };

function linesOf(marks) {
  const lines = [];
  for (const m of marks.sort((a, b) => a.x0 - b.x0)) {
    const at = lines.filter((l) => {
      const over = Math.min(l.y1, m.y1) - Math.max(l.y0, m.y0);
      return over > Math.min(l.h, m.h) * 0.55 && m.x0 - l.x1 < Math.max(l.h, m.h) * 1.15 && m.h < l.h * 1.9 && m.h > l.h * 0.4;
    }).sort((a, b) => b.x1 - a.x1)[0];
    if (at) { Object.assign(at, join(at, m)); at.marks.push(m); at.h = middleOf(at.marks.map((x) => x.h)); } else lines.push({ x0: m.x0, y0: m.y0, x1: m.x1, y1: m.y1, h: m.h, marks: [m] });
  }
  return lines;
}
function blocksOf(lines) {
  const blocks = [];
  for (const line of lines.sort((a, b) => a.y0 - b.y0)) {
    const at = blocks.find((b) => {
      const last = b.lines.at(-1);
      const over = Math.min(b.x1, line.x1) - Math.max(b.x0, line.x0);
      return line.y0 - b.y1 < Math.max(last.h, line.h) * 1.25 && line.y0 - b.y1 > -line.h * 0.6 && over > Math.min(b.x1 - b.x0, line.x1 - line.x0) * 0.3 && line.h < b.h * 1.7 && line.h > b.h * 0.58;
    });
    if (at) { Object.assign(at, join(at, line)); at.lines.push(line); at.h = middleOf(at.lines.map((l) => l.h)); } else blocks.push({ x0: line.x0, y0: line.y0, x1: line.x1, y1: line.y1, h: line.h, lines: [line] });
  }
  return blocks;
}

/** How far the clear ground reaches around the lettering, which is the room a translation has. */
function roomAround({ light, W, H }, b) {
  const box = { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 };
  const clear = (x0, y0, x1, y1) => {
    let n = 0, ok = 0;
    for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) { n++; if (light[y * W + x] > 170) ok++; }
    return n && ok / n > 0.97;
  };
  const far = { x: Math.max((b.x1 - b.x0) * 0.6, b.h * 3), y: Math.max((b.y1 - b.y0) * 0.6, b.h * 2) };
  for (let on = true; on;) {
    on = false;
    if (b.x0 - box.x0 < far.x && box.x0 > 2 && clear(box.x0 - 2, box.y0, box.x0 - 1, box.y1)) { box.x0 -= 2; on = true; }
    if (box.x1 - b.x1 < far.x && box.x1 < W - 3 && clear(box.x1 + 1, box.y0, box.x1 + 2, box.y1)) { box.x1 += 2; on = true; }
    if (b.y0 - box.y0 < far.y && box.y0 > 2 && clear(box.x0, box.y0 - 2, box.x1, box.y0 - 1)) { box.y0 -= 2; on = true; }
    if (box.y1 - b.y1 < far.y && box.y1 < H - 3 && clear(box.x0, box.y1 + 1, box.x1, box.y1 + 2)) { box.y1 += 2; on = true; }
  }
  return box;
}

/** Gives a function for the room around lettering that is not in a closed bubble. */
export function roomFor(image) {
  const pages = {};
  return (b, letter, dark, others) => {
    const page = (pages[dark] ||= lightOf(image, dark));
    const k = page.W / image.width;
    const box = roomAround(page, { x0: Math.round(b.x0 * k), y0: Math.round(b.y0 * k), x1: Math.round(b.x1 * k), y1: Math.round(b.y1 * k), h: letter * k });
    const out = { x0: box.x0 / k, y0: box.y0 / k, x1: box.x1 / k, y1: box.y1 / k };
    // Never into what somebody else says: half way at most.
    for (const o of others) {
      if (Math.min(o.x1, out.x1) <= Math.max(o.x0, out.x0) || Math.min(o.y1, out.y1) <= Math.max(o.y0, out.y0)) continue;
      const dx = Math.max(o.x0 - b.x1, b.x0 - o.x1), dy = Math.max(o.y0 - b.y1, b.y0 - o.y1);
      if (dx >= dy) { if (o.x0 >= b.x1) out.x1 = Math.min(out.x1, (b.x1 + o.x0) / 2); else if (o.x1 <= b.x0) out.x0 = Math.max(out.x0, (b.x0 + o.x1) / 2); } else if (o.y0 >= b.y1) out.y1 = Math.min(out.y1, (b.y1 + o.y0) / 2); else if (o.y1 <= b.y0) out.y0 = Math.max(out.y0, (b.y0 + o.y1) / 2);
    }
    return out;
  };
}

/** Areas that look like lettering, outside `taken`: [{ x, y, w, h, ink, letter, loose, dark }], as shares of the page. */
export function findLettering(image, taken = []) {
  const out = [];
  const free = (b) => ![...taken, ...out].some((t) => Math.min(t.x + t.w, b.x + b.w) - Math.max(t.x, b.x) > Math.min(t.w, b.w) * 0.35 && Math.min(t.y + t.h, b.y + b.h) - Math.max(t.y, b.y) > Math.min(t.h, b.h) * 0.35);
  for (const dark of [false, true]) {
    const page = lightOf(image, dark);
    const { W, H } = page;
    const share = (b) => ({ x: b.x0 / W, y: b.y0 / H, w: (b.x1 - b.x0 + 1) / W, h: (b.y1 - b.y0 + 1) / H });
    for (const b of blocksOf(linesOf(marksIn(page)))) {
      const marks = b.lines.flatMap((l) => l.marks);
      const widest = Math.max(...b.lines.map((l) => l.marks.length));
      if (marks.length < 3 || (b.lines.length === 1 && widest < 3) || b.x1 - b.x0 > W * 0.7) continue;
      const covered = marks.reduce((sum, m) => sum + m.n, 0) / ((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1));
      if (covered < 0.06 || covered > 0.62) continue;
      const pad = Math.round(b.h * 0.35);
      const ink = share({ x0: Math.max(0, b.x0 - pad), y0: Math.max(0, b.y0 - pad), x1: Math.min(W - 1, b.x1 + pad), y1: Math.min(H - 1, b.y1 + pad) });
      if (!free(ink)) continue;
      out.push({ ...share(roomAround(page, b)), ink, letter: b.h / H, loose: true, dark });
    }
  }
  return out;
}

/** Bubbles that touch are one white shape with two texts side by side, and reading straight across mixes them up.
 *  Gives a function that turns such an area into one for each text, and leaves the others as they are. */
export function separator(image) {
  const page = lightOf(image, false);
  const { W, H } = page;
  const all = marksIn(page);
  return (area) => {
    const inside = all.filter((m) => {
      const x = (m.x0 + m.x1) / 2 / W, y = (m.y0 + m.y1) / 2 / H;
      if (x < area.x || y < area.y || x > area.x + area.w || y > area.y + area.h) return false;
      const { cell, w, h } = area.mask;
      return cell[(1 + Math.min(h - 3, Math.floor(((y - area.y) / area.h) * (h - 2)))) * w + 1 + Math.min(w - 3, Math.floor(((x - area.x) / area.w) * (w - 2)))] !== 2;
    });
    if (inside.length < 8) return [area];
    const size = middleOf(inside.map((m) => m.h));
    const blocks = blocksOf(linesOf(inside.filter((m) => m.h > size * 0.55 && m.h < size * 1.9))).map((b) => ({ ...b, count: b.lines.reduce((n, l) => n + l.marks.length, 0), parts: [b] }));
    const gapX = (a, b) => Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1);
    const gapY = (a, b) => Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1);
    const add = (a, b) => { Object.assign(a, join(a, b)); a.count += b.count; a.parts.push(...b.parts); blocks.splice(blocks.indexOf(b), 1); };
    // Paragraphs under each other belong together, and so does a stray dot or letter with whatever is nearest.
    for (let on = true; on;) {
      on = false;
      for (const a of blocks) for (const b of blocks) {
        if (a === b || on) continue;
        if (gapX(a, b) < -Math.min(a.x1 - a.x0, b.x1 - b.x0) * 0.4 && gapY(a, b) < size * 3) { add(a, b); on = true; }
      }
    }
    for (const small of blocks.filter((b) => b.count < 4)) {
      const near = blocks.filter((b) => b !== small).sort((a, b) => Math.hypot(Math.max(0, gapX(a, small)), Math.max(0, gapY(a, small))) - Math.hypot(Math.max(0, gapX(b, small)), Math.max(0, gapY(b, small))))[0];
      if (near) add(near, small);
    }
    if (blocks.length < 2 || blocks.length > 4) return [area];
    const right = (area.x + area.w) * W, bottom = (area.y + area.h) * H;
    const inkOf = (b) => ({ x: (b.x0 - size * 0.4) / W, y: (b.y0 - size * 0.4) / H, w: (b.x1 - b.x0 + size * 0.8) / W, h: (b.y1 - b.y0 + size * 0.8) / H });
    return blocks.map((b) => {
      // Each text may reach half way to its neighbours.
      const room = { x0: Math.max(area.x * W, b.x0 - size * 2), y0: Math.max(area.y * H, b.y0 - size * 1.6), x1: Math.min(right, b.x1 + size * 2), y1: Math.min(bottom, b.y1 + size * 1.6) };
      for (const o of blocks) if (o !== b) {
        if (gapX(b, o) >= gapY(b, o)) { if (o.x0 > b.x0) room.x1 = Math.min(room.x1, (b.x1 + o.x0) / 2); else room.x0 = Math.max(room.x0, (b.x0 + o.x1) / 2); } else if (o.y0 > b.y0) room.y1 = Math.min(room.y1, (b.y1 + o.y0) / 2); else room.y0 = Math.max(room.y0, (b.y0 + o.y1) / 2);
      }
      const ink = inkOf(b);
      return { x: room.x0 / W, y: room.y0 / H, w: (room.x1 - room.x0) / W, h: (room.y1 - room.y0) / H, ink, read: ink, letter: b.h / H, part: true,
        hide: blocks.filter((o) => o !== b).flatMap((o) => o.parts.flatMap((p) => p.lines.map(inkOf))) };
    });
  };
}

/** The height of the letters inside a bubble, as a share of the page, or 0. */
export function letterHeight(canvas, scale, pageHeight) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width: W, height: H } = canvas;
  const px = ctx.getImageData(0, 0, W, H).data;
  const seen = new Uint8Array(W * H);
  const tall = [];
  const stack = [];
  for (let s = 0; s < seen.length; s++) {
    if (seen[s] || px[s * 4] > 128) continue;
    let y0 = H, y1 = 0, x0 = W, x1 = 0;
    seen[s] = 1; stack.push(s);
    while (stack.length) {
      const p = stack.pop(); const x = p % W; const y = (p - x) / W;
      if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < seen.length && !seen[q] && px[q * 4] <= 128) { seen[q] = 1; stack.push(q); }
    }
    if (y1 - y0 > 6 && x1 - x0 < (y1 - y0) * 3) tall.push(y1 - y0 + 1);
  }
  if (!tall.length) return 0;
  const top = Math.max(...tall);
  return middleOf(tall.filter((t) => t > top * 0.4)) / scale / pageHeight;
}
