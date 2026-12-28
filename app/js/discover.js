// Discover: rows of titles from AniList, by rank and by genre, whatever the reader's sources are.
// Inside Claude, where other sites cannot be reached, it shows drawn samples instead.
import { $, el } from './ui.js';
import { connected, open, plainly, shutIn } from './sources.js';
import { cover } from './covers.js';
import { DOODLES, blank } from './doodles.js';
import { TARGETS, languageOf } from './dialects.js';
import { target } from './target.js';
import { relay } from './relay.js';
import { linked, entriesIn, STATES } from './lists.js';
import { rows, browse, isSame, GENRES, SORTS, KINDS, STATES as STATUSES } from './catalog.js';
import { workTile, face, openWork, openOwn, openListed } from './title.js';
import { forgetCopies, pool } from './finder.js';
import { shelfOf, unreadIn } from './shelves.js';

// [title, genres, step from 0 (easiest) to 4, drawing, tone, hot rank, popular rank]
const TITLES = [
  ['Rain Cat Diary', 'Slice of life, Comedy', 0, 'cat', 0, 3, 1], ['Kite Season', 'Slice of life, Drama', 0, 'kite', 1, 9, 6], ['Olive Street', 'Slice of life, Rom-com', 0, 'olive', 2, 6, 11],
  ['Moon Courier', 'Adventure, Fantasy', 1, 'moon', 1, 1, 4], ['Last Train Home', 'Romance, Drama', 1, 'train', 0, 8, 2], ['My Quiet Ghost', 'Comedy, Horror', 1, 'ghost', 0, 4, 9],
  ['Harbor Days', 'Drama, Romance', 2, 'wave', 0, 5, 7], ['Tin Heart', 'Science fiction, Action', 2, 'robot', 2, 2, 10], ['Lights on Ninth', 'Mystery, Drama', 2, 'city', 1, 11, 3],
  ['Twin Blades', 'Action, Fantasy', 3, 'duel', 0, 7, 5], ['The Night Shift', 'Thriller, Horror', 3, 'ghost', 2, 10, 13], ['Undertow', 'Thriller, Mystery', 3, 'wave', 1, 12, 12],
  ['Machine Prayer', 'Science fiction, Mystery', 4, 'robot', 1, 13, 8], ['A City of Glass', 'Science fiction, Thriller', 4, 'city', 2, 14, 14], ['Oath of the North', 'Action, Adventure', 4, 'duel', 2, 15, 15],
  ['Cat Got Your Seat', 'Rom-com', 0, 'cat', 2, 16, 16], ['Two Stops Early', 'Rom-com', 1, 'train', 2, 17, 17], ['Skyline Runners', 'Action, Comedy', 1, 'kite', 2, 18, 18],
  ['Salt Road', 'Adventure, Fantasy', 2, 'wave', 2, 19, 19], ['The Tide House', 'Horror, Mystery', 2, 'moon', 0, 20, 20], ['Orchard Letters', 'Romance, Slice of life', 3, 'olive', 1, 21, 21],
].map(([title, genre, step, art, , hot, popular], i) => ({ title, genre, step, art, tone: (i + (step % 2)) % 4, hot, popular, rows: genre.split(', ') }));

const sample = (t) => ({ key: `sample:${t.title}`, title: t.title, names: [t.title], kind: 'Sample', status: '', chapters: 0, genres: t.rows, art: cover(t.art, t.tone) });

let hooks = {};
export function setUpDiscover(given) { hooks = given; }

/* ---------- Rows ---------- */

function ranked(work, i) {
  const node = workTile(work);
  node.classList.add('ranked');
  node.prepend(el('span', { className: 'rank', textContent: i + 1 }));
  return node;
}
const line = (work) => el('button', { className: 'line-item', onclick: () => openWork(work) }, face(work), el('span', {}, el('b', { textContent: work.title }), el('small', { textContent: [work.kind, work.status].filter(Boolean).join(' · ') })));
function shelf(title, note, nodes, { all, slim } = {}) {
  const name = el('h2', { textContent: title });
  const head = all ? el('button', { className: 'shelf-head to', onclick: all }, name, el('i', { innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>' })) : el('div', { className: 'shelf-head' }, name, note ? el('p', { textContent: note }) : '');
  if (all) head.setAttribute('aria-label', `${title}, see all`);
  return el('section', { className: 'shelf' }, head, el('div', { className: `row-scroll${slim ? ' slim' : ''}` }, ...nodes));
}
const waiting = () => Array.from({ length: 3 }, () => el('section', { className: 'shelf waiting', ariaHidden: 'true' }, el('i'), el('div', { className: 'row-scroll' }, ...Array.from({ length: 6 }, () => el('span', { className: 'book' }, el('span', { className: 'cover' }))))));
const drawer = (title, text, ...buttons) => el('section', { className: 'prompt' }, el('h2', { textContent: title }), el('p', { textContent: text }), ...buttons);

/* ---------- Reading lists from other sites ---------- */

let state = 'reading';
const progressOf = (e) => (e.total ? `Chapter ${e.progress} of ${e.total}` : e.progress ? `Chapter ${e.progress}` : STATES[e.state]);
export const showListed = openListed;
let listed = '';
function drawLists() {
  if (!linked().length || busy()) { listed = ''; return $('discover-lists').replaceChildren(); }
  const list = entriesIn(state);
  const look = [state, ...list.slice(0, 200).map((e) => `${e.title}:${e.progress}:${e.total}:${e.cover}`)].join('|');
  if (look === listed) return;
  listed = look;
  const chips = el('div', { className: 'row-scroll' }, ...Object.entries(STATES).map(([name, text]) => {
    const b = el('button', { className: 'chip', textContent: text, onclick: () => { state = name; drawLists(); } });
    b.setAttribute('aria-pressed', name === state);
    return b;
  }));
  $('discover-lists').replaceChildren(el('section', { className: 'shelf' }, el('div', { className: 'shelf-head' }, el('h2', { textContent: 'My reading list' })), chips,
    list.length ? el('div', { className: 'row-scroll' }, ...list.slice(0, 200).map((e) => {
      const box = face({ key: '', title: e.title, cover: e.cover });
      if (e.total && e.progress) { const i = el('i'); i.style.width = `${Math.min(100, (e.progress / e.total) * 100)}%`; box.append(i); }
      return el('button', { className: 'book', onclick: () => openListed(e) }, box, el('b', { textContent: e.title }), el('small', { textContent: progressOf(e) }));
    })) : el('p', { className: 'note', textContent: 'Nothing here.' })));
}

/* ---------- The reader's own libraries, all in one row ---------- */

const asked = new Map(); // `${source}|${query}` -> { at, titles, error }
const covers = new Map(); // address of each cover already loaded
async function ask(source, text = '') {
  const id = `${source.id}|${text}|${source.lang ? '' : languageOf(target())}`;
  const old = asked.get(id);
  if (old && Date.now() - old.at < 300000) return old;
  let answer;
  try { answer = { at: Date.now(), titles: await open(source).titles(text) }; } catch (error) { console.warn(source.name, error); answer = { at: 0, titles: [], error: plainly(error) }; }
  asked.set(id, answer);
  return answer;
}
export function forget() { drawn.at = 0; asked.clear(); forgetCopies(); }

const watcher = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target: box }) => {
  if (!isIntersecting) return;
  watcher.unobserve(box);
  box.load();
}), { rootMargin: '300px' });
function ownTile(source, title) {
  const box = el('span', { className: 'cover bare', textContent: title.title });
  const id = `${source.id}|${title.id}`;
  const put = (src) => { box.classList.remove('bare'); box.replaceChildren(el('img', { src, alt: '' })); };
  if (covers.has(id)) put(covers.get(id));
  else if (title.cover) {
    box.load = async () => { try { covers.set(id, URL.createObjectURL(await title.cover())); put(covers.get(id)); } catch { /* the title stays readable on the plain cover */ } };
    watcher.observe(box);
  }
  return el('button', { className: 'book', onclick: () => openOwn(source, title) }, box, el('b', { textContent: title.title }), el('small', { textContent: title.author || source.name }));
}
/** Each title once, whichever places have it. `seen` are names already on the page. */
function once(list, seen = []) {
  const names = [...seen];
  return list.filter(({ title }) => { if (isSame(names, title.title)) return false; names.push(title.title); return true; });
}
const libraries = () => connected().filter((s) => s.kind !== 'extension');
/** A quiet line for places that did not answer, in place of an error for each. */
function trouble(failed) {
  if (!failed.length) return [];
  const names = failed.map((f) => f.source.name);
  return [el('details', { className: 'failed' }, el('summary', {}, el('span', { textContent: `${names.length === 1 ? `${names[0]} didn’t` : `${names.length} sources didn’t`} load` })), ...failed.map((f) => el('p', { className: 'note', textContent: `${f.source.name}: ${f.error}` })),
    el('button', { textContent: 'Try again', onclick: () => { forget(); drawDiscover(); } }))];
}

/* ---------- Search and see all ---------- */

let query = '';
let wish = null; // { title, genre, country, status, sort } while looking at one list
const busy = () => !!(query || wish);

function drawFilters() {
  const given = wish || {};
  const pick = (label, name, options) => {
    const select = $(`filter-${name}`);
    if (!select.options.length) {
      select.append(el('option', { value: '', textContent: label }), ...options.map(([value, textContent]) => el('option', { value, textContent })));
      select.onchange = () => { wish = { ...wish, [name]: select.value, title: '' }; if (!['genre', 'country', 'status', 'sort'].some((k) => wish[k])) wish = null; drawDiscover(); };
    }
    select.value = given[name] || '';
  };
  pick('Any genre', 'genre', GENRES.map((g) => [g, g]));
  pick('Any kind', 'country', Object.entries(KINDS));
  pick('Any status', 'status', Object.entries(STATUSES));
  pick('Any order', 'sort', Object.entries(SORTS));
}
const seeAll = (title, given) => () => { wish = { title, ...given }; drawDiscover(); scrollTo(0, 0); };

async function drawList() {
  const mine = ++turn;
  const text = query;
  const given = { text, ...wish };
  const title = text ? `Results for “${$('find-title').value.trim()}”` : wish.title || [SORTS[wish.sort], wish.genre, KINDS[wish.country], STATUSES[wish.status]].filter(Boolean).join(' · ');
  const back = el('button', { className: 'round small', innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', onclick: leaveList });
  back.setAttribute('aria-label', 'Back to Discover');
  const grid = el('div', { className: 'grid' });
  const foot = el('div', { className: 'foot' }, blank('reading', 'Looking…'));
  $('discover-body').replaceChildren(el('div', { className: 'list-head' }, back, el('h2', { textContent: title })), grid, foot);
  const names = [];
  let page = 1;
  const more = async () => {
    foot.replaceChildren(blank('reading', 'Looking…'));
    try {
      const found = await browse(given, page);
      if (mine !== turn) return;
      page++;
      names.push(...found.works.flatMap((w) => w.names));
      grid.append(...found.works.map((w) => workTile(w)));
      foot.replaceChildren(...(found.more ? [el('button', { className: 'wide', textContent: 'Show more', onclick: more })] : grid.childElementCount ? [] : [blank('empty', 'Nothing matches that.')]));
    } catch (error) {
      if (mine !== turn) return;
      foot.replaceChildren(el('p', { className: 'note', textContent: plainly(error) }), el('button', { textContent: 'Try again', onclick: more }));
    }
  };
  await more();
  if (mine !== turn || text.length < 2 || !connected().length) return;
  // What only the reader's own places have, after everything AniList knows.
  const spot = el('section', { className: 'shelf' });
  $('discover-body').append(spot);
  const say = el('p', { className: 'note', textContent: 'Looking in your sources…' });
  spot.append(say);
  const found = [];
  await pool(connected(), async (source) => {
    const { titles } = await ask(source, text);
    if (mine !== turn) return;
    found.push(...titles.slice(0, 20).map((title) => ({ source, title })));
    const only = once(found, names);
    if (only.length) spot.replaceChildren(el('div', { className: 'shelf-head' }, el('h2', { textContent: 'Only in your sources' })), el('div', { className: 'grid' }, ...only.slice(0, 60).map((x) => ownTile(x.source, x.title))));
  });
  if (mine === turn && say.isConnected) spot.remove();
}
function leaveList() { query = ''; wish = null; $('find-title').value = ''; drawDiscover(); }

/* ---------- The page ---------- */

let turn = 0;
const starter = () => relay() && !document.documentElement.dataset.publicRelay;
const start = () => el('section', { className: 'prompt start' }, el('i', { className: 'pal', innerHTML: DOODLES.reading }), el('h2', { textContent: 'Choose where you read from' }), el('p', { textContent: 'Tap any title below to see it. To read, add free manga, your own library or a link.' }),
  el('button', { className: 'go', textContent: 'Free manga and books', onclick: () => hooks.free() }), el('div', { className: 'pair' }, el('button', { textContent: 'Connect', onclick: () => hooks.connect() }), el('button', { textContent: 'Add a link', onclick: () => hooks.link() })));

/** What the rows show, in one line of text. When nothing in it changed, they stay as they are, and so do their pictures. */
const lookOf = (found) => [languageOf(target()), libraries().map((s) => s.id), ...[...found.top, ...found.hot, ...found.popular, ...found.genres.flatMap((g) => g.works)].map((w) => { const t = shelfOf(w); return `${w.key}${t ? `:${t.level}:${t.added ? unreadIn(t) : ''}` : ''}`; })].join('|');
let drawn = { look: '', at: 0 };
async function drawRows() {
  const mine = ++turn;
  const body = $('discover-body');
  if (body.querySelector('.credit') && Date.now() - drawn.at < 300000) {
    const found = await rows().catch(() => null);
    if (mine !== turn) return;
    if (found && lookOf(found) === drawn.look) return;
  }
  if (!body.querySelector('.shelf:not(.waiting)') || body.querySelector('.list-head')) body.replaceChildren(...waiting());
  // The reader's own libraries show as soon as they answer, even when AniList is slow or cannot be reached.
  const own = el('div', { className: 'own' });
  drawLibraries(own, mine);
  if (libraries().length && body.querySelector('.waiting')) body.prepend(own);
  let found = null;
  let error = '';
  try { found = await rows(); } catch (e) { error = plainly(e); }
  if (mine !== turn) return;
  drawn = { look: found ? lookOf(found) : '', at: Date.now() };
  body.replaceChildren(...(found ? [
    shelf('Top 10', '', found.top.map(ranked)),
    shelf('Hot right now', '', found.hot.map((w) => workTile(w)), { all: seeAll('Hot right now', { sort: 'TRENDING_DESC' }) }),
    own,
    shelf('Most read', '', found.popular.map((w) => workTile(w)), { all: seeAll('Most read', { sort: 'POPULARITY_DESC' }) }),
    ...found.genres.map(({ name, works }, i) => shelf(`Best in ${name.toLowerCase()}`, '', works.map((w) => (i % 3 === 0 ? line(w) : workTile(w))), { slim: i % 3 === 0, all: seeAll(`Best in ${name.toLowerCase()}`, { genre: name, sort: 'SCORE_DESC' }) })),
    el('p', { className: 'note credit' }, 'Titles, scores and covers from ', el('a', { href: 'https://anilist.co', target: '_blank', rel: 'noopener', textContent: 'AniList' }), '.'),
  ] : [own, drawer('Discover couldn’t load', error, el('button', { textContent: 'Try again', onclick: drawDiscover }))]));
}
async function drawLibraries(own, mine) {
  const places = libraries();
  const answers = await Promise.all(places.map((s) => ask(s)));
  if (mine !== turn) return;
  const titles = once(answers.flatMap((a, i) => a.titles.map((title) => ({ source: places[i], title }))));
  own.replaceChildren(...(titles.length ? [shelf('In your libraries', '', titles.slice(0, 80).map((x) => ownTile(x.source, x.title)))] : []),
    ...trouble(answers.flatMap((a, i) => (a.error ? [{ source: places[i], error: a.error }] : []))));
}

function drawSamples() {
  turn++;
  if (query) {
    const shown = TITLES.filter((t) => `${t.title} ${t.genre}`.toLowerCase().includes(query));
    return $('discover-body').replaceChildren(shown.length ? el('div', { className: 'grid' }, ...shown.map((t) => workTile(sample(t)))) : blank('empty', 'Nothing matches that yet.'));
  }
  const by = (rank) => [...TITLES].sort((a, b) => a[rank] - b[rank]).slice(0, 10).map(sample);
  const names = [...new Set(TITLES.flatMap((t) => t.rows))];
  $('discover-body').replaceChildren(shelf('Top 10', 'Sample titles. The real ones show when the app runs on its own.', by('popular').map(ranked)), shelf('Hot right now', '', by('hot').map((w) => workTile(w))),
    ...names.map((name) => shelf(`Best in ${name.toLowerCase()}`, '', TITLES.filter((t) => t.rows.includes(name)).map((t) => workTile(sample(t))))));
}

export function drawDiscover() {
  $('discover-language').textContent = TARGETS[languageOf(target())].name;
  $('discover-filters').hidden = shutIn();
  drawFilters();
  drawLists();
  $('discover-intro').replaceChildren(...(busy() ? [] : starter() ? [drawer('Your PC starter is out of date', 'Sources can’t load through it. Close its window, then run Start Hakoon from the newest download.')] : connected().length ? [] : [start()]));
  if (shutIn()) return drawSamples();
  return busy() ? drawList() : drawRows();
}
let typing = 0;
$('find-title').oninput = () => {
  clearTimeout(typing);
  typing = setTimeout(() => { query = $('find-title').value.trim().toLowerCase(); drawDiscover(); }, 450);
};
