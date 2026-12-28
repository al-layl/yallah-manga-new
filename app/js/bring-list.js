// A whole reading list from another site becomes titles here, each caught up to the chapter it says.
// From then on progress.js moves the site up as chapters are finished here.
import { put } from './db.js';
import { worksOf } from './catalog.js';
import { everyTitle, changeMany, shelfFor } from './shelves.js';
import { plainTitle } from './lists.js';

const top = (read) => Math.max(0, ...Object.keys(read || {}).map((m) => Math.floor(Number(m.match(/^#(\d+(?:\.\d+)?)$/)?.[1]) || 0)));

/** Resolves with { added, moved }: titles that are new here, and ones that moved to a later chapter. */
export async function bringList(list, onStep = () => {}) {
  const { kind, entries } = list;
  // AniList knows MyAnimeList's numbers too, so both give covers, genres and the page of the title.
  const known = ['anilist', 'mal'].includes(kind) ? await worksOf(entries.map((e) => e.id), kind === 'mal', onStep).catch((error) => { console.warn(error); return new Map(); }) : new Map();
  const names = new Map();
  for (const t of everyTitle()) for (const n of [t.work.title, ...(t.work.names || [])]) if (plainTitle(n)) names.set(plainTitle(n), t.id);
  const write = new Map();
  let added = 0;
  let moved = 0;
  list.matches ||= {};
  for (const entry of entries) {
    const found = known.get(Number(entry.id));
    const same = [entry.title, ...entry.other].map((n) => names.get(plainTitle(n))).find(Boolean);
    const old = (found && (write.get(found.key) || shelfFor(found.key))) || (same && (write.get(same) || shelfFor(same))) || null;
    const work = old?.work || found || { key: `list:${kind}:${entry.id || plainTitle(entry.title)}`, title: entry.title, names: [entry.title, ...entry.other], native: '', kind: '', lang: '', status: '', chapters: entry.total || 0, genres: [], cover: entry.cover || '' };
    const progress = Math.floor(entry.progress || 0);
    const here = top(old?.read);
    const read = { ...old?.read };
    if (progress > here) for (let n = 1; n <= progress; n++) read[`#${n}`] ||= entry.at || Date.now();
    if (!old) added++;
    else if (progress > here && old.lists) moved++;
    const now = old?.lists?.[kind];
    // Reading here since the site was last told says more than the site does.
    const state = here > progress && old?.state ? old.state : entry.state;
    const next = {
      ...old, work, read, state, loved: !!entry.loved || !!old?.loved, total: entry.total || old?.total || 0,
      lists: { ...old?.lists, [kind]: { id: String(entry.id), progress, state: entry.state } },
      caught: Math.max(old?.caught || 0, progress), added: old?.hidden ? 0 : old?.added || entry.at || Date.now(),
      last: Math.max(old?.last || 0, entry.at || 0), ...(progress > here && { place: `#${progress}` }),
    };
    if (now && now.progress === progress && now.state === entry.state && next.loved === old.loved && !(progress > here)) continue;
    write.set(work.key, next);
    if (entry.id && !entry.unlisted) list.matches[plainTitle(work.title)] = String(entry.id);
  }
  await changeMany([...write.values()]);
  await put('lists', list);
  return { added, moved };
}
