from playwright.sync_api import sync_playwright
import time
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,has_touch=True); g=c.new_page()
    g.on('console',lambda m:m.type in('error','warning') and 'Parameter' not in m.text and 'TUNNEL' not in m.text and print('C',m.text[:300])); g.on('pageerror',lambda e:print('ERR',e))
    lab=lambda:g.eval_on_selector_all('#covers p','x=>x.map(e=>e.textContent)')
    def hold(fx,fy):
        bx=g.locator('#page').bounding_box(); g.mouse.move(bx['x']+bx['width']*fx,bx['y']+bx['height']*fy); g.mouse.down(); g.wait_for_timeout(500); g.mouse.up(); g.wait_for_timeout(500)
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.wait_for_timeout(300)
    g.click('.book'); g.wait_for_selector('#ask[open]'); print(g.inner_text('#ask-text')); g.click('#ask-yes'); t=time.time(); g.wait_for_selector('#covers p',timeout=90000); print('opened translated',round(time.time()-t,1),lab()); g.wait_for_timeout(3500); g.screenshot(path='/tmp/s1.png')
    hold(.805,.53); print('hold ta:',g.inner_text('#pop-word'),g.inner_text('#pop-reading'),'|',g.inner_text('#pop-meaning')); g.screenshot(path='/tmp/s2.png')
    g.click('#save-word'); g.wait_for_timeout(500); print(g.inner_text('#status'),lab())
    hold(.86,.45); print('hold kasa:',g.inner_text('#pop-word')); g.mouse.click(20,840); g.wait_for_timeout(200); print('closed',g.locator('#word-window[open]').count()==0)
    g.mouse.click(196,300); g.wait_for_timeout(400); g.screenshot(path='/tmp/s3.png'); g.click('#options'); g.wait_for_timeout(200); g.screenshot(path='/tmp/s4.png'); g.click('#show-original'); print('orig',lab())
    g.click('#close-reader'); g.click('[data-tab=you]'); g.select_option('#language','ar'); g.click('[data-tab=library]')
    g.click('#add'); g.click('#add-files'); g.set_input_files('#files','/tmp/t.cbz'); g.fill('#title','Storm Night'); g.select_option('#lang','en'); g.click('#import-go'); g.wait_for_function("document.querySelectorAll('#shelf .book').length==2")
    g.click('#shelf .book >> nth=0'); g.click('#ask-yes'); g.wait_for_selector('#covers p',timeout=90000); print(lab()); g.wait_for_timeout(4000)
    g.mouse.click(370,400); g.wait_for_timeout(250); print('instant p2',g.inner_text('#count'),lab())
    g.mouse.move(300,400); g.mouse.down(); g.mouse.move(120,405,steps=4); g.mouse.up(); g.wait_for_timeout(250); print('swipe',g.inner_text('#count'),lab())
    hold(.36,.15); print('en word:',g.inner_text('#pop-word'),'|',g.inner_text('#pop-meaning')); g.screenshot(path='/tmp/s5.png'); g.keyboard.press('Escape'); g.wait_for_timeout(200)
    g.mouse.click(196,700); g.wait_for_timeout(300); g.click('#previous'); g.wait_for_timeout(200); g.click('#close-reader'); g.wait_for_timeout(200); g.screenshot(path='/tmp/s6.png')
    g.click('#pick'); g.click('#shelf .book >> nth=0'); g.click('#delete-picked'); g.click('#ask-yes'); g.wait_for_timeout(300); print('books',g.locator('#shelf .book').count()); b.close()
