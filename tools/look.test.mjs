// What the camera sees is made first (LOOK, 32_land.js; docs/ARCHITECTURE.md "The order of the world's making follows the eye").
// A land in a vm and a real camera of the game:
// 1. seen: a box of land ahead of the camera is in the picture, one behind it is not; with no camera known every box counts as seen;
// 2. the plan of far tiles: of two tiles of one level the one in the picture, when it is no farther, is never handed out after the one
//    outside it; most of the first tiles handed out are in the picture;
// 3. the deadline at a worker: a tile outside the picture is due LOOK.turn later than the same tile inside it, a hole outside still
//    before a tile that only refines;
// 4. a column in the picture is due before a column at the same distance outside it;
// 5. the camera turns round: the plan is made anew, the order turns with it, and the tiles out at the workers get the new deadlines;
//    a turn of a few degrees, or a second plan at once, does not make it anew;
// 6. the order alone depends on the view: the tiles wanted are the same set whichever way the camera looks;
// 7. a camera that circles the place from outside (the start screen): the land between the eye and the place first.
import assert from 'node:assert/strict';
import { game, house, land } from './gen/lib.mjs';
const patch = s => s.replace('globalThis.__W = {', 'globalThis.__W = { Camera, LOOK, LODW, LODT, LodPool, ckey,');
const spec = { seed: +(process.env.SEED || 42) }, W = await game({ patch }), L = land(W, spec, house(W, spec)).L, { LOOK, LODW, LODT } = W;
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
const px = 40, pz = 40, py = W.LG + 12;
const camAt = (eye, f) => { const c = new W.Camera(); c.fov = 1.1; c.far = 4000; c.eye = eye; const n = Math.hypot(...f); c.f = f.map(v => v / n); c.update(16 / 9); return c; };
const east = camAt([px, py, pz], [1, -.05, 0]), west = camAt([px, py, pz], [-1, -.05, 0]);
let clock = 1000; L.jnow = () => clock;
const plan = cam => { L.gaze(cam); L.lplan = null; clock += 1; L.px = px; L.py = py; L.pz = pz; L.lodPlan(); return L.ltodo.concat(L.lloc).slice().reverse(); };   // (handed out from the end)
const box = t => { const s = LODT * (2 << t[0]); return [t[1] * s, t[2] * s, t[1] * s + s, t[2] * s + s]; }, dist = t => { const [x0, z0, x1, z1] = box(t); return Math.hypot(Math.max(x0 - px, 0, px - x1), Math.max(z0 - pz, 0, pz - z1)); };
// 1
L.gaze(east); assert.ok(L.seen(px + 300, pz - 20, px + 340, pz + 20), 'ahead: seen'); assert.ok(!L.seen(px - 340, pz - 20, px - 300, pz + 20), 'behind: not seen');
L.gaze(null); assert.ok(L.seen(px - 340, pz - 20, px - 300, pz + 20), 'no camera: every box counts'); pass('a box ahead of the camera is seen, one behind is not; without a camera all count');
// 2
const order = (cam, T) => { let bad = 0, pairs = 0; L.gaze(cam); const S = T.map(t => L.seen(...box(t))), D = T.map(dist);
  for (let i = 0; i < T.length; i++) if (!S[i] && D[i] > LODT * (2 << T[i][0])) for (let j = i + 1; j < T.length; j++) if (S[j] && T[j][0] === T[i][0] && D[j] <= D[i]) { bad++; } else pairs++;
  const far = T.map((t, i) => i).filter(i => D[i] > LODT * (2 << T[i][0])), n = Math.min(40, far.length), first = far.slice(0, n).filter(i => S[i]).length; return { bad, n, first, seen: S.filter(Boolean).length, all: T.length }; };   // (first: of the tiles that do not touch the player's own, which are due all round)
const TE = plan(east), oe = order(east, TE);
assert.ok(oe.all > 100 && oe.seen > 20 && oe.seen < oe.all * .6, `the plan has tiles in the picture and outside it (${oe.seen} of ${oe.all})`);
assert.equal(oe.bad, 0, 'no tile outside the picture is handed out before a tile of its level in the picture that is no farther');
assert.ok(oe.first >= oe.n * .7, `the first tiles handed out are in the picture (${oe.first} of ${oe.n})`);
pass(`${oe.all} far tiles wanted, ${oe.seen} in the picture: those first (${oe.first} of the first ${oe.n})`);
// 3
{ L.gaze(east); const sIn = TE.find(t => L.seen(...box(t)) && t[0] === 2), sOut = TE.find(t => !L.seen(...box(t)) && t[0] === 2); assert.ok(sIn && sOut);
  const a = L.lodDue(...sIn.slice(0, 3)), b = L.lodDue(...sOut.slice(0, 3)); assert.ok(Math.abs(b - a - LOOK.turn) < 1e-9, `outside the picture: due ${LOOK.turn} s later (${a} and ${b})`);
  assert.ok(b < LODW.late + LOOK.turn && a < LODW.late, 'a hole outside the picture is still due before a tile that only refines outside it');
  L.gaze(null); assert.equal(L.lodDue(...sOut.slice(0, 3)), a, 'no camera: the deadline as it was'); pass(`a tile outside the picture is due ${LOOK.turn} s later at a worker`); }
// 4
{ L.gaze(east); L.fx = 1; L.fz = 0; L.vs = 0; const a = L.due(px + 200, pz, false), b = L.due(px - 200, pz, false), c = L.due(px, pz + 200, false);
  assert.ok(a < c && c <= b, `a column: in the picture ${a.toFixed(2)} s, beside ${c.toFixed(2)} s, behind ${b.toFixed(2)} s`); assert.equal(L.due(px - 200, pz, true), L.due(px + 200, pz, true), 'the 3×3 under the player is due the same all round');
  pass('a column in the picture is due before one beside or behind the camera; the 3×3 under the player all round'); }
// 5
{ const sent = [], aims = []; let seq = 0; L.pid = 1; W.LodPool.ok = true; W.LodPool.use = () => true; W.LodPool.flush = () => {}; W.LodPool.cut = () => false;
  W.LodPool.send = (l, t, id, p) => { if (sent.length >= 30) return 0; const j = ++seq; W.LodPool.jobs.set(j, { L: l, id, k: t[0], tx: t[1], tz: t[2], p, w: {} }); l.lpend.set(id, j); sent.push({ j, t, p }); return 1; };
  W.LodPool.aim = (j, p) => { aims.push({ j, p }); return true; };
  plan(east); L.lodFeed(); assert.equal(sent.length, 30); L.gaze(east); const inE = sent.filter(s => L.seen(...box(s.t))).length; assert.ok(inE >= 12 && sent.every(s => L.seen(...box(s.t)) || dist(s.t) <= LODT * (2 << s.t[0])), `the tiles handed to the workers are in the picture, or touch the player's own (${inE} of 30 in the picture)`);
  // (the plan is made anew by the land's own update when the view has moved)
  const moved = cam => { L.gaze(cam); return L.lookMoved(L.lplan); };
  assert.ok(!moved(camAt([px, py, pz], [1, -.05, .1])), 'a turn of 6 degrees keeps the plan'); assert.ok(moved(camAt([px, py, pz], [1, -.05, .4])), 'a turn of 22 degrees asks for a new one'); assert.ok(moved(camAt([px + 30, py, pz], [1, -.05, 0])), 'so does an eye that has moved');
  aims.length = 0; const TW = plan(west), ow = order(west, TW.filter(t => !L.lpend.has(t[0] + W.ckey(t[1], t[2]) * 8)));
  assert.equal(ow.bad, 0, 'the order turned with the camera'); assert.ok(ow.first >= ow.n * .7, `now the tiles in the west come first (${ow.first} of ${ow.n})`);
  assert.equal(aims.length, 30, 'every tile out at a worker got its deadline anew'); L.gaze(west);
  const later = aims.filter(a => { const s = sent.find(s => s.j === a.j); return !L.seen(...box(s.t)) && a.p > s.p; }).length, out = sent.filter(s => !L.seen(...box(s.t))).length;
  assert.ok(out >= 10 && later === out, `the tiles now outside the picture are due later there (${later} of ${out})`);
  pass(`the camera turned round: a new plan, the west first, ${later} tiles out at the workers moved back`);
  for (const s of sent) { W.LodPool.jobs.delete(s.j); } L.lpend.clear(); L.pid = 0; W.LodPool.ok = false; W.LodPool.use = () => false; }
// 6
{ const key = t => t.slice(0, 3).join(','), a = new Set(plan(east).map(key)), b = new Set(plan(west).map(key)), c = new Set(plan(null).map(key));
  assert.equal(a.size, b.size); assert.equal(a.size, c.size); for (const k of a) assert.ok(b.has(k) && c.has(k), 'the same tile is wanted ' + k);
  pass(`the same ${a.size} tiles are wanted whichever way the camera looks, and with none`); }
// 7
{ const eye = [px + 260, py + 180, pz], out = camAt(eye, [px - eye[0], py - eye[1], pz - eye[2]]), T = plan(out), o = order(out, T);
  assert.equal(o.bad, 0); assert.ok(o.seen > 20 && o.seen < o.all, `a camera outside looking in sees part of the land (${o.seen} of ${o.all})`); assert.ok(o.first >= o.n * .7, `and that part is first (${o.first} of ${o.n})`);
  const t0 = performance.now(); for (let i = 0; i < 20; i++) plan(out); const ms = (performance.now() - t0) / 20; assert.ok(ms < 25, `a plan is cheap (${ms.toFixed(1)} ms)`);
  pass(`a camera that circles the place from outside: ${o.seen} of ${o.all} tiles in its picture come first; a plan takes ${ms.toFixed(1)} ms`); }
console.log(`\n${ok} checks passed`);
