// A seam of the land is a band, not a line (src/game/31_ecotone.js): node tools/ecotone.test.mjs
// @parts PART=band,order,face,ways
//   PART=band,order,face,ways (default all) · SEEDS=n worlds (default 3) · V=1 the numbers of every world
// The rule: docs/ARCHITECTURE.md, World generator, "A seam is a band, not a line".
//   band  — near a border of two biomes both kinds cover the ground on both sides, thinning out with the distance, and far from it there is
//           none of the other; the plain biome (what towns, fields and ice are decided by) is what it was in the version before;
//   order — the cover of a point and the plants are the same whatever was asked before, and a coarse caller sees what the fine one does;
//   face  — an earthwork joins the land and the level exactly, stays between them, a low one is the plain skirt, a high one is benched;
//   ways  — the verge of a paved way is mostly gravel; bushes grow on skirts and none within ECO.bush of a carriageway; no field has a hole;
//           the snow of a way begins once along it, where the plain biome does, while the land beside it goes over in patches.
import { game } from './gen/load.mjs';
import { seeds, land } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), { Terr, Eco, ECO, ECO_GW, WAY_SNOW_GW } = W, PART = process.env.PART || '', V = process.env.V;
let bad = 0; const fail = m => { bad++; if (bad <= 40) console.log('✗ ' + m); }, pass = m => console.log('✓ ' + m);
const S = [...seeds(+process.env.SEEDS || 3)], mk = (s, gw = GW) => new Terr(s, 150, 150, { gw, site: 'meadow' });
// points of land where the plain biome changes within a few cells, away from the lot
function borders(T, n) {
  const out = [], at = (x, z) => Eco.plain(T, x, z);
  for (let k = 0; k < 4000 && out.length < n; k++) {
    const z = -6000 + k * 137 % 12000, x0 = -6000 + k * 911 % 12000; if (Math.hypot(x0, z) < 900) continue;
    let a = x0, b = x0 + 240; const ba = at(a, z), bb = at(b, z); if (ba === bb) continue;
    while (b - a > 1) { const c = (a + b) >> 1; if (at(c, z) === ba) a = c; else b = c; }
    out.push({ x: b, z, a: ba, b: at(b, z) });
  }
  return out;
}
function band() {
  for (const s of S) {
    const T = mk(s), T0 = mk(s, ECO_GW - 1), P = borders(T, 60); let near = 0, nn = 0, mid = 0, nm = 0, far = 0, nf = 0, one = 0;
    if (P.length < 10) { fail(`band: seed ${s} has only ${P.length} borders to look at`); continue; }
    for (const p of P) {
      let mixed = 0;
      for (let d = -300; d <= 300; d += 3) for (let k = 0; k < 3; k++) {
        const x = p.x + d, z = p.z + k * 31, b = Eco.plain(T, x, z), e = Eco.biome(T, x, z, b);
        const o = e !== b, a = Math.abs(d);
        if (a <= 15) { near += o; nn++; mixed += o; } else if (a <= 60) { mid += o; nm++; } 
      }
      if (!mixed) one++;
    }
    for (let k = 0; k < 6000; k++) { const x = -7000 + k * 733 % 14000, z = -7000 + k * 1187 % 14000, b = Eco.plain(T, x, z); if (Eco.mixed(T, x, z)) continue; nf++; const old = T._eco; 
      // where a block is taken for one biome the lookup aside must agree
      let dx = 0, dz = 0; T._eco = new Map([[(Math.floor(x / ECO.BK) + 32768) * 65536 + Math.floor(z / ECO.BK) + 32768, true]]); if (Eco.biome(T, x, z, b) !== b) far++; T._eco = old; }
    if (near / nn < .2 || near / nn > .55) fail(`band: seed ${s}: ${(100 * near / nn).toFixed(0)} % of the ground beside a border is of the other side (20 to 55 expected)`);
    if (!(mid / nm < near / nn)) fail(`band: seed ${s}: the other side does not thin out with the distance (${(100 * near / nn).toFixed(0)} % beside the border, ${(100 * mid / nm).toFixed(0)} % farther)`);
    if (one > P.length * .1) fail(`band: seed ${s}: ${one} of ${P.length} borders are still a line`);
    if (far > nf * .002) fail(`band: seed ${s}: ${far} of ${nf} points of blocks taken for one biome would have the other: a seam along the edge of a block`);
    let diff = 0; for (let k = 0; k < 2500; k++) { const x = -5000 + k * 733 % 10000, z = -5000 + k * 1187 % 10000; T.at(x, z); const b = T.b; T0.at(x, z); if (b !== T0.b) diff++; }
    if (diff) fail(`band: seed ${s}: the plain biome of ${diff} points is not that of the version before`);
    if (V) console.log(`  ${s}: ${P.length} borders, other side ${(100 * near / nn).toFixed(0)} % within 15 cells, ${(100 * mid / nm).toFixed(0)} % to 60; ${far}/${nf} at blocks; ${one} lines`);
  }
  if (!bad) pass('band: both kinds stand on both sides of a border and thin out; the plain biome is unchanged');
}
function order() {
  for (const s of S) {
    const P = borders(mk(s), 24), Q = P.flatMap(p => [-40, -9, 0, 7, 33].map(d => [p.x + d, p.z + d])), ask = (T, [x, z]) => { T.at(x, z); const h = T.h, b = T.b, m = T.m, e = Eco.of(T, x, z); if (T.b !== b || T.h !== h || T.m !== m) fail(`order: seed ${s}: asking for the cover moved the point the land was asked for`); return e; };
    const A = mk(s), B = mk(s), a = Q.map(q => ask(A, q)), b = [...Q].reverse().map(q => ask(B, q)).reverse();
    if (a.some((v, i) => v !== b[i])) fail(`order: seed ${s}: the cover depends on the order of asking`);
    const pl = (T, L) => L.map(([x, z]) => { const t = T.small(Math.floor(x / 30), Math.floor(z / 30)), u = T.under(Math.floor(x / 10), Math.floor(z / 10)); return JSON.stringify([t && [t.x, t.z, t.sp, t.H, t.b], u && [u.x, u.z, u.kind, u.b]]); });
    const pa = pl(A, Q), pb = pl(B, [...Q].reverse()).reverse(); if (pa.some((v, i) => v !== pb[i])) fail(`order: seed ${s}: the plants of a border depend on the order of asking`);
    let same = 0, n = 0; for (const p of P) for (let d = -80; d <= 80; d += 4) { const x = p.x + d + 2, z = p.z + 2, q = Eco.plain(A, x, z); n++; same += Eco.biome(A, x, z, q, 4) === Eco.biome(A, x, z, q, 0); }
    if (same < n * .85) fail(`order: seed ${s}: the ground 4 cells coarse agrees with the exact one at ${(100 * same / n).toFixed(0)} % only`);
  }
  if (!bad) pass('order: the cover and the plants are a function of the place; the coarse ground follows the exact one');
}
function face() {
  const T = mk(S[0]); let ledge = 0, runs = 0, rough = 0;
  for (let k = 0; k < 400; k++) {
    const x = k * 97 % 4001 - 2000, z = k * 331 % 5003 - 2500, y = 80, D = (k % 2 ? 1 : -1) * (2 + k * 7 % 140), h = y + D;
    if (Eco.face(T, x, z, h, y, 0) !== h) fail(`face: the land is moved where the earthwork has no weight (D ${D})`);
    if (Eco.face(T, x, z, h, y, 1) !== y) fail(`face: the level is not met (D ${D})`);
    let flat = 0, prev = h;
    for (let i = 1; i < 60; i++) {
      const w = i / 60, v = Eco.face(T, x + i, z, h, y, w), p = h - D * w;
      if (!(v >= Math.min(h, y) - 1e-9 && v <= Math.max(h, y) + 1e-9)) fail(`face: ${v} leaves the space between the land ${h} and the level ${y}`);
      if (Math.abs(D) <= ECO.low && Math.abs(v - p) > 1e-9) fail(`face: a low earthwork (${D}) is not the plain skirt`);
      if (Math.abs(D) > 40 && Math.abs(v - p) > 1.5) rough++;
      if (Math.abs(v - prev) < Math.abs(D) / 60 * .35) flat++; prev = v;
    }
    if (D > ECO.bench + 25) { runs++; if (flat >= 5) ledge++; }
  }
  if (ledge < runs * .8) fail(`face: only ${ledge} of ${runs} high cuts have ledges`);
  if (!rough) fail('face: a high face is a plane');
  if (!bad) pass(`face: joined exactly at both ends, never outside them; ${ledge} of ${runs} high cuts are benched`);
}
function ways() {
  for (const s of S) {
    const L = land(W, { seed: s, furnish: false, site: 'meadow', gw: GW }).L, T = L.T, G = Eco.pal(L), gr = new Set([G.grav, G.grav2]); let vn = 0, vg = 0, bush = 0, holes = 0, crops = 0, close = 0;
    for (let k = 0; k < 60000 && (vn < 400 || k < 20000); k++) {
      const x = -4000 + k * 733 % 8000, z = -4000 + k * 1187 % 8000; if (Math.hypot(x, z) < 600) continue;
      const h = Math.floor(T.at(x, z));
      if (T.vg > 1 && T.vg < 5 && !T.rd && T.b !== 1 && h > T.wl + 6) { vn++; const s0 = Eco.work(L, x, z, h, 0, T.ew, T.vg, T.b, L.B.grass, 0); if (gr.has(s0)) vg++; }
    }
    for (let g = 0; g < 40000 && bush < 60; g++) {
      const gx = -400 + g * 73 % 800, gz = -400 + g * 118 % 811, p = T.under(gx, gz); if (!p) continue; T.at(p.x, p.z);
      if (!(T.flat > 0)) continue; bush++; if (['log', 'stump', 'sap'].includes(p.kind)) fail(`ways: seed ${s}: a ${p.kind} on the skirt of an earthwork at ${p.x}, ${p.z}`);
      for (let a = 0; a < 8; a++) { T.at(Math.round(p.x + Math.cos(a * .785) * (ECO.bush - 2)), Math.round(p.z + Math.sin(a * .785) * (ECO.bush - 2))); if (T.rd && T.rdg && T.rd !== 5) { close++; fail(`ways: seed ${s}: a bush at ${p.x}, ${p.z} stands at a carriageway`); break; } }
    }
    for (let k = 0; k < 40000 && crops < 500; k++) {
      const x = -3000 + k * 733 % 6000, z = -3000 + k * 1187 % 6000, h = Math.floor(T.at(x, z)); if (T.flat > 0 || T.pool || T.lf || T.rk || T.sand || ![0, 4, 5].includes(T.b)) continue;
      const b = T.b, m = T.m, f = T.f, wl = T.wl, sea = T.sea; if (h <= wl + 1) continue; const c = T.crop(x, z, b, m, f); if (!c) continue; T.at(x, z);
      crops++; L._nc = 0; const a = L.surf(x, z, h, 0, b, m, f, 0, 0, 0, 0, false, sea); if (a !== W.Farm.ground(L, x, z, c)) holes++;
    }
    if (vn < 12) fail(`ways: seed ${s}: only ${vn} cells of a verge found`); else if (vg < vn * .6) fail(`ways: seed ${s}: ${vg} of ${vn} cells of the verges are gravel`);
    if (bush < 10) fail(`ways: seed ${s}: only ${bush} plants on the skirts of the earthworks`);
    if (holes) fail(`ways: seed ${s}: ${holes} of ${crops} cells of the fields lost their crop to a seam`);
    if (V) console.log(`  ${s}: verge ${vg}/${vn} gravel, ${bush} plants on skirts, ${holes}/${crops} holes in fields`);
  }
  // the snow of a way is a cell high: across a border of the snow it begins or ends once, in the version before it did so in patches
  let lines = 0, once = 0, land1 = 0, old = 0;
  for (const s of S) {
    const T = mk(s), T0 = mk(s, WAY_SNOW_GW - 1), flips = f => { let n = 0, p = null; for (let i = -130; i <= 130; i++) { const v = f(i); if (p !== null && v !== p) n++; p = v; } return n; };
    for (const p of borders(T, 400).filter(p => (p.a === 1) !== (p.b === 1)).slice(0, 25)) {
      const ask = (T, x) => { T.at(x, p.z); return Eco.snowy(T, x, p.z); }, plain = flips(i => Eco.plain(T, p.x + i, p.z) === 1);
      lines++; if (flips(i => ask(T, p.x + i)) === plain) once++; old += flips(i => ask(T0, p.x + i)) > plain ? 1 : 0; land1 += flips(i => { T.at(p.x + i, p.z); return Eco.of(T, p.x + i, p.z) === 1; }) > plain ? 1 : 0;
    }
  }
  if (lines < 10) fail(`ways: only ${lines} borders of the snow found`); else if (once < lines) fail(`ways: on ${lines - once} of ${lines} borders of the snow a way turns white more than once`);
  if (land1 < lines * .8 || old < lines * .8) fail(`ways: the land beside goes over in patches on ${land1} of ${lines} borders, the ways of the version before on ${old}`);
  if (V) console.log(`  snow: ${lines} borders, a way turns once on ${once} (before: in patches on ${old}), the land in patches on ${land1}`);
  if (!bad) pass('ways: verges of gravel, bushes on the skirts and off the carriageways, fields whole');
}
for (const [k, f] of Object.entries({ band, order, face, ways })) if (!PART || PART.split(',').includes(k)) f();
if (bad) { console.log(`✗ ${bad} failed`); process.exit(1); }
