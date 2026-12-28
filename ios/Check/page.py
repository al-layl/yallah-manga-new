"""Runs the app's self-test (Tests/check.js) in a browser, against serve.py.  python3 page.py [port]"""
import json,os,sys
from playwright.sync_api import sync_playwright
port=sys.argv[1] if len(sys.argv)>1 else '8130'; code=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../Tests/check.js'),encoding='utf8').read()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']); g=b.new_page(viewport={'width':390,'height':844}); g.goto(f'http://localhost:{port}/')
    r=json.loads(g.evaluate('async()=>{'+code+'}')); b.close()
print(json.dumps(r,ensure_ascii=False)); print('all good' if not r['bad'] else 'NOT good'); sys.exit(bool(r['bad']))
