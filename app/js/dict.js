// Japanese dictionary lookups, on the device.
// Finds the longest word that starts at a given place in a sentence and undoes
// its conjugation, so 忘れた is found as 忘れる.

import { loadPacked } from './packed.js';

let ready = null;

export function loadDictionary() {
  ready ||= (async () => {
    const { rows, links } = await loadPacked('ja');
    const heads = new Map();
    rows.forEach((row, i) => heads.set(row[0], i));
    rows.forEach((row, i) => row[4].forEach((other) => { if (!heads.has(other)) heads.set(other, i); }));
    return { rows, heads, links: new Map(Object.entries(links)) };
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

/* ---------- Conjugation ---------- */
// Each rule is [ending seen, ending in the dictionary, what the seen form acts as, type of the dictionary form].

const RULES = [];
const add = (seen, base, acts, type) => RULES.push([seen, base, acts, type]);

const AFTER_TE = [['', null], ['いる', 'v1'], ['る', 'v1'], ['ある', 'v5r'], ['おく', 'v5k'], ['しまう', 'v5u'], ['みる', 'v1'], ['くる', 'vk'], ['いく', 'v5k'], ['ください', null], ['くれる', 'v1'], ['もらう', 'v5u'], ['も', null]];
const AFTER_STEM = [['', null], ['ます', null], ['ました', null], ['ません', null], ['ませんでした', null], ['ましょう', null], ['まして', null], ['たい', 'adj'], ['たがる', 'v5r'], ['ながら', null], ['そう', null], ['すぎる', 'v1'], ['なさい', null], ['やすい', 'adj'], ['にくい', 'adj'], ['やがる', 'v5r'], ['始める', 'v1'], ['続ける', 'v1']];
const NEGATIVE = [['ない', 'adj'], ['ねえ', null], ['ねぇ', null], ['ず', null], ['ずに', null], ['ぬ', null], ['ん', null], ['なきゃ', null], ['なくちゃ', null], ['ないで', null]];

function teAndTa(stem, te, ta, base, type) {
  AFTER_TE.forEach(([end, acts]) => add(stem + te + end, base, acts, type));
  ['', 'ら', 'り'].forEach((end) => add(stem + ta + end, base, null, type));
  const soft = te.endsWith('で') ? 'じゃ' : 'ちゃ';
  const lead = stem + te.slice(0, -1);
  add(`${lead}${soft}う`, base, 'v5u', type);
  add(`${lead}${soft}`, base, null, type);
}

const GODAN = [
  ['う', 'い', 'わ', 'え', 'お', 'って', 'った'], ['つ', 'ち', 'た', 'て', 'と', 'って', 'った'], ['る', 'り', 'ら', 'れ', 'ろ', 'って', 'った'],
  ['く', 'き', 'か', 'け', 'こ', 'いて', 'いた'], ['ぐ', 'ぎ', 'が', 'げ', 'ご', 'いで', 'いだ'], ['す', 'し', 'さ', 'せ', 'そ', 'して', 'した'],
  ['ぶ', 'び', 'ば', 'べ', 'ぼ', 'んで', 'んだ'], ['む', 'み', 'ま', 'め', 'も', 'んで', 'んだ'], ['ぬ', 'に', 'な', 'ね', 'の', 'んで', 'んだ'],
];
const ROW = { う: 'u', つ: 't', る: 'r', く: 'k', ぐ: 'g', す: 's', ぶ: 'b', む: 'm', ぬ: 'n' };
for (const [u, i, a, e, o, te, ta] of GODAN) {
  const type = `v5${ROW[u]}`;
  AFTER_STEM.forEach(([end, acts]) => add(i + end, u, acts, type));
  NEGATIVE.forEach(([end, acts]) => add(a + end, u, acts, type));
  add(`${a}れる`, u, 'v1', type);
  add(`${a}せる`, u, 'v1', type);
  add(`${a}される`, u, 'v1', type);
  add(`${e}る`, u, 'v1', type);
  add(`${e}ば`, u, null, type);
  add(e, u, null, type);
  add(`${o}う`, u, null, type);
  add(o, u, null, type);
  teAndTa('', te, ta, u, type);
}
teAndTa('行', 'って', 'った', '行く', 'v5k');

function regular(stem, base, type) {
  AFTER_STEM.forEach(([end, acts]) => add(stem + end, base, acts, type));
  teAndTa(stem, 'て', 'た', base, type);
}
regular('', 'る', 'v1');
NEGATIVE.forEach(([end, acts]) => add(end, 'る', acts, 'v1'));
[['られる', 'v1'], ['れる', 'v1'], ['させる', 'v1'], ['れば', null], ['ろ', null], ['よ', null], ['よう', null]].forEach(([end, acts]) => add(end, 'る', acts, 'v1'));

regular('し', 'する', 'vs');
NEGATIVE.forEach(([end, acts]) => add(`し${end}`, 'する', acts, 'vs'));
[['される', 'v1'], ['させる', 'v1'], ['できる', 'v1'], ['すれば', null], ['しろ', null], ['せよ', null], ['しよう', null], ['せず', null]].forEach(([end, acts]) => add(end, 'する', acts, 'vs'));

for (const [now, not, base] of [['来', '来', '来る'], ['き', 'こ', 'くる']]) {
  regular(now, base, 'vk');
  NEGATIVE.forEach(([end, acts]) => add(not + end, base, acts, 'vk'));
  [['られる', 'v1'], ['れる', 'v1'], ['させる', 'v1'], ['い', null], ['よう', null]].forEach(([end, acts]) => add(not + end, base, acts, 'vk'));
}
[['く', null], ['くて', null], ['かった', null], ['かったら', null], ['くない', 'adj'], ['くなる', 'v5r'], ['ければ', null], ['さ', null], ['そう', null], ['すぎる', 'v1'], ['くありません', null]].forEach(([end, acts]) => add(end, 'い', acts, 'adj'));

function plainForms(seen) {
  const forms = [{ text: seen, type: null }];
  const known = new Set([`${seen}|`]);
  for (let i = 0; i < forms.length && forms.length < 200; i++) {
    const { text, type } = forms[i];
    for (const [end, base, acts, gives] of RULES) {
      if (type && acts !== type) continue;
      if (!text.endsWith(end)) continue;
      const next = text.slice(0, text.length - end.length) + base;
      if (next.length < 2 || known.has(`${next}|${gives}`)) continue;
      known.add(`${next}|${gives}`);
      forms.push({ text: next, type: gives });
    }
  }
  return forms;
}

function fits(kinds, type) {
  const list = kinds.split(' ');
  if (!type) return true;
  if (type === 'adj') return list.some((k) => k.startsWith('adj-i') || k === 'aux-adj');
  if (type === 'vs') return list.some((k) => k.startsWith('vs'));
  return list.some((k) => k === type || k.startsWith(`${type}-`));
}

/* ---------- Lookup ---------- */

const KANA = /^[\u3040-\u30ffー]+$/;
const TAIL = /[はがをにのもとでへよねな]$/;

function find({ rows, heads, links }, text, type) {
  const found = [];
  if (heads.has(text)) found.push(heads.get(text));
  // Kana can mean many words, so the linked list (most common first) decides.
  const linked = links.get(text);
  if (linked) KANA.test(text) ? found.splice(0, found.length, ...linked) : found.push(...linked);
  const out = [...new Set(found)].map((i) => rows[i]).filter((row) => fits(row[2], type));
  // 勉強した: the entry is 勉強, marked as taking する
  if (type === 'vs' && text.length > 2 && text.endsWith('する')) {
    const noun = rows[heads.get(text.slice(0, -2))];
    if (noun && fits(noun[2], 'vs')) out.push(noun);
  }
  return out;
}

/** Words that start at `from` in `text`, best first: [{ length, word, reading, meaning }] */
export async function lookUp(text, from) {
  const dict = await loadDictionary();
  const rest = text.slice(from);
  const results = [];
  for (let length = Math.min(14, rest.length); length > 0; length--) {
    const seen = rest.slice(0, length);
    if (/[^\p{L}\p{N}ー々]/u.test(seen)) continue;
    for (const { text: form, type } of plainForms(seen)) {
      for (const row of find(dict, form, type)) {
        // 分かる is listed under わかる: keep the spelling that is on the page.
        const head = row[0].replace(/（.*）$/, '');
        const word = /[\u4e00-\u9fff]/.test(form) && row[4].includes(form) ? form : head;
        if (results.some((r) => r.word === word && r.reading === row[1])) continue;
        results.push({ length, seen, form, word, reading: row[1], meaning: row[3].join('\n'), exact: !type });
      }
    }
  }
  // 行って and 行った fit three verbs, and 行く is the usual one.
  const go = results.findIndex((r) => r.word === '行く' && r.length === results[0].length);
  if (go > 0) results.unshift(...results.splice(go, 1));
  // 今日は is listed as a greeting, but in a sentence it is nearly always 今日 plus は.
  const [first] = results;
  if (first?.exact && first.length > 1 && TAIL.test(first.seen) && !KANA.test(first.seen)) {
    const bare = results.findIndex((r) => r.exact && r.length === first.length - 1);
    if (bare > 0) results.unshift(...results.splice(bare, 1));
  }
  return results.slice(0, 6);
}
