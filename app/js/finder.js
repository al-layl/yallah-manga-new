// Looks for a title in every place the reader has connected, a few places at a time.
import { connected, open, plainly } from './sources.js';
import { isSame } from './catalog.js';

const AT_ONCE = 5;
const LONG = 25000;
const known = new Map(); // `${work}` -> { at, copies }

const within = (promise, ms) => Promise.race([promise, new Promise((_, no) => { setTimeout(() => no(Object.assign(new Error('That source took too long to answer.'), { plain: true })), ms); })]);

/** Runs `job` over `list`, `AT_ONCE` at a time. */
export async function pool(list, job) {
  const queue = [...list];
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => { while (queue.length) await job(queue.shift()); }));
}

// The names worth typing into a search box: short, and in letters most sites use.
const wordings = (work) => [...new Set([work.title, ...work.names.slice(0, 2)])].filter(Boolean).slice(0, 2);

async function lookIn(source, work) {
  for (const name of wordings(work)) {
    const titles = await within(open(source).titles(name.toLowerCase()), LONG);
    const same = titles.filter((t) => isSame(work.names, t.title));
    if (same.length) return same.slice(0, 2).map((title) => ({ source, title }));
  }
  return [];
}

/**
 * Every copy of a title, best first: the one with the most chapters.
 * `onStep(done, all)` runs as places answer. Resolves with { copies: [{ source, title, chapters }], failed }.
 */
export async function findCopies(work, onStep = () => {}, again = false) {
  const sources = connected();
  const id = `${work.key}|${sources.map((s) => s.id).join()}`;
  const old = known.get(id);
  if (!again && old && Date.now() - old.at < 600000) return old;
  const found = [];
  const failed = [];
  let done = 0;
  await pool(sources, async (source) => {
    try { found.push(...await lookIn(source, work)); } catch (error) { console.warn(source.name, error); failed.push({ source, error: plainly(error) }); }
    onStep(++done, sources.length);
  });
  await pool(found, async (copy) => {
    try { copy.chapters = await within(open(copy.source).chapters(copy.title), 90000); } catch (error) { console.warn(copy.source.name, error); failed.push({ source: copy.source, error: plainly(error) }); copy.chapters = []; }
  });
  const answer = { at: Date.now(), copies: found.filter((c) => c.chapters.length).sort((a, b) => b.chapters.length - a.chapters.length), failed };
  if (answer.copies.length || !failed.length) known.set(id, answer);
  return answer;
}
export const forgetCopies = () => known.clear();
