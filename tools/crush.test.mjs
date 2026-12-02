// Sticks and stumps under the wheels (Crash.crush, 78_crash.js): a lone thing two or three cells high is driven over and crushed at any
// speed, from a standstill too; a fence of the same height across the way is not lone and stops a crawling car.
//   node tools/crush.test.mjs
// On a flat test strip high above the house: a car (the player at the wheel) stands 3 cells before the thing and pulls away at a third of
// the throttle for 4 seconds. Fails unless it passes the stick and the stump of 2 and 3 cells (and they are gone), and stops at the fence.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/139.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = `(()=>{ const W = G.Walk, w = W.w, out = []; G.Crash.sync = 1; G.Fp.on = false;
  const y0 = Math.floor(w.meta.spawn.y) + 60, wood = w.bid(G.MAT.wood, '#7a5230'), ground = 1;
  const strip = () => { for (let x = -12; x <= 12; x++) for (let z = -40; z <= 60; z++) { w.set(x, y0 - 1, z, ground); for (let Y = y0; Y < y0 + 16; Y++) if (w.get(x, Y, z)) w.set(x, Y, z, 0); } };
  for (const [name, h, wd, dp] of [['stick 2', 2, 1, 1], ['stick 3', 3, 1, 1], ['stump 3', 3, 2, 2], ['fence 3', 3, 24, 1]]) {
    strip(); const cells = []; for (let i = 0; i < wd; i++) for (let j = 0; j < dp; j++) for (let Y = y0; Y < y0 + h; Y++) { const x = (wd > 2 ? -12 : 0) + i, z = 10 + j; w.set(x, Y, z, wood); cells.push([x, Y, z]); }
    car('car', .5, 0, 0); G.Town.place(HC, 0); HC.y = y0; HC.z = 10 - HC.len / 2 - 3; HC.v = 0; G.Town.place(HC, 0);
    G.Drive.tank = 1, W.joy = [0, -.35]; for (let i = 0; i < 60 * 4; i++) W.update(1 / 60); G.Drive.tank = 1, W.joy = [0, 0];
    const left = cells.filter(q => w.get(q[0], q[1], q[2])).length; out.push([name, (HC.z - HC.len / 2).toFixed(1), HC.v.toFixed(1), cells.length - left, cells.length]); HC.v = 0;
  }
  return out; })()`.replace(/\n/g, ' ');
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...S.start, T], { encoding: 'utf8', maxBuffer: 1 << 26 });
const line = out.split('\n').filter(l => l.startsWith('=> [')).pop(); if (!line) { console.log(out); process.exit(1); }
const R = JSON.parse(line.slice(3)); let bad = 0;
console.log('thing\trear at\tv\tcrushed of'); for (const r of R) console.log(r[0] + '\t' + r[1] + '\t' + r[2] + '\t' + r[3] + '/' + r[4]);
for (const r of R.slice(0, 3)) if (+r[1] < 12 || r[3] !== r[4]) { bad++; console.log('FAIL', r[0], 'not driven over and crushed'); }
const f = R[3]; if (+f[1] > 10 || f[3] > 6) { bad++; console.log('FAIL the fence was crushed like a stick'); }
console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);
