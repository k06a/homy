// Windmills and wind farms without a browser (src/game/35_mill.js, 77_mill.js): node tools/mill.test.mjs
// Over several worlds (SEEDS, R: the half side of the land looked at):
//  1) there are mills by villages and wind farms, of several kinds, the same on a second run of the generator, none in a world older
//     than MILL_GW;
//  2) every machine stands where one may: on dry natural ground, off the ways and outside every settlement; a village mill within a
//     short walk of its own village; the kind is the one its culture built;
//  3) what is drawn stands: the floor under it, a tower whole from the floor to the curb with room inside;
//  4) THE ROOM OF THE SAILS: whatever the wind, nothing of the drawn land (ground, trees, houses, the mill's own tower and stage) is
//     in the space the rotor sweeps (Mill.at for every heading of the head);
//  5) the turbines of a farm stand in a row across the prevailing wind of the world, at least 2.5 rotor diameters apart (the rule of
//     thumb of wind farm layout: 3 to 5 across the wind), and none in the wake of another.
import { game, land, vox } from './gen/lib.mjs';
const W = await game(), fails = [], bad = (...m) => { fails.push(m.join(' ')); if (fails.length < 60) console.log('✗', ...m); };
const { MILL_GW, MILL, MILL_KIND, MILL_TW, MillGen, Mill, Wind, Settle } = W, TAU = Math.PI * 2;
const seeds = (process.env.SEEDS || '20261129,777777,31337,8080,2026,99').split(',').map(Number), R = +(process.env.R || 6000), tot = {}; let nm = 0, nf = 0;
for (const [cu, want] of [['dutch', ['dutch']], ['hanse', ['dutch']], ['frontier', ['pump']], ['pueblo', ['pump']], ['cycladic', ['medit']], ['andalus', ['medit']], ['slavic', ['post', 'dutch']], ['svea', ['post', 'dutch']], ['fachwerk', ['post', 'tower']]]) {
  const got = new Set(); for (let i = 0; i < 20; i++) got.add(MillGen.kindOf({ kind: 0, cu }, (i + .5) / 20));
  if ([...got].sort().join() !== want.slice().sort().join()) bad('the culture', cu, 'builds', [...got].join(), 'for', want.join());
  if (MillGen.kindOf({ kind: 3, cu }, .3)) bad('a city of', cu, 'has a mill at its edge');
}
for (const seed of seeds) {
  const t0 = Date.now(), h = land(W, { seed, gw: MILL_GW }), L = h.L, T = L.T, A = T.mills(-R, -R, R, R, []);
  const sig = a => JSON.stringify(a.map(r => [r.kind, r.key, r.ms.map(m => [m.x, m.y, m.z])]));
  if (sig(A) !== sig(new W.Land(seed | 0, h.lot, null, L.opt).T.mills(-R, -R, R, R, []))) bad(seed, 'the sites differ on a second run');
  if (seed === seeds[0]) { const old = land(W, { seed, gw: MILL_GW - 1 }); if (old.L.T.mills(-R, -R, R, R, []).length) bad(seed, 'a world of version', MILL_GW - 1, 'has mills'); }
  // a tile does not wait for a far place: the row of a farm is sited (the whole land under every turbine) only for a box its plan
  // can reach, and the plan (the natural land alone) holds every turbine the siting gives
  { const T2 = new W.Land(seed | 0, h.lot, null, L.opt).T; T2.mills(-300, -300, 300, 300, []);
    for (const key of (T2.wfc || new Map()).keys()) { const gx = Math.floor(key / 65536) - 32768, gz = key % 65536 - 32768, P = T2.farmPlan(gx, gz); if (!P || P.x0 > 300 || P.x1 < -300 || P.z0 > 300 || P.z1 < -300) bad(seed, 'a box at the home sited the farm of the cell', gx, gz, 'whose row cannot reach it'); }
    for (const r of A) if (r.kind === 'turbine') { const gx = Math.floor(r.key / 65536) - 32768, gz = r.key % 65536 - 32768, P = T.farmPlan(gx, gz); if (!P || r.x0 < P.x0 || r.x1 > P.x1 || r.z0 < P.z0 || r.z1 > P.z1) bad(seed, 'the farm of the cell', gx, gz, 'leaves the box of its plan'); } }
  const wd = Wind.dirOf(T.s), wx = Math.cos(wd), wz = Math.sin(wd), all = Settle.over(T, -R - 2000, -R - 2000, R + 2000, R + 2000, []);
  for (const r of A) {
    const K = MILL_KIND[r.kind], P = MILL_TW[r.kind]; tot[r.kind] = (tot[r.kind] || 0) + 1; if (r.kind === 'turbine') nf++; else nm++;
    r.ms.forEach((m, i) => {
      const name = `${seed} ${r.kind} ${i} at ${m.x},${m.z}`, g = T.at(m.x, m.z);
      if (T.rd || T.sea || T.pool || T.run) bad(name, 'stands on a way or in water');
      if (Math.abs(g - m.y) > K.tol + 2) bad(name, 'its floor', m.y, 'is far from the land', g.toFixed(1));
      let own = null; for (const s of all) { const d = Math.hypot(m.x - s.x, m.z - s.z); if (d < s.R + K.r0) bad(name, 'stands inside a settlement at', s.x, s.z); if (r.kind !== 'turbine' && d < s.R + K.r0 + 420 && (!own || d - s.R < own.d)) own = { s, d: d - s.R }; }
      if (r.kind !== 'turbine') { if (!own) bad(name, 'has no village within a walk'); else if (i === 0 && MillGen.kindOf(own.s, 0) === '' && MillGen.kindOf(own.s, .99) === '') bad(name, 'stands by a settlement whose culture builds no mill'); }
      // what is drawn
      if (!vox(L, m.x, m.y, m.z)) bad(name, 'has no floor under it');
      if (P) { const a = m.a + Math.PI / 4; let gap = 0; for (let j = 1; j <= P.hb; j++) { const q = MillGen.rad(P, j) - 1; if (!vox(L, Math.round(m.x + Math.cos(a) * q), m.y + j, Math.round(m.z + Math.sin(a) * q))) gap++; } if (gap) bad(name, 'its wall has', gap, 'holes between the floor and the curb');
        if (vox(L, m.x, m.y + 8, m.z) || vox(L, m.x + 6, m.y + 8, m.z)) bad(name, 'has no room inside'); }
      // the room of the sails, whatever the wind
      let hit = 0, first = null;
      for (let k = 0; k < 12; k++) for (let q = 5; q <= K.R + 1; q += 2) for (let f = 0, df = 1.6 / q; f < TAU; f += df) {
        const p = Mill.at(r.kind, m, k / 12 * TAU, q, f), id = vox(L, Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]));
        if (id) { hit++; if (!first) first = [k, q, (p[1] - m.y) | 0, (Math.hypot(p[0] - m.x, p[2] - m.z)) | 0, id]; }
      }
      if (hit) bad(name, 'the rotor sweeps through', hit, 'blocks, the first at heading', first[0], 'radius', first[1], first[2], 'cells up', first[3], 'from the axis, block', first[4], JSON.stringify(L.pal[first[4]] || ''));
    });
    if (r.kind === 'turbine') {
      const q = r.ms.map(m => ({ u: -m.x * wz + m.z * wx, v: m.x * wx + m.z * wz })).sort((a, b) => a.u - b.u), D = K.R * 2;
      for (let i = 1; i < q.length; i++) { if (q[i].u - q[i - 1].u < 2.5 * D) bad(seed, 'farm at', r.x, r.z, 'turbines', (q[i].u - q[i - 1].u).toFixed(0), 'cells apart across the wind (2.5 D =', 2.5 * D, ')'); if (Math.abs(q[i].v - q[i - 1].v) > 170) bad(seed, 'farm at', r.x, r.z, 'the row is not across the wind: a step of', Math.abs(q[i].v - q[i - 1].v).toFixed(0), 'along it'); }
      if (r.ms.length < 2 || r.ms.length > 6) bad(seed, 'farm at', r.x, r.z, 'has', r.ms.length, 'turbines');
      if (r.ms.some(m => !(m.e >= 1.1))) bad(seed, 'farm at', r.x, r.z, 'stands where the wind is no better than anywhere');
    }
  }
  console.log(`  ${seed}: ${A.filter(r => r.kind !== 'turbine').map(r => r.kind + (r.ms.length > 1 ? '×' + r.ms.length : '')).join(' ')} | farms ${A.filter(r => r.kind === 'turbine').map(r => r.ms.length).join(',')} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
const kinds = Object.keys(tot).filter(k => k !== 'turbine');
if (nm < 2.5 * seeds.length) bad('only', nm, 'mills over', seeds.length, 'worlds'); if (nf < seeds.length * .7) bad('only', nf, 'wind farms over', seeds.length, 'worlds'); if (kinds.length < 4) bad('only the kinds', kinds.join(), 'over', seeds.length, 'worlds');
console.log(fails.length ? `✗ ${fails.length} failures over ${nm} mills and ${nf} farms` : `✓ ${nm} mills (${kinds.map(k => k + ' ' + tot[k]).join(', ')}) and ${nf} wind farms: they stand where they may, whole, and their sails have room`);
process.exit(fails.length ? 1 : 0);
