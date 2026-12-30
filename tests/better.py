"""You → Better translations, on a made-up phone: the test and its report, and what takes over when memory runs short.
Pictures: /tmp/better.png and /tmp/better-dark.png"""
import json,re,sys
from playwright.sync_api import sync_playwright
bad=[]
def ok(name,yes,more=''):
    print('ok  ' if yes else 'BAD ',name,more)
    if not yes: bad.append(name)
seen=lambda **k:dict(dict(took=0,peak=0,least=0,load=0,read=0,write=0,answers=0,hottest=0,cuts=0,fell=0,need=0),**k)
def phone(): return {'models':[{'name':'best','size':4977171584,'fits':True,'have':True,'getting':False,'got':0,'trouble':'','seen':seen()},{'name':'light','size':3106738272,'fits':True,'have':True,'getting':False,'got':0,'trouble':'','seen':seen()}],'hot':False,'heat':0,'saver':False,'room':9e10,'memory':8e9,'limit':5e9,'left':4.6e9}
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2); g=c.new_page(); g.on('pageerror',lambda e:(print('ERR',str(e)[:200]),bad.append('page error')))
    now=phone(); asked=[]; fail={}
    def native(r):
        what=r.request.url.split('/native/')[1]
        if what=='brain': return r.fulfill(status=200,body=json.dumps(now))
        if what.startswith('brain/anew'):
            m=next(m for m in now['models'] if m['name']==what.split('=')[1]); m['seen']=seen(); m['fits']=True; return r.fulfill(status=200,body='')
        if what=='think':
            q=r.request.post_data_json; asked.append(q['model'])
            if q['model'] in fail: return r.fulfill(status=500,headers={'X-Yalla-Problem':fail[q['model']]},body='')
            m=next(m for m in now['models'] if m['name']==q['model']); m['seen']=seen(took=3.1e9,peak=3.4e9,least=1.5e9,load=6200,read=410,write=17.5,answers=len(asked)); now['heat']=min(1,len(asked)//2)
            lines=re.findall(r'^\[(\d+)\] (.*)$',q['prompt'].split('Translate:')[-1],re.M)
            return r.fulfill(status=200,body=''.join(f'[{n}] Vale, ya voy{re.search(r"[.!?…]*$",t).group() or "."}\n' for n,t in lines)+'\x04'+json.dumps({'in':200,'out':100,'read':488,'write':5714,'heat':0}))
        r.fulfill(status=200,body='')
    c.route('**/native/**',native)
    c.route('http://localhost:8123/',lambda r:(lambda a:r.fulfill(response=a,body=a.text().replace('<html lang="en">','<html lang="en" data-native="ios" data-key="k">')))(r.fetch()))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.evaluate("localStorage.setItem('target','es-ES')"); g.reload(); g.wait_for_selector('.book')
    g.click('[data-tab=you]'); g.wait_for_selector('#better:not([hidden])'); ok('the test is there',g.locator('#test-quick').is_visible())
    g.click('#test-quick'); g.wait_for_selector('#test-report:not([hidden])',timeout=20000); t=g.text_content('#test-report'); print(t)
    ok('says how it ended','finished, 2 pages' in t); ok('memory','at most: 3.10 GB' in t and 'Least that was left: 1.50 GB' in t); ok('speed','17.5 tokens a second' in t); ok('heat','cool at the start' in t and 'warm at' in t); ok('uses the better one',set(asked)=={'best'})
    ok('the button is itself again',g.text_content('#test-quick')=='Test this phone'); ok('says what it takes','Takes 3.1 GB of memory' in g.text_content('#better-models'))
    g.locator('#better').scroll_into_view_if_needed(); g.wait_for_timeout(300); g.screenshot(path='/tmp/better.png')
    ok('nothing sticks out',g.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    # Too little memory in the middle of it.
    fail['best']='memory'; g.click('#test-quick'); g.wait_for_function("/too little memory/.test(document.getElementById('test-report').textContent)",timeout=20000); ok('says that it stopped in time',True)
    r=g.evaluate("""async()=>{const {modelNow,asker}=await import('/js/brain.js');const out=[await modelNow()];try{await asker('light')({prompt:'x',most:1})}catch(e){out.push(e.why)}out.push(await modelNow());return out}""") if fail.update(light='memory') is None else 0
    ok('the lighter one takes over, then the small translators',r==['light','memory',''],r)
    now.update(phone()); now['models'][0]['fits']=False; now['hot']=True; fail.clear()
    now['heat']=3; ok('nothing large on a phone that is far too hot',g.evaluate("async()=>{const b=await import('/js/brain.js');await b.lookAt(true);return b.modelNow()}")=='')
    g.reload(); g.wait_for_selector('.book'); g.click('[data-tab=you]'); g.wait_for_selector('#better:not([hidden])')
    hold={}
    c.unroute('**/native/**'); c.route('**/native/**',lambda r:(now.update(hold),native(r),now.update(hold)))
    hold.update(heat=2,hot=True,saver=True); g.click('#test-long'); g.wait_for_function("/already warm/.test(document.getElementById('better-note').textContent)"); ok('the heat test waits for a cool phone',True)
    g.click('#test-quick'); g.wait_for_selector('#test-report:not([hidden])',timeout=20000); t=g.text_content('#test-report'); ok('the short test runs on a hot phone that saves power','finished, 2 pages' in t and 'hot at the start' in t and 'Low Power Mode: on' in t,t)
    hold.update(heat=3); g.click('#test-quick'); g.wait_for_function("/far too hot/.test(document.getElementById('better-note').textContent)"); ok('but not on one that is far too hot',True)
    hold.clear()
    now.update(phone()); [m.update(fits=False) for m in now['models']]; g.reload(); g.wait_for_selector('.book'); g.click('[data-tab=you]'); g.wait_for_timeout(500)
    ok('one that is too big is said to be','Too big' in g.text_content('#better-models')); ok('and not used',g.evaluate("import('/js/brain.js').then(b=>b.modelNow())")=='')
    [m.update(have=False) for m in now['models']]; g.reload(); g.wait_for_selector('.book'); g.click('[data-tab=you]'); g.wait_for_timeout(500); ok('and not offered',not g.locator('#better').is_visible())
    now.update(phone()); g.evaluate("localStorage.setItem('look','dark')"); g.reload(); g.wait_for_selector('.book'); g.click('[data-tab=you]'); g.wait_for_timeout(400); g.click('#test-quick'); g.wait_for_selector('#test-report:not([hidden])'); g.locator('#better').scroll_into_view_if_needed(); g.wait_for_timeout(300); g.screenshot(path='/tmp/better-dark.png'); b.close()
print('failed:',bad) if bad else print('all good'); sys.exit(1 if bad else 0)
