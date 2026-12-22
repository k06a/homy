// The one way into and out of a vehicle (docs/ARCHITECTURE.md "One concept, one way"): node tools/board.test.mjs
// Anton (2026-12-02): the taxi should open the door the player gets in by. No browser: src/game/78_drive.js and 79_taxi.js are run on
// a car of four seats and four doors. Fails when:
//  1. the opening of a seat's door (Drive.doorP) is not on the side of that seat, or the door that opens (Drive.door) is another side's;
//  2. on the way in from beside the seat the body passes through the car before it reaches the opening, the door of the seat is not open
//     on the way, it is not shut at the end, or the body does not end in the seat (and out: the same backwards, ending where they stand);
//  3. the taxi gives a seat on the other side of the car than the player stands;
//  4. a file that takes a person out of a vehicle (Town.vacate) or seats one who walked up (Town.seat after a walk) does not use
//     Drive.board / Drive.through (the files that are still apart are counted in tools/split.test.mjs).
//  5. the led walk (Walk.lead: the player led along points to the way in of a big vehicle, a gangway, the hall and the stairs of a plane)
//     jumps, runs faster than its pace, leaves the leg it is on (in the plan or in height), does not turn the eyes the way it goes, says it
//     is over before the last point or never; or a file that leads the player along points (a record `go = { P: ... }`) walks them itself
//     instead of Walk.lead;
//  6. the officers who take the arrested player are put into their seats (Law.board seats nobody and does not send the car off: they get in
//     by their doors, Law.backTick, and the car leaves when they are in; in the built game: LAW=d node tools/law.test.mjs).
//  7. what is within reach (a record of Drive.find) is read by its kind anywhere but in Drive.what: the find knows four kinds (a vehicle,
//     an animal, a model put down, a thing of a resident) and a reader that lists them itself forgets one (build 671: the label of the
//     button in Drive.tick and the hint of the headset did not know the bicycle of a resident and threw beside it); or Drive.what has
//     no id for a kind the find makes.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const ctx = vm.createContext(new Proxy({ Math, Object, Array, Number, JSON, Map, Set, console, clamp: (x, a, b) => x < a ? a : x > b ? b : x }, { has: () => true, get: (t, k) => k in t ? t[k] : k in globalThis ? globalThis[k] : stub }));
// (a member of a module as it is written: its text from the source)
const member = (f, n) => { const t = src(f), m = new RegExp(`^  ${n}\\([^)\\n]*\\) \\{`, 'm').exec(t); if (!m) return null; let i = m.index + m[0].length, d = 1; while (d && i < t.length) { const c = t[i++]; if (c === '{') d++; else if (c === '}') d--; } return t.slice(m.index, i); };
const leadSrc = member('70_walk.js', 'lead');   // the led walk of the player, run on a body of the test (5)
vm.runInContext(VM_FAST + src('78_drive.js') + '\n;this.Drive = Drive;\n' + src('79_taxi.js') + '\n;this.Taxi = Taxi;\nthis.Lead = ({ ' + (leadSrc || '') + ' });\nthis.__ev = s => eval(s);', ctx);
const { Drive, Taxi } = ctx;
const bad = [], say = s => bad.push(s);

const car = yaw => ({ x: 40, z: -12, y: 3, yaw, wid: 8, len: 12, occ: [], it: { model: { size: [32, 20, 48], parts: [0, 1, 2, 3].map(d => ({ a: { d } })) } },
  veh: { seats: [[8, 30], [-8, 30], [8, 12], [-8, 12]], hip: 10 }, inst: {} });
for (const yaw of [0, .7, 2.4, -1.9]) {
  const u = car(yaw);
  for (let n = 0; n < 4; n++) {
    const [, b] = Drive.seatAB(u, n), e = Drive.doorP(u, n), [, eb] = Drive.local(u, e[0], e[1]), d = Drive.door(u, n);
    if (Math.sign(eb) !== Math.sign(b) || Math.abs(eb) < u.wid / 2) say(`yaw ${yaw} seat ${n}: the opening of the door is at ${eb.toFixed(2)} across, the seat at ${b}`);
    if (d < 0 || (d & 1) !== (b > 0 ? 0 : 1)) say(`yaw ${yaw} seat ${n}: door ${d} opens, not the one on the seat's side`);
    const [x, z] = Drive.beside(u, n, 1.4), at = [x, u.y, z], q = Drive.body(u, ...Drive.seatAB(u, n), 2), o = {};
    for (const k of ['in', 'out']) {
      const B = Drive.board(u, n, k, at, q); let open = 0, inside = 0, done = false, t = 0;
      while (!done && t < 5) {
        done = Drive.through(B, 1 / 60, o); t += 1 / 60; open = Math.max(open, u.inst.dr[d]);
        const [la, lb] = Drive.local(u, o.x, o.z), s = k === 'in' ? B.m : 1 - B.m;
        if (s < .5 && Math.abs(lb) < u.wid / 2 && Math.abs(la) < u.len / 2) inside = 1;   // through the body on the way to the opening
      }
      const end = k === 'in' ? q : at;
      if (!done) say(`yaw ${yaw} seat ${n} ${k}: never over`);
      if (open < .95) say(`yaw ${yaw} seat ${n} ${k}: the door of the seat opened only ${open.toFixed(2)}`);
      if (u.inst.dr[d] > .01) say(`yaw ${yaw} seat ${n} ${k}: the door is left open (${u.inst.dr[d].toFixed(2)})`);
      if (inside) say(`yaw ${yaw} seat ${n} ${k}: through the body of the car on the way to the door`);
      if (Math.hypot(o.x - end[0], o.y - end[1], o.z - end[2]) > .01) say(`yaw ${yaw} seat ${n} ${k}: ends ${Math.hypot(o.x - end[0], o.z - end[2]).toFixed(2)} away from ${k === 'in' ? 'the seat' : 'where they stand'}`);
    }
  }
  // the taxi: the free back seat on the player's side, whichever side they come from
  for (const side of [1, -1]) {
    const [x, z] = Drive.world(u, 0, side * 9), n = Taxi.seat(u, { x, z }), [, b] = Drive.seatAB(u, n);
    if (n < 2 || Math.sign(b) !== side) say(`yaw ${yaw}: a player on the ${side > 0 ? 'right' : 'left'} gets seat ${n}, on the other side`);
  }
}

// 4. nobody else gets out by being put beside the car, or in by being put into the seat
const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js'));
const APART = ['74_town.js', '78_drive.js', '81_net.js', '77_plane.js', '77_ship.js', '79_train.js', '79_coaster.js', '79_taxi.js', '76_life.js', '77_folk.js'];   // seat changes, passengers placed by the timetable (tools/split.test.mjs: enter)
for (const f of files) {
  if (APART.includes(f)) continue; const t = src(f);
  if (/Town\.vacate\(/.test(t) && !/Drive\.board\(/.test(t)) say(`${f} takes a person out of a vehicle (Town.vacate) without Drive.board: out by the door of the seat`);
}

// 5. the led walk: the member of Walk as it is written, on a way with a ramp up (a gangway), a level turn and a ramp down
if (!leadSrc) say('70_walk.js has no member lead(G, sp, dt): the one led walk of the player');
else {
  const W = ctx.Lead, sp = 9, dt = 1 / 30;
  for (const P of [[[0, 5, 0], [10, 5, 0], [10, 9, 12], [16, 9, 12], [16, 6, 2]], [[3, 2, 3], [3, 2, 3.5], [-20, 2.5, 3.5]]]) {
    const p = { x: P[0][0], y: P[0][1], z: P[0][2], yaw: 0, pitch: .6, vy: -3, ground: false }, G = { P, i: 1 }; W.p = p; W.me = { gait: 0 };
    let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]);
    let t = 0, done = false, n = 0, off = 0, fast = 0, turn = 1e9;
    while (!done && t < len / sp * 2 + 2) {
      const x0 = p.x, z0 = p.z, i0 = G.i; done = W.lead(G, sp, dt); t += dt; n++;
      fast = Math.max(fast, Math.hypot(p.x - x0, p.z - z0) - sp * dt);
      const i = Math.min(G.i, P.length - 1), A = P[i - 1], B = P[i], L = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, k = clampT(((p.x - A[0]) * (B[0] - A[0]) + (p.z - A[2]) * (B[2] - A[2])) / (L * L));
      off = Math.max(off, Math.hypot(A[0] + (B[0] - A[0]) * k - p.x, A[2] + (B[2] - A[2]) * k - p.z), Math.abs(A[1] + (B[1] - A[1]) * k - p.y));
      if (G.i === i0 && G.i < P.length && L > 4 && k > .6) turn = Math.min(turn, Math.cos(p.yaw - Math.atan2(B[0] - A[0], B[2] - A[2])));
      if (done && G.i < P.length) say('the led walk says it is over at point ' + G.i + ' of ' + P.length);
    }
    const E = P[P.length - 1];
    if (!done) say(`the led walk of ${len.toFixed(1)} cells at ${sp} a second is not over after ${t.toFixed(1)} s`);
    else if (Math.hypot(p.x - E[0], p.y - E[1], p.z - E[2]) > .01) say('the led walk does not end at its last point');
    else if (Math.abs(t - len / sp) > .3) say(`the led walk of ${len.toFixed(1)} cells at ${sp} a second took ${t.toFixed(2)} s`);
    if (fast > 1e-6) say(`the led walk runs faster than its pace (${fast.toFixed(3)} cells over in a step)`);
    if (off > .05) say(`the led walk leaves its leg by ${off.toFixed(2)} cells (in the plan or in height)`);
    if (turn < .9) say('the led walk does not turn the eyes the way it goes (cos ' + turn.toFixed(2) + ' at the end of a long leg)');
    if (Math.abs(p.pitch) > .2 && len > 20) say('the led walk does not level the eyes');
    if (p.vy !== 0 || !p.ground) say('the led walk leaves the player falling');
  }
}
function clampT(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
for (const f of files) { const t = src(f); if (f !== '70_walk.js' && /\bgo = \{[^\n}]*\bP: /.test(t) && !/Walk\.lead\(/.test(t)) say(`${f} leads the player along points (go = { P: ... }) without Walk.lead: the one led walk`); }

// 6. the arrest: nobody is put into a seat of the car that takes the player
{
  const b = member('79_law.js', 'board') || '', k = member('79_law.js', 'backTick') || '';
  if (!b) say('79_law.js has no member board()');
  if (/Town\.seat\(|\.crew\.push\(/.test(b)) say('Law.board puts the officers into their seats: they walk to their doors and get in by them (Law.backTick, Drive.board)');
  if (/this\.road\(/.test(b)) say('Law.board sends the car off at once: it leaves when its crew is in (Law.dep)');
  if (!/Drive\.enter\(/.test(b)) say('Law.board does not take the player in by Drive.enter (the door of the back seat)');
  if (!/Drive\.board\(/.test(k) || !/Drive\.through\(/.test(k)) say('Law.backTick does not take the officers in by Drive.board / Drive.through');
}
// 7. one reader of the kind of a find
{
  const bt = src('78_drive_board.js'), find = member('78_drive_board.js', 'find') || '', what = member('78_drive_board.js', 'what');
  const kinds = [...new Set([...find.matchAll(/best = \{ (\w+)[,:]/g)].map(m => m[1]))];
  if (kinds.length < 4) say(`Drive.find makes ${kinds.length} kinds of a find (${kinds}): the test no longer reads it`);
  if (!what) say('78_drive_board.js has no member what(n)');
  else {
    const W = ctx.__ev(`({ ${what} })`);
    for (const k of kinds) {
      const o = { id: 'thing_' + k }, n = { n: 0, [k]: k === 'beast' || k === 'fprop' ? { it: o, x: 0, y: 0, z: 0 } : k === 'u' ? Object.assign(o, { car: o }) : o };
      let id; try { id = W.what(n); } catch (e) { id = 'threw ' + e.message; }
      if (id !== o.id) say(`Drive.what of a find of the kind { ${k} } is ${JSON.stringify(id)}, not the id of the thing`);
    }
    if (W.what({ n: 0 }) !== '') say('Drive.what of a record of no kind is not an empty id');
  }
  // a reader of the kind: a chain of `n.<kind> ? …` that ends in an id, or the id of the unit of a find read with no question
  for (const f of files) {
    let t = src(f); if (f === '78_drive_board.js' && what) t = t.replace(what, '');
    for (const m of t.matchAll(/\bn\.(?:inst|beast|fprop) \? n\.\w+(?:\.it)?\.id\b|\bnear\.u\.id\b/g)) say(`${f} reads the kind of a find itself (${m[0]} …): Drive.what(n) is the one reader`);
  }
  for (const [f, n] of [['78_drive_board.js', 'tick'], ['78_drive_board.js', 'btn'], ['76_vr.js', 'ctxEmo']]) if (!/\b(?:this|Drive)\.what\(/.test(member(f, n) || '')) say(`${f} ${n}() does not name what is within reach by Drive.what`);
}
if (bad.length) { console.error(bad.map(s => '✗ ' + s).join('\n')); process.exit(1); }
console.log('board ok: 4 headings × 4 seats in and out by their doors, the taxi seat on the player\'s side, the led walk on two ways, the arrest by the doors, one reader of the kind of a find');
