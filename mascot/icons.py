"""App icon drafts: the raccoon and his sack. python3 icons.py out.png [folder for the 1024 px files]"""
import sys,os,base64
import drafts as T; from drafts import *
SKL='#f3e6c8'
def big(x,y,size,c,r=0,l='ض'): return f'<text transform="translate({x} {y}) rotate({r})" text-anchor="middle" font-family="PlayA" font-weight="600" font-size="{size}" fill="{c}">{l}</text>'
def sack(p,shade,w=6): return sh(p,SK_,(),w)+clip(p,fl(shade,SKS_))+edge(p,(),w)
SK_,SKS_=SLY.SK,SLY.SKS
def the_head(kind='b'):
    use(awake,None,True); f=face(awake(134,200,1,(0,3))+awake(268,200,-1,(0,3)),{'b':cat,'c':grin(),'hidden':''}[kind]); return head(f)
def paw(x,y,s=1,r=0): return f'<g transform="translate({x} {y}) rotate({r}) scale({s})">'+sh([(-24,-4),(-18,-20),(0,-25),(18,-20),(24,-4),(20,16),(0,22),(-20,16)],M,(),5)+pen([(-7,-22),(-8,-8)],3.4)+pen([(8,-22),(8,-8)],3.4)+'</g>'
def hug():
    "Hugging the sack to his chest"
    b=[(96,262),(150,240),(250,240),(304,262),(344,330),(350,440),(50,440),(56,330)]
    s=[(112,300),(150,276),(200,270),(250,276),(288,300),(312,352),(306,440),(94,440),(88,352)]
    o=sh(b,H,(),6)+the_head()+sack(s,[(80,392),(160,410),(250,396),(330,350),(330,450),(80,450)])
    return o+big(200,346,80,R)+paw(98,330,1.25,-24)+paw(302,330,1.25,24)
def peek():
    "Peeking over the sack"
    s=[(38,300),(70,262),(130,244),(200,240),(270,244),(330,262),(362,300),(390,380),(390,470),(10,470),(10,380)]
    o=f'<g transform="translate(200 235) scale(1.12) translate(-200 -235)">{the_head("hidden")}</g>'
    return o+sack(s,[(0,392),(130,412),(270,398),(400,330),(400,480),(0,480)],7)+big(200,362,112,R)+paw(88,262,1.35,-10)+paw(312,262,1.35,10)
def swag():
    "Off with the loot, over his shoulder"
    s=[(130,232),(112,252),(56,268),(14,318),(4,384),(40,440),(120,452),(182,424),(200,362),(182,300),(156,258),(162,236)]
    b=[(170,262),(232,246),(300,256),(344,300),(362,440),(150,440),(150,330)]
    o=sh(b,H,(),6)+sack(s,[(0,388),(90,410),(190,350),(210,460),(0,460)])+big(92,376,92,R,-10)
    o+=f'<g transform="translate(34 -8) rotate(4 200 250)">{the_head("c")}</g>'
    o+=sh([(116,246),(140,238),(168,246),(170,258),(140,256),(118,260)],R,(),5)
    return o+sh([(262,330),(226,322),(180,290),(160,262),(146,276),(158,312),(204,352),(262,366)],H,(),5.5)+paw(146,262,1.15,-14)
def spill():
    "Caught with an open sack of words"
    s=[(92,344),(200,358),(308,344),(340,390),(342,460),(58,460),(60,390)]
    b=[(96,262),(150,240),(250,240),(304,262),(344,330),(350,440),(50,440),(56,330)]
    o=sh(b,H,(),6)+the_head()
    for x,y,sc,r,bg,ink,l in ((122,316,.86,-15,R,C,'ض'),(278,316,.86,15,C,L,'あ'),(200,316,.92,0,'#f7b9a5',L,'ñ')):
        o+=f'<g transform="translate({x} {y}) rotate({r}) scale({sc})">'+sh([(-46,-38),(0,-42),(46,-38),(52,0),(46,44),(0,48),(-46,44),(-52,0)],bg,(),6)+big(0,{'ض':8,'ñ':14}.get(l,18),{'ض':50,'ñ':60}.get(l,54),ink,0,l)+'</g>'
    return o+sack(s,[(60,420),(160,434),(270,418),(350,376),(350,470),(60,470)])+paw(84,360,1.2,-16)+paw(316,360,1.2,16)
VIEW={'hug':'32 40 336 336','peek':'12 28 376 376','swag':'4 28 392 392','spill':'24 40 352 352'}
if __name__=='__main__':
    from playwright.sync_api import sync_playwright
    L4=[('1',hug),('2',peek),('3',swag),('4',spill)]
    font=f'@font-face{{font-family:PlayA;src:url(data:font/woff2;base64,{FONT})}}'; ff=base64.b64encode(open(HERE+"/../app/fonts/playpen-latin.bin","rb").read()).decode()
    font+=f'@font-face{{font-family:PlayA;src:url(data:font/woff2;base64,{ff});unicode-range:U+0-24F}}@font-face{{font-family:Ba;src:url(data:font/woff2;base64,{base64.b64encode(open(HERE+"/../app/fonts/baloo.bin","rb").read()).decode()})}}'
    art=lambda f:f'<svg viewBox="{VIEW[f.__name__]}" style="background:linear-gradient(#fb8b75,#ee6048);display:block;width:100%">{f()}</svg>'
    figs=''.join(f'<figure><span class="a">{art(f)}</span><b>{n}. {f.__doc__}</b><div><span class="s" style="width:120px">{art(f)}</span><span class="s" style="width:80px">{art(f)}</span><span class="s" style="width:44px">{art(f)}</span></div></figure>' for n,f in L4)
    h=f'<meta charset=utf-8><style>{font}body{{margin:0}}main{{width:1500px;box-sizing:border-box;padding:44px;background:#fffbf2;display:grid;grid-template-columns:1fr 1fr;gap:44px;color:#1d1a17}}figure{{margin:0;text-align:center}}span{{display:block;overflow:hidden}}.a{{width:520px;border-radius:118px;margin:0 auto 18px}}.s{{border-radius:22.5%}}b{{font:700 30px Ba}}figure div{{display:flex;gap:28px;justify-content:center;align-items:end;margin-top:14px}}</style><main>{figs}</main>'
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--no-sandbox']); g=b.new_page(viewport={'width':1500,'height':1500}); g.set_content(h); g.wait_for_timeout(500); g.locator('main').screenshot(path=sys.argv[1])
        if len(sys.argv)>2:
            g.set_viewport_size({'width':1024,'height':1024})
            for n,f in L4: g.set_content(f'<style>{font}body{{margin:0}}</style>{art(f)}'); g.wait_for_timeout(300); g.screenshot(path=f'{sys.argv[2]}/icon-{f.__name__}.png')
        b.close()
