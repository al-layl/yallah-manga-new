import math,random,sys,os; sys.path.insert(0,'/tmp')
K,F,C,R,S='#231e1a','#a99d8d','#fffaf0','#f4604a','#efe3c8'
rnd=random.Random(7)
def spline(p,closed=False,n=14):
    q=[p[-1]]+p+p[:2] if closed else [p[0]]+p+[p[-1]]
    o=[]
    for i in range(1,len(q)-2):
        a,b,c,d=q[i-1:i+3]
        for k in range(n):
            t=k/n; o.append(tuple(.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3) for j in (0,1)))
    if not closed:o.append(p[-1])
    return o
D=lambda pts:'M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)+'Z'
def tube(p,wid,n=14,spl=True):
    s=spline(p,n=n) if spl else p; L,Rr=[],[]
    for i,(x,y) in enumerate(s):
        x0,y0=s[max(0,i-1)];x1,y1=s[min(len(s)-1,i+1)];l=math.hypot(x1-x0,y1-y0) or 1
        w=wid(i/(len(s)-1))/2; nx,ny=-(y1-y0)/l*w,(x1-x0)/l*w; L.append((x+nx,y+ny));Rr.append((x-nx,y-ny))
    return L+Rr[::-1]
def brush(p,w=7,a=.25,b=.1,c=K,closed=False):
    """One pull of a brush: thin start, fat middle, dry end."""
    ph=rnd.random()*6; s=spline(p,closed)
    if closed:s=s+s[:6]
    f=lambda t:w*(a+(1-a)*math.sin(math.pi*min(1,t*1.05)**.7)**.6 if t<.5 else b+(1-b)*max(0,math.sin(math.pi*t))**.55)*(1+.16*math.sin(t*9+ph)+.07*math.sin(t*31+ph)) if not closed else w*(1+.42*math.sin(t*6.28*1.5+ph)+.1*math.sin(t*40))
    return f'<path d="{D(tube(s,f,spl=False))}" fill="{c}"/>'
def fill(p,c,dx=0,dy=0): return f'<path d="{D(spline(p,True))}" fill="{c}" transform="translate({dx} {dy})"/>'
def shape(p,c,w=6,dx=3,dy=2): return fill(p,c)+brush(p,w,closed=True)
n=[0]
def tone(clip,region,size=8,r=2,c=K,op=1):
    n[0]+=1;i=n[0]
    return f'<clipPath id="c{i}"><path d="{D(spline(clip,True))}"/></clipPath><pattern id="p{i}" width="{size}" height="{size}" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><circle cx="{size/2}" cy="{size/2}" r="{r}" fill="{c}"/></pattern><g clip-path="url(#c{i})"><path d="{D(spline(region,True))}" fill="url(#p{i})"/></g>'
def limb(p,w0,w1,c):
    f=lambda e:lambda t:w0+(w1-w0)*t+e
    return f'<path d="{D(tube(p,f(10)))}" fill="{K}"/><path d="{D(tube(p,f(0)))}" fill="{c}"/>'
def scrap(x,y,rot,bg,strokes,s=1,c=K):
    b=[(-34,-30),(6,-34),(36,-27),(33,4),(37,30),(2,33),(-33,29),(-37,2)]
    return f'<g transform="translate({x} {y}) rotate({rot}) scale({s})">{shape(b,bg,4.5)}'+''.join(brush(p,6.5,.5,.3,c) for p in strokes)+'</g>'
A=[[(-19,-13),(0,-15),(17,-18)],[(-4,-25),(-5,-5),(-1,21)],[(11,-9),(2,12),(-14,17),(-17,5),(0,-5),(17,2),(16,16),(4,23)]]
NN=[[(-12,-5),(-11,8),(-13,20)],[(-12,2),(0,-7),(11,0),(11,20)],[(-13,-17),(-4,-23),(3,-17),(12,-22)]]
AIN=[[(12,-20),(-6,-22),(-10,-10),(8,-6),(-10,-2),(-17,12),(-4,23),(15,18)]]
def raccoon():
    o=''
    # tail, loose and bushy
    tp=[(240,372),(196,412),(134,424),(76,398),(50,344)]; tw=lambda t:26+50*math.sin(math.pi*min(1,t*.8+.12))**.8*(1 if t<.8 else max(.02,1-((t-.8)/.2)**2)**.5)
    ts=tube(tp,tw); o+=f'<path d="{D(ts)}" fill="{F}"/>'
    s=spline(tp); N=len(s)
    for a,b in ((.2,.32),(.46,.58),(.72,1)):
        i,j=int(a*(N-1)),int(b*(N-1)); w=lambda t,a=a,b=b:tw(a+(b-a)*t)
        o+=f'<path d="{D(tube(s[i:j+1],w,spl=False))}" fill="{K}"/>'
    o+=brush(ts[::9],5.5,closed=True)
    for x,y,x2,y2 in ((150,448,138,462),(112,440,96,450)): o+=brush([(x,y),((x+x2)/2+2,(y+y2)/2),(x2,y2)],5)
    o+=fill([(46,372),(48,342),(62,328),(84,336),(90,362),(74,380)],K)
    # words, then the sack
    o+=scrap(150,132,-14,C,A,1.12)+scrap(86,160,-33,R,NN,.95,C)+scrap(206,166,16,C,AIN,.8)
    sk=[(226,236),(196,190),(140,184),(78,190),(34,238),(26,306),(66,356),(136,362),(200,338),(232,290)]
    o+=shape(sk,S,7)+tone(sk,[(20,290),(70,330),(150,336),(236,270),(240,380),(20,390)],9,2.1)
    o+=brush([(82,196),(104,212),(150,206),(192,200)],5)+brush([(212,226),(176,240),(150,268)],5)+brush([(214,240),(194,262),(186,290)],4.5)
    pt=[(72,250),(118,242),(124,286),(80,294)]; o+=shape(pt,R,4.5)
    for a,b in (((64,262),(80,259)),((90,239),(92,252)),((112,238),(115,250)),((117,268),(132,266)),((92,284),(94,300)),((68,280),(84,277))): o+=brush([a,((a[0]+b[0])/2,(a[1]+b[1])/2+1),b],4)
    # legs: back foot on its toes, front knee up
    o+=limb([(262,380),(240,414),(250,446)],34,20,F)+shape([(238,440),(262,438),(276,456),(300,470),(292,480),(256,478),(240,462)],K,4)
    bd=[(262,238),(236,290),(222,346),(238,394),(290,410),(338,394),(354,346),(344,290),(326,240)]
    o+=shape(bd,F,7)
    by=[(284,254),(268,306),(266,354),(284,382),(306,374),(320,336),(320,290),(312,254)]
    o+=fill(by,C)+tone(bd,[(200,250),(262,250),(250,330),(272,384),(330,402),(320,430),(200,430)],8,1.9)
    o+=limb([(318,374),(372,372),(376,410)],36,20,F)+fill([(296,366),(312,350),(334,354),(338,374),(332,392),(308,392)],F)+shape([(362,402),(388,398),(402,412),(430,412),(434,424),(404,434),(370,428)],K,4)
    # scarf tails fly back
    o+=shape([(262,246),(222,232),(182,246),(146,232),(158,256),(190,272),(228,262),(258,268)],R,5.5)+shape([(258,254),(230,268),(206,300),(186,306),(206,322),(238,304),(266,274)],R,5.5)
    # head
    o+=shape([(226,140),(202,108),(204,70),(230,58),(262,74),(286,104)],F,7)+fill([(226,116),(216,92),(222,76),(240,82),(254,98)],K)
    o+=shape([(336,104),(358,72),(388,58),(408,76),(406,112),(388,140)],F,7)+fill([(366,98),(378,80),(392,76),(396,94),(386,114)],K)
    hd=[(190,204),(212,166),(232,124),(284,96),(344,96),(388,128),(402,168),(428,192),(404,208),(384,238),(330,260),(268,256),(226,232),(208,212)]
    o+=fill(hd,F)
    o+=fill([(196,205),(222,176),(262,142),(300,154),(316,166),(334,146),(372,140),(402,170),(424,192),(404,207),(382,236),(330,257),(268,253),(228,230),(210,211)],C)
    o+=fill([(296,97),(322,96),(328,124),(318,150),(304,128)],K)
    o+=fill([(212,204),(226,176),(252,152),(290,156),(310,180),(334,178),(346,154),(376,152),(400,176),(414,192),(392,200),(362,204),(338,192),(318,194),(300,212),(266,222),(236,216)],K)
    o+=brush(hd,7.5,closed=True)
    for a in ([(262,112),(254,120),(250,130)],[(272,106),(266,113),(263,121)],[(362,110),(368,116),(371,124)]): o+=brush(a,5)
    # eyes: different sizes, looking back at the sack
    o+=fill([(244,186),(256,166),(276,164),(289,182),(284,202),(262,207),(247,200)],C)+fill([(250,184),(262,180),(267,190),(260,199),(250,196)],K)
    o+=fill([(350,176),(360,163),(376,164),(385,178),(378,192),(360,194)],C)+fill([(353,178),(363,174),(368,182),(361,189),(353,187)],K)
    o+=brush([(236,160),(256,142),(282,146)],7,c=K)+brush([(352,136),(370,130),(388,140)],6.5)
    # nose, crooked grin, one tooth
    o+=fill([(308,206),(318,197),(340,196),(350,204),(342,217),(328,223),(316,217)],K)+brush([(318,203),(324,201),(330,201)],3.5,c=C)
    o+=brush([(300,232),(286,234),(270,226),(262,214)],6)+fill([(278,231),(288,234),(285,245),(280,241)],C)+brush([(278,231),(282,244),(289,234)],3.5)
    # scarf knot, then arms
    sc=[(252,240),(290,258),(330,262),(372,246),(378,262),(344,284),(298,284),(256,268)]
    o+=shape(sc,R,6)+tone(sc,[(250,262),(300,276),(346,274),(384,254),(384,296),(250,296)],7,1.7)
    o+=limb([(262,296),(234,288),(222,262)],26,22,F)+fill([(256,286),(266,280),(276,290),(272,304),(258,308),(248,300)],F)+shape([(204,232),(222,224),(242,232),(244,252),(226,264),(206,254)],K,4)
    o+=limb([(330,308),(372,318),(394,306),(384,284),(366,276)],27,21,F)+fill([(318,298),(332,294),(344,302),(340,318),(326,324),(314,314)],F)
    o+=shape([(322,262),(344,252),(368,256),(376,274),(364,292),(338,294),(320,282)],K,4)+shape([(322,276),(312,250),(306,226),(314,218),(323,224),(332,246),(342,264)],K,4)
    o+=brush([(314,228),(318,240),(323,252)],3,c=F)+brush([(346,290),(350,280),(349,272)],2.5,c=F)+brush([(358,287),(361,279),(360,271)],2.5,c=F)
    return o
if __name__=='__main__':
    import fonts; from playwright.sync_api import sync_playwright
    a=raccoon(); svg=lambda st,vb='0 10 480 480':f'<svg viewBox="{vb}" style="{st}">{a}</svg>'
    h=f'<meta charset=utf-8><style>body{{margin:0}}main{{width:1500px;height:960px;display:flex;background:#f8f3e6}}section{{display:grid;place-items:center}}</style><main><section style="width:1010px;background:#f69783">{svg("width:940px")}</section><section style="flex:1;align-content:space-evenly">{svg("width:260px")}{svg("width:120px")}{svg("width:120px;background:#231e1a;border-radius:30px","170 10 290 290")}{svg("width:56px")}</section></main>'
    app='/home/claude/yallamanga-app/_p.html'; open(app,'w').write(h)
    with sync_playwright() as p:
        b=p.chromium.launch(); g=b.new_page(viewport={'width':1500,'height':960}); g.goto('http://localhost:8123/_p.html'); g.screenshot(path='sneak-ink.png'); b.close()
    os.remove(app)
