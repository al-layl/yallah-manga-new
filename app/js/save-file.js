import { isNative, shareFile } from './native.js';
// Hosted on claude.ai a page may only save files through the host, elsewhere a plain link works.
let host = null;
export const canSave = (async () => {
  if (!window.claude?.use) return window.top === window;
  host = await window.claude.use('downloads').catch(() => null);
  return !!host;
})();

/** Whether files go through Claude, which only allows some kinds. */
export const throughHost = () => !!host;

export async function saveFile(filename, text) {
  if (isNative()) {
    const went = await shareFile(filename, text instanceof Blob ? text : new Blob([text]));
    if (!went) throw Object.assign(new Error('Closed without saving'), { code: 'declined' });
    return went;
  }
  if (host) return host.save({ filename, data: text });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type: 'text/plain' }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
