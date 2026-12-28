import sys,json,re; sys.path.insert(0,'/tmp')
import fonts
from urllib.parse import urlparse,parse_qs,unquote,parse_qsl
from playwright.sync_api import sync_playwright
log=[]; ani={'progress':1,'progressVolumes':0,'status':'CURRENT'}; mal={'num_chapters_read':10,'num_volumes_read':0,'status':'reading'}; kit={}; bgm={}; down={'ani':False}; bad=[]
def handle(rt):
    q=rt.request; u=q.url; m=q.method; H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'}
    if m=='OPTIONS': return rt.fulfill(status=200,headers=H)
    ok=lambda d,s=200:rt.fulfill(status=s,headers=H,content_type='application/json',body=json.dumps(d))
    if '/relay' in u: u=parse_qs(urlparse(u).query)['url'][0]
    a=q.headers.get('authorization','')
    if 'graphql.anilist' in u:
        if down['ani']: return rt.abort()
        b=json.loads(q.post_data); s=b['query']; v=b['variables']
        if a!='Bearer '+'a'*40: bad.append(('ani auth',a))
        if 'Viewer' in s: return ok({'data':{'Viewer':{'id':1,'name':'mina'}}})
        if 'MediaListCollection' in s: return ok({'data':{'MediaListCollection':{'lists':[{'isCustomList':False,'entries':[{'status':ani['status'],'progress':ani['progress'],'media':{'id':7,'chapters':4,'isAdult':False,'title':{'romaji':'Arashi no Yoru','english':'Storm Night','native':'嵐の夜'},'coverImage':{'large':''}}}]}]}}})
        if s.startswith('mutation'): log.append(('anilist',v)); ani.update(progress=v['progress'],status=v['status']); return ok({'data':{'SaveMediaListEntry':{'id':1,'progress':v['progress']}}})
        if 'Media(id' in s: return ok({'data':{'Media':{'chapters':4,'volumes':None,'title':{'english':'Storm Night','romaji':'','native':''},'coverImage':{'large':''},'mediaListEntry':ani}}})
    if 'myanimelist.net/v1/oauth2/token' in u: d=dict(parse_qsl(q.post_data)); log.append(('mal token',{k:(len(x) if k=='code_verifier' else x) for k,x in d.items()})); return ok({'access_token':'m'*30,'refresh_token':'r','expires_in':3600})
    if 'api.myanimelist' in u:
        if a!='Bearer '+'m'*30: bad.append(('mal auth',a))
        if u.endswith('/users/@me'): return ok({'name':'reader1'})
        if 'mangalist' in u: return ok({'data':[],'paging':{}})
        if '/manga?q' in u: return ok({'data':[{'node':{'id':55,'title':'Arashi','alternative_titles':{'en':'Storm Night','synonyms':[]}}}]})
        if m=='PUT': log.append(('mal',dict(parse_qsl(q.post_data)))); return ok({})
        return ok({'id':55,'title':'Arashi','num_chapters':0,'num_volumes':0,'my_list_status':mal})
    if 'kitsu.app/api/oauth' in u: log.append(('kitsu signin',dict(parse_qsl(q.post_data))['username'])); return ok({'access_token':'k'*30,'refresh_token':'r','expires_in':2591963})
    if 'kitsu.app' in u:
        if 'filter[self]' in unquote(u): return ok({'data':[{'id':'9','attributes':{'name':'mina'}}]})
        if m in('POST','PATCH'): log.append(('kitsu '+m,json.loads(q.post_data)['data'])); kit['p']=1; return ok({'data':{}},201)
        if 'filter[mangaId]' in unquote(u): return ok({'data':[{'id':'e1','attributes':{'status':'current','progress':3}}] if kit else [],'included':[]})
        if 'library-entries' in u: return ok({'data':[],'links':{}})
        if 'filter[text]' in unquote(u): return ok({'data':[{'id':'31','attributes':{'canonicalTitle':'Storm Night','titles':{},'startDate':'2020-01-01'}},{'id':'32','attributes':{'canonicalTitle':'Stormy','titles':{}}}]})
        return ok({'data':{'attributes':{'canonicalTitle':'Storm Night','titles':{},'chapterCount':None}}})
    if 'api.bgm.tv' in u:
        if u.endswith('/v0/me'): return ok({'username':'bmina'})
        if 'search/subjects' in u: return ok({'data':[{'id':1,'name':'嵐','name_cn':'风暴','date':'2019-01-01'},{'id':2,'name':'夜','name_cn':'夜晚','date':'2020-01-01'}]})
        if '/collections?' in u: return ok({'total':0,'data':[]})
        if m in('POST','PATCH'): log.append(('bangumi '+m,u.split('/')[-1],json.loads(q.post_data))); bgm['x']=1; return rt.fulfill(status=204 if m=='PATCH' else 202,headers=H)
        if '/collections/' in u: return ok({'title':'no'},404)
        return ok({'id':2,'name':'夜','name_cn':'夜晚','eps':0,'volumes':0})
    print('UNHANDLED',m,u); rt.abort()
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2); c.route('**/app-ids.json',lambda r:r.fulfill(body='{"mal":"55","anilist":"123"}',content_type='application/json')); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e))
    c.route(re.compile(r'graphql\.anilist|myanimelist\.net|kitsu\.app|bgm\.tv|/relay\?'),handle)
    n=[0]
    def shot(): n[0]+=1; g.wait_for_timeout(350); g.screenshot(path=f'/tmp/T{n[0]}.png')
    def track(): g.click('[data-tab=you]'); g.evaluate("document.getElementById('you-tracking').click()"); g.wait_for_timeout(200)
    def add(title): g.click('[data-tab=library]'); g.click('#add'); g.click('#add-files'); g.set_input_files('#files','/tmp/t.cbz'); g.wait_for_timeout(200); g.fill('#title',title); g.select_option('#lang','en'); g.click('#import-go'); g.wait_for_timeout(1500)
    def finish(title):
        g.click('[data-tab=library]'); own=g.locator('#shelf .book',has_text=title); one=own.count(); (own if one else g.locator('#shelf .book',has_text='Storm Night')).first.click(); g.wait_for_timeout(300); (g.locator('#series-list button',has_text=title).first.click() if not one else None); g.wait_for_timeout(700); g.keyboard.press('End'); g.evaluate("()=>{const s=document.getElementById('seek');s.value=s.max;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}))}"); g.wait_for_timeout(1500); print('  reader says:',g.text_content('#told'),'| at',g.text_content('#count')); shot(); g.mouse.click(196,700); g.wait_for_timeout(300)
        if not g.locator('.controls').count(): g.mouse.click(196,426); g.wait_for_timeout(300)
        g.click('#close-reader')
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); track(); shot()
    g.locator('#trackers button',has_text='AniList').click(); shot(); g.fill('#list-code','https://x/#access_token='+'a'*40+'&token_type=Bearer'); g.click('#list-go'); g.wait_for_timeout(700); g.wait_for_timeout(900); g.evaluate("document.getElementById('brought-sheet').close()"); g.wait_for_timeout(300); print('after sign in:',g.locator('#trackers li').first.inner_text())
    add('Storm Night, Chapter 3'); finish('Chapter 3'); print(log); log.clear()
    track(); g.evaluate("document.getElementById('more-sites').open=true"); g.locator('#tracking button',has_text='Connect Kitsu').first.click(); shot(); g.fill('#list-person','mina@x'); g.fill('#list-password','pw'); g.click('#list-go'); g.wait_for_timeout(1000); g.wait_for_timeout(900); g.evaluate("document.getElementById('brought-sheet').close()"); g.wait_for_timeout(300); print('kitsu catch-up',log,'| kept password?', 'pw' in (g.evaluate("JSON.stringify(localStorage)"))); log.clear()
    g.evaluate("document.getElementById('more-sites').open=true"); g.locator('#tracking button',has_text='Connect Bangumi').first.click(); g.fill('#list-code','b'*30); g.click('#list-go'); g.wait_for_timeout(1000); g.wait_for_timeout(900); g.evaluate("document.getElementById('brought-sheet').close()"); g.wait_for_timeout(300); print('bangumi asks:',g.locator('#asks li').all_inner_texts(),log); shot()
    g.locator('#asks button').click(); shot(); g.locator('#matches-found button').nth(1).click(); g.wait_for_timeout(900); print('picked',log,g.locator('#list-asks').is_hidden()); log.clear()
    g.evaluate("localStorage.setItem('mal-code','v'.repeat(64))"); g.add_init_script("document.addEventListener('readystatechange',()=>document.documentElement.dataset.relay='/relay')")
    g.goto('http://localhost:8123/?code=abc&state=mal'); g.wait_for_timeout(2000); g.wait_for_timeout(900); g.evaluate("document.getElementById('brought-sheet').close()"); g.wait_for_timeout(300); print('mal',log,g.inner_text('#list-news'),g.url); print('not lowered:',not any(x[0]=='mal' for x in log)); log.clear(); shot()
    down['ani']=True; add('Storm Night, Chapter 4'); finish('Chapter 4'); print('offline',[x for x in log if x[0]=='anilist']); log.clear(); down['ani']=False
    g.reload(); g.wait_for_timeout(2000); print('retry, total 4 so finished:',log); log.clear(); g.reload(); g.wait_for_timeout(1500); print('nothing twice:',log); 
    g.evaluate("localStorage.setItem('track','off')"); add('Storm Night, Chapter 5'); finish('Chapter 5'); print('switched off:',log); print('bad',bad); print(g.evaluate('document.documentElement.scrollWidth')); b.close()
