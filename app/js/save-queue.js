// Downloading chapters one after another, from the button beside each chapter. The title page and the list
// inside the reader show the same downloads, so one that was started here can be watched there.
import { el } from './ui.js';
import { plainly } from './sources.js';

const jobs = new Map(); // key -> { name, run, state: 'waiting' | 'busy' | 'failed', text, over, end }
let busy = false;
const mark = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const DOWN = mark('<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>');
const DONE = mark('<path d="M5 12.500l4.500 4.500L19 7.500"/>');
const WAITS = mark('<path d="M7 7l10 10M17 7L7 17"/>');

const why = (error) => (error?.name === 'QuotaExceededError' ? 'This device is out of storage for the app.' : plainly(error));
function show(key) { for (const b of document.querySelectorAll('.c-save')) if (b.dataset.key === key) dress(b); }
function dress(button) {
  const { key, name } = button.dataset;
  const job = jobs.get(key);
  const state = job?.state || (button.dataset.have ? 'have' : 'free');
  if (button.dataset.state !== state) {
    button.dataset.state = state;
    if (state === 'busy') button.replaceChildren(el('i', { className: 'spin' }));
    else button.innerHTML = { have: DONE, waiting: WAITS }[state] || DOWN;
  }
  button.disabled = state === 'have' || state === 'busy';
  const label = { have: `${name} is on this device`, busy: `Downloading ${name}`, waiting: `${name} is waiting. Take it off the line`, failed: `Try ${name} again`, free: `Download ${name}` }[state];
  button.setAttribute('aria-label', label);
  button.title = label;
}

async function next() {
  if (busy) return;
  const [key, job] = [...jobs].find(([, j]) => j.state === 'waiting') || [];
  if (!job) return;
  busy = true;
  job.state = 'busy';
  show(key);
  let error = null;
  try { await job.run((text) => job.tell?.(text)); } catch (e) { console.warn(job.name, e); error = e; }
  busy = false;
  if (error) { job.state = 'failed'; job.text = why(error); } else jobs.delete(key);
  if (!error) for (const b of document.querySelectorAll('.c-save')) if (b.dataset.key === key) b.dataset.have = 'yes';
  show(key);
  job.end(error ? job.text : '');
  next();
}
/** Puts a chapter in line. Resolves with '' once it is here, and with what went wrong otherwise. */
export function download({ key, name, run, tell }) {
  const old = jobs.get(key);
  if (old && old.state !== 'failed') return old.over;
  const job = { name, run, tell, state: 'waiting', text: '' };
  job.over = new Promise((end) => { job.end = end; });
  jobs.delete(key);
  jobs.set(key, job);
  show(key);
  next();
  return job.over;
}
function leave(key) {
  const job = jobs.get(key);
  if (job?.state !== 'waiting') return;
  jobs.delete(key);
  show(key);
  job.end('left');
}
/** The button beside a chapter. `done(problem)` runs when its download is over: '' when it went well. */
export function saveButton({ key, name, have, run, tell, done }) {
  const b = el('button', { type: 'button', className: 'c-save' });
  Object.assign(b.dataset, { key, name });
  if (have) b.dataset.have = 'yes';
  b.onclick = async () => {
    if (jobs.get(key)?.state === 'waiting') return leave(key);
    const problem = await download({ key, name, run, tell });
    if (problem !== 'left') done?.(problem);
  };
  dress(b);
  return b;
}
