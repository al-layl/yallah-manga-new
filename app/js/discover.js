// Discover: rows of titles. What is hot comes first, then genres, then a row for each level.
// Until a library is connected it shows samples. After that, the library is the content.
import { $, el } from './ui.js';
import { showBlob } from './picture.js';
import { connected, open, levelOf, setLevel, plainly, shutIn } from './sources.js';
import { cover } from './covers.js';
import { DOODLES, blank } from './doodles.js';
import { TARGETS, languageOf } from './dialects.js';
import { target } from './target.js';
import { linked, entriesIn, sameTitle, STATES } from './lists.js';

const EUROPEAN = ['A1', 'A2', 'B1', 'B2', 'C1'];
const SCALES = {
  ja: ['N5', 'N4', 'N3', 'N2', 'N1'],
  ko: ['TOPIK 1', 'TOPIK 2', 'TOPIK 3', 'TOPIK 4', 'TOPIK 5'],
  zh: ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5'],
};
const NAMES = ['Beginner', 'Elementary', 'Intermediate', 'Upper intermediate', 'Advanced'];
const WHAT = ['Short lines and everyday words', 'Simple stories, a little slang', 'Longer talk and most daily topics', 'Fast dialogue, wordplay, some jargon', 'Dense text, dialect, specialist words'];

// Each row and the words that libraries use for it.
const GENRES = {
  Action: /\baction\b|martial/i,
  Adventure: /adventure/i,
  Comedy: /comedy|humou?r|gag/i,
  'Rom-com': /rom-?com|romantic comedy/i,
  Romance: /romance|\blove\b/i,
  Drama: /drama/i,
  Fantasy: /fantasy|isekai|magic/i,
  Horror: /horror/i,
  'Mystery and thriller': /mystery|thriller|suspense|detective|crime/i,
  'Science fiction': /sci-?fi|science fiction|mecha/i,
  'Slice of life': /slice of life|everyday|iyashikei/i,
};
/** The rows a title belongs in. One tagged both comedy and romance is a rom-com too. */
const rowsFor = (genres) => {
  const rows = Object.keys(GENRES).filter((name) => genres.some((g) => GENRES[name].test(g)));
  return rows.includes('Comedy') && rows.includes('Romance') && !rows.includes('Rom-com') ? [...rows, 'Rom-com'] : rows;
};
const genreRows = (tilesIn) => Object.keys(GENRES).flatMap((name) => {
  const tiles = tilesIn(name);
  return tiles.length ? [shelf(name, '', tiles)] : [];
});

// [title, genres, step from 0 (easiest) to 4, drawing, tone, hot rank, popular rank]
const TITLES = [
  ['Rain Cat Diary', 'Slice of life, Comedy', 0, 'cat', 0, 3, 1], ['Kite Season', 'Slice of life, Drama', 0, 'kite', 1, 9, 6], ['Olive Street', 'Slice of life, Rom-com', 0, 'olive', 2, 6, 11],
  ['Moon Courier', 'Adventure, Fantasy', 1, 'moon', 1, 1, 4], ['Last Train Home', 'Romance, Drama', 1, 'train', 0, 8, 2], ['My Quiet Ghost', 'Comedy, Horror', 1, 'ghost', 0, 4, 9],
  ['Harbor Days', 'Drama, Romance', 2, 'wave', 0, 5, 7], ['Tin Heart', 'Science fiction, Action', 2, 'robot', 2, 2, 10], ['Lights on Ninth', 'Mystery, Drama', 2, 'city', 1, 11, 3],
  ['Twin Blades', 'Action, Fantasy', 3, 'duel', 0, 7, 5], ['The Night Shift', 'Thriller, Horror', 3, 'ghost', 2, 10, 13], ['Undertow', 'Thriller, Mystery', 3, 'wave', 1, 12, 12],
  ['Machine Prayer', 'Science fiction, Mystery', 4, 'robot', 1, 13, 8], ['A City of Glass', 'Science fiction, Thriller', 4, 'city', 2, 14, 14], ['Oath of the North', 'Action, Adventure', 4, 'duel', 2, 15, 15],
  ['Cat Got Your Seat', 'Rom-com', 0, 'cat', 2, 16, 16], ['Two Stops Early', 'Rom-com', 1, 'train', 2, 17, 17], ['Skyline Runners', 'Action, Comedy', 1, 'kite', 2, 18, 18],
  ['Salt Road', 'Adventure, Fantasy', 2, 'wave', 2, 19, 19], ['The Tide House', 'Horror, Mystery', 2, 'moon', 0, 20, 20], ['Orchard Letters', 'Romance, Slice of life', 3, 'olive', 1, 21, 21],
].map(([title, genre, step, art, , hot, popular], i) => ({ title, genre, step, art, tone: (i + (step % 2)) % 4, hot, popular, rows: rowsFor(genre.split(', ')) }));

const scale = () => SCALES[languageOf(target())] || EUROPEAN;

let query = '';
let hooks = {};
export function setUpDiscover(given) { hooks = given; }

const picture = (t) => el('span', { className: 'cover', innerHTML: cover(t.art, t.tone) });
const badge = (t) => el('span', { className: 'level', textContent: scale()[t.step] });

function tile(t) {
  const face = picture(t);
  face.append(badge(t));
  return el('button', { className: 'book', onclick: () => show(t) }, face, el('b', { textContent: t.title }), el('small', { textContent: t.genre }));
}
function ranked(t, i) {
  const node = tile(t);
  node.classList.add('ranked');
  node.prepend(el('span', { className: 'rank', textContent: i + 1 }));
  return node;
}
function shelf(title, note, nodes) {
  return el('section', { className: 'shelf' }, el('div', { className: 'shelf-head' }, el('h2', { textContent: title }), note ? el('p', { textContent: note }) : ''), el('div', { className: 'row-scroll' }, ...nodes));
}

function openSheet(name, facts, about, note, face) {
  $('title-cover').replaceChildren(face);
  $('title-name').textContent = name;
  $('title-facts').textContent = facts;
  $('title-level').textContent = about;
  $('title-note').textContent = note;
  $('title-status').textContent = '';
  $('title-chapters').replaceChildren();
  $('title-rate').hidden = true;
  $('title-import').hidden = true;
  if (!$('title-sheet').open) $('title-sheet').showModal();
}
function show(t) {
  openSheet(t.title, `${t.genre}, ${scale()[t.step]} ${NAMES[t.step].toLowerCase()}`, WHAT[t.step], 'This is a sample title, so there is nothing to read yet. Connect your library or add a link to fill this page.', picture(t));
  $('title-import').hidden = false;
}
$('title-import').onclick = () => { $('title-sheet').close(); hooks.add(); };

/* ---------- The reader's own libraries ---------- */

const covers = new Map(); // address of each cover already loaded
const asked = new Map(); // what each library answered: `${source}|${query}` -> { at, titles, error }

// Covers load as they scroll into view, a few at a time by nature.
const watcher = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target: face }) => {
  if (!isIntersecting) return;
  watcher.unobserve(face);
  face.load();
}), { rootMargin: '300px' });

function face(source, title) {
  const box = el('span', { className: 'cover bare', textContent: title.title });
  const id = `${source.id}|${title.id}`;
  const put = (img) => { box.textContent = ''; box.classList.remove('bare'); box.prepend(img); const step = levelOf(source, title); if (step !== undefined) box.append(el('span', { className: 'level', textContent: scale()[step] })); };
  if (covers.has(id)) put(el('img', { src: covers.get(id), alt: '' }));
  else if (title.cover) {
    box.load = async () => {
      try {
        const img = el('img', { alt: '' });
        covers.set(id, await showBlob(img, await title.cover()));
        put(img);
      } catch { /* the title stays readable on the plain cover */ }
    };
    watcher.observe(box);
  }
  return box;
}
const ownTile = (source, title) => el('button', { className: 'book', onclick: () => showOwn(source, title) }, face(source, title),
  el('b', { textContent: title.title }), el('small', { textContent: title.count ? `${title.count} ${['komga', 'calibre'].includes(source.kind) ? 'book' : 'chapter'}${title.count === 1 ? '' : 's'}` : title.author || source.name }));

let showing = null;
async function showOwn(source, title) {
  showing = title;
  const step = levelOf(source, title);
  openSheet(title.title, source.license || title.author || source.name, step === undefined ? 'No level yet' : `${scale()[step]} ${NAMES[step].toLowerCase()}`, step === undefined ? 'Give it a level and it joins that row.' : WHAT[step], face(source, title));
  $('title-rate').hidden = false;
  $('title-levels').replaceChildren(...scale().map((name, i) => {
    const b = el('button', { onclick: async () => { await setLevel(source, title, i); showOwn(source, title); drawDiscover(); } }, el('b', { textContent: name }));
    b.setAttribute('aria-pressed', i === step);
    return b;
  }));
  const say = (text) => { if (showing === title) $('title-status').textContent = text; };
  say('Getting the chapters…');
  try {
    const chapters = await open(source).chapters(title);
    if (showing !== title) return;
    say(chapters.length ? '' : 'There is nothing to read in here.');
    $('title-chapters').replaceChildren(...chapters.map((chapter) => {
      const row = el('button', { onclick: () => (chapter.open ? showOwn(source, chapter.open) : read(source, title, chapter, say)) }, el('span', { textContent: chapter.title }),
        el('small', { textContent: chapter.open ? 'Open' : hooks.has(source, chapter) ? 'On this device' : chapter.pages ? `${chapter.pages} pages` : '' }));
      return row;
    }));
  } catch (error) {
    console.warn(error);
    say(plainly(error));
  }
}

/* ---------- Reading lists from other sites ---------- */

let state = 'reading';
const progressOf = (e) => (e.total ? `Chapter ${e.progress} of ${e.total}` : e.progress ? `Chapter ${e.progress}` : STATES[e.state]);
function listFace(e) {
  const box = el('span', { className: 'cover bare', textContent: e.title });
  const bar = [];
  if (/^https:/.test(e.cover || '') && !shutIn()) {
    // The title stands in until the cover has loaded.
    const img = el('img', { alt: '', referrerPolicy: 'no-referrer' });
    img.onload = () => { box.classList.remove('bare'); box.replaceChildren(img, ...bar); };
    box.load = () => { img.src = e.cover; };
    watcher.observe(box);
  }
  if (e.total && e.progress) { const i = el('i'); i.style.width = `${Math.min(100, (e.progress / e.total) * 100)}%`; bar.push(i); box.append(i); }
  return box;
}

export async function showListed(e) {
  const key = {};
  showing = key;
  openSheet(e.title, `${e.site}, ${STATES[e.state].toLowerCase()}`, progressOf(e), 'Reading lists only hold titles, so the pages come from your own files and libraries.', listFace(e));
  $('title-import').hidden = false;
  const rows = hooks.books().filter((b) => sameTitle(e, b.title) || sameTitle(e, b.title.split(',')[0]))
    .map((b) => el('button', { onclick: () => { $('title-sheet').close(); hooks.openBook(b); } }, el('span', { textContent: b.title }), el('small', { textContent: 'On this device' })));
  $('title-chapters').replaceChildren(...rows);
  const sources = connected();
  if (!sources.length) return;
  $('title-status').textContent = 'Looking in your libraries…';
  const found = (await Promise.all(sources.map(async (source) => {
    const titles = await open(source).titles(e.title).catch(() => []);
    return titles.filter((t) => sameTitle(e, t.title)).map((t) => el('button', { onclick: () => showOwn(source, t) }, el('span', { textContent: t.title }), el('small', { textContent: source.name })));
  }))).flat();
  if (showing !== key) return;
  $('title-status').textContent = found.length || rows.length ? '' : 'It is not in your connected libraries.';
  $('title-chapters').append(...found);
}

function drawLists() {
  if (!linked().length || query) return $('discover-lists').replaceChildren();
  const list = entriesIn(state);
  const chips = el('div', { className: 'row-scroll' }, ...Object.entries(STATES).map(([name, text]) => {
    const b = el('button', { className: 'chip', textContent: text, onclick: () => { state = name; drawLists(); } });
    b.setAttribute('aria-pressed', name === state);
    return b;
  }));
  $('discover-lists').replaceChildren(el('section', { className: 'shelf' }, el('div', { className: 'shelf-head' }, el('h2', { textContent: 'My reading list' })), chips,
    list.length ? el('div', { className: 'row-scroll' }, ...list.slice(0, 200).map((e) => el('button', { className: 'book', onclick: () => showListed(e) }, listFace(e), el('b', { textContent: e.title }), el('small', { textContent: progressOf(e) }))))
      : el('p', { className: 'note', textContent: 'Nothing here.' })));
}

let fetching = false;
async function read(source, title, chapter, say) {
  if (fetching) return;
  fetching = true;
  for (const b of $('title-chapters').children) b.disabled = true;
  try {
    await hooks.read({ source, title, chapter }, say);
    $('title-sheet').close();
  } catch (error) {
    console.warn(error);
    say(error?.name === 'QuotaExceededError' ? 'This device is out of storage for the app.' : plainly(error));
  } finally {
    fetching = false;
    for (const b of $('title-chapters').children) b.disabled = false;
  }
}

const askKey = (source, text = query) => `${source.id}|${text}|${source.lang ? '' : languageOf(target())}`;
async function ask(source) {
  const id = askKey(source);
  const old = asked.get(id);
  if (old && Date.now() - old.at < 120000) return old;
  let answer;
  try { const titles = await open(source).titles(query); answer = { at: Date.now(), titles, next: source.kind === 'extension' && titles.length ? 2 : 0 }; } catch (error) { console.warn(error); answer = { at: 0, titles: [], error: plainly(error) }; }
  asked.set(id, answer);
  return answer;
}
export function forget() { asked.clear(); }

function moreTitles(source, answer) {
  if (!answer.next) return null;
  const text = query;
  const id = askKey(source, text);
  const button = el('button', { className: 'quiet', textContent: text ? `More from ${source.name}` : 'More titles', onclick: async () => {
    button.disabled = true;
    button.textContent = 'Loading…';
    try {
      const page = await open(source).titles(text, answer.next);
      if (asked.get(id) !== answer || query !== text) return;
      const seen = new Set(answer.titles.map((t) => t.id));
      const added = page.filter((t) => { if (seen.has(t.id)) return false; seen.add(t.id); return true; });
      answer.titles.push(...added);
      answer.next = added.length ? answer.next + 1 : 0;
      answer.at = Date.now();
      drawDiscover();
    } catch (error) {
      button.textContent = 'Try again';
      button.title = plainly(error);
      button.disabled = false;
    }
  }});
  return button;
}

let turn = 0;
async function drawOwn() {
  const now = ++turn;
  const sources = connected();
  if (!$('discover-body').childElementCount) $('discover-body').replaceChildren(blank('reading', 'Opening your libraries…'));
  const answers = await Promise.all(sources.map(ask));
  if (now !== turn) return;
  const every = sources.flatMap((source, i) => answers[i].titles.map((title) => ({ source, title, step: levelOf(source, title), rows: rowsFor(title.genres || []) })));
  const tiles = (list) => list.map((x) => ownTile(x.source, x.title));
  const at = (step) => every.filter((x) => x.step === step);
  const shelves = [];
  if (query) {
    shelves.push(every.length ? el('div', { className: 'grid' }, ...tiles(every)) : blank('empty', 'Nothing in your libraries matches that.'));
    const more = sources.map((source, i) => moreTitles(source, answers[i])).filter(Boolean);
    if (more.length) shelves.push(el('div', { className: 'pair' }, ...more));
    for (let i = 0; i < sources.length; i++) if (answers[i].error) shelves.push(el('p', { className: 'note', textContent: `${sources[i].name}: ${answers[i].error}` }));
  }
  else {
    sources.forEach((source, i) => {
      const { titles, error } = answers[i];
      if (error) shelves.push(el('section', { className: 'prompt' }, el('h2', { textContent: source.name }), el('p', { textContent: error }), el('button', { textContent: 'Try again', onclick: () => { forget(); drawDiscover(); } })));
      else {
        const row = shelf(source.name, titles.length ? 'Tap a title to read it or give it a level' : 'This library is empty', titles.map((t) => ownTile(source, t)));
        const more = moreTitles(source, answers[i]);
        if (more) row.append(more);
        shelves.push(row);
      }
    });
    shelves.push(...genreRows((name) => tiles(every.filter((x) => x.rows.includes(name)))), ...levelRows((step) => tiles(at(step))));
  }
  $('discover-body').replaceChildren(...shelves);
}

/** One row for each level that has something in it, easiest first. */
const levelRows = (tilesAt) => scale().flatMap((name, step) => {
  const tiles = tilesAt(step);
  return tiles.length ? [shelf(`${name} ${NAMES[step].toLowerCase()}`, WHAT[step], tiles)] : [];
});

export function drawDiscover() {
  const language = TARGETS[languageOf(target())].name;
  $('discover-language').textContent = language;
  drawLists();
  const own = connected().length > 0;
  $('discover-intro').hidden = own;
  if (own) return drawOwn();
  turn++;
  $('discover-intro').replaceChildren(el('div', { className: 'prompt' }, el('i', { className: 'pal', innerHTML: DOODLES.reading }), el('h2', { textContent: 'Fill this with your own reading' }), el('p', { textContent: 'These are sample titles. Start with free manga and books, or connect a library you use.' }),
    el('button', { className: 'go', textContent: 'Free manga and books', onclick: () => hooks.free() }),
    el('div', { className: 'pair' }, el('button', { textContent: 'Connect', onclick: () => hooks.connect() }), el('button', { textContent: 'Add a link', onclick: () => hooks.link() }))));
  $('discover-intro').hidden = Boolean(query);
  if (query) {
    const shown = TITLES.filter((t) => `${t.title} ${t.genre} ${t.rows.join(' ')} ${NAMES[t.step]} ${scale()[t.step]}`.toLowerCase().includes(query));
    $('discover-body').replaceChildren(shown.length ? el('div', { className: 'grid' }, ...shown.map(tile)) : blank('empty', 'Nothing matches that yet.'));
    return;
  }
  const by = (rank) => [...TITLES].sort((a, b) => a[rank] - b[rank]);
  $('discover-body').replaceChildren(
    shelf(`Hot top 10 in ${language}`, 'Sample titles for now', by('hot').slice(0, 10).map(ranked)),
    shelf('Popular', '', by('popular').slice(0, 10).map(tile)),
    shelf('New', '', [...TITLES].reverse().slice(0, 10).map(tile)),
    ...genreRows((name) => TITLES.filter((t) => t.rows.includes(name)).map(tile)),
    ...levelRows((step) => TITLES.filter((t) => t.step === step).map(tile)),
  );
}
let typing = 0;
$('find-title').oninput = () => {
  clearTimeout(typing);
  typing = setTimeout(() => { query = $('find-title').value.trim().toLowerCase(); drawDiscover(); }, connected().length ? 350 : 0);
};
