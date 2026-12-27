import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':700},device_scale_factor=2,has_touch=True,is_mobile=True); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.wait_for_timeout(400)
    g.click('#add'); g.click('#add-files'); g.set_input_files('#files','/tmp/en.epub'); g.wait_for_timeout(100); g.click('#import-go'); g.wait_for_timeout(1200)
    g.locator('#shelf .book',has_text='The Lamp').first.click(); g.wait_for_timeout(1000)
    d=c.new_cdp_session(g)
    def swipe(x1,y1,x2,y2):
        d.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x1,'y':y1}]})
        for i in range(1,9): d.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x1+(x2-x1)*i/8,'y':y1+(y2-y1)*i/8}]}); g.wait_for_timeout(16)
        d.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); g.wait_for_timeout(700)
    st=lambda:(g.text_content('#count'),g.evaluate("document.getElementById('stage').scrollTop"),g.locator('#word-window[open]').count())
    print('start',st()); swipe(200,550,200,250); print('scroll',st()); swipe(330,350,60,350); print('swipe left = next',st()); swipe(60,350,330,350); print('back',st())
    w=g.locator('#text-page p span > span > span').nth(2).bounding_box(); d.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':w['x']+8,'y':w['y']+8}]}); g.wait_for_timeout(700); d.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); g.wait_for_timeout(900); print('hold',st(),g.inner_text('#word-window')[:80].replace('\n',' / '))
    g.locator('#word-window button',has_text='Add to deck').click(); g.wait_for_timeout(600); print('ask:',g.inner_text('#ask') if g.locator('#ask[open]').count() else None); (g.click('#ask-yes') if g.locator('#ask[open]').count() else None); g.wait_for_timeout(400); g.wait_for_timeout(300)
    g.touchscreen.tap(196,350); g.wait_for_timeout(400); print('after tap:',g.inner_text('#ask') if g.locator('#ask[open]').count() else None, 'reader open', g.is_visible('#reader'), 'window', g.locator('dialog[open]').evaluate_all('d=>d.map(x=>x.id)')); g.screenshot(path='/tmp/s3.png'); (g.click('#ask-no') if g.locator('#ask[open]').count() else None); g.wait_for_timeout(300); g.locator('.bar-bottom button').last.click(); g.wait_for_timeout(400); g.click('#larger'); g.click('#larger'); g.wait_for_timeout(200); g.screenshot(path='/tmp/s1.png'); print('size',g.evaluate("getComputedStyle(document.getElementById('text-page')).fontSize"),'overflow',g.evaluate("document.documentElement.scrollWidth"))
    g.keyboard.press('Escape'); g.evaluate("document.getElementById('close-reader').click()"); g.wait_for_timeout(300); g.click('[data-tab=vocab]'); g.wait_for_timeout(400); print('vocab',g.locator('main li').all_inner_texts()[:2])
    g.click('[data-tab=you]'); g.click('#you-library'); g.click('#kinds button >> nth=2'); g.wait_for_timeout(200); g.screenshot(path='/tmp/s2.png'); b.close()
