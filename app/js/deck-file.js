// Makes an Anki deck file (.apkg): a zip with a small SQLite database and the pictures.
// Importing it again updates the same notes, because each word keeps its own id.
import { design, templatesOf, cssOf } from './cards.js';
import { MODEL as NOTE_TYPE, ankiFields, pictureName, settings, deckFor, tagsFor } from './anki.js';
import { el } from './ui.js';

let engine = null;
const sql = () => (engine ||= new Promise((resolve, reject) => {
  document.head.append(el('script', { src: 'vendor/sql-wasm-browser.js', onload: resolve, onerror: () => { engine = null; reject(new Error('The deck maker did not load')); } }));
}).then(() => window.initSqlJs({ locateFile: (name) => new URL(`vendor/${name}`, document.baseURI).href })));

const SCHEMA = `CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null);
CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null);
CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null);
CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null);
CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null);
CREATE INDEX ix_notes_usn on notes (usn); CREATE INDEX ix_cards_usn on cards (usn); CREATE INDEX ix_revlog_usn on revlog (usn); CREATE INDEX ix_cards_nid on cards (nid); CREATE INDEX ix_cards_sched on cards (did, queue, due); CREATE INDEX ix_revlog_cid on revlog (cid); CREATE INDEX ix_notes_csum on notes (csum);`;

// Browsers keep crypto.subtle for https pages, so the PC starter needs its own SHA-1. Anki uses it to spot duplicates.
function sha1(bytes) {
  const words = new Uint32Array((((bytes.length + 8) >> 6) + 1) * 16);
  bytes.forEach((b, i) => { words[i >> 2] |= b << (24 - (i % 4) * 8); });
  words[bytes.length >> 2] |= 0x80 << (24 - (bytes.length % 4) * 8);
  words[words.length - 1] = bytes.length * 8;
  const turn = (n, by) => (n << by) | (n >>> (32 - by));
  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  for (let at = 0; at < words.length; at += 16) {
    const w = [...words.subarray(at, at + 16)];
    let [a, b, c, d, e] = h;
    for (let i = 0; i < 80; i++) {
      if (i > 15) w[i] = turn(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
      const [f, k] = i < 20 ? [(b & c) | (~b & d), 0x5a827999] : i < 40 ? [b ^ c ^ d, 0x6ed9eba1] : i < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6];
      [a, b, c, d, e] = [(turn(a, 5) + f + e + k + w[i]) | 0, a, turn(b, 30), c, d];
    }
    [a, b, c, d, e].forEach((n, i) => { h[i] = (h[i] + n) | 0; });
  }
  return h[0] >>> 0;
}
async function checksum(text) {
  if (!crypto.subtle) return sha1(new TextEncoder().encode(text));
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text)));
  return new DataView(bytes.buffer).getUint32(0);
}

export async function makeDeck(words) {
  const { Database } = await sql();
  const db = new Database();
  const now = Date.now();
  const seconds = Math.floor(now / 1000);
  const MODEL = 1766800000001;
  const numberOf = (name) => 1766800000000 + [...name].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 1e9, 0);
  const decks = [...new Set([settings().deck, ...words.map((w) => deckFor(w))])];
  const DECK = numberOf(decks[0]);
  const { front, back } = templatesOf(design());
  const names = Object.keys(ankiFields({ id: '', word: '', sentence: '' }));
  const model = {
    id: MODEL, name: NOTE_TYPE, type: 0, mod: seconds, usn: -1, sortf: 0, did: DECK, tags: [], vers: [], latexPre: '', latexPost: '', latexsvg: false, req: [[0, 'any', [0]]], css: cssOf('.card'),
    flds: names.map((name, ord) => ({ name, ord, sticky: false, rtl: false, font: 'Arial', size: 20, media: [] })),
    tmpls: [{ name: 'Card 1', ord: 0, qfmt: front, afmt: back, did: null, bqfmt: '', bafmt: '' }],
  };
  const deck = (id, name) => ({ id, name, mod: seconds, usn: -1, desc: '', dyn: 0, conf: 1, collapsed: false, browserCollapsed: false, extendNew: 0, extendRev: 0, newToday: [0, 0], revToday: [0, 0], lrnToday: [0, 0], timeToday: [0, 0] });
  const options = { 1: { id: 1, name: 'Default', mod: 0, usn: 0, maxTaken: 60, autoplay: true, timer: 0, replayq: true, dyn: false, new: { bury: false, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 0], order: 1, perDay: 20 }, rev: { bury: false, ease4: 1.3, ivlFct: 1, maxIvl: 36500, perDay: 200, hardFactor: 1.2 }, lapse: { delays: [10], leechAction: 1, leechFails: 8, minInt: 1, mult: 0 } } };
  const conf = { nextPos: 1, estTimes: true, activeDecks: [1], sortType: 'noteFld', timeLim: 0, sortBackwards: false, addToCur: true, curDeck: 1, newBury: true, newSpread: 0, dueCounts: true, curModel: String(MODEL), collapseTime: 1200 };
  db.run(SCHEMA);
  db.run('INSERT INTO col VALUES (1,?,?,?,11,0,0,0,?,?,?,?,?)', [seconds, now, now, JSON.stringify(conf), JSON.stringify({ [MODEL]: model }), JSON.stringify({ 1: deck(1, 'Default'), ...Object.fromEntries(decks.map((name) => [numberOf(name), deck(numberOf(name), name)])) }), JSON.stringify(options), '{}']);

  const zip = new JSZip();
  const media = {};
  const used = new Set();
  for (const [i, w] of [...words].reverse().entries()) {
    let id = w.added;
    while (used.has(id)) id++;
    used.add(id);
    db.run('INSERT INTO notes VALUES (?,?,?,?,-1,?,?,?,?,0,?)', [id, `yalla-${w.id}`, MODEL, seconds, ` ${tagsFor(w).join(' ')} `, Object.values(ankiFields(w)).join('\x1f'), w.word, await checksum(w.word), '']);
    db.run('INSERT INTO cards VALUES (?,?,?,0,?,-1,0,0,?,0,0,0,0,0,0,0,0,?)', [id, id, numberOf(deckFor(w)), seconds, i + 1, '']);
    if (w.image) {
      const n = Object.keys(media).length;
      media[n] = pictureName(w);
      zip.file(String(n), await w.image.arrayBuffer());
    }
  }
  zip.file('collection.anki2', db.export());
  db.close();
  zip.file('media', JSON.stringify(media));
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
