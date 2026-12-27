# stands in for Google Fonts, which this workspace cannot reach
import glob,os,re
B='/home/claude/pk/node_modules/@fontsource/'
def css():
    out=''
    for d,name,ws in [('ibm-plex-mono','IBM Plex Mono',['400','500','700']),('instrument-serif','Instrument Serif',['400']),('caveat-brush','Caveat Brush',['400','700']),('gochi-hand','Gochi Hand',['400','700']),('mali','Mali',['400','700']),('fuzzy-bubbles','Fuzzy Bubbles',['400','700']),('itim','Itim',['400','700']),('sriracha','Sriracha',['400','700']),('gaegu','Gaegu',['400','700']),('patrick-hand','Patrick Hand',['400','700']),('chilanka','Chilanka',['400','700']),('mynerve','Mynerve',['400','700']),('inter','Inter',['400','500','600','700']),('dela-gothic-one','Dela Gothic One',['400']),('ibm-plex-sans','IBM Plex Sans',['400','500','600','700']),('ibm-plex-sans-arabic','IBM Plex Sans Arabic',['400','500','600','700']),('ibm-plex-sans-jp','IBM Plex Sans JP',['400','600','700'])]:
        for w in ws:
            f=B+f'{d}/{w}.css'
            if os.path.exists(f): out+=re.sub(r'url\(\./files/([^)]+)\)',lambda m:f'url(http://localhost:8123/__f/{d}/{m[1]})',open(f).read())
    return out
def use(ctx):
    ctx.route('**/fonts.googleapis.com/**',lambda r:r.fulfill(body=css(),content_type='text/css'))
    def f(r):
        p=r.request.url.split('/__f/')[1]; d,n=p.split('/',1); q=B+f'{d}/files/{n}'
        r.fulfill(path=q,headers={'access-control-allow-origin':'*'}) if os.path.exists(q) else r.abort()
    ctx.route('**/__f/**',f)
