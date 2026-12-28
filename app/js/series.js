// What lies around the chapter being read: the ones before and after it, and new ones as they come out.
import { connected, open } from './sources.js';
import { added, change, inOrder, markOf, numberOf, shelfFor } from './shelves.js';
import { chapterIn } from './progress.js';
import { plainTitle } from './lists.js';
import { pool } from './finder.js';
import { recall, remember } from './ui.js';

let hooks = {}; // { books(), save({ source, title, chapter, work }, say) }
export const setUpSeries = (given) => { hooks = given; };

const lists = new Map(); // `${source}|${title}` -> { at, copy }
async function chaptersFrom(from, again = false) {
  const source = connected().find((s) => s.id === from?.source);
  if (!source) return null;
  const key = `${source.id}|${from.title.id}`;
  const old = lists.get(key);
  if (!again && old && Date.now() - old.at < 1800000) return old.copy;
  const copy = { source, title: from.title, chapters: await open(source).chapters(from.title) };
  lists.set(key, { at: Date.now(), copy });
  return copy;
}

const numberIn = (book) => { const found = chapterIn(book.part || book.title, book.series); return found ? found.chapter || found.volume / 1000 : null; };
const nameIn = (book) => plainTitle(book.series || chapterIn(book.title)?.name || '');

/** Every chapter of the series a book is in, first to last. Empty when it stands alone. */
export async function chaptersOf(book) {
  const books = hooks.books();
  const shelf = book.work && shelfFor(book.work);
  const copy = shelf?.from && navigator.onLine !== false ? await chaptersFrom(shelf.from).catch((error) => { console.warn(error); return null; }) : null;
  if (copy) {
    const list = inOrder(copy).filter((c) => !c.open);
    const rows = list.map((chapter) => {
      const origin = `${copy.source.id}|${chapter.id}`;
      const mark = markOf(chapter);
      return { key: origin, name: chapter.title, mark, here: origin === book.origin, read: !!shelf.read[mark], saved: books.some((b) => b.origin === origin && !b.away), open: (say = () => {}) => hooks.save({ source: copy.source, title: { ...copy.title, title: shelf.work.title }, chapter, work: book.work }, say) };
    });
    // Read from another source before: the same number is the same chapter.
    if (!rows.some((r) => r.here)) { const same = rows.find((r) => r.mark === book.mark); if (same) same.here = true; }
    if (rows.some((r) => r.here)) return rows;
  }
  const name = nameIn(book);
  if (!name) return [];
  return books.filter((b) => nameIn(b) === name && numberIn(b) !== null).sort((a, b) => numberIn(a) - numberIn(b))
    .map((b) => ({ name: b.part || b.title, mark: b.mark, here: b === book, read: !!b.done, saved: true, open: async () => b }));
}

/** The chapters that come next and are not on this device yet. */
export const comingUp = async (book, count) => { const list = await chaptersOf(book); const at = list.findIndex((c) => c.here); return at < 0 ? [] : list.slice(at + 1, at + 1 + count).filter((c) => !c.saved); };

/* ---------- New chapters ---------- */

const EVERY = 3 * 3600000;
export const lastLook = () => Number(recall('looked')) || 0;
export const dueForLook = () => Date.now() - lastLook() > EVERY;

/** Looks for new chapters of every title in the library. Resolves with [{ work, chapters, copy }]. */
export async function lookForNew(onStep = () => {}) {
  const titles = added().filter((t) => t.from && connected().some((s) => s.id === t.from.source));
  const news = [];
  let done = 0;
  await pool(titles, async (t) => {
    try {
      const copy = await chaptersFrom(t.from, true);
      const list = inOrder(copy).filter((c) => !c.open);
      const marks = list.map(markOf);
      const known = new Set(t.marks || marks);
      const fresh = list.filter((c) => !known.has(markOf(c)) && !t.read[markOf(c)]);
      const now = shelfFor(t.id);
      if (now && marks.length) await change(now.work, { marks, fresh: [...new Set([...(now.fresh || []), ...fresh.map(markOf)])].filter((m) => marks.includes(m)), ...(fresh.length && { freshAt: Date.now() }) });
      if (fresh.length) news.push({ work: t.work, chapters: fresh, copy });
    } catch (error) { console.warn(t.work.title, error); }
    onStep(++done, titles.length);
  });
  remember('looked', Date.now());
  return news;
}
/** Titles with chapters that came out since they were last looked at. */
export const withNews = () => added().filter((t) => t.fresh?.length).sort((a, b) => (b.freshAt || 0) - (a.freshAt || 0));
export const nameOfMark = (mark) => (mark.startsWith('#') ? `Chapter ${mark.slice(1)}` : mark);
export { numberOf };
