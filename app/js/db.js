// Everything is kept on this device in IndexedDB. If the browser refuses
// (private mode, for example) the app still works, but only until it closes.
const STORES = ['books', 'pages', 'words', 'models', 'sources', 'lists', 'titles', 'catalog', 'dictionaries'];
const memory = Object.fromEntries(STORES.map((s) => [s, new Map()]));
let handle = null;

export async function openDb() {
  try {
    handle = await new Promise((resolve, reject) => {
      const req = indexedDB.open('yallamanga', 5);
      req.onupgradeneeded = () => {
        STORES.filter((s) => !req.result.objectStoreNames.contains(s)).forEach((s) => {
          const store = req.result.createObjectStore(s, { keyPath: 'id' });
          if (s === 'pages') store.createIndex('book', 'book');
        });
      };
      req.onsuccess = () => {
        // Lets a newer copy of the app, open in another tab, update the storage.
        req.result.onversionchange = () => req.result.close();
        resolve(req.result);
      };
      req.onblocked = () => reject(new Error('The app is open somewhere else'));
      req.onerror = () => reject(req.error);
    });
  } catch {
    handle = null;
  }
  return handle !== null;
}

function run(store, mode, work) {
  return new Promise((resolve, reject) => {
    const tx = handle.transaction(store, mode);
    const req = work(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = tx.onabort = () => reject(tx.error || new Error('Storage failed'));
  });
}

// iPhones can save a Blob and later hand back one that cannot be read, so
// pictures are stored as plain bytes and turned back into Blobs on the way out.
async function pack(value) {
  const out = { ...value };
  for (const [key, field] of Object.entries(value)) {
    if (field instanceof Blob) out[key] = { bytes: await field.arrayBuffer(), mime: field.type };
  }
  return out;
}

function unpack(value) {
  for (const [key, field] of Object.entries(value || {})) {
    if (field?.bytes instanceof ArrayBuffer && 'mime' in field) value[key] = new Blob([field.bytes], { type: field.mime });
  }
  return value;
}

// Anything the browser will not save stays usable in memory until the app closes.
export let storageFailed = false;

export async function put(store, value) {
  if (handle) {
    try {
      const packed = await pack(value);
      await run(store, 'readwrite', (s) => s.put(packed));
      memory[store].delete(value.id);
      return;
    } catch (error) {
      console.warn('Could not save', store, error);
      storageFailed = true;
    }
  }
  memory[store].set(value.id, value);
}

/** Many small records in one go, which is far quicker than one by one. */
export async function putMany(store, values) {
  if (handle) {
    try {
      await run(store, 'readwrite', (s) => { for (const v of values) s.put(v); });
      for (const v of values) memory[store].delete(v.id);
      return;
    } catch (error) { console.warn('Could not save', store, error); storageFailed = true; }
  }
  for (const v of values) memory[store].set(v.id, v);
}

export async function get(store, id) {
  if (memory[store].has(id)) return memory[store].get(id);
  return handle ? unpack(await run(store, 'readonly', (s) => s.get(id))) : undefined;
}

export async function all(store) {
  const saved = handle ? (await run(store, 'readonly', (s) => s.getAll())).map(unpack) : [];
  return [...saved.filter((v) => !memory[store].has(v.id)), ...memory[store].values()];
}

export async function remove(store, id) {
  memory[store].delete(id);
  if (handle) await run(store, 'readwrite', (s) => s.delete(id));
}

export async function removeBook(book) {
  for (let i = 0; i < book.pages; i++) await remove('pages', `${book.id}:${i}`);
  await remove('books', book.id);
}
