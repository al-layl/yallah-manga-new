// The language and dialect that manga is translated into (chosen in the You tab).
import { $, el, remember, recall } from './ui.js';
import { TARGETS, standsIn, isBeta, spokenLetter } from './dialects.js';

export const target = () => ($('dialect').value ? `${$('language').value}-${$('dialect').value}` : $('language').value);

$('language').append(...Object.entries(TARGETS).map(([value, { name }]) => el('option', { value, textContent: name })));

function fillDialects() {
  const { name, dialects } = TARGETS[$('language').value];
  $('dialect').replaceChildren(el('option', { value: '', textContent: `Standard ${name}` }),
    ...dialects.map(([value, text, , note]) => el('option', { value, textContent: note ? `${text} (${note})` : text })));
}
function changed() {
  $('target-note').textContent = standsIn(target()) ? 'The app can’t write this dialect yet, so pages are in the standard language for now.'
    : isBeta(target()) ? 'This dialect is a first try: standard translation with local words and endings. Some lines will sound off.'
      : spokenLetter(target()) ? 'Pages are in the spoken dialect. Translation runs on this device, free and offline after one download.'
        : 'Pages are shown in this language. Translation runs on this device, free and offline after one download.';
  remember('target', target());
}
$('language').onchange = () => { fillDialects(); changed(); };
$('dialect').onchange = changed;

const [language, dialect = ''] = (recall('target') || 'en').split('-');
$('language').value = TARGETS[language] ? language : 'en';
fillDialects();
if ([...$('dialect').options].some((o) => o.value === dialect)) $('dialect').value = dialect;
changed();
