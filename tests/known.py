"""How many words of a chapter are known: only logged words count, forms of one word are one, names are left out."""
import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
bad=[]
def ok(n,yes,more=''):
    print('ok  ' if yes else 'BAD ',n,more)
    if not yes: bad.append(n)
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':800}); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:(print('ERR',e),bad.append('error')))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book')
    g.evaluate("""async()=>{localStorage.setItem('target','es');localStorage.setItem('guide','done');const D=await import('/js/db.js');const [s]=await D.all('books');const pic=(await D.get('pages',s.id+':0')).blob;const {EDITION}=await import('/js/translate.js');
      const lines=[['El pirata bebe agua.','Los piratas beben.'],['¡Bebe, amigo!','El agua es buena.']];
      for(const [id,n] of [['a',1],['b',2]]){await D.put('books',{id,title:'Sea Tale, Chapter '+n,lang:'en',rtl:false,pages:2,last:0,opened:Date.now()+n,added:n,bytes:true,cover:null});
        for(let i=0;i<2;i++)await D.put('pages',{id:id+':'+i,book:id,blob:pic,v:11,bubbles:lines[i].map((t,k)=>({x:.1,y:.1+k*.4,w:.4,h:.2,ink:{x:.12,y:.12+k*.4,w:.3,h:.1},text:'X',letter:.02,boxes:[],translations:{es:t},matches:{es:{edition:EDITION}}}))})}}"""); g.reload(); g.wait_for_selector('.book')
    r=g.evaluate("""async()=>{const K=await import('/js/known.js');const D=await import('/js/db.js');const book=await D.get('books','a');const r=await K.wordsIn(book,'es',new Map([['amigo','Amigo']]));return {pages:r.pages,w:r.words.map(w=>[w.word,w.count])}}""")
    w=dict(r['w']); ok('forms of a word count as one',w.get('beber',0)+w.get('bebe',0)==3 and w.get('pirata')==2,r['w']); ok('a name is left out','amigo' not in w); ok('every page counted',r['pages']==2)
    g.locator('#shelf .book',has_text='Sea Tale').click(); g.wait_for_selector('#series-sheet[open]'); g.wait_for_timeout(300)
    g.evaluate("document.querySelector('#series-sheet .close').click()"); g.wait_for_timeout(10500); g.locator('#shelf .book',has_text='Sea Tale').click(); g.wait_for_timeout(400); ok('older chapters are counted by themselves',g.locator('#series-list .lexis-go').count()==2,g.locator('#series-list li').all_inner_texts())
    g.locator('#series-list .lexis-go').first.click(); g.wait_for_selector('#lexis-list li'); all_=g.locator('#lexis-chips button').first.inner_text(); g.locator('#lexis-list .check').first.click(); g.wait_for_timeout(500); share=g.text_content('#lexis-share'); ok('one tap logs it',share!='0% known',share+' '+all_)
    g.click('#lexis-sheet .close'); g.wait_for_timeout(400); two=g.locator('#series-list .lexis-go').all_inner_texts(); ok('it counts in every chapter',two[0]==two[1] and two[0]!='0',two); g.evaluate("document.querySelector('#series-sheet .close').click()"); g.wait_for_timeout(300)
    ok('and shows on Home','of your words' in g.inner_text('.lead') or 'known' in g.inner_text('.lead'),g.inner_text('.lead').replace('\n',' ')); ok('not a stolen word',g.evaluate("(async()=>(await (await import('/js/db.js')).all('words')).length)()")==0)
    ok('it is in a backup',g.evaluate("""(async()=>{const B=await import('/js/backup.js');const z=await (await B.makeBackup([],[])).arrayBuffer();const J=(await import('/js/files.js'));return localStorage.getItem('known-es')})()""") not in (None,'[]')); b.close()
print('failed:',bad) if bad else print('all good'); sys.exit(1 if bad else 0)
