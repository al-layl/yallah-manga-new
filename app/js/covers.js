// Original cover drawings for the sample titles on Discover, in flat blocks of colour with ink lines.
const INK = '#0c0b0a';
// The app's three colours, dealt in different orders: [ground, line, spot]
const RED = '#ff5a43';
const CREAM = '#f6efd8';
const TONES = [[RED, INK, CREAM], [CREAM, INK, RED], [INK, CREAM, RED], [CREAM, RED, INK]];

const rain = (c) => [[14, 10], [44, 4], [82, 14], [108, 34], [24, 52], [62, 40], [98, 78], [10, 92]].map(([x, y]) => `<path d="M${x} ${y}l-7 22" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`).join('');
const burst = (x, y, r, c, n = 28) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  const near = r * (i % 2 ? 1.05 : 1.25);
  return `<path d="M${x + Math.cos(a - 0.03) * 200} ${y + Math.sin(a - 0.03) * 200}L${x + Math.cos(a) * near} ${y + Math.sin(a) * near}L${x + Math.cos(a + 0.03) * 200} ${y + Math.sin(a + 0.03) * 200}z" fill="${c}"/>`;
}).join('');

// Each takes (ground, line, spot, dots) on a 120 by 180 sheet.
const ART = {
  cat: (g, l, s, d) => `<rect width="120" height="180" fill="${d}"/><circle cx="60" cy="70" r="44" fill="${s}"/>${rain(l)}<path d="M22 180c-4-44 4-66 16-78l-4-34 22 17h20l22-17-4 34c12 12 20 34 16 78z" fill="${l}"/><ellipse cx="50" cy="112" rx="6" ry="8" fill="${g}"/><ellipse cx="78" cy="112" rx="6" ry="8" fill="${g}"/><ellipse cx="51" cy="113" rx="2" ry="6.500" fill="${l}"/><ellipse cx="77" cy="113" rx="2" ry="6.500" fill="${l}"/><path d="M60 126l4 4 4-4" fill="none" stroke="${g}" stroke-width="2" stroke-linecap="round"/>`,
  moon: (g, l, s, d) => `<circle cx="74" cy="62" r="42" fill="${s}"/><circle cx="60" cy="50" r="6" fill="${d}"/><circle cx="88" cy="74" r="10" fill="${d}"/><path d="M0 180v-34l30-34 20 20 26-32 44 46v34z" fill="${l}"/><path d="M0 180v-14l40-18 34 14 46-22v40z" fill="${d}"/><path d="M20 78l34-12-10 30-8-11z" fill="${g}" stroke="${l}" stroke-width="2.500" stroke-linejoin="round"/>`,
  wave: (g, l, s, d) => `<rect width="120" height="90" fill="${d}"/><circle cx="34" cy="44" r="20" fill="${s}"/><path d="M0 180V96c20-30 58-44 86-24 18 13 16 34 2 36-10 1-14-8-9-14-22 2-24 30 0 40 16 7 30 6 41 0v46z" fill="${l}"/><path d="M6 118c18-22 38-32 58-32M8 140c14-16 26-24 40-28M20 164c30 8 66 8 100-4" fill="none" stroke="${g}" stroke-width="3" stroke-linecap="round"/>`,
  duel: (g, l, s) => `${burst(60, 84, 34, l)}<path d="M20 146L96 26l6 4-70 122z" fill="${s}" stroke="${l}" stroke-width="2.500" stroke-linejoin="round"/><path d="M100 146L24 26l-6 4 70 122z" fill="${g}" stroke="${l}" stroke-width="2.500" stroke-linejoin="round"/><path d="M18 138l24 14M102 138l-24 14" stroke="${l}" stroke-width="7" stroke-linecap="round"/>`,
  train: (g, l, s, d) => `<rect width="120" height="118" fill="${d}"/><path d="M0 118h120v62H0z" fill="${g}"/><path d="M60 118L-20 180M60 118l80 62M60 118l-26 62M60 118l26 62" stroke="${l}" stroke-width="3"/><rect x="32" y="48" width="56" height="78" rx="12" fill="${l}"/><rect x="39" y="58" width="42" height="28" rx="4" fill="${s}"/><circle cx="45" cy="106" r="5" fill="${g}"/><circle cx="75" cy="106" r="5" fill="${g}"/><path d="M60 58v28" stroke="${l}" stroke-width="3"/>`,
  olive: (g, l, s, d) => `<circle cx="60" cy="78" r="50" fill="${d}"/><path d="M60 180V48" stroke="${l}" stroke-width="4"/>${[[38, 66, 30], [82, 56, -30], [36, 100, 30], [84, 92, -30], [38, 134, 30], [82, 128, -30]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="22" ry="7.500" fill="${l}" transform="rotate(${a} ${x} ${y})"/>`).join('')}<ellipse cx="60" cy="38" rx="7.500" ry="20" fill="${l}"/><circle cx="74" cy="110" r="9" fill="${s}" stroke="${l}" stroke-width="2.500"/><circle cx="46" cy="84" r="8" fill="${s}" stroke="${l}" stroke-width="2.500"/>`,
  city: (g, l, s, d) => `<circle cx="84" cy="46" r="24" fill="${s}"/><path d="M0 180V96h18V70h22v34h14V44h26v66h14V82h26v98z" fill="${d}"/><path d="M0 180v-50h26v-18h24v30h22v-24h24v18h24v44z" fill="${l}"/>${[[8, 140], [34, 122], [34, 136], [80, 130], [80, 144], [102, 148]].map(([x, y]) => `<rect x="${x}" y="${y}" width="7" height="7" fill="${g}"/>`).join('')}`,
  ghost: (g, l, s, d) => `<rect width="120" height="180" fill="${l}"/><circle cx="60" cy="84" r="58" fill="${d}"/><path d="M26 152V84c0-24 14-40 34-40s34 16 34 40v68l-11-12-12 12-11-12-11 12-12-12z" fill="${g}"/><ellipse cx="48" cy="86" rx="5" ry="8" fill="${l}"/><ellipse cx="72" cy="86" rx="5" ry="8" fill="${l}"/><ellipse cx="60" cy="106" rx="5" ry="7" fill="${l}"/><circle cx="96" cy="34" r="9" fill="${s}"/><circle cx="24" cy="48" r="5" fill="${s}"/>`,
  kite: (g, l, s, d) => `<path d="M0 60c30-14 60 10 120-6v80c-40 14-80-10-120 4z" fill="${d}"/><path d="M66 18l34 38-34 48-34-48z" fill="${s}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M66 18v86M32 56h68" stroke="${l}" stroke-width="2.500"/><path d="M66 104c-26 20 4 34-8 52-4 8-10 14-12 24" fill="none" stroke="${l}" stroke-width="2.500"/><path d="M52 122l-10-4 2 11zM60 146l11-3-5 10z" fill="${l}"/>`,
  robot: (g, l, s, d) => `<rect width="120" height="180" fill="${d}"/><path d="M14 180v-26c0-18 14-28 46-28s46 10 46 28v26z" fill="${l}"/><rect x="26" y="42" width="68" height="70" rx="16" fill="${g}" stroke="${l}" stroke-width="4"/><rect x="36" y="62" width="48" height="20" rx="10" fill="${l}"/><circle cx="50" cy="72" r="5" fill="${s}"/><circle cx="70" cy="72" r="5" fill="${s}"/><path d="M48 98h24M60 42V24" stroke="${l}" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="20" r="7" fill="${s}" stroke="${l}" stroke-width="3"/><path d="M60 126v54" stroke="${g}" stroke-width="3"/>`,
};

let count = 0;
export function cover(art, tone) {
  const [ground, line, spot] = TONES[tone % TONES.length];
  const id = `dots${++count}`;
  return `<svg viewBox="0 0 120 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="${ground}"/><circle cx="2.5" cy="2.5" r="1.35" fill="${line}"/></pattern></defs><rect width="120" height="180" fill="${ground}"/>${ART[art](ground, line, spot, `url(#${id})`)}</svg>`;
}
