// What endings and small attached words do to the word they are on.
// A part is { text, kind, note }. Kinds set the colour:
// core, time, who, not, mood (can, want, if, polite), join (the, and, in, particles), form (number, gender, degree).

const part = (text, kind, note) => ({ text, kind, note });
export const core = (text, note = '') => part(text, 'core', note);

const bare = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC').toLowerCase();
function shared(a, b) {
  let n = 0;
  while (n < a.length && n < b.length && bare(a[n]) === bare(b[n])) n++;
  return n;
}
// The consonants that stay when a stem changes its vowel or spelling (pierd-, perd-).
const bones = (s) => bare(s).replace(/ß/g, 'ss').replace(/qu/g, 'k').replace(/gu(?=[ei])/g, 'g').replace(/[cz]/g, 'k').replace(/j/g, 'g').replace(/[aeiouyäöü]/g, '').replace(/(.)\1/g, '$1');
const sameStem = (a, b) => a && b && bare(a[0]) === bare(b[0]) && (bare(a) === bare(b) || (bones(a) === bones(b) && bones(a).length > 0));

/* ---------- Verb tables ---------- */

const WHO = ['I', 'you', 'he, she or it', 'we', 'you all', 'they'];
function table(...rows) {
  const map = new Map();
  for (const [endings, time, plain] of rows) {
    endings.split('|').forEach((ending, i) => {
      const note = plain ? time : `${WHO[i]}, ${time}`;
      const old = map.get(ending);
      if (!old) map.set(ending, note);
      else if (!old.includes(note) && old.split(' / ').length < 3) map.set(ending, `${old} / ${note}`);
    });
  }
  return map;
}
const NOW = 'present';
const PAST = 'past';
const USED = 'was doing, used to';
const WILL = 'will';
const WOULD = 'would';
const WISH = 'after wishes, doubts, “that”';

const ROMANCE = {
  es: {
    ar: table(['o|as|a|amos|áis|an', NOW], ['é|aste|ó|amos|asteis|aron', PAST], ['aba|abas|aba|ábamos|abais|aban', USED], ['e|es|e|emos|éis|en', WISH], ['ara|aras|ara|áramos|arais|aran', 'past, after wishes and “if”'], ['ando', '-ing, happening now', 1], ['ado', 'done (-ed)', 1], ['ada', 'done (-ed), feminine', 1], ['ados|adas', 'done (-ed), plural', 1], ['ad', 'command to several people', 1]),
    er: table(['o|es|e|emos|éis|en', NOW], ['í|iste|ió|imos|isteis|ieron', PAST], ['ía|ías|ía|íamos|íais|ían', USED], ['a|as|a|amos|áis|an', WISH], ['iera|ieras|iera|iéramos|ierais|ieran', 'past, after wishes and “if”'], ['iendo|yendo', '-ing, happening now', 1], ['ido|ído', 'done (-ed)', 1], ['ida|ída', 'done (-ed), feminine', 1], ['idos|idas', 'done (-ed), plural', 1], ['ed|id', 'command to several people', 1]),
    future: table(['é|ás|á|emos|éis|án', WILL], ['ía|ías|ía|íamos|íais|ían', WOULD]),
    strong: [/^(pud|quis|hic|hiz|vin|hub|sup|cup|traj|dij|tuv|estuv|anduv|pus|produj|conduj)/, table(['e|iste|o|imos|isteis|ieron', PAST], ['|||||eron', PAST])],
  },
  pt: {
    ar: table(['o|as|a|amos|ais|am', NOW], ['ei|aste|ou|amos|astes|aram', PAST], ['ava|avas|ava|ávamos|áveis|avam', USED], ['e|es|e|emos|eis|em', WISH], ['asse|asses|asse|ássemos|ásseis|assem', 'past, after wishes and “if”'], ['ando', '-ing, happening now', 1], ['ado', 'done (-ed)', 1], ['ada', 'done (-ed), feminine', 1], ['ados|adas', 'done (-ed), plural', 1]),
    er: table(['o|es|e|emos|eis|em', NOW], ['i|este|eu|emos|estes|eram', PAST], ['i|iste|iu|imos|istes|iram', PAST], ['ia|ias|ia|íamos|íeis|iam', USED], ['a|as|a|amos|ais|am', WISH], ['esse|esses|esse|êssemos|êsseis|essem', 'past, after wishes and “if”'], ['isse|isses|isse|íssemos|ísseis|issem', 'past, after wishes and “if”'], ['endo|indo', '-ing, happening now', 1], ['ido', 'done (-ed)', 1], ['ida', 'done (-ed), feminine', 1], ['idos|idas', 'done (-ed), plural', 1]),
    future: table(['ei|ás|á|emos|eis|ão', WILL], ['ia|ias|ia|íamos|íeis|iam', WOULD]),
    strong: [/^(fiz|diss|troux|soub|pud|quis|tiv|estiv|vi|pus|houv)/, table(['|este|e|emos|estes|eram', PAST])],
  },
  fr: {
    er: table(['e|es|e|ons|ez|ent', NOW], ['ais|ais|ait|ions|iez|aient', USED], ['ai|as|a|âmes|âtes|èrent', 'past (in writing)'], ['é', 'done (-ed)', 1], ['ée', 'done (-ed), feminine', 1], ['és|ées', 'done (-ed), plural', 1], ['ant', '-ing', 1]),
    ir: table(['is|is|it|issons|issez|issent', NOW], ['s|s|t|ons|ez|ent', NOW], ['issais|issais|issait|issions|issiez|issaient', USED], ['ais|ais|ait|ions|iez|aient', USED], ['i', 'done (-ed)', 1], ['ie|ies', 'done (-ed), feminine', 1], ['u|ue|us|ues', 'done (-ed)', 1], ['issant|ant', '-ing', 1], ['e|es', WISH, 1]),
    re: table(['s|s||ons|ez|ent', NOW], ['ais|ais|ait|ions|iez|aient', USED], ['u', 'done (-ed)', 1], ['ue', 'done (-ed), feminine', 1], ['us|ues', 'done (-ed), plural', 1], ['ant', '-ing', 1], ['e|es', WISH, 1]),
    future: table(['ai|as|a|ons|ez|ont', WILL], ['ais|ais|ait|ions|iez|aient', WOULD]),
  },
};

// Splits `seen` into a stem that belongs to `stem` and the longest ending in the table.
function fit(seen, stem, endings) {
  let best = null;
  for (const [ending, note] of endings) {
    if (!ending || !seen.endsWith(ending) || seen.length <= ending.length) continue;
    const front = seen.slice(0, seen.length - ending.length);
    if (!sameStem(front, stem)) continue;
    const score = shared(front, stem) * 2 - Math.abs(front.length - stem.length) + ending.length / 10;
    if (!best || score > best.score) best = { score, front, ending, note };
  }
  return best;
}

const NOUN_ENDINGS = {
  es: new Map([['s', 'plural'], ['es', 'plural'], ['a', 'feminine'], ['as', 'feminine, plural'], ['os', 'plural'], ['ito', 'little, dear'], ['ita', 'little, dear'], ['ísimo', 'extremely'], ['ísima', 'extremely'], ['mente', '-ly, in that way']]),
  pt: new Map([['s', 'plural'], ['es', 'plural'], ['a', 'feminine'], ['as', 'feminine, plural'], ['os', 'plural'], ['ões', 'plural'], ['inho', 'little, dear'], ['inha', 'little, dear'], ['mente', '-ly, in that way']]),
  fr: new Map([['s', 'plural'], ['x', 'plural'], ['aux', 'plural'], ['e', 'feminine'], ['es', 'feminine, plural'], ['le', 'feminine'], ['les', 'feminine, plural'], ['ne', 'feminine'], ['nes', 'feminine, plural']]),
};
const CLITICS = {
  es: [['selo', 'it to him, her or them'], ['sela', 'it to him, her or them'], ['melo', 'it to me'], ['mela', 'it to me'], ['telo', 'it to you'], ['tela', 'it to you'], ['nos', 'us'], ['les', 'to them'], ['los', 'them'], ['las', 'them'], ['me', 'me'], ['te', 'you'], ['se', 'himself, herself, each other'], ['lo', 'it, him'], ['la', 'it, her'], ['le', 'to him or her'], ['os', 'you all']],
};
const ELIDED = { l: 'the', d: 'of, from', j: 'I', n: 'not (with pas)', qu: 'that', s: 'himself, herself, itself', t: 'you', m: 'me', c: 'this, it' };

export function romance(lang, seen, base, isVerb) {
  if (seen === base) return [core(seen)];
  const t = ROMANCE[lang];
  if (isVerb && /(ar|er|ir|ír|or|re|oir)$/.test(base)) {
    let kind = base.slice(-2);
    if (kind === 'ír' || (kind === 'ir' && lang !== 'fr') || kind === 'or') kind = 'er';
    const stem = base.slice(0, -2);
    // Will and would are built on the whole verb.
    const whole = lang === 'fr' && base.endsWith('re') ? base.slice(0, -1) : base;
    if (seen.startsWith(whole) && t.future.has(seen.slice(whole.length))) return [core(whole), part(seen.slice(whole.length), 'time', t.future.get(seen.slice(whole.length)))];
    if (t.strong) {
      const m = seen.match(t.strong[0]);
      const note = m && t.strong[1].get(seen.slice(m[0].length));
      if (note) return seen.length > m[0].length ? [core(m[0], 'special past stem'), part(seen.slice(m[0].length), 'time', note)] : [core(seen, `past of ${base}`)];
    }
    const found = fit(seen, stem, t[kind] || t.er);
    if (found) return [core(found.front, bare(found.front) === bare(stem) ? '' : 'its spelling shifts a little'), part(found.ending, 'time', found.note)];
    for (const [text, note] of CLITICS[lang] || []) {
      if (!seen.endsWith(text) || seen.length < text.length + 2) continue;
      const rest = seen.slice(0, -text.length);
      const plain = rest.normalize('NFD').replace(/\u0301/g, '').normalize('NFC');
      if (plain === base) return [core(rest), part(text, 'who', note)];
      const inner = fit(plain, stem, t[kind] || t.er);
      if (inner) return [core(inner.front), part(rest.slice(inner.front.length), 'time', inner.note), part(text, 'who', note)];
    }
    return null;
  }
  const stem = base.replace(/[oae]$/, '');
  for (const root of [base, stem]) {
    if (!seen.startsWith(root) || seen === root) continue;
    const note = NOUN_ENDINGS[lang].get(seen.slice(root.length));
    if (note) return [core(root), part(seen.slice(root.length), 'form', note)];
  }
  const found = fit(seen, stem, NOUN_ENDINGS[lang]);
  return found ? [core(found.front), part(found.ending, 'form', found.note)] : null;
}

export function elision(seen) {
  const m = seen.match(/^(qu|[ldjnstmc])['’](.+)$/i);
  return m && { part: part(`${m[1]}’`, 'join', ELIDED[m[1].toLowerCase()]), rest: m[2] };
}

/* ---------- German ---------- */

const DE_VERB = table(['e|st|t|en|t|en', NOW], ['e|est|et|en|et|en', NOW], ['te|test|te|ten|tet|ten', PAST], ['ete|etest|ete|eten|etet|eten', PAST]);
const DE_NOUN = new Map([['e', 'plural (or “to the”)'], ['er', 'plural'], ['n', 'plural (or a case ending)'], ['en', 'plural (or a case ending)'], ['ern', 'plural, after “to” words'], ['s', 'plural, or “of the”'], ['es', '“of the”'], ['chen', 'little, dear']]);
const DE_ADJ = new Map([['e', 'agrees with its noun'], ['en', 'agrees with its noun'], ['er', 'agrees with its noun, or “more”'], ['es', 'agrees with its noun'], ['em', 'agrees with its noun'], ['ere', 'more'], ['eren', 'more'], ['ste', 'most'], ['sten', 'most']]);
const DE_FRONT = /^(ab|an|auf|aus|bei|ein|fest|her|hin|los|mit|nach|vor|weg|zu|zurück|zusammen|um|unter|über|weiter)(?=.{3})/;

export function german(seen, base, kind) {
  if (seen === base) return [core(seen)];
  if (kind === 'v') {
    const front = base.match(DE_FRONT)?.[0] || '';
    const stem = base.slice(front.length).replace(/e?n$/, '');
    let rest = seen;
    const parts = [];
    if (front && seen.startsWith(front)) { parts.push(part(front, 'form', 'separable part of the verb')); rest = seen.slice(front.length); }
    if (rest.startsWith('zu') && rest.slice(2) === base.slice(front.length)) return [...parts, part('zu', 'join', 'to'), core(rest.slice(2))];
    if (rest.startsWith('ge') && !stem.startsWith('ge')) {
      const inner = rest.slice(2);
      const end = inner.match(/(et|en|t|n)$/)?.[0] || '';
      if (end && sameStem(inner.slice(0, -end.length), stem)) return [...parts, part('ge', 'time', 'done (together with the ending)'), core(inner.slice(0, -end.length)), part(end, 'time', 'done (-ed)')];
    }
    const found = fit(rest, stem, DE_VERB);
    if (found) return [...parts, core(found.front, bare(found.front) === bare(stem) ? '' : 'the vowel changes'), part(found.ending, 'time', found.note)];
    if (sameStem(rest, stem) && rest !== stem) return [...parts, core(rest, 'past: the vowel changes')];
    return null;
  }
  const endings = kind === 'a' ? DE_ADJ : DE_NOUN;
  const found = fit(seen, base, endings) || (/e$/.test(base) ? fit(seen, base.slice(0, -1), endings) : null);
  if (found) return [core(found.front, found.front === base ? '' : 'the vowel changes'), part(found.ending, 'form', found.note)];
  return sameStem(seen, base) ? [core(seen, 'plural: the vowel changes')] : null;
}

/* ---------- English ---------- */

const EN_SHORT = [["n't", 'not', 'not'], ["'ll", 'time', 'will'], ["'re", 'join', 'are'], ["'ve", 'time', 'have'], ["'m", 'join', 'am'], ["'d", 'time', 'would, or had'], ["'s", 'join', 'is, has, or belongs to']];
const EN_PAST = new Set('was were went forgot saw came took gave got made said knew thought told felt left lost found kept brought bought caught taught fought sought began ran sang swam drank rang sank ate fell flew grew threw drew blew wore tore broke spoke stole woke chose froze drove rode wrote rose stood understood sat met led fed bled fled held heard slept wept swept built sent spent lent bent meant dreamt won shot shook hid bit slid stuck struck swung hung dug spun paid laid sold did had became overcame'.split(' '));
const EN_DONE = new Set('been gone forgotten seen taken given gotten known begun sung swum drunk rung sunk eaten fallen flown grown thrown drawn blown worn torn broken spoken stolen woken chosen frozen driven ridden written risen shaken hidden bitten done'.split(' '));
const EN_ENDINGS = [['ing', 'time', 'happening now'], ['ied', 'time', 'past'], ['ed', 'time', 'past'], ['d', 'time', 'past'], ['iest', 'form', 'most'], ['est', 'form', 'most'], ['ier', 'form', 'more'], ['er', 'form', 'more'], ['ies', 'form', 'plural, or he, she, it does'], ['es', 'form', 'plural, or he, she, it does'], ['s', 'form', 'plural, or he, she, it does']];

export function englishShort(seen) {
  const s = seen.replace('’', "'");
  if (s === "let's") return { rest: 'let', shown: 'let', part: part('’s', 'who', 'us') };
  for (const [text, kind, note] of EN_SHORT) {
    if (!s.endsWith(text) || s.length <= text.length) continue;
    const rest = s.slice(0, -text.length);
    return { rest: { ca: 'can', wo: 'will', sha: 'shall' }[rest] || rest, shown: rest, part: part(text.replace("'", '’'), kind, note) };
  }
  return null;
}
export function english(seen, base) {
  if (seen === base) return [core(seen)];
  if (EN_PAST.has(seen)) return [core(seen, `past of ${base}`)];
  if (EN_DONE.has(seen)) return [core(seen, `the “have …” form of ${base}`)];
  for (const [ending, kind, note] of EN_ENDINGS) {
    if (!seen.endsWith(ending)) continue;
    const front = seen.slice(0, -ending.length);
    const stem = base.replace(/(e|y|ie)$/, '');
    if (ending[0] === 'i' && ending !== 'ing' && front === stem) return [core(`${front}i`, 'y became i'), part(ending.slice(1), kind, note)];
    if (front === base || front === stem || front === base + base.at(-1)) return [core(front), part(ending, kind, note)];
  }
  return null;
}

/* ---------- Arabic ---------- */

export const AR_BEFORE = { و: ['and', 'join'], ف: ['so, then', 'join'], ب: ['with, in, by', 'join'], ل: ['for, to', 'join'], ك: ['like, as', 'join'], س: ['will', 'time'], ال: ['the', 'join'] };
export const AR_AFTER = { ني: 'me', ي: 'my', ك: 'you, your', ه: 'him, his, it', ها: 'her, it', نا: 'us, our', هم: 'them, their', هن: 'them, their (women)', كم: 'you all, your', هما: 'them, their (two)', كما: 'you two, your' };
const AR_PRESENT = { أ: 'I', ت: 'you, or she', ي: 'he, or they', ن: 'we' };
const AR_PAST_END = { ت: 'I, you or she; past', نا: 'we, past', وا: 'they, past', تم: 'you all, past', تما: 'you two, past', تن: 'you all (women), past', ن: 'they (women), past', ا: 'they two, past' };
const AR_PRESENT_END = { ون: 'several people', وا: 'several people', ين: 'you (woman)', ان: 'two people', ن: 'several women', ي: 'you (woman)' };
const AR_NOUN_END = { ات: 'plural (feminine)', ون: 'plural', ين: 'plural, or two', ان: 'two', ة: 'feminine', تان: 'two', تين: 'two', ا: 'adverb or object ending' };

const arBones = (s) => s.replace(/[اوىيءأإآئؤ]/g, '').replace(/ة$/, '');
export function arabicInside(stem, base, isVerb) {
  if (stem === base) return [core(stem)];
  if (isVerb) {
    const first = AR_PRESENT[stem[0]];
    if (first && (stem[0] === 'أ' || stem[0] !== base[0] || stem.length > base.length)) {
      let rest = stem.slice(1);
      const b = arBones(base);
      const tries = ['', ...Object.keys(AR_PRESENT_END)].filter((e) => rest.endsWith(e) && rest.length - e.length >= 1);
      const end = tries.find((e) => arBones(rest.slice(0, rest.length - e.length)) === b);
      if (end !== undefined) {
        rest = rest.slice(0, rest.length - end.length);
        return [part(stem[0], 'who', `${first}, present`), core(rest), ...(end ? [part(end, 'who', AR_PRESENT_END[end])] : [])];
      }
    }
    for (const [end, note] of Object.entries(AR_PAST_END).sort((a, b) => b[0].length - a[0].length)) {
      if (!stem.endsWith(end) || stem.length - end.length < 2) continue;
      const rest = stem.slice(0, -end.length);
      if (arBones(rest) === arBones(base)) return [core(rest), part(end, 'who', note)];
    }
  }
  for (const [end, note] of Object.entries(AR_NOUN_END).sort((a, b) => b[0].length - a[0].length)) {
    if (!stem.endsWith(end) || stem.length - end.length < 2) continue;
    const rest = stem.slice(0, -end.length);
    if (rest === base || `${rest}ة` === base || arBones(rest) === arBones(base)) return [core(rest), part(end, 'form', note)];
  }
  return null;
}

/* ---------- Korean ---------- */

const KO_PARTICLES = [['에서는', 'at, from (topic)'], ['에서', 'at, from'], ['에게', 'to (a person)'], ['한테', 'to (a person)'], ['까지', 'until, even'], ['부터', 'from, since'], ['처럼', 'like'], ['보다', 'than'], ['으로', 'by, toward'], ['로', 'by, toward'], ['이라고', 'called, saying'], ['라고', 'called, saying'], ['은', 'as for (topic)'], ['는', 'as for (topic)'], ['이', 'does it (subject)'], ['가', 'does it (subject)'], ['을', 'receives it (object)'], ['를', 'receives it (object)'], ['에', 'to, at, in'], ['의', 'of, ’s'], ['도', 'too, even'], ['와', 'and, with'], ['과', 'and, with'], ['랑', 'and, with'], ['만', 'only'], ['들', 'plural', 'form'], ['야', 'is; or calling someone'], ['이야', 'is'], ['요', 'polite', 'mood']];
const KO_ENDINGS = [
  ['습니다', 'mood', 'formal, polite'], ['ㅂ니다', 'mood', 'formal, polite'], ['습니까', 'mood', 'formal question'], ['ㅂ니까', 'mood', 'formal question'],
  ['으세요', 'mood', 'please; polite'], ['세요', 'mood', 'please; polite'], ['어야', 'mood', 'must, only if'], ['아야', 'mood', 'must, only if'],
  ['어서', 'join', 'so, and then'], ['아서', 'join', 'so, and then'], ['여서', 'join', 'so, and then'], ['으니까', 'join', 'because'], ['니까', 'join', 'because'], ['지만', 'join', 'but'], ['는데', 'join', 'but, and (background)'], ['은데', 'join', 'but, and (background)'], ['ㄴ데', 'join', 'but, and (background)'],
  ['으면서', 'join', 'while'], ['면서', 'join', 'while'], ['으면', 'mood', 'if, when'], ['면', 'mood', 'if, when'], ['으려고', 'mood', 'in order to'], ['려고', 'mood', 'in order to'], ['거든', 'mood', 'you see, because'], ['구나', 'mood', 'oh, I see'], ['잖아', 'mood', 'you know'],
  ['었', 'time', 'past'], ['았', 'time', 'past'], ['였', 'time', 'past'], ['ㅆ', 'time', 'past'], ['겠', 'time', 'will, must be'], ['던', 'time', 'used to'],
  ['어요', 'mood', 'polite'], ['아요', 'mood', 'polite'], ['여요', 'mood', 'polite'], ['으시', 'mood', 'respect'], ['시', 'mood', 'respect'], ['요', 'mood', 'polite'],
  ['고', 'join', 'and'], ['는', 'form', 'describes the next word'], ['은', 'form', 'describes the next word'], ['ㄴ', 'form', 'describes the next word'], ['을', 'time', 'that will, to'], ['ㄹ', 'time', 'that will, to'], ['네', 'mood', 'oh! (noticing)'], ['지', 'mood', 'right?; or links to “not”'], ['죠', 'mood', 'right? (polite)'], ['자', 'mood', 'let’s'], ['니', 'mood', 'question'], ['냐', 'mood', 'question'], ['게', 'join', 'so that, -ly'], ['기', 'form', 'makes it a noun (-ing)'], ['도', 'join', 'even'], ['라', 'mood', 'command'], ['다', 'form', 'plain statement'], ['어', 'mood', 'casual, or links on'], ['아', 'mood', 'casual, or links on'], ['여', 'mood', 'casual, or links on'],
];
const JAMO = { '\u11ab': 'ㄴ', '\u11af': 'ㄹ', '\u11b8': 'ㅂ', '\u11bb': 'ㅆ' };
function koreanEnding(stem, seen) {
  const a = [...stem.normalize('NFD')];
  const b = [...seen.normalize('NFD')];
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  let rest = b.slice(n);
  const left = a.slice(n).join('');
  if (left) {
    // Vowels that melted together: 기다리 + 어 is written 기다려.
    const melted = { 'ᅵᅧ': 'ᅥ', 'ᅩᅪ': 'ᅡ', 'ᅮᅯ': 'ᅥ', 'ᅳᅥ': 'ᅥ', 'ᅳᅡ': 'ᅡ', 'ᅡᅢ': 'ᅧ', 'ᅬᅫ': 'ᅥ' }[left + rest[0]];
    if (!melted) return null;
    rest = ['ᄋ', melted, ...rest.slice(1)];
  } else if (JAMO[rest[0]]) return JAMO[rest[0]] + rest.slice(1).join('').normalize('NFC');
  return rest.join('').normalize('NFC');
}
export function korean(seen, base) {
  if (seen === base) return [core(seen)];
  const stem = base.replace(/다$/, '');
  let ending = koreanEnding(stem, seen);
  if (ending === null) return null;
  if (!ending) return [core(stem), part('(어)', 'mood', 'casual, or links on')];
  const parts = [core(stem)];
  while (ending) {
    const hit = KO_ENDINGS.find(([text]) => ending.startsWith(text));
    if (!hit) { parts.push(part(ending, 'form', 'ending')); break; }
    parts.push(part(...hit));
    ending = ending.slice(hit[0].length);
  }
  return parts;
}
export function koreanParticles(seen, known) {
  for (const [text, note, kind = 'join'] of [...KO_PARTICLES].sort((a, b) => b[0].length - a[0].length)) {
    if (!seen.endsWith(text) || seen.length <= text.length) continue;
    const rest = seen.slice(0, -text.length);
    if (known(rest)) return { rest, parts: [part(text, kind, note)] };
    const inner = rest.length > 1 && koreanParticles(rest, known);
    if (inner) return { rest: inner.rest, parts: [...inner.parts, part(text, kind, note)] };
  }
  return null;
}

/* ---------- Chinese ---------- */

export const ZH_AFTER = { 了: ['time', 'done, or a change'], 过: ['time', 'have ever done'], 過: ['time', 'have ever done'], 着: ['time', 'ongoing'], 著: ['time', 'ongoing'], 们: ['form', 'plural (people)'], 們: ['form', 'plural (people)'], 咗: ['time', 'done (Cantonese)'], 緊: ['time', 'happening now (Cantonese)'], 哋: ['form', 'plural (Cantonese)'] };
export const attach = (text, [kind, note]) => part(text, kind, note);

/* ---------- Japanese ---------- */

const JA_TOKENS = [
  ['させられ', 'who', 'be made to'], ['され', 'who', 'be made to, or is done to'], ['される', 'who', 'be made to, or is done to'], ['られ', 'mood', 'can, or is done to'], ['させ', 'who', 'make or let someone'], ['せ', 'who', 'make or let someone'], ['れ', 'who', 'is done to (passive)'],
  ['られる', 'mood', 'can, or is done to'], ['させる', 'who', 'make or let someone'], ['せる', 'who', 'make or let someone'], ['れる', 'who', 'is done to (passive)'],
  ['なければ', 'not', 'if not'], ['なきゃ', 'not', 'must (if not…)'], ['なくちゃ', 'not', 'must (if not…)'], ['なかっ', 'not', 'not'], ['なくて', 'not', 'not, and so'], ['ないで', 'not', 'without; don’t'], ['なく', 'not', 'not'], ['ない', 'not', 'not'], ['ねえ', 'not', 'not (rough)'], ['ねぇ', 'not', 'not (rough)'], ['ずに', 'not', 'without'], ['ず', 'not', 'not (literary)'], ['ぬ', 'not', 'not (old)'],
  ['ましょう', 'mood', 'let’s (polite)'], ['ません', 'not', 'not (polite)'], ['でした', 'time', 'past (polite)'], ['まし', 'mood', 'polite'], ['ます', 'mood', 'polite'],
  ['たかっ', 'mood', 'want to'], ['たく', 'mood', 'want to'], ['たい', 'mood', 'want to'], ['たがる', 'mood', 'seems to want to'], ['たら', 'mood', 'if, when'], ['だら', 'mood', 'if, when'], ['たり', 'join', 'do things like'], ['だり', 'join', 'do things like'],
  ['しまう', 'mood', 'completely, or sadly'], ['しまっ', 'mood', 'completely, or sadly'], ['ちゃう', 'mood', 'completely, or oops'], ['ちゃっ', 'mood', 'completely, or oops'], ['じゃう', 'mood', 'completely, or oops'], ['じゃっ', 'mood', 'completely, or oops'], ['ちゃ', 'join', 'if you do (casual)'], ['じゃ', 'join', 'if you do (casual)'],
  ['ください', 'mood', 'please'], ['くれる', 'who', 'does it for me'], ['くれ', 'who', 'do it for me'], ['もらう', 'who', 'get someone to'], ['もらっ', 'who', 'get someone to'], ['おく', 'mood', 'in advance'], ['おい', 'mood', 'in advance'], ['みる', 'mood', 'try and see'], ['み', 'mood', 'try and see'], ['くる', 'mood', 'coming to be'], ['き', 'mood', 'coming to be'], ['いく', 'mood', 'going on'], ['いっ', 'mood', 'going on'], ['ある', 'time', 'left done'],
  ['いる', 'time', 'happening now'], ['い', 'time', 'happening now'],
  ['なさい', 'mood', 'command (firm)'], ['ながら', 'join', 'while'], ['やすい', 'form', 'easy to'], ['にくい', 'form', 'hard to'], ['すぎる', 'form', 'too much'], ['すぎ', 'form', 'too much'], ['そう', 'mood', 'looks like'], ['よう', 'mood', 'let’s, will'], ['かっ', 'time', 'past link'], ['ければ', 'mood', 'if'], ['くない', 'not', 'not'], ['くなかっ', 'not', 'not'], ['くなる', 'form', 'become'], ['くて', 'join', 'and, so'], ['く', 'form', '-ly'], ['さ', 'form', '-ness'], ['ろ', 'mood', 'command'],
  ['た', 'time', 'past'], ['だ', 'time', 'past'], ['て', 'join', 'links on; or a request'], ['で', 'join', 'links on; or a request'], ['ば', 'mood', 'if'], ['も', 'join', 'even if'], ['う', 'mood', 'let’s, will'],
].sort((a, b) => b[0].length - a[0].length);
const E_ROW = 'えけげせてねべめれ';
const JA_SHIFT = { る: 'らりれろっ', う: 'わいえおっ', く: 'かきけこいっ', ぐ: 'がぎげごい', す: 'さしせそ', つ: 'たちてとっ', ぬ: 'なにねのん', ぶ: 'ばびべぼん', む: 'まみめもん' };

function jaTail(tail, before) {
  if (!tail) return [];
  // て or で, then る or た: the い of いる has been dropped.
  if (/[てで]$/.test(before) && (tail === 'る' || tail === 'ます')) return tail === 'る' ? [part('る', 'time', 'happening now')] : [part('ます', 'mood', 'polite, happening now')];
  if (E_ROW.includes(before.at(-1)) && tail === 'る') return [part('る', 'mood', 'can')];
  if (tail === 'ん') return [part('ん', 'not', 'not (casual)')];
  if (tail === 'る') return [part('る', 'form', 'plain ending')];
  for (const [text, kind, note] of JA_TOKENS) {
    if (!tail.startsWith(text)) continue;
    const rest = jaTail(tail.slice(text.length), before + text);
    if (rest) return [part(text, kind, note), ...rest];
  }
  return null;
}
export function japanese(seen, base) {
  if (seen === base) return [core(seen)];
  if (base.length > 2 && base.endsWith('する') && seen.startsWith(base.slice(0, -2))) base = base.slice(0, -2);
  let n = shared(seen, base);
  if (!n) n = 1; // する and 来る change even their first letter
  const whole = seen.slice(0, n);
  const tail = seen.slice(n);
  if (!tail) return [core(seen)];
  const noun = n === base.length;
  if (noun && /^(し|さ|す|せ|で)/.test(tail)) {
    const rest = tail === 'する' ? [] : jaTail(tail.slice(1), tail[0]);
    if (rest) return [core(whole), part(tail === 'する' ? 'する' : tail[0], 'form', 'do (from する)'), ...rest];
  }
  // Verbs like 食べる and 見る simply drop る. In the others the last sound shifts: 帰る, 帰ろ + う.
  const drops = base.endsWith('い') || /[いきぎしじちにひびみりえけげせぜてでねへべめれ見着寝出煮似経得来]る$/.test(base) || base === 'する';
  const straight = base.endsWith('る') || base.endsWith('い') ? jaTail(tail, whole) : null;
  const shifts = (JA_SHIFT[base.at(-1)] || '').includes(tail[0]);
  const shifted = !shifts ? null : tail.length > 1 ? jaTail(tail.slice(1), whole + tail[0]) : E_ROW.includes(tail) ? [] : null;
  if (straight && (drops || !shifted)) return [core(whole), ...straight];
  if (!shifted) return null;
  return tail.length === 1 ? [core(whole), part(tail, 'mood', 'command')] : [core(whole + tail[0]), ...shifted];
}
