// Dictionary files are gzipped JSON.
export async function loadPacked(name) {
  const res = await fetch(new URL(`dict/${name}.bin`, document.baseURI));
  if (!res.ok) throw new Error('The dictionary did not load');
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
