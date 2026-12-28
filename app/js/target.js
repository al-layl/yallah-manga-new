// The language and dialect that manga is translated into (chosen in the You tab).
import { $, el, remember, recall } from './ui.js';
import { TARGETS, STAGE_NAMES, stageOf, warningFor, spokenLetter } from './dialects.js';

export const target = () => ($('dialect').value ? `${$('language').value}-${$('dialect').value}` : $('language').value);

// The main form of each language comes without a label. The rest say how far along they are.
const labelled = (text, target) => (stageOf(target) ? `${text} (${STAGE_NAMES[stageOf(target)]})` : text);
$('language').append(...Object.entries(TARGETS).map(([value, { name }]) => el('option', { value, textContent: labelled(name, value) })));

function fillDialects() {
  const { name, dialects } = TARGETS[$('language').value];
  $('dialect').replaceChildren(el('option', { value: '', textContent: `Standard ${name}` }),
    ...dialects.map(([value, text]) => el('option', { value, textContent: labelled(text, `${$('language').value}-${value}`) })));
}
function changed() {
  const warning = warningFor(target());
  $('target-warning').hidden = !warning;
  $('target-warning').dataset.stage = stageOf(target());
  $('target-warning').textContent = warning;
  $('target-note').textContent = `${spokenLetter(target()) ? 'Pages are in the spoken dialect.' : 'Pages are shown in this language.'} Translation runs on this device, and works offline after one download. Translations can have mistakes.`;
  remember('target', target());
}
$('language').onchange = () => { fillDialects(); changed(); };
$('dialect').onchange = changed;

const [language, dialect = ''] = (recall('target') || 'en').split('-');
$('language').value = TARGETS[language] ? language : 'en';
fillDialects();
if ([...$('dialect').options].some((o) => o.value === dialect)) $('dialect').value = dialect;
changed();
