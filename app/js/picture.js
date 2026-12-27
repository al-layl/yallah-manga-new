// Showing and decoding pictures, with a second way for browsers that refuse the first.

const load = (img, src) => new Promise((resolve, reject) => {
  img.onload = () => resolve(src);
  img.onerror = () => reject(new Error('The picture did not load'));
  img.src = src;
});

const asDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

/** Puts a Blob in an <img>. Resolves with the address used, once it is showing. */
export async function showBlob(img, blob) {
  const url = URL.createObjectURL(blob);
  try {
    return await load(img, url);
  } catch {
    URL.revokeObjectURL(url);
    return load(img, await asDataUrl(blob));
  }
}

/** Decodes a Blob for drawing on a canvas. Call done() when finished with it. */
export async function decode(blob) {
  try {
    const bitmap = await createImageBitmap(blob);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, done: () => bitmap.close() };
  } catch {
    const img = new Image();
    await showBlob(img, blob);
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, done: () => {} };
  }
}
