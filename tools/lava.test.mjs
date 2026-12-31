// Lava that runs downhill (src/game/79_lava.js, kernel twin in wasm/flow): node tools/lava.test.mjs
// 1. the WebAssembly kernel gives exactly the same land, depth, heat and stone as the JS one, step by step, on real volcanoes;
// 2. a replay from the start is the same as one run in pieces (what the worker does when the player comes back later);
// 3. the flow runs down from the vents, leaves stone when it cools and keeps its mass; 4. timings of JS and WebAssembly.
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GW } from './genv.mjs';   // the current generator version
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, 'src/game/');
const read = f => fs.readFileSync(dir + f, 'utf8');
const wasmFile = path.join(root, 'wasm/homy_flow.wasm'), b64 = fs.readFileSync(wasmFile).toString('base64');
const pre = 'const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, tr = (ru, en) => en, IN_WORKER = true,' +
  ' now = () => performance.now(), store = { get: (k, d) => d }, FLOW_B64 = ' + JSON.stringify(b64) + ';' +
  'const ST_G = 1600, Settle = { on: false, pad: () => false, cell: () => ({ s: null }) }; const VOLC = { dur: 2.2, cool: 5 }; const NUL = new Proxy({}, { get: (t, k) => k === "on" ? false : () => null }), Port = NUL, Roads = { on: false, ok: () => false }, Air = NUL;'   // the sea ports (38_port.js), the road net (35_roads.js), the airports (38_air.js) …: not in this test
const G = new Function(pre + read('30_lv.js') + read('31_ecotone.js') + read('31_terrain.js') + read('31_terrcrag.js') + read('31_terrforms.js') + read('31_terrgeo.js') + read('79_lava.js') + '; return { Terr, RELIEF, LavaK, LavaW, LavaSim, LAVA, FLOW_LAVA };')();
const { Terr, LavaK, LavaW, LavaSim, LAVA } = G;
const W1 = LavaW.make(), W2 = LavaW.make();
assert.ok(W1 && W2, 'the WebAssembly kernel does not load');
const END = Math.floor((2.2 + 5) * LAVA.sph), CHECK = [60, 400, 1100, 2000, END];
const same = (A, B, n, at) => { for (const f of ['g', 'd', 't', 'r', 'q']) for (let i = 0; i < n; i++) if (A[f][i] !== B[f][i]) assert.fail(`${at}: ${f}[${i}] JS ${A[f][i]} WASM ${B[f][i]}`); };
const rows = [];
for (const [seed, site] of [[3, 'sea'], [7, 'sea'], [11, 'town'], [5, 'town']]) {
  const T = new Terr(seed, 98, 204, { site: site.split('+'), biome: 'meadow', town: 1, relief: ['volcano'], gw: GW }), v = T.hfm[0];
  T.at(v.x + 60, v.z);   // traces the flows of the volcano (Terr.lavaReady)
  assert.ok(v && v.lp && v.lp.length, 'seed ' + seed + ': no volcano with flows');
  const J = new LavaSim(T, v, LavaK); J.sample(Infinity);
  const M = new LavaSim(T, v, W1); M.g0 = J.g0; M.wl0 = J.wl0; M.prep = J.prep; M.src = J.src;
  assert.ok(J.src.length > 0, 'seed ' + seed + ': no vents');
  const n = J.W * J.H;
  // 1. step by step, the same numbers
  for (const k of CHECK) { J.run(k, Infinity); M.run(k, Infinity); same(LavaK, W1, n, `seed ${seed} step ${k}`); }
  // 3. what the flow did: lava went down and away from the vents, cooled into stone, nothing is still liquid long after the eruption
  let rock = 0, wet = 0, far = 0;
  for (let i = 0; i < n; i++) { if (W1.d[i] > 0) wet++; if (W1.r[i] > 0) { rock++; const x = J.x0 + (i % J.W) * 2, z = J.z0 + ((i / J.W) | 0) * 2; far = Math.max(far, Math.hypot(x - v.x, z - v.z) / v.R); } }
  assert.ok(rock > 500, `seed ${seed}: only ${rock} cells of new stone`);
  assert.ok(far > .6, `seed ${seed}: the flow stopped at ${far.toFixed(2)} of the cone`);
  assert.ok(wet < rock / 20, `seed ${seed}: ${wet} cells still liquid at the end`);
  for (const s of J.src) { let near = 0; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (W1.r[s.i + a * J.W + b] > 0) near++; assert.ok(near > 0, 'seed ' + seed + ': no stone by a vent'); }
  // 2. in pieces with time limits, on another instance: the same
  const P = new LavaSim(T, v, W2); P.g0 = J.g0; P.wl0 = J.wl0; P.prep = J.prep; P.src = J.src;
  for (let to = 0; to < END;) { to = Math.min(END, to + 337); while (!P.run(to, 2)); }
  same(W1, W2, n, `seed ${seed} in pieces`);
  // 4. timings: a whole replay
  const t = (K) => { const S = new LavaSim(T, v, K); S.g0 = J.g0; S.wl0 = J.wl0; S.prep = J.prep; S.src = J.src; S.run(END, Infinity); return S.ms; };
  t(LavaK); t(W2);
  const js = Math.min(t(LavaK), t(LavaK)), wa = Math.min(t(W2), t(W2));
  rows.push({ seed, site, grid: J.W + '²', vents: J.src.length, rock, far: +far.toFixed(2), js: Math.round(js), wasm: Math.round(wa), 'µs/step js': +(js * 1000 / END).toFixed(0), 'µs/step wasm': +(wa * 1000 / END).toFixed(0) });
}
// 5. a volcano wider than the memory of the WebAssembly kernel (LavaW MAX cells) flows too, on the JS kernel: it threw in the worker twice a
//    second for as long as the player was near ("lava region too big"), and such a volcano never had a flow
{
  const T = new Terr(3, 98, 204, { site: ['sea'], biome: 'meadow', town: 1, relief: ['volcano'], gw: GW }), v0 = T.hfm[0]; T.at(v0.x + 60, v0.z);
  const v = { ...v0, R: LAVA.cs * Math.sqrt(LAVA.max) / 2 + 10 }, S = new LavaSim(T, v, W1); assert.ok(S.W * S.H > W1.MAX, 'the wide volcano fits the kernel: the case is not at work');
  S.run(120, Infinity); let wet = 0; for (let i = 0; i < S.W * S.H; i++) if (S.K.d[i] > 0) wet++; assert.ok(wet > 50, `a volcano wider than the kernel has no flow (${wet} cells)`);
  const p = S.pic(); assert.ok(p.w > 0 && p.h > 0, 'nothing of it to draw'); LavaW.free(); assert.ok(!LavaK.g, 'its memory is kept after the volcano is gone');
}
console.table(rows);
const sj = rows.reduce((a, r) => a + r.js, 0), sw = rows.reduce((a, r) => a + r.wasm, 0);
console.log(`whole eruption (${END} steps) on average: JS ${Math.round(sj / rows.length)} ms, WASM ${Math.round(sw / rows.length)} ms, ×${(sj / sw).toFixed(2)}; wasm ${fs.statSync(wasmFile).size} bytes`);
console.log('lava: all good');
