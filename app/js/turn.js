// Turning a page in the reader: it flips like paper, slides, fades or simply changes. A still picture of the
// old page lies on top while the new one is put in place, so nothing flickers.
import { el, recall } from './ui.js';
import { isCalm } from './motion.js';

export const TURNS = { flip: 'Flip like paper', slide: 'Slide', fade: 'Fade', none: 'Just change' };
/** Whether a page follows the finger: pages that go from top to bottom, and sliding ones. */
export const follows = (down) => !isCalm() && turnStyle() !== 'none' && turnStyle() !== 'fade' && (down || turnStyle() === 'slide');
export const turnStyle = () => { const own = recall('page-turn'); return own in TURNS ? own : 'flip'; };
const EASE = 'cubic-bezier(.3,.05,.2,1)';
let layer = null;

/** Takes the pictures of the sheets on show. Gives { play(kind…), drop() }, or null when nothing should move. */
export function lift(stage, sheets) {
  layer?.remove();
  layer = null;
  if (isCalm() || turnStyle() === 'none' || !stage.isConnected) return null;
  const room = stage.getBoundingClientRect();
  if (!room.width) return null;
  const mine = el('div', { className: 'turning', ariaHidden: 'true' });
  const stills = sheets.map((s) => {
    const box = s.node.getBoundingClientRect();
    if (!s.img.naturalWidth || !box.width) return null;
    const k = Math.min(devicePixelRatio || 1, 2);
    const canvas = el('canvas', { width: Math.round(box.width * k), height: Math.round(box.height * k) });
    const ctx = canvas.getContext('2d');
    try {
      ctx.drawImage(s.img, 0, 0, canvas.width, canvas.height);
      const by = canvas.width / (s.node.clientWidth || box.width);
      for (const patch of s.covers.querySelectorAll('canvas')) ctx.drawImage(patch, parseFloat(patch.style.left) * by, parseFloat(patch.style.top) * by, parseFloat(patch.style.width) * by, parseFloat(patch.style.height) * by);
    } catch { return null; }
    const words = el('div', { className: 'covers' }, ...[...s.covers.querySelectorAll('i,p')].map((n) => n.cloneNode(true)));
    const face = el('div', { className: 'leaf face' }, canvas, words, el('b', { className: 'shade' }));
    Object.assign(face.style, { left: `${box.left - room.left}px`, top: `${box.top - room.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    mine.append(face);
    return face;
  });
  if (stills.some((f) => !f)) return null;
  stage.append(mine);
  layer = mine;
  const drop = () => { mine.remove(); if (layer === mine) layer = null; };
  setTimeout(drop, 2500); // whatever happens, it never stays
  return {
    drop,
    /** `ahead` is going on, `right` says that going on moves to the right, `down` that pages go from top to bottom. */
    async play(nodes, { ahead, right, down, dragged = 0 }) {
      const above = !ahead || turnStyle() === 'slide' || down;
      if (above) for (const node of nodes) node.style.zIndex = 6;
      const style = down && turnStyle() === 'flip' ? 'slide' : turnStyle();
      if (style !== 'slide' && style !== 'fade') mine.classList.add('deep');
      const run = [];
      const go = (node, frames, options) => { const a = node.animate(frames, { duration: 520, easing: EASE, fill: 'both', ...options }); run.push(a); return a; };
      if (style === 'fade') go(mine, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease' });
      else if (style === 'slide') {
        const way = (ahead ? 1 : -1) * (right ? 1 : -1);
        // Both pages move together by a whole screen, so they never lie on top of each other, and the old one is
        // gone before it gets there. It starts from wherever the finger left it.
        const far = down ? room.height : room.width;
        const off = (n) => (down ? `0 ${n * (ahead ? 1 : -1)}px` : `${n * way}px 0`);
        const at = Math.max(0, Math.min(far * 0.8, Math.abs(dragged)));
        const pace = { duration: 300 - 90 * (at / far), easing: 'cubic-bezier(.2,.75,.25,1)' };
        for (const node of nodes) go(node, [{ translate: off(far - at) }, { translate: '0 0' }], pace);
        go(mine, [{ translate: '0 0', opacity: 1 }, { opacity: 0, offset: 0.78 }, { translate: off(at - far), opacity: 0 }], pace);
        mine.style.zIndex = 0;
      } else if (nodes.length === 2 && stills.length === 2) {
        // An open book: the outer page lifts over the middle, and its other side is the new page.
        const goes = ahead === right ? 1 : 0; // which half of the screen turns: 1 is the right one
        const side = (list, i) => [...list].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)[i];
        const old = side(stills, goes);
        const next = side(nodes, 1 - goes);
        const turn = goes ? -90 : 90;
        old.style.transformOrigin = goes ? 'left center' : 'right center';
        old.style.zIndex = 2;
        go(old, [{ transform: 'rotateY(0)' }, { transform: `rotateY(${turn}deg)` }], { duration: 300, easing: 'cubic-bezier(.5,0,.9,.6)' });
        go(old.lastChild, [{ opacity: 0 }, { opacity: 0.55 }], { duration: 300 });
        // The new page lands on the still one that has been lying there.
        next.style.transformOrigin = goes ? 'right center' : 'left center';
        next.style.zIndex = 6;
        const landing = go(next, [{ transform: `perspective(2200px) rotateY(${-turn}deg)`, visibility: 'visible' }, { transform: 'perspective(2200px) rotateY(0)', visibility: 'visible' }], { duration: 320, delay: 290, easing: 'cubic-bezier(.1,.5,.3,1)' });
        landing.finished.catch(() => {}).then(() => { next.style.transformOrigin = next.style.zIndex = ''; });
      } else {
        const hinge = right ? 'left center' : 'right center';
        const open = right ? -112 : 112;
        if (ahead) {
          for (const face of stills) {
            face.style.transformOrigin = hinge;
            go(face, [{ transform: 'rotateY(0)', opacity: 1 }, { transform: `rotateY(${open * 0.72}deg)`, opacity: 1, offset: 0.7 }, { transform: `rotateY(${open}deg)`, opacity: 0 }]);
            go(face.lastChild, [{ opacity: 0 }, { opacity: 0.6 }]);
          }
          for (const node of nodes) go(node, [{ filter: 'brightness(.72)' }, { filter: 'brightness(1)' }]);
        } else {
          mine.style.zIndex = 0;
          for (const node of nodes) {
            node.style.transformOrigin = hinge;
            const a = go(node, [{ transform: `perspective(1800px) rotateY(${open}deg)`, opacity: 0 }, { transform: `perspective(1800px) rotateY(${open * 0.72}deg)`, opacity: 1, offset: 0.25 }, { transform: 'perspective(1800px) rotateY(0)', opacity: 1 }]);
            a.finished.catch(() => {}).then(() => { node.style.transformOrigin = ''; });
          }
          go(mine, [{ filter: 'brightness(1)' }, { filter: 'brightness(.6)' }]);
        }
      }
      await Promise.all(run.map((a) => a.finished.catch(() => {})));
      drop();
      for (const a of run) a.cancel();
      if (layer === null) for (const node of nodes) node.style.zIndex = '';
    },
  };
}
