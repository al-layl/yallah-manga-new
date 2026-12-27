import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
src=open('/tmp/t18.py').read(); exec(src[src.index('W='):src.index('mock=')])
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852}); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); g.on('requestfailed',lambda r:print('FAIL',r.url))
    s=lambda i:(g.wait_for_timeout(500),g.screenshot(path=f'/tmp/M{i}.png'))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.evaluate(SEED); g.reload(); g.wait_for_selector('.book')
    g.click('[data-tab=vocab]'); s(0); g.click('#study-go')
    for i in range(12):
        g.wait_for_timeout(250)
        if g.locator('#card .done').count(): break
        if g.locator('#show-answer').count(): g.click('#show-answer')
        g.locator('[data-grade=Easy]').click()
    s(1); g.locator('#study-actions .go').click(); s(2); g.click('[data-tab=library]'); s(3); g.click('[data-tab=discover]'); g.evaluate('scrollTo(0,0)'); g.locator('#discover-intro').scroll_into_view_if_needed(); s(4); b.close()
from PIL import Image
o=Image.new('RGB',(5*403,852),'#555')
for i in range(5): o.paste(Image.open(f'/tmp/M{i}.png').convert('RGB'),(i*403,0))
o.save('/tmp/M.png')
