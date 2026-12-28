// How many of a chapter's words somebody knows. Only words logged here count: ones they marked as known,
// and ones they saved as cards. Nothing is guessed from what they read past.
import { get } from './db.js';
import { splitWords, isWord } from './ocr.js';
import { analyze, HAS_DICTIONARY } from './words.js';
import { spoken } from './spoken-words.js';
import { languageOf, sameLanguage, spokenLetter } from './dialects.js';
import { inArabic } from './names.js';
import { recall, remember, el } from './ui.js';

const plain = (word) => word.toLowerCase().normalize('NFC').replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى$/, 'ي').replace(/’/g, "'");
const sets = new Map(); // language -> Map of plain word -> the word as it was logged

function setOf(lang) {
  if (!sets.has(lang)) {
    let list = [];
    try { list = JSON.parse(recall(`known-${lang}`)) || []; } catch { /* starts empty */ }
    sets.set(lang, new Map(list.map((w) => [plain(w), w])));
  }
  return sets.get(lang);
}
export const isMarked = (lang, word) => setOf(lang).has(plain(word));
export function markKnown(lang, words, on = true) {
  const set = setOf(lang);
  for (const word of words) if (on) set.set(plain(word), word); else set.delete(plain(word));
  remember(`known-${lang}`, JSON.stringify([...set.values()]));
}
export const howManyKnown = (lang) => setOf(lang).size;

const breathe = () => new Promise((done) => { setTimeout(done); });
/** The different words of the pages that are translated so far, each in its dictionary form. Names and noises are left out.
 *  { pages, of, words: [{ word, count, meaning, reading, seen, line, page, parts }] }, the ones said most first. */
export async function wordsIn(book, to, people = null, still = () => true) {
  const own = sameLanguage(book.lang, to);
  const lang = own ? book.lang : languageOf(to);
  if (!HAS_DICTIONARY.has(lang)) return null;
  const letter = own ? '' : spokenLetter(to);
  const names = new Set([...(people?.values?.() || [])].flatMap((n) => [plain(n), ...(lang === 'ar' ? [plain(inArabic(n)), plain(inArabic(n, true))] : [])]));
  const found = new Map();
  const seen = new Map(); // what one piece turned out to be
  let pages = 0;
  for (let i = 0; i < book.pages; i++) {
    const page = await get('pages', `${book.id}:${i}`).catch(() => null);
    const lines = (page?.bubbles || []).map((b) => (own ? b.text : b.translations?.[to])).filter(Boolean);
    if (!page?.bubbles || (page.bubbles.length && !lines.length)) continue;
    pages++;
    for (const line of lines) {
      const parts = splitWords(line, lang);
      let at = 0;
      let skip = 0;
      for (const part of parts) {
        const from = at;
        at += part.length;
        if (from < skip || !isWord(part) || /\d/.test(part) || /(.)\1\1/u.test(part)) continue;
        let match = lang === 'ja' ? undefined : seen.get(part);
        if (match === undefined) {
          match = (letter && spoken(letter, part)) || (await analyze(lang, line, from, part).catch(() => []))[0] || null;
          const bare = plain(part).replace(/^(?:و|يا)(?=.{3})/, '');
          if (names.has(plain(part)) || names.has(bare) || (match && names.has(plain(match.word)) && /^\p{Lu}/u.test(part))) match = null;
          if (lang !== 'ja') seen.set(part, match);
        }
        if (!match?.word) continue;
        if (lang === 'ja' && match.length > part.length) skip = from + match.length;
        const key = plain(match.word);
        const was = found.get(key);
        if (was) was.count++;
        else found.set(key, { word: match.word, count: 1, meaning: match.meaning || '', reading: match.reading && match.reading !== match.word ? match.reading : '', seen: match.seen || part, parts: match.parts || null, line, page: i });
      }
    }
    if (pages % 3 === 0) await breathe();
    if (!still()) return null;
  }
  return { lang, pages, of: book.pages, words: [...found.values()].sort((a, b) => b.count - a.count) };
}

/** { all, known, learning, share, soon }: shares are out of a hundred. `cards` are the saved words and `learned` tells which are known by heart. */
export function score(list, lang, cards, learned) {
  const saved = new Map(cards.filter((w) => w.lang === lang).map((w) => [plain(w.word), w]));
  let known = 0;
  let learning = 0;
  for (const word of list) {
    const key = plain(word);
    const card = saved.get(key);
    if (setOf(lang).has(key) || (card && learned(card))) known++;
    else if (card) learning++;
  }
  const all = list.length;
  return { all, known, learning, share: all ? Math.round((known / all) * 100) : 0, soon: all ? Math.round((learning / all) * 100) : 0 };
}
/** Short words for it. A tiny percentage says little, so then it says how many. */
export const inWords = ({ all, known, learning, share }) => (!all ? '' : !known && !learning ? `${all} words, none logged yet` : share < 5 ? `${known + learning} of your words` : `${share}% known`);

/** A ring that fills up: solid for known, lighter for being learned. */
export function ring({ all, known, learning }, size = 28) {
  const round = 2 * Math.PI * 10;
  const part = (n) => (all ? (n / all) * round : 0);
  const node = el('i', { className: 'ring', innerHTML: `<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="10"/><circle class="soon" cx="13" cy="13" r="10" stroke-dasharray="${part(known + learning)} ${round}"/><circle class="done" cx="13" cy="13" r="10" stroke-dasharray="${part(known)} ${round}"/></svg>` });
  node.style.setProperty('--size', `${size}px`);
  return node;
}
