import { NOUNS, OTHERS, PREPOSITIONS, MORE_VERBS } from './everyday-words.js';
// Everyday words of spoken Arabic that the standard dictionary has wrong or not at all. In it, بدي is
// a rare word for escape; people say it for "I want". Written for this app.
const LEVANTINE = `
بَعْض=each other, some;
شُو=what; إِيش=what; أَيْش=what; لِيش=why; لَيْش=why; لَيْه=why; وِين=where; وَيْن=where; إِيمْتَى=when; مِين=who; كِيف=how; قَدِّيش=how much, how many; كَم=how many; أَدِّيش=how much, how many; أَنُو=which;
هَلَّأ=now; هَلَّا=now; هَلَّق=now; هَسَّا=now; إِسَّا=now; هَلْقَيْت=now; بُكْرَا=tomorrow; بُكْرَة=tomorrow; مْبَارِح=yesterday; إِمْبَارِح=yesterday; اليُوم=today; لِسَّا=still, not yet; لِسَّه=still, not yet; بَعْدِين=later, then; دَايْمًا=always; هَيْك=like this, so; هِيك=like this, so;
رَح=will, going to (before a verb); حَ=will, going to; عَم=in the middle of doing (before a verb); مَا=not (before a verb); مِش=not; مُو=not; مَانِي=I am not; لَا=no; أَه=yes; إِي=yes; آه=yes; أَيْوَه=yes; طَب=well, okay; طَيِّب=okay, well; مَاشِي=okay, fine; خَلَص=enough, that’s it, done; يَلَّا=come on, let’s go; بَس=but, only, enough; كَمَان=also, too, more; بَرْضُه=also, too; يَعْنِي=I mean, that is; يِمْكِن=maybe; بَلْكِي=maybe; أَكِيد=surely, of course; عَنْجَد=really, seriously; جَدّ=really, seriously; وَاللَّه=I swear, really; لَوْ=if; إِذَا=if; لَمَّا=when; عَشَان=because, in order to; مِنْشَان=for, in order to; لَأَنُّه=because; لِأَنُو=because; إِنُّه=that; إِنُو=that; اللِّي=who, which, that; يَلِّي=who, which, that; زَيّ=like, as; مِثِل=like, as; مِتِل=like, as; عِنْد=at, with (to have); بِدُون=without; بَلَا=without; مَع=with; عَ=on, to; عَلَى=on; لَحَالُه=by himself, alone; لَحَالِي=by myself, alone; سَوَا=together; لَهُون=to here; بِالْمَرَّة=at all;
إِشِي=thing, something, anything; شِي=thing, something; وَلَا إِشِي=nothing; كُلّ=all, every; حَدَا=someone, anyone; كْتِير=very, a lot; كْثِير=very, a lot; شْوَيّ=a little; شْوَيّة=a little; هُون=here; هَوْن=here; هُونِيك=there; هَنَاك=there; هَاد=this (he); هَادَا=this (he); هَيْدَا=this (he); هَذَا=this (he); هَاي=this (she); هَيْدِي=this (she); هَدُول=these; هَدَاك=that (he); هَدِيك=that (she); هَيْهُم=here they are; هَالْمَطْرَح=this place; مَطْرَح=place; مَحَلّ=place, shop;
أَنَا=I; إِنْتَ=you (to a man); إِنْتِ=you (to a woman); إِنْت=you; إِنْتُو=you all; إِحْنَا=we; نِحْنَا=we; هُوِّ=he; هُوِّه=he; هِيِّ=she; هِيِّه=she; هُمِّ=they; هُنِّ=they; هِنِّي=they; إِلِي=mine, to me; إِلَك=yours, to you; تَبَع=belonging to, of; فِي=in, or there is; فِيه=there is; مَا فِي=there is no; مَافِي=there is no; فِيي=I can; فِيك=you can;
مْنِيح=good, well; مْنِيحَة=good (she); كْوَيِّس=good, well; حِلُو=nice, pretty, sweet; زْغِير=small; صْغِير=small; كْبِير=big; زَلَمِة=man, guy; زَلَمَة=man, guy; شَبّ=young man; صَبِيَّة=young woman; وَلَد=boy, child; وْلَاد=children, kids; بِنْت=girl, daughter; مَرَا=woman, wife; خَيّ=brother; خَيِّي=my brother; سِتّ=lady, grandmother; رِفِيق=friend; مْعَلِّم=teacher, boss; أَهْبَل=stupid, idiot; حْمَار=donkey, idiot; مَجْنُون=crazy; زَعْلَان=upset, sad; مَبْسُوط=happy; تَعْبَان=tired; جُوعَان=hungry; عَطْشَان=thirsty; خَايِف=afraid; نَايِم=asleep, sleeping; فَاهِم=understanding; عَارِف=knowing; رَايِح=going; رَايْحِين=going (many); جَاي=coming; جَايِين=coming (many); قَاعِد=sitting, in the middle of doing; شَايِف=seeing; مْبَيِّن=it seems; لَازِم=must, have to; مُمْكِن=possible, maybe, may; ضَرُورِي=necessary; مَضْبُوط=right, exact; غَلَط=wrong; عَيْب=shameful; حَرَام=forbidden, a shame; poor thing; مَصَارِي=money; سَيَّارَة=car; بَيْت=house, home; دُنْيَا=world, the weather; شَمْسِيِّة=umbrella; شِتَا=rain, winter; تَلَج=snow, ice; شُغُل=work; مَدْرَسِة=school; أَكِل=food; مَيّ=water; مَيِّة=water; سْمَعِت=I heard; تَعَال=come here (to a man); تَعَالِي=come here (to a woman); رُوح=go (to a man); اِسْتَنَّى=wait; خُد=take; هَات=give me; شُوف=look; اِطَّلَّع=look; وَقِّف=stop; اُسْكُت=be quiet; اِوْعَى=watch out, don’t you dare; دِير بَالَك=be careful; بَالَك=your mind (in “be careful”); مَرْحَبَا=hello; أَهْلَا=welcome, hi; شُكْرًا=thank you; يِسْلَمُو=thank you; عَفْوًا=you’re welcome; آسِف=sorry; حَبِيبِي=my dear, my love`;
const EGYPTIAN = `
بَعْض=each other, some;
إِيه=what; لِيه=why; فِين=where; إِمْتَى=when; مِين=who; إِزَّاي=how; إِزَّيَّك=how are you; كَام=how many; بِكَام=how much; أَنْهِي=which;
دِلْوَقْتِي=now; دِلْوَقْت=now; النَّهَارْدَه=today; النَّهَارْدَة=today; بُكْرَه=tomorrow; بُكْرَة=tomorrow; إِمْبَارِح=yesterday; لِسَّه=still, not yet, just now; بَعْدِين=later, then; دَايْمًا=always; كِدَه=like this, so; كِدَا=like this, so;
مِش=not; مُش=not; مَا=not (before a verb); لَأ=no; آه=yes; أَيْوَه=yes; أَيْوَة=yes; طَب=well, okay; طَيِّب=okay, well; مَاشِي=okay, fine; خَلَاص=enough, that’s it, done; يَلَّا=come on, let’s go; بَس=but, only, enough; كَمَان=also, too, more; بَرْضُه=also, too, still; يَعْنِي=I mean, that is; يِمْكِن=maybe; أَكِيد=surely, of course; بِجَدّ=really, seriously; وَاللَّه=I swear, really; لَوْ=if; لَمَّا=when; عَشَان=because, in order to; عَلَشَان=because, in order to; إِنّ=that; اللِّي=who, which, that; زَيّ=like, as; عَنْد=at, with (to have); مِن غَيْر=without; مَع=with; عَ=on, to; سَوَا=together; لِوَحْدِي=by myself, alone; بَقَى=so, then, already (adds feeling);
حَاجَة=thing, something, anything; وَلَا حَاجَة=nothing; حَدّ=someone, anyone; أَوِي=very; قَوِي=very; شْوَيَّة=a little; كِتِير=a lot; هِنَا=here; هِنَاك=there; دَه=this (he); دَا=this (he); دِي=this (she); دُول=these; أَهُو=here he is, here it is; أَهِي=here she is; مَكَان=place; حِتَّة=piece, place;
أَنَا=I; إِنْتَ=you (to a man); إِنْتِ=you (to a woman); إِنْتُو=you all; إِحْنَا=we; هُوَّ=he; هِيَّ=she; هُمَّ=they; هُمَّا=they; بِتَاع=belonging to, of; بِتَاعِي=mine; بِتَاعْتِي=mine; بِتَاعَك=yours; بِتَاعْتَك=yours; بِتَاعُه=his; بِتَاعْتُه=his; فِيه=there is; مَفِيش=there is no, there isn’t any; مَافِيش=there is no; مَعْلِش=never mind, sorry; مَاعْلِش=never mind, sorry;
عَايِز=wanting: I want, you want, he wants (a man); عَايْزَة=wanting: I want, you want, she wants (a woman); عَايْزِين=wanting: we, you, they want; عَاوِز=wanting: I want, you want, he wants (a man); عَاوْزَة=wanting: I want, you want, she wants (a woman); عَاوْزِين=wanting: we, you, they want; نِفْسِي=I really wish, myself;
كْوَيِّس=good, well; كْوَيِّسَة=good (she); حِلْو=nice, pretty, sweet; وِحِش=bad, ugly; صُغَيَّر=small; كِبِير=big; رَاجِل=man; سِتّ=woman, lady; وَاد=boy, kid; وَلَد=boy; عَيِّل=kid; بِنْت=girl, daughter; صَاحِب=friend, owner; صَاحْبِي=my friend; أَهْبَل=stupid, idiot; غَبِي=stupid; حُمَار=donkey, idiot; مَجْنُون=crazy; زَعْلَان=upset, sad; غَضْبَان=angry; مَبْسُوط=happy; تَعْبَان=tired, ill; جَعَان=hungry; عَطْشَان=thirsty; خَايِف=afraid; نَايِم=asleep, sleeping; فَاهِم=understanding; فَاهْمِين=understanding (many); عَارِف=knowing; عَارْفِين=knowing (many); رَايِح=going; رَايْحِين=going (many); جَاي=coming; جَايِين=coming (many); قَاعِد=sitting, in the middle of doing; شَايِف=seeing; لَازِم=must, have to; مُمْكِن=possible, maybe, may; غَلَط=wrong; عَيْب=shameful; حَرَام=poor thing, what a pity; فُلُوس=money; عَرَبِيَّة=car; عَرَبِيَّات=cars; بَيْت=house, home; دُنْيَا=world, the weather; شَمْسِيَّة=umbrella; مَطَر=rain; شُغْل=work; مَدْرَسَة=school; أَكْل=food; مَيَّة=water; تَعَالَ=come here (to a man); تَعَالِي=come here (to a woman); رُوح=go (to a man); اِسْتَنَّى=wait; خُد=take; هَات=give me; بُصّ=look; اُسْكُت=be quiet; أَوْعَى=watch out, don’t you dare; خَلِّي بَالَك=be careful; أَهْلًا=welcome, hi; شُكْرًا=thank you; عَفْوًا=you’re welcome; آسِف=sorry; حَبِيبِي=my dear, my love`;
// How a verb stands after its prefix, the word to learn, and what it means.
const VERBS = `قدر=قِدِر:can, to be able to; عرف=عِرِف:to know; شوف=شَاف:to see; روح=رَاح:to go; جي=إِجَا:to come; كون=كَان:to be; عمل=عِمِل:to do, to make; اكل=أَكَل:to eat; وكل=أَكَل:to eat; شرب=شِرِب:to drink; نام=نَام:to sleep; قول=قَال:to say; حكي=حَكَى:to talk, to tell; تكلم=اِتْكَلِّم:to talk; فهم=فِهِم:to understand; حب=حَبّ:to love, to like; ضل=ضَلّ:to stay, to keep on; فضل=فِضِل:to stay, to keep on; صير=صَار:to become, to happen; حصل=حَصَل:to happen; اخد=أَخَد:to take; وخد=أَخَد:to take; اخذ=أَخَذ:to take; عطي=أَعْطَى:to give; دي=إِدَّى:to give; جيب=جَاب:to bring, to get; حط=حَطّ:to put; لاقي=لَاقَى:to find; ستني=اِسْتَنَّى:to wait; استني=اِسْتَنَّى:to wait; خلي=خَلَّى:to let, to keep; ترك=تَرَك:to leave; سيب=سَاب:to leave, to let go; طلع=طِلِع:to go up, to go out, to turn out; نزل=نِزِل:to go down, to get off; دخل=دَخَل:to go in; فوت=فَات:to go in, to pass; قعد=قَعَد:to sit, to stay; وقف=وِقِف:to stand, to stop; مشي=مِشِي:to walk, to leave; رجع=رِجِع:to come back; بلش=بَلَّش:to start; بدا=بَدَا:to start; خلص=خَلَّص:to finish; ساعد=سَاعَد:to help; سمع=سِمِع:to hear, to listen; حاول=حَاوَل:to try; فكر=فَكَّر:to think; صدق=صَدَّق:to believe; كره=كِرِه:to hate; خاف=خَاف:to be afraid; بكي=بِكِي:to cry; عيط=عَيَّط:to cry, to shout; ضحك=ضِحِك:to laugh; ركض=رَكَض:to run; جري=جِرِي:to run; هرب=هَرَب:to run away; ضرب=ضَرَب:to hit; قتل=قَتَل:to kill; موت=مَات:to die; لعب=لِعِب:to play; درس=دَرَس:to study; شتغل=اِشْتَغَل:to work; اشتغل=اِشْتَغَل:to work; سكر=سَكَّر:to close; قفل=قَفَل:to close; فتح=فَتَح:to open; نسي=نِسِي:to forget; تذكر=تْذَكَّر:to remember; فتكر=اِفْتَكَر:to remember, to think; سال=سَأَل:to ask; وصل=وِصِل:to arrive; دفع=دَفَع:to pay, to push; شتري=اِشْتَرَى:to buy; اشتري=اِشْتَرَى:to buy; بيع=بَاع:to sell; لبس=لِبِس:to wear; فوز=فَاز:to win; كسب=كِسِب:to win, to earn; حارب=حَارَب:to fight; شتي=شَتَّى:to rain; مطر=مَطَّر:to rain; تمطر=مَطَّر:to rain; زور=زَار:to visit; مسك=مِسِك:to hold, to catch; لمس=لَمَس:to touch; رمي=رَمَى:to throw; عيش=عَاش:to live; دور=دَوَّر:to look for; احتاج=اِحْتَاج:to need; حتاج=اِحْتَاج:to need; همم=هَمّ:to matter; هم=هَمّ:to matter; عجب=عَجَب:to please (used for “like”); ندم=نِدِم:to regret; حمي=حَمَى:to protect; عصب=عَصَّب:to get angry; زعل=زِعِل:to get upset`;

const MARKS = /[\u064b-\u065f\u0670\u0640]/g;
const bare = (word) => word.normalize('NFC').replace(MARKS, '').replace(/[أإآٱ]/g, 'ا').replace(/[ؤئ]/g, 'ء').replace(/ى$/, 'ي').replace(/ة$/, 'ه');
const pairsOf = (text) => text.split(';').map((p) => p.trim()).filter(Boolean).map((p) => { const at = p.indexOf('='); return [p.slice(0, at).trim(), p.slice(at + 1).trim()]; });
const books = {};
function bookOf(letter) {
  const kind = letter === 'E' ? 'E' : 'L';
  if (!books[kind]) {
    const words = new Map();
    for (const [spelled, meaning] of pairsOf(kind === 'E' ? EGYPTIAN : LEVANTINE)) { const key = bare(spelled); if (!words.has(key)) words.set(key, { spelled, meaning }); }
    for (const [list, noun] of [[OTHERS, false], [NOUNS, true]]) for (const [spelled, meaning] of pairsOf(list)) {
      const key = bare(spelled);
      const had = words.get(key);
      if (!had) words.set(key, { spelled, meaning, noun }); else had.noun ||= noun;
    }
    const near = new Map(pairsOf(PREPOSITIONS).map(([w, meaning]) => [bare(w), meaning]));
    const verbs = new Map(pairsOf(`${VERBS}; ${MORE_VERBS}`).map(([stem, rest]) => { const at = rest.indexOf(':'); return [bare(stem), { spelled: rest.slice(0, at), meaning: rest.slice(at + 1) }]; }));
    // How each verb starts in the past: شاف is شف in “I saw”.
    const past = new Map();
    for (const verb of verbs.values()) {
      const head = bare(verb.spelled);
      const put = (stem, tails) => { if (stem.length > 1 && !past.has(stem)) past.set(stem, { ...verb, tails }); };
      const own = /^(ت|نا|تو|توا|تي)$/;
      if (/^.ا.$/.test(head)) { put(head, /^(|ت|وا|و)$/); put(head[0] + head[2], own); } else if (/ي$/.test(head)) { put(head, /^(|ت|نا|تو|توا|تي)$/); put(head.slice(0, -1), /^(ت|وا|و)$/); } else if (/ا$/.test(head)) { put(head, /^$/); put(`${head.slice(0, -1)}ي`, own); put(head.slice(0, -1), /^(ت|وا|و)$/); } else { put(head, /^(|ت|نا|وا|و|تو|توا|تي)$/); if (head.length < 4 || /^(ا..?..|ا...)$/.test(head)) put(`${head}ي`, own); }
    }
    books[kind] = { words, verbs, near, past };
  }
  return books[kind];
}

const WHO = { ي: 'I', ك: 'you', و: 'he', ه: 'he', ها: 'she', نا: 'we', كم: 'you all', كو: 'you all', كن: 'you all', هم: 'they', هن: 'they', ن: 'they' };
const OBJECT = { ني: 'me', ك: 'you', ه: 'him, it', ها: 'her, it', نا: 'us', كم: 'you all', كو: 'you all', كن: 'you all', هم: 'them', هن: 'them', لي: 'to me', لك: 'to you', له: 'to him', لها: 'to her', لنا: 'to us', لهم: 'to them' };
const HOLDER = {
  يا: { me: 'me', my: 'my', i: 'I', self: 'myself' },
  ي: { me: 'me', my: 'my', i: 'I', self: 'myself' }, ك: { me: 'you', my: 'your', i: 'you', self: 'yourself' }, ها: { me: 'her, it', my: 'her, its', i: 'she', self: 'herself' }, ه: { me: 'him, it', my: 'his, its', i: 'he', self: 'himself' }, و: { me: 'him, it', my: 'his, its', i: 'he', self: 'himself' },
  نا: { me: 'us', my: 'our', i: 'we', self: 'ourselves' }, كم: { me: 'you all', my: 'your', i: 'you all', self: 'yourselves' }, كو: { me: 'you all', my: 'your', i: 'you all', self: 'yourselves' }, كن: { me: 'you all', my: 'your', i: 'you all', self: 'yourselves' }, هم: { me: 'them', my: 'their', i: 'they', self: 'themselves' }, هن: { me: 'them', my: 'their', i: 'they', self: 'themselves' }, هن: { me: 'them', my: 'their', i: 'they', self: 'themselves' }, ني: { me: 'me', my: 'my', i: 'I', self: 'myself' },
};
const PAST = { ت: 'I, you, or she', تي: 'you (a woman)', تو: 'you all', توا: 'you all', نا: 'we', وا: 'they', و: 'they' };
const PERSON = { ا: 'I', ت: 'you, she', ي: 'he, they', ن: 'we' };
const LEADS = { '': [], بهال: [['ب', 'in, with'], ['ه', 'this'], ['ال', 'the']], عهال: [['ع', 'on, to'], ['ه', 'this'], ['ال', 'the']], وهال: [['و', 'and'], ['ه', 'this'], ['ال', 'the']], و: [['و', 'and']], ف: [['ف', 'so']], ال: [['ال', 'the']], وال: [['و', 'and'], ['ال', 'the']], ب: [['ب', 'in, with']], بال: [['ب', 'in, with'], ['ال', 'the']], عال: [['ع', 'on, to'], ['ال', 'the']], هال: [['ه', 'this'], ['ال', 'the']], لل: [['ل', 'to, for'], ['ل', 'the']], ع: [['ع', 'on, to']], ل: [['ل', 'to, for']], وب: [['و', 'and'], ['ب', 'in, with']], وعال: [['و', 'and'], ['ع', 'on, to'], ['ال', 'the']], وع: [['و', 'and'], ['ع', 'on, to']], ه: [['ه', 'this']] };
const plainOf = (spelled) => spelled.normalize('NFC').replace(MARKS, '');
const entry = (spelled, meaning, seen, parts) => ({ word: plainOf(spelled), reading: spelled, meaning, seen, length: seen.length, parts });

/** What a spoken word is, or null: { word, reading, meaning, seen, length, parts }. `letter` is the dialect's. */
export function spoken(letter, seen) {
  const { words, verbs, near, past } = bookOf(letter);
  const word = bare(seen);
  // Told apart by how they are written: حكى he told, حكي talk. أي which, إي yes.
  if (/^[\u0621-\u064a]{2,}ى$/.test(seen) && past.has(word)) { const verb = past.get(word); return entry(verb.spelled, verb.meaning, seen, null); }
  if (/^[وف]?أي$/.test(seen)) return entry('أَيّ', 'which, any', seen, null);
  // Noises: هههههه is laughing, آآآه a scream.
  if (/^(ه{3,}|(ها){2,}|(هي){2,})$/.test(seen)) return entry(seen, 'laughing', seen, null);
  if (/(\p{L})\1\1/u.test(seen)) return entry(seen, 'a shout or a noise', seen, null);
  if (seen === 'هيه') return entry('هيه', 'hey', seen, null);
  const direct = words.get(word);
  if (direct) return entry(direct.spelled, direct.meaning, seen, null);

  // بد and who wants: بدي, بدك, بدنا
  const want = letter !== 'E' && word.match(/^([وف]?)(بد)(ي|كم|كن|كو|ك|و|ها|ه|نا|هم|هن|ن)(ش?)$/);
  if (want) {
    const parts = [want[1] && { text: want[1], kind: 'join', note: 'and' }, { text: want[2], kind: 'core', note: 'to want' }, { text: want[3], kind: 'who', note: WHO[want[3]] }, want[4] && { text: want[4], kind: 'not', note: 'not' }].filter(Boolean);
    const who = WHO[want[3]];
    return entry(`بِدّ${want[3]}`, want[4] ? `${who} do${/^(he|she)$/.test(who) ? 'es' : ''} not want` : `${who} want${/^(he|she)$/.test(who) ? 's' : ''}`, seen, parts);
  }

  // Verbs with what is put on them: ب now, ح will, who does it, to whom, and ش for not.
  const no = /^(ما)?.{3,}ش$/.test(word) && word.length > 3 ? word.slice(0, -1) : '';
  for (const [form, not] of no ? [[no, true], [word, false]] : [[word, false]]) {
    const m = form.match(letter === 'E' ? /^(ما|م)?(ب|ح|ه)?([ايتن]?)(.+)$/ : /^(ما)?(رح|ح|ب|م(?=ن))?([ايتن]?)(.+)$/);
    if (!m) continue;
    const [, ma, sign, person, rest] = m;
    if (!sign && !person) continue;
    for (const object of ['', ...Object.keys(OBJECT)]) {
      if (object && !rest.endsWith(object)) continue;
      const inner = object ? rest.slice(0, -object.length) : rest;
      for (const many of ['', 'وا', 'و', 'ين', 'ي']) {
        if (many && !inner.endsWith(many)) continue;
        const stem = many ? inner.slice(0, -many.length) : inner;
        const verb = verbs.get(stem) || (/^و/.test(many) && verbs.get(`${stem}ي`));
        if (!verb || (!sign && !not && stem.length < 3 && !many && !object && !/^(حط|ضل|حب|حس|ظن|رد|نط|مر)$/.test(stem))) continue;
        const who = person === 'ي' ? (/^و/.test(many) ? 'they' : 'he') : person === 'ت' ? (/^و/.test(many) ? 'you all' : 'you, she') : person ? PERSON[person] : 'I';
        const parts = [
          ma && { text: ma, kind: 'not', note: 'not' },
          sign && { text: sign, kind: 'time', note: /ب|م/.test(sign) ? 'now, or usually' : 'will' },
          person && { text: person, kind: 'who', note: who },
          { text: stem, kind: 'core', note: verb.meaning },
          many && { text: many, kind: 'who', note: /^و/.test(many) ? 'more than one' : 'to a woman' },
          object && { text: object, kind: 'who', note: OBJECT[object] },
          not && { text: 'ش', kind: 'not', note: 'not' },
        ].filter(Boolean);
        return entry(verb.spelled, verb.meaning, seen, parts);
      }
    }
  }

  // Little words with somebody after them: معي, عليك, إنه.
  for (const lead of ['', 'و', 'ف']) {
    if (lead && !word.startsWith(lead)) continue;
    const inner = word.slice(lead.length);
    for (const [tail, who] of Object.entries(HOLDER)) {
      if (!inner.endsWith(tail) || words.has(inner)) continue;
      const stem = inner.slice(0, -tail.length);
      const meaning = near.get(stem) || (stem === 'عليه' || stem === 'عل' ? near.get('علي') : '') || (stem === 'عنا' ? near.get('عند') : '');
      if (!meaning) continue;
      const say = meaning.split(',')[0];
      return entry(seen.slice(lead.length), /oneself|one’s/.test(meaning) ? `${who.self}` + (stem === 'لحال' ? ', alone' : '') : `${say} ${who.me}${stem === 'عند' ? `; ${who.i} ha${/^(he|she)/.test(who.i) ? 's' : 've'}` : ''}`, seen, [lead && { text: lead, kind: 'join', note: 'and' }, { text: seen.slice(lead.length, seen.length - tail.length), kind: 'core', note: meaning }, { text: seen.slice(-tail.length), kind: 'who', note: who.me }].filter(Boolean));
    }
  }

  // The past: شفت, قتلوني, ما حكاش.
  for (const lead of ['', 'و', 'ف']) {
    if (lead && !word.startsWith(lead)) continue;
    for (const not of [true, false]) {
      let form = word.slice(lead.length);
      if (not) { if (!form.endsWith('ش') || form.length < 4) continue; form = form.slice(0, -1); }
      for (const object of ['', ...Object.keys(OBJECT)]) {
        if (object && !form.endsWith(object)) continue;
        const inner = object ? form.slice(0, -object.length) : form;
        for (const tail of ['', 'توا', 'تو', 'تي', 'نا', 'وا', 'ت', 'و']) {
          if (tail && !inner.endsWith(tail)) continue;
          const stem = tail ? inner.slice(0, -tail.length) : inner;
          const verb = past.get(stem) || (object && !tail && past.get(stem.replace(/ا$/, 'ي')));
          if (!verb || !verb.tails.test(tail) || (words.has(form) && !object && !not)) continue;
          return entry(verb.spelled, verb.meaning, seen, [
            lead && { text: lead, kind: 'join', note: 'and' },
            { text: stem, kind: 'core', note: `${verb.meaning} (in the past)` },
            tail && { text: tail, kind: 'who', note: PAST[tail] },
            object && { text: object, kind: 'who', note: OBJECT[object] },
            not && { text: 'ش', kind: 'not', note: 'not' },
          ].filter(Boolean));
        }
      }
    }
  }

  // Whose it is: راسي, سمعتها, صحابنا.
  for (const lead of ['', 'و', 'ب', 'ل', 'ع', 'ف', 'ك']) {
    if (lead && !word.startsWith(lead)) continue;
    const inner = word.slice(lead.length);
    for (const [tail, who] of Object.entries(HOLDER)) {
      if (!inner.endsWith(tail) || inner.length - tail.length < 2) continue;
      const stem = inner.slice(0, -tail.length);
      const found = [words.get(stem), stem.endsWith('ت') && words.get(`${stem.slice(0, -1)}ه`)].find((x) => x && x.noun);
      if (found) return entry(found.spelled, found.meaning, seen, [lead && { text: lead, kind: 'join', note: LEADS[lead]?.[0]?.[1] || '' }, { text: seen.slice(lead.length, seen.length - tail.length), kind: 'core', note: found.meaning }, { text: seen.slice(-tail.length), kind: 'who', note: who.my }].filter(Boolean));
    }
  }

  // Telling somebody to: شيلوا, جيبولنا.
  for (const object of ['', ...Object.keys(OBJECT)]) {
    if (object && !word.endsWith(object)) continue;
    const inner = object ? word.slice(0, -object.length) : word;
    for (const many of ['وا', 'و', 'ي', '']) {
      if (many ? !inner.endsWith(many) : !object) continue;
      const stem = many ? inner.slice(0, -many.length) : inner;
      const verb = stem.length > 1 && (verbs.get(stem) || (/^و/.test(many) && verbs.get(`${stem}ي`)));
      if (verb) return entry(verb.spelled, verb.meaning, seen, [{ text: stem, kind: 'core', note: verb.meaning }, many && { text: many, kind: 'who', note: /^و/.test(many) ? 'said to more than one' : 'to a woman' }, object && { text: object, kind: 'who', note: OBJECT[object] }].filter(Boolean));
    }
  }

  for (const [lead, pieces] of Object.entries(LEADS)) {
    if (!lead || !word.startsWith(lead) || word.length - lead.length < (/^[وف]$/.test(lead) ? 2 : 3)) continue;
    const found = words.get(word.slice(lead.length));
    if (found) return entry(found.spelled, found.meaning, seen, [...pieces.map(([text, note]) => ({ text, kind: 'join', note })), { text: seen.slice(lead.length), kind: 'core', note: '' }]);
  }
  // And before a verb: ونحكي.
  if (/^و.{4,}/.test(word)) { const rest = spoken(letter, seen.slice(1)); if (rest) return { ...rest, seen, length: seen.length, parts: [{ text: 'و', kind: 'join', note: 'and' }, ...(rest.parts || [{ text: seen.slice(1), kind: 'core', note: rest.meaning }])] }; }
  return null;
}
