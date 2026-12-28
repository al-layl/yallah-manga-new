
import os; from PIL import Image; from playwright.sync_api import sync_playwright; import sly as sneak
out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','app','img'); os.makedirs(out,exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page(viewport={'width':1000,'height':1100})
    for n in ('sneak','read','got','nap','empty','box'):
        g.set_content(f'<body style="margin:0;background:none"><svg viewBox="-60 -100 500 540" style="width:1000px;height:1080px;display:block">{getattr(sneak,n)()}</svg>')
        g.screenshot(path='/tmp/x.png',omit_background=True); im=Image.open('/tmp/x.png'); im=im.crop(im.getbbox()); im.thumbnail((640,640),Image.LANCZOS); im.save(f'{out}/{n}.webp',quality=88,method=6); print(n,im.size,os.path.getsize(f'{out}/{n}.webp'))
    g=None
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page(viewport={'width':1000,'height':900})
    g.set_content(f'<body style="margin:0"><svg viewBox="40 40 320 260" style="width:1000px;height:812px;display:block">{sneak.icon()}</svg>')
    g.screenshot(path='/tmp/x.png',omit_background=True); im=Image.open('/tmp/x.png'); im=im.crop(im.getbbox()); im.thumbnail((360,360),Image.LANCZOS); im.save(f'{out}/face.webp',quality=88,method=6); print('face',im.size,os.path.getsize(f'{out}/face.webp'))
