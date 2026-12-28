// What English sayings mean, in plain words. The ones on a page go along with it, so that the model on the phone
// says what is meant. Only sayings that a translator is likely to take word for word are worth a place here.
const SAYINGS = [
  [/\bhold (?:it|that|this) against (me|him|her|us|them)\b/i, "don't stay angry at $1 for it"], [/\bget off my back\b/i, 'stop bothering me'], [/\bget off my case\b/i, 'stop criticising me'],
  [/\bspaced? out\b/i, 'was not paying attention'], [/\bgive (?:me|it) a (?:break|rest)\b/i, 'stop it, that is enough or hard to believe'], [/\bcut (?:me|him|her) some slack\b/i, 'do not be so hard'],
  [/\bout cold\b/i, 'unconscious'], [/\b(?:is|are|'re|'m|am|be) toast\b/i, 'in terrible trouble'], [/\b(?:done for|screwed)\b/i, 'finished, no way out'], [/\bin hot water\b/i, 'in trouble'],
  [/\bpiece of cake\b/i, 'very easy'], [/\bno sweat\b/i, 'no problem at all'], [/\bbreak a leg\b/i, 'good luck'], [/\bpull(?:ing)? my leg\b/i, 'joking with me'], [/\bbeats me\b/i, 'I have no idea'],
  [/\bgo(?:ing)? (?:all[- ]out|full throttle)\b/i, 'with full strength'], [/\bgive (?:it|this) (?:my|your|our) all\b/i, 'do the very best possible'], [/\bhang in there\b/i, 'hold on, do not give up'],
  [/\b(?:got|have|has) (?:your|my|his|her) back\b/i, 'protects and supports'], [/\bon (?:me|the house)\b(?=[.!]|$)/i, 'free, somebody else pays'], [/\bowe (?:me|you) (?:one|big time)\b/i, 'owes a favour'],
  [/\b(?:the )?wrong idea\b/i, 'misunderstanding'], [/\bfull of (?:it|yourself|himself|herself)\b/i, 'arrogant or lying'], [/\blose (?:my|your|his|her) (?:cool|temper|it)\b/i, 'get very angry'],
  [/\bchicken(?:ed|ing)? out\b/i, 'too scared to do it'], [/\bget cold feet\b/i, 'become too scared to do it'], [/\bspill the beans\b/i, 'tell the secret'], [/\bcat got your tongue\b/i, 'why do you not say anything?'],
  [/\bspeak of the devil\b/i, 'the person we were talking about has just come'], [/\blong time no see\b/i, 'we have not met for a long time'], [/\bnot half bad\b/i, 'quite good'], [/\bout of (?:my|your|his|her) league\b/i, 'too good for'],
  [/\bput up with\b/i, 'accept something annoying'], [/\bfed up with\b/i, 'cannot stand any more'], [/\bmake(?:s|ing)? (?:a )?fun of\b/i, 'laugh at in a mean way'], [/\bmess(?:ing)? with (?:me|us|him|her|you|them)\b/i, 'provoke or trick'],
  [/\bbring it on\b/i, 'come and fight me'], [/\bpiece of me\b/i, 'do you want a fight?'], [/\bcoming (?:to|at) you\b/i, 'it is what you deserve, or about to hit you'], [/\bserves? (?:you|him|her|them) right\b/i, 'deserved it'],
  [/\bgot (?:some|a lot of) nerve\b/i, 'how dare you'], [/\bdeath wish\b/i, 'do you want to die?'], [/\bover my dead body\b/i, 'I will never allow it'], [/\bsaved? (?:my|your|his|her) (?:skin|bacon|neck)\b/i, 'saved from danger'],
  [/\bin over (?:my|your|his|her|our) head\b/i, 'it is too difficult or dangerous'], [/\bbite off more than\b/i, 'try something too hard'], [/\bcall it (?:a day|quits)\b/i, 'stop here for now'], [/\bhit the (?:road|hay|sack)\b/i, 'leave, or go to bed'],
  [/\bworked up\b/i, 'upset'], [/\bfreak(?:ed|ing)? out\b/i, 'panic'], [/\bkeep (?:it )?down\b/i, 'be quiet'], [/\bkeep your (?:shirt|pants) on\b/i, 'be patient'], [/\bhold your horses\b/i, 'wait, slow down'], [/\bcut to the chase\b/i, 'say what matters'],
  [/\bsleep on it\b/i, 'decide tomorrow'], [/\brun(?:s|ning)? in the family\b/i, 'the whole family is like that'], [/\bthe last straw\b/i, 'now it is too much'], [/\bturned? on (?:me|him|her|us|them|his|my|your)\b/i, 'betrayed and attacked'],
  [/\b(?:take|took|taken) (?:my|his|her|your|our) chances\b/i, 'risk it'], [/\bfor (?:\w+'s|my|your|his|her|their) sake\b/i, 'to help that person'], [/\bgive (?:me|us) the creeps\b/i, 'frightening and strange'], [/\bpain in the (?:neck|ass|butt)\b/i, 'very annoying'],
  [/\bcoming? to (?:my|your|his|her|our) rescue\b|\bcame to (?:my|your|his|her|our) rescue\b/i, 'helped when it was needed'], [/\bgo(?:ing|es)? that far\b/i, 'do something so extreme'], [/\bcap(?=\s*(?:[,!.?]|$))/i, 'captain'],
  [/\bbullied\b/i, 'other people were cruel to the one who says it'], [/\bbeat (?:me|him|her|you) up\b/i, 'hit again and again'],
  [/\blifesaver\b/i, 'you helped me a lot'], [/\bpretty please\b/i, 'begging in a cute way'], [/\bdig in\b/i, 'start eating'], [/\bhead over heels\b/i, 'very much in love'], [/\bcrush on\b/i, 'secretly in love with'], [/\bdump(?:ed|ing) (?:me|him|her|you)\b/i, 'ended the relationship'],
  [/\bain't\b/i, 'is not, said in a rough way'], [/\bonce in a blue moon\b/i, 'almost never'], [/\bunder the weather\b/i, 'a little ill'], [/\bup to (?:no good|something)\b/i, 'secretly planning something bad'], [/\bsold? (?:me|us|you) out\b/i, 'betrayed for gain'],
];
/** The sayings in a line, as { said, means }. */
export const sayingsIn = (line) => SAYINGS.map(([is, means]) => { const m = line.match(is); return m && { said: m[0], means: means.replace('$1', m[1] || 'me') }; }).filter(Boolean).slice(0, 2);
