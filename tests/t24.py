import sys,json,re; sys.path.insert(0,'/tmp')
import fonts
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
from PIL import Image
H={'access-control-allow-origin':'*'}; got=[]
EP=[{"name":"ep01_Potion-of-Flight","total_pages":2,"translated_languages":["en","ja","kr","cn","fr"]},{"name":"ep08_Pepper-s-Birthday-Party","total_pages":1,"translated_languages":["en"]}]
import io; _b=io.BytesIO(); Image.open('/home/claude/yallamanga-app/sample/page-1.jpg').convert('RGB').save(_b,'PNG'); IMG=_b.getvalue()
NS='xmlns="http://www.w3.org/2005/Atom"'
def h(rt):
    u=unquote(rt.request.url); got.append(u); f=lambda b,t,s=200:rt.fulfill(status=s,headers=H,content_type=t,body=b)
    if 'episodes.json' in u: return f(json.dumps(EP),'application/json')
    if 'peppercarrot' in u: return f(IMG,'image/png') if not (u.endswith('P01.jpg')) else f('no','text/plain',404)
    if 'search.opds' in u: return f(f'<feed {NS}><entry><id>https://www.gutenberg.org/ebooks/11.opds</id><title>Alice {u.split("query=")[1]}</title><link type="application/atom+xml;profile=opds-catalog" rel="subsection" href="/ebooks/11.opds"/><link type="image/png" rel="http://opds-spec.org/image/thumbnail" href="data:image/png;base64,AA"/></entry></feed>','application/atom+xml')
    if u.endswith('/11.opds'): return f(f'<feed {NS}>'+''.join(f'<entry><id>urn:{n}</id><title>Alice</title><link type="application/epub+zip" rel="http://opds-spec.org/acquisition" href="https://www.gutenberg.org/ebooks/11.epub{n}.images"/><link type="application/atom+xml" rel="related" href="/x.opds"/></entry>' for n in (2,3))+'</feed>','application/atom+xml')
    if '.epub' in u: return f(open('/tmp/en.epub','rb').read(),'application/epub+zip')
    if 'cover.medium' in u: return f(IMG,'image/png')
    if 'densho810' in u: return f(open('/tmp/vol.zip','rb').read(),'application/zip')
    if 'community.json' in u: return f(open('/tmp/ink.json').read(),'text/plain')
    if 'mylist.json' in u: return f(json.dumps({"name":"Friend list","sources":[{"name":"Old scripts","jsUrl":"x","baseUrl":"https://a.b"},{"name":"Any Site","baseUrl":"https://any.site","url":"/feed.opds","format":"opds","lang":"en"}]}),'application/json')
    if 'any.site/feed' in u or 'raw.test/feed' in u: return f(f'<feed {NS}><entry><id>b</id><title>Site Book</title><link type="application/epub+zip" rel="http://opds-spec.org/acquisition" href="/b.epub"/></entry></feed>','application/atom+xml')
    if u.rstrip('/')=='https://home.site': return f('<html><head><link rel="alternate" type="application/atom+xml;profile=opds-catalog" href="https://any.site/feed.opds?h"></head></html>','text/html')
    print('?',u); rt.abort()
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); n=[0]
    c.route(re.compile(r'peppercarrot|gutenberg|densho810|textos|community\.json|raw\.test|any\.site|home\.site'),h)
    def shot(w=600): n[0]+=1; g.wait_for_timeout(w); g.screenshot(path=f'/tmp/F{n[0]}.png')
    def link(u,l='en'):
        g.click('[data-tab=you]'); g.click('#you-link'); g.fill('#link',u); g.select_option('#link-lang',l); g.click('#link-go'); g.wait_for_timeout(1200)
        r=g.inner_text('#link-status') if g.locator('#link-sheet[open]').count() else ('sources: '+g.inner_text('#sources-list').replace('\n',' / ') if g.locator('#sources-sheet[open]').count() else 'added')
        if g.locator('#link-sheet[open]').count(): g.click('#link-sheet .close'); g.wait_for_timeout(300)
        return r
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.click('[data-tab=discover]'); g.locator('#discover-intro button',has_text='Free manga').click(); shot()
    for i in range(3): g.locator('#sources-list button').nth(i).click(); g.wait_for_timeout(900)
    print('buttons',g.locator('#sources-list button').all_inner_texts(),g.inner_text('#sources-status')); g.click('#sources-sheet .close'); g.wait_for_timeout(1500); shot(); print('titles',g.locator('#discover-body .book b').all_inner_texts()[:5]); print('gutenberg asked',[x for x in got if 'query' in x][:1])
    g.locator('.own .book',has_text='Pepper').first.click(); g.wait_for_timeout(1200); print('eps',g.locator('.c-name').all_inner_texts(),g.inner_text('#t-head')[:70].replace('\n',' / ')); shot(); g.locator('.c-name').first.click(); g.wait_for_timeout(5000); print('open',g.inner_text('#reader-title'),g.text_content('#count')); shot(); g.mouse.click(196,426); g.wait_for_timeout(300); g.click('#close-reader'); g.wait_for_timeout(300); g.click('#t-back'); g.wait_for_timeout(400)
    g.locator('.own .book',has_text='Alice').first.click(); g.wait_for_timeout(700); print('alice ways',g.locator('.c-name').count()); g.locator('.c-name').first.click(); g.wait_for_timeout(2500); print('open',g.inner_text('#reader-title')); g.mouse.click(196,426); g.wait_for_timeout(300); g.click('#close-reader'); g.wait_for_timeout(300); g.click('#t-back'); g.wait_for_timeout(400)
    g.locator('.own .book',has_text='Give My').first.click(); g.wait_for_timeout(700); print('bj',g.locator('.c-name').count(),g.inner_text('#t-head')[:80].replace('\n',' / ')); g.locator('.c-name').first.click(); g.wait_for_timeout(5000); print('open',g.inner_text('#reader-title'),g.text_content('#count')); g.mouse.click(196,426); g.wait_for_timeout(300); g.click('#close-reader'); g.wait_for_timeout(300); g.click('#t-back'); g.wait_for_timeout(400)
    g.fill('#find-title','cat'); g.wait_for_timeout(1500); print('search',[x for x in got if 'l.en+' in x or 'l.en cat' in x][-1:]); g.fill('#find-title','')
    print('inkcrate:',link('https://raw.test/community.json')); print('friend:',link('https://raw.test/mylist.json')); g.click('#sources-sheet .close'); g.wait_for_timeout(300); print('homepage:',link('https://home.site')); b.close()
o=Image.new('RGB',(4*413+20,892),'#d9cfba')
for k in range(4): o.paste(Image.open(f'/tmp/F{k+1}.png').convert('RGB').resize((393,852)),(20+k*413,20))
o.save('/tmp/F.png')
