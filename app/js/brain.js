// The language model on the phone, which translates whole pages. It is an optional download inside the iPhone app;
// once it is there it works without a connection. Everywhere else this file says that there is none.
import { askApp, isNative } from './native.js';

/** Better first. `label` is what people see. */
export const MODELS = { best: { label: 'Best', gb: 5 }, light: { label: 'Light', gb: 3.1 } };
const KEY = 'whole-pages';
let state = null;
let seen = 0;

const textOf = (bytes) => new TextDecoder().decode(bytes);
/** What is there and how the phone is doing: { models, hot, saver, room }, or null outside the app. */
export async function lookAt(fresh = false) {
  if (!isNative()) return null;
  if (!fresh && state && Date.now() - seen < 5000) return state;
  try { state = JSON.parse(textOf(await askApp('brain'))); seen = Date.now(); } catch { state = null; }
  return state;
}
export const isOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const turn = (on) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* until the app closes */ } };
export const fetchModel = async (name) => { await askApp(`brain/get?name=${name}`); return lookAt(true); };
export const dropModel = async (name) => { await askApp(`brain/drop?name=${name}`); return lookAt(true); };

let rested = 0; // after it failed, the small translators take over for a while
/** The model to translate with now, or ''. A hot phone, or one that saves power, gets the light one, or none. */
export async function modelNow() {
  if (!isNative() || !isOn() || Date.now() < rested) return '';
  const now = await lookAt();
  const have = (now?.models || []).filter((m) => m.have).map((m) => m.name);
  if (now?.hot) return '';
  if (now?.saver) return have.includes('light') ? 'light' : '';
  return Object.keys(MODELS).find((m) => have.includes(m)) || '';
}

let line = Promise.resolve();
/** Asks the model: ({ prompt, shape, most, onText }) => the whole answer. One question at a time. */
export function asker(model, wanted = () => true) {
  return ({ prompt, shape, most, onText }) => {
    const job = line.catch(() => {}).then(async () => {
      if (!wanted()) throw Object.assign(new Error('No longer needed'), { dropped: true });
      const res = await fetch(new URL('/native/think', location.href), { method: 'POST', headers: { 'X-Yalla': document.documentElement.dataset.key || '', 'Content-Type': 'application/json' }, body: JSON.stringify({ model, prompt, shape: shape || '', most }) });
      if (!res.ok) {
        const why = res.headers.get('X-Yalla-Problem') || String(res.status);
        // Too little memory now is too little in a minute too.
        rested = Date.now() + (why === 'memory' ? 600000 : 60000);
        throw new Error(`The model could not answer (${why})`);
      }
      const read = new TextDecoder();
      let text = '';
      for (const from = res.body.getReader(); ;) {
        const { done, value } = await from.read();
        if (done) break;
        text += read.decode(value, { stream: true });
        onText?.(text);
        if (!wanted()) { await from.cancel().catch(() => {}); throw Object.assign(new Error('No longer needed'), { dropped: true }); }
      }
      return text;
    });
    line = job;
    return job;
  };
}
