# The examples on site/sources.html have to work in the app exactly as they are printed.
import http.server,threading,functools,json,sys,os
from playwright.sync_api import sync_playwright
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def serve(d,port): threading.Thread(target=http.server.ThreadingHTTPServer(('',port),functools.partial(H,directory=os.path.join(R,d))).serve_forever,daemon=True).start()
serve('site',8141); serve('app',8142); bad=0
def ok(n,v,x=''):
    global bad; bad|=not v; print('ok  ' if v else 'FAIL',n,'' if v else x)
PIC=open(os.path.join(R,'app/sample/page-1.jpg'),'rb').read()
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page(); g.goto('http://localhost:8141/sources.html'); ex={i:g.text_content('#'+i) for i in('ex-shelf','ex-many','ex-ext','ex-script')}
    c=b.new_context(); g=c.new_page()
    files={'/shelf.json':ex['ex-shelf'],'/many.json':ex['ex-many'],'/ext.json':ex['ex-ext'],'/corner-comics.js':ex['ex-script'],'/titles.json':json.dumps([{'id':7,'name':'Rain Cat Diary','cover':'/c.jpg'},{'id':8,'name':'Other','cover':'/c.jpg'}]),'/title/7.json':json.dumps([{'id':1,'name':'Chapter 1','number':1}]),'/chapter/1.json':json.dumps(['/1.jpg','/2.jpg'])}
    def answer(r):
        path=r.request.url.split('example.org',1)[1]; h={'access-control-allow-origin':'*'}
        if path in files: r.fulfill(status=200,headers=h,body=files[path])
        elif path.endswith('.jpg'): r.fulfill(status=200,headers={**h,'content-type':'image/jpeg'},body=PIC)
        else: r.fulfill(status=404,headers=h,body='')
    c.route('https://example.org/**',answer); g.goto('http://localhost:8142/'); g.wait_for_timeout(600)
    r=g.evaluate("""async()=>{const S=await import('/js/sources.js');const l=await S.addLink('https://example.org/shelf.json','');const x=l.source||l;const [t]=await S.open(x).titles('');const ch=await S.open(x).chapters(t);return [x.kind,x.name,t.title,ch.map(c=>c.title)]}"""); ok('manga list is taken',r==['list','My shelf','Rain Cat Diary',['Chapter 1','Chapter 2']],r)
    r=g.evaluate("""async()=>{const S=await import('/js/sources.js');const l=await S.addLink('https://example.org/many.json','');return [l.name,l.sources.map(s=>[s.kind,s.name,s.url])]}"""); ok('list of sources is taken',r==['My sources',[['list','My shelf','https://example.org/shelf.json'],['opds','Town library','https://example.org/opds']]],r)
    r=g.evaluate("""async()=>{const S=await import('/js/sources.js'),E=await import('/js/extensions.js');const l=await S.addLink('https://example.org/ext.json','');const x=E.extension(l.sources[0]);await x.verify();
      const all=await x.titles('');const hit=await x.titles('rain');const ch=await x.chapters(hit[0]);const pg=await x.pages(ch[0]);return [all.length,hit.map(t=>t.title),ch.map(c=>[c.title,c.number]),pg.length,(await pg[0]()).type]}"""); ok('script source: titles, search, chapters, pages',r==[2,['Rain Cat Diary'],[['Chapter 1',1]],2,'image/jpeg'],r)
    b.close()
sys.exit(bad)
