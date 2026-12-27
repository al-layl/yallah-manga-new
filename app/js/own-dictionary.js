// Dictionaries the reader brings, in the Yomitan format (a ZIP of term banks). They stay on this device.
import { all, put, remove } from './db.js';
import { newId } from './ui.js';

const problem = (message) => Object.assign(new Error(message), { plain: true });
const CODES = { ara: 'ar', jpn: 'ja', eng: 'en', spa: 'es', fra: 'fr', fre: 'fr', por: 'pt', deu: 'de', ger: 'de', kor: 'ko', zho: 'zh', chi: 'zh' };
let kept = [];
let ready = new Map(); // id -> Map of folded word -> entries

export const plainWord = (word) => word.normalize('NFC').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى$/, 'ي');
export const ownDictionaries = () => kept;
export async function loadOwn() { kept = await all('dictionaries'); }

/** A definition is text, or a tree of text with styling. */
const textOf = (node) => (typeof node === 'string' ? node : Array.isArray(node) ? node.map(textOf).filter(Boolean).join(' ') : node && typeof node === 'object' ? (node.type === 'text' ? node.text : node.type === 'image' ? '' : textOf(node.content)) : '');
function guessLanguage(words) {
  const text = words.join('');
  if (/[\u0600-\u06ff]/.test(text)) return 'ar';
  if (/[\u3040-\u30ff]/.test(text)) return 'ja';
  if (/[\uac00-\ud7af]/.test(text)) return 'ko';
  return /[\u4e00-\u9fff]/.test(text) ? 'zh' : 'en';
}

export async function addOwn(file) {
  let zip;
  try { zip = await JSZip.loadAsync(file); } catch { throw problem('That file isn’t a ZIP.'); }
  const read = async (name) => { try { return JSON.parse(await zip.file(name).async('string')); } catch { return null; } };
  const index = await read('index.json');
  const banks = Object.keys(zip.files).filter((n) => /(^|\/)term_bank_\d+\.json$/.test(n));
  if (!index?.title || !banks.length) throw problem('That isn’t a Yomitan dictionary. It needs an index and term banks.');
  if (kept.some((d) => d.title === index.title && d.revision === index.revision)) throw problem(`${index.title} is already here.`);
  const rows = [];
  for (const name of banks) for (const row of (await read(name)) || []) {
    if (!Array.isArray(row) || typeof row[0] !== 'string') continue;
    const meaning = (Array.isArray(row[5]) ? row[5] : [row[5]]).map(textOf).map((s) => s.trim()).filter(Boolean).join('\n').slice(0, 600);
    if (meaning) rows.push([row[0], typeof row[1] === 'string' ? row[1] : '', meaning]);
  }
  if (!rows.length) throw problem('That dictionary has no words the app can read.');
  const dictionary = { id: newId(), title: String(index.title).slice(0, 80), revision: index.revision, lang: CODES[index.sourceLanguage] || (/^[a-z]{2}$/.test(index.sourceLanguage || '') ? index.sourceLanguage : guessLanguage(rows.slice(0, 200).map((r) => r[0]))), count: rows.length, rows };
  await put('dictionaries', dictionary);
  kept = [...kept, dictionary];
  return dictionary;
}
export async function removeOwn(dictionary) {
  await remove('dictionaries', dictionary.id);
  kept = kept.filter((d) => d !== dictionary);
  ready.delete(dictionary.id);
}

// Small words that Arabic writes onto the front and back of others.
const inside = (word, lang) => {
  const out = [word];
  if (lang !== 'ar') return out;
  for (const front of ['', 'و', 'ف', 'ب', 'ل', 'ع', 'ه', 'ال', 'وال', 'بال', 'عال', 'هال', 'لل', 'م', 'عم ب', 'ح', 'رح ']) if (word.startsWith(front)) for (const back of ['', 'ي', 'ك', 'ه', 'ها', 'نا', 'كم', 'كن', 'هم', 'هن', 'ني', 'ش', 'ين', 'ات', 'وا', 'ة']) {
    const stem = word.slice(front.length, back ? -back.length : undefined);
    if (word.endsWith(back) && stem.length > 2 && !out.includes(stem)) out.push(stem);
  }
  return out;
};
/** Entries for a word: [{ word, reading, meaning }], the exact spelling first. */
export function lookInOwn(lang, seen) {
  const found = [];
  for (const d of kept.filter((x) => x.lang === lang)) {
    if (!ready.has(d.id)) {
      const map = new Map();
      for (const row of d.rows) { const key = plainWord(row[0]); if (!map.has(key)) map.set(key, []); map.get(key).push(row); }
      ready.set(d.id, map);
    }
    for (const form of inside(plainWord(seen), lang)) {
      const rows = ready.get(d.id).get(form);
      if (rows) { found.push(...rows.slice(0, 4).map(([word, reading, meaning]) => ({ word, reading, meaning }))); break; }
    }
  }
  return found;
}
