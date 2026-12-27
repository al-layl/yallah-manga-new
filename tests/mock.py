# stand-in servers shaped like Komga, Kavita, OPDS and a list
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import json,re
P=[open(f'/tmp/p{i}.png','rb').read() for i in range(3)]; CBZ=open('/tmp/t.cbz','rb').read(); LOG=[]
class H(BaseHTTPRequestHandler):
    def log_message(s,*a): pass
    def out(s,b,t='application/json',c=200):
        if not isinstance(b,bytes): b=(b if isinstance(b,str) else json.dumps(b)).encode()
        s.send_response(c); s.send_header('Content-Type',t); s.send_header('Content-Length',str(len(b))); s.send_header('Access-Control-Allow-Origin','*'); s.end_headers(); s.wfile.write(b)
    def do_OPTIONS(s): s.send_response(204); s.send_header('Access-Control-Allow-Origin','*'); s.send_header('Access-Control-Allow-Headers','*, x-api-key, content-type, authorization'); s.send_header('Access-Control-Allow-Methods','*'); s.end_headers()
    def do_POST(s): s.go(s.rfile.read(int(s.headers.get('Content-Length') or 0)))
    def do_GET(s): s.go(b'')
    def go(s,body):
        p=s.path
        if p.startswith('/komga/'):
            if s.headers.get('X-API-Key')!='good': return s.out({}, c=401)
            if '/series/list' in p:
                q=json.loads(body or '{}').get('fullTextSearch','').lower(); L=[{'id':f's{i}','name':n,'booksCount':2,'metadata':{'title':n,'language':'en','genres':['action','Sci-Fi'],'readingDirection':'LEFT_TO_RIGHT'}} for i,n in enumerate(['Storm Night','Blue Harbor','Paper Lions'])]
                return s.out({'content':[x for x in L if q in x['name'].lower()]})
            if p.endswith('/thumbnail'): return s.out(P[int(p.split('/')[-2][1])],'image/png')
            if re.search(r'/series/s\d/books',p): return s.out({'content':[{'id':'b1','name':'v1','metadata':{'title':'Volume 1'},'media':{'pagesCount':3}},{'id':'b2','name':'v2','metadata':{'title':'Volume 2'},'media':{'pagesCount':3}}]})
            m=re.search(r'/books/b\d/pages/(\d)',p)
            if m: return s.out(P[int(m[1])-1],'image/png')
            if p.endswith('/pages'): return s.out([{'number':i+1,'mediaType':'image/png'} for i in range(3)])
        if p.startswith('/kavita/'):
            if 'Plugin/authenticate' in p: return s.out({'token':'T'} if 'apiKey=good' in p else {}, c=200 if 'apiKey=good' in p else 401)
            if s.headers.get('Authorization')!='Bearer T': return s.out({},c=401)
            if 'all-v2' in p: return s.out([{'id':7,'name':'Kite Days'}])
            if 'series-cover' in p: return s.out(P[1],'image/png')
            if 'volumes' in p: return s.out([{'name':'1','chapters':[{'id':70,'pages':3,'range':'1','number':'1'}]}])
            if 'Reader/image' in p: return s.out(P[int(re.search(r'page=(\d)',p)[1])],'image/png')
        if p.startswith('/calibre'):
            import base64
            if s.headers.get('Authorization')!='Basic '+base64.b64encode('sam:pé'.encode()).decode(): return s.out({},c=401)
            if p=='/calibre/opds': return s.out('<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Lamp Book</title><id>e1</id><link rel="http://opds-spec.org/acquisition" type="application/x-mobipocket-ebook" href="/calibre/x.mobi"/><link rel="http://opds-spec.org/acquisition" type="application/epub+zip" href="/calibre/en.epub"/></entry></feed>','application/atom+xml')
            if p=='/calibre/en.epub': return s.out(open('/tmp/en.epub','rb').read(),'application/epub+zip')
        if p=='/opds': return s.out('<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Shelf A</title><id>a</id><link rel="subsection" type="application/atom+xml;profile=opds-catalog" href="/opds/a"/></entry></feed>','application/atom+xml')
        if p=='/opds/a': return s.out('<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Lantern 1</title><id>l1</id><link rel="http://opds-spec.org/image" type="image/png" href="/img"/><link rel="http://opds-spec.org/acquisition" type="application/vnd.comicbook+zip" href="/t.cbz"/></entry></feed>','application/atom+xml')
        if p=='/t.cbz': return s.out(CBZ,'application/zip')
        if p=='/img': return s.out(P[2],'image/png')
        if p=='/list.json': return s.out({'name':'Friend shelf','titles':[{'title':'List One','language':'en','direction':'ltr','level':1,'genres':['Comedy','Romance'],'cover':'/img','chapters':[{'title':'Ch 1','file':'t.cbz'},{'title':'Ch 2','pages':['/img','/img']}]}]})
        if p=='/scrapers.json': return s.out({'id':'x','sources':[{'name':'a','jsUrl':'b'}]})
        if p=='/page.html': return s.out('<html>hi</html>','text/html')
        s.out({},c=404)
ThreadingHTTPServer(('',8124),H).serve_forever()
