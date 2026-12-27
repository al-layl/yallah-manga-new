import { isKnown } from './read-fix.js';
// People's names. A translator makes a mess of "Luffy", so names are taken out before it works and put
// back after, written the way the language writes them.
const VOWELS = 'aeiou';
const PAIRS = { sh: 'ش', ch: 'تش', ts: 'تس', th: 'ث', kh: 'خ', gh: 'غ', ph: 'ف', ck: 'ك', ou: 'و', oo: 'و', uu: 'و', ee: 'ي', ii: 'ي', aa: 'ا', ai: 'اي', ei: 'ي', au: 'او', ya: 'يا', yo: 'يو', yu: 'يو', qu: 'كو' };
const LETTERS = { a: 'ا', b: 'ب', c: 'ك', d: 'د', e: 'ي', f: 'ف', g: 'غ', h: 'ه', i: 'ي', j: 'ج', k: 'ك', l: 'ل', m: 'م', n: 'ن', o: 'و', p: 'ب', q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'و', v: 'ف', w: 'و', x: 'كس', y: 'ي', z: 'ز' };
// Known by one spelling already.
const USUAL = { luffy: 'لوفي', zoro: 'زورو', nami: 'نامي', usopp: 'أوسوب', sanji: 'سانجي', shanks: 'شانكس', robin: 'روبن', chopper: 'تشوبر', franky: 'فرانكي', brook: 'بروك', garp: 'غارب', ace: 'إيس', roger: 'روجر', gold: 'غولد', monkey: 'مونكي', roronoa: 'رورونوا', goku: 'غوكو', vegeta: 'فيجيتا', naruto: 'ناروتو', sasuke: 'ساسكي', sakura: 'ساكورا', kakashi: 'كاكاشي', ichigo: 'إيتشيغو', eren: 'إيرين', mikasa: 'ميكاسا', armin: 'أرمين', levi: 'ليفاي', tanjiro: 'تانجيرو', nezuko: 'نيزوكو', itadori: 'إيتادوري', gojo: 'غوجو', light: 'لايت', conan: 'كونان', gon: 'غون', killua: 'كيلوا' };

export function inArabic(name, egyptian = false) {
  if (/\s/.test(name)) return name.split(/\s+/).map((word) => (/^d\.?$/i.test(word) ? 'دي' : inArabic(word, egyptian))).join(' ');
  const low = name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  let out = USUAL[low];
  if (!out) {
    const word = low.replace(/([^aeiou])\1/g, '$1');
    out = '';
    for (let i = 0; i < word.length;) {
      const two = word.slice(i, i + 2);
      if (i === 0 && VOWELS.includes(word[0])) { out += { a: 'أ', e: 'إي', i: 'إي', o: 'أو', u: 'أو' }[word[0]]; i++; continue; }
      if (PAIRS[two]) { out += PAIRS[two]; i += 2; continue; }
      // A short e between consonants is not written: Roger, Hunter.
      if (word[i] === 'e' && i === word.length - 2) { i++; continue; }
      if (word[i] === 'e' && i === word.length - 1 && word.length > 4 && !/[aeiou]..?e$/.test(word)) { out += 'ي'; i++; continue; }
      out += LETTERS[word[i]] || '';
      i++;
    }
  }
  return egyptian ? out.replaceAll('غ', 'ج') : out;
}

/** The names worth looking for: single words of four letters and more, or three when they are no ordinary word. */
export function nameWords(people, common) {
  const out = new Map();
  out.common = common;
  // “Gol D. Roger” is lettered GOLD ROGER, GOL D ROGER and so on.
  out.whole = people.flatMap(({ name }) => { const m = name.match(/^(\w{3,}) (\w)\.? (\w{3,})$/); return m ? [[new RegExp(`\\b${m[1]}[ .]*${m[2]}[ .]*${m[3]}\\b`, 'gi'), `${m[1]} ${m[2]}. ${m[3]}`]] : []; });
  for (const { name, role } of people) for (const word of name.split(/[\s.\-・]+/)) {
    const plain = word.normalize('NFD').replace(/[^A-Za-z]/g, '');
    if (plain.length < 3 || (common?.has(plain.toLowerCase()) && !USUAL[plain.toLowerCase()] && role !== 'Main') || /^(the|and|von|van|del)$/i.test(plain)) continue;
    // Yuuji is also lettered Yuji.
    for (const as of new Set([plain, plain.replace(/uu/g, 'u').replace(/ou/g, 'o').replace(/oo/g, 'o')])) if (!out.has(as.toLowerCase())) out.set(as.toLowerCase(), as[0].toUpperCase() + as.slice(1).toLowerCase());
  }
  return out;
}

const nearly = (a, b) => {
  if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
};
// Names every translator knows and leaves alone, to stand in for the real ones.
const STAND_INS = { ar: [['Ahmad', /[أا]حمد/g], ['Omar', /عمر(?![\p{L}])/gu], ['Khaled', /خالد/g], ['Mahmoud', /محمود/g]] };
// Other languages keep Luffy as Luffy, and only stumble when a name is also a word: Shanks, Brook, Ace.
for (const code of ['es', 'fr', 'pt', 'de']) STAND_INS[code] = [['Martin', /Mart[ií]n/g], ['Oscar', /[OÓ]scar/g], ['Victor', /V[ií]c?tor/g], ['Hugo', /Hugo/g]];

/** Takes the names out of an English line. Gives { text, back(translated) }. */
export function hideNames(line, names, language, egyptian) {
  const used = [];
  const spots = STAND_INS[language];
  const arabic = language === 'ar';
  const stand = (real) => {
    if (!arabic && !(names.spelling && isKnown(names.spelling, real))) return real;
    let at = used.indexOf(real);
    if (at < 0) { if (used.length >= spots.length) return real; at = used.push(real) - 1; }
    return spots[at][0];
  };
  let text = line;
  const few = line.trim().split(/\s+/).length < 4 && line.trim().split(/\s+/).length > 1;
  if (spots) for (const [is, real] of names.whole || []) text = text.replace(is, () => stand(real));
  text = text.replace(/[A-Za-z]{3,}(?![A-Za-z]|['’](?!s\b)[A-Za-z])/gi, (word, at) => {
    if (/['’]/.test(text[at - 1] || '')) return word;
    if (spots?.some(([name]) => name === word)) return word;
    const low = word.toLowerCase();
    let real = names.get(low) || names.get(low.replace(/s$/, '')) || (/^['’]s/i.test(text.slice(at + word.length)) && names.get(`${low}s`));
    // A word no dictionary has is somebody's name, or a place: ELBAF.
    if (!real && arabic && names.spelling && low.length > (few ? 2 : 3) && /[aeiouy]/.test(low) && /^[A-Z]/.test(word) && !isKnown(names.spelling, low) && !/(.)\1\1/.test(low)) real = word[0] + low.slice(1);
    if (!real && /^[A-Z]/.test(word) && low.length > 4 && !names.common?.has(low)) for (const [key, name] of names) if (nearly(low, key)) { real = name; break; }
    if (!real) return word;
    return spots ? stand(real) : real;
  });
  // “LUFFY. YOU CAN'T” is a comma read as a dot: somebody is being called.
  text = text.replace(/^([A-Za-z]+)\.(?= [A-Z][A-Z']*\b)/, (all, word) => (used.length && spots?.some(([name]) => name === word) || names.has(word.toLowerCase()) ? `${word},` : all));
  const back = (done) => (spots ? used.reduce((out, name, i) => out.replace(spots[i][1], arabic ? inArabic(name, egyptian) : name), done) : done);
  return { text, back, count: used.length };
}
