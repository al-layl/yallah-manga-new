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
  const found = (bare === low && own(SMALL[lang])) || own(M[lang]);
  return found && { word: found[0], meaning: found[1] };
}
