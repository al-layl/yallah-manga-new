import { isKnown } from './read-fix.js';
// People's names. A translator makes a mess of "Luffy", so names are taken out before it works and put
// back after, written the way the language writes them.
const VOWELS = 'aeiou';
const PAIRS = { sh: 'ش', ch: 'تش', ts: 'تس', th: 'ث', kh: 'خ', gh: 'غ', ph: 'ف', ck: 'ك', ou: 'و', oo: 'و', uu: 'و', ee: 'ي', ii: 'ي', aa: 'ا', ai: 'اي', ei: 'ي', au: 'او', ya: 'يا', yo: 'يو', yu: 'يو', qu: 'كو' };
const LETTERS = { a: 'ا', b: 'ب', c: 'ك', d: 'د', e: 'ي', f: 'ف', g: 'غ', h: 'ه', i: 'ي', j: 'ج', k: 'ك', l: 'ل', m: 'م', n: 'ن', o: 'و', p: 'ب', q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'و', v: 'ف', w: 'و', x: 'كس', y: 'ي', z: 'ز' };
// Known by one spelling already.
const USUAL = { luffy: 'لوفي', monkey: 'مونكي', zoro: 'زورو', nami: 'نامي', usopp: 'أوسوب', sanji: 'سانجي', shanks: 'شانكس', robin: 'روبن', chopper: 'تشوبر', franky: 'فرانكي', brook: 'بروك', garp: 'غارب', ace: 'إيس', roger: 'روجر', gold: 'غولد', monkey: 'مونكي', roronoa: 'رورونوا', goku: 'غوكو', vegeta: 'فيجيتا', naruto: 'ناروتو', sasuke: 'ساسكي', sakura: 'ساكورا', kakashi: 'كاكاشي', ichigo: 'إيتشيغو', eren: 'إيرين', mikasa: 'ميكاسا', armin: 'أرمين', levi: 'ليفاي', tanjiro: 'تانجيرو', nezuko: 'نيزوكو', itadori: 'إيتادوري', gojo: 'غوجو', light: 'لايت', conan: 'كونان', gon: 'غون', killua: 'كيلوا' };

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
  // Who is a man and who a woman, which Arabic, Spanish and French have to know.
  out.who = new Map();
  // The same people in the letters of the original: 五条悟, and 五条 and 悟 where they are written apart.
  out.native = people.flatMap(({ name, native, gender }) => { const parts = (native || '').split(/[\s・]+/).filter((p) => p.length > 1), latin = name.split(/\s+/); return [[(native || '').replace(/\s+/g, ''), name, gender], ...(parts.length === latin.length && parts.length > 1 ? parts.map((p, i) => [p, latin[i], gender]) : [])].filter(([n]) => n.length > 1); });
  // “Gol D. Roger” is lettered GOLD ROGER, GOL D ROGER and so on.
  out.whole = people.flatMap(({ name }) => { const m = name.match(/^(\w{3,}) (\w)\.? (\w{3,})$/); return m ? [[new RegExp(`\\b${m[1]}[ .]*${m[2]}[ .]*${m[3]}\\b`, 'gi'), `${m[1]} ${m[2]}. ${m[3]}`]] : []; });
  for (const { name, role, gender } of people) for (const word of name.split(/[\s.\-・]+/)) {
    const plain = word.normalize('NFD').replace(/[^A-Za-z]/g, '');
    if (plain.length < 3 || (common?.has(plain.toLowerCase()) && !USUAL[plain.toLowerCase()] && role !== 'Main') || /^(the|and|von|van|del)$/i.test(plain)) continue;
    // Yuuji is also lettered Yuji.
    for (const as of new Set([plain, plain.replace(/uu/g, 'u').replace(/ou/g, 'o').replace(/oo/g, 'o')])) if (!out.has(as.toLowerCase())) { out.set(as.toLowerCase(), as[0].toUpperCase() + as.slice(1).toLowerCase()); if (gender) out.who.set(as.toLowerCase(), gender); }
  }
  return out;
}

// The well-known ones in Japanese, Korean and Chinese. Others are written as they are, always the same way.
const EAST = { luffy: 'ルフィ/루피/路飞', shanks: 'シャンクス/샹크스/香克斯', zoro: 'ゾロ/조로/索隆', nami: 'ナミ/나미/娜美', usopp: 'ウソップ/우솝/乌索普', sanji: 'サンジ/상디/山治', chopper: 'チョッパー/쵸파/乔巴', robin: 'ロビン/로빈/罗宾', franky: 'フランキー/프랑키/弗兰奇', brook: 'ブルック/브룩/布鲁克', jinbe: 'ジンベエ/징베/甚平', garp: 'ガープ/가프/卡普', ace: 'エース/에이스/艾斯', roger: 'ロジャー/로저/罗杰', makino: 'マキノ/마키노/玛琪诺', buggy: 'バギー/버기/巴基', loki: 'ロキ/로키/洛基', zeus: 'ゼウス/제우스/宙斯', goku: '悟空/오공/悟空', vegeta: 'ベジータ/베지터/贝吉塔', naruto: 'ナルト/나루토/鸣人', sasuke: 'サスケ/사스케/佐助', sakura: 'サクラ/사쿠라/小樱', kakashi: 'カカシ/카카시/卡卡西', ichigo: '一護/이치고/一护', eren: 'エレン/에렌/艾伦', mikasa: 'ミカサ/미카사/三笠', levi: 'リヴァイ/리바이/利威尔', tanjiro: '炭治郎/탄지로/炭治郎', nezuko: '禰豆子/네즈코/祢豆子', gojo: '五条/고죠/五条', gon: 'ゴン/곤/小杰', killua: 'キルア/키르아/奇犽', conan: 'コナン/코난/柯南' };
export const inEast = (name, language) => EAST[name.toLowerCase()]?.split('/')[['ja', 'ko', 'zh'].indexOf(language)] || name;
/** A Korean ending follows the sound before it: 톰은, 루피는. */
const PARTICLES = { 은: '는', 는: '은', 이: '가', 가: '이', 을: '를', 를: '을', 과: '와', 와: '과', 아: '야', 야: '아' };
const CLOSED_FORM = new Set(['은', '이', '을', '과', '아']);
function joinKorean(name, particle) {
  const last = name.at(-1);
  const closed = /[가-힣]/.test(last) ? (last.charCodeAt(0) - 0xac00) % 28 > 0 : !/[aeiouy]/i.test(last);
  return name + (CLOSED_FORM.has(particle) === closed ? particle : PARTICLES[particle]);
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

Object.assign(STAND_INS, {
  ja: [['Tom', /トム/g], ['Mike', /マイク/g], ['Peter', /ピーター/g], ['Jack', /ジャック/g]],
  ko: [['Tom', /톰/g], ['Mike', /마이크/g], ['Jack', /잭/g], ['Henry', /헨리/g]],
  zh: [['Tom', /[汤湯]姆/g], ['Mike', /[迈邁]克/g], ['Jack', /[杰傑]克/g], ['Peter', /彼得/g]],
});

/** The stand-ins, which must keep their capitals to be seen as names. */
export const standIns = () => [...new Set(Object.values(STAND_INS).flat().map(([name]) => name))];

/** Takes the names out of an English line. Gives { text, back(translated) }. */
export function hideNames(line, names, language, egyptian) {
  const used = [];
  const spots = STAND_INS[language];
  const arabic = language === 'ar';
  const east = /^(ja|ko|zh)$/.test(language);
  const stand = (real) => {
    if (!arabic && !east && !(names.spelling && isKnown(names.spelling, real))) return real;
    let at = used.indexOf(real);
    if (at < 0) { if (used.length >= spots.length) return real; at = used.push(real) - 1; }
    return spots[at][0];
  };
  let text = line;
  const few = line.trim().split(/\s+/).length < 4 && line.trim().split(/\s+/).length > 1;
  if (spots) for (const [is, real] of names.whole || []) text = text.replace(is, () => stand(real));
  // “Monkey D. Luffy” is one name, also where the list of characters has it in another order.
  text = text.replace(/\b([A-Za-z]{3,})[ .]+D[ .]+([A-Za-z]{3,})\b/g, (all, one, two) => { const own = (w) => names.has(w.toLowerCase()); const nice = (w) => w[0].toUpperCase() + w.slice(1).toLowerCase(); return spots && (own(one) || own(two)) && !/^(and|the|you)$/i.test(one) ? stand(`${nice(one)} D. ${nice(two)}`) : all; });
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
  const said = (name) => (arabic ? inArabic(name, egyptian) : east ? inEast(name, language) : name);
  // Now and then a translator leaves the stand-in as it was: Tom.
  const spot = (i) => (east ? `(?:${spots[i][1].source}|(?<![A-Za-z])${spots[i][0]}(?![A-Za-z]))` : spots[i][1].source);
  const back = (done) => (spots ? used.reduce((out, name, i) => (language === 'ko'
    ? out.replace(new RegExp(`${spot(i)}([은는이가을를과와아야])?(?=[\\s,.!?…]|$)`, 'gi'), (_, p) => (p ? joinKorean(said(name), p) : said(name)))
    : out).replace(new RegExp(spot(i), spots[i][1].flags + (east ? 'i' : '')), said(name)), done) : done);
  return { text, back, count: used.length };
}
