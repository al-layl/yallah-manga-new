"""Flat, full-frame app icons: no outlines, the face fills the square, the sack in his paw. python3 flat.py out.png [folder]"""
import sys,base64
from drafts import FONT,HERE
D='#3a2c27'; C='#fff6e6'; K='#f4644c'
MASK='M508 500C480 372 396 292 268 292C150 292 62 366 -20 452L-20 716C130 730 330 706 440 610C486 570 516 540 508 500Z'
def face(fur,deep,mask,eyes,mouth):
    m=lambda s:f'{s}<g transform="translate(1024 0) scale(-1 1)">{s}</g>'
    o=f'<rect width="1024" height="1024" fill="{fur}"/><path d="M398 -10L626 -10C616 170 590 330 512 440C434 330 408 170 398 -10Z" fill="{deep}"/>'
    o+=m(f'<path d="{MASK}" fill="{C}" stroke="{C}" stroke-width="120" stroke-linejoin="round"/>')
    o+=f'<path d="M-10 740C200 730 400 660 512 560C624 660 824 730 1034 740L1034 1034L-10 1034Z" fill="{C}"/>'+m(f'<path d="{MASK}" fill="{mask}"/>')
    o+=f'<path d="M512 440C590 520 700 590 706 690C700 790 610 830 512 830C414 830 324 790 318 690C324 590 434 520 512 440Z" fill="{C}"/>'
    e=lambda x,look:f'<circle cx="{x}" cy="502" r="112" fill="{C}"/><circle cx="{x+look}" cy="512" r="70" fill="{D}"/><circle cx="{x+look+26}" cy="484" r="22" fill="{C}"/>'
    lid=lambda x,s,h=0:f'<clipPath id="l{x}"><circle cx="{x}" cy="502" r="116"/></clipPath><path clip-path="url(#l{x})" d="M{x-150} 330L{x+150} 330L{x+150} {(478 if s>0 else 426)-h}L{x-150} {(426 if s>0 else 478)-h}Z" fill="{mask}"/>'
    if eyes=='round': o+=e(272,24)+e(752,24)
    if eyes=='wide': o+=e(272,22)+e(752,-22)
    if eyes=='sly': o+=e(272,26)+lid(272,1,14)+e(752,26)+lid(752,-1,14)
    if eyes=='raised': o+=e(272,26)+e(752,26)+lid(752,-1)
    o+=f'<path d="M438 566C438 532 474 520 512 520C550 520 586 532 586 566C586 604 542 640 512 640C482 640 438 604 438 566Z" fill="{D}"/>'
    return o+f'<path d="{mouth}" fill="none" stroke="{D}" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>'
SMIRK='M430 706C470 744 560 748 614 684'
def sack(bag,shade,ink,arm,paw,tie):
    o=f'<g transform="translate(72 -14)"><path d="M688 772C640 742 612 700 622 672C660 690 690 664 716 640C746 668 776 662 806 634C826 666 864 668 902 660C904 704 872 748 832 774C940 812 1050 900 1060 1040L430 1040C440 900 566 806 688 772Z" fill="{bag}"/><path d="M676 764C720 784 800 786 846 766L852 806C800 830 716 826 668 804Z" fill="{tie}"/></g>'
    # あ, drawn as strokes so that it needs no font
    o+=f'<g transform="translate(806 906) rotate(-6) scale(3.15)" fill="none" stroke="{ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M-19 -13C-6 -13 6 -15 18 -18"/><path d="M-5 -27C-8 -10 -8 6 -4 17"/><path d="M10 -9C7 5 -5 19 -14 19C-22 19 -21 6 -10 -1C2 -8 22 -7 22 8C22 18 15 23 8 25"/></g>'
    o+=f'<path d="M-20 884C140 850 330 846 500 872L520 1050L-20 1050Z" fill="{arm}"/>'
    f=lambda x,y,r:f'<rect x="{x}" y="{y}" width="150" height="66" rx="33" transform="rotate({r} {x+75} {y+33})" fill="{paw}"/>'
    return o+f'<path d="M452 846C478 828 520 822 560 832L600 850L600 1000C560 1034 490 1030 450 1010Z" fill="{paw}"/>'+f(500,832,10)+f(512,892,4)+f(500,950,-4)
GREY=('#a99e90','#8f8476','#4a3a33'); RED=('#f4644c','#d94f39','#3f2d28')
OPT=[('A','Natural grey, the chosen one',face(*GREY,'round',SMIRK)+sack('#f0dcb2','#dcc493',K,'#2f2a29','#5c4a41',K)),
     ('B','One eyebrow up, coral fur',face(*RED,'raised',SMIRK)+sack('#f0dcb2','#dcc493',K,'#2f2a29','#5c4840',K)),
     ('C','Wide awake, coral fur',face(*RED,'wide','M424 700C450 742 500 738 512 706C524 738 574 742 600 700')+sack('#f0dcb2','#dcc493',K,'#2f2a29','#5c4840',K))]
if __name__=='__main__':
    from playwright.sync_api import sync_playwright
    b64=lambda f:base64.b64encode(open(HERE+'/../app/fonts/'+f,'rb').read()).decode()
    font=f'@font-face{{font-family:PlayA;src:url(data:font/woff2;base64,{FONT})}}@font-face{{font-family:Ba;src:url(data:font/woff2;base64,{b64("baloo.bin")})}}'
    art=lambda s:f'<svg viewBox="0 0 1024 1024" style="display:block;width:100%">{s}</svg>'
    fig=''.join(f'<figure><span class="a">{art(s)}</span><b>{n}. {t}</b><div>'+''.join(f'<span class="s" style="width:{w}px">{art(s)}</span>' for w in(120,80,44))+'</div></figure>' for n,t,s in OPT)
    h=f'<meta charset=utf-8><style>{font}body{{margin:0}}main{{width:1600px;box-sizing:border-box;padding:44px;background:#fffdf8;display:grid;grid-template-columns:repeat(3,1fr);gap:40px;color:#1d1a17}}figure{{margin:0;text-align:center}}span{{display:block;overflow:hidden}}.a{{border-radius:22.5%;margin-bottom:18px}}.s{{border-radius:22.5%}}b{{font:700 29px Ba}}div{{display:flex;gap:26px;justify-content:center;align-items:end;margin-top:14px}}</style><main>{fig}</main>'
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--no-sandbox']); g=b.new_page(viewport={'width':1600,'height':900}); g.set_content(h); g.wait_for_timeout(500); g.locator('main').screenshot(path=sys.argv[1])
        if len(sys.argv)>2:
            g.set_viewport_size({'width':1024,'height':1024})
            for n,t,s in OPT: g.set_content(f'<style>{font}body{{margin:0}}</style>{art(s)}'); g.wait_for_timeout(300); g.screenshot(path=f'{sys.argv[2]}/flat-{n}.png')
        b.close()
