// The language model on the phone, which translates whole pages. It is an optional download inside the iPhone app;
// once it is there it works without a connection. Everywhere else this file says that there is none.
import { askApp, isNative } from './native.js';

/** Better first. `label` is what people see. */
export const MODELS = { best: { label: 'Best', gb: 5 }, light: { label: 'Light', gb: 3.1 } };
const KEY = 'whole-pages';
let state = null;
let seen = 0;

const textOf = (bytes) => new TextDecoder().decode(bytes);
/** What is there and how the phone is doing: { models, hot, heat, saver, room, limit, left }, or null outside the app.
 *  Each model has `seen`: what it was measured to take on this phone. */
export async function lookAt(fresh = false) {
  if (!isNative()) return null;
  if (!fresh && state && Date.now() - seen < 5000) return state;
  try { state = JSON.parse(textOf(await askApp('brain'))); seen = Date.now(); felt(state.heat || 0); } catch { state = null; }
  return state;
}
/* How warm the phone is, as iOS says: 0 nominal, 1 fair, 2 serious, 3 critical. It counts as warmer at once, and as cooler
   only after iOS has said so for a while, or the app would go back and forth between two translators. */
const COOLING = [0, 20000, 60000, 90000]; // this long below a level before it is left
let warmth = 0, cooler = 0;
export function felt(heat, now = Date.now()) {
  if (heat >= warmth) { warmth = heat; cooler = 0; } else if (!cooler) cooler = now; else if (now - cooler >= COOLING[warmth]) { warmth--; cooler = now; }
  return warmth;
}
export const heatLevel = () => warmth;
/** Whether a model is there that would work on a cooler phone. */
export const isWaiting = () => isOn() && !PACE[warmth].model && !!state?.models?.some((m) => m.have && m.fits !== false);
/** What a warm phone still does. `ahead`: pages done before they are seen. `gap`: rest before each of those, in ms.
 *  `settle`: how long a page has to stay before it is worth the heat. `model`: whether the large one works at all.
 *  Native code slows the model down by the same levels (Brain.ease), and stops it at 3. */
export const PACE = [
  { ahead: 2, gap: 800, settle: 0, model: true },
  { ahead: 1, gap: 4000, settle: 400, model: true },
  { ahead: 0, gap: 0, settle: 1200, model: true },
  { ahead: 0, gap: 0, settle: 1500, model: false },
];
export const paceNow = () => (state?.saver ? { ...PACE[Math.max(1, warmth)], ahead: 0 } : PACE[warmth]);
export const isOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const turn = (on) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* until the app closes */ } };
export const fetchModel = async (name) => { await askApp(`brain/get?name=${name}`); return lookAt(true); };
export const dropModel = async (name) => { await askApp(`brain/drop?name=${name}`); return lookAt(true); };

/** Forgets what was measured, so that a model which was too much for the phone may be tried again. */
export const anew = async (name) => { delete rested[name]; await askApp(`brain/anew?name=${name}`); };

const rested = {}; // after one failed, the next smaller takes over for a while
const resting = (name) => Date.now() < (rested[name] || 0);
/** The model to translate with now, or ''. A phone that saves power gets the light one, and one that is far too hot none:
 *  the small translators lose meaning, so they only step in when there is no other way. */
export async function modelNow() {
  if (!isNative() || !isOn()) return '';
  const now = await lookAt();
  const have = (now?.models || []).filter((m) => m.have && m.fits !== false && !resting(m.name)).map((m) => m.name);
  if (!PACE[warmth].model) return '';
  if (now?.saver) return have.includes('light') ? 'light' : '';
  return Object.keys(MODELS).find((m) => have.includes(m)) || '';
}

/** What happened since the app was opened, for the phone test: tokens and milliseconds, and how often another had to step in. */
export const tally = { asked: 0, in: 0, out: 0, read: 0, write: 0, fell: 0, dropped: 0, dropping: 0 };
const WHOLE = '\u0004', CUT = '\u0005';
let line = Promise.resolve();
/** Asks the model: ({ prompt, shape, most, onText }) => the whole answer. One question at a time.
 *  Stops as soon as `wanted()` says no, also while the model still reads the question. An answer that did not come to its
 *  end is an error with `why` ('short' when there was no more room), and `text` is what there is of it. */
export function asker(model, wanted = () => true) {
  return ({ prompt, shape, most, onText }) => {
    const job = line.catch(() => {}).then(async () => {
      const dropped = () => Object.assign(new Error('No longer needed'), { dropped: true });
      if (!wanted()) throw dropped();
      const off = new AbortController();
      let looked = Date.now(), asked = 0;
      const watch = setInterval(() => {
        if (Date.now() - looked > 2500) { looked = Date.now(); lookAt(true); }
        if (!off.signal.aborted && !wanted()) { asked = Date.now(); off.abort(); }
      }, 120);
      let text = '';
      const fail = (why) => {
        // Too little memory now is too little in a minute too.
        if (why !== 'short' && why !== 'stopped') { rested[model] = Date.now() + (why === 'memory' ? 600000 : why === 'hot' ? 90000 : 60000); tally.fell++; }
        if (why === 'hot') felt(3);
        seen = 0;
        return why === 'stopped' ? dropped() : Object.assign(new Error(`The model could not answer (${why})`), { why, text });
      };
      try {
        const res = await fetch(new URL('/native/think', location.href), { method: 'POST', signal: off.signal, headers: { 'X-Yalla': document.documentElement.dataset.key || '', 'Content-Type': 'application/json' }, body: JSON.stringify({ model, prompt, shape: shape || '', most }) });
        if (!res.ok) throw fail(res.headers.get('X-Yalla-Problem') || String(res.status));
        const read = new TextDecoder();
        for (const from = res.body.getReader(); ;) {
          const { done, value } = await from.read();
          if (done) break;
          text += read.decode(value, { stream: true });
          const end = text.search(/[\u0004\u0005]/);
          if (end < 0) { onText?.(text); continue; }
          // Anything after the mark is for us, and may come in pieces.
        }
      } catch (error) {
        if (off.signal.aborted) { tally.dropped++; tally.dropping += Date.now() - asked; throw dropped(); }
        throw error;
      } finally { clearInterval(watch); }
      const end = text.search(/[\u0004\u0005]/);
      if (end < 0) throw fail('cut');
      const [mark, rest] = [text[end], text.slice(end + 1)];
      text = text.slice(0, end);
      if (mark === CUT) throw fail(rest || 'cut');
      if (mark === WHOLE) try { const took = JSON.parse(rest); tally.asked++; for (const k of ['in', 'out', 'read', 'write']) tally[k] += took[k] || 0; } catch { /* only for the numbers */ }
      return text;
    });
    line = job;
    return job;
  };
}
