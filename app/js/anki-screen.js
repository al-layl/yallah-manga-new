// The Anki settings that only show once a computer's Anki is connected: note type, decks, limits, sync.
import { $, el, ask } from './ui.js';
import { FIELDS } from './cards.js';
import { dress } from './menu.js';
import * as anki from './anki.js';

const option = (value, textContent = value) => el('option', { value, textContent });
let limits = null;

/** One row for each field of the chosen note type, asking what goes in it. */
async function drawMap(model, map) {
  $('anki-map').hidden = model === anki.MODEL;
  $('anki-model-note').textContent = model === anki.MODEL ? 'Uses your card design from Cards.' : 'Your own cards keep their look. Say what goes in each field.';
  if (model === anki.MODEL) return $('anki-map').replaceChildren();
  const fields = await anki.fieldsIn(model);
  const known = Object.keys(map).some((f) => fields.includes(f)) ? map : anki.guessMap(fields);
  $('anki-map').replaceChildren(...fields.map((field) => {
    const pick = el('select', {}, option('', 'Leave empty'), ...Object.entries(FIELDS).map(([name, f]) => option(name, f.name)));
    pick.value = known[field] || '';
    pick.dataset.field = field;
    pick.setAttribute('aria-label', `What goes in ${field}`);
    return el('div', { className: 'field' }, el('span', { textContent: field }), pick);
  }));
  dress($('anki-map'));
}
const mapNow = () => Object.fromEntries([...$('anki-map').querySelectorAll('select')].filter((s) => s.value).map((s) => [s.dataset.field, s.value]));

/** Fills the settings from Anki itself. Quiet when Anki is shut: the rest of the sheet still works. */
export async function openMore() {
  const now = anki.settings();
  $('anki-extra').hidden = true;
  $('anki-profile-row').hidden = true;
  if (now.way !== 'computer') return;
  const { decks, models, profile, profiles } = await anki.about();
  $('anki-decks').replaceChildren(...decks.map((d) => option(d)));
  $('anki-about').textContent = `Connected${profile ? ` to ${profile}’s Anki` : ''}. New words go straight into your deck, and your answers here are saved there.`;
  $('anki-profile-row').hidden = profiles.length < 2;
  $('anki-profile').replaceChildren(...profiles.map((p) => option(p)));
  $('anki-profile').value = profile;
  $('anki-model').replaceChildren(option(anki.MODEL, 'YallaManga (your card design)'), ...models.filter((m) => m !== anki.MODEL).map((m) => option(m)));
  $('anki-model').value = models.includes(now.model) ? now.model : anki.MODEL;
  await drawMap($('anki-model').value, now.map);
  $('anki-split').checked = now.split;
  $('anki-sync-after').checked = now.syncAfter;
  $('anki-twice').value = now.twice;
  $('anki-tags').value = now.tags;
  limits = await anki.limits().catch(() => null);
  $('anki-limits').hidden = !limits;
  if (limits) { $('anki-fresh').value = limits.fresh; $('anki-reviews').value = limits.reviews; }
  $('anki-extra').hidden = false;
}
$('anki-model').onchange = () => drawMap($('anki-model').value, {}).catch((error) => { $('anki-note').textContent = error.message; });
$('anki-profile').onchange = async () => {
  $('anki-note').textContent = `Opening ${$('anki-profile').value}…`;
  try { await anki.openProfile($('anki-profile').value); await openMore(); $('anki-note').textContent = ''; } catch (error) { $('anki-note').textContent = error.message; }
};

/** Saves them. Call before connecting again. Gives what has to happen after, or null when something is missing. */
export function readMore() {
  if ($('anki-extra').hidden) return { after: async () => {} };
  const old = anki.settings();
  const model = $('anki-model').value;
  const map = model === anki.MODEL ? {} : mapNow();
  const first = $('anki-map').querySelector('select');
  if (model !== anki.MODEL && !first?.value) return { problem: `Pick something for ${first?.dataset.field || 'the first field'}. Anki needs its first field filled.` };
  const deck = $('anki-deck').value.trim() || old.deck;
  anki.saveSettings({ model, map, split: $('anki-split').checked, syncAfter: $('anki-sync-after').checked, twice: $('anki-twice').value, tags: $('anki-tags').value.trim(), study: old.study === old.deck ? '' : old.study });
  const moved = old.split !== $('anki-split').checked || old.deck !== deck;
  const count = (id, now) => { const n = Math.round(Number($(id).value)); return $(id).value.trim() && n >= 0 && n < 10000 ? n : now; };
  const next = limits && { fresh: count('anki-fresh', limits.fresh), reviews: count('anki-reviews', limits.reviews) };
  return {
    after: async (words) => {
      if (next && (next.fresh !== limits.fresh || next.reviews !== limits.reviews || moved)) await anki.setLimits(next);
      const sent = words.filter((w) => w.anki);
      if (moved && sent.length && await ask(`Move the ${sent.length} ${sent.length === 1 ? 'card' : 'cards'} already in Anki too?`, 'Move', 'Leave them')) await anki.move(sent);
    },
  };
}
