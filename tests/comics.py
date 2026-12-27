# makes test comics: portrait pages, one wide page, a webtoon, and a CBR
import os; os.makedirs("/tmp/k",exist_ok=True)
from PIL import Image,ImageDraw,ImageFont
import zipfile,io,random
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',30)
L=['WHERE ARE WE\nGOING NOW?','I FOUND THE\nOLD MAP','HE IS HERE!','WE HAVE TO\nRUN AWAY']
def page(n,w=800,h=1160,lines=2):
    im=Image.new('RGB',(w,h),(200-n*9%80,205,215)); d=ImageDraw.Draw(im); d.text((w//2-30,h-60),f'p{n}',font=F,fill=(90,90,90))
    for k in range(lines):
        t=L[(n+k)%4]; x,y=(60 if k%2 else w-400),120+k*(h//(lines+0.6))
        d.ellipse((x,y,x+340,y+230),fill='white',outline='black',width=4); b=d.multiline_textbbox((0,0),t,font=F,align='center'); d.multiline_text((x+170-(b[2]-b[0])/2,y+115-(b[3]-b[1])/2-4),t,font=F,fill='black',align='center')
    o=io.BytesIO(); im.save(o,'JPEG',quality=88); return o.getvalue()
def cbz(p,pages):
    with zipfile.ZipFile(p,'w') as z:
        for i,b in enumerate(pages): z.writestr(f'{i+1:03}.jpg',b)
for c in (1,2,3): cbz(f'/tmp/k/Storm Night, Chapter {c}.cbz',[page(i) if i!=4 else page(i,1600,1160) for i in range(8)])
cbz('/tmp/k/Tall Tower, Chapter 1.cbz',[page(i,800,1800+ (i%3)*300,3) for i in range(10)])
# A CBR whose pages are stored as they are (RAR 4), written by hand because nothing free makes one.
import struct,zlib
def head(kind,flags,body,extra=b''): 
    h=struct.pack('<BHH',kind,flags,7+len(body))+body; return struct.pack('<H',zlib.crc32(h)&0xffff)+h+extra
def cbr(p,pages):
    out=b'Rar!\x1a\x07\x00'+head(0x73,0,b'\0'*6)
    for i,b in enumerate(pages):
        name=f'pages\\{i+1:03}.jpg'.encode(); out+=head(0x74,0x8000,struct.pack('<IIBIIBBHI',len(b),len(b),2,zlib.crc32(b),0x58210000,20,0x30,len(name),0x20)+name,b)
    open(p,'wb').write(out+head(0x7b,0x4000,b''))
cbr('/tmp/k/test.cbr',[page(i) for i in range(4)])
