// The order in which a manga page is read, and which bubbles are one sentence.
// A page is cut along the gaps between its panels, over and over, the way a reader's eye goes: rows from the top,
// then the panels of a row in the book's own direction, then the bubbles of a panel.

/** The page in small, as brightness. */
export function smallPage(image, wide = 800) {
  const W = Math.min(wide, image.width);
  const H = Math.max(1, Math.round((image.height * W) / image.width));
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.drawImage(image, 0, 0, W, H);
  const px = pen.getImageData(0, 0, W, H).data;
  const light = new Uint8Array(W * H);
  for (let i = 0; i < light.length; i++) light[i] = (px[i * 4] * 299 + px[i * 4 + 1] * 587 + px[i * 4 + 2] * 114) / 1000;
  return { light, W, H };
}

/** Orders a page, and works out for itself which way it is read: a manga in English is often filed as left to right.
 *  Sentences that run on (“SO YOU WERE…” “…GOING TO”) only follow each other in the right direction.
 *  Gives { bubbles, sure }: `sure` is above 0 for right to left, below 0 for left to right, 0 when nothing tells. */
export function readingOrder(bubbles, page, rtl) {
  const both = [true, false].map((way) => inOrder(bubbles.map((b) => ({ ...b })), panelsOf(page, way), way));
  const clues = both.map((list) => list.reduce((n, b, i) => n + (i && goesOn(list[i - 1].text) && comesOn(b.text) ? 1 : 0), 0));
  const sure = clues[0] - clues[1];
  return { bubbles: (sure ? sure > 0 : rtl) ? both[0] : both[1], sure };
}

/** The panels as boxes in reading order, as shares of the page. A page that cannot be cut is one panel. */
export function panelsOf({ light, W, H }, rtl) {
  const out = [];
  /** Lines right across `box` that are all paper or all black. `down` looks at columns instead of rows. */
  const gaps = (box, down) => {
    const [from, to, a, b] = down ? [box.x0, box.x1, box.y0, box.y1] : [box.y0, box.y1, box.x0, box.x1];
    const runs = [];
    let start = -1;
    for (let i = from; i <= to; i++) {
      let paper = 0, black = 0;
      if (i < to) for (let j = a; j < b; j++) { const v = light[down ? j * W + i : i * W + j]; if (v > 226) paper++; else if (v < 40) black++; }
      const plain = i < to && Math.max(paper, black) >= (b - a) * 0.975;
      if (plain && start < 0) start = i;
      if (!plain && start >= 0) { runs.push([start, i]); start = -1; }
    }
    return runs;
  };
  const least = Math.max(1, Math.round(W * 0.004));
  const cut = (box, depth) => {
    // The margins say nothing.
    for (const down of [false, true]) {
      const runs = gaps(box, down);
      const [lo, hi] = down ? ['x0', 'x1'] : ['y0', 'y1'];
      const first = runs.find((r) => r[0] === box[lo]), last = runs.find((r) => r[1] === box[hi]);
      if (first && first[1] < box[hi]) box[lo] = first[1];
      if (last && last[0] > box[lo]) box[hi] = last[0];
    }
    const w = box.x1 - box.x0, h = box.y1 - box.y0;
    if (depth < 7) for (const down of [false, true]) {
      const small = (down ? W : H) * 0.07;
      const [lo, hi] = down ? ['x0', 'x1'] : ['y0', 'y1'];
      const at = gaps(box, down).filter((r) => r[1] - r[0] >= least && r[0] - box[lo] > small && box[hi] - r[1] > small);
      if (!at.length) continue;
      const edges = [box[lo], ...at.flat(), box[hi]];
      const pieces = [];
      for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] - edges[i] > small) pieces.push({ ...box, [lo]: edges[i], [hi]: edges[i + 1] });
      if (pieces.length < 2) continue;
      if (down && rtl) pieces.reverse();
      return pieces.forEach((p) => cut(p, depth + 1));
    }
    if (w > 2 && h > 2) out.push({ x: box.x0 / W, y: box.y0 / H, w: w / W, h: h / H });
  };
  cut({ x0: 0, y0: 0, x1: W, y1: H }, 0);
  return out.length ? out : [{ x: 0, y: 0, w: 1, h: 1 }];
}

const goesOn = (text) => /(?:\.{2,}|…|[-–—,、،])["”’」]?\s*$/.test(text);
const comesOn = (text) => /^\s*["“‘「]?(?:\.{2,}|…|[-–—])/.test(text);
/** Whether two bubbles that follow each other hold one sentence between them. */
export function oneSentence(a, b) {
  if (/[!?！？。؟]["”’」]?\s*$/.test(a) || !/\p{L}/u.test(a) || !/\p{L}/u.test(b)) return false;
  if (goesOn(a) && comesOn(b)) return true;
  // “AND THEN” / “HE LEFT.”: no mark at the end, and the next one starts small or with a word that joins.
  return /(?:\.{2,}|…|,)\s*$/.test(a) && /^(?:and|but|or|to|that|who|which|because|so that|than|if|when|for|from|with|of|as|until)\b/i.test(b) || comesOn(b) && !/[.!?。！？]\s*$/.test(a) || /\b(?:the|a|an|to|of|and|but|my|your|his|her|their|our|with|for|from|is|are|was|were)\s*$/i.test(a);
}

/** Bubbles in the order they are read. Each gets `panel`, the number of the panel it is in. */
export function inOrder(bubbles, panels, rtl) {
  const place = (b) => { const k = b.ink || b; return { x0: k.x, y0: k.y, x1: k.x + k.w, y1: k.y + k.h }; };
  const share = (p, q) => Math.max(0, Math.min(p.x1, q.x + q.w) - Math.max(p.x0, q.x)) * Math.max(0, Math.min(p.y1, q.y + q.h) - Math.max(p.y0, q.y));
  const far = (p, q) => Math.hypot(Math.max(q.x - p.x1, p.x0 - q.x - q.w, 0), Math.max(q.y - p.y1, p.y0 - q.y - q.h, 0));
  for (const b of bubbles) {
    const p = place(b);
    let best = 0;
    panels.forEach((q, i) => { const now = panels[best]; if (share(p, q) > share(p, now) || (!share(p, q) && !share(p, now) && far(p, q) < far(p, now))) best = i; });
    b.panel = best;
  }
  /** How surely `a` is read before `b`: above it, or beside it on the side where reading starts. */
  const before = (a, b) => {
    const p = place(a), q = place(b);
    const both = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0);
    const beside = both > Math.min(p.y1 - p.y0, q.y1 - q.y0) * 0.45;
    if (beside && (Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0)) < Math.min(p.x1 - p.x0, q.x1 - q.x0) * 0.4) return (rtl ? p.x0 + p.x1 > q.x0 + q.x1 : p.x0 + p.x1 < q.x0 + q.x1);
    return p.y0 + p.y1 < q.y0 + q.y1;
  };
  const out = [];
  for (let i = 0; i < panels.length; i++) {
    const left = bubbles.filter((b) => b.panel === i);
    while (left.length) {
      const last = out.at(-1);
      // “SO YOU WERE…” is followed by the one that goes on, when that is next to it.
      const next = last && last.panel === i && goesOn(last.text) && left.filter((b) => comesOn(b.text) && far(place(last), { ...b, ...(b.ink || {}) }) < 0.12).sort((a, b) => far(place(last), a.ink || a) - far(place(last), b.ink || b))[0];
      const pick = next || left.reduce((best, b) => { const n = left.filter((o) => o !== b && before(o, b)).length - (comesOn(b.text) ? 0 : 0.1); return !best || n < best.n ? { b, n } : best; }, null).b;
      out.push(pick);
      left.splice(left.indexOf(pick), 1);
    }
  }
  return out;
}
