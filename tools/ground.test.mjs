// One ground for everybody (src/game/71_ground.js, docs/ARCHITECTURE.md "One concept, one way"): node tools/ground.test.mjs
// Until build 493 eleven modules found the ground each in its own way. This test keeps the one finder honest, without a browser:
//  1. the meaning, on columns built by hand: a floor, a step, a wall, a pit, water (waded, fallen into, passed, stood on), a road ramp,
//     a cave under a hill, a slab with no room under it, the land where no blocks are made yet;
//  2. the same answer for everybody: on a road ramp the feet (GROUND.walk), a body rolling over (GROUND.roll) and what is seen from afar
//     (GROUND.fly) get one height, where before only two of the eleven finders knew the ramp at all;
//  3. nothing changed by accident: the finders that were folded in are kept here as they were written (OLD) and asked the same questions on
//     60 000 random columns of air, blocks, water and ramps; the new answers must be theirs, but for the differences that were chosen:
//     the top of a ramp where the old one gave its cell (a body rolling over; a look from afar that began in the ramp's own cell).
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const ROOT = new URL('..', import.meta.url).pathname;
const ctx = vm.createContext({ console, Math, WL: 40, LG: 60, DRIVE_STEP: 2, CRASH_DUST: Uint8Array.from({ length: 64 }, (_, m) => m === 7 ? 1 : 0), PADB: 3, Walk: { w: null }, Town: { loaded: () => true } });
vm.runInContext(VM_FAST + ['10_shape', '71_ground', '71_drop'].map(f => fs.readFileSync(ROOT + 'src/game/' + f + '.js', 'utf8')).join('\n') + '\n;globalThis.X = { Ground, GROUND, Shape, Drop };', ctx);
const { Ground, GROUND, Shape, Drop } = ctx.X;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } else console.log('✓ ' + m); };

// a world of one kind of column everywhere: col(y) → 0 air, 1 a block, 2 water, 3 a ramp block (rising along x from 0 to a whole cell)
const RAMP = Shape.code(0, 4, 0, 4), LEAF = 5;
const world = (col, o = {}) => ({
  get: (x, y, z) => { const c = y < 0 ? 1 : col(y, x, z); return c === 3 ? 9 : c; }, solid(x, y, z) { const c = y < 0 ? 1 : col(y, x, z); return c === 1 || c === LEAF; },
  transp: [0, 0, 2, 0, 0, 0, 0, 0, 0, 3], shp: [0, 0, 0, 0, 0, 0, 0, 0, 0, RAMP], nshp: 1, pm: [0, 1, 0, 0, 0, 7, 0, 0, 0, 1],
  T: { q: 3, at: () => o.land ?? 50, deck: () => !!o.deck, dk: o.dk || null, rdr: null },
  look: () => ({ ch: Array.from({ length: 16 }, (_, cy) => { for (let y = cy * 16; y < cy * 16 + 16; y++) if (col(y, 0, 0)) return [1]; return 0; }) }), one: (c, cy) => typeof c.ch[cy] === 'number' ? c.ch[cy] : -1,   // (the column as Ground.sky asks it)
});
const on = (col, o) => (ctx.Walk.w = world(col, o));
ctx.LNCY = 16;

// ---- 1. the meaning ----
on(y => y < 50 ? 1 : 0);
ok(Ground.at(.5, .5, 50) === 50 && Ground.at(.5, .5, 50.9) === 50, 'flat land: the feet stand on its top');
ok(Ground.at(.5, .5, 47) === 50 && Ground.at(.5, .5, 55) === 50, 'a step up of three cells and a drop of five are the floor as it is');
ok(Ground.at(.5, .5, 46) === null, 'deeper in the ground than a step up there is no floor (a wall)');
ok(Ground.at(.5, .5, 100) === 50 && Ground.at(.5, .5, 130) === null, 'a pit of 50 cells is fallen into, 72 and more is no ground');
ok(Ground.drop(.5, .5, 60, 14) === 50 && Ground.drop(.5, .5, 70, 14) === null && Ground.top(.5, .5, 60, 14) === 50, 'drop and top give the cell within their reach, null beyond');
ok(Ground.top(.5, .5, 40, 5) === 40, 'top from inside the ground: at least where it was asked from (a crane keeps clear of it)');
ok(Ground.sky(0, 0) === 50, 'sky: the top of the whole column');
{ // (the herds ask of every player and rider how high it hovers, near and far: tools/rdfar.test.mjs found a road made whole in their frame)
  const w = on(y => y < 50 ? 1 : 0); let made = 0; w.T.at = () => { made++; return 50; };
  ok(Ground.high(.5, 70, .5) === 20 && made === 1, 'high: the height over the land that is there');
  w.readyAt = () => false; w.T.flatAt = () => 0; w.T.nat = () => 45; ctx.Roads = { listAvail: () => [] }; made = 0;
  ok(Ground.high(.5, 70, .5) === 25 && made === 0, 'high over land not told yet: by its nature, nothing is made for the answer');
}
on(y => y < 40 ? 1 : y < 48 ? 2 : 0);   // a lake 8 deep, its surface at 48
ok(Ground.at(.5, .5, 60) === null, 'a fall into water: nothing walks there');
ok(Ground.at(.5, .5, 60, { up: 3, near: 6, down: 72, wet: 1 }) === 40, 'wet 1: the bed under the water');
ok(Ground.at(.5, .5, 60, GROUND.fly) === 48 && Ground.under(.5, .5, 60) === 48, 'from the air: the surface of the water');
ok(Ground.at(.5, .5, 60, GROUND.roll) === null && Ground.drop(.5, .5, 60, 72) === 40, 'a body rolling over finds no floor in water; drop passes water');
on(y => y < 47 ? 1 : y < 49 ? 2 : 0);   // a ford two cells deep
ok(Ground.at(.5, .5, 49) === 47, 'shallow water within a step is waded: the bed');
on(y => y < 50 ? 1 : y === 50 ? 3 : 0);   // a road ramp on the land
{
  const a = Ground.at(.25, .5, 50.2), b = Ground.at(.75, .5, 50.2), r = Ground.at(.75, .5, 51, GROUND.roll), f = Ground.under(.75, .5, 70), d = Ground.drop(.75, .5, 52, 14);
  ok(Math.abs(a - 50.25) < 1e-9 && Math.abs(b - 50.75) < 1e-9, `a road ramp: the sloped top under the feet (${a}, ${b})`);
  ok(r === b && f === b, `the same height for the feet, a body rolling over and a look from afar (${b}, ${r}, ${f})`);
  ok(d === 50, 'whole cells (drop) see the ground cell under the ramp, as an animal does');
}
on(y => y < 50 ? 1 : y === 60 ? 3 : 0);   // the edge of a deck: a ramp block with nothing under it
ok(Math.abs(Ground.at(.5, .5, 61) - 60.5) < 1e-9, 'a ramp block with air under it is a floor too');
on(y => y < 30 ? 1 : y < 38 ? 0 : y < 50 ? 1 : 0);   // a cave under a hill
ok(Ground.at(.5, .5, 50) === 50 && Ground.at(.5, .5, 32) === 30, 'a hill with a cave: on the hill and in the cave each stands on its own floor');
ok(Ground.at(.5, .5, 44) === null, 'inside the hill: no digging down to the cave');
on(y => y < 50 ? 1 : y === 52 ? 1 : 0, { land: 49.2 });   // a slab two cells over the ground
ok(Ground.road(.5, .5) === 53 && Ground.road(.5, .5, 50) === 50, 'a car put under a slab with no room goes on top of it; one that drives there stays on its floor');
ok(Ground.road(.5, .5, 50, 1) === 53, 'room asked for by one that moves (the taxi): the floor with room');
on(y => y < 50 ? 1 : y === 52 ? LEAF : 0, { land: 49.2 });
ok(Ground.road(.5, .5) === 50, 'a bough overhead is no slab (leaves are not hard)');
on(y => y < 50 ? 1 : 0, { land: 44.3 }); ctx.Town.loaded = () => false;
ok(Ground.land(.5, .5) === 45 && Ground.under(.5, .5, 90) === 45 && Ground.road(.5, .5, 90) === 45 && ctx.Walk.w.T.q === 3, 'where no blocks are made yet the generator answers (asked at full detail, its detail put back)');
on(y => 0, { land: 30 }); ok(Ground.land(.5, .5) === 40, 'the sea: the water level');
on(y => 0, { land: 44.3, deck: 1 }); ok(Ground.road(.5, .5) === 60 && Ground.road(.5, .5, 45) === 45, 'put on a bridge of the home street: its deck, not the river bed; from its own height: the land');
on(y => 0, { land: 44.3, dk: [{ d: 2, y: 71.4, r: { w: 4 } }, { d: 30, y: 90, r: { w: 4 } }] }); ok(Ground.road(.5, .5) === 72, 'put on a bridge of the road network: the deck over the point');
ctx.Town.loaded = () => true;
{ const w = on(y => y < 50 ? 1 : y >= 58 ? 1 : 0); ok(Ground.cell(w, 0, 0, 56, 40) === 50 && Ground.cell(w, 0, 0, 56, 40, 9) === -1 && Ground.room(w, 0, 50, 0, 8) && !Ground.room(w, 0, 50, 0, 9) && Ground.roof(w, 0, 0, 56, 40) === 50, 'the kernel: the feet cell, the room over it (8 cells under a ceiling, not 9), the roof'); }

// ---- 3. the finders that were folded in, as they were written ----
const OLD = {
  town(w, x, z, y) { const X = Math.floor(x), Z = Math.floor(z); let Y = Math.floor(y) + 3;
    for (; Y > y - 6; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) return Y + Shape.lift(w, x, Y, z);
    for (; Y > y - 72 && Y > 0; Y--) { if (w.solid(X, Y, Z)) return null; const id = w.get(X, Y - 1, Z); if (id && w.transp[id] === 2) return null; if (w.solid(X, Y - 1, Z)) return Y + Shape.lift(w, x, Y, z); }
    return null; },
  drive(w, x, z, y) { const X = Math.floor(x), Z = Math.floor(z); for (let Y = Math.floor(y) + 2; Y > y - 70; Y--) { const id = w.get(X, Y - 1, Z); if (id && !w.solid(X, Y, Z)) return w.shp && w.shp[id] ? Y - 1 + Shape.h(w.shp[id], x - X, z - Z) : Y; } return y - 70; },
  bed(w, x, z, y) { const X = Math.floor(x), Z = Math.floor(z); for (let Y = Math.floor(y); Y > y - 72 && Y > 0; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) return Y; return null; },
  fauna(w, x, y, z) { const X = Math.floor(x), Z = Math.floor(z); for (let Y = Math.floor(y); Y > y - 14; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) return Y; return null; },
  roll(w, x, z, y) { const X = Math.floor(x), Z = Math.floor(z); for (let Y = Math.floor(y) + 2; Y > y - 40; Y--) { if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) return Y; const id = w.get(X, Y - 1, Z); if (id && w.transp[id] === 2) return null; } return null; },
  arm(w, x, z, y0) { const X = Math.floor(x), Z = Math.floor(z); for (let y = Math.floor(y0); y > y0 - 90 && y > 0; y--) if (w.solid(X, y, Z)) return y + 1; return y0 - 90; },
  art(w, x, y0, z) { const X = Math.floor(x), Z = Math.floor(z); for (let y = Math.floor(y0); y > y0 - 12 && y > 0; y--) if (w.solid(X, y - 1, Z) && !w.solid(X, y, Z)) return y; return null; },
  nest(w, x, y, z) { const X = Math.floor(x), Z = Math.floor(z); for (let Y = Math.floor(y) + 10; Y > y - 16; Y--) if (w.solid(X, Y - 1, Z)) return Y; return null; },
  navfall(w, K) { const X = Math.floor(K.x), Z = Math.floor(K.z), y = Math.floor(K.y + .01); if (w.solid(X, y - 1, Z)) return null;
    for (let Y = y - 1; Y > y - 72 && Y > 0; Y--) { if (w.solid(X, Y, Z)) return null; const id = w.get(X, Y - 1, Z); if (id && w.transp[id] === 2) return null; if (w.solid(X, Y - 1, Z)) return Y; } return null; },
  feet(w, X, Z, y, up, dn, hh) { for (let Y = y + up; Y >= y - dn; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) { for (let k = 1; k < hh; k++) if (w.solid(X, Y + k, Z)) return -1; return Y; } return -1; },
  pilot(w, X, Z, Y) { let y0 = Y - 12; for (let y = Y + 8; y >= Y - 12; y--) if (w.solid(X, y, Z) && !w.solid(X, y + 1, Z) && !w.solid(X, y + 2, Z)) { y0 = y; break; } return y0; },
};
// a random column: runs of air, blocks and water (water only over something, never hanging), now and then a ramp block on top of a block
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const column = () => { const c = new Uint8Array(160); let y = 0, k = 1; while (y < 160) { let n = 1 + Math.floor(rnd() * (k === 1 ? 14 : k === 2 ? 5 : 22)); const k0 = k; while (n-- && y < 160) c[y++] = k; k = k0 === 1 ? (rnd() < .25 ? 2 : 0) : k0 === 2 ? 0 : 1;
  if (k0 === 1 && k === 0 && rnd() < .2 && y < 160) c[y++] = 3; } return c; };
const same = (a, b) => a === b || a != null && b != null && Math.abs(a - b) < 1e-9;
{
  let more = 0, inside = 0, wet = 0; const N = 60000, miss = {}, n = {}; const diff = (k, a, b, q) => { n[k] = (n[k] || 0) + 1; if (!same(a, b)) (miss[k] || (miss[k] = [])).push(`${q}: was ${b}, is ${a}`); };
  for (let i = 0; i < N; i++) {
    const c = column(), w = on(y => y < 160 ? c[y] : 0), x = rnd(), z = rnd(), y = 2 + rnd() * 150, Yi = Math.floor(y), q = `y ${y.toFixed(2)} column ${Array.from(c.slice(Math.max(0, Yi - 12), Yi + 6)).join('')} (from ${Math.max(0, Yi - 12)})`;
    diff('walk = Town.ground', Ground.at(x, z, y), OLD.town(w, x, z, y), q);
    { const a = Ground.under(x, z, y), b = OLD.drive(w, x, z, y); diff('fly = Drive.floor', a, b === Math.floor(b) && b > 0 ? b + Shape.lift(w, x, b, z) : b, q); }   // (asked from under a ramp it gave the ramp's cell, not its top)
    diff('drop 72 = Drive.bed', Ground.drop(x, z, y, 72), OLD.bed(w, x, z, y), q);
    diff('drop 14 = Fauna.drop', Ground.drop(x, z, y, 14), OLD.fauna(w, x, y, z), q);
    diff('drop 12 = Art.floor', Ground.drop(x, z, y, 12), OLD.art(w, x, y, z), q);
    if (y > 91) diff('top = Arm.floor', Ground.top(x, z, y + 1, 90) ?? y - 90, OLD.arm(w, x, z, y), q);   // (the old one never looked at the lowest cell of the world)
    diff('top = Nest.top', Ground.top(x, z, y + 10, 26), OLD.nest(w, x, y, z), q);
    { const a = Ground.at(x, z, y, GROUND.roll), b = OLD.roll(w, x, z, y); diff('roll = Roll.top', a == null ? a : Math.floor(a + 1e-9), b, q); }   // (the old one gave the cell of a ramp, now its top)
    // (build 517: a kept place with nothing under it falls as every body does, Drop.under = the `sink` profile; the `fall` profile it had
    // is gone. Where the old finder found a floor the answer is the same; where it gave up, over water or a hole deeper than 72 cells, the
    // body now comes down to the water or to that floor: counted as `more`)
    { const K = { x, y, z }, yk = Math.floor(y + .01), b = OLD.navfall(w, K), g = Drop.under(x, z, y), a = g == null ? null : Math.floor(g + 1e-9);
      if (b != null && w.solid(0, yk, 0)) inside++;   // (the old one fell out of a block it was in; that is the business of Nav.out now)
      else if (b != null && w.transp[w.get(0, yk, 0)] === 2) wet++;   // (the old one sank a place in water to the bed; the surface is the floor of who falls, and in the water nobody falls)
      else if (b != null) diff('sink = Nav.fall where that found a floor', a, b, q); else if (a != null) more++; }
    { const up = 1 + Math.floor(rnd() * 3), dn = 2 + Math.floor(rnd() * 3), hh = 3 + Math.floor(rnd() * 6), Y = Ground.cell(w, 0, 0, Yi + up, Yi - dn); diff('cell + room = Nav.feet', Y < 0 || !Ground.room(w, 0, Y, 0, hh) ? -1 : Y, OLD.feet(w, 0, 0, Yi, up, dn, hh), q); }
    { const f = Ground.cell(w, 0, 0, Yi + 9, Yi - 11, 2); diff('cell with room = Pilot.rough', f < 0 ? Yi - 12 : f - 1, OLD.pilot(w, 0, 0, Yi), q); }
  }
  ok(more > 0, `a body with nothing under it comes down in ${more} columns where the old fall of a kept place gave up (water below, a floor more than 72 cells down); in ${inside} the place was inside a block and in ${wet} in water, which is not a fall`);
  for (const k in n) ok(!miss[k], `${k}: ${n[k]} random columns, ${miss[k] ? miss[k].length + ' differ, e.g. ' + miss[k].slice(0, 2).join(' | ') : 'the same answer'}`);
}
if (fails) { console.error(`✗ ground: ${fails} failed`); process.exit(1); }
console.log('ok: one ground for everybody');
