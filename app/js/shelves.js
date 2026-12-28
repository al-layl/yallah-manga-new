// The titles someone added or opened, what they have read of them, and where they read them.
import { all, put, putMany, remove } from './db.js';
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

/** Chapters from the first to the last. Most places list the newest first. */
export function inOrder(copy) {
  if (!copy?.chapters) return [];
  if (copy.order) return copy.order;
  const numbered = copy.chapters.map((c) => ({ c, n: numberOf(c) }));
  const most = numbered.filter((x) => x.n !== null).length > numbered.length * 0.7;
  copy.order = most ? numbered.map((x, i) => ({ ...x, i })).sort((a, b) => (a.n ?? a.i / 1e6) - (b.n ?? b.i / 1e6) || b.i - a.i).map((x) => x.c) : copy.chapters;
  return copy.order;
}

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
  // One that came from a reading list is only hidden, or the next look at the list would bring it back.
  if (Object.keys(now.read).length || now.level !== undefined || now.lists) return change(work, { added: 0, hidden: !!now.lists });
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
export const shelfFor = (key) => kept.get(key) || null;
/** What is worth keeping of a title in a source, so its chapters can be asked for again later. */
export const plainOf = (thing) => Object.fromEntries(Object.entries(thing).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)));
/** How many chapters are waiting, from the last time they were listed. */
export const unreadIn = (t) => (t.marks || []).filter((m) => !t.read[m]).length;
/** Puts titles from a backup next to what is here. Nothing that was read becomes unread. */
export async function bringTitles(list) {
  for (const t of list) {
    const now = kept.get(t.id);
    const next = now ? { ...t, ...now, added: now.added || t.added, place: (now.last || 0) >= (t.last || 0) ? now.place : t.place, last: Math.max(now.last || 0, t.last || 0), read: { ...t.read, ...now.read } } : t;
    kept.set(t.id, next);
    await put('titles', next);
  }
}
/** Writes many titles at once, each { work, ...fields }. */
export async function changeMany(list) {
  const next = list.map(({ work, ...fields }) => ({ id: work.key, read: {}, ...kept.get(work.key), work, ...fields }));
  for (const t of next) kept.set(t.id, t);
  await putMany('titles', next);
}
export const everyTitle = () => [...kept.values()];
