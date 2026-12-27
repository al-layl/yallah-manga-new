// What kind of picture some bytes really are. Sites often label a good picture as a plain file.
const starts = (b, ...want) => want.every((n, i) => n === null || b[i] === n);
export async function pictureType(blob) {
  const b = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  if (starts(b, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (starts(b, 0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (starts(b, 0x47, 0x49, 0x46, 0x38)) return 'image/gif';
  if (starts(b, 0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  if (starts(b, null, null, null, null, 0x66, 0x74, 0x79, 0x70) && /^(avif|avis|mif1)/.test(String.fromCharCode(...b.slice(8, 12)))) return 'image/avif';
  return '';
}
