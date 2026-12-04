// The finish of a house on a lot of its own: node tools/housefin.test.mjs [folder]
// Builds every house type that is not a villa (src/game/40_house.js buildHouse) over seeds, sizes, storeys, garages and wings, with
// the house numbers before and since HFIN_GH (src/game/36_detail.js Detail.rain), and checks that
// 1. before the gate nothing is added, and since it the finish only ADDS blocks to air: every other block of the lot stays;
// 2. the same seed gives the same finish;
// 3. a downpipe is one column from the ground to its eaves on a wall that is whole behind it (no window, no door), and nothing but
//    its own gutter hangs over it; 4. every gutter run hangs on its eaves and has a pipe unless no wall under it is whole;
// 5. no finish block stands in the doorway; 6. the rule comes up by the tradition of the house: gutters and pipes, chains under
//    upturned eaves, a pipe or spouts on a parapet roof, nothing on a thatched one; 7. the cost stays small.
// With a folder it draws the houses there (oblique PPM, the street side and the garden side).
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
import { walkable, floatingWorld } from './gen/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, setTimeout: () => 0, clearTimeout: () => 0, requestAnimationFrame: () => 0, location: { search: '', hash: '', href: '' }, addEventListener: () => 0, Sea: stub, SEA_TX: stub, SEA_TX2: stub, Float32Array, Uint8Array, Uint16Array, Int32Array, Uint32Array, Int16Array, Int8Array, Float64Array, Map, Set, JSON, Object, Array, Date });
const code = ['00_util', '08_mats', '09_core', '10_vox', '30_world', '31_terrain', '31_terrlife', '32_land', '33_flora', '33_species', '36_detail', '40_house', '41_villa', '42_plan'].map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
vm.runInContext(VM_FAST + code + '\n;globalThis.T = { genPlan, buildHouse, HTYPES, GY, FH, MAT, HFIN_GH, CHAIN_GH, DETAIL_ST, DETAIL_CUL, Detail };', ctx);
const { genPlan, buildHouse, HTYPES, GY, MAT, HFIN_GH, CHAIN_GH, DETAIL_ST, DETAIL_CUL, Detail } = ctx.T; const rain0 = Detail.rain; let calls = 0; Detail.rain = function (o) { calls++; return rain0.call(this, o); };
const TYPES = Object.keys(HTYPES).filter(k => !HTYPES[k].vil), AREAS = [0, 80, 120, 160, 240, 320], want = process.argv[2];
const FGH = +process.env.GH || CHAIN_GH;   // (GH=10: the houses of HFIN_GH, whose chains hang in the air: check 2b must name them)
let bad = 0; const say = t => { bad++; if (bad < 40) console.log('✗ ' + t); };
const st = { n: 0, added: 0, gut: 0, pipes: 0, chains: 0, spouts: 0, plant: 0, walk: 0, own: 0, one: 0, hang: 0, ms0: 0, ms1: 0 }, by = {};
const draw = (w, name) => { const S = 3; for (const side of ['garden', 'street']) {
  const IW = w.sx * S, IH = Math.round(w.sz * S * .6) + w.sy * S + 8, img = Buffer.alloc(IW * IH * 3, 235);
  const px = (X, Y, r, g, b) => { if (X >= 0 && Y >= 0 && X < IW && Y < IH) { const o = (Y * IW + X) * 3; img[o] = r; img[o + 1] = g; img[o + 2] = b; } };
  for (let k = 0; k < w.sz; k++) { const z = side === 'garden' ? k : w.sz - 1 - k; for (let y = 0; y < w.sy; y++) for (let j = 0; j < w.sx; j++) {
    const x = side === 'garden' ? j : w.sx - 1 - j, b = w.get(x, y, z); if (!b) continue;
    const t = w.transp[b] ? .75 : 1, r = w.pr[b], g = w.pg[b], bl = w.pb[b], X0 = j * S, Y0 = Math.round(k * S * .6) + (w.sy - y) * S;
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) px(X0 + dx, Y0 + dy, r * .72 * t, g * .72 * t, bl * .72 * t);
    for (let dy = 1; dy <= 2; dy++) for (let dx = 0; dx < S; dx++) px(X0 + dx, Y0 - dy, r * t, g * t, bl * t);
  } }
  fs.writeFileSync(path.join(want, `${name}-${side}.ppm`), Buffer.concat([Buffer.from(`P6 ${IW} ${IH} 255\n`), img]));
} };
// a block of wood with leaves within two cells of it: a limb of a garden tree
const leafy = (w, x, y, z) => { for (let dz = -2; dz <= 2; dz++) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const q = w.get(x + dx, y + dy, z + dz); if (q && w.pm[q] === MAT.leaves) return true; } return false; };
for (const type of TYPES) for (let floors = 1; floors <= 3; floors++) for (let i = 0; i < (+process.env.N || 6); i++) {
  const seed = 5000 + i * 13 + floors * 211, K = HTYPES[type], R = DETAIL_ST[DETAIL_CUL[K.cul]];
  assert(R, 'the tradition of ' + type + ' has no row of the finish');
  const P0 = { type, floors, beds: 1 + i % 5, baths: 1 + i % 3, area: AREAS[i % AREAS.length], size: 1, garage: i % 4 === 0 ? 1 : 0, garden: 2, lot: [0, 600, 1200, 2400][i % 4], pool: i % 3 ? 1 : 0, trees: i % 2, flowers: 1, terrace: 1, fence: 1, roof: 'any', style: 'any', biome: ['meadow', 'snow', 'desert', 'tropic'][i & 3], wings: i % 3 ? 1 : 0, outs: [], gl: 9 };
  const id = `${type} F${floors} i${i} seed${seed}`, mk = gh => { const P = Object.assign({}, P0, { gh }); return buildHouse(genPlan(P, seed, i & 3), P); };
  let t = performance.now(); const a = mk(HFIN_GH - 1); st.ms0 += performance.now() - t; t = performance.now(); const b = mk(FGH); st.ms1 += performance.now() - t; const c = mk(FGH);
  // 0. one pass: the whole finish of the house comes out of Detail.rain, the law of every house: with the law off the lot is the one before the gate
  if (i < 2) { const keep = Detail.rain; Detail.rain = () => null; const d = mk(FGH); Detail.rain = keep; st.one++; let df = 0;
    for (let z = 0; z < a.sz && !df; z++) for (let y = 0; y < a.sy; y++) for (let x = 0; x < a.sx; x++) { const p = a.get(x, y, z), q = d.get(x, y, z); if (!p !== !q || (p && (a.pm[p] !== d.pm[q] || a.pr[p] !== d.pr[q] || a.pg[p] !== d.pg[q] || a.pb[p] !== d.pb[q]))) { df = 1; say(`${id}: with Detail.rain off the block at ${[x, y, z]} is not the one before the gate`); break; } } }
  st.n++; const s = by[type] || (by[type] = { n: 0, gut: 0, pipe: 0, chain: 0, spout: 0, flat: 0 }); s.n++;
  assert(!a.meta.fin, id + ': a finish before its gate');
  assert(a.sx === b.sx && a.sy === b.sy && a.sz === b.sz, id + ': the finish moved the lot');
  assert(Buffer.from(b.blk.buffer).equals(Buffer.from(c.blk.buffer)), id + ': the same seed gives another finish');
  const f = b.meta.fin; assert(f, id + ': no finish record'); const m = b.meta, plan = m.plan;
  // 1. only air became something
  const fset = new Set(); let added = 0;
  for (let z = 0; z < a.sz; z++) for (let y = 0; y < a.sy; y++) for (let x = 0; x < a.sx; x++) { const p = a.get(x, y, z), q = b.get(x, y, z); if (!p && !q) continue; if (p && q && a.pm[p] === b.pm[q] && a.pr[p] === b.pr[q] && a.pg[p] === b.pg[q] && a.pb[p] === b.pb[q]) continue; if (p && a.pm[p] !== MAT.leaves && !(a.pm[p] === MAT.wood && leafy(a, x, y, z))) { say(`${id}: block ${[x, y, z]} of the house changed (${a.pm[p]} → ${b.pm[q]})`); continue; } if (p) st.plant++; added++; fset.add(x + ',' + y + ',' + z); }   // the crown of a garden tree gives way to a gutter it would reach into
  st.added += added; st.gut += f.gut; st.pipes += f.pipes.length; st.chains += f.chains; st.spouts += f.spouts;
  if (f.gut) s.gut++; if (f.pipes.length) s.pipe++; if (f.chains) s.chain++; if (f.spouts) s.spout++; if (plan.roof === 'flat') s.flat++;
  if (added > 900) say(`${id}: ${added} blocks of finish`);
  // 2b. nothing of the finish hangs in the air: every block of the lot holds on to the ground through other blocks (a chain to its eave, a gutter to its roof)
  for (const q of floatingWorld(b, id => id && b.transp[id] !== 2, id => id && b.pm[id] === MAT.water)) { if (q.wet || [...q.ids.keys()].every(id => b.pm[id] === MAT.leaves || b.pm[id] === MAT.wood)) continue; st.hang++; say(`${id}: ${q.cnt} blocks hang in the air at ${q.at} (${[...q.ids.keys()].map(i => b.pal[i].join('')).join(' ')})`); }
  const G = (x, y, z) => b.get(m.ox + x, y, m.oz + z);
  for (const [x, z, top, qx, qz] of f.pipes) {
    for (let y = GY + 1; y <= top; y++) { if (!fset.has((m.ox + x) + ',' + y + ',' + (m.oz + z))) { say(`${id}: the pipe at ${[x, z]} is broken at ${y}`); break; } }
    for (let y = GY + 1; y < top - 1; y++) { const w = G(qx, y, qz); if (!w || b.pm[w] === MAT.glass) { say(`${id}: the pipe at ${[x, z]} hangs before an opening at ${y}`); break; } }
    if (!G(x, GY, z) && !G(x, GY - 1, z)) say(`${id}: the pipe at ${[x, z]} ends in the air`);
    if (top - GY < 8) say(`${id}: a pipe of ${top - GY} cells`);
  }
  // 5. doorways and windows: no finish block right before an opening of the outer walls (door records of the plan)
  for (const k of fset) { const [x, y, z] = k.split(',').map(Number), hx = x - m.ox, hz = z - m.oz; const d = plan.door; if (y <= GY + d.h && hz < 0 && hz >= -2 && hx >= d.x && hx < d.x + d.w) say(`${id}: finish in the doorway at ${[hx, y, hz]}`); }
  // 6b. the bot: whatever a person could walk to on the lot of the house without the finish (garden, porch, rooms, stairs), a person
  //     still walks to: a pipe or a chain takes the cell it stands in and shuts nothing behind it
  if (i < 2) { const wa = walkable(a, [m.spawn.x, m.spawn.y, m.spawn.z]), wb = walkable(b, [m.spawn.x, m.spawn.y, m.spawn.z]); let lost = 0, own = 0;
    for (let z = 0; z < a.sz; z++) for (let y = 1; y < a.sy; y++) for (let x = 0; x < a.sx; x++) { const k = wa.idx(x, y, z); if (!wa.seen[k] || wb.seen[k]) continue; let o = 0; for (let d = 0; d < 9 && !o; d++) if (fset.has(x + ',' + (y + d) + ',' + z)) o = 1; if (o) own++; else lost++; }
    st.walk += wa.n; st.own += own; if (lost) say(`${id}: the finish shuts ${lost} cells of the lot a person could walk to (of ${wa.n})`); }
  if (want && i < 3 && floors < 3) draw(b, `${type}-F${floors}-${i}`);
}
for (const [k, s] of Object.entries(by)) { const K = HTYPES[k], R = DETAIL_ST[DETAIL_CUL[K.cul]], flat = s.flat === s.n;
  if (K.up || R.gut === 3) assert(s.chain >= s.n * .9 && !s.gut, k + ': upturned eaves without rain chains');
  else if (flat) assert(s.pipe + s.spout >= s.n * .9, k + ': parapet roofs that do not drain');
  else if (R.gut === 1) assert(s.gut === s.n && s.pipe >= s.n * .95, k + ': pitched roofs without gutters or pipes');
  else assert(!s.gut && !s.pipe && !s.chain, k + ': a finish its tradition does not build'); }
assert(st.added / st.n < 400 && st.ms1 < st.ms0 * 1.15 + 50, 'the finish costs too much');
console.log(Object.entries(by).map(([k, s]) => `${k}: ${s.n} houses (${s.flat} flat), gutters ${s.gut}, pipes ${s.pipe}, chains ${s.chain}, spouts ${s.spout}`).join('\n'));
console.log(`${st.n} houses, ${st.gut} gutter cells, ${st.pipes} pipes, ${st.chains} chains, ${st.spouts} spouts, ${st.plant} cells a tree gave way, the bot walks ${st.walk} cells and gives ${st.own} of them to pipes and chains, ${(st.added / st.n).toFixed(0)} blocks a house, build ${(st.ms0 / st.n).toFixed(1)} → ${(st.ms1 / st.n).toFixed(1)} ms, ${bad} problems`);
assert(calls >= 2 * st.n && st.one > 50, 'the houses did not go through Detail.rain');
console.log(`one pass: ${calls} houses went through Detail.rain; ${st.one} houses built with the law off are, block for block, the houses before the gate`);
// 8. the home and the street: the house of the start screen has its finish since gh HFIN_GH, the neighbours along the home street
//    since world version HFIN_GW; a world of the numbers before keeps houses without it
{
  const { game } = await import('./gen/load.mjs'), { house, land } = await import('./gen/lib.mjs'), W = await game();
  for (const [gh, gw, on] of [[W.HFIN_GH - 1, W.HFIN_GW - 1, 0], [W.HFIN_GH, W.HFIN_GW - 1, 0], [W.HFIN_GH, W.HFIN_GW, 1]]) {
    const h = land(W, { seed: 20261203, type: 'cottage', site: ['town'], biome: 'meadow', nb: 'street', gh, gl: 9, gw });
    assert.strictEqual(!!h.lot.meta.fin, gh >= W.HFIN_GH, `the home of gh ${gh}: ${h.lot.meta.fin ? 'a' : 'no'} finish`);
    let n = 0, f = 0; for (let i = -6; i <= 6; i++) { if (!i) continue; const s = h.L.slot(i); if (!s || s.shop || !s.plan || s.plan.vil) continue; n++; if (W.buildHouse(s.plan, s.P).meta.fin) f++; }
    assert(n >= 3, 'no neighbours to ask'); assert.strictEqual(f, on ? n : 0, `the neighbours of gw ${gw}: ${f} of ${n} have a finish`);
    console.log(`gh ${gh} gw ${gw}: the home ${h.lot.meta.fin ? 'with' : 'without'} a finish, ${f} of ${n} neighbours with one`);
  }
}
assert(bad === 0, 'the finish of lot houses is broken');
console.log('housefin: all ok');
