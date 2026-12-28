# The reader's panel and layouts, the next chapter, the first steps, downloads, reports and backups.
import sys,os,json,subprocess; sys.path.insert(0,'/tmp')
import fonts
from playwright.sync_api import sync_playwright
if not os.path.exists('/tmp/k'): subprocess.run(['python3',os.path.join(os.path.dirname(__file__),'comics.py')],check=True)
bad=[]
def ok(name,yes,more=''):
    print('ok  ' if yes else 'BAD ',name,more); 
    if not yes: bad.append(name)
with sync_playwright() as p:
    b=p.chromium.launch()
    def fresh(w,h,**k):
        c=b.new_context(viewport={'width':w,'height':h},accept_downloads=True,**k); fonts.use(c); g=c.new_page(); g.on('pageerror',lambda e:(print('ERR',e),bad.append('error'))); g.goto('http://localhost:8123/'); g.wait_for_selector('.book'); g.wait_for_timeout(500); return c,g
    def bring(g,path):
        g.click('#add'); g.click('#add-files'); g.set_input_files('#files',path); g.select_option('#lang','en'); g.wait_for_timeout(100); g.click('#import-go'); g.wait_for_selector('#import-sheet:not([open])',state='attached',timeout=20000); g.wait_for_timeout(300)
    c,g=fresh(1200,800)
    ok('first steps show',g.is_visible('#guide')); g.screenshot(path='/tmp/p-guide.png')
    for n in (1,2,3): bring(g,f'/tmp/k/Storm Night, Chapter {n}.cbz')
    bring(g,'/tmp/k/Tall Tower, Chapter 1.cbz')
    ok('step three is ticked',g.locator('#guide-3.done').count()==1); g.click('#guide-done'); g.wait_for_timeout(200); ok('steps go away',not g.is_visible('#guide'))
    count=lambda:g.text_content('#count')
    def options(): g.evaluate("document.getElementById('options').click()"); g.wait_for_timeout(500)
    def pick(box,text): options(); g.locator(f'#{box} button',has_text=text).click(); g.wait_for_timeout(900)
    storm=g.locator('#shelf .book',has_text='Storm Night'); ok('three chapters are one manga',storm.count()==1 and '3 chapters' in storm.inner_text(),storm.all_inner_texts()); storm.click(); g.wait_for_timeout(500); ok('and open as a list',[x.split('\n')[0] for x in g.locator('#series-list li').all_inner_texts()]==['Chapter 1','Chapter 2','Chapter 3'],g.locator('#series-list li').all_inner_texts()); g.screenshot(path='/tmp/p-series.png')
    g.locator('#series-list button').first.click(); g.wait_for_timeout(1200)
    ok('one page',count()=='1 / 8',count()); options(); g.screenshot(path='/tmp/p-panel.png'); ok('next chapter is known',g.is_enabled('#chapter-after') and not g.is_enabled('#chapter-before')); g.keyboard.press('Escape'); g.wait_for_timeout(300)
    pick('layouts','Two pages'); seen=[count()]
    for _ in range(5): g.keyboard.press('ArrowRight'); g.wait_for_timeout(700); seen.append(count())
    ok('two pages forward',seen==['1 / 8','2-3 / 8','4 / 8','5 / 8','6-7 / 8','8 / 8'],seen)
    seen=[]
    for _ in range(5): g.keyboard.press('ArrowLeft'); g.wait_for_timeout(700); seen.append(count())
    ok('and back',seen[-1]=='1 / 8' and all(int(a.split('-')[0].split(' ')[0])>int(z.split('-')[0].split(' ')[0]) for a,z in zip(['9']+seen,seen)),seen)
    g.keyboard.press('ArrowRight'); g.wait_for_timeout(6000); boxes=[g.locator('.leaf').nth(i).bounding_box() for i in range(2)]
    g.wait_for_timeout(800); ok('pages meet at the fold',abs(boxes[0]['x']+boxes[0]['width']-boxes[1]['x'])<2 and boxes[0]['height']==boxes[1]['height'],boxes); g.screenshot(path='/tmp/p-two.png')
    ok('both pages were read',g.evaluate("[...document.querySelectorAll('.leaf')].map(l=>l.querySelectorAll('.bubbles button').length)")==[2,2],g.evaluate("[...document.querySelectorAll('.leaf')].map(l=>l.querySelectorAll('.bubbles button').length)"))
    x=g.locator('.leaf').nth(1).locator('.bubbles button').first.bounding_box(); g.mouse.move(x['x']+x['width']/2,x['y']+x['height']*.4); g.mouse.down(); g.wait_for_timeout(600); g.mouse.up(); g.wait_for_timeout(1200)
    ok('hold a word on the second page',g.is_visible('#word-window') and bool(g.text_content('#pop-word')),g.text_content('#pop-word')); g.click('#save-word'); g.wait_for_timeout(900)
    ok('the card knows its page',g.evaluate("(async()=>{const {all}=await import('/js/db.js');return (await all('words'))[0].page})()")==3)
    pick('layouts','One page'); 
    for _ in range(7): g.keyboard.press('ArrowRight'); g.wait_for_timeout(500)
    g.wait_for_timeout(1500); ok('goes on to the next chapter',g.text_content('#reader-title')=='Storm Night, Chapter 2' and count()=='1 / 8',g.text_content('#reader-title')+' '+count())
    options(); g.locator('[data-wanted=auto-next]').click(); g.keyboard.press('Escape'); g.wait_for_timeout(300)
    for _ in range(8): g.keyboard.press('ArrowRight'); g.wait_for_timeout(450)
    ok('asks when told to',g.text_content('#reader-title')=='Storm Night, Chapter 2' and g.locator('#status button').count()==1,g.text_content('#status')); g.locator('#status button').click(); g.wait_for_timeout(1200); ok('and then goes',g.text_content('#reader-title')=='Storm Night, Chapter 3')
    g.evaluate("document.getElementById('reader-title').click()"); g.wait_for_timeout(400); ok('chapter list',g.locator('#chapters-list button').count()==3,g.locator('#chapters-list button').all_inner_texts()); g.locator('#chapters-list button').first.click(); g.wait_for_timeout(1200); ok('jumps to a chapter',g.text_content('#reader-title')=='Storm Night, Chapter 1')
    # hands-free
    pick('paces','Fast'); start=count(); g.wait_for_timeout(9000); ok('turns by itself',count()!=start,f'{start} -> {count()}'); pick('paces','Off')
    # reports
    options(); g.click('#report'); g.wait_for_timeout(500); g.screenshot(path='/tmp/p-report.png'); g.locator('#report-lines button').first.click(); g.fill('#report-better','Better words'); g.click('#report-form .go'); g.wait_for_timeout(300); ok('report is kept',g.text_content('#report-count')=='1 report to send'); ok('report text',('Better%3A%20Better%20words' in g.get_attribute('#report-online','href'))); g.keyboard.press('Escape'); g.wait_for_timeout(300)
    g.evaluate("document.getElementById('close-reader').click()"); g.wait_for_timeout(700)
    ok('Home shows it once, where it was left',g.locator('#hero .lead').count()==1 and 'Storm Night' in g.inner_text('#hero') and 'Chapter 1, page' in g.inner_text('#hero') and g.locator('#continue-row .book',has_text='Storm').count()==0,g.inner_text('#hero').replace('\n',' | ')); g.evaluate("scrollTo(0,0)"); g.wait_for_timeout(300); g.screenshot(path='/tmp/p-home.png')
    # the same chapter saved twice becomes one
    g.evaluate("(async()=>{const d=await import('/js/db.js');const b=(await d.all('books')).find(b=>/Tall/.test(b.title));Object.assign(b,{work:'w1',mark:'#1',last:1,opened:5});await d.put('books',b);const p=[];for(let i=0;i<b.pages;i++)p.push(await d.get('pages',b.id+':'+i));const c={...b,id:'copy1',last:6,opened:3};await d.put('books',c);for(const [i,x] of p.entries())await d.put('pages',{...x,id:'copy1:'+i,book:'copy1'})})()"); g.reload(); g.wait_for_selector('.book'); g.wait_for_timeout(1200)
    left=g.evaluate("(async()=>(await (await import('/js/db.js')).all('books')).filter(b=>/Tall/.test(b.title)).map(b=>[b.id,b.last]))()"); ok('copies are merged at the furthest page',left==[['copy1',6]],left); g.evaluate("(async()=>{const d=await import('/js/db.js');const b=await d.get('books','copy1');b.last=0;delete b.work;delete b.mark;await d.put('books',b)})()"); g.reload(); g.wait_for_selector('.book'); g.wait_for_timeout(800)
    # strip
    g.locator('#shelf .book',has_text='Tall Tower').click(); g.wait_for_timeout(1000); pick('layouts','Scroll'); top=lambda:g.evaluate("document.getElementById('stage').scrollTop")
    ok('all pages in one strip',g.locator('#stage.roll>.leaf:not(#page)').count()==10,count())
    g.mouse.move(600,400); 
    for _ in range(9): g.mouse.wheel(0,500); g.wait_for_timeout(120)
    g.wait_for_timeout(2500); ok('scrolling moves on',count() not in('1 / 10','2 / 10'),f'{count()} {top()}'); g.screenshot(path='/tmp/p-roll.png')
    at=count(); t0=top(); g.evaluate("document.getElementById('seek').value=9;document.getElementById('seek').dispatchEvent(new Event('change'))"); g.wait_for_timeout(1500); ok('jump down',count()=='9 / 10',count()); g.evaluate("document.getElementById('seek').value=2;document.getElementById('seek').dispatchEvent(new Event('change'))"); g.wait_for_timeout(1500); ok('jump up lands right',count()=='2 / 10',count())
    g.wait_for_timeout(5000); x=g.locator('.leaf:not(#page)').nth(1).locator('.bubbles button').first.bounding_box(); ok('strip pages are read',bool(x)); g.mouse.move(x['x']+x['width']/2,x['y']+x['height']*.4); g.mouse.down(); g.wait_for_timeout(600); g.mouse.up(); g.wait_for_timeout(900); ok('hold a word in the strip',g.is_visible('#word-window') and bool(g.text_content('#pop-word')),g.text_content('#pop-word')); g.keyboard.press('Escape'); g.wait_for_timeout(300)
    pick('paces','Fast'); t0=top(); g.wait_for_timeout(4500); ok('scrolls by itself',top()>t0+60,f'{t0} -> {top()}'); pick('paces','Off')
    g.evaluate("document.getElementById('close-reader').click()"); g.wait_for_timeout(700); g.locator('#shelf .book',has_text='Tall Tower').click(); g.wait_for_timeout(1500); ok('layout and place are remembered',g.locator('#stage.roll').count()==1 and count()!='1 / 10',count()); g.evaluate("document.getElementById('close-reader').click()"); g.wait_for_timeout(700)
    # downloads
    g.click('[data-tab=you]'); g.wait_for_timeout(500); g.click('#you-downloads'); g.wait_for_timeout(1500); g.screenshot(path='/tmp/p-down.png'); ok('downloads have sizes','KB' in g.inner_text('#saved-list') or 'MB' in g.inner_text('#saved-list'),g.text_content('#saved-total')); g.click('#downloads-back'); g.wait_for_timeout(500)
    # backup
    g.click('#you-backup'); g.wait_for_timeout(400)
    g.evaluate("localStorage.setItem('anki',JSON.stringify({deck:'My deck',key:'SECRET',address:'http://x'}))")
    with g.expect_download() as d: g.click('#backup-save')
    path='/tmp/p-backup.zip'; d.value.save_as(path); import zipfile; z=zipfile.ZipFile(path); raw=z.read('yallamanga.json').decode(); ok('backup has the word and its picture',len(json.loads(raw)['words'])==1 and len(z.namelist())>=2,z.namelist()); ok('and no key','SECRET' not in raw)
    c.close(); c,g=fresh(393,760,has_touch=True,is_mobile=True,device_scale_factor=2)
    g.click('[data-tab=you]'); g.wait_for_timeout(400); g.click('#you-backup'); g.wait_for_timeout(300); g.set_input_files('#backup-file',path); g.wait_for_selector('#ask[open]'); print(g.inner_text('#ask-text')); g.click('#ask-yes'); g.wait_for_timeout(2500); ok('words come back',g.text_content('#backup-note')=='1 word came back.',g.text_content('#backup-note')); g.keyboard.press('Escape'); g.wait_for_timeout(300)
    ok('with the picture',g.evaluate("(async()=>{const {all}=await import('/js/db.js');return (await all('words'))[0].image.size})()")>1000)
    g.click('[data-tab=library]'); g.wait_for_timeout(300); bring(g,'/tmp/k/Tall Tower, Chapter 1.cbz'); g.locator('#shelf .book',has_text='Tall Tower').click(); g.wait_for_timeout(1200); ok('back at the same page',g.locator('#stage.roll').count()==1 and count()!='1 / 10',count()); g.wait_for_timeout(2000); g.touchscreen.tap(196,400); g.wait_for_timeout(500); g.screenshot(path='/tmp/p-phone.png')
    g.evaluate("document.getElementById('options').click()"); g.wait_for_timeout(600); g.screenshot(path='/tmp/p-phone-panel.png'); g.keyboard.press('Escape'); g.wait_for_timeout(200); g.evaluate("document.getElementById('close-reader').click()"); g.wait_for_timeout(500)
    # a damaged backup, and one that is something else
    g.click('[data-tab=you]'); g.click('#you-backup'); g.set_input_files('#backup-file','/tmp/k/Storm Night, Chapter 1.cbz'); g.wait_for_timeout(600); ok('a wrong file is refused',g.text_content('#backup-note')=='That is not a YallaManga backup.',g.text_content('#backup-note')); g.keyboard.press('Escape')
    # CBR
    if os.path.exists('/tmp/k/test.cbr'): g.click('[data-tab=library]'); bring(g,'/tmp/k/test.cbr'); ok('CBR opens',g.locator('#shelf .book',has_text='test').count()==1)
    g.goto('http://localhost:8123/privacy.html'); g.wait_for_timeout(400); g.screenshot(path='/tmp/p-privacy.png')
    b.close()
print('failed:',bad) if bad else print('all good'); sys.exit(1 if bad else 0)
