// The lamps of the vehicles (79_lamps.js) and the moving lights they throw (57_beam.js):
//   node tools/vlights.test.mjs
// The player's car on the street of the town at night: driving on → head lights; braking and standing → brake lights; backing up →
// reversing lamps; the wheel turned well over → the turn signal of that side; by day → no head lights. The lamp slots of the model are
// painted (one side amber on a signal), the head beam is in the list of the shader, the bits ride with the pose for the other players.
// A driver of the game whose way turns left ahead signals left; a runner after dark wears a head torch.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/358.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = `(()=>{ const W = G.Walk, L = G.Lamps, out = {}; G.Fp.on = false;
  car('car', -60, -13.5, Math.PI / 2, 901); night(23); const lt = () => HC.lt | 0;
  go(40, -.6); out.drive = lt();
  let br = 0; W.joy = [0, .7]; for (let i = 0; i < 20; i++) { W.update(1 / 60); if (HC.v > .3) br |= lt(); } W.joy = [0, 0]; out.brake = br;
  go(90, 0); out.stand = lt(); out.v0 = +HC.v.toFixed(2);
  G.Beam.frame(W.cam); G.Beam.end(); const B = G.Beam, fx = Math.sin(HC.yaw), fz = Math.cos(HC.yaw); let head = 0;
  for (let i = 0; i < B.n; i++) { const dx = B.L[i * 4] - HC.x, dz = B.L[i * 4 + 2] - HC.z; if (dx * fx + dz * fz > HC.len / 2 - .5 && B.D[i * 4 + 3] > -1.5 && B.D[i * 4] * fx + B.D[i * 4 + 2] * fz > .9) head = 1; }
  out.beam = head; out.lights = B.n;
  let rv = 0; W.joy = [0, .6]; for (let i = 0; i < 40; i++) { W.update(1 / 60); rv |= lt(); } W.joy = [0, 0]; out.reverse = rv; go(90, 0);
  let sg = 0; W.joy = [.9, -.35]; for (let i = 0; i < 40; i++) { W.update(1 / 60); sg |= lt(); } W.joy = [0, 0]; out.right = sg; go(90, 0);
  L.on = () => true; HC.sgS = 8; HC.sgH = 5; W.update(1 / 60); G.Lamps.paint(HC); const P = G.Lamps.lp(HC.it), C = HC.inst.cols;
  out.amber = [P.h[0], P.h[1], P.t[0], P.t[1]].map(i => C[i * 3 + 2] < .2 && C[i * 3 + 1] > .5 ? 1 : 0); delete L.on; HC.sgH = 0;
  out.pose = G.Net.pose()[7] >> 9 & 63; out.lt = lt();
  night(12); go(30, 0); out.day = lt();
  const c = other('car', -20, -13.5, Math.PI / 2, 5, 'lane'); c.v = 10; c.ped = .3; const y0 = c.yaw; c.lw = { L: 1e9, at: s => [0, 0, y0 + (s > 8 ? 1.3 : 0)] }; c.ls = 0; c.sgT = 0; c.sgH = 0;
  out.ai = L.signal(c, .25); c.lw = { L: 1e9, at: s => [0, 0, y0] }; c.ls = 0; c.sgT = 0; c.sgH = 0; out.straight = L.signal(c, .25);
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
ok(R.beam === 1, 'the head beam is in the list of the shader');
ok(R.reverse & 4, 'backing up: reversing lamps');
ok(R.right & 16 && !(R.right & 8), 'the wheel well over to the right: the right turn signal');
ok(R.amber.join() === '1,0,1,0', 'a left signal paints the left head and tail lamps amber, not the right ones: ' + R.amber.join());
ok(R.pose === R.lt, 'the lamps ride with the pose: ' + R.pose + ' vs ' + R.lt);
ok(!(R.day & 1), 'by day: no head lights');
ok(R.ai === 8, 'a driver of the game whose way turns left ahead signals left: ' + R.ai);
ok(R.straight === 0, 'a straight way: no signal');
ok(R.torch === 1, 'a runner after dark wears a head torch, a reader does not: ' + R.torch);
console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);
