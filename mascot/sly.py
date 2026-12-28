import os,math
from ink import D
from sly_base import *
SK,SKS='#ead9b6','#d5c199'
def bub(x,y,s=1,r=0,bg=C,ink=L): return f'<g transform="translate({x} {y}) rotate({r}) scale({s})">'+sh([(-50,-34),(0,-40),(50,-33),(58,0),(48,32),(4,37),(-14,54),(-17,36),(-48,31),(-58,0)],bg,((.3,.34),))+letter(0,-2,1.12,ink)+'</g>'
def hood(): # the hood resting behind the neck, red inside
    return sh([(120,250),(132,226),(200,218),(270,226),(284,250),(262,274),(200,284),(140,274)],H,((.4,.43),))+fl([(136,250),(200,238),(268,250),(246,266),(200,272),(156,266)],R)
def body(): return hoodie(H,HS).replace(pen([(186,268),(184,292)],3.6,C),'').replace(pen([(214,268),(217,290)],3.6,C),'')+hood()+pen([(180,280),(177,296)],3.8,C)+pen([(222,280),(226,295)],3.8,C)
arc=lambda x,y,w=13,d=9,k=C:pen([(x-w,y),(x,y+d),(x+w,y)],5.2,k)
def paw(x,y,r=0,s=1):
    q=[(-15,6),(-16,-8),(-6,-17),(8,-16),(17,-6),(15,8),(4,15),(-8,14)]
    return f'<g transform="translate({x} {y}) rotate({r}) scale({s})">'+sh(q,M)+pen([(-5,-15),(-4,-7)],3)+pen([(5,-15),(5,-7)],3)+'</g>'
def arm(path,w0,w1,c):
    """One sleeve from the shoulder to the cuff. The shoulder end has no line, so it belongs to the body."""
    s=spline(path);N=len(s);l,r=[],[]
    for i,(x,y) in enumerate(s):
        a,b=s[max(0,i-1)],s[min(N-1,i+1)];dx,dy=b[0]-a[0],b[1]-a[1];d=math.hypot(dx,dy) or 1;h=(w0+(w1-w0)*i/(N-1))/2
        l.append((x-dy/d*h,y+dx/d*h));r.append((x+dy/d*h,y-dx/d*h))
    k=int(N*.12);m=((l[-1][0]+r[-1][0])/2+(s[-1][0]-s[-4][0])*.25,(l[-1][1]+r[-1][1])/2+(s[-1][1]-s[-4][1])*.25)
    return f'<path d="{D(l+r[::-1])}" fill="{c}"/>'+pen(l[k:])+pen(r[k:])+pen([l[-1],m,r[-1]])
def sneak():
    o=ground(190,126)+tail(((244,350),(304,376),(352,344),(352,292),(326,262)))
    o+=bub(44,196,.8,-16,R,C)
    k=[(108,234),(96,254),(44,278),(18,326),(34,372),(84,392),(136,382),(164,342),(154,290),(134,256),(140,232)]
    o+=sh(k,SK,((.3,.32),(.62,.65)))+clip(k,fl([(0,360),(80,376),(180,322),(190,410),(0,410)],SKS))+edge(k,((.3,.32),(.62,.65)))
    o+=pen([(98,264),(86,284),(82,306)],3.4)+pen([(118,268),(116,288),(120,304)],3.4)+pen([(134,266),(142,282)],3.4)
    o+=legs((174,0),(236,14))+body()
    o+=sh([(94,250),(116,244),(140,250),(142,260),(116,258),(96,262)],R)
    o+=arm([(242,278),(272,300),(280,326)],36,28,H)+paw(283,340,172)
    o+='<g transform="rotate(4 200 250)">'+head(face(eye(134,200,1,(-7,0))+eye(268,200,-1,(-7,0)),cat))+'</g>'
    return o+paw(101,267,-10,1.02)+arm([(170,296),(146,312),(116,304),(104,282)],36,28,H)
def sit(): return ground(200,112)+tail(((250,352),(308,378),(356,352),(362,300),(336,268)))+body()+''.join(sh([(x-24,372),(x-16,350),(x+8,346),(x+25,362),(x+20,386),(x-4,394)],M,((.4,.44),))+fl([(x-9,372),(x,364),(x+10,370),(x+4,380),(x-6,381)],B) for x in(146,256))
def read():
    o=sit()+head(face(eye(134,201,1,(3,5),3)+eye(268,201,-1,(-3,5),3),pen([(190,243),(201,246),(214,242)],4),2))
    l=[(200,300),(160,286),(112,290),(108,362),(158,358),(200,372)];r=[(200,300),(242,286),(290,290),(294,362),(244,358),(200,372)]
    o+=sh([(104,298),(200,308),(298,298),(302,372),(244,368),(200,382),(156,368),(98,372)],R)+sh(l,R,((.5,.53),))+sh(r,R,((.5,.53),))+pen([(200,300),(200,374)],4)
    o+=letter(156,326,.8,C,-3)+pen([(226,312),(268,308)],3.6,C)+pen([(226,328),(270,325)],3.6,C)+pen([(228,344),(254,341)],3.6,C)
    return o+sh([(98,316),(112,308),(126,318),(124,334),(106,340),(94,330)],M)+sh([(280,318),(294,308),(308,316),(310,332),(298,340),(280,334)],M)
def got():
    ln=lambda p:pen(p,5.4,C)
    o=ground(196,78)+tail(((156,350),(96,372),(48,338),(48,284),(76,256)))+legs((172,18),(232,8))+body()
    # the arm with the word
    o+=sleeve([(246,262),(286,262),(322,244),(340,256),(334,274),(292,298),(246,298)],[(322,246),(334,234),(352,236),(360,250),(350,266),(332,266)],H)
    o+='<g transform="rotate(-5 200 250)">'+head(face(ln([(116,204),(132,190),(152,206)])+ln([(250,206),(270,190),(286,204)]),fl([(180,236,1),(201,241),(224,233,1),(218,255),(202,263),(188,256)],L)+fl([(192,254),(203,249),(213,253),(203,261)],R)+fl([(185,238,1),(195,240,1),(190,248,1)],C),2))+'</g>'
    o+=bub(364,190,.86,8,R,C)+sh([(336,238),(348,230),(362,236),(364,248),(352,254),(338,250)],M)
    # the fist pump
    o+=sleeve([(156,266),(130,268),(120,256),(102,262),(98,284),(118,304),(158,300)],[(98,262),(92,246),(102,232),(120,232),(130,246),(124,262)],H)+pen([(106,240),(112,246),(110,252)],3)
    return o+''.join(pen(p,4) for p in([(338,138),(330,122)],[(366,128),(369,112)],[(396,138),(408,126)]))
def nap():
    o=sit(); f=face(pen([(116,196),(134,205),(154,205)],5,C)+pen([(248,205),(268,205),(286,196)],5,C),pen([(192,244),(201,247),(211,244)],4),-4)
    P=[(200+(x-200)*1.07,160+(y-160)*1.08) for x,y in ROUND]; I=[(200+(x-200)*.9,198+(y-172)*.76) for x,y in ROUND]
    o+='<g transform="translate(0 16) rotate(-7 200 250)">'+ears(H,R)+sh(P,H,HDR)+fl(I,G)+clip(I,f)+edge(I,((.2,.22),(.6,.62)))+'</g>'
    o+=bub(206,334,1.25,3)
    o+=sh([(114,316),(132,302),(152,312),(152,332),(132,342),(114,334)],M)+sh([(254,318),(272,304),(292,316),(290,336),(272,344),(254,336)],M)
    z=lambda x,y,s:pen([(x,y),(x+s,y-1)],4)+pen([(x+s,y-1),(x,y+s)],4)+pen([(x,y+s),(x+s,y+s-1)],4)
    return o+z(338,34,24)+z(366,0,17)+z(346,-28,12)
def empty():
    o=ground(196,120)+tail(((158,350),(100,376),(52,346),(48,294),(74,264)))+legs()+body()
    o+=head(face(eye(134,199,-1,(6,5))+eye(268,199,1,(6,5)),pen([(188,250),(200,243),(216,248)],4),2))
    o+=sleeve([(150,262),(122,284),(114,316),(136,328),(160,298)],[(118,312),(112,328),(126,340),(142,332),(140,314)],H)
    k=[(334,232),(350,240),(362,280),(378,334),(366,344),(346,338),(328,346),(308,338),(294,344),(300,300),(318,258),(322,236)]
    o+=sh(k,SK,((.88,.9),))+fl([(300,340),(330,332),(372,338),(346,348),(322,350)],HS)+pen([(334,258),(330,290),(334,316)],3.4)+pen([(346,272),(354,300)],3.4)
    o+=sleeve([(252,266),(292,280),(322,262),(314,240),(290,246),(260,246)],[(314,262),(338,258),(344,240),(330,228),(312,238)],H)
    return o+pen([(334,368),(336,376)],4)+pen([(318,384),(326,388)],3.6)+pen([(350,388),(356,384)],3.6)
def box(): # holding out the suggestion box, with a note on its way in
    e=lambda x,s:pen([(x-17,206),(x-8,194),(x+8,193),(x+17,205)],5.2,C)
    o=sit()+head(face(pen([(116,205),(134,190),(154,206)],5.4,C)+pen([(248,206),(268,190),(286,205)],5.4,C),fl([(184,234,1),(201,239),(219,234,1),(213,250),(201,256),(189,250)],L)+fl([(192,249),(202,245),(210,249),(202,254)],R),-3))
    note='<g transform="translate(74 6) rotate(9 200 280)">'+sh([(176,254,1),(224,254,1),(224,312,1),(176,312,1)],C)+pen([(186,267),(214,267)],3.2,G)+pen([(186,278),(206,278)],3.2,G)+'</g>'
    front=[(98,312,1),(302,312,1),(294,388,1),(106,388,1)];top=[(98,312,1),(122,290,1),(278,290,1),(302,312,1)]
    o+=sh(top,RS)+fl([(236,305,1),(240,297,1),(276,297,1),(284,305,1)],L)+clip([(60,200,1),(340,200,1),(340,302,1),(60,302,1)],note)+sh(front,R)
    heart=[(200,376),(172,352),(172,334),(188,328),(200,340),(212,328),(228,334),(228,352)]
    o+=fl(heart,C)
    return o+sh([(92,326),(106,316),(122,324),(122,344),(106,352),(90,342)],M)+sh([(278,324),(294,316),(308,326),(310,342),(294,352),(278,344)],M)
def icon(): return head(face(eye(134,200,1,(-6,0))+eye(268,200,-1,(-6,0)),cat))
POSES=[('Sneaking home','Home','#f8b5a6',sneak),('Reading','Discover and Vocab','#efe5cf',read),('Got one!','New word, cards done','#f6d9b8',got),('Napping','Nothing left to study','#e6dccb',nap),('Empty sack','Nothing saved yet','#efe5cf',empty)]
if __name__=='__main__':
    from playwright.sync_api import sync_playwright
    f=''.join(f'<figure style="background:{k}"><svg viewBox="-28 -84 456 502">{a()}</svg><b>{t}</b>{u}</figure>' for t,u,k,a in POSES)
    ic=icon();sv=lambda w:f'<svg viewBox="58 50 286 236" style="width:{w}px">{ic}</svg>'
    f+=f'<figure style="background:#fffbf2;display:grid;align-content:space-evenly;justify-items:center"><span style="background:#f4715c;border-radius:52px;width:230px;height:230px;display:grid;place-items:center">{sv(196)}</span><span style="display:flex;gap:26px;align-items:end">{sv(90)}{sv(48)}{sv(28)}</span><span><b>App icon</b>Down to tiny sizes</span></figure>'
    h=f'<meta charset=utf-8><style>body{{margin:0}}main{{display:grid;grid-template-columns:repeat(3,1fr);gap:26px;padding:36px;width:1620px;box-sizing:border-box;background:#f8f3e6}}figure{{margin:0;border-radius:44px;padding:14px 18px 26px;text-align:center;font:400 22px system-ui,sans-serif;color:#4d463b}}b{{display:block;font-size:30px;color:#1d1a17}}figure>svg{{width:100%;display:block}}</style><main>{f}</main>'
    app='/home/claude/yallamanga-app/_p.html'; open(app,'w').write(h)
    with sync_playwright() as p:
        b=p.chromium.launch(); g=b.new_page(viewport={'width':1620,'height':1300}); g.goto('http://localhost:8123/_p.html'); g.locator('main').screenshot(path='sly-poses.png'); b.close()
    os.remove(app)
