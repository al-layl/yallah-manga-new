// Regional forms that are close to the standard language: the standard translation, with the words and
// endings people there would use. Every word is looked at once, so swaps never undo each other.
const pairs = (text) => Object.fromEntries(text.trim().split(/\s*;\s*/).filter(Boolean).map((p) => p.split('=').map((s) => s.trim())));

const LATIN_AMERICA = `ordenador=computadora; ordenadores=computadoras; coche=carro; coches=carros; móvil=celular; móviles=celulares; zumo=jugo; zumos=jugos; patata=papa; patatas=papas;
gafas=lentes; enfadado=enojado; enfadada=enojada; enfadados=enojados; enfadadas=enojadas; enfadar=enojar; enfades=enojes; enfadas=enojas; conducir=manejar; conduce=maneja; conduciendo=manejando; aparcar=estacionar; aparcamiento=estacionamiento;
nevera=refrigerador; melocotón=durazno; bañador=traje de baño; vosotros=ustedes; vosotras=ustedes; os=los; vuestro=su; vuestra=su; vuestros=sus; vuestras=sus; sois=son; estáis=están; tenéis=tienen; queréis=quieren; podéis=pueden; sabéis=saben; vais=van; habéis=han; hacéis=hacen; venid=vengan; mirad=miren; esperad=esperen; id=vayan; hostia=caray`;
const VOSEO = `tú=vos; ti=vos; contigo=con vos; eres=sos; tienes=tenés; quieres=querés; puedes=podés; sabes=sabés; haces=hacés; dices=decís; vienes=venís; piensas=pensás; entiendes=entendés; crees=creés; necesitas=necesitás; hablas=hablás; miras=mirás; conoces=conocés; sientes=sentís; vives=vivís; comes=comés; bebes=bebés; pareces=parecés; llamas=llamás; sales=salís; pones=ponés; recuerdas=recordás; juegas=jugás; duermes=dormís; esperas=esperás; buscas=buscás; trabajas=trabajás; gustas=gustás; dime=decime; dame=dame; cállate=callate; siéntate=sentate; levántate=levantate; vete=andate; espérame=esperame; ayúdame=ayudame; escúchame=escuchame; mírame=mirame; déjame=dejame; aquí=acá; allí=allá`;

const WORDS = {
  'en-GB': pairs(`color=colour; colors=colours; favorite=favourite; favorites=favourites; honor=honour; neighbor=neighbour; neighbors=neighbours; behavior=behaviour; rumor=rumour; armor=armour; humor=humour; harbor=harbour; flavor=flavour; labor=labour; savior=saviour; center=centre; theater=theatre; meter=metre; meters=metres; defense=defence; offense=offence; gray=grey; realize=realise; realized=realised; realizing=realising; recognize=recognise; recognized=recognised; apologize=apologise; apologized=apologised; organize=organise; organized=organised; memorize=memorise; traveling=travelling; traveler=traveller; canceled=cancelled; jewelry=jewellery; pajamas=pyjamas; mom=mum; mommy=mummy; moms=mums; gotten=got; apartment=flat; apartments=flats; trash=rubbish; garbage=rubbish; sidewalk=pavement; cookie=biscuit; cookies=biscuits; candy=sweets; vacation=holiday; elevator=lift; truck=lorry; soccer=football; math=maths; sneakers=trainers; flashlight=torch; diaper=nappy; diapers=nappies; restroom=toilet; toward=towards; airplane=aeroplane; ass=arse; learned=learnt; dreamed=dreamt`),
  'en-AU': pairs(`color=colour; colors=colours; favorite=favourite; favorites=favourites; honor=honour; neighbor=neighbour; neighbors=neighbours; behavior=behaviour; rumor=rumour; armor=armour; humor=humour; center=centre; theater=theatre; defense=defence; gray=grey; realize=realise; realized=realised; recognize=recognise; recognized=recognised; apologize=apologise; organize=organise; traveling=travelling; canceled=cancelled; mom=mum; mommy=mummy; gotten=got; trash=rubbish; garbage=rubbish; sidewalk=footpath; cookie=biscuit; cookies=biscuits; candy=lollies; vacation=holiday; elevator=lift; math=maths; pajamas=pyjamas; flashlight=torch; toward=towards; mosquito=mozzie; mosquitoes=mozzies; breakfast=brekkie; buddy=mate; dude=mate; pal=mate`),
  'es-MX': pairs(`${LATIN_AMERICA}; piso=departamento; vale=está bien; guay=padre; niño=niño; dinero=dinero; autobús=camión; tío=güey; chaval=chavo; chavales=chavos; genial=padrísimo; fiesta=fiesta; frigorífico=refrigerador; bolígrafo=pluma; camiseta=playera; falda=falda; piscina=alberca; perezoso=flojo; perezosa=floja`),
  'es-ES': pairs(`computadora=ordenador; computadoras=ordenadores; carro=coche; carros=coches; celular=móvil; celulares=móviles; jugo=zumo; papas=patatas; lentes=gafas; enojado=enfadado; enojada=enfadada; enojados=enfadados; manejar=conducir; manejando=conduciendo; estacionar=aparcar; estacionamiento=aparcamiento; departamento=piso; genial=genial; durazno=melocotón`),
  'es-AR': pairs(`${LATIN_AMERICA.replace('coche=carro; coches=carros', 'coche=auto; coches=autos')}; carro=auto; carros=autos; ${VOSEO}; piso=departamento; autobús=colectivo; falda=pollera; camiseta=remera; piscina=pileta; vale=dale; niño=nene; niña=nena; tío=che; chaval=pibe; chavales=pibes; fresa=frutilla; fresas=frutillas; dinero=plata; perezoso=vago; guay=copado; genial=bárbaro`),
  'es-CO': pairs(`${LATIN_AMERICA.replace('ordenador=computadora; ordenadores=computadoras', 'ordenador=computador; ordenadores=computadores')}; computadora=computador; piso=apartamento; vale=listo; guay=chévere; genial=chévere; autobús=bus; dinero=plata; chaval=pelado; perezoso=flojo; perezosa=floja; gafas=gafas`),
  'es-PR': pairs(`${LATIN_AMERICA}; piso=apartamento; vale=está bien; guay=chévere; genial=brutal; autobús=guagua; naranja=china; naranjas=chinas; dinero=chavos; chaval=nene; niño=nene; niña=nena; pastel=bizcocho; tío=pana; perezoso=vago; frigorífico=nevera; nevera=nevera`),
  'fr-CA': pairs(`week-end=fin de semaine; weekend=fin de semaine; dîner=souper; déjeuner=dîner; petit-déjeuner=déjeuner; petit déjeuner=déjeuner; portable=cellulaire; email=courriel; e-mail=courriel; parking=stationnement; shopping=magasinage; voiture=auto; voitures=autos; petite amie=blonde; copine=blonde; petit ami=chum; copain=chum; chewing-gum=gomme; pastèque=melon d’eau; bisou=bec; bisous=becs; gamin=ti-cul; gosse=flo; maintenant=là; boisson=breuvage; boissons=breuvages; myrtille=bleuet; myrtilles=bleuets; chaussettes=bas; baskets=espadrilles; feu rouge=lumière rouge`),
  'pt-PT': pairs(`ônibus=autocarro; trem=comboio; trens=comboios; celular=telemóvel; celulares=telemóveis; café da manhã=pequeno-almoço; banheiro=casa de banho; geladeira=frigorífico; sorvete=gelado; suco=sumo; terno=fato; time=equipa; tela=ecrã; mamãe=mamã; papai=papá; garoto=rapaz; garota=rapariga; garotos=rapazes; garotas=raparigas; bonde=elétrico; esporte=desporto; esportes=desportos; registro=registo; usuário=utilizador; legal=fixe; cara=pá; xícara=chávena; açougue=talho; equipe=equipa; aeromoça=hospedeira; bilhões=mil milhões; fato=facto; contato=contacto`),
  'pt-BR': pairs(`autocarro=ônibus; comboio=trem; comboios=trens; telemóvel=celular; telemóveis=celulares; pequeno-almoço=café da manhã; casa de banho=banheiro; frigorífico=geladeira; gelado=sorvete; sumo=suco; ecrã=tela; rapariga=garota; raparigas=garotas; desporto=esporte; registo=registro; utilizador=usuário; facto=fato; contacto=contato; equipa=time; fixe=legal; autocarros=ônibus`),
  'de-AT': pairs(`Januar=Jänner; Februar=Feber; Kartoffel=Erdapfel; Kartoffeln=Erdäpfel; Tomate=Paradeiser; Tomaten=Paradeiser; Sahne=Obers; Treppe=Stiege; Treppen=Stiegen; Krankenhaus=Spital; Junge=Bub; Jungen=Buben; Tschüss=Servus; Tschüs=Servus; Hallo=Servus; Brötchen=Semmel; Tüte=Sackerl; Schrank=Kasten; Stuhl=Sessel; Kissen=Polster; Pilze=Schwammerl; Hackfleisch=Faschiertes; Aprikose=Marille; Aprikosen=Marillen; Pfannkuchen=Palatschinken; Mädchen=Mäderl; lecker=gut; bisschen=bissl; gucken=schauen; guck=schau; Guck=Schau`),
  'de-CH': pairs(`Fahrrad=Velo; Fahrräder=Velos; Krankenhaus=Spital; parken=parkieren; Straßenbahn=Tram; Handy=Natel; Hähnchen=Poulet; grillen=grillieren; Tschüss=Tschau; Tschüs=Tschau; Hallo=Grüezi; Sahne=Rahm; Brötchen=Brötli; Bürgersteig=Trottoir; Gehweg=Trottoir; Abitur=Matura; Fahrkarte=Billett; Eis=Glace; danke=merci; Danke=Merci; Führerschein=Führerausweis; Mädchen=Meitli; Junge=Bub; bisschen=bitzeli; Kartoffeln=Härdöpfel; Müsli=Birchermüesli`),
};

// Languages written without spaces, and endings: patterns, in the order they should be tried.
const PATTERNS = {
  'fr-CA': [[/\bce fin de semaine/giu, 'cette fin de semaine'], [/\b(un|le) auto\b/giu, 'une auto'], [/\bla auto\b/giu, 'l’auto']],
  'pt-PT': [[/\b(estou|está|estás|estamos|estão|estava|estavam|estive|estar) (\p{L}+?)([aei])ndo\b/giu, '$1 a $2$3r']],
  'pt-BR': [[/\b(estou|está|estás|estamos|estão|estava|estavam|estar) a (\p{L}+?)([aei])r\b/giu, '$1 $2$3ndo'], [/\b(estou|está|estás|estamos|estão|estava) a (\p{L}+?)([êáí])-l[oa]\b/giu, (_, be, stem, v) => `${be} ${stem}${{ ê: 'e', á: 'a', í: 'i' }[v]}ndo isso`]],
  'de-CH': [[/ß/g, 'ss']],
  'ja-KS': [[/ではありません|じゃありません/g, 'やあらへん'], [/ありがとうございます/g, 'おおきに'], [/ありがとう/g, 'おおきに'], [/本当/g, 'ほんま'], [/ほんとう?/g, 'ほんま'], [/とても|すごく/g, 'めっちゃ'], [/(だめ|ダメ|駄目)(だ|です)?/g, 'あかん'], [/(違う|ちがう)/g, 'ちゃう'], [/だから/g, 'せやから'], [/そうだ/g, 'せや'], [/そう(です)?ね/g, 'せやな'], [/じゃない/g, 'ちゃう'], [/だろう|でしょう/g, 'やろ'], [/なければならない/g, 'なあかん'], [/わからない|分からない/g, 'わからへん'], [/できない/g, 'でけへん'], [/知らない/g, '知らん'], [/行かない/g, '行かへん'], [/いない/g, 'おらん'], [/している/g, 'しとる'], [/ている/g, 'とる'], [/でいる/g, 'どる'], [/(良い|いい)/g, 'ええ'], [/どうして|なぜ/g, 'なんで'], [/だよ/g, 'やで'], [/だね/g, 'やな'], [/だった/g, 'やった'], [/だ(?=[。！？!?」…]|$)/g, 'や']],
  'ko-BS': [[/그러니까/g, '그라니까'], [/정말/g, '진짜'], [/빨리/g, '퍼뜩'], [/어디/g, '어데'], [/아버지/g, '아부지'], [/어머니/g, '어무이'], [/할머니/g, '할매'], [/할아버지/g, '할배'], [/뭐 ?해(요)?\?/g, '뭐 하노?'], [/뭐 ?하고 있어(요)?\?/g, '뭐 하고 있노?'], [/왜 그래(요)?\?/g, '와 그라노?'], [/^왜(?=[\s?!])/g, '와'], [/ 왜 /g, ' 와 '], [/그런데/g, '근데'], [/했어\?/g, '했나?'], [/있어\?/g, '있나?'], [/없어(?=[.!]|$)/g, '없다'], [/싫어/g, '싫다']],
  'zh-HK': [[/沒有/g, '冇'], [/不是/g, '唔係'], [/是不是/g, '係咪'], [/為什麼/g, '點解'], [/什麼/g, '乜嘢'], [/怎麼/g, '點'], [/這裏|這裡|這兒/g, '呢度'], [/那裏|那裡|那兒/g, '嗰度'], [/哪裏|哪裡|哪兒/g, '邊度'], [/這個/g, '呢個'], [/那個/g, '嗰個'], [/他們|她們/g, '佢哋'], [/我們|咱們/g, '我哋'], [/你們/g, '你哋'], [/[他她]/g, '佢'], [/正在|(?<!現|存|實|所|內)在/g, '喺'], [/不要/g, '唔好'], [/不能/g, '唔可以'], [/不知道/g, '唔知'], [/不/g, '唔'], [/是(?!的|否)/g, '係'], [/現在/g, '而家'], [/今天/g, '今日'], [/昨天/g, '尋日'], [/明天/g, '聽日'], [/喜歡/g, '鍾意'], [/東西/g, '嘢'], [/看(?!見|到)/g, '睇'], [/吃/g, '食'], [/喝/g, '飲'], [/說/g, '講'], [/想要/g, '想要'], [/的/g, '嘅'], [/了(?=[。！!？?]|$)/g, '啦'], [/嗎/g, '呀'], [/誰/g, '邊個'], [/回家/g, '返屋企'], [/給/g, '畀']],
};
const TRADITIONAL = { 'zh-TW': 'twp', 'zh-HK': 'hk' };
let converters = null;

/** Loads what a regional form needs beyond the rules here. */
export async function readyRules(target) {
  if (!TRADITIONAL[target] || converters?.[target]) return;
  const { Converter } = await import('../vendor/opencc-cn2t.mjs');
  converters = { ...converters, [target]: Converter({ from: 'cn', to: TRADITIONAL[target] }) };
}

const cased = (seen, next) => (seen === seen.toUpperCase() && seen.length > 1 && /\p{L}/u.test(seen) ? next.toUpperCase() : /^\p{Lu}/u.test(seen) ? next[0].toUpperCase() + next.slice(1) : next);
const finders = {};
function wordFinder(target) {
  const german = target.startsWith('de');
  finders[target] ||= new RegExp(`(?<![\\p{L}\\p{M}’'-])(${Object.keys(WORDS[target]).sort((a, b) => b.length - a.length).join('|')})(?![\\p{L}\\p{M}-])`, german ? 'gu' : 'giu');
  return finders[target];
}

/** Rewrites one standard line the way it is said in `target`. */
export function regional(target, text) {
  let out = text;
  if (converters?.[target]) out = converters[target](out);
  if (WORDS[target]) out = out.replace(wordFinder(target), (seen) => { const next = WORDS[target][seen] ?? WORDS[target][seen.toLowerCase()]; return next ? cased(seen, next) : seen; });
  for (const [find, next] of PATTERNS[target] || []) out = out.replace(find, next);
  return /^(ja|zh)/.test(target) ? out.replace(/(?<=[。！？!?、」]) +/g, '') : out;
}
