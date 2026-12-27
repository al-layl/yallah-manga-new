// Draws a word split into its core and the pieces around it, each in its own colour,
// with a line on what each piece does.
import { el } from './ui.js';

export const worthShowing = (parts) => !!parts && (parts.length > 1 || !!parts[0]?.note);

export function drawParts(parts, lang) {
  const word = el('p', { className: 'pieces', lang, dir: 'auto' }, ...parts.map((p) => el('span', { className: `k-${p.kind}`, textContent: p.text })));
  const notes = parts.filter((p) => p.note).map((p) => el('li', {}, el('b', { className: `k-${p.kind}`, lang, textContent: p.text }), el('span', { textContent: p.note })));
  return [word, el('ul', { className: 'notes' }, ...notes)];
}
