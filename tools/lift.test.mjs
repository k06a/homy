// A ride up a chairlift and down the slope on skis and on a snowboard, in a real game, headless: node tools/lift.test.mjs
// (src/game/77_lift.js, 78_glide.js) In a snowy mountain world, at the nearest lift:
//  1) at the bottom station the usual button seats the player on a chair coming round the bull wheel;
//  2) on the way up one cannot get off; the chair climbs to the top in about the time its length takes at LIFT.v;
//  3) at the top the chair sets the player down on the platform (its planks or packed snow under the feet);
//  4) the skis and snowboards lie still on the snow at the end of the top platform; the button puts the player on them;
//  5) pushed off the level apron with the poles, on the snow the skis and the board run down the slope by themselves and gain speed;
//     a hard turn sheds speed;
//  6) on dry planks the skis barely move.
import { execFileSync } from 'node:child_process';
import { game, LOAD } from './shots/lib.mjs';
const T = `(()=>{ try { return (()=>{ const W = G.Walk, w = W.w, D = G.Drive, L = G.Lift, p = W.p, R = {}; G.Fp.on = false; W.night = false; W.dayT = 500;
  const run = (n, f) => { for (let i = 0; i < n; i++) { W.update(1 / 30); if (i % 10 === 0) w.update(p.x, p.y, p.z, 60); if (f && f(i)) return i; } return n; };
  const all = L.near(p.x, p.z, 4000); if (!all.length) return JSON.stringify({ err: 'no lift' });
  const r = all.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], LF = G.LIFT, Rr = LF.r;
  const at = (u, v) => [r.x + r.dx * u - r.dz * v, r.z + r.dz * u + r.dx * v];
  R.lift = { D: Math.round(r.D), up: Math.round(r.y1 - r.y0), far: Math.round(Math.hypot(r.x - p.x, r.z - p.z)) };
  p.fly = false; [p.x, p.z] = at(-1, Rr + 1.5); p.y = r.y0 + 1; p.vy = 0; p.yaw = Math.atan2(-r.dx, -r.dz);
  for (let i = 0; i < 40 && !w._idle; i++) w.update(p.x, p.y, p.z, 200); run(60);
  R.car = !!G.Town.cars.find(c => c.kind === 'lift' && c.lk === r.key); R.at = { d: +Math.hypot(p.x - r.x, p.z - r.z).toFixed(1), dy: +(p.y - r.y0).toFixed(1), Q: L.Q.size, lifts: G.Town.cars.filter(c => c.kind === 'lift').length, t: L.t, w: !!L.w };
  /* 1) wait at the bottom for a chair to come round and take it */
  let got = null; run(30 * 40, () => { const b = D.find(p); if (b && b.u.car.kind === 'lift') { got = b; return 1; } }); if (!got) return JSON.stringify({ ...R, err: 'no chair to board' });
  D.enter({ ...got, now: 1 }); run(3); R.boarded = !!(W.ride && W.ride.car.kind === 'lift');
  /* 2) no getting off on the way */
  run(30 * 4); D.exit(); run(2); R.stays = !!(W.ride && W.ride.car.kind === 'lift'); R.yUp = +(p.y - r.y0).toFixed(1);
  const t0 = performance.now(); let n = run(30 * 120, () => !W.ride); R.rideS = +((n + 30 * 4) / 30).toFixed(1); R.expectS = +((r.D + 2 * Rr) / LF.v).toFixed(1);
  /* 3) set down at the top */
  run(10); const gy = Math.floor(p.y - .5); R.top = { dy: +(p.y - r.y1).toFixed(1), plank: [w.B.plank, w.B.snow].includes(w.get(Math.floor(p.x), Math.floor(r.y1), Math.floor(p.z))), riding: !!W.ride };
  /* 4) the skis at the rack */
  const skis = G.Town.cars.filter(c => c.kind === 'ski' && c.lk === r.key); R.rack = skis.map(c => c.id).join(',');
  const ride = (id) => { if (W.ride) { D.exit(true); run(5); } const c = skis.find(c => c.id === id && !c.occ[0]); if (!c) return null; p.fly = false; p.x = c.x; p.z = c.z; p.y = c.y + .5; run(2); const b = D.find(p); if (!b || b.u.kind !== 'ski') return 'found ' + (b ? b.u.id : 'nothing'); D.enter({ u: c, n: 0, now: 1 }); run(3); return W.ride === c ? c : 'not on'; };
  for (const id of ['ski_pair', 'snowboard']) {
    const q = R[id] = {}, c = ride(id); if (!c || typeof c === 'string') { q.err = c || 'none'; continue; }
    const y0 = c.y, x0 = c.x, z0 = c.z, ul = (c.x - r.x) * r.dx + (c.z - r.z) * r.dz, vl = -(c.x - r.x) * r.dz + (c.z - r.z) * r.dx, un = w.get(Math.floor(c.x), Math.floor(c.y - .5), Math.floor(c.z)); q.at = { w: +(r.D - ul).toFixed(1), v: +vl.toFixed(1), dy: +(c.y - r.y1).toFixed(2), under: un === w.B.snow ? 'snow' : un === w.B.plank ? 'plank' : un, yaw: +c.yaw.toFixed(2), head: +Math.atan2(-r.dx, -r.dz).toFixed(2) }; G.Drive.tank = 1; W.joy = [0, -1]; run(30 * 2); q.push = +c.v.toFixed(1); W.joy = [0, 0]; G.Drive.tank = 0; let vmax = 0; run(30 * 4, () => { vmax = Math.max(vmax, c.v); });   /* (in mid run: longer and the bottom of the valley is reached) */   /* a push off the level apron with the poles, then the slope alone */
    q.run = { v: +c.v.toFixed(1), vmax: +vmax.toFixed(1), drop: +(y0 - c.y).toFixed(1), dist: +Math.hypot(c.x - x0, c.z - z0).toFixed(0), snow: c.y < y0 - 2 };
    const v1 = c.v; G.Drive.tank = 1; W.joy = [1, 0]; run(30 * 2); W.joy = [0, 0]; G.Drive.tank = 0; q.turn = [+v1.toFixed(1), +c.v.toFixed(1)];
  }
  /* 6) on dry planks: the skis set on the platform of the bottom station */
  if (W.ride) { D.exit(true); run(5); }
  { const [x, z] = at(-12, 0); const u = D.own('ski_pair', null, x, r.y0 + 1, z, Math.atan2(r.dx, r.dz), 0); if (u) { D.enter({ u, n: 0, now: 1 }); run(3); G.Drive.tank = 1; W.joy = [0, -1]; run(30 * 3); W.joy = [0, 0]; G.Drive.tank = 0; R.dry = +u.v.toFixed(2); D.exit(true); } }
  return JSON.stringify(R); })(); } catch (e) { return JSON.stringify({ err: String(e.stack).slice(0, 700) }); } })()`.replace(/\n/g, ' ');
const out = execFileSync('node', ['tools/shot.mjs', ...game({ type: 'north', site: ['mount'], biome: 'snow' }, +(process.env.SEED || 20261129)), T], { encoding: 'utf8', env: { ...process.env, MOUSE: '1' }, maxBuffer: 1 << 26 });
const line = out.split('\n').find(l => l.startsWith('=> {')); console.log(out.split('\n').filter(l => /error|=> \{/i.test(l)).join('\n'));
if (!line) { console.log('✗ no result'); process.exit(1); }
const R = JSON.parse(line.slice(3)), fails = [], ok = (c, m) => { if (!c) fails.push(m); };
ok(!R.err, R.err); ok(R.car, 'no chairs at the lift'); ok(R.boarded, 'not seated on a chair'); ok(R.stays, 'got off on the way up'); ok(R.yUp > 2, 'the chair did not lift off');
ok(Math.abs(R.rideS - R.expectS) < R.expectS * .25 + 3, `the ride took ${R.rideS} s, about ${R.expectS} s expected`);
ok(R.top && !R.top.riding && R.top.plank && Math.abs(R.top.dy - 1) < 1.5, 'not set down on the top platform ' + JSON.stringify(R.top));
ok(/ski_pair/.test(R.rack || '') && /snowboard/.test(R.rack || ''), 'no skis or boards at the top: ' + R.rack);
for (const id of ['ski_pair', 'snowboard']) { const q = R[id] || {}; ok(!q.err, id + ' ' + q.err); if (q.err) continue;
  ok(Math.abs(q.at.dy - 1) < .6 && Math.abs(q.at.w - 8.5) < 1.5 && q.at.under === 'snow', `${id} was not lying on the snow of its rack: ${JSON.stringify(q.at)}`);
  ok(q.run.vmax > 6 && q.run.drop > 4, `${id} did not run down the slope: ${JSON.stringify(q.run)}`); ok(q.turn[1] < q.turn[0], `${id}: a hard turn did not shed speed ${q.turn}`); }
ok(R.dry != null && R.dry < 1.5, 'the skis ran on dry planks: ' + R.dry);
console.log(fails.length ? '✗ ' + fails.join('\n✗ ') : '✓ up on the chair, set down at the top, down the slope on skis and on a board');
process.exit(fails.length ? 1 : 0);
