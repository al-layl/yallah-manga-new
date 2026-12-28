// One file with everything that would be missed: words with their cards and pictures, titles, progress and settings.
// Sign-ins, passwords and keys are never in it, and neither are the pages, which are large and can be added again.
import { all, put } from './db.js';
import { bringTitles } from './shelves.js';
import { recall, remember } from './ui.js';

const KIND = 'yallamanga-backup';
// Only settings named here are saved, so nothing secret can slip in when a new one is added.
const SETTINGS = ['look', 'motion', 'page-turn', 'sort', 'study-days', 'word-goal', 'swipe', 'target', 'text-size', 'line-space', 'paper', 'auto-next', 'awake', 'save-ahead', 'save-new', 'wifi-only', 'clear-read', 'card-design', 'track', 'layouts', 'held', 'guide', ...['ar', 'es', 'fr', 'pt', 'de', 'ja', 'ko', 'zh', 'en'].map((lang) => `known-${lang}`)];
const ANKI = ['way', 'deck', 'type', 'front', 'back', 'auto', 'lead', 'split', 'model', 'map', 'twice', 'tags', 'study'];
const problem = (message) => Object.assign(new Error(message), { plain: true });
const read = (key) => { try { return JSON.parse(recall(key)); } catch { return null; } };
const dates = ['due', 'last_review'];

export const keyOf = (book) => book.origin || `${book.title}|${book.pages}`;

export async function makeBackup(words, books) {
  const zip = new JSZip();
  const saved = [];
  for (const { image, ...word } of words) {
    if (image) { const name = `pictures/${word.id}.${/png/.test(image.type) ? 'png' : 'jpg'}`; zip.file(name, await image.arrayBuffer(), { compression: 'STORE' }); word.picture = name; }
    saved.push(word);
  }
  const anki = read('anki');
  const data = {
    kind: KIND, version: 1, made: new Date().toISOString(), words: saved, titles: await all('titles'),
    progress: Object.fromEntries(books.filter((b) => b.opened).map((b) => [keyOf(b), { last: b.last, opened: b.opened, done: !!b.done }])),
    // A place that needs a password has to be connected again by hand.
    sources: (await all('sources')).filter((s) => !s.key && !s.user),
    settings: Object.fromEntries(SETTINGS.filter((k) => recall(k) !== null).map((k) => [k, recall(k)])),
    anki: anki && Object.fromEntries(ANKI.filter((k) => k in anki).map((k) => [k, anki[k]])),
  };
  zip.file('yallamanga.json', JSON.stringify(data));
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

/** Reads a backup without changing anything yet. */
export async function openBackup(file) {
  let zip;
  let data;
  try {
    zip = await JSZip.loadAsync(file);
    data = JSON.parse(await zip.file('yallamanga.json').async('string'));
  } catch { throw problem('That is not a YallaManga backup.'); }
  if (data.kind !== KIND || !Array.isArray(data.words) || !Array.isArray(data.titles)) throw problem('That is not a YallaManga backup.');
  if (data.version > 1) throw problem('That backup is from a newer YallaManga. Update the app first.');
  return { zip, data };
}

const studiedAt = (w) => new Date(w.card?.last_review || 0).getTime() || 0;
/** Puts a backup next to what is here. Of a word in both, the one studied last stays. Resolves with { words, titles }. */
export async function restore({ zip, data }, here) {
  const own = new Map(here.map((w) => [`${w.lang}|${w.word}`, w]));
  let added = 0;
  for (const { picture, ...word } of data.words) {
    if (!word.id || !word.word || !word.lang) continue;
    const old = own.get(`${word.lang}|${word.word}`);
    if (old && studiedAt(old) >= studiedAt(word)) continue;
    if (word.card) for (const d of dates) if (word.card[d]) word.card[d] = new Date(word.card[d]);
    const inside = picture && zip.file(picture);
    const image = inside ? new Blob([await inside.async('arraybuffer')], { type: /png$/.test(picture) ? 'image/png' : 'image/jpeg' }) : old?.image;
    await put('words', { ...word, id: old?.id || word.id, ...(image && { image }) });
    if (!old) added++;
  }
  await bringTitles(data.titles.filter((t) => t.id && t.work?.key && t.read));
  const known = new Set((await all('sources')).map((s) => s.id));
  for (const s of data.sources || []) if (s.id && s.url && !known.has(s.id)) await put('sources', s);
  for (const k of SETTINGS) if (typeof data.settings?.[k] === 'string') remember(k, data.settings[k]);
  if (data.anki) remember('anki', JSON.stringify({ ...read('anki'), ...Object.fromEntries(ANKI.filter((k) => k in data.anki).map((k) => [k, data.anki[k]])) }));
  remember('left-off', JSON.stringify({ ...read('left-off'), ...data.progress }));
  return { words: added, titles: data.titles.filter((t) => t.added).length };
}

/** Where the reader was in something that was just added again. */
export function leftOff(book) {
  const was = read('left-off')?.[keyOf(book)];
  if (was && !book.opened) Object.assign(book, { last: Math.min(was.last, book.pages - 1), opened: was.opened, done: was.done });
  return book;
}
