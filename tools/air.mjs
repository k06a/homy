// Airports without a browser: Terr + Settle + Roads + Air (src/game/38_air.js) in a Node vm.
//   node tools/air.mjs map <file.ppm> [seed]   — a picture of a region around the first airport found
//   node tools/air.mjs test                    — over many seeds: placement rules, roads kept off the field, flights, determinism
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
import { GW } from './genv.mjs';   // the current generator version
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
export function load() {
  const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, fetch: stub, requestAnimationFrame: () => 0, tr: (ru, en, ...a) => en.replace(/\{(\d)\}/g, (m, i) => a[i]), trk: (ru, en) => en, loc: s => s, setTimeout,
    Stock: { seen() {} }, FOODS: {}, Lib: stub, Life: { T: 0, h: 12 }, Net: { mute: 0 }, Volc: { reach: () => 1 }, Minimap: {}, BigMap: {}, StShare: { on: false, pre: null }, structuredClone, now: () => performance.now() });   // StShare: the street cells the page shares with the workers (32_land.js), not here
  const files = ['00_util', '08_mats', '19_field', '19_neon', '30_genstore', '30_lv', '30_outline', '31_ecotone', '31_terrain', '31_terrcrag', '31_terrforms', '31_terrgeo', '31_terrlife', '33_flora', '33_species', '33_meet', '34_epoch', '34_settle', '34_settle_plan', '35_marks', '34_vill', '34_weave', '35_roads', '35_span', '35_xing', '35_track', '35_track_prof', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '36_arch', '36_cult', '36_detail', '36_vern', '38_air', '38_airslot', '38_dock', '38_port', '38_seaway', '39_edge', '42_plan', '47_venue', '49_dwell', '73_hnav', '73_navi'];
  const code = files.map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
  vm.runInContext(VM_FAST + code + '\n;const ckey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);\nglobalThis.X = { Terr, Settle, Roads, Air, ST_G, LG, AIR_G, AIR_UL, AIR_V0, AIR_V1, AIR_ST, AIR_SV, AIR_K, AIR_DOOR, AIR_RL, AIR_TW, AIR_TX, DOCK_SV, DOCK_SH, DOCK_UL, DOCK_V0, DOCK_V1, DOCK_DOOR, DOCK_FL, DOCK_FT, DOCK_DY, WL0, hash2, getWL: () => WL };', ctx);
  return ctx.X;
}
const ppm = (file, W, H, img) => fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), img]));
const world = (X, seed) => new X.Terr(seed, 120, 124, { site: ['town'], gw: GW });
// the airports of the regions around the home
function airports(X, T, r) { const out = []; for (let rz = -r; rz < r; rz++) for (let rx = -r; rx < r; rx++) { const A = X.Air.site(T, rx, rz); if (A) out.push(A); } return out; }
const cmd = process.argv[1].endsWith("air.mjs") ? process.argv[2] : null;
if (cmd === 'map') {
  const X = load(), seed = +(process.argv[4] || 20261139), T = world(X, seed); let t0 = performance.now();
  const L = airports(X, T, 2); console.log('airports', L.length, Math.round(performance.now() - t0), 'ms'); const A = L[0]; if (!A) process.exit(0);
  const W = 900, span = +(process.argv[5] || 2400), sc = span / W, cx = A.x + A.nx * 150, cz = A.z + A.nz * 150, img = Buffer.alloc(W * W * 3), I = new Proxy({}, { get: (o, k) => k });
  const col = { rwy: [60, 62, 68], taxi: [75, 77, 82], conc: [169, 166, 158], line: [240, 238, 226], yel: [242, 194, 48], floor: [221, 216, 204], walk: [201, 196, 184], curb: [140, 140, 136] };
  t0 = performance.now();
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = Math.round(cx + (i - W / 2) * sc), z = Math.round(cz + (j - W / 2) * sc); T.q = 0; const h = T.at(x, z), wl = Math.max(T.pool, X.getWL()); let c;
    const Q = X.Air.at(T, x, z), uv = Q && X.Air.uv(Q, x, z), s = Q && Math.abs(uv[0]) <= X.AIR_UL && uv[1] >= Q.v0 && uv[1] <= X.AIR_V1 ? X.Air.surf(I, uv[0], uv[1], 1, Q.rv) : 0;
    if (s) c = col[s]; else if (T.rd) c = T.rd === 5 ? [235, 215, 150] : T.rd === 1 ? [150, 120, 80] : T.rd === 2 ? [70, 70, 76] : [230, 150, 40];
    else if (h < wl) c = [60, 130, 200]; else { const k = Math.min(1, Math.max(0, (h - 60) / 120)); c = T.flat > .99 ? [200, 190, 170] : T.m > .3 ? [140 + k * 80, 135 + k * 80, 130 + k * 80] : [90 + k * 60, 160 - k * 30, 80 + k * 40]; }
    const o = (j * W + i) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2];
  }
  console.log('map', Math.round(performance.now() - t0), 'ms', 'airport', A.name, A.x, A.z, A.y, 'n', A.nx, A.nz); ppm(process.argv[3], W, W, img);
}
if (cmd === 'test') {
  const X = load(); let bad = 0, n = 0, fl = 0, regs = 0, clr = 1e9; const fail = m => { bad++; console.log('FAIL', m); }; const dur = [], ty = {}, lines = new Set();
  // the stairs of a stand reach the front door of every type: its middle stands at sv (AIR_K) so that the door is at AIR_DOOR
  { const { PLANE } = await import('../build/items/96_town.mjs'), { AIRC } = await import('../build/items/96_town_air.mjs');
    for (const [k, P] of [['jet', PLANE], ['prop', AIRC.prop]]) { const d = X.AIR_K[k].sv + ((P.door[0] + P.door[1]) / 2 - P.D / 2) / 4; if (Math.abs(d - X.AIR_DOOR) > .01) fail(`${k}: the door at ${d}, the stairs at ${X.AIR_DOOR}`); if (P.floor !== 40) fail(`${k}: the sill is not at the top of the stairs`); } }
  for (let k = 0; k < (+process.env.N || 6); k++) {
    const seed = 20261139 + k * 7919, T = world(X, seed), t0 = performance.now(), L = airports(X, T, 2); regs += 16; n += L.length;
    const ms = performance.now() - t0;
    for (const A of L) {
      // the field is level, dry and free of roads and other settlements
      for (let v = X.AIR_V0; v <= X.AIR_V1; v += 37) for (let u = -X.AIR_UL; u <= X.AIR_UL; u += 61) {
        const [x, z] = X.Air.xz(A, u, v); T.q = 0; const h = T.at(x, z);
        if (Math.abs(h - A.y) > .01) fail(`seed ${seed} ${A.name}: height ${h} != ${A.y} at ${u},${v}`);
        if (T.rd) fail(`seed ${seed} ${A.name}: road ${T.rd} on the field at ${u},${v}`);
        if (h < X.getWL()) fail(`seed ${seed} ${A.name}: water on the field`);
        const s = X.Settle.at(T, x, z); if (s && Math.hypot(x - s.x, z - s.z) < s.R) fail(`seed ${seed} ${A.name}: inside settlement ${s.name}`);
      }
      // the road from the town ends at the forecourt
      const r = X.Air.road(T, A); X.Roads.prof(T, T._rn, r); if (Math.hypot(r.px[r.n - 1] - A.fx, r.pz[r.n - 1] - A.fz) > 2) fail(`seed ${seed} ${A.name}: the road ends ${r.px[r.n - 1]},${r.pz[r.n - 1]}`);
      if (Math.abs(r.hy[r.n - 1] - A.y) > .5) fail(`seed ${seed} ${A.name}: road height at the kerb ${r.hy[r.n - 1]} vs ${A.y}`);
      // flights to the neighbours
      for (let d = 0; d < 4; d++) { const R = X.Air.route(T, A, d); if (!R) continue; fl++;
        for (const p of [R.ab, R.ba]) { dur.push(p.dur); if (!(p.tOff > 0 && p.tTd > p.tOff && p.dur > p.tTd)) fail(`seed ${seed} flight phases ${p.tOff} ${p.tTd} ${p.dur}`);
          let vmax = 0, ymax = 0, bmax = 0; for (let i = 1; i < p.n; i++) { const v = Math.hypot(p.x[i] - p.x[i - 1], p.z[i] - p.z[i - 1]) / .25; vmax = Math.max(vmax, v); ymax = Math.max(ymax, p.y[i]); bmax = Math.max(bmax, Math.abs(p.bnk[i])); if (Math.abs(p.yaw[i] - p.yaw[i - 1]) > .5) fail(`seed ${seed} yaw jump ${i}`); }
          if (vmax > 300) fail(`seed ${seed} speed ${vmax}`); if (ymax > 1100) fail(`seed ${seed} height ${ymax}`);
          // clear of the ground in the air, away from the ends (where it climbs out of and glides into the airports)
          for (let i = 0; i < p.n; i += 4) { if (p.gnd[i] || i * .25 < p.tOff + 6 || i * .25 > p.tTd - 9) continue; T.q = 0; const g = T.nat(p.x[i], p.z[i]), c = p.y[i] - g; clr = Math.min(clr, c); if (c < 50) fail(`seed ${seed} ${A.name}: ${Math.round(c)} cells over the ground at ${i * .25} s`); }
          const e = p.n - 1, [ex, ez] = X.Air.xz(p.B, X.AIR_ST[p.sb], X.AIR_K[R.ty].sv); if (Math.hypot(p.x[e] - ex, p.z[e] - ez) > 1) fail(`seed ${seed} flight ends off the stand`);
          if (p.ty !== R.ty) fail(`seed ${seed} the flight is not of the route's type`);
        }
        ty[R.ty] = (ty[R.ty] || 0) + 1; lines.add(R.al.code); if (!/^[A-Z]{2} \d{3}$/.test(X.Air.fno(R, 1, R.B))) fail('flight number ' + X.Air.fno(R, 1, R.B));
      }
    }
    console.log('seed', seed, 'airports', L.length, Math.round(ms), 'ms', L.map(A => `${A.name}(${A.s.kind})`).join(' '));
  }
  // determinism: the same world twice, asked in a different order
  { const a = world(X, 777), b = world(X, 777), A = airports(X, a, 2), B = []; for (let rz = 1; rz >= -2; rz--) for (let rx = 1; rx >= -2; rx--) { const q = X.Air.site(b, rx, rz); if (q) B.push(q); }
    const sig = q => `${q.key}:${q.x}:${q.z}:${q.y}:${q.nx}:${q.nz}`; if (A.map(sig).sort().join() !== B.map(sig).sort().join()) fail('not deterministic'); }
  dur.sort((a, b) => a - b);
  if (!ty.jet || !ty.prop) fail('both jets and turboprops fly: ' + JSON.stringify(ty)); if (lines.size < 4) fail('airlines ' + lines.size);
  console.log(bad ? `${bad} failures` : '✓', `${n} airports in ${regs} regions, ${fl} routes (${JSON.stringify(ty)}, ${lines.size} airlines), flight ${Math.round(dur[0] || 0)}..${Math.round(dur[dur.length - 1] || 0)} s, lowest ${Math.round(clr)} cells over the ground`);
  process.exit(bad ? 1 : 0);
}
