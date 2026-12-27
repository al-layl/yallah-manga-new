// The languages to translate into, all on the device. Each has a standard form, and regional forms that are
// made in one of three ways: `rules` (dialect-rules.js), `model` (dialect-worker.js, with the letter
// that model knows it by), or neither yet, in which case the standard form is shown and the app says so.
// To add a dialect, add a line: [code, name, how, stage]. The stage is how sure we are of it:
// '' ready, BETA reads well but has not been judged by people who speak it, WAIT not good enough yet.
const BETA = 'beta';
const WAIT = 'wait';

const RULES = 'rules';
const LATER = '';
export const TARGETS = {
  en: { name: 'English', dialects: [['US', 'American', RULES], ['GB', 'British', RULES], ['AU', 'Australian', RULES, BETA]] },
  ar: { name: 'Arabic', dialects: [
    ['PS', 'Palestinian', 'P'], ['EG', 'Egyptian', 'E'], ['JO', 'Jordanian', 'P', BETA], ['SY', 'Syrian', 'S', BETA], ['LB', 'Lebanese', 'L', BETA],
    ['SA', 'Gulf', LATER, WAIT], ['IQ', 'Iraqi', LATER, WAIT], ['MA', 'Moroccan (Darija)', LATER, WAIT], ['TN', 'Tunisian', LATER, WAIT],
  ] },
  es: { name: 'Spanish', dialects: [['MX', 'Mexican', RULES], ['ES', 'Spain (Castilian)', RULES], ['AR', 'Argentinian', RULES, BETA], ['CO', 'Colombian', RULES, BETA], ['PR', 'Puerto Rican', RULES, BETA]] },
  fr: { name: 'French', dialects: [['FR', 'France', RULES], ['CA', 'Quebec', RULES, BETA]] },
  pt: { name: 'Portuguese', dialects: [['BR', 'Brazilian', RULES], ['PT', 'European', RULES, BETA]] },
  de: { name: 'German', dialects: [['DE', 'Germany', RULES], ['AT', 'Austrian', RULES, WAIT], ['CH', 'Swiss', RULES, WAIT]] },
  // Into these three even the standard form is stiff, so the whole language is in beta.
  ja: { name: 'Japanese', stage: BETA, dialects: [['KS', 'Kansai', RULES, WAIT]] },
  ko: { name: 'Korean', stage: BETA, dialects: [['BS', 'Busan', RULES, WAIT]] },
  zh: { name: 'Chinese', stage: BETA, dialects: [['TW', 'Taiwanese Mandarin', RULES, BETA], ['HK', 'Cantonese', RULES, WAIT]] },
};

export const languageOf = (target) => target.split('-')[0];
const dialectOf = (target) => TARGETS[languageOf(target)].dialects.find(([code]) => code === target.split('-')[1]);

export function nameOf(target) {
  const dialect = dialectOf(target);
  return dialect ? `${TARGETS[languageOf(target)].name}, ${dialect[1]}` : TARGETS[languageOf(target)].name;
}
/** Is a manga in this language already what the reader asked for? */
export const sameLanguage = (lang, target) => lang === languageOf(target);

/** The letter the spoken Arabic model knows this dialect by, or ''. */
export const spokenLetter = (target) => { const how = dialectOf(target)?.[2]; return how && how !== RULES ? how : ''; };
/** A dialect the app cannot make yet, so it shows the standard form. */
export const standsIn = (target) => dialectOf(target)?.[2] === LATER;
/** How sure we are of it: '' ready, 'beta' or 'wait'. */
export const stageOf = (target) => dialectOf(target)?.[3] || TARGETS[languageOf(target)].stage || '';
export const STAGE_NAMES = { beta: 'beta', wait: 'wait for release' };
/** The warning shown with a language that is not ready, or ''. */
export function warningFor(target) {
  const stage = stageOf(target);
  const language = TARGETS[languageOf(target)].name;
  const name = nameOf(target).split(', ').at(-1).replace(/ \(.*\)/, '');
  const own = name === language || /Mandarin|Cantonese/.test(name) ? name : `${name} ${language}`;
  if (stage === 'beta') return `This feature is still in beta. ${own} is readable, but expect some odd lines.`;
  if (stage === 'wait') return standsIn(target) ? `Wait for the real release. The app can’t write ${own} yet, so pages show standard ${TARGETS[languageOf(target)].name}.` : `Wait for the real release. ${own} is only the standard language with some words swapped, so many lines will be wrong.`;
  return '';
}
