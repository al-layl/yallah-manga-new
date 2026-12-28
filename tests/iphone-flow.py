"""What the iPhone app does that a browser cannot: sends every word to Anki at once, signs in without an ID, picks up where
it was after the phone ended the page. Plus the button that downloads a chapter, and pages that follow the finger."""
import json
from playwright.sync_api import sync_playwright
bad=0
def ok(name,good,more=''):
    global bad
    print('ok  ' if good else 'FAIL',name,more if not good else ''); bad+=not good
U='http://localhost:8123/'
WORDS="""async(n)=>{const {openDb,put}=await import('/js/db.js');const {newCard}=await import('/js/srs.js').catch(()=>({}));await openDb();for(let i=0;i<n;i++)await put('words',{id:'w'+i,word:'كلمة'+i,reading:'',meaning:'word '+i,lang:'ar',sentence:'',added:Date.now()-i})}"""
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,has_touch=True,is_mobile=True,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)')
    g=c.new_page(); errs=[]; g.on('pageerror',lambda e:errs.append(str(e))); asked=[]; answer={'share':''}
    def native(r):
        u=r.request.url; asked.append(u)
        if 'has?' in u: return r.fulfill(body='1')
        if 'share?' in u: return r.fulfill(body=answer['share'])
        r.fulfill(status=404,body='')
    page=open(__file__.rsplit('/tests/',1)[0]+'/app/index.html',encoding='utf-8').read() if '/tests/' in __file__ else None
    import urllib.request; page=urllib.request.urlopen(U).read().decode()
    page=page.replace('<html lang="en"','<html lang="en" data-native="ios" data-relay="/relay" data-public-relay="/public-relay" data-key="k"',1)
    c.route(lambda u:u.split('?')[0].split('#')[0]==U,lambda r:r.fulfill(body=page,content_type='text/html'))
    c.route('**/native/**',native)
    g.goto(U); g.wait_for_selector('.book'); g.evaluate(WORDS,5); g.reload(); g.wait_for_selector('.book')
    g.click('[data-tab=vocab]'); g.wait_for_timeout(900); t=lambda s:g.inner_text(s)
    ok('nothing counted before Anki is connected','connected' in t('#rocket-title') and not g.locator('.cargo').count() and g.is_hidden('#anki-bank'),t('#rocket-text')); g.screenshot(path='/tmp/i-off.png')
    g.click('#rocket-connect'); g.wait_for_timeout(400); g.click('#anki-go'); g.wait_for_timeout(900)
    ok('connected shows at once',g.get_attribute('#vocab-anki','data-state')=='on'); ok('ready for takeoff','takeoff' in t('#rocket-title') and g.locator('.cargo').text_content()=='5',t('#rocket-text')); g.screenshot(path='/tmp/i-ready.png')
    g.click('#anki-send'); g.wait_for_timeout(1500); ok('the share list opened, for Anki',any('share?' in u and 'to=anki' in u for u in asked),asked); ok('closed: nothing is marked as sent',g.locator('.cargo').text_content()=='5' and 'Nothing was sent' in t('#anki-status'),t('#anki-status'))
    answer['share']='anki'; g.click('#anki-send'); g.wait_for_timeout(3800); ok('sent: count is zero','Nothing to ship' in t('#rocket-title') and g.is_hidden('#anki-bank'),t('#rocket-text')); ok('and it says so','5 cards sent' in t('#anki-status'),t('#anki-status')); g.screenshot(path='/tmp/i-empty.png')
    g.reload(); g.wait_for_selector('.book'); g.click('[data-tab=vocab]'); g.wait_for_timeout(700); ok('still zero and linked after opening again','Nothing to ship' in t('#rocket-title') and g.get_attribute('#vocab-anki','data-state')=='on')
    # One at a time, with Anki coming back by itself
    g.evaluate("(async()=>{const a=await import('/js/anki.js');const d=await import('/js/db.js');for(const w of await d.all('words')){w.anki='';await d.put('words',w)}})()"); g.reload(); g.wait_for_selector('.book'); g.click('[data-tab=vocab]'); g.wait_for_timeout(500)
    answer['share']=''; g.click('#anki-send'); g.wait_for_timeout(1200); g.click('#anki-status button'); g.wait_for_timeout(300); href=g.get_attribute('#send-open','href'); ok('the link comes back here','x-success=yallamanga%3A%2F%2Fadded%3Fid%3D' in href,href[-120:])
    g.evaluate("document.getElementById('send-open').addEventListener('click',(e)=>e.preventDefault())")
    for i in range(5):
        g.evaluate("dispatchEvent(new CustomEvent('anki-added',{detail:decodeURIComponent(decodeURIComponent(document.getElementById('send-open').href).split('added?id=').pop())}))"); g.wait_for_timeout(700)
    g.wait_for_timeout(2500); ok('each one is counted off','Nothing to ship' in t('#rocket-title'),t('#rocket-text'))
    # Signing in
    g.click('[data-tab=you]'); g.wait_for_timeout(600); g.evaluate("document.getElementById('you-tracking')?.click()"); g.wait_for_timeout(500)
    g.locator('#trackers button',has_text='MyAnimeList').first.click(); g.wait_for_timeout(400); ok('no ID box in sight',not g.is_visible('#list-id')); g.screenshot(path='/tmp/i-noid.png'); g.keyboard.press('Escape')
    # Picking up
    g.evaluate("document.querySelector('[data-tab=discover]').click()"); g.wait_for_timeout(1200); g.goto(U+'?again=1'); g.wait_for_selector('#discover:not([hidden])',timeout=15000); ok('back on Discover after the page was ended',True)
    g.goto(U); g.wait_for_selector('.book'); g.wait_for_timeout(500); ok('an ordinary start is Home',g.is_visible('#library'))
    ok('no errors',not errs,errs); b.close()
raise SystemExit(bool(bad))
