// Gets a comic line ready for the translator, and finishes what comes back.

/** W-W-WHAT and B..BUT are one word said nervously. The translator gets the word. */
export const steady = (line) => line.replace(/\b([A-Za-z])(?:\s?[-–.…]{1,3}\s?\1){1,4}(?=[a-z])/gi, '$1').replace(/\b(\w)\1{3,}/g, '$1$1').replace(/([!?])\1{2,}/g, '$1$1')
  // “Want my treasure?” leaves out who is asked, and is taken for “I want”.
  .replace(/(^|[.!?…]\s+)want (?=[^.!?]*\?)/gi, '$1Do you want ');

// Shouts and noises have no translation in a sentence model, only an equal.
const SHOUTS = {
  ar: [[/^h+m+p+h*$/i, 'همف'], [/^(ha){2,}h?$|^(ah){2,}a?$|^ha$/i, 'هههه'], [/^(heh)+e?$|^(he){2,}h?$/i, 'هيهي'], [/^o+w+$|^ouch$/i, 'آآخ'], [/^a+r*g+h+$|^g+a+h+$|^g?ya+h+$|^wa+h+$|^a{2,}h*$/i, 'آآآه'], [/^a+h+$|^o+h*$/i, 'آه'], [/^huh$|^h+m+$|^e+h+$/i, 'ها'], [/^he+y+$/i, 'هي'], [/^wo+a+h*$|^wow$/i, 'واو'], [/^u+g+h+$|^bleh$/i, 'أوف'], [/^sh+$|^psst$/i, 'هسس'], [/^no{2,}$/i, 'لااا'], [/^ye+a+h*$|^yay$/i, 'إيييه'], [/^bo+m+$|^bam$/i, 'بووم'], [/^tsk$/i, 'تسك'], [/^phew$|^whew$/i, 'أوف'], [/^z+$/i, 'خخخ'], [/^gr+$/i, 'غررر']],
  es: [[/^h+m+p+h*$/i, 'Hum'], [/^(ha){1,}h?$/i, 'Jaja'], [/^(he){2,}h?$|^heh$/i, 'Jeje'], [/^o+w+$|^ouch$/i, 'Ay'], [/^huh$|^e+h+$/i, 'Eh'], [/^he+y+$/i, 'Eh'], [/^u+g+h+$/i, 'Uf'], [/^phew$|^whew$/i, 'Uf']],
  fr: [[/^h+m+p+h*$/i, 'Hmpf'], [/^o+w+$|^ouch$/i, 'Aïe'], [/^huh$|^e+h+$/i, 'Hein'], [/^he+y+$/i, 'Hé'], [/^u+g+h+$/i, 'Beurk'], [/^phew$|^whew$/i, 'Ouf']],
  pt: [[/^h+m+p+h*$/i, 'Hunf'], [/^o+w+$|^ouch$/i, 'Ai'], [/^huh$|^e+h+$/i, 'Hã'], [/^he+y+$/i, 'Ei'], [/^u+g+h+$/i, 'Argh'], [/^phew$|^whew$/i, 'Ufa']],
  de: [[/^o+w+$|^ouch$/i, 'Aua'], [/^huh$|^e+h+$/i, 'Hä'], [/^he+y+$/i, 'Hey'], [/^phew$|^whew$/i, 'Puh']],
};
/** The equal of a line that is only a shout, or ''. */
export function shout(line, language) {
  const m = line.trim().match(/^["'.…\s-]*([A-Za-z]+)\s*([!?.…]*)["']?$/);
  const found = m && (SHOUTS[language] || []).find(([is]) => is.test(m[1]));
  if (!found) return '';
  const end = m[2].replace(/\.+/g, '…');
  return found[1] + (language === 'ar' ? end.replaceAll('?', '؟') : end);
}

const FEMALE = /\b(she|her|hers|girl|woman|lady|ladies|mom|mother|sister|miss|mrs|ms|ma'am|queen|princess|wife|daughter|granny|witch|girls|women)\b/i;
// Verbs that end in ي by themselves, whoever is spoken to.
const OWN_YA = /(حك|مش|عط|بك|لاق|صل|خل|غن|شتر|ستن|نس|رم|قل|شو|طف|سو|ود|ورج|فرج|خب|سم|عب|جر|بن|كو|رو|هد|رض|صح|ضو|كف|ساو|داو|حم|رب|نق|قو|وع)ي$/;
const TOLD = { خدي: 'خد', خذي: 'خذ', كولي: 'كول', روحي: 'روح', شوفي: 'شوف', اسمعي: 'اسمع', وقفي: 'وقف', اطلعي: 'اطلع', ارجعي: 'ارجع', قومي: 'قوم', اقعدي: 'اقعد', اسكتي: 'اسكت', شايفة: 'شايف', عارفة: 'عارف', فاهمة: 'فاهم', حاسة: 'حاسس', بخيرة: 'بخير' };
function asMan(word, english) {
  if (TOLD[word]) return TOLD[word];
  // “You did”: قتلتي. With “my” about it could be a thing of mine instead: مدينتي.
  if (/^[\p{L}]{3,}تي$/u.test(word) && /\b(you|your|you're|you've|excuse)\b/i.test(english) && !/\b(my|mine)\b/i.test(english)) return word.slice(0, -1);
  if (/^(ب?ت|حت|هت)\p{L}{3,}ي$/u.test(word) && !/ني$/.test(word) && !OWN_YA.test(word)) return word.slice(0, -1);
  return word;
}
/** With nobody named, Arabic speaks to a man. The model often picks a woman at random. */
export function toOne(text, english, parse) {
  if (!/\b(excuse|see|you|your|don't|do|let|come|go|look|wait|stop|get|give|take|tell)\b/i.test(english) || FEMALE.test(english)) return text;
  return text.replace(/[\p{L}\p{M}]+/gu, (word) => {
    if (/^(إنتي|انتي|أنتي)$/.test(word)) return word.slice(0, -1);
    const found = /ي/.test(word.slice(2)) && parse(word);
    const at = found?.parts?.findIndex((p) => p.note === 'to a woman') ?? -1;
    if (at < 0) return word.replace(/^([\p{L}]{2,}ت)ي(لي|لك|ني|نا|ه|ها|هم)$/u, '$1$2');
    // بتلاقي ends in its own ي, so only one that was added goes.
    return found.parts.filter((_, i) => i !== at).map((p) => p.text).join('');
  }).replace(/انت /g, 'إنت ').replace(/[\p{L}\p{M}]+/gu, (word) => asMan(word, english));
}
