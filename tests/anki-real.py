"""The Anki side against real Anki with the real AnkiConnect add-on. Start tests/run-anki.py first (port 8770)."""
import json,sys,urllib.request
from playwright.sync_api import sync_playwright
def ac(action,**params):
    r=json.load(urllib.request.urlopen(urllib.request.Request('http://localhost:8770',json.dumps({'action':action,'version':6,'params':params}).encode()))); assert not r['error'],(action,r['error']); return r['result']
bad=[]
def ok(name,yes,more=''):
    print('ok  ' if yes else 'FAIL',name,more if not yes else ''); yes or bad.append(name)
old=ac('findNotes',query='note:YallaManga'); old and ac('deleteNotes',notes=old)
for d in ac('deckNames'):
    if d!='Default': ac('deleteDecks',decks=[d],cardsToo=True)
if 'Mining' not in ac('modelNames'): ac('createModel',modelName='Mining',inOrderFields=['Expression','Reading','Definition','Example','Image','Extra'],css='',cardTemplates=[{'Name':'Card 1','Front':'{{Expression}}','Back':'{{Definition}}'}])
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']); g=b.new_page(); g.on('pageerror',lambda e:print('PAGE ERROR',e)); g.goto('http://localhost:8123/'); g.wait_for_selector('.book')
    J=lambda s,*a: g.evaluate("async(a)=>{const A=await import('/js/anki.js');const D=await import('/js/db.js');"+s+"}",a[0] if a else None)
    J("""const pic=await (await fetch('/sample/page-1.jpg')).blob(); window.W=[['w1','نبيد','wine','ar','جيبوا كمان نبيد!'],['w2','قرصان','pirate','ar','أنا قرصان'],['w3','忘れる','to forget','ja','傘を忘れた…'],['w4','Jefe','boss','es','¡Jefe!']].map(([id,word,meaning,lang,sentence],i)=>({id,word,meaning,lang,sentence,seen:'',reading:'',translation:'line '+i,title:'One Piece, Chapter 1',page:3,added:Date.now(),parts:i===2?[{text:'忘れ',kind:'core',note:'forget'},{text:'る',kind:'form',note:'plain'}]:null,image:i===0?pic:null})); for(const w of W) await D.put('words',w)""")
    J("await A.connectComputer({address:'localhost:8770',key:'',deck:'Reading::Manga'})"); ok('connect makes deck and note type','Reading::Manga' in ac('deckNames') and 'YallaManga' in ac('modelNames'))
    n=J("return A.send(W)"); ok('four added',n['added']==4,n)
    info=ac('notesInfo',query='note:YallaManga'); ok('tags',{'yallamanga','ar','One-Piece'}<=set(info[0]['tags']),info[0]['tags']); ok('picture kept',bool(ac('retrieveMediaFile',filename='yalla-w1.jpg')))
    ok('nothing waits',J("return A.waitingFor(W).length")==0)
    ac('addTags',notes=[info[0]['noteId']],tags='mine'); n=J("W[0].meaning='wine, booze'; return A.send(A.waitingFor(W))"); i=ac('notesInfo',notes=[info[0]['noteId']])[0]
    ok('edit updates the same note',n['updated']==1 and n['added']==0 and 'booze' in i['fields']['Meaning']['value'] and 'mine' in i['tags'],(n,i['tags']))
    J("A.saveSettings({split:true}); return A.move(W)"); ok('a deck for each language',{'Reading::Manga::Arabic','Reading::Manga::Japanese'}<=set(ac('deckNames')) and len(ac('findCards',query='"deck:Reading::Manga::Arabic"'))==2,ac('deckNames'))
    s=J("const s=await A.states(W); return [...s].map(([id,x])=>[id,x.stage,x.paused,x.deck])"); ok('states',len(s)==4 and s[0][1]=='new',s)
    c=ac('findCards',query='"Word:قرصان"')[0]; J("return A.pause(a,true)",c); ok('pause',ac('areSuspended',cards=[c])==[True]); J("return A.pause(a,false)",c); J("return A.flag(a,1)",c); ok('flag',ac('findCards',query='flag:1')==[c])
    t=J("return A.today()"); ok('today',len(t)==4,t); J("return A.answer(a,3)",t[0]); ok('answer counts',ac('getNumCardsReviewedToday')>=1); before=ac('cardsInfo',cards=[t[0]])[0]['reps']; J("return A.undo()"); g.wait_for_timeout(800); ok('undo',ac('cardsInfo',cards=[t[0]])[0]['reps']==before-1)
    J("return A.answer(a,4)",t[0]); ok('answered easy',ac('cardsInfo',cards=[t[0]])[0]['type']==2); J("return A.startOver(a)",t[0]); ok('start over',ac('cardsInfo',cards=[t[0]])[0]['type']==0)
    q=J("return A.numbers()"); ok('numbers',q['fresh']==4 and q['today']>=1 and len(q['days'])==1,q)
    J("return A.setLimits({fresh:7,reviews:50})"); ok('limits only for our decks',ac('getDeckConfig',deck='Reading::Manga')['new']['perDay']==7 and ac('getDeckConfig',deck='Reading::Manga::Arabic')['new']['perDay']==7 and ac('getDeckConfig',deck='Default')['new']['perDay']==20)
    J("return A.setLimits({fresh:9,reviews:50})"); ok('limits again',J("return A.limits()")=={'fresh':9,'reviews':50})
    ac('updateNoteFields',note={'id':info[1]['noteId'],'fields':{'Meaning':'a sea robber'}}); r=J("const s=await A.states(W); const e=await A.takeEdits(W,s); return e.map(w=>[w.word,w.meaning,A.isSent(w)])"); ok('edit made in Anki comes here',len(r)==1 and r[0][1]=='a sea robber' and r[0][2],r)
    r=J("const back=await A.bringBack([W[0]]); return back.map(w=>[w.id,w.word,w.meaning,w.lang,w.title,w.page,w.parts,!!w.image,A.isSent(w)])"); ok('words come back',len(r)==3 and all(x[8] for x in r) and [x for x in r if x[0]=='w3'][0][6]==[{'text':'忘れ','kind':'core','note':'forget'},{'text':'る','kind':'form','note':'plain'}],r)
    r=J("const back=await A.bringBack([]); return back.find(w=>w.id==='w1').image?.size||0"); ok('with the picture',r>1000,r)
    m=J("return A.guessMap(await A.fieldsIn('Mining'))"); ok('fields matched',m=={'Expression':'word','Reading':'reading','Definition':'meaning','Example':'sentence','Image':'picture'},m)
    J("A.saveSettings({model:'Mining',map:a})",m); ok('all wait again',J("return A.waitingFor(W).length")==4); n=J("return A.send(W)"); i=ac('notesInfo',query='note:Mining'); ok('cards turned into the other type',n['updated']==4 and len(i)==4 and not ac('findNotes',query='note:YallaManga') and any('booze' in x['fields']['Definition']['value'] for x in i),(n,len(i)))
    ok('other type tracked',J("return (await A.states(W)).size")==4)
    J("A.saveSettings({twice:'leave'})"); n=J("window.D2={...W[3],id:'w9',anki:'',note:0,meaning:'chief'}; return A.send([D2])"); ok('leave a word that is there',n['left']==1 and n['added']==0,n)
    J("A.saveSettings({twice:'update'})"); n=J("window.D3={...W[3],id:'w8',anki:'',note:0,meaning:'head honcho'}; return A.send([D3])"); ok('update a word that is there',n['updated']==1 and any('honcho' in x['fields']['Definition']['value'] for x in ac('notesInfo',query='note:Mining')),n)
    J("A.saveSettings({twice:'add'})"); n=J("window.D4={...W[3],id:'w7',anki:'',note:0}; return A.send([D4])"); ok('add it twice',n['added']==1,n)
    J("return A.forget(D4)"); ok('delete there too',len(ac('findNotes',query='note:Mining'))==4)
    a=J("return A.about()"); ok('about',a['profile']=='User 1' and 'Mining' in a['models'] and a['version']==6,a)
    ac('storeMediaFile',filename='hi.mp3',data='SUQzBAAAAAAAI1RTU0U='); nid=ac('addNote',note={'deckName':'Reading::Manga','modelName':'Basic','fields':{'Front':'hi [sound:hi.mp3]','Back':'x'},'options':{'allowDuplicate':True}}); card=ac('findCards',query=f'nid:{nid}')[0]; r=J("const c=await A.cardFrom(a); return [await A.soundsOf(c,'question'), await A.pageOf(c,'question')]",card); ok('sound',len(r[0])==1 and r[0][0].startswith('data:audio/mpeg') and '[anki' not in r[1] and '[sound' not in r[1],r[0]); ac('deleteNotes',notes=[nid])
    e=J("return A.sync().then(()=>'fine',e=>e.message)"); print('     sync without an account says:',e)
    J("A.saveSettings({model:'YallaManga'}); return A.send(W)"); ok('and back again',len(ac('findNotes',query='note:YallaManga'))==4)
    b.close()
print('FAILED: '+', '.join(bad) if bad else 'PASS: real Anki'); sys.exit(bool(bad))
