// Moving between screens. The browser holds a picture of the old screen while the new one is drawn,
// so a cover can grow into its page and a tab can slide away as the next slides in.
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
const inSight = (node) => {
  if (!node?.isConnected) return false;
  const b = node.getBoundingClientRect();
  return b.width > 0 && b.height > 0 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth;
};

// The cover that was tapped last, so that nothing has to pass it along.
let tapped = null;
addEventListener('click', (event) => { tapped = event.target.closest?.('.book,.lead')?.querySelector('.cover,.art') || null; }, true);
export const lately = () => tapped;

let latest = null;
let running = null;
// While screens move the browser gives taps to nobody. A tap ends the movement and goes where it was meant.
let cut = 0;
addEventListener('pointerdown', () => { if (running) { running.skipTransition(); cut = Date.now(); } }, true);
addEventListener('click', (event) => {
  if (event.target !== root || !event.isTrusted || Date.now() - cut > 800) return;
  requestAnimationFrame(() => document.elementFromPoint(event.clientX, event.clientY)?.closest('button,a,summary,[role=button]')?.click());
}, true);
/** Changes the screen with `update`. `from` and `to` find the one thing that travels between the two. */
export async function move(kind, update, { from, to } = {}) {
  if (!document.startViewTransition || document.hidden) return update();
  const travels = !calm.matches;
  const start = travels && from?.();
  const named = [];
  const name = (node) => { if (inSight(node)) { node.style.viewTransitionName = 'lift'; named.push(node); } };
  const mine = {};
  latest = mine;
  root.dataset.move = kind;
  if (start) name(start);
  let failed;
  const change = document.startViewTransition(async () => {
    for (const node of named.splice(0)) node.style.viewTransitionName = '';
    try { await Promise.race([update(), wait(700)]); } catch (error) { failed = error; }
    if (latest === mine && travels) {
      const end = to?.();
      // A cover not decoded yet would travel as a flat color.
      if (end) await Promise.race([Promise.all([...(end.matches('img') ? [end] : end.querySelectorAll('img'))].map((img) => { img.loading = 'eager'; return img.decode().catch(() => {}); })), wait(250)]);
      name(end);
    }
  });
  running = change;
  change.ready.catch(() => {});
  change.finished.catch(() => {}).then(() => {
    for (const node of named) node.style.viewTransitionName = '';
    if (latest === mine) { running = null; delete root.dataset.move; }
  });
  await change.updateCallbackDone.catch(() => {});
  if (failed) throw failed;
}
