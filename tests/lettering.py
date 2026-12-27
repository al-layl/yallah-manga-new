"""Reads English comic pages, puts them in spoken Arabic and letters the bubbles. Needs /tmp/lug.cbz. Pictures: /tmp/L*.png"""
import sys,json
from playwright.sync_api import sync_playwright
T=sys.argv[1] if len(sys.argv)>1 else 'ar-PS'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']); g=b.new_context(viewport={'width':834,'height':1195},ignore_https_errors=True).new_page(); g.on('pageerror',lambda e:print('PAGE ERROR',e)); g.on('console',lambda m:m.type=='error' and 'Parameter' not in m.text and print('CON',m.text[:300]))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); l,_,d=T.partition('-')
    g.click('[data-tab=you]'); g.select_option('#language',l); d and g.select_option('#dialect',d); g.click('[data-tab=library]'); g.click('#add'); g.click('#add-files'); g.set_input_files('#files','/tmp/lug.cbz'); g.wait_for_timeout(200); g.select_option('#lang','en'); g.click('#import-go'); g.wait_for_timeout(1500)
    g.evaluate("""async()=>{const s=await import('/js/shelves.js');const w={key:'anilist:30013',id:30013,title:'One Piece',names:['One Piece'],genres:[]};await s.change(w,{});const db=await new Promise(r=>{const q=indexedDB.open('yallamanga');q.onsuccess=()=>r(q.result)});await new Promise(r=>{const t=db.transaction('books','readwrite');const o=t.objectStore('books');o.getAll().onsuccess=e=>{for(const x of e.target.result)if(x.pages===2){x.work=w.key;o.put(x)}};t.oncomplete=r})}""")
    g.reload(); g.wait_for_selector('.book'); g.locator('#shelf .book').first.click(); g.wait_for_timeout(800)
    if g.locator('#ask[open]').count(): g.click('#ask-yes')
    for n in (1,2):
        g.wait_for_function("document.querySelectorAll('#covers p').length>3 && document.getElementById('status').hidden",timeout=180000); g.wait_for_timeout(1500); g.screenshot(path=f'/tmp/L{n}.png')
        for a,t in g.evaluate("""async(n)=>{const db=await new Promise(r=>{const q=indexedDB.open('yallamanga');q.onsuccess=()=>r(q.result)});const all=await new Promise(r=>{db.transaction('pages').objectStore('pages').getAll().onsuccess=e=>r(e.target.result)});const pg=all.filter(x=>x.id.endsWith(':'+(n-1))&&x.bubbles).sort((a,b)=>b.bubbles.length-a.bubbles.length)[0];return pg.bubbles.map(b=>[b.text,Object.values(b.translations||{}).at(-1)])}""",n): print('  ',a,' => ',t)
        print('--- page',n,g.evaluate("[...document.querySelectorAll('#covers p')].map(p=>parseFloat(p.style.fontSize)||p.style.font.match(/[\\d.]+px/)?.[0])")); g.keyboard.press('ArrowRight' if l!='ar' else 'ArrowRight'); g.wait_for_timeout(700)
        if g.text_content('#count')[0]!='2' and n==1: g.keyboard.press('ArrowLeft'); g.wait_for_timeout(700)
    b.close()
