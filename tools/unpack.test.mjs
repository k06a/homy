// Round trip of the language packs inside the built index.html: every pack is unpacked by the Rust model (wasm), by the
// Rust model with snapshots (as the catalog search does it) and by the JS twin, and must give the texts of i18n/*.json.
//   node tools/unpack.test.mjs [index.html]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(process.argv[2] || path.join(ROOT, 'index.html'), 'utf8');
const m = /<script>self\.HOMY_LANGZ=(\{.*?\});<\/script>/s.exec(html); if (!m) { console.error('no HOMY_LANGZ in the page'); process.exit(1); }
const Z = JSON.parse(m[1]);
const { unpackAll, SIB } = await import(pathToFileURL(path.join(ROOT, 'build/pack.mjs')));
const lang = await import(pathToFileURL(path.join(ROOT, 'build/lang.mjs')));

let bad = 0;
const t = {};
for (const [name, wasm, snaps] of [['wasm', true, false], ['wasm + snapshots', true, true], ['js', false, false]]) {
  const t0 = performance.now(); t[name] = unpackAll(Z, wasm, snaps); console.log(`${name}: ${Object.keys(t[name]).length} packs in ${Math.round(performance.now() - t0)} ms`);
}
const keys = t.wasm.k.toString('utf8').split('\n');
for (const id of Object.keys(t.wasm)) {
  for (const name of Object.keys(t)) if (Buffer.compare(t[name][id], t.wasm[id])) { console.error(`${id}: ${name} differs from wasm`); bad++; }
  if (id === 'k') continue;
  const lines = t.wasm[id].toString('utf8').split('\n'), src = lang.readPack(id);
  if (lines.length !== keys.length) { console.error(`${id}: ${lines.length} lines for ${keys.length} keys`); bad++; continue; }
  let miss = 0; keys.forEach((k, i) => { const want = src[k] == null ? k : src[k]; if (lines[i] !== want) miss++; });
  if (miss) { console.error(`${id}: ${miss} texts differ from i18n/${id}.json`); bad++; }
  if ((Z[id][2] || null) !== (SIB[id] || null)) { console.error(`${id}: follows ${Z[id][2]}, build/pack.mjs says ${SIB[id]}`); bad++; }
}
// size report
const b = id => Buffer.from(Z[id][1], 'base64').length;
const ids = Object.keys(Z).filter(k => k !== 'wasm');
console.log('packed:', ids.map(id => `${id} ${(b(id) / 1024).toFixed(1)}`).join(', '));
console.log(`total ${(ids.reduce((s, id) => s + b(id), 0) / 1024).toFixed(1)} KB packed from ${(ids.reduce((s, id) => s + Z[id][0], 0) / 1024).toFixed(1)} KB, unpacker ${(Buffer.from(Z.wasm, 'base64').length / 1024).toFixed(1)} KB wasm`);
console.log(bad ? `FAIL: ${bad}` : 'OK: every pack unpacks to its texts, wasm and JS give the same bytes');
process.exit(bad ? 1 : 0);
