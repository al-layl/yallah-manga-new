"""Screens move into each other, and cards can be read in the dark. Needs /tmp/lug.cbz."""
import sys
from playwright.sync_api import sync_playwright
SLOW="""()=>{const s=document.createElement('style');s.textContent='::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation-play-state:paused!important;animation-delay:-.12s!important}';s.id='slow';document.head.append(s)}"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']); c=b.new_context(viewport={'width':834,'height':1000},ignore_https_errors=True,color_scheme='dark'); g=c.new_page(); bad=[]
    g.on('pageerror',lambda e:bad.append(str(e)))
    g.goto('http://localhost:8123/'); g.wait_for_selector('.book')
    g.click('#add'); g.click('#add-files'); g.set_input_files('#files','/tmp/lug.cbz'); g.wait_for_timeout(200); g.select_option('#lang','en'); g.click('#import-go'); g.wait_for_timeout(1500)
    g.click('[data-tab=you]'); g.wait_for_timeout(100); assert g.evaluate("document.documentElement.dataset.move")=='tab'; g.select_option('#language','en'); g.wait_for_timeout(700)
    assert g.evaluate("document.documentElement.dataset.move")is None
    def shot(act,name):
        g.evaluate(SLOW); act(); g.wait_for_timeout(500)
        n=g.evaluate("document.getAnimations().filter(a=>(a.effect.pseudoElement||'').includes('view-transition')).map(a=>a.effect.pseudoElement+' '+a.animationName)")
        cdp=c.new_cdp_session(g)
        import base64; open(f'/tmp/M-{name}.png','wb').write(base64.b64decode(cdp.send('Page.captureScreenshot')['data']))
        g.evaluate("()=>document.getElementById('slow').remove()"); g.wait_for_timeout(900); return n
    n=shot(lambda:g.click('[data-tab=library]'),'tab'); print(n); assert any('side-in' in x for x in n)
    n=shot(lambda:g.locator('#shelf .book').first.click(),'open'); print(n); assert any('lift' in x for x in n)
    assert g.is_visible('#reader') and g.evaluate("document.documentElement.dataset.move") is None
    n=shot(lambda:g.keyboard.press('Escape'),'close'); print(n); assert any('lift' in x for x in n); assert not g.is_visible('#reader')
    # Quick tapping must not leave anything half way.
    for t in ('discover','vocab','you','library','vocab'): (lambda b:(g.mouse.click(b['x']+b['width']/2,b['y']+b['height']/2),g.wait_for_timeout(90)))(g.locator(f'[data-tab={t}]').bounding_box())
    g.wait_for_timeout(900); s=g.evaluate("[...document.querySelectorAll('.screen')].filter(s=>!s.hidden).map(s=>s.id).join()"); assert s=='vocab',s
    # Cards
    lum="""(q)=>{const n=document.querySelector(q);const f=(c)=>{const [r,g,b]=c.match(/[\\d.]+/g).map((v)=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};let k=n;while(getComputedStyle(k).backgroundColor==='rgba(0, 0, 0, 0)')k=k.parentElement;const a=f(getComputedStyle(n).color),z=f(getComputedStyle(k).backgroundColor);return (Math.max(a,z)+.05)/(Math.min(a,z)+.05)}"""
    g.evaluate("""async()=>{const c=await import('/js/cards.js');window.draw=(look)=>{document.getElementById('study').hidden=false;return c.drawCard(document.getElementById('card'),{word:'كيف',seen:'كيف',sentence:'و كيف بتجرأ تقول هالحكي الفاضي؟!',meaning:'how',reading:'kīf',translation:'How dare you',lang:'ar',title:'One Piece',page:3,parts:[]},true,{...c.design(),look})}}""")
    for theme in ('dark','light'):
        g.evaluate("(t)=>{document.documentElement.dataset.look=t}",theme)
        for look in ('auto','light','ink'):
            g.evaluate("(l)=>draw(l)",look)
            for q in ('.f-word','.f-sentence','.f-sentence mark','.f-meaning','.f-reading','.f-translation','.f-source'):
                v=g.evaluate(lum,'#card '+q); assert v>=4.5,(theme,look,q,v)
        g.evaluate("draw('auto')"); g.wait_for_timeout(500); g.screenshot(path=f'/tmp/M-card-{theme}.png')
    g2=b.new_context(reduced_motion='reduce',viewport={'width':834,'height':1000}).new_page(); g2.goto('http://localhost:8123/'); g2.wait_for_selector('.book'); g2.click('[data-tab=you]'); g2.wait_for_timeout(500); assert g2.is_visible('#you')
    assert not bad,bad; print('ok motion'); b.close()
