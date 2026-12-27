// The film of a ride (?drive): the endless way, the lane kept free, the camera's director, the puddles: node tools/cruise.test.mjs
// (no browser: the game in a Node vm, tools/gen/load.mjs). Fails when:
//  1. Cruise.pick goes back to a place it has just been to while there is another, turns round where there is a way on, or gives two answers to one question;
//  2. Cruise.join takes a way that leaves the old one backwards, makes a jump in the line, moves the car (its place on the new line is another), or
//     a line grows without end over a long ride;
//  2b. a jog of a few cells where two pieces of a way meet (Kin.unjog) stays a bend that no vehicle takes, the way moves off its road for it, or a
//     way without a jog is changed;
//  3. the lane kept free (Town.keep) lets somebody in ahead of the car on its own way, or keeps out anybody else: the oncoming lane, the lane beside,
//     a side road, the way behind; or it goes on after nobody has asked for it any more, or in a world shared with other players; a door of the
//     the roads as full as ever while it is held; a door of the
//     world (Spawn.way, the stream of a road, its far look) that does not ask it;
//  4. a shot of the director: the spring overshoots, depends on the length of the frames or does not arrive; an idiom comes again before its gap, or
//     without a clear view of the vehicle; the eye does not rise over another vehicle on the line of sight; the numbers of a following shot put the camera under the road or into the vehicle;
//  5. a puddle: the shader and the game answer differently, no rain leaves a puddle, more rain makes one smaller, or in full rain the share of
//     hard ground under water is not a share a wet road has;
//  6. the programme of the sky of the film gives no rain at the start, or a day of it only one weather; its page keeps a setting or a saved world.
import { game } from './gen/lib.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './gen/load.mjs';
const W = await game(), G = W.G, { Cruise, CRUISE, Cine, CINE, CINE_SHOTS, Navi, Town, Puddle, PUD, Film, FILM, Wx } = G;
let bad = 0; const fail = m => { bad++; if (bad <= 30) console.log('✗ ' + m); }, src = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8'), near = (a, b, e) => Math.abs(a - b) <= e;

// ---- 1. where next ----
{
  const S = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (i || j) S.push({ x: i * 2100 + 90 * j, z: j * 2100 - 70 * i, k: 1 });
  let x = 0, z = 0, yaw = 0, turns = 0; const been = [];
  for (let n = 0; n < 60; n++) {
    const here = S.map(s => ({ ...s, x: s.x + Math.round(x / 2100) * 2100, z: s.z + Math.round(z / 2100) * 2100 })), a = Cruise.pick(here, x, z, yaw, been, 5 + n), b = Cruise.pick(here, x, z, yaw, been, 5 + n);
    if (!a.length) { fail('pick finds no place'); break; } if (a[0] !== b[0]) fail('pick answers differently to the same question');
    const s = a[0], k = Cruise.key(s); if (been.includes(k)) fail(`pick goes back to ${k} after ${been.length - been.lastIndexOf(k)} places`);
    const to = Math.atan2(s.x - x, s.z - z); if (Math.cos(to - yaw) < -.3) turns++; been.push(k); if (been.length > CRUISE.last) been.shift(); yaw = to; x = s.x; z = s.z;
  }
  if (turns > 6) fail(`the journey turns back ${turns} times in 60 places`);
  if (Cruise.pick([{ x: 100, z: 0, k: 1 }], 0, 0, 0, [], 1).length) fail('pick takes a place the car already stands in');
}
// ---- 2. the joint ----
{
  const line = (x, z, yaw, n, bend = 0) => { const P = [[x, z]]; for (let i = 0; i < n; i++) { yaw += bend; x += Math.sin(yaw) * 10; z += Math.cos(yaw) * 10; P.push([x, z]); } return Navi.line(P); };
  let l = line(0, 0, 0, 300), s = 0, most = 0;
  for (let i = 0; i < 40; i++) {
    s = l.L - CRUISE.ahead + 20; const e = Navi.at(l, l.L), m = line(e.x, e.z, e.yaw, 420, .004 * (i % 3 - 1)), a = Navi.at(l, s), J = Cruise.join(l, m, s); if (!J) { fail('join refuses a way straight on'); break; }
    const q = Navi.line(J.pts), b = Navi.at(q, s - J.cut); if (!near(a.x, b.x, .5) || !near(a.z, b.z, .5)) fail(`the joint moves the car from ${a.x | 0}, ${a.z | 0} to ${b.x | 0}, ${b.z | 0}`);
    for (let k = 1; k < J.pts.length; k++) if (Math.hypot(J.pts[k][0] - J.pts[k - 1][0], J.pts[k][1] - J.pts[k - 1][1]) > 11) { fail('a jump in the joined line'); break; }
    if (!near(q.L, l.L - J.cut + m.L, 1)) fail('the joined line is not as long as its parts'); most = Math.max(most, J.pts.length); l = q;
  }
  if (most > 700) fail(`the line grows with the ride: ${most} points`);
  const e = Navi.at(l, l.L); if (Cruise.join(l, line(e.x, e.z, e.yaw + Math.PI, 100), s)) fail('join takes a way that turns back'); if (Cruise.join(l, line(e.x + 60, e.z, e.yaw, 100), s)) fail('join takes a way that begins elsewhere');
}
// ---- 2b. a corner a car can take ----
{
  const { Kin } = G, R = 26, wr = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), sharp = l => { let m = 0; for (let s = 0; s < l.L - 14; s++) m = Math.max(m, wr(Navi.at(l, s + 12).yaw - Navi.at(l, s).yaw)); return m; };
  const near2 = (l, p) => { let d = 1e9; for (let s = 0; s <= l.L; s += .5) { const q = Navi.at(l, s); d = Math.min(d, Math.hypot(q.x - p[0], q.z - p[1])); } return d; };
  const JOGS = { 'a hook past the corner and back': [[0, 0], [0, 80], [0, 100], [-1, 106], [-4, 104], [6, 103], [30, 103], [120, 103]], 'a step aside': [[0, 0], [0, 100], [3, 100.5], [3.5, 104], [3.5, 200]],
    'a corner in three pieces': [[0, 0], [0, 100], [1, 103], [4, 104], [4.5, 104.5], [100, 105]], 'two pieces that meet a few cells apart': [[-100, 0], [0, 0], [.2, -1.3], [.7, -6], [2, -23], [3, -120]] };
  for (const [what, P] of Object.entries(JOGS)) {
    const a = Navi.line(Kin.round(P, R)), Q = Kin.unjog(P, R), b = Navi.line(Kin.round(Q, R)); if (sharp(b) > 1.1) fail(`${what}: still a bend of ${(sharp(b) * 57.3).toFixed(0)}° within 12 cells (${(sharp(a) * 57.3).toFixed(0)}° before)`);
    if (Q[0] !== P[0] || Q[Q.length - 1] !== P[P.length - 1]) fail(`${what}: the ends of the way moved`); for (const q of Q) if (near2(Navi.line(P), q) > G.KIN_JOG + .1) fail(`${what}: the way leaves its road`);
  }
  for (const P of [[[0, 0], [0, 100], [100, 100]], [[0, 0], [10, 90], [40, 160], [90, 200]]]) if (Kin.unjog(P, R) !== P) fail('a way without a jog is changed');
}
// ---- 3. the lane kept free ----
{
  let t = 100; const C = Wx.clock, N = G.Net, r = N.role; Wx.clock = () => t; const l = Navi.line([[0, 0], [0, 6000]]), c = {}; Town.keep(c, l, 500);
  for (const d of [20, 300, 1500, 2300]) if (!Town.keptAt(0, 500 + d, 0)) fail(`the lane is open ${d} cells ahead`);
  for (const [w, x, z, y] of [['the oncoming lane', 10, 900, Math.PI], ['a car that comes against it in the same lane', 0, 900, Math.PI], ['the next lane', 10.5, 900, 0], ['a side road', 0, 900, Math.PI / 2], ['the way behind', 0, 380, 0], ['the far end', 0, 3400, 0]]) if (Town.keptAt(x, z, y)) fail(`${w} is kept too`);
  { const Q = { sd: 77, D: 6, stub: false }, on = () => { let n = 0; for (let j = 0; j < 4000; j++) if (Town.rdOn(Q, j, 5000)) n++; return n; }, k = on(), q = Town.kq; Town.kq = null; const all = on(); Town.kq = q; if (!(all > 200 && k > all * .25 && k < all * .55)) fail(`the roads carry ${k} cars while a lane is held, ${all} else`); }
  t += 5; if (Town.keptAt(0, 900, 0)) fail('the hold does not lapse'); Town.keep(c, l, 700); if (!Town.keptAt(0, 900, 0)) fail('the hold does not come back');
  N.role = 'host'; N.peers.set('p', {}); if (!G.Lock.net() || Town.keptAt(0, 900, 0)) fail('a lane is kept in a shared world'); N.peers.delete('p'); N.role = r; Wx.clock = C; Town.kq = null;
  const st = Town._net; Town._net = { k: [] }; Wx.clock = () => t; Town.keep(c, l, 700); if (!Town.keptAt(0, 900, 0)) fail('a town with streets (Town.net, no players) opens the lane'); Town._net = st; Wx.clock = C; Town.kq = null;
  for (const [f, re] of [['71_spawn.js', /how !== 'must' && Town\.keptAt/], ['74_town_spawn.js', /this\.keptAt\(/], ['74_town_far.js', /Town\.keptAt\(/]]) if (!re.test(src(f))) fail(`${f} does not ask whether the lane is kept`);
}
// ---- 4. the director ----
{
  const run = (dt, T) => { const V = [0]; let x = 0, top = 0; for (let t = 0; t < T - 1e-9; t += dt) { x = Cine.spring(x, 1, V, 0, 1.1, dt); top = Math.max(top, x); } return [x, top]; };
  const [a, ta] = run(1 / 60, 3), [b] = run(1 / 15, 3), [c] = run(1 / 60, 12); if (!near(a, b, .002)) fail(`the spring depends on the frames: ${a} and ${b}`); if (ta > 1.0001) fail('the spring overshoots'); if (!near(c, 1, .01)) fail('the spring does not arrive');
  const m = { vis: 1, water: 0, relief: 0, sun: 0, town: 0, wet: 0, rain: 0, night: 0, bend: 0 };
  for (const [id, D] of Object.entries(CINE_SHOTS)) {
    if (Cine.score(D, { ...m, vis: .3 }, 999) >= 0) fail(`${id} is taken without a view of the vehicle`); if (D.gap && Cine.score(D, m, D.gap - 1) >= 0) fail(`${id} comes again before its gap`);
    if (!(D.T[0] >= 5 && D.T[1] <= 60 && D.T[0] < D.T[1])) fail(`${id} lasts ${D.T}`); if (D.at) continue;
    for (let i = 0; i < 40; i++) for (const k of [0, .5, 1]) { const o = {}, E = [], F = [], r = [i % 2, (i * .37) % 1, (i * .61) % 1, .5]; D.rig(o, k, r); Cine.place(o, { x: 0, y: 0, z: 0, yaw: 0 }, E, F);
      if (E[1] < 1) fail(`${id} goes under the road`); if (Math.abs(E[0]) < 5.5 && Math.abs(E[2]) < 13 && E[1] < 12) fail(`${id} is inside the vehicle: ${E.map(v => v.toFixed(1))}`); if (![...E, ...F, o.fov].every(Number.isFinite)) fail(`${id} gives no number`); }
  }
  // other vehicles: from the height Cine.over names, the line from the roof to the eye passes over every body, the eye is out of them, and nobody in the way changes nothing
  { let n = 0; const h = i => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); }; for (let i = 0; i < 3000; i++) {
    const S = [0, 7.4, 0], az = h(i) * 6.28, r = 16 + h(i + .1) * 40, E = [Math.sin(az) * r, 1.5 + h(i + .2) * 14, Math.cos(az) * r], d = 13 + h(i + .3) * 40, g = h(i + .4) * 6.28, w = h(i + .5) * 6.28, b = [Math.sin(g) * d, Math.cos(g) * d, Math.sin(w), Math.cos(w), 11 + h(i + .6) * 20, 5.5, 6 + h(i + .7) * 12];
    const y = Cine.over(S, E, [b]), inside = (x, z, m) => Math.abs((x - b[0]) * b[2] + (z - b[1]) * b[3]) < b[4] + m && Math.abs((x - b[0]) * b[3] - (z - b[1]) * b[2]) < b[5] + m; if (inside(0, 0, 1)) continue;
    let hit = 0, was = 0, by = 0; for (let k = 0; k <= 200; k++) { const t = k / 200, x = E[0] * t, z = E[2] * t; if (inside(x, z, 0)) { if (S[1] + (y - S[1]) * t < b[6]) hit = 1; if (S[1] + (E[1] - S[1]) * t < b[6]) was = 1; } if (inside(x, z, 1.5) && S[1] + (E[1] - S[1]) * t < b[6] + .6) by = 1; }
    if (was) n++; if (hit) { fail(`the eye at ${y.toFixed(1)} does not see over a body ${b[6].toFixed(1)} high`); break; } if (!by && !inside(E[0], E[2], CINE.body) && y > E[1]) { fail('the eye rises over a body that is not in the way'); break; } }
    if (n < 200) fail(`only ${n} bodies stood in the way`); if (Cine.over([0, 7, 0], [20, 5, 0], []) !== 5) fail('the eye rises over nobody'); }
  if (Cine.score(CINE_SHOTS.low, { ...m, busy: 1 }, 999) >= Cine.score(CINE_SHOTS.low, m, 999)) fail('traffic does not make a shot close to the road worse');
  const P = CINE_SHOTS.puddle; if (Cine.score(P, { ...m, wet: 1, rain: 1 }, 999) <= Cine.score(CINE_SHOTS.chase, { ...m, rain: 1 }, 999)) fail('a puddle in the rain is not worth a shot'); if (Cine.score(P, m, 999) > Cine.score(CINE_SHOTS.chase, m, 999)) fail('a puddle shot with no puddle');
}
// ---- 5. puddles ----
{
  // the hash of the shader, read from its text and run on whole numbers as the GPU does
  const g = src('19_puddle.js'), h = /float pudH\(ivec2 p\)\{([^}]*)\}/.exec(g)[1], K = [...h.matchAll(/(\d+)u/g)].map(m => +m[1]);
  const hs = (x, z) => { let v = (Math.imul(x, K[0]) + Math.imul(z, K[1])) >>> 0; v = Math.imul((v ^ (v >>> K[2])) >>> 0, K[3]) >>> 0; v = (v ^ (v >>> K[4])) >>> 0; return (v & K[5]) / 65535; };
  for (let i = 0; i < 400; i++) { const x = (i * 7919) % 4001 - 2000, z = (i * 104729) % 9001 - 4500; if (hs(x, z) !== Puddle.h2(x, z)) { fail(`the shader and the game cut the puddles from different noise at ${x}, ${z}`); break; } }
  let wet = 0, half = 0, n = 0; for (let x = -600; x < 600; x += 3.1) for (let z = -600; z < 600; z += 7.3) { const a = Puddle.at(x, z, 1), b = Puddle.at(x, z, .5); n++; wet += a > .5; half += b > .5; if (b > a + 1e-9) fail('more rain makes a puddle smaller'); if (Puddle.at(x, z, 0)) fail('a puddle in dry weather'); }
  if (!(wet / n > .08 && wet / n < .35)) fail(`${(wet / n * 100).toFixed(1)} % of the ground is under water in full rain`); if (half >= wet) fail('the puddles do not grow with the rain');
  if (Puddle.hard(G.MAT ? G.MAT.grass : 4)) fail('grass holds puddles'); console.log(`puddles: ${(half / n * 100).toFixed(1)} % of hard ground in half the rain, ${(wet / n * 100).toFixed(1)} % in full rain`);
}
// ---- 6. the film ----
{
  for (let sd = 1; sd < 40; sd++) { if (Film.part(sd, 0, FILM.hour)[0] !== 3) fail('the film does not begin in the rain'); const S = new Set(), R = []; for (let n = 1; n < 40; n++) { const [m, t] = Film.part(sd, n, n % 2 ? 22 : 12); S.add(m); R.push(t); if (!(m >= 1 && m <= 4)) fail(`weather ${m}`); }
    if (S.size < 3) fail(`one weather for a whole day in world ${sd}`); if (Math.min(...R) < 120) fail('the weather jumps'); }
  if (!Film.dark(22) || !Film.dark(3) || Film.dark(12)) fail('the film takes day for night');
  if (!/if \(this\.ro\) return true/.test(src('00_util.js')) || !/if \(store\.ro\) \{ this\.id = null; return; \}/.test(src('75_save.js')) || !/Film\.page\) \{ store\.ro = 1;/.test(src('99_main.js'))) fail('the page of the film keeps something');
}
console.log(bad ? `cruise: ${bad} failures` : 'cruise: all ok'); process.exit(bad ? 1 : 0);
