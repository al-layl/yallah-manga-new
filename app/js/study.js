// Flashcards, scheduled with FSRS (the open scheduler that Anki also offers).
import { createEmptyCard, fsrs, Rating } from '../vendor/ts-fsrs.mjs';

const scheduler = fsrs({ enable_fuzz: true, request_retention: 0.9 });
const NEW_PER_DAY = 20;
const AHEAD = 20 * 60 * 1000; // cards still being learned come back in the same session

export const GRADES = [['Again', Rating.Again], ['Hard', Rating.Hard], ['Good', Rating.Good], ['Easy', Rating.Easy]];

const dayOf = (time) => new Date(time).toDateString();

/** Gives a word its card if it has none yet. */
export function withCard(word) {
  word.card ||= createEmptyCard(new Date(word.added));
  return word;
}

/** What to study now: learning and review cards that are due, then today's share of new ones. */
export function queue(words, now = Date.now()) {
  const learnable = words.filter((w) => w.meaning || w.reading);
  const due = (w) => new Date(w.card.due).getTime();
  const seen = learnable.filter((w) => w.started);
  const ready = seen.filter((w) => due(w) <= now).sort((a, b) => due(a) - due(b));
  const left = Math.max(0, NEW_PER_DAY - seen.filter((w) => dayOf(w.started) === dayOf(now)).length);
  const fresh = learnable.filter((w) => !w.started).sort((a, b) => a.added - b.added).slice(0, left);
  const soon = seen.filter((w) => due(w) > now && due(w) <= now + AHEAD).sort((a, b) => due(a) - due(b));
  return { cards: [...ready, ...fresh, ...soon], waiting: ready.length + fresh.length };
}

export function nextDue(words) {
  const times = words.filter((w) => w.started).map((w) => new Date(w.card.due).getTime());
  return times.length ? Math.min(...times) : null;
}

/** The four possible results for a card, with the wait each one gives. */
export function choices(word, now = new Date()) {
  const options = scheduler.repeat(word.card, now);
  return GRADES.map(([label, rating]) => ({ label, card: options[rating].card, wait: wait(options[rating].card.due - now) }));
}

export function wait(ms) {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr`;
  const days = Math.round(hours / 24);
  if (days < 31) return days === 1 ? '1 day' : `${days} days`;
  const months = Math.round(days / 30.4);
  return months < 12 ? `${months} mo` : `${(days / 365).toFixed(1)} yr`;
}
