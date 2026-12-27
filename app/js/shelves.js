// The titles someone added or opened, what they have read of them, and where they read them.
import { all, put, remove } from './db.js';
import { plainTitle } from './lists.js';

let kept = new Map();
export async function loadShelves() { kept = new Map((await all('titles')).map((t) => [t.id, t])); }

/** The number in a chapter's name, or null: "Ch. 12.5" is 12.5. */
export function numberOf(chapter) {
  if (Number.isFinite(chapter.number) && chapter.number > 0) return chapter.number;
  const text = chapter.title || '';
  const found = text.match(/(?:chapter|chap|ch|episode|ep|第|#)[\s._-]*(\d+(?:\.\d+)?)/i) || text.match(/(\d+(?:\.\d+)?)\s*(?:話|话|章|화)/) || text.match(/^\s*(\d+(?:\.\d+)?)\s*(?:$|[-:–])/);
  return found ? Number(found[1]) : null;
}
/** Kept by number where there is one, so changing source keeps your place. */
export const markOf = (chapter) => { const n = numberOf(chapter); return n === null ? plainTitle(chapter.title) || String(chapter.id) : `#${n}`; };

export const shelfOf = (work) => kept.get(work.key) || null;
export async function change(work, fields) {
  const now = { id: work.key, read: {}, ...kept.get(work.key), work, ...fields };
  kept.set(work.key, now);
  await put('titles', now);
  return now;
}
export const added = () => [...kept.values()].filter((t) => t.added).sort((a, b) => (b.last || b.added) - (a.last || a.added));
export async function forgetTitle(work) {
  const now = kept.get(work.key);
  if (!now) return;
  if (Object.keys(now.read).length || now.level !== undefined) return change(work, { added: 0 });
  kept.delete(work.key);
  await remove('titles', work.key);
}
export async function mark(work, chapters, on) {
  const read = { ...(kept.get(work.key)?.read || {}) };
  for (const c of chapters) { if (on) read[markOf(c)] = Date.now(); else delete read[markOf(c)]; }
  return change(work, { read });
}
/** For the reader, which knows a title only by its key. */
export async function markRead(key, name) { const t = kept.get(key); if (t) await change(t.work, { read: { ...t.read, [name]: Date.now() } }); }
export async function setLevel(key, level) { const t = kept.get(key); if (t) await change(t.work, { level }); }
export const workOf = (key) => kept.get(key)?.work || null;
