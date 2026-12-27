// Opens whatever a reader brings: comics (CBZ, images), and books (EPUB, PDF, plain text).
// The result is { pages: [() => Blob] } for pictures, or
// { chapters: [{ title, paragraphs: [{ text, head }] }], title, lang, cover } for text.
import { el } from './ui.js';

const PICTURE = /\.(jpe?g|png|webp|gif|avif)$/i;
const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' };
export const byName = new Intl.Collator('en', { numeric: true }).compare;
export const BOOK_FILE = /\.(epub|pdf|txt)$/i;

const problem = (message) => Object.assign(new Error(message), { plain: true });
const typeOf = (name) => TYPES[name.split('.').pop().toLowerCase()];

async function kindOf(file) {
  const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const text = String.fromCharCode(...head);
  if (text.startsWith('%PDF')) return 'pdf';
  if (text.startsWith('PK')) return text.includes('application/epub+zip') || /\.epub$/i.test(file.name) ? 'epub' : 'zip';
  if (text.startsWith('Rar!')) return 'rar';
  if (head[0] === 0x37 && head[1] === 0x7a) throw problem('7-Zip comics (CB7) can’t be opened. Save it as a CBZ first.');
  if (text.includes('BOOKMOBI') || text.slice(1, 4) === 'TPZ' || /\.(mobi|azw3?|kfx)$/i.test(file.name)) throw problem('Kindle files can’t be opened. If the book has no copy protection, save it as an EPUB first.');
  if (file.type.startsWith('image/') || PICTURE.test(file.name)) return 'image';
  return /\.txt$/i.test(file.name) || file.type === 'text/plain' ? 'txt' : 'other';
}

export async function openFiles(files) {
  const list = [...files].sort((a, b) => byName(a.name, b.name));
  const kinds = await Promise.all(list.map(kindOf));
  const book = kinds.findIndex((k) => ['epub', 'pdf', 'txt'].includes(k));
  if (book >= 0 && list.length > 1) throw problem('Add books one at a time.');
  if (book >= 0) return { epub: openEpub, pdf: openPdf, txt: openText }[kinds[0]](list[0]);
  const pages = [];
  for (const [i, file] of list.entries()) {
    if (kinds[i] === 'image') pages.push(async () => file);
    if (kinds[i] === 'rar') pages.push(...await openRarPages(file));
    if (kinds[i] === 'zip') {
      const zip = await JSZip.loadAsync(file);
      const inside = Object.values(zip.files).filter((f) => !f.dir && PICTURE.test(f.name) && !/(^|\/)(__MACOSX|\.)/.test(f.name)).sort((a, b) => byName(a.name, b.name));
      const pdf = !inside.length && Object.values(zip.files).find((f) => !f.dir && /\.pdf$/i.test(f.name) && !/(^|\/)(__MACOSX|\.)/.test(f.name));
      if (pdf && list.length === 1) return openPdf(await pdf.async('blob'));
      for (const f of inside) pages.push(async () => new Blob([await f.async('arraybuffer')], { type: typeOf(f.name) }));
    }
  }
  if (!pages.length) throw problem('No pages were found in there.');
  return { pages };
}

/* ---------- CBR ---------- */

const HIDDEN = /(^|[\\/])(__MACOSX|\.)/;
/** Pages come out of a RAR one at a time, when they are asked for. */
async function openRarPages(file) {
  const { openRar } = await import('../vendor/unrar/index.js');
  const data = await file.arrayBuffer();
  let names;
  try {
    names = [...(await openRar(data)).getFileList().fileHeaders].filter((h) => !h.flags.directory && PICTURE.test(h.name) && !HIDDEN.test(h.name)).map((h) => { if (h.flags.encrypted) throw problem('That comic is locked with a password.'); return h.name; });
  } catch (error) { throw error?.plain ? error : problem('That RAR file could not be opened. It may be damaged, locked or split in parts.'); }
  return names.sort(byName).map((name) => async () => {
    const [found] = [...(await openRar(data)).extract({ files: [name] }).files];
    if (!found?.extraction?.length) throw problem('A page in that comic is damaged.');
    return new Blob([found.extraction], { type: typeOf(name) });
  });
}

/* ---------- EPUB ---------- */

const BLOCKS = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,dt,dd,div,section,td,pre';
function paragraphsOf(doc) {
  doc.querySelectorAll('script,style,rt,rp,nav,sup a').forEach((n) => n.remove());
  doc.querySelectorAll('br').forEach((n) => n.replaceWith('\n'));
  const out = [];
  for (const node of doc.body?.querySelectorAll(BLOCKS) || []) {
    if (node.querySelector(BLOCKS)) continue; // the blocks inside it are read instead
    for (const line of node.textContent.split(/\n(?=\s*\S)/)) {
      const text = line.replace(/\s+/g, ' ').trim();
      if (text) out.push({ text, head: /^H\d$/.test(node.tagName) });
    }
  }
  if (!out.length && doc.body?.textContent.trim()) out.push({ text: doc.body.textContent.replace(/\s+/g, ' ').trim() });
  return out;
}

// EPUB pages are XML, where <title/> is complete. Read as HTML it would swallow the rest of the page.
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
const closeTags = (text) => text.replace(/<([a-z][\w:-]*)((?:\s[^<>]*?)?)\/>/gi, (all, tag, rest) => (VOID.test(tag) ? all : `<${tag}${rest}></${tag}>`));

async function openEpub(file) {
  const zip = await JSZip.loadAsync(file);
  const read = async (path) => zip.file(path)?.async('string');
  const xml = (text) => new DOMParser().parseFromString(text, 'application/xml');
  const locked = await read('META-INF/encryption.xml');
  if (locked && /xmlenc|adobe|apple|readium/i.test(locked) && [...xml(locked).getElementsByTagNameNS('*', 'CipherReference')].some((n) => !/\.(otf|ttf|woff2?)$/i.test(n.getAttribute('URI') || ''))) {
    throw problem('This book has copy protection, so it only opens in the app from the shop that sold it.');
  }
  const container = await read('META-INF/container.xml');
  const root = container && xml(container).getElementsByTagNameNS('*', 'rootfile')[0]?.getAttribute('full-path');
  const pack = root && await read(root);
  if (!pack) throw problem('This EPUB is damaged or incomplete.');
  const opf = xml(pack);
  const at = (href, from = root) => decodeURIComponent(new URL(href, `http://x/${from}`).pathname.slice(1));
  const items = new Map([...opf.getElementsByTagNameNS('*', 'item')].map((n) => [n.getAttribute('id'), { path: at(n.getAttribute('href')), type: n.getAttribute('media-type') || '', props: n.getAttribute('properties') || '' }]));
  const meta = (name) => opf.getElementsByTagNameNS('*', name)[0]?.textContent.trim() || '';

  const chapters = [];
  const pictures = [];
  for (const ref of opf.getElementsByTagNameNS('*', 'itemref')) {
    const item = items.get(ref.getAttribute('idref'));
    if (!item || ref.getAttribute('linear') === 'no' || /\bnav\b/.test(item.props)) continue;
    const doc = new DOMParser().parseFromString(closeTags((await read(item.path)) || ''), 'text/html');
    for (const img of doc.querySelectorAll('img,image')) {
      const href = img.getAttribute('src') || img.getAttribute('xlink:href') || img.getAttribute('href');
      if (href && !/^(data|https?):/.test(href)) pictures.push(at(href, item.path));
    }
    const paragraphs = paragraphsOf(doc);
    if (paragraphs.length) chapters.push({ title: paragraphs.find((p) => p.head)?.text || '', paragraphs });
  }
  const letters = chapters.reduce((n, c) => n + c.paragraphs.reduce((m, p) => m + p.text.length, 0), 0);
  const picture = (path) => async () => new Blob([await zip.file(path).async('arraybuffer')], { type: typeOf(path) || 'image/jpeg' });
  const lang = meta('language').slice(0, 2).toLowerCase();
  // Manga sold as an EPUB is one picture on each page, with next to no text.
  const shown = pictures.filter((p) => zip.file(p) && PICTURE.test(p));
  if (shown.length > 4 && letters < shown.length * 60) return { pages: shown.map(picture), title: meta('title'), lang };
  if (!letters) throw problem('No text or pages were found in this book.');
  const coverId = [...opf.getElementsByTagNameNS('*', 'meta')].find((n) => n.getAttribute('name') === 'cover')?.getAttribute('content');
  const front = [...items.values()].find((i) => /cover-image/.test(i.props)) || items.get(coverId);
  return { chapters, title: meta('title'), lang, cover: front && zip.file(front.path) && PICTURE.test(front.path) ? await picture(front.path)() : null };
}

/* ---------- Plain text ---------- */

async function openText(file) {
  const bytes = await file.arrayBuffer();
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch {
    // Older Japanese files. Everything else falls back to Western.
    try { text = new TextDecoder('shift_jis', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('windows-1252').decode(bytes); }
  }
  text = text.replace(/\r\n?/g, '\n').replace(/《[^》]*》|｜|［＃[^］]*］/g, ''); // the last three are Aozora Bunko's reading marks
  const spaced = /\n\s*\n/.test(text) && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(text.slice(0, 2000));
  const paragraphs = text.split(spaced ? /\n\s*\n/ : /\n/).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean).map((t) => ({ text: t, head: t.length < 60 && /^((chapter|part|book|capítulo|chapitre|kapitel)\b|第.{1,6}[章話回部])/i.test(t) }));
  if (!paragraphs.length) throw problem('That text file is empty.');
  return { chapters: [{ title: '', paragraphs }], title: '' };
}

/* ---------- PDF ---------- */

async function openPdf(file) {
  const pdfjs = await import('../vendor/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', document.baseURI).href;
  let pdf;
  try { pdf = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise; } catch (error) {
    throw problem(error?.name === 'PasswordException' ? 'This PDF is locked with a password.' : 'This PDF could not be opened.');
  }
  const info = await pdf.getMetadata().catch(() => null);
  const title = info?.info?.Title && !/untitled|\.(docx?|indd|qxd)/i.test(info.info.Title) ? info.info.Title : '';
  const sheets = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    sheets.push(linesOf(await page.getTextContent()));
    page.cleanup();
  }
  const letters = sheets.flat().reduce((sum, l) => sum + l.text.length, 0);
  // Scans and comics: hardly any text of their own, so they are read like manga.
  if (letters < pdf.numPages * 60) return { pages: Array.from({ length: pdf.numPages }, (_, i) => () => drawPdf(pdf, i + 1)), title };
  return { chapters: [{ title: '', paragraphs: flow(sheets) }], title, cover: await drawPdf(pdf, 1, 400) };
}

function linesOf({ items }) {
  const lines = [];
  for (const { str, transform, width, height, hasEOL } of items) {
    const y = transform[5];
    const size = Math.abs(transform[3]) || height;
    let line = lines.at(-1);
    if (!line || line.done || Math.abs(line.y - y) > size * 0.5) { line = { text: '', y, size, end: transform[4], start: transform[4] }; lines.push(line); }
    if (line.text && !/\s$/.test(line.text) && transform[4] - line.end > size * 0.18) line.text += ' ';
    line.text += str;
    line.end = Math.max(line.end, transform[4] + width);
    if (hasEOL) line.done = true;
  }
  return lines.map((l) => ({ ...l, text: l.text.replace(/\s+/g, ' ').trim() })).filter((l) => l.text && !/^[\divxlc]{1,5}$/i.test(l.text));
}

function flow(sheets) {
  const all = sheets.flat();
  const sizes = all.map((l) => l.size).sort((a, b) => a - b);
  const normal = sizes[Math.floor(sizes.length / 2)] || 10;
  const wide = Math.max(...all.map((l) => l.end - l.start));
  const out = [];
  let open = null;
  let before = null;
  for (const line of all) {
    const head = line.size > normal * 1.25 && line.text.length < 100;
    const gap = before ? before.y - line.y : 0;
    const ended = before && /[.!?。！？…:"”』」]$/.test(before.text) && before.end - before.start < wide * 0.82;
    if (!open || head !== open.head || gap > normal * 2 || ended) { open = { text: line.text, head }; out.push(open); }
    else if (/[a-zà-ÿ]-$/i.test(open.text)) open.text = open.text.slice(0, -1) + line.text;
    else open.text += /[\u3040-\u30ff\u4e00-\u9fff]$/.test(open.text) ? line.text : ` ${line.text}`;
    before = line;
  }
  return out;
}

async function drawPdf(pdf, n, width = 1400) {
  const page = await pdf.getPage(n);
  const plain = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / plain.width });
  const canvas = el('canvas', { width: Math.round(viewport.width), height: Math.round(viewport.height) });
  await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
  page.cleanup();
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
}

/* ---------- Text into pages ---------- */

const COMMON = {
  en: ' the and of to was that his with he it for as had ', es: ' que de la el en los se las por con una su para ', fr: ' le de et les la des un que dans une il est pas ',
  pt: ' que de não uma os um para com ele na se do da ', de: ' und der die das nicht ein ist sie er ich zu mit den ',
};
export function guessLanguage(text) {
  const some = text.slice(0, 6000);
  const count = (pattern) => (some.match(pattern) || []).length;
  if (count(/[\u3040-\u30ff]/g) > 20) return 'ja';
  if (count(/[\uac00-\ud7af]/g) > 20) return 'ko';
  if (count(/[\u4e00-\u9fff]/g) > 20) return 'zh';
  if (count(/[\u0600-\u06ff]/g) > 20) return 'ar';
  const words = some.toLowerCase().split(/[^\p{L}]+/u);
  return Object.entries(COMMON).map(([lang, list]) => [lang, words.filter((w) => list.includes(` ${w} `)).length]).sort((a, b) => b[1] - a[1])[0][0];
}

/** Cuts chapters into screen-sized pages of sentences: [{ chapter, bubbles: [{ text, para, head }] }] */
export function paginate(chapters, lang) {
  const room = ['ja', 'zh'].includes(lang) ? 330 : lang === 'ko' ? 420 : 760;
  const split = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(lang, { granularity: 'sentence' }) : null;
  const out = [];
  let para = 0;
  for (const chapter of chapters) {
    let page = null;
    let used = 0;
    const fresh = () => { page = { chapter: chapter.title, bubbles: [] }; out.push(page); used = 0; };
    fresh();
    for (const { text, head } of chapter.paragraphs) {
      para++;
      const sentences = head || !split ? [text] : [...split.segment(text)].map((s) => s.segment.trim()).filter(Boolean);
      for (const sentence of sentences) {
        if (used && (used + sentence.length > room || (head && used > room * 0.6))) fresh();
        page.bubbles.push({ text: sentence, para, head: !!head });
        used += sentence.length + (head ? 60 : 0);
      }
      used += 24;
    }
  }
  return out.filter((p) => p.bubbles.length);
}

/** A plain printed cover, for books that bring none. */
export async function drawCover(title) {
  await document.fonts.load("700 38px 'Inter'", title).catch(() => {});
  const canvas = el('canvas', { width: 300, height: 450 });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f6efd8';
  ctx.fillRect(0, 0, 300, 450);
  ctx.fillStyle = '#0c0b0a';
  for (let y = 0; y < 150; y += 9) for (let x = (y / 9) % 2 ? 4.5 : 0; x < 300; x += 9) { ctx.beginPath(); ctx.arc(x, 300 + y, (y / 150) * 4.6, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ff5a43';
  ctx.fillRect(24, 34, 54, 8);
  ctx.fillStyle = '#0c0b0a';
  const pieces = [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(title)].map((s) => s.segment);
  let size = 38;
  let lines;
  for (; size > 14; size -= 2) {
    ctx.font = `700 ${size}px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`;
    lines = [''];
    for (const piece of pieces) {
      if (lines.at(-1).trim() && ctx.measureText(lines.at(-1) + piece).width > 252) lines.push(piece.trimStart());
      else lines[lines.length - 1] += piece;
    }
    if (lines.length * size * 1.15 < 225 && lines.every((l) => ctx.measureText(l).width <= 256)) break;
  }
  const right = /[\u0600-\u06ff]/.test(title);
  ctx.textAlign = right ? 'right' : 'left';
  lines.forEach((line, i) => ctx.fillText(line, right ? 276 : 24, 70 + size + i * size * 1.15));
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
}
