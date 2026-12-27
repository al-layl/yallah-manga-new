// Small helpers shared by every screen.
export const $ = (id) => document.getElementById(id);
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

export function ask(text, yes = 'Delete', no = 'Keep') {
  $('ask-text').textContent = text;
  $('ask-yes').textContent = yes;
  $('ask-yes').className = yes === 'Delete' ? 'danger' : 'go';
  $('ask-no').textContent = no;
  $('ask').returnValue = '';
  $('ask').showModal();
  return new Promise((resolve) => $('ask').addEventListener('close', () => resolve($('ask').returnValue === 'yes'), { once: true }));
}
$('ask-yes').onclick = () => $('ask').close('yes');
$('ask-no').onclick = () => $('ask').close('');

export const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* no storage */ } };
export const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
