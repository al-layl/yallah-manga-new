// The languages to translate into, all on the device. Each has a standard form, and regional forms that are
// made in one of three ways: `rules` (dialect-rules.js), `model` (dialect-worker.js, with the letter
// that model knows it by), or neither yet, in which case the standard form is shown and the app says so.
// To add a dialect, add a line: [code, name, how, note].

const RULES = 'rules';
const LATER = '';
export const TARGETS = {
  en: { name: 'English', dialects: [['US', 'American', RULES], ['GB', 'British', RULES], ['AU', 'Australian', RULES]] },
  ar: { name: 'Arabic', dialects: [
    ['PS', 'Palestinian', 'P'], ['JO', 'Jordanian', 'P'], ['SY', 'Syrian', 'S'], ['LB', 'Lebanese', 'L'], ['EG', 'Egyptian', 'E'],
    ['SA', 'Gulf', LATER], ['IQ', 'Iraqi', LATER], ['MA', 'Moroccan (Darija)', LATER], ['TN', 'Tunisian', LATER],
  ] },
  es: { name: 'Spanish', dialects: [['MX', 'Mexican', RULES], ['ES', 'Spain (Castilian)', RULES], ['AR', 'Argentinian', RULES], ['CO', 'Colombian', RULES], ['PR', 'Puerto Rican', RULES]] },
  fr: { name: 'French', dialects: [['FR', 'France', RULES], ['CA', 'Quebec', RULES]] },
  pt: { name: 'Portuguese', dialects: [['BR', 'Brazilian', RULES], ['PT', 'European', RULES]] },
  de: { name: 'German', dialects: [['DE', 'Germany', RULES], ['AT', 'Austrian', RULES, 'Beta'], ['CH', 'Swiss', RULES, 'Beta']] },
  ja: { name: 'Japanese', dialects: [['KS', 'Kansai', RULES, 'Beta']] },
  ko: { name: 'Korean', dialects: [['BS', 'Busan', RULES, 'Beta']] },
  zh: { name: 'Chinese', dialects: [['TW', 'Taiwanese Mandarin', RULES], ['HK', 'Cantonese', RULES, 'Beta']] },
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
export const isBeta = (target) => dialectOf(target)?.[3] === 'Beta';
