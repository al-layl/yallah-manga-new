import { openDb, put, get, all, remove, removeBook, storageFailed } from './db.js';
import { showBlob, decode } from './picture.js';
import { LANGUAGES } from './ocr.js';
import { TARGETS } from './dialects.js';
import { installed, uninstall, SPOKEN } from './translate.js';
import { $, el, ask, newId, remember, recall } from './ui.js';
import { setUpReader, openBook, wanted, warmUp, rest } from './reader.js';
import { openFiles, paginate, guessLanguage, drawCover, byName, BOOK_FILE } from './files.js';
import { setUpDiscover, drawDiscover, forget, showListed } from './discover.js';
import { setUpTitle, titleOpen, refreshTitle, workTile, openWork } from './title.js';
import { loadShelves, added as myTitles, workOf, markOf, markRead, setLevel, shelfFor, unreadIn, change as changeTitle, forgetTitle } from './shelves.js';
import { levelFrom } from './level.js';
import { details } from './catalog.js';
import { nameWords } from './names.js';
import { loadCommon } from './read-fix.js';
import { loadOwn, ownDictionaries, addOwn, removeOwn } from './own-dictionary.js';
import { KINDS, loadSources, connected, freeSources, added, addSource, open, connect, disconnect, addLink, plainly, shutIn } from './sources.js';
import { withCard, queue, nextDue, choices, wait } from './study.js';
import { canSave, saveFile, throughHost } from './save-file.js';
import { isNative, shareFile, hasAnki } from './native.js';
import { MODELS, lookAt, fetchModel, dropModel, isOn, modelNow, turn } from './brain.js';
import { target } from './target.js';
import { DOODLES, drawDoodles, blank } from './doodles.js';
import { LOGOS } from './logos.js';
import { languageOf } from './dialects.js';
import { FIELDS, PRESETS, design, saveDesign, drawCard, example } from './cards.js';
import * as anki from './anki.js';
import { openMore, readMore } from './anki-screen.js';
import { dress } from './menu.js';
import { move, isCalm, settle } from './motion.js';
import { TURNS, turnStyle } from './turn.js';
import { makeDeck } from './deck-file.js';
import { SITES, STATES, linked, loadLists, unlink, readExport, mismatches, checkAll, relay, link, signIn, signInPage, canSignIn, comesBack } from './lists.js';
import { drawRocket, drawLoot, liftOff, goal, setGoal, cheer } from './loot.js';
import { openBox } from './suggest.js';
import { wordsIn, score, inWords, ring, markKnown, isMarked } from './known.js';
import { openReport, setUpReports, reportsWaiting } from './report.js';
import { makeBackup, openBackup, restore, leftOff } from './backup.js';
import { setUpDownloads, drawDownloads, mayFetch } from './downloads.js';
import { setUpSeries, chaptersOf, comingUp, lookForNew, withNews, dueForLook, lastLook, nameOfMark } from './series.js';
import { groupsOf, partOf, copiesIn, isFinished, atEnd } from './groups.js';
import { bringList } from './bring-list.js';
import { automatic, setAutomatic, sync, choose as chooseTitle, chapterIn } from './progress.js';

const BIN = '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>';

let books = [];
let words = [];
const covers = new Map();
drawDoodles();
const night = matchMedia('(prefers-color-scheme: dark)');
const lookNow = () => (['light', 'dark'].includes(recall('look')) ? recall('look') : 'auto');
const wear = () => {
  document.documentElement.dataset.look = lookNow() === 'dark' || (lookNow() === 'auto' && night.matches) ? 'dark' : 'light';
  $('look').replaceChildren(...[['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']].map(([value, textContent]) => {
    const b = el('button', { type: 'button', textContent, onclick: () => { remember('look', value); wear(); } });
    b.setAttribute('aria-pressed', value === lookNow());
    return b;
  }));
};
night.addEventListener('change', wear);
$('page-turn').append(...Object.entries(TURNS).map(([value, textContent]) => el('option', { value, textContent })));
$('page-turn').value = turnStyle();
$('page-turn').onchange = () => remember('page-turn', $('page-turn').value);
$('motion').value = recall('motion') || 'auto';
$('motion').onchange = () => { remember('motion', $('motion').value); settle(); };
wear();
for (const b of document.querySelectorAll('[data-way]')) b.onclick = () => $(b.dataset.way).click();

/* ---------- Library ---------- */

function coverOf(book) {
  const img = el('img', { alt: '' });
  if (covers.has(book.id)) img.src = covers.get(book.id);
  else if (book.cover) showBlob(img, book.cover).then((src) => covers.set(book.id, src), () => {});
  return img;
}

const FILTERS = {
  All: () => true,
  Reading: (g) => g.opened > 0 && !g.done,
  'Not started': (g) => !g.opened,
  Finished: (g) => g.done,
};
const SORTS = {
  Added: (a, b) => b.added - a.added,
  'Last read': (a, b) => (b.opened || 0) - (a.opened || 0),
  Title: (a, b) => byName(a.name, b.name),
};
let filter = 'All';
let sort = recall('sort') in SORTS ? recall('sort') : 'Added';
let picked = null; // a Set of book ids while selecting

/** The manga's own cover when there is one, and its first page when there is not. */
function faceOf(group) {
  const own = coverOf(group.at);
  const { cover } = group.work || {};
  if (!cover || shutIn()) return own;
  const img = el('img', { alt: '', referrerPolicy: 'no-referrer', loading: 'lazy' });
  img.onerror = () => img.replaceWith(own);
  img.src = cover;
  return img;
}
/** "Chapter 12, page 3 of 20" for a manga with chapters, "Page 3 of 20" for anything else. */
const placeText = (g) => (g.books.length < 2 ? pageText(g.at) : g.next || !g.at.opened ? `${partOf(g.at)} is next` : `${partOf(g.at)}, page ${g.at.last + 1} of ${g.at.pages}`);
function groupTile(group, detail, onclick) {
  const { at, books: all } = group;
  const bar = el('i');
  bar.style.width = `${at.opened ? ((at.last + 1) / at.pages) * 100 : 0}%`;
  const tile = el('button', { className: 'book', onclick: () => (picked ? togglePick(group) : onclick ? onclick() : openBook(at)) },
    el('span', { className: 'cover' }, faceOf(group), bar), el('b', { textContent: group.name }), el('small', { textContent: detail }));
  const shelf = group.work && shelfFor(group.work.key);
  const waiting = shelf?.added ? unreadIn(shelf) : 0;
  if (waiting) tile.firstElementChild.append(el('span', { className: 'unread', textContent: waiting > 999 ? '999+' : waiting, ariaLabel: `${waiting} unread` }));
  tile.dataset.book = at.id;
  if (picked) tile.setAttribute('aria-pressed', all.every((b) => picked.has(b.id)));
  return tile;
}
/* ---------- Words you know in a chapter ---------- */

const learned = (w) => stageOf(w) === 'known';
const lexisOf = (book) => { const own = book.lexis?.[target()]; return own ? { ...own, ...score(own.keys, own.lang, words, learned) } : null; };
const counting = new Map(); // book -> the count that is under way
/** Goes through a chapter's words, and keeps the short list with it. Resolves with the long one, or null when nothing is translated. */
function countWords(book) {
  const to = target();
  const id = `${book.id}|${to}`;
  if (!counting.has(id)) counting.set(id, (async () => {
    const long = await wordsIn(book, to, await namesOf(book).catch(() => null));
    if (!long?.words.length) return null;
    const own = { lang: long.lang, pages: long.pages, of: long.of, keys: long.words.map((w) => w.word) };
    if (JSON.stringify(own) !== JSON.stringify(book.lexis?.[to])) { book.lexis = { ...book.lexis, [to]: own }; await put('books', book); }
    return long;
  })().finally(() => counting.delete(id)));
  return counting.get(id);
}
function lexisMark(book) {
  const own = lexisOf(book);
  return own?.all ? el('span', { className: 'lexis-mark', title: `${own.known} known, ${own.learning} learning, ${own.all} words` }, ring(own, 18), inWords(own)) : '';
}
function drawPanelWords(book, row) {
  const draw = (own) => {
    row.hidden = !own?.all;
    if (own?.all) row.replaceChildren(ring(own, 30), el('span', {}, 'Words in this chapter', el('small', { textContent: inWords(own) })));
    row.onclick = () => { $('options-sheet').close(); openLexis(book); };
  };
  draw(lexisOf(book));
  countWords(book).then(() => draw(lexisOf(book))).catch((error) => console.warn(error));
}
function lexisButton(book) {
  const own = lexisOf(book);
  if (!own?.all) return '';
  const button = el('button', { className: 'lexis-go', onclick: () => openLexis(book) }, ring(own, 26), el('small', { textContent: own.share < 5 ? own.known + own.learning : `${own.share}%` }));
  button.setAttribute('aria-label', `${inWords(own)} in ${book.title}. See the words`);
  return button;
}
const LEXIS = { all: 'All', fresh: 'Not logged', learning: 'Learning', known: 'Known' };
async function openLexis(book) {
  let show = 'fresh';
  let upTo = 60;
  let long = null;
  const cards = () => new Map(words.filter((w) => w.lang === long.lang).map((w) => [w.word, w]));
  const stateOf = (w, saved) => (isMarked(long.lang, w.word) || (saved.has(w.word) && learned(saved.get(w.word))) ? 'known' : saved.has(w.word) ? 'learning' : 'fresh');
  const save = async (list) => {
    for (const w of [...list].reverse()) {
      const entry = withCard({ id: newId(), added: Date.now(), title: book.title, page: w.page + 1, word: w.word, lang: long.lang, reading: w.reading, meaning: w.meaning, sentence: w.line, seen: w.seen, parts: w.parts, translation: '' });
      await put('words', entry);
      words = [entry, ...words];
    }
    drawLoot(words);
    updateBadge();
  };
  const draw = () => {
    const saved = cards();
    const now = score(long.words.map((w) => w.word), long.lang, words, learned);
    $('lexis-ring').replaceChildren(ring(now, 76));
    $('lexis-share').textContent = `${now.share}% known`;
    $('lexis-note').textContent = [`${now.known} known`, now.learning && `${now.learning} learning`, `${now.all} words`, long.pages < long.of && `from ${long.pages} of ${long.of} pages so far`].filter(Boolean).join(' · ');
    const state = new Map(long.words.map((w) => [w, stateOf(w, saved)]));
    const by = (name) => long.words.filter((w) => name === 'all' || state.get(w) === name);
    $('lexis-chips').replaceChildren(...Object.entries(LEXIS).map(([name, text]) => { const b = el('button', { className: 'chip', textContent: `${text} ${by(name).length}`, onclick: () => { show = name; upTo = 60; draw(); } }); b.setAttribute('aria-pressed', name === show); return b; }));
    const list = by(show);
    $('lexis-list').replaceChildren(...list.slice(0, upTo).map((w) => {
      const stage_ = state.get(w);
      const check = el('button', { className: 'round small check', innerHTML: '<svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>', onclick: () => {
        const on = !isMarked(long.lang, w.word);
        markKnown(long.lang, [w.word], on);
        const row = check.closest('li');
        // The row goes only after it has shown its new state.
        check.setAttribute('aria-pressed', on);
        row.classList.toggle('going', show !== 'all');
        setTimeout(draw, show === 'all' || isCalm() ? 0 : 260);
      } });
      check.setAttribute('aria-pressed', stage_ === 'known');
      check.setAttribute('aria-label', `I know ${w.word}`);
      const add = el('button', { className: 'round small', innerHTML: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>', disabled: stage_ !== 'fresh' || !w.meaning, onclick: async () => { add.disabled = true; await save([w]); draw(); } });
      add.setAttribute('aria-label', `Add ${w.word} to your deck`);
      return el('li', { className: stage_ }, el('div', {}, el('b', { lang: long.lang, dir: 'auto', textContent: w.word }), el('span', { textContent: w.meaning.split('\n')[0].split('; ').slice(0, 3).join('; ') || 'No meaning found' })), el('small', { textContent: w.count > 1 ? `${w.count}×` : '' }), stage_ === 'fresh' ? add : '', check);
    }));
    if (!list.length) $('lexis-list').append(blank(show === 'fresh' ? 'got' : 'empty', { all: 'No words yet.', fresh: 'You’ve logged every word in here.', learning: 'None of your cards are in here yet.', known: 'None yet. Tap the check on words you know.' }[show], 'li'));
    $('lexis-more').hidden = list.length <= upTo;
    $('lexis-more').onclick = () => { upTo += 100; draw(); };
    const next = by('fresh').filter((w) => w.meaning).slice(0, 10);
    $('lexis-add').hidden = show !== 'fresh' || next.length < 3;
    $('lexis-add').textContent = `Add the top ${next.length} to my deck`;
    $('lexis-add').onclick = async () => { $('lexis-add').disabled = true; await save(next); $('lexis-add').disabled = false; draw(); };
  };
  $('lexis-title').textContent = book.part || book.title;
  $('lexis-ring').replaceChildren(ring(lexisOf(book) || { all: 0 }, 76));
  $('lexis-share').textContent = '';
  $('lexis-note').textContent = 'Going through the words…';
  $('lexis-list').replaceChildren();
  $('lexis-chips').replaceChildren();
  $('lexis-add').hidden = $('lexis-more').hidden = true;
  $('lexis-sheet').showModal();
  long = await countWords(book).catch((error) => { console.warn(error); return null; });
  if (!long) { $('lexis-note').textContent = 'Read a page of this chapter first. Then its words show up here.'; return; }
  draw();
}
$('lexis-sheet').addEventListener('close', () => { if (!$('library').hidden) drawLibrary(); if ($('series-sheet').open) openSeries($('series-sheet').dataset.key); });
/** Chapters read before this existed are counted quietly, one after another, on a computer. */
async function countOld() {
  if (/iPhone|iPad|Android/.test(navigator.userAgent)) return;
  for (const book of books.filter((b) => b.opened && !b.lexis?.[target()]).slice(0, 12)) {
    if (!$('reader').hidden) return;
    await countWords(book).catch(() => null);
  }
  if (!$('library').hidden) drawLibrary();
}

/** The chapters of one manga that are on this device. */
function openSeries(key) {
  const group = groupsOf(books).find((g) => g.key === key);
  if (!group) return $('series-sheet').close();
  $('series-sheet').dataset.key = key;
  $('series-name').textContent = group.name;
  $('series-list').replaceChildren(...group.books.map((book) => {
    const bin = el('button', { className: 'icon bin', innerHTML: BIN, onclick: async () => {
      if (!(await ask(`Delete “${book.title}” from this device? Saved words stay in Vocab.`))) return;
      await dropBooks([book]);
      drawLibrary();
      openSeries(key);
    } });
    bin.setAttribute('aria-label', `Delete ${book.title}`);
    return el('li', {}, el('button', { onclick: () => { $('series-sheet').close(); openBook(book); } }, partOf(book), el('small', { textContent: [book === group.at && !group.next && book.opened && 'You were here', isFinished(book) ? 'Read' : pageText(book)].filter(Boolean).join(' · ') })), lexisButton(book), bin);
  }));
  $('series-page').hidden = !group.work;
  $('series-page').onclick = () => { $('series-sheet').close(); openWork(group.work); };
  if (!$('series-sheet').open) $('series-sheet').showModal();
}
// Covers are kept small, so the large one is swapped for the first page itself.
let large = {};
function sharpen(book, img) {
  if (book.text) return img;
  if (large.id === book.id) img.src = large.src;
  else get('pages', `${book.id}:0`).then((page) => {
    if (!page?.blob) return;
    // Home shows it twice, sharp over a blur. The second to get here uses the first one's picture.
    if (large.id !== book.id) {
      if (large.src) URL.revokeObjectURL(large.src);
      large = { id: book.id, src: URL.createObjectURL(page.blob) };
    }
    const full = new Image();
    full.onload = () => { img.src = full.src; };
    full.src = large.src;
  }).catch(() => {});
  return img;
}
/** The cover for the top of Home: the largest there is, and on a wide window sharp beside a blur of itself. */
function bigCover(shown, next) {
  const made = () => (shown.work?.cover ? bigFace(faceOf(shown)) : sharpen(next, coverOf(next)));
  const back = made();
  back.classList?.add('back');
  const front = made();
  front.classList?.add('front');
  const both = document.createDocumentFragment();
  both.append(back, front);
  return both;
}
/** AniList keeps each cover twice as large under another name. */
function bigFace(img) {
  const small = img.src;
  if (!/anilistcdn\/.*\/cover\/medium\//.test(small)) return img;
  const full = new Image();
  full.referrerPolicy = 'no-referrer';
  full.onload = () => { img.src = full.src; };
  full.src = small.replace('/cover/medium/', '/cover/large/');
  return img;
}
// The manga you were in, large, or a way in when there is none.
function drawHero(group, on, all) {
  $('hero').hidden = !on || (!group && all.length > 0 && all.every((g) => g.opened));
  if ($('hero').hidden) return $('hero').replaceChildren();
  const shown = group || all.find((g) => !g.opened);
  const next = shown?.at;
  if (!next) {
    $('hero').replaceChildren(el('button', { className: 'lead blank', onclick: () => $('add').click() }, el('i', { className: 'pal', innerHTML: DOODLES.reading }),
      el('span', { className: 'lead-text' }, el('strong', { textContent: 'Bring your first read' }), el('span', { textContent: 'Manga or a book. It opens in the language you’re learning.' }), el('span', { className: 'act' }, el('b', { textContent: 'Add something' })))));
    return;
  }
  const bar = el('i');
  bar.style.width = `${next.opened ? ((next.last + 1) / next.pages) * 100 : 0}%`;
  const lead = el('button', { className: 'lead', onclick: () => openBook(next) }, el('span', { className: 'art' }, bigCover(shown, next)),
    el('span', { className: 'lead-text' }, el('strong', { textContent: shown.name }), el('span', { className: 'where' }, placeText(shown), lexisMark(next)),
      el('span', { className: 'act' }, el('b', { textContent: next.opened ? 'Keep reading' : 'Start reading' }), next.opened ? el('span', { className: 'progress' }, bar) : '')));
  lead.dataset.book = next.id;
  $('hero').replaceChildren(lead);
}
$('today').onclick = () => { showTab('vocab'); if (!$('study-go').hidden && queue(words).waiting) $('study-go').click(); };

const pageText = (b) => (b.opened ? `Page ${b.last + 1} of ${b.pages}` : `${b.pages} ${b.pages === 1 ? 'page' : 'pages'}`);

function drawLibrary() {
  const hour = new Date().getHours();
  $('hello').textContent = hour < 5 ? 'Still up?' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const query = $('find-book').value.trim().toLowerCase();
  const all = groupsOf(books);
  // A manga is still being read while another of its chapters is waiting here.
  const recent = all.filter((g) => g.opened && !atEnd(g.at)).sort(SORTS['Last read']);
  const calm = !query && !picked;
  drawHero(recent[0], calm, all);
  $('ways').hidden = !calm || books.length > 3 || guiding();
  const mine = myTitles();
  $('mine').hidden = !calm || !mine.length;
  // Home shows what is being read. The rest of a long list has a page of its own.
  const now = mine.filter((t) => !t.state || t.state === 'reading');
  const above = new Set(recent.slice(0, 12).map((g) => g.work?.key).filter(Boolean)); // shown once, not twice
  const first = (now.length ? now : mine).filter((t) => !above.has(t.id)).slice(0, 24);
  $('mine').hidden ||= !first.length && mine.every((t) => above.has(t.id));
  $('see-titles').hidden = first.length === mine.length;
  $('see-titles').textContent = `See all ${mine.length}`;
  $('mine-row').replaceChildren(...first.map(titleTile));
  $('continue').hidden = recent.length < 2 || !calm;
  $('continue-row').replaceChildren(...recent.slice(1, 12).map((g) => groupTile(g, placeText(g))));
  const { waiting } = queue(words);
  // At the very start the first steps are all there is to see.
  const start = guiding() && !books.some((b) => b.opened) && books.every((b) => b.title === SAMPLE);
  if (start && calm) { $('hero').hidden = true; $('hero').replaceChildren(); }
  $('today').hidden = !calm || start;
  drawGuide(calm);
  drawBell();
  const [title, note] = waiting ? [`${waiting} ${waiting === 1 ? 'card' : 'cards'} to study`, 'Tap to start.'] : words.length ? ['All caught up', 'Nothing to study right now.'] : ['Steal your first word', 'Hold any word while you read to keep it.'];
  $('today').replaceChildren(el('span', {}, el('strong', { textContent: title }), note), el('i', { className: 'pal', innerHTML: waiting || !words.length ? DOODLES.sneak : DOODLES.asleep }));

  $('sort').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/></svg>';
  $('sort').append(sort);
  $('sort').setAttribute('aria-label', `Sorted by ${sort.toLowerCase()}. Change`);
  $('chips').replaceChildren(...Object.keys(FILTERS).map((name) => {
    const chip = el('button', { className: 'chip', textContent: name, onclick: () => { filter = name; drawLibrary(); } });
    chip.setAttribute('aria-pressed', filter === name);
    return chip;
  }));
  const shown = all.filter((g) => [g.name, ...(g.work?.names || []), ...g.books.map((b) => b.title)].some((n) => n.toLowerCase().includes(query))).filter(FILTERS[filter]).sort(SORTS[sort]);
  $('shelf').replaceChildren(...shown.map((g) => (g.books.length > 1 ? groupTile(g, `${g.books.length} chapters`, () => openSeries(g.key)) : groupTile(g, LANGUAGES[g.at.lang].name))));
  if (!shown.length) $('shelf').append(blank('empty', !books.length ? 'Your shelf is empty. Tap + to add manga or a book.' : query ? 'Nothing on your shelf matches that.' : 'Nothing here yet.'));

  $('pick').hidden = !books.length;
  $('pick').textContent = picked ? 'Done' : 'Select';
  $('delete-picked').hidden = !picked?.size;
  $('delete-picked').textContent = `Delete ${picked?.size || ''}`;
}

function togglePick({ books: all }) {
  const on = !all.every((b) => picked.has(b.id));
  for (const b of all) on ? picked.add(b.id) : picked.delete(b.id);
  drawLibrary();
}
$('pick').onclick = () => { picked = picked ? null : new Set(); drawLibrary(); };
$('sort').onclick = () => {
  const names = Object.keys(SORTS);
  sort = names[(names.indexOf(sort) + 1) % names.length];
  remember('sort', sort);
  drawLibrary();
};
async function dropBooks(going) {
  for (const book of going) await removeBook(book);
  books = books.filter((b) => !going.includes(b));
}
$('delete-picked').onclick = async () => {
  const going = books.filter((b) => picked.has(b.id));
  const what = going.length === 1 ? `“${going[0].title}”` : `${going.length} manga`;
  if (!(await ask(`Delete ${what} from this device? Saved words stay in Vocab.`))) return;
  await dropBooks(going);
  picked = null;
  drawLibrary();
};

/* ---------- Import ---------- */

async function makeCover(blob) {
  const { source, width, height, done } = await decode(blob);
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = Math.min(450, Math.round((height * 300) / width));
  canvas.getContext('2d').drawImage(source, 0, 0, 300, (height * 300) / width);
  done();
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
}

/** Opens files of any kind and shelves them. `lang` empty means: find out. */
const pictureProblem = (lang) => Object.assign(new Error(lang ? 'These pages are pictures. Pictures can be read in Japanese, Korean, Chinese or English for now.' : 'These pages are pictures, so choose the language they’re written in first.'), { plain: true });

async function shelve(files, { title, lang, rtl, origin }, onStep) {
  const found = await openFiles(files);
  const name = title || found.title || files[0].name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ');
  if (found.pages) {
    const own = [lang, found.lang].find((l) => LANGUAGES[l]?.data);
    if (!own) throw pictureProblem(lang);
    return addBook({ title: name, lang: own, rtl: rtl ?? own === 'ja', pages: found.pages, origin }, onStep);
  }
  const words = found.chapters.flatMap((c) => c.paragraphs.slice(0, 40)).map((p) => p.text).join(' ');
  // From a connected library, the book itself knows better than the library's usual language.
  const says = LANGUAGES[found.lang] ? found.lang : '';
  const own = (origin ? says || lang : lang || says) || guessLanguage(words);
  const sheets = paginate(found.chapters, own);
  const cover = (found.cover && await makeCover(found.cover).catch(() => null)) || await drawCover(name);
  return addBook({ title: name, lang: own, rtl: own === 'ar', origin, cover, text: true, pages: sheets }, onStep);
}

async function addBook({ title, lang, rtl, pages, origin, text, cover }, onStep = () => {}) {
  const book = { id: newId(), title, lang, rtl, origin, text, cover, pages: pages.length, last: 0, opened: 0, bytes: true, added: Date.now() };
  try {
    for (const [i, load] of pages.entries()) {
      if (text) await put('pages', { id: `${book.id}:${i}`, book: book.id, text: true, ...load });
      else {
        const blob = await load();
        if (i === 0) book.cover = await makeCover(blob);
        book.size = (book.size || 0) + blob.size;
        await put('pages', { id: `${book.id}:${i}`, book: book.id, blob, bubbles: null });
      }
      onStep(i + 1, pages.length);
    }
    await put('books', book);
  } catch (error) {
    await removeBook(book).catch(() => {});
    throw error;
  }
  if (origin) await put('books', leftOff(book));
  else leftOff(book);
  books.unshift(book);
  return book;
}

$('add').onclick = () => $('add-sheet').showModal();
const choose = (work) => () => { $('add-sheet').close(); work(); };
$('add-files').onclick = choose(() => openImport());
$('add-link').onclick = choose(() => openLink());
$('add-library').onclick = choose(() => openConnect());

function openImport() {
  $('import-form').reset();
  fillLanguages($('lang'), false);
  // Most people keep adding in one language.
  if (LANGUAGES[recall('import-lang')]?.data) { $('lang').value = recall('import-lang'); $('lang').onchange(); }
  $('dir').hidden = $('dir-label').hidden = false;
  $('title').required = true;
  $('title').placeholder = '';
  $('import-status').textContent = '';
  $('import-sheet').showModal();
}
// Books can be in more languages than manga, whose text has to be read from pictures.
function fillLanguages(select, book, auto = book) {
  const old = select.value;
  select.replaceChildren(...(auto ? [el('option', { value: '', textContent: 'Find out for me' })] : []),
    ...Object.entries(LANGUAGES).filter(([, l]) => book || l.data).map(([value, l]) => el('option', { value, textContent: l.name })));
  select.value = auto ? '' : LANGUAGES[old]?.data ? old : 'ja';
}
$('files').onchange = () => {
  const [first] = $('files').files;
  if (!first) return;
  const book = BOOK_FILE.test(first.name);
  fillLanguages($('lang'), book);
  $('dir').hidden = $('dir-label').hidden = book;
  $('title').required = !book;
  $('title').placeholder = book ? 'From the book' : '';
  if (!$('title').value && !book) $('title').value = first.name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ');
};
$('lang').onchange = () => { $('dir').value = $('lang').value === 'ja' ? 'rtl' : 'ltr'; };
$('import-form').onsubmit = async (event) => {
  event.preventDefault();
  const say = (text) => { $('import-status').textContent = text; };
  const { files } = $('files');
  if (!files.length) return say('Choose a file first.');
  $('import-go').disabled = true;
  try {
    say('Opening…');
    if (LANGUAGES[$('lang').value]?.data) remember('import-lang', $('lang').value);
    await shelve(files, { title: $('title').value.trim(), lang: $('lang').value, rtl: $('dir').hidden ? undefined : $('dir').value === 'rtl' }, (n, total) => say(`Saving page ${n} of ${total}`));
    $('import-sheet').close();
    drawLibrary();
  } catch (error) {
    console.warn(error);
    say(error?.plain ? error.message : error?.name === 'QuotaExceededError' ? 'This device is out of storage for the app.' : 'That file could not be opened. It may be damaged.');
  } finally {
    $('import-go').disabled = false;
  }
};

/* ---------- Links and connected libraries ---------- */

$('list-example').textContent = JSON.stringify({ name: 'My shelf', titles: [{ title: 'My manga', language: 'ja', direction: 'rtl', level: 1, genres: ['Action', 'Comedy'], cover: 'cover.jpg', chapters: [{ title: 'Chapter 1', file: 'chapter-1.cbz' }, { title: 'Chapter 2', pages: ['2/01.jpg', '2/02.jpg'] }] }] }, null, 2);
$('sources-example').textContent = JSON.stringify({ name: 'My sources', sources: [{ name: 'A library', baseUrl: 'https://example.org', lang: 'en', format: 'opds', url: 'https://example.org/opds' }, { name: 'My shelf', baseUrl: 'https://example.org', format: 'titles', url: 'https://example.org/shelf.json' }] }, null, 2);
const SHUT_NOTE = 'Inside Claude, the app isn’t allowed to contact other websites, so this can’t connect yet. It works once Hakoon runs as its own app or website.';

function openLink() {
  $('link-form').reset();
  fillLanguages($('link-lang'), true);
  $('link-status').textContent = shutIn() ? SHUT_NOTE : '';
  $('link-go').disabled = shutIn();
  $('link-sheet').showModal();
}
$('link-form').onsubmit = async (event) => {
  event.preventDefault();
  const say = (text) => { $('link-status').textContent = text; };
  const lang = $('link-lang').value;
  $('link-go').disabled = true;
  try {
    say('Opening the link…');
    const found = await addLink($('link').value, lang);
    if (found.sources) { $('link-sheet').close(); openSources(found.name, found.sources); return; }
    if (found.file) {
      await shelve([found.file], { lang }, (n, total) => say(`Saving page ${n} of ${total}`));
      $('link-sheet').close();
      showTab('library');
    } else {
      $('link-sheet').close();
      forget();
      showTab('discover');
    }
  } catch (error) {
    console.warn(error);
    say(plainly(error));
  } finally {
    $('link-go').disabled = shutIn();
  }
};

let kind = 'komga';
function drawKinds() {
  $('kinds').replaceChildren(...Object.entries(KINDS).map(([id, { name }]) => {
    const b = el('button', { type: 'button', textContent: name, onclick: () => { kind = id; drawKinds(); } });
    b.setAttribute('aria-pressed', id === kind);
    return b;
  }));
  $('user-row').hidden = !KINDS[kind].user;
  $('key-label').textContent = KINDS[kind].key;
  $('key-help').textContent = KINDS[kind].help;
}
function openConnect() {
  $('connect-form').reset();
  fillLanguages($('connect-lang'), true, false);
  $('connect-status').textContent = shutIn() ? SHUT_NOTE : '';
  // No point in asking for a key that cannot be used here.
  $('connect-go').disabled = $('key').disabled = $('user').disabled = shutIn();
  drawKinds();
  if (relay()) $('address').placeholder = isNative() ? '192.168.1.20:8080' : 'localhost:8080';
  $('connect-sheet').showModal();
}
$('connect-form').onsubmit = async (event) => {
  event.preventDefault();
  const say = (text) => { $('connect-status').textContent = text; };
  $('connect-go').disabled = true;
  try {
    say('Connecting…');
    await connect({ kind, address: $('address').value, key: $('key').value, user: $('user').value, lang: $('connect-lang').value });
    $('key').value = '';
    $('connect-sheet').close();
    forget();
    showTab('discover');
  } catch (error) {
    console.warn(error);
    say(plainly(error));
  } finally {
    $('connect-go').disabled = shutIn();
  }
};
const isNew = (source, have) => source.kind === 'extension' && have && (have.sha256 !== source.sha256 || have.jsUrl !== source.jsUrl || have.version !== source.version);
/** Said once, the first time anyone turns on something other people wrote. */
async function agreed(what) {
  if (recall('extensions-ok')) return true;
  if (!(await ask(`${what} made by other people. ${what.endsWith('is') ? 'It can’t' : 'They can’t'} see your sign-ins or your library.`, 'Enable', 'Cancel'))) return false;
  remember('extensions-ok', '1');
  return true;
}
/** A list of places to read from, each with its own switch. */
function openSources(name, list) {
  $('sources-title').textContent = name;
  $('sources-status').textContent = shutIn() ? SHUT_NOTE : '';
  const redraw = [];
  const changed = () => { forget(); drawDiscover(); drawSources(); };
  const grown = list.filter((s) => s.isNsfw);
  const waiting = () => list.filter((s) => !s.isNsfw && (!added(s) || isNew(s, added(s))));
  const drawAll = () => {
    const left = waiting().length;
    $('sources-all').hidden = list.length < 2 || shutIn();
    $('sources-all').disabled = !left;
    $('sources-all').textContent = left ? `Enable all ${left}` : 'All enabled';
    $('sources-more').hidden = !grown.length || list.length < 2;
    $('sources-more').textContent = `${grown.length} with mature content ${grown.length === 1 ? 'stays' : 'stay'} off until you add ${grown.length === 1 ? 'it' : 'them'} below.`;
  };
  $('sources-all').onclick = async () => {
    const todo = waiting();
    if (todo.some((s) => s.kind === 'extension') && !(await agreed('These sources are'))) return;
    $('sources-all').disabled = true;
    const failed = [];
    let done = 0;
    const queue = [...todo];
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const source = queue.shift();
        try { await addSource(source); } catch (error) { console.warn(source.name, error); failed.push(source.name); }
        $('sources-all').textContent = `Enabling ${++done} of ${todo.length}…`;
      }
    }));
    $('sources-status').textContent = failed.length ? `${failed.length} didn’t answer: ${failed.slice(0, 4).join(', ')}${failed.length > 4 ? ' and more' : ''}. Try them again later.` : '';
    changed();
    redraw.forEach((draw) => draw());
    drawAll();
  };
  $('sources-list').replaceChildren(...list.map((source) => {
    const button = el('button', { onclick: async () => {
      const have = added(source);
      const updating = isNew(source, have);
      if (source.kind === 'extension' && !have && !(await agreed(`${source.name} is`))) return;
      button.disabled = true;
      button.textContent = updating ? 'Updating…' : have ? 'Removing…' : 'Adding…';
      $('sources-status').textContent = '';
      try { await (have && !updating ? disconnect(have) : addSource(source)); changed(); } catch (error) { console.warn(error); $('sources-status').textContent = `${source.name}: ${plainly(error)}`; }
      draw();
      drawAll();
    } });
    const draw = () => {
      const have = added(source);
      const updating = isNew(source, have);
      button.textContent = updating ? 'Update' : have ? 'Added' : 'Add';
      button.className = !have || updating ? 'go' : '';
      button.disabled = shutIn();
      button.setAttribute('aria-label', `${updating ? 'Update' : have ? 'Remove' : 'Add'} ${source.name}`);
    };
    redraw.push(draw);
    draw();
    return el('li', {}, el('div', {}, el('b', { textContent: source.name }), el('p', { textContent: source.about || new URL(source.url).host }), source.license ? el('small', { textContent: source.license }) : ''), button);
  }));
  drawAll();
  $('sources-sheet').showModal();
}
const openFree = async () => openSources('Free manga and books', await freeSources());
$('you-free').onclick = openFree;
$('you-library').onclick = openConnect;
$('you-link').onclick = openLink;

const originOf = (source, chapter) => `${source.id}|${chapter.id}`;
/** Saves a chapter from a connected library on this device, so it also works offline. */
const saving = new Map(); // a second tap waits for the first instead of saving another copy
function saveFrom(wanted, say) {
  const origin = originOf(wanted.source, wanted.chapter);
  if (!saving.has(origin)) saving.set(origin, saveOnce(wanted, say).finally(() => saving.delete(origin)));
  return saving.get(origin);
}
async function saveOnce({ source, title, chapter, work }, say) {
  const origin = originOf(source, chapter);
  let book = books.find((b) => b.origin === origin) || (work && books.find((b) => b.work === work && b.mark === markOf(chapter) && b.lang === (chapter.lang || title.lang || source.lang || b.lang)));
  if (!book) {
    say('Getting the pages…');
    const given = await open(source).pages(chapter);
    const lang = chapter.lang || title.lang || source.lang || languageOf(target());
    const name = chapter.title.toLowerCase().startsWith(title.title.toLowerCase()) ? chapter.title : `${title.title}, ${chapter.title}`;
    const step = (n, total) => say(`Saving page ${n} of ${total}`);
    if (given.file) book = await shelve([new File([await given.file()], given.name || 'file')], { title: name, lang, rtl: title.rtl, origin }, step);
    else if (given.length && !LANGUAGES[lang]?.data) throw pictureProblem(lang);
    else if (given.length) book = await addBook({ title: name, lang, rtl: title.rtl ?? lang === 'ja', pages: given, origin }, step);
    else throw Object.assign(new Error('No pages were found in that chapter.'), { plain: true });
  }
  if (!book.series || (work && !book.work)) {
    Object.assign(book, { series: title.title, part: chapterIn(chapter.title, title.title) || !chapter.number ? chapter.title : `Volume ${chapter.number}`, work, mark: markOf(chapter) });
    await put('books', book);
  }
  return book;
}
const readFrom = async (wanted, say) => openBook(await saveFrom(wanted, say));

function drawSources() {
  const n = connected().length;
  $('my-sources').hidden = !n;
  $('sources-count').textContent = `${n} connected`;
  $('sources').replaceChildren(...connected().map((source) => {
    const bin = el('button', { className: 'icon bin', innerHTML: BIN, onclick: async () => {
      if (!(await ask(`Disconnect ${source.name}? Chapters you already opened stay on this device.`, 'Disconnect', 'Keep'))) return;
      await disconnect(source);
      forget();
      drawSources();
    } });
    bin.setAttribute('aria-label', `Disconnect ${source.name}`);
    return el('li', {}, el('span', {}, source.name, el('small', { textContent: new URL(source.url).host })), bin);
  }));
}

/* ---------- Vocab ---------- */

const stageOf = (w) => (ankiLeads() ? inAnki.get(w.id)?.stage || 'new' : !w.started ? 'new' : w.card.scheduled_days < 21 ? 'learning' : 'known');
const STAGES = { all: 'All', new: 'New', learning: 'Learning', known: 'Known' };
let stage = 'all';
/** Whether Vocab shows the deck in Anki. The app always has a deck of its own, with its own schedule. */
let inAnki = new Map(); // word id -> how it is doing there
let ankiNumbers = null;
let askedAnki = 0;
/** Brings Vocab up to date with Anki. Quiet when Anki is shut. */
async function askAnki(now = false) {
  if (!ankiOpen() || (!now && Date.now() - askedAnki < 20000)) return;
  askedAnki = Date.now();
  try {
    ankiNumbers = await anki.numbers();
    inAnki = await anki.states(words);
    const edits = await anki.takeEdits(words, inAnki);
    if (edits.length) tellAnki(`${many(edits.length, 'word')} changed in Anki, and here too.`);
    const decks = (await anki.about()).decks;
    const own = anki.studied();
    $('study-deck').replaceChildren(...(decks.includes(own) ? decks : [own, ...decks]).map((d) => el('option', { value: d, textContent: d.replaceAll('::', ' › ') })));
    $('study-deck').value = own;
    $('study-deck-row').hidden = decks.length < 2;
    if (!$('vocab').hidden) drawWords();
  } catch (error) { ankiNumbers = null; console.warn(error); }
}
$('study-deck').onchange = () => { const { deck } = anki.settings(); anki.saveSettings({ study: $('study-deck').value === deck ? '' : $('study-deck').value }); ankiNumbers = null; drawWords(); askAnki(true); };
// The plug in Vocab: whether Anki on the computer answers right now, not only whether it once did.
let plugged = 'off';
function drawPlug(state = plugged) {
  plugged = state;
  const button = $('vocab-anki');
  button.dataset.state = state;
  button.lastElementChild.textContent = state === 'on' ? 'Anki' : state === 'asking' ? 'Checking' : innerWidth < 480 ? 'Anki' : 'Connect Anki';
  button.setAttribute('aria-label', state === 'on' ? 'Anki is connected. Open its settings' : state === 'asking' ? 'Checking Anki' : 'Anki is not connected. Connect it');
}
let plugAsked = 0;
async function checkPlug(now = false) {
  // The Anki app on a phone cannot be asked, so there it counts from the moment it was chosen.
  if (!ankiOpen()) return drawPlug(anki.settings().way === 'phone' ? 'on' : 'off');
  if (!now && Date.now() - plugAsked < 20000) return null;
  plugAsked = Date.now();
  if (plugged !== 'on') drawPlug('asking');
  try { await anki.decks(); drawPlug('on'); } catch { drawPlug('off'); if (now && $('anki-sheet').open && !$('anki-note').textContent) $('anki-note').textContent = 'Anki isn’t answering. Open it on your computer, then press Connect.'; }
  return null;
}
const ankiOpen = () => anki.settings().way === 'computer' && !shutIn();
const ankiLeads = () => ankiOpen() && anki.settings().lead === 'anki';
const many = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;

// Which days had any studying, kept as short dates. Reviews from before this was kept count too.
const dayKey = (time) => { const d = new Date(time); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const studied = () => { try { return JSON.parse(recall('study-days')) || []; } catch { return []; } };
const stampToday = () => remember('study-days', JSON.stringify([...new Set([...studied(), dayKey(Date.now())])].slice(-60)));
function drawWeek() {
  const days = new Set([...studied(), ...words.filter((w) => w.card?.last_review).map((w) => dayKey(w.card.last_review)), ...(ankiLeads() && ankiNumbers ? ankiNumbers.days.slice(0, 14).map(([day]) => dayKey(new Date(`${day}T12:00`).getTime())) : [])]);
  const now = new Date();
  $('week').replaceChildren(...Array.from({ length: 7 }, (_, i) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + i);
    const done = days.has(dayKey(day));
    const name = day.toLocaleDateString('en', { weekday: 'long' });
    const node = el('li', { className: `${done ? 'done' : ''}${dayKey(day) === dayKey(now) ? ' now' : ''}` }, el('i', { innerHTML: done ? DOODLES.check : '' }), el('small', { textContent: name[0], ariaHidden: 'true' }));
    node.setAttribute('aria-label', `${name}, ${done ? 'studied' : 'not studied'}`);
    return node;
  }));
}

function dueText(w) {
  if (!w.meaning && !w.reading) return '';
  if (ankiLeads()) {
    if (!anki.isSent(w)) return 'Not sent';
    const s = inAnki.get(w.id);
    return !s ? 'In Anki' : s.paused ? 'Paused' : s.due ? 'Due now' : s.stage === 'new' ? 'New' : s.every ? `Every ${many(s.every, 'day')}` : 'Learning';
  }
  if (!w.started) return 'New';
  const left = new Date(w.card.due) - Date.now();
  return left <= 0 ? 'Due now' : `In ${wait(left)}`;
}

function drawWords() {
  if (!$('vocab').hidden) checkPlug();
  askAnki();
  drawAnki();
  updateBadge();
  const { cards, waiting } = queue(words);
  const fresh = cards.slice(0, waiting).filter((w) => !w.started).length;
  const next = nextDue(words);
  $('study-panel').hidden = !words.length;
  $('word-tools').hidden = !words.length;
  const { way: to, lead } = anki.settings();
  const other = !!to && !shutIn();
  const inTheirs = other && lead === 'anki';
  $('study-go').hidden = !inTheirs && !waiting;
  $('study-go').lastElementChild.textContent = inTheirs ? 'Study in Anki' : other ? `Study ${many(waiting, 'card')} here` : `Study ${many(waiting, 'card')}`;
  $('study-here').hidden = !other || (inTheirs && !waiting);
  const theirs = ankiNumbers ? ankiNumbers.fresh + ankiNumbers.learning + ankiNumbers.due : 0;
  $('study-here').textContent = inTheirs ? 'Study here' : `Study in Anki${ankiOpen() && theirs ? `, ${theirs} ready` : ''}`;
  if (ankiLeads()) {
    const n = ankiNumbers;
    const left = n ? n.fresh + n.learning + n.due : 0;
    $('study-title').textContent = !n ? 'Your Anki deck' : left ? `${many(left, 'card')} ready` : 'All caught up';
    $('study-note').textContent = !n ? `Cards and answers go through ${anki.studied()}, with the limits you set in Anki.` : [n.fresh && `${n.fresh} new`, n.learning && `${n.learning} learning`, n.due && `${n.due} to review`, n.today && `${n.today} answered today`].filter(Boolean).join(', ') || 'Nothing is due in this deck.';
  } else {
    $('study-title').textContent = waiting ? `${many(waiting, 'card')} ready` : 'All caught up';
    $('study-note').textContent = waiting ? [fresh && `${fresh} new`, waiting - fresh && `${waiting - fresh} to review`].filter(Boolean).join(', ')
      : next ? `Your next card comes back in ${wait(Math.max(0, next - Date.now()))}.` : 'Add a meaning to a word to study it.';
  }
  $('study-art').innerHTML = waiting || ankiLeads() ? DOODLES.reading : DOODLES.asleep;
  $('study-deck-row').hidden = !ankiLeads() || $('study-deck').options.length < 2;
  drawWeek();
  const by = (name) => words.filter((w) => name === 'all' || stageOf(w) === name);
  $('word-chips').hidden = ankiLeads() && !inAnki.size;
  if (ankiLeads() && !inAnki.size) stage = 'all';
  $('word-chips').replaceChildren(...Object.entries(STAGES).map(([name, text]) => {
    const b = el('button', { className: 'chip', textContent: name === 'all' ? text : `${text} ${by(name).length}`, onclick: () => { stage = name; drawWords(); } });
    b.setAttribute('aria-pressed', name === stage);
    return b;
  }));
  const query = $('find-word').value.trim().toLowerCase();
  const shown = by(stage).filter((w) => [w.word, w.reading, w.meaning].join(' ').toLowerCase().includes(query));
  $('words').replaceChildren(...shown.map((w) => el('li', {}, el('button', { className: 'word', onclick: () => openSaved(w) },
    el('b', { lang: w.lang, dir: 'auto' }, w.word, w.reading && w.reading !== w.word ? el('small', { textContent: w.reading }) : ''),
    el('span', { className: `gist${w.meaning ? '' : ' missing'}`, textContent: w.meaning ? w.meaning.split('\n').join(', ') : 'Add a meaning' }),
    el('span', { className: `due${w.started || ankiLeads() ? '' : ' new'}`, textContent: dueText(w) })))));
  if (shown.length) return;
  $('words').append(words.length ? blank('empty', query ? 'No words match that.' : `Nothing under ${STAGES[stage]} yet.`, 'li')
    : el('li', { className: 'teach' }, el('i', { className: 'pal', innerHTML: DOODLES.empty }), el('h3', { textContent: 'Words you save show up here' }), el('p', { textContent: 'While you read, hold a word to see what it means, then choose Add to deck. It becomes a flashcard with the sentence and picture it came from.' }),
      el('button', { className: 'go', textContent: 'Find something to read', onclick: () => showTab('library') })));
}

/** What can be done with one card in Anki. `done` runs after a change. */
function cardChoices({ card, note, paused, flag }, done) {
  const row = (text, small, work, quiet = false) => {
    const b = el('button', { type: 'button', className: 'row' }, text, el('small', { textContent: small }));
    b.onclick = async () => {
      b.disabled = true;
      try { await work(); if (!quiet) done(); } catch (error) { b.lastChild.textContent = plainly(error); }
      b.disabled = false;
    };
    return b;
  };
  return [
    row(paused ? 'Bring it back' : 'Pause it', paused ? 'It comes up again when it’s due.' : 'It won’t come up until you bring it back.', () => anki.pause(card, !paused)),
    row(flag ? 'Remove the flag' : 'Flag it', flag ? 'The colour in Anki goes away.' : 'Marks it red in Anki, to find later.', () => anki.flag(card, flag ? 0 : 1)),
    row('Start over', 'Anki treats it as a new card.', async () => { if (await ask('Start this card over? Anki forgets how well you know it.', 'Start over', 'Keep it')) await anki.startOver(card); }),
    row('Edit in Anki', 'Opens it on your computer.', () => anki.editIn(note).catch(() => anki.showIn(note)), true),
  ];
}

let editing = null;
function openSaved(w) {
  editing = w;
  $('word-state').textContent = { new: 'New word', learning: 'Learning', known: 'Known' }[stageOf(w)];
  if (dueText(w) && dueText(w) !== 'New') $('word-state').textContent += `, ${dueText(w).toLowerCase().replace('anki', 'Anki')}`;
  if (ankiLeads()) $('word-state').textContent = dueText(w) || 'No meaning yet';
  const kept = !!anki.settings().way && !!w.keep;
  $('word-send').hidden = !kept;
  $('word-send').onclick = async () => { await anki.keepOut(w, false); $('word-sheet').close(); drawWords(); };
  const there = ankiOpen() && inAnki.get(w.id);
  $('word-anki').hidden = !there;
  $('word-anki').open = false;
  if (there) {
    $('word-anki-facts').textContent = [there.deck.replaceAll('::', ' › '), there.reps ? `answered ${there.reps === 1 ? 'once' : `${there.reps} times`}` : 'not studied yet', there.lapses && `forgotten ${there.lapses === 1 ? 'once' : `${there.lapses} times`}`].filter(Boolean).join(', ');
    $('word-anki-choices').replaceChildren(...cardChoices({ card: there.card, note: there.note, paused: there.paused, flag: there.flag }, () => { $('word-sheet').close(); askAnki(true); }));
  }
  drawCard($('word-card'), w, true);
  $('edit-meaning').value = w.meaning;
  $('edit-reading').value = w.reading;
  $('word-sheet').showModal();
  $('word-sheet').scrollTop = 0;
}
$('word-save').onclick = async () => {
  Object.assign(editing, { meaning: $('edit-meaning').value.trim(), reading: $('edit-reading').value.trim() });
  await put('words', editing);
  $('word-sheet').close();
  drawWords();
};
$('word-delete').onclick = async () => {
  const w = editing;
  if (!(await ask(`Delete “${w.word}” from Vocab?`))) return;
  $('word-sheet').close();
  await remove('words', w.id);
  words = words.filter((x) => x.id !== w.id);
  drawWords();
  if (ankiOpen() && w.anki && await ask(`Delete the “${w.word}” card from Anki too? What you studied there goes with it.`, 'Delete', 'Keep it there')) anki.forget(w).then(() => { tellAnki('Deleted from Anki too.'); askAnki(true); }, (error) => tellAnki(plainly(error)));
};

function updateBadge() {
  const waiting = ankiLeads() ? (ankiNumbers ? ankiNumbers.fresh + ankiNumbers.learning + ankiNumbers.due : 0) : queue(words).waiting;
  $('badge').hidden = !waiting;
  $('badge').textContent = waiting;
}

/* ---------- Study ---------- */

let session = null; // { done, last } here, or { done, anki: [card ids] } for the Anki deck

function startStudy(more = {}) {
  session = { done: 0, last: null, ...more };
  $('study').hidden = false;
  $('app').inert = true;
  $('study-undo').disabled = true;
  $('study-more').hidden = !session.anki;
  $('study-actions').replaceChildren();
  $('card').replaceChildren();
  progress(0);
}
/** Fills the bar by what is done out of everything still ahead. */
function progress(left) {
  $('deck').dataset.left = Math.min(3, left);
  const done = session?.done || 0;
  $('study-bar').firstElementChild.style.width = `${done + left ? (done / (done + left)) * 100 : 0}%`;
}
const studyHere = () => { startStudy(); nextCard(); };
async function studyInAnki(button) {
  if (anki.settings().way === 'phone') return openAnki(anki.studyLink());
  button.disabled = true;
  try {
    startStudy({ anki: await anki.today() });
    nextAnkiCard();
  } catch (error) {
    if (session) closeStudy();
    tellAnki(plainly(error));
  } finally {
    button.disabled = false;
  }
}
const theirsFirst = () => !!anki.settings().way && !shutIn() && anki.settings().lead === 'anki';
$('study-go').onclick = (event) => (theirsFirst() ? studyInAnki(event.currentTarget) : studyHere());
$('study-here').onclick = (event) => (theirsFirst() ? studyHere() : studyInAnki(event.currentTarget));

function closeStudy() {
  playing?.pause();
  const answered = session?.anki && session.done;
  if (answered && anki.settings().syncAfter) anki.sync().catch((error) => console.warn(error));
  session = null;
  $('study').hidden = true;
  $('app').inert = false;
  if (answered) askedAnki = 0;
  drawWords();
}
$('study-close').onclick = closeStudy;

$('card').onclick = (event) => { if (!event.target.closest('a,button') && !getSelection().toString()) document.getElementById('show-answer')?.click(); };

function finishStudy(...more) {
  $('study-count').textContent = '';
  progress(0);
  $('card').classList.remove('framed', 'flash');
  $('card').replaceChildren(el('div', { className: 'done' }, el('i', { className: 'pal', innerHTML: DOODLES.got }), el('h2', { textContent: 'All done for now' }), el('p', { className: 'note', textContent: `You answered ${session.done} ${session.done === 1 ? 'card' : 'cards'}.` })));
  $('study-actions').replaceChildren(...more, el('button', { className: 'wide go', textContent: 'Back to Vocab', onclick: closeStudy }));
}

function gradeButtons(list) {
  $('study-actions').replaceChildren(...list.map(({ label, wait: time, go }) => {
    const button = el('button', { onclick: go }, el('b', { textContent: label }), el('small', { textContent: time }));
    button.dataset.grade = label;
    return button;
  }));
}
const showButton = (go) => $('study-actions').replaceChildren(el('button', { className: 'wide go', id: 'show-answer', textContent: 'Show answer', onclick: go }));

function nextCard() {
  const { cards, waiting } = queue(words);
  $('study-undo').disabled = !session.last;
  // A card just answered waits its turn, unless it is the only one left.
  const word = cards.find((w) => w.id !== session.last?.id) || cards[0];
  if (!word) return finishStudy();
  $('study-count').textContent = waiting ? `${waiting} left` : 'Last few';
  progress(waiting || 1);
  $('card').classList.remove('framed');
  drawCard($('card'), word, false);
  deal();
  $('card').scrollTop = 0;
  showButton(() => showAnswer(word));
}

/** The next card slides off the pile. */
const deal = () => $('card').animate?.([{ transform: 'translateY(18px) rotate(3deg) scale(.96)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: isCalm() ? 0 : 260, easing: 'cubic-bezier(.16,1,.3,1)' });

function showAnswer(word) {
  drawCard($('card'), word, true);
  gradeButtons(choices(word).map(({ label, card: next, wait: time }) => ({ label, wait: time, go: () => grade(word, next) })));
}

/* The same, with the cards and the schedule coming from Anki. */

function frame(page) {
  const box = el('iframe', { title: 'Card', srcdoc: page });
  // No scripts: these cards can hold anything their maker put in them.
  box.setAttribute('sandbox', '');
  $('card').classList.remove('flash');
  $('card').classList.add('framed');
  $('card').replaceChildren(box);
}

async function nextAnkiCard() {
  const now = session;
  try {
    if (!now.anki.length) now.anki = (await anki.learningNow()).sort((a) => (a === now.last ? 1 : -1));
    const id = now.anki[0];
    if (!id) {
      if (session !== now) return;
      if (anki.settings().syncAfter && now.done) anki.sync().catch((error) => console.warn(error));
      return finishStudy(el('button', { textContent: 'Sync to AnkiWeb', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; try { await anki.sync(); b.textContent = 'Synced'; } catch (error) { b.disabled = false; b.textContent = 'Try sync again'; console.warn(error); } } }));
    }
    const card = await anki.cardFrom(id);
    if (!card) { now.anki.shift(); return nextAnkiCard(); }
    const [front, back] = await Promise.all([anki.pageOf(card, 'question'), anki.pageOf(card, 'answer')]);
    if (session !== now) return;
    now.card = card;
    $('study-undo').disabled = !now.last;
    $('study-count').textContent = `${now.anki.length} left in Anki`;
    progress(now.anki.length);
    frame(front);
    playSounds(card, 'question');
    deal();
    showButton(() => {
      frame(back);
      playSounds(card, 'answer');
      const waits = card.nextReviews?.length === 4 ? card.nextReviews.map((t) => t.replace(/[\u2066-\u2069]/g, '')) : ['', '', '', ''];
      gradeButtons(['Again', 'Hard', 'Good', 'Easy'].map((label, i) => ({ label, wait: waits[i], go: async () => {
        for (const b of $('study-actions').children) b.disabled = true;
        try {
          await anki.answer(id, i + 1);
          stampToday();
          now.anki.shift();
          now.last = id;
          now.done++;
          nextAnkiCard();
        } catch (error) { ankiTrouble(error); }
      } })));
    });
  } catch (error) { if (session === now) ankiTrouble(error); }
}
function ankiTrouble(error) {
  console.warn(error);
  $('card').classList.remove('framed', 'flash');
  $('card').replaceChildren(el('div', { className: 'done' }, el('h2', { textContent: 'Anki stopped answering' }), el('p', { className: 'note', textContent: `${plainly(error)} Your answers so far are saved.` })));
  $('study-actions').replaceChildren(el('button', { textContent: 'Try again', onclick: nextAnkiCard }), el('button', { className: 'go', textContent: 'Back to Vocab', onclick: closeStudy }));
}

async function grade(word, card) {
  session.last = { id: word.id, card: word.card, started: word.started };
  session.done++;
  word.card = card;
  word.started ||= Date.now();
  await put('words', word);
  stampToday();
  nextCard();
}

/** Plays what the card has to say, one after another, with a button to hear it again. */
let playing = null;
async function playSounds(card, side) {
  playing?.pause();
  const mine = session;
  const list = await anki.soundsOf(card, side).catch(() => []);
  if (!list.length || session !== mine || mine.card !== card) return;
  const play = (i = 0) => { if (i >= list.length || session !== mine) return; playing = new Audio(list[i]); playing.onended = () => play(i + 1); playing.play().catch(() => {}); };
  const again = el('button', { className: 'round hear', onclick: (event) => { event.stopPropagation(); playing?.pause(); play(); } });
  again.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>';
  again.setAttribute('aria-label', 'Hear it again');
  $('card').append(again);
  play();
}
$('study-more').onclick = async () => {
  const card = session?.card;
  if (!card) return;
  const next = () => { $('card-sheet').close(); session.anki = session.anki.filter((id) => id !== card.cardId); nextAnkiCard(); };
  $('card-choices').replaceChildren(...cardChoices({ card: card.cardId, note: card.note, paused: false, flag: (card.flags || 0) & 7 }, next));
  $('card-sheet').showModal();
};

$('study-undo').onclick = async () => {
  if (session.anki) {
    const back = session.last;
    $('study-undo').disabled = true;
    try { await anki.undo(); } catch (error) { return ankiTrouble(error); }
    session.anki = [back, ...session.anki.filter((id) => id !== back)];
    session.last = null;
    session.done--;
    return nextAnkiCard();
  }
  const { id, card, started } = session.last;
  const word = words.find((w) => w.id === id);
  Object.assign(word, { card, started });
  await put('words', word);
  session.last = null;
  session.done--;
  nextCard();
};

addEventListener('keydown', (event) => {
  if ($('study').hidden || event.target.matches('button') && event.key === 'Enter') return;
  const buttons = [...$('study-actions').children];
  if (event.key === ' ') { event.preventDefault(); (buttons.length === 1 ? buttons[0] : buttons[2])?.click(); }
  if (buttons.length === 4 && '1234'.includes(event.key)) buttons[event.key - 1].click();
  if (event.key === 'Escape') closeStudy();
});

/* ---------- You ---------- */

async function drawYou() {
  setTimeout(() => { const last = Number(recall('backed-up')); if (last) $('backup-state').textContent = `Last saved ${when(last)}`; $('you-reports').hidden = !reportsWaiting(); $('reports-state').textContent = `${many(reportsWaiting(), 'report')} to send`; });
  const days = new Set([...studied(), ...words.filter((w) => w.card?.last_review).map((w) => dayKey(w.card.last_review))]).size;
  $('loot').replaceChildren(el('i', { className: 'pal', innerHTML: DOODLES.face }),
    el('div', {}, el('strong', { textContent: words.length ? `${many(words.length, 'word')} stolen` : 'No words stolen yet' }), el('p', { textContent: [`${many(books.length, 'title')} on your shelf`, days && `${many(days, 'day')} studied`].filter(Boolean).join(', ') })));
  drawSources();
  drawDictionaries();
  $('tracking-state').textContent = linked().length ? linked().map((l) => SITES[l.kind].name).join(', ') : 'AniList, MyAnimeList and more';
  $('you-anki-state').textContent = { computer: `On your computer, deck ${anki.settings().deck}`, phone: `App on this device, deck ${anki.settings().deck}` }[anki.settings().way] || 'Not connected, cards are studied here';
  drawBetter();
  const list = await installed();
  const name = (code) => LANGUAGES[code]?.name || TARGETS[code].name;
  $('models').replaceChildren(...list.map(({ pair, size }) => {
    const [from, to] = pair.split('-');
    const label = pair === SPOKEN ? 'Spoken Arabic dialects' : `${name(from)} to ${name(to)}`;
    const bin = el('button', { className: 'icon bin', innerHTML: BIN, onclick: async () => { if (await ask(`Delete the ${label} translator? You can download it again.`)) { await uninstall(pair); drawYou(); } } });
    bin.setAttribute('aria-label', `Delete ${label}`);
    return el('li', {}, el('span', { textContent: `${label}, ${size} MB` }), bin);
  }));
  if (!list.length) $('models').append(el('li', { className: 'note', textContent: 'None yet. One downloads the first time you open something in another language.' }));
}

/* The model that translates whole pages, for phones that have the room for it. */
let watching = 0;
async function drawBetter(state) {
  const now = state || await lookAt(true);
  const some = (now?.models || []).filter((m) => m.fits || m.have);
  $('better').hidden = !some.length;
  if (!some.length) return;
  $('better-on').hidden = !some.some((m) => m.have);
  $('better-switch').checked = isOn();
  $('better-test').hidden = !some.some((m) => m.have);
  const go = async (job) => { try { await drawBetter(await job()); } catch { { $('better-note').textContent = 'That didn’t work. Try again.'; }; } };
  $('better-models').replaceChildren(...some.map((m) => {
    const { label, gb } = MODELS[m.name];
    const part = m.size ? m.got / m.size : 0;
    const note = m.have ? (m.fits ? `On this phone, ${gb} GB${m.seen?.took && m.seen.answers ? `. Takes ${(m.seen.took / 1e9).toFixed(1)} GB of memory` : ''}` : 'Too big for this phone’s memory, so it is not used. You can delete it.') : m.getting ? `${(m.got / 1e9).toFixed(1)} of ${gb} GB. You can keep reading.`
      : m.trouble ? `${m.trouble}. Tap to go on.` : m.name === 'best' ? `${gb} GB, once. The most natural, a little slower.` : `${gb} GB, once. Quicker, and lighter on the battery.`;
    const text = el('span', {}, label, el('small', { textContent: note }), ...(m.getting ? [el('span', { className: 'progress' }, el('i', { style: `width:${Math.round(part * 100)}%` }))] : []));
    const bin = () => { const b = el('button', { className: 'icon bin', innerHTML: BIN, onclick: async () => { if (await (m.have ? ask(`Delete the ${label} model? You can download it again.`) : ask('Stop this download?', 'Stop', 'Go on'))) go(() => dropModel(m.name)); } }); b.setAttribute('aria-label', m.have ? `Delete ${label}` : 'Stop'); return b; };
    const get = () => el('button', { className: 'pill', textContent: 'Get', onclick: async () => {
      if (now.room && now.room < m.size * 1.15) { $('better-note').textContent = `This needs ${Math.ceil((m.size * 1.15) / 1e9)} GB of free space.`; return; }
      if (await ask(`Download ${gb} GB for better translations? Best done on Wi-Fi.`, 'Download', 'Not now')) go(() => fetchModel(m.name));
    } });
    return el('li', {}, text, m.have || m.getting ? bin() : get());
  }));
  clearTimeout(watching);
  if (some.some((m) => m.getting) && !$('you').hidden) watching = setTimeout(() => drawBetter(), 1500);
}
let testing = false;
async function runTest(minutes) {
  if (testing) { testing = false; return; } // the button says Stop while it runs
  const now = await lookAt(true);
  // One that was too big before may be tried again here, on purpose.
  // It also runs on a hot phone, because that is worth knowing. Only when iOS says it is far too hot does it wait.
  const model = await modelNow() || now?.models.findLast((m) => m.have)?.name;
  const no = !now ? 'The app couldn’t check the phone. Close it, open it again and retry.'
    : !model ? 'Download a model first.'
    : now.heat >= 3 ? 'iOS says the phone is far too hot right now. Let it cool for 10 minutes, off the charger.'
    : minutes && now.heat >= 1 ? 'iOS says the phone is already warm. Let it cool for 10 minutes first, so the heat test starts cool. Test this phone works now.' : '';
  if (no) { $('better-note').textContent = no; return; }
  const button = $(minutes ? 'test-long' : 'test-quick');
  const label = button.textContent;
  const other = $(minutes ? 'test-quick' : 'test-long');
  testing = true;
  button.textContent = 'Stop';
  other.disabled = true;
  const light = await navigator.wakeLock?.request('screen').catch(() => null);
  try {
    const { testPhone } = await import('./phone-test.js');
    const language = target();
    const text = await testPhone(model, language === 'en' ? 'es-ES' : language, { minutes, wanted: () => testing, onNews: (t) => { $('better-note').textContent = `${t} Keep the app open.`; } });
    $('test-report').textContent = text;
    $('test-report').hidden = $('test-send').hidden = false;
    $('better-note').textContent = '';
  } catch (error) { console.warn(error); $('better-note').textContent = 'The test didn’t work. Try again.'; }
  light?.release().catch(() => {});
  testing = false;
  button.textContent = label;
  other.disabled = false;
  drawBetter();
}
$('test-quick').onclick = () => runTest(0);
$('test-long').onclick = () => runTest(10);
$('test-send').onclick = async () => {
  const text = $('test-report').textContent;
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Copied'); } } catch { /* closed again */ }
};
$('better-switch').onchange = (event) => turn(event.target.checked);

/* ---------- Reading lists ---------- */

let site = 'mal';
const when = (time) => new Date(time).toLocaleString('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function siteMark({ letters, icon, logo, color, ground }) {
  if (logo) {
    const mark = el('span', { className: 'mark logo', innerHTML: LOGOS[logo], ariaHidden: 'true' });
    mark.style.color = color;
    if (ground) mark.style.setProperty('--ground', ground);
    return mark;
  }
  const mark = el('span', { className: 'mark', textContent: letters, ariaHidden: 'true' });
  if (shutIn() || !icon) return mark; // pictures from other sites are blocked inside Claude
  const img = el('img', { alt: '', referrerPolicy: 'no-referrer' });
  img.onload = () => mark.replaceChildren(img);
  img.src = icon;
  return mark;
}

function drawTracking() {
  const row = ([kind, info]) => {
    const list = linked().find((l) => l.kind === kind);
    if (!list) return el('li', {}, el('button', { className: 'set', onclick: () => openList(kind) }, siteMark(info), el('span', { textContent: `Connect ${info.name}` })));
    const off = el('button', { className: 'plain off', textContent: 'Disconnect', onclick: async () => {
      if (!(await ask(`Disconnect ${info.name}? Nothing changes on the site.`, 'Disconnect', 'Keep'))) return;
      await unlink(list);
      drawTracking();
    } });
    off.setAttribute('aria-label', `Disconnect ${info.name}`);
    const small = list.latest ? `Updated ${list.latest.name} to ${list.latest.text}` : list.auth ? 'Moves up as you finish chapters' : 'Reading only. Sign in to update it.';
    const who = el('span', {}, [info.name, list.user].filter(Boolean).join(' · '), el('small', { textContent: small }));
    if (list.auth) return el('li', { className: 'set' }, siteMark(info), who, off);
    return el('li', { className: 'set' }, siteMark(info), who, el('button', { className: 'plain off', textContent: 'Sign in', onclick: () => openList(kind) }));
  };
  // The two most people use come first. The rest wait in a drawer, unless one is connected.
  const sites = Object.entries(SITES);
  const main = sites.filter(([kind]) => ['mal', 'anilist'].includes(kind) || linked().some((l) => l.kind === kind)).sort(([x], [y]) => (y === 'mal') - (x === 'mal'));
  $('trackers').replaceChildren(...main.map(row));
  $('more-trackers').replaceChildren(...sites.filter((s) => !main.includes(s)).map(row));
  $('more-sites').hidden = !$('more-trackers').children.length;
  $('track-auto').checked = automatic();
  const asks = linked().filter((l) => l.auth).flatMap((l) => Object.entries(l.asks || {}).map(([key, ask]) => ({ list: l, key, ...ask })));
  $('list-asks').hidden = !asks.length;
  $('asks').replaceChildren(...asks.map((one) => el('li', {}, el('button', { className: 'set differs', onclick: () => openMatch(one) }, siteMark(SITES[one.list.kind]), el('span', {}, one.name, el('small', { textContent: `Which one is it on ${SITES[one.list.kind].name}?` }))))));
  $('list-check').disabled = !linked().length;
  $('list-sync').hidden = !linked().length;
  if (!linked().length) return;
  const icon = (d) => { const m = el('span', { className: 'mark plain', innerHTML: `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>` }); return m; };
  const last = el('li', { className: 'set' }, icon('<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>'), el('span', { textContent: 'Last checked' }), el('small', { textContent: when(Math.max(...linked().map((l) => l.at))) }));
  $('mismatches').replaceChildren(last, ...mismatches(books).slice(0, 30).map(({ entry, text }) => el('li', {}, el('button', { className: 'set differs', onclick: () => showListed(entry) },
    icon('<path d="M12 21v-7c0-4-6-4-6-10M12 14c0-4 6-4 6-10M3 7l3-3 3 3M15 7l3-3 3 3"/>'), el('span', {}, entry.title, el('small', { textContent: text }))))));
}
function openTracking() {
  $('app').style.setProperty('--from', '28px');
  $('you').hidden = true;
  $('tracking').hidden = false;
  $('list-news').textContent = 'Finds chapters you read somewhere else, and sends anything still waiting here.';
  drawTracking();
  scrollTo(0, 0);
}
const aside = (way, go) => { document.documentElement.style.setProperty('--side', way); move('tab', go); };
$('you-tracking').onclick = () => aside(1, openTracking);
/* ---------- Every title ---------- */

const whereIn = (t) => {
  const n = t.place?.startsWith('#') ? t.place.slice(1) : '';
  return t.fresh?.length ? 'New chapter' : t.state === 'done' ? 'Finished' : n ? `Chapter ${n}${t.total ? ` of ${t.total}` : ''}` : t.place ? 'Reading' : STATES[t.state];
};
const titleTile = (t) => {
  const tile = workTile(t.work, whereIn(t));
  if (t.loved) tile.querySelector('.cover').append(el('span', { className: 'loved', innerHTML: '<svg viewBox="0 0 24 24"><path d="M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 6.500a4.500 4.500 0 0 1 9 2c0 3-2 6.500-9 11.500z"/></svg>', title: 'A favorite' }));
  return tile;
};
const PILES = { all: 'All', reading: 'Reading', planned: 'Plan to read', done: 'Finished', paused: 'Paused', dropped: 'Dropped', loved: 'Favorites' };
let pile = 'all';
let shownTitles = 60;
function drawTitles() {
  const mine = myTitles();
  const inPile = (t, name) => name === 'all' || (name === 'loved' ? t.loved : (t.state || 'reading') === name);
  const count = (name) => mine.filter((t) => inPile(t, name)).length;
  if (!count(pile)) pile = 'all';
  $('title-chips').replaceChildren(...Object.entries(PILES).filter(([name]) => name === 'all' || count(name)).map(([name, text]) => {
    const b = el('button', { className: 'chip', textContent: `${text} ${count(name)}`, onclick: () => { pile = name; shownTitles = 60; drawTitles(); } });
    b.setAttribute('aria-pressed', name === pile);
    return b;
  }));
  const query = $('find-mine').value.trim().toLowerCase();
  const list = mine.filter((t) => inPile(t, pile) && (!query || t.work.names.some((n) => n.toLowerCase().includes(query)) || t.work.title.toLowerCase().includes(query)));
  $('titles-grid').replaceChildren(...list.slice(0, shownTitles).map(titleTile));
  if (!list.length) $('titles-grid').append(blank('empty', 'Nothing matches that.'));
  $('titles-more').hidden = list.length <= shownTitles;
}
$('find-mine').oninput = () => { shownTitles = 60; drawTitles(); };
$('titles-more').onclick = () => { shownTitles += 60; drawTitles(); };
$('see-titles').onclick = () => aside(1, () => { $('app').style.setProperty('--from', '28px'); $('library').hidden = true; $('titles').hidden = false; $('find-mine').value = ''; drawTitles(); scrollTo(0, 0); });
$('titles-back').onclick = () => aside(-1, () => showTab('library'));

$('you-downloads').onclick = () => aside(1, () => {
  $('app').style.setProperty('--from', '28px');
  $('you').hidden = true;
  $('downloads').hidden = false;
  drawDownloads();
  scrollTo(0, 0);
});
$('downloads-back').onclick = () => aside(-1, () => showTab('you'));
$('you-box').onclick = openBox;
$('you-reports').onclick = () => openReport();
$('you-guide').onclick = () => { remember('guide', 'again'); showTab('library'); };

/* ---------- The first steps ---------- */

const SAMPLE = 'Rain Cat Diary (sample)';
// They show until a word is saved and something of one's own is on the shelf, or until they are sent away.
const guiding = () => { const now = recall('guide'); return now === 'again' || (now !== 'done' && !(words.length && books.some((b) => b.title !== SAMPLE))); };
function drawGuide(calm) {
  $('guide').hidden = !calm || !guiding();
  if ($('guide').hidden) return;
  if (!$('guide-language').options.length) {
    $('guide-language').append(...[...$('language').options].map((o) => el('option', { value: o.value, textContent: o.textContent })));
    dress();
  }
  $('guide-language').value = $('language').value;
  const sample = books.find((b) => b.title === SAMPLE);
  $('guide-try').hidden = !sample && !books.length;
  $('guide-try').textContent = sample ? 'Try it on the sample' : 'Open something you have';
  $('guide-try').onclick = () => openBook(sample || books[0]);
  for (const [id, on] of [['guide-1', !!recall('guide-language')], ['guide-2', !!recall('held')], ['guide-3', books.some((b) => b.title !== SAMPLE)]]) $(id).classList.toggle('done', on);
}
$('guide-language').onchange = () => {
  $('language').value = $('guide-language').value;
  $('language').dispatchEvent(new Event('change', { bubbles: true }));
  remember('guide-language', '1');
  drawGuide(true);
};
$('guide-add').onclick = () => $('add').click();
$('guide-done').onclick = () => { remember('guide', 'done'); drawLibrary(); };

/* ---------- New chapters ---------- */

function drawBell() {
  const titles = withNews();
  const count = titles.reduce((n, t) => n + t.fresh.length, 0);
  $('bell').hidden = !myTitles().some((t) => t.from);
  $('bell-count').hidden = !count;
  $('bell-count').textContent = count > 99 ? '99+' : count;
  $('bell').setAttribute('aria-label', count ? `${many(count, 'new chapter')}` : 'New chapters');
}
function drawNews() {
  const titles = withNews();
  $('news-list').replaceChildren(...titles.map((t) => el('button', { className: 'row', onclick: () => { $('news-sheet').close(); openWork(t.work); } }, t.work.title, el('small', { textContent: t.fresh.length === 1 ? `${nameOfMark(t.fresh[0])} is out` : `${t.fresh.length} new chapters` }))));
  if (!titles.length) $('news-list').append(blank('asleep', 'No new chapters. Titles you add to your library are checked while the app is open.'));
  $('news-note').textContent = lastLook() ? `Last checked ${when(lastLook())}` : '';
}
let looking = null;
function checkNews() {
  looking ||= (async () => {
    const news = await lookForNew((done, all) => { $('news-note').textContent = `Checking ${done} of ${all}…`; });
    drawNews();
    if ($('reader').hidden) drawLibrary();
    if (!wanted('save-new') || !mayFetch()) return;
    for (const { work, chapters, copy } of news) for (const chapter of chapters.slice(0, 5)) await saveFrom({ source: copy.source, title: { ...copy.title, title: work.title }, chapter, work: work.key }, () => {}).catch((error) => console.warn(work.title, error));
    if (news.length && $('reader').hidden) drawLibrary();
  })().finally(() => { looking = null; });
  return looking;
}
$('bell').onclick = () => { drawNews(); $('news-sheet').showModal(); };
$('news-check').onclick = async () => { $('news-check').disabled = true; await checkNews().catch(() => { $('news-note').textContent = 'That didn’t work. Try again.'; }); $('news-check').disabled = false; };
const lookSoon = () => { if (!shutIn() && navigator.onLine !== false && !document.hidden && dueForLook() && myTitles().some((t) => t.from)) checkNews().catch((error) => console.warn(error)); };
document.addEventListener('visibilitychange', lookSoon);

/* ---------- Backup ---------- */

$('you-backup').onclick = () => { $('backup-note').textContent = ''; $('backup-file').value = ''; $('backup-sheet').showModal(); };
$('backup-save').onclick = async () => {
  const say = (text) => { $('backup-note').textContent = text; };
  $('backup-save').disabled = true;
  try {
    if (!(await canSave)) return say('This view can’t save files. Open Hakoon in a browser and try again.');
    say('Making the file…');
    const day = new Date().toLocaleDateString('sv');
    const file = new File([await makeBackup(words, books)], `hakoon-backup-${day}.zip`, { type: 'application/zip' });
    // On a phone the share list has Save to Files in it. A plain download is easy to lose there.
    if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] }) && !isNative()) {
      try { await navigator.share({ files: [file] }); } catch (error) { if (error?.name === 'AbortError') return say('Not saved.'); await saveFile(file.name, file); }
    } else await saveFile(file.name, file);
    remember('backed-up', Date.now());
    say(`Saved ${many(words.length, 'word')}. Keep the file somewhere other than this device.`);
  } catch (error) { console.warn(error); say(error?.code === 'declined' ? 'Not saved.' : 'The backup could not be made. Try again.'); } finally { $('backup-save').disabled = false; }
};
$('backup-file').onchange = async () => {
  const [file] = $('backup-file').files;
  if (!file) return;
  const say = (text) => { $('backup-note').textContent = text; };
  try {
    say('Reading the file…');
    const found = await openBackup(file);
    const made = new Date(found.data.made).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' });
    if (!(await ask(`Bring back ${many(found.data.words.length, 'word')} from ${made}? Your settings change to the ones in it. Words you have here stay.`, 'Bring back', 'Cancel'))) return say('');
    const { words: back } = await restore(found, words);
    remember('restored', back ? `${many(back, 'word')} came back.` : 'Everything in that backup is here already.');
    location.reload();
  } catch (error) { console.warn(error); say(plainly(error).replace('Check the address and try again.', 'Try again.')); } finally { $('backup-file').value = ''; }
};
$('tracking-back').onclick = () => aside(-1, () => showTab('you'));
$('list-import').onclick = () => openList('mal', true);
$('list-check').onclick = async () => {
  const say = (text) => { $('list-news').textContent = text; };
  if (!linked().some((l) => l.auth || l.kind !== 'mal')) return say('This list came from a file, so it can’t be checked. Sign in to MyAnimeList, or import a new file.');
  $('list-check').disabled = true;
  say('Checking…');
  const sent = automatic() ? await sync(books, myTitles()) : { moved: [], failed: [] };
  const { moved, failed } = await refreshLists();
  drawTracking();
  say([sent.moved.length && `Sent ${many(sent.moved.length, 'update')}.`, moved ? `${many(moved, 'title')} changed.` : failed.length || sent.moved.length ? '' : 'Nothing new.', ...failed.map(({ name, error }) => `${name}: ${plainly(error)}`)].filter(Boolean).join(' '));
};

// How each site is signed in to. The page opens in a new tab; what it gives is typed in here, never in a chat.
const SIGN_IN = {
  anilist: { steps: ['Tap Open AniList and approve Hakoon there.', 'Copy the code it shows you.', 'Paste it here.'], field: 'Code from AniList' },
  bangumi: { steps: ['Tap Open Bangumi and create an access token there.', 'Copy it.', 'Paste it here.'], field: 'Access token' },
  kitsu: { person: true },
  mangaupdates: { person: true },
  mal: { away: true },
};
function openList(kind, file = false) {
  site = kind;
  const { name } = SITES[kind];
  const how = comesBack(kind) ? { away: true } : SIGN_IN[kind];
  const shut = !file && (shutIn() ? 'Inside Claude, the app isn’t allowed to contact other websites. You can sign in once Hakoon runs from your PC or its own website.'
    : ['mal', 'mangaupdates'].includes(kind) && !relay() ? `${name} only answers programs, not web pages. You can sign in when the app runs from the PC starter.` : '');
  $('list-form').reset();
  $('list-form').dataset.file = file ? 'yes' : '';
  $('list-title').textContent = file ? 'Import from MyAnimeList' : `Connect ${name}`;
  $('list-go').textContent = file ? 'Import' : how.away ? `Continue to ${name}` : 'Connect';
  $('list-file-row').hidden = !file;
  $('list-why').hidden = file;
  // Only a copy run from the source, without its app-ids.json, cannot sign in. Nobody is ever asked for an ID.
  const bare = !file && !shut && !canSignIn(kind);
  $('list-person-note').textContent = `Sent only to ${name}, once, to sign in. The app doesn’t keep it.`;
  $('list-person-row').hidden = file || !how.person;
  $('list-code-row').hidden = file || !how.field;
  $('list-code-label').textContent = how.field || '';
  $('list-steps').replaceChildren(...(how.steps || []).map((textContent) => el('li', { textContent })));
  $('list-open').textContent = `Open ${name}`;
  $('list-public').hidden = file || kind !== 'anilist' || shutIn();
  $('list-public').open = false;
  $('list-status').textContent = shut || (bare ? `Signing in to ${name} isn’t set up in this copy of Hakoon.${kind === 'mal' ? ' You can still import your list as a file.' : ''}` : '');
  $('list-go').hidden = bare;
  $('list-code-row').hidden ||= bare;
  $('list-go').disabled = $('list-open').disabled = !!shut;
  $('list-sheet').showModal();
}
$('list-open').onclick = () => window.open(signInPage(site), '_blank', 'noopener');
$('mal-export').href = SITES.mal.page;
$('track-auto').onchange = () => setAutomatic($('track-auto').checked);
$('list-form').onsubmit = async (event) => {
  event.preventDefault();
  const say = (text) => { $('list-status').textContent = text; };
  const file = $('list-form').dataset.file && $('list-file').files[0];
  if ($('list-form').dataset.file && !file) return say('Choose the export file first.');
  if (!file && comesBack(site)) return location.assign(signInPage(site));
  $('list-go').disabled = true;
  say(file ? 'Reading your list…' : 'Signing in…');
  try {
    let list;
    if (file) list = await readExport(file);
    else list = await signIn(site, { token: $('list-code').value, user: $('list-person').value, password: $('list-password').value });
    const news = await bringIn(list, say);
    $('list-sheet').close();
    drawTracking();
    $('list-news').textContent = news;
    if (!file) await catchUp();
  } catch (error) {
    console.warn(error);
    say(plainly(error));
  } finally {
    $('list-password').value = $('list-code').value = '';
    $('list-go').disabled = false;
  }
};
/** Adds everything on a list to the library here, and says what came in. */
async function bringIn(list, say = () => {}) {
  const news = await bringList(list, (n, total) => say(`Adding your manga, ${n} of ${total}…`));
  drawLibrary();
  showBrought(news, SITES[list.kind].name);
  const fresh = news.added.length + news.bare.length;
  return fresh || news.moved.length ? `${[fresh && `${many(fresh, 'title')} added`, news.moved.length && `${news.moved.length} caught up`].filter(Boolean).join(', ')}. They’re on Home.` : 'Everything on your list is here already.';
}
/** What came in, once the sheet it was asked from has closed. */
function showBrought({ added: fresh, moved, same, bare }, site) {
  const all = [...fresh, ...moved, ...bare, ...same];
  if (!all.length) return;
  const total = all.length;
  $('brought-art').innerHTML = fresh.length || moved.length || bare.length ? DOODLES.got : DOODLES.reading;
  $('brought-count').textContent = total.toLocaleString('en');
  $('brought-note').textContent = `${total === 1 ? 'title' : 'titles'} from ${site}`;
  const seen = all.filter((n) => n.work.cover).slice(0, 14);
  $('brought-covers').hidden = !seen.length;
  $('brought-covers').replaceChildren(...seen.map(({ work }, i) => { const img = el('img', { alt: '', referrerPolicy: 'no-referrer', src: work.cover }); img.style.animationDelay = `${i * 70}ms`; img.onerror = () => img.remove(); return img; }));
  const groups = [['Added', fresh], ['Caught up', moved], ['Already in your library', same], ['Added by name only', bare]].filter(([, list]) => list.length);
  $('brought-groups').replaceChildren(...groups.map(([name, list]) => el('details', {}, el('summary', {}, name, el('b', { textContent: list.length })), el('ul', {}, ...list.slice(0, 300).map(({ work, progress }) => el('li', {}, work.title, el('small', { textContent: progress ? `Chapter ${progress}` : '' })))))));
  setTimeout(() => { if (!$('brought-sheet').open) $('brought-sheet').showModal(); }, 350);
}
$('brought-done').onclick = () => { $('brought-sheet').close(); showTab('library'); };
$('list-bring').onclick = async () => {
  const say = (text) => { $('list-status').textContent = text; };
  $('list-bring').disabled = true;
  say('Reading your list…');
  try {
    const news = await bringIn(await link(site, $('list-name').value), say);
    $('list-sheet').close();
    drawTracking();
    $('list-news').textContent = news;
  } catch (error) { console.warn(error); say(plainly(error)); }
  $('list-bring').disabled = false;
};
/** Looks at every list again now and then, for chapters read somewhere else. */
let asking = null;
function refreshLists(only) {
  asking ||= (async () => {
    const { moved, failed } = await checkAll(only);
    let brought = 0;
    for (const list of linked().filter((l) => l.auth || l.kind !== 'mal')) { const news = await bringList(list); brought += news.added.length + news.moved.length + news.bare.length; }
    if ((brought || moved) && $('reader').hidden) drawLibrary();
    if (!$('tracking').hidden) drawTracking();
    return { moved, failed, brought };
  })().finally(() => { asking = null; });
  return asking;
}
// The big two answer in one go, so they are asked whenever the app is opened. The others take many small steps.
const due = (l) => Date.now() - Math.max(l.at || 0, tried.get(l.kind) || 0) > (['mal', 'anilist'].includes(l.kind) ? 3 : 45) * 60000;
const tried = new Map();
const listsSoon = () => {
  if (shutIn() || document.hidden || navigator.onLine === false) return;
  const now = linked().filter((l) => (l.auth || l.kind !== 'mal') && due(l)).map((l) => l.kind);
  for (const kind of now) tried.set(kind, Date.now());
  if (now.length) refreshLists((l) => now.includes(l.kind)).catch((error) => console.warn(error));
};
document.addEventListener('visibilitychange', listsSoon);

// Sends what was finished before signing in, or while offline.
async function catchUp() {
  if (!automatic() || shutIn() || !linked().some((l) => l.auth)) return;
  const { moved } = await sync(books, myTitles());
  if ($('tracking').hidden) return;
  drawTracking();
  if (moved.length) $('list-news').textContent = `Sent ${many(moved.length, 'update')}.`;
}
addEventListener('online', catchUp);
// Coming back from the sign-in page of MyAnimeList or AniList.
async function finishMal() {
  const back = new URLSearchParams(location.search);
  const ani = location.hash.match(/access_token=([^&]+)/)?.[1];
  if (back.get('state') !== 'mal' && !ani) return;
  const kind = ani ? 'anilist' : 'mal';
  const { name } = SITES[kind];
  history.replaceState(null, '', location.pathname);
  showTab('you');
  openTracking();
  if (!ani && !back.get('code')) { $('list-news').textContent = `${name} wasn’t connected.`; return; }
  $('list-news').textContent = `Signing in to ${name}…`;
  try { const news = await bringIn(await signIn(kind, ani ? { token: ani } : { code: back.get('code') }), (text) => { $('list-news').textContent = text; }); drawTracking(); $('list-news').textContent = `${name} is connected. ${news}`; await catchUp(); } catch (error) { $('list-news').textContent = plainly(error); }
}

function openMatch({ list, key, name, options }) {
  $('match-title').textContent = name;
  $('match-note').textContent = options.length ? `Pick it once and ${SITES[list.kind].name} is updated from then on.` : `${SITES[list.kind].name} has nothing under that name.`;
  const pick = (id) => async () => { $('match-sheet').close(); await chooseTitle(list, key, id); drawTracking(); catchUp(); };
  $('matches-found').replaceChildren(...options.map((o) => el('button', { className: 'row', onclick: pick(String(o.id)) }, o.title, el('small', { textContent: [o.year, o.other.find((n) => n !== o.title)].filter(Boolean).join(' · ') }))), el('button', { className: 'row', textContent: 'None of these', onclick: pick('') }));
  $('match-sheet').showModal();
}

/* ---------- Anki ---------- */

const WAYS = { computer: 'Computer', phone: 'iPhone or iPad', file: 'Deck file' };
let way = 'computer';
const tellAnki = (text) => { $('anki-status').textContent = text; $('anki-status').hidden = !text; };

function drawAnki() {
  const bank = anki.waitingFor(words);
  const { way: to } = anki.settings();
  drawRocket({ aboard: bank.length, way: to });
  drawLoot(words);
  $('anki-bank').hidden = !bank.length;
  $('rocket-text').dataset.ready = bank.length ? 'yes' : '';
  $('bank-title').textContent = bank.length === 1 ? 'See the word' : 'See the words';
  $('anki-send').textContent = bank.length === 1 ? 'Launch it to Anki' : `Launch ${bank.length} to Anki`;
  $('bank-words').replaceChildren(...bank.map((w) => {
    const out = el('button', { type: 'button', className: 'icon', onclick: async () => { await anki.keepOut(w, true); drawWords(); } });
    out.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    out.setAttribute('aria-label', `Don’t send ${w.word}`);
    return el('li', {}, el('b', { lang: w.lang, dir: 'auto', textContent: w.word }), el('span', { textContent: w.meaning.split('\n')[0] }), out);
  }));
}

function pickWay(name) {
  way = name;
  const now = anki.settings();
  const on = now.way === name;
  $('anki-ways').replaceChildren(...Object.entries(WAYS).map(([id, text]) => { const b = el('button', { type: 'button', textContent: text, onclick: () => pickWay(id) }); b.setAttribute('aria-pressed', id === name); return b; }));
  $('anki-about').textContent = {
    computer: 'Words you save wait on the rocket in Vocab until you launch them to Anki in one go. They stay in your deck here too.',
    phone: 'Words you save wait on the rocket in Vocab. When you’re done reading, send them all at once and Anki opens to take them. They stay in your deck here too.',
    file: 'Makes a deck with all your words, pictures and card design. Any Anki can open it, and opening a newer one adds only what’s new.',
  }[name];
  $('anki-computer').hidden = name !== 'computer';
  $('anki-phone').hidden = name !== 'phone';
  $('anki-auto-row').hidden = $('anki-lead-row').hidden = name === 'file';
  $('anki-more').hidden = !on;
  $('anki-restore').hidden = !on || name !== 'computer';
  $('anki-steps').hidden = on;
  if (name !== 'computer' || !on) $('anki-extra').hidden = true;
  else openMore().catch((error) => { $('anki-note').textContent = plainly(error); });
  $('anki-sync').hidden = name !== 'computer';
  $('anki-go').textContent = name === 'file' ? 'Save deck file' : on ? 'Save changes' : 'Connect';
  const shut = name === 'computer' && shutIn();
  $('anki-go').disabled = shut || (name === 'file' && !words.length);
  $('anki-note').textContent = shut ? 'Inside Claude, the app isn’t allowed to contact Anki on your computer. This works once Hakoon runs as its own app or website. The other two ways are open now.' : name === 'file' && !words.length ? 'Add a word first.' : '';
}
function openAnkiSheet() {
  const now = anki.settings();
  for (const name of ['address', 'key', 'deck', 'type', 'front', 'back']) $(`anki-${name}`).value = now[name];
  $('anki-auto').checked = now.auto;
  $('anki-lead').value = now.lead;
  pickWay(now.way || (shutIn() || /iPhone|iPad/.test(navigator.userAgent) ? 'phone' : 'computer'));
  $('anki-sheet').showModal();
  checkPlug(true);
}
$('you-anki').onclick = $('vocab-anki').onclick = $('rocket-connect').onclick = openAnkiSheet;

$('today-tile').onclick = () => {
  let picked = goal();
  const draw = () => $('goal-picks').replaceChildren(...[3, 5, 10, 20].map((n) => { const b = el('button', { type: 'button', textContent: n, onclick: () => { picked = n; $('goal-own').value = ''; draw(); } }); b.setAttribute('aria-pressed', n === picked); return b; }));
  draw();
  $('goal-own').value = picked && ![3, 5, 10, 20].includes(picked) ? picked : '';
  $('goal-own').oninput = () => { picked = Number($('goal-own').value) || 0; draw(); };
  $('goal-none').hidden = !goal();
  $('goal-none').onclick = () => { setGoal(0); $('goal-sheet').close(); drawLoot(words); };
  $('goal-form').onsubmit = () => { if (picked > 0) setGoal(picked); drawLoot(words); };
  $('goal-sheet').showModal();
};

$('anki-form').onsubmit = async (event) => {
  event.preventDefault();
  const say = (text) => { $('anki-note').textContent = text; };
  const value = (name) => $(`anki-${name}`).value.trim();
  const deck = value('deck') || anki.MODEL;
  $('anki-go').disabled = true;
  try {
    if (way === 'file') {
      anki.saveSettings({ deck });
      say('Making your deck…');
      const file = await makeDeck(words);
      if (!(await canSave)) return say('This view can’t save files. Open Hakoon in a browser and try again.');
      // Claude does not let pages save .apkg. A deck is a zip inside, and Anki on a computer opens it as one.
      if (isNative()) {
        const went = await shareFile('hakoon.apkg', file, 'anki');
        if (went !== 'anki') return say(went ? 'Saved. Open it with Anki.' : 'The deck was not saved.');
        $('anki-sheet').close();
        showTab('vocab');
        return landed(anki.settings().way ? anki.waitingFor(words) : words.filter((w) => w.meaning && !w.keep));
      }
      await saveFile(throughHost() ? 'hakoon-deck.zip' : 'hakoon.apkg', file);
      return say(throughHost() ? 'Saved. On a computer, open it with File, Import in Anki. On an iPhone, rename it in Files so it ends in .apkg, then share it to Anki. Don’t unzip it.' : 'Saved. Open it with Anki.');
    }
    anki.saveSettings({ auto: $('anki-auto').checked, lead: $('anki-lead').value });
    if (way === 'phone' && isNative() && !(await hasAnki())) return say('The Anki app isn’t on this phone. Get AnkiMobile from the App Store first, or use Anki on your computer.');
    if (way === 'phone') anki.saveSettings({ way: 'phone', deck, type: value('type') || 'Basic', front: value('front') || 'Front', back: value('back') || 'Back' });
    else {
      const more = readMore();
      if (more.problem) return say(more.problem);
      say('Look at Anki. It may be asking you to allow this.');
      await anki.connectComputer({ address: value('address'), key: $('anki-key').value, deck });
      await more.after(words);
      drawPlug('on');
    }
    $('anki-sheet').close();
    showTab('vocab');
    drawWords();
    if (way === 'computer') { askedAnki = 0; if (anki.settings().auto) await sendAll(); askAnki(true); }
  } catch (error) {
    console.warn(error);
    say(error?.code === 'declined' ? 'The deck was not saved.' : way === 'file' ? 'The deck could not be saved. Try again.' : plainly(error));
  } finally {
    $('anki-go').disabled = false;
  }
};
$('anki-restore').onclick = async () => {
  const say = (text) => { $('anki-note').textContent = text; };
  $('anki-restore').disabled = true;
  say('Looking through Anki…');
  try {
    const back = await anki.bringBack(words, (n) => say(`${many(n, 'word')} so far…`));
    words = [...back, ...words].sort((a, b) => b.added - a.added);
    say(back.length ? `${many(back.length, 'word')} came back to Vocab.` : 'Every card this app made is here already.');
    askedAnki = 0;
    drawWords();
  } catch (error) { say(plainly(error)); }
  $('anki-restore').disabled = false;
};
$('anki-off').onclick = () => { anki.saveSettings({ way: '' }); drawPlug('off'); $('anki-sheet').close(); drawYou(); drawWords(); };
$('anki-sync').onclick = async () => {
  $('anki-note').textContent = 'Syncing…';
  try { await anki.sync(); $('anki-note').textContent = 'Synced.'; } catch (error) { $('anki-note').textContent = plainly(error); }
};

async function sendAll(list = anki.waitingFor(words)) {
  if (!list.length) return;
  if (anki.settings().way === 'phone') return shutIn() ? sendByLink(list) : sendAsDeck(list);
  $('anki-send').disabled = true;
  try {
    const news = await anki.send(list, (n, total) => tellAnki(`Sending ${n} of ${total}…`));
    tellAnki([news.added && `${many(news.added, 'card')} added`, news.updated && `${news.updated} updated`, news.left && `${news.left} in Anki already`].filter(Boolean).join(', ') + '.' + (news.sync ? ` They are in Anki, but it didn’t sync. ${news.sync}` : ''));
    askedAnki = 0;
    if (news.added || news.updated || news.left) await liftOff();
    anki.openDeck().catch(() => {});
  } catch (error) {
    console.warn(error);
    tellAnki(plainly(error));
  } finally {
    $('anki-send').disabled = false;
    drawWords();
  }
}
$('anki-send').onclick = () => sendAll();

function openAnki(address) {
  const a = el('a', { href: address });
  document.body.append(a);
  a.click();
  a.remove();
}
/** Anki has them: the rocket leaves, and the count goes back to nothing. */
async function landed(list) {
  if (anki.settings().way !== 'computer') anki.saveSettings({ way: 'phone' });
  for (const w of list) await anki.markSent(w, undefined, 'file');
  drawPlug('on');
  $('send-sheet').close();
  if (!$('anki-bank').hidden) { $('anki-bank').hidden = true; await liftOff(); }
  tellAnki(`${many(list.length, 'card')} sent to Anki. If you didn’t press Import there, `);
  $('anki-status').append(el('button', { type: 'button', className: 'plain', textContent: 'put them back', onclick: async () => { await anki.unsend(list); tellAnki('They’re back on the rocket.'); drawWords(); } }), '.');
  drawWords();
}
/** Inside the iPhone app: straight to the share list, which says whether Anki took the deck. */
async function sendFromApp(list, file) {
  tellAnki('Choose Anki in the list, then press Import there.');
  const went = await shareFile(file.name, file, 'anki');
  if (went === 'anki') return landed(list);
  if (!went) {
    tellAnki('Nothing was sent. If Anki wasn’t in the list, ');
    return $('anki-status').append(el('button', { type: 'button', className: 'plain', textContent: 'send one card at a time', onclick: () => sendByLink(list) }), '.');
  }
  // Saved somewhere, or shared through something that does not say its name.
  $('send-title').textContent = 'Send to Anki';
  $('send-word').textContent = 'Did Anki get them?';
  $('send-word').lang = 'en';
  $('send-links').hidden = $('send-deck').hidden = $('send-one').hidden = true;
  $('send-next').hidden = false;
  $('send-next').textContent = 'Yes, they’re in Anki';
  $('send-next').onclick = () => landed(list);
  $('send-note').textContent = 'If you saved the file, open it in Files. It opens Anki, where you press Import.';
  $('send-sheet').showModal();
}
/** Every waiting card in one deck file, which the Anki app opens and takes in with one press. */
async function sendAsDeck(list) {
  $('anki-send').disabled = true;
  try {
    const file = new File([await makeDeck(list)], 'hakoon.apkg', { type: 'application/octet-stream' });
    // The iPhone app knows a share list that Anki is always in. The browser's own leaves it out.
    if (isNative()) return await sendFromApp(list, file);
    const sharable = !!navigator.canShare?.({ files: [file] });
    $('send-title').textContent = 'Send to Anki';
    $('send-word').textContent = `${many(list.length, 'card')} ready`;
    $('send-word').lang = 'en';
    $('send-links').hidden = true;
    $('send-deck').hidden = false;
    $('send-one').hidden = false;
    $('send-next').hidden = true;
    $('send-next').textContent = 'They’re in Anki';
    $('send-next').onclick = () => landed(list);
    $('send-note').textContent = sharable ? 'Choose Anki in the list that opens, then press Import there.' : 'This saves a deck file. Tap it when it’s done, or find it in Files under Downloads. Anki opens, then press Import.';
    $('send-deck').textContent = sharable ? 'Open in Anki' : 'Save the deck file';
    // Pressed by the reader, because a phone only opens its share list right after a tap.
    $('send-deck').onclick = async () => {
      try {
        if (sharable) await navigator.share({ files: [file] });
        else await saveFile(file.name, file);
      } catch (error) {
        if (error?.name === 'AbortError') return;
        console.warn(error);
        await saveFile(file.name, file);
      }
      $('send-next').hidden = false;
    };
    $('send-one').onclick = () => sendByLink(list);
    if (!$('send-sheet').open) $('send-sheet').showModal();
  } catch (error) {
    console.warn(error);
    tellAnki('The deck could not be made. Try again.');
  } finally { $('anki-send').disabled = false; }
}
// Or one card at a time, through Anki's link.
let onItsWay = null;
addEventListener('anki-added', async ({ detail }) => {
  const now = onItsWay;
  if (!now || now.word.id !== detail) return;
  onItsWay = null;
  anki.saveSettings({ way: 'phone' });
  await anki.markSent(now.word);
  drawPlug('on');
  drawWords();
  sendByLink(now.rest);
  if (now.rest.length) return setTimeout(() => { if ($('send-sheet').open) $('send-open').click(); }, 500);
  await liftOff();
  tellAnki('All of them are in Anki.');
});
$('send-sheet').addEventListener('close', () => { onItsWay = null; });
function sendByLink(list) {
  $('send-links').hidden = false;
  $('send-deck').hidden = true;
  $('send-one').hidden = true;
  const [word, ...rest] = list;
  if (!word) return $('send-sheet').close();
  // Inside the app Anki comes back by itself, and the next word follows.
  const address = anki.linkFor(word, isNative() ? `yallamanga://added?id=${encodeURIComponent(word.id)}` : '');
  onItsWay = { word, rest };
  $('send-title').textContent = rest.length ? `Send to Anki, ${list.length} left` : 'Send to Anki';
  $('send-word').textContent = word.word;
  $('send-word').lang = word.lang;
  $('send-open').href = address;
  // Anki tells us nothing back, so the reader says when a card went through.
  const next = $('send-next');
  next.hidden = true;
  next.textContent = rest.length ? 'Added, next word' : 'Added, done';
  next.onclick = async () => { await anki.markSent(word); drawWords(); sendByLink(rest); };
  $('send-copy').hidden = isNative();
  $('send-note').textContent = isNative() ? 'Anki opens for each word and comes back here by itself. Close this to stop.' : 'If nothing opens, copy the link and paste it into Safari’s address bar.';
  $('send-open').onclick = () => { next.hidden = false; };
  $('send-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(address); next.hidden = false; $('send-note').textContent = 'Copied. Paste it into Safari’s address bar.'; } catch { $('send-note').textContent = 'Copying is not allowed here.'; }
  };
  if (!$('send-sheet').open) $('send-sheet').showModal();
}

/* ---------- Card design ---------- */

let sample = null;
let flipped = false;
const SIDES = { front: 'Front', back: 'Back', hidden: 'Hidden' };

async function openDesign() {
  flipped = false;
  $('design-note').textContent = '';
  const lang = languageOf(target());
  sample = await example(lang);
  drawDesign();
  $('design-sheet').showModal();
}
$('you-design').onclick = $('vocab-design').onclick = openDesign;
$('flip').onclick = () => { flipped = !flipped; drawDesign(); };

function change(next) {
  saveDesign(next);
  drawDesign();
}
function drawDesign() {
  const d = design();
  drawCard($('preview'), sample, flipped, d);
  $('flip').textContent = flipped ? 'Show front' : 'Show answer';
  const hidden = Object.keys(FIELDS).filter((n) => !d.front.includes(n) && !d.back.includes(n));
  const same = (a, b) => a.join() === b.join();
  const press = (box, list) => box.replaceChildren(...list.map(([text, on, go]) => { const b = el('button', { type: 'button', textContent: text, onclick: go }); b.setAttribute('aria-pressed', on); return b; }));
  press($('presets'), Object.entries(PRESETS).map(([name, p]) => [name, same(p.front, d.front) && same(p.back, d.back), () => change({ ...d, ...p })]));
  press($('looks'), [['Match app', 'auto'], ['Light', 'light'], ['Dark', 'ink']].map(([name, look]) => [name, d.look === look, () => change({ ...d, look })]));
  press($('card-sizes'), [['Small', 's'], ['Medium', 'm'], ['Large', 'l']].map(([name, size]) => [name, d.size === size, () => change({ ...d, size })]));
  const lists = { front: d.front, back: d.back, hidden };
  const place = (name, side, at) => {
    const next = { front: d.front.filter((n) => n !== name), back: d.back.filter((n) => n !== name) };
    if (side !== 'hidden') next[side].splice(at ?? next[side].length, 0, name);
    if (!next.front.length) { $('design-note').textContent = 'The front needs at least one thing on it.'; return drawDesign(); }
    $('design-note').textContent = '';
    flipped = side === 'back';
    change({ ...d, ...next });
  };
  const arrow = (up, name, side, i) => {
    const b = el('button', { type: 'button', className: 'icon', innerHTML: `<svg viewBox="0 0 24 24"><path d="${up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}"/></svg>`, disabled: up ? i === 0 : i === lists[side].length - 1, onclick: () => { place(name, side, i + (up ? -1 : 1)); $('fields').querySelector(`[data-field=${name}] .icon:${up ? 'first' : 'last'}-of-type:not(:disabled)`)?.focus(); } });
    b.setAttribute('aria-label', `Move ${FIELDS[name].name} ${up ? 'up' : 'down'}`);
    return b;
  };
  $('fields').replaceChildren(...Object.entries(SIDES).flatMap(([side, title]) => (lists[side].length ? [el('h3', { textContent: title }), ...lists[side].map((name, i) => {
    const where = el('select', { ariaLabel: `Where ${FIELDS[name].name} goes`, onchange: (e) => place(name, e.target.value) }, ...Object.entries(SIDES).map(([value, text]) => el('option', { value, textContent: text, selected: value === side })));
    const row = el('div', { className: 'field' }, el('span', { textContent: FIELDS[name].name }), ...(side === 'hidden' ? [] : [arrow(true, name, side, i), arrow(false, name, side, i)]), where);
    row.dataset.field = name;
    return row;
  })] : [])));
  dress($('fields'));
}
$('design-sheet').addEventListener('close', () => {
  if (anki.settings().way === 'computer' && !shutIn()) anki.pushDesign().then(() => tellAnki('Your Anki cards have the new design.'), (error) => tellAnki(`The design is saved here. ${plainly(error)}`));
});

/* ---------- Start ---------- */

let shownTab = 0;
// Where the reader is, for when the phone ends the page and it has to open again.
const place = (more) => remember('place', JSON.stringify({ tab: $('tabs').children[shownTab]?.dataset.tab, ...more }));
/** After the phone ended the page: back to the tab or the book it was on, and not to Home. */
async function pickUp() {
  if (!new URLSearchParams(location.search).has('again')) return;
  history.replaceState(null, '', location.pathname);
  let was = {};
  try { was = JSON.parse(recall('place')) || {}; } catch { /* nothing kept */ }
  if ([...$('tabs').children].some((b) => b.dataset.tab === was.tab)) showTab(was.tab);
  // A book that ends the page twice in a minute is left closed.
  const book = was.book && books.find((b) => b.id === was.book);
  if (!book || Date.now() - Number(recall('picked-up') || 0) < 60000) return;
  remember('picked-up', String(Date.now()));
  await openBook(book);
}
function showTab(name) {
  const next = [...$('tabs').children].findIndex((b) => b.dataset.tab === name);
  shownTab = next;
  $('tabs').style.setProperty('--tab', next);
  $('tracking').hidden = $('downloads').hidden = $('titles').hidden = true;
  for (const button of $('tabs').children) {
    const on = button.dataset.tab === name;
    $(button.dataset.tab).hidden = !on;
    if (on) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  ({ library: drawLibrary, discover: drawDiscover, vocab: drawWords, you: drawYou })[name]();
  scrollTo(0, 0);
  place();
  // Discover is full of pictures, so the engines make room for them.
  if (name === 'discover' && /iPhone|iPad|Android/.test(navigator.userAgent)) rest();
}
// The next screen comes in from the side its tab is on.
[...$('tabs').children].forEach((button, i) => {
  button.onclick = () => {
    const same = i === shownTab && $('tracking').hidden && $('downloads').hidden && $('titles').hidden;
    if (same) { scrollTo({ top: 0, behavior: 'smooth' }); return showTab(button.dataset.tab); }
    document.documentElement.style.setProperty('--side', i > shownTab ? 1 : -1);
    move('tab', () => showTab(button.dataset.tab));
  };
});
dress();
for (const button of document.querySelectorAll('.close')) button.onclick = () => button.closest('dialog').close();
$('find-book').oninput = drawLibrary;
$('find-word').oninput = drawWords;

setUpDiscover({ connect: openConnect, link: openLink, free: openFree });
const savedOf = (source, chapter) => books.find((b) => b.origin === originOf(source, chapter));
setUpSeries({ books: () => books, save: saveFrom });
setUpDownloads({ books: () => books, cover: coverOf, remove: dropBooks, open: (book) => openBook(book) });
setUpReports({ changed: () => { $('you-reports').hidden = !reportsWaiting(); $('reports-state').textContent = `${many(reportsWaiting(), 'report')} to send`; } });
setUpTitle({
  marked: () => moveLists(),
  add: () => $('add').click(), read: readFrom, save: saveFrom, has: (source, chapter) => !!savedOf(source, chapter), pagesOf: savedOf, lexis: (source, chapter) => { const book = savedOf(source, chapter); return book ? lexisButton(book) : ''; },
  pageOf: async (book, i) => (await get('pages', `${book.id}:${i}`)).blob,
  tracking: () => { history.back(); showTab('you'); openTracking(); },
  track: (kind) => openList(kind),
  closed: () => { const tab = $('tabs').querySelector('[aria-current]')?.dataset.tab; if (!$('titles').hidden) drawTitles(); else if (tab === 'library') drawLibrary(); },
});

/* Sheets close when anything beside them is tapped, unless something typed in them would be lost. */
for (const sheet of document.querySelectorAll('dialog:not(#word-window)')) {
  let from = false;
  const beside = (event) => { const b = sheet.getBoundingClientRect(); return event.target === sheet && (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom); };
  sheet.addEventListener('pointerdown', (event) => { from = beside(event); });
  sheet.addEventListener('click', (event) => {
    if (!from || !beside(event)) return;
    from = false;
    const typed = [...sheet.querySelectorAll('form input:not([type=checkbox]), form textarea')].some((i) => i.offsetParent && (i.type === 'file' ? i.files.length : i.value.trim() && i.value !== i.defaultValue && i.value !== i.dataset.was));
    if (!typed) sheet.close('');
  });
}

/* ---------- The reader's own dictionaries ---------- */
function drawDictionaries() {
  $('dictionaries').replaceChildren(...ownDictionaries().map((d) => {
    const bin = el('button', { className: 'icon bin', innerHTML: BIN, onclick: async () => { if (await ask(`Delete “${d.title}”?`)) { await removeOwn(d); drawDictionaries(); } } });
    bin.setAttribute('aria-label', `Delete ${d.title}`);
    return el('li', {}, el('span', {}, d.title, el('small', { textContent: `${d.count.toLocaleString('en')} entries, ${TARGETS[d.lang]?.name || d.lang}` })), bin);
  }));
}
$('add-dictionary').onchange = async () => {
  const [file] = $('add-dictionary').files;
  if (!file) return;
  const say = (text) => { $('dictionary-note').textContent = text; };
  say('Reading the dictionary…');
  try { const d = await addOwn(file); say(`${d.title} was added`); drawDictionaries(); } catch (error) { console.warn(error); say(plainly(error)); }
  $('add-dictionary').value = '';
};
$('discover-language').onclick = () => showTab('you');

async function afterReading(book) {
  if (book.work) {
    await markRead(book.work, book.mark).catch(() => {});
    // The whole chapter has been read by now, so it says more about the level than the first pages did.
    const pages = await Promise.all(Array.from({ length: Math.min(book.pages, 40) }, (_, i) => get('pages', `${book.id}:${i}`)));
    const found = await levelFrom(pages.flatMap((p) => p?.bubbles || []).map((b) => b.text), book.lang).catch(() => null);
    if (found) await setLevel(book.work, found.level);
  }
  if (!chapterIn(book.part || book.title, book.series)) return '';
  return moveLists();
}
async function moveLists() {
  if (!automatic() || shutIn() || !linked().some((l) => l.auth)) return '';
  const { moved, failed } = await sync(books, myTitles());
  if (moved.length) return `${moved[0].name}, ${moved[0].text}: updated on ${[...new Set(moved.map((m) => m.site))].join(' and ')}${failed.length ? `. ${failed[0].site} will try again later` : ''}`;
  if (failed.length) return `${failed[0].site} wasn’t updated. It will try again later.`;
  return linked().some((l) => Object.keys(l.asks || {}).length) ? 'Not sure which title this is on your list. Pick it in Tracking.' : '';
}
async function namesOf(book) {
  const work = book.work && workOf(book.work);
  if (!work?.id) return null;
  return nameWords((await details(work.id)).characters, await loadCommon());
}
setUpReader({
  words: () => words,
  names: namesOf,
  addWord: async (entry) => {
    const had = words.some((w) => w.id === entry.id);
    withCard(entry);
    await put('words', entry);
    words = [entry, ...words.filter((w) => w.id !== entry.id)];
    // A word that was here before does not count twice.
    const hooray = words.filter((w) => w.id === entry.id).length && !had ? cheer(words) : '';
    const say = (text) => [hooray, text].filter(Boolean).join(' ');
    const { way: to, auto } = anki.settings();
    if (!to || !anki.waitingFor([entry]).length) return hooray;
    if (!auto) return say(`Saved “${entry.word}”. ${many(anki.waitingFor(words).length, 'word')} on the rocket`);
    if (to === 'computer') return anki.send([entry]).then(() => say(`${entry.word} is in your Anki deck`), () => `${entry.word} is saved here. Anki isn’t open, so send it later from Vocab.`);
    if (shutIn()) return `${entry.word} is saved. Send it to Anki from Vocab.`;
    await anki.markSent(entry);
    openAnki(anki.linkFor(entry));
    return hooray;
  },
  finished: async (book) => {
    const bank = anki.waitingFor(words).length;
    const news = await afterReading(book);
    return [news, bank && `${many(bank, 'word')} waiting for Anki. Send ${bank === 1 ? 'it' : 'them'} from Vocab`].filter(Boolean).join('. ');
  },
  lexis: (book, row) => drawPanelWords(book, row),
  unread: async (book) => {
    const t = book.work && shelfFor(book.work);
    if (!t) return '';
    const read = { ...t.read };
    delete read[book.mark];
    await changeTitle(t.work, { read });
    return '';
  },
  chapters: chaptersOf,
  titleOf: (book) => {
    const t = book.work && shelfFor(book.work);
    return t && { kept: !!t.added, keep: (on) => (on ? changeTitle(t.work, { added: Date.now() }) : forgetTitle(t.work)) };
  },
  // Saves the next chapters while this one is read.
  reading: async (book) => {
    const t = book.work && shelfFor(book.work);
    if (t && book.mark && t.place !== book.mark) await changeTitle(t.work, { place: book.mark, last: Date.now() });
    if (!wanted('save-ahead') || !mayFetch()) return;
    for (const chapter of await comingUp(book, 3)) await chapter.open().catch((error) => console.warn(chapter.name, error));
  },
  // A finished chapter from a source can always be downloaded again, so it may go.
  left: async (book) => {
    if (wanted('clear-read') && book.done && book.origin && book.work && books.includes(book)) { await dropBooks([book]); if ($('reader').hidden) drawLibrary(); }
  },
  report: openReport,
  onOpen: (book) => place({ book: book.id }),
  onClose: () => { place(); drawLibrary(); updateBadge(); refreshTitle(); },
  changeLanguage: () => showTab('you'),
});

const saved = await openDb();
await loadSources();
await loadLists();
await loadShelves();
await loadOwn();
books = (await all('books')).sort((a, b) => b.added - a.added);
words = (await all('words')).sort((a, b) => b.added - a.added).map(withCard);

// Books saved by the first version kept Blobs. Re-save the readable ones as bytes;
// a sample whose picture was lost is put back.
async function repair(book) {
  try {
    for (let i = 0; i < book.pages; i++) {
      const page = await get('pages', `${book.id}:${i}`);
      if (page.text) continue;
      if (!(await page.blob.arrayBuffer()).byteLength) throw new Error('Empty picture');
      if (i === 0) book.cover = await makeCover(page.blob);
      await put('pages', page);
    }
    book.bytes = true;
    await put('books', book);
  } catch {
    if (book.title !== SAMPLE) return;
    await removeBook(book);
    books = books.filter((b) => b !== book);
    try { localStorage.removeItem('sample-added'); } catch { /* no storage */ }
  }
}
for (const book of books.filter((b) => !b.bytes)) await repair(book);
for (const { keep, drop } of copiesIn(books)) {
  keep.done ||= drop.some((b) => b.done);
  await put('books', keep);
  await dropBooks(drop);
}

let greeted = books.length > 0;
try { greeted ||= !!localStorage.getItem('sample-added'); } catch { /* no storage */ }
if (!greeted) {
  try {
    await addBook({ title: SAMPLE, lang: 'ja', rtl: true, pages: [async () => new Blob([await (await fetch(new URL('sample/page-1.jpg', document.baseURI))).arrayBuffer()], { type: 'image/jpeg' })] });
    localStorage.setItem('sample-added', '1');
  } catch (error) {
    console.error('Sample', error);
  }
}
addEventListener('pointerdown', () => { document.documentElement.dataset.tapping = ''; }, true);
addEventListener('keydown', (event) => { if (/^(Tab|Arrow)/.test(event.key)) delete document.documentElement.dataset.tapping; }, true);
drawLibrary();
updateBadge();
navigator.storage?.persist?.().catch(() => {});
await finishMal();
await pickUp().catch((error) => console.warn(error));
catchUp().catch(() => {});
setTimeout(lookSoon, 2500);
setTimeout(listsSoon, 1500);
setTimeout(() => countOld().catch((error) => console.warn(error)), 9000);
setTimeout(() => warmUp(groupsOf(books).filter((g) => g.opened && !atEnd(g.at)).sort(SORTS['Last read'])[0]?.at || books.find((b) => !b.opened && b.title !== SAMPLE)).catch((error) => console.warn(error)), 600);
if (recall('restored')) { const text = recall('restored'); try { localStorage.removeItem('restored'); } catch { /* no storage */ } showTab('you'); $('backup-note').textContent = text; $('backup-sheet').showModal(); }
if (!saved || storageFailed) $('library').prepend(el('p', { className: 'note', textContent: 'This browser is not letting the app store files, so your library will clear when you close it.' }));

addEventListener('scroll', () => { document.documentElement.toggleAttribute('data-scrolled', scrollY > 12); }, { passive: true });
