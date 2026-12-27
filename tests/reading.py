"""Touching bubbles, watermarks, notes on sounds, and what is said to a man. Picture: /tmp/touch.png"""
import io, os, base64
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
here=os.path.dirname(os.path.abspath(__file__))
import urllib.request
def font(s):
    p='/tmp/cn.ttf'
    if not os.path.exists(p):
        from fontTools.ttLib import TTFont
        f=TTFont(here+'/../app/fonts/comic-neue.bin'); f.flavor=None; f.save(p)
    return ImageFont.truetype(p,s)
im=Image.new('RGB',(850,1290),'#bbb'); d=ImageDraw.Draw(im)
def oval(b): d.ellipse(b,fill='white',outline='black',width=3)
def inside(b): d.ellipse([b[0]+3,b[1]+3,b[2]-3,b[3]-3],fill='white')
def lines(cx,cy,t,s=15):
    y=cy-len(t)*(s+3)/2
    for l in t: d.text((cx,y+s/2),l,font=font(s),fill='black',anchor='mm'); y+=s+3
def pair(a,b): oval(a); oval(b); inside(a); inside(b)
pair((60,80,240,240),(215,60,400,220)); lines(145,165,['TAKE THE','LAST BOTTLE','IF YOU','WANT IT']); lines(312,135,['HERE, I AM','SORRY','ABOUT THAT'])
pair((430,80,620,260),(590,120,800,300)); lines(520,165,['THEN WE WILL','LEAVE THIS','TOWN AND','GO NORTH']); lines(700,215,['HOW LONG','WILL YOU','STAY HERE?'])
oval((80,350,330,540)); lines(205,445,['WHAT ARE YOU','DOING HERE?','','GO HOME!'])
oval((420,350,640,500)); lines(530,425,['BRING US','SOME SAKE!!'])
oval((90,600,330,740)); lines(210,670,['YOU KILLED','FIVE PEOPLE?!'])
d.rectangle((60,800,790,840),fill='white'); d.text((420,820),'SFX=GA HA HA HA HA',font=font(13),fill='black',anchor='mm')
d.rectangle((640,1240,850,1290),fill='white'); d.text((760,1262),'mangareader.net',font=font(15),fill='black',anchor='mm')
im.save('/tmp/touch.png')
CORPUS=[('net',0,1),('ader.',0,1),('oil',0,1),('ill',0,0),('a.-',0,0),('fur Are.',0,0),('well of',0,0),('Hit',0,1),('ANA',0,1),('TIE',0,1),('ERA',0,1),('SEX:',0,1),('SFX=KYA HA HA',0,1),('ONE PIECE]',0,1),('ONE PIECE] [CT',0,1),('LATER',1,1),('YEA!',1,1),('OH?',1,1),('HMMPH',1,1),('CHIEF!',1,0),('SEE!!!',1,0),('CAN\'T SWIM!',1,0),('I EVEN CUT MYSELF TODAY AND HE STILL WON\'T AGREE!!',1,1),('SORRY',1,1),('......',1,0)]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']); g=b.new_page(); g.goto('http://localhost:8123/'); g.wait_for_selector('.book')
    kept=g.evaluate("""async(c)=>{const {worthSaying}=await import('/js/read-fix.js');return worthSaying(c.map(([text,,loose])=>({text,loose:!!loose,confidence:96})),'One Piece').map(b=>b.text)}""",CORPUS)
    wrong=[t for t,k,_ in CORPUS if (t in kept)!=bool(k)]; print('kept wrongly or lost:',wrong); assert not wrong
    r=g.evaluate("""async(u)=>{const {readPage}=await import('/js/ocr.js');const img=await createImageBitmap(await (await fetch(u)).blob());const t=performance.now();const out=await readPage(img,'en',false,()=>{});return {ms:performance.now()-t,out:out.map(b=>[b.text,b.x,b.y,b.w,b.h])}}""",'data:image/png;base64,'+base64.b64encode(open('/tmp/touch.png','rb').read()).decode())
    print(int(r['ms']),'ms'); texts=[o[0] for o in r['out']]
    for o in r['out']: print('  ',o[0],[round(v,2) for v in o[1:]])
    for want in ('TAKE THE LAST BOTTLE IF YOU WANT IT','HERE, I AM SORRY ABOUT THAT','THEN WE WILL LEAVE THIS TOWN AND GO NORTH','HOW LONG WILL YOU STAY HERE?','WHAT ARE YOU DOING HERE? GO HOME!'): assert want in [t.replace('.',',',1) if t.startswith('HERE.') else t for t in texts],want
    assert not any('SFX' in t or 'reader' in t for t in texts)
    m=g.evaluate("""async()=>{const {toOne}=await import('/js/speech.js');const {spoken}=await import('/js/spoken-words.js');const f=(a,e)=>toOne(a,e,w=>spoken('P',w));const {mendEnglish}=await import('/js/read-fix.js');const e=async t=>(await mendEnglish(t)).text;
      return [f('مين بتفكرني؟','WHO DO YOU THINK I AM?'),f('إنت بتكذبي مرة تانية',"YOU'RE LYING AGAIN"),f('انجرحتي؟','DID YOU GET HURT?'),f('بدك تحكي مع بنتي؟','DO YOU WANT TO TALK TO MY DAUGHTER?'),f('بدك تمشي؟','DO YOU WANT TO WALK?'),await e('DID YOU EAT THIS......7!'),await e('RUBBER WE 700K FROM THE ENEMY'),await e('BRING US SOME SAKE II!'),await e('WAIT ATLEAST 10 YEARS')]}""")
    print(m); assert m[:5]==['مين بتفكرني؟','إنت بتكذب مرة تانية','انجرحت؟','بدك تحكي مع بنتي؟','بدك تمشي؟'],m; b.close()
print('ok reading')
