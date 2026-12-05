// No name of the game is used without being declared (a free identifier that is not a global of the browser or of JavaScript).
// Two PRs that are each right can land as a game that is wrong: one took a constant away (the version floor of build 449 dropped
// `STR`, always true since), the other, written before, still read it in a new place (the estates of gw 72). Git merged them cleanly, the
// bundle built, the page loaded, and every town with an estate threw "STR is not defined" while it was planned: the far tiles and the
// columns over it never came. Such a name only fails when its line runs, so it is looked for in the whole source instead: the game as
// the build puts it together (tools/gen/load.mjs), its scopes worked out by terser, every free name checked against the list below.
//   node tools/undef.test.mjs
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { source, ROOT } from './gen/load.mjs';
const terser = await import(pathToFileURL(path.join(ROOT, 'node_modules/terser/main.js')));
// what the browser, a worker and the language give
const KNOWN = new Set(`undefined NaN Infinity globalThis window self document navigator location history screen localStorage sessionStorage indexedDB IDBKeyRange crypto performance console
  Object Function Array String Number Boolean BigInt Symbol Math JSON Date RegExp Error Promise Proxy Map Set WeakMap Intl WebAssembly
  ArrayBuffer DataView Int8Array Uint8Array Int16Array Uint16Array Int32Array Uint32Array Float32Array Float64Array
  parseInt isNaN isFinite structuredClone atob btoa queueMicrotask setTimeout clearTimeout setInterval clearInterval requestAnimationFrame
  addEventListener removeEventListener postMessage fetch prompt confirm matchMedia getComputedStyle devicePixelRatio innerWidth innerHeight
  Worker MessageChannel Blob File URL Response AbortController WebSocket TextEncoder TextDecoder CompressionStream DecompressionStream
  MutationObserver ResizeObserver IntersectionObserver Audio OfflineAudioContext MediaStream RTCPeerConnection RTCRtpReceiver
  XRWebGLLayer XRGPUBinding GPUTextureUsage GPUBufferUsage GPUMapMode GPUShaderStage`.split(/\s+/).filter(Boolean));
export function freeNames(code) {
  return terser.minify(code, { parse: {}, compress: false, mangle: false, format: { ast: true, code: false } }).then(r => { if (r.error) throw r.error; r.ast.figure_out_scope({}); return [...r.ast.globals.values()]; });
}
let src = await source(); const cut = src.lastIndexOf('\n;globalThis.__W = {'); if (cut < 0) throw new Error('the loader no longer ends with the list of exposed names (tools/gen/load.mjs)');
// (the kernels the build carries and the loader leaves out, read behind typeof: declared here as the build's head declares them)
src = src.slice(0, cut).replace("'use strict';", "'use strict';const FALL_B64='',LIGHT_B64='';") + '\n})();';
// ... and since they are declared here, a bare use of one would pass this test and break every test that loads the game through the
// loader (a list of names for the tests named LIGHT_B64 once: nothing in node loaded). So: a line that reads one stands behind
// `typeof NAME` on itself or on one of the two lines before it.
{ const L = src.split('\n'), bare = [];
  for (const n of ['FALL_B64', 'LIGHT_B64']) L.forEach((l, i) => { if (i && !/^\s*\/\//.test(l) && new RegExp(`(?<![\\w$.'"])${n}(?![\\w$])`).test(l.replace(/\/\/.*$/, '')) && ![l, L[i - 1] || '', L[i - 2] || ''].some(x => x.includes('typeof ' + n))) bare.push(`${n}: ${l.trim().slice(0, 100)}`); });
  if (bare.length) { console.log('\u2717 a kernel the loader leaves out is read with no typeof before it:\n  ' + bare.join('\n  ')); process.exit(1); } }
const t0 = Date.now(), lines = src.split('\n'), files = []; lines.forEach((l, i) => { const m = /^\/\/ ---- (\S+) ----$/.exec(l); if (m) files.push([i, m[1]]); });
const where = line => { let f = null; for (const e of files) { if (e[0] < line) f = e; else break; } return f ? `${f[1]}:${line - f[0] - 1}` : `line ${line}`; };
const bad = [];
for (const d of await freeNames(src)) if (!KNOWN.has(d.name)) bad.push(`${d.name} (${[...new Set(d.references.map(r => where(r.start.line)))].slice(0, 4).join(', ')})`);
// the check itself: a name nobody declared is found, a declared one and a known global are not
const self = (await freeNames('(()=>{ const a = 1; const f = b => a + b + Math.PI + gone; f(2); })();')).map(d => d.name).join();
if (self !== 'Math,gone') bad.push(`the check itself: found "${self}" in the sample, want "Math,gone"`);
if (bad.length) { for (const b of bad) console.log('✗ used and never declared: ' + b); console.log(`${bad.length} names of the game are not declared anywhere`); process.exit(1); }
console.log(`OK every name the game uses is declared or a known global (${KNOWN.size} known), ${Date.now() - t0} ms`);
