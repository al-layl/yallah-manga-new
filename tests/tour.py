import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
src=open('/tmp/t18.py').read(); exec(src[src.index('W='):src.index('mock=')])
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); g.on('requestfailed',lambda r:print('FAIL',r.url)); n=[0]
    def s(w=500): n[0]+=1; g.wait_for_timeout(w); g.screenshot(path=f'/tmp/N{n[0]}.png')
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.evaluate(SEED); g.reload(); g.wait_for_selector('.book')
    s(); g.click('[data-tab=discover]'); s(); g.fill('#find-title','zzz'); s(); g.fill('#find-title','')
    g.click('[data-tab=vocab]'); s(); g.fill('#find-word','qqq'); s(); g.fill('#find-word',''); g.click('[data-tab=you]'); s()
    g.click('[data-tab=library]'); g.click('#add'); g.click('#add-files'); g.set_input_files('#files','/tmp/t.cbz'); g.wait_for_timeout(200); g.fill('#title','Storm Night'); g.select_option('#lang','en'); g.click('#import-go'); g.wait_for_timeout(1500)
    g.locator('#shelf .book',has_text='Storm').click(); g.wait_for_timeout(5000)
    x=g.locator('#bubbles button').first.bounding_box(); g.mouse.move(x['x']+x['width']/2,x['y']+x['height']/2); g.mouse.down(); g.wait_for_timeout(600); g.mouse.up(); g.wait_for_timeout(1000); g.click('#save-word'); s(700); print(repr(g.inner_text('#status')))
    g.mouse.click(196,700); g.wait_for_timeout(300); g.click('#close-reader'); g.click('[data-tab=vocab]'); g.click('#study-go')
    for i in range(14):
        g.wait_for_timeout(250)
        if g.locator('#card .done').count(): break
        if g.locator('#show-answer').count(): g.click('#show-answer')
        g.locator('[data-grade=Easy]').click()
    s(); b.close()
from PIL import Image
o=Image.new('RGB',(4*413+20,2*872+20),'#d9cfba')
for k in range(8):
    m=Image.open(f'/tmp/N{k+1}.png').convert('RGB').resize((393,852),Image.LANCZOS); o.paste(m,(20+(k%4)*413,20+(k//4)*872))
o.save('/home/claude/mascot/new-build.png')
