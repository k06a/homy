// The hose of a fire engine (79_arm.js): on foot by an engine E (🧯) takes the nozzle and Shift pours water from the hands towards the
// crosshair; it puts out a burning tree, the hose reaches HOSE.len cells and then slips out of the hands; away from engines E takes nothing.
//   node tools/hose.test.mjs
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/437.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// (two steps with real frames between: the camera, where the jet leaves the hands, moves with the player only when a frame is drawn)
const T0 = `(()=>{ G.Fp.on = false; const t = tree().split(',').map(Number); engine(t[0] - 30, t[1] + 4); stand(t[0] - 24, t[1] - 2); run(120); return 1; })()`.replace(/\n/g, ' ');
const T = `(()=>{ const W = G.Walk, A = G.Arm, p = W.p, out = {}, y = Math.floor(W.w.T.at(TT.x, TT.z)); out.burning = G.Fire.trees(FF).filter(t => t.s === 1).length;
  out.free = !A.hose; out.btn = W.focus().a; W.act('hose'); out.btn2 = W.focus().hold; W.keys.ShiftLeft = true; aim(TT.x, y + 5, TT.z); let bits = 0; for (let i = 0; i < 600 && FF.live; i++) { W.update(1 / 60); bits = Math.max(bits, G.Jet.list.filter(b => b.J && b.J.douse).length); }
  out.held = !!A.hose; out.bits = bits; out.out = FF.live; out.ran = W.runK || 0;
  W.keys.ShiftLeft = false; run(30); p.x = EC.x - 70; run(10); out.slip = !A.hose;
  stand(EC.x - 120, EC.z); W.act('hose'); W.keys.ShiftLeft = true; run(30); out.far = !A.hose && G.Jet.on !== 'hose'; W.keys.ShiftLeft = false;
  return out; })()`.replace(/\n/g, ' ');
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...S.start, T0, 'wait:4000', T], { encoding: 'utf8', maxBuffer: 1 << 26 });
const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!line) { console.log(out.slice(-4000)); process.exit(1); }
const R = JSON.parse(line.slice(3)); let bad = 0; console.log(R);
const ok = (c, why) => { if (!c) { bad++; console.log('FAIL', why); } };
ok(R.burning > 0 && R.free, 'a tree burns, the nozzle is still on the engine');
ok(R.btn === 'hose' && R.btn2 === 'spray', 'by the engine the green button is 🧯, with the hose in the hands 💦: ' + R.btn + ' / ' + R.btn2);
ok(R.held && R.bits > 30, 'the hose taken, Shift pours the water: ' + R.bits + ' bits');
ok(!R.out, 'the hose puts the fire out');
ok(R.slip, 'further than the hose reaches, the nozzle slips out of the hands');
ok(R.far, 'away from fire engines E takes no hose');
console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);
