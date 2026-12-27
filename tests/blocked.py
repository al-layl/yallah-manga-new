"""A website cannot read most sources. The title page has to say so and offer another way."""
import hashlib, json, os, sys, time, pathlib
from playwright.sync_api import sync_playwright
OUT='/tmp/shots2'; os.makedirs(OUT,exist_ok=True)
B="""var SourceBundle={fetchPopular:function(){return [];},
fetchSearch:function(q){var d=host.html.parse(host.http.get(host.baseUrl+'/search?q='+encodeURIComponent(q)));return d.select('a').map(function(a){return {url:a.attr('href'),title:a.text(),thumbnailUrl:'/p.jpg'};});},
getChapterList:function(u){var d=host.html.parse(host.http.get(host.baseUrl+u));return d.select('li').map(function(r){var a=r.selectFirst('a');return {url:a.attr('href'),name:a.text(),chapterNumber:Number(a.attr('n'))};});},
getPageList:function(u){return host.http.getJSON(host.baseUrl+u);}};"""
SHA=hashlib.sha256(B.encode()).hexdigest()
PIC=(pathlib.Path(__file__).resolve().parents[1]/'app/sample/page-1.jpg').read_bytes()
def row(i,**k): return {'id':f's{i}','name':['First Shelf','Second Shelf','Third Shelf','Night Shelf'][i],'runtime':'javascript','version':1,'baseUrl':f'https://s{i}.example.com','jsUrl':'https://bundles.example.com/source.js','lang':'ja','sha256':SHA,**k}
MAN={'name':'Test sources','sources':[row(0),row(1),row(2),row(3,isNsfw=True)]}
def route(rt):
    u=rt.request.url; hdr={'access-control-allow-origin':'*'}
    if 'list.json' in u: b,t=json.dumps(MAN),'application/json'
    elif 'source.js' in u: b,t=B,'text/javascript'
    elif 's2.example' in u: return rt.abort()
    elif '/search' in u: return rt.abort()
    elif '/zz' in u: b,t=('<a href="/t/1">One Piece (Official)</a><a href="/t/9">Something Else</a>' if 'one%20piece' in u.lower() or 'one+piece' in u.lower() else ''),'text/html'
    elif '/t/1' in u:
        n=1130 if 's1.' in u else 40
        b,t='<ul>'+''.join(f'<li><a href="/c/{i}" n="{i}">Chapter {i}</a></li>' for i in range(n,0,-1))+'</ul>','text/html'
    elif '/c/' in u: b,t=json.dumps([{'url':f'/p{i}.jpg'} for i in range(5)]),'application/json'
    elif '.jpg' in u: return rt.fulfill(status=200,headers=hdr,body=PIC,content_type='application/octet-stream')
    else: return rt.abort()
    rt.fulfill(status=200,headers=hdr,body=b,content_type=t)
bad=[]
def check(name,ok,more=''):
    print('ok  ' if ok else 'FAIL',name,more,flush=True)
    if not ok: bad.append(name)
with sync_playwright() as p:
    br=p.chromium.launch(args=['--no-sandbox'])
    c=br.new_context(viewport={'width':402,'height':874},device_scale_factor=2,has_touch=True,is_mobile=True,color_scheme='dark',ignore_https_errors=True); g=c.new_page()
    g.on('pageerror',lambda e:(print('PAGE ERROR',e),bad.append(str(e))))
    c.route('https://*.example.com/**',route)
    g.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8123/'); g.wait_for_selector('#tabs'); g.wait_for_timeout(1200)
    check('dark follows the phone',g.evaluate("document.documentElement.dataset.look")=='dark')
    shot=lambda n:(g.wait_for_timeout(700),g.screenshot(path=f'{OUT}/{n}.png'))
    g.click('[data-tab=discover]'); g.wait_for_selector('.ranked',timeout=20000); g.wait_for_timeout(2500)
    shot('1-discover'); check('ten in the top 10',g.locator('.ranked').count()==10)
    heads=g.locator('.shelf-head h2').all_inner_texts(); print(heads); check('genre rows','Best in comedy' in heads)
    g.evaluate("scrollTo(0,1500)"); g.wait_for_timeout(1500); shot('2-rows'); g.evaluate('scrollTo(0,0)')
    # sources
    g.click('[data-tab=you]'); shot('3-you'); g.click('#you-link'); g.fill('#link','https://lists.example.com/list.json'); g.mouse.click(200,40); g.wait_for_timeout(300)
    check('typed text keeps the sheet open',g.locator('#link-sheet[open]').count()==1)
    g.click('#link-go'); g.wait_for_selector('#sources-sheet[open]'); shot('4-sources')
    check('mature is left out','Enable all 3' in g.inner_text('#sources-all'),g.inner_text('#sources-all')); g.click('#sources-all'); g.click('#ask-yes'); g.wait_for_function("document.getElementById('sources-all').textContent==='All enabled'"); shot('5-enabled')
    g.mouse.click(200,20); g.wait_for_timeout(500); check('tapping outside closes',g.locator('#sources-sheet[open]').count()==0)
    # one piece
    g.click('[data-tab=discover]'); g.fill('#find-title','one piece'); g.wait_for_selector('#discover-body .grid .book',timeout=20000); g.wait_for_timeout(2500); shot('6-search')
    g.locator('#discover-body .grid .book',has_text='One Piece').first.click(); g.wait_for_timeout(250); shot('7-opening')
    g.wait_for_function("document.querySelector('#t-read').textContent==='Add a file'",timeout=30000); g.wait_for_timeout(1500); shot('8-why')
    check('says why',g.is_visible('#t-why') and 'on your PC' in g.inner_text('#t-why'))
    g.click('#t-why button'); g.wait_for_timeout(1500); check('searches again',g.inner_text('#t-read')=='Add a file')
    g.click('#t-read'); g.wait_for_timeout(700); check('offers a file',g.locator('#add-sheet[open]').count()==1)
    br.close()
print('FAILED' if bad else 'PASS',bad); sys.exit(bool(bad))
