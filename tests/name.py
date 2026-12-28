# The app was called YallaManga before. What people saved under that name must still be found.
from playwright.sync_api import sync_playwright
import re,sys
bad=0
def ok(n,v,x=''):
    global bad; bad|=not v; print('ok  ' if v else 'FAIL',n,x if not v else '')
def model(p,saved):
    c=p.new_context(); g=c.new_page(); g.goto('http://localhost:8123/')
    if saved: g.evaluate("v=>localStorage.setItem('anki',v)",saved); g.reload()
    g.wait_for_timeout(500)
    r=g.evaluate("async()=>{const a=await import('/js/anki.js');return [a.MODEL,a.settings().model,a.settings().deck,a.tagsFor({lang:'ja'})[0]]}")
    t=g.evaluate("document.title+' '+document.documentElement.outerHTML"); c.close(); return r,t
with sync_playwright() as w:
    p=w.chromium.launch()
    r,t=model(p,''); ok('new people get Hakoon in Anki',r==['Hakoon','Hakoon','Hakoon','hakoon'],r); ok('old name is nowhere on screen','YallaManga' not in t and t.startswith('Hakoon'),re.findall('.{40}YallaManga.{20}',t))
    r,_=model(p,'{"way":"computer","deck":"YallaManga","model":"YallaManga"}'); ok('cards sent before are still found',r==['YallaManga']*3+['yallamanga'],r)
    r,_=model(p,'{"way":"computer","deck":"Mine","model":"Hakoon"}'); ok('a chosen deck stays',r==['Hakoon','Hakoon','Mine','hakoon'],r)
    p.close()
sys.exit(bad)
