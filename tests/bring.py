# A whole AniList or MyAnimeList list comes in, caught up, and moves up again when a chapter is finished here.
import sys,json,re,os,subprocess; sys.path.insert(0,'/tmp')
from urllib.parse import urlparse,parse_qs
import fonts
from playwright.sync_api import sync_playwright
subprocess.run(['python3',os.path.join(os.path.dirname(__file__),'comics.py')],check=True)
bad=[]
def ok(name,yes,more=''):
    print('ok  ' if yes else 'BAD ',name,more)
    if not yes: bad.append(name)
def media(i,name,ch=0): return {'id':i,'idMal':i+5000,'title':{'english':name,'romaji':name+' no','native':None},'synonyms':[],'format':'MANGA','countryOfOrigin':'JP','status':'RELEASING','chapters':ch or None,'averageScore':80,'genres':['Action'],'startDate':{'year':2020},'coverImage':{'large':'','color':'#335577'},'isAdult':False}
M={1:media(1,'Storm Night'),2:media(2,'Tall Tower',20),3:media(3,'Quiet Sea',12),4:media(4,'Loved One')}; M.update({i:media(i,f'Many {i}') for i in range(100,230)})
MINE={1:['CURRENT',1],2:['CURRENT',11],3:['COMPLETED',12],**{i:['PLANNING',0] for i in range(100,230)}}
log=[]; mal_log=[]
def ani(q):
    v=q.get('variables') or {}; t=q['query']; log.append((t,v))
    if 'SaveMediaListEntry' in t: MINE[v['id']]=[v['status'],v['progress']]; return {'SaveMediaListEntry':{'id':1,'progress':v['progress']}}
    if 'favourites' in t: return {'User':{'favourites':{'manga':{'nodes':[M[1],M[4]]}}}}
    if 'MediaListCollection' in t: return {'MediaListCollection':{'lists':[{'isCustomList':False,'entries':[{'status':s,'progress':p,'updatedAt':1790000000+i,'media':M[i]} for i,(s,p) in MINE.items()]}]}}
    if 'Viewer' in t: return {'Viewer':{'id':9,'name':'reader'}}
    if 'idMal_in' in t: return {'Page':{'media':[m for m in M.values() if m['idMal'] in v['ids']]}}
    if 'id_in' in t: return {'Page':{'media':[M[i] for i in v['ids'] if i in M]}}
    if 'mediaListEntry' in t: s,p=MINE.get(v['id'],[None,0]); return {'Media':{**M[v['id']],'volumes':None,'mediaListEntry':{'status':s,'progress':p,'progressVolumes':0} if s else None}}
    return {'Page':{'pageInfo':{'hasNextPage':False},'media':[]},'Media':{**M[1],'description':'','staff':{'edges':[]},'characters':{'edges':[]},'recommendations':{'nodes':[]}}}
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':430,'height':900},device_scale_factor=2); c.route('**/app-ids.json',lambda r:r.fulfill(body='{"anilist":"1"}',content_type='application/json')); fonts.use(c)
    c.route('https://graphql.anilist.co/**',lambda r:r.fulfill(body=json.dumps({'data':ani(json.loads(r.request.post_data))}),content_type='application/json'))
    g=c.new_page(); g.on('pageerror',lambda e:(print('ERR',e),bad.append('error'))); g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); ev=g.evaluate
    titles=lambda:{t['work']['title']:t for t in ev("(async()=>(await (await import('/js/db.js')).all('titles')))()")}
    def done():
        g.wait_for_selector('#brought-sheet[open]',timeout=20000); g.wait_for_timeout(1400); r=[x.replace('\n',' ') for x in g.locator('#brought-groups summary').all_inner_texts()]; g.screenshot(path='/tmp/l-brought.png'); g.click('#brought-done'); g.wait_for_timeout(400); return g.text_content('#brought-count'),r
    def sheet(): g.click('[data-tab=you]'); g.wait_for_timeout(300); g.click('#you-tracking'); g.wait_for_timeout(300); (g.locator('#trackers button',has_text='AniList') if g.locator('#trackers button',has_text='AniList').count() else g.locator('#trackers button',has_text='Sign in')).first.click(); g.wait_for_timeout(300)
    # by name only
    sheet(); g.locator('#list-public summary').click(); g.fill('#list-name','reader'); g.click('#list-bring'); r=done(); ok('says what came in',r==('134',['Added 134']),r)
    t=titles(); ok('every manga came in',len(t)==134,g.text_content('#list-news')); ok('caught up',len(t['Tall Tower']['read'])==11 and t['Tall Tower']['place']=='#11'); ok('favorites',t['Loved One']['loved'] and t['Storm Night']['loved'] and not t['Tall Tower']['loved']); ok('states',t['Quiet Sea']['state']=='done' and t['Many 100']['state']=='planned')
    g.click('[data-tab=library]'); g.wait_for_timeout(500); row=g.locator('#mine-row .book').all_inner_texts(); ok('Home shows what is being read',len(row)==2 and any('Chapter 11 of 20' in r for r in row),row); g.evaluate("document.getElementById('mine').scrollIntoView()"); g.screenshot(path='/tmp/l-home.png')
    g.click('#see-titles'); g.wait_for_timeout(600); g.screenshot(path='/tmp/l-titles.png'); ok('piles',g.locator('#title-chips button').all_inner_texts()==['All 134','Reading 2','Plan to read 131','Finished 1','Favorites 2'],g.locator('#title-chips button').all_inner_texts()); g.locator('#title-chips button',has_text='Favorites').click(); ok('only the loved',g.locator('#titles-grid .book').count()==2); g.locator('#title-chips button').first.click(); g.click('#titles-more'); ok('more',g.locator('#titles-grid .book').count()==120); g.fill('#find-mine','quiet'); ok('search',g.locator('#titles-grid .book').count()==1)
    g.locator('#titles-grid .book').first.click(); g.wait_for_timeout(1200); g.click('#t-back'); g.wait_for_timeout(800); ok('back to the same page',g.is_visible('#titles')); g.click('#titles-back'); g.wait_for_timeout(500)
    # signed in: finishing a chapter moves it up, and nothing else is sent
    ev("""(async()=>{})()"""); sheet()
    g.fill('#list-code','x'*40); g.click('#list-go'); r=done(); ok('and what was here',r[1]==['Already in your library 134'],r); g.wait_for_timeout(500)
    ok('signing in sends nothing back',not any('SaveMedia' in l[0] for l in log)); ok('and adds nothing twice',len(titles())==134,g.text_content('#list-news'))
    g.click('[data-tab=library]'); g.click('#add'); g.click('#add-files'); g.set_input_files('#files','/tmp/k/Storm Night, Chapter 2.cbz'); g.select_option('#lang','en'); g.wait_for_timeout(100); g.click('#import-go'); g.wait_for_timeout(1500)
    g.locator('#shelf .book',has_text='Storm Night, Chapter 2').click(); g.wait_for_timeout(900)
    for _ in range(7): g.keyboard.press('ArrowRight'); g.wait_for_timeout(400)
    g.wait_for_timeout(1500); ok('AniList moved to chapter 2',MINE[1]==['CURRENT',2],MINE[1]); ok('only that one',sum('SaveMedia' in l[0] for l in log)==1,[l[1] for l in log if 'SaveMedia' in l[0]]); ev("document.getElementById('close-reader').click()"); g.wait_for_timeout(600)
    # read somewhere else, found here
    MINE[2]=['CURRENT',14]; g.click('[data-tab=you]'); g.click('#you-tracking'); g.wait_for_timeout(300); g.click('#list-check'); g.wait_for_timeout(2500); t=titles(); ok('caught up again',len(t['Tall Tower']['read'])==14,g.text_content('#list-news'))
    # taken off here stays off
    ev("""(async()=>{const s=await import('/js/shelves.js');await s.forgetTitle(s.everyTitle().find(t=>t.work.title==='Many 100').work)})()"""); g.click('#list-check'); g.wait_for_timeout(2000); ok('one taken off stays off',not titles()['Many 100']['added'])
    # MyAnimeList's file
    open('/tmp/mal.xml','w').write('<?xml version="1.0"?><myanimelist><myinfo><user_name>me</user_name></myinfo>'+''.join(f'<manga><manga_mangadb_id>{i+5000}</manga_mangadb_id><manga_title>{n}</manga_title><my_read_chapters>{c}</my_read_chapters><manga_chapters>0</manga_chapters><my_status>{s}</my_status></manga>' for i,n,c,s in [(1,'Storm Night',9,'Reading'),(4,'Loved One',3,'On-Hold')])+'</myanimelist>')
    g.click('#list-import'); g.wait_for_timeout(300); g.set_input_files('#list-file','/tmp/mal.xml'); g.click('#list-go'); r=done(); ok('two caught up',r[1]==['Caught up 2'],r); t=titles(); ok('MyAnimeList is matched to the same titles',len(t)==134 and len(t['Storm Night']['read'])==9 and len(t['Loved One']['read'])==3,g.text_content('#list-news'))
    b.close()
print('failed:',bad) if bad else print('all good'); sys.exit(1 if bad else 0)
