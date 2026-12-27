import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createHash, randomBytes } from 'node:crypto';
globalThis.document = { documentElement: { dataset: {} } };
const { extensionEntry, workerMain } = await import('../app/js/extensions.js');
const { sha256Fallback, sha256 } = await import('../app/js/checksum.js');
for (const len of [0,1,3,55,56,63,64,65,128,1024,1000000]) {
  const bytes = Uint8Array.from(randomBytes(len)).buffer;
  const expected = createHash('sha256').update(Buffer.from(bytes)).digest('hex');
  assert.equal(sha256Fallback(bytes), expected);
  assert.equal(await sha256(bytes), expected);
}

const realShape = { id: 'fixture', runtime: 'javascript', name: 'Fixture Comics', lang: 'en', version: 1,
  baseUrl: 'https://catalog.example.com', jsUrl: 'https://bundles.example.com/source.js', sha256: 'a'.repeat(64) };
assert.equal(extensionEntry(realShape, realShape.jsUrl).kind, 'extension');
assert.equal(extensionEntry(realShape, realShape.jsUrl, 'ja').lang, 'ja');
for (const bad of [{sha256:'bad'}, {runtime:'unknown'}, {baseUrl:'http://127.0.0.1'}, {jsUrl:'javascript:alert(1)'}, {baseUrl:'https://localhost'}, {baseUrl:'https://192.168.1.1'}]) {
  assert.equal(extensionEntry({...realShape,...bad}, realShape.jsUrl), null);
}
const events = [];
const self = { postMessage: value => events.push(value) };
const ctx = vm.createContext({ self, URL, URLSearchParams });
vm.runInContext('(' + workerMain.toString() + ')()', ctx);
const bundle = `var SourceBundle = {
 fetchPopular: function() { return host.http.getJSON(host.baseUrl + '/catalog'); },
 fetchSearch: function(q) { return this.fetchPopular().filter(x => x.title.includes(q)); },
 getChapterList: function(id) { return host.http.getJSON(host.baseUrl + id); },
 getPageList: function(id) { return host.http.getJSON(host.baseUrl + id); }
};`;
const config = { url: 'https://catalog.example.com', options: {} };
function invoke(method, args, value) {
  const cache = {};
  self.onmessage({data:{bundle,config,method,args,cache}});
  const need = events.pop();
  assert.equal(need.type, 'need');
  assert.equal(need.op, 'http');
  cache[need.key] = {value:{ok:true,status:200,body:JSON.stringify(value)}};
  self.onmessage({data:{bundle,config,method,args,cache}});
  const done = events.pop();
  assert.equal(done.type, 'done');
  return JSON.parse(JSON.stringify(done.result));
}
const titles=[{title:'Original Test Comic',url:'/manga/1'},{title:'Other Comic',url:'/manga/2'}];
assert.deepEqual(invoke('fetchPopular',[1],titles),titles);
assert.deepEqual(invoke('fetchSearch',['Original',1],titles),titles.slice(0,1));
assert.deepEqual(invoke('getChapterList',['/manga/1'],[{name:'Chapter 1',url:'/chapter/1'}]),[{name:'Chapter 1',url:'/chapter/1'}]);
assert.deepEqual(invoke('getPageList',['/chapter/1'],['/page.png']),['/page.png']);
console.log('PASS: manifest safety, synchronous SourceBundle ABI, HTTP replay, browse/search/chapters/pages');

// Verify the generic host request ABI, including POST form data and page URLs.
const formBundle = 'var SourceBundle = { fetchSearch: q => JSON.parse(host.http.postForm(host.baseUrl + "/search", { q })) };';
self.onmessage({data:{bundle:formBundle,config,method:'fetchSearch',args:['a b'],cache:{}}});
const form = events.pop();
assert.equal(form.op, 'http');
assert.equal(form.params[1], 'POST');
assert.equal(form.params[2], 'q=a+b');
const formCache = {[form.key]:{value:{ok:true,status:200,body:JSON.stringify(titles)}}};
self.onmessage({data:{bundle:formBundle,config,method:'fetchSearch',args:['a b'],cache:formCache}});
assert.equal(events.pop().type,'done');
console.log('PASS: SHA-256 native and fallback, POST form source adapter');

// Test the same manifest structure from unrelated HTTPS hosts and filenames.
const elements = new Map();
function element() { return {value:'',options:[],append(...nodes){this.options.push(...nodes)},replaceChildren(...nodes){this.options=nodes;}}; }
Object.assign(globalThis.document, {getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);},createElement:element});
globalThis.window = {};
globalThis.location = new URL('http://localhost:8123/');
const { addLink } = await import('../app/js/sources.js');
const repo = {name:'Portable sources',sources:[realShape,{...realShape,id:'second',name:'A second source',jsUrl:'./bundle.js'}]};
const urls = ['https://one.example.org/repository.json','https://two.example.net/manifest','https://three.example.club/index.json'];
for (const [i,address] of urls.entries()) {
  globalThis.fetch = async (url) => { assert.equal(url,address); return new Response(JSON.stringify(i === 2 ? repo.sources : repo)); };
  const found = await addLink(address,'');
  assert.equal(found.sources.length,2);
  assert.equal(found.sources[0].name,realShape.name);
  assert.equal(found.sources[1].jsUrl,new URL('./bundle.js',address).href);
}
console.log('PASS: format-based imports across arbitrary repository hosts, relative bundle URLs and arrays');
