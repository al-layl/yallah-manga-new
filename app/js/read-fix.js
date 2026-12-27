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

/** Cleans English lettering. `good` is the share of words that are real ones. */
export async function mendEnglish(text) {
  const words = await loadCommon();
  let out = text.replace(/[“”„]/g, '"').replace(/[‘’`´]/g, "'").replace(/[|](?=[\s'A-Z]|$)/g, 'I').replace(/\s+/g, ' ').trim();
  // A scream lettered down the page: O W W W !!
  out = out.replace(/(?:^|\s)((?:[A-Za-z0]\s){2,}[A-Za-z0])(?=[\s!?.…]|$)/g, (_, run) => ` ${run.replace(/\s/g, '').replace(/0/g, 'O')}`).replace(/\s+([!?.,…])/g, '$1').trim();
  out = out.split(' ').map((w) => mend(words, w)).join(' ');
  out = out.replace(/\b(IT|THAT|WHAT|THERE|HERE|HE|SHE|WHO|WHERE|LET)s\b/g, "$1'S").replace(/\b(DON|CAN|WON|DIDN|DOESN|ISN|WASN|AREN|COULDN|WOULDN|SHOULDN|HAVEN|HASN|AIN)[ .]?T\b/g, "$1'T").replace(/\bI[ ]?M\b(?= [A-Z])/g, "I'M").replace(/\b(YOU|WE|THEY)[ ]RE\b/g, "$1'RE");
  // Words of three letters and more are the proof. Loose letters and numbers count against it.
  const real = out.split(/[^\p{L}\p{N}']+/u).filter(Boolean);
  const weight = (w) => Math.max(1, w.length);
  const worth = (w) => (/^(i|a|i'm|i'll|i've|i'd)$/i.test(w) ? 1 : /^\d+$/.test(w) ? (w.length > 1 ? 0.6 : 0.2) : !isKnown(words, w) ? 0 : w.length > 2 ? 1 : /^(is|it|in|on|no|so|to|we|he|me|my|be|do|go|if|of|or|at|an|as|up|us|by|am|oh|ah|hi|ok|uh|um|eh|ow|ha|ya|mr|dr|ma|pa)$/i.test(w) ? 0.9 : 0.15);
  const good = real.length ? real.reduce((n, w) => n + weight(w) * worth(w), 0) / real.reduce((n, w) => n + weight(w), 0) : 0;
  return { text: out, good };
}
