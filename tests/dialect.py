"""Reads the sample page in spoken Palestinian Arabic, holds a word, imports a dictionary and an AVIF comic."""
import sys,glob,zipfile,json
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8123/'
from PIL import Image
Image.open(__file__.rsplit('/tests/',1)[0]+'/app/sample/page-1.jpg' if '/tests/' in __file__ else '/home/claude/yallamanga-app/sample/page-1.jpg').convert('RGB').save('/tmp/a.avif'); y=zipfile.ZipFile('/tmp/avif.cbz','w'); y.write('/tmp/a.avif','1.avif'); y.close()
z=zipfile.ZipFile('/tmp/own.zip','w'); z.writestr('index.json',json.dumps({'title':'Test Levantine','revision':'1','format':3,'sourceLanguage':'ara'})); z.writestr('term_bank_1.json',json.dumps([['شمسية','شَمْسِيِّة','n','',0,['umbrella',{'type':'structured-content','content':[{'tag':'span','content':'parasol'}]}],1,''],['دنيا','دِنْيَا','n','',0,['world; weather'],2,'']])); z.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox'],ignore_default_args=['--hide-scrollbars']); c=b.new_context(viewport={'width':402,'height':874},device_scale_factor=2,has_touch=True,is_mobile=True,ignore_https_errors=True); g=c.new_page(); g.on('pageerror',lambda e:print('PAGE ERROR',e)); g.on('console',lambda m:m.type=='error' and print('CON',m.text[:200]))
    g.goto(U); g.wait_for_selector('.book'); g.click('[data-tab=you]'); g.select_option('#language','ar'); g.select_option('#dialect','PS'); print(g.inner_text('#target-note'))
    g.set_input_files('#add-dictionary',sys.argv[2] if len(sys.argv)>2 else '/tmp/own.zip'); g.wait_for_timeout(1500); print(g.inner_text('#dictionary-note'),'|',g.inner_text('#dictionaries').replace('\n',' / '))
    g.click('[data-tab=library]'); g.locator('#hero .lead').click(); g.wait_for_selector('#ask[open]'); print(g.inner_text('#ask-text')); g.click('#ask-yes')
    g.wait_for_selector('#covers p',timeout=120000); g.wait_for_timeout(1500); g.screenshot(path='/tmp/d1.png'); print('page:',g.locator('#covers p').all_inner_texts())
    x=g.locator('#covers p').nth(1).bounding_box(); g.mouse.move(x['x']+x['width']*.5,x['y']+x['height']*.6); g.mouse.down(); g.wait_for_timeout(600); g.mouse.up(); g.wait_for_timeout(1500); g.screenshot(path='/tmp/d2.png'); print('held:',g.inner_text('#pop-word'),'|',g.inner_text('#pop-meaning'))
    g.keyboard.press('Escape'); g.wait_for_timeout(400); g.evaluate("document.getElementById('close-reader').click()")
    g.click('#add'); g.click('#add-files'); g.set_input_files('#files','/tmp/avif.cbz'); g.wait_for_timeout(200); g.select_option('#lang','ja'); g.click('#import-go'); g.wait_for_timeout(2500); print('avif import:',g.inner_text('#import-status') or 'ok',g.locator('#shelf .book').count())
    d=b.new_context(viewport={'width':1200,'height':760},ignore_https_errors=True).new_page(); d.goto(U); d.wait_for_selector('.book'); d.click('[data-tab=you]'); d.click('#you-anki'); d.wait_for_timeout(700); d.evaluate("document.querySelector('#anki-computer details').open=true"); d.wait_for_timeout(300); d.screenshot(path='/tmp/d3.png'); d.keyboard.press('Escape'); d.click('[data-tab=discover]'); d.wait_for_selector('.ranked',timeout=20000); d.wait_for_timeout(2500); d.locator('.ranked').nth(3).click(); d.wait_for_timeout(3500); d.screenshot(path='/tmp/d4.png')
    b.close()
