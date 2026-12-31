// @parts PART=places0,places1,places2,ways
// Kayaks for rent and the current of the rivers (src/game/35_rent.js, Terr.current in 31_terrgeo.js) without a browser:
//   node tools/rent.test.mjs           — checks over many worlds: every place has its jetty over open water, land for the kiosk, moorings
//                                        on the water; the same places whatever is asked first; rivers run one way along their bed
//   node tools/rent.test.mjs list S [site] — the places within R (env, cells) of home in world S
//   env SEEDS (5) and R (960) set the size of the default run, PART its piece: places0..places2 (every third world), ways (the rivers)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
export function load() {
  const ctx = vm.createContext({ console, Math, structuredClone, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, fetch: stub, requestAnimationFrame: () => 0, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, setTimeout,
    Stock: { seen() {} }, FOODS: {}, Lib: stub, Life: { T: 0, h: 12 }, Net: { mute: 0 }, Volc: { reach: () => 1 }, Minimap: {}, BigMap: {}, now: () => performance.now() });
  const files = ['00_util', '08_mats', '19_field', '19_neon', '30_genstore', '30_lv', '31_ecotone', '31_terrain', '31_terrcrag', '31_terrforms', '31_terrgeo', '31_terrlife', '33_flora', '33_species', '33_meet', '34_epoch', '34_settle', '34_settle_plan', '35_marks', '34_vill', '34_weave', '35_rent', '35_roads', '35_span', '35_xing', '35_track', '35_track_prof', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '36_arch', '36_cult', '36_detail', '36_vern', '38_air', '38_port', '38_seaway', '39_edge', '42_plan', '47_venue', '49_dwell', '73_hnav', '73_navi'].filter(f => fs.existsSync(path.join(ROOT, 'src/game', f + '.js')));
  const code = 'const StShare = { on: false, pre: null };\n' + files.map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
  vm.runInContext(VM_FAST + code + '\n;globalThis.X = { Terr, hash2, RENT_G, rentSlot, SLIP_V, SLIP_W, WL0, ROAD, GENV: typeof GENV === "undefined" ? null : GENV };', ctx);
  ctx.X.ctx = ctx; return ctx.X;
}
const X = load(), GW = +(process.env.GW || /GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8'))[1]);
const world = (seed, site) => new X.Terr(seed, 120, 124, { site, gw: GW });
const R = +(process.env.R || 960);
let fails = 0; const bad = (...a) => { fails++; console.log('❌', ...a); };
if (process.argv[2] === 'prof') {
  const T = world(1, ['river']); let t0 = performance.now(), n = 0;
  for (let i = 0; i < 2000; i++) { T.at(3000 + i * 3, 2000); n++; } console.log('at cold', ((performance.now() - t0) / n * 1000).toFixed(1), 'µs');
  t0 = performance.now(); for (let i = 0; i < 2000; i++) T.at(3000 + i * 3, 2000); console.log('at warm', ((performance.now() - t0) / 2000 * 1000).toFixed(1), 'µs');
  { const at = T.at.bind(T); let c = 0, tt = 0; T.at = (x, z) => { c++; const a = performance.now(), r = at(x, z); tt += performance.now() - a; return r; }; const g = T.giants.bind(T); let gc = 0, gt = 0; T.giants = (...a) => { gc++; const b = performance.now(), r = g(...a); gt += performance.now() - b; return r; };
    t0 = performance.now(); T.rents(2500, 3500, 9000, 3600, []); console.log('rents', Math.round(performance.now() - t0), 'ms', c, 'at', Math.round(tt), 'ms', gc, 'giants', Math.round(gt), 'ms'); T.at = at; T.giants = g; }
  t0 = performance.now(); T.rents(2500, 1500, 9000, 2500, []); console.log('rents warm strip', Math.round(performance.now() - t0), 'ms');
  t0 = performance.now(); T.rents(-4000, 5000, 4000, 5480, []); console.log('rents cold strip (17 cells)', Math.round(performance.now() - t0), 'ms');
  process.exit(0);
}
if (process.argv[2] === 'list') {
  const T = world(+(process.argv[3] || 1), [process.argv[4] || 'river']);
  const t0 = performance.now(), L = T.rents(-R, -R, R, R, []); console.log(L.length, 'places', Math.round(performance.now() - t0), 'ms');
  for (const r of L.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))) { const o = [0, 0]; T.current(r.x + r.dx * (r.b + 8), r.z + r.dz * (r.b + 8), o); console.log(r.x, r.z, 'y', r.y, 'dir', r.d, 'water at', r.a, 'current', o.map(v => v.toFixed(2)).join(',')); }
  process.exit(0);
}
// 1. every place is what it should be
let n = 0, riv = 0; const t0 = performance.now(), PART = process.env.PART || '', part = p => !PART || PART === p;
const SEEDS = +(process.env.SEEDS || 5), ALL = []; for (let s = 1; s <= SEEDS; s++) for (const site of [['river'], ['lake']]) ALL.push([s, site]);
const WORLDS = ALL.filter((w, i) => part('places' + i % 3)), MADE = new Map();
for (const [s, site] of WORLDS) {
  const T = world(s * 7919 + 13, site), L = T.rents(-R, -R, R, R, []); MADE.set(s + site[0], [T, L]);
  for (const r of L) {
    n++; const at = (u, v) => T.at(r.x + r.dx * u - r.dz * v, r.z + r.dz * u + r.dx * v);
    if (at(r.b + 6, 0) >= X.WL0 - 1.5 || T.sea) bad('no open water at the end of the jetty', s, site, r.x, r.z);
    for (let k = 0; k < 4; k++) { const [u, v] = X.rentSlot(r.b, k); for (const a of [-8.6, 0, 8.6]) if (at(u + a, v) >= T.wl - 1) bad('a moored kayak aground', s, site, r.x, r.z, k, a); }
    for (const [u, v] of [[-12, -4], [-12, 4], [-5, -4], [-5, 4]]) { const h = at(u, v); if (h < X.WL0 - 1.5 || T.flat > 0 || T.rd) bad('the kiosk stands on water, a road or a town', s, site, r.x, r.z); }
    const o = [0, 0]; T.current(r.x + r.dx * (r.b + 8), r.z + r.dz * (r.b + 8), o); if (Math.hypot(o[0], o[1]) > .3) riv++;
  }
  // the same places whatever is asked first: a fresh world asked cell by cell in another order
  const T2 = world(s * 7919 + 13, site), L2 = []; for (let gz = Math.floor((R - 40) / X.RENT_G); gz >= Math.floor((-R - 40) / X.RENT_G); gz--) for (let gx = Math.floor((R + 40) / X.RENT_G); gx >= Math.floor((-R - 40) / X.RENT_G); gx--) T2.rents(gx * X.RENT_G, gz * X.RENT_G, gx * X.RENT_G + X.RENT_G - 1, gz * X.RENT_G + X.RENT_G - 1, L2);
  const key = l => l.map(r => r.key + ':' + r.x + ',' + r.z + ',' + r.d).sort().join(' ');
  const inR = r => r.x + 40 >= -R && r.x - 40 <= R && r.z + 40 >= -R && r.z - 40 <= R;
  if (key(L) !== key([...new Map(L2.filter(inR).map(r => [r.key, r])).values()])) bad('places depend on the order of the questions', s, site);
}
if (WORLDS.length) console.log(`${n} places in ${WORLDS.length} worlds (${riv} on a river), ${Math.round(performance.now() - t0)} ms`);
if (n < WORLDS.length / 4) bad('too few places', n);
// 1b. the slipways beside the places (gw SLIP_GW): dry bank along them inland, open water beyond their end for a boat, clear of the moorings
if (WORLDS.length) {
  let ns = 0, nr = 0;
  for (const [s, site] of WORLDS) {
    const [T, L] = MADE.get(s + site[0]);
    for (const r of L) {
      nr++; if (!r.sl) continue; ns++; const at = (u, v) => T.at(r.x + r.dx * u - r.dz * v, r.z + r.dz * u + r.dx * v);
      if (Math.abs(r.sl) !== X.SLIP_V) bad('a slipway off its side of the jetty', s, site, r.x, r.z, r.sl);
      for (const e of [-X.SLIP_W, 0, X.SLIP_W]) {
        for (const u of [-24, -12]) { const h = at(u, r.sl + e); if (h < X.WL0 - 1 || T.rd || T.sea) bad('the top of a slipway is not on dry land', s, site, r.x, r.z, u, e); }
        for (const u of [r.b + 10, r.b + 24]) if (at(u, r.sl + e) >= T.wl - 1.2) bad('no open water beyond a slipway', s, site, r.x, r.z, u, e);
      }
    }
  }
  console.log(`${ns} of ${nr} places have a slipway`); if (!ns) bad('no slipway anywhere');
}
// 2. the river of the home scene runs one way along its whole bed, fastest in the middle
if (part('ways')) for (let s = 1; s <= 40; s++) {
  const T = world(s * 104729 + 7, ['river']); if (!T.wR) continue; const o = [0, 0];
  let dir = 0, mid = 0, edge = 0;
  for (let i = -60; i <= 60; i += 6) {
    const along = T.rv ? [T.rx(i * 8) , i * 8] : [i * 8 + T.lx / 2, T.river(i * 8 + T.lx / 2)], [x, z] = along;
    T.current(x, z, o); const v = Math.hypot(o[0], o[1]); if (v < 1) continue; mid += v;
    const f = T.rv ? Math.sign(o[1]) : Math.sign(o[0]); if (dir && f !== dir) bad('the home river turns back', s, i); dir = f;
    T.current(T.rv ? x + 15 : x, T.rv ? z : z + 15, o); edge += Math.hypot(o[0], o[1]);
  }
  if (mid && edge >= mid) bad('the current is not faster in the middle', s);
}
// 3. a far river (geography): one way over a stretch, along the bed
if (part('ways')) {
  let checked = 0, far = 0;
  for (let s = 1; s <= 30 && checked < 6; s++) {
    const T = world(s * 31337 + 1, []), o = [0, 0];
    for (let k = 0; k < 400 && checked < 6; k++) {
      const x = 3000 + (k % 20) * 211, z = -3000 + Math.floor(k / 20) * 307; T.at(x, z); if (!(T.grd < T.grw * .5)) continue;
      T.current(x, z, o); const v0 = [o[0], o[1]]; if (Math.hypot(...v0) < 1) continue;
      let px = x, pz = z, ok = true, q = v0; for (let i = 0; i < 40; i++) { T.current(px, pz, o); const v = Math.hypot(o[0], o[1]); if (v < .2) break; if (o[0] * q[0] + o[1] * q[1] < 0) { ok = false; break; } q = [o[0], o[1]]; px += o[0] / v * 6; pz += o[1] / v * 6; }   // a river may bend round, but never turns back from one step to the next
      if (!ok) bad('a far river turns back within 240 cells', s, x, z); checked++;
      for (const r of T.rents(x - 700, z - 700, x + 700, z + 700, [])) { far++; const o2 = [0, 0]; T.current(r.x + r.dx * (r.b + 8), r.z + r.dz * (r.b + 8), o2); if (T.at(r.x + r.dx * (r.b + 6), r.z + r.dz * (r.b + 6)) >= T.wl - 1) bad('a far place without water in front', s, r.x, r.z); }
    }
  }
  console.log(checked, 'far rivers followed,', far, 'places by them');
  if (!far) bad('no places by the far rivers');
}
console.log(fails ? `❌ ${fails} failures` : '✅ all good'); process.exit(fails ? 1 : 0);
