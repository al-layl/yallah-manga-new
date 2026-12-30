"""What a warm phone still does, on a made-up phone whose model writes slowly: pages ahead, turning the page in the
middle of an answer, half answers, going back, and the way down from hot. Needs nothing but the app's own files."""
import http.server,json,os,re,socketserver,sys,threading,time,io,zipfile
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
here=os.path.dirname(os.path.abspath(__file__)); ROOT=next(p for p in(os.path.join(here,'../app'),'/home/claude/al-layl/yallah-manga-new/app') if os.path.exists(p+'/index.html'))
bad=[]
def ok(name,yes,more=''):
    print('ok  ' if yes else 'BAD ',name,more)
    if not yes: bad.append(name)
P=dict(heat=0,slow=.12,cut=None); log=[] # every question: { page, start, end, lines, given }
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=ROOT,**k)
    def log_message(s,*a): pass
    def do_GET(s):
        if s.path.split('?')[0]=='/':
            t=open(ROOT+'/index.html',encoding='utf8').read().replace('<html lang="en">','<html lang="en" data-native="ios" data-key="k">').encode(); s.send_response(200); s.send_header('Content-Type','text/html; charset=utf-8'); s.end_headers(); return s.wfile.write(t)
        super().do_GET()
    def do_POST(s):
        body=s.rfile.read(int(s.headers.get('Content-Length',0))); what=s.path.split('?')[0].removeprefix('/native/')
        if what=='brain': return s.give(json.dumps({'models':[{'name':'light','size':3.1e9,'fits':True,'have':True}],'heat':P['heat'],'hot':P['heat']>1,'saver':False,'room':9e10,'memory':6e9}).encode())
        if what!='think': return s.give(b'',200 if what in('awake','look') else 404)
        q=json.loads(body); page=re.search(r'page (\w+)',q['prompt'].split('Translate:')[-1]); lines=re.findall(r'^\[(\d+)\] (.*)$',q['prompt'].split('Translate:')[-1].split('<turn|>')[0],re.M)
        given=len(re.findall(r'^\[\d+\]',q['prompt'].rsplit('<|turn>model',1)[-1],re.M)); me=dict(page=page and page[1],start=time.time(),end=0,wrote=0,given=given,heat=P['heat']); log.append(me)
        s.send_response(200); s.send_header('Content-Type','text/plain'); s.send_header('Connection','close'); s.end_headers(); s.close_connection=True
        try:
            for n,t in lines[given:]:
                time.sleep(P['slow'])
                if P['cut'] and me['wrote']==P['cut'][0]: s.wfile.write(f'[{n}] Esto se cor'.encode()+b'\x05'+P['cut'][1].encode()); P['cut']=None; me['end']=time.time(); me['cut']=True; return
                s.wfile.write(f'[{n}] Esta es la línea {t.split()[1]} de la página {me["page"]}, entera.\n'.encode()); s.wfile.flush(); me['wrote']+=1
            s.wfile.write(b'\x04{"in":200,"out":90,"read":400,"write":3000}')
        except OSError: me['gone']=True
        me['end']=time.time()
    def give(s,b,code=200): s.send_response(code); s.send_header('Content-Length',str(len(b))); s.end_headers(); s.wfile.write(b)
class S(socketserver.ThreadingMixIn,http.server.HTTPServer): daemon_threads=True; allow_reuse_address=True
threading.Thread(target=S(('127.0.0.1',8137),H).serve_forever,daemon=True).start()
def book():
    b=io.BytesIO(); z=zipfile.ZipFile(b,'w')
    for i in range(8):
        im=Image.new('RGB',(400,600),'white'); ImageDraw.Draw(im).rectangle((20,20,380,580),outline='black',width=4); f=io.BytesIO(); im.save(f,'PNG'); z.writestr(f'{i:02}.png',f.getvalue())
    z.close(); return b.getvalue()
SEED="""async()=>{const {get,put}=await import('/js/db.js');const db=await new Promise(r=>{const q=indexedDB.open('yallamanga');q.onsuccess=()=>r(q.result)});const all=await new Promise(r=>{db.transaction('pages').objectStore('pages').getAll().onsuccess=e=>r(e.target.result)});
 const books=await new Promise(r=>{db.transaction('books').objectStore('books').getAll().onsuccess=e=>r(e.target.result)});const mine=books.find(b=>b.title==='Warm').id;const name='ABCDEFGH';let k=0;for(const p of all.filter(p=>p.id.startsWith(mine+':'))){const n=Number(p.id.split(':').at(-1));p.v=VERSION;p.bubbles=[...Array(6)].map((_,i)=>({id:`b${i}`,panel:0,text:`Line ${i+1} on page ${name[n]} is here, all of it.`,x:.1,y:.05+i*.15,w:.8,h:.12,ink:{x:.2,y:.07+i*.15,w:.6,h:.08},letter:.02,confidence:99}));await put('pages',p);k++}return k}"""
version=re.search(r'PAGE_VERSION = (\d+)',open(ROOT+'/js/reader.js',encoding='utf8').read())[1]
PAGE="async(n)=>{const db=await new Promise(r=>{const q=indexedDB.open('yallamanga');q.onsuccess=()=>r(q.result)});const all=await new Promise(r=>{db.transaction('pages').objectStore('pages').getAll().onsuccess=e=>r(e.target.result)});const p=all.find(p=>p.bubbles?.[0]?.text.includes(`on page ${'ABCDEFGH'[n]} `));return p.bubbles.map(b=>[b.translations?.['es-ES']||'',b.matches?.['es-ES']?.by||''])}"
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox'])
    def open_book(heat):
        P.update(heat=heat,cut=None); log.clear(); c=b.new_context(viewport={'width':393,'height':852}); g=c.new_page(); g.on('pageerror',lambda e:(print('ERR',str(e)[:300]),bad.append('page error')))
        g.goto('http://127.0.0.1:8137/'); g.wait_for_selector('.book'); g.evaluate("localStorage.setItem('target','es-ES')"); g.reload(); g.wait_for_selector('.book')
        g.click('#add'); g.click('#add-files'); g.set_input_files('#files',[{'name':'Warm.cbz','mimeType':'application/zip','buffer':book()}]); g.wait_for_timeout(300); g.select_option('#lang','en'); g.click('#import-go'); g.wait_for_timeout(1200); ok('seeded',g.evaluate(SEED.replace('VERSION',version))==8)
        g.reload(); g.wait_for_selector('.book'); g.locator('#shelf .book',has_text='Warm').first.click(); return g
    def turn(g,times=1):
        for _ in range(times): g.keyboard.press('ArrowRight'); g.wait_for_timeout(60)
    def pages(): return [l['page'] for l in log]
    until=lambda f,s=12:next((True for _ in range(int(s*10)) if f() or time.sleep(.1)),False)

    g=open_book(0); until(lambda:len(log)>=3 and log[2]['end']); time.sleep(2.2)
    ok('cool: the page in view, then two ahead, and no more',pages()==['A','B','C'],pages()); ok('one at a time',all(x['end']<=y['start']+.01 for x,y in zip(log,log[1:])))
    ok('a rest before a page nobody sees yet',log[1]['start']-log[0]['end']>.7,round(log[1]['start']-log[0]['end'],2))
    n=len(log); g.keyboard.press('ArrowRight'); g.wait_for_timeout(300); g.keyboard.press('ArrowLeft'); time.sleep(2.5); ok('nothing is done twice when going back',not [x for x in pages()[n:] if x in 'ABC'],pages()[n:])
    g.context.close()

    g=open_book(1); until(lambda:len(log)>=2 and log[1]['end'],15); time.sleep(5); ok('warm: one ahead',pages()==['A','B'],pages()); ok('after a longer rest',log[1]['start']-log[0]['end']>3.8,round(log[1]['start']-log[0]['end'],2)); g.context.close()

    g=open_book(2); until(lambda:log and log[0]['end']); time.sleep(4); ok('hot: only the page in view',pages()==['A'],pages())
    turn(g,3); until(lambda:len(log)>1 and log[1]['end']); time.sleep(1); ok('pages that are only flipped past cost nothing',pages()==['A','D'],pages()); g.context.close()

    # Turning the page in the middle of an answer.
    P['slow']=.5; g=open_book(0); until(lambda:log and log[0]['wrote']>=2); at=time.time(); turn(g); until(lambda:len(log)>1)
    ok('the page in view does not wait for the old one',log[1]['page']=='B' and log[1]['start']-at<1.2,(log[1]['page'],round(log[1]['start']-at,2))); time.sleep(1); ok('and the old answer is stopped',log[0].get('gone') and log[0]['wrote']<6,log[0]['wrote'])
    kept=[t for t,by in g.evaluate(PAGE,0) if t]; ok('lines that were done are kept',2<=len(kept)<6 and all(t.endswith('entera.') for t in kept),len(kept)); P['slow']=.05
    until(lambda:log[1]['end']); n=len(log); g.keyboard.press('ArrowLeft'); until(lambda:any(l['page']=='A' and l['end'] for l in log[n:])); a=[l for l in log[n:] if l['page']=='A'][0]; ok('coming back asks only for the rest',a['given']==len(kept) and a['wrote']==6-len(kept),(a['given'],a['wrote'])); time.sleep(.5)
    ok('and the page is whole',all(t for t,_ in g.evaluate(PAGE,0))); g.context.close(); P['slow']=.12

    log.clear(); g=open_book(3); time.sleep(3); ok('far too hot: the model is left alone',log==[],pages())
    done=g.evaluate(PAGE,0); said=g.text_content('#status') or ''; ok('the quick translator steps in, or says that it cannot',all(t for t,_ in done) or 'translator' in said,said); ok('and what it did is marked as such',all(by=='' for _,by in done))
    P['heat']=0; time.sleep(1); turn(g); time.sleep(3); ok('it does not jump back at once',log==[] ,pages()); g.context.close()
    r=None
    g=b.new_page(); g.goto('http://127.0.0.1:8137/'); r=g.evaluate("""async()=>{const {felt}=await import('/js/brain.js');const out=[];let t=1e6;for(const [heat,after] of [[2,0],[1,5e3],[2,3e3],[1,1e3],[1,59e3],[1,2e3],[0,1e3],[0,21e3],[3,1],[0,1],[0,91e3],[0,61e3],[0,21e3]]){t+=after;out.push(felt(heat,t))}return out}"""); ok('down slowly, up at once',r==[2,2,2,2,2,1,1,0,3,3,2,1,0],r)
    g.close()
    # The model runs out of room in the middle of a line.
    P['slow']=.1
    c=b.new_context(viewport={'width':393,'height':852}); g=c.new_page(); g.goto('http://127.0.0.1:8137/'); g.wait_for_selector('.book')
    r=g.evaluate("""async()=>{const {asker}=await import('/js/brain.js');const {translateScene}=await import('/js/scene.js');window.L=[...Array(6)].map((_,i)=>({id:'b'+i,text:`Line ${i+1} on page Z is here, all of it.`,from:'en'}));return 1}""")
    P['cut']=(3,'short'); log.clear(); r=g.evaluate("""async()=>{const {asker}=await import('/js/brain.js');const {translateScene}=await import('/js/scene.js');const d=await translateScene(L,'es-ES',asker('light'));return L.map(l=>d.said.get(l.id))}"""); ok('no half line is taken for a whole one',all(t and t.endswith('entera.') for t in r),r); ok('only the rest is asked again',[l['given'] for l in log]==[0,3],[l['given'] for l in log])
    P['cut']=(2,'memory'); log.clear(); r=g.evaluate("""async()=>{const {asker}=await import('/js/brain.js');const {translateScene}=await import('/js/scene.js');const seen=[];try{await translateScene(L,'es-ES',asker('light'),{},(id,t)=>seen.push(t));return ['no error']}catch(e){return [e.why,...seen]}}"""); ok('stopped for memory: an error, and the whole lines so far',r[0]=='memory' and len(r)==3 and all(t.endswith('entera.') for t in r[1:]),r)
    b.close()
print('failed:',bad) if bad else print('all good'); sys.exit(1 if bad else 0)
