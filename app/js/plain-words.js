import { stock } from './comic-lines.js';
// Comics are full of idioms, and small translators take them word for word: “you chicken” becomes poultry.
// Each is said here in plainer English before it is translated. The reader still sees the original line.
const PLAIN = [
  // “What can I do? Take a husband?” wonders. Without its subject the second half is taken for an order.
  [/\b((?:what|where|how|who|why|when) (?:can|could|should|do|must|am|will|would) (i|we)\b[^?!.]*[?!]+\s+)(?!(?:is|are|was|were|do|does|did|have|has|had|can|could|will|would|should|must|may|am|be|not|just|maybe|then|so|and|but|or|what|why|who|how|where|when|this|that|it|the|a|an|my|your|his|her|i|you|we|they|he|she|like|with|in|on|at|for|from|to|huh|eh|really|right|please|sorry|yes|no)\b)([a-z]+)(?= [^?.!]*\?)/gi, (_, first, who, verb) => `${first}Should ${/i/i.test(who) && who.length < 2 ? 'I' : 'we'} ${verb.toLowerCase()}`],
  // “Nearly out of beans” is about beans, not about a place.
  [/\b(i|you|we|they)(?:'m|'re| am| are)( all| nearly| almost)?( running)? out of (?!(?:here|there|town|control|hand|mind|breath|danger|line|order|reach|range|sight|touch|shape|place|business|practice|options|it|this|that|my|your|his|her|our|their|the|a|an|bed|bounds|date|fashion|nowhere)\b)(\w+)/gi, (_, who, near, running, what) => `${who} have ${running || (near && !/all/i.test(near)) ? 'almost ' : ''}no ${what} left`],
  [/\bstok(e|ing) (?:up )?the fire\b/gi, (_, e) => (e === 'e' ? 'put more wood on the fire' : 'putting more wood on the fire')],
  [/\bshear(ing)? (the |our |my |your )?(sheep|lambs?)\b/gi, (_, ing, whose, which) => `cut${ing ? 'ting' : ''} the wool of ${whose || 'the '}${which}`],
  [/\b(don't|do not|won't|please don't) hold (?:it|that|this) against (me|him|her|us|them)\b/gi, "$1 be angry with $2"], [/\bfor ([\w'’]+?)['’]s sake\b/gi, (all, who) => (/^(god|heaven|goodness|pete|christ)$/i.test(who) ? all : `because of ${who}`)], [/\bfor (my|your|his|her|our|their) sake\b/gi, (_, w) => `for ${{ my: 'me', your: 'you', his: 'him', her: 'her', our: 'us', their: 'them' }[w.toLowerCase()]}`], [/\ba long time back\b/gi, 'a long time ago'],
  [/^\s*[%#*|~_]+\s*(?=[a-z]{2})/i, ''], // specks read as signs
  [/,? ain't i(?=\W*$)/gi, ", right"], [/\bmy point is\b/gi, 'what I mean is'], [/\bthat looked bad\b/gi, 'that looked painful'],
  [/\byou lot\b/gi, 'you guys'], [/\b(is|are|was|were|'re|'s) on ?to (us|me|him|her|them)\b/gi, "$1 after $2"], [/\bgot carried away\b/gi, 'went too far'], [/\b(he|she)'s a tough one\b/gi, '$1 is really tough'], [/\bi'd like a word\b/gi, 'I would like to talk to you'],
  [/\byou(?:'ve| have)? got (?:some|a lot of) nerve (com|show|talk|call|say|speak|ask)ing\b/gi, (_, verb) => 'how dare you ' + (verb.toLowerCase() === 'com' ? 'come' : verb)],
  [/\bto(kill|fight|protect|save|beat|eat|find|see|help)\b/gi, 'to $1'],
  [/\bgeezer(s?)\b/gi, 'man$1'], [/\bold mans\b/gi, 'old men'], [/\bin deep trouble\b/gi, 'in big trouble'], [/\bgives me the creeps\b/gi, 'scares me'], [/\bgot some nerve\b/gi, 'got a lot of nerve'],
  [/\bgive me (my \w+) back\b/gi, 'return $1 to me'], [/\bwhat's the matter\b/gi, "what's wrong"], [/\byou scumbags\b/gi, 'you bastards'], [/\bright out of my mouth\b/gi, 'out of my mouth'],
  // “Cap” is short for captain, not a hat.
  [/(?<=(?:^|[,!.?])\s*)cap(?=\s*(?:[,!.?]|$))/gi, 'captain'],
  [/\bit's you ((?:\w+ ){0,2}\w+s) again\b/gi, 'you $1 are here again'], [/^man, (?=\w)/i, ''], [/\bnot half bad\b/gi, 'pretty good'], [/\bnot too shabby\b/gi, 'pretty good'],
  [/\b(is|was|are|were|be) out cold\b/gi, '$1 unconscious'], [/\b(he|she)'s out cold\b/gi, '$1 is unconscious'], [/\b(?:little )?runt\b/gi, 'brat'], [/\b(?:little )?runts\b/gi, 'brats'], [/\b(?:i guess |i suppose )?it can't be helped\b/gi, 'we have no choice'],
  [/\bwhat a pain\b/gi, 'how annoying'], [/\bstand (?:your|our) ground\b/gi, "don't back down"], [/\b(?:you've|you have) (?:got )?to be (?:kidding|joking)\b/gi, 'you must be joking'],
  [/\byour punch (is|was)\b/gi, 'your blow $1'], [/\blay (?:a|one) (?:hand|finger) on\b/gi, 'touch'], [/\blaid (?:a|one) (?:hand|finger) on\b/gi, 'touched'], [/\bonce i(?:'ve)? ma[kd]e up my mind\b/gi, 'once I decide something'],
  [/\b(?:i'm|i am) fed up with\b/gi, "I'm sick of"], [/\bput up with\b/gi, 'tolerate'], [/\bgive it (?:your|my|our|their) all\b/gi, 'do the best possible'], [/\bin over (?:your|my|his|our) head\b/gi, 'in trouble'],
  [/\bbeats me\b/gi, "I don't know"], [/\bback off\b/gi, 'get back'], [/\brip(?:ped|s)? (me|you|him|them|us) off\b/gi, 'cheated $1'], [/\bfor crying out loud\b/gi, 'damn it'],
  [/\b(?:getting|being|got|get) picked on\b/gi, 'being insulted'], [/^yo,/i, 'hey,'],
  [/\bhot head(?:ed)?\b/gi, 'quick to get angry'], [/\bunlucky day\b/gi, 'bad day'], [/\bsun god\b/gi, 'god of the sun'],
  [/\bdamn ?it\b|\bdammit\b/gi, 'damn it'], [/\b(?:just |only )?takes (me|him|us|them) for (an? \w+|\w+s)\b/gi, 'thinks that $1 is $2'], [/\bthinks that me is\b/gi, 'thinks I am'], [/\bthinks that him is\b/gi, 'thinks he is'], [/\bthinks that (?:us|them) is\b/gi, 'thinks we are'], [/\btake me for (an? \w+)\b/gi, 'think I am $1'], [/\bwill be sorry for (this|that)\b/gi, 'will regret $1'], [/\byou'll be sorry for (this|that)\b/gi, 'you will regret $1'], 
  [/\bin a (?:really |very )?(?:good|great) mood\b/gi, 'happy'], [/\bin a (?:really |very )?bad mood\b/gi, 'angry'],
  [/\blooks? like you're (happy|angry|sad)\b/gi, 'look $1'],
  [/\b(?:a |you )?bunch of (?:chickens|cowards|pansies)\b/gi, 'cowards'], [/\bchickens? like (that|him|you|them)\b/gi, 'coward like $1'], [/\byou(?:'re| are)? (?:a )?chickens?\b/gi, "you're a coward"], [/\bchicken(?:ed|ing)? out\b/gi, 'run away'],
  [/\b(?:gutless |little |big )?pans(?:y|ies)\b/gi, 'coward'], [/\bgutless\b/gi, 'cowardly'], [/\b(have|has|had|having|got) (?:the |enough )?(?:guts|balls|nerve)\b/gi, '$1 the courage'],
  [/\bmess(?:es|ed|ing)? with (my friends|my crew|my family)\b/gi, 'hurts $1'], [/\bmess with\b/gi, 'bother'], [/\bmesses with\b/gi, 'bothers'], [/\bmessed with\b/gi, 'bothered'], [/\bmessing with\b/gi, 'bothering'],
  [/\bhot-?headed\b/gi, 'quick to get angry'], [/\bhot-?head\b/gi, 'angry person'],
  [/\b(why|how|what|who|where) (?:in|on) (?:the world|earth|the hell|the heck)\b/gi, '$1'], [/\b(why|how|what|who|where) the (?:hell|heck|fuck|devil)\b/gi, '$1'],
  [/\bwhip(ped|ping)? (.{2,20}?) at\b/gi, 'throw$1 $2 at'], [/\blaugh(ed|s)? it off\b/gi, 'laugh$1'], [/\bpick(?:ing|ed)? on (me|you|him|her|us|them)\b/gi, 'bother $1'],
  [/\bact(ing|s)? cool\b/gi, 'act$1 strong'], [/\bpretty (good|bad|strong|big|hard|weak|dumb|cool|sure|far|much|well)\b/gi, 'very $1'],
  [/\bthrow(s|n|ing)? (you|him|me|us|them) off\b/gi, 'confuse $2'], [/\bgo(ing)? all out\b/gi, 'fight hard'], [/\btake my chances\b/gi, 'try'], [/\btaken my chances\b/gi, 'tried'],
  [/\bhold (?:up|on)\b(?=[!.,\s]*$|[!.]|,)/gi, 'wait'], [/\bhang(?:ing)? (?:out )?around\b/gi, 'stay near'], [/\bcut (?:it|that) out\b/gi, 'stop it'], [/\bknock it off\b/gi, 'stop it'], [/\bspit it out\b/gi, 'say it'],
  [/\b(?:little |damn |spoiled )*brats\b/gi, 'annoying kids'], [/\b(?:little |damn |spoiled )*brat\b/gi, 'annoying kid'], [/\bsave (this|that|the|my|our|your|him|her|me|us|them)\b/gi, 'rescue $1'],
  [/\bdo[- ]or[- ]die\b/gi, 'deciding'], [/\bso much as (touch|look|move|breathe|think)/gi, 'even $1'], [/\bjailer beasts?\b/gi, 'prison monsters'],
  [/\btough (guy|man|pirate|kid|one)\b/gi, 'strong $1'], [/\bafterall\b/gi, 'after all'], [/\bawhile\b/gi, 'a while'], [/\balot\b/gi, 'a lot'], [/\bdisgraceful\b/gi, 'shameful'],
  [/\bpurposely tease\b/gi, 'want to make fun of you'], [/\bteas(e|ing) (me|you|him|her|us|them)\b/gi, 'make fun of $2'], [/\bchallenge (us|me|him|you|them)\b/gi, 'fight $1'],
  [/\b(?:wild )?(?:baboon|ape|monkey)s?\b(?=\W*$)/gi, 'animal'], [/\bget(?:ting)? worked up\b/gi, 'get angry'], [/\bpiss(?:ed|es)? (you|me|him|her|us|them) off\b/gi, 'made $1 angry'], [/\bpissed(?: off)?\b/gi, 'angry'], [/\bscrew you\b/gi, 'go to hell'],
  [/\bcome up with\b/gi, 'think of'], [/\bstick(?:ing)? up for\b/gi, 'defend'], [/\b(?:don't|do not) have what it takes to\b/gi, 'are not strong enough to'], [/\bhave what it takes\b/gi, 'have the strength'], [/\bback (you|me|him|us|them|her) up\b/gi, 'help $1'], [/\bstay put\b/gi, 'stay here'], [/\bno matter what\b/gi, 'whatever happens'], [/\breward on (your|his|my|her|their) head\b/gi, 'reward for catching $1'], [/\bfor catching your\b/gi, 'for catching you'], [/\bfor catching his\b/gi, 'for catching him'], [/\bfor catching my\b/gi, 'for catching me'], [/\bgive me a break\b/gi, 'leave me alone'], [/\bno big deal\b/gi, 'not important'], [/\bbig deal\b/gi, 'problem'],
  [/\bpiece of cake\b/gi, 'very easy'], [/\bcatch(?:ing)? up\b/gi, 'reach'], [/\bbeat(?:ing)? (?:him|her|you|them|me) up\b/gi, 'hit'], [/\bkick(?:ing)? (?:his|her|your|their|my) (?:ass|butt)\b/gi, 'win'], [/\bget lost\b/gi, 'go away'], [/\bbuzz off\b/gi, 'go away'], [/\bwatch out\b/gi, 'be careful'], [/\bwatch your (?:mouth|tongue)\b/gi, 'be careful with your words'],
  [/\bbring me out to\b/gi, 'take me to'], [/\bbring out more\b/gi, 'bring more'], [/\bmake a run for it\b/gi, 'run away'], [/\bout of (?:your|his|her|their) mind\b/gi, 'crazy'], [/\bfreak(?:ing)? out\b/gi, 'panic'], [/\bin the first place\b/gi, 'from the start'],
  [/\b(million|thousand|hundred|billion|\d{3,}) (?:bell(?:y|ies)?|ber(?:i|ries|ry)|zeni|jewels?|ryo)\b/gi, '$1 coins'], [/\bis interesting, but he\b/gi, 'is fun, but he'],
  [/\b(you|the|that|this|those|these) (?:damned|damn|goddamn) (?=\w)/gi, '$1 '], [/\bbag of bones\b/gi, 'skeleton'], [/\b(your|my|his|the|this|that|those|these) (?:damn|goddamn|freaking|fucking|bloody)\b/gi, '$1'], [/\bc'mon\b/gi, 'come on'], [/\boh[,.]? come on\b/gi, 'come on'], [/\bgonna\b/gi, 'going to'], [/\bgotta\b/gi, 'have to'], [/\bwanna\b/gi, 'want to'], [/\blemme\b/gi, 'let me'], [/\bgimme\b/gi, 'give me'], [/\bkinda\b/gi, 'a little'], [/\bdunno\b/gi, "don't know"], [/\by'?all\b/gi, 'you all'], [/\bain't\b/gi, "isn't"], [/\boutta\b/gi, 'out of'],
  // Old-fashioned speech
  [/\b(?:thou|thee|ye)\b/gi, 'you'], [/\bthy\b/gi, 'your'], [/\bthine\b/gi, 'yours'], [/\bthou art\b/gi, 'you are'], [/\bshall\b/gi, 'will'], [/\bslay\b/gi, 'kill'], [/\blethargic simpletons?\b/gi, 'lazy fools'], [/\bsimpletons?\b/gi, 'fools'],
  // Half a sentence at the start of a bubble
  [/^can't (?=\w)/i, "You can't "], [/^don't (know|care|think|remember|believe) (?=what|who|how|why|where|if|it)/i, "I don't $1 "],
];
/** W... WHERE and PL... PLEASE: a word begun twice. */
const begun = (line) => line.replace(/\b([a-z]{1,4})\s?(?:\.{2,}|…|-{1,2})\s*(?=\1[a-z'])/gi, '');
export function plainer(line, dialect = true) {
  const out = PLAIN.reduce((text, [is, as]) => text.replace(is, as), begun(dialect ? line.replace(/\bpistol(s?)\b/gi, 'gun$1').replace(/\bstraw hat crew\b/gi, 'straw hat pirates').replace(/\bundergoe?s? (?:an )?awakening\b/gi, 'awakens').replace(/\b(\w+)[- ]type devil fruits?\b/gi, '$1 fruit of the devil').replace(/\bdevil fruits?\b/gi, 'fruit of the devil') : plainest(line))).replace(/\s+/g, ' ').trim();
  // The new words are in small letters: a line in capitals stays in capitals, so it is not left half and half.
  const small = (line.match(/[a-z]/g) || []).length;
  return small * 2 > (line.match(/[A-Z]/g) || []).length ? out : out.toUpperCase();
}
/** For translators other than the dialect one, which knows this line already. */
const plainest = (line) => line.replace(/\bnot a man\b/gi, 'not a real man').replace(/\blet me deal with (this|that|it|him|her|them)\b/gi, 'leave $1 to me').replace(/\b(this|that|it)(?:'s| is) none of your business\b/gi, '$1 does not concern you').replace(/\bnone of your business\b/gi, 'it does not concern you');

// Said so often, and so differently in each dialect, that they are better known than worked out.
const SAID = [
  [/^damn ?it$|^damn$|^dammit$|^damnit$/, 'العمى', 'يا نهار أسود'], [/^(you )?bastards?$|^you bastard$/, 'يا ابن الحرام', 'يا ابن الحرام'], [/^you idiot$|^idiot$|^you fool$|^fool$/, 'يا أهبل', 'يا غبي'], [/^you idiots$|^idiots$|^fools$/, 'يا هبلان', 'يا أغبية'], [/^you coward$|^coward$/, 'يا جبان', 'يا جبان'], [/^cowards$/, 'يا جبناء', 'يا جبنا'], [/^liar$|^you liar$/, 'يا كذاب', 'يا كداب'],
  [/^go to hell$/, 'روح على جهنم', 'روح في داهية'], [/^(this|that|it)('s| is) none of your business$|^none of your business$|^mind your own business$/, 'هذا مش شغلك', 'مالكش دعوة'], [/^shut up$/, 'اسكت', 'اخرس'], [/^shut it$/, 'سكر تمك', 'اقفل بقك'], [/^get out$/, 'اطلع برا', 'اطلع برة'], [/^go away$/, 'روح من هون', 'امشي من هنا'], [/^let me go$|^let go( of me)?$/, 'اتركني', 'سيبني'], [/^let (him|her) go$/, 'اتركه', 'سيبه'], [/^leave me alone$/, 'اتركني بحالي', 'سيبني في حالي'],
  [/^got it$|^understood$|^roger( that)?$/, 'فهمت', 'فهمت'], [/^no way$/, 'مستحيل', 'مستحيل'], [/^help( me)?$/, 'الحقوني', 'الحقوني'], [/^somebody( please)? help( me)?$/, 'حدا يساعدني', 'حد يساعدني'], [/^please$/, 'منشان الله', 'أرجوك'], [/^wait$|^wait up$/, 'استنى', 'استنى'], [/^wait a (minute|second|moment)$/, 'استنى شوي', 'استنى شوية'], [/^hurry( up)?$/, 'بسرعة', 'بسرعة'], [/^stop( it)?$/, 'وقف', 'كفاية'], [/^look$/, 'شوف', 'بص'], [/^listen$/, 'اسمع', 'اسمع'], [/^run$/, 'اهرب', 'اجري'], [/^run away$/, 'اهربوا', 'اهربوا'],
  [/^what$/, 'شو', 'إيه'], [/^why$/, 'ليش', 'ليه'], [/^really$|^for real$|^seriously$/, 'عن جد', 'بجد'], [/^what('s| is) (going on|happening)$/, 'شو عم بصير', 'فيه إيه'], [/^what('s| is) wrong$|^what('s| is) the matter$/, 'شو في', 'مالك'], [/^what the( hell| heck)?$/, 'شو هاد', 'إيه ده'], [/^who are you$/, 'مين إنت', 'إنت مين'], [/^are you (okay|ok|alright|all right)$/, 'إنت منيح', 'إنت كويس'], [/^i('m| am) (fine|okay|ok|alright|all right)$/, 'أنا منيح', 'أنا كويس'], [/^are you kidding( me)?$/, 'عم تمزح', 'إنت بتهزر'],
  [/^good riddance$/, 'الله لا يردك', 'في داهية'], [/^set sail$/, 'يلا نبحر', 'يلا نبحر'], [/^you're welcome$/, 'أهلا وسهلا', 'العفو'], [/^good morning$/, 'صباح الخير', 'صباح الخير'], [/^good night$/, 'تصبح على خير', 'تصبح على خير'], [/^be careful$|^careful$|^watch out$|^look out$/, 'انتبه', 'خلي بالك'], [/^it('s| is) nothing$/, 'ولا إشي', 'ولا حاجة'], [/^don't worry$/, 'ولا يهمك', 'ماتقلقش'], [/^who cares$/, 'مين مهتم', 'محدش مهتم'], [/^me too$/, 'وأنا كمان', 'وأنا كمان'], [/^get lost$/, 'انقلع', 'غور'],
  [/^cheers$|^(a |let's )?toast$|^a toast$/, 'نخبكم', 'في صحتكم'], [/^guns?$/, 'مسدس', 'مسدس'], [/^(you )?(little )?(annoying kid|brat)$/, 'يا ولد', 'يا واد'], [/^it's gone$/, 'راح', 'راح'], [/^so$/, 'يعني', 'يعني'], [/^hey$/, 'هيه', 'إيه'], [/^oi$|^ol$/, 'ولك', 'إنت'], [/^click$/, 'طق', 'تك'], [/^bang$|^a bang$/, 'طاخ', 'طاخ'], [/^gulp( gulp)?$/, 'غلغ', 'جلج'], [/^sniff$/, 'شهق', 'شهق'], [/^clink$/, 'رن', 'رن'], [/^wine$/, 'نبيد', 'نبيت'], [/^thank you$|^thanks$/, 'شكرا', 'شكرا'], [/^(i('m| am) )?sorry$/, 'آسف', 'آسف'], [/^excuse me$/, 'لو سمحت', 'لو سمحت'], [/^of course$/, 'أكيد', 'طبعا'], [/^okay$|^ok$|^alright$|^all right$/, 'طيب', 'ماشي'], [/^yes$/, 'أيوا', 'أيوه'], [/^yeah$|^yep$|^yea$|^yup$/, 'آه', 'أيوه'], [/^no$|^nope$/, 'لأ', 'لأ'], [/^let('s| us) go$/, 'يلا', 'يلا بينا'], [/^come on$|^c'mon$/, 'يلا', 'يلا'], [/^good job$|^well done$/, 'يعطيك العافية', 'برافو'], [/^i see$/, 'فهمت', 'فهمت'], [/^that('s| is) right$|^exactly$/, 'مزبوط', 'بالظبط'], [/^i don't know$/, 'ما بعرف', 'معرفش'], [/^i don't understand$/, 'مش فاهم', 'مش فاهم'], [/^do you understand$|^understand$|^got it\?$/, 'فاهم', 'فاهم'],
];
/** A short line everybody says, in the dialect's own words, or ''. */
export function known(line, letter) {
  const low = line.toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const found = low && SAID.find(([is]) => is.test(low));
  return found ? (letter === 'E' ? found[2] : found[1]) : stock(line, letter);
}

// The same for the other languages, where a small model says a short line differently every time.
const CODES = ['es', 'fr', 'pt', 'de', 'ja', 'ko', 'zh'];
const SET = [
  [/^(?:damn it|damn|dammit|damnit)$/, 'Maldita sea', 'Bon sang', 'Droga', 'Verdammt', 'くそっ', '젠장', '可恶'],
  [/^(?:shut up)$/, 'Cállate', 'Tais-toi', 'Cala a boca', 'Halt die Klappe', 'うるさい', '닥쳐', '闭嘴'],
  [/^(?:cheers|(?:a )?toast)$/, 'Salud', 'Santé', 'Saúde', 'Prost', '乾杯', '건배', '干杯'],
  [/^(?:help( me)?)$/, 'Ayuda', 'À l’aide', 'Socorro', 'Hilfe', '助けて', '도와줘', '救命'],
  [/^(?:please)$/, 'Por favor', 'S’il te plaît', 'Por favor', 'Bitte', 'お願い', '제발', '求你了'],
  [/^(?:go to hell)$/, 'Vete al infierno', 'Va au diable', 'Vá pro inferno', 'Fahr zur Hölle', 'くたばれ', '지옥에나 가', '去死吧'],
  [/^(?:stop( it)?)$/, 'Basta', 'Arrête', 'Para', 'Hör auf', 'やめろ', '그만해', '住手'],
  [/^(?:wait)$/, 'Espera', 'Attends', 'Espera', 'Warte', '待て', '기다려', '等等'],
  [/^(?:wait a (minute|second|moment)|hold on|hold up)$/, 'Espera un momento', 'Attends une minute', 'Espera um pouco', 'Warte mal', 'ちょっと待て', '잠깐만', '等一下'],
  [/^(?:what)$/, 'Qué', 'Quoi', 'O quê', 'Was', '何', '뭐', '什么'],
  [/^(?:why)$/, 'Por qué', 'Pourquoi', 'Por quê', 'Warum', 'なんで', '왜', '为什么'],
  [/^(?:really|for real|seriously)$/, 'En serio', 'Vraiment', 'Sério', 'Wirklich', '本当か', '정말', '真的吗'],
  [/^(?:hurry( up)?)$/, 'Date prisa', 'Dépêche-toi', 'Anda logo', 'Beeil dich', '急げ', '서둘러', '快点'],
  [/^(?:let('s| us) go)$/, 'Vamos', 'Allons-y', 'Vamos', 'Los geht’s', '行くぞ', '가자', '走吧'],
  [/^(?:come on)$/, 'Vamos', 'Allez', 'Vamos', 'Komm schon', 'さあ', '어서', '快来'],
  [/^(?:understood|got it|roger)$/, 'Entendido', 'Compris', 'Entendido', 'Verstanden', 'わかった', '알았어', '明白'],
  [/^(?:i'm sorry|sorry)$/, 'Lo siento', 'Désolé', 'Desculpa', 'Tut mir leid', 'ごめん', '미안해', '对不起'],
  [/^(?:excuse me)$/, 'Disculpa', 'Excusez-moi', 'Com licença', 'Entschuldigung', 'すみません', '실례합니다', '不好意思'],
  [/^(?:thank you|thanks)$/, 'Gracias', 'Merci', 'Obrigado', 'Danke', 'ありがとう', '고마워', '谢谢'],
  [/^(?:no way)$/, 'Ni hablar', 'Pas question', 'De jeito nenhum', 'Auf keinen Fall', 'まさか', '말도 안 돼', '不可能'],
  [/^(?:you bastard|bastard)$/, 'Maldito', 'Enfoiré', 'Desgraçado', 'Du Mistkerl', 'この野郎', '이 자식', '混蛋'],
  [/^(?:you idiot|idiot|you fool|fool)$/, 'Idiota', 'Idiot', 'Idiota', 'Du Idiot', 'バカ', '바보야', '笨蛋'],
  [/^(?:coward|you coward)$/, 'Cobarde', 'Lâche', 'Covarde', 'Feigling', '臆病者', '겁쟁이', '胆小鬼'],
  [/^(?:annoying kid|brat|you brat)$/, 'Mocoso', 'Sale gosse', 'Pirralho', 'Du Göre', 'ガキめ', '꼬맹이', '臭小子'],
  [/^(?:get out)$/, 'Fuera', 'Dehors', 'Fora', 'Raus', '出ていけ', '나가', '出去'],
  [/^(?:go away|get lost)$/, 'Lárgate', 'Va-t’en', 'Some daqui', 'Verschwinde', '消えろ', '꺼져', '滚开'],
  [/^(?:let (him|her) go)$/, 'Suéltalo', 'Lâche-le', 'Solta ele', 'Lass ihn los', '放せ', '놔줘', '放开他'],
  [/^(?:of course)$/, 'Por supuesto', 'Bien sûr', 'Claro', 'Natürlich', 'もちろん', '물론이지', '当然'],
  [/^(?:chief|boss)$/, 'Jefe', 'Chef', 'Chefe', 'Boss', '親分', '두목', '老大'],
  [/^(?:captain)$/, 'Capitán', 'Capitaine', 'Capitão', 'Käpt’n', '船長', '선장', '船长'],
  [/^(?:look)$/, 'Mira', 'Regarde', 'Olha', 'Schau', '見ろ', '봐', '看'],
  [/^(?:yes)$/, 'Sí', 'Oui', 'Sim', 'Ja', 'はい', '그래', '是'],
  [/^(?:no|nope)$/, 'No', 'Non', 'Não', 'Nein', 'いや', '아니', '不'],
  [/^(?:do you understand|understand)$/, 'Entiendes', 'Tu comprends', 'Você entendeu', 'Verstehst du', 'わかったか', '알겠어', '明白吗'],
];
/** A short line everybody says, in one of the other languages, or ''. */
export function setPhrase(line, language) {
  const at = CODES.indexOf(language);
  const low = line.toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const said = stock(line, language) || (at >= 0 && low && SET.find(([is]) => is.test(low))?.[at + 1]);
  if (!said) return '';
  const wide = language === 'ja' || language === 'zh';
  let end = (line.match(/[!?]+\W*$/)?.[0].replace(/[^!?]/g, '') || (/\.{2,}\W*$/.test(line) ? '…' : ''));
  if (wide) end = end.replaceAll('!', '！').replaceAll('?', '？');
  if (language === 'ar') end = end.replaceAll('?', '؟');
  return said + (language === 'fr' && /^[!?]/.test(end) ? ' ' : '') + end;
}

const ONES = ['', 'واحد', '[اإ]?تن|ثن|طن', '[تث]لا?[تث]', '[أا]رب', 'خمس', 'ست', 'سبع', '[تث]م[اا]?ن', 'تسع'];
const TENS = ['', 'عشر|عشا', 'عشرين', '[تث]لا[تث]ين', '[أا]ربعين', 'خمسين', 'ستين', 'سبعين', '[تث]مانين', 'تسعين'];
/** Whether an Arabic line still has the numbers of the English one. 56 must not become 66. */
export function countsRight(english, arabic) {
  for (const [, digits] of english.matchAll(/(?<![\d.,])(\d{1,2})(?![\d.,]*\d)/g)) {
    const n = Number(digits);
    if (arabic.includes(digits) || arabic.includes([...digits].map((d) => '٠١٢٣٤٥٦٧٨٩'[d]).join('')) || n < 3) continue;
    const [ten, one] = [Math.floor(n / 10), n % 10];
    if (n < 11 ? !new RegExp(n === 10 ? 'عشر' : ONES[n]).test(arabic) : (ten > 1 && !new RegExp(TENS[ten]).test(arabic)) || (one && !new RegExp(ONES[one]).test(ten > 1 ? arabic.replace(new RegExp(TENS[ten]), '') : arabic))) return false;
  }
  return true;
}
