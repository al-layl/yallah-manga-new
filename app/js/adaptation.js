// Where the anime of a manga stops, so its watchers know which chapter to open.
// MangaUpdates keeps this by hand for each season. It answers programs only, so it goes through the PC starter.
import { kept } from './catalog.js';
import { reach, relay } from './relay.js';
import { plainTitle } from './lists.js';

const API = 'https://api.mangaupdates.com/v1';
async function ask(path, body) {
  const res = await reach(API + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, ...(body && { body: JSON.stringify(body) }), credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`MangaUpdates answered ${res.status}`);
  return res.json();
}

const nameOf = (label) => {
  const season = label.match(/^S(\d+)(?:\s*P(?:art)?\s*(\d+))?/i);
  if (season) return `Season ${season[1]}${season[2] ? `, part ${season[2]}` : ''}${/movie/i.test(label) ? ' and the movie' : ''}`;
  const episode = label.match(/as of ep(?:isode)?\.?\s*(\d+)/i);
  return episode ? `The anime (to episode ${episode[1]})` : label.trim() || 'The anime';
};
/** "Vol 8, Chap 63 (S1) / Chap 137 (S2)" -> [{ name: 'Season 1', chapter: 63 }, …], in reading order. */
export function stopsIn(text) {
  const out = [];
  for (const piece of String(text || '').split(/\s+\/\s+|\n+/)) {
    const chapter = piece.match(/chap(?:ter)?s?\.?\s*(\d+(?:\.\d+)?)/i);
    if (!chapter) continue;
    out.push({ name: nameOf(piece.match(/\(([^)]*)\)/)?.[1] || ''), chapter: Number(chapter[1]) });
  }
  return out.filter((s, i) => s.chapter > 0 && !out.slice(i + 1).some((o) => o.chapter === s.chapter)).sort((a, b) => a.chapter - b.chapter);
}

/** Resolves with { stops, page }, or null when there is no anime or nobody wrote down where it ends. */
export async function animeOf(work) {
  if (!relay() || work.art) return null;
  const found = await kept(`anime:${work.key}`, 7, async () => {
    const names = new Set(work.names.map(plainTitle).filter(Boolean));
    const { results = [] } = await ask('/series/search', { search: work.title, perpage: 10 });
    const same = results.find((r) => /novel/i.test(r.record.type || '') === /novel/i.test(work.kind || '') && [r.hit_title, r.record.title].some((n) => names.has(plainTitle(n || ''))));
    if (!same) return { stops: [] };
    const series = await ask(`/series/${same.record.series_id}`);
    return { stops: stopsIn(series.anime?.end), page: series.url };
  });
  return found?.stops.length ? found : null;
}
