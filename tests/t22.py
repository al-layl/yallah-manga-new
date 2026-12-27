import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
src=open('/tmp/t18.py').read(); exec(src[src.index('W='):src.index('mock=')])
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); g.goto('http://localhost:8123/'); g.wait_for_selector('.book')
    g.click('[data-tab=discover]'); g.wait_for_timeout(300); g.evaluate('scrollTo(0,99999)'); g.wait_for_timeout(300); g.screenshot(path='/tmp/M1.png')
    g.click('[data-tab=library]'); g.click('#pick'); g.locator('#shelf .book').first.click(); g.click('#delete-picked'); g.click('#ask-yes'); g.wait_for_timeout(500); g.screenshot(path='/tmp/M2.png')
    g.evaluate(SEED); g.reload(); g.wait_for_timeout(900); g.click('[data-tab=vocab]'); g.click('#study-go')
    for i in range(3): g.wait_for_timeout(350); g.click('#show-answer'); g.click('[data-grade=Easy]')
    g.wait_for_timeout(500); g.screenshot(path='/tmp/M3.png'); g.click('#study-actions button'); g.wait_for_timeout(400); g.screenshot(path='/tmp/M4.png'); print(g.locator('#week li').evaluate_all('l=>l.map(x=>x.getAttribute("aria-label"))')); b.close()
from PIL import Image
o=Image.new('RGB',(4*400,853))
for i in range(4): o.paste(Image.open(f'/tmp/M{i+1}.png').convert('RGB').resize((393,852)),(i*400,0))
o.save('/tmp/M.png')
