// Does the meaning survive? Likeness to a reference cannot tell, so this looks for the ideas themselves (meaning.json).
//   node meaning.mjs --brain http://127.0.0.1:8191 [--set tune|unseen] [--show]     the large model
//   node meaning.mjs --answers file.json                                           lines made by something else
//   node meaning.mjs --lines file.json                                             writes the lines for that
import fs from 'node:fs';
const root = process.env.ROOT || new URL('../..', import.meta.url).pathname;
const { translateScene } = await import(`${root}/app/js/scene.js`);
const { lost } = await import(new URL('../../app/js/meaning.js', import.meta.url));
const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? '' : process.argv[i + 1] || 'on'; };
const { scenes, ideas } = JSON.parse(fs.readFileSync(new URL('./meaning.json', import.meta.url)));
const targets = (arg('targets') || 'es-MX,fr,de,pt-BR,ar-PS,ar-EG').split(',');
if (arg('lines')) { fs.writeFileSync(arg('lines'), JSON.stringify(Object.fromEntries(Object.entries(scenes).map(([k, s]) => [k, s.lines.map((l) => l.text)])))); process.exit(); }
const given = arg('answers') && JSON.parse(fs.readFileSync(arg('answers')));
const NOT = (said, target) => !lost({ text: "He did not go.", from: 'en' }, `${said} ${'x'.repeat(40)}`, target).some((f) => f.what === 'negation');
const has = (idea, said, target) => { const lang = target.split('-')[0]; if (idea === 'not') return NOT(said, target); const words = ideas[idea]?.[lang]; return words === undefined ? null : new RegExp(words, 'iu').test(said); };
const AR = { Mira: 'ميرا', Nadia: 'ناديا', Lena: 'لينا', Ines: 'إيناس' };
const ask = async (q) => { const r = await (await fetch(arg('brain'), { method: 'POST', body: JSON.stringify(q) })).json(); if (r.problem) throw new Error(r.problem); return r.text; };
const marks = {}, kinds = {}, wrong = [];
for (const target of targets) for (const [id, scene] of Object.entries(scenes)) {
  if (arg('set') && scene.set !== arg('set')) continue;
  const names = new Map(Object.entries(scene.names).map(([n, who]) => [n, { as: target.startsWith('ar') ? AR[n] : n, who, sure: true }]));
  const lines = scene.lines.map((l, i) => ({ id: `${i}`, text: l.text, from: 'en' }));
  const said = given ? given[target]?.[id] : await translateScene(lines, target, ask, { names }).then((d) => lines.map((l) => d.said.get(l.id) || ''));
  if (!said) continue;
  scene.lines.forEach((l, i) => {
    if (arg('show')) console.log(target, id, l.text, ' → ', said[i]);
    for (const [list, want] of [[l.says || [], true], [l.never || [], false]]) for (const idea of list) {
      const now = has(idea, said[i], target);
      if (now === null) continue;
      const fine = now === want;
      for (const [box, key] of [[marks, `${scene.set} ${target}`], [marks, `${scene.set} all`], [kinds, l.kind]]) { box[key] ||= [0, 0]; box[key][0] += fine; box[key][1]++; }
      if (!fine) wrong.push(`${target} ${id} [${want ? 'no' : 'has'} ${idea}] ${l.text} → ${said[i]}`);
    }
  });
}
console.log(wrong.join('\n'));
for (const box of [marks, kinds]) console.log(Object.entries(box).map(([k, [a, b]]) => `${k} ${a}/${b}`).join('  '));
