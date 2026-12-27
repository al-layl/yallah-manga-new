// What happens to an English line before it is translated, and to a shout, in every language.
import assert from 'node:assert/strict';
import { plainer, known, countsRight, setPhrase } from '../app/js/plain-words.js';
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
// Set phrases exist in every language, and every dialect that is not ready says so.
for (const language of ['es', 'fr', 'pt', 'de', 'ja', 'ko', 'zh']) for (const line of ['DAMN IT!!', 'SHUT UP!', 'WAIT...', 'HELP ME!!']) assert.ok(setPhrase(line, language).length > 1, `${line} in ${language}`);
assert.equal(setPhrase('SHUT UP!!', 'ja'), 'うるさい！！');
assert.equal(setPhrase('SHUT UP AND LISTEN', 'es'), '');
const { TARGETS, stageOf, warningFor } = await import('../app/js/dialects.js');
for (const [code, { dialects }] of Object.entries(TARGETS)) for (const target of [code, ...dialects.map(([d]) => `${code}-${d}`)]) {
  const says = { '': '', beta: 'This feature is still in beta.', wait: 'Wait for the real release.' }[stageOf(target)];
  assert.ok(says !== undefined && (says ? warningFor(target).startsWith(says) : warningFor(target) === ''), target);
}
assert.equal(stageOf('ar-PS'), ''); assert.equal(stageOf('ar-LB'), 'beta'); assert.equal(stageOf('ar-SA'), 'wait');
console.log('PASS: wording');
