// A builder gets down again (Fix.off, src/game/79_fix.js; the price of a climb in Nav.find), without a browser: node tools/fixroof.test.mjs
// Rule of docs/ARCHITECTURE.md "Whoever climbs up gets down": found by fixhand.test, where a builder went over the roof of a house for a
// block that lay on the lawn, found no place for the next one from up there and stood on the roof for the rest of the job.
//  1. from a wall 10 high the way with the ladder to the lawn beyond a house 30 high goes round the house, not over it;
//  2. a builder on the roof whose block lies by the foot of the house climbs down his ladder, no further than an edge and never through
//     the roof, and his hands get to the block; from any place on the roof;
//  3. on the ground, and on a hill (land as high as the roof), he stays where he is.
const { load } = await import('./city.mjs');
const WALK = { w: null }, now = () => performance.now(), _turn = (a, b, k) => a + (((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, k);
const X = load(['10_shape', '71_ground', '71_drop', '71_nav', '79_fix'], { ckey: (cx, cz) => (cx + 32768) * 65536 + (cz + 32768), Walk: WALK, now, _turn,
  Town: { loaded: () => true }, Guard: { run: (n, f) => f() }, Lock: { DT: 1 / 30, on() {}, reg() {} } }, 'X.Nav = Nav; X.Fix = Fix; X.FIX = FIX; X.FIX_MAN = FIX_MAN;');
const { Nav, Fix, FIX, FIX_MAN } = X, fail = m => { console.log('FAIL: ' + m); process.exit(1); };
const HI = 30, world = land => {
  const S = new Set(), k = (x, y, z) => x + ',' + y + ',' + z, w = { S, transp: new Uint8Array(4), cols: { get: () => ({ ready: true }) }, ed: [], T: { at: () => land || 1 },
    solid: (x, y, z) => y < 1 || S.has(k(x, y, z)), get: (x, y, z) => y < 1 || S.has(k(x, y, z)) ? 1 : 0, baseAt: (x, y, z) => y < 1 || S.has(k(x, y, z)) ? 1 : 0,
    put(x0, x1, y0, y1, z0, z1) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) S.add(k(x, y, z)); return w; } };
  w.put(-12, 12, 0, HI - 1, -10, 10);   // the house, its roof a flat floor at HI
  Nav.reset(w); WALK.w = w; return w;
};
Fix.plant = () => false; Fix.tool = () => {};
const man = (x, y, z) => ({ x, y, z, yaw: 0, gait: 0, jy: 0, blk: 0, hn: 1, ny: -1, inst: { arms: 0, legs: 0 } });
{ // 1
  const w = world(); w.put(-12, 12, 0, 9, 12, 16);   // the half-built wall, 10 high, along the house
  w.put(-12, 12, 0, 19, 11, 11); w.put(-12, 12, 0, 14, -11, -11);   // (sheds before and behind it: his ladder takes him over it in steps)
  Nav.crowd(1 / 30); const p = Nav.find(0, 10, 15.5, 0, -14, FIX_MAN); if (!p || p.part) fail('1: no way to the lawn beyond the house');
  let top = 0, x = 0, z = 15.5; for (const q of p) { const n = Math.ceil(Math.hypot(q[0] - x, q[1] - z) * 3); for (let i = 1; i <= n; i++) { const X0 = Math.floor(x + (q[0] - x) * i / n), Z0 = Math.floor(z + (q[1] - z) * i / n); for (let y = 60; y >= 0; y--) if (w.solid(X0, y - 1, Z0)) { top = Math.max(top, y); break; } } x = q[0]; z = q[1]; }
  if (top > 12) fail(`1: the way to the lawn goes over the roof, ${top} high`);
}
let down = 0, most = 0;
for (let i = 0; i < 40; i++) { // 2
  const w = world(), o = man(-11 + (i * 7.3) % 22, HI, -9 + (i * 5.9) % 18), b = [i % 2 ? 14 : -15, 2, (i * 3) % 14 - 7]; let t = 0, ok = false;
  for (; t < 90 && !ok; t += 1 / 30) {
    Nav.crowd(1 / 30); ok = Fix.reach({}, o, ...b, 1 / 30, 'k');
    if (!o.cl) Nav.mind(o, FIX_MAN, 0); Nav.keep(1 / 30);
    if (o.x > -11 && o.x < 11 && o.z > -9 && o.z < 9 && o.y < HI - .5) fail(`2: inside the house at ${o.x.toFixed(1)},${o.y.toFixed(1)},${o.z.toFixed(1)}`);
  }
  if (!ok) fail(`2: from the roof his hands never get to a block at the foot of the house, he is at ${o.x.toFixed(1)},${o.y.toFixed(1)},${o.z.toFixed(1)} after ${t.toFixed(0)} s (run ${i})`);
  down++; most = Math.max(most, t);
}
{ // 3
  world(); const a = man(20.5, 1, .5); a.tk = 'k'; if (Fix.off(a, 1 / 30) || a.x !== 20.5) fail('3: a builder on the ground looks for an edge');
  world(HI); const c = man(.5, HI, .5); c.tk = 'k'; if (Fix.off(c, 1 / 30) || c.x !== .5) fail('3: a builder on a hill goes down it');
}
console.log(`fixroof: the way goes round the house, ${down} builders got down from its roof to their block in at most ${most.toFixed(0)} s`);
