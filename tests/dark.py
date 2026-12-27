import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
src=open('/tmp/t18.py').read(); exec(src[src.index('W='):src.index('mock=')])
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); n=[0]
    def shot(): n[0]+=1; g.wait_for_timeout(500); g.screenshot(path=f'/tmp/D{n[0]}.png')
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); shot(); g.click('[data-tab=vocab]'); shot(); g.click('[data-tab=discover]'); g.evaluate("scrollTo(0,0)")
    g.click('[data-tab=you]'); g.select_option('#look','dark'); shot(); g.evaluate(SEED); g.reload(); g.wait_for_selector('.book'); shot()
    g.click('[data-tab=vocab]'); shot(); g.click('[data-tab=discover]'); g.wait_for_timeout(200); g.evaluate("scrollTo(0,500)"); shot()
    g.click('[data-tab=you]'); g.evaluate("[...document.querySelectorAll('#you button')].find(b=>/track/i.test(b.textContent))?.click()"); shot(); g.click('[data-tab=library]') if g.locator('[data-tab=library]').is_visible() else 0; g.evaluate("scrollTo(0,0)"); g.click('.lead'); g.wait_for_timeout(2500); shot(); b.close()
from PIL import Image
o=Image.new('RGB',(4*480,2*1040),'#555')
for k in range(8):
    im=Image.open(f'/tmp/D{k+1}.png').convert('RGB'); im.thumbnail((470,1019)); o.paste(im,((k%4)*480,(k//4)*1040))
o.save('/tmp/lookD.png')
