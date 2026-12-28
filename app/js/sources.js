// The reader's own places to read from: servers they have an account on, and links.
// Every source has the same three abilities:
//   titles(query)    -> [{ id, title, count, cover(): Blob, lang, rtl, level }]
//   chapters(title)  -> [{ id, title, pages, open?: title }]   (open: a folder to go into)
//   pages(chapter)   -> [() => Blob]  or  { file: () => Blob } for a CBZ
import { all, put, remove } from './db.js';
import { newId } from './ui.js';
import { fetcher, reach, relay } from './relay.js';
import { target } from './target.js';
import { languageOf } from './dialects.js';
import { extension, extensionEntry } from './extensions.js';

const learning = () => languageOf(target());

export const KINDS = {
  komga: { name: 'Komga', key: 'API key', help: 'In Komga, open your account settings and create an API key.' },
  kavita: { name: 'Kavita', key: 'Auth key', help: 'In Kavita, open User Settings, then Manage Auth Keys.' },
  suwayomi: { name: 'Suwayomi', key: 'Password', user: true, help: 'The address you open Suwayomi with, usually localhost:4567. Leave the user name and password empty if yours has none.' },
  calibre: { name: 'Calibre', key: 'Password', user: true, help: 'In Calibre on your computer, choose Connect/share, then Start Content server. It is usually at localhost:8080. Leave the user name and password empty if yours has none.' },
  opds: { name: 'Other', key: 'Password', user: true, help: 'For any server with an OPDS catalog, such as Stump or Ubooquity. Paste its OPDS address.' },
};

const problem = (message) => Object.assign(new Error(message), { plain: true });
export const plainly = (error) => (error?.plain ? error.message : 'That did not work. Check the address and try again.');

// Inside Claude, pages may not contact other websites at all.
export const shutIn = () => !!window.claude?.use;
const SHUT = 'Inside Claude, the app isn’t allowed to contact other websites. This works once YallaManga runs as its own app or website.';

async function request(url, options = {}) {
  if (shutIn() && new URL(url).origin !== location.origin) throw problem(SHUT);
  let res;
  try {
    res = await reach(url, { ...options, signal: AbortSignal.timeout(options.wait || 30000), credentials: 'omit', referrerPolicy: 'no-referrer' });
  } catch (error) {
    if (error?.name === 'TimeoutError') throw problem('That address took too long to answer.');
    throw problem(relay() ? `${fetcher() === 'the app' ? 'The app' : 'Your PC'} could not reach that address. Check that the library is on, and that the address is right.${fetcher() === 'the app' ? ' For a library at home, use its number address, and allow Local Network for this app in iPhone Settings.' : ''}` : location.protocol === 'https:' && url.startsWith('http:')
      ? 'This page is secure, so it can only reach addresses that start with https.'
      : 'That address did not answer. It may be offline, or it may not allow other apps to connect (its CORS setting).');
  }
  if (res.status === 401 || res.status === 403) throw problem('It did not accept that sign-in. Check it and try again.');
  if (res.status === 404) throw Object.assign(problem('Nothing was found at that address.'), { status: 404 });
  if (!res.ok) throw problem(`The server answered with an error (${res.status}).`);
  return res;
}

export function tidyUrl(text) {
  let value = text.trim();
  // Addresses at home almost never have a certificate.
  if (!/^[a-z]+:\/\//i.test(value)) value = `${/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|[^./:]+(:|\/|$)|[^/:]+\.local\b)/i.test(value) ? 'http' : 'https'}://${value}`;
  let url;
  try { url = new URL(value); } catch { throw problem('That is not a full web address.'); }
  if (!/^https?:$/.test(url.protocol)) throw problem('The address has to start with https:// or http://.');
  return url;
}

/* ---------- Komga ---------- */

const code = (lang) => ({ ja: 'ja', ko: 'ko', zh: 'zh', en: 'en' })[(lang || '').slice(0, 2).toLowerCase()];

function komga({ url, key }) {
  const headers = { 'X-API-Key': key };
  const at = (path) => `${url}/api/v1${path}`;
  const json = async (path, options = {}) => (await request(at(path), { ...options, headers: { ...headers, ...options.headers } })).json();
  const blob = async (path) => (await request(at(path), { headers })).blob();
  return {
    async titles(query) {
      const found = await json('/series/list?size=60&sort=lastModified,desc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query ? { fullTextSearch: query } : {}) });
      return found.content.map((s) => ({
        id: s.id, title: s.metadata?.title || s.name, count: s.booksCount, genres: [...(s.metadata?.genres || []), ...(s.metadata?.tags || [])], lang: code(s.metadata?.language),
        rtl: s.metadata?.readingDirection ? s.metadata.readingDirection === 'RIGHT_TO_LEFT' : undefined,
        cover: () => blob(`/series/${s.id}/thumbnail`),
      }));
    },
    async chapters(title) {
      const found = await json(`/series/${title.id}/books?size=1000&sort=metadata.numberSort,asc`);
      return found.content.map((b) => ({ id: b.id, title: b.metadata?.title || b.name, pages: b.media?.pagesCount, whole: /epub|pdf/.test(b.media?.mediaType || '') }));
    },
    async pages(chapter) {
      if (chapter.whole) return { file: () => blob(`/books/${chapter.id}/file`) };
      return (await json(`/books/${chapter.id}/pages`)).map((p) => () => blob(`/books/${chapter.id}/pages/${p.number}?convert=${/avif|jxl|heic/.test(p.mediaType) ? 'jpeg' : ''}`.replace(/\?convert=$/, '')));
    },
  };
}

/* ---------- Suwayomi ---------- */

function suwayomi({ url, user, key }) {
  const headers = user || key ? { Authorization: `Basic ${btoa(unescape(encodeURIComponent(`${user}:${key}`)))}` } : {};
  const ask = async (query, variables = {}) => {
    const answer = await (await request(`${url}/api/graphql`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) })).json().catch(() => null);
    if (!answer) throw problem('That address is not a Suwayomi server.');
    if (!answer.data || answer.errors?.length) throw problem(/auth|login/i.test(answer.errors?.[0]?.message || '') ? 'It did not accept that sign-in. In Suwayomi, choose basic sign-in, then check the name and password.' : `Suwayomi answered: ${answer.errors?.[0]?.message || 'nothing'}`);
    return answer.data;
  };
  const picture = async (path) => (await request(new URL(path, url).href, { headers, wait: 60000 })).blob();
  return {
    async titles(query) {
      const { mangas } = await ask('query($first:Int){mangas(condition:{inLibrary:true},first:$first,order:[{by:TITLE,byType:ASC}]){nodes{id title author genre thumbnailUrl source{lang} chapters{totalCount}}}}', { first: 2000 }).catch(() => ask('query{mangas(condition:{inLibrary:true}){nodes{id title author genre thumbnailUrl source{lang} chapters{totalCount}}}}'));
      return mangas.nodes.filter((m) => !query || m.title.toLowerCase().includes(query.toLowerCase())).map((m) => ({
        id: m.id, title: m.title, author: m.author || '', genres: m.genre || [], count: m.chapters?.totalCount, lang: code(m.source?.lang),
        ...(m.thumbnailUrl && { cover: () => picture(m.thumbnailUrl) }),
      }));
    },
    async chapters(title) {
      const { manga } = await ask('query($id:Int!){manga(id:$id){chapters{nodes{id name chapterNumber sourceOrder}}}}', { id: Number(title.id) });
      return manga.chapters.nodes.sort((a, b) => b.sourceOrder - a.sourceOrder).map((c) => ({ id: c.id, title: c.name, number: c.chapterNumber }));
    },
    async pages(chapter) {
      const { fetchChapterPages } = await ask('mutation($id:Int!){fetchChapterPages(input:{chapterId:$id}){pages}}', { id: Number(chapter.id) });
      return (fetchChapterPages?.pages || []).map((path) => () => picture(path));
    },
  };
}

/* ---------- Kavita ---------- */

function kavita({ url, key }) {
  let token = null;
  const headers = async () => {
    // Older versions swap the key for a token first. Newer ones take the key itself.
    token ??= await request(`${url}/api/Plugin/authenticate?apiKey=${encodeURIComponent(key)}&pluginName=YallaManga`, { method: 'POST' })
      .then((r) => r.json()).then((r) => r.token || '').catch((error) => { if (/did not answer|too long|aren?’?t allowed|isn’t allowed|secure/.test(error.message)) throw error; return ''; });
    return { 'x-api-key': key, ...(token && { Authorization: `Bearer ${token}` }) };
  };
  const json = async (path, body) => (await request(`${url}/api/${path}`, body ? { method: 'POST', headers: { ...(await headers()), 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { headers: await headers() })).json();
  const blob = async (path) => (await request(`${url}/api/${path}${path.includes('?') ? '&' : '?'}apiKey=${encodeURIComponent(key)}`, { headers: await headers() })).blob();
  return {
    async titles(query) {
      const found = await json('Series/all-v2?PageNumber=1&PageSize=60', { statements: query ? [{ comparison: 7, field: 1, value: query }] : [], combination: 1, limitTo: 0, sortOptions: { sortField: 1, isAscending: true } });
      return found.map((s) => ({ id: s.id, title: s.localizedName || s.name, cover: () => blob(`Image/series-cover?seriesId=${s.id}`) }));
    },
    async chapters(title) {
      const volumes = await json(`Series/volumes?seriesId=${title.id}`);
      return volumes.flatMap((v) => v.chapters.map((c) => ({ id: c.id, pages: c.pages, whole: [3, 4].includes(c.files?.[0]?.format), title: c.titleName || (Number(c.minNumber ?? c.number) > -1000 && c.range ? `Chapter ${c.range}` : v.name ? `Volume ${v.name}` : c.title || title.title) })));
    },
    async pages(chapter) {
      if (chapter.whole) return { file: () => blob(`Download/chapter?chapterId=${chapter.id}`) };
      return Array.from({ length: chapter.pages }, (_, i) => () => blob(`Reader/image?chapterId=${chapter.id}&page=${i}`));
    },
  };
}

/* ---------- OPDS catalogs ---------- */

function opds({ url: raw, user, key, kind, search: searchAt }) {
  // {lang} in an address stands for the language being learned.
  const fill = (address) => address.replaceAll('{lang}', learning());
  const url = fill(raw);
  // The password goes to this server only, even when its catalog points elsewhere.
  const headers = (href) => (user && new URL(href).origin === new URL(url).origin ? { Authorization: `Basic ${btoa(String.fromCharCode(...new TextEncoder().encode(`${user}:${key}`)))}` } : {});
  const blob = async (href) => (await request(href, { wait: 120000, headers: headers(href) })).blob();
  let template = '';
  async function feed(href, next) {
    const xml = new DOMParser().parseFromString(await (await request(href, { headers: headers(href) })).text(), 'application/xml');
    if (xml.querySelector('parsererror') || !xml.querySelector('feed')) throw problem('That address is not an OPDS catalog.');
    if (next) next.href = xml.querySelector('feed > link[rel=next]')?.getAttribute('href');
    const search = xml.querySelector('feed > link[rel=search]')?.getAttribute('href');
    if (search?.includes('{searchTerms}')) template = new URL(search.replace('{searchTerms}', 'SEARCHTERMS'), href).href;
    return [...xml.querySelectorAll('entry')].map((entry) => {
      const links = [...entry.querySelectorAll('link')].map((l) => ({ rel: l.getAttribute('rel') || '', type: l.getAttribute('type') || '', href: new URL(l.getAttribute('href'), href).href }));
      const gutenberg = entry.querySelector('id')?.textContent.match(/gutenberg\.org\/ebooks\/(\d+)/)?.[1]; // its lists carry only a tiny stand-in
      const image = gutenberg ? { href: `https://www.gutenberg.org/cache/epub/${gutenberg}/pg${gutenberg}.cover.medium.jpg` } : links.find((l) => /opds-spec\.org\/image/.test(l.rel) && !l.href.startsWith('data:'));
      // Comics first, then the book formats this app opens.
      const file = [/comicbook|cbz|application\/zip/, /epub/, /pdf/, /text\/plain/].map((want) => links.find((l) => /acquisition/.test(l.rel) && !/buy|borrow|sample|subscribe/.test(l.rel) && want.test(`${l.type} ${l.href}`))).find(Boolean);
      const inside = links.find((l) => /atom\+xml/.test(l.type) && !/self|start|up|search|related/.test(l.rel));
      const title = entry.querySelector('title')?.textContent.trim() || 'Untitled';
      const about = entry.querySelector('content')?.textContent || '';
      const [, series, number] = about.match(/SERIES:\s*(.+?)\s*\[([\d.]+)\]/) || []; // how Calibre writes them
      const tags = about.match(/TAGS:\s*(.+)/)?.[1].split(/,\s*/) || [];
      return (file || inside) && { id: entry.querySelector('id')?.textContent || title, title, series, number: Number(number) || 0, genres: [...tags, ...[...entry.querySelectorAll('category')].map((c) => c.getAttribute('label') || c.getAttribute('term') || '')], file: file?.href, inside: file ? null : inside.href, cover: image ? () => blob(image.href) : null };
    }).filter(Boolean);
  }
  /** Every page of a list of books, up to a sensible number. */
  async function whole(href) {
    const out = [];
    for (let at = href, turn = 0; at && turn < 20; turn++) {
      const next = {};
      out.push(...await feed(at, next));
      at = next.href && new URL(next.href, at).href;
    }
    return out;
  }
  /** Books of one series become one title with its chapters in order. */
  function gathered(books) {
    const groups = new Map();
    for (const book of books) {
      const name = book.series || book.id;
      groups.set(name, [...(groups.get(name) || []), book]);
    }
    return [...groups].map(([name, all]) => {
      if (!all[0].series) return all[0];
      const inOrder = all.sort((a, b) => a.number - b.number || a.title.localeCompare(b.title, undefined, { numeric: true }));
      return { ...inOrder[0], id: `series:${name}`, title: name, books: inOrder, count: inOrder.length, file: null };
    });
  }
  return {
    async titles(query) {
      if (kind === 'calibre') {
        const root = await feed(url);
        if (query && template) return gathered((await whole(template.replace('SEARCHTERMS', encodeURIComponent(query)))).filter((b) => b.file));
        // Calibre's first page is a list of ways to sort, not of books.
        const newest = root.find((e) => e.inside && /newest|recent/i.test(e.title)) || root.find((e) => e.inside && /title/i.test(e.title));
        if (newest) return gathered((await whole(newest.inside)).filter((b) => b.file)).filter((t) => t.title.toLowerCase().includes((query || '').toLowerCase()));
      }
      if (query && searchAt) return feed(fill(searchAt).replaceAll('{searchTerms}', encodeURIComponent(query)));
      return (await feed(url)).filter((t) => t.title.toLowerCase().includes((query || '').toLowerCase()));
    },
    async chapters(title) {
      if (title.books) return title.books;
      if (title.file) return [{ id: title.id, title: title.title, file: title.file }];
      const books = await feed(title.inside);
      // One book offered in several ways is still one book; the last way listed has the pictures.
      const ways = books.length > 1 && books.every((b) => b.file && b.title === books[0].title) ? books.slice(-1) : books;
      return ways.map((e) => (e.file ? e : { ...e, open: e }));
    },
    pages: async (chapter) => ({ file: () => blob(chapter.file) }),
  };
}

/* ---------- A list someone shares as a link ---------- */
// { "name": "...", "titles": [{ "title", "language", "direction": "rtl"|"ltr", "level": 0-4, "cover",
//   "chapters": [{ "title", "file": "x.cbz" } or { "title", "pages": ["1.jpg", ...] }] }] }

/* ---------- Lists of sources ---------- */

// Open catalogs and verified, explicitly selected JavaScript extension manifests.
const FORMATS = { opds: 'opds', calibre: 'calibre', titles: 'list', list: 'list', peppercarrot: 'peppercarrot' };
/** Reads catalog and versioned JavaScript source manifests. */
export function readSources(data, base, lang = '') {
  if (!Array.isArray(data?.sources)) throw problem('That file is not a source list.');
  const usable = data.sources.slice(0, 500).map((s) => {
    if (s?.jsUrl || s?.runtime) return extensionEntry(s, base, lang);
    const kind = Object.hasOwn(FORMATS, s?.format) ? FORMATS[s.format] : null;
    let url;
    try { url = new URL(s.url || s.baseUrl, base).href.replaceAll('%7B', '{').replaceAll('%7D', '}'); } catch { return null; }
    if (!kind || !s.name || !/^https?:/.test(url)) return null;
    const inside = kind === 'list' && Array.isArray(s.titles) ? s.titles : undefined;
    return { kind, url, key: '', lang: s.lang === 'multi' ? '' : String(s.lang || ''), name: String(s.name).slice(0, 60), about: String(s.about || '').slice(0, 200), license: String(s.license || '').slice(0, 80), ...(typeof s.search === 'string' && { search: s.search }), ...(inside && { titles: inside }) };
  }).filter(Boolean);
  if (!usable.length) {
    throw problem(data.sources.some((s) => s?.jsUrl) ? `None of the ${data.sources.length} sources in this list have a supported format. JavaScript extensions need runtime, id, name, HTTPS baseUrl and jsUrl, and a SHA-256 checksum.` : 'That list has no sources this app can open.');
  }
  return usable;
}
export const freeSources = async () => { const at = new URL('sources/free.json', document.baseURI); return readSources(await (await fetch(at)).json(), at.href); };
export const added = (source) => sources.find((s) => s.kind === source.kind && s.url === source.url && (s.kind !== 'extension' || s.extensionId === source.extensionId));
export const addSource = (source) => keep(source);

function readList(data, base) {
  if (!Array.isArray(data?.titles)) throw problem('That file is not a manga list this app can read.');
  const full = (href) => { try { const u = new URL(href, base); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };
  return data.titles.filter((t) => t?.title && Array.isArray(t.chapters)).map((t, i) => ({
    id: String(i), title: String(t.title), author: t.author ? String(t.author) : '', count: t.chapters.length, genres: Array.isArray(t.genres) ? t.genres.map(String) : [], lang: code(t.language),
    rtl: t.direction ? t.direction === 'rtl' : undefined, level: Number.isInteger(t.level) && t.level >= 0 && t.level < 5 ? t.level : undefined,
    cover: full(t.cover) ? async () => (await request(full(t.cover))).blob() : null,
    list: t.chapters.map((c, n) => ({ id: `${i}:${n}`, title: String(c.title || `Chapter ${n + 1}`), file: c.file ? full(c.file) : null, urls: (c.pages || []).map(full).filter(Boolean) })),
  }));
}
function list({ url, titles: inside }) {
  return {
    async titles(query) {
      const titles = readList(inside ? { titles: inside } : await (await request(url)).json(), url);
      return titles.filter((t) => t.title.toLowerCase().includes((query || '').toLowerCase()));
    },
    chapters: async (title) => title.list.map((c) => ({ ...c, pages: c.urls.length || undefined })),
    pages: async (chapter) => (chapter.file ? { file: async () => (await request(chapter.file, { wait: 900000 })).blob() } : chapter.urls.map((href) => async () => (await request(href)).blob())),
  };
}

/* ---------- Keeping them ---------- */

/* ---------- Pepper&Carrot, through the list its site makes for apps ---------- */

const PEPPER = { en: 'en', ja: 'ja', ko: 'kr', zh: 'cn' }; // its own codes, for the languages pictures can be read in
function peppercarrot({ url }) {
  const base = url.replace(/[^/]*$/, '');
  const at = (episode, lang, page = '') => `${base}${episode}/low-res/${PEPPER[lang]}_Pepper-and-Carrot_by-David-Revoy_E${episode.slice(2, 4)}${page}`;
  const picture = async (address) => {
    try { return await (await request(`${address}.jpg`)).blob(); } catch (error) {
      if (error.status !== 404) throw error;
      return (await request(`${address}.gif`)).blob(); // a few pages move
    }
  };
  const episodes = async () => (await (await request(url)).json()).filter((e) => /^ep\d\d_[\w-]+$/.test(e.name) && e.total_pages > 0);
  return {
    async titles(query) {
      const all = await episodes();
      const lang = PEPPER[learning()] ? learning() : 'en';
      return 'pepper&carrot david revoy'.includes((query || '').toLowerCase()) ? [{ id: 'peppercarrot', title: 'Pepper&Carrot', author: 'David Revoy', lang, rtl: false, level: 1, count: all.length, genres: ['Comedy', 'Fantasy', 'Adventure'], cover: () => picture(at(all[0].name, 'en')), all }] : [];
    },
    chapters: async (title) => title.all.map((e) => {
      const lang = e.translated_languages.includes(PEPPER[title.lang]) ? title.lang : 'en';
      return { id: `${e.name}:${lang}`, episode: e.name, lang, pages: e.total_pages + 1, title: `Episode ${Number(e.name.slice(2, 4))}: ${e.name.slice(5).replace(/-s-/g, '’s ').replace(/-/g, ' ')}` };
    }),
    pages: async ({ episode, lang, pages }) => Array.from({ length: pages }, (_, i) => () => picture(at(episode, lang, `P${String(i).padStart(2, '0')}`))),
  };
}

const MAKERS = { komga, kavita, suwayomi, calibre: opds, opds, list, peppercarrot, extension };
let sources = [];
const live = new Map();

export async function loadSources() { sources = (await all('sources')).sort((a, b) => a.added - b.added); }
export const connected = () => sources;
export function open(source) {
  if (!live.has(source.id)) live.set(source.id, MAKERS[source.kind](source));
  return live.get(source.id);
}

async function keep(source) {
  // Tried first: nothing, and above all no key, is stored for a place that does not answer.
  const adapter = MAKERS[source.kind](source);
  // A verified extension can be enabled even if its catalog is temporarily offline.
  // Discover reports catalog errors and lets the reader retry.
  if (source.kind === 'extension') await adapter.verify();
  const titles = source.kind === 'extension' ? [] : await adapter.titles('');
  const same = added(source);
  const kept = { id: same?.id || newId(), added: same?.added || Date.now(), levels: same?.levels || {}, ...source };
  await put('sources', kept);
  live.set(kept.id, adapter);
  sources = [...sources.filter((s) => s.id !== kept.id), kept];
  return { source: kept, count: titles.length };
}

export async function connect({ kind, address, key, user = '', lang }) {
  const url = tidyUrl(address);
  if (!KINDS[kind].user && !key.trim()) throw problem(`Enter the ${KINDS[kind].key.toLowerCase()}.`);
  if (kind === 'calibre' && !/opds/.test(url.pathname)) url.pathname = `${url.pathname.replace(/\/+$/, '')}/opds`;
  const clean = kind === 'suwayomi' ? url.origin : KINDS[kind].user ? url.href : (url.origin + url.pathname).replace(/\/+$/, '').replace(/\/(api|login|libraries|home).*$/, '');
  return keep({ kind, url: clean, key: KINDS[kind].user ? key : key.trim(), user: user.trim(), lang, name: `${kind === 'opds' ? 'Catalog' : KINDS[kind].name}, ${url.hostname}` });
}

export async function disconnect(source) {
  await remove('sources', source.id);
  live.delete(source.id);
  sources = sources.filter((s) => s.id !== source.id);
}

/** A level the reader gave a title, 0 to 4. */
export async function setLevel(source, title, level) {
  source.levels = { ...source.levels, [title.id]: level };
  await put('sources', source);
}
export const levelOf = (source, title) => source.levels?.[title.id] ?? title.level;

/** Works out what a pasted link is. Gives { file, name } for one manga, or { source, count } for a whole list. */
export async function addLink(address, lang) {
  const url = tidyUrl(address);
  const res = await request(url.href, { wait: 120000 });
  const blob = await res.blob();
  const start = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  const name = decodeURIComponent(url.pathname.split('/').pop() || url.hostname);
  if ((start[0] === 0x50 && start[1] === 0x4b) || (start[0] === 0x25 && start[1] === 0x50) || /\.txt$/i.test(name)) return { file: new File([blob], name), name };
  if ((start[0] === 0xff && start[1] === 0xd8) || (start[0] === 0x89 && start[1] === 0x50)) return { file: new File([blob], name, { type: start[0] === 0xff ? 'image/jpeg' : 'image/png' }), name };
  const text = await blob.text();
  if (/^\s*</.test(text) && /<feed[\s>]/.test(text.slice(0, 2000)) && !lang) throw problem('That is a whole catalog. Choose the language most of it is in, then add it again.');
  if (/^\s*</.test(text) && /<feed[\s>]/.test(text.slice(0, 2000))) return keep({ kind: 'opds', url: url.href, key: '', lang, name: `Catalog, ${url.hostname}` });
  let data = null;
  try { data = JSON.parse(text); } catch {
    // An ordinary page may name its catalog, the way it names a news feed.
    const catalog = new DOMParser().parseFromString(text, 'text/html').querySelector('link[type*="opds"][href], link[type*="atom+xml"][type*="profile=opds"][href]')?.getAttribute('href');
    if (!catalog) throw problem('That link opens a web page, not a file or a list. The site has to offer a catalog that apps can read.');
    if (!lang) throw problem('That site has a catalog. Choose the language most of it is in, then add it again.');
    return keep({ kind: 'opds', url: new URL(catalog, url.href).href, key: '', lang, name: url.hostname });
  }
  if (Array.isArray(data?.sources) || (Array.isArray(data) && data.some((s) => s?.jsUrl || s?.format))) {
    const manifest = Array.isArray(data) ? { sources: data } : data;
    return { sources: readSources(manifest, url.href, lang), name: String(manifest.name || url.hostname).slice(0, 60) };
  }
  readList(data, url.href);
  return keep({ kind: 'list', url: url.href, key: '', lang, name: String(data.name || url.hostname).slice(0, 60) });
}
