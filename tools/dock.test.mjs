// Seaplane docks without a browser (src/game/38_dock.js with 38_air.js in a Node vm): node tools/dock.test.mjs
// In worlds with islands: the docks stand on deep water off the shore of an island or a port town (not in a settlement, wholly in their
// region), the same when asked again in another order; the seaplanes of their routes are pushed off the pier, taxi, take off and land on the
// water of the lane, fly clear of the ground, end at the mooring of the other dock; the pier reaches the door of a moored seaplane.
import { load } from './air.mjs';
const X = load(); let bad = 0; const fail = m => { if (bad++ < 25) console.log('FAIL', m); };
// the moored seaplane's door, sill and floats where the pier and its steps expect them (AIRC.sea)
{ const { AIRC } = await import('../build/items/96_town_air.mjs'), P = AIRC.sea;
  if (Math.abs(X.DOCK_SV + ((P.door[0] + P.door[1]) / 2 - P.D / 2) / 4 - X.DOCK_DOOR) > .01) fail('the door is not at DOCK_DOOR');
  if (P.floor / 4 !== X.DOCK_FL || P.gear.floats[2] / 4 !== X.DOCK_FT) fail('the sill or the floats are not at DOCK_FL / DOCK_FT');
  if (X.AIR_K.sea.sv !== X.DOCK_SV) fail('the mooring is not at AIR_K.sea.sv');
  if ((P.gear.floats[0] + P.gear.floats[1]) / 4 >= 20) fail('the float would hit the pier at u + 20'); }
// worlds and regions known to have docks (found by node tools/air.mjs docks); every one is checked fully
const W = [[20276977, [[-2, 0], [-1, 0]]], [20261139, [[-1, -5], [0, -5]]]];   // two shore towns; two islands
let docks = 0, routes = 0, flights = 0, clr = 1e9, islands = 0;
const deep = (T, x, z) => { T.q = 0; return T.nat(x, z) < X.WL0 - 3 && !T.pool; };
for (const [seed, regs] of W) {
  const T = new X.Terr(seed, 120, 124, { site: ['town'], gw: X.DOCK_GW });
  for (const [rx, rz] of regs) {
    const D = X.Air.dsite(T, rx, rz); if (!D) { fail(`seed ${seed} region ${rx},${rz}: no dock`); continue; } docks++;
    if (D.s.isl) islands++; if (!D.s.isl && !D.s.sea) fail(`${D.name}: not an island or a port`);
    if (D.x0 < rx * X.AIR_G || D.z0 < rz * X.AIR_G || D.x1 >= (rx + 1) * X.AIR_G || D.z1 >= (rz + 1) * X.AIR_G) fail(`${D.name}: out of its region`);
    for (let v = X.DOCK_V0 + 10; v <= X.DOCK_SV + 50; v += 30) for (let u = -X.DOCK_UL + 20; u <= X.DOCK_UL - 20; u += 40) { const [x, z] = X.Air.xz(D, u, v); if (!deep(T, x, z)) fail(`${D.name}: shallow at ${u},${v}`); }
    { const [x, z] = X.Air.xz(D, 0, D.vs + 2); T.q = 0; if (T.nat(x, z) < X.WL0) fail(`${D.name}: the pier does not reach the shore`); }
    for (const q of X.Settle.over(T, D.x0, D.z0, D.x1, D.z1, [])) for (let v = X.DOCK_V0; v <= X.DOCK_SH + 20; v += 20) for (let u = -X.DOCK_UL; u <= X.DOCK_UL; u += 40) { const [x, z] = X.Air.xz(D, u, v); if (Math.hypot(x - q.x, z - q.z) < q.R) { fail(`${D.name}: in ${q.name}`); u = v = 1e9; } }
    if (X.Air.dat(T, D.x, D.z) !== D) fail(`${D.name}: Air.dat does not find it`);
    for (let k = 0; k < 4; k++) {
      const R = X.Air.route(T, D, k); if (!R) continue; routes++;
      if (R.ty !== 'sea' || !R.A.dock || !R.B.dock) fail(`${D.name}: route ${k} is not a seaplane route between docks`);
      for (const p of [R.ab, R.ba]) {
        flights++; if (!(p.tOff > 0 && p.tTd > p.tOff && p.dur > p.tTd)) fail(`flight phases ${p.tOff} ${p.tTd} ${p.dur}`);
        let ymax = 0; for (let i = 0; i < p.n; i++) {
          ymax = Math.max(ymax, p.y[i]);
          if (p.gnd[i]) { if (Math.abs(p.y[i] - X.WL0) > .01) fail(`${D.name}: on the water at ${p.y[i]}`); if (!deep(T, p.x[i], p.z[i])) { fail(`${D.name} → ${p.B.name}: taxiing on shallow water or land at ${i * .25} s`); break; } }
          else if (i * .25 > p.tOff + 6 && i * .25 < p.tTd - 9 && i % 4 === 0) { T.q = 0; const c = p.y[i] - T.nat(p.x[i], p.z[i]); clr = Math.min(clr, c); if (c < 40) fail(`${D.name} → ${p.B.name}: ${Math.round(c)} cells over the ground`); }
          if (i && Math.abs(p.yaw[i] - p.yaw[i - 1]) > .5) fail('yaw jump');
        }
        if (ymax > X.WL0 + 600) fail('too high: ' + ymax);
        const e = p.n - 1, [ex, ez] = X.Air.xz(p.B, X.AIR_ST[p.sb], X.DOCK_SV); if (Math.hypot(p.x[e] - ex, p.z[e] - ez) > 1) fail('the flight ends off the mooring');
        const [sx, sz] = X.Air.xz(p.A, X.AIR_ST[p.sa], X.DOCK_SV); if (Math.hypot(p.x[0] - sx, p.z[0] - sz) > 1) fail('the flight starts off the mooring');
      }
    }
  }
  // the same docks when asked in another order (a fresh world)
  const T2 = new X.Terr(seed, 120, 124, { site: ['town'], gw: X.DOCK_GW });
  for (const [rx, rz] of regs.slice().reverse()) { const a = X.Air.dsite(T, rx, rz), b = X.Air.dsite(T2, rx, rz); if (!!a !== !!b || a && `${a.x},${a.z},${a.nx},${a.nz},${a.vs}` !== `${b.x},${b.z},${b.nx},${b.nz},${b.vs}`) fail(`seed ${seed} ${rx},${rz}: not deterministic`); }
  // before DOCK_GW there are none
  const T0 = new X.Terr(seed, 120, 124, { site: ['town'], gw: X.DOCK_GW - 1 }); if (X.Air.dsite(T0, regs[0][0], regs[0][1])) fail('a dock in an older world');
}
console.log(`${docks} docks, ${routes} routes, ${flights} flights; the lowest ${Math.round(clr)} cells over the ground`);
if (!routes) fail('no seaplane route');
if (islands < 2) fail('the island docks are gone: ' + islands);
if (bad) { console.log(bad, 'failures'); process.exit(1); }
console.log('✓ seaplane docks: on deep water off the shore, deterministic, flights from mooring to mooring on the water');
