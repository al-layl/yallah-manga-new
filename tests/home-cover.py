# A manga without a cover from AniList shows its own first page on Home, both sharp and as the blur behind it.
from playwright.sync_api import sync_playwright
import sys,os
with sync_playwright() as w:
    b=w.chromium.launch(); g=b.new_page(viewport={'width':400,'height':800}); g.goto('http://localhost:8123/'); g.wait_for_timeout(500)
    g.click('#add'); g.click('#add-files'); g.set_input_files('#files',os.path.join(os.path.dirname(os.path.abspath(__file__)),'samples','t.cbz')); g.select_option('#lang','en'); g.click('#import-go'); g.wait_for_timeout(3500)
    bad=0
    for when in ('at once','after opening again'):
        sizes=g.evaluate("[...document.querySelectorAll('#hero img')].map(i=>i.naturalWidth)"); good=len(sizes)==2 and all(sizes); bad|=not good; print('ok  ' if good else 'FAIL','home cover',when,sizes); g.reload(); g.wait_for_timeout(2500)
    b.close()
sys.exit(bad)
