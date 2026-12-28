# The download button beside every chapter, on the title's page and in the reader's own list, and pages that follow the finger.
# Every other site is played by this script, in the shapes their real answers have.
import sys,json,re,os,subprocess; sys.path.insert(0,'/tmp')
from urllib.parse import urlparse,parse_qs,unquote
import fonts
from playwright.sync_api import sync_playwright
subprocess.run(['python3',os.path.join(os.path.dirname(__file__),'comics.py')],check=True)
import zipfile; PIC=zipfile.ZipFile('/tmp/k/Storm Night, Chapter 1.cbz').read('001.jpg')
bad=[]
def ok(name,yes,more=''):
    print('ok  ' if yes else 'BAD ',name,more)
    if not yes: bad.append(name)
chapters=[{'id':i,'name':f'Vol. {(i-1)//4+1} Ch. {i}','chapterNumber':i,'sourceOrder':i} for i in range(1,21)]
mu={'kept':None,'log':[],'wait':True}
PAGEINFO={'hasNextPage':False}
WORK={'id':77,'title':{'english':'Storm Night','romaji':'Arashi no Yoru','native':'嵐の夜'},'synonyms':[],'format':'MANGA','countryOfOrigin':'JP','status':'FINISHED','chapters':20,'genres':['Action'],'description':'A boy finds an old map. He runs away with his friend.','coverImage':{'large':'','color':'#335577'},'startDate':{'year':2020},'averageScore':80}
def answer(url,method,body):
    u=urlparse(url); q=json.loads(body) if body and body[:1] in '{[' else {}
    if u.path=='/api/graphql':
        t=q['query']
        if 'mangas' in t: return {'data':{'mangas':{'nodes':[{'id':5,'title':'Storm Night','author':'K','genre':['Action'],'thumbnailUrl':'/api/v1/manga/5/thumbnail','source':{'lang':'en'},'chapters':{'totalCount':len(chapters)}}]}}}
        if 'fetchChapterPages' in t: return {'data':{'fetchChapterPages':{'pages':[f'/api/v1/manga/5/chapter/1/page/{i}' for i in range(3)]}}}
        if 'manga(' in t: return {'data':{'manga':{'chapters':{'nodes':chapters}}}}
    if u.path.startswith('/api/v1/manga/5'): return PIC
    if u.netloc=='graphql.anilist.co' and ':Page(' in q.get('query',''): return {'data':{a:{'media':[{**WORK,'id':1000+i*50+k,'title':{'english':f'{a} {k}'}} for k in range(12)]} for i,a in enumerate(re.findall(r'(\w+):Page\(',q['query']))}}
    if u.netloc=='graphql.anilist.co': return {'data':{'Page':{'pageInfo':PAGEINFO,'media':[WORK]},'Media':{**WORK,'staff':{'edges':[]},'characters':{'edges':[]},'recommendations':{'nodes':[]}}}}
    if u.netloc=='api.mangaupdates.com':
        p=u.path[3:]; mu['log'].append((method,p,q))
        if p=='/account/login': return {'status':'success','reason':'ok','context':{'session_token':'tok','uid':9}} if q.get('password')=='pw' else (401,{'status':'exception','reason':'no'})
        if p=='/account/profile': return {'user_id':9,'username':'reader'}
        if p=='/lists': return [{'list_id':0,'title':'Reading List','type':'read'},{'list_id':2,'title':'Complete','type':'complete'}]
        if re.match(r'/lists/\d+/search',p): return {'total_hits':0,'page':1,'per_page':100,'results':[]}
        if p=='/series/search': return {'total_hits':1,'results':[{'record':{'series_id':123,'title':'Storm Night','url':'https://www.mangaupdates.com/series/x/storm-night','type':'Manga','year':'2020'},'hit_title':'Storm Night'}]}
        if p=='/series/123': return {'series_id':123,'title':'Storm Night','url':'https://www.mangaupdates.com/series/x/storm-night','status':'5 Volumes (Complete)','completed':True,'latest_chapter':20,'image':{'url':{'thumb':''}},'anime':{'start':'Vol 1, Chap 1 (S1)','end':'Vol 2, Chap 7 (S1) / Vol 3, Chap 12 (Movie)'}}
        if p=='/lists/series/123': return mu['kept'] or (404,{'status':'exception'})
        if p=='/lists/series': mu['kept']={'series':{'id':123},'list_id':q[0]['list_id'],'status':{'volume':1,'chapter':1}}; return {'status':'success'}
        if p=='/lists/series/update':
            if mu['wait']: mu['wait']=False; return (412,{'status':'exception','reason':'Five second update delay'})
            mu['kept'].update(list_id=q[0]['list_id'],status=q[0]['status']); return {'status':'success'}
    return (404,{})
def relay(route):
    r=route.request; url=parse_qs(urlparse(r.url).query)['url'][0]; a=answer(url,r.method,r.post_data or ''); code=200
    if isinstance(a,tuple): code,a=a
    route.fulfill(status=code,body=a if isinstance(a,bytes) else json.dumps(a),content_type='image/jpeg' if isinstance(a,bytes) else 'application/json')
def page(route):
    r=route.fetch(); route.fulfill(response=r,body=r.text().replace('<html lang="en">','<html lang="en" data-relay="/relay" data-key="k">'))
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2); fonts.use(c)
    c.route('**/relay?url=*',relay); c.route(re.compile(r'localhost:8123/(\?.*)?$'),page)
    c.route('https://graphql.anilist.co/**',lambda r:r.fulfill(body=json.dumps(answer(r.request.url,'POST',r.request.post_data)),content_type='application/json'))
    g=c.new_page(); g.on('pageerror',lambda e:(print('ERR',e),bad.append('error'))); g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.wait_for_timeout(500); g.screenshot(path='/tmp/s-start.png')
    ev=lambda t:g.evaluate(t); titles=lambda:ev("(async()=>(await (await import('/js/db.js')).all('titles')))()")
    # Suwayomi
    g.click('[data-tab=you]'); g.click('#you-library'); g.locator('#kinds button',has_text='Suwayomi').click(); g.fill('#address','localhost:4567'); g.select_option('#connect-lang','en'); g.click('#connect-go'); g.wait_for_timeout(1500)
    ok('Suwayomi connects',not g.is_visible('#connect-sheet'),g.text_content('#connect-status'))
    src=ev("(async()=>{const s=await import('/js/sources.js');const src=s.connected()[0];const t=await s.open(src).titles('storm');const {openOwn}=await import('/js/title.js');openOwn(src,t[0]);return t.length})()"); ok('its library is listed',src==1); g.wait_for_timeout(2500)
    ok('chapters are found','20' in g.text_content('#t-facts'),g.text_content('#t-facts')); g.screenshot(path='/tmp/s-title.png')
    first=g.locator('#t-body .c-save'); n=first.count(); ok('every chapter on the page has a button',n>4,n); g.screenshot(path='/tmp/d-title.png')
    saved=lambda:sorted(ev("(async()=>(await (await import('/js/db.js')).all('books')).map(b=>b.part).filter(Boolean))()"))
    g.evaluate("(()=>{const l=[...document.querySelectorAll('#t-body .c-save')];l[0].click();l[1].click();l[2].click();l[2].click();window.now3=l.slice(0,3).map(b=>b.dataset.state)})()"); states=g.evaluate("now3||[...document.querySelectorAll('#t-body .c-save')].slice(0,3).map(b=>b.dataset.state)"); ok('one downloads, one waits, one was taken off again',states==['busy','waiting','free'],states); g.screenshot(path='/tmp/d-busy.png')
    g.wait_for_timeout(3500); g.locator('#t-body .c-save').first.scroll_into_view_if_needed(); g.screenshot(path='/tmp/d-have.png'); ok('both are here',len(saved())==2,saved()); states=g.evaluate("[...document.querySelectorAll('#t-body .c-save')].slice(0,3).map(b=>b.dataset.state)"); ok('and marked',states==['have','have','free'],states)
    # In the reader
    ev("localStorage.setItem('swipe','down')"); g.click('#t-read'); g.wait_for_selector('#reader:not([hidden])'); g.wait_for_timeout(2500); ev("document.getElementById('reader-title').click()"); g.wait_for_timeout(900)
    lines=g.locator('#chapters-list .chapter-line'); ok('the list in the reader has them too',lines.count()==20 and g.locator('#chapters-list .c-save').count()==20,lines.count())
    lines.nth(4).locator('.c-save').click(); g.wait_for_timeout(1800); ok('downloaded from there','On this device' in lines.nth(4).inner_text() and len(saved())==4,(lines.nth(4).inner_text(),saved())); ok('the reader stayed where it was',g.is_visible('#chapters-sheet')); g.screenshot(path='/tmp/d-reader.png'); g.keyboard.press('Escape'); g.wait_for_timeout(500)
    # A page from top to bottom goes with the finger
    ev("document.documentElement.dataset.x=1"); at=lambda:g.evaluate("document.getElementById('page').getBoundingClientRect().top"); y=at(); g.mouse.move(200,600); g.mouse.down()
    for k in range(1,9): g.mouse.move(200,600-k*20)
    moved=at()-y; ok('the page follows',-162<moved<-158,moved)
    g.evaluate("""()=>{window.seen=[];const t0=performance.now();const f=()=>{const o=document.querySelector('.turning');const p=document.getElementById('page').getBoundingClientRect().top;seen.push([Math.round(performance.now()-t0),o?+getComputedStyle(o).opacity:null,Math.round(p)]);if(performance.now()-t0<900)requestAnimationFrame(f)};f()}""")
    g.mouse.up(); g.wait_for_timeout(1000); seen=g.evaluate('seen'); shown=[s[0] for s in seen if s[1] is not None and s[1]>0.05]; turning=[s for s in seen if s[1] is not None]
    ok('the old page fades out fast',shown and shown[-1]-turning[0][0]<220,seen[:40]); ok('and the new one ends in its place',abs(seen[-1][2]-y)<2,(y,seen[-1])); ok('page two',ev("document.getElementById('page-image').alt")=='Page 2')
    print('   old page visible for',shown[-1]-turning[0][0] if shown else None,'ms')
    g.mouse.move(200,300); g.mouse.down(); g.mouse.move(200,320); g.mouse.move(200,335); g.mouse.up(); g.wait_for_timeout(400); ok('a small nudge comes back',abs(at()-y)<2 and ev("document.getElementById('page-image').alt")=='Page 2',at())
    # Discover keeps what it has
    ev("document.getElementById('close-reader').click()"); g.wait_for_timeout(900); g.click('#t-back'); g.wait_for_timeout(700); g.click('[data-tab=discover]'); g.wait_for_timeout(2000); g.screenshot(path='/tmp/d-discover.png')
    ev("(()=>{const s=document.querySelector('#discover-body .shelf');if(s)s.dataset.same='1'})()"); g.click('[data-tab=library]'); g.wait_for_timeout(700); g.click('[data-tab=discover]'); g.wait_for_timeout(900); ok('Discover is not drawn again',ev("!!document.querySelector('#discover-body [data-same]')"),g.inner_text('#discover-body')[:120])
    b.close()
print('bad:',bad); sys.exit(bool(bad))
