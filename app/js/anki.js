// The reader's own Anki. Two ways in:
//   computer: AnkiConnect, an add-on that answers on the computer Anki runs on. Cards go in, and study answers go back.
//   phone:    AnkiMobile's links, which can add a card and open a deck, but tell us nothing back.
import { reach } from './relay.js';
import { put } from './db.js';
import { remember, recall } from './ui.js';
import { FIELDS, design, fieldsOf, sidesOf, templatesOf, cssOf } from './cards.js';
import { shutIn } from './sources.js';

const problem = (message) => Object.assign(new Error(message), { plain: true });
/** The app's own note type. Any other in Anki can be used instead, with its fields matched up. */
/** The app was called YallaManga before. Anki knows cards by their note type, so whoever sent some then keeps that name in Anki. */
export const MODEL = /YallaManga/.test(recall('anki') || '') ? 'YallaManga' : 'Hakoon';
const ORDER = [...Object.values(FIELDS).map((f) => f.anki), 'Id'];
const DEFAULTS = {
  way: '', address: 'http://127.0.0.1:8765', key: '', deck: MODEL, auto: false, lead: 'here', type: 'Basic', front: 'Front', back: 'Back',
  split: false, // a deck inside the deck for each language
  model: MODEL, map: {}, // their field -> ours
  twice: 'add', // a word Anki has already: add, leave or update
  tags: '', syncAfter: false, study: '', // the deck studied here, when it is not ours
};

export function settings() {
  try { return { ...DEFAULTS, ...JSON.parse(recall('anki')) }; } catch { return { ...DEFAULTS }; }
}
export const saveSettings = (change) => remember('anki', JSON.stringify({ ...settings(), ...change }));

/* ---------- Anki on a computer ---------- */

const SHUT = 'Inside Claude, the app isn’t allowed to contact Anki on your computer. This works once Hakoon runs as its own app or website.';

async function call(action, params = {}, at = settings()) {
  if (shutIn()) throw problem(SHUT);
  let answer;
  try {
    const res = await reach(at.address, { method: 'POST', credentials: 'omit', signal: AbortSignal.timeout(action === 'requestPermission' ? 90000 : 20000), body: JSON.stringify({ action, version: 6, params, ...(at.key ? { key: at.key } : {}) }) });
    answer = await res.json();
  } catch {
    throw problem('Anki did not answer. Open Anki on your computer and check that the AnkiConnect add-on is installed.');
  }
  if (answer?.error) throw Object.assign(problem(/api key/i.test(answer.error) ? 'Anki asks for its API key. Check the key and try again.' : `Anki said: ${String(answer.error).slice(0, 160)}`), { anki: answer.error });
  return answer?.result;
}

/** Several questions in one trip. Each answer is { result } or { error }. */
async function many(list, at = settings()) {
  if (!list.length) return [];
  const answers = await call('multi', { actions: list.map(([action, params = {}]) => ({ action, version: 6, params, ...(at.key ? { key: at.key } : {}) })) }, at);
  return answers.map((a) => (a && typeof a === 'object' && 'error' in a ? a : { result: a, error: null }));
}
const must = (answers) => answers.map(({ result, error }) => { if (error) throw problem(`Anki said: ${String(error).slice(0, 160)}`); return result; });
const inBatches = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

export async function connectComputer({ address, key, deck }) {
  let url;
  try { url = new URL(/^https?:\/\//i.test(address) ? address : `http://${address}`); } catch { throw problem('That is not a full address.'); }
  const at = { ...settings(), address: url.origin, key: key.trim(), deck: deck.trim() || DEFAULTS.deck };
  const { permission, requireApiKey } = await call('requestPermission', {}, at) || {};
  if (permission !== 'granted') throw problem('Anki did not allow it. Press Connect again and choose Yes in Anki.');
  if (requireApiKey && !at.key) throw problem('This Anki asks for an API key. It is in the AnkiConnect add-on’s settings.');
  await call('createDeck', { deck: at.deck }, at);
  if (at.model === MODEL) await prepare(at);
  else if (!(await call('modelNames', {}, at)).includes(at.model)) throw problem(`Anki has no note type called ${at.model} any more. Pick another one.`);
  saveSettings({ ...at, way: 'computer' });
}

// Makes the note type, or brings its cards up to date with the design.
async function prepare(at = settings()) {
  const { front, back } = templatesOf();
  const css = cssOf('.card');
  if (!(await call('modelNames', {}, at)).includes(MODEL)) {
    await call('createModel', { modelName: MODEL, inOrderFields: ORDER, css, cardTemplates: [{ Name: 'Card 1', Front: front, Back: back }] }, at);
    return;
  }
  const have = await call('modelFieldNames', { modelName: MODEL }, at);
  // One from an older version is missing a field or two; they are put back.
  must(await many(ORDER.filter((f) => !have.includes(f)).map((f) => ['modelFieldAdd', { modelName: MODEL, fieldName: f, index: Math.min(have.length, ORDER.indexOf(f)) }]), at));
  const [card] = Object.keys(await call('modelTemplates', { modelName: MODEL }, at));
  await call('updateModelTemplates', { model: { name: MODEL, templates: { [card]: { Front: front, Back: back } } } }, at);
  await call('updateModelStyling', { model: { name: MODEL, css } }, at);
}
export const pushDesign = () => (settings().model === MODEL ? prepare() : Promise.resolve());
export const decks = () => call('deckNames');
export const sync = () => call('sync');

const base64 = async (blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
};
export const pictureName = (w) => (w.image ? `yalla-${w.id}.${/png/.test(w.image.type) ? 'png' : 'jpg'}` : '');
export const ankiFields = (w) => {
  const fields = fieldsOf(w, pictureName(w));
  return { ...Object.fromEntries(Object.entries(FIELDS).map(([name, f]) => [f.anki, fields[name]])), Id: w.id };
};
/** The fields as the chosen note type wants them. */
function noteFields(w, at = settings()) {
  if (at.model === MODEL) return ankiFields(w);
  const ours = fieldsOf(w, pictureName(w));
  return Object.fromEntries(Object.entries(at.map).filter(([, name]) => ours[name] !== undefined).map(([field, name]) => [field, ours[name]]));
}

// What people call these fields in their own note types.
const LIKELY = {
  word: /^(word|expression|front|vocab(ulary)?|term|target( ?word)?|kanji|lemma|headword|question)$/i,
  reading: /^(.*reading|kana|pronunciation|furigana|pinyin|romaji|transliteration|ipa)$/i,
  meaning: /^(word ?)?(meanings?|definitions?|gloss(ary)?|back|english|answer|main ?definition)$/i,
  translation: /^(sentence|example|context) ?-?(translation|meaning|english|definition)$|^translation$/i,
  sentence: /^(sentence|example|context|phrase|line)( ?(1|sentence|text))?$/i,
  picture: /^(image|picture|screenshot|photo|img|scene)$/i,
  source: /^(source|misc ?info|title|from|notes?|document ?title)$/i,
  pieces: /^(breakdown|parts|grammar|morphology)$/i,
};
export function guessMap(fields) {
  const map = {};
  for (const field of fields) { const name = Object.keys(LIKELY).find((n) => LIKELY[n].test(field.trim().replace(/[_-]+/g, ' ')) && !Object.values(map).includes(n)); if (name) map[field] = name; }
  // Anki asks for something in the first field, and looks there for a word it has already.
  if (fields.length && !Object.values(map).includes('word')) map[fields[0]] = 'word';
  if (fields.length > 1 && !Object.values(map).includes('meaning')) { const free = fields.find((f) => !map[f]); if (free) map[free] = 'meaning'; }
  return map;
}
export const fieldsIn = (modelName) => call('modelFieldNames', { modelName });

const LANGUAGES = { ja: 'Japanese', ko: 'Korean', zh: 'Chinese', ar: 'Arabic', es: 'Spanish', fr: 'French', pt: 'Portuguese', de: 'German', en: 'English' };
export const deckFor = (w, at = settings()) => (at.split ? `${at.deck}::${LANGUAGES[w.lang] || w.lang}` : at.deck);
const asTag = (text) => text.trim().replace(/\s+/g, '-').replace(/["*_:\\]/g, '');
export const tagsFor = (w, at = settings()) => [...new Set([MODEL.toLowerCase(), w.lang, w.title && asTag(w.title.replace(/,? chapter .*$/i, '')), ...at.tags.split(/[\s,]+/)])].filter(Boolean);

// A short mark of what was sent, so an edited word is sent again.
function mark(w) {
  const at = settings();
  let sum = 7;
  const own = at.model !== MODEL && at.way === 'computer' ? at.model + JSON.stringify(at.map) : '';
  for (const c of JSON.stringify(ankiFields(w)) + (w.image?.size || '') + own) sum = (sum * 31 + c.codePointAt(0)) | 0;
  return `${at.way}:${sum}`;
}
const ready = (w) => !!(w.meaning || w.reading);
const same = (w) => w.anki?.split(':')[1] === mark(w).split(':')[1];
/** Takes back that words were sent, for when Anki did not keep them after all. */
export async function unsend(list) { for (const w of list) { w.anki = ''; await put('words', w); } }
// The iPhone's link can only add, so a word that went that way is not sent again after an edit. A deck file updates.
export const isSent = (w) => !!w.anki && (settings().way === 'phone' ? w.anki.startsWith('phone') || same(w) : w.anki === mark(w));
/** The word bank: what is saved here and has not gone to Anki yet, without the ones kept out. */
export const waitingFor = (words) => (settings().way ? words.filter((w) => ready(w) && !w.keep && !isSent(w)) : []);
export async function markSent(w, note = w.note, how = '') {
  w.anki = how ? mark(w).replace(/^\w*/, how) : mark(w);
  if (note) w.note = note;
  await put('words', w);
}
/** Keeps a word out of Anki, or lets it go there after all. */
export async function keepOut(w, on) {
  w.keep = on;
  await put('words', w);
}

const quoted = (text) => `"${text.replace(/([\\"*_])/g, '\\$1')}"`;
/** Finds the notes words became, by the number Anki gave them or by our own Id. Word id -> note. */
async function notesFor(words) {
  const found = new Map();
  const known = words.filter((w) => w.note);
  const infos = known.length ? await call('notesInfo', { notes: known.map((w) => w.note) }) : [];
  known.forEach((w, i) => { if (infos[i]?.noteId) found.set(w.id, infos[i]); });
  const rest = words.filter((w) => !found.has(w.id) && w.anki);
  for (const part of inBatches(rest, 100)) {
    const ids = must(await many(part.map((w) => ['findNotes', { query: `"note:${MODEL}" "Id:${w.id}"` }]))).map(([id]) => id);
    const have = part.filter((_, i) => ids[i]);
    if (!have.length) continue;
    (await call('notesInfo', { notes: ids.filter(Boolean) })).forEach((info, i) => info?.noteId && found.set(have[i].id, info));
  }
  return found;
}

let sending = Promise.resolve();
const inTurn = (work) => { const job = sending.then(work); sending = job.catch(() => {}); return job; };

/** Sends words. Words sent before are updated, never doubled, and tags added in Anki are kept.
 *  Gives { added, updated, left }: `left` had a card in Anki already and was not touched. */
export function send(words, onStep = () => {}) {
  return inTurn(async () => {
    const news = { added: 0, updated: 0, left: 0 };
    if (!words.length) return news;
    const at = settings();
    must(await many([...new Set(words.map((w) => deckFor(w, at)))].map((deck) => ['createDeck', { deck }])));
    if (at.model === MODEL && !(await call('modelNames')).includes(MODEL)) await prepare();
    if (at.model !== MODEL && !Object.keys(at.map).length) throw problem('Choose which field each part of a card goes in first.');
    const old = await notesFor(words);
    let done = 0;
    for (const part of inBatches(words, 25)) {
      const pictures = at.model === MODEL || Object.values(at.map).includes('picture') ? part.filter((w) => w.image) : [];
      must(await many(await Promise.all(pictures.map(async (w) => ['storeMediaFile', { filename: pictureName(w), data: await base64(w.image) }]))));
      await update(part.filter((w) => old.has(w.id)).map((w) => [w, old.get(w.id)]), at, news);
      await add(part.filter((w) => !old.has(w.id)), at, news);
      onStep(done += part.length, words.length);
    }
    if (at.syncAfter) await sync().catch((error) => { news.sync = error.message; });
    return news;
  });
}

async function update(list, at, news) {
  for (const [w, info] of list) {
    const id = info.noteId;
    const fields = noteFields(w, at);
    const tags = tagsFor(w, at);
    // Another note type was chosen since: Anki turns the card into one of those.
    if (info.modelName !== at.model) must(await many([['updateNoteModel', { note: { id, modelName: at.model, fields, tags: [...new Set([...(info.tags || []), ...tags])] } }]]));
    else must(await many([['updateNoteFields', { note: { id, fields } }], ['addTags', { notes: [id], tags: tags.join(' ') }]]));
    await markSent(w, id);
    news.updated++;
  }
}

async function add(list, at, news) {
  if (!list.length) return;
  const noteOf = (w, allowDuplicate) => ({ deckName: deckFor(w, at), modelName: at.model, fields: noteFields(w, at), tags: tagsFor(w, at), options: { allowDuplicate } });
  let fresh = list;
  if (at.twice !== 'add') {
    const can = await call('canAddNotes', { notes: list.map((w) => noteOf(w, false)) });
    const there = list.filter((_, i) => !can[i]);
    fresh = list.filter((_, i) => can[i]);
    const [first] = there.length ? await fieldsIn(at.model) : [];
    for (const w of there) {
      const [id] = await call('findNotes', { query: `"note:${at.model}" ${quoted(`${first}:${noteOf(w).fields[first] || ''}`)}` });
      if (!id) { fresh.push(w); continue; }
      if (at.twice === 'update') { const [info] = await call('notesInfo', { notes: [id] }); await update([[w, info]], at, news); continue; }
      await markSent(w, id);
      news.left++;
    }
  }
  if (!fresh.length) return;
  let ids = await call('addNotes', { notes: fresh.map((w) => noteOf(w, true)) }).catch(() => null);
  if (!ids) {
    // One bad note holds back the batch, or in older add-ons only itself. See which made it before going one by one.
    const [first] = await fieldsIn(at.model);
    ids = must(await many(fresh.map((w) => ['findNotes', { query: at.model === MODEL ? `"note:${MODEL}" "Id:${w.id}"` : `added:1 "note:${at.model}" ${quoted(`${first}:${noteOf(w).fields[first] || ''}`)}` }]))).map(([id]) => id);
  }
  for (const [i, w] of fresh.entries()) {
    const id = ids[i] || await call('addNote', { note: noteOf(w, true) });
    await markSent(w, id);
    news.added++;
  }
}

/** Puts every card sent so far in the deck chosen now. */
export const move = (words) => inTurn(async () => {
  const at = settings();
  const notes = await notesFor(words.filter((w) => w.anki));
  const decks = new Map();
  for (const w of words) if (notes.has(w.id)) decks.set(deckFor(w, at), [...(decks.get(deckFor(w, at)) || []), ...notes.get(w.id).cards]);
  must(await many([...decks].map(([deck, cards]) => ['changeDeck', { cards, deck }])));
  return notes.size;
});

export const forget = (w) => inTurn(async () => {
  const info = (await notesFor([w])).get(w.id);
  if (info) await call('deleteNotes', { notes: [info.noteId] });
  return !!info;
});

/* ---------- What Anki knows about them ---------- */

const cardInfo = async (cards) => {
  if (!cards.length) return [];
  // Newer add-ons can leave out the drawn card, which is the slow part.
  return call('cardsInfo', { cards, fields: ['cardId', 'interval', 'type', 'queue', 'reps', 'lapses', 'flags', 'deckName', 'note'] })
    .catch(() => call('cardsInfo', { cards }));
};
/** How each word is doing: word id -> { note, card, stage, every, due, reps, lapses, paused, flag, deck }. */
export async function states(words) {
  const notes = await notesFor(words.filter((w) => w.anki));
  const out = new Map();
  if (!notes.size) return out;
  const first = [...notes].map(([id, info]) => [id, info, info.cards[0]]).filter(([, , card]) => card);
  const cards = first.map(([, , card]) => card);
  const [infos, due] = await Promise.all([cardInfo(cards), call('areDue', { cards })]);
  first.forEach(([id, note, card], i) => {
    const c = infos[i] || {};
    const every = Math.max(0, c.interval || 0);
    out.set(id, { note: note.noteId, info: note, card, every, due: !!due[i] && c.type !== 0, reps: c.reps || 0, lapses: c.lapses || 0, paused: c.queue === -1, flag: (c.flags || 0) & 7, deck: c.deckName || '',
      stage: c.type === 0 ? 'new' : every >= 21 ? 'known' : 'learning' });
  });
  return out;
}

const plainText = (html) => {
  const doc = new DOMParser().parseFromString(String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(li|div|p)>/gi, '\n'), 'text/html');
  return doc.body.textContent.split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
};
/** Takes in what was changed in Anki itself: a word whose meaning, reading or sentence was edited there. */
export async function takeEdits(words, known) {
  const changed = [];
  if (settings().model !== MODEL) return changed;
  for (const w of words) {
    const fields = known.get(w.id)?.info.fields;
    if (!fields || !isSent(w)) continue;
    const said = (name) => plainText(fields[FIELDS[name].anki]?.value);
    const mine = fieldsOf(w);
    const next = Object.fromEntries(['meaning', 'reading', 'translation'].filter((n) => said(n) !== plainText(mine[n])).map((n) => [n, said(n)]));
    if (!Object.keys(next).length || (!next.meaning && 'meaning' in next && !w.reading)) continue;
    Object.assign(w, next);
    await markSent(w);
    changed.push(w);
  }
  return changed;
}

/** Cards this app made that are in Anki but not here: from another device, or from before. */
export async function bringBack(words, onStep = () => {}) {
  const ids = await call('findNotes', { query: `"note:${MODEL}"` });
  const here = new Set(words.map((w) => w.id));
  const back = [];
  for (const part of inBatches(ids, 50)) {
    for (const info of await call('notesInfo', { notes: part })) {
      const raw = (name) => info.fields?.[name]?.value || '';
      const id = plainText(raw('Id'));
      if (!info.noteId || !id || here.has(id) || !plainText(raw('Word'))) continue;
      const doc = new DOMParser().parseFromString(raw('Breakdown'), 'text/html');
      const kind = (b) => (b.className.match(/k-(\w+)/) || [])[1] || 'core';
      const notes = [...doc.querySelectorAll('.piece')];
      const parts = [...doc.querySelectorAll('.pieces b')].map((b) => ({ text: b.textContent, kind: kind(b) }));
      const own = parts.length ? parts : notes.map((n) => n.querySelector('b')).filter(Boolean).map((b) => ({ text: b.textContent, kind: kind(b) }));
      for (const n of notes) { const b = n.querySelector('b'); const p = own.find((x) => !x.note && x.text === b?.textContent); if (p) p.note = n.textContent.slice(b.textContent.length).trim(); }
      const sentence = new DOMParser().parseFromString(raw('Sentence'), 'text/html');
      const [, title = plainText(raw('Source')), page = 1] = plainText(raw('Source')).match(/^(.*), page (\d+)$/) || [];
      const w = { id, added: info.noteId, word: plainText(raw('Word')), lang: info.tags.find((g) => LANGUAGES[g]) || 'en', reading: plainText(raw('Reading')), meaning: plainText(raw('Meaning')), sentence: plainText(raw('Sentence')), seen: sentence.querySelector('mark')?.textContent || '', translation: plainText(raw('Translation')), title, page: Number(page), parts: own.length ? own : null, note: info.noteId };
      const file = raw('Picture').match(/src="([^"]+)"/)?.[1];
      if (file) { const data = await call('retrieveMediaFile', { filename: file }).catch(() => null); if (data) w.image = await (await fetch(`data:image/${/png$/.test(file) ? 'png' : 'jpeg'};base64,${data}`)).blob(); }
      await markSent(w);
      back.push(w);
      onStep(back.length);
    }
  }
  return back;
}

/* ---------- One card ---------- */

export const pause = (card, on) => call(on ? 'suspend' : 'unsuspend', { cards: [card] });
export const startOver = (card) => call('forgetCards', { cards: [card] });
export const flag = (card, colour) => call('setSpecificValueOfCard', { card, keys: ['flags'], newValues: [colour] });
export const showIn = (note) => call('guiBrowse', { query: `nid:${note}` });
/** Brings Anki's deck up on the computer. */
export const openDeck = () => call('guiDeckOverview', { name: settings().deck });
export const editIn = (note) => call('guiEditNote', { note });
/** Takes back the last answer. */
export async function undo() { must(await many([['guiUndo']])); }

/* ---------- Decks, limits and numbers ---------- */

/** What the settings need: { decks, models, profile, profiles, version }. */
export async function about() {
  const [decks, models, version, profiles, profile] = await many([['deckNames'], ['modelNames'], ['version'], ['getProfiles'], ['getActiveProfile']]);
  must([decks, models]);
  return { decks: decks.result.sort(), models: models.result.sort(), version: version.result, profiles: profiles.result || [], profile: profile.result || '' };
}
export const openProfile = (name) => call('loadProfile', { name });
export const studied = () => settings().study || settings().deck;
/** Counts for the deck studied here and answers given today: { fresh, learning, due, today, days }. */
export async function numbers() {
  const deck = studied();
  const have = await call('deckNames');
  if (!have.includes(deck)) return null;
  const [stats, today, days] = await many([['getDeckStats', { decks: [deck] }], ['getNumCardsReviewedToday'], ['getNumCardsReviewedByDay']]);
  const own = Object.values(stats.result || {}).find((s) => deck === s.name || deck.endsWith(`::${s.name}`)) || {};
  return { fresh: own.new_count || 0, learning: own.learn_count || 0, due: own.review_count || 0, today: today.result || 0, days: days.result || [] };
}
/** How many a day: { fresh, reviews }. */
export async function limits() {
  const own = await call('getDeckConfig', { deck: settings().deck });
  return own ? { fresh: own.new.perDay, reviews: own.rev.perDay } : null;
}
export async function setLimits({ fresh, reviews }) {
  const { deck } = settings();
  let own = await call('getDeckConfig', { deck });
  if (!own || (own.new.perDay === fresh && own.rev.perDay === reviews)) return;
  // Decks share their limits in Anki. Ours gets its own set, so no other deck changes.
  if (!own.name.startsWith(MODEL)) {
    // A name can be taken by the limits of a deck from before.
    let id = 0;
    for (let n = 1; !id && n < 9; n++) id = await call('cloneDeckConfigId', { name: n > 1 ? `${MODEL} ${n}` : MODEL, cloneFrom: own.id }).catch(() => 0);
    if (!id || !(await call('setDeckConfigId', { decks: (await call('deckNames')).filter((d) => d === deck || d.startsWith(`${deck}::`)), configId: id }))) throw problem('Anki did not take the new limits.');
    own = await call('getDeckConfig', { deck });
  }
  own.new.perDay = fresh;
  own.rev.perDay = reviews;
  if (!(await call('saveDeckConfig', { config: own }))) throw problem('Anki did not take the new limits.');
}

/* ---------- Studying the Anki deck ---------- */

const inDeck = (rest) => `"deck:${studied().replace(/["\\*_]/g, '\\$&')}" ${rest} -is:suspended -is:buried`;

/** Today's cards in the deck, within the limits set in Anki. */
export async function today() {
  const deck = studied();
  const [stats, learning, due, fresh] = await Promise.all([
    call('getDeckStats', { decks: [deck] }), call('findCards', { query: inDeck('is:learn is:due') }),
    call('findCards', { query: inDeck('is:review is:due -is:learn') }), call('findCards', { query: inDeck('is:new') }),
  ]);
  const own = Object.values(stats || {}).find((s) => deck === s.name || deck.endsWith(`::${s.name}`)) || {};
  return [...learning, ...due.slice(0, own.review_count ?? due.length), ...fresh.sort((a, b) => a - b).slice(0, own.new_count ?? 20)];
}
export const learningNow = () => call('findCards', { query: inDeck('is:learn is:due') });

export async function cardFrom(id) {
  const [card] = await call('cardsInfo', { cards: [id] });
  return card?.cardId ? card : null;
}
export async function answer(id, ease) {
  // With this deck open in Anki too, it holds a queue of its own and refuses any card but its next one.
  // Refusing makes it forget that queue, so asking again works.
  let done;
  for (let tries = 1; ; tries++) {
    try { [done] = await call('answerCards', { answers: [{ cardId: id, ease }] }); break; } catch (error) {
      if (tries > 3 || !/top of queue/i.test(String(error.anki))) throw error;
    }
  }
  if (!done) throw problem('Anki could not find that card any more.');
}

const SOUNDS = { mp3: 'audio/mpeg', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4', flac: 'audio/flac', webm: 'audio/webm' };
/** The sounds on one side of a card, ready to play. */
export async function soundsOf(card, side) {
  const names = new Set([...String(card[side] || '').matchAll(/\[sound:([^\]]+)\]/g)].map((m) => m[1]));
  // Anki 2.1.50 and later write [anki:play:q:0] and keep the names in the fields.
  if (!names.size && /\[anki:play:/.test(card[side] || '')) {
    const all = Object.values(card.fields || {}).flatMap((f) => [...String(f.value).matchAll(/\[sound:([^\]]+)\]/g)].map((m) => m[1]));
    const count = (String(card[side]).match(/\[anki:play:/g) || []).length;
    all.slice(0, count).forEach((n) => names.add(n));
  }
  const out = [];
  for (const name of [...names].slice(0, 6)) {
    const data = await call('retrieveMediaFile', { filename: name }).catch(() => null);
    if (data) out.push(`data:${SOUNDS[name.split('.').pop().toLowerCase()] || 'audio/mpeg'};base64,${data}`);
  }
  return out;
}

/** One side of an Anki card as a page of its own. It is shown in a frame where scripts cannot run. */
export async function pageOf(card, side) {
  const doc = new DOMParser().parseFromString(String(card[side] || '').replace(/\[(sound|anki):[^\]]*\]/g, ''), 'text/html');
  doc.querySelectorAll('script,iframe,object,embed,form,meta,link,base').forEach((n) => n.remove());
  for (const img of [...doc.images].slice(0, 8)) {
    const name = img.getAttribute('src') || '';
    if (/^[a-z]+:/i.test(name)) continue;
    const data = await call('retrieveMediaFile', { filename: decodeURIComponent(name) }).catch(() => null);
    if (data) img.src = `data:${{ png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' }[name.split('.').pop().toLowerCase()] || 'image/jpeg'};base64,${data}`;
    else img.remove();
  }
  const css = String(card.css || '').replace(/<\/style/gi, '');
  // Anki tells a card when it is dark, so a card that has a dark side shows it here too.
  const dark = document.documentElement.dataset.look === 'dark';
  return `<!doctype html><meta name="viewport" content="width=device-width"><style>html,body{margin:0;min-height:100%}img{max-width:100%}body{background:${dark ? '#1b1916' : '#fffbf2'};color:${dark ? '#f8f3e4' : '#1d1a17'}}</style><style>${css}</style><body class="card${dark ? ' nightMode night_mode' : ''}">${doc.body.innerHTML}`;
}

/* ---------- Anki on an iPhone or iPad ---------- */

const query = (pairs) => pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
/** The link that adds a word. The note type is one that every Anki has, so the design travels inside the card. */
export function linkFor(w, returnTo = '') {
  const { deck, type, front, back } = settings();
  const sides = sidesOf(fieldsOf(w));
  const d = design();
  return `anki://x-callback-url/addnote?${query([['type', type], ['deck', deck], [`fld${front}`, `<style>${cssOf('.card', d).replace(/\s*\n\s*/g, '')}</style><div class="yalla">${sides.front}</div>`], [`fld${back}`, `<div class="yalla">${sides.back}</div>`], ['tags', `yallamanga ${w.lang}`], ['dupes', '1'], ...(returnTo ? [['x-success', returnTo]] : [])])}`;
}
export const studyLink = () => `anki://x-callback-url/study?${query([['deck', settings().deck]])}`;
