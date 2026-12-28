// Titles, rankings, genres, characters and covers from AniList. Discover is made from these, never from
// the sources, so a title shows once however many places have it. What comes back is kept for a day.
import { get, put } from './db.js';
import { plainTitle } from './lists.js';

export const GENRES = ['Action', 'Comedy', 'Romance', 'Fantasy', 'Horror', 'Slice of Life', 'Sports', 'Mystery', 'Sci-Fi', 'Drama', 'Adventure', 'Thriller', 'Supernatural', 'Psychological'];
const ROWS = GENRES.slice(0, 12);
const FIELDS = 'id title{romaji english native} synonyms format countryOfOrigin status chapters averageScore genres startDate{year} coverImage{large color}';
const ONLY = 'type:MANGA,format_not:NOVEL,isAdult:false';
const DAY = 864e5;

const problem = (message) => Object.assign(new Error(message), { plain: true });
async function ask(query, variables = {}) {
  let res;
  try {
    res = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query, variables }), credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) });
  } catch { throw problem('AniList didn’t answer. Check your connection and try again.'); }
  if (res.status === 429) throw problem('AniList asks for a short break. Try again in a minute.');
  const answer = await res.json().catch(() => null);
  if (!answer?.data) throw problem('AniList had a problem. Try again in a moment.');
  return answer.data;
}

const LANGUAGE = { JP: 'ja', KR: 'ko', CN: 'zh', TW: 'zh' };
const FORMAT = { JP: 'Manga', KR: 'Manhwa', CN: 'Manhua', TW: 'Manhua' };
const STATUS = { FINISHED: 'Completed', RELEASING: 'Ongoing', NOT_YET_RELEASED: 'Not out yet', CANCELLED: 'Cancelled', HIATUS: 'On a break' };
const work = (m) => ({
  key: `anilist:${m.id}`, id: m.id, title: m.title.english || m.title.romaji || m.title.native,
  names: [...new Set([m.title.english, m.title.romaji, m.title.native, ...(m.synonyms || [])].filter(Boolean))], native: m.title.native || '',
  kind: m.format === 'ONE_SHOT' ? 'One-shot' : FORMAT[m.countryOfOrigin] || 'Manga', lang: LANGUAGE[m.countryOfOrigin] || '', status: STATUS[m.status] || '', chapters: m.chapters || 0,
  score: m.averageScore || 0, genres: m.genres || [], year: m.startDate?.year || 0, cover: m.coverImage?.large || '', color: m.coverImage?.color || '',
});

/** Gives what is kept at once when it is fresh; otherwise asks, and falls back to the old copy when that fails. */
export async function kept(id, days, make) {
  const old = await get('catalog', id).catch(() => null);
  if (old && Date.now() - old.at < days * DAY) return old.value;
  try {
    const value = await make();
    put('catalog', { id, at: Date.now(), value });
    return value;
  } catch (error) {
    if (old) return old.value;
    throw error;
  }
}

/** Every row of Discover, in one request: { top, hot, popular, genres: [{ name, works }] }. */
export const rows = () => kept('rows', 1, async () => {
  const page = (name, count, more) => `${name}:Page(perPage:${count}){media(${ONLY},${more}){...f}}`;
  const data = await ask(`fragment f on Media{${FIELDS}} query{${[page('top', 10, 'sort:SCORE_DESC,popularity_greater:20000'), page('hot', 24, 'sort:TRENDING_DESC'), page('popular', 24, 'sort:POPULARITY_DESC'),
    ...ROWS.map((g, i) => page(`g${i}`, 36, `genre:"${g}",sort:SCORE_DESC,popularity_greater:4000`))].join(' ')}}`);
  const list = (name) => data[name].media.map(work);
  // The same few classics lead every genre, so one that has been in two rows makes room for the next.
  const times = new Map();
  const genres = ROWS.map((name, i) => {
    const works = list(`g${i}`).filter((w) => (times.get(w.id) || 0) < 2).slice(0, 18);
    works.forEach((w) => times.set(w.id, (times.get(w.id) || 0) + 1));
    return { name, works };
  });
  return { top: list('top'), hot: list('hot'), popular: list('popular'), genres };
});

export const SORTS = { SCORE_DESC: 'Best rated', TRENDING_DESC: 'Hot right now', POPULARITY_DESC: 'Most read', START_DATE_DESC: 'Newest' };
export const KINDS = { JP: 'Manga', KR: 'Manhwa', CN: 'Manhua' };
export const STATES = { FINISHED: 'Completed', RELEASING: 'Ongoing' };
/** One page of titles: { works, more }. */
export async function browse({ text = '', genre = '', country = '', status = '', sort = '' }, page = 1) {
  const given = { q: text || undefined, genre: genre || undefined, country: country || undefined, status: status || undefined, sort: [sort || (text ? 'SEARCH_MATCH' : 'POPULARITY_DESC')], page };
  const make = async () => {
    const data = await ask(`query($q:String,$genre:String,$country:CountryCode,$status:MediaStatus,$sort:[MediaSort],$page:Int){Page(page:$page,perPage:40){pageInfo{hasNextPage} media(${ONLY},search:$q,genre:$genre,countryOfOrigin:$country,status:$status,sort:$sort${given.sort[0] === 'SCORE_DESC' ? ',popularity_greater:3000' : ''}){${FIELDS}}}}`, given);
    return { works: data.Page.media.map(work), more: data.Page.pageInfo.hasNextPage };
  };
  return kept(`browse:${JSON.stringify(given)}`, 1, make);
}

const textOf = (html) => {
  const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n'), 'text/html');
  return doc.body.textContent.replace(/\(Source:[^)]*\)/gi, '').replace(/\n*Notes?:[\s\S]*$/i, '').replace(/\n{3,}/g, '\n\n').trim();
};
/** What the title page adds: { about, author, characters, similar }. */
export const details = (id) => kept(`work:${id}`, 7, async () => {
  const { Media: m } = await ask(`fragment f on Media{${FIELDS}} query($id:Int){Media(id:$id){description(asHtml:false) staff(perPage:6){edges{role node{name{full}}}} characters(perPage:24,sort:[ROLE,RELEVANCE]){edges{role node{id gender name{full native} image{large}}}} recommendations(perPage:18,sort:RATING_DESC){nodes{mediaRecommendation{type isAdult ...f}}}}}`, { id });
  const makers = m.staff.edges.filter((e) => /story|art|creator/i.test(e.role) && !/assist|touch|transl/i.test(e.role)).map((e) => e.node.name.full);
  return {
    about: textOf(m.description || ''), author: [...new Set(makers)].slice(0, 2).join(', '),
    characters: m.characters.edges.map((e) => ({ name: e.node.name.full, gender: e.node.gender || '', native: e.node.name.native || '', role: { MAIN: 'Main', SUPPORTING: 'Supporting' }[e.role] || 'Background', image: /default\./.test(e.node.image?.large || '') ? '' : e.node.image?.large || '' })),
    similar: m.recommendations.nodes.map((n) => n.mediaRecommendation).filter((r) => r && r.type === 'MANGA' && !r.isAdult).map(work),
  };
});

/** The AniList title with one of these names, or null. */
export async function find(names) {
  for (const name of names.slice(0, 2)) {
    const { works } = await browse({ text: name });
    const same = works.find((w) => isSame(w.names, name));
    if (same) return same;
  }
  return null;
}
export const byId = (id) => kept(`one:${id}`, 7, async () => work((await ask(`query($id:Int){Media(id:$id,type:MANGA){${FIELDS}}}`, { id: Number(id) })).Media));

// Sources add words of their own to a name: "One Piece (Official Colored)", "Berserk [Digital]".
const bare = (name) => plainTitle(name.replace(/[([][^)\]]*[)\]]/g, ' ')) || plainTitle(name);
export const isSame = (names, title) => { const own = plainTitle(title); const short = bare(title); return names.some((n) => { const p = plainTitle(n); return p && (p === own || p === short || bare(n) === own); }); };

/** The titles behind ids from AniList or MyAnimeList, 50 at a time: a Map from id to title. */
export async function worksOf(ids, mal = false, onStep = () => {}) {
  const out = new Map();
  const asked = [...new Set(ids.map(Number).filter(Boolean))];
  for (let i = 0; i < asked.length; i += 50) {
    const some = asked.slice(i, i + 50);
    const again = () => ask(`query($ids:[Int]){Page(perPage:50){media(${mal ? 'idMal_in' : 'id_in'}:$ids,type:MANGA){idMal ${FIELDS}}}}`, { ids: some });
    // AniList allows a certain number of questions a minute. A long list waits its turn.
    const { Page } = await again().catch(async (error) => { if (!/short break/.test(error.message)) throw error; await new Promise((done) => { setTimeout(done, 61000); }); return again(); });
    for (const m of Page.media) out.set(mal ? m.idMal : m.id, work(m));
    onStep(Math.min(asked.length, i + 50), asked.length);
  }
  return out;
}
