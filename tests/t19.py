import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':700},device_scale_factor=2,has_touch=True,is_mobile=True); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); d=c.new_cdp_session(g)
    g.click('[data-tab=discover]'); g.wait_for_timeout(400); print(g.locator('#discover-body h2').all_inner_texts()); g.screenshot(path='/tmp/s1.png'); g.screenshot(path='/tmp/s2.png',full_page=True)
    g.click('[data-tab=you]'); print(g.locator('#swipe option').all_inner_texts()); g.screenshot(path='/tmp/s3.png')
    def add(f):
        g.click('[data-tab=library]'); g.click('#add'); g.click('#add-files'); g.set_input_files('#files',f); g.wait_for_timeout(100)
        if f.endswith('cbz'): g.select_option('#lang','en'); g.select_option('#dir','ltr')
        g.click('#import-go'); g.wait_for_timeout(1500)
    add('/tmp/t.cbz'); add('/tmp/en.epub')
    def swipe(x1,y1,x2,y2):
        d.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x1,'y':y1}]})
        for i in range(1,9): d.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x1+(x2-x1)*i/8,'y':y1+(y2-y1)*i/8}]}); g.wait_for_timeout(16)
        d.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); g.wait_for_timeout(800)
    n=lambda:g.text_content('#count')
    L=(320,350,60,350);R=(60,350,320,350);U=(200,520,200,220);D=(200,220,200,520)
    for book in ['t','The Lamp']:
        for way in ['auto','rtl','ltr','down']:
            g.click('[data-tab=you]'); g.select_option('#swipe',way); g.click('[data-tab=library]'); g.locator('#shelf .book',has_text=book).locator('visible=true').first.click() if book!='t' else g.locator('#shelf .book').nth(1).click(); g.wait_for_timeout(900)
            if g.locator('#ask[open]').count(): g.click('#ask-no')
            out=[g.inner_text('#reader-title') if 0 else '',n()]
            for name,s in (('L',L),('R',R),('U',U),('U',U),('U',U),('D',D),('D',D)): swipe(*s); out.append(name+n()[:1])
            print(book,way,out); g.evaluate("(()=>{const s=document.getElementById('seek');s.value=1;s.dispatchEvent(new Event('input'));s.dispatchEvent(new Event('change'))})()"); g.wait_for_timeout(500); g.evaluate("document.getElementById('close-reader').click()"); g.wait_for_timeout(200)
    b.close()
