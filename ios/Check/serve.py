"""Stands in for the iPhone app on any computer: the same addresses, the same engine, in front of the same web files.
   python3 serve.py libyalla.so [port]"""
import ctypes,json,os,re,sys,http.server,socketserver,threading
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../app')); KEY='test-key'
L=ctypes.CDLL(os.path.abspath(sys.argv[1])); B=ctypes.POINTER(ctypes.c_uint8)
L.yalla_open.argtypes=[ctypes.c_char_p,ctypes.POINTER(ctypes.c_char_p),ctypes.c_int,ctypes.c_size_t]; L.yalla_problem.restype=ctypes.c_char_p; L.yalla_free.argtypes=[B]
for n in ('find','read','say'): f=getattr(L,'yalla_'+n); f.restype=B; f.argtypes=[ctypes.c_char_p,ctypes.c_size_t,ctypes.POINTER(ctypes.c_size_t)]
def files(name):
    if name in('find','read'): return [f'{ROOT}/models/reading/{dict(find="find",read="latin")[name]}.bin'],0
    m=json.load(open(f'{ROOT}/models/en-ar-dialects/manifest.json'))['files'][name]; return [f'{ROOT}/models/en-ar-dialects/{p["path"]}' for p in m['parts']],m['size']
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=ROOT,**k)
    def log_message(s,*a): pass
    def reply(s,code,body=b'',extra={}):
        s.send_response(code); s.send_header('Content-Length',str(len(body))); [s.send_header(*x) for x in extra.items()]; s.end_headers(); s.wfile.write(body)
    def do_GET(s):
        if s.path.split('?')[0] in('/','/index.html'):
            t=open(ROOT+'/index.html',encoding='utf8').read().replace('<html lang="en">',f'<html lang="en" data-native="ios" data-relay="/relay" data-public-relay="/public-relay" data-key="{KEY}">'); s.send_response(200); s.send_header('Content-Type','text/html; charset=utf-8'); s.end_headers(); s.wfile.write(t.encode()); return
        # The way out is tested by check.sh. Here every address is refused.
        if s.path.startswith(('/relay','/public-relay')): return s.reply(400,b'',{'X-Yalla-Problem':'address'})
        super().do_GET()
    def do_POST(s):
        body=s.rfile.read(int(s.headers.get('Content-Length',0)))
        if s.headers.get('X-Yalla')!=KEY: return s.reply(403)
        what=s.path.split('?')[0].removeprefix('/native/')
        for name in [what[5:]] if what.startswith('open/') else ['encoder','decoder'] if what=='say' else [what] if what in('find','read') else []:
            parts,size=files(name); a=(ctypes.c_char_p*len(parts))(*[p.encode() for p in parts]); ok=L.yalla_open(name.encode(),a,len(parts),size)==0
        if what.startswith('open/'): return s.reply(200 if ok else 500,b'',{} if ok else {'X-Yalla-Problem':L.yalla_problem().decode()})
        if what in('awake','look','share'): return s.reply(200)
        if what in('find','read','say'):
            n=ctypes.c_size_t(); p=getattr(L,'yalla_'+what)(body,len(body),ctypes.byref(n))
            if not p: return s.reply(500,b'',{'X-Yalla-Problem':L.yalla_problem().decode()})
            out=ctypes.string_at(p,n.value); L.yalla_free(p); return s.reply(200,out)
        s.reply(404)
class S(socketserver.ThreadingMixIn,http.server.HTTPServer): daemon_threads=True
S(('127.0.0.1',int(sys.argv[2]) if len(sys.argv)>2 else 8130),H).serve_forever()
