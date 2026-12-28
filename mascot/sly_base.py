import math,os; from ink import spline as _sp,D,tube,brush
def spline(p,closed=False,n=14):
    """A point written (x,y,1) is a sharp corner; the rest flow."""
    k=[i for i,a in enumerate(p) if len(a)>2]
    q=[a[:2] for a in p]
    if not closed or not k:return _sp(q,closed,n)
    o=[]
    for a,b in zip(k,k[1:]+[k[0]+len(p)]):o+=_sp([q[j%len(p)] for j in range(a,b+1)],False,n)[:-1]
    return o
L,G,GS,M,C,R,RS,H,HS,B='#3a302a','#a79c8e','#92877a','#51453c','#fff9ee','#ee6451','#cf4c3b','#4b4543','#3b3634','#f2a08f'
n=[0]
def fl(p,c,closed=True,o=1): return f'<path d="{D(spline(p,closed))}" fill="{c}" opacity="{o}"/>'
def pen(p,w=4.6,c=L):
    s=p if len(p)>40 else spline(p)
    f=lambda t:w*max(.25,min(1,(t*9+.12)**.5,((1-t)*7+.08)**.5))*(1+.09*math.sin(t*13+len(s)))
    return f'<path d="{D(tube(s,f,spl=False))}" fill="{c}" stroke="{c}" stroke-width=".8" stroke-linejoin="round"/>'
def edge(p,gaps=(),w=4.6):
    """The outline in one closed line, so it always lies on the fill. Only a wide opening stays open: where a sleeve joins the body."""
    s=spline(p,True);N=len(s);cuts=sorted(g for g in gaps if g[1]-g[0]>.05)
    if not cuts:return f'<path d="{D(s)}" fill="none" stroke="{L}" stroke-width="{w+.7}" stroke-linejoin="round"/>'
    o='';k=len(cuts)
    for i in range(k):
        a=int(cuts[i][1]*N);b=int(cuts[(i+1)%k][0]*N);b+=N if b<=a else 0
        o+=pen([s[j%N] for j in range(a,b+1)],w)
    return o
sh=lambda p,c,g=(),w=4.6:fl(p,c)+edge(p,g,w)
def clip(p,inner):
    n[0]+=1;return f'<clipPath id="k{n[0]}"><path d="{D(spline(p,True))}"/></clipPath><g clip-path="url(#k{n[0]})">{inner}</g>'
ground=lambda x=200,w=92:f'<ellipse cx="{x}" cy="404" rx="{w}" ry="9" fill="{L}" opacity=".13"/>'
def tail(p=((244,350),(300,372),(346,346),(352,296),(330,262)),w=50):
    p=list(p);f=lambda t:w*(.5+.6*math.sin(math.pi*min(1,.1+t*.75)))*(1 if t<.82 else max(.03,1-((t-.82)/.18)**2)**.5)
    s=spline(p);N=len(s);e=tube(p,f);k=len(e)
    # The inside of the bend is rounded off, where the two sides would fold into a corner.
    h=k//2;sides=(e[:h],e[h:]);long=lambda q:sum(math.dist(u,v) for u,v in zip(q,q[1:]))
    q=min(sides,key=long);m=len(q);ease=lambda i:min(1,min(i,m-1-i)/16)
    r=q
    for _ in range(4): r=[tuple(sum(r[max(0,min(m-1,j))][c] for j in range(i-4,i+5))/9 for c in(0,1)) for i in range(m)]
    r=[tuple(q[i][c]+(r[i][c]-q[i][c])*ease(i) for c in(0,1)) for i in range(m)]
    e=r+sides[1] if q is sides[0] else sides[0]+r
    n[0]+=1;o=f'<clipPath id="k{n[0]}"><path d="{D(e)}"/></clipPath><g clip-path="url(#k{n[0]})"><path d="{D(e)}" fill="{G}"/>'
    for a,b in((.24,.36),(.52,.64),(.8,1)):o+=f'<path d="{D(tube(s[int(a*(N-1)):int(b*(N-1))+1],lambda t,a=a,b=b:f(a+(b-a)*t)+6,spl=False))}" fill="{M}"/>'
    return o+f'</g><path d="{D(e)}" fill="none" stroke="{L}" stroke-width="5.3" stroke-linejoin="round"/>'
def legs(a=(172,0),b=(228,0)):
    o=''
    for x,d in(a,b):
        q=[(x-17,340),(x-18,380-d),(x-20,394-d),(x-2,401-d),(x+18,396-d),(x+17,380-d),(x+17,340)]
        o+=fl(q,G)+clip(q,f'<rect x="{x-30}" y="{376-d}" width="60" height="40" fill="{M}"/>')+pen(q[:4])+pen(q[3:])
    return o
def sleeve(p,paw,c): return sh(paw,M,((.1,.14),))+sh(p,c,((.93,1),))
ROUND=[(74,196),(76,142),(112,94),(172,72),(236,72),(290,96),(324,144),(326,196),(302,238),(246,260),(160,260),(100,238)]
HEAD=[(48,226,1),(66,196),(84,150),(118,104),(170,80),(234,80),(284,104),(318,150),(336,196),(354,226,1),(338,229),(328,234),(338,248,1),(316,247),(300,250),(300,262,1),(262,266),(232,275),(200,278),(170,275),(138,266),(100,262,1),(102,250),(86,247),(64,248,1),(74,234),(64,229)]
def ears(c,cin,tw=0):
    a=[(92,150),(66,106),(64,58),(82,40),(116,56),(148,84),(164,104)];b=[(240,104),(256,84),(288,54),(322,38),(340,58),(336,106),(312,150)]
    return sh(a,c)+fl([(92,126),(80,98),(80,66),(90,60),(112,76),(130,98)],cin)+sh(b,c)+fl([(274,98),(292,76),(314,60),(324,66),(322,98),(310,126)],cin)
def face(eyes,mouth,dy=0):
    mir=lambda p:[(402-a[0],)+tuple(a[1:]) for a in p][::-1]
    brow=[(196,214),(186,172),(158,146),(118,152),(82,184),(30,226,1),(100,212)]
    mask=[(184,206),(178,178),(152,160),(118,168),(86,194),(30,227,1),(44,236,1),(74,236,1),(98,242),(122,240),(150,238),(172,224)]
    return f'<g transform="translate(0 {dy})">'+fl([(178,60),(226,60),(224,110),(202,206,1),(180,110)],GS)+fl(brow,C)+fl(mir(brow),C)+fl(mask,M)+fl(mir(mask),M)+eyes+\
     fl([(158,244),(166,222),(184,208),(201,202),(219,208),(237,222),(245,244),(230,264),(201,271),(172,264)],C)+\
     fl([(184,212),(192,206),(210,206),(219,212),(211,224),(201,230),(191,224)],L)+fl([(191,211),(197,209),(202,210),(196,213)],C,True,.55)+mouth+\
     ''.join(pen(p,2.6,C) for p in([(150,240),(126,236),(104,238)],[(150,249),(130,249),(112,254)],[(253,240),(277,235),(299,237)],[(253,249),(273,249),(291,253)]))+'</g>'
def eye(x,y,side,look=(0,0),lid=0):
    """Half shut on a slant that drops toward the nose. side 1 is the left eye."""
    m=lambda a,b,*k:(x+side*a,y+b)+k
    p=[m(-17,-7+lid,1),m(-4,-8+lid),m(16,2+lid,1),m(12,12),m(0,16),m(-13,9)]
    px,py=x+look[0],y+3+look[1]
    return fl(p,C)+clip(p,f'<ellipse cx="{px}" cy="{py}" rx="7.200" ry="8.500" fill="{L}"/><circle cx="{px+2.5}" cy="{py-2}" r="2.200" fill="{C}"/>')
pill=lambda x,y,h=15,r=0:f'<rect x="{x-5.5}" y="{y-h}" width="11" height="{h*2}" rx="5.5" fill="{C}" transform="rotate({r} {x} {y})"/>'
cat=pen([(201,229),(200,240),(188,246),(178,243)],4)+pen([(201,239),(212,248),(226,243),(233,233)],4)
tuft=lambda c:sh([(168,88),(164,66,1),(182,72),(188,50,1),(202,68),(220,48,1),(220,70),(240,68,1),(232,88)],c)
def letter(x,y,s,c,r=0):
    a=[[(-20,-13),(0,-15),(18,-19)],[(-4,-26),(-6,-5),(-1,21)],[(11,-9),(2,12),(-14,17),(-17,5),(0,-5),(17,2),(16,16),(4,23)]]
    return f'<g transform="translate({x} {y}) rotate({r}) scale({s})">'+''.join(brush(q,5.2,.85,.7,c) for q in a)+'</g>'
def bubble(x,y,s=1,r=0,c=R): return f'<g transform="translate({x} {y}) rotate({r}) scale({s})">'+sh([(-50,-34),(0,-40),(50,-33),(58,0),(48,32),(4,37),(-14,54),(-17,36),(-48,31),(-58,0)],c,((.3,.34),))+letter(0,-2,1.12,C)+'</g>'
def hoodie(c,cs):
    b=[(150,246),(134,300),(132,346),(164,356),(238,356),(268,346),(266,300),(250,246)]
    return sh(b,c,((.36,.39),(.62,.65)))+clip(b,fl([(120,240),(280,240),(262,274),(200,284),(140,274)],cs)+fl([(120,342),(200,352),(280,342),(280,370),(120,370)],cs))+pen([(166,322),(174,306),(226,306),(236,322)],3.8)+pen([(186,268),(184,292)],3.6,C)+pen([(214,268),(217,290)],3.6,C)
HD=((.16,.175),(.3,.315),(.6,.612),(.8,.812))
HDR=((.05,.075),(.3,.32),(.56,.585),(.79,.81))
def small(a): return f'<g transform="translate(200 270) scale(.87) translate(-200 -274)">{a}</g>'
def head(f,hood=None):
    if hood:
        P=[(200+(x-200)*1.07,160+(y-160)*1.08) for x,y in HEAD]; I=[(200+(x-200)*.86,186+(y-172)*.8) for x,y in HEAD]
        return ears(hood,R)+sh(P,hood,HD)+fl(I,G)+clip(I,f)+edge(I,((.2,.22),(.6,.62)))
    return small(tuft(G)+ears(G,M)+fl(HEAD,G)+clip(HEAD,f)+edge(HEAD,HD))
def sneak():
    o=ground(196,120)+tail()
    o+=bubble(46,224,.78,-22,C).replace(f'fill="{C}"/></g></g>','fill="%s"/></g></g>'%L)
    sk=[(120,250),(66,252),(34,294),(34,346),(66,380),(118,384),(158,350),(160,290)]
    o+=sh(sk,'#e9d9b8',((.2,.23),(.55,.58)))+clip(sk,fl([(20,350),(90,366),(170,330),(170,400),(20,400)],'#d8c59f'))
    o+=legs((172,0),(232,9))+hoodie(H,HS)+sleeve([(150,258),(118,274),(106,296),(124,310),(158,296)],[(116,286),(98,284),(92,298),(102,310),(118,306)],H)
    o+=head(face(pill(150,186)+pill(256,185),cat))
    return o+sleeve([(252,268),(290,286),(288,262),(262,246),(238,250),(240,272)],[(256,238),(234,228),(222,240),(228,256),(250,262)],H)
def wander():
    o=ground(200,110)+tail(((150,350),(96,374),(52,350),(44,300),(66,264)))
    o+=legs((174,0),(230,0))
    # bindle over the shoulder
    o+=pen([(238,320),(290,268),(352,212)],7,'#8a6a4c')
    o+=hoodie(H,HS)+sleeve([(150,258),(126,288),(122,318),(146,326),(162,296)],[(126,314),(120,330),(134,340),(148,332),(146,316)],H)
    o+=ears(G,M)+fl(HEAD,G)+clip(HEAD,face(pill(152,192,11)+pill(254,191,11),pen([(188,231),(202,229),(217,233)],4.2),8))+edge(HEAD,HD)
    hat=[(34,142),(70,112),(140,62),(196,24),(214,24),(262,58),(330,108),(368,138),(330,152),(200,162),(74,154)]
    o+=sh(hat,'#e2c48f',((.2,.22),(.58,.6),(.86,.88)))+clip(hat,fl([(20,136),(200,146),(380,132),(380,180),(20,180)],'#c7a56c'))
    for a in([(196,34),(160,86),(104,148)],[(203,34),(196,90),(186,154)],[(210,34),(240,86),(272,150)],[(216,38),(280,84),(336,142)]):o+=pen(a,2.6,'#a27f4c')
    o+=pen([(118,86),(200,100),(290,88)],2.6,'#a27f4c')
    o+=sh([(98,232),(150,256),(206,262),(262,254),(306,230),(312,256),(272,284),(204,294),(136,286),(96,258)],R,((.3,.32),(.7,.72)))
    o+=pen([(140,268),(190,278),(236,276)],3.6,RS)
    # torn end in the wind
    t=[(284,252),(322,250),(352,262),(386,254),(378,268),(392,280),(370,282),(374,298),(348,292),(338,304),(318,286),(284,282)]
    o+=sh(t,R,((.92,.99),))+pen([(300,264),(330,268),(356,276)],3.4,RS)
    o+=bubble(366,180,.78,10,C).replace(f'fill="{C}"/></g></g>','fill="%s"/></g></g>'%L)
    return o+sleeve([(250,296),(240,326),(262,342),(280,330),(276,300)],[(262,302),(256,288),(270,280),(284,290),(280,306)],H)
def happy():
    a=ln=lambda p:pen(p,5.4,C)
    o=ground(200,80)+tail()+legs((172,14),(230,6))+hoodie(R,RS)
    o+=head(face(ln([(140,176),(158,188),(140,200)])+ln([(266,175),(248,187),(266,199)]),fl([(188,228),(202,232),(217,227),(212,244),(202,249),(193,244)],L)+fl([(196,241),(203,237),(210,241),(203,247)],R),4),R)
    o+=sleeve([(142,262),(98,240),(56,190),(38,204),(62,262),(118,300)],[(56,196),(42,168),(24,176),(22,196),(38,210)],R)+sleeve([(258,262),(302,240),(344,190),(362,204),(338,262),(282,300)],[(344,196),(358,168),(376,176),(378,196),(362,210)],R)
    return o+bubble(202,-14,.95,-5,'#4b4543')+pen([(124,-32),(110,-46)],4)+pen([(280,-34),(294,-48)],4)+pen([(124,-4),(106,-2)],4)+pen([(282,-6),(300,-5)],4)
if __name__=='__main__':
    from playwright.sync_api import sync_playwright
    A=[('The Sneak','#f8b5a6',sneak()),('The Wanderer','#efe5cf',wander()),('Got one!','#f6d9b8',happy())]
    f=''.join(f'<figure style="background:{c}"><svg viewBox="-14 -62 430 484">{a}</svg><figcaption>{i+1}. {t}</figcaption></figure>' for i,(t,c,a) in enumerate(A))
    h=f'<meta charset=utf-8><style>body{{margin:0}}main{{display:flex;gap:26px;padding:36px;width:1620px;box-sizing:border-box;background:#f8f3e6}}figure{{margin:0;flex:1;border-radius:44px;padding:18px 18px 28px;text-align:center;font:600 30px system-ui,sans-serif;color:#2a2521}}svg{{width:100%;display:block}}</style><main>{f}</main>'
    app='/home/claude/yallamanga-app/_p.html'; open(app,'w').write(h)
    with sync_playwright() as p:
        b=p.chromium.launch(); g=b.new_page(viewport={'width':1620,'height':760}); g.goto('http://localhost:8123/_p.html'); g.locator('main').screenshot(path='chibi.png'); b.close()
    os.remove(app)
