import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
src=open('/tmp/t18.py').read(); exec(src[src.index('W='):src.index('mock=')])
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); n=[0]
    def shot(): n[0]+=1; g.wait_for_timeout(350); g.screenshot(path=f'/tmp/L{n[0]}.png')
    tab=lambda t:g.click(f'[data-tab={t}]')
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.evaluate(SEED)
    for f in ['/tmp/t.cbz','/tmp/en.epub']:
        g.click('#add'); g.click('#add-files'); g.set_input_files('#files',f); g.wait_for_timeout(100); 
        if f.endswith('cbz'): g.fill('#title','Storm Night'); g.select_option('#lang','en')
        g.click('#import-go'); g.wait_for_timeout(1300)
    g.locator('#shelf .book',has_text='Storm').click(); g.wait_for_timeout(5000)
    b1=g.locator('#bubbles button').first.bounding_box()
    if b1: g.mouse.move(b1['x']+b1['width']/2,b1['y']+b1['height']/2); g.mouse.down(); g.wait_for_timeout(600); g.mouse.up(); g.wait_for_timeout(1200); shot(); g.locator('#word-window .close').click(); g.wait_for_timeout(200)
    else: shot()
    g.mouse.click(196,426); shot(); g.click('#options'); shot(); g.click('#options-sheet .close'); g.click('#close-reader')
    g.reload(); g.wait_for_selector('.book'); shot(); g.evaluate('scrollTo(0,420)'); shot(); g.evaluate('scrollTo(0,0)')
    tab('discover'); shot(); g.locator('#discover-body .book').first.click(); shot(); g.click('#title-sheet .close')
    tab('vocab'); shot(); g.locator('.word').first.click(); shot(); g.click('#word-sheet .close'); g.click('#vocab-design'); g.wait_for_timeout(400); shot(); g.click('#design-sheet .close'); g.click('#vocab-anki'); shot(); g.click('#anki-sheet .close')
    g.click('#study-go'); g.wait_for_timeout(300); g.click('#show-answer'); shot(); g.click('#study-close'); tab('you'); shot(); g.click('#you-library'); shot(); g.click('#connect-sheet .close'); g.click('[data-tab=library]'); g.click('#add'); shot(); g.click('#add-sheet .close')
    g.set_viewport_size({'width':1200,'height':852}); shot(); print(n, g.evaluate('document.documentElement.scrollWidth')); b.close()
from PIL import Image
for part,r in (('A',range(1,9)),('B',range(9,17))):
    o=Image.new('RGB',(4*480,2*1040),'#555')
    for k,i in enumerate(r):
        try: im=Image.open(f'/tmp/L{i}.png').convert('RGB')
        except Exception: continue
        im.thumbnail((470,1019)); o.paste(im,((k%4)*480,(k//4)*1040))
    o.save(f'/tmp/look{part}.png')
