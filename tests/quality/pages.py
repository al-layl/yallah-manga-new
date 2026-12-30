"""Manga pages of our own, drawn from the benchmark scenes in different styles, and read by the app itself: every
bubble found, in order, with its words. Then the small translators do every language, for measure.mjs.
  python3 pages.py [answers.json]     Needs the app on localhost:8123. Pictures: /tmp/quality-*.png"""
import base64,difflib,io,json,os,re,sys
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright
here=os.path.dirname(os.path.abspath(__file__)); scenes=json.load(open(here+'/scenes.json'))['scenes']
if not os.path.exists('/tmp/cn.ttf'):
    from fontTools.ttLib import TTFont
    f=TTFont(here+'/../../app/fonts/comic-neue.bin'); f.flavor=None; f.save('/tmp/cn.ttf')
W,H=1000,1440
# Panels in the order a Japanese page is read: right before left, top before bottom.
STYLES={
 'plain':  dict(size=21,ink='black',paper='white',wall='#c9c9c9',cells=[(510,20,980,480),(20,20,490,480),(20,500,980,900),(510,920,980,1420),(20,920,490,1420)]),
 'small':  dict(size=14,ink='black',paper='white',wall='#8d8d8d',cells=[(340,20,980,460),(20,20,320,460),(510,480,980,900),(20,480,490,900),(20,920,980,1420)]),
 'dark':   dict(size=20,ink='white',paper='#111',wall='#777',cells=[(20,20,980,440),(510,460,980,900),(20,460,490,900),(20,920,980,1420)]),
 'joined': dict(size=20,ink='black',paper='white',wall='#dcdcdc',cells=[(20,20,980,700),(20,720,980,1420)],joined=True),
}
def fold(d,text,font,most):
    rows,row=[], ''
    for w in text.split():
        t=(row+' '+w).strip()
        if d.textlength(t,font=font)<=most or not row: row=t
        else: rows.append(row); row=w
    return rows+[row]
def draw(lines,style):
    s=STYLES[style]; im=Image.new('RGB',(W,H),'white'); d=ImageDraw.Draw(im); font=ImageFont.truetype('/tmp/cn.ttf',s['size']); cells=s['cells']
    for c in cells:
        d.rectangle(c,fill=s['wall'],outline='black',width=5)
        for k in range(c[0]+30,c[2]-30,90): d.line((k,c[3]-15,k+50,c[1]+(c[3]-c[1])*0.7),fill='#555',width=3) # something behind the bubbles
    share=[[] for _ in cells]
    for i in range(len(lines)): share[i*len(cells)//len(lines) if len(cells)<len(lines) else i].append(i)
    for c,own in zip(cells,share):
        n=len(own); made=[]
        for k,i in enumerate(own):
            wide=min(230,(c[2]-c[0]-30)/max(n,1)-24)
            rows=fold(d,lines[i].upper(),font,wide*0.72); rh=s['size']+4; h=len(rows)*rh+s['size']*3.2; w=max(max(d.textlength(r,font=font) for r in rows)*1.42+20,h*0.8)
            step=(c[2]-c[0])/n; cx=c[2]-step*(k+.5); cy=c[1]+h/2+18+(k*46)
            if s.get('joined') and made: p=made[-1]; cx=p[0]-(p[2]+w)/2+26; cy=p[1]+50
            made.append((cx,cy,w,h,rows,rh))
        for cx,cy,w,h,_,_ in made: d.ellipse((cx-w/2,cy-h/2,cx+w/2,cy+h/2),fill=s['paper'],outline=s['ink'],width=3)
        if s.get('joined'):
            for cx,cy,w,h,_,_ in made: d.ellipse((cx-w/2+3,cy-h/2+3,cx+w/2-3,cy+h/2-3),fill=s['paper']) # the seam between them is gone
        for cx,cy,w,h,rows,rh in made:
            for r,t in enumerate(rows): d.text((cx,cy-(len(rows)-1)*rh/2+r*rh),t,font=font,fill=s['ink'],anchor='mm')
    return im
plain=lambda t: re.sub(r'[^a-z0-9]','',t.lower())
bad=[]; lost=total=0
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']); g=b.new_page(); g.goto('http://localhost:8123/'); g.wait_for_selector('.book')
    for id,scene in scenes.items():
        if scene['from']!='en': continue
        for style in STYLES:
            im=draw(scene['lines'],style); file=f'/tmp/quality-{id}-{style}.png'; im.save(file)
            out=g.evaluate("""async(u)=>{const {readPage}=await import('/js/ocr.js');const img=await createImageBitmap(await (await fetch(u)).blob());return (await readPage(img,'en',true,()=>{})).map(b=>({id:b.id,text:b.text}))}""",'data:image/png;base64,'+base64.b64encode(open(file,'rb').read()).decode())
            want=[plain(l) for l in scene['lines']]; got=[plain(o['text']) for o in out]
            # One bubble may never swallow another, and the order is the order of the story.
            at=[max(range(len(got)),key=lambda k:difflib.SequenceMatcher(None,w,got[k]).ratio()) if got else -1 for w in want]
            for i,w in enumerate(want):
                total+=len(w); r=difflib.SequenceMatcher(None,w,got[at[i]]).ratio() if got else 0
                lost+=round(len(w)*(1-r))
                if r<.9: bad.append(f'{id} {style}: “{scene["lines"][i]}” was read as “{out[at[i]]["text"] if out else ""}”')
            if len(got)!=len(want): bad.append(f'{id} {style}: {len(got)} bubbles instead of {len(want)}')
            if at!=sorted(at): bad.append(f'{id} {style}: read in the order {at}')
            if len({o['id'] for o in out})!=len(out): bad.append(f'{id} {style}: ids are not unique')
    # Sounds drawn aslant beside and across the bubbles are left alone, and swallow nothing.
    for id in ('bike','gym'):
        im=draw(scenes[id]['lines'],'plain').convert('RGBA')
        for word,x,y,size,turn in (('RAHHH',300,590,64,-38),('BAHHH',90,260,60,14),('SHK',540,390,52,12),('TROMP',560,1330,56,10)):
            t=Image.new('RGBA',(420,150),(0,0,0,0)); ImageDraw.Draw(t).text((210,75),word,font=ImageFont.truetype('/tmp/cn.ttf',size),fill='black',anchor='mm',stroke_width=2,stroke_fill='black'); t=t.rotate(turn,expand=True); im.alpha_composite(t,(max(0,x-60),max(0,y-60)))
        file=f'/tmp/quality-{id}-sounds.png'; im.convert('RGB').save(file)
        got=[plain(t) for t in g.evaluate("""async(u)=>{const {readPage}=await import('/js/ocr.js');const img=await createImageBitmap(await (await fetch(u)).blob());return (await readPage(img,'en',true,()=>{})).map(b=>b.text)}""",'data:image/png;base64,'+base64.b64encode(open(file,'rb').read()).decode())]
        for l in scenes[id]['lines']:
            if not any(difflib.SequenceMatcher(None,plain(l),t).ratio()>.88 for t in got): bad.append(f'{id} sounds: “{l}” is not there: {got}')
        for t in got:
            if re.fullmatch(r'.{0,2}(rah+|bah+|bam+|shk|tromp|.{0,3})',t): bad.append(f'{id} sounds: a sound was taken for speech: {t}')
    print(f'{total-lost} of {total} letters right on {len(STYLES)*sum(s["from"]=="en" for s in scenes.values())} pages')
    if len(sys.argv)>1:
        answers={}
        for id,scene in scenes.items():
            for to in scene['refs']:
                r=g.evaluate("""async([from,to,lines])=>{const t=await import('/js/translate.js');const way=t.route(from,to);if(!t.canTranslate(way))return null;await t.prepare(way,()=>{});return (await t.translateTogether(way,lines,to,new Map([['kenji','Kenji'],['aki','Aki']]))).map(x=>x.text)}""",[scene['from'],to,scene['lines']])
                if r: answers.setdefault(to,{})[id]=r
        json.dump(answers,open(sys.argv[1],'w'),ensure_ascii=False,indent=1)
    b.close()
print('\n'.join('BAD  '+x for x in bad) if bad else 'all good'); sys.exit(1 if bad else 0)
