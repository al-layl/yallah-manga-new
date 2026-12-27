import sys; sys.path.insert(0,'/tmp')
import fonts,re
from playwright.sync_api import sync_playwright
src=open('/tmp/t18.py').read(); exec(src[src.index('W='):src.index('mock=')])
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.click('[data-tab=vocab]'); g.wait_for_timeout(300); g.screenshot(path='/tmp/s1.png')
    g.evaluate(SEED); g.evaluate("async()=>{await new Promise(r=>{const q=indexedDB.open('yallamanga');q.onsuccess=()=>{const t=q.result.transaction('words','readwrite');t.objectStore('words').put({id:'w9',added:1,title:'Rain Cat',page:1,word:'一緒',lang:'ja',reading:'',meaning:'',sentence:'一緒に',seen:'一緒',translation:'',parts:null});t.oncomplete=r}})}"); g.reload(); g.wait_for_selector('.book'); g.click('[data-tab=vocab]'); g.wait_for_timeout(400); g.screenshot(path='/tmp/s2.png')
    g.locator('.word',has_text='忘れる').click(); g.wait_for_timeout(500); g.screenshot(path='/tmp/s3.png'); g.fill('#edit-meaning','to forget!'); g.click('#word-save'); g.wait_for_timeout(300); print(g.locator('.word').all_inner_texts(), g.inner_text('#study-panel').replace('\n',' / '))
    g.locator('.word',has_text='一緒').click(); g.click('#word-delete'); g.wait_for_timeout(200); g.click('#ask-yes'); g.wait_for_timeout(300); print('after delete',g.locator('.word').count())
    g.click('#study-go'); g.wait_for_timeout(300); g.click('#card'); g.wait_for_timeout(300); g.click('[data-grade=Easy]'); g.wait_for_timeout(500); g.screenshot(path='/tmp/s4.png'); g.click('#show-answer'); g.click('[data-grade=Easy]'); g.click('#show-answer'); g.click('[data-grade=Easy]'); g.wait_for_timeout(400); g.click('#study-actions button'); g.wait_for_timeout(300); g.screenshot(path='/tmp/s5.png'); g.click('#word-chips button >> nth=1'); print('new:',g.inner_text('#words'))
    g.click('[data-tab=you]'); g.wait_for_timeout(300); g.screenshot(path='/tmp/s6.png'); g.evaluate('scrollTo(0,9999)'); g.wait_for_timeout(200); g.screenshot(path='/tmp/s7.png')
    print('overflow',g.evaluate('document.documentElement.scrollWidth')); g.set_viewport_size({'width':1100,'height':800}); g.evaluate('scrollTo(0,0)'); g.wait_for_timeout(200); g.screenshot(path='/tmp/s8.png'); b.close()
