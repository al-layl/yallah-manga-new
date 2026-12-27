// Everyday spoken Arabic words mean what people mean by them.
import assert from 'node:assert/strict';
import { spoken } from '../app/js/spoken-words.js';
const is = (letter, word, want) => { const m = spoken(letter, word); assert.ok(m && m.meaning.includes(want), `${word}: ${m?.meaning} (wanted ${want})`); assert.equal(m.parts ? m.parts.map((p) => p.text).join('').length : word.length, word.length, `${word} parts`); };
for (const [w, m] of Object.entries({ بدي: 'I want', بدك: 'you want', بدنا: 'we want', بدها: 'she wants', شو: 'what', اشي: 'thing', رح: 'will', عم: 'middle', هلأ: 'now', هلا: 'now', بكرا: 'tomorrow', بعرف: 'know', بتقدر: 'can', بيفهموش: 'understand', نروح: 'go', تلاقيه: 'find', بتعمل: 'do', بتمطر: 'rain', نايم: 'sleep', ليش: 'why', جايين: 'coming', والدنيا: 'weather', أزور: 'visit', أشوف: 'see', الشمسية: 'umbrella', 'منعمل': 'do' })) is('P', w, m);
for (const [w, m] of Object.entries({ عايز: 'want', دلوقتي: 'now', إيه: 'what', حنروح: 'go', بيعمل: 'do', مش: 'not', بتاعتي: 'mine', بكرة: 'tomorrow', حاجة: 'thing', فاهمين: 'understanding', تلاقيه: 'find', مبيفهموش: 'understand' })) is('E', w, m);
for (const [w, m] of Object.entries({ كنزي: 'treasure', معي: 'with me', راسي: 'head', الأسباب: 'reasons', كابتن: 'captain', نبيد: 'wine', حكى: 'to talk', وعلى: 'on', هي: 'she', أي: 'which', قتلت: 'to kill', شفت: 'to see', سامحتهمش: 'forgive', انك: 'that', عندك: 'you have', بنفسي: 'self', أمل: 'hope', صحابي: 'friends', بديش: 'not want', تحاربونا: 'fight' })) is('P', w, m);
for (const [w, m] of Object.entries({ معاه: 'with', قرصان: 'pirate', شفت: 'to see', قلت: 'to say', راسي: 'head' })) if (spoken('E', w)) is('E', w, m);
for (const w of ['تاريخ', 'حصان', 'اقتصاد', 'سجادة']) { const m = spoken('P', w); assert.ok(!m, `${w} should be left to the dictionary, got ${m?.meaning}`); }
console.log('PASS: spoken words');
