// Between the reader and the whole-page translator (scene.js): gathers what is known about the book, keeps its
// names the same from the first page to the last, and hands every line back to the bubble it came from.
import { get, put } from './db.js';
import { inArabic, inEast } from './names.js';
import { isKnown, loadSpelling } from './read-fix.js';
import { faults, strangers, translateScene, writeNames } from './scene.js';
import { legible } from './translate.js';

const languageOf = (target) => target.split('-')[0];
const WHO = { Male: 'a man', Female: 'a woman' };

/** The names of a story as the model gets them: Map name -> { as, who, sure }. */
function known(names, from, target, kept) {
  const language = languageOf(target);
  const out = new Map();
  const add = (name, latin, who) => {
    const own = kept[name];
    const usual = language === 'ar' ? inArabic(latin, target === 'ar-EG') : /^(ja|ko|zh)$/.test(language) ? inEast(latin, language) : latin;
    const as = own || (usual !== latin || !/^(ja|ko|zh)$/.test(language) ? usual : '');
    if (as) out.set(name, { as, who, sure: true });
  };
  if (from === 'en') for (const [low, name] of names || []) add(name, name, WHO[names.who?.get(low)]);
  else for (const [native, latin, who] of names?.native || []) add(native, latin, WHO[who]);
  for (const [name, as] of Object.entries(kept)) if (!out.has(name)) out.set(name, { as, sure: true });
  return out;
}

/** Whether a translation made earlier passes every check there is now. */
export const stillGood = (text, said, from, target) => !faults({ text, from }, said, target).length;

/** Translates the bubbles of a page. `before` are the last bubbles of the page before, as { text, said }.
 *  `onLine(id, text)` runs for every line as it is written. Gives { said, failed, english }. */
export async function localize({ bubbles, book, target, names, before, ask, onLine, have, eager }) {
  const from = book.lang;
  const id = `glossary:${book.series || book.id}:${target}`;
  const saved = (await get('catalog', id).catch(() => null))?.names || {};
  const kept = { ...saved };
  const texts = from === 'en' ? await legible(bubbles.map((b) => b.text), names) : bubbles.map((b) => b.text);
  const lines = bubbles.map((b, i) => ({ id: b.id, text: texts[i], from, panel: b.panel }));
  // A name nobody has told us about, such as ZUMA, is written one way from now on.
  const spelling = await loadSpelling();
  let list = known(names, from, target, kept);
  const fresh = strangers(lines, (w) => isKnown(spelling, w)).filter((n) => ![...list.keys()].some((k) => k.toLowerCase() === n.toLowerCase()));
  const here = lines.map((l) => l.text).join(' ').toLowerCase();
  const wanting = from === 'en' && /^(ja|ko|zh)$/.test(languageOf(target)) ? [...(names || new Map()).values()].filter((n) => !list.has(n) && here.includes(n.toLowerCase())) : [];
  // Asking for names makes the model forget the rules it has read, so a warm phone does without.
  if (eager !== false && (fresh.length || wanting.length)) {
    const language = languageOf(target);
    const written = /^(ar|ja|ko|zh)$/.test(language) ? await writeNames([...new Set([...wanting, ...fresh])], target, ask) : new Map(fresh.map((n) => [n, n]));
    for (const [name, as] of written) kept[name] = as;
    list = known(names, from, target, kept);
    if (written.size) await put('catalog', { id, at: Date.now(), names: kept }).catch(() => {});
  }
  const done = await translateScene(lines, target, ask, { title: book.series || '', names: list, before, have, eager }, onLine);
  return { ...done, sent: new Map(lines.map((l) => [l.id, l.text])), english: new Map(from === 'en' ? lines.map((l) => [l.id, l.text]) : []) };
}
