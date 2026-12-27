// Puts right what the text reader often gets wrong in comic lettering, and turns down what is not words.
import { loadPacked } from './packed.js';

let known = null;
export async function loadCommon() {
  known ||= loadPacked('common').then((lists) => new Set(lists.en)).catch(() => new Set());
  return known;
}
export const SOUND = /^(h+m+p*h*|h[aeou]+h*|(h[aeo])+h*|a+r*g*h+|a+h+|o+h*|o+w+|u+g*h+|e+h+|w+o+a*h*|y+a+y*|h+e+y+|h+u+h+|s+h+|z+|g+r+|t+s*k+|p+f+t*|b+a+m+|b+o+o+m+|n+o+|y+e+s+|wh?a+t*|a+w+|e+k+|g+a+h+|m+|psst|ouch|oops|phew|yikes|whew|ya+h+|gya+h*|wa+h*|kya+h*)$/i;

const SWAPS = [['0', 'O'], ['1', 'I'], ['|', 'I'], ['5', 'S'], ['8', 'B'], ['€', 'E'], ['$', 'S'], ['VV', 'W'], ['l', 'I'], ['I', 'L'], ['L', 'I'], ['Q', 'O'], ['D', 'O'], ['O', 'D'], ['Y', 'V'], ['V', 'Y'], ['H', 'M'], ['M', 'H'], ['F', 'P'], ['P', 'F'], ['C', 'G'], ['G', 'C'], ['U', 'V'], ['RN', 'M'], ['E', 'F'], ['F', 'E'], ['T', 'I'], ['J', 'I']];
const isKnown = (words, w) => { const low = w.toLowerCase().replace(/’/g, "'"); return words.has(low) || words.has(low.replace(/'s$|s$|ed$|ing$|er$|ly$/, '')) || words.has(low.replace(/ing$|ed$/, 'e')) || words.has(low.replace(/in'$/, 'ing')) || SOUND.test(low); };

function mend(words, word) {
  const [, before, core, after] = word.match(/^([^\p{L}\p{N}|$€]*)(.*?)([^\p{L}\p{N}|$€]*)$/u);
  if (!core || isKnown(words, core) || /^\d+$/.test(core)) return word;
  if (/^(?=.*\d)(?=.*[A-Z])[\dA-Z]+$/.test(core)) { const next = core.replace(/\d/g, (d) => DIGITS[d] || d); if (isKnown(words, next)) return before + next + after; }
  if (/^[0-9|]*[A-Za-z][A-Za-z0-9|$€'’]*$/.test(core)) for (const [from, to] of SWAPS) {
    for (let at = core.indexOf(from); at >= 0; at = core.indexOf(from, at + 1)) {
      const next = core.slice(0, at) + to + core.slice(at + from.length);
      if (next.length > 1 && isKnown(words, next)) return before + next + after;
    }
    const every = core.replaceAll(from, to);
    if (every !== core && every.length > 1 && isKnown(words, every)) return before + every + after;
  }
  return word;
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
    if (!text) return /[!?]/.test(b.text) || !b.loose && /[.…]{2}/.test(b.text);
    if (/^\W*S\s?[FE]\s?X\s*[:=]/i.test(b.text)) return false;
    if (name.length > 3 && text.toLowerCase().includes(name) && text.length <= name.length + 3 && !/[!?]/.test(b.text)) return false;
    // Where everything is lettered in capitals, small letters are a watermark or part of the drawing.
    if (caps && upper(text) < text.length * 0.5) return false;
    const words = b.text.split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
    if (words.length === 1 && !SOUND.test(text) && !ALONE.test(text) && !/[!?]|\.{2}|…/.test(b.text)) return !b.loose ? text.length > 2 : text.length > 4 && b.confidence > 94;
    return true;
  });
}
const DIGITS = { 0: 'O', 1: 'I', 4: 'A', 5: 'S', 7: 'T', 8: 'B' };

/** Cleans English lettering. `good` is the share of words that are real ones. */
export async function mendEnglish(text) {
  const words = await loadCommon();
  let out = text.replace(/[“”„]/g, '"').replace(/[‘’`´]/g, "'").replace(/[©®{}<>~_=]/g, (c) => (c === '=' ? c : ' ')).replace(/[|](?=[\s'A-Z]|$)/g, 'I').replace(/\s+/g, ' ').trim();
  // A scream lettered down the page: O W W W !!
  out = out.replace(/(?:^|\s)((?:[A-Za-z0]\s){2,}[A-Za-z0])(?=[\s!?.…]|$)/g, (_, run) => ` ${run.replace(/\s/g, '').replace(/0/g, 'O')}`).replace(/\s+([!?.,…])/g, '$1').trim();
  out = out.split(' ').map((w) => mend(words, w)).join(' ');
  out = out.replace(/\b(IT|THAT|WHAT|THERE|HERE|HE|SHE|WHO|WHERE|LET)s\b/g, "$1'S").replace(/\b(DON|CAN|WON|DIDN|DOESN|ISN|WASN|AREN|COULDN|WOULDN|SHOULDN|HAVEN|HASN|AIN)[ .]?T\b/g, "$1'T").replace(/\bI[ ]?M\b(?= [A-Z])/g, "I'M").replace(/\b(YOU|WE|THEY)[ ]RE\b/g, "$1'RE");
  out = out.replace(/\bDAM IT\b/g, 'DAMMIT').replace(/\bATLEAST\b/g, 'AT LEAST').replace(/\bALOT\b/g, 'A LOT').replace(/\bGULF\b/g, 'GULP')
    // The two marks of ?! and !! are thin, and pass for a seven or an I.
    .replace(/(?<=[.…]{2})7(?=!)/g, '?').replace(/ (?:II?|1)(?=!+$)/, '!').replace(/^["'\][(]+(?=[^"']*$)/, '').replace(/[\][]+$/, '');
  const caps = (out.match(/[A-Z]/g) || []).length > (out.match(/[a-z]/g) || []).length * 2;
  if (caps && out.split(' ').length > 3) out = out.split(' ').filter((w) => !/^[B-HJ-NP-Zb-z]$/.test(w) && !(/^[a-z]{1,2}$/.test(w) && !isKnown(words, w))).join(' ');
  // Words of three letters and more are the proof. Loose letters and numbers count against it.
  const real = out.split(/[^\p{L}\p{N}']+/u).filter(Boolean);
  const weight = (w) => Math.max(1, w.length);
  const worth = (w) => (/^(i|a|i'm|i'll|i've|i'd)$/i.test(w) ? 1 : /^\d+$/.test(w) ? (w.length > 1 ? 0.6 : 0.2) : !isKnown(words, w) ? 0 : w.length > 2 ? 1 : /^(is|it|in|on|no|so|to|we|he|me|my|be|do|go|if|of|or|at|an|as|up|us|by|am|oh|ah|hi|ok|uh|um|eh|ow|ha|ya|mr|dr|ma|pa)$/i.test(w) ? 0.9 : 0.15);
  const good = real.length ? real.reduce((n, w) => n + weight(w) * worth(w), 0) / real.reduce((n, w) => n + weight(w), 0) : 0;
  return { text: out, good };
}
