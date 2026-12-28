// What a flashcard shows, on which side and in what order. The same HTML and CSS draw the
// cards here, in the preview and in Anki, so all three look alike.
import { el, remember, recall } from './ui.js';
import { showBlob } from './picture.js';

export const FIELDS = {
  word: { name: 'Word', anki: 'Word' },
  reading: { name: 'Reading', anki: 'Reading' },
  meaning: { name: 'Meaning', anki: 'Meaning' },
  pieces: { name: 'Word breakdown', anki: 'Breakdown' },
  sentence: { name: 'Sentence', anki: 'Sentence' },
  translation: { name: 'Sentence translation', anki: 'Translation' },
  picture: { name: 'Picture', anki: 'Picture' },
  source: { name: 'Where it’s from', anki: 'Source' },
};
const NAMES = Object.keys(FIELDS);

export const PRESETS = {
  Word: { front: ['word', 'sentence'], back: ['reading', 'meaning', 'pieces', 'translation', 'picture', 'source'] },
  Sentence: { front: ['picture', 'sentence'], back: ['word', 'reading', 'meaning', 'pieces', 'translation', 'source'] },
  Recall: { front: ['meaning', 'translation'], back: ['word', 'reading', 'pieces', 'sentence', 'picture', 'source'] },
  Simple: { front: ['word'], back: ['reading', 'meaning'] },
};

function clean(given) {
  const seen = new Set();
  const list = (names) => (Array.isArray(names) ? names : []).filter((n) => NAMES.includes(n) && !seen.has(n) && seen.add(n));
  const design = { front: list(given?.front), back: list(given?.back), look: ['ink', 'light'].includes(given?.look) ? given.look : 'auto', size: ['s', 'm', 'l'].includes(given?.size) ? given.size : 'm' };
  return design.front.length ? design : { ...design, front: ['word'], back: design.back.filter((n) => n !== 'word') };
}
export function design() {
  try { return clean(JSON.parse(recall('card-design')) || PRESETS.Word); } catch { return clean(PRESETS.Word); }
}
export const saveDesign = (next) => remember('card-design', JSON.stringify(clean(next)));

export const safe = (text) => String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\r\n]+/g, '<br>').replace(/\t+/g, ' ');

const KINDS = new Set(['core', 'time', 'who', 'not', 'mood', 'join', 'form']);
const piece = (p) => `<b class="k-${KINDS.has(p.kind) ? p.kind : 'core'}">${safe(p.text)}</b>`;
const breakdown = (parts) => (parts && (parts.length > 1 || parts[0]?.note)
  ? `<div class="pieces">${parts.map(piece).join('')}</div>${parts.filter((p) => p.note).map((p) => `<div class="piece">${piece(p)} ${safe(p.note)}</div>`).join('')}` : '');

/** Every field of a card as HTML. `picture` is the address of its image, if it has one. */
export function fieldsOf(w, picture = '') {
  const at = w.seen ? w.sentence.indexOf(w.seen) : -1;
  const meanings = (w.meaning || '').split('\n').filter(Boolean);
  return {
    word: safe(w.word),
    reading: w.reading === w.word ? '' : safe(w.reading),
    meaning: meanings.length > 1 ? `<ol>${meanings.map((m) => `<li>${safe(m)}</li>`).join('')}</ol>` : safe(meanings[0]),
    pieces: breakdown(w.parts),
    sentence: at < 0 ? safe(w.sentence) : `${safe(w.sentence.slice(0, at))}<mark>${safe(w.seen)}</mark>${safe(w.sentence.slice(at + w.seen.length))}`,
    translation: safe(w.translation),
    picture: picture ? `<img src="${safe(picture)}">` : '',
    source: safe(w.title ? `${w.title}${w.page ? `, page ${w.page}` : ''}` : ''),
  };
}

const box = (name, html) => `<div class="f-${name}" dir="auto">${html}</div>`;
// What still shows when nothing chosen for the front exists on this card.
export function sidesOf(fields, d = design()) {
  const draw = (names) => names.filter((n) => fields[n]).map((n) => box(n, fields[n])).join('');
  return { front: draw(d.front) || box('word', fields.word), back: draw(d.back) };
}

/** The same as Anki templates, where Anki fills in the fields. */
export function templatesOf(d = design()) {
  const draw = (names) => names.map((n) => `{{#${FIELDS[n].anki}}}${box(n, `{{${FIELDS[n].anki}}}`)}{{/${FIELDS[n].anki}}}`).join('\n');
  const rescue = d.front.includes('word') ? '' : d.front.reduce((html, n) => `{{^${FIELDS[n].anki}}}${html}{{/${FIELDS[n].anki}}}`, box('word', '{{Word}}'));
  return { front: `<div class="yalla">${draw(d.front)}${rescue}</div>`, back: `{{FrontSide}}\n<hr id="answer">\n<div class="yalla">${draw(d.back)}</div>` };
}

const LOOKS = {
  ink: { bg: '#191715', ink: '#f8f3e4', soft: '#a9a192', mid: '#d8d1bf', accent: '#ff5a43', line: '#37332d', kinds: { time: '#ff8a5c', who: '#8ec5c0', not: '#ff6f6f', mood: '#d9a5c9', join: '#f0c25a', form: '#a9c77f' } },
  light: { bg: '#fffbf2', ink: '#1d1a17', soft: '#665e4c', mid: '#3a352b', accent: '#c2331f', line: '#d9d0b4', kinds: { time: '#a8420f', who: '#1f6660', not: '#b3212b', mood: '#843a72', join: '#755400', form: '#476319' } },
};
const SIZES = { s: 0.84, m: 1, l: 1.2 };

const paint = (c, card, on) => `${card}{background:${c.bg};color:${c.ink}}
${on}.yalla .f-reading,${on}.yalla mark{color:${c.accent}}
${on}.yalla .f-sentence{color:${c.mid}}
${on}.yalla .f-translation,${on}.yalla .f-source{color:${c.soft}}
${on}.yalla .k-core{color:${c.ink}}${Object.entries(c.kinds).map(([k, v]) => `${on}.yalla .k-${k}{color:${v}}`).join('')}
${on}hr{background:${c.line}}
`;
/** The style of a card. `card` is the element around it: .card in Anki, .flash here.
 *  A card that matches the app is light, and dark wherever the app or Anki is dark. */
export function cssOf(card, d = design()) {
  const px = (n) => `${Math.round(n * SIZES[d.size])}px`;
  const dark = card === '.card' ? [`${card}.nightMode,.nightMode ${card}`, '.nightMode '] : [`:root[data-look=dark] ${card}`, `:root[data-look=dark] ${card} `];
  return `${card}{font-family:-apple-system,BlinkMacSystemFont,'Inter','Hiragino Sans','Noto Sans JP',system-ui,sans-serif;font-size:${px(18)};line-height:1.5;text-align:center;padding:20px}
.yalla{display:block;max-width:560px;margin:0 auto}
.yalla>div{margin:0 0 ${px(12)}}
.yalla>div:last-child{margin-bottom:0}
.yalla .f-word{font-size:${px(44)};line-height:1.25;font-weight:700;overflow-wrap:anywhere}
.yalla .f-reading{font-size:${px(20)}}
.yalla .f-sentence{font-size:${px(21)};font-weight:500}
.yalla .f-translation{font-size:${px(16)}}
.yalla .f-source{font-size:${px(14)}}
.yalla mark{background:none}
.yalla ol{display:inline-block;margin:0;padding-inline-start:24px;text-align:start}
.yalla .pieces{font-size:${px(26)};line-height:1.4}
.yalla .pieces b,.yalla .piece b{font-weight:700}
.yalla .piece{font-size:${px(15)}}
.yalla img{max-width:100%;max-height:300px;border-radius:12px}
${card} hr{width:100%;height:1px;border:0;margin:${px(18)} auto;max-width:560px}
${paint(LOOKS[d.look === 'ink' ? 'ink' : 'light'], card, `${card} `)}${d.look === 'auto' ? paint(LOOKS.ink, dark[0], dark[1]) : ''}`;
}

const styles = document.head.appendChild(el('style'));
let shownPicture = '';
/** Draws a card into `box`. Values are escaped in fieldsOf; the picture is added as an element. */
export async function drawCard(box, w, open, d = design()) {
  styles.textContent = cssOf('.flash', d);
  box.classList.add('flash');
  box.lang = w.lang;
  const { front, back } = sidesOf(fieldsOf(w, w.image ? 'picture' : ''), d);
  const page = document.createElement('template');
  page.innerHTML = `<div class="yalla">${front}</div>${open ? `<hr><div class="yalla">${back}</div>` : ''}`;
  const picture = page.content.querySelector('img');
  if (picture) {
    const fresh = el('img', { alt: w.title ? `Panel from ${w.title}` : '' });
    picture.replaceWith(fresh);
    const old = shownPicture;
    showBlob(fresh, w.image).then((src) => { shownPicture = src; if (old) URL.revokeObjectURL(old); }, () => fresh.remove());
  }
  // Meanings and notes are in English whatever the word is in.
  for (const node of page.content.querySelectorAll('.f-meaning,.f-source,.piece')) node.lang = 'en';
  box.replaceChildren(page.content);
}

/* ---------- The example word, in the language being learned ---------- */

const EXAMPLES = {
  ja: { word: '忘れる', reading: 'わすれる', meaning: 'to forget\nto leave behind', seen: '忘れた', sentence: '傘を忘れた…', parts: [{ text: '忘れ', kind: 'core', note: 'forget' }, { text: 'た', kind: 'time', note: 'past: it already happened' }] },
  ko: { word: '잊다', reading: 'itda', meaning: 'to forget', seen: '잊었다', sentence: '우산을 잊었다…', parts: [{ text: '잊', kind: 'core', note: 'forget' }, { text: '었', kind: 'time', note: 'past: it already happened' }, { text: '다', kind: 'form', note: 'plain ending' }] },
  zh: { word: '忘', reading: 'wàng', meaning: 'to forget', seen: '忘了', sentence: '我忘了带伞……', parts: [{ text: '忘', kind: 'core', note: 'forget' }, { text: '了', kind: 'time', note: 'finished: it already happened' }] },
  es: { word: 'olvidar', reading: '', meaning: 'to forget\nto leave behind', seen: 'Olvidé', sentence: 'Olvidé el paraguas…', parts: [{ text: 'olvid', kind: 'core', note: 'forget' }, { text: 'é', kind: 'time', note: 'I, in the past' }] },
  fr: { word: 'oublier', reading: '', meaning: 'to forget\nto leave behind', seen: 'oublié', sentence: 'J’ai oublié le parapluie…', parts: [{ text: 'oubli', kind: 'core', note: 'forget' }, { text: 'é', kind: 'time', note: 'done: used after avoir' }] },
  pt: { word: 'esquecer', reading: '', meaning: 'to forget', seen: 'Esqueci', sentence: 'Esqueci o guarda-chuva…', parts: [{ text: 'esquec', kind: 'core', note: 'forget' }, { text: 'i', kind: 'time', note: 'I, in the past' }] },
  de: { word: 'warten', reading: '', meaning: 'to wait', seen: 'wartete', sentence: 'Ich wartete im Regen…', translation: 'I waited in the rain…', parts: [{ text: 'wart', kind: 'core', note: 'wait' }, { text: 'ete', kind: 'time', note: 'past: I, he, she or it' }] },
  ar: { word: 'نسي', reading: '', meaning: 'to forget', seen: 'نسيت', sentence: 'نسيت المظلة…', parts: [{ text: 'نسي', kind: 'core', note: 'forget' }, { text: 'ت', kind: 'who', note: 'I, in the past' }] },
  en: { word: 'wait', reading: '', meaning: 'to stay until something happens', seen: 'waited', sentence: 'I waited in the rain…', translation: '雨の中で待った…', parts: [{ text: 'wait', kind: 'core', note: 'stay until something happens' }, { text: 'ed', kind: 'time', note: 'past: it already happened' }] },
};
// The sample page has Japanese lettering, so only the Japanese card shows the speech bubble.
const PANELS = { ja: [506, 562, 630, 510], de: [40, 1106, 690, 520], en: [40, 1106, 690, 520] };
const panels = new Map();
export async function example(lang) {
  const PANEL = PANELS[lang] || [560, 590, 270, 470];
  if (!panels.has(lang)) panels.set(lang, (async () => {
    const img = await createImageBitmap(await (await fetch(new URL('sample/page-1.jpg', document.baseURI))).blob());
    const canvas = el('canvas', { width: PANEL[2], height: PANEL[3] });
    canvas.getContext('2d').drawImage(img, ...PANEL, 0, 0, PANEL[2], PANEL[3]);
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
  })().catch(() => null));
  return { id: 'example', lang, title: 'Rain Cat Diary', page: 1, translation: 'I forgot the umbrella…', added: 1, ...(EXAMPLES[lang] || EXAMPLES.en), image: await panels.get(lang) };
}
