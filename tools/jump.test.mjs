// The suspension and the jumps in a real game, headless (78_susp.js): node tools/jump.test.mjs
// On a strip of blocks built high over the home: 1) full throttle lifts the nose, the brakes dip it, a turn rolls the body, and the eyes
// in the driver's seat ride with it; 2) a steep road of 1-cell terraces (1 in 3) is driven up at full throttle and nothing is broken;
// 3) a ramp as steep as a road may be (1 in 4.5) at speed: the car flies, lands on its springs, breaks nothing; 4) a 2-cell step at speed is climbed (it kicks), not broken;
// 5) off the end of the strip at speed it flies down and lands.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/139.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = `(()=>{ const W = G.Walk, w = W.w, R = {}; G.Crash.sync = 1; G.Fp.on = false; const D = 180 / Math.PI;
  const y0 = Math.floor(W.w.meta.spawn.y) + 60, X0 = -36, X1 = 36;
  const strip = f => { for (let x = X0; x <= X1; x++) for (let z = -130; z <= 300; z++) { const h = f(z); for (let Y = y0 - 2; Y < y0 + 22; Y++) { const b = Y < y0 + h ? 1 : 0; if (w.get(x, Y, z) !== b) w.set(x, Y, z, b); } } };
  const drive = (k, z, n, joy, each, v) => { if (window.HC) { const i = G.Town.cars.indexOf(HC); if (i >= 0) G.Town.cars.splice(i, 1); } car(k, .5, z, 0); HC.y = y0 + Math.max(0, R.f(z)); HC.v = v || 0; G.Town.place(HC, 0); const h0 = G.Hist.at; for (let i = 0; i < n; i++) { W.joy = typeof joy === 'function' ? joy(i) : joy; W.update(1 / 60); if (each) each(i); } G.Drive.tank = 1, W.joy = [0, 0]; return G.Hist.at - h0; };
  /* 1) pitch and roll on the flat */
  R.f = () => 0; strip(R.f); let pmin = 0, pmax = 0, rmax = 0, eye = 0;
  drive('car', -30, 90, [0, -1], () => { pmin = Math.min(pmin, HC.tilt); const q = G.Drive.seatP(HC, 0), t = HC.tilt; HC.tilt = 0; const q0 = G.Drive.seatP(HC, 0); HC.tilt = t; eye = Math.max(eye, Math.hypot(q[0] - q0[0], q[1] - q0[1], q[2] - q0[2])); });
  const v1 = HC.v; for (let i = 0; i < 60; i++) { G.Drive.tank = 1, W.joy = [0, 1]; W.update(1 / 60); pmax = Math.max(pmax, HC.tilt); if (HC.v < .5) break; }
  car('car', .5, -30, 0); HC.y = y0; HC.v = 25; for (let i = 0; i < 120; i++) { G.Drive.tank = 1, W.joy = [1, -.4]; W.update(1 / 60); rmax = Math.max(rmax, Math.abs(HC.bank || 0)); } G.Drive.tank = 1, W.joy = [0, 0];
  R.flat = [v1.toFixed(0), (pmin * D).toFixed(1), (pmax * D).toFixed(1), (rmax * D).toFixed(1), eye.toFixed(2)];
  /* 2) a road of terraces, 1 in 3, 60 cells long */
  R.f = z => z < 0 ? 0 : z < 60 ? Math.floor(z / 3) : 20; strip(R.f); let hits = drive('car', -30, 60 * 6, [0, -1]); R.climb = [hits, HC.z.toFixed(0), (HC.y - y0).toFixed(1)];
  /* 3) a ramp of 22% (the steepest road, 35_span.js SP_CLIMB) over 50 cells, flat beyond: at speed */
  R.f = z => z < 0 ? 0 : z < 50 ? Math.floor(z * .22) : 11; strip(R.f); let air = 0, top = -1e9; car('car_sport', .5, -60, 0); HC.y = y0;
  let ha = G.Hist.at; R.why = []; hits = drive('car_sport', -120, 60 * 5, [0, -1], () => { if (HC.air > 0) air += 1 / 60; top = Math.max(top, HC.y - y0 - R.f(Math.floor(HC.z))); if (G.Hist.at !== ha) { ha = G.Hist.at; const c = G.Hist.list[ha - 1]; R.why.push([HC.z.toFixed(1), (HC.y - y0).toFixed(1), HC.v.toFixed(0), (HC.tilt * D).toFixed(0), HC.air.toFixed(2), c && c.rec ? c.rec.rows().slice(0, 4).map(r => r.slice(0, 3).join(',')).join(' ') : '?']); } }, 75);
  R.ramp = [hits, air.toFixed(2), top.toFixed(1), HC.z.toFixed(0), (HC.y - y0).toFixed(1), HC.air ? 'in the air' : 'landed'];
  /* 4) a 2-cell step at 30 cells/s */
  R.f = z => z < 0 ? 0 : 2; strip(R.f); { const i = G.Town.cars.indexOf(HC); if (i >= 0) G.Town.cars.splice(i, 1); } car('car', .5, -40, 0); HC.y = y0; HC.v = 30; hits = 0; let sa = 0; { const h0 = G.Hist.at; for (let i = 0; i < 180; i++) { G.Drive.tank = 1, W.joy = [0, -.5]; W.update(1 / 60); if (HC.air > 0) sa += 1 / 60; } hits = G.Hist.at - h0; } G.Drive.tank = 1, W.joy = [0, 0];
  R.step = [hits, HC.z.toFixed(0), (HC.y - y0).toFixed(1), sa.toFixed(2)];
  /* 5) off the end of a raised strip */
  R.f = z => z < 40 ? 8 : -1; strip(R.f); air = 0; { const i = G.Town.cars.indexOf(HC); if (i >= 0) G.Town.cars.splice(i, 1); } car('car', .5, 10, 0); HC.y = y0 + 8; HC.v = 40; { for (let i = 0; i < 150; i++) { G.Drive.tank = 1, W.joy = [0, -.3]; W.update(1 / 60); if (HC.air > 0) air += 1 / 60; } } G.Drive.tank = 1, W.joy = [0, 0];
  R.edge = [air.toFixed(2), HC.z.toFixed(0), (HC.y - y0).toFixed(1), HC.air ? 'in the air' : 'landed'];
  /* 6) off the same edge at a crawl (5 cells/s): no edge holds a vehicle back, the nose drops and it comes down */
  { const i = G.Town.cars.indexOf(HC); if (i >= 0) G.Town.cars.splice(i, 1); } car('car', .5, 20, 0); HC.y = y0 + 8; HC.v = 5; let pk = 0; { for (let i = 0; i < 60 * 9; i++) { G.Drive.tank = 1, W.joy = [0, -.3]; W.update(1 / 60); if (HC.v > 5) HC.v = 5; pk = Math.max(pk, HC.tilt || 0); } } G.Drive.tank = 1, W.joy = [0, 0];
  R.crawl = [HC.z.toFixed(0), (HC.y - y0).toFixed(1), (pk * D).toFixed(0)];
  if (W.ride) { G.Drive.exit(true); G.Drive.end(); } HC.v = 0;
  return R; })()`.replace(/\n/g, ' ');
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...S.start, T], { encoding: 'utf8', maxBuffer: 1 << 26 });
const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!line) { console.log(out); process.exit(1); }
const R = JSON.parse(line.slice(3)); let bad = 0; console.log(JSON.stringify(R));
const want = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) bad++; };
want(+R.flat[1] < -.4 && +R.flat[1] > -6, `full throttle lifts the nose a little (${R.flat[1]}°)`);
want(+R.flat[2] > 1 && +R.flat[2] < 9, `the brakes dip it (${R.flat[2]}°)`);
want(+R.flat[3] > .8 && +R.flat[3] < 8, `a turn rolls the body (${R.flat[3]}°)`);
want(+R.flat[4] > .02, `the driver's eyes ride with the body (${R.flat[4]} cells)`);
want(R.climb[0] === 0 && +R.climb[1] > 70 && +R.climb[2] > 19, `a road of 1 in 3 is climbed at full throttle, nothing broken (${R.climb})`);
want(R.ramp[0] === 0 && +R.ramp[1] > .1 && +R.ramp[2] > .8 && R.ramp[5] === 'landed' && Math.abs(+R.ramp[4] - 11) < .6, `a ramp at speed: a jump and a landing, nothing broken (${R.ramp})`);
want(R.step[0] === 0 && +R.step[1] > 60 && Math.abs(+R.step[2] - 2) < .6 && +R.step[3] < 1, `a 2-cell step at speed is climbed, not broken (${R.step})`);
want(+R.edge[0] > .12 && R.edge[3] === 'landed' && Math.abs(+R.edge[2] + 1) < .6, `off an edge at speed it flies and lands (${R.edge})`);
want(+R.crawl[0] > 60 && Math.abs(+R.crawl[1] + 1) < .6 && +R.crawl[2] > 8, `off an edge at a crawl the nose drops and it comes down (${R.crawl})`);
console.log(bad ? bad + ' FAILED' : 'ok'); process.exit(bad ? 1 : 0);
