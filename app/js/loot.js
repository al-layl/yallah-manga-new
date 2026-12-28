// The top of Vocab: a rocket that carries saved words to Anki, and what has been collected so far.
import { $, el, recall, remember } from './ui.js';
import { isCalm } from './motion.js';

const INK = '#3a302a';
// The hull and its fins, the same on both drawings.
const FINS = '<path fill="#f4715c" d="M176 118C150 92 122 82 92 84c-6 0-8 6-5 11l31 44z"/><path fill="#d9533f" d="M182 202c-22 22-46 32-74 32-7 0-9-6-5-11l28-38z"/><path fill="#8a7f73" d="M116 126l-22-6c-4-1-7 2-7 6v66c0 4 3 7 7 6l22-6z"/>';
const HULL = `<path fill="#fffbf2" d="M112 120C190 92 330 90 402 112c34 11 62 28 84 47-22 19-50 36-84 47-72 22-212 20-290-8-6-22-6-56 0-78z"/>
    <path fill="#e4dac4" stroke="none" d="M114 180c90 16 230 16 316-4 14-4 28-9 40-15-19 15-41 28-69 37-71 21-206 19-284-7-1-4-2-7-3-11z"/>
    <path fill="#f4715c" d="M402 112c34 11 62 28 84 47-22 19-50 36-84 47 12-30 12-64 0-94z"/>
    <path stroke="#fffbf2" stroke-width="7" d="M426 134c10 5 20 11 28 17"/>
    <path fill="#d9533f" d="M196 176c20-6 46-6 64 2-10 26-34 42-66 46-7 1-9-5-6-10z"/>`;
const COCKPIT = 'M60 -20H400V112C330 98 210 98 150 116L60 130Z';
/** Ready for takeoff: our own rocket, engine lit, the raccoon cheering. The window shows how many words are aboard. */
const READY = `<svg viewBox="0 0 520 262" aria-hidden="true">
  <defs><clipPath id="cockpit"><path d="${COCKPIT}"/></clipPath></defs>
  <g class="stars" fill="${INK}" stroke="none"><path d="M36 60l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM452 44l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM410 236l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></g>
  <g class="ship" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" fill="none">
    <g class="flame"><path fill="#f7c948" d="M92 134C60 122 34 140 8 160c26 16 54 30 84 22z"/><path fill="#fff3c4" stroke="none" d="M92 146c-18-4-32 4-46 14 14 8 28 14 46 10z"/></g>
    ${FINS}
    <g clip-path="url(#cockpit)" stroke="none"><image href="img/got.webp" x="152" y="-10" width="190" height="169"/></g>
    ${HULL}
    <circle cx="336" cy="156" r="36" fill="#8a7f73"/><circle cx="336" cy="156" r="25" fill="#bfe3dc"/>
    <path stroke-width="4" stroke="#c9bda4" d="M142 136v32M160 132v38"/>
  </g>
  <text class="cargo" x="336" y="165" text-anchor="middle" fill="${INK}"></text>
</svg>`;
/** Nothing to send: the same rocket up on its trolley, engine cold, blind down, and the raccoon asleep at the wheel. */
const PARKED = `<svg viewBox="0 0 520 262" aria-hidden="true">
  <defs><clipPath id="cockpit"><path d="${COCKPIT}"/></clipPath></defs>
  <path class="stars" fill="${INK}" stroke="none" d="M452 34a24 24 0 1 0 20 38 20 20 0 0 1-20-38z"/>
  <g class="ship" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" fill="none">
    ${FINS}
    <g clip-path="url(#cockpit)" stroke="none"><image href="img/nap.webp" x="160" y="-19" width="146" height="183"/></g>
    ${HULL}
    <circle cx="336" cy="156" r="36" fill="#8a7f73"/><circle cx="336" cy="156" r="25" fill="#5d544b"/><path stroke-width="4" stroke="#8a7f73" d="M317 146h38M313 156h46M317 166h38"/>
    <path stroke-width="4" stroke="#c9bda4" d="M142 136v32M160 132v38"/>
    <path fill="#c9bda4" d="M196 212l14 22M372 212l-14 22"/><path fill="#8a7f73" d="M178 230h212c5 0 8 4 8 8s-3 8-8 8H178c-5 0-8-4-8-8s3-8 8-8z"/>
    <circle cx="206" cy="246" r="12" fill="#fffbf2"/><circle cx="362" cy="246" r="12" fill="#fffbf2"/>
  </g>
</svg>`;

const dayOf = (time) => { const d = new Date(time); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export const goal = () => Math.max(0, Math.min(500, Number(recall('word-goal')) || 0));
export const setGoal = (n) => remember('word-goal', String(Math.max(0, Math.min(500, Math.round(n) || 0))));
export const minedToday = (words) => { const today = dayOf(Date.now()); return words.filter((w) => w.added >= today).length; };
/** Something nice to say when this word was the one that reached the goal. */
export const cheer = (words) => (goal() && minedToday(words) === goal() ? `Goal reached: ${goal()} ${goal() === 1 ? 'word' : 'words'} today!` : '');

const many = (n, one) => `${n.toLocaleString('en')} ${n === 1 ? one : `${one}s`}`;

/** `aboard` words are ready to go. `way` is how Anki is connected, or empty: then nothing can be sent, so nothing is counted. */
export function drawRocket({ aboard, way }) {
  const ready = !!way && aboard > 0;
  const art = $('rocket-art');
  if (art.dataset.ready !== String(ready)) { art.innerHTML = ready ? READY : PARKED; art.dataset.ready = ready; }
  const cargo = art.querySelector('.cargo');
  if (cargo) { cargo.textContent = aboard > 999 ? '999+' : aboard; cargo.style.fontSize = `${aboard > 999 ? 17 : aboard > 99 ? 22 : 28}px`; }
  $('rocket').classList.toggle('fuelled', ready);
  $('rocket-title').textContent = ready ? 'Ready for takeoff' : way ? 'Nothing to ship' : 'Anki isn’t connected';
  $('rocket-note').textContent = ready ? `${many(aboard, 'word')} aboard for Anki.` : way ? 'Words you save while reading climb aboard.' : 'Connect it once to send your words there.';
  $('rocket-connect').hidden = !!way;
}
/** The rocket leaves with what it carries, and an empty one rolls in. */
export async function liftOff() {
  // Anki has often just opened on top of this. The rocket waits until somebody can see it leave.
  if (document.hidden) await new Promise((done) => { document.addEventListener('visibilitychange', () => setTimeout(done, 350), { once: true }); });
  const ship = $('rocket-art').firstElementChild;
  if (!ship || isCalm() || !$('rocket').offsetParent) return;
  ship.classList.add('leaving');
  const rise = ship.animate([{ transform: 'none' }, { transform: 'translateX(-14px)', offset: 0.18, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: 'translate(130%,-46%) rotate(-14deg)' }], { duration: 1100 });
  await rise.finished.catch(() => {});
  drawRocket({ aboard: 0, way: 'gone' });
  $('rocket-art').firstElementChild.animate([{ transform: 'translateX(-120%)' }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.16,1,.3,1)' });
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
