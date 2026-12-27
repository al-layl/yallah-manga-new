import sys; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
src=open('/tmp/t18.py').read(); exec(src[src.index('W='):src.index('mock=')])
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852}); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.evaluate(SEED); g.reload(); g.wait_for_selector('.book'); g.wait_for_timeout(500)
    JS='''([act,sel,ms])=>new Promise(r=>{const out=[],e=document.querySelector(sel);eval(act);const t0=performance.now();const f=()=>{const t=performance.now()-t0,s=getComputedStyle(e);out.push([Math.round(t),s.display,(+s.opacity).toFixed(2),s.translate,s.scale]);t<ms?requestAnimationFrame(f):r(out.filter((_,i)=>i%4==0))};requestAnimationFrame(f)})'''
    for name,act,sel in [('tab',"document.querySelector('[data-tab=vocab]').click()",'#vocab'),('tab pill',"document.querySelector('[data-tab=you]').click()",'#you'),('sheet in',"document.querySelector('[data-tab=library]').click();document.getElementById('add').click()",'#add-sheet'),('sheet out',"document.querySelector('#add-sheet .close').click()",'#add-sheet'),('study in',"document.getElementById('today').click()",'#study'),('study out',"document.getElementById('study-close').click()",'#study')]:
        print(name,g.evaluate(JS,[act,sel,420])[:7]); g.wait_for_timeout(200)
    b.close()
