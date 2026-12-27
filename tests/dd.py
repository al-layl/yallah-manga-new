import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,has_touch=True); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); n=[0]
    def shot(w=450): n[0]+=1; g.wait_for_timeout(w); g.screenshot(path=f'/tmp/P{n[0]}.png')
    pick=lambda s:g.locator('.pick',has=g.locator(s))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.click('[data-tab=you]'); g.wait_for_timeout(400)
    pick('#language').click(); shot(); g.locator('.menu button',has_text='French').click(); g.wait_for_timeout(400); print('lang',g.input_value('#language'),'menus',g.locator('.menu').count())
    pick('#dialect').click(); shot(); g.keyboard.press('Escape'); g.wait_for_timeout(400); print('esc closes',g.locator('.menu').count(),g.evaluate('document.activeElement.id'))
    pick('#look').click(); g.locator('.menu button',has_text='Dark').click(); g.wait_for_timeout(300); pick('#language').click(); shot()
    pick('#language').click(force=True); g.wait_for_timeout(400); print('second tap closes',g.locator('.menu').count())
    pick('#swipe').click(); g.wait_for_timeout(300); g.mouse.click(200,60); g.wait_for_timeout(400); print('tap away closes',g.locator('.menu').count())
    g.focus('#language'); g.keyboard.press('Enter'); g.keyboard.type('ge'); g.keyboard.press('Enter'); g.wait_for_timeout(400); print('keys',g.input_value('#language'))
    g.click('[data-tab=library]'); g.click('#add'); g.click('#add-files'); g.set_input_files('#files','/tmp/t.cbz'); g.wait_for_timeout(600); pick('#lang').click(); shot(); g.locator('.menu button',has_text='English').click(); g.wait_for_timeout(400); print('in a sheet',g.input_value('#lang'),g.locator('#import-sheet[open]').count()); g.locator('#import-sheet .close').click(); g.wait_for_timeout(400)
    g.click('[data-tab=vocab]'); g.click('#vocab-design'); g.wait_for_timeout(500); f=g.locator('.field .pick').last; f.scroll_into_view_if_needed(); f.click(); shot(); g.locator('.menu button',has_text='Front').click(); g.wait_for_timeout(300); print('card field moved', g.locator('.menu').count())
    g.locator('#design-sheet .close').click(); g.wait_for_timeout(400); g.set_viewport_size({'width':1200,'height':800}); g.click('[data-tab=you]'); g.wait_for_timeout(300); pick('#language').click(); shot(); b.close()
o=Image.new('RGB',(5*413+20,892),'#777')
for k in range(5): o.paste(Image.open(f'/tmp/P{k+1}.png').convert('RGB').resize((393,852)),(20+k*413,20))
o.save('/tmp/P.png')
