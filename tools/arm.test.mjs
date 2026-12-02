// The arms of vehicles (79_arm.js): the truck crane and the turntable ladder of the fire engine.
//   node tools/arm.test.mjs
// The crane on the street: deployed (outriggers down) it slews and raises the boom until the hook is over a parked car; 🪝 takes it, the boom
// carries it 30 cells away and above the road, ⬇️ lets go and the car lands by the shared physics of vehicles. While the arm is out the
// crane does not drive; folded, it does. A heap of loose blocks goes up as one piece and comes down whole somewhere else, one undo puts it
// back; the ground the world made is not taken. The fire engine: the ladder rises towards a burning tree and the jet of its monitor puts
// it out. A fire brigade on a call raises its ladder and sprays the fire on its own.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/417.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = `(()=>{ const W = G.Walk, A = G.Arm, w = W.w, out = {}; G.Fp.on = false; G.Drive.tank = 1;
  crane('car_crane', -60, -13.5, Math.PI / 2, 5, '#f2b705'); const v = other('car', -12, -13.5, Math.PI / 2, 9); run(30); const gy = v.y;
  W.joy = [0, -1]; A.toggle(); out.on = A.on(); aim(v.x, v.y + 3, v.z); run(600); W.joy = [0, 0]; out.stood = +Math.abs(HC.v).toFixed(2); out.legs = +HC.arm.legs.toFixed(2);
  const q = G.Drive.local(v, HC.arm.hw[0], HC.arm.hw[2]); out.over = [Math.abs(q[0]) < v.len / 2, Math.abs(q[1]) < v.wid / 2];
  out.btn = W.focus().a; A.hook(); out.mode = v.mode; out.btn2 = W.focus().a;
  const x0 = v.x, z0 = v.z; aim(-34, HC.y, -30); run(600); out.moved = +Math.hypot(v.x - x0, v.z - z0).toFixed(1); out.up = +(v.y - gy).toFixed(1);
  A.drop(); run(240); out.mode2 = v.mode; out.down = +(v.y - gy).toFixed(1);
  const g = G.Town.ground(-14, -15, 90); out.gen = A.loose(-14, g - 1, -15); aim(-14, g + 1, -15); run(300); A.hook(); out.ground = !!HC.arm.load;
  const n = pile(-18, -16, 4), id0 = w.get(-17, PG, -15); aim(-16, PG + 3, -14); run(400); A.hook(); out.n = [n, HC.arm.load && HC.arm.load.n]; out.gone = w.get(-17, PG, -15);
  aim(-36, HC.y, -34); run(500); A.drop(); run(120); let k = 0; for (let x = -50; x < -25; x++) for (let z = -48; z < -22; z++) for (let y = PG - 4; y < PG + 8; y++) if (A.loose(x, y, z)) k++; out.laid = k;
  G.Build.undoLast(); out.back = w.get(-17, PG, -15) === id0;
  A.toggle(); run(900); out.busy = A.busy(HC); W.joy = [0, -1]; run(120); W.joy = [0, 0]; out.drove = +HC.v.toFixed(1);
  const t = tree().split(',').map(Number); crane('car_fire', t[0] - 40, t[1], Math.PI / 2, 5, '#c8281e'); run(240); out.burning = G.Fire.trees(FF).filter(t => t.s === 1).length;
  A.toggle(); aim(TT.x, Math.floor(w.T.at(TT.x, TT.z)) + 6, TT.z); run(500); out.ladder = +HC.arm.ph.toFixed(2); W.keys.spray = true; let bits = 0; for (let i = 0; i < 300 && FF.live; i++) { W.update(1 / 60); bits = Math.max(bits, G.Jet.list.length); } W.keys.spray = false;
  out.bits = bits; out.out = FF.live;
  A.toggle(); run(60); G.Drive.exit(true); G.Drive.end(); G.Town.cars.length = 0; G.Fire.list.length = 0; tree(3); run(120); out.brig = brigade(); if (!out.brig) return out; run(420);
  out.crew = EC.arm ? +EC.arm.ph.toFixed(2) : -1; out.ai = G.Jet.list.filter(p => p.ai).length;
  return out; })()`.replace(/\n/g, ' ');
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...S.start, T], { encoding: 'utf8', maxBuffer: 1 << 26 });
const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!line) { console.log(out.slice(-4000)); process.exit(1); }
const R = JSON.parse(line.slice(3)); let bad = 0; console.log(R);
const ok = (c, why) => { if (!c) { bad++; console.log('FAIL', why); } };
ok(R.on && R.stood < .5, 'deployed, the crane stands even with the pedal down: ' + R.stood);
ok(R.legs > .99, 'the outriggers are down');
ok(R.over[0] && R.over[1], 'the hook came over the car the crosshair is on');
ok(R.btn === 'hook' && R.mode === 'hook' && R.btn2 === 'drop', 'the green button: 🪝 takes the car, then ⬇️');
ok(R.moved > 20 && R.up > 2, 'the car is carried over the street, above the ground: ' + R.moved + ' cells, ' + R.up + ' up');
ok(R.mode2 === 'park' && Math.abs(R.down) < 1.5, 'let go, it lands on the ground by the physics of vehicles: ' + R.down);
ok(!R.gen && !R.ground, 'the ground the world made is not loose and is not taken');
ok(R.n[0] === R.n[1] && R.gone === 0, 'the heap goes up whole: ' + R.n.join(' / '));
ok(R.laid === R.n[0], 'and comes down whole where the hook was: ' + R.laid);
ok(R.back, 'one undo puts the heap back where it was');
ok(!R.busy && R.drove > 1, 'folded, the crane drives again: ' + R.drove);
ok(R.burning > 0 && R.ladder > .2, 'the fire engine raises its ladder towards the burning tree: ' + R.ladder);
ok(R.bits > 50 && !R.out, 'the jet of its monitor puts the fire out: ' + R.bits + ' bits');
ok(R.brig && R.crew > .2 && R.ai > 30, 'a brigade on a call raises its ladder and sprays: ' + R.crew + ', ' + R.ai + ' bits');
console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);
