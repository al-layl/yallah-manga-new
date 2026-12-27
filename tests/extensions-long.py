"""A long series must list every chapter."""
import threading,http.server,sys,time
sys.path.insert(0,__file__.rsplit('/',1)[0])
import extensions as X
from playwright.sync_api import sync_playwright
B="""var SourceBundle={getChapterList:function(u){var d=host.html.parse(host.http.get(host.baseUrl+u));
return d.select('li').map(function(r){var a=r.selectFirst('a');return {url:a.attr('href'),name:r.selectFirst('.t').text(),date:r.selectFirst('.d').text()};});}};"""
import hashlib
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),X.Handler);threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as p:
  b=p.chromium.launch(args=['--no-sandbox']);c=b.new_context();g=c.new_page()
  def r(rt):
    u=rt.request.url
    n=int(u.split('/')[-1]) if '/s/' in u else 0
    body=B if 'source.js' in u else '<ul>'+''.join(f'<li><a href="/c/{i}">x</a><span class=t>Chapter {i}</span><span class=d>d{i}</span></li>' for i in range(n))+'</ul>'
    rt.fulfill(status=200,headers={'access-control-allow-origin':'*'},body=body)
  c.route('https://*.example.com/**',r);g.goto(f'http://127.0.0.1:{s.server_port}/')
  for n in (50,300,1200):
    t=time.time()
    got=g.evaluate("""async([n,sha])=>{const {extension}=await import('/js/extensions.js');
    const x=extension({url:'https://catalog.example.com',jsUrl:'https://bundles.example.com/source.js',sha256:sha,rateLimitMs:500,options:{}});
    try{const r=await x.chapters({id:'/s/'+n});return r.length+' ok, last '+r.at(-1).title}catch(e){return 'ERROR '+e.message}}""",[n,hashlib.sha256(B.encode()).hexdigest()])
    print(n,got,f'{time.time()-t:.1f}s'); assert got==f'{n} ok, last Chapter {n-1}'
  b.close()
