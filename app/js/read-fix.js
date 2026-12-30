// Puts right what the text reader often gets wrong in comic lettering, and turns down what is not words.
import { loadPacked } from './packed.js';

let known = null;
export async function loadCommon() {
  known ||= loadPacked('common').then((lists) => new Set(lists.en)).catch(() => new Set());
  return known;
}
let full = null;
/** Every word worth spelling right: the common ones and some fifty thousand more. */
export async function loadSpelling() {
  full ||= Promise.all([loadCommon(), loadPacked('spell').catch(() => [])]).then(([few, many]) => new Set([...few, ...many]));
  return full;
}
export const SOUND = /^(h+m+p*h*|h[aeou]+h*|(h[aeo])+h*|a+r*g*h+|a+h+|o+h*|o+w+|u+g*h+|e+h+|w+o+a*h*|y+a+y*|h+e+y+|h+u+h+|s+h+|z+|g+r+|t+s*k+|p+f+t*|b+a+m+|b+w*[ae]+h+|r+[ao]+h+|g+r+[ao]*[hw]+|m+o{2,}|b+o+o+m+|n+o+|y+e+s+|wh?a+t*|a+w+|e+k+|g+a+h+|m+|psst|ouch|oops|phew|yikes|whew|ya+h+|gya+h*|wa+h*|kya+h*)$/i;

const SWAPS = [['0', 'O'], ['1', 'I'], ['|', 'I'], ['5', 'S'], ['8', 'B'], ['€', 'E'], ['$', 'S'], ['VV', 'W'], ['l', 'I'], ['I', 'L'], ['L', 'I'], ['Q', 'O'], ['D', 'O'], ['O', 'D'], ['Y', 'V'], ['V', 'Y'], ['H', 'M'], ['M', 'H'], ['F', 'P'], ['P', 'F'], ['C', 'G'], ['G', 'C'], ['U', 'V'], ['RN', 'M'], ['E', 'F'], ['F', 'E'], ['T', 'I'], ['J', 'I']];
export const isKnown = (words, w) => { const low = w.toLowerCase().replace(/’/g, "'"); return words.has(low) || words.has(low.replace(/'s$|s$|ed$|ing$|er$|ly$/, '')) || words.has(low.replace(/ing$|ed$/, 'e')) || words.has(low.replace(/in'$/, 'ing')) || SOUND.test(low); };

// Little words that lose the space beside them: ONYOUR, EATIT. The other half has to be an everyday word, so names stay whole.
const FIRST = ['ON', 'IN', 'IS', 'TO', 'AT', 'OF', 'IF', 'IT', 'MY', 'THE', 'YOUR', 'YOU', 'AND', 'FOR', 'WITH', 'THIS', 'THAT', 'WHAT', 'NOT'];
const LAST = ['IT', 'ME', 'US', 'YOU', 'YOUR', 'THE', 'AT', 'IN', 'ON', 'TO', 'OF', 'UP', 'MY', 'AND', 'FOR', 'THIS', 'THAT', 'HIM', 'THEM', 'ABOUT', 'NOW'];
function parted(core) {
  if (core.length < 5) return '';
  const whole = (w) => w.length > 2 && everyday?.has(w.toLowerCase()) || FIRST.includes(w) || LAST.includes(w);
  const found = [...FIRST.filter((w) => core.startsWith(w) && core.length > w.length + (w === 'TO' ? 3 : 1) && whole(core.slice(w.length))).map((w) => `${w} ${core.slice(w.length)}`),
    ...LAST.filter((w) => core.endsWith(w) && whole(core.slice(0, -w.length))).map((w) => `${core.slice(0, -w.length)} ${w}`)];
  return new Set(found).size === 1 ? found[0] : '';
}
let everyday = null; // the common words only, for bolder guesses
function mend(words, word, sure) {
  const [, before, core, after] = word.match(/^([^\p{L}\p{N}|$€]*)(.*?)([^\p{L}\p{N}|$€]*)$/u);
  if (!core || isKnown(words, core) || /^\d+$/.test(core)) return word;
  if (/^(?=.*\d)(?=.*[A-Z])[\dA-Z]+$/.test(core)) { const next = core.replace(/\d/g, (d) => DIGITS[d] || d); if (isKnown(words, next)) return before + next + after; }
  const certain = sure?.has(core) && /^[A-Z]{3,}$/.test(core) && core.length < 6;
  if (!certain && /^[0-9|]*[A-Za-z][A-Za-z0-9|$€'’]*$/.test(core)) for (const [from, to] of SWAPS) {
    for (let at = core.indexOf(from); at >= 0; at = core.indexOf(from, at + 1)) {
      const next = core.slice(0, at) + to + core.slice(at + from.length);
      if (next.length > 1 && isKnown(words, next)) return before + next + after;
    }
    const every = core.replaceAll(from, to);
    if (every !== core && every.length > 1 && isKnown(words, every)) return before + every + after;
  }
  if (/^[A-Z][A-Z']+$/.test(core)) {
    // U read as LI, or as L: LIS, BLY.
    for (const [from, to] of [['LI', 'U'], ['L', 'U']]) if (!certain && core.length < 6 && core.includes(from)) { const next = core.replace(from, to); if (everyday?.has(next.toLowerCase())) return before + next + after; }
    // Two short words run together: OFUS, IONLY.
    const two = core.match(/^(OF|IF|IN|IS|TO|AT|ON|SO|AH|I)(US|IT|ME|I|YOU|WE|THE|HE|ONLY|JUST|DIDN'T|DON'T|CAN|CAN'T|WILL|WAS|HAVE|KNOW|WANT)$/);
    if (two) return `${before}${two[1]} ${two[2]}${after}`;
    const pair = parted(core);
    if (pair) return before + pair + after;
    // One letter left out of a long word: EVERYOE.
    if (core.length > 5) {
      const found = new Set();
      for (let i = 1; i <= core.length; i++) for (const c of 'abcdefghijklmnopqrstuvwxyz') { const next = (core.slice(0, i) + c + core.slice(i)).toLowerCase(); if (everyday?.has(next)) found.add(next); }
      if (found.size === 1) return before + [...found][0].toUpperCase() + after;
    }
  }
  return word;
}

// Sounds with a name of their own, as they are drawn into pictures.
const NOISE = /^(tromp|stomp|clomp|tramp|scrape|slam|wham|bam|bang|boom|crash|smash|crack|creak|click|clack|clank|clang|clatter|clunk|thud|thump|thwack|whack|smack|slap|snap|pop|plop|splash|splat|drip|drop|zoom|whoosh|swoosh|swish|woosh|fwoosh|rustle|rattle|rumble|roar|growl|sizzle|crackle|crunch|munch|gulp|slurp|sniff|sob|pant|puff|huff|thunk|clop|tap|knock|ding|dong|ring|buzz|beep|flap|flutter|shake|tug|yank|grab|grip|squeeze|spin|dash|step|stare|glare|twitch|throb|thrum|vroom|skid|screech|kick|punch|slash|slice|stab|swing|swipe|toss|throw)s?$/i;
/** Lettering that is only a sound: RAHHH, SHK, TROMP TROMP. What somebody says has marks, or a word that is no sound. */
export function isEffect(text, words) {
  if (/[!?,:;"]/.test(text) || /[a-z]\.|[A-Z]{3,}\.(?!\.)/.test(text)) return false;
  let all = text.match(/\p{L}+/gu) || [];
  // A panel's edge beside it passes for an I.
  if (all.some((w) => w.length > 2 && !/[AEIOUY]/i.test(w))) all = all.filter((w) => w.length > 1);
  return all.length > 0 && all.length < 6 && all.every((w) => NOISE.test(w) || SOUND.test(w) && !/^(yes|no|what|oh|ah|hey|huh)$/i.test(w) || w.length > 2 && !/[AEIOUY]/i.test(w) && !words.has(w.toLowerCase()));
}

const ALONE = /^(yes|no|yeah|yea|yep|nope|hey|hi|hello|bye|what|why|who|how|where|when|wait|stop|run|go|help|look|see|sorry|thanks|okay|ok|fine|good|great|later|never|always|really|right|alright|sure|idiot|damn|captain|chief|boss|sir|mom|dad|mother|father|brother|sister|quiet|enough|again|please|here|there|now|then|and|but|so|well|because|if|maybe|liar|coward|fool|monster)$/i;
/** Leaves out what is on the page but is not said: watermarks, scribbles read as letters, notes on sounds, the title in the margin. */
export function worthSaying(bubbles, title = '') {
  const letters = (text) => text.replace(/[^A-Za-z]/g, '');
  const upper = (text) => (text.match(/[A-Z]/g) || []).length;
  const all = bubbles.map((b) => b.text).join('');
  const caps = letters(all).length > 25 && upper(all) > letters(all).length * 0.75;
  const name = letters(title).toLowerCase();
  return bubbles.filter((b) => {
    const text = letters(b.text);
    // Printed matter, not part of the story.
    if (/\bISBN|\b(?:JUMP COMICS|WEEKLY JUMP|SHONEN JUMP|SPECIAL THANKS|SCANLAT\w+|TRANSLAT(?:ION|ED) BY|EDITED BY|TYPESET\w*)\b/i.test(b.text)) return false;
    // A fence, planks or rain, read as a row of the same stroke.
    if (/^[Il1|!¡i.,:;'\-\s]*$/.test(b.text) && b.text.replace(/[\s.]/g, '').length > 6) return false;
    if (!text) return /[!?]/.test(b.text) || !b.loose && /[.…]{2}/.test(b.text);
    if (/^(.{0,3}\W)?S\s?[FEP]\s?X\s*[:=-]/i.test(b.text)) return false;
    if (b.loose && /mang[a-z]{0,6}r|reader|\.?net\b|\.com\b|https?|www\./i.test(b.text) && !/\s\w+\s\w+\s/.test(b.text)) return false;
    if (name.length > 3 && text.toLowerCase().includes(name) && text.length <= name.length + 3 && !/[!?]/.test(b.text)) return false;
    // DUN DUN, drawn into the picture: a sound, not speech.
    const twice = b.text.match(/^([A-Za-z]{2,5})[\s-]?\1(?:[\s-]?\1)*$/i);
    if (twice && !SOUND.test(twice[1]) && !ALONE.test(twice[1]) && !/^(ha|he|hee|hah|heh|bye|now|there|come|down|go|up|yum|chop|knock|nom|okay)$/i.test(twice[1])) return false;
    // Where everything is lettered in capitals, small letters are a watermark or part of the drawing.
    if (caps && upper(text) < text.length * 0.5) return false;
    const words = b.text.split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
    // A short noise out in the drawing, and not even read clearly: strokes of the picture.
    if (b.loose && words.length === 1 && b.sure < 0.9 && SOUND.test(text) && !/[!?]|\.{2}|…/.test(b.text)) return false;
    if (words.length === 1 && !SOUND.test(text) && !ALONE.test(text) && !/[!?]|\.{2}|…/.test(b.text)) return !b.loose || b.closed ? text.length > 2 && !(b.sure < 0.65) : text.length > 3 && (b.confidence > 94 || b.sure > 0.93);
    return true;
  });
}
const DIGITS = { 0: 'O', 1: 'I', 4: 'A', 5: 'S', 7: 'T', 8: 'B' };

/** Cleans English lettering. `good` is the share of words that are real ones. */
export async function mendEnglish(text, given = null, sure = null) {
  everyday = await loadCommon();
  const words = given || everyday;
  let out = text.replace(/[“”„]/g, '"').replace(/[‘’`´]/g, "'").replace(/[©®{}<>~_=]/g, (c) => (c === '=' ? c : ' ')).replace(/[|](?=[\s'A-Z]|$)/g, 'I').replace(/\s+/g, ' ').trim();
  // STOP II: two thin marks. World War II stays.
  out = out.replace(/(?<=[A-Z]{3}[.']?) ?II$/, (at, i, all) => (/\b(?:CHAPTER|PART|NUMBER|VOL\.?|WAR|LEVEL|UNIT|KING|[A-Z]?[a-z]+)$/.test(all.slice(0, i)) ? at : '!!'));
  // “SO…” begins many bubbles, and looks like a thirty.
  out = out.replace(/^[35][0O](?=\s?(?:[.…]{2,}|…|-|,))/, 'SO');
  // A scream lettered down the page: O W W W !!
  out = out.replace(/(?:^|\s)((?:[A-Za-z0]\s){2,}[A-Za-z0])(?=[\s!?.…]|$)/g, (_, run) => ` ${run.replace(/\s/g, '').replace(/0/g, 'O')}`).replace(/\s+([!?.,…])/g, '$1').trim();
  out = out.split(' ').map((w) => mend(words, w, sure)).join(' ');
  out = out.replace(/\b(IT|THAT|WHAT|THERE|HERE|HE|SHE|WHO|WHERE|LET)s\b/g, "$1'S").replace(/\b(DON|CAN|WON|DIDN|DOESN|ISN|WASN|AREN|COULDN|WOULDN|SHOULDN|HAVEN|HASN|AIN)[ .]?T\b/g, "$1'T").replace(/\bI[ ]?M\b(?= [A-Z])/g, "I'M").replace(/\b(YOU|WE|THEY)[ ]RE\b/g, "$1'RE");
  out = out.replace(/\bDAM IT\b/g, 'DAMMIT').replace(/\bATLEAST\b/g, 'AT LEAST').replace(/\bALOT\b/g, 'A LOT').replace(/\bGULF\b/g, 'GULP')
    // The two marks of ?! and !! are thin, and pass for a seven or an I.
    .replace(/(?<=[.…]{2})7(?=!)/g, '?').replace(/ (?:II?|1)(?=!+$)/, '!').replace(/(?<=\p{L}[.']?)\s?(?:11|II|l1|1l|1I|I1)(?=!*$)/u, (at, i, all) => (/\b(?:CHAPTER|PART|NUMBER|NO\.?|VOL\.?|PAGE|AGE|WAR|FLOOR|LEVEL|UNIT|ROOM|KING|\d+)$/i.test(all.slice(0, i)) ? at : '!!')).replace(/^["'\][(]+(?=[^"']*$)/, '').replace(/[\][]+$/, '');
  // GRAB Y: a stroke of the drawing read as a letter.
  out = out.replace(/^([A-Z]{3,}) [B-HJ-Z]$/, '$1');
  // I'LL without its mark, and an I that was lost at the start.
  out = out.replace(/(^|[.!?…]\s*|\b(?:THEN|AND|BUT|SO|OK|NOW|WELL|MAYBE|THINK|IF)[,!]? )ILL (?=[A-Z]{2,})/g, "$1I'LL ").replace(/^I' (?=[A-Z])/, "I'M ").replace(/^[/|\\]\s*(?=(?:WON'T|DON'T|CAN'T|DIDN'T|WILL|WAS|AM)\b)/, 'I ');
  const caps = (out.match(/[A-Z]/g) || []).length > (out.match(/[a-z]/g) || []).length * 2;
  if (caps && out.split(' ').length > 3) out = out.split(' ').filter((w) => !/^[B-HJ-NP-Zb-z]$/.test(w) && !(/^[a-z]{1,2}$/.test(w) && !isKnown(words, w))).join(' ');
  out = out.replace(/(^|[^\d:] ?)\bP(M|LL|VE)\b(?= [A-Za-z])/g, "$1I'$2").replace(/^15(?= [A-Z].*\?)/, 'IS').replace(/(^|\s)1(?=\s+[A-Z])/g, '$1I').replace(/(?<=[A-Z])[25](?=[A-Z])/g, (d) => (d === '2' ? '' : 'S'));
  // Words of three letters and more are the proof. Loose letters and numbers count against it.
  const real = out.split(/[^\p{L}\p{N}']+/u).filter(Boolean);
  const weight = (w) => Math.max(1, w.length);
  const worth = (w) => (/^(i|a|i'm|i'll|i've|i'd)$/i.test(w) ? 1 : /^\d+$/.test(w) ? (w.length > 1 ? 0.6 : 0.2) : !isKnown(words, w) ? 0 : w.length > 2 ? 1 : /^(is|it|in|on|no|so|to|we|he|me|my|be|do|go|if|of|or|at|an|as|up|us|by|am|oh|ah|hi|ok|uh|um|eh|ow|ha|ya|mr|dr|ma|pa)$/i.test(w) ? 0.9 : 0.15);
  const good = real.length ? real.reduce((n, w) => n + weight(w) * worth(w), 0) / real.reduce((n, w) => n + weight(w), 0) : 0;
  return { text: out, good };
}
