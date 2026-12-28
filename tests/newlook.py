"""Discover, the title page and sources, with live AniList titles and two made-up sources. Pictures go to /tmp/shots."""
import hashlib, json, os, sys, time, pathlib
from playwright.sync_api import sync_playwright
OUT='/tmp/shots'; os.makedirs(OUT,exist_ok=True)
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
    elif '/search' in u: b,t=('<a href="/t/1">One Piece (Official)</a><a href="/t/9">Something Else</a>' if 'one%20piece' in u.lower() or 'one+piece' in u.lower() else ''),'text/html'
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
    g.wait_for_function("document.querySelector('#t-read').textContent.includes('Start reading')",timeout=60000); g.wait_for_timeout(1500); shot('8-title')
    check('the longest copy is chosen',g.inner_text('#t-source-name')=='Second Shelf',g.inner_text('#t-source-name')); check('every chapter counted','1130' in g.inner_text('#t-facts'),g.inner_text('#t-facts').replace('\n',' '))
    print('tabs',g.locator('#t-tabs button').all_inner_texts())
    g.click('#t-tabs button:has-text("Chapters")'); g.wait_for_timeout(500); check('all rows listed',g.locator('.chapters li').count()==1130); shot('9-chapters')
    g.click('[aria-label="Select chapters"]'); g.locator('.c-name').nth(0).click(); g.locator('.c-name').nth(1).click(); shot('10-select'); g.click('#t-pick button:has-text("Mark read")'); g.wait_for_timeout(400); check('marked read',g.locator('.chapters li.seen').count()==2)
    g.click('#t-tabs button:has-text("Characters")'); g.wait_for_timeout(2500); shot('11-characters'); g.click('#t-tabs button:has-text("Similar")'); g.wait_for_timeout(2500); shot('12-similar')
    g.click('#t-source'); g.wait_for_timeout(2500); shot('13-copies'); g.locator('#copies-list button',has_text='First Shelf').click(); g.wait_for_timeout(400); check('changed source','40' in g.inner_text('#t-facts'))
    g.click('#t-tabs button:has-text("Chapters")'); g.click('[aria-label^="Newest first"]'); g.locator('.c-save').first.click(); g.wait_for_function("document.querySelector('.c-save').disabled",timeout=30000); check('downloaded one',True)
    g.click('#t-tabs button:has-text("Overview")'); g.evaluate("document.getElementById('t-scroll').scrollTop=0"); g.click('#t-read'); g.wait_for_selector('#reader:not([hidden])',timeout=30000); check('reader opens',True)
    g.wait_for_timeout(800)
    if g.locator('#ask[open]').count(): g.click('#ask-no')
    g.click('#stage',position={'x':200,'y':430}); g.wait_for_timeout(400); g.click('#close-reader'); g.wait_for_timeout(600); check('back on the title page',g.locator('#title-page:not([hidden])').count()==1); check('continue shown','Continue' in g.inner_text('#t-read'),g.inner_text('#t-read'))
    g.evaluate("document.documentElement.dataset.look='light'"); shot('14-title-light')
    g.click('#t-back'); g.wait_for_timeout(500); check('back leaves',g.locator('#title-page[hidden]').count()==1); g.click('[data-tab=library]'); shot('15-home-light')
    h=g.locator('#hero .lead').inner_text(); check('shown on Home, once','One Piece' in h and g.locator('#mine-row .book',has_text='One Piece').count()==0 and g.locator('#shelf .book',has_text='One Piece').count()==1,h.replace('\n',' '))
    g.click('[data-tab=discover]'); g.fill('#find-title',''); g.wait_for_selector('.ranked'); g.wait_for_timeout(1500); shot('16-discover-light')
    br.close()
print('FAILED' if bad else 'PASS',bad); sys.exit(bool(bad))
