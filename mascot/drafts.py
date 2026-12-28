"""Drafts of the raccoon for the owner to pick from. Nothing here is in the app until it is chosen. python3 drafts.py out.png"""
import base64,os,sys
import sly_base as BASE; import sly as SLY
from sly_base import *
HERE=os.path.dirname(os.path.abspath(__file__)); FONT=base64.b64encode(open(HERE+'/../app/fonts/playpen-arabic.bin','rb').read()).decode()
OLD_EYE,OLD_LETTER,OLD_HD=BASE.eye,BASE.letter,BASE.HD
LETTER='ض'
def text_letter(x,y,s,c,r=0): return f'<text transform="translate({x} {y+13*s}) rotate({r})" text-anchor="middle" font-family="PlayA,Inter,sans-serif" font-weight="600" font-size="{54*s}" fill="{c}">{LETTER}</text>'
def awake(x,y,side,look=(0,0),lid=0):
    """Rounder and wider open, with the lid still dropping toward the nose."""
    m=lambda a,b,*k:(x+side*a,y+b)+k
    p=[m(-19,-9+lid,1),m(-5,-14+lid),m(15,-3+lid,1),m(14,10),m(1,17),m(-14,11)]
    px,py=x+look[0],y+2+look[1]
    return fl(p,C)+clip(p,f'<ellipse cx="{px}" cy="{py}" rx="9.6" ry="11.4" fill="{L}"/><circle cx="{px+3.4}" cy="{py-4}" r="3.3" fill="{C}"/><circle cx="{px-3}" cy="{py+4.5}" r="1.5" fill="{C}"/>')
def use(eye=None,letter=None,whole=False):
    for m in (BASE,SLY):
        m.eye=eye or OLD_EYE; m.letter=letter or OLD_LETTER; m.HD=() if whole else OLD_HD
grin=lambda:pen([(201,229),(201,241)],4)+fl([(213,247,1),(224,242,1),(221,256,1)],C)+pen([(213,247),(221,257),(224,242)],2.8)+pen([(176,238),(188,246),(203,249),(220,245),(238,231)],4.8)
smile=lambda:pen([(201,229),(201,238)],3.6)+pen([(184,239),(192,245),(201,247),(211,245),(219,239)],4.2)
def icon(kind):
    use(awake if kind!='a' else None,None,kind!='a')
    e=BASE.eye; f=face(e(134,200,1,(-5,0))+e(268,200,-1,(-5,0)),{'a':cat,'b':cat,'c':grin()}[kind])
    return head(f)
def read():
    o=SLY.sit()+head(face(eye_(134,199,1,(3,4))+eye_(268,199,-1,(-3,4)),smile(),0),)
    l=[(200,300),(160,286),(112,290),(108,362),(158,358),(200,372)];r=[(200,300),(242,286),(290,290),(294,362),(244,358),(200,372)]
    o+=sh([(104,298),(200,308),(298,298),(302,372),(244,368),(200,382),(156,368),(98,372)],R)+sh(l,R)+sh(r,R)+pen([(200,300),(200,374)],4)
    o+=text_letter(156,322,.86,C,-3)+pen([(226,312),(268,308)],3.6,C)+pen([(226,328),(270,325)],3.6,C)+pen([(228,344),(254,341)],3.6,C)
    return o+sh([(98,316),(112,308),(126,318),(124,334),(106,340),(94,330)],M)+sh([(280,318),(294,308),(308,316),(310,332),(298,340),(280,334)],M)
eye_=awake
def wave():
    o=ground(196,90)+tail(((156,350),(96,372),(48,338),(48,284),(76,256)))+SLY.legs((174,0),(230,4))+SLY.body()
    o+=sleeve([(154,262),(126,286),(120,318),(142,328),(164,298)],[(124,314),(118,330),(132,342),(148,334),(146,316)],H)
    o+=head(face(eye_(134,199,1,(4,0))+eye_(268,199,-1,(4,0)),fl([(182,236,1),(201,241),(222,234,1),(216,252),(202,260),(189,253)],L)+fl([(192,252),(203,247),(212,251),(203,258)],R)))
    o+=sleeve([(246,264),(284,270),(326,246),(346,206),(362,214),(350,268),(296,302),(248,298)],[(340,214),(334,184),(346,170),(364,172),(376,188),(370,214),(354,222)],H)
    return o+pen([(388,170),(398,182),(400,198)],4)+pen([(326,166),(318,178),(316,192)],4)
def sneak():
    use(awake,text_letter,True); return SLY.sneak()
def got(): use(awake,text_letter,True); return SLY.got()
if __name__=='__main__':
    from playwright.sync_api import sync_playwright
    faces=''.join(f'<figure class="f"><span>{f"""<svg viewBox="58 50 286 236">{icon(k)}</svg>"""}</span><i>{f"""<svg viewBox="58 50 286 236">{icon(k)}</svg>"""}</i><b>{t}</b><p>{d}</p></figure>' for k,t,d in (('a','A. Today','Half-shut, very sly'),('b','B. Awake','Bigger eyes, clean outline'),('c','C. Awake and cheeky','B with a grin and one fang')))
    poses=''
    for n,(t,fn,bg) in enumerate((('Sneaking',sneak,'#f8b5a6'),('Reading',read,'#efe5cf'),('Got one!',got,'#f6d9b8'),('Waving, new',wave,'#e6dccb'))):
        use(awake,text_letter,True); poses+=f'<figure style="background:{bg}"><svg viewBox="-28 -30 456 450">{fn()}</svg><b>{t}</b></figure>'
    h=f'''<meta charset=utf-8><style>@font-face{{font-family:PlayA;src:url(data:font/woff2;base64,{FONT})}}@font-face{{font-family:Ba;src:url(data:font/woff2;base64,{base64.b64encode(open(HERE+"/../app/fonts/baloo.bin","rb").read()).decode()})}}
    body{{margin:0}}main{{width:1600px;padding:40px;box-sizing:border-box;background:#f8f3e6;color:#1d1a17;font:22px Inter,system-ui}}h2{{font:700 38px Ba;margin:0 0 18px}}section{{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-bottom:40px}}section+h2+section{{grid-template-columns:repeat(4,1fr);margin:0}}
    figure{{margin:0;border-radius:40px;padding:20px 16px 24px;text-align:center;background:#fffbf2;position:relative}}figure>svg{{width:100%;display:block}}b{{font:700 28px Ba}}p{{margin:0;color:#6b6353}}.f span{{display:grid;place-items:center;background:#f4715c;border-radius:68px;width:300px;height:300px;margin:6px auto 14px}}.f span svg{{width:256px}}.f i{{position:absolute;right:26px;top:26px}}.f i svg{{width:52px}}</style><main><h2>The face</h2><section>{faces}</section><h2>Poses, drawn with face B</h2><section>{poses}</section></main>'''
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--no-sandbox']); g=b.new_page(viewport={'width':1600,'height':1200}); g.set_content(h); g.wait_for_timeout(500); g.locator('main').screenshot(path=sys.argv[1]); b.close()
