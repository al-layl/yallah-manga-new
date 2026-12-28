// The raccoon in each of its poses (pictures in img/), and a few plain icons.
import { el } from './ui.js';

const pose = (name) => `<img src="img/${name}.webp" alt="">`;
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export const DOODLES = {
  sneak: pose('sneak'),
  reading: pose('read'),
  got: pose('got'),
  asleep: pose('nap'),
  empty: pose('empty'),
  box: pose('box'),
  face: pose('face'),
  file: icon('M6 3h8l5 5v13H6zM14 3v5h5M12.500 18v-6M10 14.500l2.500-2.500 2.500 2.500'),
  link: icon('M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1'),
  shelf: icon('M5 4h4v16H5zM9 7h4v13H9zM13.500 8.500l3.700-1 3.300 12-3.700 1z'),
  check: icon('M5 12.500l4.500 4.500L19 7.500'),
};

/** What a list shows when there is nothing in it. */
export const blank = (name, text, tag = 'div') => el(tag, { className: 'empty' }, el('i', { className: 'pal', innerHTML: DOODLES[name] }), el('p', { textContent: text }));

/** Puts each drawing where the page asks for it: <i data-doodle="file">. */
export const drawDoodles = (root = document) => root.querySelectorAll('[data-doodle]').forEach((n) => { n.innerHTML = DOODLES[n.dataset.doodle]; });
