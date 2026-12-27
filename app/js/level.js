// How hard a title is to read, worked out from its own words: how common they are and how much is said
// at once. 0 is beginner and 4 advanced. It is an estimate, so it is only made from enough text.
import { splitWords, isWord } from './ocr.js';
import { loadPacked } from './packed.js';

let lists = null;
const common = async (lang) => {
  lists ||= loadPacked('common');
  lists.catch(() => { lists = null; });
  const words = (await lists)[lang];
  return words && new Map(words.map((w, i) => [w, i]).reverse());
};
const ENOUGH = 50; // words

function rankOf(word, ranks, lang) {
  const low = word.toLowerCase().replace('’', "'");
  if (ranks.has(low)) return ranks.get(low);
  if (lang === 'en') for (const base of [low.replace(/'s$|'$/, ''), low.replace(/s$/, ''), low.replace(/ed$/, ''), low.replace(/d$/, ''), low.replace(/ing$/, ''), low.replace(/ing$/, 'e'), low.replace(/in'?$/, 'ing')]) if (ranks.has(base)) return ranks.get(base);
  // Korean and Japanese pieces carry endings, so the longest known beginning stands for the word.
  if (/ja|ko|zh/.test(lang)) for (let n = low.length - 1; n > 0; n--) if (ranks.has(low.slice(0, n))) return ranks.get(low.slice(0, n)) + (low.length - n > 2 ? 1500 : 0);
  return 12000;
}

/** Texts are speech bubbles or paragraphs. Resolves with 0 to 4, or null when there is too little to go by. */
export async function levelFrom(texts, lang) {
  const ranks = await common(lang).catch(() => null);
  if (!ranks) return null;
  const count = new Map();
  let total = 0;
  let lines = 0;
  for (const text of texts) {
    const words = splitWords(text, lang).filter(isWord);
    if (!words.length) continue;
    lines++;
    total += words.length;
    for (const w of words) count.set(w.toLowerCase(), (count.get(w.toLowerCase()) || 0) + 1);
  }
  if (total < ENOUGH) return null;
  const kinds = [...count].map(([w, n]) => ({ rank: rankOf(w, ranks, lang), n })).filter(({ rank, n }) => !(rank === 12000 && n > 2)); // names come up again and again
  const rare = kinds.filter((k) => k.rank > 2000).length / kinds.length;
  const odd = kinds.filter((k) => k.rank > 6000).length / kinds.length;
  const long = total / lines / ({ ja: 1.35, zh: 1.1 }[lang] || 1);
  const score = rare * 6 + odd * 4 + Math.min(long, 26) / 9;
  return { level: [1.6, 2.5, 3.5, 4.7].filter((edge) => score > edge).length, score: Math.round(score * 100) / 100, rare, odd, long };
}
