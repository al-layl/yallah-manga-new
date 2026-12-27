// The reader's own Anki. Two ways in:
//   computer: AnkiConnect, an add-on that answers on the computer Anki runs on. Cards go in, and study answers go back.
//   phone:    AnkiMobile's links, which can add a card and open a deck, but tell us nothing back.
import { reach } from './relay.js';
import { put } from './db.js';
import { remember, recall } from './ui.js';
import { FIELDS, design, fieldsOf, sidesOf, templatesOf, cssOf } from './cards.js';
import { shutIn } from './sources.js';

const problem = (message) => Object.assign(new Error(message), { plain: true });
const MODEL = 'YallaManga';
const ORDER = [...Object.values(FIELDS).map((f) => f.anki), 'Id'];
const DEFAULTS = { way: '', address: 'http://127.0.0.1:8765', key: '', deck: 'YallaManga', auto: true, type: 'Basic', front: 'Front', back: 'Back' };

export function settings() {
  try { return { ...DEFAULTS, ...JSON.parse(recall('anki')) }; } catch { return { ...DEFAULTS }; }
}
export const saveSettings = (change) => remember('anki', JSON.stringify({ ...settings(), ...change }));

/* ---------- Anki on a computer ---------- */

const SHUT = 'Inside Claude, the app isn’t allowed to contact Anki on your computer. This works once YallaManga runs as its own app or website.';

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

export async function connectComputer({ address, key, deck }) {
  let url;
  try { url = new URL(/^https?:\/\//i.test(address) ? address : `http://${address}`); } catch { throw problem('That is not a full address.'); }
  const at = { ...settings(), address: url.origin, key: key.trim(), deck: deck.trim() || DEFAULTS.deck };
  const { permission, requireApiKey } = await call('requestPermission', {}, at) || {};
  if (permission !== 'granted') throw problem('Anki did not allow it. Press Connect again and choose Yes in Anki.');
  if (requireApiKey && !at.key) throw problem('This Anki asks for an API key. It is in the AnkiConnect add-on’s settings.');
  await call('createDeck', { deck: at.deck }, at);
  await prepare(at);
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
  if (ORDER.some((f) => !have.includes(f))) throw problem('Your Anki has a note type called YallaManga with other fields. Rename that one in Anki, then connect again.');
  const [card] = Object.keys(await call('modelTemplates', { modelName: MODEL }, at));
  await call('updateModelTemplates', { model: { name: MODEL, templates: { [card]: { Front: front, Back: back } } } }, at);
  await call('updateModelStyling', { model: { name: MODEL, css } }, at);
}
export const pushDesign = () => prepare();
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

// A short mark of what was sent, so an edited word is sent again.
function mark(w) {
  let sum = 7;
  for (const c of JSON.stringify(ankiFields(w)) + (w.image?.size || '')) sum = (sum * 31 + c.codePointAt(0)) | 0;
  return `${settings().way}:${sum}`;
}
const ready = (w) => !!(w.meaning || w.reading);
// The iPhone app can only add, so an edited word is not sent there twice.
export const isSent = (w) => !!w.anki && (settings().way === 'phone' ? w.anki.startsWith('phone') : w.anki === mark(w));
export const waitingFor = (words) => (settings().way ? words.filter((w) => ready(w) && !isSent(w)) : []);
export async function markSent(w) {
  w.anki = mark(w);
  await put('words', w);
}

let sending = Promise.resolve();
/** Sends words one after another. Words already there are updated, never doubled. */
export function send(words, onStep = () => {}) {
  const job = sending.then(async () => {
    if (!words.length) return;
    const { deck } = settings();
    await call('createDeck', { deck });
    if (!(await call('modelNames')).includes(MODEL)) await prepare();
    for (const [i, w] of words.entries()) {
      const fields = ankiFields(w);
      if (w.image) await call('storeMediaFile', { filename: pictureName(w), data: await base64(w.image) });
      const [old] = await call('findNotes', { query: `"note:${MODEL}" "Id:${w.id}"` });
      if (old) await call('updateNoteFields', { note: { id: old, fields } });
      else await call('addNote', { note: { deckName: deck, modelName: MODEL, fields, tags: ['yallamanga', w.lang], options: { allowDuplicate: true } } });
      await markSent(w);
      onStep(i + 1, words.length);
    }
  });
  sending = job.catch(() => {});
  return job;
}

/* ---------- Studying the Anki deck ---------- */

const inDeck = (rest) => `"deck:${settings().deck.replace(/["\\*_]/g, '\\$&')}" ${rest} -is:suspended -is:buried`;

/** Today's cards in the deck, within the limits set in Anki. */
export async function today() {
  const { deck } = settings();
  const [stats, learning, due, fresh] = await Promise.all([
    call('getDeckStats', { decks: [deck] }), call('findCards', { query: inDeck('is:learn is:due') }),
    call('findCards', { query: inDeck('is:review is:due -is:learn') }), call('findCards', { query: inDeck('is:new') }),
  ]);
  const own = Object.values(stats || {}).find((s) => deck.endsWith(s.name)) || {};
  return [...learning, ...due.slice(0, own.review_count ?? due.length), ...fresh.sort((a, b) => a - b).slice(0, own.new_count ?? 20)];
}
export const learningNow = () => call('findCards', { query: inDeck('is:learn is:due') });

export async function cardFrom(id) {
  const [card] = await call('cardsInfo', { cards: [id] });
  return card?.cardId ? card : null;
}
export async function answer(id, ease) {
  const [done] = await call('answerCards', { answers: [{ cardId: id, ease }] });
  if (!done) throw problem('Anki could not find that card any more.');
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
export function linkFor(w) {
  const { deck, type, front, back } = settings();
  const sides = sidesOf(fieldsOf(w));
  const d = design();
  return `anki://x-callback-url/addnote?${query([['type', type], ['deck', deck], [`fld${front}`, `<style>${cssOf('.card', d).replace(/\s*\n\s*/g, '')}</style><div class="yalla">${sides.front}</div>`], [`fld${back}`, `<div class="yalla">${sides.back}</div>`], ['tags', `yallamanga ${w.lang}`], ['dupes', '1']])}`;
}
export const studyLink = () => `anki://x-callback-url/study?${query([['deck', settings().deck]])}`;
