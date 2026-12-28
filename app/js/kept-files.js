// The large files the page reader runs on. They are kept on this device after the first time, because
// neither the PC starter nor every phone browser keeps them by itself.
import { get, put } from './db.js';

const VERSION = 1; // raise when one of these files changes
const files = {
  engine: { path: 'vendor/ort-wasm-simd-threaded.wasm', size: 14848852 },
  find: { path: 'models/reading/find.bin', size: 934370 },
  read: { path: 'models/reading/latin.bin', size: 6105048 },
};
const url = (path) => new URL(path, document.baseURI).href;
const going = new Map(); // one download for everyone who asks

async function fetchFile(name, onBytes) {
  const { path, size } = files[name];
  const res = await fetch(url(path));
  if (!res.ok) throw new Error('The text reader did not load');
  if (!res.body?.getReader) { const whole = await res.arrayBuffer(); onBytes(whole.byteLength); return whole; }
  const parts = [];
  for (const reader = res.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); onBytes(value.byteLength); }
  const bytes = await new Blob(parts).arrayBuffer();
  if (bytes.byteLength !== size) throw new Error('The text reader arrived incomplete');
  return bytes;
}
function keptFile(name, onBytes) {
  if (!going.has(name)) going.set(name, (async () => {
    const id = `file:${name}:${VERSION}`;
    const saved = await get('catalog', id).catch(() => null);
    if (saved?.bytes?.byteLength === files[name].size) return saved.bytes;
    const bytes = await fetchFile(name, onBytes);
    // Saved before it is handed on, because handing it to a worker empties it here.
    await put('catalog', { id, at: Date.now(), bytes }).catch(() => {});
    return bytes;
  })().finally(() => going.delete(name)));
  return going.get(name);
}
/** `onProgress(mb, total)` runs only while something is downloading. */
export async function keptFiles(names, onProgress = () => {}) {
  const total = Math.round(names.reduce((n, name) => n + files[name].size, 0) / 1e6);
  let got = 0;
  const found = await Promise.all(names.map((name) => keptFile(name, (n) => { got += n; onProgress(Math.min(total, Math.round(got / 1e6)), total); })));
  return Object.fromEntries(names.map((name, i) => [name, found[i]]));
}

let compiled = null;
/** The engine, built once for every worker. Building it takes far more memory than running it, which phones notice. */
export function engineFor(onProgress) {
  compiled ||= keptFiles(['engine'], onProgress).then(({ engine }) => WebAssembly.compile(engine));
  compiled.catch(() => { compiled = null; });
  return compiled;
}
/** Phones and tablets, where a page may use far less memory than on a computer. iPads call themselves Macs. */
export const isPhone = () => /iPhone|iPad|iPod|Android/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
