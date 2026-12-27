// What happens to an English line before it is translated, and to a shout, in every language.
import assert from 'node:assert/strict';
import { plainer, known, countsRight } from '../app/js/plain-words.js';
import { shout, steady, toOne } from '../app/js/speech.js';
for (const [line, has] of [['YOU BUNCH OF CHICKENS', 'COWARDS'], ['SHANKS JUST TAKES ME FOR AN IDIOT!', 'THINKS I AM AN IDIOT'], ["OH C'MON. DON'T GO", 'COME ON'], ['LUFFY SURE IS HOT HEADED', 'QUICK TO GET ANGRY'], ['THIS IS YOUR UNLUCKY DAY', 'BAD DAY']]) assert.ok(plainer(line).includes(has), `${line} -> ${plainer(line)}`);
// A line in capitals stays in capitals: half and half is translated as shouting.
assert.ok(!/[a-z]/.test(plainer("YOU CAN'T SAVE THIS LITTLE BRAT NOW")));
for (const language of ['ar', 'es', 'fr', 'pt', 'de', 'ja', 'ko', 'zh', 'xx']) for (const line of ['HA HA HA HA!', 'HEE HEE HEE', 'HMPH!', 'BZZT...', 'UWAAAA!!']) assert.ok(!/undefined/.test(shout(line, language)), `${line} in ${language}`);
assert.equal(shout('HA HA HA!', 'ja'), 'はははは！');
assert.equal(known('DAMN IT!!', 'P'), 'العمى');
assert.ok(!countsRight('I killed 56 people', 'قتلت ستة وستين'));
assert.equal(steady('ÁSMEGIN'), 'ASMEGIN');
assert.equal(toOne('التي', 'THE ONE YOU SAW', () => null), 'التي');
console.log('PASS: wording');
