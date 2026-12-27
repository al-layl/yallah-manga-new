import { ExtractorData } from './ExtractorData.js';
import { getUnrar } from './unrar.singleton.js';
export async function openRar(data, password = '') {
  const unrar = await getUnrar({ locateFile: () => new URL('unrar.wasm', import.meta.url).href });
  const extractor = new ExtractorData(unrar, data, password);
  unrar.extractor = extractor;
  return extractor;
}
