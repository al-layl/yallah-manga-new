// What a word in the translation means, worked out from the sentence it came from.
import { splitWords, isWord } from './ocr.js';
import { lookUp } from './dict.js';
import { languageOf } from './dialects.js';

// Ignores case, accents, vowel marks and the Arabic "the", so that near forms match.
const plain = (word) => word.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/^(وال|بال|لل|ال)(?=..)/, '');

function near(a, b) {
  if (a === b) return 1;
  let same = 0;
  while (same < Math.min(a.length, b.length) && a[same] === b[same]) same++;
  const share = same / Math.max(a.length, b.length);
  return (same >= 3 && share >= 0.6) || (same >= 4 && share >= 0.5) ? share : 0;
}

// Words that only hold an English sentence together say little on a card.
const SMALL = new Set(['the', 'a', 'an', 'of', 'to', 'is', 'are', 'was', 'were', 'be', 'do', 'did', 'does']);

export async function glossFor({ word, bubble, from, to }) {
  const { words } = bubble.matches[to];
  const wanted = plain(word);

  // Japanese manga read in English: find the Japanese word whose meaning this is.
  if (languageOf(to) === 'en' && from === 'ja') {
    // Little words such as “the” and “let’s” have no Japanese word of their own.
    if (SMALL.has(wanted) || /['’]/.test(wanted)) return null;
    let best = null;
    let at = 0;
    for (const part of splitWords(bubble.text, 'ja')) {
      if (isWord(part)) {
        const [match] = await lookUp(bubble.text, at);
        for (const sense of match ? match.meaning.toLowerCase().split(/[^a-z']+/) : []) {
          const score = SMALL.has(sense) ? 0 : near(wanted, sense);
          if (score > (best?.score || 0)) best = { score, match };
        }
      }
      at += part.length;
    }
    return best && { meaning: best.match.reading && best.match.reading !== best.match.word ? `${best.match.word}（${best.match.reading}）` : best.match.word };
  }

  const scored = words.map(([shown, source]) => ({ source, score: near(wanted, plain(shown)) }));
  const top = Math.max(0, ...scored.map((x) => x.score));
  if (!top) return null;
  let sources = [...new Set(scored.filter((x) => x.score === top).map((x) => x.source))];
  if (sources.length > 1) sources = sources.filter((x) => !SMALL.has(x.toLowerCase())).slice(0, 3);
  const meaning = sources.join(' ');
  return meaning ? { meaning: meaning === 'I' ? meaning : meaning.toLowerCase() } : null;
}
