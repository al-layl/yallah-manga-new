// Compatibility with user-selected JavaScript source manifests. A bundle is
// verified and run in a worker owned by an opaque-origin sandbox, not in the
// app. Its only network capability is a broker for unauthenticated HTTPS requests
// to the selected source's declared origin. Never give it the library relay or keys.
import { publicReach } from "./relay.js";
import { sha256 } from "./checksum.js";
import { pictureType } from "./image-type.js";
const fail = (message) => Object.assign(new Error(message), { plain: true });

function publicUrl(value, base) {
  if (typeof value !== 'string' || !value.trim()) throw fail('The source sent an invalid address.');
  const u = new URL(value, base);
  u.hash = '';
  if (u.protocol !== 'https:' || u.username || u.password || u.port ||
      !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(u.hostname) ||
      /^\d+(?:\.\d+){3}$/.test(u.hostname) ||
      /\.(local|localhost|internal|lan|home|test|invalid)$/i.test(u.hostname)) {
    throw fail('Extensions must use public HTTPS addresses.');
  }
  return u;
}

export function extensionEntry(s, base, lang = '') {
  if (s?.runtime !== 'javascript' || typeof s.id !== 'string' ||
      typeof s.name !== 'string' || !s.name.trim() || !/^[a-f0-9]{64}$/i.test(s.sha256 || '')) return null;
  try {
    const url = publicUrl(s.baseUrl, base).href.replace(/\/$/, '');
    const jsUrl = publicUrl(s.jsUrl, base).href;
    return { kind: 'extension', url, jsUrl, sha256: s.sha256.toLowerCase(), extensionId: s.id.slice(0, 120),
      version: String(s.version ?? ''), key: '', name: s.name.slice(0, 60),
      lang: lang || (s.lang === 'multi' ? '' : String(s.lang || '').slice(0, 12)),
      options: Object.fromEntries(Object.entries(s.options || {}).filter(([k, v]) => typeof v === 'string' && k.length < 80 && v.length < 500)),
      rateLimitMs: Math.min(10000, Math.max(500, Number(s.rateLimitMs) || 500)),
      supportsSearch: s.supportsSearch !== false, isNsfw: s.isNsfw === true,
      about: 'Community extension · ' + new URL(url).host + (s.isNsfw ? ' · mature content' : ''),
      license: '' };
  } catch { return null; }
}

async function download(url, max, signal, options = {}) {
  if (new URL(url).origin === location.origin) throw fail('An extension cannot access the app itself.');
  let response;
  try {
    response = await publicReach(url, { ...options, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      signal: signal || AbortSignal.timeout(30000) });
  } catch { throw fail('The source could not be reached. If its server blocks browser access (CORS), use the updated PC starter.'); }
  if (response.headers.get('X-Yalla-Problem')) throw fail(`${document.documentElement.dataset.native ? 'The app' : 'The PC starter'} could not reach this public HTTPS source.`);
  if (Number(response.headers.get('Content-Length')) > max) throw fail('The source response is too large.');
  const reader = response.body?.getReader();
  if (!reader) throw fail('The source returned no data.');
  const chunks = [];
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      if (n > max) throw fail('The source response is too large.');
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  return { response, blob: new Blob(chunks, { type: response.headers.get('X-Yalla-Type') || response.headers.get('Content-Type') || '' }) };
}

// These two functions are serialized into an opaque iframe/worker. Keep them
// self-contained; do not close over application state.
export function workerMain() {
  const send = self.postMessage.bind(self);
  // Kept between turns, so each turn only has to send what is new.
  let cache = {};
  let job = null;
  let make = null;
  self.onmessage = ({ data }) => {
    if (data.bundle !== undefined) { job = data; cache = Object.create(null); make = null; }
    for (const [key, item] of data.items || []) cache[key] = item;
    const { bundle, config, method, args } = job;
    let missing = null;
    function rpc(op, ...params) {
      const key = JSON.stringify([op, ...params]);
      if (Object.prototype.hasOwnProperty.call(cache, key)) {
        const item = cache[key];
        if (item.error) throw new Error(item.error);
        return item.value;
      }
      missing ||= { key, op, params };
      throw new Error('Waiting for source data');
    }
    let current = config.url + '/';
    const absolute = (href, base = current) => { try { return new URL(href, base).href; } catch { return ''; } };
    function http(url, method = 'GET', body = '', headers = {}) {
      const address = absolute(url, config.url + '/');
      const r = rpc('http', address, method, body, headers);
      current = address;
      return { ...r };
    }
    function checked(url, method, body, headers) {
      const r = http(url, method, body, headers);
      if (!r.ok) throw new Error(r.error || 'HTTP ' + r.status);
      return r.body;
    }
    function wrap(value) {
      if (!value) return null;
      const attr = (name) => value.attrs[String(name).toLowerCase()] || '';
      const select = (selector) => rpc('select', value.id, String(selector)).map(wrap);
      return { select, selectFirst: (selector) => select(selector)[0] || null, attr,
        absAttr: (name) => attr(name) ? absolute(attr(name), current) : '',
        hasAttr: (name) => Object.prototype.hasOwnProperty.call(value.attrs, name),
        text: () => value.text, ownText: () => value.ownText, html: () => value.html,
        outerHtml: () => value.outerHtml, data: () => value.text, tagName: () => value.tag,
        parent: () => wrap(rpc('parent', value.id)) };
    }
    const host = { baseUrl: config.url, options: config.options || {}, absoluteUrl: absolute,
      http: { get: (url, headers) => checked(url, 'GET', '', headers), tryGet: (url, headers) => http(url, 'GET', '', headers),
        getJSON: (url, headers) => JSON.parse(checked(url, 'GET', '', headers)),
        request: (method, url, body = '', headers = {}) => http(url, String(method).toUpperCase(), String(body), headers),
        postForm: (url, fields) => checked(url, 'POST', new URLSearchParams(fields).toString(), { 'Content-Type': 'application/x-www-form-urlencoded' }) },
      html: { parse: (html) => wrap(rpc('parse', String(html))) },
      regex: { first: (pattern, flags, value) => { const m = new RegExp(pattern, flags).exec(String(value)); return m?.[1] ?? m?.[0] ?? ''; },
        all: (pattern, flags, value) => [...String(value).matchAll(new RegExp(pattern, flags.includes('g') ? flags : flags + 'g'))].map((m) => Array.from(m)) },
      stripTags: (html) => rpc('text', String(html)), decodeEntities: (html) => rpc('text', String(html)) };
    try {
      make ||= new Function('host', bundle + '\n;return typeof SourceBundle === "object" ? SourceBundle : null;');
      const api = make(host);
      if (!api || typeof api[method] !== 'function') throw new Error('This extension does not implement ' + method + '.');
      const result = api[method](...args);
      if (missing) send({ type: 'need', ...missing });
      else if (!Array.isArray(result)) send({ type: 'error', message: 'The extension did not return a list.' });
      else send({ type: 'done', result });
    } catch (error) {
      if (missing) send({ type: 'need', ...missing });
      else send({ type: 'error', message: String(error.message || error).slice(0, 300) });
    }
  };
}

const weigh = ({ value, error }) => (error ? error.length : [value].flat().reduce((sum, v) => sum + (typeof v === 'string' ? v.length : (v?.html?.length || 0) * 2 + (v?.text?.length || 0) * 2 + (v?.body?.length || 0) + 100), 0));

function frameMain(workerCode) {
  addEventListener('message', (event) => {
    if (event.source !== parent || event.data !== 'start' || !event.ports[0]) return;
    const port = event.ports[0];
    const url = URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' }));
    let worker;
    try { worker = new Worker(url); }
    catch { port.postMessage({ type: 'error', message: 'This browser cannot isolate source extensions.' }); return; }
    URL.revokeObjectURL(url);
    worker.onmessage = (e) => port.postMessage(e.data);
    worker.onerror = () => port.postMessage({ type: 'error', message: 'The source extension could not run.' });
    port.onmessage = (e) => { if (e.data === 'stop') worker.terminate(); else worker.postMessage(e.data); };
  }, { once: true });
}

// A long series has over a thousand chapters, and each row is read in several steps.
const MOST_NODES = 60000, MOST_TURNS = 6000, MOST_DATA = 80_000_000;
const TOO_LONG = 'This list is too long for the app to open.';

async function runBundle(bundle, source, method, args) {
  const known = new Set(), nodes = [], groups = [];
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('aria-hidden', 'true');
  frame.srcdoc = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\' blob:; worker-src blob:; connect-src \'none\'; base-uri \'none\'; form-action \'none\'"><script>(' +
    frameMain.toString() + ')(' + JSON.stringify('(' + workerMain.toString() + ')()').replaceAll('<', '\\u003c') + ');<\/script>';
  const channel = new MessageChannel();
  const config = { url: source.url, options: source.options || {} };
  const controller = new AbortController();
  let requests = 0, turns = 0, last = 0, size = 0, done = false, busy = false;
  const origin = new URL(source.url).origin;
  function template(html) {
    if (typeof html !== 'string' || html.length > 4_000_000) throw fail('The source HTML is too large.');
    // A detached template is inert, including images and scripts.
    const t = document.createElement('template');
    t.innerHTML = html;
    return t.content;
  }
  function describe(node) {
    if (nodes.length > MOST_NODES) throw fail('This list is too long for the app to open.');
    const id = nodes.push(node) - 1;
    const text = (node.textContent || '').trim().replace(/\s+/g, ' ');
    return { id, attrs: Object.fromEntries(Array.from(node.attributes || [], (a) => [a.name, a.value])),
      text, ownText: [...node.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(),
      html: node.innerHTML || '', outerHtml: node.outerHTML || '', tag: node.tagName?.toLowerCase() || '' };
  }
  const selectIn = (node, selector) => Array.from(node.querySelectorAll(selector)).slice(0, 5000).map(describe);
  // What is read from one row of a list is nearly always read from the next one too.
  // Answering for all the rows at once turns thousands of steps into a handful.
  function wholeList(op, params, first) {
    const group = groups[params[0]];
    const found = [first];
    const items = [];
    if (group?.length > 1) for (const id of group) {
      const key = JSON.stringify([op, id, ...params.slice(1)]);
      if (id === params[0] || known.has(key)) continue;
      const value = op === 'select' ? selectIn(nodes[id], params[1]) : nodes[id].parentElement ? describe(nodes[id].parentElement) : null;
      found.push(value);
      items.push([key, { value }]);
    }
    const together = found.flat().filter(Boolean).map((n) => n.id);
    for (const id of together) groups[id] = together;
    return items;
  }
  async function broker(op, params) {
    if (op === 'http') {
      const address = publicUrl(params[0]);
      if (address.origin !== origin) throw fail('The extension tried to contact another server.');
      const method = params[1];
      const body = params[2];
      if (!['GET', 'POST'].includes(method) || typeof body !== 'string' || body.length > 100_000 || (method === 'GET' && body)) throw fail('Unsupported source request.');
      const headers = new Headers();
      for (const [name, value] of Object.entries(params[3] || {})) {
        const key = name.toLowerCase();
        if (typeof value === 'string' && value.length <= 500 && ['accept', 'content-type', 'x-requested-with'].includes(key)) headers.set(key, value);
      }
      if (++requests > 25) throw fail('That source needed too many pages to answer.');
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, last + source.rateLimitMs - Date.now())));
      if (controller.signal.aborted) throw fail('The extension timed out.');
      last = Date.now();
      try {
        const { response, blob } = await download(address.href, 4_000_000, controller.signal, { method, headers, ...(method === 'POST' && { body }) });
        return { ok: response.ok, status: response.status, body: await blob.text(), error: response.ok ? '' : 'HTTP ' + response.status };
      } catch (error) { return { ok: false, status: 0, body: '', error: error.message }; }
    }
    if (op === 'parse') return describe(template(params[0]));
    if (op === 'text') return template(params[0]).textContent || '';
    if (op === 'parent') { const node = nodes[params[0]]; return node?.parentElement ? describe(node.parentElement) : null; }
    if (op === 'select') {
      const node = nodes[params[0]];
      if (!node || typeof params[1] !== 'string' || params[1].length > 500) throw fail('The extension requested an invalid selector.');
      return selectIn(node, params[1]);
    }
    throw fail('Unsupported extension operation.');
  }
  return new Promise((resolve, reject) => {
    const finish = (error, value) => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      controller.abort();
      channel.port1.postMessage('stop');
      channel.port1.close();
      frame.remove();
      if (error) reject(error); else resolve(value);
    };
    const timeout = setTimeout(() => finish(fail('That source took too long to answer. Try again in a moment.')), 90000);
    const run = (more) => channel.port1.postMessage(more);
    channel.port1.onmessage = async ({ data }) => {
      if (done) return;
      if (!data || typeof data !== 'object' || busy) return finish(fail('Invalid extension response.'));
      if (data.type === 'error') return finish(fail(String(data.message || 'Source error').slice(0, 300)));
      if (data.type === 'done') {
        if (!Array.isArray(data.result) || data.result.length > 5000) return finish(fail('Invalid or oversized extension results.'));
        return finish(null, data.result);
      }
      if (data.type !== 'need' || typeof data.key !== 'string' || !Array.isArray(data.params)) return finish(fail('Invalid extension response.'));
      if (++turns > MOST_TURNS) return finish(fail(TOO_LONG));
      let key;
      try { key = JSON.stringify([data.op, ...data.params]); } catch { return finish(fail('Invalid extension request.')); }
      if (key.length > 4_100_000) return finish(fail('The extension request is too large.'));
      if (data.key !== key || known.has(key)) return finish(fail('The extension sent an invalid request.'));
      let items;
      busy = true;
      try {
        const value = await broker(data.op, data.params);
        items = [[key, { value }]];
        known.add(key);
        if (data.op === 'select' || data.op === 'parent') items.push(...wholeList(data.op, data.params, value));
      } catch (error) { items = [[key, { error: String(error.message || error).slice(0, 300) }]]; }
      if (done) return;
      for (const [name, item] of items) {
        known.add(name);
        size += name.length + weigh(item);
      }
      if (size > MOST_DATA) return finish(fail(TOO_LONG));
      busy = false;
      run({ items });
    };
    frame.onload = () => { if (!done) { frame.contentWindow.postMessage('start', '*', [channel.port2]); run({ bundle, config, method, args }); } };
    document.body.append(frame);
  });
}

export function extension(source) {
  let code;
  const bundle = async () => {
    const { response, blob } = await download(publicUrl(source.jsUrl).href, 1_000_000);
    if (!response.ok) throw fail('The extension bundle could not be downloaded.');
    const bytes = await blob.arrayBuffer();
    const hash = await sha256(bytes);
    if (hash !== source.sha256) throw fail('The extension checksum has changed. Re-import the repository to review the new version.');
    return new TextDecoder().decode(bytes);
  };
  const verify = () => (code ||= bundle().catch((e) => { code = null; throw e; }));
  let queued = Promise.resolve();
  const call = (method, ...args) => {
    const result = queued.then(async () => runBundle(await verify(), source, method, args));
    queued = result.catch(() => {});
    return result;
  };
  const asset = async (address) => {
    const { response, blob } = await download(publicUrl(address, source.url + '/').href, 20_000_000);
    const type = response.ok && await pictureType(blob);
    if (!type) throw fail('The source did not return a supported image.');
    return new Blob([blob], { type });
  };
  const rows = (value) => {
    if (!Array.isArray(value)) throw fail('The extension returned invalid results.');
    return value.slice(0, 5000);
  };
  return {
    verify,
    async titles(query, page = 1) {
      if (query && !source.supportsSearch) return [];
      return rows(await call(query ? 'fetchSearch' : 'fetchPopular', ...(query ? [query, page] : [page])))
        .filter((r) => typeof r?.url === 'string' && typeof r.title === 'string')
        .map((r) => ({ id: r.url, title: r.title, lang: source.lang, rtl: source.lang === 'ja',
          genres: Array.isArray(r.genres) ? r.genres.filter((g) => typeof g === 'string') : [],
          cover: typeof r.thumbnailUrl === 'string' && r.thumbnailUrl ? () => asset(r.thumbnailUrl) : null }));
    },
    async chapters(title) {
      return rows(await call('getChapterList', title.id)).filter((r) => typeof r?.url === 'string')
        .map((r) => ({ id: r.url, title: String(r.name || 'Chapter'), number: Number(r.chapterNumber) || undefined }));
    },
    async pages(chapter) {
      const list = rows(await call('getPageList', chapter.id));
      if (list.length && list.every((p) => typeof p?.text === 'string'))
        return { name: 'chapter.txt', file: async () => new Blob([list.map((p) => p.text).join('\n\n')], { type: 'text/plain' }) };
      const urls = list.map((p) => typeof p === 'string' ? p : p?.url);
      if (!urls.length || !urls.every((p) => typeof p === 'string' && p.trim())) throw fail('The source did not return a supported page list.');
      return urls.map((href) => () => asset(href));
    },
  };
}
