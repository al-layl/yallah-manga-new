// "This translation is wrong." Reports wait on this device until the reader sends them. There is no server that takes them.
import { $, el, recall, remember } from './ui.js';
import { LANGUAGES } from './ocr.js';
import { nameOf } from './dialects.js';
import { EDITION } from './translate.js';

const ISSUES = 'https://github.com/al-layl/yallah-manga-new/issues/new';
const kept = () => { try { return JSON.parse(recall('reports')) || []; } catch { return []; } };
const keep = (list) => remember('reports', JSON.stringify(list.slice(-100)));
export const reportsWaiting = () => kept().length;

const textOf = (r) => [`${r.title}, page ${r.page}`, `${r.from} to ${r.to}`, `It says: ${r.original}`, r.shown && `Translated: ${r.shown}`, r.better && `Better: ${r.better}`, r.note && `Note: ${r.note}`].filter(Boolean).join('\n');
const letter = (list) => `YallaManga translation ${list.length === 1 ? 'report' : 'reports'} (translator ${EDITION})\n\n${list.map(textOf).join('\n\n')}`;

let hooks = {};
export const setUpReports = (given) => { hooks = given; };

function drawSend() {
  const list = kept();
  $('report-send').hidden = !list.length;
  $('report-count').textContent = `${list.length} ${list.length === 1 ? 'report' : 'reports'} to send`;
  $('report-share').hidden = !navigator.share;
  $('report-online').href = `${ISSUES}?title=${encodeURIComponent(`Translation: ${list.length} ${list.length === 1 ? 'line' : 'lines'}`)}&body=${encodeURIComponent(letter(list).slice(0, 5500))}`;
  hooks.changed?.();
}
const say = (text) => { $('report-note').textContent = text; };
$('report-share').onclick = async () => { try { await navigator.share({ title: 'YallaManga translations', text: letter(kept()) }); say('Sent? Then clear them.'); } catch (error) { if (error?.name !== 'AbortError') say('Sharing didn’t work. Copy them instead.'); } };
$('report-copy').onclick = async () => { try { await navigator.clipboard.writeText(letter(kept())); say('Copied. Paste it in a message to us.'); } catch { say('Copying is not allowed here.'); } };
$('report-clear').onclick = () => { keep([]); drawSend(); say(''); };

/** `bubble` is the line to start on, when it is known. Without a book, only the waiting reports are shown. */
export function openReport({ book, index, bubbles = [], to, bubble } = {}) {
  say('');
  $('report-form').hidden = !book;
  $('report-title').textContent = book ? 'Report a bad translation' : 'Your reports';
  if (book) {
    const lines = bubbles.filter((b) => b.text?.trim());
    let chosen = bubble && lines.includes(bubble) ? bubble : lines.length === 1 ? lines[0] : null;
    $('report-lines').replaceChildren(...lines.map((b) => {
      const row = el('button', { type: 'button', className: 'row', dir: 'auto', onclick: () => { chosen = b; for (const other of $('report-lines').children) other.setAttribute('aria-pressed', other === row); } }, b.translations?.[to] || b.text, el('small', { textContent: b.translations?.[to] ? b.text : '', dir: 'auto' }));
      row.setAttribute('aria-pressed', b === chosen);
      return row;
    }));
    $('report-better').value = $('report-why').value = '';
    $('report-which').textContent = lines.length ? 'Which line?' : 'No text was read on this page. Tell us what’s missing.';
    $('report-form').onsubmit = (event) => {
      event.preventDefault();
      if (lines.length && !chosen) return say('Tap the line that is wrong first.');
      keep([...kept(), { title: book.title, page: index + 1, from: LANGUAGES[book.lang]?.name || book.lang, to: nameOf(to), original: chosen?.text || '(not read)', shown: chosen?.translations?.[to] || '', better: $('report-better').value.trim(), note: $('report-why').value.trim() }]);
      $('report-form').hidden = true;
      drawSend();
      say('Saved. Send it now, or read on and send them all later from You.');
    };
  }
  drawSend();
  $('report-sheet').showModal();
}
