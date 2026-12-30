// Translates a whole page at once with the language model on the phone (brain.js). Everything is put together here:
// what the model is told, the shape its answer must have, the checks on every line, and asking again for the ones that
// failed. Nothing in this file touches the page or the model directly, so tests/scene.mjs can try all of it.
import { LESSON, POLITE, STIFF, voiceOf } from './localize.js';
import { oneSentence } from './order.js';
import { sayingsIn } from './idioms.js';
import { speaksToMany, stock } from './comic-lines.js';
import { lost } from './meaning.js';

const LONG = 40; // bubbles in one go; a page with more is done in parts
const BEFORE = 5; // lines of the page before that go along
const languageOf = (target) => target.split('-')[0];
const SOURCE = { en: 'English', ja: 'Japanese', ko: 'Korean', zh: 'Chinese' };
export const canRead = (lang) => lang in SOURCE;
/** Which letters a language is written in. English letters in an Arabic line are a line left undone. */
const OWN = { ar: /[\u0600-\u06ff]/, ja: /[\u3040-\u30ff\u4e00-\u9fff]/, ko: /[\uac00-\ud7af]/, zh: /[\u4e00-\u9fff]/ };
const letters = (text) => (text.match(/\p{L}/gu) || []).length;
const bare = (text) => text.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');

/** What never changes for a book: how to work, how the language sounds, and one page done well. The model keeps it in mind between pages. */
export function rulesFor(from, target) {
  const voice = voiceOf(target);
  const lesson = LESSON[from];
  return { system: `You localize manga from ${SOURCE[from]} into ${voice.name}, faithfully. What the story says comes first, how smoothly it sounds second.
How it must sound: ${voice.ask}
Rules:
- Read the whole page first. Work out who is talking, to whom, and how they feel.
- Keep the meaning exactly: who does what to whom, when, how many, and every part of a line. "Not" stays "not", a number stays that number, a question stays a question, an order an order, a doubt a doubt.
- Add nothing and leave nothing out: no extra feelings, reasons, names or places. A plain line that is right beats a lively one that says something else.
- Say it the way people there really would. When a saying would sound odd word for word in ${voice.name}, use what people there say to mean the same.
- When somebody asks what they should do and then names something, they are wondering about themselves. It is no order.
- Use the forms for a woman or a man when the page tells who speaks or is spoken to. People answer each other, so who is called by name often speaks next.
- Keep each character's own tone: rude stays rude, shy stays shy, a joke stays funny.
- A line that ends in "..." and the next one that starts with "..." are one sentence in two bubbles. Together they must read as one correct sentence, in the word order of ${voice.name}.
- Do not add swearing that is not there.
- Of two ways that are equally right, take the shorter.
- A noise or a word that breaks off stays one.
- Write names exactly as in the list of names.
- Give every number once, in the same order, with only its translation.`,
  first: `Translate:\n${lesson.map((l, i) => `[${i + 1}] ${l}`).join('\n')}`, answer: voice.shown.map((l, i) => `[${i + 1}] ${l}`).join('\n') };
}
const turns = ({ system, first, answer }, ...rest) => `<bos><|turn>system\n${system}<turn|>\n<|turn>user\n${first}<turn|>\n<|turn>model\n${answer}<turn|>\n${rest.map((text, i) => `<|turn>${i % 2 ? 'model' : 'user'}\n${text}<turn|>\n`).join('')}<|turn>model\n`;
const clean = (text) => text.replace(/<\|?[a-z_]*\|?>|[<>[\]*]/gi, ' ').replace(/\s+/g, ' ').trim();

/** The page as the model gets it: who is in it, what was said just before, and the lines. */
export function pageFor(lines, { title = '', names = new Map(), before = [] } = {}, target = '') {
  // Who was named a moment ago is most likely still there.
  const here = [...lines, ...before.slice(-BEFORE)].map((l) => l.text).join(' ');
  const known = [...names].filter(([name]) => new RegExp(`(?<![\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu').test(here) || !/[A-Za-z]/.test(name) && here.includes(name));
  // What the sayings on this page mean, and how a line that comics use all the time is usually said there.
  const language = languageOf(target);
  const usual = { 'ar-PS': 'P', 'ar-JO': 'P', 'ar-EG': 'E' }[target] || (target.includes('-') && language === 'ar' ? '' : language);
  const people = [...names].filter(([, n]) => n.who);
  /** Who a line calls by name: “…, Marla.” or “Marla!”, also when the name breaks off. */
  const called = (text) => people.find(([name]) => new RegExp(`(?:^|,\\s*)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:[.!?…,]|$)`, 'iu').test(text)) || people.find(([name]) => { const cut = text.match(/^\W*(\p{L}{3,})(?:\.{2,}|…|-+)\W*$/u)?.[1]; return cut && cut.length < name.length && name.toLowerCase().startsWith(cut.toLowerCase()); });
  // English has one “you”. Who is meant decides the verb nearly everywhere else.
  const crowd = (l) => l.from === 'en' && (speaksToMany(l.text) || /\b(?:people|everyone|everybody|men|team|troops|folks)\s*[!.]/i.test(l.text));
  const notes = lines.flatMap((l, i) => { const who = l.from === 'en' && called(l.text); return who ? [`[${i + 1}] is said to ${who[0]}, ${who[1].who}`] : []; });
  notes.push(...lines.flatMap((l, i) => (crowd(l) ? [`[${i + 1}] is said to a group`] : /\b(?:sir|ma'?am|captain|boss|your (?:majesty|highness))\b/i.test(l.text) && l.from === 'en' ? [`[${i + 1}] is said to a superior: use the title people really use there`] : [])));
  notes.push(...lines.flatMap((l, i) => { if (l.from !== 'en') return []; const known = usual && stock(l.text, usual); return known ? [`[${i + 1}] is often said as “${known}”`] : sayingsIn(l.text).map(({ said, means }) => `[${i + 1}] “${said.toLowerCase()}” means: ${means}`); }));
  return [title && `Story: ${clean(title)}`,
    known.length && `Names: ${known.map(([name, n]) => `${name} = ${n.as || name}${n.who ? ` (${n.who})` : ''}`).join('; ')}`,
    before.length && `Said just before:\n${before.slice(-BEFORE).map((b) => `${clean(b.text)} → ${clean(b.said)}`).join('\n')}`,
    notes.length && `Notes:\n${notes.slice(0, 12).join('\n')}`,
    `Translate:\n${lines.map((l, i) => `[${i + 1}] ${clean(l.text)}`).join('\n')}`].filter(Boolean).join('\n\n');
}
/** The shape of an answer, in GBNF: these numbers, one line each, in letters that the language uses, and not endless. */
export function shapeFor(lines, target, numbers = lines.map((_, i) => i + 1)) {
  const own = OWN[languageOf(target)];
  // A name such as “A.J.” is written out in the list of names, so no Latin letters are ever needed there.
  const letter = own ? '[^\\n\\r\\[\\]<>*#|"“”A-Za-z]' : '[^\\n\\r\\[\\]<>*#|"“”]';
  const most = (l) => Math.min(420, Math.max(28, Math.round(l.text.length * ({ en: 1, ja: 3.2, ko: 2.4, zh: 4 }[l.from] || 1.2) * ({ ja: 1.2, zh: 1, ko: 1.3 }[languageOf(target)] || 2.5)) + 16));
  return `root ::= ${lines.map((l, i) => `"[${numbers[i]}] " l${i}`).join(' "\\n" ')}\n${lines.map((l, i) => `l${i} ::= c{1,${most(l)}}`).join('\n')}\nc ::= ${letter}\n`;
}
/** Takes an answer apart: a Map from the number to the line. */
export function apart(answer) {
  return new Map([...answer.matchAll(/^\s*\[(\d+)\][ \t]*(.*)$/gm)].map((m) => [Number(m[1]), m[2].trim()]));
}

/** The small things that no model gets right every time: marks, dots and quotes, the way the language writes them. */
export function polished(text, original, target) {
  const language = languageOf(target);
  let out = text.replace(/^["'“”«»]+|["“”«»]+$/g, '').replace(/^\[\d+\]\s*/, '').replace(/\s+/g, ' ').trim();
  out = out.replace(/\.{2,}/g, '…').replace(/…{2,}/g, '…').replace(/([!?！？؟])\1{3,}/g, '$1$1$1');
  const starts = /^[^\p{L}\p{N}]*?(?:\.{2,}|…)/u.test(original), ends = /(?:\.{2,}|…)["”]?\s*$/.test(original);
  if (starts && !/^[¡¿]*…/.test(out)) out = `…${out}`;
  if (!starts) out = out.replace(/^…\s*/, '');
  if (ends) out = out.replace(/…[?？؟]$/, '…');
  else if (!/[,،、]\s*$/.test(original)) out = out.replace(/[,،、]+$/, '');
  if (ends && !/[…!?！？؟]$/.test(out)) out = `${out.replace(/[.,،。、]+$/, '')}…`;
  out = out.replace(/^…\s+/, '…');
  // A small model can get stuck on a word: very very very very.
  if (!/(\p{L}{2,}\W+)\1/iu.test(original)) out = out.replace(/((?<!\p{L})\p{L}{2,}\s+)\1{2,}/giu, '$1$1').replace(/(?<!\p{L})(\p{L}{2,})(\s+\1){2,}(?!\p{L})/giu, '$1 $1');
  if (language === 'ar') out = out.replace(/\?/g, '؟').replace(/,/g, '،').replace(/;/g, '؛').replace(/\s+(?=[؟!،…])/g, '').replace(/[\u064b-\u0652](?=\s|$)/g, (m) => (m === '\u064b' ? m : ''));
  if (language === 'fr') out = out.replace(/\s*([!?;:]+)/g, ' $1').replace(/'/g, '’');
  else if (/^(es|pt|de|en|ar)$/.test(language)) out = out.replace(/\s+(?=[!?,.;:])/g, '');
  if (/^(ja|zh)$/.test(language)) out = out.replace(/!/g, '！').replace(/\?/g, '？').replace(/(?<=[\u3040-\u30ff\u4e00-\u9fff]),\s*/g, language === 'ja' ? '、' : '，').replace(/(?<=[\u3040-\u30ff\u4e00-\u9fff])\s+(?=[\u3040-\u30ff\u4e00-\u9fff])/g, '');
  if (language === 'es') {
    // What closes has to open, in this bubble or in the one before it.
    if (/[!?]$/.test(out) && !/[¡¿]/.test(out) && !starts) out = out.replace(/([^.!?…]*?)([!?]+)$/, (_, said, end) => { const lead = said.match(/^\s*/)[0]; return `${lead}${[...end.slice(0, 2)].reverse().map((c) => (c === '!' ? '¡' : '¿')).join('')}${said.slice(lead.length)}${end}`; });
  }
  // A shout stays a shout and a question a question.
  const mark = original.match(/[!?！？]+\s*["”]?$/)?.[0].replace(/[^!?！？]/g, '').replace(/！/g, '!').replace(/？/g, '?') || '';
  if (mark && !/[!?！？؟]$/.test(out)) { const end = { ar: mark.replace(/\?/g, '؟'), ja: mark.replace(/!/g, '！').replace(/\?/g, '？'), zh: mark.replace(/!/g, '！').replace(/\?/g, '？'), fr: ` ${mark}` }[language] ?? mark; if (/!/.test(mark) || language !== 'es') out = out.replace(/[.。…]*$/, '') + end; }
  return out;
}

/** Spanish opens a question where it starts, and that may be one bubble back. */
function opened(list, target) {
  if (languageOf(target) !== 'es') return list;
  let open = false;
  return list.map((text) => {
    let out = text;
    const starts = /^…/.test(out);
    // A shouted question opens with both.
    if (/(?:\?!|!\?)[?!]*$/.test(out) && !/¡¿|¿¡/.test(out) && !/[.!?…]\s+\S/.test(out)) out = out.replace(/[¿¡]/g, '').replace(/^(…?)/, '$1¡¿');
    if (/\?$/.test(out) && !out.includes('¿') && !(starts && open)) out = out.replace(/^(…?)(\p{L})/u, (_, dots, c) => `${dots}¿${c}`);
    if (/!$/.test(out) && !/[¡¿]/.test(out)) out = out.replace(/^(…?)/, '$1¡');
    open = /¿[^?]*$/.test(out);
    return out;
  });
}

/** What is wrong with a line: [] when nothing is. `grave` faults may not be shown; the rest are worth one more try. */
export function faults(line, said, target, { names = new Map(), polite = false } = {}) {
  const language = languageOf(target);
  const voice = voiceOf(target);
  const out = [];
  const add = (what, why, grave = false, meaning = false) => out.push({ what, why, grave, meaning });
  const words = letters(said);
  if (!words && letters(line.text)) { add('missing', 'it was left out', true); return out; }
  if (OWN[language] && words && !OWN[language].test(said)) add('script', `it is not written in ${voice.name}`, true);
  if (OWN[language] && /[A-Za-z]{3,}/.test(said)) add('script', 'English words were left in it', true);
  if (line.from !== language && letters(line.text) > 7 && !isName(line.text, names) && bare(said) === bare(line.text)) add('same', 'it was not translated', true);
  if (line.from === 'en' && !OWN[language] && language !== 'en' && englishLeft(said, line.text, names)) add('same', 'English words were left in it', true);
  // A small model now and then copies the lesson instead of doing the page.
  if (words > 5 && voice.shown.some((l) => bare(l) === bare(said)) && !LESSON[line.from].some((l) => bare(l) === bare(line.text))) add('lesson', 'it has nothing to do with the original', true);
  if (words > 40 && words > letters(line.text) * ({ ja: 5, zh: 7, ko: 4 }[line.from] || 2.4)) add('long', 'it is much longer than the original');
  if (/(\p{L}{2,}\W+)\1{3,}/u.test(said) && !/(\p{L}{2,}\W+)\1{2,}/u.test(line.text)) add('loop', 'it repeats itself', true);
  if (/\p{L}{2}\/\p{L}{2}/u.test(said) && !line.text.includes('/')) add('choice', 'pick one word, not two');
  const wrong = voice.never && said.match(voice.never);
  // “Eh?” sounds alike everywhere, so a lone little word tells no dialect from another.
  if (wrong && !(line.text.replace(/[^\p{L}]/gu, '').length < 4 && !/\p{L}\P{L}+\p{L}/u.test(said))) add('dialect', `“${wrong[0].trim()}” is not how ${voice.name} says it`);
  const stiff = !polite && STIFF[language] && !/^es-CO/.test(target) && said.match(STIFF[language]);
  if (stiff) add('stiff', `“${stiff[0].trim()}” is for strangers or groups, but this is said to one friend`);
  for (const [name, n] of names) {
    if (!n.as || !n.sure || !new RegExp(`(?<!\\p{L})${name}(?!\\p{L})`, 'iu').test(line.text)) continue;
    if (bare(said).includes(bare(n.as))) continue;
    if (near(said, n.as)) add('name', `${name} is written “${n.as}”`);
    // Japanese, Korean and Chinese often leave a name out where it is clear.
    else if (!/^(ja|ko|zh)$/.test(language) && bare(n.as).length > 3) add('name', `${name} is not in it: write “${n.as}”`, false, true);
  }
  if (/\?/.test(line.text) && !/[?？؟]/.test(said) && !/か[…。]?$/.test(said) && !/\.{2}|…/.test(line.text)) add('mark', 'it has to stay a question', false, true);
  for (const { what, why, grave } of lost(line, said, target)) add(what, why, grave, true);
  return out;
}
const isName = (text, names) => text.split(/[^\p{L}]+/u).filter(Boolean).every((w) => [...names.keys()].some((n) => n.toLowerCase().split(' ').includes(w.toLowerCase())));
// Words that are English and nothing else. One is a loan word; two and more are a line half done.
const ENGLISH = /(?<![\p{L}'’])(?:the|and|you|your|you're|i'm|i'll|don't|what|this|that|with|have|was|were|who|why|for|just|know|going|get|got|they|there|here|would|could|because)(?![\p{L}'’])/giu;
const englishLeft = (said) => (said.match(ENGLISH) || []).length > 1;
/** A name that is there, but written another way: ズマ for ズーマ. */
const near = (said, as) => { const plain = (t) => t.replace(/[ー・\s\-اويىأإآة]/g, ''); const a = plain(as); return a.length > 1 && plain(said).includes(a); };

const cost = (list) => list.reduce((n, f) => n + (f.grave ? 10 : f.meaning ? 3 : 1), 0);

/** Every line of a page translated together.
 *  `lines` are { id, text, from }, in reading order. `ask` is ({ prompt, shape, most, onText }) => Promise<string>.
 *  `onLine(id, text)` runs as lines come in. Gives { said: Map id -> text, failed: [ids], asked, again }. */
export async function translateScene(lines, target, ask, context = {}, onLine = () => {}) {
  const said = new Map();
  const failed = [];
  const answers = new Map(), trouble = new Map();
  let asked = 0, again = 0;
  for (let from = 0; from < lines.length;) {
    // A page with very many bubbles is cut where a sentence ends.
    let to = Math.min(lines.length, from + LONG);
    while (to < lines.length && to > from + 1 && oneSentence(lines[to - 1].text, lines[to].text)) to--;
    const part = lines.slice(from, to);
    const before = [...(context.before || []), ...lines.slice(0, from).map((l) => ({ text: l.text, said: said.get(l.id) || '' }))].filter((b) => b.said);
    const rules = rulesFor(part[0].from, target);
    const page = pageFor(part, { ...context, before }, target);
    const polite = part.map((l, i) => POLITE.test(l.text) || (i && oneSentence(part[i - 1].text, l.text) && POLITE.test(part[i - 1].text)));
    const check = (i, text) => faults(part[i], text, target, { names: context.names, polite: polite[i] });
    const most = (list) => Math.min(1400, 24 + list.reduce((n, l) => n + 12 + Math.ceil(l.text.length * 0.9), 0));
    // Lines from before the reader turned away, or from before the model ran out of room, are not done twice.
    const given = new Map();
    for (let i = 0; i < part.length && context.have?.has(part[i].id); i++) given.set(i + 1, context.have.get(part[i].id));
    const got = new Map(given);
    for (let tries = 0; tries < 3 && given.size < part.length; tries++) {
      asked++;
      const left = part.map((_, i) => i).slice(given.size);
      let shown = 0;
      const show = (sofar) => { const now = [...apart(sofar.slice(0, sofar.lastIndexOf('\n') + 1))]; for (; shown < now.length; shown++) { const [n, text] = now[shown]; const line = part[n - 1]; if (!line) continue; const fine = polished(text, line.text, target); if (!check(n - 1, fine).some((f) => f.grave)) onLine(line.id, fine); } };
      const start = [...given].map(([n, text]) => `[${n}] ${text}\n`).join('');
      let answer, whole = true;
      try { answer = await ask({ prompt: turns(rules, page) + start, shape: shapeFor(left.map((i) => part[i]), target, left.map((i) => i + 1)), most: most(left.map((i) => part[i])), onText: show }); } catch (error) {
        // No more room: the last line is only half there.
        if (error?.why !== 'short') throw error;
        whole = false;
        answer = error.text.slice(0, error.text.lastIndexOf('\n') + 1);
      }
      for (const [n, text] of apart(answer)) got.set(n, text);
      if (whole) break;
      const more = given.size;
      while (got.has(given.size + 1)) given.set(given.size + 1, got.get(given.size + 1));
      if (given.size === more) break;
    }
    const draft = part.map((l, i) => polished(got.get(i + 1) || '', l.text, target));
    const wrong = draft.map((text, i) => check(i, text));
    // Only what failed is asked again, with the reason, in the light of everything that is fine.
    // On a warm phone only what is wrong in meaning is worth it, not what is merely stiff.
    const bad = part.map((_, i) => i).filter((i) => wrong[i].some((f) => context.eager !== false || f.grave || f.meaning));
    if (bad.length && !context.once) {
      asked++; again += bad.length;
// The reasons stand apart from the lines, and the lines are given again. Beside its number, a reason gets translated itself.
      const reasons = [...new Set(bad.flatMap((i) => wrong[i].map((f) => f.why)))].slice(0, 4);
      const fix = `Some lines were not right: ${reasons.join('; ')}.\nTranslate these again, with the exact meaning, in ${voiceOf(target).name}:\n${bad.map((i) => `[${i + 1}] ${clean(part[i].text)}`).join('\n')}`;
      const second = apart(await ask({ prompt: turns(rules, page, part.map((l, i) => `[${i + 1}] ${wrong[i].some((f) => f.grave) ? '…' : draft[i]}`).join('\n'), fix), shape: shapeFor(bad.map((i) => part[i]), target, bad.map((i) => i + 1)), most: most(bad.map((i) => part[i])) }).catch(() => ''));
      for (const i of bad) {
        const text = polished(second.get(i + 1) || '', part[i].text, target);
        const now = check(i, text);
        if (text && cost(now) < cost(wrong[i])) { draft[i] = text; wrong[i] = now; }
      }
    }
    part.forEach((l, i) => { answers.set(l.id, got.get(i + 1) || ''); if (wrong[i].length) trouble.set(l.id, wrong[i].map((f) => f.what)); });
    opened(draft, target).forEach((text, i) => { draft[i] = text; });
    part.forEach((l, i) => { if (wrong[i].some((f) => f.grave)) failed.push(l.id); else { said.set(l.id, draft[i]); onLine(l.id, draft[i]); } });
    from = to;
  }
  return { said, failed, asked, again, answers, trouble };
}

/* Names and words of the story. They are settled once for a series, and every page after that uses them. */

/** Words on a page that no dictionary has, most likely names: { ZUMA: 'Zuma' }. `common(word)` says whether a word is an ordinary one. */
export function strangers(lines, common) {
  const out = new Set();
  for (const { text, from } of lines) {
    if (from !== 'en') continue;
    for (const [word] of text.matchAll(/(?<![\p{L}'’\-])\p{Lu}[\p{L}]{3,}(?![\p{L}\-]|['’](?!s\b|S\b))/gu)) if (!common(word) && /[aeiouy]/i.test(word) && !/(.)\1\1/i.test(word)) out.add(word[0].toUpperCase() + word.slice(1).toLowerCase());
  }
  return [...out];
}
/** Asks how names are written in a language with letters of its own. Gives a Map name -> name there. */
export async function writeNames(names, target, ask) {
  const language = languageOf(target);
  if (!OWN[language] || !names.length) return new Map();
  const how = { ar: 'Arabic letters', ja: 'katakana, unless it is a Japanese name with well known kanji', ko: 'hangul', zh: 'the Chinese characters fans know it by' }[language];
  const list = names.slice(0, 12);
  const prompt = `<bos><|turn>system\nYou write the names of manga characters in ${how}, the way published translations do. One line each, only the name.<turn|>\n<|turn>user\n[1] Ren\n[2] Sakura<turn|>\n<|turn>model\n[1] ${{ ar: 'رين', ja: 'レン', ko: '렌', zh: '莲' }[language]}\n[2] ${{ ar: 'ساكورا', ja: 'サクラ', ko: '사쿠라', zh: '小樱' }[language]}<turn|>\n<|turn>user\n${list.map((n, i) => `[${i + 1}] ${n}`).join('\n')}<turn|>\n<|turn>model\n`;
  const got = apart(await ask({ prompt, shape: shapeFor(list.map((text) => ({ text, from: 'en' })), target).replace(/A-Za-z\]/, 'A-Za-z !?.,،؟。、]'), most: 14 * list.length + 10 }));
  return new Map(list.map((n, i) => [n, got.get(i + 1)]).filter(([, as]) => as && OWN[language].test(as) && as.length < 24));
}
