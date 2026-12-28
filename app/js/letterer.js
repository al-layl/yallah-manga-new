// Letters a translation into its bubble the way a comic letterer would: about the size of the original
// lettering, in short balanced lines that follow the bubble's shape, with air around them.
const FONTS = { ar: "600 {s}px 'Playpen Sans Arabic'", ja: "600 {s}px 'Hiragino Maru Gothic ProN','Zen Maru Gothic','Hiragino Sans','Yu Gothic','Noto Sans JP',sans-serif", ko: "600 {s}px 'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif", zh: "600 {s}px 'PingFang SC','Microsoft YaHei','Noto Sans SC',sans-serif" };
const LATIN = "700 {s}px 'Comic Neue','Playpen Sans Arabic'";
// Arabic letters are drawn smaller within their size, and need more room above and below.
const LOOK = { ar: { grow: 1.62, line: 1.34 }, ja: { grow: 1.12, line: 1.24 }, ko: { grow: 1.2, line: 1.24 }, zh: { grow: 1.12, line: 1.24 } };
const PLAIN = { grow: 1.5, line: 1.12 };

export const fontOf = (language, size) => (FONTS[language] || LATIN).replace('{s}', size);
export const lineOf = (language) => (LOOK[language] || PLAIN).line;
const pen = document.createElement('canvas').getContext('2d');

let ready = null;
/** The lettering fonts, loaded once. Resolves even when they cannot be had. */
export const loadFonts = () => (ready ||= Promise.all([...document.fonts].filter((f) => /Playpen|Comic Neue/.test(f.family)).map((f) => f.load().catch(() => null))));

/** Cuts pieces into lines. A line never starts with punctuation, so that stays with the word before it. */
function chunksOf(parts, spaced) {
  const out = [];
  parts.forEach((part, i) => {
    const word = /[\p{L}\p{N}]/u.test(part);
    if (/^\s+$/.test(part)) { if (out.length) out.at(-1).space = true; return; }
    // French puts a space before ! and ?, which still may not start a line.
    if (spaced && out.at(-1)?.space && /^[!?؟:;»…]+$/.test(part)) { Object.assign(out.at(-1), { text: out.at(-1).text + '\u00a0' + part, last: i, space: false }); return; }
    if (out.length && (spaced ? !out.at(-1).space : !word || !/[\p{L}\p{N}]/u.test(out.at(-1).text.at(-1)) && /[「『（(]/.test(out.at(-1).text.at(-1)))) { out.at(-1).text += part; out.at(-1).last = i; return; }
    out.push({ text: part, first: i, last: i, space: false });
  });
  return out;
}

/**
 * Finds the size and the lines. `room` is { w, h, square, dx, dy }: the bubble in pixels, whether it is a box,
 * and how far the lettering's middle is from the bubble's. Gives { size, breaks: Set of part indexes that end a line, fits }.
 */
export function layOut(parts, language, room, letter, { least = 7, most = 26 } = {}) {
  const spaced = !['ja', 'zh'].includes(language);
  const chunks = chunksOf(parts, spaced);
  const { grow, line } = LOOK[language] || PLAIN;
  const wanted = Math.min(most, Math.max(least + 1, letter * grow));
  // How wide a line can be when its outer edge is `y` away from the bubble's middle.
  const across = (y) => {
    const side = room.w / 2 - Math.abs(room.dx || 0);
    if (room.square) return side * 2 * 0.9;
    const share = Math.min(1, Math.abs(y + (room.dy || 0)) / (room.h / 2));
    return side * 2 * 0.93 * Math.sqrt(Math.max(0, 1 - share ** 2.3));
  };
  pen.font = fontOf(language, 100);
  const widths = chunks.map((c) => pen.measureText(c.text).width / 100);
  const gap = spaced ? pen.measureText(' ').width / 100 : 0;
  const width = (from, to) => { let sum = 0; for (let i = from; i < to; i++) sum += widths[i] + (i > from && chunks[i - 1].space ? gap : 0); return sum; };
  let best = null;
  for (let size = wanted; size >= least; size -= 0.5) {
    const tall = size * line;
    const many = Math.min(chunks.length, Math.floor((room.h * (room.square ? 0.92 : 0.9)) / tall));
    for (let n = 1; n <= Math.max(1, many); n++) {
      const limits = Array.from({ length: n }, (_, i) => { const top = (i - n / 2) * tall; return across(Math.max(Math.abs(top), Math.abs(top + tall)) * Math.sign(top + tall / 2 || 1)) / size; });
      // The most even lines that fit: each as close as can be to an equal share.
      const share = width(0, chunks.length) / n;
      const cost = Array.from({ length: n + 1 }, () => Array(chunks.length + 1).fill(Infinity));
      const from = cost.map((row) => row.map(() => 0));
      cost[0][0] = 0;
      for (let l = 1; l <= n; l++) for (let to = l; to <= chunks.length - (n - l); to++) for (let at = l - 1; at < to; at++) {
        if (cost[l - 1][at] === Infinity) continue;
        const w = width(at, to);
        if (w > limits[l - 1]) continue;
        const c = cost[l - 1][at] + (w - share) ** 2 + (to - at === 1 && widths[at] < 1 && n > 1 ? share * 0.25 : 0); // a tiny word alone looks lost
        if (c < cost[l][to]) { cost[l][to] = c; from[l][to] = at; }
      }
      if (cost[n][chunks.length] === Infinity) continue;
      // Of the ways that fit, the one shaped most like the bubble.
      const shape = (share * size) / (n * tall);
      const score = Math.abs(Math.log(shape / ((room.w / room.h) * (room.square ? 1 : 1.05)))) + Math.sqrt(cost[n][chunks.length] / n) / share;
      if (!best || score < best.score) {
        const breaks = new Set();
        for (let l = n, to = chunks.length; l > 1; l--) { to = from[l][to]; breaks.add(chunks[to - 1].last); }
        best = { size, breaks, score, fits: true, wanted, lines: n };
      }
    }
    if (best) return best;
  }
  // Smaller than is comfortable still beats lettering that runs out of its bubble.
  if (least > 5) return { ...layOut(parts, language, room, letter, { least: 5, most: least }), wanted };
  return { size: least, breaks: new Set(), fits: false, wanted };
}
