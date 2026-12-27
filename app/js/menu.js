// The app's own dropdown. The real <select> stays in place and keeps the value, so everything that
// reads or sets it still works; only the list the browser would drop is replaced.
import { el } from './ui.js';

const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
let shown = null; // { menu, select }

function shut(refocus) {
  if (!shown) return;
  const { menu, select } = shown;
  shown = null;
  select.setAttribute('aria-expanded', 'false');
  menu.hidePopover();
  if (refocus) select.focus({ preventScroll: true });
}

function place(menu, box) {
  const gap = 6;
  const edge = 12;
  const width = Math.min(Math.max(box.width, menu.offsetWidth), innerWidth - edge * 2);
  const below = innerHeight - box.bottom - gap - edge;
  const above = box.top - gap - edge;
  const up = below < Math.min(menu.scrollHeight, 260) && above > below;
  const rtl = getComputedStyle(document.body).direction === 'rtl';
  const wanted = box.width > 240 || rtl ? box.left : box.right - width;
  Object.assign(menu.style, {
    minWidth: `${width}px`, maxHeight: `${Math.min(up ? above : below, 440)}px`,
    left: `${Math.max(edge, Math.min(wanted, innerWidth - width - edge))}px`,
    top: up ? 'auto' : `${box.bottom + gap}px`, bottom: up ? `${innerHeight - box.top + gap}px` : 'auto',
    transformOrigin: `${up ? 'bottom' : 'top'} ${box.width > 240 ? 'center' : 'right'}`,
  });
}

function drop(select) {
  if (shown?.select === select) return shut(true);
  shut();
  if (select.disabled || !select.options.length) return;
  const menu = el('div', { className: 'menu', popover: 'auto', role: 'listbox' });
  menu.setAttribute('aria-label', select.labels?.[0]?.textContent || select.ariaLabel || 'Choose');
  const items = [...select.options].map((option) => {
    const item = el('button', { type: 'button', role: 'option', innerHTML: CHECK, disabled: option.disabled, onclick: () => {
      const changed = select.value !== option.value;
      shut(true);
      if (!changed) return;
      select.value = option.value;
      for (const type of ['input', 'change']) select.dispatchEvent(new Event(type, { bubbles: true }));
    } });
    item.prepend(el('span', { textContent: option.textContent }));
    item.setAttribute('aria-selected', option.selected);
    return item;
  });
  menu.append(...items);
  let typed = '';
  let typing = 0;
  menu.onkeydown = (event) => {
    const at = items.indexOf(document.activeElement);
    const go = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[event.key];
    if (go !== undefined) { event.preventDefault(); items[Math.max(0, Math.min(go, items.length - 1))].focus(); }
    else if (event.key === 'Tab') { event.preventDefault(); shut(true); }
    else if (event.key.length === 1 && event.key !== ' ') {
      clearTimeout(typing);
      typed += event.key.toLowerCase();
      typing = setTimeout(() => { typed = ''; }, 700);
      items.find((i) => i.textContent.trim().toLowerCase().startsWith(typed))?.focus();
    }
    event.stopPropagation();
  };
  // Tapping away or Escape closes it by itself; either way it is taken out once it has faded.
  menu.addEventListener('toggle', (event) => {
    if (event.newState !== 'closed') return;
    if (shown?.menu === menu) { shown = null; select.setAttribute('aria-expanded', 'false'); if (document.activeElement === document.body) select.focus({ preventScroll: true }); }
    setTimeout(() => menu.remove(), 260);
  });
  // Inside an open sheet everything outside it is switched off, so the menu has to live in the sheet.
  (select.closest('dialog') || document.body).append(menu);
  shown = { menu, select };
  select.setAttribute('aria-expanded', 'true');
  menu.showPopover();
  place(menu, select.parentElement.getBoundingClientRect());
  const chosen = items[select.selectedIndex] || items[0];
  chosen.scrollIntoView({ block: 'nearest' });
  chosen.focus({ preventScroll: true });
}

/** Gives every dropdown under `root` the app's own list. */
export function dress(root = document) {
  if (!HTMLElement.prototype.showPopover) return; // an old browser keeps its own
  for (const select of root.querySelectorAll('select')) {
    if (select.parentElement.classList.contains('pick')) continue;
    const box = el('div', { className: 'pick' });
    select.replaceWith(box);
    box.append(select);
    select.setAttribute('aria-haspopup', 'listbox');
    select.setAttribute('aria-expanded', 'false');
    let wasOpen = false; // the press that lands here has already closed an open menu
    box.onpointerdown = () => { wasOpen = shown?.select === select; };
    box.onclick = () => { if (wasOpen && !shown) { wasOpen = false; return; } drop(select); };
    select.onkeydown = (event) => { if ([' ', 'Enter', 'ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); drop(select); } };
  }
}
addEventListener('resize', () => shut());
document.addEventListener('scroll', (event) => { if (shown && !shown.menu.contains(event.target)) shut(); }, true);
