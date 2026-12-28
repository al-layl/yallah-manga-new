// The commonest words, where the dictionary's first entry is not the one that is meant on a page:
// French “est” is “is” long before it is “east”. Each is [the word to learn, what it means].
const M = {
  es: {
    es: ['ser', 'is (from ser, to be)'], sea: ['ser', 'be; is (from ser, to be)'], he: ['haber', 'have (he comido: I have eaten)'], vuelto: ['volver', 'returned; become; again (from volver)'],
    otra: ['otro', 'another, other; again (otra vez)'], otro: ['otro', 'another, other; again (otro día)'], detente: ['detener', 'stop! (from detenerse)'], goma: ['goma', 'rubber; eraser; glue'],
    vez: ['vez', 'time, occasion (una vez: once)'], veces: ['vez', 'times (a veces: sometimes)'], fuera: ['fuera', 'out, outside, away; were (from ser or ir)'], puede: ['poder', 'can, may (from poder)'], solo: ['solo', 'only, just; alone'],
    chico: ['chico', 'boy, guy'], voy: ['ir', 'I go; I’m going to (from ir)'], va: ['ir', 'goes; is going to (from ir)'], vamos: ['ir', 'let’s go!, come on!; we go (from ir)'], san: ['san', 'Saint'], favor: ['favor', 'favor (por favor: please)'],
    fue: ['ser', 'was (from ser); went (from ir)'], verdad: ['verdad', 'truth (¿verdad?: right?)'], miedo: ['miedo', 'fear (tener miedo: to be afraid)'], acuerdo: ['acuerdo', 'agreement (de acuerdo: agreed, OK)'], disculpa: ['disculpar', 'sorry, excuse me'],
  },
  fr: {
    est: ['être', 'is (from être, to be)'], as: ['avoir', 'have (from avoir)'], a: ['avoir', 'has (from avoir)'], va: ['aller', 'goes; is going to (from aller)'], vas: ['aller', 'go; are going to (from aller)'], pas: ['pas', 'not (ne … pas)'], plus: ['plus', 'more; no longer (ne … plus)'],
    insulte: ['insulter', 'insults (from insulter)'], devant: ['devant', 'in front of, ahead'], 'été': ['être', 'been (from être); summer'], juste: ['juste', 'just, only; fair, right'], personne: ['personne', 'nobody (ne … personne); person'], ecoute: ['écouter', 'listen! (from écouter)'], 'écoute': ['écouter', 'listen! (from écouter)'],
    parce: ['parce que', 'because (parce que)'], place: ['place', 'place, room; square'], riposter: ['riposter', 'to fight back; to answer back'], suis: ['être', 'am (from être, to be)'], des: ['des', 'some; of the'], air: ['air', 'air; look (avoir l’air: to look, to seem)'],
    accord: ['accord', 'agreement (d’accord: OK, agreed)'], plaît: ['plaire', 'pleases (s’il te plaît: please)'], quelle: ['quel', 'which, what'], ose: ['oser', 'dares (from oser)'], faire: ['faire', 'to do, to make'], toujours: ['toujours', 'always; still'], juger: ['juger', 'to judge'],
    aide: ['aider', 'help!; helps (from aider)'], cet: ['ce', 'this, that'], tombe: ['tomber', 'falls (from tomber)'],
  },
  pt: {
    'é': ['ser', 'is (from ser, to be)'], dele: ['dele', 'his, of him'], deles: ['dele', 'their, of them'], dela: ['dela', 'her, hers, of her'], delas: ['dela', 'their, of them'], seja: ['ser', 'be (from ser, to be)'], for: ['ser', 'is, be (from ser or ir)'], foi: ['ser', 'was (from ser); went (from ir)'],
    monte: ['monte', 'pile, lot (um monte de: lots of); hill'], seu: ['seu', 'your; his, her, its, their'], seus: ['seu', 'your; his, her, its, their'], sua: ['seu', 'your; his, her, its, their'], suas: ['seu', 'your; his, her, its, their'], 'máxima': ['máximo', 'maximum, highest, top'], 'máximo': ['máximo', 'maximum, highest, top'],
    os: ['o', 'the; them'], as: ['a', 'the; them'], a: ['a', 'the; to; her, it'], o: ['o', 'the; him, it'], pro: ['pro', 'for the, to the (para o)'], pra: ['para', 'for, to (para)'], espera: ['esperar', 'wait!; waits (from esperar)'], 'está': ['estar', 'is (right now, from estar)'], 'licença': ['licença', 'permission (com licença: excuse me)'],
    vou: ['ir', 'I go; I’m going to (from ir)'], vai: ['ir', 'goes; is going to (from ir)'], legal: ['legal', 'cool, nice; legal'], fora: ['fora', 'out, outside, away'], deve: ['dever', 'must, should (from dever)'], com: ['com', 'with'], raiva: ['raiva', 'anger (com raiva: angry)'], serve: ['servir', 'is good for; serves (from servir)'],
  },
  // English for people learning it. Dictionaries put “me” under the state of Maine.
  en: {
    "i": ["I", "the person who is speaking"], "me": ["me", "the person who is speaking (after a verb: help me)"], "my": ["my", "belonging to me"],
    "mine": ["mine", "the one that belongs to me; a hole dug to get coal or gold"], "myself": ["myself", "me, and nobody else; me again (I hurt myself)"], "you": ["you", "the person you are talking to"],
    "your": ["your", "belonging to you"], "yours": ["yours", "the one that belongs to you"], "yourself": ["yourself", "you, and nobody else"],
    "he": ["he", "a man or boy already talked about"], "him": ["him", "a man or boy already talked about (after a verb: I saw him)"], "his": ["his", "belonging to him"],
    "himself": ["himself", "him, and nobody else"], "she": ["she", "a woman or girl already talked about"], "her": ["her", "a woman or girl already talked about; belonging to her"],
    "hers": ["hers", "the one that belongs to her"], "it": ["it", "a thing already talked about"], "its": ["its", "belonging to it"],
    "we": ["we", "the speaker and others together"], "us": ["us", "the speaker and others (after a verb: help us)"], "our": ["our", "belonging to us"],
    "ours": ["ours", "the one that belongs to us"], "they": ["they", "people or things already talked about"], "them": ["them", "people or things already talked about (after a verb: I know them)"],
    "their": ["their", "belonging to them"], "who": ["who", "which person?; the person that"], "whom": ["whom", "which person? (formal)"],
    "whose": ["whose", "belonging to which person?"], "what": ["what", "which thing?; the thing that"], "which": ["which", "what one?; the one that"],
    "when": ["when", "at what time?; at the time that"], "where": ["where", "in what place?; in the place that"], "why": ["why", "for what reason?"],
    "how": ["how", "in what way?"], "the": ["the", "this one, the one we both know about"], "a": ["a", "one, any one"],
    "an": ["an", "one, any one (before a vowel sound)"], "this": ["this", "the one here"], "that": ["that", "the one there; joins two parts of a sentence (I know that…)"],
    "these": ["these", "the ones here"], "those": ["those", "the ones there"], "and": ["and", "joins two things: also, plus"],
    "or": ["or", "joins two choices: this one, or that one"], "but": ["but", "however; except"], "if": ["if", "in the case that"],
    "because": ["because", "for the reason that"], "so": ["so", "for that reason; very (so big)"], "as": ["as", "in the same way; while; in the role of"],
    "than": ["than", "used to compare: bigger than"], "to": ["to", "towards; also before a verb (to go)"], "of": ["of", "belonging to; made from; about"],
    "in": ["in", "inside; during"], "on": ["on", "touching the top of; about; working (the light is on)"], "at": ["at", "in a place or at a time (at home, at six)"],
    "by": ["by", "next to; done by somebody; not later than"], "for": ["for", "meant to help or be given to; because of; during"], "from": ["from", "starting at; sent or made by"],
    "with": ["with", "together with; using"], "without": ["without", "not having"], "into": ["into", "to the inside of"],
    "onto": ["onto", "to the top of"], "about": ["about", "on the subject of; nearly"], "off": ["off", "away from; not working"],
    "out": ["out", "not inside; away"], "up": ["up", "to a higher place"], "down": ["down", "to a lower place"],
    "over": ["over", "above; finished; more than"], "be": ["be", "to exist; to have a quality (I am tired)"], "do": ["do", "to act, to make happen; also helps to ask and to say no (do you…? I don’t)"],
    "have": ["have", "to own, to hold; also shows something is finished (I have eaten)"], "can": ["can", "to be able to; to be allowed to"], "could": ["could", "was able to; maybe will; a polite “can”"],
    "will": ["will", "is going to (the future)"], "would": ["would", "used for something imagined, or a polite request"], "should": ["should", "it is a good idea to; is expected to"],
    "must": ["must", "has to; is surely"], "may": ["may", "is allowed to; will perhaps"], "might": ["might", "will perhaps; great strength"],
    "shall": ["shall", "will (formal); used to offer (shall we go?)"], "not": ["not", "makes a sentence mean the opposite"], "no": ["no", "not any; the opposite of yes"],
    "yes": ["yes", "the word you say to agree"], "nope": ["nope", "no (informal)"], "yeah": ["yeah", "yes (informal)"],
    "ya": ["ya", "you; yes (informal)"], "yo": ["yo", "hey, hello (informal)"], "hey": ["hey", "a word to get somebody’s attention"],
    "oh": ["oh", "a sound of surprise or understanding"], "ah": ["ah", "a sound of understanding or pleasure"], "huh": ["huh", "a sound of surprise, or to ask somebody to repeat"],
    "hmph": ["hmph", "a sound of being annoyed or not caring"], "ugh": ["ugh", "a sound of disgust or pain"], "ha": ["ha", "a laugh"],
    "gonna": ["gonna", "going to (informal)"], "wanna": ["wanna", "want to (informal)"], "gotta": ["gotta", "have to, must (informal)"],
    "thats": ["thats", "that is (spelled without its mark)"], "alot": ["alot", "a lot, very much (spelled as one word)"], "afterall": ["afterall", "after all, in the end (usually two words)"],
    "c'mon": ["c'mon", "come on, hurry up; I don’t believe it (informal)"], "let": ["let", "to allow; let’s: a way to suggest doing something together"], "let's": ["let's", "let us: a way to suggest doing something together"],
    "go": ["go", "to move or travel; to leave"], "get": ["get", "to receive; to become; to fetch"], "make": ["make", "to create; to cause"],
    "take": ["take", "to pick up and carry; to accept; to need (time)"], "thing": ["thing", "an object, an idea or something that happens"], "pirate": ["pirate", "a robber at sea"],
    "sake": ["sake", "for the sake of: to help, or because of; also Japanese rice wine"], "someone": ["someone", "a person, not known which"], "somebody": ["somebody", "a person, not known which"],
    "anyone": ["anyone", "any person"], "anybody": ["anybody", "any person"], "everyone": ["everyone", "all people"],
    "everybody": ["everybody", "all people"], "nobody": ["nobody", "no person"], "something": ["something", "a thing, not known which"],
    "anything": ["anything", "any thing at all"], "everything": ["everything", "all things"], "nothing": ["nothing", "not one thing"],
    "other": ["other", "not this one; the second of two"], "right": ["right", "correct; the side opposite to left"], "well": ["well", "in a good way; healthy; also said before starting to speak"],
    "kid": ["kid", "a child (informal)"], "brat": ["brat", "a badly behaved child"], "damn": ["damn", "a mild swear word for anger or surprise"],
    "damnit": ["damnit", "a mild swear word for anger"], "please": ["please", "a polite word when asking; to make happy"], "life": ["life", "being alive; the time from birth to death"],
    "act": ["act", "to do something; to behave; to perform"], "captain": ["captain", "the leader of a ship or a team"], "bastard": ["bastard", "a rude word for a person you hate"],
    "chicken": ["chicken", "a farm bird and its meat; a coward (informal)"], "pansy": ["pansy", "a small flower; a rude old word for a weak man"], "guts": ["guts", "courage (informal); the inside of the belly"],
    "fish": ["fish", "an animal that lives in water; to catch fish"], "shut": ["shut", "to close"], "idiot": ["idiot", "a very stupid person"],
    "hotheaded": ["hotheaded", "quick to get angry"], "there": ["there", "in that place; also shows something exists (there is…)"], "pay": ["pay", "to give money for something"],
    "form": ["form", "a shape; a kind; a paper to fill in"], "while": ["while", "during the time that; a length of time"],
  },
  de: {
    will: ['wollen', 'want, wants (from wollen)'], willst: ['wollen', 'want (from wollen)'], wollte: ['wollen', 'wanted (from wollen)'], wollten: ['wollen', 'wanted (from wollen)'], hast: ['haben', 'have (from haben)'], hat: ['haben', 'has (from haben)'], habe: ['haben', 'have (from haben)'], haben: ['haben', 'to have'], habt: ['haben', 'have (from haben)'],
    siehst: ['sehen', 'see; look (from sehen)'], sieht: ['sehen', 'sees; looks (from sehen)'], sah: ['sehen', 'saw; looked (from sehen)'], 'könnte': ['können', 'could, might (from können)'], 'hör': ['hören', 'listen! (from hören; hör auf: stop it)'], die: ['die', 'the; who, which'], das: ['das', 'the; that, this; which'], der: ['der', 'the; who, which'], den: ['der', 'the; whom'],
    sie: ['sie', 'she; they; her, them (Sie: you, formal)'], mal: ['mal', 'just, for once (softens what is said); times'], mag: ['mögen', 'like, likes; may (from mögen)'], 'möchte': ['mögen', 'would like (from mögen)'], klappe: ['Klappe', 'flap; mouth (Halt die Klappe!: Shut up!)'], halt: ['halten', 'hold!, stop!; just, simply'],
    jungen: ['Junge', 'boy, boys'], selbst: ['selbst', 'oneself; even'], 'nächste': ['nächste', 'next'], stimmt: ['stimmen', 'that’s right (from stimmen, to be right)'], schuld: ['Schuld', 'fault, blame; debt'], sei: ['sein', 'be; is said to be (from sein)'], liegt: ['liegen', 'lies; is because of (from liegen)'], werden: ['werden', 'will; to become; are being'], wird: ['werden', 'will; becomes; is being (from werden)'], werde: ['werden', 'will; become (from werden)'],
    essen: ['essen', 'to eat; food (das Essen)'], sich: ['sich', 'himself, herself, itself, themselves'], ordnung: ['Ordnung', 'order (in Ordnung: all right)'], so: ['so', 'so, like this'],
  },
};
// “wagen” is to dare and “Wagen” is a car, so some count only when they are written small.
const SMALL = { de: { wagen: ['wagen', 'to dare'], schaut: ['schauen', 'look! (from schauen)'], narren: ['Narr', 'fools'] } };
const FRONT = { fr: /^(?:qu|jusqu|lorsqu|puisqu|[cdjlmnst])['’]/i };

/** { word, meaning } for a common word, or null. */
export function firstMeaning(lang, piece) {
  const bare = FRONT[lang] ? piece.replace(FRONT[lang], '') : piece;
  const low = bare.toLowerCase();
  const own = (table) => (table && Object.hasOwn(table, low) ? table[low] : null);
  let found = (bare === low && own(SMALL[lang])) || own(M[lang]);
  // “I’ll” and “they’ve” are explained by the word in front; the parts below show the rest.
  if (!found && lang === 'en') { const front = low.replace(/['’](?:s|ll|re|ve|m|d)$/, '').replace(/n['’]t$/, ''); const whole = { ca: 'can', wo: 'will', sha: 'shall' }[front] || front; if (whole !== low && Object.hasOwn(M.en, whole)) found = M.en[whole]; }
  return found && { word: found[0], meaning: found[1] };
}
