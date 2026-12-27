// The language and dialect that manga is translated into (chosen in the You tab).
import { $, el, remember, recall } from './ui.js';
import { TARGETS, needsClaude } from './dialects.js';

export const target = () => ($('dialect').value ? `${$('language').value}-${$('dialect').value}` : $('language').value);

$('language').append(...Object.entries(TARGETS).map(([value, { name }]) => el('option', { value, textContent: name })));

function fillDialects() {
  const { name, offline, dialects } = TARGETS[$('language').value];
  $('dialect').replaceChildren(
    ...(offline ? [el('option', { value: '', textContent: `Standard ${name}` })] : []),
    ...dialects.map(([value, textContent]) => el('option', { value, textContent })),
  );
}
function changed() {
  $('target-note').textContent = needsClaude(target())
    ? 'Manga is shown in this language, translated by Claude. When you open one, the text from the page you are on and the next one is sent to Claude and counts toward your Claude usage. The pictures stay on this device.'
    : 'Manga is shown in this language. Translation runs on this device, free and offline after one download.';
  remember('target', target());
}
$('language').onchange = () => { fillDialects(); changed(); };
$('dialect').onchange = changed;

const [language, dialect = ''] = (recall('target') || 'en').split('-');
$('language').value = TARGETS[language] ? language : 'en';
fillDialects();
if ([...$('dialect').options].some((o) => o.value === dialect)) $('dialect').value = dialect;
changed();
