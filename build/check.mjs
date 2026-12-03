// Checks the item descriptions without building the bundle:
//   node build/check.mjs [candidate-files.mjs ...] [--show id ...]
// Imports build/items/*.mjs + the given files, validates them and (for --show) prints ASCII projections: front view (x→, y↑) and top view (x→, z↓ towards the viewer).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const dsl = await import('./dsl.mjs');
const args = process.argv.slice(2), show = [], files = [];
for (let i = 0; i < args.length; i++) args[i] === '--show' ? show.push(args[++i]) : files.push(args[i]);
const dir = path.join(here, 'items');
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.mjs')).sort()) await import(pathToFileURL(path.join(dir, f)));
for (const f of files) await import(pathToFileURL(path.resolve(f)));
const res = dsl.finalize();
const CH = '0123456789abcdef';
for (const id of show) {
  const r = res.find(r => r.id === id); if (!r) { console.log('no such item', id); continue; }
  const [w, h, d] = r.head.size, get = new Map();
  r.head.parts.filter(p => p.d[0]).forEach((p, pi) => { const c = r.chunks[pi], [pw, ph, pd] = p.d; for (let y = 0; y < ph; y++) for (let z = 0; z < pd; z++) for (let x = 0; x < pw; x++) { const v = c[(y * pd + z) * pw + x]; if (v) get.set(x + p.o[0] | y + p.o[1] << 8 | z + p.o[2] << 16, [v, p.a ? 1 : 0]); } });
  const at = (x, y, z) => get.get(x | y << 8 | z << 16);
  console.log(`\n== ${id} «${r.meta.name}» ${w}x${h}x${d} voxels (${Math.ceil(w / 4)}x${Math.ceil(h / 4)}x${Math.ceil(d / 4)} cells), parts: ${r.head.parts.length}, voxels: ${get.size}, ${r.bytes.length} bytes`);
  console.log('front (symbol = slot number, CAPITALS/* = moving part):');
  for (let y = h - 1; y >= 0; y--) { let s = ''; for (let x = 0; x < w; x++) { let c = '.'; for (let z = d - 1; z >= 0; z--) { const v = at(x, y, z); if (v) { c = CH[(v[0] - 1) >> 3]; if (v[1]) c = c >= 'a' ? c.toUpperCase() : '*'; break; } } s += c; } console.log(s); }
  console.log('top (z=0, the back side, is the top row):');
  for (let z = 0; z < d; z++) { let s = ''; for (let x = 0; x < w; x++) { let c = '.'; for (let y = h - 1; y >= 0; y--) { const v = at(x, y, z); if (v) { c = CH[(v[0] - 1) >> 3]; break; } } s += c; } console.log(s); }
}
console.log(`OK: ${res.length} items, ${res.reduce((s, r) => s + r.bytes.length, 0)} bytes`);
