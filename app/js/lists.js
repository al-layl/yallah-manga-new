// Reading lists kept on other sites. Signing in lets the app read a list and move it up as chapters are
// finished (progress.js decides when). A MyAnimeList export file can also be read, without signing in.
import { all, put, remove } from './db.js';
import { shutIn } from './sources.js';
import { recall, remember } from './ui.js';
import { reach, relay } from './relay.js';
import { isNative } from './native.js';

export const SITES = {
  // `logo` is the site's own mark, unchanged, from Simple Icons, shown in the site's own colours.
  // `icon` is fetched from the site, for the one that is not in there. Its letters stand in until it loads.
  anilist: { name: 'AniList', logo: 'anilist', color: '#02a9ff' },
  mal: { name: 'MyAnimeList', logo: 'myanimelist', color: '#ffffff', ground: '#2e51a2', page: 'https://myanimelist.net/panel.php?go=export' },
  kitsu: { name: 'Kitsu', logo: 'kitsu', color: '#fd755c' },
  mangaupdates: { name: 'MangaUpdates', letters: 'MU' },
  bangumi: { name: 'Bangumi', letters: 'Ba', icon: 'https://bgm.tv/favicon.ico' },
};
export const STATES = { reading: 'Reading', planned: 'Plan to read', done: 'Finished', paused: 'Paused', dropped: 'Dropped' };

const problem = (message) => Object.assign(new Error(message), { plain: true });
const NOBODY = 'No public list was found for that name. Check the spelling, and that the list is not private.';
let lists = [];
export const linked = () => lists;
export async function loadLists() {
  lists = await all('lists');
  // The app's own ids are in a file beside it that is never published: { mal, anilist, anilistReturns }.
  Object.assign(IDS, await fetch(new URL('app-ids.json', document.baseURI)).then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
}
export async function unlink(list) {
  await remove('lists', list.id);
  lists = lists.filter((l) => l !== list);
}
async function keep(kind, user, entries, auth) {
  if (!entries.length && !auth) throw problem('That list has no manga in it.');
  const old = lists.find((l) => l.id === kind);
  const same = old && old.user === user;
  const list = { id: kind, kind, user, at: Date.now(), entries, auth: auth || (same ? old.auth : null), matches: same ? old.matches || {} : {}, sent: same ? old.sent || {} : {}, asks: same ? old.asks || {} : {}, latest: same ? old.latest : null };
  await put('lists', list);
  lists = [...lists.filter((l) => l.id !== kind), list];
  return list;
}

// MyAnimeList answers only programs, not web pages, so its calls go through the PC starter's relay when there is one.
export { relay };
const SHUT = 'Inside Claude, the app isn’t allowed to contact other websites. This works once YallaManga runs as its own app or website.';

async function ask(url, { auth, ...options } = {}) {
  if (shutIn()) throw problem(SHUT);
  const shy = url.match(/^https:\/\/(?:api\.)?(myanimelist\.net|mangaupdates\.com)\//)?.[1];
  if (shy && !relay()) throw problem(`${shy === 'myanimelist.net' ? 'MyAnimeList' : 'MangaUpdates'} doesn’t answer web pages. It works when the app runs from the PC starter.`);
  let res;
  try {
    res = await reach(url, { ...options, headers: { ...options.headers, ...(auth && { Authorization: `Bearer ${auth.token}` }) }, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(30000) });
  } catch { throw problem('That site did not answer. Try again in a moment.'); }
  if (res.status === 401 || (res.status === 400 && /oauth/.test(url))) throw Object.assign(problem(auth ? 'Your sign-in ran out. Connect it again.' : 'It did not accept that sign-in. Check it and try again.'), { status: 401 });
  if (res.status === 404) throw Object.assign(problem(NOBODY), { status: 404 });
  if (res.status === 429) throw problem('That site asks for a short break. Try again in a minute.');
  if (!res.ok) throw Object.assign(problem(`That site answered with an error (${res.status}).`), { status: res.status });
  return res.status === 204 ? null : res.json().catch(() => null);
}
const JSON_API = { Accept: 'application/vnd.api+json', 'Content-Type': 'application/vnd.api+json' };
const graph = async (query, variables, auth) => {
  const answer = await ask('https://graphql.anilist.co', { auth, method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query, variables }) });
  if (!answer?.data || answer.errors?.length) throw problem(answer?.errors?.[0]?.message || 'AniList did not accept that.');
  return answer.data;
};
const form = (fields) => ({ headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields).toString() });

const dayOf = (d) => (d?.year ? [d.year, d.month, d.day].filter(Boolean).map((n) => String(n).padStart(2, '0')).join('-') : '');
/** What somebody keeps about a title on another site, without the empty parts. Scores are out of ten. */
const own = (fields) => Object.fromEntries(Object.entries({ ...fields, tags: (fields.tags || []).join(', ') }).filter(([, v]) => v));

const fromAniList = async (user, auth) => {
  const state = { CURRENT: 'reading', REPEATING: 'reading', PLANNING: 'planned', COMPLETED: 'done', PAUSED: 'paused', DROPPED: 'dropped' };
  const { data } = await ask('https://graphql.anilist.co', { auth, method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ variables: { user }, query: 'query($user:String){MediaListCollection(userName:$user,type:MANGA){lists{isCustomList entries{status progress progressVolumes updatedAt score(format:POINT_100) repeat notes startedAt{year month day} completedAt{year month day} media{id chapters isAdult title{romaji english native} coverImage{large}}}}}}' }) });
  if (!data?.MediaListCollection) throw problem(NOBODY);
  const found = new Map();
  for (const { status, progress, updatedAt, media, ...more } of data.MediaListCollection.lists.flatMap((l) => l.entries)) {
    found.set(media.id, { id: media.id, title: media.title.english || media.title.romaji || media.title.native, other: [media.title.romaji, media.title.native].filter(Boolean), state: state[status], progress, at: (updatedAt || 0) * 1000, mine: own({ score: more.score / 10, volumes: more.progressVolumes, started: dayOf(more.startedAt), finished: dayOf(more.completedAt), again: more.repeat, notes: more.notes }), total: media.chapters || 0, cover: media.isAdult ? '' : media.coverImage?.large });
  }
  // The hearts on their profile. Without them the list still works.
  const loved = await ask('https://graphql.anilist.co', { auth, method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ variables: { user }, query: 'query($user:String){User(name:$user){favourites{manga(page:1,perPage:50){nodes{id chapters isAdult title{romaji english native} coverImage{large}}}}}}' }) }).catch(() => null);
  for (const m of loved?.data?.User?.favourites?.manga?.nodes || []) {
    const mine = found.get(m.id);
    if (mine) mine.loved = true;
    else found.set(m.id, { id: m.id, title: m.title.english || m.title.romaji || m.title.native, other: [m.title.romaji, m.title.native].filter(Boolean), state: 'planned', unlisted: true, loved: true, progress: 0, total: m.chapters || 0, cover: m.isAdult ? '' : m.coverImage?.large });
  }
  return [...found.values()];
};

const fromKitsu = async (user, auth, id) => {
  const state = { current: 'reading', planned: 'planned', completed: 'done', on_hold: 'paused', dropped: 'dropped' };
  const api = 'https://kitsu.app/api/edge';
  const headers = { Accept: 'application/vnd.api+json' };
  const who = async (by) => (await ask(`${api}/users?filter[${by}]=${encodeURIComponent(user)}`, { headers })).data?.[0];
  const person = id ? { id } : (await who('slug')) || (await who('name'));
  if (!person) throw problem(NOBODY);
  const out = [];
  let next = `${api}/library-entries?filter[userId]=${encodeURIComponent(person.id)}&filter[kind]=manga&include=manga&page[limit]=100`;
  while (next && out.length < 5000) {
    const { data, included = [], links } = await ask(next, { headers, auth });
    const manga = new Map(included.filter((x) => x.type === 'manga').map((x) => [x.id, x.attributes]));
    for (const { attributes, relationships } of data) {
      const m = manga.get(relationships?.manga?.data?.id);
      if (m) out.push({ id: relationships.manga.data.id, title: m.titles?.en || m.canonicalTitle, other: Object.values(m.titles || {}).filter(Boolean), state: state[attributes.status], progress: attributes.progress || 0, at: Date.parse(attributes.updatedAt) || 0, mine: own({ score: attributes.ratingTwenty / 2, volumes: attributes.volumesOwned, started: attributes.startedAt?.slice(0, 10), finished: attributes.finishedAt?.slice(0, 10), again: attributes.reconsumeCount, notes: attributes.notes }), total: m.chapterCount || 0, cover: m.posterImage?.small });
    }
    next = links?.next && new URL(links.next).origin === new URL(api).origin ? links.next : '';
  }
  return out;
};

const fromBangumi = async (user, auth) => {
  const state = [, 'planned', 'done', 'reading', 'paused', 'dropped'];
  const out = [];
  for (let offset = 0, total = 1; offset < total && offset < 5000; offset += 50) {
    const page = await ask(`https://api.bgm.tv/v0/users/${encodeURIComponent(user)}/collections?subject_type=1&limit=50&offset=${offset}`, { auth });
    total = page.total;
    for (const { type, ep_status: progress, subject: s, ...more } of page.data) out.push({ id: s.id, title: s.name_cn || s.name, other: [s.name], state: state[type], progress: progress || 0, at: Date.parse(more.updated_at) || 0, mine: own({ score: more.rate, volumes: more.vol_status, notes: more.comment, tags: more.tags }), total: s.eps || 0, cover: s.images?.common?.replace(/^http:/, 'https:') });
  }
  return out;
};

// MangaUpdates keeps titles in five lists of its own, and any more that someone made. Each says what kind it is.
const MU = 'https://api.mangaupdates.com/v1';
const MU_KIND = { read: 'reading', wish: 'planned', complete: 'done', unfinished: 'dropped', hold: 'paused' };
const MU_LIST = { reading: 0, done: 2 };
const mu = (path, auth, body, method = body ? 'POST' : 'GET') => ask(MU + path, { auth, method, headers: { 'Content-Type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) });
const fromMu = async (auth) => {
  const out = [];
  for (const list of await mu('/lists', auth)) {
    const state = MU_KIND[list.type];
    if (!state) continue;
    for (let page = 1; page <= 50; page++) {
      const { results = [], total_hits: total = 0 } = await mu(`/lists/${list.list_id}/search`, auth, { page, perpage: 100 });
      for (const { record: r, metadata: m } of results) out.push({ id: r.series.id, title: r.series.title, other: [], state, progress: r.status?.chapter || 0, mine: own({ score: m?.user_rating, volumes: r.status?.volume }), total: 0, cover: m?.series?.image?.url?.thumb || '' });
      if (!results.length || page * 100 >= total) break;
    }
  }
  return out;
};

const MAL = 'https://api.myanimelist.net/v2';
const MAL_STATE = { reading: 'reading', completed: 'done', on_hold: 'paused', dropped: 'dropped', plan_to_read: 'planned' };
const fromMal = async (auth) => {
  const out = [];
  for (let offset = 0; offset < 10000; offset += 500) {
    const { data, paging } = await ask(`${MAL}/users/@me/mangalist?fields=list_status{status,score,num_volumes_read,num_chapters_read,start_date,finish_date,num_times_reread,tags,comments,updated_at},num_chapters,alternative_titles&limit=500&nsfw=true&offset=${offset}`, { auth });
    for (const { node, list_status: mine } of data) out.push({ id: node.id, title: node.title, other: namesOfMal(node), state: MAL_STATE[mine.status], progress: mine.num_chapters_read || 0, at: Date.parse(mine.updated_at) || 0, mine: own({ score: mine.score, volumes: mine.num_volumes_read, started: mine.start_date, finished: mine.finish_date, again: mine.num_times_reread, notes: mine.comments, tags: mine.tags }), loved: mine.score >= 9, total: node.num_chapters || 0, cover: node.main_picture?.medium });
    if (!paging?.next) break;
  }
  return out;
};
const namesOfMal = (node) => [node.alternative_titles?.en, node.alternative_titles?.ja, ...(node.alternative_titles?.synonyms || [])].filter(Boolean);

/* ---------- Signing in ---------- */

// The ids this app is registered under. They come from app-ids.json and stay out of the public code,
// as MyAnimeList asks. Without that file each person enters their own. Never a secret here.
const IDS = { anilist: '', mal: '', anilistReturns: '' };
/** AniList comes straight back only to the address its id was made with. Elsewhere it shows a code to copy. */
export const comesBack = (kind) => kind === 'mal' || (kind === 'anilist' && !!IDS.anilistReturns && (isNative() || location.hostname === 'localhost'));
export const appId = (kind) => (kind === 'anilist' && comesBack(kind) ? IDS.anilistReturns : IDS[kind]) || recall(`app-id-${kind}`) || '';
export const setAppId = (kind, id) => remember(`app-id-${kind}`, id.trim());
export const needsAppId = (kind) => ['anilist', 'mal'].includes(kind) && !(IDS[kind] || comesBack(kind) && IDS.anilistReturns && kind === 'anilist');
export const homeAddress = () => (isNative() ? 'yallamanga://login' : location.origin + location.pathname);

/** The site's own page to sign in on. Null for sites that take what is typed here. */
export function signInPage(kind) {
  const id = encodeURIComponent(appId(kind));
  if (kind === 'anilist') return `https://anilist.co/api/v2/oauth/authorize?client_id=${id}&response_type=token`;
  if (kind === 'bangumi') return 'https://next.bgm.tv/demo/access-token';
  if (kind !== 'mal') return null;
  const code = Array.from(crypto.getRandomValues(new Uint8Array(64)), (n) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[n % 64]).join('');
  remember('mal-code', code);
  return `https://myanimelist.net/v1/oauth2/authorize?response_type=code&client_id=${id}&code_challenge=${code}&code_challenge_method=plain&state=mal&redirect_uri=${encodeURIComponent(homeAddress())}`;
}

const tokens = (answer) => {
  if (!answer?.access_token) throw problem('It did not accept that sign-in. Check it and try again.');
  return { token: answer.access_token, refresh: answer.refresh_token || '', until: answer.expires_in ? Date.now() + answer.expires_in * 1000 : 0 };
};
const KITSU_TOKEN = 'https://kitsu.app/api/oauth/token';
const MAL_TOKEN = 'https://myanimelist.net/v1/oauth2/token';

/** Signs in and loads the list. `given` is { token } or { user, password } or { code }. A password is used once and never kept. */
export async function signIn(kind, given) {
  let auth;
  if (kind === 'kitsu') auth = tokens(await ask(KITSU_TOKEN, { method: 'POST', ...form({ grant_type: 'password', username: given.user.trim(), password: given.password }) }));
  else if (kind === 'mangaupdates') {
    const { context } = await mu('/account/login', null, { username: given.user.trim(), password: given.password }, 'PUT') || {};
    if (!context?.session_token) throw problem('It did not accept that sign-in. Check it and try again.');
    auth = { token: context.session_token, refresh: '', until: 0 };
  } else if (kind === 'mal') auth = tokens(await ask(MAL_TOKEN, { method: 'POST', ...form({ client_id: appId('mal'), grant_type: 'authorization_code', code: given.code, code_verifier: recall('mal-code') || '', redirect_uri: homeAddress() }) }));
  else {
    const token = given.token.trim().replace(/^.*access_token=/, '').split('&')[0];
    if (token.length < 20) throw problem('Paste the whole code from that page.');
    auth = { token, refresh: '', until: 0 };
  }
  return load(kind, auth);
}
async function load(kind, auth) {
  let user;
  let entries;
  if (kind === 'anilist') { user = (await graph('{Viewer{id name}}', {}, auth)).Viewer.name; entries = await fromAniList(user, auth); }
  if (kind === 'bangumi') { user = (await ask('https://api.bgm.tv/v0/me', { auth })).username; entries = await fromBangumi(user, auth); }
  if (kind === 'mal') { user = (await ask(`${MAL}/users/@me`, { auth })).name; entries = await fromMal(auth); }
  if (kind === 'mangaupdates') { user = (await mu('/account/profile', auth)).username; entries = await fromMu(auth); }
  if (kind === 'kitsu') {
    const me = (await ask('https://kitsu.app/api/edge/users?filter[self]=true', { headers: JSON_API, auth })).data?.[0];
    if (!me) throw problem('It did not accept that sign-in. Check it and try again.');
    user = me.attributes.name; auth.id = me.id; entries = await fromKitsu(user, auth, me.id);
  }
  return keep(kind, user, entries.filter((e) => e.title && e.state), auth);
}

async function fresh(list) {
  const { auth, kind } = list;
  if (!auth.until || auth.until > Date.now() + 60000 || !auth.refresh) return auth;
  const next = tokens(await ask(kind === 'mal' ? MAL_TOKEN : KITSU_TOKEN, { method: 'POST', ...form({ ...(kind === 'mal' && { client_id: appId('mal') }), grant_type: 'refresh_token', refresh_token: auth.refresh }) }));
  Object.assign(auth, next, { refresh: next.refresh || auth.refresh });
  await put('lists', list);
  return auth;
}

/* ---------- One title on a site: find it, read it, move it up ---------- */

const plainText = (html) => new DOMParser().parseFromString(html || '', 'text/html').documentElement.textContent;
const ANI_STATE = { CURRENT: 'reading', REPEATING: 'reading', PLANNING: 'planned', COMPLETED: 'done', PAUSED: 'paused', DROPPED: 'dropped' };
const BGM_STATE = [, 'planned', 'done', 'reading', 'paused', 'dropped'];
const KITSU_STATE = { current: 'reading', planned: 'planned', completed: 'done', on_hold: 'paused', dropped: 'dropped' };
const API = {
  anilist: {
    async search(name, auth) {
      const { Page } = await graph('query($q:String){Page(perPage:8){media(search:$q,type:MANGA,sort:SEARCH_MATCH){id title{romaji english native} synonyms chapters startDate{year}}}}', { q: name }, auth);
      return Page.media.map((m) => ({ id: m.id, title: m.title.english || m.title.romaji || m.title.native, other: [m.title.romaji, m.title.native, ...(m.synonyms || [])].filter(Boolean), year: m.startDate?.year }));
    },
    async read(id, auth) {
      const { Media: m } = await graph('query($id:Int){Media(id:$id,type:MANGA){chapters volumes title{romaji english native} coverImage{large} mediaListEntry{status progress progressVolumes}}}', { id: Number(id) }, auth);
      const mine = m.mediaListEntry;
      return { title: m.title.english || m.title.romaji || m.title.native, cover: m.coverImage?.large, chapter: mine?.progress || 0, volume: mine?.progressVolumes || 0, state: ANI_STATE[mine?.status], total: m.chapters || 0, totalVolumes: m.volumes || 0 };
    },
    write: (id, { chapter, volume, state }, now, auth) => graph('mutation($id:Int,$status:MediaListStatus,$progress:Int,$progressVolumes:Int){SaveMediaListEntry(mediaId:$id,status:$status,progress:$progress,progressVolumes:$progressVolumes){id progress}}', { id: Number(id), status: state === 'done' ? 'COMPLETED' : 'CURRENT', progress: chapter, progressVolumes: volume }, auth),
  },
  mal: {
    async search(name, auth) {
      const { data } = await ask(`${MAL}/manga?q=${encodeURIComponent(name.slice(0, 64).padEnd(3))}&limit=8&nsfw=true&fields=alternative_titles,start_date`, { auth });
      return data.map(({ node }) => ({ id: node.id, title: node.title, other: namesOfMal(node), year: node.start_date?.slice(0, 4) }));
    },
    async read(id, auth) {
      const m = await ask(`${MAL}/manga/${id}?fields=num_chapters,num_volumes,my_list_status`, { auth });
      const mine = m.my_list_status;
      return { title: m.title, cover: m.main_picture?.medium, chapter: mine?.num_chapters_read || 0, volume: mine?.num_volumes_read || 0, state: MAL_STATE[mine?.status], total: m.num_chapters || 0, totalVolumes: m.num_volumes || 0 };
    },
    write: (id, { chapter, volume, state }, now, auth) => ask(`${MAL}/manga/${id}/my_list_status`, { auth, method: 'PUT', ...form({ status: state === 'done' ? 'completed' : 'reading', num_chapters_read: chapter, num_volumes_read: volume }) }),
  },
  kitsu: {
    async search(name, auth) {
      const { data } = await ask(`https://kitsu.app/api/edge/manga?filter[text]=${encodeURIComponent(name)}&page[limit]=8`, { headers: JSON_API, auth });
      return data.map(({ id, attributes: m }) => ({ id, title: m.titles?.en || m.canonicalTitle, other: [m.canonicalTitle, ...Object.values(m.titles || {}), ...(m.abbreviatedTitles || [])].filter(Boolean), year: m.startDate?.slice(0, 4) }));
    },
    async read(id, auth) {
      const { data, included } = await ask(`https://kitsu.app/api/edge/library-entries?filter[userId]=${auth.id}&filter[mangaId]=${id}&include=manga`, { headers: JSON_API, auth });
      const [mine] = data;
      const m = included?.[0]?.attributes || (await ask(`https://kitsu.app/api/edge/manga/${id}`, { headers: JSON_API, auth })).data.attributes;
      return { entry: mine?.id, title: m.titles?.en || m.canonicalTitle, cover: m.posterImage?.small, chapter: mine?.attributes.progress || 0, volume: 0, state: KITSU_STATE[mine?.attributes.status], total: m.chapterCount || 0, totalVolumes: 0 };
    },
    write: (id, { chapter, state }, now, auth) => ask(`https://kitsu.app/api/edge/library-entries${now.entry ? `/${now.entry}` : ''}`, { auth, headers: JSON_API, method: now.entry ? 'PATCH' : 'POST', body: JSON.stringify({ data: { type: 'libraryEntries', ...(now.entry ? { id: now.entry } : { relationships: { user: { data: { type: 'users', id: auth.id } }, media: { data: { type: 'manga', id: String(id) } } } }), attributes: { status: state === 'done' ? 'completed' : 'current', progress: chapter } } }) }),
  },
  mangaupdates: {
    async search(name, auth) {
      const { results = [] } = await mu('/series/search', auth, { search: name, perpage: 8 });
      return results.map(({ record: r, hit_title: hit }) => ({ id: r.series_id, title: plainText(r.title), other: [hit].filter(Boolean).map(plainText), year: r.year }));
    },
    async read(id, auth) {
      const m = await mu(`/series/${id}`, auth);
      const mine = await mu(`/lists/series/${id}`, auth).catch((error) => { if (error.status === 404) return null; throw error; });
      const state = !mine ? '' : Object.keys(MU_LIST).find((s) => MU_LIST[s] === mine.list_id) || 'other';
      // It has no field for how long a series is, only a line of text. Only a finished series has an end to reach.
      const volumes = m.completed ? Number(m.status?.match(/(\d+)\s+Volumes?/i)?.[1]) || 0 : 0;
      return { kept: !!mine, list: mine?.list_id, title: plainText(m.title), cover: m.image?.url?.thumb, chapter: mine?.status?.chapter || 0, volume: mine?.status?.volume || 0, state, total: m.completed ? m.latest_chapter || 0 : 0, totalVolumes: volumes };
    },
    async write(id, { chapter, volume, state }, now, auth) {
      const series = { id: Number(id) };
      const list = state === 'done' ? MU_LIST.done : MU_LIST.reading;
      // It takes one change every five seconds.
      const patient = (path, body) => mu(path, auth, body).catch(async (error) => { if (error.status !== 412) throw error; await new Promise((done) => { setTimeout(done, 5500); }); return mu(path, auth, body); });
      if (!now.kept) await patient('/lists/series', [{ series, list_id: list }]);
      return patient('/lists/series/update', [{ series, list_id: list, status: { volume, chapter } }]);
    },
  },
  bangumi: {
    async search(name, auth) {
      const { data } = await ask('https://api.bgm.tv/v0/search/subjects?limit=8', { auth, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keyword: name, filter: { type: [1] } }) });
      return data.map((m) => ({ id: m.id, title: m.name_cn || m.name, other: [m.name], year: m.date?.slice(0, 4) }));
    },
    async read(id, auth, list) {
      const mine = await ask(`https://api.bgm.tv/v0/users/${encodeURIComponent(list.user)}/collections/${id}`, { auth }).catch((error) => { if (error.status === 404) return null; throw error; });
      const m = mine?.subject || await ask(`https://api.bgm.tv/v0/subjects/${id}`, { auth });
      return { kept: !!mine, title: m.name_cn || m.name, cover: m.images?.common, chapter: mine?.ep_status || 0, volume: mine?.vol_status || 0, state: BGM_STATE[mine?.type], total: m.eps || 0, totalVolumes: m.volumes || 0 };
    },
    write: (id, { chapter, volume, state }, now, auth) => ask(`https://api.bgm.tv/v0/users/-/collections/${id}`, { auth, method: now.kept ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: state === 'done' ? 2 : 3, ep_status: chapter, vol_status: volume }) }),
  },
};
export const search = async (list, name) => API[list.kind].search(name, await fresh(list));
export const read = async (list, id) => {
  const now = await API[list.kind].read(id, await fresh(list), list);
  // Volumes finished here must not count as nothing on a site that only knows chapters.
  return list.kind === 'kitsu' ? { ...now, volume: Infinity } : now;
};
export const write = async (list, id, next, now) => API[list.kind].write(id, next, now, await fresh(list));

/** MyAnimeList's export: XML, usually gzipped. Other sites can make the same file. */
export async function readExport(file) {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  let text;
  try { text = head[0] === 0x1f && head[1] === 0x8b ? await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).text() : await file.text(); } catch { throw problem('That file is damaged. Export it again.'); }
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (!doc.querySelector('myanimelist')) throw problem('That is not a MyAnimeList export file.');
  if (!doc.querySelector('manga') && doc.querySelector('anime')) throw problem('That is your anime list. Choose Manga List when you export.');
  const state = { reading: 'reading', 1: 'reading', completed: 'done', 2: 'done', 'on-hold': 'paused', 3: 'paused', dropped: 'dropped', 4: 'dropped', 'plan to read': 'planned', 6: 'planned' };
  const entries = [...doc.querySelectorAll('manga')].map((m) => {
    const of = (name) => m.querySelector(name)?.textContent.trim() || '';
    return { id: of('manga_mangadb_id'), title: of('manga_title'), other: [], state: state[of('my_status').toLowerCase()], progress: Number(of('my_read_chapters')) || 0, total: Number(of('manga_chapters')) || 0 };
  });
  return keep('mal', doc.querySelector('user_name')?.textContent.trim() || '', entries.filter((e) => e.title && e.state));
}

/** A public list, by user name only. Kept for lists connected before signing in existed. */
export async function link(kind, user) {
  const name = user.trim().replace(/^@/, '').replace(/^https?:\/\/[^/]+\/(users?\/)?/, '').split(/[/?#]/)[0];
  if (!name) throw problem('Enter your user name.');
  return keep(kind, name, (await { anilist: fromAniList, kitsu: fromKitsu, bangumi: fromBangumi }[kind](name)).filter((e) => e.title && e.state));
}

const plain = (text) => text.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '');
/** The same title under any of its names. */
export const plainTitle = plain;
export const sameTitle = (entry, title) => [entry.title, ...entry.other].some((name) => plain(name) && plain(name) === plain(title));

/** Every linked list in one, with a title that is on two sites shown once. */
export function entriesIn(state) {
  const seen = new Set();
  return lists.flatMap((l) => l.entries.filter((e) => e.state === state).map((e) => ({ ...e, site: SITES[l.kind].name })))
    .filter((e) => { const names = [e.title, ...e.other].map(plain).filter(Boolean); if (names.some((n) => seen.has(n))) return false; names.forEach((n) => seen.add(n)); return true; });
}

/** The furthest chapter read here, from titles such as "Storm Night, Chapter 12". 0 when it cannot be told. */
function chapterHere(entry, books) {
  return Math.max(0, ...books.filter((b) => b.opened).map((b) => {
    const [, name, number] = b.title.match(/^(.*?)[,\s:]+(?:chapter|chap\.?|ch\.?|第)\s*(\d+)/i) || [];
    return name && sameTitle(entry, name) ? Number(number) : 0;
  }));
}

/** Titles whose progress differs between sites, or between a site and this device. */
export function mismatches(books) {
  const out = [];
  const met = [];
  for (const list of lists) for (const entry of list.entries) {
    const site = SITES[list.kind].name;
    const twin = met.find((m) => [entry.title, ...entry.other].some((name) => sameTitle(m.entry, name)));
    if (twin && twin.entry.progress !== entry.progress) out.push({ entry: { ...entry, site }, text: `${twin.site} says ${twin.entry.progress} · ${site} says ${entry.progress}` });
    if (!twin) met.push({ entry, site });
    const here = chapterHere(entry, books);
    if (here && here !== entry.progress) out.push({ entry: { ...entry, site }, text: `You’re at ${here} · ${site} says ${entry.progress}` });
  }
  return out;
}

/** Asks every site again. Resolves with how many titles moved, and the sites that could not answer. */
export async function checkAll(only = () => true) {
  let moved = 0;
  const failed = [];
  for (const old of lists.filter((l) => (l.auth || l.kind !== 'mal') && only(l))) {
    const said = (e) => `${e.progress}|${e.state}|${JSON.stringify(e.mine || {})}`;
    const before = new Map(old.entries.map((e) => [String(e.id), said(e)]));
    try {
      const latest = old.auth ? await load(old.kind, await fresh(old)) : await link(old.kind, old.user);
      moved += latest.entries.filter((e) => before.get(String(e.id)) !== said(e)).length;
    } catch (error) { failed.push({ name: SITES[old.kind].name, error }); }
  }
  return { moved, failed };
}
