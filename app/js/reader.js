// The reader: a full-screen page, already translated, with the controls out of the way.
// Tap the middle for the controls, tap a side or swipe to turn, hold a word to look it up.
import { put, get } from './db.js';
import { showBlob, decode } from './picture.js';
import { LANGUAGES, readPage, readArea, splitWords, isWord, rest as restPictures } from './ocr.js';
import { prepare as wakeReader, readerState, rest as restReader } from './line-reader.js';
import { analyze, loadWords, HAS_DICTIONARY } from './words.js';
import { drawParts, worthShowing } from './parts.js';
import { languageOf, nameOf, sameLanguage, spokenLetter, warningFor } from './dialects.js';
import { spoken } from './spoken-words.js';
import { modelNow, asker, heatLevel, isWaiting, lookAt, paceNow } from './brain.js';
import { stillGood } from './localizer.js';
import { localize } from './localizer.js';
import { canRead } from './scene.js';
import { oneSentence } from './order.js';
import { route, megabytesNeeded, prepare, translate, translateTogether, isReady, canTranslate, EDITION, rest as restTranslator } from './translate.js';
import { glossFor } from './gloss.js';
import { lookInOwn } from './own-dictionary.js';
import { target } from './target.js';
import { inArabic } from './names.js';
import { loadSpelling, isKnown } from './read-fix.js';
import { move, lately, isCalm } from './motion.js';
import { saveButton } from './save-queue.js';
import { layOut, fontOf, lineOf, loadFonts } from './letterer.js';
import { cleaned } from './clean.js';
import { isMarked, markKnown } from './known.js';
import { follows, lift } from './turn.js';
import { isNative, keepAwake } from './native.js';
import { DOODLES } from './doodles.js';
import { $, el, ask, newId, remember, recall } from './ui.js';

const PAGE_VERSION = 13; // pages read by an older version are read again
const SAME_BUT_ENGLISH = 12; // 13 only changed how English lettering is read
const HOLD = 380;

let app = null; // set by setUpReader
let current = null; // { book, index, page, url }
let translated = false;
let zoomed = false;
let selecting = false;

export function setUpReader(hooks) { app = hooks; }

/* ---------- Sheets: what one page is drawn on ---------- */

// One page is on show at a time, or two side by side, or all of them in one long strip to scroll.
// Each has its own sheet. The first is always there, and the others come and go.
const first = { node: $('page'), img: $('page-image'), covers: $('covers'), marks: $('marks'), bubbles: $('bubbles'), page: null, index: -1, url: '' };
function newSheet(index = -1) {
  const layer = (className) => el('div', { className });
  const s = { img: el('img', { alt: '', draggable: false }), covers: layer('covers'), marks: layer('marks'), bubbles: layer('bubbles'), page: null, index, url: '' };
  s.node = el('div', { className: 'leaf' }, s.img, s.covers, s.marks, s.bubbles);
  return s;
}
let sheets = [first];
let touched = first; // the sheet under the finger
const sheetOf = (page) => sheets.find((s) => s.page && s.page === page);
const sheetWith = (bubble) => sheets.find((s) => s.page?.bubbles?.includes(bubble)) || first;
function wipe(s) {
  if (s.url) URL.revokeObjectURL(s.url);
  s.url = '';
  s.page = null;
  for (const part of [s.covers, s.marks, s.bubbles]) part.replaceChildren();
}
function onlyFirst() {
  for (const s of sheets) if (s !== first) { wipe(s); s.node.remove(); }
  sheets = [first];
  touched = first;
  $('page').append($('marquee'));
  $('page').classList.remove('left', 'right');
  $('stage').classList.remove('two', 'roll');
  $('roll-end').hidden = true;
}

// How this series is laid out: one page, two, or a strip to scroll. Kept for each series.
const LAYOUTS = { one: 'One page', two: 'Two pages', roll: 'Scroll' };
const seriesKey = (book) => book.work || book.series || book.title;
const readJson = (key) => { try { return JSON.parse(recall(key)) || {}; } catch { return {}; } };
const layoutOf = (book) => (book.text ? 'one' : readJson('layouts')[seriesKey(book)] || 'one');
const rolling = () => !!current && layoutOf(current.book) === 'roll';
// Two pages need a screen that is wider than it is tall. Turned upright, the same book shows one.
const paired = () => !!current && layoutOf(current.book) === 'two' && $('stage').clientWidth > $('stage').clientHeight;
function setLayout(name) {
  remember('layouts', JSON.stringify({ ...readJson('layouts'), [seriesKey(current.book)]: name }));
  const { index } = current;
  zoomed = false;
  current.page = null;
  start(index);
}
/** Opens the book at a page in the layout it uses. */
const start = (index) => (rolling() ? openRoll(index) : (onlyFirst(), showPage(index)));

let shapes = new Map(); // page number -> how tall it is for its width
async function shapeOf(index) {
  if (shapes.has(index)) return shapes.get(index);
  const page = await pageAt(index);
  if (!page?.blob) return 1.45;
  const picture = await decode(page.blob);
  const shape = picture.height / picture.width;
  picture.done();
  shapes.set(index, shape);
  return shape;
}
const wide = async (index) => (await shapeOf(index).catch(() => 1.45)) < 0.95;

/* ---------- Messages ---------- */

let hush = 0;
let offer = false; // the next chapter is being offered, and news about this page must not take that away
function say(text, stay = false) {
  if (offer) return;
  clearTimeout(hush);
  if (text) $('status').textContent = text; // the old words stay while it fades
  $('status').hidden = !text;
  if (text && !stay) hush = setTimeout(() => { $('status').hidden = true; }, 3200);
}

let told = 0;
// News from a reading list, kept apart so the messages about the page do not replace it.
function tell(text) {
  clearTimeout(told);
  $('told').textContent = text;
  $('told').hidden = false;
  told = setTimeout(() => { $('told').hidden = true; }, 4500);
}

/* ---------- Opening and turning pages ---------- */

let pages = new Map(); // pages in use, so reading ahead and showing share one copy
function pageAt(index) {
  const { book } = current;
  if (!pages.has(index)) pages.set(index, get('pages', `${book.id}:${index}`));
  return pages.get(index);
}

const readable = () => sameLanguage(current.book.lang, target());

function show(book) {
  $('reader').hidden = false;
  $('reader').classList.toggle('book-open', !!book.text);
  $('app').inert = true;
  $('reader-title').textContent = book.title;
  $('reader-title').title = 'Chapters';
  $('seek').max = book.pages;
  showControls(false);
}
export async function openBook(book, inside = false) {
  pages = new Map();
  shapes = new Map();
  onlyFirst();
  wipe(first);
  current = { book };
  app.onOpen(book);
  stayAwake();
  zoomed = false;
  const possible = canTranslate(route(book.lang, target()));
  translated = !readable() && possible;
  let opened;
  const go = () => { show(book); opened = start(Math.min(book.last, book.pages - 1)); return opened; };
  if (inside) await go();
  else await move('open', go, { from: () => ($('title-page').hidden ? lately() : $('t-cover')), to: () => (book.text ? null : $('page')) });
  await opened;
  if (current?.book !== book) return;
  if (inside) say('');
  setTimeout(() => { if (current?.book === book) app.reading(book); }, 4000);
  if (translated && !recall('mistakes')) { tell('Translations are made by your device and can have mistakes.'); remember('mistakes', '1'); }
  // The dictionary for the words that can be held now. The other one waits until it is needed.
  loadFonts().then(() => { if (current?.book === book) drawPage(); });
  loadWords(translated ? languageOf(target()) : book.lang).catch(() => {});
  if (translated && !(await translatorAllowed())) {
    translated = false;
    say('Showing the original. You can translate it from the options.');
  } else if (!readable() && !possible) say(`There is no offline ${LANGUAGES[book.lang].name} translator yet, so this is the original.`);
  else if (translated && warningFor(target()) && recall('warned') !== target()) { say(warningFor(target())); remember('warned', target()); }
  else if (!recall('held')) say('Hold a word to look it up. Tap the middle for controls.');
  wake(book);
  keepReady();
}

async function translatorAllowed() {
  const { book } = current;
  // Nothing to fetch for a manga that was translated from first to last.
  if (!book.text) {
    const done = (page) => page && isRead(page) && page.bubbles?.every((b) => isDone(b, target()));
    let i = 0;
    while (i < book.pages && done(await pageAt(i))) i++;
    if (i === book.pages) return true;
  }
  const size = await megabytesNeeded(route(book.lang, target()));
  return !size || ask(`${book.text ? 'Books open' : 'Manga opens'} in ${nameOf(target())} once the ${LANGUAGES[book.lang].name} translator is on this device. Download it now? It is about ${size} MB, once. Wi-Fi is best.`, 'Download', 'Not now');
}

/** The new page glides in from the side it was turned from. */
function slideIn(step) {
  if (!step || isCalm()) return;
  const by = Math.sign(step) * 44;
  const from = way() === 'down' ? `0 ${by}px` : `${by * forward('right')}px 0`;
  for (const node of current.book.text ? [$('text-page')] : sheets.map((s) => s.node)) node.animate([{ translate: from, opacity: 0.2 }, { translate: '0 0', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' });
}
async function showPage(index, asked = true) {
  const { book } = current;
  if (index < book.pages && offer) { offer = false; say(''); }
  if (index < 0) return say('This is the first page');
  if (index >= book.pages) return atEnd();
  if (rolling()) return rollTo(index);
  // The cover stands alone, then pages go two by two.
  if (asked && paired() && index > 0 && index % 2 === 0) index--;
  const page = await pageAt(index);
  if (current?.book !== book) return;
  if (!page) return say('This page is missing. Import it again.');
  const pair = paired() && index > 0 && index + 1 < book.pages && !(await wide(index)) && !(await wide(index + 1)) ? await pageAt(index + 1) : null;
  if (current?.book !== book) return;
  const step = current.page ? index - current.index : 0;
  const old = step && !book.text && !zoomed ? lift($('stage'), sheets) : null;
  onlyFirst();
  wipe(first);
  current = { ...current, book, index, page, shown: pair ? 2 : 1 };
  for (const i of pages.keys()) if (Math.abs(i - index) > 5) pages.delete(i);
  Object.assign(first, { page, index });
  if (pair) {
    const second = Object.assign(newSheet(index + 1), { page: pair });
    sheets.push(second);
    $('page').after(second.node);
    $('page').classList.add(leftward() ? 'right' : 'left');
    second.node.classList.add(leftward() ? 'left' : 'right');
    $('stage').classList.add('two');
  }
  drawScrubber();
  if (!book.text) try {
    for (const s of sheets) {
      s.img.alt = `Page ${s.index + 1}`;
      const src = await showBlob(s.img, s.page.blob);
      if (current?.page !== page || !sheets.includes(s)) { old?.drop(); return URL.revokeObjectURL(src); }
      s.url = src;
    }
  } catch {
    old?.drop();
    if (current?.page === page) say('This picture could not be opened. Delete the manga and import it again.', true);
    return;
  }
  fit();
  $('stage').scrollTo(0, 0);
  drawPage();
  // Until here the page stayed under its own picture, wherever the finger left it.
  const from = dragged;
  release(false);
  if (old) old.play(sheets.map((s) => s.node), { ahead: step > 0, right: forward('right') > 0, down: way() === 'down', dragged: from });
  else if (book.text || zoomed) slideIn(step);
  keepPlace(index + current.shown - 1);
  keepReady();
}

/** Remembers how far the reader is, and says so when it is the end. */
function keepPlace(last) {
  const { book } = current;
  book.last = last;
  book.opened = Date.now();
  const ended = last === book.pages - 1 && !book.done;
  if (ended) book.done = true;
  put('books', book);
  if (ended) app.finished(book).then((news) => { if (news && current?.book === book) tell(news); });
}

/* ---------- One long strip ---------- */

const stripWidth = () => Math.round(Math.min($('stage').clientWidth, 760) * (zoomed ? 1.7 : 1));
function sizeSheet(s) {
  const width = stripWidth();
  const before = s.node.offsetHeight;
  const above = s.node.offsetTop + before <= $('stage').scrollTop + 1;
  s.node.style.width = s.img.style.width = `${width}px`;
  s.node.style.height = `${Math.round(width * (shapes.get(s.index) || s.guess || 1.45))}px`;
  // A page that turns out taller than expected must not push the one being read away.
  if (above) $('stage').scrollTop += s.node.offsetHeight - before;
}
async function openRoll(index) {
  const { book } = current;
  onlyFirst();
  wipe(first);
  const guess = await shapeOf(index).catch(() => 1.45);
  if (current?.book !== book || !rolling()) return;
  sheets = Array.from({ length: book.pages }, (_, i) => Object.assign(newSheet(i), { guess }));
  touched = sheets[index];
  $('stage').classList.add('roll', 'free');
  $('page').before(...sheets.map((s) => s.node));
  $('roll-end').hidden = false;
  drawEnd();
  sheets.forEach(sizeSheet);
  const page = await pageAt(index);
  if (current?.book !== book || !page) return page ? undefined : say('This page is missing. Import it again.');
  current = { ...current, index, page, shown: 1 };
  $('stage').scrollTop = sheets[index].node.offsetTop;
  drawScrubber();
  await rolled(true);
  keepReady();
}
function rollTo(index) {
  const smooth = !isCalm() && Math.abs(index - current.index) < 3;
  $('stage').scrollTo({ top: sheets[index].node.offsetTop, behavior: smooth ? 'smooth' : 'auto' });
}
async function fillSheet(s) {
  if (s.page || s.filling) return;
  s.filling = true;
  try {
    const page = await pageAt(s.index);
    if (!page || !sheets.includes(s)) return;
    s.page = page;
    s.img.alt = `Page ${s.index + 1}`;
    const src = await showBlob(s.img, page.blob);
    if (!sheets.includes(s) || s.page !== page) return URL.revokeObjectURL(src);
    s.url = src;
    shapes.set(s.index, s.img.naturalHeight / s.img.naturalWidth);
    sizeSheet(s);
    drawSheet(s);
  } catch { s.page = null; } finally { s.filling = false; }
}
let saving = 0;
let rolls = 0;
/** Fills the pages near the screen, empties the far ones and works out which one is being read. */
async function rolled(now = false) {
  if (!rolling() || !current.page) return;
  const { scrollTop: top, clientHeight: h } = $('stage');
  const near = [];
  for (const s of sheets) {
    const from = s.node.offsetTop;
    const to = from + s.node.offsetHeight;
    if (to > top - h && from < top + h * 2) near.push(fillSheet(s));
    else if (s.page && (to < top - h * 5 || from > top + h * 6)) { const { index } = s; wipe(s); s.img.removeAttribute('src'); pages.delete(index); }
  }
  if (now) await Promise.all(near);
  const line = top + h * 0.45;
  const here = $('stage').scrollTop + h >= $('stage').scrollHeight - 4 ? sheets.at(-1) : sheets.find((s) => s.node.offsetTop + s.node.offsetHeight > line) || sheets.at(-1);
  if (!here.page && here.filling) await Promise.all(near);
  if (!here.page || !current) return;
  if (here.page !== current.page || now) {
    if (offer) { offer = false; say(''); }
    current = { ...current, index: here.index, page: here.page };
    drawScrubber();
    clearTimeout(saving);
    const { book } = current;
    saving = setTimeout(() => { if (current?.book === book && current.page) keepPlace(current.index); }, 300);
    keepReady();
  }
}
$('stage').addEventListener('scroll', () => {
  if (!rolling()) return;
  cancelAnimationFrame(rolls);
  rolls = requestAnimationFrame(() => rolled());
}, { passive: true });

/* ---------- The chapters around this one ---------- */

let around = null; // { book, list: Promise<[{ name, read, here, saved, open(say) }]> }
function neighbours() {
  if (around?.book !== current.book) around = { book: current.book, list: app.chapters(current.book).catch((error) => { console.warn(error); return []; }) };
  return around.list;
}
async function beside(by) {
  const list = await neighbours();
  const at = list.findIndex((c) => c.here);
  return at < 0 ? null : list[at + by] || null;
}
export const wanted = (name, fallback = !['save-ahead', 'save-new', 'clear-read'].includes(name)) => (recall(name) ? recall(name) === 'on' : fallback);
let going = false;
async function goTo(chapter) {
  if (!chapter || going) return;
  going = true;
  offer = false;
  const old = current.book;
  try {
    say(`Opening ${chapter.name}…`, true);
    const book = await chapter.open((text) => { if (current?.book === old) say(text, true); });
    if (current?.book !== old) return; // closed meanwhile; the chapter is saved
    // One that was finished before starts over.
    await openBook(book.last >= book.pages - 1 ? Object.assign(book, { last: 0 }) : book, true);
    app.left(old);
  } catch (error) {
    console.warn(error);
    say(error?.plain ? error.message : `${chapter.name} could not be opened. Try again.`);
  } finally { going = false; }
}
async function atEnd() {
  const { book } = current;
  const next = await beside(1);
  if (current?.book !== book) return;
  if (!next) return say('You finished it');
  if (wanted('auto-next')) return goTo(next);
  offer = false;
  say(`${next.name} is next`, true);
  offer = true;
  $('status').append(' ', el('button', { textContent: 'Read it', onclick: () => goTo(next) }));
}
async function drawEnd() {
  const { book } = current;
  $('roll-end').replaceChildren(el('p', { textContent: 'The end' }));
  const next = await beside(1);
  if (current?.book === book && next) $('roll-end').append(el('button', { className: 'go', textContent: `Read ${next.name}`, onclick: () => goTo(next) }));
}

async function turn(by) {
  if (!current?.page) return;
  if (rolling() || !paired()) return showPage(current.index + by, false);
  if (by > 0) return showPage(current.index + current.shown, false);
  const last = current.index - 1;
  if (last <= 1) return showPage(last < 0 ? -1 : last === 1 && !(await wide(1)) ? 1 : last, false);
  return showPage((await wide(last)) || (await wide(last - 1)) ? last : last - 1, false);
}
// Books turn the way the language on the page is read. Manga keeps its own direction.
const WAYS = { auto: 'Match the book', rtl: 'Right to left', ltr: 'Left to right', down: 'Top to bottom' };
const way = () => (recall('swipe') in WAYS ? recall('swipe') : 'auto');
for (const select of document.querySelectorAll('.swipe')) {
  select.append(...Object.entries(WAYS).map(([value, textContent]) => el('option', { value, textContent })));
  select.value = way();
  select.onchange = () => { remember('swipe', select.value); for (const other of document.querySelectorAll('.swipe')) other.value = select.value; };
}
const leftward = () => (way() === 'rtl' || way() === 'ltr' ? way() === 'rtl' : current.book.text ? (translated ? languageOf(target()) : current.book.lang) === 'ar' : !!current.book.rtl);
const forward = (side) => (leftward() === (side === 'left') ? 1 : -1);

function fit() {
  if (current?.book.text) return $('stage').classList.remove('free');
  if (rolling()) return sheets.forEach(sizeSheet);
  const { clientWidth, clientHeight: h } = $('stage');
  const w = sheets.length > 1 ? clientWidth / 2 : clientWidth;
  // Two pages stand at one height, like in an open book.
  const tall = sheets.length > 1 ? Math.min(...sheets.map((s) => Math.min(h, (w * s.img.naturalHeight) / s.img.naturalWidth || h))) : h;
  let free = zoomed;
  for (const { img } of sheets) {
    if (!img.naturalWidth) continue;
    const strip = sheets.length === 1 && img.naturalHeight / img.naturalWidth > 2.2;
    const scale = strip ? Math.min(w, 760) / img.naturalWidth : Math.min(w / img.naturalWidth, tall / img.naturalHeight);
    img.style.width = `${Math.floor(img.naturalWidth * scale * (zoomed ? 2 : 1))}px`;
    free ||= strip;
  }
  $('stage').classList.toggle('free', free);
}

/** The page shrinks back to the cover it came from. */
function closeReader() {
  if (!current) return;
  const { id } = current.book;
  const big = lately()?.classList.contains('art');
  const cover = () => {
    if (!$('title-page').hidden) return $('t-cover');
    const all = [...document.querySelectorAll('#app [data-book]')].filter((b) => b.dataset.book === id && b.offsetParent);
    return (all.find((b) => b.classList.contains('lead') === !!big) || all[0])?.querySelector('.cover,.art');
  };
  move('close', shut, { from: () => (zoomed || current.book.text ? null : $('page')), to: cover });
}
function shut() {
  const left = current?.book;
  offer = false;
  onlyFirst();
  wipe(first);
  current = null;
  around = null;
  shapes = new Map();
  setPace('off');
  letSleep();
  setSelecting(false);
  say('');
  // Nothing of this manga should flash up when the next one opens.
  $('page-image').removeAttribute('src');
  $('page-image').style.width = '0';
  $('text-page').replaceChildren();
  $('reader').hidden = true;
  $('app').inert = false;
  restSoon();
  app.onClose();
  if (left) app.left(left);
}

/* ---------- Controls ---------- */

function showControls(on) {
  $('reader').classList.toggle('controls', on);
  for (const bar of $('reader').querySelectorAll('header, footer')) bar.inert = !on;
}
const controlsShown = () => $('reader').classList.contains('controls');

function drawScrubber() {
  const { book, index } = current;
  const count = Math.min(book.pages, 24);
  const last = index + (current.shown || 1) - 1;
  const at = book.pages > 1 ? Math.round((last / (book.pages - 1)) * (count - 1)) : 0;
  $('ticks').replaceChildren(...Array.from({ length: count }, (_, i) => el('i', { className: i === at ? 'now' : i < at ? 'done' : '' })));
  $('count').textContent = `${last > index ? `${index + 1}-${last + 1}` : index + 1} / ${book.pages}`;
  $('seek').value = index + 1;
}

$('close-reader').onclick = closeReader;
$('previous').onclick = () => turn(-1);
$('next').onclick = () => turn(1);
$('seek').oninput = () => { $('count').textContent = `${$('seek').value} / ${current.book.pages}`; };
$('seek').onchange = () => showPage($('seek').value - 1);

$('options').onclick = () => {
  const same = readable();
  const { text, lang: own } = current.book;
  $('view').hidden = same || !canTranslate(route(own, target()));
  $('zoom').hidden = $('select').hidden = $('reread').hidden = $('layout-row').hidden = !!text;
  $('book-look').hidden = !text;
  drawPanel();
  $('show-original').setAttribute('aria-pressed', !translated);
  $('show-translated').setAttribute('aria-pressed', translated);
  $('change-language').textContent = same ? `Already in ${nameOf(target())}. Change language` : `Translate into: ${nameOf(target())}`;
  $('zoom').textContent = zoomed ? 'Zoom out' : 'Zoom in';
  $('options-sheet').showModal();
};
const pickOption = (work) => () => { $('options-sheet').close(); work(); };
$('show-original').onclick = pickOption(() => { translated = false; drawPage(); });
$('show-translated').onclick = pickOption(async () => {
  if (!(await translatorAllowed()) || !current) return;
  translated = true;
  tryAgain();
  drawPage();
  keepReady();
});
$('change-language').onclick = pickOption(() => { closeReader(); app.changeLanguage(); });
const textSize = () => Number(recall('text-size')) || 20;
const SIZES = [[16, 'Small'], [20, 'Regular'], [24, 'Large'], [28, 'Very large'], [Infinity, 'Huge']];
function sizeText(by) {
  remember('text-size', Math.min(34, Math.max(14, textSize() + by)));
  $('reader').style.setProperty('--text-size', `${textSize()}px`);
  $('size-name').textContent = SIZES.find(([most]) => textSize() <= most)[1];
}
sizeText(0);

/* ---------- The panel ---------- */

/** Buttons in a row of which one is pressed. */
function choices(box, options, now, pick) {
  $(box).replaceChildren(...Object.entries(options).map(([value, name]) => {
    const b = el('button', { type: 'button', textContent: name, onclick: () => { pick(value); for (const other of $(box).children) other.setAttribute('aria-pressed', other === b); } });
    b.setAttribute('aria-pressed', value === now);
    return b;
  }));
}
const SPACES = { 1.45: 'Tight', 1.7: 'Regular', 2.1: 'Airy' };
const PAPERS = { auto: 'Match app', white: 'White', sepia: 'Sepia', black: 'Black' };
function dressBook() {
  const space = recall('line-space') in SPACES ? recall('line-space') : '1.7';
  const paper = recall('paper') in PAPERS ? recall('paper') : 'auto';
  $('reader').style.setProperty('--text-line', space);
  $('reader').dataset.paper = paper;
  return { space, paper };
}
const dressed = dressBook();
choices('line-space', SPACES, dressed.space, (v) => { remember('line-space', v); dressBook(); });
choices('paper', PAPERS, dressed.paper, (v) => { remember('paper', v); dressBook(); });
for (const box of document.querySelectorAll('[data-wanted]')) {
  box.checked = wanted(box.dataset.wanted);
  box.onchange = () => { remember(box.dataset.wanted, box.checked ? 'on' : 'off'); if (box.dataset.wanted === 'awake') box.checked ? stayAwake() : letSleep(); };
}
const turns = !!screen.orientation?.lock && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches; // iPhones do not let a web app do this
$('turn-row').hidden = !turns;
if (turns) choices('orientation', { any: 'Auto', portrait: 'Upright', landscape: 'Sideways' }, 'any', (v) => screen.orientation.lock(v).catch(() => say('This device doesn’t allow that.')));

async function drawPanel() {
  const { book } = current;
  choices('layouts', LAYOUTS, layoutOf(book), (v) => { $('options-sheet').close(); setLayout(v); });
  choices('paces', PACES, pace || 'off', (v) => { $('options-sheet').close(); setPace(v); if (v !== 'off') { showControls(false); say('Hands-free is on. Tap the middle to pause it'); } });
  const took = current.page.took || {};
  const time = (ms) => `${(ms / 1000).toFixed(1)} s`;
  const by = [...new Set((current.page.bubbles || []).map((b) => b.matches?.[target()]?.by || (b.translations?.[target()] ? 'small' : '')).filter(Boolean))].map((k) => ({ best: 'the Best model', light: 'the Light model' }[k] || 'the quick translator'));
  $('took').textContent = [took.read && `read in ${time(took.read)}`, took.translate && `translated in ${time(took.translate)}${by.length ? ` by ${by.join(' and ')}` : ''}`].filter(Boolean).join(', ').replace(/^./, (c) => `This page was ${c}`)
    + (readerState.quick ? '' : ` The slower reader was used (${readerState.why}).`) + (failed.read || failed.translate ? ` Problem: ${String((failed.read || failed.translate).message || failed.read || failed.translate).slice(0, 160)}` : '');
  $('panel-title').textContent = book.part || book.title;
  const mine = app.titleOf(book);
  $('kept-row').hidden = !mine;
  if (mine) { $('kept').checked = mine.kept; $('kept').onchange = () => mine.keep($('kept').checked); }
  $('chapter-read').checked = !!book.done;
  for (const id of ['chapter-before', 'chapter-after']) $(id).disabled = true;
  $('panel-chapters').hidden = true;
  app.lexis?.(book, $('panel-words'));
  const [before, after, list] = await Promise.all([beside(-1), beside(1), neighbours()]);
  if (current?.book !== book) return;
  $('panel-chapters').hidden = list.length < 2;
  for (const [id, chapter] of [['chapter-before', before], ['chapter-after', after]]) {
    $(id).disabled = !chapter;
    $(id).onclick = () => { $('options-sheet').close(); goTo(chapter); };
  }
}
$('chapter-read').onchange = async () => {
  const { book } = current;
  book.done = $('chapter-read').checked;
  await put('books', book);
  const news = await (book.done ? app.finished(book) : app.unread(book));
  around = null;
  if (news && current?.book === book) tell(news);
};
async function openChapters() {
  const list = await neighbours();
  if (!current || !list.length) return say('This one has no other chapters');
  const at = list.findIndex((c) => c.here);
  const rows = list.map((c, i) => {
    const small = el('small');
    const note = () => { small.textContent = [i === at && 'You are here', c.read && 'Read', c.saved && 'On this device'].filter(Boolean).join(' · '); };
    note();
    const b = el('button', { className: 'row', onclick: () => { $('chapters-sheet').close(); if (i !== at) goTo(c); } }, c.name, small);
    if (i === at) b.setAttribute('aria-current', 'true');
    // Files that were added by hand are all here already.
    if (!c.key) return el('div', { className: 'chapter-line' }, b);
    return el('div', { className: 'chapter-line' }, b, saveButton({ key: c.key, name: c.name, have: c.saved, run: c.open, tell: (text) => { if (!c.saved) small.textContent = text; }, done: (problem) => { c.saved ||= !problem; note(); if (problem) small.textContent = problem; } }));
  });
  $('chapters-list').replaceChildren(...rows);
  $('chapters-sheet').showModal();
  rows[at]?.scrollIntoView({ block: 'center' });
}
$('panel-chapters').onclick = () => { $('options-sheet').close(); openChapters(); };
$('reader-title').onclick = openChapters;
$('report').onclick = () => { $('options-sheet').close(); app.report({ book: current.book, index: current.index, bubbles: current.page.bubbles || [], to: target(), translated }); };

/* ---------- Hands-free ---------- */

const PACES = { off: 'Off', slow: 'Slow', medium: 'Medium', fast: 'Fast' };
const SPEED = { slow: 0.6, medium: 1, fast: 1.7 };
let pace = null;
let paused = 0; // when the reader last touched something
let beat = 0;
function setPace(name) {
  pace = SPEED[name] ? name : null;
  cancelAnimationFrame(beat);
  if (!pace) return;
  let last = performance.now();
  let left = null; // seconds for this page
  let on = null;
  let owed = 0;
  const step = (time) => {
    const gone = Math.min(0.1, (time - last) / 1000);
    last = time;
    if (!pace || !current) return;
    beat = requestAnimationFrame(step);
    const page = current.page;
    if (!page || going || press || selecting || controlsShown() || document.querySelector('dialog[open]') || Date.now() - paused < 1500) return;
    // Nothing moves on before the words are there to read.
    if (!page.bubbles || (translated && page.bubbles.some((b) => !b.translations?.[target()]))) return;
    if (scrolls()) {
      owed += gone * SPEED[pace] * (current.book.text ? textSize() * 1.6 : 70);
      const whole = Math.floor(owed);
      if (!whole) return;
      owed -= whole;
      const box = $('stage');
      if (box.scrollTop + box.clientHeight < box.scrollHeight - 2) { box.scrollTop += whole; return; }
      if (left === null || on !== page) { on = page; left = 3; }
    } else if (on !== page) {
      on = page;
      const words = sheets.flatMap((s) => s.page?.bubbles || []).reduce((n, b) => n + splitWords((translated && b.translations?.[target()]) || b.text, translated ? languageOf(target()) : current.book.lang).filter(isWord).length, 0);
      left = (4 + words * 0.45) / SPEED[pace];
    }
    left -= gone;
    if (left > 0) return;
    left = null;
    on = null;
    const at = current.index + (current.shown || 1);
    if (at < current.book.pages && !rolling()) return turn(1);
    if (!wanted('auto-next')) setPace('off');
    paused = Date.now() + 3000;
    atEnd().then(() => { if (current?.page === page) setPace('off'); });
  };
  beat = requestAnimationFrame(step);
}

/* ---------- The screen stays on while reading ---------- */

let lock = null;
async function stayAwake() {
  if (!wanted('awake') || lock || document.hidden) return;
  if (isNative()) return keepAwake(true);
  try {
    lock = await navigator.wakeLock?.request('screen') || null;
    lock?.addEventListener('release', () => { lock = null; });
    if (!current) letSleep();
  } catch { lock = null; }
}
function letSleep() { keepAwake(false); lock?.release().catch(() => {}); lock = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && current) { stayAwake(); keepReady(); } });
$('smaller').onclick = () => sizeText(-2);
$('larger').onclick = () => sizeText(2);
$('zoom').onclick = pickOption(() => { zoomed = !zoomed; showControls(false); fit(); drawPage(); });
$('select').onclick = pickOption(() => setSelecting(true));
$('reread').onclick = pickOption(() => { current.page.v = 0; current.page.bubbles = null; tryAgain(); drawPage(); keepReady(); });

/* ---------- Reading and translating, a little ahead of the reader ---------- */

// What went wrong, for each engine by itself: a translator that will not start must not stop the page from being read.
let failed = { read: null, translate: null };
const tryAgain = () => { failed = { read: null, translate: null }; tries = { read: 0, translate: 0 }; };
let tries = { read: 0, translate: 0 };

// Offline translations also carry their word matches, which older saves do not have.
// Where the phone has its large model, what the small ones did is done again, unless the large one tried and could not.
let large = '';
const isDone = (b, to) => b.translations?.[to] && b.matches?.[to]?.edition === EDITION && (!large || !!b.matches[to].by);
/** The large model reads comics. Books are long, and stay with the small ones. */
const modelFor = async (book) => (canRead(book.lang) && !book.text ? modelNow() : '');
const isRead = (page) => page.v === PAGE_VERSION || page.text || (page.v === SAME_BUT_ENGLISH && !!current && current.book.lang !== 'en');
const readsLines = (book) => book.lang === 'en' && !book.text;

// Reading and translating run side by side, each in an engine of its own: while one page is
// translated the next is already being read.
// The large model makes a phone warm. With it only one of the two works at a time, except for the page in view.
const LANES = {
  read: (page, book) => (isRead(page) ? null : () => readText(page, book)),
  translate: (page, book, to) => (translated && isRead(page) && page.bubbles.some((b) => !isDone(b, to)) ? () => translatePage(page, book, to) : null),
};
/** A page that the small translators did reads well enough to wait until the phone is cool and somebody looks at it. */
const canWait = (page, to) => large && page.bubbles?.length && page.bubbles.every((b) => b.translations?.[to] && b.matches?.[to]?.edition === EDITION);
const inView = (i) => i >= current.index && i < current.index + (current.shown || 1);
const working = { read: false, translate: false };
const later = {}; // lane -> a timer, when it rests before the next page
let since = 0, sinceAt = -1; // how long the page in view has been there
async function nextJob(lane) {
  const { book, index } = current;
  const to = target();
  if (lane === 'translate') large = await modelFor(book);
  const phone = !!(await lookAt()) && canRead(book.lang) && !book.text;
  if (current?.book !== book) return null;
  const pace = phone && (large || heatLevel()) ? paceNow() : { ahead: 3, gap: 0, settle: 0 };
  const { ahead } = pace;
  if (sinceAt !== index) { since = Date.now(); sinceAt = index; }
  const wait = (ms) => { clearTimeout(later[lane]); later[lane] = setTimeout(() => run(lane), ms); return null; };
  for (let i = index; i <= Math.min(index + ahead + (current.shown || 1) - 1, book.pages - 1); i++) {
    const page = await pageAt(i);
    if (!page || !current) continue;
    const seenNow = inView(i);
    const job = LANES[lane](page, book, to);
    if (job && canWait(page, to) && lane === 'translate' && (!seenNow || heatLevel() > 1)) continue;
    if (job && phone) {
      // On a warm phone, pages that are only flipped past are not worth the heat.
      const left = seenNow ? since + pace.settle - Date.now() : large ? restedAt + pace.gap - Date.now() : 0;
      if (left > 0) return wait(left);
      if (!seenNow && large && working[lane === 'read' ? 'translate' : 'read']) return null; // that one calls this one when it is done
    }
    if (job) return job;
    // Nothing is translated ahead of a page that is still being read.
    if (lane === 'translate' && !isRead(page)) return null;
  }
  return null;
}

let restedAt = 0; // when the last piece of work ended
const busy = { read: false, translate: false };
const again = { read: false, translate: false };
const keepReady = () => { run('read'); run('translate'); };
async function run(lane) {
  again[lane] = true;
  if (busy[lane]) return;
  busy[lane] = true;
  try {
    while (again[lane] && current?.page && !failed[lane] && !document.hidden) {
      again[lane] = false;
      const job = await nextJob(lane);
      if (!job) continue;
      try {
        working[lane] = true;
        await job();
        tries[lane] = 0;
      } catch (error) {
        // Once more from the start: the engine may only have been ended to save memory.
        if (tries[lane]++) throw error;
        console.warn('Trying once more', error);
      } finally { working[lane] = false; restedAt = Date.now(); }
      again[lane] = true;
      if (lane === 'read') run('translate'); else if (large) run('read');
    }
  } catch (error) {
    console.error(error);
    failed[lane] = error?.cause || error;
    if (current) say(lane === 'read' ? 'This page could not be read. Try “Read this page again” in the options.'
      : `The ${nameOf(target())} translator didn’t start on this device, so this is the original. Try again from the options.`, true);
  } finally {
    busy[lane] = false;
  }
}
/* A phone gives a page only so much memory, and ends the page when it asks for more. The engines are most of it,
   so there they go once nobody has been reading for a while. The next page starts them again. */
let nap = 0;
/** Shuts down engines that have nothing to do. */
export function rest() {
  clearTimeout(nap);
  if (current) return;
  for (const stopIt of [restReader, restTranslator, restPictures]) stopIt();
}
function restSoon() { clearTimeout(nap); if (/iPhone|iPad|Android/.test(navigator.userAgent)) nap = setTimeout(rest, 40000); }
addEventListener('low-memory', rest);
/** Starts the engines for the book that will most likely be opened next. Nothing is downloaded for it. */
export async function warmUp(book) {
  if (!book || current || !readsLines(book) || sameLanguage(book.lang, target())) return;
  const pairs = route(book.lang, target());
  if (!canTranslate(pairs) || await megabytesNeeded(pairs)) return; // never used here yet
  await wakeReader();
  if (await modelFor(book)) return;
  if (!current) await prepare(pairs);
}
/** Wakes the engines while the book is still opening. A translator that has to be downloaded waits until it is asked for. */
async function wake(book) {
  const first = await get('pages', `${book.id}:${Math.min(book.last, book.pages - 1)}`).catch(() => null);
  if (!first || current?.book !== book) return;
  if (readsLines(book) && !isRead(first)) wakeReader((mb, total) => { if (current?.page && !isRead(current.page)) say(`Getting the page reader ready: ${mb} of ${total} MB, once`, true); }).catch(() => {});
  if (!translated || (isRead(first) && first.bubbles.every((b) => isDone(b, target())))) return;
  if (await modelFor(book)) return;
  const pairs = route(book.lang, target());
  if (!(await megabytesNeeded(pairs)) && current?.book === book && translated) prepare(pairs).catch(() => {});
}

const isCurrent = (page) => current?.page === page;
/** Which way each book has turned out to run, from its own dialogue: above 0 is right to left. */
const flows = new Map();

async function readText(page, book) {
  if (isCurrent(page)) say('Reading the page…', true);
  const began = performance.now();
  const old = page.bubbles || [];
  try {
    const picture = await decode(page.blob);
    try {
      page.bubbles = await readPage(picture.source, book.lang, flows.get(book.id) ? flows.get(book.id) > 0 : !!book.rtl, () => {}, book.series || '', await app.names(book).catch(() => null));
      flows.set(book.id, (flows.get(book.id) || 0) + (page.bubbles.sure || 0));
    } finally {
      picture.done();
    }
  } catch (error) {
    throw Object.assign(new Error('Reading failed'), { reading: true, cause: error });
  }
  // What was drawn by hand stays, and so does a good translation of a line that reads the same as before.
  page.bubbles.push(...old.filter((b) => b.drawn));
  for (const b of page.bubbles) {
    const was = old.find((o) => o !== b && o.text === b.text && Math.abs(o.x - b.x) < 0.1 && Math.abs(o.y - b.y) < 0.1);
    for (const [to, said] of Object.entries(was?.translations || {})) if (/^(best|light)$/.test(was.matches?.[to]?.by) && stillGood(b.text, said, book.lang, to)) {
      b.translations = { ...b.translations, [to]: said };
      b.matches = { ...b.matches, [to]: was.matches[to] };
    }
  }
  page.v = PAGE_VERSION;
  page.took = { read: performance.now() - began };
  await put('pages', page);
  if (sheetOf(page)) drawSheet(sheetOf(page));
  if (!isCurrent(page)) return;
  if (!translated || !page.bubbles.length) say(page.bubbles.length ? '' : 'No speech bubbles found on this page');
}

async function translatePage(page, book, to) {
  const news = (text) => { if (isCurrent(page)) say(text, true); };
  news('Translating…');
  const model = await modelFor(book);
  if (model && !(await translateWhole(page, book, to, model))) return new Promise((go) => { setTimeout(go, 120); });
  const todo = page.bubbles.filter((b) => !(b.translations?.[to] && b.matches?.[to]?.edition === EDITION && (!model || b.matches[to].by)));
  if (!todo.length) return finished(page);
  const pairs = route(book.lang, to);
  await prepare(pairs, (mb, total) => news(`Getting your translator: ${mb} of ${total} MB`));
  await loadFonts();
  const names = await app.names(book).catch(() => null);
  const began = performance.now();
  // A few at a time, so the first bubbles can be read while the rest are still being done.
  const few = book.text ? 12 : 3;
  for (let i = 0, next; i < todo.length; i = next) {
    next = Math.min(todo.length, i + few);
    // A sentence is not cut in the middle.
    while (!book.text && next < todo.length && next < i + 6 && oneSentence(todo[next - 1].text, todo[next].text)) next++;
    const some = todo.slice(i, next);
    const results = await translateTogether(pairs, some.map((b) => b.text), to, names);
    some.forEach((b, k) => {
      b.matches = { ...b.matches, [to]: { english: results[k].english, words: results[k].words, short: results[k].short, edition: EDITION, ...(model && { by: 'small' }) } };
      b.translations = { ...b.translations, [to]: results[k].text };
    });
    if (target() === to && sheetOf(page) && next < todo.length) { news('Translating…'); drawSheet(sheetOf(page)); }
  }
  page.took = { ...page.took, translate: performance.now() - began };
  await put('pages', page);
  finished(page);
}
function finished(page) {
  if (sheetOf(page)) drawSheet(sheetOf(page));
  if (isCurrent(page)) say(isWaiting() ? 'Quick translation: the phone is too hot for the better one' : recall('held') ? '' : 'Hold a word to look it up');
}
/** The whole page at once, by the large model on the phone. Gives false when the reader has moved on, and leaves
 *  the bubbles it could not do to the small translators. */
async function translateWhole(page, book, to, model) {
  const began = performance.now();
  // Pages from before bubbles had names, and ones that people drew themselves.
  page.bubbles.forEach((b, i) => { b.id ||= `n${i + 1}`; });
  const of = new Map(page.bubbles.map((b) => [b.id, b]));
  const set = (id, text, english = '') => { const b = of.get(id); if (!b) return; b.translations = { ...b.translations, [to]: text }; b.matches = { ...b.matches, [to]: { english: english || (book.lang === 'en' ? b.text : ''), words: [], edition: EDITION, by: model } }; };
  const at = Number(page.id.split(':').at(-1));
  // The page in view goes first: work on another is dropped as soon as that one needs the model, and lines that are done are kept.
  const waits = () => !!current.page && !isRead(current.page) || current.page?.bubbles?.some((b) => !b.translations?.[to]);
  const wanted = () => !!current && current.book.id === book.id && target() === to && translated && !document.hidden
    && (inView(at) || at > current.index && at <= current.index + paceNow().ahead + (current.shown || 1) - 1 && !waits());
  const last = at > 0 ? await get('pages', `${book.id}:${at - 1}`).catch(() => null) : null;
  const before = (last?.bubbles || []).slice(-5).map((b) => ({ text: b.text, said: b.translations?.[to] || '' })).filter((b) => b.said);
  let drawn = 0;
  try {
    const done = await localize({ bubbles: page.bubbles, book, target: to, names: await app.names(book).catch(() => null), before, ask: asker(model, wanted), eager: heatLevel() < 1,
      have: new Map(page.bubbles.filter((b) => b.translations?.[to] && b.matches?.[to]?.edition === EDITION && b.matches[to].by === model).map((b) => [b.id, b.translations[to]])),
      onLine: (id, text) => {
        set(id, text);
        if (target() !== to || !sheetOf(page) || performance.now() - drawn < 700) return;
        drawn = performance.now();
        loadFonts().then(() => { if (sheetOf(page)) drawSheet(sheetOf(page)); });
      } });
    for (const [id, text] of done.said) set(id, text, done.english.get(id));
    // Kept for the page's details: what the model was given, what it wrote, and what was wrong with that.
    for (const [id, sent] of done.sent) { const m = of.get(id)?.matches?.[to]; if (m) Object.assign(m, { sent, wrote: done.answers.get(id) || m.wrote || '', ...(done.trouble.get(id) && { wrong: done.trouble.get(id) }) }); }
    for (const id of done.failed) { const b = of.get(id); if (b.translations?.[to]) { delete b.translations[to]; delete b.matches[to]; } }
    page.took = { ...page.took, translate: performance.now() - began, by: model };
  } catch (error) {
    if (error?.dropped) { if (page.bubbles.some((b) => b.matches?.[to]?.by === model)) await put('pages', page); return false; }
    console.warn('The large model could not do this page', error);
    // Too big for the moment: the lighter one, if it is there, before the small translators.
    const other = error?.why ? await modelNow() : '';
    if (other && other !== model && error.why !== 'short') return translateWhole(page, book, to, other);
  }
  await loadFonts();
  await put('pages', page);
  return true;
}

/** Every step of a page, to find out where a mistake came in: the lettering as it was read, put right, given to the
 *  translator, what that wrote, and what is shown. */
export function detailsOf(page, to) {
  const took = page.took || {};
  return [`${current?.book.title || ''}, page ${Number(page.id.split(':').at(-1)) + 1}, ${to}`, `Read: ${Math.round(took.read || 0)} ms. Translated: ${Math.round(took.translate || 0)} ms. Reader ${page.v}, words ${EDITION}, heat ${heatLevel()}`,
    ...(page.bubbles || []).map((b, i) => {
      const m = b.matches?.[to] || {};
      const said = b.translations?.[to] || '';
      return [`${i + 1}. panel ${(b.panel ?? 0) + 1}, sure ${Math.round((b.sure ?? (b.confidence || 0) / 100) * 100)}%${b.drawn ? ', boxed by hand' : ''}, by ${m.by || (said ? 'quick translator' : 'nobody yet')}`,
        b.raw && b.raw !== b.text && `   read      ${b.raw}`, `   text      ${b.text}`, m.sent && m.sent !== b.text && `   sent      ${m.sent}`, m.english && !m.by && m.english !== b.text && `   sent      ${m.english}`,
        m.wrote && m.wrote !== said && `   written   ${m.wrote}`, `   shown     ${said || '(nothing)'}`, m.wrong && `   checks    ${m.wrong.join(', ')}`].filter(Boolean).join('\n');
    })].join('\n');
}
$('took').onclick = () => { if (!current?.page?.bubbles) return; $('options-sheet').close(); $('details-text').textContent = detailsOf(current.page, target()); $('details-sheet').showModal(); };
$('details-send').onclick = async () => { const text = $('details-text').textContent; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); $('details-send').textContent = 'Copied'; } } catch { /* closed again */ } };

/* ---------- What is drawn over the page ---------- */

let labels = new Map(); // bubble -> its translated lettering, one span for each word

function drawPage() {
  if (!current?.page) return;
  labels = new Map();
  if (current.page.text) return drawText(current.page, current.book);
  for (const s of sheets) if (s.page) drawSheet(s);
}
// A scream of thirty letters says no more than one of four, and fits its bubble.
const calmer = (text) => text.replace(/(\p{L})\1{4,}/gu, '$1$1$1$1').replace(/([!?！？؟])\1{3,}/g, '$1$1$1');

function drawSheet(sheet) {
  if (!current) return;
  const { page } = sheet;
  const { book } = current;
  if (page.text) return drawText(page, book);
  // Invisible, for keyboards and screen readers. Fingers use hold instead.
  $('text-page').replaceChildren();
  sheet.bubbles.replaceChildren(...(page.bubbles || []).map((b) => {
    const button = el('button', { onclick: () => openWord(b, null) });
    button.setAttribute('aria-label', (translated && b.translations?.[target()]) || b.text);
    button.lang = translated && b.translations?.[target()] ? languageOf(target()) : book.lang;
    Object.assign(button.style, { left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` });
    return button;
  }));
  sheet.covers.replaceChildren();
  for (const b of page.bubbles || []) labels.delete(b);
  if (!translated) return;
  const { clientWidth: W, clientHeight: H } = sheet.node;
  const to = target();
  const language = languageOf(to);
  const inner = [];
  for (const b of page.bubbles || []) {
    if (!b.translations?.[to]) continue;
    const ink = b.ink || { x: b.x + b.w * 0.15, y: b.y + b.h * 0.15, w: b.w * 0.7, h: b.h * 0.7 };
    // The middle of the old lettering is where the letterer wanted it; the bubble says how far it can reach.
    const cx = ink.x + ink.w / 2;
    const cy = ink.y + ink.h / 2;
    const room = { w: b.w * W, h: b.h * H, square: !!(b.square || b.loose), dx: (cx - b.x - b.w / 2) * W, dy: (cy - b.y - b.h / 2) * H };
    if (Math.abs(room.dx) > room.w * 0.16) room.dx = 0;
    if (Math.abs(room.dy) > room.h * 0.16) room.dy = 0;
    const letter = (b.letter || 0.011) * H;
    const limits = { least: zoomed ? 9 : 7.5, most: Math.max(15, Math.min(zoomed ? 60 : 34, H / 24)) };
    let text = calmer(b.translations[to]);
    let cut = splitWords(text, language);
    let plan = layOut(cut, language, room, Math.max(letter, 7), limits);
    // Too tight: a shorter way to say it, when that lets the letters be clearly larger.
    const short = b.matches?.[to]?.short;
    if (short && short !== text && (!plan.fits || plan.size < plan.wanted * 0.8)) {
      const other = splitWords(short, language);
      const again = layOut(other, language, room, Math.max(letter, 7), limits);
      if (again.fits && (!plan.fits || again.size > plan.size * 1.1)) { b.translations[to] = short; text = calmer(short); cut = other; plan = again; }
    }
    const tidy = cleaned(sheet.img, sheet.img.naturalWidth, sheet.img.naturalHeight, b);
    const patch = tidy?.canvas || el('i', { className: b.dark ? 'dark' : '' });
    const place = tidy || { x: ink.x - 2 / W, y: ink.y - 2 / H, w: ink.w + 4 / W, h: ink.h + 4 / H };
    Object.assign(patch.style, { left: `${place.x * W}px`, top: `${place.y * H}px`, width: `${place.w * W}px`, height: `${place.h * H}px` });
    const spans = cut.flatMap((part, i) => { const s = el('span', { textContent: part }); return plan.breaks.has(i) ? [s, el('br')] : [s]; });
    const label = el('p', { lang: language, dir: 'auto', className: `${b.dark ? 'dark' : ''}${plan.fits ? '' : ' loose'}` }, el('span', {}, ...spans));
    if (tidy) label.style.setProperty('--paper', tidy.paper);
    labels.set(b, label);
    label.style.font = fontOf(language, plan.size);
    label.style.lineHeight = lineOf(language);
    Object.assign(label.style, { left: `${(b.x + b.w / 2) * W + room.dx - room.w / 2}px`, top: `${(b.y + b.h / 2) * H + room.dy - room.h / 2}px`, width: `${room.w}px`, height: `${room.h}px` });
    sheet.covers.append(patch);
    inner.push(label);
  }
  sheet.covers.append(...inner); // lettering goes over every patch, never under one
  drawMarks();
}

// A page of a book: sentences in paragraphs, each word in a span of its own.
function drawText(page, book) {
  labels = new Map();
  const box = $('text-page');
  const nodes = [];
  let para = null;
  let open = null;
  for (const b of page.bubbles) {
    const shown = translated && b.translations?.[target()];
    const language = shown ? languageOf(target()) : book.lang;
    if (b.para !== para) { para = b.para; open = el(b.head ? 'h2' : 'p', { lang: language, dir: 'auto' }); nodes.push(open); }
    const sentence = el('span', { className: translated && !shown ? 'waiting' : '', lang: language }, el('span', {}, ...splitWords(shown || b.text, language).map((part) => el('span', { textContent: part }))));
    sentence.side = shown ? 'shown' : 'original';
    labels.set(b, sentence);
    open.append(sentence, ['ja', 'zh'].includes(language) ? '' : ' ');
  }
  box.replaceChildren(...nodes);
  drawMarks();
}

// Marks the held word where it stands on the page, in whichever language is showing.
function drawMarks() {
  for (const s of sheets) s.marks.replaceChildren();
  for (const word of $('stage').querySelectorAll('.on')) word.classList.remove('on');
  if (!held || !range || parts.join('') !== sentence) return;
  const from = parts.slice(0, range[0]).join('').length;
  const to = from + parts.slice(range[0], range[1] + 1).join('').length;
  const label = labels.get(held);
  if (label && (label.side || 'shown') === side) {
    let start = 0;
    for (const word of label?.firstChild.children || []) {
      const end = start + word.textContent.length;
      if (start < to && end > from) word.classList.add('on');
      start = end;
    }
    return;
  }
  if (label) return; // the original lettering is covered, so there is nothing to mark
  for (const box of (held.boxes || []).slice(from, to)) {
    if (!box) continue;
    const mark = el('i');
    Object.assign(mark.style, { left: `${box[0] * 100}%`, top: `${box[1] * 100}%`, width: `${box[2] * 100}%`, height: `${box[3] * 100}%` });
    sheetWith(held).marks.append(mark);
  }
}

/* ---------- Fingers ---------- */

const at = (event) => {
  // While a box is being drawn it stays on the sheet it began on.
  if (!press?.start && sheets.length > 1) {
    const gap = (s) => { const b = s.node.getBoundingClientRect(); return away(event.clientX, b.left, b.width) + away(event.clientY, b.top, b.height); };
    touched = sheets.filter((s) => s.page).map((s) => ({ s, gap: gap(s) })).sort((a, b) => a.gap - b.gap)[0]?.s || first;
  } else if (sheets.length === 1) touched = first;
  const box = touched.node.getBoundingClientRect();
  return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
};
const boxOf = (a, b) => {
  const c = (v) => Math.min(1, Math.max(0, v));
  return { x: c(Math.min(a.x, b.x)), y: c(Math.min(a.y, b.y)), w: Math.abs(c(a.x) - c(b.x)), h: Math.abs(c(a.y) - c(b.y)) };
};

let press = null; // { x, y, timer, start }

/* The page follows the finger, then goes on from where it was let go. */
let dragged = 0;
function drag(by) {
  // At the first and last page it gives only a little.
  const edge = by > 0 === (way() === 'down' || forward('left') < 0) ? current.index === 0 : current.index + current.shown >= current.book.pages;
  dragged = edge ? by * 0.25 : by;
  for (const s of sheets) s.node.style.translate = way() === 'down' ? `0 ${dragged}px` : `${dragged}px 0`;
}
/** Lets go of the page. `back` moves it to its place, for when it was not turned after all. */
function release(back = true) {
  const from = dragged;
  dragged = 0;
  for (const { node } of sheets) {
    node.style.translate = '';
    if (back && from) node.animate([{ translate: way() === 'down' ? `0 ${from}px` : `${from}px 0` }, { translate: '0 0' }], { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' });
  }
}
/** A turn from a swipe. Where there is no page to go to, this one comes back. */
const swiped = (by) => turn(by).finally(() => { if (dragged) release(); });

$('stage').onpointerdown = (event) => {
  if (!event.isPrimary || event.button > 0 || !current?.page) return;
  if (selecting) {
    event.preventDefault();
    $('stage').setPointerCapture(event.pointerId);
    press = { start: at(event) };
    touched.node.append($('marquee'));
    return;
  }
  const point = at(event);
  const { clientX: x, clientY: y } = event;
  press = { x: event.clientX, y: event.clientY, timer: setTimeout(() => { press = null; hold(point, x, y); }, HOLD), was: Date.now() };
  if (pace) paused = Date.now();
};
$('stage').onpointermove = (event) => {
  if (!press) return;
  if (press.start) {
    const box = boxOf(press.start, at(event));
    $('marquee').hidden = false;
    Object.assign($('marquee').style, { left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` });
  } else if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) {
    clearTimeout(press.timer);
    const down = way() === 'down';
    if (zoomed || rolling() || scrolls() || current.book.text || !follows(down)) return;
    const [dx, dy] = [event.clientX - press.x, event.clientY - press.y];
    press.follows ??= down ? Math.abs(dy) > Math.abs(dx) : Math.abs(dx) > Math.abs(dy);
    if (press.follows) drag(down ? dy : dx);
  }
};
$('stage').onpointercancel = () => { clearTimeout(press?.timer); press = null; if (dragged) release(); $('marquee').hidden = true; };
$('stage').onpointerup = (event) => {
  const was = press;
  press = null;
  if (!was) return;
  if (was.start) return readBox(boxOf(was.start, at(event)));
  clearTimeout(was.timer);
  const dx = event.clientX - was.x;
  const dy = event.clientY - was.y;
  const free = $('stage').classList.contains('free');
  if (way() === 'down' && !free && Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx) * 1.5) {
    if (!scrolls()) swiped(dy < 0 ? 1 : -1);
    return;
  }
  if (way() !== 'down' && !rolling() && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    // Dragging the page to the right brings in what was on its left.
    if (!zoomed) swiped(forward(dx > 0 ? 'left' : 'right'));
    return;
  }
  if (dragged) release();
  if (Math.hypot(dx, dy) > 10) return;
  const down = way() === 'down';
  const side = down ? event.clientY / $('stage').clientHeight : event.clientX / $('stage').clientWidth;
  if (controlsShown() || free || (side > 0.28 && side < 0.72)) showControls(!controlsShown());
  else if (down) turn(side < 0.5 ? -1 : 1);
  else turn(forward(side < 0.5 ? 'left' : 'right'));
};

// Books and long strips scroll by themselves. Going top to bottom, a swipe that
// starts at the end of one brings the next page.
const scrolls = () => !!current?.book.text || $('stage').classList.contains('free');
let pull = null;
$('stage').addEventListener('touchstart', ({ touches }) => {
  const { scrollTop, scrollHeight, clientHeight } = $('stage');
  pull = (way() === 'down' || rolling()) && scrolls() && !zoomed && touches.length === 1
    ? { x: touches[0].clientX, y: touches[0].clientY, top: scrollTop <= 1, end: scrollTop + clientHeight >= scrollHeight - 2 } : null;
}, { passive: true });
$('stage').addEventListener('touchend', ({ changedTouches }) => {
  const was = pull;
  pull = null;
  if (!was || document.querySelector('dialog[open]')) return;
  const dx = changedTouches[0].clientX - was.x;
  const dy = changedTouches[0].clientY - was.y;
  if (Math.abs(dy) < 60 || Math.abs(dy) < Math.abs(dx) * 1.5) return;
  if (dy < 0 && was.end) turn(1);
  if (dy > 0 && was.top && !rolling()) turn(-1);
}, { passive: true });
$('stage').oncontextmenu = (event) => event.preventDefault();

addEventListener('resize', () => {
  if (!current?.page) return;
  // Turning the phone on its side opens the book flat, and upright closes it to one page.
  if (!rolling() && !current.book.text && layoutOf(current.book) === 'two' && paired() !== sheets.length > 1) return showPage(current.index);
  const { index } = current;
  fit();
  drawPage();
  if (rolling()) $('stage').scrollTop = sheets[index].node.offsetTop;
});
addEventListener('keydown', (event) => {
  if (!current?.page || document.querySelector('dialog[open]')) return;
  if (rolling() && event.target.id !== 'seek') {
    const by = { ArrowDown: 0.4, ArrowUp: -0.4, PageDown: 0.9, PageUp: -0.9 }[event.key];
    if (by) { event.preventDefault(); $('stage').scrollBy({ top: by * $('stage').clientHeight, behavior: isCalm() ? 'auto' : 'smooth' }); }
  }
  if (way() === 'down' && !scrolls() && /^Arrow(Up|Down)$/.test(event.key) && event.target.id !== 'seek') turn(event.key === 'ArrowDown' ? 1 : -1);
  if (event.key === 'ArrowLeft' && event.target.id !== 'seek') turn(forward('left'));
  if (event.key === 'ArrowRight' && event.target.id !== 'seek') turn(forward('right'));
  if (event.key === ' ' && !event.target.matches('button')) { event.preventDefault(); showControls(!controlsShown()); }
  if (event.key === 'Escape') selecting ? setSelecting(false) : closeReader();
});
// Tabbing into the hidden controls would be confusing, so any Tab shows them.
$('reader').addEventListener('keydown', (event) => { if (event.key === 'Tab') showControls(true); });

function setSelecting(on) {
  selecting = on;
  $('stage').classList.toggle('selecting', on);
  $('marquee').hidden = true;
  if (on) { showControls(false); translated = false; drawPage(); say('Drag a box around the text', true); }
}

async function readBox(box) {
  setSelecting(false);
  if (box.w < 0.02 || box.h < 0.01) return say('');
  const { page } = touched;
  const { book } = current;
  say('Reading…', true);
  try {
    const picture = await decode(page.blob);
    const found = await readArea(picture.source, box, book.lang).finally(picture.done);
    if (!found.text) return say('No text was found there. Try a slightly bigger box.');
    page.bubbles = [...(page.bubbles || []), { ...box, ink: box, drawn: true, ...found }];
    await put('pages', page);
    if (!sheetOf(page)) return;
    say('');
    translated = !readable() && canTranslate(route(current.book.lang, target()));
    keepReady();
    openWord(page.bubbles.at(-1), null);
  } catch (error) {
    console.error(error);
    say('That could not be read. Try again.');
  }
}

/* ---------- The word window ---------- */

let held = null; // the bubble
let side = 'shown'; // 'shown': the language being learned. 'original': the manga's own
let lang = 'ja'; // language of the words in the window
let sentence = '';
let parts = [];
let range = null; // [first, last] positions in `parts`
let lookup = 0;

const away = (v, from, size) => Math.max(0, from - v, v - from - size);

// How far a finger is from a word. Boxes of words touch and overlap, so inside two of them the middle that is nearer wins.
const toBox = (x, y, left, top, width, height) => Math.hypot(away(x, left, width), away(y, top, height)) + 0.01 * Math.hypot((x - left - width / 2) / 4, y - top - height / 2);
function hold(point, x, y) {
  if (!current?.page) return;
  const { bubbles, text } = touched.page || current.page;
  if (!bubbles) return say(failed.read ? 'This page could not be read. Try “Read this page again” in the options.' : 'Still reading this page…');
  if (text) return holdText(x, y);
  // Bubbles can lie over each other, so between two that are close the nearest word decides.
  const toWord = (b) => {
    const label = labels.get(b);
    const gaps = label ? [...label.firstChild.children].filter((w) => isWord(w.textContent)).map((w) => { const box = w.getBoundingClientRect(); return toBox(x, y, box.left, box.top, box.width, box.height); })
      : (b.boxes || []).filter(Boolean).map((box) => toBox(point.x, point.y, ...box));
    return gaps.length ? Math.min(...gaps) : Infinity;
  };
  const close = bubbles
    .map((b) => ({ b, gap: Math.hypot(away(point.x, b.x, b.w), away(point.y, b.y, b.h)) }))
    .sort((a, b) => a.gap - b.gap).filter((c, i) => !i || c.gap <= 0.03);
  const near = close.length > 1 ? close.map((c) => ({ ...c, word: toWord(c.b) })).sort((a, b) => a.word - b.word)[0] : close[0];
  if (!near || near.gap > 0.03) return say('Hold on a word in a speech bubble');
  let best = null;
  const label = labels.get(near.b);
  if (label) {
    // The word under the finger, exactly as it stands on the page.
    let start = 0;
    for (const word of label.firstChild.children) {
      const box = word.getBoundingClientRect();
      const gap = toBox(x, y, box.left, box.top, box.width, box.height);
      if (isWord(word.textContent) && (!best || gap < best.gap)) best = { i: start, gap };
      start += word.textContent.length;
    }
    navigator.vibrate?.(12);
    openWord(near.b, best ? best.i : null);
    return;
  }
  (near.b.boxes || []).forEach((box, i) => {
    if (!box || !isWord(near.b.text[i])) return;
    const gap = toBox(point.x, point.y, ...box);
    if (!best || gap < best.gap) best = { i, gap };
  });
  navigator.vibrate?.(12);
  openWord(near.b, best ? best.i : null);
}

function holdText(x, y) {
  let best = null;
  for (const [b, label] of labels) {
    let start = 0;
    for (const word of label.firstChild.children) {
      // A word can run over two lines, so each piece of it is measured.
      if (isWord(word.textContent)) for (const box of word.getClientRects()) {
        const gap = Math.hypot(away(x, box.left, box.width), away(y, box.top, box.height));
        if (!best || gap < best.gap) best = { b, i: start, gap };
      }
      start += word.textContent.length;
    }
  }
  if (!best || best.gap > 24) return;
  navigator.vibrate?.(12);
  openWord(best.b, best.i);
}

async function openWord(bubble, letter, which) {
  const { book } = current;
  const shown = translated && bubble.translations?.[target()];
  held = bubble;
  side = which || (shown ? 'shown' : 'original');
  lang = side === 'shown' ? languageOf(target()) : book.lang;
  sentence = side === 'shown' ? shown : bubble.text;
  const english = bubble.matches?.[target()]?.english;
  const other = side === 'original' ? bubble.translations?.[target()] : [english && book.lang !== 'en' ? english : '', bubble.text].filter(Boolean).join('\n');
  $('line-translation').hidden = !other;
  $('line-translation').textContent = other || '';
  $('line-translation').dir = 'auto';
  $('other-side').hidden = $('word-report').hidden = !shown;
  $('other-side').textContent = side === 'shown' ? `See the ${LANGUAGES[book.lang].name} words` : `Back to ${nameOf(target())}`;
  $('word-form').reset();
  $('more').open = false;
  $('line-edit').value = sentence;
  for (const id of ['line-edit', 'line', 'word', 'pop-word']) $(id).lang = lang;
  $('line').dir = $('pop-word').dir = 'auto';
  parts = splitWords(sentence, lang);
  range = null;
  showWord('', '', '');
  showPieces(null);
  drawLine();
  say('');
  if (!$('word-window').open) $('word-window').showModal();
  place();
  remember('held', '1');
  const start = letter === null ? parts.findIndex(isWord) : await wordAt(letter);
  if (held === bubble && start >= 0) tapWord(start);
}

$('word-report').onclick = () => {
  const bubble = held;
  const { index, page } = current.book.text ? current : sheetWith(bubble);
  $('word-window').close();
  app.report({ book: current.book, index, bubbles: page.bubbles || [], to: target(), bubble });
};
$('other-side').onclick = () => openWord(held, null, side === 'shown' ? 'original' : 'shown');

// The piece a letter belongs to. In Japanese, た in 忘れた belongs to the verb before it.
async function wordAt(letter) {
  const starts = [];
  let from = 0;
  let own = 0;
  parts.forEach((part, i) => {
    starts.push(from);
    if (letter >= from && letter < from + part.length) own = i;
    from += part.length;
  });
  // Languages without spaces: a longer word may have started earlier.
  if (lang !== 'ja' && lang !== 'zh') return own;
  const text = parts.join('');
  for (let i = 0; i < own; i++) {
    if (letter - starts[i] > 10 || !isWord(parts[i])) continue;
    const [match] = await analyze(lang, text, starts[i], parts[i]).catch(() => []);
    if (match && starts[i] + match.length > letter) return i;
  }
  return own;
}

// Beside the bubble, and never off the screen.
function place() {
  const box = $('word-window');
  if (!box.open || !held) return;
  const label = current.page.text && labels.get(held);
  const mark = label && (label.querySelector('.on') || label);
  const page = sheetWith(held).node.getBoundingClientRect();
  const spot = mark ? mark.getBoundingClientRect() : { top: page.top + held.y * page.height, bottom: page.top + (held.y + held.h) * page.height, left: page.left + held.x * page.width, width: held.w * page.width };
  const { top, bottom } = spot;
  const { offsetWidth: w, offsetHeight: h } = box;
  const room = innerHeight - 12;
  let y = bottom + 12;
  if (y + h > room) y = top - 12 - h >= 12 ? top - 12 - h : Math.max(12, room - h);
  const x = Math.min(innerWidth - w - 12, Math.max(12, spot.left + spot.width / 2 - w / 2));
  Object.assign(box.style, { top: `${y}px`, left: `${x}px` });
}
new ResizeObserver(place).observe($('word-window'));

$('word-window').onpointerdown = (event) => {
  const b = $('word-window').getBoundingClientRect();
  if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) $('word-window').close();
};
$('word-window').onclose = () => {
  held = null;
  range = null;
  lookup++;
  drawMarks();
};

function drawLine() {
  $('line').replaceChildren(...parts.map((part, i) => {
    if (!isWord(part)) return document.createTextNode(part);
    const on = range && i >= range[0] && i <= range[1];
    return el('button', { type: 'button', textContent: part, className: on ? 'on' : '', onclick: () => tapWord(i) });
  }));
  drawMarks();
  if (current?.page?.text) place();
}

function showWord(word, reading, meaning) {
  $('pop-word').textContent = word;
  $('pop-reading').textContent = reading;
  $('pop-meaning').textContent = meaning;
  $('save-word').disabled = $('know-word').disabled = !word;
}
const refresh = () => {
  // The card keeps every meaning. The window shows the few that matter most.
  const [first] = $('meaning').value.trim().split('\n');
  showWord($('word').value.trim(), $('reading').value.trim(), first.split('; ').slice(0, 3).join('; ') || 'Add a meaning under More');
};
for (const id of ['word', 'reading', 'meaning']) $(id).oninput = refresh;

let pieces = null; // the held word, split into its core and what is attached to it

const saidIn = (bubble) => bubble.matches?.[target()]?.english || (current.book.lang === 'en' ? bubble.text : '');
async function tapWord(i) {
  const mine = ++lookup;
  if (!HAS_DICTIONARY.has(lang)) return pick(i, i);
  const bubble = held;
  let matches = [];
  let said = '';
  try {
    // What it was translated from picks the right entry among several.
    const hint = side === 'shown' && lang !== 'en' && bubble.matches?.[target()] ? await glossFor({ word: parts[i], bubble, from: current.book.lang, to: target() }) : null;
    said = hint?.meaning || '';
    const english = side === 'shown' ? bubble.matches?.[target()]?.english || (current.book.lang === 'en' ? bubble.text : '') : '';
    matches = await analyze(lang, parts.join(''), from(i), parts[i], hint?.meaning || '', english);
  } catch (error) {
    console.warn(error); // the card can still be filled in another way
  }
  if (mine !== lookup || held !== bubble) return;
  const own = lookInOwn(lang, parts[i]).map((m) => ({ ...m, length: parts[i].length, seen: parts[i] }));
  // A dialect's own dictionary knows its words better than the standard one does.
  const letter = side === 'shown' && spokenLetter(target());
  let everyday = letter && spoken(letter, parts[i]);
  // Somebody's name is not a word to look up.
  if (side === 'shown' && lang !== 'ar' && /^\p{Lu}/u.test(parts[i])) {
    const people = await app.names(current.book).catch(() => null);
    const word = parts[i].toLowerCase();
    const name = people?.get(word) || people?.get(word.replace(/['’]?s$/, ''));
    if (name) everyday = { word: name, reading: '', meaning: `${name} (a name)`, seen: parts[i], length: parts[i].length, parts: null };
  }
  if (side === 'shown' && lang === 'ar' && saidIn(bubble)) {
    const people = await app.names(current.book).catch(() => null);
    const word = parts[i].replace(/^(?:و|يا)?(?=\p{L}{3})/u, '');
    const spelling = await loadSpelling();
    const name = [...new Set(saidIn(bubble).match(/[A-Za-z][A-Za-z'’]{2,}/g) || [])].map((w) => people?.get(w.toLowerCase().replace(/['’]s$/, '')) || people?.get(w.toLowerCase().replace(/['’]s$/, 's')) || (isKnown(spelling, w) ? '' : w)).filter(Boolean).find((n) => [parts[i], word].includes(inArabic(n, letter === 'E')));
    if (name) everyday = { word: parts[i], reading: '', meaning: `${name[0].toUpperCase()}${name.slice(1).toLowerCase()} (a name)`, seen: parts[i], length: parts[i].length, parts: null };
  }
  matches = (target().includes('-') || everyday) && side === 'shown' ? [...(everyday ? [everyday] : []), ...own, ...matches.filter((m) => !everyday || m.word !== everyday.word)] : [...matches, ...own];
  // A name or a made-up word nobody listed: say which English word it stands for.
  if (!matches.length && side === 'shown' && lang === 'ar') {
    const bones = (w) => w.replace(/^(?:و|يا|ال)(?=\p{L}{3})/u, '').replace(/[اأإآويىجغةه]/g, '');
    const source = (saidIn(bubble).match(/[A-Za-z][A-Za-z'’-]{2,}/g) || []).find((w) => bones(parts[i]).length > 1 && bones(inArabic(w.replace(/['’]s$/, ''))) === bones(parts[i]));
    if (source) matches = [{ word: parts[i], reading: '', meaning: `“${source[0].toUpperCase()}${source.slice(1).toLowerCase()}”, written as it sounds`, seen: parts[i], length: parts[i].length, parts: null }];
  }
  // Not in the dictionary, but the translator knows what it made this word from.
  if (!matches.length && said) {
    const same = said.replace(/[^a-z]/g, '') === parts[i].toLowerCase().replace(/[^a-z]/g, '');
    if (!same || /(.)\1\1|^(ha|he|ho|ga|zz|gr|bz|hm)/i.test(parts[i])) matches = [{ word: parts[i], reading: '', meaning: same ? 'A sound, written the same way' : `“${said}” in the English line`, seen: parts[i], length: parts[i].length, parts: null }];
  }
  matches.length ? choose(i, matches, matches[0]) : pick(i, i);
}

// Re-cuts the line so that the match is one piece, then fills in the card from it.
function choose(i, matches, match) {
  const start = from(i);
  const text = parts.join('');
  if (match.length !== parts[i].length) parts = [...parts.slice(0, i), match.seen, ...splitWords(text.slice(start + match.length), lang)];
  pick(i, i, match);
  $('matches').replaceChildren(...matches.filter((m) => m.meaning).map((m) => {
    const row = el('button', { type: 'button', className: 'match', onclick: () => choose(i, matches, m) },
      el('b', { lang, textContent: m.word }), el('small', { lang, textContent: m.reading === m.word ? '' : m.reading }), el('span', { textContent: m.meaning.split('\n')[0] }));
    row.setAttribute('aria-pressed', m === match);
    return row;
  }));
}

const from = (i) => parts.slice(0, i).join('').length;

function pick(first, last, match) {
  range = [first, last];
  let word = match?.word || parts.slice(first, last + 1).join('').trim();
  // Lettered in capitals, but the word itself is not.
  if (lang === 'en' && (!/[a-z]/.test(sentence) || from(first) === 0) && !/^I('|’|$)/.test(word)) word = word.toLowerCase();
  const known = app.words().find((w) => w.word === word && w.lang === lang);
  $('word').value = word;
  $('reading').value = known?.reading || (match && match.reading !== word ? match.reading : '');
  $('meaning').value = known?.meaning || match?.meaning || '';
  $('save-word').textContent = known ? 'Update card' : 'Add to deck';
  drawKnow(word);
  $('longer').disabled = last >= parts.length - 1;
  $('shorter').disabled = first === last && [...parts[first]].length < 2;
  $('matches').replaceChildren();
  showPieces(match?.parts);
  refresh();
  drawLine();
  if (!$('meaning').value) findMeaning(word);
}

function drawKnow(word) {
  const on = !!word && isMarked(lang, word);
  $('know-word').setAttribute('aria-pressed', on);
  $('know-word').textContent = on ? 'You know this' : 'I know this';
}
$('know-word').onclick = () => {
  const word = $('word').value.trim();
  if (!word) return;
  markKnown(lang, [word], !isMarked(lang, word));
  drawKnow(word);
};

function showPieces(next) {
  pieces = worthShowing(next) ? next : null;
  $('pop-parts').hidden = !pieces;
  $('pop-parts').replaceChildren(...(pieces ? drawParts(pieces, lang) : []));
}

// No dictionary entry: the word it was translated from explains it.
async function findMeaning(word) {
  const mine = ++lookup;
  const to = target();
  const spoken = current.book.lang;
  const bubble = held;
  $('pop-meaning').textContent = 'Looking it up…';
  let card = null;
  try {
    if (side === 'shown' && bubble.matches?.[to]) card = (await glossFor({ word, bubble, from: spoken, to })) || (await glossFor({ word: parts.slice(range[0], range[1] + 1).join(''), bubble, from: spoken, to }));
    else if (side === 'original') {
      const pairs = route(spoken, to);
      if (pairs.length && isReady(pairs)) card = { meaning: (await translate(pairs, [word]))[0].replace(/[.。]$/, '') };
    }
  } catch (error) {
    console.warn(error);
  }
  if (mine === lookup && held === bubble && !$('meaning').value) fill(card);
}

function fill(card) {
  const meaning = card?.meaning || '';
  if (card?.word) $('word').value = card.word;
  if (card?.parts?.length) showPieces(card.parts);
  if (card?.reading) $('reading').value = card.reading;
  $('meaning').value = /^[A-Z][a-z]/.test(meaning) ? meaning[0].toLowerCase() + meaning.slice(1) : meaning;
  refresh();
}

$('line-edit').oninput = () => {
  sentence = $('line-edit').value;
  parts = splitWords(sentence, lang);
  range = null;
  drawLine();
};
$('longer').onclick = () => range && pick(range[0], range[1] + 1);
$('shorter').onclick = () => {
  if (!range) return;
  let [first, last] = range;
  if (first === last) {
    // A single piece is cut in two: its last character becomes its own piece.
    const letters = [...parts[last]];
    parts.splice(last, 1, letters.slice(0, -1).join(''), letters.at(-1));
  } else last--;
  pick(first, last);
};

// A piece of the page around the bubble, for the back of the card.
async function panelPicture(page, b, shown) {
  if (page.text) return null;
  const { source, width, height, done } = await decode(page.blob);
  const w = Math.min(1, Math.max(b.w * 2, 0.45)) * width;
  const h = Math.min(height, Math.max(b.h * height * 1.25, w * 0.6));
  const x = Math.min(width - w, Math.max(0, (b.x + b.w / 2) * width - w / 2));
  const y = Math.min(height - h, Math.max(0, (b.y + b.h / 2) * height - h / 2));
  const canvas = el('canvas', { width: 480, height: Math.round((480 * h) / w) });
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, x, y, w, h, 0, 0, canvas.width, canvas.height);
  done();
  // The card shows the panel the way it was read, translation included.
  const k = canvas.width / w;
  for (const other of shown ? page.bubbles : []) {
    const text = other.translations?.[shown];
    if (text) letter(ctx, calmer(text), languageOf(shown), other, (v) => (v * width - x) * k, (v) => (v * height - y) * k, width * k, height * k);
  }
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
}

function letter(ctx, text, language, b, X, Y, sx, sy) {
  const ink = b.ink || b;
  const tidy = cleaned(null, 0, 0, b); // the page on screen has made it already
  if (tidy) ctx.drawImage(tidy.canvas, X(tidy.x), Y(tidy.y), tidy.w * sx, tidy.h * sy);
  else {
    ctx.fillStyle = b.dark ? '#000' : '#fff';
    ctx.fillRect(X(ink.x) - 3, Y(ink.y) - 3, ink.w * sx + 6, ink.h * sy + 6);
  }
  ctx.fillStyle = b.dark ? '#fff' : '#11141a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = language === 'ar' ? 'rtl' : 'ltr';
  const w = b.w * sx * 0.84;
  const h = b.h * sy * 0.8;
  const words = splitWords(text, language);
  let lines = [];
  let size = 34;
  for (; size > 7; size -= 1) {
    ctx.font = fontOf(language, size);
    lines = [''];
    for (const word of words) {
      if (lines.at(-1) && isWord(word) && ctx.measureText(lines.at(-1) + word).width > w) lines.push(word);
      else lines[lines.length - 1] += word;
    }
    if (lines.length * size * 1.2 <= h && lines.every((line) => ctx.measureText(line.trim()).width <= w)) break;
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.28;
  ctx.strokeStyle = tidy?.paper || (b.dark ? '#000' : '#fff');
  for (const way of ['strokeText', 'fillText']) lines.forEach((line, i) => ctx[way](line.trim(), X(b.x + b.w / 2), Y(b.y + b.h / 2) + (i - (lines.length - 1) / 2) * size * 1.2));
}

$('word-form').onsubmit = async (event) => {
  event.preventDefault();
  const word = $('word').value.trim();
  if (!word || !held) return;
  const { book } = current;
  const { index, page } = book.text ? current : sheetWith(held);
  const known = app.words().find((w) => w.word === word && w.lang === lang);
  const entry = {
    id: newId(), added: Date.now(), title: book.title, page: index + 1, ...known,
    word, lang, reading: $('reading').value.trim(), meaning: $('meaning').value.trim(), sentence: parts.join(''),
    parts: pieces,
    seen: range ? parts.slice(range[0], range[1] + 1).join('') : '', translation: $('line-translation').textContent,
  };
  const bubble = held;
  const shownText = translated ? target() : null;
  $('word-window').close();
  say(known ? `Updated “${word}”` : `Added “${word}” to your deck`);
  if (!known) $('status').insertAdjacentHTML('afterbegin', DOODLES.got);
  entry.image = (await panelPicture(page, bubble, shownText).catch(() => null)) || entry.image;
  const news = await app.addWord(entry);
  if (news && current?.book === book) say(news);
};
