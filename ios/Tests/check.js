// Runs inside the app, on a simulator or a phone, and tries what the app leans on. Gives { bad: [...], ms: {...} }.
const bad = [];
const ms = {};
const same = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push(`${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`); };
const timed = async (name, job) => { const t = performance.now(); try { return await job(); } catch (error) { bad.push(`${name}: ${error?.message || error}`); return null; } finally { ms[name] = Math.round(performance.now() - t); } };

same(new URL('js/app.js', document.baseURI).origin, location.origin, 'one origin');
same(isSecureContext, true, 'secure');
same(!!crypto.subtle, true, 'crypto');
const page = document.documentElement.dataset;
same([page.native, page.relay, page.publicRelay], ['ios', '/relay', '/public-relay'], 'marked as the app');
await timed('library', async () => { if (!document.querySelector('.book')) await new Promise((r, j) => { const t0 = Date.now(); const t = setInterval(() => { if (document.querySelector('.book')) { clearInterval(t); r(); } else if (Date.now() - t0 > 20000) { clearInterval(t); j(new Error('nothing on Home')); } }, 100); }); });
await timed('keeps things', async () => {
  const db = await new Promise((r, j) => { const ask = indexedDB.open('check', 1); ask.onupgradeneeded = () => ask.result.createObjectStore('a'); ask.onsuccess = () => r(ask.result); ask.onerror = () => j(ask.error); });
  await new Promise((r, j) => { const go = db.transaction('a', 'readwrite'); go.objectStore('a').put(new Blob(['x']), 1); go.oncomplete = r; go.onerror = () => j(go.error); });
  db.close();
});

const { askApp } = await import(new URL('js/native.js', document.baseURI).href);
await timed('bytes reach the app', async () => {
  // One strip of white paper, 64 wide: a wrong length would come back as an error.
  const strip = new Uint8Array(8 + 64 * 48 * 4).fill(255);
  new DataView(strip.buffer).setUint32(0, 1, true); new DataView(strip.buffer).setUint32(4, 64, true);
  same((await askApp('read', strip)).byteLength > 8, true, 'the engine answers');
});
await timed('the large model', async () => {
  const { lookAt } = await import(new URL('js/brain.js', document.baseURI).href);
  const now = await lookAt(true);
  same(now?.models?.map((m) => [m.name, m.have, m.getting]), [['best', false, false], ['light', false, false]], 'says what is there');
  same(now.used > 2e7 && now.used < 3e9, true, `knows what the app takes: ${now.used}`);
  const none = await fetch('/native/think', { method: 'POST', headers: { 'X-Yalla': page.key }, body: JSON.stringify({ model: 'light', prompt: 'x', shape: '', most: 1 }) });
  same(none.headers.get('X-Yalla-Problem'), 'no model', 'and that it cannot be asked yet');
});
await timed('no key, no answer', async () => same((await fetch('/native/read', { method: 'POST', body: new Uint8Array(1) })).status, 403, 'closed without the key'));
await timed('addresses', async () => {
  const { relay } = await import(new URL('js/relay.js', document.baseURI).href);
  const via = (to, door = relay()) => fetch(`${door}?url=${encodeURIComponent(to)}`, { headers: { 'X-Yalla': page.key } });
  same((await via('file:///etc/passwd')).headers.get('X-Yalla-Problem'), 'address', 'only web addresses');
  same((await via('https://127.0.0.1/', '/public-relay')).headers.get('X-Yalla-Problem'), 'address', 'extensions stay out');
});

const read = await timed('first page read', async () => {
  const lines = await import(new URL('js/line-reader.js', document.baseURI).href);
  await timed('reader starts', () => lines.prepare());
  const paper = Object.assign(document.createElement('canvas'), { width: 900, height: 1300 });
  const pen = paper.getContext('2d');
  pen.fillStyle = '#ccc'; pen.fillRect(0, 0, 900, 1300);
  for (const [y, line] of [[250, ['WHERE ARE', 'YOU GOING?']], [900, ['I AM', 'GOING HOME!']]]) {
    pen.fillStyle = '#fff'; pen.beginPath(); pen.ellipse(450, y, 330, 170, 0, 0, 7); pen.fill();
    pen.fillStyle = '#000'; pen.font = '700 58px sans-serif'; pen.textAlign = 'center';
    line.forEach((words, i) => pen.fillText(words, 450, y - 10 + i * 70));
  }
  const picture = await createImageBitmap(paper);
  return (await lines.readLines(picture, true, 'Check', new Map())).map((b) => b.text);
});
same((read || []).length, 2, 'finds both bubbles');
same(/going/i.test((read || []).join(' ')), true, 'reads them');
const { appEngine } = await import(new URL('js/native.js', document.baseURI).href);
same(!!appEngine(), true, 'reads with its own engine');
const translate = await import(new URL('js/translate.js', document.baseURI).href);
const say = async (from, to, lines) => { const way = translate.route(from, to); await translate.prepare(way, () => {}); return (await translate.translateBubbles(way, lines, to)).map((x) => (typeof x === 'string' ? x : x.text)); };
const spoken = await timed('spoken Arabic', () => say('en', 'ar-PS', ['WHERE ARE YOU GOING?', 'I AM GOING HOME.']));
same((spoken || []).every((s) => /[\u0600-\u06ff]/.test(s)), true, 'spoken Arabic');
same(!!appEngine(), true, 'speaks with its own engine');
const spanish = await timed('Spanish', () => say('en', 'es', ['WHERE ARE YOU GOING?']));
same(/[¿a-z]/i.test(spanish?.[0] || ''), true, 'Spanish');
return JSON.stringify({ bad, ms, read, spoken, spanish });
