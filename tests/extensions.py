"""Offline integration check with original, synthetic catalog and source code."""
import hashlib
import http.server
import json
import pathlib
import os
import shutil
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1] / 'app'
BUNDLE = """
var SourceBundle = {
  fetchPopular: function () {
    var doc = host.html.parse(host.http.get(host.baseUrl + '/catalog'));
    return doc.select('.entry').map(function (a) {
      return {url: a.attr('href'), title: a.text(), thumbnailUrl: '/cover.png'};
    });
  },
  fetchSearch: function (q) { return this.fetchPopular().filter(function (r) { return r.title.includes(q); }); },
  getChapterList: function (url) {
    return host.http.getJSON(host.baseUrl + url);
  },
  getPageList: function (url) {
    return host.http.getJSON(host.baseUrl + url);
  }
};
"""
SHA = hashlib.sha256(BUNDLE.encode()).hexdigest()
ROW = {'id': 'fixture', 'name': 'Fixture Comics', 'runtime': 'javascript', 'version': 1,
       'baseUrl': 'https://catalog.example.com', 'jsUrl': 'https://bundles.example.com/source.js',
       'lang': 'en', 'sha256': SHA, 'supportsSearch': True}
MANIFEST = {'name': 'Fixture Repository', 'sources': [ROW]}
IMG = (ROOT / 'img' / 'icon-180.png').read_bytes()
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def log_message(self, *args): pass

def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            bundled = pathlib.Path(p.chromium.executable_path)
            executable = os.environ.get('CHROMIUM_PATH') or (None if bundled.exists() else shutil.which('chromium') or shutil.which('google-chrome'))
            browser = p.chromium.launch(executable_path=executable, args=['--no-sandbox'])
            context = browser.new_context(viewport={'width': 430, 'height': 850})
            page = context.new_page()
            page.on('pageerror', lambda e: print('PAGE ERROR:', e))
            page.on('console', lambda m: print(m.type, m.text) if m.type == 'error' else None)
            requests = []
            def route(rt):
                url = rt.request.url
                path = __import__('urllib.parse', fromlist=['urlparse']).urlparse(url).path
                requests.append(url)
                hdr = {'access-control-allow-origin': '*'}
                if '/community.json' in path: body, ct = json.dumps(MANIFEST), 'application/json'
                elif '/source.js' in path: body, ct = BUNDLE, 'text/javascript'
                elif '/catalog' in path: body, ct = '<a class="entry" href="/manga/1">Original Test Comic</a>', 'text/html'
                elif '/manga/1' in path: body, ct = json.dumps([{'name':'Chapter 1','url':'/chapter/1','chapterNumber':1}]), 'application/json'
                elif '/chapter/1' in path: body, ct = json.dumps([{'url':'/page.png'}]), 'application/json'
                elif '.png' in path: body, ct = IMG, 'image/png'
                else: return rt.abort()
                rt.fulfill(status=200, headers=hdr, body=body, content_type=ct)
            context.route('https://*.example.com/**', route)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_selector('[data-tab=you]')
            result = page.evaluate("""async () => {
              const s = await import('/js/sources.js');
              const db = await import('/js/db.js'); await db.openDb(); await s.loadSources();
              const manifest = await s.addLink('https://bundles.example.com/community.json', '');
              const entry = manifest.sources[0];
              const stored = await s.addSource(entry);
              const adapter = s.open(stored.source);
              const titles = await adapter.titles('Original');
              const chapters = await adapter.chapters(titles[0]);
              const pages = await adapter.pages(chapters[0]);
              const image = await pages[0]();
              await s.loadSources();
              const saved = s.connected().some(x => x.id === stored.source.id);
              await s.disconnect(stored.source);
              const invalid = s.readSources({sources:[{format:'opds',name:'Catalog',url:'https://example.com/feed'}]}, 'https://example.com');
              return {name:manifest.name, titles:titles.map(t=>t.title), chapter:chapters[0].title,
                mime:image.type, bytes:image.size, saved, removed:!s.connected().length, legacy:invalid[0].kind};
            }""")
            print(result)
            assert result['titles'] == ['Original Test Comic'] and result['chapter'] == 'Chapter 1'
            assert result['mime'] == 'image/png' and result['bytes'] > 0
            assert result['saved'] and result['removed'] and result['legacy'] == 'opds'
            print('PASS: manifest parsing, sandboxed browse/search/chapter/image, persistence, removal, legacy catalog')
            browser.close()
    finally:
        server.shutdown()

if __name__ == '__main__': main()
