// Lines that comics say all the time and that mean something else than their words. A translator takes “that was close”
// for a distance and “he's out cold” for the weather. Each is given here the way people say it in that language.
// Order: es, fr, pt, de, ja, ko, zh, standard Arabic, Levantine, Egyptian. '' leaves it to the translator.
const CODES = ['es', 'fr', 'pt', 'de', 'ja', 'ko', 'zh', 'ar', 'P', 'E'];
const LINES = [
  [/^not now,? (cap|captain)$/, 'Ahora no, capitán', 'Pas maintenant, capitaine', 'Agora não, capitão', 'Jetzt nicht, Käpt’n', '今はダメだ、船長', '지금은 안 돼요, 선장님', '现在不行，船长', 'ليس الآن يا قبطان', 'مش هلأ يا كابتن', 'مش دلوقتي يا كابتن'],
  [/^(that|this) was (a )?close( one| call)?$|^close one$/, 'Por poco', 'C’était moins une', 'Foi por pouco', 'Das war knapp', '危なかった', '큰일 날 뻔했네', '好险', 'كان ذلك وشيكًا', 'كنا رح نروح فيها', 'كنا هنروح فيها'],
  [/^(he's|he is) out cold$/, 'Está inconsciente', 'Il est dans les pommes', 'Ele apagou', 'Er ist völlig weggetreten', '完全に気絶してる', '완전히 기절했어', '他昏过去了', 'لقد فقد الوعي', 'غميان على الآخر', 'ده مغمى عليه'],
  [/^leave (it|this) to me$/, 'Déjamelo a mí', 'Laisse-moi faire', 'Deixa comigo', 'Überlass das mir', '任せろ', '나한테 맡겨', '交给我吧', 'اترك الأمر لي', 'خليها علي', 'سيبها عليا'],
  [/^don't make me laugh$/, 'No me hagas reír', 'Laisse-moi rire', 'Não me faça rir', 'Dass ich nicht lache', '笑わせるな', '웃기지 마', '别逗我笑了', 'لا تضحكني', 'لا تضحكني', 'ماتضحكنيش'],
  [/^who (the hell )?do you think you are$/, 'Quién te crees que eres', 'Tu te prends pour qui', 'Quem você pensa que é', 'Für wen hältst du dich', '何様のつもりだ', '네가 뭔데', '你以为你是谁', 'من تظن نفسك', 'مين مفكر حالك', 'إنت فاكر نفسك مين'],
  [/^i can't take (it|this) (any ?more|any longer)$/, 'Ya no aguanto más', 'Je n’en peux plus', 'Eu não aguento mais', 'Ich halte das nicht mehr aus', 'もう耐えられない', '더는 못 참겠어', '我受不了了', 'لم أعد أحتمل', 'ما عاد فيي أتحمل', 'مش قادر أستحمل أكتر من كده'],
  [/^(you've|you have) got to be (kidding|joking)( me)?$|^you gotta be (kidding|joking)( me)?$|^you must be (kidding|joking)( me)?$/, 'Tienes que estar de broma', 'Tu te moques de moi', 'Só pode ser brincadeira', 'Das ist doch ein Witz', '冗談だろ', '농담이지', '开什么玩笑', 'لا بد أنك تمزح', 'أكيد عم تمزح', 'أكيد بتهزر'],
  [/^(you're|you are) kidding( me)?$/, 'Estás de broma', 'Tu plaisantes', 'Você está brincando', 'Du machst Witze', '冗談だろ', '농담이지', '开玩笑吧', 'أنت تمزح', 'عم تمزح', 'بتهزر'],
  [/^long time no see$/, 'Cuánto tiempo sin verte', 'Ça fait un bail', 'Há quanto tempo', 'Lange nicht gesehen', '久しぶりだな', '오랜만이야', '好久不见', 'لم أرك منذ زمن طويل', 'من زمان ما شفتك', 'من زمان ماشفتكش'],
  [/^long time no see,? old man$/, 'Cuánto tiempo, viejo', 'Ça fait un bail, mon vieux', 'Há quanto tempo, velho', 'Lange nicht gesehen, Alter', '久しぶりだな、じいさん', '오랜만이야, 영감', '好久不见，老头', 'لم أرك منذ زمن أيها العجوز', 'من زمان ما شفتك يا ختيار', 'من زمان ماشفتكش يا عجوز'],
  [/^what's the big idea$/, 'Pero qué te pasa', 'C’est quoi ce cirque', 'Qual é a sua', 'Was soll das', '何のつもりだ', '이게 무슨 짓이야', '你什么意思', 'ما الذي تفعله', 'شو قصتك', 'إيه اللي بتعمله ده'],
  [/^(i guess |i suppose |well,? )?it can't be helped$/, 'Qué se le va a hacer', 'On n’y peut rien', 'Fazer o quê', 'Da kann man nichts machen', '仕方ないな', '어쩔 수 없지', '没办法', 'لا حيلة لنا في ذلك', 'ما باليد حيلة', 'مفيش باليد حيلة'],
  [/^(oh,? )?(there's|there is|we have|i have) no (other )?choice$/, 'No hay más remedio', 'On n’a pas le choix', 'Não tem jeito', 'Uns bleibt keine Wahl', '仕方ない', '어쩔 수 없어', '没有别的办法了', 'لا خيار آخر', 'ما في خيار تاني', 'مفيش حل تاني'],
  [/^what a pain( in the (ass|butt|neck))?$/, 'Qué fastidio', 'Quelle plaie', 'Que saco', 'Wie nervig', '面倒くさいな', '귀찮게', '真麻烦', 'يا له من إزعاج', 'شو هالغلبة', 'إيه القرف ده'],
  [/^(now )?that's what i'm talking about$/, 'Así se hace', 'Voilà, c’est ça', 'É disso que eu tô falando', 'Genau das meine ich', 'そうこなくっちゃ', '바로 그거야', '这才对嘛', 'هذا هو الكلام', 'هيك الحكي', 'هو ده الكلام'],
  [/^(get )?(out of|outta) (my|the) way$/, 'Quítate de en medio', 'Dégage de là', 'Sai da frente', 'Aus dem Weg', 'どけ', '비켜', '让开', 'ابتعد عن طريقي', 'وخر من طريقي', 'ابعد عن طريقي'],
  [/^(stand|hold) your ground$/, 'No retrocedan', 'Tenez bon', 'Aguentem firme', 'Haltet die Stellung', '踏ん張れ', '물러서지 마', '守住', 'اثبتوا في أماكنكم', 'خليكم ثابتين', 'اثبتوا مكانكم'],
  [/^i owe you one$/, 'Te debo una', 'Je te revaudrai ça', 'Te devo uma', 'Du hast was gut bei mir', '恩に着る', '신세 졌네', '我欠你一次', 'أنا مدين لك', 'إلك علي جميل', 'ليك عندي جميل'],
  [/^i owe you one,? (buddy|pal|man|friend|my friend)$/, 'Te debo una, amigo', 'Je t’en dois une, mon pote', 'Te devo uma, parceiro', 'Du hast was gut bei mir, Kumpel', '恩に着るぜ、相棒', '신세 졌네, 친구', '我欠你一次，兄弟', 'أنا مدين لك يا صديقي', 'إلك علي جميل يا صاحبي', 'ليك عندي جميل يا صاحبي'],
  [/^(you're|you are) not (getting|gonna get|going to get) away( with (this|it|that))?$|^you won't get away( with (this|it|that))?$/, 'No te saldrás con la tuya', 'Tu ne t’en tireras pas comme ça', 'Você não vai se safar', 'Damit kommst du nicht durch', '逃がさないぞ', '그냥 넘어가지 않을 거야', '你逃不掉的', 'لن تفلت بفعلتك', 'ما رح تنفد فيها', 'مش هتفلت بعملتك'],
  [/^(man,? )?i('m| am) (so |really )?(starving|starved)$/, 'Me muero de hambre', 'Je meurs de faim', 'Tô morrendo de fome', 'Ich sterbe vor Hunger', '腹減った', '배고파 죽겠어', '我饿死了', 'أكاد أموت جوعًا', 'ميت من الجوع', 'أنا هموت من الجوع'],
  [/^don't just stand there$/, 'No te quedes ahí parado', 'Ne reste pas planté là', 'Não fica aí parado', 'Steh nicht einfach rum', 'ぼさっと立ってるな', '멍하니 서 있지 마', '别光站着', 'لا تقف مكتوف اليدين', 'لا تضلك واقف', 'ماتقفش كده'],
  [/^do something$/, 'Haz algo', 'Fais quelque chose', 'Faz alguma coisa', 'Tu doch was', '何とかしろ', '뭐라도 해 봐', '想想办法啊', 'افعل شيئًا', 'اعمل إشي', 'اعمل حاجة'],
  [/^(you have|you've got) my word$|^i give you my word$/, 'Tienes mi palabra', 'Tu as ma parole', 'Você tem a minha palavra', 'Du hast mein Wort', '約束する', '약속할게', '我向你保证', 'أعدك بذلك', 'وعد مني', 'أوعدك'],
  [/^(what's|what has) gotten into you( today)?$/, 'Qué mosca te ha picado', 'Qu’est-ce qui te prend', 'O que deu em você', 'Was ist denn in dich gefahren', 'どうしたんだよ', '너 왜 그래', '你怎么了', 'ما الذي أصابك', 'شو صار لك', 'جرى لك إيه'],
  [/^see$/, 'Ves', 'Tu vois', 'Viu', 'Siehst du', 'ほらな', '봤지', '看到了吧', 'أرأيت', 'شفت', 'شفت'],
  [/^i told you( so)?$/, 'Te lo dije', 'Je te l’avais dit', 'Eu te avisei', 'Ich hab’s dir doch gesagt', '言っただろ', '내가 뭐랬어', '我早就说了吧', 'لقد أخبرتك', 'قلت لك', 'مش قلت لك'],
  [/^serves (you|him|her|them) right$/, 'Se lo merece', 'Bien fait', 'Bem feito', 'Geschieht ihm recht', 'ざまあみろ', '꼴좋다', '活该', 'يستحق ذلك', 'بستاهل', 'يستاهل'],
  [/^mind your own business$|^(it's |that's )?none of your business$/, 'No es asunto tuyo', 'Occupe-toi de tes affaires', 'Não é da sua conta', 'Das geht dich nichts an', 'お前には関係ない', '네가 상관할 일이 아니야', '关你什么事', 'هذا ليس من شأنك', '', ''],
  [/^(oh,? )?give me a break$/, 'No fastidies', 'Lâche-moi un peu', 'Me poupe', 'Jetzt mach aber mal halblang', '勘弁してくれよ', '좀 봐줘', '饶了我吧', 'كفاك هراءً', 'حل عني', 'ارحمني بقى'],
  [/^what have i done$/, 'Qué he hecho', 'Qu’est-ce que j’ai fait', 'O que foi que eu fiz', 'Was habe ich getan', 'なんてことをしたんだ', '내가 무슨 짓을 한 거지', '我都做了什么', 'ماذا فعلت', 'شو عملت أنا', 'أنا عملت إيه'],
  [/^(it's|this is|that's) no use$|^it's useless$/, 'Es inútil', 'Ça ne sert à rien', 'Não adianta', 'Es hat keinen Zweck', '無駄だ', '소용없어', '没用的', 'لا فائدة', 'ما في فايدة', 'مفيش فايدة'],
  [/^(good|nice|great) (job|work)$|^well done$|^way to go$/, 'Buen trabajo', 'Bien joué', 'Mandou bem', 'Gut gemacht', 'よくやった', '잘했어', '干得好', 'أحسنت', 'برافو عليك', 'برافو عليك'],
  [/^are you (nuts|crazy|insane|out of your mind|mad)$/, 'Estás loco', 'T’es malade', 'Você tá maluco', 'Spinnst du', '正気か', '미쳤어', '你疯了吗', 'هل جننت', 'إنت مجنون', 'إنت اتجننت'],
  [/^(have you lost|did you lose) your mind$/, 'Te has vuelto loco', 'T’as perdu la tête', 'Você perdeu o juízo', 'Hast du den Verstand verloren', '気でも狂ったのか', '제정신이야', '你疯了吗', 'هل فقدت عقلك', 'فقدت عقلك', 'إنت اتجننت'],
  [/^bring it( on)?$|^come at me$/, 'Venga, atrévete', 'Amène-toi', 'Pode vir', 'Komm nur her', 'かかってこい', '덤벼', '放马过来', 'هيا، أرني ما عندك', 'تعال ورجيني', 'وريني نفسك'],
  [/^(it's|this is) now or never$/, 'Es ahora o nunca', 'C’est maintenant ou jamais', 'É agora ou nunca', 'Jetzt oder nie', '今しかない', '지금 아니면 기회는 없어', '机不可失', 'الآن أو أبدًا', 'هلأ أو أبدا', 'دلوقتي يا إما أبدا'],
  [/^(it's|this is|that's|this isn't|it isn't) (not )?over yet$/, 'Esto no ha terminado', 'Ce n’est pas fini', 'Isso ainda não acabou', 'Es ist noch nicht vorbei', 'まだ終わってない', '아직 안 끝났어', '还没结束呢', 'لم ينته الأمر بعد', 'لسا ما خلصت', 'لسه ماخلصتش'],
  [/^(it's|this is) (all )?over$/, 'Se acabó', 'C’est fini', 'Acabou', 'Es ist vorbei', 'もう終わりだ', '끝났어', '结束了', 'انتهى الأمر', 'خلصت', 'خلاص انتهت'],
  [/^((it's|this is|that's) (just |only )?a )?piece of cake$|^easy peasy$/, 'Es pan comido', 'C’est du gâteau', 'É moleza', 'Ein Kinderspiel', '楽勝だ', '식은 죽 먹기지', '小菜一碟', 'الأمر في غاية السهولة', 'هاي شربة مي', 'دي حاجة سهلة خالص'],
  [/^(i'm|i am) (so |really )?(done for|screwed|doomed)$/, 'Estoy acabado', 'Je suis fichu', 'Eu tô ferrado', 'Ich bin erledigt', 'もうダメだ', '난 이제 끝장이야', '我完了', 'لقد انتهى أمري', 'راحت علي', 'أنا رحت في داهية'],
  [/^(we're|we are) (so |all )?(done for|screwed|doomed)$/, 'Estamos perdidos', 'On est fichus', 'Estamos ferrados', 'Wir sind erledigt', 'もうおしまいだ', '우린 끝장이야', '我们完了', 'لقد هلكنا', 'رحنا فيها', 'إحنا رحنا في داهية'],
  [/^(don't|do not) (worry|sweat it)( about it)?$/, 'No te preocupes', 'T’en fais pas', 'Não esquenta', 'Mach dir keine Sorgen', '気にするな', '걱정 마', '别担心', 'لا تقلق', '', ''],
  [/^never ?mind$|^forget (about )?it$/, 'Olvídalo', 'Laisse tomber', 'Deixa pra lá', 'Vergiss es', '気にするな', '됐어', '算了', 'انس الأمر', 'انسى الموضوع', 'انسى الموضوع'],
  [/^so what$/, 'Y qué', 'Et alors', 'E daí', 'Na und', 'だから何だ', '그래서 뭐', '那又怎样', 'وماذا في ذلك', 'وإذا', 'وإيه يعني'],
  [/^as if$|^yeah,? right$/, 'Sí, claro', 'Mais bien sûr', 'Até parece', 'Ja, klar', 'まさか', '퍽이나', '才怪', 'أجل، بالتأكيد', 'آه، أكيد', 'آه، طبعا'],
  [/^what are you doing here$/, 'Qué haces aquí', 'Qu’est-ce que tu fais là', 'O que você está fazendo aqui', 'Was machst du denn hier', 'なんでここにいるんだ', '여기서 뭐 해', '你怎么在这儿', 'ماذا تفعل هنا', 'شو عم تعمل هون', 'بتعمل إيه هنا'],
  [/^(are you|you) (all ?right|ok(ay)?)$/, 'Estás bien', 'Ça va', 'Você está bem', 'Alles in Ordnung', '大丈夫か', '괜찮아', '你没事吧', 'هل أنت بخير', '', ''],
  [/^(hey,? )?wake up$/, 'Despierta', 'Réveille-toi', 'Acorda', 'Wach auf', '起きろ', '일어나', '醒醒', 'استيقظ', 'اصحى', 'اصحى'],
  [/^(hang|hold) in there$/, 'Aguanta', 'Tiens bon', 'Aguenta firme', 'Halte durch', 'しっかりしろ', '조금만 버텨', '撑住', 'اصمد', 'اصمد', 'استحمل'],
  [/^(please,? )?(don't|do not) die$/, 'No te mueras', 'Ne meurs pas', 'Não morra', 'Stirb nicht', '死ぬな', '죽지 마', '别死啊', 'لا تمت', 'لا تموت', 'ماتموتش'],
  [/^(i'll|i will|i'm gonna|i'm going to) kill you$/, 'Te voy a matar', 'Je vais te tuer', 'Eu vou te matar', 'Ich bring dich um', 'ぶっ殺してやる', '죽여버리겠어', '我要杀了你', 'سأقتلك', 'رح أقتلك', 'هقتلك'],
  [/^(damn|curse) you$/, 'Maldito seas', 'Sois maudit', 'Maldito', 'Verflucht seist du', 'この野郎', '이 자식', '可恶的家伙', 'تبًا لك', 'الله يلعنك', 'منك لله'],
  [/^you idiots$|^idiots$|^you fools$|^fools$/, 'Idiotas', 'Bande d’idiots', 'Seus idiotas', 'Ihr Idioten', 'バカども', '이 바보들아', '你们这群笨蛋', 'أيها الحمقى', '', ''],
  [/^(hey,? )?no way$/, 'No puede ser', 'C’est pas vrai', 'Não pode ser', 'Das gibt’s doch nicht', '', '', '', '', '', ''],
  [/^(don't|never) (you )?back down$/, 'No retrocedan', 'Ne reculez pas', 'Não recuem', 'Nicht zurückweichen', '引くな', '물러서지 마', '不要退缩', 'لا تتراجعوا', 'لا ترجعوا', 'ماترجعوش'],
  [/^(oh,? )?how annoying$/, 'Qué fastidio', 'Quelle plaie', 'Que saco', 'Wie nervig', '面倒くさいな', '귀찮게', '真麻烦', 'يا له من إزعاج', 'شو هالغلبة', 'إيه القرف ده'],
  [/^(he's|he is) unconscious$/, 'Está inconsciente', 'Il est dans les pommes', 'Ele apagou', 'Er ist völlig weggetreten', '完全に気絶してる', '완전히 기절했어', '他昏过去了', 'لقد فقد الوعي', 'غميان على الآخر', 'ده مغمى عليه'],
  [/^spare me( the (lecture|speech|details))?$|^(don't|do not) lecture me$/, 'Ahórrate el sermón', 'Épargne-moi ton sermon', 'Me poupe do sermão', 'Spar dir die Predigt', '説教はたくさんだ', '설교는 됐어', '少说教了', 'وفر علي محاضراتك', '', ''],
  [/^(do you|you) (have|got|have got) a death wish$|^(do you|you) (want to|wanna) die$/, 'Quieres morir', 'Tu veux mourir', 'Você quer morrer', 'Willst du sterben', '死にたいのか', '죽고 싶어', '你想死吗', 'هل تريد أن تموت', 'بدك تموت', 'إنت عايز تموت'],
  [/^count me in$/, 'Cuenta conmigo', 'J’en suis', 'Tô dentro', 'Ich bin dabei', '俺も乗った', '나도 낄게', '算我一个', 'أنا معكم', 'أنا معكم', 'أنا معاكم'],
  [/^what took you( guys)? so long$/, 'Por qué tardaste tanto', 'T’en as mis du temps', 'Por que demorou tanto', 'Wieso hat das so lange gedauert', '遅かったじゃないか', '왜 이렇게 늦었어', '怎么这么慢', 'ما الذي أخرك', 'ليش تأخرت', 'اتأخرت ليه'],
  [/^(this place|he|she|it|that guy) gives me the creeps$/, 'Me da escalofríos', 'Ça me donne la chair de poule', 'Me dá arrepios', 'Da läuft’s mir kalt den Rücken runter', '気味が悪い', '소름 끼쳐', '真让人毛骨悚然', 'هذا يثير القشعريرة في بدني', '', ''],
  [/^(you guys |you )?go (on )?(ahead )?without me$|^you guys go (on )?ahead$/, 'Adelántense ustedes', 'Partez devant', 'Vão na frente', 'Geht schon mal vor', '先に行ってくれ', '먼저들 가', '你们先走', 'اسبقوني أنتم', 'اسبقوني', 'اسبقوني إنتو'],
  [/^(you've|you have|you) (got |have )?(some|a lot of) nerve$/, 'Qué cara tienes', 'Tu as du culot', 'Que cara de pau', 'Du hast vielleicht Nerven', 'いい度胸だな', '배짱 한번 좋네', '你胆子不小', 'يا لوقاحتك', '', ''],
  [/^(stop|quit) (messing|fooling|screwing|goofing|playing) around$/, 'Deja de hacer el tonto', 'Arrête tes bêtises', 'Para de brincadeira', 'Hör auf mit dem Quatsch', 'ふざけるな', '장난치지 마', '别胡闹了', 'توقف عن العبث', '', ''],
  [/^cat got your tongue$/, 'Te comió la lengua el gato', 'Tu as perdu ta langue', 'O gato comeu sua língua', 'Hat’s dir die Sprache verschlagen', '黙ってないで何か言えよ', '꿀 먹은 벙어리야', '怎么不说话了', 'هل أكل القط لسانك', 'البسة أكلت لسانك', 'القطة كلت لسانك'],
  [/^(do )?you (want|wanna) (a )?piece of me$/, 'Quieres pelea', 'Tu me cherches', 'Quer brigar comigo', 'Willst du dich mit mir anlegen', 'やる気か', '한판 붙자는 거야', '想打架吗', 'هل تريد أن تقاتلني', '', ''],
  [/^(pull yourself together|get (a hold|ahold|a grip) (of|on) yourself|get a grip)$/, 'Contrólate', 'Ressaisis-toi', 'Se controla', 'Reiß dich zusammen', 'しっかりしろ', '정신 차려', '振作点', 'تمالك نفسك', '', ''],
  [/^(that's|this is|it's) none of your concern$/, 'No es asunto tuyo', 'Ça ne te regarde pas', 'Não é da sua conta', 'Das geht dich nichts an', 'お前には関係ない', '네가 상관할 일이 아니야', '不关你的事', 'هذا ليس من شأنك', '', ''],
  [/^what a (weirdo|freak|creep)$/, 'Qué tipo más raro', 'Quel type bizarre', 'Que cara esquisito', 'Was für ein Spinner', '変なやつ', '이상한 놈이네', '真是个怪人', 'يا له من غريب أطوار', '', ''],
  [/^(hold|watch) your (tongue|mouth)$/, 'Cuida esa lengua', 'Surveille ta langue', 'Olha essa boca', 'Hüte deine Zunge', '口を慎め', '말조심해', '注意你的言辞', 'انتبه لكلامك', '', ''],
  [/^i'm (home|back home)$/, 'Ya llegué', 'Je suis rentré', 'Cheguei', 'Ich bin wieder da', 'ただいま', '다녀왔습니다', '我回来了', 'لقد عدت', 'أنا رجعت', 'أنا رجعت'],
  [/^(thanks|thank you) for the (food|meal)$|^let's eat$/, 'Buen provecho', 'Bon appétit', 'Bom apetite', 'Guten Appetit', 'いただきます', '잘 먹겠습니다', '我开动了', 'بالهناء والشفاء', 'صحتين', 'بالهنا والشفا'],
  [/^take (this|that)$/, 'Toma esto', 'Prends ça', 'Toma essa', 'Nimm das', '食らえ', '받아라', '接招', 'خذ هذه', 'خد هاي', 'خد دي'],
  [/^(show yourself|come out)$/, 'Sal de ahí', 'Montre-toi', 'Apareça', 'Zeig dich', '出てこい', '모습을 드러내라', '出来', 'أظهر نفسك', '', ''],
  [/^where are you off to$/, 'Adónde vas', 'Tu vas où', 'Aonde você vai', 'Wo willst du hin', 'どこへ行くんだ', '어디 가', '你要去哪儿', 'إلى أين أنت ذاهب', 'لوين رايح', 'رايح فين'],
  [/^(is that|that's) all you('ve)? got$/, 'Eso es todo lo que tienes', 'C’est tout ce que tu as', 'Isso é tudo que você tem', 'Ist das alles, was du draufhast', 'その程度か', '겨우 그 정도야', '你就这点本事', 'هل هذا كل ما لديك', '', ''],
  [/^i('ve| have) had (it|enough)( of (this|it))?$/, 'Ya estoy harto', 'J’en ai assez', 'Já chega', 'Mir reicht’s', 'もううんざりだ', '이제 지긋지긋해', '我受够了', 'لقد طفح الكيل', '', ''],
  [/^(it's )?your turn$/, 'Te toca', 'À toi', 'Sua vez', 'Du bist dran', 'お前の番だ', '네 차례야', '轮到你了', 'حان دورك', 'دورك', 'دورك'],
  [/^(watch out|look out|be careful|careful),? behind you$|^behind you$/, 'Cuidado, detrás de ti', 'Attention, derrière toi', 'Cuidado, atrás de você', 'Pass auf, hinter dir', '後ろだ、危ない', '조심해, 뒤야', '小心背后', 'احذر، خلفك', 'انتبه، وراك', 'خد بالك، وراك'],
  [/^put me down$/, 'Bájame', 'Pose-moi', 'Me põe no chão', 'Lass mich runter', '下ろせ', '내려줘', '放我下来', 'أنزلني', 'نزلني', 'نزلني'],
  [/^full (speed|steam) ahead$/, 'A toda máquina', 'En avant toute', 'A todo vapor', 'Volle Kraft voraus', '全速前進', '전속력으로 전진', '全速前进', 'بأقصى سرعة', '', ''],
];
// The short ones for standard Arabic. The other languages have them in plain-words.js.
const SHORT = [
  [/^damn( ?it)?$|^dammit$|^damnit$/, 'تبًا'], [/^shut up$/, 'اخرس'], [/^help( me)?$/, 'النجدة'], [/^please$/, 'أرجوك'], [/^stop( it)?$/, 'توقف'], [/^wait$/, 'انتظر'],
  [/^(wait a (minute|second|moment)|hold on|hold up)$/, 'انتظر لحظة'], [/^why$/, 'لماذا'], [/^what$/, 'ماذا'], [/^(really|for real|seriously)$/, 'حقًا'], [/^hurry( up)?$/, 'أسرع'],
  [/^let('s| us) go$/, 'هيا بنا'], [/^come on$/, 'هيا'], [/^(understood|got it|roger)$/, 'مفهوم'], [/^(i'm )?sorry$/, 'آسف'], [/^(thank you|thanks)$/, 'شكرًا'], [/^no way$/, 'مستحيل'],
  [/^(you )?bastard$/, 'أيها الوغد'], [/^(you )?(idiot|fool)$/, 'أيها الأحمق'], [/^(you )?coward$/, 'أيها الجبان'], [/^get out$/, 'اخرج'], [/^(go away|get lost)$/, 'اغرب عن وجهي'],
  [/^of course$/, 'بالطبع'], [/^captain$/, 'أيها القبطان'], [/^(chief|boss)$/, 'أيها الزعيم'], [/^cheers$|^(a |let's )?toast$/, 'نخبكم'],
];
const bare = (line) => line.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z', ]+/g, ' ').replace(/\s+/g, ' ').replace(/^[ ,]+|[ ,]+$/g, '');
/** How a stock line is said in a language (or an Arabic dialect, P or E), without what ends it, or ''. */
export function stock(line, language) {
  const at = CODES.indexOf(language);
  const low = at < 0 ? '' : bare(line);
  if (!low) return '';
  return LINES.find(([is, ...said]) => said[at] && is.test(low))?.[at + 1] || (language === 'ar' && SHORT.find(([is]) => is.test(low))?.[1]) || '';
}

/* Who a line speaks to. English has one “you”, so a translator guesses between a friend, a stranger and a crowd, and
   often differently in the same bubble. A word put in front settles it, and is taken off again afterwards. */
const CROWD = /\byou (guys|all|two|three|four|lot|people|boys|men|both|girls|clowns)\b|\b(all|both|two) of you\b|\byourselves\b|\beveryone\b|\beverybody\b|\bgentlemen\b|^(guys|men|boys)\b|\b(guys|men|boys)[.!?]*$|\byou (?:\w+ ){0,2}?(idiots|fools|bastards|cowards|bandits|pirates|brats|kids|weaklings|monsters|punks|losers|morons|rats|thieves|traitors)\b/i;
export const speaksToMany = (line) => CROWD.test(line);
const RESPECT = /\b(sir|ma'?am|madam|majesty|highness|excellency|my lord|my lady|your honou?r|professor|doctor|mister|miss|mrs?)\b/i;
const ORDERS = /^(?:please )?(?:don't|do not|never|always|just|go|come|get|give|take|leave|let|stop|stay|wait|look|listen|watch|run|move|hold|keep|put|bring|tell|say|help|stand|sit|open|close|fight|try|be|do|make|show|hurry|follow|find|kill|catch|save|protect|remember|forget|trust|believe|call|ask|answer|think|calm|back|step|drop|throw|pull|push|eat|drink|sleep|wake|shut|hide|attack|surrender|hand|return|turn|grab|pay|use|finish|start|fire|shoot|spare|quit|count|mind|admit|answer|swear|promise|imagine|relax|beg|lower|raise|draw|gather|bow|prepare|leave)\b/i;
const OFF = { // what shows that a line for one friend came out for a stranger or a crowd
  fr: /(?<!\p{L})(?:vous|votre|vos)(?!\p{L})|(?<!\p{L})(?!(?:chez|nez|assez|rez)(?!\p{L}))\p{L}{2,}ez(?!\p{L})/iu,
  de: /(?<!\p{L})(?:Ihnen|euch|eure?[mnrs]?|ihr)(?!\p{L})|(?<=[\p{L},] )(?:Sie|Ihre?[mnrs]?)(?!\p{L})|^\p{L}{2,}t(?= [^?]*!)/u,
  es: /(?<!\p{L})(?:ustede?s?|vosotros|vosotras|vuestr[oa]s?)(?!\p{L})|(?<!\p{L})\p{L}+(?:ad|ed|id)(?:lo|la|me|nos|le)(?!\p{L})|(?<!\p{L})(?:dejen|hagan|vayan|vengan|miren|esperen|escuchen|den|digan|salgan|corran|traigan|tomen|quédense|váyanse|\p{L}+[ae]n(?:me|se|lo|la|nos|le))(?!\p{L})/iu,
  ar: /(?<!\p{L})(?:أنتم|إنكم|لكم|كنتم)(?!\p{L})|\p{L}{3,}(?:كم|وا)(?!\p{L})|(?<!\p{L})(?:ت|ا(?!ل))\p{L}{2,5}(?:ي|ين|ينك|يني|ون)(?!\p{L})|كِ/u,
};
/** What to ask instead when the plain answer speaks to the wrong one, or null. */
export function askAgain(english, answer, language, crowd = speaksToMany(english)) {
  if (!['es', 'fr', 'de', 'ar', 'pt'].includes(language) || RESPECT.test(english) || /^let'?s\b|^let us\b/i.test(english)) return null;
  if (!/\b(you|your|yours|yourself)\b/i.test(english) && !ORDERS.test(english)) return null;
  if (crowd ? language === 'fr' && OFF.fr.test(answer) : !OFF[language]?.test(answer)) return null;
  // “Boss, …” and “Oh, …” have somebody or something in front already.
  if (/^[\w' ]{1,18},/.test(english) && !ORDERS.test(english) && !/^you\b/i.test(english)) return null;
  return (crowd ? 'Guys, ' : language === 'fr' ? 'Buddy, ' : 'Dude, ') + (/^I\b/.test(english) ? english : english[0].toLowerCase() + english.slice(1));
}
const CALLS = /^([¡¿\s]*)(?:(?:oye|hey|eh|hé|يا)\s+)?(?:dude|meci|guys|les gars|leute|chicos|muchachos|amigos|gente|pessoal|galera|رفاق|شباب|جماعة|mec|mon pote|mon vieux|alter|mann|kumpel|digger|tío|amigo|hombre|colega|chico|meu|cara|صاح|صاحبي|رجل|صديقي)\s*[,،]\s*/iu;
/** Takes the word in front off again, or gives '' when it did not come out as one. */
export function uncalled(text) {
  // The small models also make up a word for it (“Mer, …”): one short word and a comma, with a real sentence after it.
  const front = [CALLS, /^([¡¿\s]*)\p{L}{2,8}\s*[,،]\s*(?=\p{L}+[\s’'-]\p{L}+)/iu].find((is) => is.test(text || ''));
  if (!front) return '';
  return text.replace(front, '$1').replace(/^¡\s*(?=¿)|^¿\s*(?=¡)/, '').replace(/^([¡¿]?)(\p{Ll})/u, (_, open, c) => open + c.toUpperCase());
}
