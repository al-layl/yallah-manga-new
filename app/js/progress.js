// Finishing a chapter here moves it up on every reading list you are signed in to.
// Nothing is queued: what you finished is compared with what each site was told, so a
// failed or offline update is simply tried again. Progress on a site is never lowered.
import { put } from './db.js';
import { recall, remember } from './ui.js';
import { SITES, linked, sameTitle, plainTitle, read, search, write } from './lists.js';

export const automatic = () => recall('track') !== 'off';
export const setAutomatic = (on) => remember('track', on ? 'on' : 'off');

const NUMBER = '(\\d+(?:\\.\\d+)?)';
const CHAPTER = new RegExp(`(?:^|[^\\p{L}])(?:chapter|chap|ch|episode|ep|глава|cap[íi]tulo|cap|chapitre|kapitel|الفصل|فصل)[\\s._-]*${NUMBER}|(?:^|[\\s_-])c${NUMBER}(?=\\D|$)|第\\s*${NUMBER}\\s*[話话章]|제?\\s*${NUMBER}\\s*화|#\\s*${NUMBER}`, 'iu');
const VOLUME = new RegExp(`(?:^|[^\\p{L}])(?:volume|vol|tome|band|tomo|المجلد|مجلد)[\\s._-]*${NUMBER}|(?:^|[\\s_-])v${NUMBER}(?=\\D|$)|第?\\s*${NUMBER}\\s*[巻卷]|제?\\s*${NUMBER}\\s*권`, 'iu');
const numberIn = (match) => (match ? Math.floor(Number(match.slice(1).find(Boolean))) : 0);

/** "Storm Night, Vol. 2 Ch. 12.5" -> { name: 'Storm Night', chapter: 12, volume: 2 }. Null when there is no number to go by. */
export function chapterIn(text, series = '') {
  const inside = series && text.toLowerCase().startsWith(series.toLowerCase());
  const rest = inside ? text.slice(series.length) : text;
  const chapter = rest.match(CHAPTER) || rest.match(series ? /^[\s,:._-]*(\d+(?:\.\d+)?)(?=\D|$)/ : /\s[-–]\s*(\d+(?:\.\d+)?)\s*$|\s(0\d+)\s*$/);
  const volume = rest.match(VOLUME);
  if (!chapter && !volume) return null;
  const at = Math.min(chapter?.index ?? Infinity, volume?.index ?? Infinity);
  const name = series || text.slice(0, at).replace(/[\s,:._\-–([]+$/, '');
  return plainTitle(name) ? { name, chapter: numberIn(chapter), volume: numberIn(volume) } : null;
}

/** The furthest finished chapter and volume of each series on this device. `titles` adds what was marked read by hand. */
export function finishedHere(books, titles = []) {
  const out = new Map();
  for (const { work, read, caught = 0 } of titles) {
    const chapter = Math.max(0, ...Object.keys(read || {}).map((m) => Math.floor(Number(m.match(/^#(\d+(?:\.\d+)?)$/)?.[1]) || 0)));
    // What came from a list is not sent back out. Only reading further than that is news.
    if (chapter > caught) out.set(plainTitle(work.title), { name: work.title, chapter, volume: 0 });
  }
  for (const book of books) {
    const found = book.done && chapterIn(book.part || book.title, book.series);
    if (!found) continue;
    const key = plainTitle(found.name);
    const had = out.get(key) || { ...found, chapter: 0, volume: 0 };
    out.set(key, { ...had, chapter: Math.max(had.chapter, found.chapter), volume: Math.max(had.volume, found.volume) });
  }
  return out;
}

async function matchFor(list, key, name) {
  if (list.matches[key]) return list.matches[key];
  const own = list.entries.filter((e) => sameTitle(e, name));
  if (own.length === 1) return (list.matches[key] = String(own[0].id));
  if (list.asks[key]) return null;
  const found = await search(list, name);
  const same = found.filter((e) => sameTitle(e, name));
  if (same.length === 1) return (list.matches[key] = String(same[0].id));
  list.asks[key] = { name, options: (same.length ? same : found).slice(0, 6) };
  return null;
}

/** Which title this is, chosen by hand. An empty id means none of them. */
export async function choose(list, key, id) {
  list.matches[key] = id || 'none';
  delete list.asks[key];
  await put('lists', list);
}

let running = null;
/** Tells every signed-in site what was finished. Resolves with { moved: [{site, name, text}], failed: [{site, error}] }. */
export function sync(books, titles) {
  running = (running || Promise.resolve()).catch(() => {}).then(() => run(books, titles));
  return running;
}
async function run(books, titles) {
  const moved = [];
  const failed = [];
  const here = finishedHere(books, titles);
  for (const list of linked().filter((l) => l.auth)) {
    const site = SITES[list.kind].name;
    list.matches ||= {}; list.asks ||= {}; list.sent ||= {};
    try {
      for (const [key, { name, chapter, volume }] of here) {
        const told = list.sent[key] || { chapter: 0, volume: 0 };
        if (chapter <= told.chapter && volume <= told.volume) continue;
        const id = await matchFor(list, key, name);
        if (!id || id === 'none') continue;
        const now = await read(list, id);
        const next = { chapter: Math.max(chapter, now.chapter), volume: Math.max(volume, now.volume) };
        if (next.chapter > now.chapter || next.volume > now.volume) {
          const ended = (now.total && next.chapter >= now.total) || (now.totalVolumes && next.volume >= now.totalVolumes);
          next.state = ended || now.state === 'done' ? 'done' : 'reading';
          await write(list, id, next, now);
          const text = next.chapter > now.chapter ? `chapter ${next.chapter}` : `volume ${next.volume}`;
          moved.push({ site, name, text });
          list.latest = { name, text, at: Date.now() };
          const entry = list.entries.find((e) => String(e.id) === String(id));
          if (entry) Object.assign(entry, { progress: next.chapter, state: next.state });
          else list.entries.push({ id, title: now.title || name, other: [name], state: next.state, progress: next.chapter, total: now.total || 0, cover: now.cover || '' });
        }
        list.sent[key] = { chapter, volume };
      }
    } catch (error) { failed.push({ site, error }); }
    if (linked().includes(list)) await put('lists', list);
  }
  return { moved, failed };
}
