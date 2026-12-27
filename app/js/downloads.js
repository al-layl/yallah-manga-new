// What is saved on this device, how much room it takes, and what the app may save or clear by itself.
import { $, el, ask, recall } from './ui.js';
import { get, put } from './db.js';
import { blank } from './doodles.js';

let hooks = {}; // { books(), remove(list), open(book), cover(book) }
export const setUpDownloads = (given) => { hooks = given; };

const size = (bytes) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : bytes >= 1e6 ? `${Math.round(bytes / 1e6)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);
export const canTellWifi = () => !!navigator.connection && 'type' in navigator.connection;
/** Whether something may be saved without being asked for right now. */
export const mayFetch = () => navigator.onLine !== false && !navigator.connection?.saveData && !(recall('wifi-only') !== 'off' && canTellWifi() && !['wifi', 'ethernet'].includes(navigator.connection.type));

async function weigh(book) {
  if (book.size) return book.size;
  let total = 0;
  for (let i = 0; i < book.pages; i++) {
    const page = await get('pages', `${book.id}:${i}`);
    total += page?.blob?.size || JSON.stringify(page?.bubbles || '').length;
  }
  book.size = total;
  await put('books', book);
  return total;
}

export async function drawDownloads() {
  const books = [...hooks.books()].sort((a, b) => (b.opened || b.added) - (a.opened || a.added));
  $('wifi-row').hidden = !canTellWifi();
  const done = books.filter((b) => b.done && b.origin);
  $('clear-done').hidden = !done.length;
  $('clear-done').textContent = `Clear ${done.length} you’ve finished`;
  $('clear-done').onclick = async () => {
    if (!(await ask(`Take ${done.length === 1 ? `“${done[0].title}”` : `${done.length} finished chapters`} off this device? They stay marked as read, and you can download them again.`, 'Clear', 'Keep'))) return;
    await hooks.remove(done);
    drawDownloads();
  };
  if (!books.length) { $('saved-total').textContent = ''; return $('saved-list').replaceChildren(el('li', {}, blank('empty', 'Nothing is saved yet.'))); }
  const labels = new Map();
  $('saved-list').replaceChildren(...books.map((book) => {
    const note = el('small', { textContent: '…' });
    labels.set(book, note);
    const bin = el('button', { className: 'icon bin', innerHTML: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>', onclick: async () => {
      if (!(await ask(`Delete “${book.title}” from this device? Saved words stay in Vocab.`))) return;
      await hooks.remove([book]);
      drawDownloads();
    } });
    bin.setAttribute('aria-label', `Delete ${book.title}`);
    return el('li', {}, el('button', { className: 'saved', onclick: () => hooks.open(book) }, el('span', { className: 'cover' }, hooks.cover(book)), el('span', {}, book.title, note)), bin);
  }));
  let total = 0;
  for (const book of books) {
    const own = await weigh(book).catch(() => 0);
    total += own;
    labels.get(book).textContent = [size(own), book.done ? 'Finished' : book.opened ? `Page ${book.last + 1} of ${book.pages}` : `${book.pages} ${book.pages === 1 ? 'page' : 'pages'}`].join(' · ');
  }
  const room = await navigator.storage?.estimate?.().catch(() => null);
  $('saved-total').textContent = `${size(total)} of reading${room?.quota && room.usage > total ? `. The app uses ${size(room.usage)} in all, translators included, and may use up to ${size(room.quota)}` : ''}.`;
}
