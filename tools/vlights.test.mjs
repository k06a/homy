// The lamps of the vehicles (79_lamps.js) and the moving lights they throw (57_beam.js):
//   node tools/vlights.test.mjs
// The player's car on the street of the town at night: driving on → head lights; braking and standing → brake lights; backing up →
// reversing lamps; the wheel turned well over → the turn signal of that side; by day → no head lights. The lamp slots of the model are
// painted (one side amber on a signal), the head beam is in the list of the shader, the bits ride with the pose for the other players.
// A driver of the game whose way turns left ahead signals left; a runner after dark wears a head torch. Each head light throws its own beam,
// the tail lights a soft red glow; somebody getting into a car turns the light inside on, and it fades a while later.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/372.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = `(()=>{ const W = G.Walk, L = G.Lamps, out = {}; G.Fp.on = false;
  car('car', -60, -13.5, Math.PI / 2, 901); night(23); const lt = () => HC.lt | 0;
  go(40, -.6); out.drive = lt();
  let br = 0; G.Drive.tank = 1, W.joy = [0, .7]; for (let i = 0; i < 20; i++) { W.update(1 / 60); if (HC.v > .3) br |= lt(); } G.Drive.tank = 1, W.joy = [0, 0]; out.brake = br;
  go(90, 0); out.stand = lt(); out.v0 = +HC.v.toFixed(2);
  G.Beam.frame({ eye: [HC.x, HC.y + 30, HC.z], boxVisible: () => true }); G.Beam.end(); const B = G.Beam, fx = Math.sin(HC.yaw), fz = Math.cos(HC.yaw); let head = 0;
  for (let i = 0; i < B.n; i++) { const dx = B.L[i * 4] - HC.x, dz = B.L[i * 4 + 2] - HC.z; if (dx * fx + dz * fz > HC.len / 2 - .5 && B.D[i * 4 + 3] > -1.5 && B.D[i * 4] * fx + B.D[i * 4 + 2] * fz > .9) head = B.S[i * 4 + 3] === 1 && Math.hypot(B.S[i * 4], B.S[i * 4 + 2]) > 2 ? 2 : 1;
    if (dx * fx + dz * fz < -HC.len / 2 + .5 && B.S[i * 4 + 3] === 6 && B.C[i * 4] > 1 && B.C[i * 4 + 1] < .3) out.tail = 1; }
  out.beam = head; out.lights = B.n;
  let rv = 0; G.Drive.tank = 1, W.joy = [0, .6]; for (let i = 0; i < 40; i++) { W.update(1 / 60); rv |= lt(); } G.Drive.tank = 1, W.joy = [0, 0]; out.reverse = rv; go(90, 0);
  let sg = 0; G.Drive.tank = 1, W.joy = [.9, -.35]; for (let i = 0; i < 40; i++) { W.update(1 / 60); sg |= lt(); } G.Drive.tank = 1, W.joy = [0, 0]; out.right = sg; go(90, 0);
  L.on = () => true; HC.sgS = 8; HC.sgH = 5; W.update(1 / 60); G.Lamps.paint(HC); const P = G.Lamps.lp(HC.it), C = HC.inst.cols;
  out.amber = [P.h[0], P.h[1], P.t[0], P.t[1]].map(i => C[i * 3 + 2] < .2 && C[i * 3 + 1] > .5 ? 1 : 0); delete L.on; HC.sgH = 0;
  out.pose = G.Net.pose()[7] >> 9 & 127; out.lt = lt();
  night(12); go(30, 0); out.day = lt();
  const c = other('car', -20, -13.5, Math.PI / 2, 5, 'lane'); c.v = 10; c.ped = .3; const y0 = c.yaw; c.lw = { L: 1e9, at: s => [0, 0, y0 + (s > 8 ? 1.3 : 0)] }; c.ls = 0; c.sgT = 0; c.sgH = 0;
  out.ai = L.signal(c, .25); c.lw = { L: 1e9, at: s => [0, 0, y0] }; c.ls = 0; c.sgT = 0; c.sgH = 0; out.straight = L.signal(c, .25);
  c.mode = 'park'; c.v = 0; const ww = G.Walk.w; L.state(c, .1, ww); L.state(c, .1, ww); out.dome0 = c.lt & 64; c.crew.push({ x: c.x, z: c.z }); L.state(c, .1, ww); out.dome1 = [c.lt & 64, c.dm];
  L.state(c, G.LAMP.dome.hold + 1, ww); out.dome2 = +c.dm.toFixed(2); L.state(c, 5, ww); out.dome3 = [c.lt & 64, c.dm]; c.crew.pop();
  G.Town.cars.splice(G.Town.cars.indexOf(c), 1);
  night(22); L.tick(0); const a = { x: HC.x, y: HC.y, z: HC.z + 8, yaw: 0, ht: 8.6, aid: 'jogN' }, b = Object.assign({}, a, { aid: 'read' }); let tn = 0;
  G.Folk.list.push(a, b); L.torches({ eye: [a.x, a.y, a.z] }, () => tn++); G.Folk.list.splice(G.Folk.list.indexOf(a), 2);
  out.torch = tn;
  return out; })()`.replace(/\n/g, ' ');
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...S.start, T], { encoding: 'utf8', maxBuffer: 1 << 26 });
const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!line) { console.log(out); process.exit(1); }
const R = JSON.parse(line.slice(3)); let bad = 0; console.log(R);
const ok = (c, why) => { if (!c) { bad++; console.log('FAIL', why); } };
ok(R.drive & 1 && !(R.drive & 4), 'driving at night: head lights on, no reversing lamps');
ok(R.brake & 2, 'braking: brake lights');
ok(R.stand & 2 && R.stand & 1, 'standing with the engine on: brake lights and head lights');
ok(R.beam === 2, 'the head beams are in the list of the shader, a pair: one from each head light: ' + R.beam);
ok(R.tail === 1, 'after dark a braking car casts a soft red glow along its row of tail lights: ' + R.tail);
ok(!R.dome0 && R.dome1[0] === 64 && R.dome1[1] === 1, 'somebody gets into a parked car: the light inside comes on: ' + R.dome0 + ' ' + R.dome1);
ok(R.dome2 > 0 && R.dome2 < 1, 'a while later it fades: ' + R.dome2);
ok(R.dome3[0] === 0 && R.dome3[1] === 0, 'and goes out: ' + R.dome3);
ok(R.reverse & 4, 'backing up: reversing lamps');
ok(R.right & 16 && !(R.right & 8), 'the wheel well over to the right: the right turn signal');
ok(R.amber.join() === '1,0,1,0', 'a left signal paints the left head and tail lamps amber, not the right ones: ' + R.amber.join());
ok(R.pose === R.lt, 'the lamps ride with the pose: ' + R.pose + ' vs ' + R.lt);
ok(!(R.day & 1), 'by day: no head lights');
ok(R.ai === 8, 'a driver of the game whose way turns left ahead signals left: ' + R.ai);
ok(R.straight === 0, 'a straight way: no signal');
ok(R.torch === 1, 'a runner after dark wears a head torch, a reader does not: ' + R.torch);
// the lights of every car as numbers from its look (CAR.lamp): kinds, colour temperatures and tints differ between cars, the same look
// always gives the same lights; round lamps are never LEDs, a sports kit never a bulb
{
  const { CAR } = await import('../build/items/71_cars.mjs'), kinds = {}, Ks = []; let yel = 0, same = 1, bad2 = 0;
  for (const cl of ['car', 'car_mini', 'car_van', 'car_pickup', 'car_xl', 'car_tri']) for (let n = 0; n < 120; n++) {
    const q = CAR.look(cl, n), L = CAR.lamp(q); kinds[L.kind] = (kinds[L.kind] || 0) + 1; Ks.push(L.K); if (L.y > .5) yel++;
    if (JSON.stringify(CAR.lamp(q)) !== JSON.stringify(L)) same = 0;
    if ((q[2] === 1 || q[2] === 3) && L.kind === 'led' || CAR.KIT_ID[q[10]] === 'sport' && L.kind === 'bulb') bad2++;
  }
  console.log('lamp kinds', kinds, 'K', Math.min(...Ks), '…', Math.max(...Ks), 'yellow', yel);
  ok(Object.keys(kinds).length === 4, 'all four kinds of lamps occur: ' + Object.keys(kinds));
  ok(Math.max(...Ks) - Math.min(...Ks) > 3000, 'colour temperatures spread over more than 3000 K');
  ok(yel > 0, 'some old lamps are yellow: ' + yel);
  ok(same, 'the same look gives the same lights');
  ok(!bad2, 'round lamps are never LEDs, a sports kit never an old bulb: ' + bad2);
}
console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);
