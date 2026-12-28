// The page of one title: what it is, its chapters, who is in it and what is like it.
// It opens at once from what Discover knows, and looks for a copy in the reader's sources meanwhile.
import { move, lately } from './motion.js';
import { $, el, ask } from './ui.js';
import { decode, showBlob } from './picture.js';
import { download, saveButton } from './save-queue.js';
import { connected, open, plainly, shutIn } from './sources.js';
import { relay } from './relay.js';
import { details, find, byId } from './catalog.js';
import { findCopies } from './finder.js';
import { shelfOf, change, mark, markOf, numberOf, forgetTitle, inOrder, plainOf, unreadIn } from './shelves.js';
import { linked, sameTitle, plainTitle, SITES, STATES } from './lists.js';
import { LANGUAGES, readPage } from './ocr.js';
import { languageOf, nameOf } from './dialects.js';
import { target } from './target.js';
import { levelFrom } from './level.js';
import { DOODLES, blank } from './doodles.js';
import { LOGOS } from './logos.js';
import { openFar } from './far.js';
import { animeOf } from './adaptation.js';
import { canTranslate, isReady, prepare, route, translateBubbles } from './translate.js';

const SCALES = {
  ja: ['N5', 'N4', 'N3', 'N2', 'N1'],
  ko: ['TOPIK 1', 'TOPIK 2', 'TOPIK 3', 'TOPIK 4', 'TOPIK 5'],
  zh: ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5'],
};
const EUROPEAN = ['A1', 'A2', 'B1', 'B2', 'C1'];
const NAMES = ['Beginner', 'Elementary', 'Intermediate', 'Upper intermediate', 'Advanced'];
export const levelName = (step) => (SCALES[languageOf(target())] || EUROPEAN)[step];

const ICONS = {
  down: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>', done: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', sort: '<path d="M8 4v16M4 16l4 4 4-4M16 20V4M12 8l4-4 4 4"/>',
  far: '<path d="M5 20V6h4v14M9 20V9h4v11M14.500 9.500l3.500-1 3 11-3.500 1z"/>', pick: '<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>', more: '<path d="M6 9l6 6 6-6"/>', swap: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

let hooks = {};
let now = null; // { work, extra, copies, failed, copy, tab, oldest, picked, finding, busy, sampling }
const behind = []; // pages under this one, for the way back

export const setUpTitle = (given) => { hooks = given; };
export const titleOpen = () => !!now;

/* ---------- Pictures ---------- */

export function face(work) {
  const box = el('span', { className: 'cover bare', textContent: work.title });
  const put = (img) => { box.textContent = ''; box.classList.remove('bare'); box.prepend(img); };
  const step = shelfOf(work)?.level;
  const waiting = shelfOf(work)?.added ? unreadIn(shelfOf(work)) : 0;
  const badge = () => { if (waiting) box.append(el('span', { className: 'unread', textContent: waiting > 999 ? '999+' : waiting, ariaLabel: `${waiting} unread` })); if (step !== undefined && step !== null) box.append(el('span', { className: 'level', textContent: levelName(step) })); };
  if (work.art) { box.classList.remove('bare'); box.innerHTML = work.art; }
  else if (work.cover && !(shutIn() && /^https?:/.test(work.cover))) {
    const img = el('img', { alt: '', loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer' });
    img.onerror = () => { img.remove(); box.classList.add('bare'); box.prepend(work.title); };
    img.src = work.cover;
    if (work.color) box.style.background = work.color;
    put(img);
  }
  badge();
  return box;
}
export function workTile(work, small) {
  return el('button', { className: 'book', onclick: () => openWork(work) }, face(work), el('b', { textContent: work.title }), el('small', { textContent: small ?? [work.kind, work.status].filter(Boolean).join(' · ') }));
}

/* ---------- Opening and leaving ---------- */

export function openWork(work, copy = null) {
  if (now) behind.push({ ...now, top: $('t-scroll').scrollTop, picked: null });
  start({ work, extra: null, copies: copy ? [copy] : [], failed: [], copy, tab: 'overview', oldest: shelfOf(work)?.oldest || false, picked: null, finding: false, top: 0 });
  history.pushState({ title: work.key }, '');
}
let opener = null; // the cover this title was opened from
function start(page, back = false) {
  now = page;
  const mine = now;
  if (!back && $('title-page').hidden) opener = lately();
  move(back ? 'back' : 'push', () => { if (now === mine) show(); }, { from: () => (back ? null : lately()), to: () => $('t-cover') });
  if (!mine.extra) enrich(mine);
  if (mine.copy?.chapters) return;
  mine.copy ? load(mine, mine.copy) : look(mine);
}
function show() {
  $('title-page').hidden = false;
  $('app').inert = true;
  drawHead();
  drawTabs();
  $('t-scroll').scrollTop = now.top || 0;
  topBar();
}
function leave() {
  const last = behind.pop();
  if (last) return start(last, true);
  now = null;
  move('back', () => {
    if (now) return;
    $('title-page').hidden = true;
    $('app').inert = false;
    hooks.closed?.();
  }, { from: () => $('t-cover'), to: () => opener });
}
addEventListener('popstate', () => {
  if (!now) return;
  // The way back out of a chapter is its own button, so the page under it stays.
  if (!$('reader').hidden) { history.pushState({ title: now.work.key }, ''); $('close-reader').click(); return; }
  leave();
});
$('t-back').onclick = () => history.back();
addEventListener('keydown', (event) => { if (event.key === 'Escape' && now && $('reader').hidden && !document.querySelector('dialog[open]')) history.back(); });

/** After a chapter was read or saved. */
export function refreshTitle() {
  if (!now) return;
  $('app').inert = true;
  drawHead();
  drawBody();
}

/** A title from one of the reader's own places. */
export function openOwn(source, title) {
  const work = { key: `own:${source.id}|${title.id}`, title: title.title, names: [title.title], kind: '', lang: title.lang || '', status: '', chapters: title.count || 0, genres: title.genres || [], cover: '', author: title.author || '' };
  openWork(work, { source, title });
  const mine = now;
  title.cover?.().then(small).then((cover) => { mine.work.cover ||= cover; if (now === mine) drawHead(); }).catch(() => {});
}
async function small(blob) {
  const { source, width, height, done } = await decode(blob);
  const canvas = el('canvas', { width: 300, height: Math.round((height * 300) / width) });
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  done();
  return canvas.toDataURL('image/jpeg', 0.82);
}
/** A title from a reading list on another site. */
export async function openListed(entry) {
  const own = { key: `list:${entry.site}:${entry.id || entry.title}`, title: entry.title, names: [entry.title, ...entry.other], kind: '', status: '', chapters: entry.total || 0, genres: [], cover: entry.cover || '' };
  const found = await (entry.site === 'AniList' && entry.id ? byId(entry.id) : find(own.names)).catch(() => null);
  openWork(found || own);
}

/* ---------- Filling it in ---------- */

async function enrich(mine) {
  try {
    if (!mine.work.id && !mine.work.art && !shutIn()) {
      const found = await find(mine.work.names);
      if (found) mine.work = { ...found, cover: mine.work.cover || found.cover, key: mine.work.key, names: [...new Set([...mine.work.names, ...found.names])], author: mine.work.author, genres: found.genres.length ? found.genres : mine.work.genres };
    }
    mine.extra = mine.work.id ? await details(mine.work.id) : {};
  } catch (error) {
    console.warn(error);
    mine.extra = {};
  }
  if (now !== mine) return;
  drawHead();
  drawTabs();
  mine.anime = await animeOf(mine.work).catch((error) => { console.warn(error); return null; });
  if (mine.anime && now === mine && mine.tab === 'overview') drawBody();
}

async function look(mine, again = false) {
  if (mine.work.art || !connected().length) return;
  mine.finding = true;
  drawHead();
  const { copies, failed } = await findCopies(mine.work, (done, all) => { mine.step = all > 1 ? `Searching ${done}/${all}` : 'Searching'; if (now === mine) drawButton(); }, again);
  mine.finding = false;
  Object.assign(mine, { copies, failed });
  const wanted = shelfOf(mine.work)?.source;
  mine.copy = copies.find((c) => c.source.id === wanted) || copies[0] || null;
  if (now !== mine) return;
  drawHead();
  drawBody();
  seen(mine);
  guess(mine);
}
async function load(mine, copy) {
  mine.finding = true;
  drawHead();
  try {
    copy.chapters = await open(copy.source).chapters(copy.title);
  } catch (error) {
    console.warn(error);
    copy.chapters = [];
    mine.failed = [{ source: copy.source, error: plainly(error) }];
  }
  mine.finding = false;
  if (now !== mine) return;
  drawHead();
  drawBody();
  seen(mine);
  guess(mine);
}

const marksIn = (copy) => inOrder(copy).filter((c) => !c.open).map(markOf);
const fromOf = (copy) => ({ source: copy.source.id, title: { ...plainOf(copy.title), rtl: copy.title.rtl ?? (now?.work.lang === 'ja' ? true : now?.work.lang ? false : undefined) } });
/** Someone is looking at the chapters now, so none of them is news any more. */
function seen(mine) {
  if (shelfOf(mine.work)?.added && mine.copy?.chapters?.length) change(mine.work, { marks: marksIn(mine.copy), fresh: [], from: fromOf(mine.copy) });
}
const isRead = (chapter) => !!shelfOf(now.work)?.read?.[markOf(chapter)];
function nextUp() {
  const list = inOrder(now.copy).filter((c) => !c.open);
  const place = shelfOf(now.work)?.place;
  const at = list.findIndex((c) => markOf(c) === place);
  if (at >= 0 && !isRead(list[at])) return { chapter: list[at], going: true };
  const last = Math.max(at, list.findLastIndex(isRead));
  if (last >= 0 && list[last + 1]) return { chapter: list[last + 1], going: true };
  const missed = list.find((c) => !isRead(c));
  return { chapter: missed || list[0], over: !missed && list.length > 0 };
}

/* ---------- The level, worked out from a few pages ---------- */

const langOf = (copy) => copy.title.lang || copy.source.lang || now?.work.lang || '';
async function guess(mine) {
  const { copy } = mine;
  if (mine.sampling || !copy || shelfOf(mine.work)?.level !== undefined || !copy.chapters?.length || copy.chapters[0].open || navigator.connection?.saveData) return;
  const lang = copy.chapters[0].lang || langOf(copy);
  if (!LANGUAGES[lang]?.data) return;
  mine.sampling = true;
  drawFacts();
  const here = () => now === mine && mine.copy === copy && $('reader').hidden && !mine.busy;
  try {
    await new Promise((resolve) => { setTimeout(resolve, 1200); });
    if (!here()) return;
    const texts = [];
    let level = null;
    let looked = 0;
    // A short first chapter says too little, so the next ones help. Ten pages at most.
    for (const chapter of inOrder(copy).slice(0, 4)) {
      const saved = hooks.pagesOf(copy.source, chapter);
      const pages = saved ? null : await open(copy.source).pages(chapter);
      if (pages && !Array.isArray(pages)) return; // a whole file: worked out once it has been read
      const count = saved?.pages ?? pages.length;
      // The first pages are covers and credits.
      for (let i = Math.min(3, Math.max(0, count - 3)); i < count && looked < 10 && here(); i++, looked++) {
        const blob = saved ? await hooks.pageOf(saved, i) : await pages[i]();
        const picture = await decode(blob);
        try { texts.push(...(await readPage(picture.source, lang, copy.title.rtl ?? lang === 'ja', () => {})).map((b) => b.text)); } finally { picture.done(); }
        level = await levelFrom(texts, lang);
        if (level && texts.length > 14) break;
      }
      if (!here() || looked >= 10 || (level && texts.length > 14)) break;
    }
    if (level) await change(mine.work, { level: level.level });
  } catch (error) { console.warn('Level', error); } finally {
    mine.sampling = false;
    if (now === mine) drawFacts();
  }
}

/* ---------- Drawing ---------- */

function drawHead() {
  const { work, extra } = now;
  $('t-backdrop').style.backgroundImage = work.cover && !shutIn() ? `url("${work.cover.replace(/["\\\n]/g, '')}")` : '';
  $('t-backdrop').style.backgroundColor = work.color || '';
  $('t-cover').replaceChildren(face(work));
  for (const b of $('t-cover').querySelectorAll('.level,.unread')) b.remove();
  $('t-genres').textContent = work.genres.slice(0, 3).join(' · ');
  $('t-name').textContent = $('t-bar-name').textContent = work.title;
  $('t-author').textContent = extra?.author || work.author || '';
  const { copy } = now;
  $('t-source').hidden = !copy;
  if (copy) {
    $('t-source-name').textContent = copy.source.name;
    $('t-source-mark').textContent = copy.source.name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase();
  }
  drawFacts();
  drawButton();
  const kept = !!shelfOf(work)?.added;
  $('t-add').innerHTML = kept ? `${icon('done')}<span>Added</span>` : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Add</span>';
  $('t-add').setAttribute('aria-pressed', kept);
  $('t-add').hidden = !!work.art;
}
function drawFacts() {
  const { work, copy, sampling, finding } = now;
  const level = shelfOf(work)?.level;
  const fact = (value, name, title) => { const f = el('div', {}, el('b', { textContent: value }), el('small', { textContent: name })); if (title) f.title = title; return f; };
  const count = copy?.chapters?.length || work.chapters;
  $('t-facts').replaceChildren(...[
    (count || finding) && fact(count || '…', count === 1 ? 'Chapter' : 'Chapters'),
    work.status && fact(work.status, 'Status'),
    level !== undefined ? fact(levelName(level), 'Level', `${NAMES[level]}. Worked out from the words in it`) : sampling && fact('…', 'Level', 'Reading a few pages to work it out'),
  ].filter(Boolean));
}
/** A website may not read other websites unless they allow it, and most do not. The PC version can. */
const blocked = () => !relay() && !shutIn() && !now.copy && !now.finding && now.failed.length > 0 && now.failed.length >= connected().length / 2;
const WHY = 'Most sources can’t be read from a website. They work in Hakoon on your PC, or on this phone with the code it shows. Here, add chapters as files.';
function drawButton() {
  $('t-why').hidden = !blocked();
  $('t-why').replaceChildren(WHY, ' ', el('button', { type: 'button', textContent: 'Search again', onclick: () => look(now, true) }));
  const { work, copy, finding, busy } = now;
  const button = $('t-read');
  const set = (text, on, go, mark = '') => { button.innerHTML = mark; button.append(el('span', { textContent: text })); button.disabled = !on; button.onclick = go; button.classList.toggle('go', on); };
  const book = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7c-2-2-5-2.500-8-2v13c3-.5 6 0 8 2 2-2 5-2.500 8-2V5c-3-.5-6 0-8 2zM12 7v13"/></svg>';
  if (busy) return set(busy, false, null, '<i class="spin"></i>');
  if (finding) return set(copy ? 'Getting the chapters' : now.step || 'Searching', false, null, '<i class="spin"></i>');
  if (work.art) return set('Add my own', true, () => { history.back(); hooks.add(); });
  if (!connected().length) return set('Add a source to read', true, () => { hooks.add(); });
  if (blocked()) return set('Add a file', true, () => { history.back(); hooks.add(); });
  if (!copy?.chapters?.length) return set('Search again', true, () => (copy ? load(now, copy) : look(now, true)));
  const { chapter, going, over } = nextUp();
  if (!chapter) return set('Open a folder below', false, null);
  const n = numberOf(chapter);
  set(going ? `Continue${n !== null ? `, ch. ${n}` : ''}` : over ? 'Read again' : 'Start reading', true, () => read(chapter), book);
}

const tabsOf = () => [['overview', 'Overview'], ['chapters', 'Chapters'], now.extra?.characters?.length && ['characters', 'Characters'], now.extra?.similar?.length && ['similar', 'Similar']].filter(Boolean);
function drawTabs() {
  const list = tabsOf();
  if (!list.some(([id]) => id === now.tab)) now.tab = 'overview';
  $('t-tabs').replaceChildren(...list.map(([id, name]) => {
    const b = el('button', { textContent: name, role: 'tab', onclick: () => { now.tab = id; now.picked = null; drawTabs(); const top = $('t-tabs').offsetTop - $('t-bar').offsetHeight; if ($('t-scroll').scrollTop > top) $('t-scroll').scrollTop = top; } });
    b.setAttribute('aria-selected', id === now.tab);
    return b;
  }));
  drawBody();
}
function drawBody() {
  if (!now) return;
  $('t-body').replaceChildren(...{ overview, chapters: chaptersPanel, characters, similar }[now.tab]());
  drawPickBar();
}

function overview() {
  const { work, extra, copy } = now;
  const out = [];
  if (work.art) out.push(el('p', { className: 'note', textContent: 'This is a sample title, so there is nothing to read yet. Connect your library or add a link to fill this page.' }));
  if (extra?.about) {
    const text = el('p', { className: 'about', textContent: now.about || extra.about, dir: 'auto', lang: now.about ? languageOf(target()) : 'en' });
    const more = el('button', { className: 'plain more', innerHTML: `<span>Read more</span>${icon('more')}`, onclick: () => { const on = text.classList.toggle('all'); more.firstChild.textContent = on ? 'Read less' : 'Read more'; more.classList.toggle('on', on); } });
    more.hidden = extra.about.length < 220;
    const head = el('div', { className: 'shelf-head' }, el('h2', { textContent: 'Synopsis' }));
    if (canTranslate(route('en', target()))) head.append(el('button', { className: 'plain', textContent: now.about ? 'Original' : now.wording || `In ${nameOf(target())}`, disabled: !!now.wording, onclick: () => turnAbout(now) }));
    out.push(el('section', {}, head, text, more));
  } else if (!extra) out.push(el('section', { className: 'waiting' }, el('h2', { textContent: 'Synopsis' }), el('i'), el('i'), el('i')));
  if (now.anime) out.push(fromAnime(now.anime));
  const tags = [work.kind, work.year, work.score && `${work.score}% on AniList`, ...work.genres.slice(3)].filter(Boolean);
  if (tags.length) out.push(el('div', { className: 'tags' }, ...tags.map((textContent) => el('span', { textContent }))));
  const met = new Set([plainTitle(work.title)]);
  const others = [work.native, ...work.names].filter((n) => { const p = n && plainTitle(n); if (!p || met.has(p)) return false; met.add(p); return true; });
  if (others.length) out.push(el('p', { className: 'note', textContent: `Also known as ${others.slice(0, 3).join(', ')}` }));
  if (copy && copy.source.kind !== 'extension' && copy.source.license) out.push(el('p', { className: 'note', textContent: `License: ${copy.source.license}` }));
  out.push(...ownNotes(work));
  if (!work.art) out.push(tracking());
  out.push(...chaptersPanel(6));
  return out;
}

/** The score, dates and notes somebody keeps on their own list. */
function ownNotes(work) {
  const all = Object.values(shelfOf(work)?.mine || {});
  if (!all.length) return [];
  const mine = Object.assign({}, ...all);
  const day = (d) => (d.length === 10 ? new Date(`${d}T12:00`).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' }) : d.slice(0, 4));
  const facts = [mine.score && ['Your score', `${mine.score} of 10`], mine.started && ['Started', day(mine.started)], mine.finished && ['Finished', day(mine.finished)], mine.volumes && ['Volumes read', mine.volumes], mine.again && ['Read again', mine.again === 1 ? 'Once' : `${mine.again} times`], mine.tags && ['Tags', mine.tags]].filter(Boolean);
  return [el('section', { className: 'own' }, el('h2', { textContent: 'From your list' }), el('dl', {}, ...facts.map(([name, value]) => el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: value })))), mine.notes ? el('p', { className: 'about all', textContent: mine.notes, dir: 'auto' }) : '')];
}

/** The synopsis in the language being learned, and back again. */
async function turnAbout(mine) {
  if (mine.about) { mine.about = ''; return drawBody(); }
  mine.wording = 'Translating…';
  drawBody();
  try {
    const to = target();
    const pairs = route('en', to);
    if (!isReady(pairs)) await prepare(pairs, (mb, total) => { mine.wording = `${mb} of ${total} MB`; if (now === mine && mine.tab === 'overview') drawBody(); });
    const lines = mine.extra.about.split(/\n+/).filter((l) => l.trim());
    const said = lines.map((l) => [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(l)].map((s) => s.segment.trim()).filter(Boolean));
    const done = (await translateBubbles(pairs, said.flat(), to, null)).map((x) => x.text);
    mine.about = said.map((s) => done.splice(0, s.length).join(' ')).join('\n');
  } catch (error) { console.warn(error); say('The synopsis could not be translated. Check your connection and try again.'); }
  mine.wording = '';
  if (now === mine) drawBody();
}

/** Where each season of the anime stops, and a way to go on from there. */
function fromAnime({ stops, page }) {
  const list = inOrder(now.copy).filter((c) => !c.open);
  const rows = stops.map(({ name, chapter }) => {
    const at = list.findLastIndex((c) => { const n = numberOf(c); return n !== null && n <= chapter; });
    const next = at >= 0 && list[at + 1];
    const text = [el('span', {}, `${name} ends at chapter ${chapter}`, el('small', { textContent: next ? `Go on with ${next.title}` : list.length ? 'Nothing after it here yet' : '' }))];
    if (!next) return el('div', { className: 'set' }, ...text);
    return el('button', { className: 'set', onclick: async () => {
      if (!(await ask(`Start at ${next.title}? The ${at + 1} before it are marked read.`, 'Start there', 'Not now'))) return;
      const { work } = now;
      await mark(work, list.slice(0, at + 1), true);
      hooks.marked?.(work);
      read(next);
    } }, ...text, el('i', { innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>' }));
  });
  const from = el('p', { className: 'note' }, 'From ', el('a', { href: /^https:\/\/www\.mangaupdates\.com\//.test(page || '') ? page : 'https://www.mangaupdates.com/', target: '_blank', rel: 'noopener', textContent: 'MangaUpdates' }));
  return el('section', {}, el('h2', { textContent: 'After the anime' }), el('div', { className: 'rows' }, ...rows), from);
}
async function setFar() {
  const { work, copy } = now;
  const list = inOrder(copy).filter((c) => !c.open);
  const names = linked().filter((l) => l.auth).map((l) => SITES[l.kind].name);
  openFar({ list, read: shelfOf(work)?.read || {}, latest: names.length ? `${names.join(' and ')} move${names.length === 1 ? 's' : ''} up with you, and never back.` : '', save: async (count) => {
    await mark(work, list.slice(count), false);
    await mark(work, list.slice(0, count), true);
    await change(work, { added: shelfOf(work)?.added || Date.now(), place: '', from: fromOf(copy), marks: marksIn(copy) });
    if (now?.work === work) { drawHead(); drawBody(); }
    say(await hooks.marked?.(work) || (count ? `${count} read` : 'All unread'));
  } });
}

function tracking() {
  const { work } = now;
  const entry = { title: work.title, other: work.names };
  const rows = Object.entries(SITES).map(([kind, info]) => {
    const list = linked().find((l) => l.kind === kind);
    const mine = list?.entries.find((e) => (kind === 'anilist' && String(e.id) === String(work.id)) || sameTitle(e, work.title) || e.other.some((o) => sameTitle(entry, o)));
    const says = mine ? (mine.progress ? `Chapter ${mine.progress}${mine.total ? ` of ${mine.total}` : ''}` : STATES[mine.state]) : list ? 'Updates as you read' : 'Connect';
    return { kind, info, mine, row: el('button', { className: 'set', onclick: () => (list ? hooks.tracking() : hooks.track(kind)) }, badge(info), el('span', { textContent: info.name }), el('small', { textContent: says })) };
  });
  const on = rows.find((r) => r.mine);
  const box = el('details', { className: 'track', open: now.tracking || false }, el('summary', {}, el('span', { className: 'marks' }, ...rows.slice(0, 3).map((r) => badge(r.info))), el('b', { textContent: on ? `${on.info.name}: ${on.row.lastChild.textContent.toLowerCase()}` : linked().length ? 'Updates as you read' : 'Add tracking' }), el('i', { innerHTML: icon('more') })), ...rows.map((r) => r.row));
  box.ontoggle = () => { if (now) now.tracking = box.open; };
  return el('section', {}, el('h2', { textContent: 'Tracking' }), box);
}
function badge({ logo, letters, color, ground }) {
  const m = el('span', { className: 'mark', ariaHidden: 'true' });
  if (logo) { m.innerHTML = LOGOS[logo]; m.style.color = color; if (ground) m.style.background = ground; } else m.textContent = letters;
  return m;
}

function chaptersPanel(limit = 0) {
  const { work, copy, finding, failed, picked } = now;
  if (work.art) return [];
  if (finding || !copy?.chapters?.length) {
    const none = finding ? blank('reading', copy ? 'Getting the chapters…' : 'Looking in your sources…') : !connected().length ? blank('empty', 'Add a source or your own library to read this here.')
      : blank('empty', blocked() ? WHY : failed.length && !copy ? `Not found. ${failed.length} of your sources didn’t answer.` : copy ? failed[0]?.error || 'There is nothing to read in here.' : 'Not in your sources.');
    const more = [];
    if (!finding && failed.length) more.push(el('details', { className: 'failed' }, el('summary', { textContent: 'What went wrong' }), ...failed.slice(0, 40).map((f) => el('p', { className: 'note', textContent: `${f.source.name}: ${f.error}` }))));
    return [el('section', {}, none, ...more)];
  }
  const order = inOrder(copy);
  const shown = now.oldest ? order : [...order].reverse();
  const tool = (name, label, onclick, on) => { const b = el('button', { className: 'round small', innerHTML: icon(name), onclick }); b.setAttribute('aria-label', label); b.title = label; if (on !== undefined) b.setAttribute('aria-pressed', on); return b; };
  const head = el('div', { className: 'c-head' }, el('p', {}, el('b', { textContent: order.length }), ` ${order.length === 1 ? 'chapter' : 'chapters'}`),
    tool('far', 'How far have you read?', setFar),
    tool('pick', picked ? 'Stop selecting' : 'Select chapters', () => { now.picked = picked ? null : new Set(); if (now.tab !== 'chapters') { now.tab = 'chapters'; const keep = now.picked; drawTabs(); now.picked = keep; } drawBody(); }, !!picked),
    tool('sort', now.oldest ? 'Oldest first. Show newest first' : 'Newest first. Show oldest first', () => { now.oldest = !now.oldest; if (shelfOf(work)) change(work, { oldest: now.oldest }); drawBody(); }));
  const list = el('ul', { className: 'chapters' }, ...(limit ? shown.slice(0, limit) : shown).map(chapterRow));
  const all = limit && shown.length > limit ? [el('button', { className: 'wide', textContent: `See all ${shown.length} chapters`, onclick: () => { now.tab = 'chapters'; drawTabs(); } })] : [];
  return [el('section', {}, head, list, ...all)];
}
function chapterRow(chapter) {
  const { copy, picked } = now;
  const have = hooks.has(copy.source, chapter);
  const seen = isRead(chapter);
  const name = el('button', { className: 'c-name', onclick: () => {
    if (chapter.open) return openOwn(copy.source, chapter.open);
    if (!picked) return read(chapter);
    picked.has(chapter) ? picked.delete(chapter) : picked.add(chapter);
    name.setAttribute('aria-pressed', picked.has(chapter));
    drawPickBar();
  } }, el('span', { textContent: chapter.title }), el('small', { textContent: chapter.open ? 'Open' : [seen && 'Read', have && 'On this device', !have && chapter.pages && `${chapter.pages} pages`].filter(Boolean).join(' · ') }));
  if (picked) name.setAttribute('aria-pressed', picked.has(chapter));
  const row = el('li', { className: seen ? 'seen' : '' }, name);
  if (!chapter.open && !picked) {
    const mine = now;
    const save = saveButton({ ...savingOf(chapter), have, done: (problem) => {
      if (now !== mine) return;
      say(problem || `${chapter.title} is on this device`, !!problem);
      if (!problem && row.isConnected) row.replaceWith(chapterRow(chapter));
      if (!problem) drawHead();
    } });
    row.append(...[have && hooks.lexis?.(copy.source, chapter)].filter(Boolean), save);
  }
  return row;
}

function characters() {
  return [el('div', { className: 'people' }, ...now.extra.characters.map((c) => {
    const pic = el('span', { className: 'cover bare', textContent: c.image ? '' : c.name[0] });
    if (c.image) { pic.classList.remove('bare'); const img = el('img', { alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', src: c.image }); img.onerror = () => { img.remove(); pic.classList.add('bare'); pic.textContent = c.name[0]; }; pic.append(img); }
    return el('div', { className: 'book' }, pic, el('b', { textContent: c.name }), el('small', { textContent: [c.role, c.native].filter(Boolean).join(' · ') }));
  }))];
}
const similar = () => [el('div', { className: 'grid' }, ...now.extra.similar.map((w) => workTile(w)))];

/* ---------- Doing things ---------- */

let quiet = 0;
function say(text, stay = false) {
  clearTimeout(quiet);
  if (text) $('t-say').textContent = text;
  $('t-say').hidden = !text;
  if (text && !stay) quiet = setTimeout(() => { $('t-say').hidden = true; }, 3600);
}
const why = (error) => (error?.name === 'QuotaExceededError' ? 'This device is out of storage for the app.' : plainly(error));

async function read(chapter) {
  if (!now || now.busy) return;
  const mine = now;
  const { copy, work } = mine;
  mine.busy = 'Opening…';
  drawButton();
  try {
    await hooks.read({ source: copy.source, title: { ...copy.title, title: work.title, rtl: copy.title.rtl ?? (work.lang === 'ja' ? true : work.lang ? false : undefined) }, chapter, work: work.key }, (text) => { mine.busy = text; if (now === mine) drawButton(); });
    await change(work, { place: markOf(chapter), state: 'reading', last: Date.now(), source: copy.source.id, from: fromOf(copy), marks: marksIn(copy), added: shelfOf(work)?.added || Date.now() });
  } catch (error) {
    console.warn(error);
    if (now === mine) say(why(error), true);
  } finally {
    mine.busy = '';
    if (now === mine) { drawHead(); drawBody(); }
  }
}

/** What downloading one chapter of the title on show takes. */
function savingOf(chapter, lead = () => '') {
  const mine = now;
  const { copy, work } = mine;
  const tell = (text) => { if (now === mine) say(`${lead()}${text}`, true); };
  return { key: `${copy.source.id}|${chapter.id}`, name: chapter.title, tell, run: async (news) => {
    news(`Getting ${chapter.title}…`);
    await hooks.save({ source: copy.source, title: { ...copy.title, title: work.title, rtl: copy.title.rtl ?? (work.lang === 'ja' ? true : work.lang ? false : undefined) }, chapter, work: work.key }, news);
    await change(work, { added: shelfOf(work)?.added || Date.now(), source: copy.source.id, from: fromOf(copy), marks: marksIn(copy) });
  } };
}
async function saveAll(chapters) {
  const mine = now;
  mine.picked = null;
  drawBody();
  let done = 0;
  let problem = '';
  await Promise.all(chapters.map(async (chapter) => {
    const went = await download(savingOf(chapter, () => (chapters.length > 1 ? `Chapter ${done + 1} of ${chapters.length}. ` : '')));
    if (!went) done++; else if (went !== 'left') problem ||= went;
  }));
  if (now !== mine) return;
  say(problem ? (done ? `${done} saved. ${problem}` : problem) : done === 1 ? `${chapters[0].title} is on this device` : `${done} chapters are on this device`, !!problem);
  drawHead();
  drawBody();
}

function drawPickBar() {
  const { picked, copy, work } = now;
  $('t-pick').hidden = !picked;
  if (!picked) return;
  const list = inOrder(copy).filter((c) => !c.open);
  const chosen = list.filter((c) => picked.has(c));
  const allRead = chosen.length > 0 && chosen.every(isRead);
  const act = (textContent, onclick, on = true, className = '') => el('button', { textContent, onclick, disabled: !on, className });
  $('t-pick').replaceChildren(
    act(chosen.length === list.length ? 'None' : 'All', () => { now.picked = new Set(chosen.length === list.length ? [] : list); drawBody(); }),
    act(allRead ? 'Mark unread' : 'Mark read', async () => { await mark(work, chosen, !allRead); if (!allRead) hooks.marked?.(work); now.picked = null; drawHead(); drawBody(); }, chosen.length > 0),
    act(chosen.length ? `Download ${chosen.length}` : 'Download', () => saveAll(chosen.filter((c) => !hooks.has(copy.source, c))), chosen.some((c) => !hooks.has(copy.source, c)), 'go'),
  );
}

$('t-add').onclick = async () => {
  const { work } = now;
  if (shelfOf(work)?.added) { await forgetTitle(work); say('Taken off your titles. Downloads stay in your library.'); } else { await change(work, { added: Date.now(), ...(now.copy && { source: now.copy.source.id, from: fromOf(now.copy), marks: marksIn(now.copy) }) }); say('Added to your titles on Home'); }
  drawHead();
};

$('t-source').onclick = async () => {
  const mine = now;
  const draw = (note) => {
    $('copies-note').textContent = note;
    $('copies-list').replaceChildren(...mine.copies.map((copy) => {
      const b = el('button', { className: 'row', onclick: async () => {
        $('copies-sheet').close();
        mine.copy = copy;
        if (shelfOf(mine.work)) await change(mine.work, { source: copy.source.id, from: fromOf(copy), marks: marksIn(copy) });
        drawHead();
        drawBody();
      } }, copy.source.name, el('small', { textContent: `${copy.chapters?.length || 0} chapters${LANGUAGES[langOf(copy)] ? ` · ${LANGUAGES[langOf(copy)].name}` : ''}` }));
      b.setAttribute('aria-pressed', copy === mine.copy);
      return b;
    }));
  };
  draw('Looking in your other sources…');
  $('copies-sheet').showModal();
  const { copies, failed } = await findCopies(mine.work, (done, all) => { $('copies-note').textContent = `Looking in your sources, ${done} of ${all}`; });
  const same = copies.findIndex((c) => c.source.id === mine.copy?.source.id && c.title.id === mine.copy.title.id);
  mine.copies = [...(same < 0 && mine.copy ? [mine.copy] : []), ...copies.map((c, i) => (i === same ? mine.copy : c))];
  if (now === mine) draw([mine.copies.length > 1 ? 'Your place is kept when you change.' : 'No other source has it.', failed.length && `${failed.length} didn’t answer.`].filter(Boolean).join(' '));
};

/** The bar at the top fills in once the name has scrolled away. */
function topBar() {
  const past = $('t-scroll').scrollTop > $('t-name').getBoundingClientRect().height + 150;
  $('t-bar').classList.toggle('full', past);
}
$('t-scroll').addEventListener('scroll', topBar, { passive: true });
