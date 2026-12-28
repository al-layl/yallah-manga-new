"""The app's own engine must read and translate exactly like the web one. Compares both, and times them."""
import sys,base64,json,glob
from playwright.sync_api import sync_playwright
PAGES=sys.argv[1:]
JS="""async([pages,lines])=>{const R=await import('/js/line-reader.js');const T=await import('/js/translate.js');const {nameWords}=await import('/js/names.js');const out={read:[],say:[],ms:{}};await R.prepare();
 let t=performance.now();for(const u of pages){const img=await createImageBitmap(await (await fetch(u)).blob());out.read.push((await R.readLines(img,true,'One Piece',new Map())).map(b=>b.text))}out.ms.read=Math.round((performance.now()-t)/pages.length);
 const r=T.route('en','ar-PS');t=performance.now();await T.prepare(r,()=>{});out.ms.start=Math.round(performance.now()-t);t=performance.now();const L=[...lines,...out.read.flat()];const s=await T.translateBubbles(r,L,'ar-PS',nameWords([{name:'Luffy Monkey',role:'Main'}],null));out.ms.say=Math.round((performance.now()-t)/L.length);out.lines=L.length;out.say=s.map(x=>typeof x==='string'?x:x.text);return out}"""
def run(port):
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--no-sandbox']); g=b.new_page(); g.on('console',lambda m:m.type=='error' and '404' not in m.text and 'NOT_FOUND' not in m.text and print('CON',m.text[:200])); g.goto(f'http://localhost:{port}/'); g.wait_for_selector('.book')
        r=g.evaluate(JS,[['data:image/png;base64,'+base64.b64encode(open(f,'rb').read()).decode() for f in PAGES],['SHUT UP!!','WHERE ARE YOU GOING?','I WILL BECOME KING OF THE PIRATES!!']]); b.close(); return r
web,own=run(8123),run(8130)
def same(a,b): return sum(x==y for x,y in zip(a,b)),len(a)
rw,ro=[x for p in web['read'] for x in p],[x for p in own['read'] for x in p]
print('read the same',same(rw,ro),'said the same',same(web['say'],own['say'])); print('web',web['ms'],'lines',web['lines']); print('app',own['ms'])
for a,b in list(zip(web['say'],own['say'])): a!=b and print('  ',a,'|',b)
