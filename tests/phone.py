# Reading and translating on a phone with little memory: refuses large shared memories, or ends an engine without a word.
import sys,os,time,glob,subprocess,zipfile
from playwright.sync_api import sync_playwright
subprocess.run(['python3',os.path.join(os.path.dirname(__file__),'comics.py')],check=True)
bad=[]
def ok(name,yes,more=''):
    print('ok  ' if yes else 'BAD ',name,more)
    if not yes: bad.append(name)
def limit(mb): return "const _M=WebAssembly.Memory;WebAssembly.Memory=new Proxy(_M,{construct(t,[o]){if(o.shared&&(o.maximum||0)/16>%d)throw new RangeError('Out of memory');return new t(o)}});\n"%mb
def run(p,name,eng,mb,to,kill=None):
    d=dict(p.devices['iPhone 15']); d.pop('default_browser_type',None)
    b=getattr(p,eng).launch(); c=b.new_context(**d); g=c.new_page(); g.on('pageerror',lambda e:(print('ERR',str(e)[:200]),bad.append(name+' error')))
    c.route('**/ort-wasm-simd-threaded.mjs',lambda r:(lambda a:r.fulfill(response=a,body=limit(mb)+a.text()))(r.fetch()))
    dead=[0]
    if kill: # the first engine of this kind never answers again after it started
        def one(r):
            a=r.fetch(); dead[0]+=1; t=a.text()
            if dead[0]==1: t=t.replace("self.onmessage = ","const real = self.postMessage.bind(self); let said = 0; self.postMessage = (m) => { if (said++ < 1) real(m); };\nself.onmessage = ",1)
            r.fulfill(response=a,body=t)
        c.route(f'**/js/{kill}',one); c.route('**/js/line-reader.js',lambda r:(lambda a:r.fulfill(response=a,body=a.text().replace('find: 40000, read: 60000','find: 4000, read: 4000')))(r.fetch())); c.route('**/js/translate.js',lambda r:(lambda a:r.fulfill(response=a,body=a.text().replace('60000 + 8000 * (data.lines?.length || 0)','5000')))(r.fetch()))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.evaluate("t=>{localStorage.setItem('target',t);localStorage.setItem('swipe','ltr')}",to); g.reload(); g.wait_for_selector('.book')
    g.click('#add'); g.click('#add-files'); g.set_input_files('#files','/tmp/k/Storm Night, Chapter 1.cbz'); g.select_option('#lang','en'); g.click('#import-go'); g.wait_for_selector('#import-sheet:not([open])',state='attached',timeout=60000)
    g.locator('#shelf .book',has_text='Storm').click(); g.wait_for_timeout(700)
    if g.locator('#ask[open]').count(): g.click('#ask-yes')
    t=time.time(); times=[]
    for n in (1,2,3):
        try: g.wait_for_function("n=>document.getElementById('count').textContent.startsWith(n+' ')&&document.querySelectorAll('#bubbles button').length",arg=n,timeout=90000); read=time.time()-t
        except Exception: ok(f'{name}: page {n} was read',False,g.text_content('#status')); break
        if mb>150:
            try: g.wait_for_function("document.querySelectorAll('#covers p').length>=document.querySelectorAll('#bubbles button').length",timeout=90000)
            except Exception: ok(f'{name}: page {n} was translated',False,g.text_content('#status')); break
        times.append([round(read,1),round(time.time()-t,1)]); t=time.time(); g.evaluate("document.getElementById('next').click()")
    else:
        g.wait_for_timeout(600); g.evaluate("document.getElementById('options').click()"); g.wait_for_timeout(500)
        ok(f'{name}: three pages',True,f"{times} | {g.text_content('#took')}")
        if mb<=150: ok(f'{name}: says why',"didn’t start" in g.text_content('#status') or 'Problem' in g.text_content('#took'),g.text_content('#status'))
    c.unroute_all(behavior='ignoreErrors'); g.wait_for_timeout(300); b.close()
with sync_playwright() as p:
    have=os.path.exists(p.webkit.executable_path)
    safari='webkit' if have else 'chromium'
    run(p,'roomy iPhone',safari,1024,'ar-PS'); run(p,'tight iPhone',safari,300,'ar-PS'); run(p,'Spanish',safari,300,'es')
    run(p,'no room at all','chromium',100,'ar-PS')
    run(p,'reader ended','chromium',1024,'es','reading-worker.js'); run(p,'translator ended','chromium',1024,'ar-PS','dialect-worker.js')
print('failed:',bad) if bad else print('all good'); sys.exit(1 if bad else 0)
