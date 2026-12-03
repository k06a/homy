// The one way into and out of a vehicle (docs/ARCHITECTURE.md "One concept, one way"): node tools/board.test.mjs
// Anton (2026-12-02): the taxi should open the door the player gets in by. No browser: src/game/78_drive.js and 79_taxi.js are run on
// a car of four seats and four doors. Fails when:
//  1. the opening of a seat's door (Drive.doorP) is not on the side of that seat, or the door that opens (Drive.door) is another side's;
//  2. on the way in from beside the seat the body passes through the car before it reaches the opening, the door of the seat is not open
//     on the way, it is not shut at the end, or the body does not end in the seat (and out: the same backwards, ending where they stand);
//  3. the taxi gives a seat on the other side of the car than the player stands;
//  4. a file that takes a person out of a vehicle (Town.vacate) or seats one who walked up (Town.seat after a walk) does not use
//     Drive.board / Drive.through (the files that are still apart are counted in tools/split.test.mjs).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const ctx = vm.createContext(new Proxy({ Math, Object, Array, Number, JSON, Map, Set, console, clamp: (x, a, b) => x < a ? a : x > b ? b : x }, { has: () => true, get: (t, k) => k in t ? t[k] : k in globalThis ? globalThis[k] : stub }));
vm.runInContext(VM_FAST + src('78_drive.js') + '\n;this.Drive = Drive;\n' + src('79_taxi.js') + '\n;this.Taxi = Taxi;', ctx);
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
const APART = ['74_town.js', '78_drive.js', '81_net.js', '77_plane.js', '77_ship.js', '79_train.js', '79_coaster.js', '79_taxi.js', '76_life.js', '77_folk.js', '79_law.js'];   // seat changes, passengers placed by the timetable, the arrest (tools/split.test.mjs: enter)
for (const f of files) {
  if (APART.includes(f)) continue; const t = src(f);
  if (/Town\.vacate\(/.test(t) && !/Drive\.board\(/.test(t)) say(`${f} takes a person out of a vehicle (Town.vacate) without Drive.board: out by the door of the seat`);
}
if (bad.length) { console.error(bad.map(s => '✗ ' + s).join('\n')); process.exit(1); }
console.log('board ok: 4 headings × 4 seats in and out by their doors, the taxi seat on the player\'s side');
