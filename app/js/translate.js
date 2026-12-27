// Page translation on the device. Models are fetched once, then kept in storage.
// Everything goes through English: Japanese to Arabic is ja-en, then en-ar.
import { get, put, all, remove } from './db.js';

const SIZES = { 'en-ar': 26, 'en-es': 26, 'en-fr': 26, 'en-pt': 26, 'ja-en': 39, 'ko-en': 38, 'zh-en': 39 }; // MB to download

let worker = null;
let loaded = '';
let calls = new Map();
let count = 0;

export function route(from, to) {
  if (from === to) return [];
  if (to === 'en') return [`${from}-en`];
  return from === 'en' ? [`en-${to}`] : [`${from}-en`, `en-${to}`];
}

export const canTranslate = (pairs) => pairs.length > 0 && pairs.every((pair) => pair in SIZES);

export async function megabytesNeeded(pairs) {
  let total = 0;
  for (const pair of pairs) if (!(await get('models', pair))) total += SIZES[pair];
  return total;
}

export const installed = async () => (await all('models')).map((m) => ({ pair: m.id, size: SIZES[m.id] }));
export const uninstall = (pair) => { stop(); return remove('models', pair); };

function stop() {
  worker?.terminate();
  worker = null;
  loaded = '';
  calls.forEach(({ reject }) => reject(new Error('Translator stopped')));
  calls = new Map();
}

function call(type, data = {}, transfer = []) {
  const id = ++count;
  return new Promise((resolve, reject) => {
    calls.set(id, { resolve, reject });
    worker.postMessage({ id, type, ...data }, transfer);
  });
}

async function fetchBytes(path) {
  const res = await fetch(new URL(path, document.baseURI));
  if (!res.ok) throw new Error(`Could not load ${path}`);
  return res.arrayBuffer();
}

async function fetchModel(pair, onBytes) {
  const manifest = await (await fetch(new URL(`models/${pair}/manifest.json`, document.baseURI))).json();
  const files = {};
  for (const [name, file] of Object.entries(manifest.files)) {
    const chunks = [];
    for (const part of file.parts) {
      const chunk = await fetchBytes(`models/${pair}/${part.path}`);
      if (chunk.byteLength !== part.size) throw new Error('A translation file arrived incomplete');
      chunks.push(chunk);
      onBytes(part.size);
    }
    const bytes = await new Response(new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if (bytes.byteLength !== file.size) throw new Error('A translation file is damaged');
    files[name] = bytes;
  }
  const model = { id: pair, precision: manifest.gemmPrecision, files };
  // If there is no room to keep it, it still works for this visit.
  await put('models', model);
  return model;
}

export const isReady = (pairs) => !!worker && loaded === pairs.join();

/** Gets the engine and models ready. `onProgress(mb, totalMb)` runs while downloading. */
export async function prepare(pairs, onProgress = () => {}) {
  if (worker && loaded === pairs.join()) return;
  const total = await megabytesNeeded(pairs);
  let got = 0;
  const models = [];
  for (const pair of pairs) {
    models.push((await get('models', pair)) || (await fetchModel(pair, (n) => { got += n / 1e6; onProgress(Math.min(Math.round(got), total), total); })));
  }
  // One route at a time: phones do not have memory for more.
  stop();
  worker = new Worker(new URL('js/translate-worker.js', document.baseURI), { type: 'module' });
  worker.onmessage = ({ data: { id, result, error } }) => {
    const waiting = calls.get(id);
    calls.delete(id);
    error ? waiting?.reject(new Error(error)) : waiting?.resolve(result);
  };
  worker.onerror = () => stop();
  try {
    await call('start', { wasm: await fetchBytes('vendor/bergamot-translator-worker.wasm') });
    for (const model of models) await call('model', { pair: model.id, precision: model.precision, files: model.files });
    loaded = pairs.join();
  } catch (error) {
    stop();
    throw error;
  }
}

// Comics are lettered in capitals, which translators read poorly.
function sentenceCase(text) {
  if (/[a-z]/.test(text)) return text;
  return text.toLowerCase().replace(/(^|[.!?…]\s+)([a-z])/g, (_, gap, letter) => gap + letter.toUpperCase()).replace(/\bi\b/g, 'I');
}

const capital = (text) => text.trim().replace(/^\p{Ll}/u, (c) => c.toUpperCase());

export async function translate(pairs, texts) {
  const input = pairs[0].startsWith('en-') ? texts.map(sentenceCase) : texts;
  return (await call('translate', { pairs, texts: input })).map(capital);
}

const pieces = (text, lang) => [...new Intl.Segmenter(lang, { granularity: 'word' }).segment(text)];
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unescape = (text) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');

// Which words became which: every source word gets a tag, and the translator
// carries the tags over to the words it turned them into.
async function matchWords(pair, texts) {
  const [from, to] = pair.split('-');
  const sources = texts.map((text) => pieces(text, from));
  const tagged = await call('translate', {
    pairs: [pair], html: true,
    texts: sources.map((words) => words.map((w, i) => (w.isWordLike ? `<i id="${i}">${escape(w.segment)}</i>` : escape(w.segment))).join('')),
  });
  return tagged.map((text, n) => {
    const found = [];
    let id = null;
    for (const [token, open] of text.matchAll(/<i id="(\d+)">|<\/i>|[^<]+/g)) {
      if (open !== undefined) id = Number(open);
      else if (token === '</i>') id = null;
      else if (id !== null) for (const w of pieces(unescape(token), to)) if (w.isWordLike) found.push([w.segment, sources[n][id].segment]);
    }
    return found;
  });
}

/** Translates speech bubbles. Each result is { text, english, words: [[shown word, source word]] }. */
export async function translateBubbles(pairs, texts) {
  const last = pairs.at(-1);
  // By way of English, the English is kept: it explains the words to a learner.
  let input = pairs[0].startsWith('en-') ? texts.map(sentenceCase) : texts;
  if (pairs.length > 1) input = await translate(pairs.slice(0, 1), input);
  const out = await translate([last], input);
  const words = typeof Intl.Segmenter === 'function' ? await matchWords(last, input) : input.map(() => []);
  return out.map((text, i) => ({ text, english: last.startsWith('en-') ? input[i] : '', words: words[i] }));
}
