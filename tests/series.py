# Titles from a source: how far you have read, after the anime, new chapters, saving ahead, clearing, Suwayomi and MangaUpdates.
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
    b=p.chromium.launch(); c=b.new_context(viewport={'width':430,'height':900},device_scale_factor=2); fonts.use(c)
    c.route('**/relay?url=*',relay); c.route(re.compile(r'localhost:8123/(\?.*)?$'),page)
    c.route('https://graphql.anilist.co/**',lambda r:r.fulfill(body=json.dumps(answer(r.request.url,'POST',r.request.post_data)),content_type='application/json'))
    g=c.new_page(); g.on('pageerror',lambda e:(print('ERR',e),bad.append('error'))); g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.wait_for_timeout(500); g.screenshot(path='/tmp/s-start.png')
    ev=lambda t:g.evaluate(t); titles=lambda:ev("(async()=>(await (await import('/js/db.js')).all('titles')))()")
    # Suwayomi
    g.click('[data-tab=you]'); g.click('#you-library'); g.locator('#kinds button',has_text='Suwayomi').click(); g.fill('#address','localhost:4567'); g.select_option('#connect-lang','en'); g.click('#connect-go'); g.wait_for_timeout(1500)
    ok('Suwayomi connects',not g.is_visible('#connect-sheet'),g.text_content('#connect-status'))
    src=ev("(async()=>{const s=await import('/js/sources.js');const src=s.connected()[0];const t=await s.open(src).titles('storm');const {openOwn}=await import('/js/title.js');openOwn(src,t[0]);return t.length})()"); ok('its library is listed',src==1); g.wait_for_timeout(2500)
    ok('chapters are found','20' in g.text_content('#t-facts'),g.text_content('#t-facts')); g.screenshot(path='/tmp/s-title.png')
    # after the anime
    rows=[x.split('\n')[0] for x in g.locator('#t-body .rows .set').all_inner_texts()]; ok('after the anime',any('Season 1 ends at chapter 7' in r for r in rows) and any('Movie ends at chapter 12' in r for r in rows),rows)
    # how far
    g.locator('[aria-label="How far have you read?"]').first.click(); g.wait_for_timeout(600); ok('five volumes',g.locator('.spine').count()==5); g.locator('.spine').nth(1).click(); g.wait_for_timeout(500); ok('end of volume 2',g.text_content('#far-number')=='8' and g.text_content('#far-where')=='End of volume 2',g.text_content('#far-where')); g.click('#far-extra'); g.wait_for_timeout(300); ok('one more',g.text_content('#far-go')=='Mark 9 read',g.text_content('#far-go')); g.screenshot(path='/tmp/s-far.png'); g.click('#far-go'); g.wait_for_timeout(800)
    t=titles()[0]; ok('nine are read',len(t['read'])==9 and len(t['marks'])==20,len(t['read'])); ok('goes on with the tenth','ch. 10' in g.text_content('#t-read'),g.text_content('#t-read'))
    # going back takes them off
    g.locator('[aria-label="How far have you read?"]').first.click(); g.wait_for_timeout(500); g.locator('.spine').nth(0).click(); g.wait_for_timeout(300); ok('says it goes back',g.text_content('#far-go')=='Go back to 4',g.text_content('#far-go')); g.click('#far-go'); g.wait_for_timeout(600); ok('four are read',len(titles()[0]['read'])==4)
    # synopsis is there
    ok('synopsis','old map' in g.text_content('#t-body'),g.text_content('#t-body')[:90])
    for lang,dial in (('es',''),('ar','PS')):
        ev(f"(()=>{{const l=document.getElementById('language');l.value='{lang}';l.dispatchEvent(new Event('change'));const d=document.getElementById('dialect');d.value='{dial}';d.dispatchEvent(new Event('change'))}})()"); g.locator('#t-tabs button').nth(1).click(); g.locator('#t-tabs button').first.click(); g.wait_for_timeout(300); g.locator('#t-body section .plain').first.click(); g.wait_for_function("document.querySelector('.about').lang!=='en'",timeout=90000); ok(f'synopsis in {lang}{dial}',True,g.text_content('.about')); g.locator('#t-body section .plain').first.click(); g.wait_for_timeout(300); ok('and back','old map' in g.text_content('.about'))
    ev("(()=>{const l=document.getElementById('language');l.value='en';l.dispatchEvent(new Event('change'))})()")
    # reading, saving ahead, next chapter from the source, clearing
    ev("localStorage.setItem('save-ahead','on')"); g.click('#t-read'); g.wait_for_timeout(9000); names=ev("(async()=>(await (await import('/js/db.js')).all('books')).map(b=>b.part).filter(Boolean).sort())()"); ok('three are saved ahead',len(names)==4,names)
    ev("localStorage.setItem('clear-read','on')"); 
    for _ in range(3): g.keyboard.press('ArrowLeft'); g.wait_for_timeout(900)
    g.wait_for_timeout(1500); ok('on to the next from the source','Ch. 6' in g.text_content('#reader-title'),g.text_content('#reader-title')); names=ev("(async()=>(await (await import('/js/db.js')).all('books')).map(b=>b.part).filter(Boolean).sort())()"); ok('the finished one was cleared','Vol. 2 Ch. 5' not in names,names); ok('and stays read','#5' in titles()[0]['read'])
    ev("document.getElementById('close-reader').click()"); g.wait_for_timeout(900)
    # MangaUpdates
    g.click('#t-back'); g.wait_for_timeout(700); g.click('[data-tab=you]'); g.click('#you-tracking'); g.wait_for_timeout(400); g.evaluate("document.getElementById('more-sites').open=true"); g.locator('#tracking button',has_text='MangaUpdates').first.click(); g.fill('#list-person','me'); g.fill('#list-password','no'); g.click('#list-go'); g.wait_for_timeout(700); ok('a wrong password is refused','did not accept' in g.text_content('#list-status'),g.text_content('#list-status')); g.fill('#list-password','pw'); g.click('#list-go'); g.wait_for_timeout(9000)
    ok('MangaUpdates moved up',mu['kept'] and mu['kept']['status']['chapter']==5 and mu['kept']['list_id']==0,mu['kept']); ok('password is not kept','pw' not in json.dumps(ev("(async()=>(await (await import('/js/db.js')).all('lists')))()")).replace('"pwd','') )
    # it never goes down, and the end makes it complete
    ev("""(async()=>{const s=await import('/js/shelves.js');const t=s.added()[0];await s.change(t.work,{read:Object.fromEntries(Array.from({length:20},(_,i)=>['#'+(i+1),1]))});const p=await import('/js/progress.js');await p.sync([],s.added())})()"""); g.wait_for_timeout(300); ok('finished is Complete there',mu['kept']['list_id']==2 and mu['kept']['status']['chapter']==20,mu['kept'])
    ev("""(async()=>{const s=await import('/js/shelves.js');const t=s.added()[0];await s.change(t.work,{read:{'#1':1}});const p=await import('/js/progress.js');await p.sync([],s.added())})()"""); ok('and never goes down',mu['kept']['status']['chapter']==20)
    # new chapters
    chapters.append({'id':21,'name':'Vol. 6 Ch. 21','chapterNumber':21,'sourceOrder':21}); chapters.append({'id':22,'name':'Vol. 6 Ch. 22','chapterNumber':22,'sourceOrder':22})
    ev("localStorage.setItem('save-new','on')"); g.click('[data-tab=library]'); g.wait_for_timeout(500); g.click('#bell'); g.wait_for_timeout(300); g.click('#news-check'); g.wait_for_timeout(5000); ok('new chapters are news','2 new chapters' in g.inner_text('#news-list') and g.text_content('#bell-count')=='2',g.inner_text('#news-list')); g.screenshot(path='/tmp/s-news.png')
    names=ev("(async()=>(await (await import('/js/db.js')).all('books')).map(b=>b.part).filter(Boolean).sort())()"); ok('and were saved','Vol. 6 Ch. 21' in names and 'Vol. 6 Ch. 22' in names,names)
    g.locator('#news-list button').first.click(); g.wait_for_timeout(2500); g.click('#t-back'); g.wait_for_timeout(800); ok('seen, so the bell is quiet',not g.is_visible('#bell-count')); ok('unread count on the cover',g.text_content('#shelf .unread')=='21',g.text_content('#shelf .unread')); g.screenshot(path='/tmp/s-home.png')
    b.close()
print('failed:',bad) if bad else print('all good'); sys.exit(1 if bad else 0)
