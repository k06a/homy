// The lands of the offline tests answer everything the generators ask of a land.
//   node tools/landstub.test.mjs
// Town, village and tree tests run the generators in a Node vm on a land of their own (fakeLand of tools/doors.test.mjs, tools/city.mjs,
// tools/flora.mjs): the palette of blocks and the few methods of Land (src/game/32_land.js) the generators call. When Land gains a method
// and a generator starts to call it, a land that lacks it throws in every test that reaches the call (glowing moss on trunks since BIO_GW
// asked for Land.gfx, and the tests of doors and of the underground went red with "L.gfx is not a function").
// The rule: every method of Land that a generator file loaded by a test's vm calls on its land (L.name(…)) is a function of that test's land.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
// the methods of Land: "  name(args) {" at the depth of the class body
const LAND = new Set([...rd('src/game/32_land.js').matchAll(/^  (?:static )?([A-Za-z_]\w*)\([^)]*\) \{/gm)].map(m => m[1]));
// asked only of the land of the page, by code no offline land runs: the name and why (a new one is either answered by the test lands or named here)
const PAGE = { arr: 'the chunk of a column, written by the lit tunnel of 35_tunnel.js into the land of the page' };
// what the game files named in a tool's source call on a land
const asks = tool => {
  const out = new Map();
  for (const f of new Set([...rd(tool).matchAll(/'(\d\d_\w+)'/g)].map(m => m[1]))) {
    const p = `src/game/${f}.js`; if (f === '32_land' || !fs.existsSync(path.join(ROOT, p))) continue;
    // (a call the file itself guards, `L.name ? L.name(…)` or `L.name && L.name(…)`, is not asked of every land: the file says what it does without)
    const src = rd(p), guarded = m => { const pre = src.slice(Math.max(0, m.index - m[1].length - 8), m.index); return pre.endsWith(`L.${m[1]} ? `) || pre.endsWith(`L.${m[1]} && `); };
    for (const m of src.matchAll(/\bL\.([A-Za-z_]\w*)\(/g)) if (LAND.has(m[1]) && !PAGE[m[1]] && !guarded(m)) { if (!out.has(m[1])) out.set(m[1], f); }
  }
  return out;
};
const doors = await import('./doors.test.mjs'), city = await import('./city.mjs'), flora = await import('./flora.mjs');
const lands = [['tools/doors.test.mjs', () => doors.fakeLand(doors.load())], ['tools/city.mjs', () => city.fakeLand(city.load(), null)], ['tools/flora.mjs', () => flora.fakeLand()]];
let bad = 0, n = 0;
if (!LAND.has('gfx') || !LAND.has('sleaf')) { bad++; console.log('✗ the methods of Land are not read from src/game/32_land.js any more (sleaf, gfx expected): ' + [...LAND].slice(0, 8).join(' ')); }
for (const [tool, mk] of lands) {
  const L = mk(), A = asks(tool); if (!A.size) { bad++; console.log(`✗ ${tool}: no game file of its vm found in its source`); continue; }
  for (const [k, f] of A) { n++; if (typeof L[k] !== 'function') { bad++; console.log(`✗ the land of ${tool} has no ${k}(): ${f}.js calls it on its land`); } }
  // what glows is asked by its three kinds
  const G = typeof L.gfx === 'function' ? L.gfx() : null; for (const k of ['moss', 'coral', 'bead']) { n++; if (!G || !Array.isArray(G[k]) || !G[k].length || G[k].some(id => !(id > 0))) { bad++; console.log(`✗ the land of ${tool}: gfx().${k} is not a list of blocks`); } }
}
console.log(bad ? `FAILED: ${bad}` : `ok: ${lands.length} test lands answer the ${n} asks of the generators (${[...asks('tools/city.mjs').keys()].join(', ')})`);
process.exit(bad ? 1 : 0);
