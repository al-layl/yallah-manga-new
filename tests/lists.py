"""Signing in without typing an ID, coming back from AniList, what a list says about a title, and quick changes."""
import json,re,sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
bad=[]
def ok(n,yes,more=''):
    print('ok  ' if yes else 'BAD ',n,more)
    if not yes: bad.append(n)
S={'date':[('Tall Tower',2,'CURRENT',11,95)]}
def med(i,n): return {'id':i,'idMal':i+5000,'title':{'english':n,'romaji':n,'native':None},'synonyms':[],'format':'MANGA','countryOfOrigin':'JP','status':'RELEASING','chapters':20,'averageScore':80,'genres':['Action'],'startDate':{'year':2020},'coverImage':{'extraLarge':'','large':''},'bannerImage':None,'isAdult':False}
def ani(q):
    t=q['query']
    if 'favourites' in t: return {'User':{'favourites':{'manga':{'nodes':[]}}}}
    if 'MediaListCollection' in t: return {'MediaListCollection':{'lists':[{'isCustomList':False,'entries':[{'status':s,'progress':p,'progressVolumes':2,'updatedAt':1790000000,'score':sc,'repeat':1,'notes':'The tower chapter!','startedAt':{'year':2026,'month':3,'day':4},'completedAt':{'year':None,'month':None,'day':None},'media':med(i,n)} for n,i,s,p,sc in S['date']]}]}}
    if 'Viewer' in t: return {'Viewer':{'id':9,'name':'reader'}}
    if 'id_in' in t or 'idMal_in' in t: return {'Page':{'media':[med(i,n) for n,i,*_ in S['date']]}}
    return {'Page':{'pageInfo':{'hasNextPage':False},'media':[]},'Media':{**med(2,'Tall Tower'),'description':'','staff':{'edges':[]},'characters':{'edges':[]},'recommendations':{'nodes':[]}}}
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':430,'height':900},device_scale_factor=2); fonts.use(c)
    c.route('**/app-ids.json',lambda r:r.fulfill(body='{"mal":"m1","anilist":"a1","anilistReturns":"a2"}',content_type='application/json'))
    c.route('https://graphql.anilist.co/**',lambda r:r.fulfill(body=json.dumps({'data':ani(json.loads(r.request.post_data))}),content_type='application/json'))
    away=[]; c.route(re.compile(r'https://(anilist\.co|myanimelist\.net)/.*'),lambda r:(away.append(r.request.url),r.fulfill(body='<h1>site</h1>',content_type='text/html')))
    c.add_init_script("document.addEventListener('readystatechange',()=>{if(location.host&&!localStorage.getItem('direct'))document.documentElement.dataset.relay='/relay'})")
    g=c.new_page(); g.on('pageerror',lambda e:(print('ERR',e),bad.append('error'))); g.goto('http://localhost:8123/'); g.wait_for_selector('.book')
    def track(): g.click('[data-tab=you]'); g.evaluate("document.getElementById('you-tracking').click()"); g.wait_for_timeout(300)
    track(); ok('the two big ones first',[x.strip() for x in g.locator('#trackers > li').all_inner_texts()]==['Connect MyAnimeList','Connect AniList'],g.locator('#trackers > li').all_inner_texts()); ok('the rest in a drawer',g.locator('#more-trackers > li').count()==3 and not g.locator('#more-trackers > li').first.is_visible())
    g.screenshot(path='/tmp/t-1.png'); g.click('#more-sites summary'); g.wait_for_timeout(200); g.screenshot(path='/tmp/t-2.png'); g.click('#more-sites summary')
    for name,want in (('MyAnimeList','client_id=m1'),('AniList','client_id=a2')):
        track(); g.locator('#trackers button',has_text=name).click(); g.wait_for_timeout(350); ok(f'{name} asks for no ID',not g.is_visible('#list-id') and not g.is_visible('#list-code')); g.screenshot(path=f'/tmp/t-{name}.png'); g.click('#list-go'); g.wait_for_timeout(600); ok(f'{name} opens its own page',any(want in u for u in away),away[-1][:90]); g.goto('http://localhost:8123/'); g.wait_for_selector('.book')
    g.evaluate("localStorage.setItem('direct','1')"); g.goto('about:blank'); g.goto('http://localhost:8123/#access_token='+'t'*60+'&token_type=Bearer&expires_in=3'); g.wait_for_selector('#brought-sheet[open]',timeout=15000); ok('AniList comes back by itself',g.text_content('#brought-count')=='1'); ok('the code is not left in the address','access' not in g.url,g.url); g.click('#brought-done'); g.wait_for_timeout(500)
    g.locator('#mine-row .book',has_text='Tall Tower').click(); g.wait_for_timeout(1200); own=g.locator('.own').inner_text().replace('\n',' '); ok('score, dates and notes',all(x in own for x in ('9.5 of 10','Mar 4, 2026','2','Once','The tower chapter!')),own); g.locator('.own').scroll_into_view_if_needed(); g.screenshot(path='/tmp/t-own.png'); g.click('#t-back')
    # something added on the site shows up when the app is opened again
    S['date'].append(('Quiet Sea',3,'CURRENT',0,0)); g.evaluate("(async()=>{const d=await import('/js/db.js');const [l]=await d.all('lists');l.at-=600000;await d.put('lists',l)})()"); g.wait_for_timeout(300); g.reload(); g.wait_for_timeout(3500)
    ok('added on the site, here on opening',g.locator('#mine-row .book',has_text='Quiet Sea').count()==1,g.locator('#mine-row .book').all_inner_texts()); b.close()
print('failed:',bad) if bad else print('all good'); sys.exit(1 if bad else 0)
