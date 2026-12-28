// Gets a comic line ready for the translator, and finishes what comes back.

/** W-W-WHAT and B..BUT are one word said nervously. The translator gets the word. */
export const steady = (line) => line.normalize('NFD').replace(/(?<=[A-Za-z])[\u0300-\u036f]+/g, '').normalize('NFC').replace(/\b([A-Za-z])(?:\s?[-–.…]{1,3}\s?\1){1,4}(?=[a-z])/gi, '$1').replace(/\b(\w)\1{3,}/g, '$1$1').replace(/([!?])\1{2,}/g, '$1$1')
  // “Want my treasure?” leaves out who is asked, and is taken for “I want”.
  .replace(/(^|[.!?…]\s+)want (?=[^.?]*\?)/gi, '$1Do you want ');

// Shouts and noises have no translation in a sentence model, only an equal.
const SHOUTS = {
  ar: [[/^(g?[uy]?w?a{2,}h*|u*w+a{2,}h*|u*w+a+h+|[gkhd][yw]?a{2,}h*|gaba+|r+a{2,}h*|[kg]?ya{3,}h*)$/i, 'آآآه'], [/^u+-?o{3,}h*$|^o{3,}h*$/i, 'أووو'], [/^b+z+t*$/i, 'بززز'], [/^h+u+f+$/i, 'هف'], [/^g+[ru]+g*l*e*$|^gr{2,}$/i, 'غررر'], [/^h+m+p+h*$/i, 'همف'], [/^(ha){2,}h?$|^(ah){2,}a?$|^ha$/i, 'هههه'], [/^(heh)+e?$|^(he){2,}h?$/i, 'هيهي'], [/^o+w+$|^ouch$/i, 'آآخ'], [/^a+r*g+h+$|^g+a+h+$|^g?ya+h+$|^wa+h+$|^a{2,}h*$/i, 'آآآه'], [/^a+h+$|^o+h*$/i, 'آه'], [/^huh$|^h+m+$|^e+h+$/i, 'ها'], [/^he+y+$/i, 'هي'], [/^wo+a+h*$|^wow$/i, 'واو'], [/^u+g+h+$|^bleh$/i, 'أوف'], [/^sh+$|^psst$/i, 'هسس'], [/^no{2,}$/i, 'لااا'], [/^ye+a+h*$|^yay$/i, 'إيييه'], [/^bo+m+$|^bam$/i, 'بووم'], [/^tsk$/i, 'تسك'], [/^phew$|^whew$/i, 'أوف'], [/^z+$/i, 'خخخ'], [/^gr+$/i, 'غررر']],
  es: [[/^h+m+p+h*$/i, 'Hum'], [/^(ha){1,}h?$/i, 'Jaja'], [/^(he){2,}h?$|^heh$/i, 'Jeje'], [/^o+w+$|^ouch$/i, 'Ay'], [/^huh$|^e+h+$/i, 'Eh'], [/^he+y+$/i, 'Eh'], [/^u+g+h+$/i, 'Uf'], [/^phew$|^whew$/i, 'Uf']],
  fr: [[/^h+m+p+h*$/i, 'Hmpf'], [/^o+w+$|^ouch$/i, 'Aïe'], [/^huh$|^e+h+$/i, 'Hein'], [/^he+y+$/i, 'Hé'], [/^u+g+h+$/i, 'Beurk'], [/^phew$|^whew$/i, 'Ouf']],
  pt: [[/^h+m+p+h*$/i, 'Hunf'], [/^o+w+$|^ouch$/i, 'Ai'], [/^huh$|^e+h+$/i, 'Hã'], [/^he+y+$/i, 'Ei'], [/^u+g+h+$/i, 'Argh'], [/^phew$|^whew$/i, 'Ufa']],
  de: [[/^o+w+$|^ouch$/i, 'Aua'], [/^huh$|^e+h+$/i, 'Hä'], [/^he+y+$/i, 'Hey'], [/^phew$|^whew$/i, 'Puh']],
};
/** The equal of a line that is only a shout, or ''. */
export function shout(line, language) {
  // GA HA HA HA!, KYA HA HA: one laugh, however long.
  const laugh = line.trim().match(/^\W*(?:(?:ga|kya|gya|wa|da|bwa|mwa|fu|ze|zeha|ya)[\s-]+)?((?:ha+|he+|heh|hee|ho)(?:[\s,.-]*(?:ha+|he+|heh|hee|ho))+)\W*$/i);
  if (laugh) { const loud = /!/.test(line) ? '!' : ''; const he = /^he/i.test(laugh[1]); const own = { ar: he ? 'هيهيهي' : 'هههههه', es: he ? 'Jejeje' : 'Jajaja', pt: he ? 'Hehehe' : 'Hahaha', fr: he ? 'Héhéhé' : 'Hahaha', de: he ? 'Hehehe' : 'Hahaha', ja: he ? 'へへへ' : 'はははは', ko: he ? '헤헤헤' : '하하하', zh: he ? '嘿嘿嘿' : '哈哈哈' }[language]; return own ? own + (/^(ja|zh)$/.test(language) ? loud.replace('!', '！') : loud) : ''; }
  const words = line.trim().split(/\s+/);
  if (words.length > 1 && words.length < 5) { const each = words.map((w) => shout(w, language)); if (each.every(Boolean)) return each.filter((w, i) => i === 0 || w !== each[i - 1]).join(' '); }
  const m = line.trim().match(/^["'.…\s-]*([A-Za-z]+)\s*([!?.…]*)["']?$/);
  const found = m && (SHOUTS[language] || []).find(([is]) => is.test(m[1]));
  // A sound with no vowel in it is no word: BZZT is not “but”.
  if (!found) return m && language !== 'ar' && m[1].length > 2 && !/[aeiouy]/i.test(m[1]) && /(.)\1/i.test(m[1]) ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() + m[2].replace(/\.+/g, '…') : '';
  const end = m[2].replace(/\.+/g, '…');
  return found[1] + (language === 'ar' ? end.replaceAll('?', '؟') : end);
}

const FEMALE = /\b(she|her|hers|girl|woman|lady|ladies|mom|mother|sister|miss|mrs|ms|ma'am|queen|princess|wife|daughter|granny|witch|girls|women)\b/i;
// Verbs that end in ي by themselves, whoever is spoken to.
const OWN_YA = /(حك|مش|عط|بك|لاق|صل|خل|غن|شتر|ستن|نس|رم|قل|شو|طف|سو|ود|ورج|فرج|خب|سم|عب|جر|بن|كو|رو|هد|رض|صح|ضو|كف|ساو|داو|حم|رب|نق|قو|وع)ي$/;
const TOLD = { اذهبي: 'اذهب', انظري: 'انظر', توقفي: 'توقف', انتظري: 'انتظر', أخبريني: 'أخبرني', اتركيني: 'اتركني', 'يومكِ': 'يومك', تقربي: 'تقرب', اتفضلي: 'اتفضل', تفضلي: 'تفضل', خدي: 'خد', خذي: 'خذ', كولي: 'كول', روحي: 'روح', شوفي: 'شوف', اسمعي: 'اسمع', وقفي: 'وقف', اطلعي: 'اطلع', ارجعي: 'ارجع', قومي: 'قوم', اقعدي: 'اقعد', اسكتي: 'اسكت', شايفة: 'شايف', عارفة: 'عارف', فاهمة: 'فاهم', حاسة: 'حاسس', بخيرة: 'بخير' };
function asMan(word, english, before = '') {
  if (TOLD[word]) return TOLD[word];
  // “You did”: قتلتي. With “my” about it could be a thing of mine instead: مدينتي.
  if (/^[\p{L}]{2,}تي$/u.test(word) && !/^(ستي|بنتي|اختي|أختي|وقتي|بيتي|التي|اللتي|اللاتي|يأتي|ستأتي|سيأتي)$/.test(word) && /\b(you|your|you're|you've|excuse)\b/i.test(english) && !/\b(my|mine)\b/i.test(english)) return word.slice(0, -1);
  // “If you touch my crew”: only a verb can follow these.
  if (/^[\p{L}]{3,}تي$/u.test(word) && /^(لو|إذا|اذا|ليش|ما)$/.test(before) && /\byou\b/i.test(english)) return word.slice(0, -1);
  if (/تيش$/.test(word) && word.length > 5 && /\byou\b/i.test(english)) return word.replace(/تيش$/, 'تش');
  if (/^(ب?ت|حت|هت)\p{L}{3,}ي$/u.test(word) && !/ني$/.test(word) && !OWN_YA.test(word)) return word.slice(0, -1);
  return word;
}
/** With nobody named, Arabic speaks to a man. The model often picks a woman at random. */
export function toOne(text, english, parse) {
  if (FEMALE.test(english)) return text;
  text = text.replace(/(?:الله|رب) الشمس/g, 'إله الشمس');
  // Hey is not “these”. And قاعدة لنا was joined up.
  if (/^\W*hey\b/i.test(english)) text = text.replace(/^هاي(?=[\s،,!])/, 'هيه');
  text = text.replace(/ة(لنا|لي|لك|له|لها|لهم|لكم)(?![\p{L}])/gu, 'ة إ$1').replace(/^([آأا]ه) موافقة/, '$1 موافق');
  text = text.replace(/كِ(?![\p{L}\p{M}])/gu, 'ك').replace(/أنتِ/g, 'أنت');
  return text.replace(/[\p{L}\p{M}]+/gu, (word) => {
    if (/^(إنتي|انتي|أنتي)$/.test(word)) return word.slice(0, -1);
    const found = /ي/.test(word.slice(2)) && parse(word);
    const at = found?.parts?.findIndex((p) => p.note === 'to a woman') ?? -1;
    if (at < 0) return word.replace(/^([\p{L}]{2,}ت)ي(لي|لك|ني|نا|ه|ها|هم)$/u, '$1$2');
    // بتلاقي ends in its own ي, so only one that was added goes.
    return found.parts.filter((_, i) => i !== at).map((p) => p.text).join('');
  }).replace(/(?<!\p{L})انت /gu, 'إنت ')
    .replace(/[\p{L}\p{M}]+/gu, (word, at, all) => asMan(word, english, all.slice(0, at).trim().split(/\s+/).at(-1)))
    // An order at the start of a sentence: اشربي.
    .replace(/(^|[!؟.…،]\s*|\sو\s?)(ا\p{L}{3}ي)(?![\p{L}])/gu, (all, before, word) => (/^(اشتري|استني|اعملي|اساسي|اجنبي|انساني)$/.test(word) ? (word === 'اعملي' ? `${before}اعمل` : all) : before + word.slice(0, -1)))
    // How I or you feel: أنا خايفة.
    .replace(/(^|[!؟.…،]\s*|(?:^|\s)(?:أنا|انا|إنت|انت|مش|كتير|لساتك|لسا|كنت|ليش|وأنا|وانا)\s+(?:مش\s+|كتير\s+|لسا\s+)?)(خايف|زعلان|تعبان|جوعان|مبسوط|مستعد|متأكد|متأسف|آسف|موافق|بردان|عطشان|سكران|مجنون|غبي|وحيد|كذاب|جبان|قوي|صغير|كبير|جاهز|عارف|فاهم|متفاجئ|سعيد|حزين|غلطان|مريض|لوحد)(?:ة|ه)(?![\p{L}])/gu, '$1$2');
}
