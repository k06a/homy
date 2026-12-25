// A road turns no tighter than a bus does: node tools/roadturn.test.mjs      (no build, no browser)
// The corners of a road line are rounded by cutting them twice (Roads.smooth); where the points lie close together the cut is short and
// a right angle came out with a radius of 12 cells. Rule (docs/ARCHITECTURE.md, "The network of the ways: what holds everywhere"): a
// corner is an arc tangent to both legs, of RD_TURN where they leave room, and the way round an airfield is drawn tight (RD_TURN_GW).
import assert from 'node:assert';
import { game } from './gen/load.mjs';
import { world } from './critics/lib.mjs';
const W = await game(), { Roads } = W, R_MIN = 26;
// the least radius of a line with a point every 16 cells
const least = r => { let m = 1e9, at = 0; for (let i = 1; i + 1 < r.px.length; i++) { const ux = r.px[i] - r.px[i - 1], uz = r.pz[i] - r.pz[i - 1], vx = r.px[i + 1] - r.px[i], vz = r.pz[i + 1] - r.pz[i], a = Math.hypot(ux, uz), b = Math.hypot(vx, vz), c = Math.abs(ux * vz - uz * vx); if (a > 4 && b > 4 && c > 1e-6) { const R = a * b * Math.hypot(ux + vx, uz + vz) / (2 * c); if (R < m) { m = R; at = i; } } } return [m, at]; };
const line = (V, T) => { const [px, pz] = Roads.resample(Roads.smooth(V, T)); return { px, pz }; }, T0 = { gw: 1e6 };
// 1. corners of every angle, with points 40 apart along the legs (a way round a field) and with none
let n = 0;
for (let a = 10; a <= 120; a += 10) for (const gap of [40, 1000]) {
  const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), V = []; for (let d = 400; d > 0; d -= gap) V.push(-d, 0); V.push(0, 0); for (let d = Math.min(gap, 400); d <= 400; d += gap) V.push(d * c, d * s);
  const [m] = least(line(V, T0)); assert.ok(m >= R_MIN, `a corner of ${a}°, points every ${gap}: radius ${m.toFixed(1)}`); n++;
  const W0 = Roads.turn(V); assert.deepEqual([W0[0], W0[1], W0[W0.length - 2], W0[W0.length - 1]], [V[0], V[1], V[V.length - 2], V[V.length - 1]], 'the ends stay');
}
// 2. the older worlds keep their lines; a straight line stays one
{ const V = [0, 0, 40, 0, 40, 40, 80, 40]; assert.deepEqual([...Roads.smooth(V, { gw: 1 })], [...Roads.smooth(V)]); for (const z of line([0, 0, 40, 0, 500, 0, 900, 0], T0).pz) assert.ok(Math.abs(z) < 1e-9); }
// 3. the roads round the airfields where it was seen: no sharp corner, and off the field
for (const [seed, key, x, z] of [[7, 'e2140307384:2140372920', -174268, -114396], [987654321, 'e2147647486:2147778559', 5348, -1497], [987654321, 'h-1', -1579, -26]]) {
  const K = world(W, seed), r = Roads.list(K.T, x - 90, z - 90, x + 90, z + 90).find(r => r.key === key); assert.ok(r, `seed ${seed}: road ${key}`);
  let m = 1e9; const [px, pz] = [r.px, r.pz]; for (let i = 2; i + 2 < px.length; i++) if (Math.hypot(px[i] - x, pz[i] - z) < 900) m = Math.min(m, least({ px: [px[i - 1], px[i], px[i + 1]], pz: [pz[i - 1], pz[i], pz[i + 1]] })[0]);
  assert.ok(m >= R_MIN, `seed ${seed} ${key}: radius ${m.toFixed(1)}`); n++;
}
console.log(`roadturn: ok, ${n} corners and roads, none under ${R_MIN} cells`);
