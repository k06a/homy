// Lake ice that gives way (src/game/79_ice.js): node tools/ice.test.mjs
// Runs the module without a browser on a small frozen lake of plain arrays:
//   1. the season: a world starts early in the winter with ice of a few decimetres, it thickens through the winter and goes rotten
//      in the thaw, never thinner than what holds a person; the same clock gives the same answer;
//   2. who it holds: a person never cracks lake ice, a sedan drives on it at the start of a world, a monster truck and a bus go through,
//      a spring (a weak spot) or a river takes a sedan too; heavier classes break sooner;
//   3. cracks come first: radial cracks, then the ring, then the hole under the whole vehicle, every hole cell over water;
//   4. a fast car outruns cracks that stop a slow one;
//   5. the hole freezes over: young ice after a while of frost, full ice much later; in a thaw it stays open; cracks heal;
//   6. what another player's device sends (the blocks) is enough: a hole made elsewhere is registered and freezes the same;
//   7. the holes survive a save (Ent rows).
import fs from 'node:fs';
import assert from 'node:assert';
import { SIM_RND } from './stubs.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/');
const read = f => fs.readFileSync(dir + f, 'utf8');
const pre = `const Sim = { ${SIM_RND} };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), TAU = Math.PI * 2, tr = (ru, en) => en, now = () => Date.now(), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ckey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
${read('31_terrain.js').match(/function hash2[\s\S]*?\n}\nfunction vnoise[\s\S]*?\n}\n/)[0]}
${read('08_mats.js').match(/const MAT = \{[\s\S]*?\n\};/)[0]}
let toasts = []; const toast = m => toasts.push(m), Sfx = { ice() {}, play() {} }, Splash = { at() {} }, Crash = { dust() {} }, Wx = { at: () => 0 };
const Net = { ro: false, role: '' }, Life = { T: 0, h: 9 }, Walk = { w: null, ride: null };
const Ent = { kinds: {}, reg(n, d) { this.kinds[n] = d; } };
`;
const G = new Function(pre + read('73_vcls.js') + read('79_ice.js') + '; return { Ice, ICE, Vcls, Life, Walk, Net, Ent, get toasts() { return toasts; } };')();
const { Ice, ICE, Vcls, Life, Walk, Net, Ent } = G;

// a frozen lake: water 6 deep under one cell of ice at y = 63, the ground around it; a 6-cell-wide river along x = 120 … 125
const WL = 64, IY = WL - 1;
function land(seed, wide) {
  const pal = [null], ids = new Map(), cells = new Map(), transp = new Uint8Array(65536), w = { seed, inf: true, cols: { get: () => ({ z: 0 }) }, pal, transp };
  w.bid = (m, c) => { const k = m + c; let i = ids.get(k); if (!i) { i = pal.length; pal.push([m, c]); ids.set(k, i); if (m === MAT_W) transp[i] = 2; } return i; };
  const MAT_W = 9; w.B = { ice: w.bid(16, '#cfe8f4'), water: w.bid(9, '#3fa9d8'), lake: [w.bid(9, '#6cc6e0'), w.bid(9, '#52b6dc'), w.bid(9, '#3fa9d8'), w.bid(9, '#3293c6')], sea: [w.bid(9, '#74d0dc')], dirt: w.bid(12, '#7a5a3c') };
  const lake = (x, z) => wide ? (x >= -200 && x < 100 && z >= -200 && z < 200) || (x >= 120 && x < 126 && z >= -400 && z < 400) : false;
  w.gen = (x, y, z) => lake(x, z) ? (y === IY ? w.B.ice : y < IY && y >= IY - 6 ? w.B.lake[3] : y < IY - 6 ? w.B.dirt : 0) : y < WL ? w.B.dirt : 0;
  const k = (x, y, z) => (y * 65536 + z + 32768) * 65536 + x + 32768;
  w.get = (x, y, z) => { const v = cells.get(k(x, y, z)); return v === undefined ? w.gen(x, y, z) : v; };
  w.set = (x, y, z, id) => { const o = w.get(x, y, z); cells.set(k(x, y, z), id); if (w._icf && (w._icf[o] | w._icf[id])) Ice.on(w, x, y, z, o, id); return true; };
  w.edits = cells; return w;
}
// (c.vc is the cache of Vcls.get: the same shape, hm the cable load of 78_hitch.js, so that the class comes from the test and not from CAR)
const car = (cls, x, z) => { const id = { sedan: 'car', monster: 'car_monster', bus: 'car_bus', mini: 'car_mini', tractor: 'tractor' }[cls]; const u = { id, it: null, x, z, y: WL, yaw: 0, len: cls === 'bus' ? 60 : 22, wid: cls === 'bus' ? 12 : 10 };
  const c = Object.assign(u, { units: [u], car: u, kind: id, v: 0, vy: 0 }); c.vc = { n: 1, hm: 0, cls, m: G.Vcls ? VCLS_M[cls] : 1 }; return c; };
const VCLS_M = { sedan: 1.45, monster: 5, bus: 12, mini: .95, tractor: 4.5 };
const fresh = (seed = 7) => { const w = land(seed, true); Walk.w = w; Life.T = 0; Life.h = 9; Ice.reset(w); return w; };
// a dry spot of the lake: no spring under it
const calm = (w, x0, z0) => { for (let r = 0; r < 200; r += 3) for (let a = 0; a < 12; a++) { const x = Math.round(x0 + Math.cos(a) * r), z = Math.round(z0 + Math.sin(a) * r); if (x > -180 && x < 80 && z > -180 && z < 180 && Ice.spot(w, x, IY, z) > .85) return [x + .5, z + .5]; } throw new Error('no calm ice'); };
const weak = w => { for (let z = -170; z < 170; z += 2) for (let x = -170; x < 70; x += 2) if (Ice.spot(w, x, IY, z) < .4) return [x + .5, z + .5]; throw new Error('no spring'); };
// stand a load at a place for up to T seconds; returns the second it broke through (or Infinity) and how many cracks came before
function stand(w, c, T, v = 0) {
  let crackedBefore = 0;
  for (let t = 0; t < T; t += 1 / 30) {
    c.z += v / 30; const before = [...w.edits.values()].filter(id => id === Ice.B.crack).length;
    Ice.load(c, 1 / 30); Ice.fx.length = 0;
    if (w.get(Math.floor(c.x), IY, Math.floor(c.z)) !== Ice.B.ice && w.get(Math.floor(c.x), IY, Math.floor(c.z)) !== Ice.B.crack && w.get(Math.floor(c.x), IY, Math.floor(c.z)) !== Ice.B.young) return { t, cracks: before };
    crackedBefore = before;
  }
  return { t: Infinity, cracks: crackedBefore };
}

// 1. the season
{ let prev = null, minH = 1e9, maxH = 0, jumps = 0;
  for (let d = 0; d < ICE.Y * 2; d += .05) { const h = Ice.grown(d); minH = Math.min(minH, h); maxH = Math.max(maxH, h); if (prev != null && Math.abs(h - prev) > 4) jumps++; prev = h; }
  assert.equal(jumps, 0, 'the thickness jumps between two moments');
  const h0 = Ice.grown(0); console.log('ice at the start of a world ' + h0.toFixed(1) + ' cm; winter top ' + maxH.toFixed(0) + ' cm; thaw ' + minH.toFixed(0) + ' cm');
  assert.ok(h0 > 15 && h0 < 35, 'a world starts with ice of ' + h0.toFixed(1) + ' cm');
  assert.ok(Ice.grown(6) > h0 + 5, 'the ice does not thicken in the first week of a world');
  assert.ok(maxH > 60 && minH === ICE.min, 'the year of the ice is off');
  assert.ok(ICE.K * .6 * .55 * ICE.min * ICE.min > ICE.man * 1.9, 'rotten ice of a thaw breaks under a person');
  assert.ok(Math.abs(Ice.grown(3.3) - Ice.grown(3.3 + ICE.Y)) < 1e-6, 'not the same next year'); }
// 2. who it holds, 3. cracks first
{ const w = fresh(), [x, z] = calm(w, -60, 0);
  const p = { x, z, y: WL, yaw: 0 }; for (let t = 0; t < 60; t += 1 / 30) Ice.foot(p, 1 / 30);
  assert.equal([...w.edits.values()].length, 0, 'a person cracked the ice of a lake');
  const r = (cls, at) => { const w2 = fresh(); const [X, Z] = at(w2); return stand(w2, car(cls, X, Z), 60); };
  const sedan = r('sedan', w => calm(w, -60, 0)), mon = r('monster', w => calm(w, -60, 0)), bus = r('bus', w => calm(w, -60, 0)), spring = r('sedan', weak), river = r('sedan', () => [122.5, 30.5]);
  console.log('break-through: sedan ' + sedan.t + ', monster truck ' + mon.t.toFixed(2) + ' s, bus ' + bus.t.toFixed(2) + ' s, sedan over a spring ' + spring.t.toFixed(2) + ' s, sedan on a river ' + river.t.toFixed(2) + ' s');
  assert.equal(sedan.t, Infinity, 'a sedan goes through the lake ice at the start of a world');
  assert.ok(mon.t < 30 && bus.t < 2 && bus.t < mon.t, 'heavy vehicles hold');
  assert.ok(spring.t < 30 && river.t < 30, 'a spring or a river holds a sedan');
  assert.ok(mon.cracks > 20 && bus.cracks > 5, 'no cracks before the ice gave way'); }
{ const w = fresh(), [x, z] = calm(w, -60, 0), c = car('monster', x, z); stand(w, c, 60);
  let hole = 0, floe = 0;
  for (let dz = -18; dz <= 18; dz++) for (let dx = -18; dx <= 18; dx++) { const X = Math.floor(x) + dx, Z = Math.floor(z) + dz, id = w.get(X, IY, Z); if (w.transp[id] === 2) hole++; else if (id === Ice.B.crack) floe++; }
  for (let a = -10; a <= 10; a++) for (let b = -4; b <= 4; b++) assert.equal(w.transp[w.get(Math.floor(x) + b, IY, Math.floor(z) + a)], 2, 'ice left under the vehicle at ' + a + ', ' + b);
  console.log('hole of a monster truck: ' + hole + ' cells of open water, ' + floe + ' cracked cells and floes around');
  assert.ok(hole > 150 && floe > 30, 'the hole is off'); }
// 4. a fast car outruns the cracks: a minivan-heavy load over thin ice on the river, standing and at speed
{ const w0 = fresh(); let z0 = -390; for (; z0 < 250; z0 += 4) { let ok = true; for (let z = z0; z < z0 + 120 && ok; z++) ok = Ice.spot(w0, 122, IY, z) > .48; if (ok) break; }
  const w = fresh(), c = car('sedan', 122.5, z0 + .5); const run = stand(w, c, 2.5, 40);
  const w2 = fresh(), c2 = car('sedan', 122.5, z0 + .5); const slow = stand(w2, c2, 30, 1);
  console.log('sedan on the river: at 40 cells/s ' + run.t + ', at 1 cell/s ' + slow.t.toFixed(2) + ' s');
  assert.ok(z0 < 250 && run.t === Infinity && slow.t < 30, 'speed does not matter on thin ice'); }
// 5. the hole freezes over, 6. from the blocks alone, 7. saved
{ const w = fresh(), [x, z] = calm(w, -60, 0); stand(w, car('bus', x, z), 10);
  const X = Math.floor(x), Z = Math.floor(z), n0 = Ice.holes.size; assert.ok(n0 > 100, 'the holes are not registered');
  const rows = Ent.kinds.ice.save(); Ice.holes.clear(); Ent.kinds.ice.load(rows); assert.equal(Ice.holes.size, n0, 'the holes do not survive a save');
  const at = h => { Life.T = h; for (let i = 0; i < 40; i++) { Ice.t = 0; Ice.tick(1, { x, z }); } return w.get(X, IY, Z); };
  assert.equal(w.transp[at(.05)], 2, 'the hole froze over at once');
  let skin = 0; for (let h = .1; h < 48 && !skin; h += .1) if (at(h) === Ice.B.young) skin = h;
  let full = 0; for (let h = skin; h < 24 * 40 && !full; h += 2) if (at(h) === Ice.B.ice) full = h;
  console.log('the hole of a bus: young ice after ' + skin.toFixed(1) + ' game h, full ice after ' + (full / 24).toFixed(1) + ' game days; holes left ' + Ice.holes.size);
  assert.ok(skin > .3 && skin < 6, 'young ice after ' + skin + ' h');
  assert.ok(full > 24 && full < 24 * 30, 'full ice after ' + full + ' h');
  // young ice in the hole is weaker than the ice around it
  const w2 = fresh(); stand(w2, car('bus', x, z), 10); Life.T = 0; for (let h = 0; h < 30 && w2.get(X, IY, Z) !== Ice.B.young; h += .25) { Life.T = h; Ice.t = 0; Ice.tick(1, { x, z }); }
  assert.ok(Ice.thick(w2, X, IY, Z) < Ice.thick(w2, X + 30, IY, Z + 30) / 3, 'young ice is as thick as the old');
  // a thaw keeps it open
  const w3 = fresh(); stand(w3, car('bus', x, z), 10); const thaw = ICE.Y * (.5 - ICE.s0 + 1) * 24; Life.T = thaw;
  for (const e of Ice.holes.values()) e.t = thaw; for (let i = 0; i < 50; i++) { Life.T = thaw + i * 2; Ice.t = 0; Ice.tick(1, { x, z }); }
  assert.ok(Ice.season(Life.T / 24) > 0 && w3.transp[w3.get(X, IY, Z)] === 2, 'a hole froze over in a thaw');
  // another player's hole arrives as blocks: it is registered and freezes the same
  const w4 = fresh(); for (let i = -3; i <= 3; i++) w4.set(10 + i, IY, 10, w4.B.lake[3]);
  assert.equal(Ice.holes.size, 7, 'a hole made elsewhere is not registered');
  for (let h = 0; h < 30; h += .25) { Life.T = h; Ice.t = 0; Ice.tick(1, {}); } assert.equal(w4.get(10, IY, 10), Ice.B.young, 'a hole made elsewhere does not freeze');
  // a guest leaves the freezing to the owner
  const w5 = fresh(); w5.set(10, IY, 10, w5.B.lake[3]); Net.role = 'guest'; for (let h = 0; h < 30; h += .25) { Life.T = h; Ice.t = 0; Ice.tick(1, {}); } Net.role = '';
  assert.equal(w5.transp[w5.get(10, IY, 10)], 2, 'a guest froze a hole');
  // a crack heals in a frost
  const w6 = fresh(); w6.set(5, IY, 5, Ice.B.crack); for (let h = 0; h < 4; h += .25) { Life.T = h; Ice.t = 0; Ice.tick(1, {}); } assert.equal(w6.get(5, IY, 5), Ice.B.ice, 'a crack did not heal'); }
console.log('ice: all good');
