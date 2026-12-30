// Whether a translation still says what the original said, as far as that can be seen without a model: a lost “not”,
// a lost number, a question that became an order, half a line that went missing. Cheap, so every line is looked at.
// It errs on the side of silence: a false alarm costs a second question to the model, and heat.

const languageOf = (target) => target.split('-')[0];
const letters = (text) => (text.match(/\p{L}/gu) || []).length;

/* Not: the words that carry it in each language. Dialects are in their language's list. */
const NOT = {
  en: /\b(?:not|never|no|none|nobody|nothing|nowhere|neither|nor|without|cannot|hardly|barely)\b|n['’]t\b/i,
  es: /(?<!\p{L})(?:no|nunca|jamás|nadie|nada|ni|sin|tampoco|ningún|ninguna?|ningunos?|qué va|dejar? de|deja de)(?!\p{L})/iu,
  fr: /(?<!\p{L})(?:ne|pas|jamais|rien|personne|aucune?|ni|sans|plus|non|guère|arrête)(?!\p{L})|(?<!\p{L})n['’]/iu,
  pt: /(?<!\p{L})(?:não|nunca|jamais|ninguém|nada|nem|sem|nenhuma?|tampouco|num)(?!\p{L})/iu,
  de: /(?<!\p{L})(?:nicht|nich|net|ned|nöd|nie|niemals|niemand\p{L}*|nichts|nix|nüt|kein\p{L}*|keis?|ohne|weder|noch nie|nein|un\p{L}{4,})(?!\p{L})/iu,
  ar: /(?<!\p{L})[وف]?(?:لا|ما|مش|مو|مب|موش|ماشي|لم|لن|ليس\p{L}*|لست|بلا|بدون|من غير|غير|ولا|محد|محدش|مفيش|فيش|معدش|عمر\p{L}*|أبدًا|أبدا|ابدا|بطل\p{L}*|إياك|اوعى|أوعى|أوعك)(?!\p{L})|(?<!\p{L})[وف]?م\p{L}{2,}ش(?!\p{L})/u,
  ja: /ない|なく|なかっ|なきゃ|ねえ|ねぇ|ねー|ぬ|ず|ません|まい|へん|ん(?:だ|で|や|わ|よ|な|か|$|[。！？…])|無|不|未|誰も|何も|な[！。よ…!]|な$|やめ|禁/,
  ko: /안|않|못|없|말[고아라자]|마[라요!.…]?(?:\s|$|[!.…])|아니|모르|몰라|절대|아무/,
  zh: /不|没|沒|别|別|无|無|勿|未|莫|唔|冇|咪|非/,
};
/** Says “not” in English, and means it: not “why don't we”, “can't wait”, “isn't it?”. */
function denies(text) {
  const t = text.replace(/[’`]/g, "'");
  if (!/\b(?:not|never|nobody|nothing|no one|cannot|no longer|without)\b|n't\b/i.test(t)) return false;
  return !/\bwhy (?:don't|not|didn't)\b|can(?:'t|not) (?:wait|help|believe|stand)|\bnot (?:only|just|bad|at all|yet|so|quite|exactly|really|again)\b|no(?:t|thing) but|never ?mind|nothing (?:to it|special)|\bno (?:way|problem|wonder|matter|doubt|kidding|sweat|big deal|worries|biggie|fair|thanks)\b|(?:is|are|was|were|do|does|did|has|have|had|wo|would|could|should|ca|ai)n't (?:it|you|he|she|we|they|that|this|i|the|there)\b|\bif not\b|don't (?:tell me|you dare|mention)|\bor not\b|not to mention/i.test(t)
    && !/n't\b[^.!]*\?/.test(t);
}

/* How many letters a language needs for a hundred English ones, at the least that is still the whole line. */
const LEAST = { es: 0.5, fr: 0.5, pt: 0.48, de: 0.55, en: 0.55, ar: 0.36, ja: 0.2, ko: 0.2, zh: 0.11 };
const digits = (text) => (text.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).replace(/(?<=\d)[.,٬ ](?=\d{3}\b)/g, '').match(/\d+/g) || []);
const parts = (text) => text.split(/(?<=[.!?…。！？؟])\s*/).filter((s) => letters(s) > 0);

/** What of the meaning went missing or was put in: [{ what, why, grave }]. Grave: next to nothing is left of it. */
export function lost(line, said, target) {
  const language = languageOf(target);
  const out = [];
  const add = (what, why, grave = false) => out.push({ what, why, grave });
  const { text, from } = line;
  const size = letters(text), now = letters(said);
  if (from === 'en' && NOT[language] && denies(text) && !NOT[language].test(said)) add('negation', 'the “not” of the original is gone, so it says the opposite');
  // A year or an amount may not become another. Small ones are often written as words.
  const have = digits(said);
  for (const n of digits(text)) if (n.length > 1 && !have.includes(n) && (have.length || n.length > 2)) { add('number', `the number ${n} has to stay`); break; }
  if (from === 'en') {
    if (size > 24 && now < size * (LEAST[language] || 0.4)) add('part', 'part of the original is missing: say all of it', now < size * (LEAST[language] || 0.4) * 0.6);
    // Two whole sentences do not become one short one.
    else if (parts(text).filter((s) => letters(s) > 7).length > parts(said).length && now < size * (LEAST[language] || 0.4) * 1.35) add('part', 'one of its sentences is missing: say all of them');
    if (/[?？؟]\s*$/.test(said) && !/\?/.test(text) && !/(?:\.{2}|…)\s*["”]?$/.test(text) && !/^(?:huh|eh|what|right|really|who|why)\b/i.test(text)) add('question', 'the original is not a question');
    if (size <= 14 && size > 1 && now > size * 3.2 + 14 && !['ja', 'zh', 'ko'].includes(language)) add('more', 'it says more than the original does');
  }
  return out;
}
