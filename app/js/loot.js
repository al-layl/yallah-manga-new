// The top of Vocab: a rocket that carries saved words to Anki, and what has been collected so far.
import { $, el, recall, remember } from './ui.js';
import { isCalm } from './motion.js';

const INK = '#3a302a';
/** Our own rocket, lying on its side, with the raccoon in the open cockpit. The window shows how many words are aboard. */
const ROCKET = `<svg viewBox="0 0 520 250" aria-hidden="true">
  <defs><clipPath id="cockpit"><path d="M60 -20H400V112C330 98 210 98 150 116L60 130Z"/></clipPath></defs>
  <g class="stars" fill="${INK}" stroke="none"><path d="M36 60l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM452 44l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM410 226l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></g>
  <g class="ship" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" fill="none">
    <g class="flame"><path fill="#f7c948" d="M92 134C60 122 34 140 8 160c26 16 54 30 84 22z"/><path fill="#fff3c4" stroke="none" d="M92 146c-18-4-32 4-46 14 14 8 28 14 46 10z"/></g>
    <path fill="#f4715c" d="M176 118C150 92 122 82 92 84c-6 0-8 6-5 11l31 44z"/>
    <path fill="#d9533f" d="M182 202c-22 22-46 32-74 32-7 0-9-6-5-11l28-38z"/>
    <path fill="#8a7f73" d="M116 126l-22-6c-4-1-7 2-7 6v66c0 4 3 7 7 6l22-6z"/>
    <g class="pilot" clip-path="url(#cockpit)" stroke="none"><image href="img/got.webp" x="152" y="-10" width="190" height="169"/></g>
    <path fill="#fffbf2" d="M112 120C190 92 330 90 402 112c34 11 62 28 84 47-22 19-50 36-84 47-72 22-212 20-290-8-6-22-6-56 0-78z"/>
    <path fill="#e4dac4" stroke="none" d="M114 180c90 16 230 16 316-4 14-4 28-9 40-15-19 15-41 28-69 37-71 21-206 19-284-7-1-4-2-7-3-11z"/>
    <path fill="#f4715c" d="M402 112c34 11 62 28 84 47-22 19-50 36-84 47 12-30 12-64 0-94z"/>
    <path stroke="#fffbf2" stroke-width="7" d="M426 134c10 5 20 11 28 17"/>
    <path fill="#d9533f" d="M196 176c20-6 46-6 64 2-10 26-34 42-66 46-7 1-9-5-6-10z"/>
    <circle cx="336" cy="156" r="36" fill="#8a7f73"/><circle cx="336" cy="156" r="25" fill="#bfe3dc"/>
    <path stroke-width="4" stroke="#c9bda4" d="M142 136v32M160 132v38"/>
  </g>
  <text class="cargo" x="336" y="165" text-anchor="middle" fill="${INK}"></text>
</svg>`;

const dayOf = (time) => { const d = new Date(time); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export const goal = () => Math.max(0, Math.min(500, Number(recall('word-goal')) || 0));
export const setGoal = (n) => remember('word-goal', String(Math.max(0, Math.min(500, Math.round(n) || 0))));
export const minedToday = (words) => { const today = dayOf(Date.now()); return words.filter((w) => w.added >= today).length; };
/** Something nice to say when this word was the one that reached the goal. */
export const cheer = (words) => (goal() && minedToday(words) === goal() ? `Goal reached: ${goal()} ${goal() === 1 ? 'word' : 'words'} today!` : '');

const many = (n, one) => `${n.toLocaleString('en')} ${n === 1 ? one : `${one}s`}`;

/** `aboard` words are ready to go. `way` is how Anki is connected, or empty. */
export function drawRocket({ aboard, way }) {
  if (!$('rocket-art').firstChild) $('rocket-art').innerHTML = ROCKET;
  const cargo = $('rocket-art').querySelector('.cargo');
  cargo.textContent = aboard > 999 ? '999+' : aboard;
  cargo.style.fontSize = `${aboard > 999 ? 17 : aboard > 99 ? 22 : 28}px`;
  $('rocket').classList.toggle('fuelled', aboard > 0);
  $('rocket-title').textContent = aboard ? `${many(aboard, 'word')} aboard` : 'Ready for cargo';
  $('rocket-note').textContent = aboard ? (way ? 'Send them to Anki in one go.' : 'Connect Anki once, then send them all in one go.') : way ? 'Words you save while reading climb aboard.' : 'Words you save climb aboard. Connect Anki to send them there.';
  $('rocket-connect').hidden = !!way;
}
/** The rocket leaves with what it carries, and an empty one rolls in. */
export async function liftOff() {
  const ship = $('rocket-art').firstElementChild;
  if (!ship || isCalm() || document.hidden || !$('rocket').offsetParent) return;
  ship.classList.add('leaving');
  const rise = ship.animate([{ transform: 'none' }, { transform: 'translateX(-14px)', offset: 0.18, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: 'translate(130%,-46%) rotate(-14deg)' }], { duration: 1100 });
  await rise.finished.catch(() => {});
  ship.classList.remove('leaving');
  ship.animate([{ transform: 'translateX(-120%)' }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.16,1,.3,1)' });
}

/** Everything saved, today against the goal, and each day of this week. */
export function drawLoot(words) {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => { const from = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i).getTime(); const to = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i + 1).getTime(); return { from, count: words.filter((w) => w.added >= from && w.added < to).length }; });
  const today = dayOf(now);
  const week = days.reduce((n, d) => n + d.count, 0);
  const mine = goal();
  const done = minedToday(words);
  $('total-count').textContent = words.length.toLocaleString('en');
  $('total-note').textContent = week ? `${week.toLocaleString('en')} this week` : 'None yet this week';
  $('today-count').textContent = mine ? `${done} / ${mine}` : done;
  const reached = mine > 0 && done >= mine;
  $('today-tile').classList.toggle('reached', reached);
  $('today-bar').hidden = !mine;
  $('today-bar').firstElementChild.style.width = `${mine ? Math.min(100, (done / mine) * 100) : 0}%`;
  $('today-note').textContent = reached ? 'Goal reached!' : mine ? `${mine - done} to go` : 'Set a daily goal';
  $('today-tile').setAttribute('aria-label', `${many(done, 'word')} today${mine ? `, goal ${mine}${reached ? ', reached' : ''}` : ''}. Change the goal`);
  // The tallest bar leaves room for its number. The goal always fits on the chart.
  const top = Math.max(4, mine, ...days.map((d) => d.count));
  $('week-total').textContent = many(week, 'word');
  $('week-goal').hidden = !mine;
  const tall = (n) => Math.round((n / top) * 108); // in pixels, under the numbers
  $('week-goal').style.bottom = `${tall(mine)}px`;
  $('week-name').textContent = mine ? `This week, goal ${mine} a day` : 'This week';
  $('week-bars').replaceChildren(...days.map(({ from, count }) => {
    const name = new Date(from).toLocaleDateString('en', { weekday: 'long' });
    const bar = el('i');
    bar.style.height = `${count ? Math.max(6, tall(count)) : 3}px`;
    const item = el('li', { className: [from === today && 'now', from > today && 'later', mine && count >= mine && 'met', !count && 'none'].filter(Boolean).join(' ') }, el('span', {}, el('b', { textContent: count || '' }), bar), el('small', { textContent: name.slice(0, 3), ariaHidden: 'true' }));
    item.setAttribute('aria-label', from > today ? `${name}, not yet` : `${name}, ${many(count, 'word')}${mine && count >= mine ? ', goal reached' : ''}`);
    return item;
  }));
}
