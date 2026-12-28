// Chapters of one manga belong together. Home shows the manga once, at the place that was read last.
import { chapterIn } from './progress.js';
import { plainTitle } from './lists.js';
import { workOf } from './shelves.js';

const found = (book) => chapterIn(book.part || book.title, book.series);
const nameOf = (book) => workOf(book.work)?.title || book.series || chapterIn(book.title)?.name || '';
const numberOf = (book) => { const f = found(book); return f ? f.chapter || f.volume / 1000 : Infinity; };
export const isFinished = (b) => !!b.done || (b.opened > 0 && b.last >= b.pages - 1 && b.pages > 1);
/** On its last page right now. One that is being read again is not. */
export const atEnd = (b) => b.opened > 0 && b.last >= b.pages - 1 && b.pages > 1;
/** "Chapter 12", or the whole name when there is no number in it. */
export const partOf = (book) => { const f = found(book); return !f ? book.part || book.title : f.chapter ? `Chapter ${f.chapter}` : `Volume ${f.volume}`; };

/** [{ key, name, work, books, at, next }]: `at` is the chapter to open, and `next` says it has not been begun yet. */
export function groupsOf(books) {
  const groups = new Map();
  const named = new Map(books.filter((b) => b.work && nameOf(b)).map((b) => [plainTitle(nameOf(b)), `work:${b.work}`]));
  for (const book of books) {
    const name = plainTitle(nameOf(book));
    const key = book.work ? `work:${book.work}` : named.get(name) || (name && found(book) ? `name:${name}` : `book:${book.id}`);
    if (!groups.has(key)) groups.set(key, { key, books: [] });
    groups.get(key).books.push(book);
  }
  return [...groups.values()].map((g) => {
    g.books.sort((a, b) => numberOf(a) - numberOf(b) || a.added - b.added);
    const latest = g.books.filter((b) => b.opened).sort((a, b) => b.opened - a.opened)[0];
    const after = latest && atEnd(latest) && g.books.slice(g.books.indexOf(latest) + 1).find((b) => !isFinished(b));
    const work = workOf(g.books.find((b) => b.work)?.work);
    return { ...g, work, name: g.books.length > 1 ? nameOf(g.books[0]) || g.books[0].title : g.books[0].title, at: after || latest || g.books[0], next: !!after && !after.opened,
      opened: latest?.opened || 0, added: Math.max(...g.books.map((b) => b.added)), done: g.books.every(isFinished) };
  });
}

/** The same chapter saved twice: [{ keep, drop }]. The one read furthest stays, and keeps the furthest page. */
export function copiesIn(books) {
  const seen = new Map();
  for (const b of books) {
    const key = b.work && b.mark ? `${b.work}|${b.mark}|${b.lang}|${b.pages}` : b.origin ? `${b.origin}|${b.pages}` : '';
    if (key) seen.set(key, [...(seen.get(key) || []), b]);
  }
  return [...seen.values()].filter((same) => same.length > 1).map((same) => { const [keep, ...drop] = same.sort((a, b) => b.last - a.last || (b.opened || 0) - (a.opened || 0)); return { keep, drop }; });
}
