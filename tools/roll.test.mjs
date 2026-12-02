// The tumble of a vehicle that went over (78_roll.js), headless: node tools/roll.test.mjs
// On a strip of blocks built high over the home: 1) a car put across a 68° side slope tips over and rolls down it, over and over, without
// being slowed by anything but the ground, and comes to rest at the bottom (back on its wheels, by itself or rocked back); 2) a
// three-wheeler in a hard turn at speed goes over on the flat, lies, and is back on its wheels later; 3) a car on a gentle side slope
// (1 in 4) does not go over. Nothing is ever NaN, nothing sinks into the ground.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/139.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = `(()=>{ const W = G.Walk, w = W.w, R = {}; G.Crash.sync = 1; G.Fp.on = false; const D = 180 / Math.PI;
  const y0 = Math.floor(W.w.meta.spawn.y) + 60, X0 = -40, X1 = 90;
  const strip = f => { for (let x = X0; x <= X1; x++) for (let z = -60; z <= 200; z++) { const h = f(x, z); for (let Y = y0 - 2; Y < y0 + 44; Y++) { const b = Y < y0 + h ? 1 : 0; if (w.get(x, Y, z) !== b) w.set(x, Y, z, b); } } };
  const put = (k, x, z, yaw, h) => { if (window.HC) { const i = G.Town.cars.indexOf(HC); if (i >= 0) G.Town.cars.splice(i, 1); } car(k, x, z, yaw); HC.y = y0 + h; G.Town.place(HC, 0); HC.y = y0 + h; HC.v = 0; };
  const run = (n, joy, each) => { let turn = 0, pb = HC.bank || 0, bad = 0, over = 0, low = 1e9, pk = 0; for (let i = 0; i < n; i++) { W.joy = typeof joy === 'function' ? joy(i) : joy; W.update(1 / 60); const b = HC.bank || 0; let d = b - pb; d = Math.atan2(Math.sin(d), Math.cos(d)); turn += d; pb = b; pk = Math.max(pk, Math.abs(Math.atan2(Math.sin(b), Math.cos(b)))); if (!isFinite(HC.x + HC.y + HC.z + b)) bad++; if (HC.rl) over = 1; low = Math.min(low, HC.y - y0 - R.f(Math.floor(HC.x), Math.floor(HC.z))); if (each) each(i); } G.Drive.tank = 1, W.joy = [0, 0]; return { turn, bad, over, low, pk }; };
  /* 1) across a 68° slope (2.5 in 1): the top at x 0 (40 high), the bottom at x 16, flat to x 90 */
  R.f = (x, z) => x < 0 ? 40 : x < 16 ? 40 - Math.floor(x * 2.5) : 0; strip(R.f); put('car', 5.5, 20, 0, 27); let vmax = 0;
  let r = run(60 * 12, [0, 0], () => { vmax = Math.max(vmax, Math.hypot(HC.rl ? HC.rl.u : 0, HC.rl ? HC.rl.vy : 0)); });
  R.slope = [r.over, (Math.abs(r.turn) / (2 * Math.PI)).toFixed(2), HC.x.toFixed(1), (HC.y - y0).toFixed(1), HC.rl ? 'tumbling' : 'on wheels', Math.abs(Math.atan2(Math.sin(HC.bank || 0), Math.cos(HC.bank || 0)) * D).toFixed(0), vmax.toFixed(1), r.bad, r.low.toFixed(1)];
  /* 2) a three-wheeler at speed in a hard turn on the flat */
  R.f = () => 0; strip(R.f); put('car_tri', 30.5, -40, 0, 0); HC.v = 38; let tipped = 0;
  r = run(60 * 16, i => [i < 40 ? 1 : 0, 0], () => { if (HC.rl) tipped = 1; });
  R.tri = [tipped, (r.pk * D).toFixed(0), HC.rl ? 'tumbling' : 'on wheels', Math.abs(Math.atan2(Math.sin(HC.bank || 0), Math.cos(HC.bank || 0)) * D).toFixed(0), (HC.y - y0).toFixed(1), r.bad, r.low.toFixed(1)];
  /* 3) a gentle side slope, 1 in 4: it stands */
  R.f = (x, z) => Math.max(0, Math.floor((60 - x) / 4)); strip(R.f); put('car', 30.5, 20, 0, 7); r = run(60 * 4, [0, 0]);
  R.gentle = [r.over, Math.abs((HC.bank || 0) * D).toFixed(0), r.bad];
  if (W.ride) { G.Drive.exit(true); G.Drive.end(); } HC.v = 0;
  return R; })()`.replace(/\n/g, ' ');
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...S.start, T], { encoding: 'utf8', maxBuffer: 1 << 26 });
const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!line) { console.log(out); process.exit(1); }
const R = JSON.parse(line.slice(3)); let bad = 0; console.log(JSON.stringify(R));
const want = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) bad++; };
want(R.slope[0] === 1 && +R.slope[1] >= .9, `across a 68° slope it goes over and rolls down, over and over (${R.slope[1]} turns)`);
want(+R.slope[2] > 16 && R.slope[4] === 'on wheels' && +R.slope[5] < 15 && Math.abs(+R.slope[3]) < 1.5, `it rests at the bottom on its wheels (${R.slope})`);
want(R.slope[7] === 0 && +R.slope[8] > -1.5, `never NaN, never in the ground (${R.slope[7]}, ${R.slope[8]})`);
want(R.tri[0] === 1 && +R.tri[1] > 40 && R.tri[2] === 'on wheels' && +R.tri[3] < 15 && R.tri[5] === 0 && +R.tri[6] > -1.5, `a three-wheeler in a hard turn goes over, and is back on its wheels later (${R.tri})`);
want(R.gentle[0] === 0 && +R.gentle[1] > 8 && +R.gentle[1] < 20 && R.gentle[2] === 0, `on a 1 in 4 side slope it stands, leaning with it (${R.gentle})`);
console.log(bad ? bad + ' FAILED' : 'ok'); process.exit(bad ? 1 : 0);
