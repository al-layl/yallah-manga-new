import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
from PIL import Image
U='http://192.168.7.7:8787/'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--host-resolver-rules=MAP 192.168.7.7 127.0.0.1']); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,has_touch=True,is_mobile=True); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); g.on('console',lambda m:m.type=='error' and print('C',m.text[:160])); n=[0]
    def shot(): n[0]+=1; g.wait_for_timeout(500); g.screenshot(path=f'/tmp/H{n[0]}.png')
    g.goto(U); g.wait_for_selector('.book'); print('secure?',g.evaluate('isSecureContext'),'relay',g.evaluate('document.documentElement.dataset.relay'))
    g.click('[data-tab=discover]'); g.wait_for_timeout(300); g.locator('#discover-intro button',has_text='Connect').click(); g.wait_for_timeout(400); g.locator('#connect-sheet button',has_text='Calibre').click(); g.wait_for_timeout(200); g.fill('#address','localhost:8080'); g.select_option('#connect-lang','en'); shot(); g.click('#connect-go'); g.wait_for_timeout(5000); print('status',g.inner_text('#connect-status') if g.locator('#connect-sheet[open]').count() else 'connected'); shot()
    print('titles',g.locator('#discover-body .book b').all_inner_texts()[:8]); g.locator('#discover-body .book',has_text='Storm Night').first.click(); g.wait_for_timeout(1500); shot(); ch=g.locator('#title-chapters button').all_inner_texts(); print('chapters',len(ch),ch[:3],ch[-1])
    g.locator('#title-chapters button').nth(1).click(); g.wait_for_timeout(6000); shot(); print('reading',g.inner_text('#reader-title') if g.locator('#reader').is_visible() else 'NOT OPEN',g.text_content('#count'),g.locator('#bubbles button').count())
    x=g.locator('#bubbles button').first.bounding_box(); g.mouse.move(x['x']+x['width']/2,x['y']+x['height']/2); g.mouse.down(); g.wait_for_timeout(600); g.mouse.up(); g.wait_for_timeout(1000); g.click('#save-word'); g.wait_for_timeout(700); print(g.text_content('#status'))
    print('book',g.evaluate("""async()=>{const d=await new Promise(r=>{const q=indexedDB.open('yallamanga');q.onsuccess=()=>r(q.result)});return new Promise(r=>{const q=d.transaction('books').objectStore('books').getAll();q.onsuccess=()=>r(q.result.map(b=>[b.title,b.series,b.part]))})}"""))
    g.mouse.click(196,700); g.wait_for_timeout(300); g.click('#close-reader'); g.wait_for_timeout(300)
    g.fill('#find-title','lamp') if g.locator('#find-title').is_visible() else None; g.wait_for_timeout(2500); print('search',g.locator('#discover-body .book b').all_inner_texts())
    q=c.new_page(); q.set_viewport_size({'width':1100,'height':640}); q.goto('http://localhost:8787/phone.html'); q.wait_for_timeout(600); q.screenshot(path='/tmp/H5.png'); print('phone page',q.inner_text('#address')); b.close()
o=Image.new('RGB',(4*413+20,892),'#d9cfba')
for k in range(4): o.paste(Image.open(f'/tmp/H{k+1}.png').convert('RGB').resize((393,852)),(20+k*413,20))
o.save('/tmp/H.png')
