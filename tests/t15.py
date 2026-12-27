import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
M='http://localhost:8124'
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,has_touch=True); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.wait_for_timeout(400)
    g.click('#add'); g.wait_for_timeout(200); g.screenshot(path='/tmp/s1.png'); g.click('#add-library'); g.fill('#address',M+'/komga'); g.fill('#key','bad'); g.click('#connect-go'); g.wait_for_timeout(500); print('bad key:',g.inner_text('#connect-status')); g.screenshot(path='/tmp/s2.png')
    print('stored after failure:',g.evaluate("new Promise(r=>{const q=indexedDB.open('yallamanga');q.onsuccess=()=>{const t=q.result.transaction('sources').objectStore('sources').getAll();t.onsuccess=()=>r(t.result.length)}})"))
    g.fill('#key','good'); g.select_option('#connect-lang','en'); g.click('#connect-go'); g.wait_for_timeout(1200); print('komga:',g.locator('#discover-body .book b').all_inner_texts())
    g.click('#discover-body .book >> nth=0'); g.wait_for_timeout(600); g.click('#title-levels button >> nth=0'); g.wait_for_timeout(500); g.screenshot(path='/tmp/s3.png'); print(g.locator('#title-chapters button').all_inner_texts()); g.click('#title-sheet .close'); g.wait_for_timeout(200)
    def link(u): g.click('[data-tab=you]'); g.click('#you-link'); g.fill('#link',u); g.select_option('#link-lang','en'); g.click('#link-go'); g.wait_for_timeout(1000); return g.inner_text('#link-status') if g.locator('#link-sheet[open]').count() else 'added'
    for u in ['/scrapers.json','/page.html','/nothing']: print(u,'->',link(M+u)); g.click('#link-sheet .close')
    print('list ->',link(M+'/list.json')); print('opds ->',link(M+'/opds')); print('cbz ->',link(M+'/t.cbz'))
    g.click('[data-tab=you]'); g.click('#you-library'); g.click('#kinds button >> nth=1'); g.fill('#address',M+'/kavita'); g.fill('#key','good'); g.select_option('#connect-lang','en'); g.click('#connect-go'); g.wait_for_timeout(1500)
    print('shelves:',g.locator('.shelf h2').all_inner_texts()[:0] or g.locator('#discover-body h2').all_inner_texts()); g.screenshot(path='/tmp/s4.png')
    def readit(name,chapter=0,folder=False):
        g.locator('#discover-body .book',has_text=name).last.click(); g.wait_for_timeout(500); g.click(f'#title-chapters button >> nth={chapter}'); 
        if folder: g.wait_for_timeout(500); g.click('#title-chapters button >> nth=0')
        g.wait_for_function("!document.getElementById('reader').hidden",timeout=15000); g.wait_for_timeout(500)
        if g.locator('#ask[open]').count(): g.click('#ask-no')
        print(name,'opens',g.inner_text('#reader-title'),g.text_content('#count'),g.evaluate("document.getElementById('page-image').naturalWidth")); g.evaluate("document.getElementById('close-reader').click()"); g.wait_for_timeout(200)
    readit('Storm Night'); readit('List One',1); readit('Shelf A',0); readit('Kite Days')
    g.fill('#find-title','harbor'); g.wait_for_timeout(900); print('search',g.locator('#discover-body .book b').all_inner_texts()); g.fill('#find-title',''); g.wait_for_timeout(600)
    g.click('[data-tab=you]'); g.wait_for_timeout(200); g.screenshot(path='/tmp/s5.png'); g.reload(); g.wait_for_selector('.book'); g.click('[data-tab=discover]'); g.wait_for_timeout(1200); print('after reload',g.locator('#discover-body h2').all_inner_texts())
    c2=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2); fonts.use(c2); h=c2.new_page(); h.add_init_script("window.claude={use:async()=>null}"); h.goto('http://localhost:8123/'); h.wait_for_selector('.book'); h.click('[data-tab=discover]'); h.wait_for_timeout(300); h.screenshot(path='/tmp/s6.png'); h.click('.prompt .go'); print('in claude:',h.inner_text('#connect-status'),h.is_disabled('#connect-go'),h.is_disabled('#key')); b.close()
