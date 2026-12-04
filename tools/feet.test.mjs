// The height of a body that follows a plan has one writer a frame (Drop.stand, src/game/71_drop.js), and whoever takes such a body
// over hands it back only where the other will keep it (Nav.chase, src/game/71_nav.js).   node tools/feet.test.mjs   (a second or two)
//
// Found on a report with two pictures (build 609): two residents at the rim of a crater by a pond, one of them going up and down every
// frame. Reproduced in the game by a blast beside a bench somebody sat on: the body went between the level of its town and a fall
// towards the floor of the crater 275 times in 25 seconds. Three writers gave it a height in one frame, each right on its own:
//   · the day of the resident (Folk.place) asked the ground, but at the place of the day, not where the body was;
//   · the reaction to the blast (Evt.body) moved the body and wrote the level of the town again: over a crater that is the air;
//   · Nav.keep found no floor within reach under that height, took the body off its plan and let it fall, and as soon as the floor
//     came within reach it gave the body back to the plan at the plan's height: the air again, one frame later.
// And the speed of the fall was kept from one such round to the next, so after a second the body fell a cell and a half in a frame.
//
// Checked here with the real frame of a resident (Folk.claim, Folk.place, Evt.body, Nav.mind, Nav.keep) on a world of cells:
//   1. a plan whose level is the air over a pit deeper than Nav reaches: the body comes down once and stands on the floor of the pit;
//   2. a resident whose reaction takes them over a crater walks down into it and stands there: never lifted onto nothing;
//   3. the same where the crater is under the bench they sat on (they cannot move away: the picture of the report);
//   4. two who find a bench taken stand on two spots in front of it, frame after frame, on ground that was edited too (the spot in
//      the row and the state of the fall were one field of the body, c.sk: the one erased the other every frame);
//   5. the rules in the source: a reaction writes no height of its own; the field of the fall belongs to Drop.stand alone.
import fs from 'node:fs';
const { load } = await import('./city.mjs');
const WALK = { w: null }, Life = { T: 12, h: 12 };
const X = load(['10_shape', '71_ground', '71_drop', '71_nav', '77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_evt'], {
  ckey: (cx, cz) => (cx + 32768) * 65536 + (cz + 32768), Walk: WALK, Life, LIFE_DOGS: ['Rex'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] },
  sexed: (s, t) => t, Sit: {}, toast() {}, Sfx: { play() {} }, Mind: { like: () => 1 }, Town: { cars: [], ready: () => true, loaded: () => true }, _turn: (a, b) => b, lifeOn: () => true,
}, 'X.Nav = Nav; X.Drop = Drop; X.Folk = Folk; X.Evt = Evt; X.DROP = DROP;');
const { Nav, Drop, Folk, Evt, DROP } = X, MAN = Nav.MAN, DT = 1 / 60;
const fail = m => { console.log('FAIL: ' + m); process.exit(1); };
// a town on level TOP with a pit (a crater) of half-width R round (0, 0), its floor at level FLOOR (12 cells deep: deeper than Nav
// reaches, 8; a crater of a small charge is 6 deep); edited: is the ground known as changed?
const TOP = 16;
const world = (R, edited, FLOOR = 4) => {
  const pit = (x, z) => Math.abs(x) <= R && Math.abs(z) <= R;
  const w = { transp: new Uint8Array(4), cols: { get: () => ({ ready: true }) }, ed: [], modC: edited ? { has: () => true } : null,
    solid: (x, y, z) => y < FLOOR || y < TOP && !pit(x, z), get: (x, y, z) => w.solid(x, y, z) ? 1 : 0 };
  Nav.reset(w); WALK.w = w; return w;
};
// is there a floor right under these feet?
const onFloor = (w, o) => { const Xc = Math.floor(o.x), Zc = Math.floor(o.z), Y = Math.round(o.y); return Math.abs(o.y - Y) < 1e-6 && w.solid(Xc, Y - 1, Zc) && !w.solid(Xc, Y, Zc); };
// the most feet rise in a frame on their own (a step, a hop): more than that is a body put somewhere
const RISE = Math.max(DROP.up, DROP.hop) * DT + 1e-6;
// one body through n frames; step(f) is the frame of whoever owns it. Fails when the body is lifted onto nothing, and when it does
// not stand still in the end. Returns the height it ends on
const frames = (name, w, o, n, step) => {
  let last = o.y, ups = 0, at = '';
  for (let f = 0; f < n; f++) {
    step(f);
    if (!(o.y === o.y)) fail(`${name}: the height is not a number in frame ${f}`);
    if (f > 0 && o.y > last + RISE && !onFloor(w, o)) { ups++; if (!at) at = `frame ${f}: ${last.toFixed(2)} -> ${o.y.toFixed(2)} at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`; }
    if (f >= n - 120 && Math.abs(o.y - last) > 1e-6) fail(`${name}: does not stand still in the end: ${last.toFixed(2)} -> ${o.y.toFixed(2)} in frame ${f} of ${n}`);
    last = o.y;
  }
  if (ups) fail(`${name}: lifted onto nothing ${ups} times in ${n} frames (first in ${at})`);
  return o.y;
};
let n = 0;
{ // 1. Nav.keep alone: the plan gives its place and its level anew every frame, and the level is the air over a pit 12 deep
  const w = world(3, false), o = { x: .5, y: TOP, z: .5 };
  const y = frames('1', w, o, 600, () => { o.x = .5; o.z = .5; o.y = TOP; Nav.mind(o, MAN, 1); Nav.keep(DT); });
  if (y !== 4) fail(`1: not on the floor of the pit: y ${y}`);
  if (!onFloor(w, o)) fail('1: no floor under the feet');
  // …and a pit within reach (5 deep): the plan keeps the body at its level, as it always did, and nothing moves it
  const v = world(3, false); for (const k of ['solid']) { const s0 = v[k]; v[k] = (x, y, z) => s0(x, y, z) || y < TOP - 5; } Nav.reset(v);
  const p = { x: .5, y: TOP, z: .5 }; frames('1b', v, p, 300, () => { p.x = .5; p.z = .5; p.y = TOP; Nav.mind(p, MAN, 1); Nav.keep(DT); });
  n++;
}
// a resident and the frame Folk.update gives it (77_folk.js): the place of the day, the height, the reaction, then Nav
const body = (i, x, z) => ({ ag: { i, seed: 0, sp: 1, role: 'a', hh: {} }, inst: { hip: 9, legs: 0, arms: 0 }, x, y: TOP, z, yaw: 0, gait: 0 });
const day = (x, z, seat) => ({ x, z, yaw: 0, go: 0, move: 0, pose: seat ? 2 : 0, lr: 0, r: null, w: null, v: { tx: '', id: '', p: seat ? { seat } : {} } });
const P = { seats: [] };
Folk.nav = () => ({ W: 0, c: [] });   // (the mask of the town a reaction keeps to: all of it free here)
const frame = (c, st, dt) => {
  Folk.claim(P, c, st); Folk.place(c, st, TOP, dt); if (c.re || c.ev || Evt.list.length) Evt.body(c, st, dt, P, TOP);
  if (c.inst.legs !== 1 && !c.on && !c.hide) Nav.mind(c, MAN, 1);   // (Town.gather: whoever stands on their feet)
};
const boom = (x, z, far) => { const ev = { k: 'boom', x, z, r: 70, must: 0, age: 9, called: 1, E: { far, r: 70 } }; Evt.list = [ev]; return ev; };
{ // 2. somebody stands 14 cells from a blast and comes to look: the place to look from (4 cells from it) is inside the crater, 6 deep
  const w = world(7, true, TOP - 6), c = body(1, 14.5, .5), st = day(14.5, .5);
  Folk.act = new Map([[1, c]]); frame(c, st, -1); Nav.keep(DT);
  c.re = { ev: boom(.5, .5, 2), a: 'watch', t: 1e9, tx: '' };
  const y = frames('2', w, c, 900, () => { frame(c, st, DT); Nav.keep(DT); });
  if (Math.hypot(c.x - .5, c.z - .5) > 7) fail(`2: did not come to look: stands at ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`);
  if (y !== TOP - 6 || !onFloor(w, c)) fail(`2: over the crater and not on its floor: y ${y} at ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`);
  // …and a crater 12 deep: nobody walks off its rim, and nobody hangs over it
  Evt.list = []; const v = world(7, true), d = body(1, 14.5, .5); Folk.act = new Map([[1, d]]); frame(d, st, -1); Nav.keep(DT);
  d.re = { ev: boom(.5, .5, 2), a: 'watch', t: 1e9, tx: '' };
  frames('2b', v, d, 900, () => { frame(d, st, DT); Nav.keep(DT); });
  if (!onFloor(v, d)) fail(`2b: no floor under the feet: y ${d.y} at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`);
  if (d.y !== TOP || Math.abs(d.x) < 7.5) fail(`2b: went down a wall of 12 cells: y ${d.y} at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`);
  Evt.list = []; n++;
}
{ // 3. the report: the ground is gone under somebody who stands, 12 cells deep, and the town's mask lets them go nowhere
  const w = world(7, true), c = body(1, 2.5, .5), st = day(2.5, .5);
  Folk.act = new Map([[1, c]]); Folk.nav = () => ({ W: 1e6, c: { 0: 0 } });   // (every cell of the mask taken: a step of the reaction finds none free)
  frame(c, st, -1); Nav.keep(DT); c.re = { ev: boom(.5, .5, 2), a: 'flee', t: 1e9, tx: '' };
  const y = frames('3', w, c, 900, () => { frame(c, st, DT); Nav.keep(DT); });
  if (y !== 4 || !onFloor(w, c)) fail(`3: not on the floor of the crater: y ${y}`);
  Folk.nav = () => ({ W: 0, c: [] }); Evt.list = []; n++;
}
for (const edited of [false, true]) { // 4. a bench with one place, three who want it: one sits, two stand in front of it on two spots
  const w = world(-1, edited), q = { x: .5, z: .5, yaw: 0, via: [] }, B = [0, 1, 2].map(i => body(i, .5, .5)), st = () => day(.5, .5, q);
  P.seats = [q]; Folk.act = new Map(B.map(c => [c.ag.i, c]));
  const name = '4 (' + (edited ? 'edited' : 'untouched') + ' ground)'; let last = null;
  for (let f = 0; f < 60; f++) {
    for (const c of B) { try { frame(c, st(), f ? DT : -1); } catch (e) { fail(`${name}: the frame of a resident throws: ${e.message}`); } }
    Nav.keep(DT);
    const sit = B.filter(c => c.on), up = B.filter(c => !c.on);
    if (sit.length !== 1 || up.length !== 2) fail(`${name}: ${sit.length} sit and ${up.length} stand in frame ${f}`);
    for (const c of B) if (!(c.y === c.y)) fail(`${name}: the height of ${c.ag.i} is not a number in frame ${f}`);
    const d = Math.hypot(up[0].x - up[1].x, up[0].z - up[1].z); if (d < 2.5) fail(`${name}: the two who stand are ${d.toFixed(2)} cells apart in frame ${f}: one spot for both`);
    const now = up.map(c => c.ag.i + ':' + c.x.toFixed(2) + ',' + c.z.toFixed(2)).join(' '); if (f > 2 && last !== now) fail(`${name}: the spots change between frames: ${last} -> ${now}`); last = now;
  }
  P.seats = []; n++;
}
{ // 5. the rules, read in the source
  const src = f => fs.readFileSync(new URL('../src/game/' + f + '.js', import.meta.url), 'utf8').split('\n');
  const code = l => l.replace(/\/\/.*$/, '');
  // a reaction moves a body and reads the height the one law gave it (c.fy): it never writes a level of its own
  for (const [i, l] of src('79_evt').entries()) { const m = /\bc\.y\s*=(?!=)\s*([\w.]+)/.exec(code(l)); if (m && m[1] !== 'c.fy') fail(`5: 79_evt.js line ${i + 1} gives a body a height of its own: ${l.trim().slice(0, 120)}`); }
  // the state of the fall (o.sk) is written by Drop.stand and by nobody who owns such a body
  for (const f of fs.readdirSync(new URL('../src/game/', import.meta.url)).filter(f => /^(7[1-9]|8\d)_.*\.js$/.test(f) && f !== '71_drop.js'))
    for (const [i, l] of fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8').split('\n').entries()) if (/\b(c|o|b|a|u)\.sk\b/.test(code(l))) fail(`5: ${f} line ${i + 1} uses the field of the fall of a body (sk) for something of its own: ${l.trim().slice(0, 120)}`);
  n++;
}
console.log(`feet: ${n} scenes ok`);
