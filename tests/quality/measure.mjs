// Runs the benchmark.
//   node measure.mjs --brain http://127.0.0.1:8191 [--name best] [--set tune|unseen] [--targets ar-PS,ja] [--keep] [--show]
//   node measure.mjs --answers small.json --name small
// --keep writes the marks to baseline.json. Without it the marks are held against that file, and a fall fails.
import fs from 'node:fs';
import { translateScene } from '../../app/js/scene.js';
import { flaws, likeness } from './score.mjs';

const arg = (name, other = '') => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? other : process.argv[i + 1]?.startsWith('--') || !process.argv[i + 1] ? 'yes' : process.argv[i + 1]; };
const here = new URL('.', import.meta.url);
const { scenes } = JSON.parse(fs.readFileSync(new URL('scenes.json', here)));
const file = new URL('baseline.json', here);
const base = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
const name = arg('name', 'best');
const given = arg('answers') && JSON.parse(fs.readFileSync(arg('answers')));
const NAMES = { Kenji: { ar: 'كنجي', ja: 'ケンジ', who: 'a man' }, Aki: { ar: 'أكي', ja: 'アキ' } };
let read = 0, write = 0, tokens = 0;
const ask = async (q) => { const r = await (await fetch(arg('brain'), { method: 'POST', body: JSON.stringify(q) })).json(); if (r.problem) throw new Error(r.problem); read += r.read; write += r.write; tokens += r.n; return r.text; };

const marks = {};
const all = {};
const targets = arg('targets') ? arg('targets').split(',') : [...new Set(Object.values(scenes).flatMap((s) => Object.keys(s.refs)))];
for (const target of targets) for (const [id, scene] of Object.entries(scenes)) {
  if (!scene.refs[target] || (arg('set') && scene.set !== arg('set'))) continue;
  const names = new Map(Object.entries(NAMES).filter(([n]) => scene.lines.join(' ').includes(n)).map(([n, v]) => [n, { as: v[target.split('-')[0]] || n, who: v.who, sure: true }]));
  let said;
  if (given) said = given[target]?.[id]; else {
    const done = await translateScene(scene.lines.map((text, i) => ({ id: `b${i}`, text, from: scene.from })), target, ask, { names });
    said = scene.lines.map((_, i) => done.said.get(`b${i}`) || '');
  }
  if (!said) continue;
  (all[target] ||= {})[id] = said;
  const wrong = flaws(scene, target, said, names);
  const like = said.reduce((n, s, i) => n + likeness(s, scene.refs[target][i]), 0) / said.length;
  const m = ((marks[scene.set] ||= {})[target] ||= { like: 0, flaws: 0, lines: 0, scenes: 0 });
  m.like += like; m.flaws += wrong.length; m.lines += said.length; m.scenes++;
  if (arg('show')) { console.log(`\n## ${target} ${id} (${scene.set}) likeness ${like.toFixed(0)}`); said.forEach((s, i) => console.log(`  ${scene.lines[i]}\n     ${s}${wrong.filter((w) => w.line === i).map((w) => `   <<< ${w.what}`).join('')}`)); }
}
let bad = false;
console.log(`\n${name}${tokens ? `, ${tokens} tokens, ${(write / tokens).toFixed(0)} ms each, reading ${(read / 1000).toFixed(0)} s` : ''}`);
for (const [set, by] of Object.entries(marks)) for (const [target, m] of Object.entries(by)) {
  const now = { like: Math.round((m.like / m.scenes) * 10) / 10, flaws: m.flaws, lines: m.lines };
  const old = base[name]?.[set]?.[target];
  // Two phrasings of one thing can be far apart in letters, so only a clear fall counts.
  const fell = old && !arg('keep') && (now.like < old.like - 5 || now.flaws > old.flaws + 2);
  bad ||= !!fell;
  console.log(`${fell ? 'FELL ' : '     '}${set.padEnd(7)}${target.padEnd(7)} likeness ${String(now.like).padStart(5)}  flaws ${String(now.flaws).padStart(2)} in ${now.lines} lines${old ? `  (was ${old.like}, ${old.flaws})` : ''}`);
  if (arg('keep')) ((base[name] ||= {})[set] ||= {})[target] = now;
}
const sum = (set) => Object.values(marks[set] || {}).reduce((a, m) => ({ like: a.like + m.like, n: a.n + m.scenes, flaws: a.flaws + m.flaws, lines: a.lines + m.lines }), { like: 0, n: 0, flaws: 0, lines: 0 });
for (const set of Object.keys(marks)) { const s = sum(set); console.log(`TOTAL ${set}: likeness ${(s.like / s.n).toFixed(1)}, ${s.flaws} flaws in ${s.lines} lines`); }
if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(all));
if (arg('keep')) fs.writeFileSync(file, `${JSON.stringify(base, null, 1)}\n`);
process.exit(bad ? 1 : 0);
