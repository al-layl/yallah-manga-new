// Looks a held word up the way pop-up dictionaries do: finds the longest match,
// traces it back to its dictionary form, and keeps every change made on the way.
import { firstMeaning } from './first-meanings.js';
import { loadPacked } from './packed.js';
import { lookUp, loadDictionary } from './dict.js';
import * as A from './affixes.js';

const loading = new Map();
export const HAS_DICTIONARY = new Set(['ja', 'ar', 'es', 'fr', 'pt', 'de', 'ko', 'zh', 'en']);

export function loadWords(lang) {
  if (lang === 'ja') return loadDictionary();
  if (!loading.has(lang)) {
    const made = loadPacked(lang).then(({ forms, words }) => {
      const book = { forms, words, folded: null };
      if (lang === 'ar') {
        book.folded = new Map();
        for (const word of Object.keys(words)) { const f = fold(word); if (!book.folded.has(f)) book.folded.set(f, word); }
      }
      return book;
    });
    made.catch(() => loading.delete(lang));
    loading.set(lang, made);
  }
  return loading.get(lang);
}

const own = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const fold = (s) => s.normalize('NFC').replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى$/, 'ي');

function entry(book, word) {
  const found = own(book.words, word);
  return found ? { reading: found[0], senses: found[1] } : { reading: '', senses: [] };
}

// Each finder gives [{ base, parts, cost, kind }]; a lower cost is a simpler explanation.
const finders = {
  en(book, seen) {
    const low = seen.toLowerCase().replace('’', "'");
    const short = A.englishShort(low);
    const word = short ? short.rest : low;
    // “Tired” and “interesting” are words of their own, not only forms of “tire” and “interest”.
    const itself = own(book.words, word)?.[1][0]?.[0] === 'a' && list(own(book.forms, word)).length ? [{ base: word, parts: [A.core(word), ...(short ? [short.part] : [])], cost: -0.2 }] : [];
    return [...itself, ...(list(own(book.forms, word)).length ? list(own(book.forms, word)) : [word]).map((base) => {
      const parts = A.english(word, base) || [A.core(word, `form of ${base}`)];
      if (short) { if (parts.length === 1) parts[0].text = short.shown; parts.push(short.part); }
      return { base, parts, cost: 0 };
    })];
  },
  de(book, seen) {
    const out = [];
    for (const word of new Set([seen, seen.toLowerCase(), seen[0].toUpperCase() + seen.slice(1)])) {
      if (own(book.words, word)) out.push({ base: word, parts: [A.core(seen)], cost: word === seen ? 0 : 0.4 });
      for (const base of list(own(book.forms, word))) {
        const kind = entry(book, base).senses[0]?.[0];
        const parts = A.german(word, base, kind);
        out.push({ base, parts: parts || [A.core(seen, `form of ${base}`)], cost: (parts ? 0.5 : 1) + base.length / 50 });
      }
    }
    return out;
  },
  romance(book, seen, lang) {
    const word = seen.toLowerCase();
    const out = [];
    const cut = lang === 'fr' && A.elision(word);
    const middle = cut ? cut.rest : word;
    for (const base of list(own(book.forms, middle))) {
      const { senses } = entry(book, base);
      const parts = A.romance(lang, middle, base, senses.some(([k]) => k === 'v'));
      out.push({ base, parts: parts || [A.core(middle, `special form of ${base}`)], cost: parts ? 0.3 : 0.6 });
    }
    // Participles have entries of their own, but the verb is the core word.
    const verbal = out.some((x) => x.parts.some((p) => /done \(-ed\)|^-ing/.test(p.note)));
    if (own(book.words, middle)) out.push({ base: middle, parts: [A.core(middle)], cost: verbal ? 0.5 : 0 });
    if (cut) out.forEach((x) => { x.parts = [cut.part, ...x.parts]; });
    return out;
  },
  ar(book, seen) {
    const word = seen.normalize('NFC').replace(/[\u064b-\u0652\u0640]/g, '');
    const out = [];
    const bases = (stem) => {
      const found = [];
      if (own(book.words, stem)) found.push([stem, 0]);
      for (const base of [...list(own(book.forms, stem)), ...list(own(book.forms, fold(stem)))]) found.push([base, 0.4]);
      const same = book.folded.get(fold(stem));
      if (same && same !== stem) found.push([same, stem[0] === 'أ' && same[0] === 'ا' && entry(book, same).senses.some(([k]) => k === 'v') ? 2.6 : 0.2]);
      // أنتظر is أ and نتظر, from انتظر
      if ('أتين'.includes(stem[0]) && stem.length > 2) {
        for (const base of [`ا${stem.slice(1)}`, stem.slice(1)]) {
          const real = own(book.words, base) ? base : book.folded.get(base);
          if (real && entry(book, real).senses.some(([k]) => k === 'v')) found.push([real, 0.5]);
        }
      }
      return found;
    };
    for (const lead of ['', 'ال', 'و', 'ف', 'ب', 'ل', 'ك', 'س', 'وال', 'فال', 'بال', 'كال', 'لل', 'ولل', 'وب', 'ول', 'وس', 'فس', 'فل', 'فب']) {
      if (!word.startsWith(lead)) continue;
      const afterLead = word.slice(lead.length);
      if (lead.endsWith('س') && !'أتين'.includes(afterLead[0])) continue;
      const leads = lead.replace('لل', 'ل+ال').replace(/^([وفبك])(ال)/, '$1+$2').replace(/^([وف])([بلس])/, '$1+$2').split('+').filter(Boolean);
      for (const tail of ['', 'ني', 'ي', 'ك', 'ه', 'ها', 'نا', 'هم', 'هن', 'كم', 'هما', 'كما']) {
        if (tail && (!afterLead.endsWith(tail) || leads.includes('ال'))) continue;
        const stem = tail ? afterLead.slice(0, -tail.length) : afterLead;
        if (stem.length < 2) continue;
        const stems = tail && stem.endsWith('ت') ? [stem, `${stem.slice(0, -1)}ة`] : tail && /[ئؤ]$/.test(stem) ? [`${stem.slice(0, -1)}ء`] : [stem];
        for (const s of stems) {
          for (const [base, extra] of bases(s)) {
            const { senses } = entry(book, base);
            if (leads.includes('ال') && senses.every(([k]) => k === 'v')) continue;
            if (lead.endsWith('س') && !senses.some(([k]) => k === 'v')) continue;
            const verb = senses.some(([k]) => k === 'v');
            const inside = A.arabicInside(s, base, verb && !leads.includes('ال')) || [A.core(s, s === base || fold(s) === fold(base) ? '' : `form of ${base}`)];
            const heart = inside.find((p) => p.kind === 'core').text;
            if (s !== stem && s.endsWith('ة')) inside.at(-1).text = inside.at(-1).text.replace(/ة$/, 'ت');
            const before = leads.map((x, i) => ({ text: x === 'ال' && leads[i - 1] === 'ل' ? 'ل' : x, kind: A.AR_BEFORE[x][1], note: A.AR_BEFORE[x][0] }));
            const after = tail ? [{ text: tail, kind: 'who', note: A.AR_AFTER[tail] }] : [];
            out.push({ base, parts: [...before, ...inside, ...after], cost: extra + (fold(heart) === fold(base) ? 0 : 0.35) + leads.length + (tail ? 1.4 : 0) + (lead === 'ك' || lead === 'ف' ? 0.6 : 0) });
          }
        }
      }
    }
    return out;
  },
  ko(book, seen) {
    const out = [];
    const known = (w) => own(book.words, w) || own(book.forms, w);
    if (own(book.words, seen)) {
      const plain = entry(book, seen).senses.filter(([, text]) => !text.startsWith('see ') && !/\bof [가-힣]/.test(text));
      const other = entry(book, seen).senses.map(([, text]) => text.match(/\bof ([가-힣]+다)\b/)?.[1]).find(Boolean);
      if (other && own(book.words, other)) out.push({ base: other, parts: A.korean(seen, other) || [A.core(seen, `special form of ${other}`)], cost: 1 });
      out.push({ base: seen, parts: [A.core(seen)], cost: plain.length ? 0 : 3 });
    }
    for (const base of list(own(book.forms, seen))) {
      const parts = A.korean(seen, base);
      out.push({ base, parts: parts || [A.core(seen, `form of ${base}`)], cost: parts ? 0.3 : 0.8 });
    }
    const cut = A.koreanParticles(seen, (w) => own(book.words, w));
    if (cut) out.push({ base: cut.rest, parts: [A.core(cut.rest), ...cut.parts], cost: 0.5 });
    if (!out.length) {
      const inner = A.koreanParticles(seen, known);
      for (const base of inner ? list(own(book.forms, inner.rest)) : []) out.push({ base, parts: [...(A.korean(inner.rest, base) || [A.core(inner.rest)]), ...inner.parts], cost: 1 });
    }
    return out;
  },
};
for (const lang of ['es', 'fr', 'pt']) finders[lang] = (book, seen) => finders.romance(book, seen, lang);

function chinese(book, text, from) {
  const out = [];
  for (let length = Math.min(8, text.length - from); length > 0; length--) {
    const seen = text.slice(from, from + length);
    const base = own(book.words, seen) ? seen : list(own(book.forms, seen))[0];
    if (!base || !own(book.words, base)) continue;
    const last = seen.at(-1);
    // 忘了 is 忘 and 了, even where a dictionary lists both together.
    if (length > 1 && A.ZH_AFTER[last]?.[0] === 'time' && own(book.words, seen.slice(0, -1))) continue;
    const next = text[from + length];
    const extra = next && A.ZH_AFTER[next] && !(text.length > from + length + 1 && own(book.words, text.slice(from + length, from + length + 2))) ? next : '';
    out.push({ base, seen: seen + extra, length: length + extra.length, parts: [A.core(seen, seen === base ? '' : `also written ${base}`), ...(extra ? [A.attach(extra, A.ZH_AFTER[extra])] : [])], cost: 10 - length });
  }
  return out;
}

const close = (wanted, senses) => {
  if (!wanted.length) return -1;
  return senses.findIndex(([, text]) => wanted.some((w) => text.toLowerCase().split(/[^a-z]+/).some((t) => t.length > 1 && (t === w || (t.length > 3 && w.startsWith(t.slice(0, Math.max(4, t.length - 1))))))));
};

// Endings are worked out in small letters. Show them the way they stand on the page.
function recase(parts, seen) {
  if (parts.map((p) => p.text).join('').toLowerCase().replace(/’/g, "'") !== seen.toLowerCase().replace(/’/g, "'")) return parts;
  let at = 0;
  const upper = seen.length > 1 && seen === seen.toUpperCase();
  return parts.map((p) => ({ ...p, text: upper ? p.text : seen.slice(at, (at += p.text.length)) }));
}

/** Dictionary entries for the word at `from`, best first:
 *  [{ word, reading, meaning, seen, length, parts }]. `hint` is its English in this
 *  sentence, and `context` the whole sentence in English. */
export async function analyze(lang, text, from, piece, hint = '', context = '') {
  const found = await inDictionary(lang, text, from, piece, hint, context);
  const common = firstMeaning(lang, piece) || (lang === 'en' && found[0] && firstMeaning('en', found[0].word));
  if (common) {
    const same = found.find((m) => m.word.toLowerCase() === common.word.toLowerCase());
    const rest = same ? same.meaning.split('\n').filter((l) => l !== common.meaning) : [];
    const first = { ...(same || found[0] || {}), word: common.word, reading: same?.reading || '', meaning: [common.meaning, ...rest].join('\n'), seen: piece, length: piece.length, parts: same?.parts || null };
    return [first, ...found.filter((m) => m !== same)].slice(0, 6);
  }
  if (found.length) return found;
  // Portuguese puts the pronoun after the verb and drops its r: “combatê-lo” is “combater” with “him”.
  if (lang === 'pt' && /[áêôí]$/i.test(piece) && /^-l[oa]s?/i.test(text.slice(from + piece.length))) {
    const whole = piece.replace(/.$/, (c) => ({ á: 'ar', ê: 'er', ô: 'or', í: 'ir' })[c.toLowerCase()]);
    return (await inDictionary(lang, text, from, whole, hint, context)).map((m) => ({ ...m, seen: piece, length: piece.length, parts: null }));
  }
  return lang === 'de' ? inTwo(text, from, piece, hint, context) : [];
}
/** German writes two words as one. “Gummikörper” is “Gummi”, rubber, and “Körper”, body. */
async function inTwo(text, from, piece, hint, context) {
  if (piece.length < 7) return [];
  const find = async (part) => (part.length < 3 ? null : (await inDictionary('de', text, from, part, hint, context))[0] || (await inDictionary('de', text, from, part[0].toUpperCase() + part.slice(1), hint, context))[0]);
  let best = null;
  for (let i = piece.length - 3; i >= 3; i--) {
    const second = await find(piece.slice(i));
    if (!second) continue;
    const start = piece.slice(0, i);
    const first = await find(start) || (/(s|es|n|en)$/.test(start) ? await find(start.replace(/(es|en|s|n)$/, '')) : null);
    // The most even split is the likeliest one.
    if (first && (!best || Math.abs(i - piece.length / 2) < best.off)) best = { off: Math.abs(i - piece.length / 2), first, second };
  }
  if (!best) return [];
  const say = (m) => m.meaning.split('\n')[0].split(/[;,(]/)[0].trim();
  return [{ word: piece, reading: '', meaning: `${say(best.first)} + ${say(best.second)}\n${best.first.word}: ${say(best.first)}\n${best.second.word}: ${say(best.second)}`, seen: piece, length: piece.length, parts: null }];
}
let defined = null;
/** English with its definitions. The definitions are only for people learning English, so nobody else loads them. */
async function englishBook() {
  defined ||= Promise.all([loadWords('en'), loadPacked('en-defs')]).then(([book, { words }]) => ({ ...book, words }));
  defined.catch(() => { defined = null; });
  return defined.catch(() => loadWords('en'));
}
async function inDictionary(lang, text, from, piece, hint = '', context = '') {
  if (lang === 'ja') {
    return (await lookUp(text, from)).map((m) => ({ ...m, parts: A.japanese(m.seen, m.form) || (/^[\u3040-\u30ff]+$/.test(m.seen) && A.japanese(m.seen, m.reading)) || [A.core(m.seen, `form of ${m.word}`)] }));
  }
  if (!HAS_DICTIONARY.has(lang)) return [];
  const book = lang === 'en' ? await englishBook() : await loadWords(lang);
  // “went” should find an entry that says “to go”.
  const english = lang !== 'en' && (hint || context) ? await loadWords('en').catch(() => null) : null;
  const roots = (words, skip) => [...new Set(words.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 1 && !skip.includes(w))
    .flatMap((w) => [w, ...(english ? list(own(english.forms, w)) : [])]))].filter((w) => !skip.includes(w));
  const wanted = roots(hint, ['the', 'to', 'of', 'an']);
  const around = roots(context, ['the', 'to', 'of', 'an', 'is', 'was', 'be', 'are', 'were', 'do', 'did', 'does', 'have', 'has', 'had', 'it', 'you', 'he', 'she', 'we', 'they', 'my', 'me', 'in', 'on', 'at', 'and', 'or', 'for', 'that', 'this', 'all', 'what', 'where', 'who', 'will']);
  const found = lang === 'zh' ? chinese(book, text, from) : finders[lang](book, piece);
  const seenBases = new Set();
  // “willst” is from “wollen” before it is from “hinwollen”.
  const longer = (x) => lang === 'de' && found.some((y) => y.base.length > 3 && y.base !== x.base && x.base.toLowerCase().endsWith(y.base.toLowerCase()) && !piece.toLowerCase().startsWith(x.base.slice(0, 2).toLowerCase()));
  return found
    .map((x) => {
      const { reading, senses: every } = entry(book, x.base);
      // Names of letters come last: Spanish “te” is a T far less often than “you”.
      const letter = ([, t]) => /\bletter\b|alphabet/i.test(t);
      const senses = [...every.filter((s) => !letter(s)), ...every.filter(letter)];
      const match = close(wanted, senses);
      const ordered = match > 0 ? [senses[match], ...senses.filter((_, i) => i !== match)] : senses;
      // Entries that only point at another word come after that word.
      const pointer = /^see |^my |imperative|verbal noun of|\b(plural|form|participle) of\b/.test(senses[0]?.[1] || '') ? 1.6 : 0;
      const noun = lang === 'de' && ordered[0]?.[0] === 'n';
      // The word lists leave out the hamza. The vowelled spelling has it.
      const spelled = lang === 'ar' && reading ? reading.normalize('NFC').replace(/[\u064b-\u0652\u0670]/g, '') : '';
      const word = spelled && fold(spelled) === fold(x.base) ? spelled : x.base;
      return { word: noun ? word[0].toUpperCase() + word.slice(1) : word, reading, meaning: ordered.map(([, t]) => t).join('\n'), seen: x.seen || piece, length: x.length || piece.length, parts: recase(x.parts, x.seen || piece), cost: x.cost + pointer + (longer(x) ? 2 : 0) - (match >= 0 ? 1.5 : close(around, senses) >= 0 ? 0.5 : 0) };
    })
    .sort((a, b) => a.cost - b.cost)
    .filter((x) => !seenBases.has(x.word) && seenBases.add(x.word))
    .slice(0, 6);
}
