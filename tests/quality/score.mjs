// How good a set of translations is, against references and against rules that hold for any manga.
import { faults, apart } from '../../app/js/scene.js';
import { oneSentence } from '../../app/js/order.js';

const language = (target) => target.split('-')[0];
const plain = (text) => text.toLowerCase().normalize('NFKC').replace(/[\u064b-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة(?!\p{L})/gu, 'ه').replace(/ى(?!\p{L})/gu, 'ي').replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();
/** chrF: how many runs of one to six letters two texts share, 0 to 100. It counts what the reference has twice as much. */
export function likeness(said, wanted) {
  const [a, b] = [plain(said), plain(wanted)];
  if (!a || !b) return a === b ? 100 : 0;
  let hit = 0, orders = 0, found = 0;
  for (let n = 1; n <= 6; n++) {
    if (a.length < n && b.length < n) break;
    const count = (t) => { const m = new Map(); for (let i = 0; i + n <= t.length; i++) { const g = t.slice(i, i + n); m.set(g, (m.get(g) || 0) + 1); } return m; };
    const x = count(a), y = count(b);
    let same = 0;
    for (const [g, k] of x) same += Math.min(k, y.get(g) || 0);
    hit += same / Math.max(1, a.length - n + 1); found += same / Math.max(1, b.length - n + 1); orders++;
  }
  const [p, r] = [hit / orders, found / orders];
  return p + r ? (500 * p * r) / (4 * p + r) : 0;
}
/** Everything that is wrong with a scene, in words: [{ line, what }]. */
export function flaws(scene, target, said, names = new Map()) {
  const out = [];
  const lang = language(target);
  const latin = /^(es|fr|pt|de|en)$/.test(lang);
  const calque = scene.calques?.[lang] && new RegExp(scene.calques[lang], 'iu');
  const letters = (t) => (t.match(/\p{L}/gu) || []).length;
  let open = false;
  scene.lines.forEach((text, i) => {
    const now = said[i] || '';
    const add = (what) => out.push({ line: i, what, said: now });
    for (const f of faults({ id: i, text, from: scene.from }, now, target, { names, polite: /\bsir\b/i.test(scene.lines.join(' ')) || /ます|です/.test(scene.lines.join('')) })) add(f.what);
    if (calque?.test(now)) add('word for word');
    const goesOn = i > 0 && oneSentence(scene.lines[i - 1], text);
    const first = now.match(/\p{L}[\p{L}’']*/u)?.[0] || '';
    if (latin && first) {
      const large = first[0] !== first[0].toLowerCase();
      // Every German noun is written large, so there only the little words tell.
      if (goesOn && large && !names.has(first) && (lang !== 'de' || /^(bis|aber|und|oder|dass|weil|was|das|der|die|dann|kann|nein|also)$/i.test(first)) && !/^I\b/.test(first)) add('large letter in the middle of a sentence');
      if (!goesOn && !large && !/^(?:\.{2,}|…)/.test(text)) add('small letter at the start');
    }
    if (lang === 'es') {
      // A question that closes was opened, here or in the bubble before.
      if (/\?/.test(now) && !now.includes('¿') && !open) add('question never opened');
      if (/!/.test(now) && !/[¡¿]/.test(now) && !open) add('shout never opened');
      open = /[¿¡][^?!]*$/.test(now);
    }
    const end = (t) => (/[?？؟]/.test(t.slice(-3)) ? '?' : /[!！]/.test(t.slice(-3)) ? '!' : '');
    if (end(text) && !end(now)) add('mark lost');
    if (!end(text) && end(now) && !goesOn && !oneSentence(text, scene.lines[i + 1] || '')) add('mark added');
    const wanted = letters(scene.refs[target][i]);
    if (letters(now) > wanted * 1.75 + 7) add('says more than the original');
    if (letters(now) < wanted * 0.4 - 1) add('leaves something out');
  });
  return out;
}
export { apart };
