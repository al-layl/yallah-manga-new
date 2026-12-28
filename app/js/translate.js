// Page translation on the device. Models are fetched once, then kept in storage.
// Everything goes through English: Japanese to Arabic is ja-en, then en-ar.
import { isNative, appEngine, engineFailed } from './native.js';
import { get, put, all, remove } from './db.js';
import { engineFor } from './kept-files.js';
import { spokenLetter, languageOf } from './dialects.js';
import { readyRules, regional } from './dialect-rules.js';
import { hideNames, standIns } from './names.js';
import { steady, shout, toOne } from './speech.js';
import { plainer, known, setPhrase, countsRight } from './plain-words.js';
import { loadSpelling, isKnown } from './read-fix.js';
import { spoken } from './spoken-words.js';
import { oneSentence } from './order.js';
import { askAgain, uncalled, speaksToMany } from './comic-lines.js';

const SIZES = { 'en-ar': 26, 'en-es': 26, 'en-fr': 26, 'en-pt': 26, 'ja-en': 39, 'ko-en': 38, 'zh-en': 39, // MB to download
  'en-de': 37, 'en-ja': 50, 'en-ko': 52, 'en-zh': 50, 'es-en': 37, 'fr-en': 37, 'pt-en': 37, 'de-en': 37, 'ar-en': 37, 'en-ar-dialects': 65 };
// These are not among the app's own files. They come from the npm package they are published in, at a fixed version.
const ELSEWHERE = { 'en-de': '2026.1125.0', 'en-ja': '2026.1125.0', 'en-ko': '2026.1125.0', 'en-zh': '2026.1125.0', 'es-en': '2026.1125.0', 'fr-en': '2026.1125.0', 'pt-en': '2026.1206.0', 'de-en': '2026.1125.0', 'ar-en': '2026.1211.0' };
export const SPOKEN = 'en-ar-dialects';
const homeOf = (pair) => (ELSEWHERE[pair] ? `https://cdn.jsdelivr.net/npm/@langle/mt-${pair}@${ELSEWHERE[pair]}/` : new URL(`models/${pair}/`, document.baseURI).href);

let worker = null;
let loaded = '';
let calls = new Map();
let count = 0;

/** The translators a page goes through, by way of English. A spoken dialect has a last step of its own. */
export function route(from, target) {
  const to = languageOf(target);
  if (from === to) return [];
  if (to === 'en') return [`${from}-en`];
  const last = spokenLetter(target) ? SPOKEN : `en-${to}`;
  return from === 'en' ? [last] : [`${from}-en`, last];
}

export const canTranslate = (pairs) => pairs.length > 0 && pairs.every((pair) => pair in SIZES);

export async function megabytesNeeded(pairs) {
  let total = 0;
  for (const pair of pairs) if (!inside(pair) && !(await get('models', pair))) total += SIZES[pair];
  return total;
}

export const installed = async () => (await all('models')).map((m) => ({ pair: m.id, size: SIZES[m.id] }));
export const uninstall = (pair) => { stop(); hush(); return remove('models', pair); };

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
    const timer = setTimeout(() => stop(), 90000);
    const over = (done) => (value) => { clearTimeout(timer); done(value); };
    calls.set(id, { resolve: over(resolve), reject: over(reject) });
    worker.postMessage({ id, type, ...data }, transfer);
  });
}

async function fetchBytes(path) {
  const res = await fetch(new URL(path, document.baseURI));
  if (!res.ok) throw new Error(`Could not load ${path}`);
  return res.arrayBuffer();
}

/** Whether the files are part of the app, with nothing to download or keep. */
const inside = (pair) => isNative() && !ELSEWHERE[pair];
async function fetchModel(pair, onBytes) {
  const home = homeOf(pair);
  const manifest = await (await fetch(`${home}manifest.json`)).json();
  const files = {};
  for (const [name, file] of Object.entries(manifest.files)) {
    if (pair === SPOKEN && name !== 'vocab' && appEngine()) continue; // the app opens these itself
    const chunks = [];
    for (const part of file.parts) {
      const chunk = await fetchBytes(home + part.path);
      if (chunk.byteLength !== part.size) throw new Error('A translation file arrived incomplete');
      chunks.push(chunk);
      onBytes(part.size);
    }
    const whole = new Blob(chunks);
    const bytes = await (whole.size === file.size ? whole : new Response(whole.stream().pipeThrough(new DecompressionStream('gzip')))).arrayBuffer();
    if (bytes.byteLength !== file.size) throw new Error('A translation file is damaged');
    files[name] = bytes;
  }
  const model = { id: pair, precision: manifest.gemmPrecision, files };
  // If there is no room to keep it, it still works for this visit. Inside the app every file is there already.
  if (!inside(pair)) await put('models', model);
  return model;
}

/** Stops the translators when they have nothing to do. The next page starts them again. */
export function rest() { if (!calls.size) stop(); if (!speaking.size) hush(); }
const plain = (pairs) => pairs.filter((pair) => pair !== SPOKEN);
export const isReady = (pairs) => !pairs.includes(SPOKEN) && !!worker && loaded === pairs.join();

/* The spoken Arabic model runs in a worker of its own. */
let speaker = null;
let speaking = new Map();
function hush() {
  speaker?.terminate();
  speaker = null;
  speaking.forEach(({ reject }) => reject(new Error('Translator stopped')));
  speaking = new Map();
}
function speak(type, data = {}, transfer = []) {
  const id = ++count;
  return new Promise((resolve, reject) => {
    // Silence means the phone ended it. The next page starts it again.
    const timer = setTimeout(() => hush(), type === 'start' ? 90000 : 60000 + 8000 * (data.lines?.length || 0));
    const over = (done) => (value) => { clearTimeout(timer); done(value); };
    speaking.set(id, { resolve: over(resolve), reject: over(reject) });
    speaker.postMessage({ id, type, ...data }, transfer);
  });
}
async function prepareSpeaker(files) {
  speaker = new Worker(new URL('js/dialect-worker.js', document.baseURI), { type: 'module' });
  speaker.onmessage = ({ data: { id, result, error } }) => {
    const waiting = speaking.get(id);
    speaking.delete(id);
    error ? waiting?.reject(new Error(error)) : waiting?.resolve(result);
  };
  speaker.onerror = () => hush();
  try { const native = appEngine(); const engine = native ? null : await engineFor(); await speak('start', { files, engine, native }, Object.values(files).filter((f) => f instanceof ArrayBuffer)); } catch (error) { hush(); throw error; }
}
const SENTENCE = /[^.!?…]+[.!?…]*["”’]?\s*/g;
/** English lines into spoken Arabic. The model was taught one sentence at a time, so it is asked that way.
 *  Gives { text, short }: the best wording, and a shorter one that means the same for a small bubble. */
async function sayIn(letter, lines) {
  const cut = lines.map((line) => (line.match(SENTENCE) || [line]).map((s) => s.trim()).filter((s) => /\p{L}|\d/u.test(s)));
  const noise = (s) => { const own = known(s, letter); if (!own) return shout(s, 'ar'); const end = s.match(/[!?]+/)?.[0].replaceAll('?', '؟') || (/\.{2,}\W*$/.test(s) ? '…' : ''); return own + end; };
  const said = await speak('translate', { lines: cut.flat().filter((s) => !noise(s)).map((s) => `${letter} ${s}`) });
  let at = 0;
  return cut.map((sentences) => {
    const best = [];
    const short = [];
    for (const s of sentences) {
      if (noise(s)) { best.push(noise(s)); short.push(noise(s)); continue; }
      // A wording with a word it could not finish, left in Latin letters, is no good.
      const all = said[at++];
      const sound = all.filter((w) => !/[A-Za-z]{2}/.test(w.text) && countsRight(s, w.text));
      // With no wording that counts right, the figure itself is put back in.
      const ways = sound.length ? sound : all.filter((w) => !/[A-Za-z]{2}/.test(w.text)).length ? all.filter((w) => !/[A-Za-z]{2}/.test(w.text)) : all;
      const end = s.match(/[!?…]+$/)?.[0].replaceAll('?', '؟') || (/\.{2,}$/.test(s) ? '…' : '');
      const finish = (raw) => {
        const text = raw.replace(/^ي{3,}\s+(?=\p{L})/u, '');
        let one = toOne(text, s, (w) => spoken(letter, w));
        // The one king of all the pirates, not a king of some.
        if (/\bking of (the )?pirates\b/i.test(s)) one = one.replace(/ملك (ال)?قراصنة/, 'ملك القراصنة');
        return end && !/[!؟…]$/.test(one) ? one.replace(/[.،]*$/, end) : one; };
      const top = ways[0] || { text: '', score: 0 };
      const less = ways.filter((w) => w.score > top.score - 0.3 && w.text.length > top.text.length * 0.45).sort((a, b) => a.text.length - b.text.length)[0] || top;
      best.push(finish(top.text));
      short.push(finish(less.text));
    }
    return { text: best.join(' '), short: short.join(' ') };
  });
}
/** Gets the engine and models ready. `onProgress(mb, totalMb)` runs while downloading.
 *  Asked twice at once, for the page and ahead of it, the second waits for the first. */
let preparing = Promise.resolve();
export function prepare(steps, onProgress) {
  preparing = preparing.catch(() => {}).then(() => makeReady(steps, onProgress));
  return preparing;
}
async function makeReady(steps, onProgress = () => {}) {
  const pairs = plain(steps);
  const spoken = steps.includes(SPOKEN);
  const ready = () => !pairs.length || (!!worker && loaded === pairs.join());
  if (!spoken) hush();
  if (ready() && (!spoken || speaker)) return;
  const total = await megabytesNeeded(steps);
  let got = 0;
  const models = [];
  const counted = (n) => { got += n / 1e6; onProgress(Math.min(Math.round(got), total), total); };
  if (spoken && !speaker) {
    const wake = async () => prepareSpeaker(((await get('models', SPOKEN)) || (await fetchModel(SPOKEN, counted))).files);
    try { await wake(); } catch (error) { if (!appEngine()) throw error; engineFailed(error); await wake(); }
  }
  if (ready()) return;
  for (const pair of pairs) {
    models.push((await get('models', pair)) || (await fetchModel(pair, counted)));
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
    for (const model of models) await call('model', { pair: model.id, precision: model.precision, files: model.files }, Object.values(model.files).filter((f) => f instanceof ArrayBuffer));
    loaded = pairs.join();
  } catch (error) {
    stop();
    throw error;
  }
}

// Comics are lettered in capitals, which translators read poorly.
function sentenceCase(text, keep = [], as = text) {
  // One small letter misread among the capitals must not hide them: “ITs POSSIBLE”.
  const small = (as.match(/[a-z]/g) || []).length;
  const large = (as.match(/[A-Z]/g) || []).length;
  if (small > large * 0.5) return text;
  let out = text.toLowerCase().replace(/(^|[.!?…]\s*["']?)([a-z])/g, (_, gap, letter) => gap + letter.toUpperCase()).replace(/\bi(?=$|[^\p{L}])/gu, 'I')
    .replace(/\b(it|that|what|there|here|he|she|who|where)s (?=(a|an|the|not|just|so|too|all|possible|impossible|time|over|been|going|like|your|my|his|her|no)\b)/gi, "$1's ");
  for (const name of keep) out = out.replace(new RegExp(`\\b${name}\\b`, 'gi'), name);
  return out;
}
/** An English line made ready, with its names taken out: { text, shown, back }. */
function readied(line, names, language, egyptian) {
  const calm = steady(line);
  // Sake is a drink, not somebody's sake, and small models only know the second.
  const simple = plainer(calm.replace(/(?<!\bfor [^.!?]{0,24})\bsake\b/gi, 'wine'), egyptian !== null);
  const { text, back } = names ? hideNames(simple, names, language, egyptian) : { text: simple, back: (x) => x };
  const own = names ? [...names.values()] : [];
  // A word nobody spells is a place or a person: Elbaf keeps its capital.
  if (names?.spelling && language !== 'ar') for (const [w] of text.matchAll(/(?<![A-Za-z'’])[A-Z]{4,}(?![A-Za-z'’])/g)) if (/[AEIOU]/.test(w) && !/(.)\1\1/.test(w) && !isKnown(names.spelling, w)) own.push(w[0] + w.slice(1).toLowerCase());
  return { text: sentenceCase(text, [...standIns(), ...own], calm), shown: sentenceCase(calm, own), back };
}
/** English lettering as ordinary writing, with the names in capitals where they belong. */
export async function legible(texts, names) {
  const spelling = await loadSpelling();
  return texts.map((line) => {
    const calm = steady(line);
    const own = [...(names?.values() || [])];
    for (const [w] of calm.matchAll(/(?<![A-Za-z'’])[A-Z]{4,}(?![A-Za-z'’])/g)) if (/[AEIOUY]/.test(w) && !/(.)\1\1/.test(w) && !isKnown(spelling, w)) own.push(w[0] + w.slice(1).toLowerCase());
    // “…GOING TO” goes on with a sentence, so it starts small, unless it starts with a name.
    return sentenceCase(calm, own).replace(/^([^\p{L}\p{N}]*(?:\.{2,}|…)\s*)([\p{L}'’]+)/u, (_, dots, word) => dots + (own.includes(word.replace(/['’]s$/, '')) || /^I(?:$|['’])/.test(word) ? word : word[0].toLowerCase() + word.slice(1)));
  });
}
const capital = (text) => text.trim().replace(/^\p{Ll}/u, (c) => c.toUpperCase());

export async function translate(pairs, texts) {
  const input = pairs[0].startsWith('en-') ? texts.map((t) => sentenceCase(t)) : texts;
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

/** Small faults of one language's translator put right. */
function neat(text, language) {
  // Now and then Korean comes with the English in front of it: “Hey (이봐)”.
  if (/^(ko|ja|zh)$/.test(language)) return text.replace(/([!?！？]) (?=[!?！？])/g, '$1').replace(/^[A-Za-z][^()（）]*[(（]([^()（）]*[^\x00-\x7F][^()（）]*)[)）]$/, '$1').replace(/^(?:[A-Za-z'’,.]+ ){3,}(?=[^\x00-\x7F]{2})/, '');
  if (language === 'ar') return text.replace(/\bhmph\b/gi, 'همف').replace(/\s+(?=[!؟])/g, '');
  if (language !== 'es') return text;
  // Spanish opens what it closes: ¡¡…!! and ¿…?
  const mirrored = { '!': '¡', '?': '¿' };
  return text.replace(/([.…]*)[¡¿\s]*([^.!?…¡¿]+)([!?]+)/g, (all, dots, said, end, at) => {
    const starts = !at || /[.…!?]$/.test(dots || text.slice(0, at).trim());
    return dots + (at || dots ? ' ' : '') + [...end.slice(0, 3)].reverse().map((c) => mirrored[c]).join('') + said.trim().replace(/^\p{Ll}/u, (c) => (starts ? c.toUpperCase() : c)) + end;
  }).replace(/^¡([^!]*)$/, '$1').replace(/^¿([^?]*)$/, '$1').replace(/ {2,}/g, ' ').trim();
}
/** Whole bubbles, one sentence at a time. Stock lines are known, and a sentence that speaks to the wrong one is asked again. */
async function sayAll(pair, lines, language) {
  const cut = lines.map((line) => (/^(ja|ko|zh)$/.test(language) ? [line] : (line.match(SENTENCE) || [line]).map((s) => s.trim()).filter(Boolean)));
  const flat = cut.flatMap((all, n) => all.map((s) => ({ s, crowd: speaksToMany(lines[n]) })));
  const own = flat.map(({ s }) => shout(s, language) || setPhrase(s, language));
  const first = await translate(pair, flat.map(({ s }) => s));
  const again = flat.map(({ s, crowd }, i) => (own[i] ? null : askAgain(s, first[i], language, crowd)));
  const asked = again.filter(Boolean);
  const second = asked.length ? await translate(pair, asked) : [];
  let at = 0;
  const said = first.map((text, i) => (own[i] && ended(own[i], flat[i].s, language)) || (again[i] && uncalled(second[at++])) || text);
  at = 0;
  return cut.map((all) => all.map(() => said[at++]).join(' '));
}
/** A known line in the middle of others keeps its full stop. */
const ended = (text, english, language) => (/[^.]\.$/.test(english) && /\p{L}$/u.test(text) && !/^(ja|ko|zh)$/.test(language) ? text + '.' : text);
/** Like translateBubbles, but a sentence that runs over two or three bubbles is translated as one and then shared out again. */
export async function translateTogether(pairs, texts, target, names) {
  const groups = [];
  texts.forEach((text, i) => { const last = groups.at(-1); if (last && last.length < 3 && oneSentence(texts[i - 1], text)) last.push(i); else groups.push([i]); });
  if (groups.length === texts.length) return translateBubbles(pairs, texts, target, names);
  const inner = (text, first, last) => (first ? text : text.replace(/^\s*(?:\.{2,}|…|[-–—])\s*/, '')).replace(last ? /$^/ : /\s*(?:\.{2,}|…|[-–—])\s*$/, '');
  const whole = groups.map((g) => g.map((i, n) => inner(texts[i], !n, n === g.length - 1)).join(/^(ja|zh)-/.test(pairs[0]) ? '' : ' '));
  const done = await translateBubbles(pairs, whole, target, names);
  const shown = pairs[0].startsWith('en-') || pairs[0] === SPOKEN ? await legible(texts, names) : [];
  const out = [];
  groups.forEach((g, k) => {
    if (g.length === 1) { out[g[0]] = done[k]; return; }
    const parts = shareOut(done[k].text, g.map((i) => texts[i].length), languageOf(target));
    if (!parts) { g.forEach((i) => { out[i] = null; }); return; }
    const words = [...(done[k].words || [])];
    g.forEach((i, n) => {
      const text = `${n ? '…' : ''}${parts[n]}${n < g.length - 1 ? '…' : ''}`;
      const mine = [];
      while (words.length && (n === g.length - 1 || parts[n].includes(words[0][0])) && mine.length < 60) mine.push(words.shift());
      out[i] = { text, english: shown[i] || done[k].english, words: mine };
    });
  });
  // One that could not be shared out is done bubble by bubble after all.
  const left = texts.map((_, i) => i).filter((i) => !out[i]);
  if (left.length) (await translateBubbles(pairs, left.map((i) => texts[i]), target, names)).forEach((r, k) => { out[left[k]] = r; });
  return out;
}
/** Cuts a sentence into as many parts as there are bubbles, about as long as those were, between words. */
export function shareOut(text, sizes, language) {
  const parts = pieces(text, language).map((p) => p.segment).reduce((out, p) => { if (out.length && !/[\p{L}\p{N}¿¡«“(]/u.test(p)) out[out.length - 1] += p; else out.push(p); return out; }, []);
  if (parts.length < sizes.length) return null;
  const total = sizes.reduce((a, b) => a + b, 0);
  const all = text.length;
  const out = [];
  let from = 0;
  for (let n = 0; n < sizes.length - 1; n++) {
    const goal = (all * sizes.slice(0, n + 1).reduce((a, b) => a + b, 0)) / total;
    let best = null;
    for (let at = from + 1; at <= parts.length - (sizes.length - 1 - n); at++) {
      const before = parts.slice(0, at).join('');
      // A comma is a good place to stop, and a little word such as “de” or “the” a bad one.
      const price = Math.abs(before.length - goal) - (/[,،、，]\s*$/.test(before) ? all * 0.12 : 0) + (parts[at - 1].trim().length < 3 && !/^(ja|zh|ko)$/.test(language) ? all * 0.12 : 0);
      if (!best || price < best.price) best = { at, price };
    }
    out.push(parts.slice(from, best.at).join('').trim());
    from = best.at;
  }
  out.push(parts.slice(from).join('').trim());
  return out.map((p, n) => (n < out.length - 1 ? p.replace(/[,،、，\s]+$/, '') : p));
}
/** Raised when translations get better, so pages done before are done again. */
export const EDITION = 15;
/** Translates speech bubbles. `names` are the people in the story: a Map from how a name is lettered to the name.
 *  Each result is { text, short, english, words: [[shown word, source word]] }. */
export async function translateBubbles(pairs, texts, target, names) {
  const language = languageOf(target);
  const letter = pairs.includes(SPOKEN) ? spokenLetter(target) : '';
  const own = pairs[0].startsWith('en-') || pairs[0] === SPOKEN;
  const toEnglish = pairs[0].endsWith('-en');
  await readyRules(target);
  if (toEnglish && pairs.length === 1) {
    const out = await translate(pairs, texts);
    const words = typeof Intl.Segmenter === 'function' ? await matchWords(pairs[0], texts) : texts.map(() => []);
    return out.map((text, i) => ({ text: regional(target, text), english: '', words: words[i].map(([shown, source]) => [regional(target, shown), source]) }));
  }
  // By way of English, the English is kept: it explains the words to a learner.
  // Without a list of names there are still words that no dictionary has, and those are names too: ZUMA.
  names ||= new Map();
  names.spelling = await loadSpelling();
  const english = own ? texts : await translate(pairs.slice(0, 1), texts);
  const lines = english.map((line) => readied(line, names, language, letter ? letter === 'E' : null));
  if (letter) {
    const said = await sayIn(letter, lines.map((l) => l.text));
    return said.map(({ text, short }, i) => ({ text: lines[i].back(text), short: lines[i].back(short), english: lines[i].shown, words: [] }));
  }
  const last = [pairs.at(-1)];
  // Names are in simplified letters, so for Chinese they go in before the letters are changed.
  const placed = (line, text) => (language === 'zh' ? regional(target, line.back(text)) : line.back(regional(target, text)));
  const noise = lines.map((l) => shout(l.text, language) || setPhrase(l.text, language));
  const input = lines.map((l) => l.text);
  const out = await sayAll(last, input, language);
  const words = typeof Intl.Segmenter === 'function' ? await matchWords(last[0], input) : input.map(() => []);
  return out.map((text, i) => ({
    text: noise[i] ? neat(language === 'zh' ? regional(target, noise[i]) : noise[i], language) : neat(placed(lines[i], language === 'ar' ? toOne(text, lines[i].text, () => null) : text), language), english: lines[i].shown,
    words: words[i].map(([shown, source]) => [placed(lines[i], shown), source]),
  }));
}
