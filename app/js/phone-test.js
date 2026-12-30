// “Test this phone”: how much memory a model really takes here, how quick it is, and how warm the phone gets.
// It translates pages of its own, one after the other, the way the reader does, and writes down what the app saw.
import { anew, asker, lookAt, MODELS, paceNow, tally } from './brain.js';
import { translateScene } from './scene.js';

const PAGES = [
  ['The bakery', 'Morning! The usual?', 'Two of those, please.', 'We’re out. Sorry.', 'Out? At eight in the morning?', 'You’re not the only one who likes them, you know.', 'Fine… what do you recommend?'],
  ['Night train', 'Is this seat taken?', 'No, go ahead.', 'Long way to go?', 'To the very last stop.', 'Funny. Nobody ever gets off there.', '…I know.'],
  ['The old map', 'Look what I found in Grandpa’s desk!', 'Put that back before he sees you!', 'It’s a map. There’s a cross on it.', 'That’s our garden…', 'Get the shovel. Hurry!', 'We are going to be in so much trouble.'],
  ['Rematch', 'You came back.', 'I told you I would.', 'You haven’t changed a bit. Still too slow!', 'Are you sure about that?', 'What…?! When did you—', 'While you were talking.'],
];
const EVERY = 15000; // somebody who reads turns a page about this often
export const HEAT = ['cool', 'warm', 'hot', 'too hot'];
const gb = (n) => (n ? `${(n / 1e9).toFixed(2)} GB` : 'not known');

/** Runs for `minutes`, but at least two pages. The long test goes at the pace of reading, with the rests the reader would take. `onNews(text)` says how it goes. Gives the report as text. */
export async function testPhone(model, target, { minutes = 0, wanted = () => true, onNews = () => {} } = {}) {
  await anew(model); // measured from the start, also when it was too much once
  const start = await lookAt(true);
  const ask = asker(model, wanted);
  const began = Date.now();
  const before = { ...tally };
  const rows = [];
  let ended = 'finished';
  for (let i = 0; i < 2 || Date.now() - began < minutes * 60000; i++) {
    const [title, ...texts] = PAGES[i % PAGES.length];
    const t = Date.now();
    onNews(minutes ? `Page ${i + 1}, ${Math.floor((t - began) / 60000)} of ${minutes} minutes…` : `Page ${i + 1} of 2…`);
    let done, first = 0;
    // The title is numbered, so that no page is answered from what was read before.
    try { done = await translateScene(texts.map((text, k) => ({ id: `${k}`, text, from: 'en' })), target, ask, { title: `${title} ${i + 1}` }, () => { first ||= Date.now() - t; }); } catch (error) {
      if (error?.dropped) { ended = 'stopped by hand'; break; }
      ended = error?.why === 'memory' ? 'stopped in time: too little memory' : error?.why === 'hot' ? 'stopped in time: too hot' : `stopped: ${error?.message || error}`;
      break;
    }
    const now = await lookAt(true);
    rows.push({ first: first / 1000, at: Math.round((Date.now() - began) / 1000), took: (Date.now() - t) / 1000, heat: now?.heat || 0, left: now?.left || 0, write: now?.models.find((m) => m.name === model)?.seen?.write || 0, failed: done.failed.length });
    if (minutes) { const rest = Math.max(paceNow().gap, EVERY - (Date.now() - t)); for (let n = 0; n < rest && wanted(); n += 250) await new Promise((go) => { setTimeout(go, 250); }); }
    if (minutes && now?.heat >= 3) { ended = 'stopped: the phone is far too hot, and the reader would use the quick translator now'; break; }
  }
  // How long it takes to stop, when a page is turned in the middle of it.
  let stop = 0;
  if (rows.length && wanted() && ended === 'finished') {
    let turned = 0;
    const lines = PAGES[1].slice(1).map((text, k) => ({ id: `${k}`, text, from: 'en' }));
    setTimeout(() => { turned = Date.now(); }, 1200);
    await translateScene(lines, target, asker(model, () => !turned), { title: 'Turned page' }).catch(() => {});
    if (turned) stop = Date.now() - turned;
  }
  const end = await lookAt(true);
  const sum = Object.fromEntries(Object.keys(tally).map((k) => [k, tally[k] - before[k]]));
  return report(model, target, start, end, rows, ended, sum, stop, minutes);
}

export function report(model, target, start, end, rows, ended, sum = {}, stop = 0, minutes = 0) {
  const seen = end?.models.find((m) => m.name === model)?.seen || {};
  const later = rows.slice(1); // the first page has the loading in it
  const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
  const saver = start?.saver ? 'on' : 'off';
  const warm = rows.filter((r, i) => r.heat !== (i ? rows[i - 1].heat : start?.heat || 0)).map((r) => `${HEAT[r.heat]} at ${r.at} s`);
  return [
    `Hakoon phone test, ${MODELS[model].label} model, ${target}`,
    `Result: ${ended}, ${rows.length} pages, ${rows.reduce((n, r) => n + r.failed, 0)} lines failed`,
    `Phone memory: ${gb(end?.memory)}. iOS lets the app use: ${gb(end?.limit)}`,
    `Taken by the model at most: ${gb(seen.took)}`,
    `Whole app at its largest: ${gb(seen.peak)}. Least that was left: ${gb(seen.least)}`,
    `Loading: ${((seen.load || 0) / 1000).toFixed(1)} s`,
    `Reading: ${(sum.read ? sum.in / sum.read * 1000 : seen.read || 0).toFixed(0)} tokens a second. Writing: ${(sum.write ? sum.out / sum.write * 1000 : seen.write || 0).toFixed(1)} tokens a second`,
    ...(sum.asked && rows.length ? [`For each page: ${Math.round(sum.in / rows.length)} tokens read, ${Math.round(sum.out / rows.length)} written, asked ${(sum.asked / rows.length).toFixed(1)} times`] : []),
    ...(rows.length ? [`First bubble after: ${rows[0].first.toFixed(1)} s on the first page, ${mean(later.map((r) => r.first)).toFixed(1)} s later`] : []),
    ...(stop ? [`Stops ${stop} ms after a page is turned`] : []),
    ...(minutes ? [`Pages were turned every ${EVERY / 1000} s or more, as in reading`] : []),
    rows.length ? `First page: ${rows[0].took.toFixed(1)} s. Later pages: ${mean(later.map((r) => r.took)).toFixed(1)} s, the last one ${rows.at(-1).took.toFixed(1)} s` : 'No page was finished',
    `Low Power Mode: ${saver}`,
    `Heat: ${HEAT[start?.heat || 0]} at the start${warm.length ? `, ${warm.join(', ')}` : ''}`,
    `Had to fall back: ${sum.fell || 0} times. Stopped early for memory: ${seen.cuts || 0}. App closed by iOS while it worked: ${seen.fell || 0}`,
  ].join('\n');
}
