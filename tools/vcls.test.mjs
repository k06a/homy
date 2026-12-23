// Classes of vehicles (73_vcls.js) in a real game, headless: node tools/vcls.test.mjs
// 1) the pull: seconds from standstill to 30 cells/s and the top speed each class reaches with the throttle held;
// 2) the blow: how many blocks one ram at the same brick wall (built on the test strip, not a generated house, which moves whenever the
//    generator changes) breaks, per class and per speed (energy ½·m·v²: twice the speed, four times
//    the blocks, up to going through); 3) steps: a step of 1 and 2 cells is climbed at a crawl, one of 3 stops the vehicle;
// 4) the traffic: the pace drivers of each class keep. Fails when the order of the classes is wrong.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/139.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = `(()=>{ const W = G.Walk, w = W.w, R = {}; G.Crash.sync = 1; G.Fp.on = false;
  const clear = (x0, z0, x1, z1, y) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let Y = y; Y < y + 16; Y++) if (w.get(x, Y, z)) w.set(x, Y, z, 0); };
  const y0 = Math.floor(W.w.meta.spawn.y) + 60; for (let x = -10; x <= 10; x++) for (let z = -80; z <= 420; z++) { w.set(x, y0 - 1, z, 1); for (let Y = y0; Y < y0 + 16; Y++) if (w.get(x, Y, z)) w.set(x, Y, z, 0); }
  const pull = []; for (const k of ['golf_cart', 'kick_scooter', 'bicycle', 'escooter', 'scooter', 'quad', 'car_bus', 'car_van', 'car_mini', 'car', 'car_suv', 'car_sport', 'motorcycle']) {
    car(k, .5, -30, 0); HC.y = y0; G.Town.place(HC, 0); let t = 0, t30 = null; G.Drive.tank = 1, W.joy = [0, -1];
    for (let i = 0; i < 60 * 14 && HC.z < 400; i++) { W.update(1 / 60); t += 1 / 60; if (t30 == null && HC.v >= 30) t30 = t; }
    G.Drive.tank = 1, W.joy = [0, 0]; pull.push([k, G.Vcls.get(HC).cls, t30 == null ? '-' : t30.toFixed(1), HC.v.toFixed(0)]); HC.v = 0; G.Drive.exit(true); G.Drive.end(); G.Town.cars.splice(0); window.HC = null; }   /* (the strip is left clear: a slow one parked where its 14 s ended stood in the way of the next) */
  R.pull = pull;
  let wb = 1; for (let i = 1; i < w.pm.length; i++) if (w.pm[i] === 1 && !w.transp[i]) { wb = i; break; }
  const bw = () => { for (let x = -10; x <= 10; x++) for (let z = 33; z <= 72; z++) for (let Y = y0; Y < y0 + 4; Y++) w.set(x, Y, z, wb); };
  const blow = []; for (const [k, v] of [['golf_cart', 18], ['car', 16], ['car', 24], ['car', 34], ['car', 48], ['car_sport', 70], ['car_bus', 24], ['car_bus', 36]]) {
    bw(); car(k, .5, 0, 0); const L = HC.len; let z0 = 32.5 - L / 2; car(k, .5, z0, 0); HC.y = y0; while (!G.Occ.free(HC, HC.x, z0, 0) && z0 > 32.5 - L / 2 - 6) { z0 -= .5; } HC.z = z0; HC.y = y0; G.Town.place(HC, 0); const free = G.Occ.free(HC, HC.x, HC.z, HC.yaw), h0 = G.Hist.at; HC.v = v; G.Drive.tank = 1, W.joy = [0, 0]; let n = 0; for (let i = 0; i < 90; i++) { if (i < 30) HC.v = Math.max(HC.v, v); W.update(1 / 60); }
    const c = G.Hist.at > h0 ? G.Hist.list[G.Hist.at - 1] : null, b = c ? c.rec.rows().filter(r => r[3] && !r[4]).length : 0;
    blow.push([k, G.Vcls.get(HC).cls, v, Math.round(G.Vcls.energy(HC, v)), b, (HC.z + L / 2).toFixed(1), free ? '' : 'stuck at start']); HC.v = 0; if (c) G.Build.undoLast(); }
  R.blow = blow; for (let x = -10; x <= 10; x++) for (let z = 33; z <= 72; z++) for (let Y = y0; Y < y0 + 4; Y++) w.set(x, Y, z, 0);
  HC.mode = "park"; HC.v = 0; G.Town.cars.splice(0);   /* the cars of the blows (the last bus too) stay parked on the way: pushing a bus aside costs speed (Drive.shove by mass) */
  const step = []; for (const h of [1, 2, 3]) {
    for (let z = 0; z <= 30; z++) for (let x = -10; x <= 10; x++) { for (let Y = y0; Y < y0 + 4; Y++) w.set(x, Y, z, 0); if (z >= 10) for (let Y = y0; Y < y0 + h; Y++) w.set(x, Y, z, 1); }
    car('car', .5, -4, 0); HC.y = y0; G.Town.place(HC, 0); G.Drive.tank = 1, W.joy = [0, -.35]; for (let i = 0; i < 60 * 5; i++) { W.update(1 / 60); if (HC.v > 6) HC.v = 6; } G.Drive.tank = 1, W.joy = [0, 0];
    step.push([h, HC.z.toFixed(1), (HC.y - y0).toFixed(1)]); HC.v = 0; }
  R.step = step;
  const pace = {}; for (let s = 1; s < 400; s++) { const k = ['car', 'car_mini', 'car_van', 'car_pickup', 'car_bus', 'moto', 'golf', 'scoot', 'bike', 'quad', 'tractor'][s % 11], c = G.Town.build(k, 0, 0, 0, { R: G.RNG(s * 7919), seed: s * 7919, solo: 1 }); if (!c) continue; const n = G.Vcls.get(c).cls; (pace[n] = pace[n] || []).push(c.vmax); }
  R.pace = Object.entries(pace).map(([n, a]) => [n, a.length, Math.min(...a).toFixed(0), (a.reduce((p, q) => p + q) / a.length).toFixed(0), Math.max(...a).toFixed(0)]);
  const roam = []; const gb = (x, z, y) => { for (let Y = Math.floor(y) + 1; Y > y - 60; Y--) if (w.solid(Math.floor(x), Y - 1, Math.floor(z))) return Y; return -1e9; };
  const sp = W.w.meta.spawn; for (const k of ['car_sport', 'car', 'car_bus', 'car_pickup']) for (let a = 0; a < 8; a++) {
    const yaw = a * Math.PI / 4 + .2; let r = 16, fr = false; for (; r < 140 && !fr; r += 3) { car(k, sp.x + Math.sin(yaw) * r, sp.z + Math.cos(yaw) * r, yaw); fr = G.Occ.free(HC, HC.x, HC.z, yaw) && !G.Drive.buried(HC, HC.x, HC.z, yaw); } if (!fr) continue; G.Drive.tank = 1, W.joy = [0, -1]; let bur = 0, hov = 0, run = 0, ib = 0, far = 0, hits = 0, h0 = G.Hist.at, pvy = 0;
    for (let i = 0; i < 60 * 8; i++) { W.update(1 / 60); G.Drive.tank = 1, W.joy = [Math.sin(i / 50) * .25, -1];
      ib = !HC.ghost && G.Drive.buried(HC, HC.x, HC.z, HC.yaw, 1) ? ib + 1 : 0; if (ib > 5) bur++;
      const fx = Math.sin(HC.yaw), fz = Math.cos(HC.yaw), hl = HC.len * .35, g = Math.max(gb(HC.x + fx * hl, HC.z + fz * hl, HC.y), gb(HC.x - fx * hl, HC.z - fz * hl, HC.y), gb(HC.x, HC.z, HC.y));
      const fly = HC.air > 0 && Math.abs(((HC.vy || 0) - pvy) * 60 + 62) < 8; pvy = HC.vy || 0; run = HC.y - g > 2.5 && !(HC.vy < 0) && !fly ? run + 1 : 0; if (run > 20) hov++; }   /* (a jump off a crest flies, it does not hang: up and down under gravity) */
    G.Drive.tank = 1, W.joy = [0, 0]; far = Math.hypot(HC.x - sp.x, HC.z - sp.z); hits = G.Hist.at - h0; roam.push([k, a, far.toFixed(0), hits, bur, hov]); HC.v = 0; while (G.Hist.at > h0) G.Build.undoLast(); }
  R.roam = roam; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } HC.v = 0; G.Town.cars.splice(0);
  const RD = G.dbg.ROAD, X0 = Math.round(sp.x) + 40, blk = w.get(Math.floor(sp.x), Math.floor(sp.y) - 1, Math.floor(sp.z)) || 1, wall = []; for (let z = RD.z0; z <= RD.z1; z++) for (let Y = 64; Y < 70; Y++) for (let x = X0; x < X0 + 2; x++) { w.set(x, Y, z, blk); wall.push([x, Y, z]); }
  const h0 = G.Hist.at; let t = 0, first = null, gap = null, who = ''; W.p.x = X0 - 30; W.p.z = 0; W.p.y = 64; W.p.fly = true;
  /* the drivers of the scene are put on the street, a car a lane, 70 cells before the wall (Town.spawnCar with a record: made at once, as a saved car is). The traffic that comes by itself appears past the reach of the eye (Sim.visR), which on this screen is longer than the street, and waits for its models from the workers, which never answer inside one script */
  for (const seed of [4242, 4243, 4244, 4245]) { const c = G.Town.spawnCar(W.p, { seed, x: X0 - 70, kind: 'car', z: RD.ln[1], y: 64, yaw: Math.PI / 2, v: 0 }); if (!c) continue; if (G.Town.cars.some(k => k !== c && k.mode === 'lane' && k.dir === c.dir)) { G.Town.cars.splice(G.Town.cars.indexOf(c), 1); continue; } c.mode = 'lane'; c.x = X0 - c.dir * 70; c.z = RD.ln[c.dir]; c.yaw = c.dir * Math.PI / 2; G.Town.place(c, 1); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); }
  for (; t < 600 && gap == null; t += 1 / 30) { G.Town.update(1 / 30, W.p); for (const c of G.Town.cars) if (c.ram && first == null) { first = t; who = G.Vcls.get(c).cls; }
    if ((t * 30 | 0) % 30 === 0) { const lane = wall.filter(q => Math.abs(q[2] - RD.ln[1]) < 2.5 || Math.abs(q[2] - RD.ln[-1]) < 2.5); if (lane.some(q => !w.get(q[0], q[1], q[2]))) gap = t; } }
  R.ram = [first == null ? '-' : first.toFixed(0), who, gap == null ? '-' : gap.toFixed(0), wall.filter(q => !w.get(q[0], q[1], q[2])).length, G.Vcls ? w.pm[blk] : 0];
  while (G.Hist.at > h0) G.Build.undoLast(); for (const q of wall) w.set(q[0], q[1], q[2], 0);
  return R; })()`.replace(/\n/g, ' ');
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...S.start, T], { encoding: 'utf8', maxBuffer: 1 << 26 });
const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!line) { console.log(out); process.exit(1); }
const R = JSON.parse(line.slice(3)); let bad = 0;
const tab = (h, rows) => { console.log(h.join('\t')); for (const r of rows) console.log(r.join('\t')); console.log(); };
tab(['id', 'class', 's to 30', 'top'], R.pull); tab(['id', 'class', 'v', 'kJ', 'blocks', 'front at', ''], R.blow); tab(['step', 'z', 'y'], R.step); tab(['class', 'n', 'min', 'mean', 'max'], R.pace); tab(['id', 'way', 'got', 'crashes', 'frames inside (6+ in a row)', 'frames hovering'], R.roam); tab(['first ram at, s', 'by', 'lane open at, s', 'wall blocks broken', 'material'], [R.ram]);
const top = Object.fromEntries(R.pull.map(r => [r[0], +r[3]])), blk = R.blow.map(r => r[4]);
const want = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } };
want(top.car_sport > top.car_suv && top.car_suv > top.car_van && top.car_van > top.car_bus && top.car_bus > top.golf_cart && top.motorcycle > top.car_suv && top.golf_cart > top.kick_scooter, 'top speeds in class order');
want(blk[1] <= blk[2] && blk[2] < blk[3] && blk[3] < blk[4], 'a faster blow breaks more');
want(blk[0] < blk[2] && blk[7] > blk[4], 'a golf cart breaks less than a car, a bus more');
want(+R.step[0][1] > 15 && +R.step[1][1] > 15 && +R.step[2][1] < 10, 'climbs 1 and 2 cells, stops at 3');
want(R.roam.every(r => !r[4] && !r[5]), 'never inside the blocks, never hanging in the air');
want(R.ram[0] !== '-' && +R.ram[0] >= 115 && R.ram[2] !== '-', 'a driver kept at a wall for 2 to 3 minutes rams it open');
console.log(bad ? bad + ' FAILED' : 'ok'); process.exit(bad ? 1 : 0);
