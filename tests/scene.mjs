// The whole-page translator without a model: what it asks, what it takes for an answer, and what it does about bad lines.
import assert from 'node:assert/strict';
import { apart, faults, pageFor, polished, rulesFor, shapeFor, strangers, translateScene, writeNames } from '../app/js/scene.js';
import { VOICES, LESSON, voiceOf } from '../app/js/localize.js';
import { inOrder, oneSentence, panelsOf, readingOrder } from '../app/js/order.js';
import { TARGETS } from '../app/js/dialects.js';
import { sayingsIn } from '../app/js/idioms.js';

// Every language and dialect on offer has a voice, and none breaks its own rules.
for (const [code, { dialects }] of Object.entries(TARGETS)) for (const target of [code, ...dialects.map(([d]) => `${code}-${d}`)]) {
  const voice = voiceOf(target);
  assert.equal(voice.shown.length, LESSON.en.length, target);
  if (voice.never) for (const line of voice.shown) assert.ok(!voice.never.test(line), `${target}: ${line}`);
  for (const from of Object.keys(LESSON)) assert.ok(rulesFor(from, target).system.includes(voice.name));
}
assert.notEqual(VOICES['es-ES'].ask, VOICES['es-MX'].ask);

const lines = ['So you were...', "...going to beat me for Zuma's sake?", 'Sorry, man.', "Don't hold it against me."].map((text, i) => ({ id: `b${i + 1}`, text, from: 'en' }));
const names = new Map([['Zuma', { as: 'زوما', who: 'a man', sure: true }], ['Nobody', { as: 'نوبدي', sure: true }]]);
const page = pageFor(lines, { title: 'Test', names, before: [{ text: 'Hi.', said: 'هاي.' }] }, 'ar-PS');
assert.ok(page.includes('Zuma = زوما (a man)') && !page.includes('Nobody') && page.includes('Hi. → هاي.') && page.includes('[4]'));
assert.ok(/\[4\] “hold it against me” means/.test(page), 'the saying is explained');
assert.ok(sayingsIn('HE IS OUT COLD').length && !sayingsIn('IT IS COLD OUTSIDE').length);
assert.ok(/A-Za-z\]/.test(shapeFor(lines, 'ar-PS')) && !/A-Za-z\]/.test(shapeFor(lines, 'es')), 'no Latin letters in Arabic');
assert.equal(apart('[1] uno\n[2] dos').get(2), 'dos');

// Marks and dots.
assert.equal(polished('... going', '...GOING HOME?', 'en'), '…going?');
assert.equal(polished('ليش, يا زلمة?', 'WHY, MAN?', 'ar-PS'), 'ليش، يا زلمة؟');
assert.equal(polished('Ven aquí!', 'COME HERE!', 'es'), '¡Ven aquí!');
assert.equal(polished("C'est moi!", "IT'S ME!", 'fr'), 'C’est moi !');
assert.equal(polished('Sé cómo te sientes,', 'I KNOW HOW YOU FEEL', 'es'), 'Sé cómo te sientes');

assert.equal(polished('Hey, wait.', '야... 기다려.', 'en'), 'Hey, wait.');

// What counts as wrong.
const what = (line, said, target, more = {}) => faults({ id: 'x', text: line, from: 'en' }, said, target, { names, ...more }).map((f) => f.what);
assert.deepEqual(what('Why did you come?', 'ليش إجيت؟', 'ar-PS'), []);
assert.deepEqual(what('Why did you come?', 'لماذا أتيت؟', 'ar-PS'), ['dialect']);
assert.deepEqual(what('What do you want now?', 'عايز إيه دلوقتي؟', 'ar-PS'), ['dialect']);
assert.deepEqual(what('What do you want now?', 'عايز إيه دلوقتي؟', 'ar-EG'), []);
assert.deepEqual(what('You are all here!', '¡Estáis todos aquí!', 'es-MX'), ['dialect']);
assert.deepEqual(what('You are all here!', '¡Estáis todos aquí!', 'es-ES'), []);
assert.deepEqual(what('Where are you going?', 'Où allez-vous ?', 'fr'), ['stiff']);
assert.deepEqual(what('Where are you going?', 'Où allez-vous ?', 'fr', { polite: true }), []);
assert.deepEqual(what('Zuma is here.', 'زاما هون.', 'ar-PS'), ['name']);
assert.deepEqual(what('...bullied.', '…molestado/acosado.', 'es'), ['choice']);
assert.ok(what('I will never forgive you!', '', 'ja').includes('missing'));
assert.ok(what('I will never forgive you!', 'I will never forgive you!', 'de').includes('same'));

// Bubbles keep their ids, only the bad line is asked again, and what stays bad is handed back.
const asked = [];
const answers = [`[1] يعني كنت…\n[2] …رح تضربني عشان زوما؟\n[3] آسف يا زلمة.\n[4] لا تحملها ضدي، هذا كل شيء.`, '[4] ما تزعل مني.'];
const seen = [];
let done = await translateScene(lines, 'ar-PS', async (q) => { asked.push(q); q.onText?.(answers[0]); return answers[asked.length - 1]; }, { names }, (id, text) => seen.push(id));
assert.equal(asked.length, 2);
assert.ok(asked[1].shape.includes('"[4] "') && !asked[1].shape.includes('"[3] "'), 'only the bad one again');
assert.equal(done.said.get('b4'), 'ما تزعل مني.');
assert.deepEqual([...done.said.keys()], ['b1', 'b2', 'b3', 'b4']);
assert.ok(seen.includes('b1'), 'lines show as they come');
done = await translateScene(lines, 'ar-PS', async () => '[1] يعني كنت…', { names });
assert.deepEqual(done.failed, ['b2', 'b3', 'b4'], 'what is missing goes to the small translators');
// The model now and then copies the lesson.
done = await translateScene(lines.slice(2), 'ja', async () => `[1] ${LESSON.ja[2]}\n[2] 恨むなよ。`, {});
assert.deepEqual(done.failed, ['b3']);

// Names nobody has told us about.
assert.deepEqual(strangers(lines, (w) => /^(going|sorry|against|sake)$/i.test(w)), ['Zuma']);
assert.equal((await writeNames(['Zuma'], 'ja', async () => '[1] ズマ')).get('Zuma'), 'ズマ');
assert.equal((await writeNames(['Zuma'], 'es', async () => { throw new Error('not asked'); })).size, 0);

const one = async (text, from, target, answer) => (await translateScene([{ id: 'a', text, from }], target, async () => `[1] ${answer}\n`, {})).said.get('a');
assert.equal(await one('You mean it was HIM?!', 'en', 'es-ES', '¿Quieres decir que fue él?!'), '¡¿Quieres decir que fue él?!', 'a shouted question opens with both marks');
const said = (text, t, from = 'ja') => faults({ text, from }, t, 'ar-PS', {}).some?.((f) => /not how/.test(f.why || f.what || JSON.stringify(f)));
assert.ok(!said('え？', 'إيه؟') && said('What is this about?', 'إيه ده يا عم؟', 'en'), 'a lone “eh?” is no dialect');

// Order: two panels above one, read from the right, and a sentence that shows which way a page runs.
const W = 400, H = 600, light = new Uint8Array(W * H).fill(255);
const box = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) light[y * W + x] = 120; };
box(10, 10, 190, 290); box(210, 10, 390, 290); box(10, 310, 390, 590);
const at = (x, y, text) => ({ x: x / W, y: y / H, w: 60 / W, h: 60 / H, text });
const bubbles = [at(20, 20, '...left early.'), at(300, 40, 'So she...'), at(30, 330, 'Later')];
assert.equal(panelsOf({ light, W, H }, true).length, 3);
assert.deepEqual(inOrder(bubbles, panelsOf({ light, W, H }, true), true).map((b) => b.text), ['So she...', '...left early.', 'Later']);
const found = readingOrder(bubbles, { light, W, H }, false);
assert.ok(found.sure > 0 && found.bubbles[0].text === 'So she...', 'finds out by itself that it reads from the right');
assert.ok(oneSentence('I was...', '...bullied.') && !oneSentence('Why?', '...I see.') && !oneSentence('Sorry, man.', 'Wait!'));
console.log('PASS: scene');
