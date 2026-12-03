// One fall for every body, one gravity of the world (src/game/71_drop.js, GRAV in src/game/00_util.js) without a browser:
//   node tools/drop.test.mjs
//  1. the meaning of the law: how long a fall takes, where it ends (on the floor at any size of the frame, never under it), what
//     speed the body lands with, how fast it may get, how feet rise onto a step, what a body with nothing under it comes down to
//     (the first thing below, the water too; one that stands on something does not fall);
//  2. the same fall for everybody: a walker whose height follows the floor (Nav.lift: residents, their dogs, fire and repair crews,
//     police), a resident whose last good place lost its floor (Nav.fall), an animal (Nav.sink + Drop) come down the same height in the
//     same number of frames; the older rules, kept here as they were written (OLD), are shown next to them with their times;
//  3. nobody writes a law of its own again: no gravity as a number next to a step of time, the gravities with names of their own are
//     the world's, and every file that brings a body down goes through Drop. (The places that add gravity to a speed inside their own
//     physics and the heights that come down at their own rate are counted by tools/split.test.mjs: `gravity`, `sink`.)
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const ROOT = new URL('..', import.meta.url).pathname, SRC = ROOT + 'src/game/';
const read = f => fs.readFileSync(SRC + f, 'utf8');
const GRAV = +read('00_util.js').match(/^const GRAV = (\d+);/m)[1];
const ctx = vm.createContext({ console, Math, Int16Array, Uint8Array, Uint16Array, Float32Array, WL: 40, LG: 60, GRAV, DRIVE_STEP: 2, PADB: 3, Walk: { w: null }, Town: { loaded: () => true }, ckey: (cx, cz) => cx * 65536 + cz });
vm.runInContext(VM_FAST + ['08_mats', '10_shape', '71_ground', '71_drop', '71_nav'].map(f => read(f + '.js')).join('\n') +
  '\n;var LNCY = 16; const CRASH_DUST = new Uint8Array(64);\nglobalThis.X = { Ground, Nav, Drop, DROP, MAT };', ctx);
const { Nav, Drop, DROP, MAT } = ctx.X;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } else console.log('✓ ' + m); };

const AIR = 0, BLK = 1, WAT = 2, LEAF = 5, FURN = 8;
const world = col => {
  const at = (x, y, z) => y < 0 ? BLK : col(y, x, z);
  const w = {
    get: (x, y, z) => { const c = at(x, y, z); return c === FURN ? 0 : c; }, solid: (x, y, z) => { const c = at(x, y, z); return c === BLK || c === LEAF || c === FURN; },
    occAt: (x, y, z) => at(x, y, z) === FURN ? 1 : 0, transp: [0, 0, 2, 0, 0, 1, 0, 1, 0], pm: [0, MAT.stone, MAT.water, 0, 0, MAT.leaves, MAT.petal, MAT.glass, 0], shp: null,
    cols: { get: () => ({ ready: true }) }, ed: [], T: { q: 0, at: () => 40 },
  };
  ctx.Walk.w = w; Nav.reset(w); return w;
};
const flat = (h, more) => world((y, x, z) => (more && more(y, x, z)) ?? (y < h ? BLK : AIR));
const near = (a, b, e) => Math.abs(a - b) <= e;

// ---- 1. the meaning ----
ok(GRAV === 62, `the gravity of the world is 62 cells/s² (12.4 m/s² in cells of 20 cm): ${GRAV}`);
{
  const fall = (h, dt, vy) => { const o = { y: 100 + h, vy }; let t = 0, v = 0, low = 1e9, n = 0; for (; n < 1e5 && !(v > 0); n++) { v = Drop.to(o, 100, dt); t += dt; low = Math.min(low, o.y); } return { t, v, low, o, n }; };
  let worst = 0, under = 0, left = 0, slow = 0;
  for (const h of [.3, 1, 3, 8, 20, 60]) for (const dt of [1 / 240, 1 / 120, 1 / 60, 1 / 30]) {
    const r = fall(h, dt), T = Math.sqrt(2 * h / GRAV), V = Math.sqrt(2 * GRAV * h);
    worst = Math.max(worst, Math.abs(r.t - T) - dt); if (r.low < 100) under++; if (r.o.y !== 100 || r.o.vy !== 0) left++;
    if (Math.abs(r.v - V) > GRAV * dt + 1e-9) slow++;
  }
  ok(worst <= 1e-9, `a fall of h cells takes √(2h/g) seconds, to within the frame it lands in (24 falls of 0.3…60 cells at 30…240 frames a second, worst ${worst.toFixed(4)} s over a frame)`);
  ok(slow === 0, 'and the body lands with the speed of that fall, √(2gh), to within what one frame adds: it is returned on the frame of the landing');
  ok(under === 0 && left === 0, 'it ends on the floor exactly, never under it, and its speed is 0 there');
  let bad = 0; for (const dt of [.1, .25, 1, 5]) { const r = fall(40, dt); if (r.low < 100 || r.o.y !== 100) bad++; }
  ok(bad === 0, 'a long frame (0.1 … 5 s: the tab was in the background) does not take it through the floor');
  const far = fall(2000, 1 / 60); ok(far.v === DROP.vmax && DROP.vmax === 90, `the air holds a body at ${DROP.vmax} cells a second (18 m/s), however far it falls`);
  const o = { y: 100, vy: -30 }; ok(Drop.to(o, 100, 1 / 60) === 0 && o.y === 100 && o.vy === 0, 'a body on its floor does not move, and a speed left over from before is forgotten');
  const u = { y: 105, vy: 12 }; Drop.to(u, 100, 1 / 60); ok(u.vy < 0 && u.y < 105, 'one that is brought down starts from rest (a speed upwards is not kept: jumps belong to who jumps)');
  const n = { y: 105 }; Drop.to(n, 100, 1 / 60); ok(near(n.vy, -GRAV / 60, 1e-9), 'a body that never fell before (no speed yet) falls as from rest');
  ok(near(Drop.v(0, .5), -GRAV * .5, 1e-9) && Drop.v(10, .1) === 10 - GRAV * .1 && Drop.v(-89, 1) === -DROP.vmax && near(Drop.v(undefined, .1), -GRAV * .1, 1e-9), 'Drop.v: the speed after a while in the air (a rise slows, a fall quickens up to what the air allows)');
}
{
  const o = { y: 100, vy: -5 }; let n = 0; for (; n < 1000 && o.y < 103; n++) Drop.feet(o, 103, 1 / 60);
  ok(near(n / 60, 3 / DROP.up, 1 / 60 + 1e-9) && o.y === 103 && o.vy === 0, `feet rise onto a step at ${DROP.up} cells a second and stop on it (3 cells in ${(n / 60).toFixed(2)} s)`);
  const j = { y: 100 }; let m = 0; for (; m < 1000 && j.y < 103; m++) Drop.feet(j, 103, 1 / 60, DROP.hop);
  ok(m < n && near(m / 60, 3 / DROP.hop, 1 / 60 + 1e-9), `faster in a jump onto a ledge (${DROP.hop} cells a second)`);
  const a = { y: 108 }, b = { y: 108 }; let same = 1; for (let i = 0; i < 60; i++) { Drop.feet(a, 100, 1 / 60); Drop.to(b, 100, 1 / 60); if (a.y !== b.y) same = 0; }
  ok(same && a.y === 100, 'and down they come by the fall of everybody');
}
{
  flat(50); ok(Drop.under(.5, .5, 50) === null, 'under: one that stands on the ground has nothing to come down to');
  flat(50, (y, x) => x === 1 && y >= 30 ? AIR : undefined);
  ok(Drop.under(1.5, .5, 50) === 30, 'over a hole 20 cells deep: its bottom');
  ok(Drop.under(1.5, .5, 37.4) === 30 && Drop.under(1.5, .5, 30.02) === 30 && Drop.under(1.5, .5, 30) === null, 'half way down it still falls (a height between two cells), on the bottom it does not');
  flat(50, (y, x) => x === 1 && y >= 30 ? (y < 34 ? WAT : AIR) : undefined);
  ok(Drop.under(1.5, .5, 50) === 34, 'over water: its surface (a body never hangs in the air; who walks does not enter water this deep, who falls does)');
  flat(50, (y, x) => x === 1 && y >= 30 ? (y < 31 ? WAT : AIR) : undefined);
  ok(Drop.under(1.5, .5, 50) === 30 && Drop.under(1.5, .5, 31) === 30 && Drop.under(1.5, .5, 30) === null, 'over water a cell deep: its bed (that water is waded, not stood on)');
  flat(50, (y, x) => x === 1 && y >= 30 ? (y < 34 ? WAT : AIR) : undefined);
  ok(Drop.under(1.5, .5, 32) === null && Drop.under(1.5, .5, 34) === null, 'in the water and on it nobody falls (a place in deep water does not sink to the bed)');
  flat(50, (y, x) => x === 1 && y >= 30 ? (y === 40 ? FURN : AIR) : undefined);
  ok(Drop.under(1.5, .5, 50) === 41, 'over a table in the hole: the table');
  flat(50, (y, x) => x === 1 && y >= 30 ? (y === 40 ? LEAF : AIR) : undefined);
  ok(Drop.under(1.5, .5, 50) === 41, 'over a crown: the leaves hold it');
  flat(400, (y, x) => x === 1 && y >= 20 ? AIR : undefined);
  ok(Drop.under(1.5, .5, 400) === null && Drop.under(1.5, .5, 300) === 20, 'a floor further down than the look of a falling body reaches (300 cells) is not known yet: it is asked again on the way');
}

// ---- 2. the same fall for everybody ----
// the older rules, as they were written (frames of 1/60 s to come down h cells)
const OLD = {
  'an animal (22 cells a second)': (o, g, dt) => { o.y = Math.max(g, o.y - dt * 22); },
  'a resident whose place lost its floor (24 cells a second)': (o, g, dt) => { o.y = Math.max(g, o.y - dt * 24); },
  'a walker stepping down (16 cells a second)': (o, g, dt) => { o.y = Math.max(g, o.y - dt * 16); },
  'a townsperson, a parked car (a gravity of 45)': (o, g, dt) => { o.v = (o.v || 0) + 45 * dt; o.y = Math.max(g, o.y - o.v * dt); },
};
{
  flat(50, (y, x) => x === 1 && y >= 30 ? AIR : undefined);
  const frames = step => { let n = 0; for (; n < 10000 && step(); n++); return n; };
  const law = { y: 50 }, nLaw = frames(() => Drop.to(law, 30, 1 / 60) === 0 && law.y > 30);
  const walker = { y: 50, ny: -1 }, nWalk = frames(() => { Nav.lift(walker, 30, 1 / 60); return walker.y > 30; });
  const kept = { x: 1.5, z: .5, y: 50 }, nKept = frames(() => { Nav.fall(kept, 1 / 60); return kept.y > 30; });
  const beast = { x: 1.5, z: .5, y: 50, no: { up: 1, dn: 3, hh: 2 } }, nBeast = frames(() => { const g = Nav.sink(beast); if (g != null) Drop.to(beast, g, 1 / 60); return g != null && beast.y > 30; });
  const T = Math.sqrt(2 * 20 / GRAV);
  ok(nLaw === nWalk && nLaw === nKept && nLaw === nBeast && near((nLaw + 1) / 60, T, 1 / 60), `20 cells down take everybody the same ${nLaw + 1} frames (${T.toFixed(2)} s): a walker whose height follows the floor (${nWalk + 1}), a resident whose place lost its floor (${nKept + 1}), an animal (${nBeast + 1})`);
  ok(beast.y === 30 && beast.ldg === 9, 'the animal is at the bottom, and the pit it fell into is marked for its way out (Nav.pit)');
  for (const [who, f] of Object.entries(OLD)) { const o = { y: 50 }; console.log(`  (before: ${who}: ${frames(() => { f(o, 30, 1 / 60); return o.y > 30; }) + 1} frames)`); }
  flat(50, (y, x) => x === 1 && y >= 30 ? (y < 34 ? WAT : AIR) : undefined);
  const wet = { x: 1.5, z: .5, y: 50 }; for (let i = 0; i < 200; i++) Nav.fall(wet, 1 / 60);
  ok(wet.y === 34, 'over water the resident comes down to it too (the older rule left it standing in the air)');
  flat(50); const st = { x: .5, z: .5, y: 50, vy: -7 }; Nav.fall(st, 1 / 60); ok(st.y === 50 && st.vy === 0, 'and one that stands, stands');
  const up = { y: 50, ny: -1 }; let n = 0; for (; n < 1000 && up.y < 51; n++) Nav.lift(up, 51, 1 / 60);
  ok(near(n / 60, 1 / DROP.up, 1 / 60 + 1e-9), 'a stair up is taken at the rate of everybody\'s feet');
  const hop = { y: 50, ny: 53 }; Nav.lift(hop, 50, 1 / 60); ok(hop.hop > 0 && near(hop.y, 50 + DROP.hop / 60, 1e-9), 'a ledge higher than a stair ahead: the jump, at its rate');
}

// ---- 3. nobody writes a law of its own again ----
{
  const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js')), code = f => read(f).replace(/\/\/[^\n]*/g, '');
  // (a gravity written as a number: next to a step of time, or under the root of the speed of a jump)
  const NUM = /(?<![.\d])(?:62|45)\)?\s*\*\s*(?:dt|q|h)\b|\b(?:dt|q|h)\s*\*\s*(?:62|45)\b(?!\.)|Math\.sqrt\(\s*2\s*\*\s*(?:62|45)\b/;
  const num = files.filter(f => NUM.test(code(f)));
  ok(num.length === 0, `no gravity is written as a number where it is used (${num.join(', ') || 'none'})`);
  const decl = files.filter(f => /\bconst GRAV\b/.test(code(f)));
  ok(decl.length === 1 && decl[0] === '00_util.js', `the gravity of the world is declared once (${decl.join(', ')})`);
  const alias = [['78_ball.js', /const BALL_G = GRAV;/], ['78_glide.js', /const GLIDE_G = GRAV;/], ['78_susp.js', /^\s*g: GRAV,/m]].filter(([f, re]) => !re.test(read(f))).map(a => a[0]);
  ok(alias.length === 0, `the gravities with names of their own are the world's: the ball, the board, the suspension (${alias.join(', ') || 'all three'})`);
  // (two more numbers are gravity on purpose and are not the fall of a body: RP_G and KIN_G = 49, the real 9.81 m/s², in the formulas of
  // rails, grades and the tipping of a vehicle, which are written in real units; SEA_G, a third of the real one, the speed of the waves)
  const real = [['09_rphys.js', /const RP_G = 49;/], ['73_kin.js', /const KIN_G = 49;/]].filter(([f, re]) => !re.test(read(f))).map(a => a[0]);
  ok(real.length === 0, `the two gravities that stay real on purpose (rails and grades, the tipping of a vehicle: 49) are where they were (${real.join(', ') || 'both'})`);
  // who brings a body down goes through the law
  const must = { '71_nav.js': 3, '72_fauna.js': 2, '72_flock.js': 2, '76_life.js': 1, '78_drive.js': 2, '79_boom.js': 2, '79_leash.js': 1, '79_pen.js': 1, '79_sport.js': 1 };
  const miss = Object.entries(must).filter(([f, n]) => (code(f).match(/\bDrop\.(?:to|feet|under|v)\(/g) || []).length < n).map(a => a[0]);
  ok(miss.length === 0, `whoever brings a body down asks Drop: animals, herds and flocks with their dog and people, the animals of a pen, pets on the leash, walkers, residents and their dogs, townspeople and parked cars over a hole, a mount or a vehicle off the ground, a player of a game after a jump (${miss.join(', ') || Object.keys(must).length + ' files'})`);
  const only = files.filter(f => f !== '71_drop.js' && /\bDROP\.vmax\b/.test(code(f)));
  ok(only.length === 0, `the fastest fall is asked through Drop.v, not rebuilt from DROP.vmax (${only.join(', ') || 'nobody does'})`);
}
if (fails) { console.log(`\n${fails} check(s) failed`); process.exit(1); }
console.log('ok: one fall for every body');
