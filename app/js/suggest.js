// The suggestion box: a bug or an idea, sent through our Google Form. Until the form has an address here,
// the same words can be shared or copied.
import { $, el } from './ui.js';
import { DOODLES } from './doodles.js';
import { nameOf } from './dialects.js';
import { target } from './target.js';

// The form's public address (…/viewform) and the numbers of its questions, from “Get pre-filled link”.
const FORM = { address: 'https://docs.google.com/forms/d/e/1FAIpQLSeBBjzA7HGawcdsFjPTHVlFdnOhegi9Q3um-DvhSI-7oRK_sQ/viewform?usp=pp_url', kind: '1590135545', text: '1674683610', device: '250089796' };
export const BUILD = '2026.12.27';

const KINDS = { bug: ['Something is broken', 'What happened, and what did you tap just before?'], idea: ['I have an idea', 'What would you like YallaManga to do?'], other: ['Something else', 'What’s on your mind?'] };
let kind = 'bug';
const device = () => {
  const ua = navigator.userAgent;
  const name = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Other';
  const version = ua.match(/(?:iPhone OS|CPU OS|Android) ([\d_.]+)/)?.[1]?.replaceAll('_', '.') || '';
  return `${name}${version ? ` ${version}` : ''}, build ${BUILD}, learning ${nameOf(target())}, screen ${innerWidth}×${innerHeight}`;
};
const say = (text) => { $('box-note').textContent = text; };
const letter = () => `YallaManga: ${KINDS[kind][0]}\n\n${$('box-text').value.trim()}\n\n${device()}`;

function draw() {
  $('box-kinds').replaceChildren(...Object.entries(KINDS).map(([id, [name]]) => {
    const b = el('button', { type: 'button', textContent: name, onclick: () => { kind = id; draw(); } });
    b.setAttribute('aria-pressed', id === kind);
    return b;
  }));
  $('box-label').textContent = KINDS[kind][1];
}
export function openBox() {
  $('box-art').innerHTML = DOODLES.box;
  $('box-device').textContent = `Sent along to help us: ${device()}.`;
  $('box-send').textContent = FORM.address ? 'Continue to the form' : navigator.share ? 'Send it' : 'Copy it';
  $('box-form').hidden = !FORM.address;
  say('');
  draw();
  $('box-sheet').showModal();
}
$('box-write').onsubmit = async (event) => {
  event.preventDefault();
  if (!$('box-text').value.trim()) return say('Write a few words first.');
  if (FORM.address) {
    const url = new URL(FORM.address);
    for (const [name, value] of [['kind', KINDS[kind][0]], ['text', $('box-text').value.trim()], ['device', device()]]) if (FORM[name]) url.searchParams.set(`entry.${FORM[name]}`, value.slice(0, 1500));
    window.open(url.href, '_blank', 'noopener');
    say('Press Submit on the form, and we’ll read it.');
    return;
  }
  try {
    if (navigator.share) { await navigator.share({ title: 'YallaManga', text: letter() }); say('Thank you!'); $('box-text').value = ''; } else { await navigator.clipboard.writeText(letter()); say('Copied. Paste it in a message to us. Thank you!'); }
  } catch (error) { if (error?.name !== 'AbortError') say('That didn’t work here. Take a screenshot and send us that.'); }
};
