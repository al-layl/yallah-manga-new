// When the app runs from the PC starter, requests to other addresses go through the PC. That reaches a
// library at home, Anki on that PC, and sites that do not answer web pages. Elsewhere this is a plain fetch.
const page = document.documentElement.dataset;
export const relay = () => page.relay || '';
/** The address to open on a phone, known only on the PC starter. */
export const phoneAddress = () => page.phone || '';

export async function reach(url, options = {}) {
  if (!relay() || new URL(url, location.href).origin === location.origin) return fetch(url, options);
  const res = await fetch(`${relay()}?url=${encodeURIComponent(url)}`, { ...options, headers: { ...options.headers, 'X-Yalla': page.key || '' } });
  const problem = res.headers.get('X-Yalla-Problem');
  if (problem === 'key') { location.reload(); throw new Error('The PC starter was started again'); }
  if (problem) throw new Error(`The PC could not reach it (${problem})`);
  return res;
}

// Extensions never call the unrestricted library relay. The PC starter
// advertises its separately restricted public HTTPS endpoint when supported.
export async function publicReach(url, options = {}) {
  if (!page.publicRelay) return fetch(url, options);
  const headers = new Headers(options.headers);
  headers.set('X-Yalla', page.key || '');
  return fetch(`${page.publicRelay}?url=${encodeURIComponent(url)}`, { ...options, headers });
}
