"""A small server for check.sh to talk to."""
import http.server,json,sys,threading
class H(http.server.BaseHTTPRequestHandler):
    def log_message(s,*a): pass
    def out(s,code,body=b'',**h):
        s.send_response(code); [s.send_header(k.replace('_','-'),v) for k,v in h.items()]; s.send_header('Content-Length',str(len(body))); s.end_headers(); s.wfile.write(body)
    def do_GET(s):
        p,_,q=s.path.partition('?'); given=s.rfile.read(int(s.headers.get('Content-Length') or 0)).decode()
        if p=='/echo': s.out(200,json.dumps({'headers':dict(s.headers),'body':given}).encode(),Content_Type='application/json')
        elif p=='/page': s.out(200,b'<script>1</script>',Content_Type='text/html; charset=utf-8')
        elif p=='/to': s.out(302,Location=q)
        elif p=='/loop': s.out(302,Location='/loop')
        elif p=='/big': s.out(200,b'x'*21_000_000)
        else: s.out(404)
    do_POST=do_PUT=do_GET
for port in sys.argv[1:-1]: threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1',int(port)),H).serve_forever,daemon=True).start()
http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[-1])),H).serve_forever()
