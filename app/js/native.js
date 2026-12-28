// Inside the iPhone app a part of it that is not a web page does the heavy work: finding and reading
// lettering, and spoken Arabic. It answers at /native/ on the app's own address. Elsewhere none of this is used.
const page = globalThis.document?.documentElement.dataset || {};
export const isNative = () => !!page.native;
const nativeKey = () => page.key || '';
let broken = false;
/** What a worker needs to reach the app's own engine. Empty where there is none, or where it has let us down. */
export const appEngine = () => (isNative() && !broken ? nativeKey() : '');
export const engineFailed = (error) => { console.warn('The app’s own engine failed, so the web one takes over', error); broken = true; };

/** Asks the app. `body` is bytes, and so is the answer. */
export async function askApp(what, body = null, key = nativeKey()) {
  const res = await fetch(new URL(`/native/${what}`, globalThis.location.href), { method: 'POST', headers: { 'X-Yalla': key, 'Content-Type': 'application/octet-stream' }, body: body || new Uint8Array(1) });
  if (!res.ok) throw new Error(`The app could not do that (${what}: ${res.headers.get('X-Yalla-Problem') || res.status})`);
  return res.arrayBuffer();
}

/** Puts numbers and bytes behind each other for the way there. */
export function packed(items) {
  const size = items.reduce((n, it) => n + (typeof it === 'number' ? 4 : it.byteLength), 0);
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  let at = 0;
  for (const it of items) {
    if (typeof it === 'number') { view.setUint32(at, it, true); at += 4; } else { out.set(new Uint8Array(it.buffer || it, it.byteOffset || 0, it.byteLength), at); at += it.byteLength; }
  }
  return out;
}
/** And takes them apart on the way back. */
export function unpacker(buffer) {
  const view = new DataView(buffer);
  let at = 0;
  return {
    whole: () => { const v = view.getUint32(at, true); at += 4; return v; },
    part: () => { const v = view.getFloat32(at, true); at += 4; return v; },
    floats: (n) => { const v = new Float32Array(buffer.slice(at, at + n * 4)); at += n * 4; return v; },
    wholes: (n) => { const v = new Int32Array(buffer.slice(at, at + n * 4)); at += n * 4; return v; },
  };
}

/* Small things that a page cannot do by itself inside an app. */
const tell = (what) => { if (isNative()) askApp(what).catch(console.warn); };
export const keepAwake = (on) => tell(`awake?on=${on ? 1 : 0}`);
const textOf = (bytes) => new TextDecoder().decode(bytes);
/** Opens the share list. Gives '' when it was closed, 'anki' when Anki took the file, 'else' for anywhere else. */
export const shareFile = async (name, blob, to = '') => textOf(await askApp(`share?name=${encodeURIComponent(name)}&to=${to}`, new Uint8Array(await blob.arrayBuffer())));
/** Whether the Anki app is on this phone. Only the app can tell; a web page never knows. */
export const hasAnki = async () => isNative() && textOf(await askApp('has?app=anki').catch(() => new ArrayBuffer(0))) === '1';
if (isNative()) {
  // The clock and battery at the top need to be light over a dark look.
  const look = () => tell(`look?dark=${page.look === 'dark' ? 1 : 0}`);
  new MutationObserver(look).observe(document.documentElement, { attributes: true, attributeFilter: ['data-look'] });
  look();
}
