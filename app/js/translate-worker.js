// Runs the Bergamot translator (the engine in Firefox Translations) off the main thread.
import createBergamot from '../vendor/bergamot-translator-worker.js';

const CONFIG = (precision) => `beam-size: 1
normalize: 1.0
word-penalty: 0
cpu-threads: 0
gemm-precision: ${precision}
skip-cost: true
alignment: soft
quiet: true
quiet-translation: true
max-length-break: 128
mini-batch-words: 1024
workspace: 64
max-length-factor: 2.0
`;

let engine;
let service;
const models = new Map();

async function start(wasmBinary) {
  engine = await createBergamot({ wasmBinary, print: () => {}, printErr: () => {} });
  service = new engine.BlockingService({ cacheSize: 0 });
}

function aligned(buffer, alignment) {
  const memory = new engine.AlignedMemory(buffer.byteLength, alignment);
  memory.getByteArrayView().set(new Int8Array(buffer));
  return memory;
}

function addModel(pair, precision, files) {
  const vocabs = new engine.AlignedMemoryList();
  (files.vocab ? [files.vocab] : [files.srcvocab, files.trgvocab]).forEach((v) => vocabs.push_back(aligned(v, 64)));
  models.set(pair, new engine.TranslationModel(CONFIG(precision), aligned(files.model, 256), aligned(files.lex, 64), vocabs, null));
}

function translate(pairs, texts, html = false) {
  const input = new engine.VectorString();
  const options = new engine.VectorResponseOptions();
  texts.forEach((text) => {
    input.push_back(text);
    options.push_back({ alignment: html, html, qualityScores: false });
  });
  const [first, second] = pairs.map((p) => models.get(p));
  const out = second ? service.translateViaPivoting(first, second, input, options) : service.translate(first, input, options);
  const result = texts.map((_, i) => out.get(i).getTranslatedText());
  [out, input, options].forEach((x) => x.delete());
  return result;
}

self.onmessage = async ({ data: { id, type, ...rest } }) => {
  try {
    let result = null;
    if (type === 'start') await start(rest.wasm);
    if (type === 'model') addModel(rest.pair, rest.precision, rest.files);
    if (type === 'translate') result = translate(rest.pairs, rest.texts, rest.html);
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: String(error?.message || error) });
  }
};
