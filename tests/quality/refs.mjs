// The references have to pass the rules they are used with. Needs no model.
import fs from 'node:fs';
import { flaws, likeness } from './score.mjs';
const { scenes } = JSON.parse(fs.readFileSync(new URL('scenes.json', import.meta.url)));
let bad = 0;
for (const [id, scene] of Object.entries(scenes)) for (const [target, ref] of Object.entries(scene.refs)) for (const f of flaws(scene, target, ref, new Map([['Kenji', {}], ['Aki', {}]]))) { bad++; console.log(id, target, f.what, f.said); }
if (likeness('hola amigo', 'hola amigo') < 99 || likeness('xyz', 'hola amigo') > 10) { bad++; console.log('likeness'); }
console.log(bad ? `${bad} wrong` : 'PASS: references'); process.exit(bad ? 1 : 0);
