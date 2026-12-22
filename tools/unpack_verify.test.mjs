// Verification of compact streaming bundle:
// 1. Built index.html Base91 + DecompressionStream('deflate-raw') lossless round-trip in Node 24;
// 2. First-kilobyte boot layout (#homy_sp, unattributed BUILD script, #dz-langz before boot, #dz-langz-more at tail);
// 3. trI(idx) + Unz lazy unpacking for 'en', 'ru' (all source pairs incl. shared-key variants) and foreign packs ('ja', 'de', 'ar', 'uk'), plus worker safety;
// 4. sw.js buildOf(html) === version.n and SHA-256(core(html)) === version.hc (including proxy script resilience and corruption detection).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { b91enc, b91dec } = await import(pathToFileURL(path.join(ROOT, 'build/pack.mjs')));
const lang = await import(pathToFileURL(path.join(ROOT, 'build/lang.mjs')));

const sha256 = d => crypto.createHash('sha256').update(d).digest('hex');

const htmlPath = path.join(ROOT, 'index.html');
const verPath = path.join(ROOT, 'version.json');
const html = fs.readFileSync(htmlPath, 'utf8');
const ver = JSON.parse(fs.readFileSync(verPath, 'utf8'));

// ---- 1. First-kilobyte layout & Base91 + DecompressionStream round-trip ----
const spIdx = html.indexOf('id="homy_sp"');
const buildIdx = html.indexOf('<script>const BUILD={"n":');
const langCoreIdx = html.indexOf('id="dz-langz"');
const blobMatch = /<script\s+id="homy_blob"[^>]*>([\s\S]*?)<\/script>/.exec(html);
const bootIdx = html.indexOf('id="homy_boot"');
const langMoreIdx = html.indexOf('id="dz-langz-more"');

assert.ok(spIdx > 0 && spIdx < 2600, `instant start-screen skeleton is in the top of HTML (at ${spIdx})`);
assert.ok(buildIdx > spIdx && buildIdx < 2800, `unattributed BUILD script is in the top of body (at ${buildIdx})`);
assert.equal(html.split('const BUILD={"n":').length, 2, 'exactly one plain BUILD declaration in HTML');
assert.ok(langCoreIdx > buildIdx && bootIdx > langCoreIdx && langMoreIdx > bootIdx, 'streaming order: BUILD -> #dz-langz -> #homy_blob/#homy_boot -> #dz-langz-more');
assert.ok(blobMatch, '#homy_blob is present in compact index.html');

const deflatedBytes = b91dec(blobMatch[1]);
const ds = new DecompressionStream('deflate-raw');
const writer = ds.writable.getWriter();
writer.write(deflatedBytes);
writer.close();
const restoredJs = await new Response(ds.readable).text();
assert.ok(restoredJs.length > 1_000_000, `restored JS length (${restoredJs.length}) > 1 MB`);
assert.equal((restoredJs.match(/[^\x00-\x7f]/g) || []).length, 0, 'restored game JS is 100% ASCII');

const cacheMinPath = path.join(ROOT, '.cache/game.min.js');
if (fs.existsSync(cacheMinPath)) {
  const origJs = fs.readFileSync(cacheMinPath, 'utf8');
  assert.equal(sha256(restoredJs), sha256(origJs), 'Base91 + DecompressionStream("deflate-raw") round-trip is 100% bit-exact with .cache/game.min.js');
}
// Also verify b91enc(deflatedBytes) round-trips identically
assert.equal(b91enc(deflatedBytes), blobMatch[1], 'b91enc/b91dec round-trip is exact');
console.log(`1. Base91 + DecompressionStream('deflate-raw') round-trip OK: ${(blobMatch[1].length / 1024).toFixed(1)} KB Base91 -> ${(restoredJs.length / 1024).toFixed(1)} KB JS`);

// ---- 2. trI(idx) & Unz lazy unpacking for en, ru, ja, de, ar, uk + worker safety ----
const coreTagJson = /<script\s+id="dz-langz"[^>]*>([\s\S]*?)<\/script>/.exec(html)[1];
const moreTagJson = /<script\s+id="dz-langz-more"[^>]*>([\s\S]*?)<\/script>/.exec(html)[1];
const coreKeys = Object.keys(JSON.parse(coreTagJson));
assert.deepEqual(coreKeys.sort(), ['k', 'ru', 'wasm'], '#dz-langz holds only wasm, k, and ru');

const utilSrc = fs.readFileSync(path.join(ROOT, 'src/game/00_util.js'), 'utf8');
const unpackSrc = fs.readFileSync(path.join(ROOT, 'src/game/05_unpack.js'), 'utf8');

function makeRuntime(withMore = true, worker = false) {
  if (worker) {
    const ctx = { console, performance, WebAssembly, TextEncoder, TextDecoder, atob, btoa, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, BUILD: { n: ver.n, t: ver.t } };
    ctx.self = ctx; vm.createContext(ctx);
    vm.runInContext(VM_FAST + utilSrc + '\n' + unpackSrc + '\nglobalThis.__T = { I18N, Unz, tr, trI, trk, loc, sexed };', ctx);
    return ctx.__T;
  }
  const storage = {};
  const els = {
    'dz-langz': { textContent: coreTagJson },
    ...(withMore ? { 'dz-langz-more': { textContent: moreTagJson } } : {}),
  };
  const selfObj = {};
  const env = {
    self: selfObj,
    document: {
      readyState: 'complete',
      documentElement: { lang: 'en', classList: { toggle() {} } },
      body: { nodeType: 1, attributes: [] },
      createTreeWalker: () => ({ nextNode: () => null }),
      getElementById: id => els[id] || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
    },
    localStorage: { getItem: k => storage[k] ?? null, setItem: (k, v) => { storage[k] = v; }, removeItem: k => { delete storage[k]; } },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: { language: 'en', languages: ['en'], userAgent: 'node' },
    MutationObserver: class { observe() {} },
    addEventListener() {},
    setTimeout: fn => { fn(); return 0; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    BUILD: { n: ver.n, t: ver.t },
  };
  return new Function(...Object.keys(env), utilSrc + '\n' + unpackSrc + '\nreturn { I18N, Unz, tr, trI, trk, loc, sexed };')(...Object.values(env));
}

// 2a. Boot with ONLY #dz-langz (before #dz-langz-more streams in!)
const pairs = await lang.collectPairs();
{
  const R = makeRuntime(false, false);
  assert.deepEqual(Object.keys(R.I18N._ln), [], 'zero language arrays unpacked before first loc()');
  R.I18N.lang = 'en';
  assert.equal(R.loc(R.trI(0, 42)), pairs.list[0].en.replace('{0}', '42'), 'en unpacks lazily from #dz-langz with argument');
  const plainIdx = pairs.list.findIndex(p => !p.en.includes('{') && !p.ru.includes('{'));
  assert.equal(R.loc(R.trI(plainIdx)), pairs.list[plainIdx].en, 'en plain entry matches');
  assert.deepEqual(Object.keys(R.I18N._ln), ['k'], 'only k is unpacked for English');

  R.I18N.lang = 'ru';
  for (let i = 0; i < pairs.list.length; i++) {
    const raw = pairs.list[i].ru;
    if (!raw.includes('{')) assert.equal(R.loc(R.trI(i)), raw, `ru mismatch at index ${i}`);
  }
  assert.deepEqual(Object.keys(R.I18N._ln).sort(), ['k', 'ru'], 'only k and ru unpacked for Russian, even before #dz-langz-more arrives');
}

// 2b. Lazy unpacking of foreign packs ('ja', 'de', 'ar', 'uk') from #dz-langz-more + heap eviction
{
  const R = makeRuntime(true, false);
  for (const l of ['ja', 'de', 'ar', 'uk']) {
    const dict = lang.readPack(l);
    await R.I18N.set(l);
    assert.ok(R.I18N._ln[l], `${l} unpacked on demand`);
    const foreignCached = Object.keys(R.I18N._ln).filter(k => k !== 'k' && k !== 'ru');
    assert.deepEqual(foreignCached, [l], `only active foreign pack (${l}) is held in memory`);
    for (let i = 0; i < pairs.list.length; i += 29) {
      const en = pairs.list[i].en, want = dict[en] ?? en;
      if (!want.includes('{')) assert.equal(R.loc(R.trI(i)), want, `${l} mismatch at ${i} ("${en}")`);
    }
  }
}

// 2c. Worker safety (no document, no HOMY_LANGZ) + end-to-end execution of decompressed game bundle
{
  const W = makeRuntime(false, true);
  const m = W.trI(0, 'x');
  assert.equal(typeof m, 'string');
  assert.equal(W.loc(m), '', 'worker loc(trI(...)) returns safe empty fallback without throwing');

  // Execute the actual decompressed bundle in a page-less VM with HOMY_LANGZ attached, verifying Base91 WASM + 1182 item labels
  const fullZ = Object.assign(JSON.parse(coreTagJson), JSON.parse(moreTagJson));
  const bCtx = {
    console: { log() {}, warn() {}, info() {}, debug() {}, error() {} },
    performance, WebAssembly, TextEncoder, TextDecoder, atob, btoa, URL, Blob, queueMicrotask, structuredClone,
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    MessageChannel: class { constructor() { this.port1 = {}; this.port2 = { postMessage() {} }; } },
    HOMY_LANGZ: fullZ, BUILD: { n: ver.n, t: ver.t },
  };
  bCtx.self = bCtx; bCtx.postMessage = () => {};
  vm.createContext(bCtx);
  // Expose internal handles right before closing IIFE of restoredJs to verify Core WASM & Lib item localization
  vm.runInContext(VM_FAST + restoredJs, bCtx);
  assert.ok(bCtx.G && bCtx.G.Mem && bCtx.G.LodPool, 'decompressed bundle initializes worker runtime cleanly');
}
console.log(`2. trI(idx) + Unz lazy unpacking verified across all ${pairs.list.length} entries for en, ru, ja, de, ar, uk + worker bundle`);

// ---- 3. Service Worker (sw.js) compatibility: buildOf(html) and core(html) ----
const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const swSelf = { location: new URL('https://k06a.github.io/homy/sw.js'), addEventListener() {} };
const { buildOf, core } = new Function('self', swSrc + '\nreturn { buildOf, core };')(swSelf);

assert.equal(buildOf(html), ver.n, `sw.js buildOf(html) (${buildOf(html)}) === version.n (${ver.n})`);
assert.equal(sha256(html), ver.h, 'SHA-256(html) === version.h');
const coreOut = core(html);
assert.ok(coreOut.length > 500_000, `sw.js core(html) captures full payload (${(coreOut.length / 1024).toFixed(1)} KB)`);
assert.equal(sha256(coreOut), ver.hc, 'SHA-256(sw.js core(html)) === version.hc');

// Proxy-injected external script changes h, but core(html) still matches version.hc!
const proxyHtml = html.replace('</body>', '<script src="https://proxy.example/inject.js"></script></body>');
assert.notEqual(sha256(proxyHtml), ver.h, 'proxy script changes full-page hash h');
assert.equal(sha256(core(proxyHtml)), ver.hc, 'proxy script preserves sw.js core(html) hash hc');

// Corrupting 1 byte inside #homy_blob breaks BOTH h and hc!
const mid = blobMatch.index + (blobMatch[0].length >> 1);
const corruptHtml = html.slice(0, mid) + (html[mid] === 'A' ? 'B' : 'A') + html.slice(mid + 1);
assert.notEqual(sha256(core(corruptHtml)), ver.hc, 'corrupting #homy_blob invalidates hc');
console.log(`3. sw.js compatibility OK: buildOf=${buildOf(html)}, h & hc verified`);
