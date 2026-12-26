// A ride in the lift of a tall town building, in a real game, headless: node tools/hoistride.test.mjs   (browser; needs the bundle of the tree)
// (src/game/77_hoist.js, 49_dwell.js Dwell.hoist; docs/ARCHITECTURE.md "A building higher than one climbs on foot has a lift")
// In a world with towns, at the nearest building with a lift:
//  1) the car stands in its shaft and a landing door shuts every doorway but the one it stands behind;
//  2) standing in the ground lobby calls it: its door opens and the usual button lets the player in;
//  3) holding the stick forward it climbs at its rated speed and past the floors; nobody gets out between two floors;
//  4) letting go it stops level with the next floor and opens;
//  5) the way out is the door: the player stands in the lobby of that floor, on its floor.
// The columns of the land are made by the page here (hsh.nowork): the plan of a town the worker threads make may differ from the
// page's (a station road the worker does not know of), and the car stands where the page's plan has the shaft.
import { execFileSync } from 'node:child_process';
import { game, LOAD, TOWN, NODRAW, DRAW } from './shots/lib.mjs';
const PRE = `const W = G.Walk, w = W.w, D = G.Drive, H = G.Hoist, p = W.p, R = {}; G.Fp.on = false; W.night = false; W.dayT = 500;
  const run = (n, f) => { for (let i = 0; i < n; i++) { W.update(1 / 30); if (i % 10 === 0) w.update(p.x, p.y, p.z, 60); if (f && f(i)) return i; } return n; };`;
const wrap = b => `(()=>{ try { return (()=>{ ${PRE} ${b} return JSON.stringify(R); })(); } catch (e) { return JSON.stringify({ err: String(e.stack).slice(0, 900) }); } })()`.replace(/\n/g, ' ');
// the nearest building with a lift; the player into its ground lobby, facing the door (FIND), then the scenes one by one
export const FIND = wrap(`
  let best = null; const T = w.T;
  for (let gz = -3; gz <= 3; gz++) for (let gx = -3; gx <= 3; gx++) { const s = G.Settle.cell(T, gx, gz).s; if (!s || s.kind === 0) continue; const P = G.Settle.plan(w, s);
    for (const b of P.bld) { const d = G.Dwell.lay(P, b); if (!d || !d.st || !d.st.lf) continue; const h = G.Dwell.hoist(d, s.y), far = Math.hypot(h.x, h.z); if (!best || far < best.far) best = { s, P, b, d, h, far }; } }
  if (!best) { R.err = 'no building with a lift'; return JSON.stringify(R); }
  const h = best.h; window.HB = best; R.b = { n: best.d.n, stops: h.y.length, town: best.s.name };
  p.fly = true; p.x = h.out[0] + .5 + h.ax * 3; p.z = h.out[1] + .5 + h.az * 3; p.y = h.y[0] + .5; p.vy = 0; p.yaw = Math.atan2(h.ax, h.az) + Math.PI; p.pitch = 0;`);
export const CALL = wrap(`
  const h = HB.h; R.wall = !!w.get(h.door[0] - 2 * h.az, h.y[0] + 3, h.door[1] - 2 * h.ax) && !!w.get(h.out[0], h.y[0] - 1, h.out[1]); p.fly = false; run(90);
  const c = H.Q.get(HB.b); if (!c) { R.err = 'no car in the shaft'; return JSON.stringify(R); }
  const q = c.hoist.q; R.doors = [c.hoist.doors.size, [...c.hoist.doors.values()].filter(d => w.insts.indexOf(d) >= 0).length];
  let got = null; R.wait = run(30 * 30, () => { const b = D.find(p); if (b && b.u.car === c) { got = b; return 1; } }) / 30; R.open = H.open({ car: c });
  if (!got) { R.err = 'the car did not come and open'; return JSON.stringify(R); }
  window.CAR = c; window.GOT = got;`);
export const BOARD = wrap(`const c = CAR; D.enter({ ...GOT, now: 1 }); run(5); R.in = !!(W.ride && W.ride.car === c); R.feet = +(p.y - c.y).toFixed(2);`);
export const UP = wrap(`const c = CAR, q = c.hoist.q, h = HB.h; let vmax = 0; D.tank = 1;   /* the stick below is pedal numbers; the door may just be opening: that, its dwell and its shutting are 4.3 s of the 8 */
  run(30 * 8, () => { W.joy = [0, -1]; D.in[1] = 1; vmax = Math.max(vmax, Math.abs(q.v)); });
  R.up = +(c.y - h.y[0]).toFixed(1); R.vmax = +vmax.toFixed(2); R.with = +(p.y - c.y).toFixed(2);
  D.exit(); run(2); R.stays = !!W.ride; W.joy = [0, 0]; D.in[1] = 0;
  R.stop = run(30 * 20, () => { W.joy = [0, 0]; return H.open({ car: c }); }) / 30; R.at = q.i; R.off = q.i < 0 ? 99 : +Math.abs(c.y - h.y[q.i]).toFixed(3);`);
export const OUT = wrap(`const c = CAR, q = c.hoist.q, h = HB.h; D.exit(); run(20); const i = q.i;
  R.out = { riding: !!W.ride, dy: +(p.y - h.y[i]).toFixed(2), d: +Math.hypot(p.x - h.out[0] - .5, p.z - h.out[1] - .5).toFixed(2), floor: !!w.get(Math.floor(p.x), h.y[i] - 1, Math.floor(p.z)) };
  p.yaw = Math.atan2(h.ax, h.az) + Math.PI;`);
export const steps = shot => [NODRAW, FIND, LOAD, 'wait:15000', LOAD, CALL, ...shot('lobby'), BOARD, ...shot('car'), UP, ...shot('floor'), OUT, ...shot('out')];
if (process.argv[1] && process.argv[1].endsWith('hoistride.test.mjs')) {
  const dir = process.env.SHOT, shot = dir ? n => [DRAW, 'wait:4000', `shot:${dir}/hoist-${n}.png`, NODRAW] : () => [];
  const out = execFileSync('node', ['tools/shot.mjs', ...game(TOWN, +(process.env.SEED || 20261133)), ...steps(shot)], { encoding: 'utf8', env: { ...process.env, SHOT: '', MOUSE: '1', PRE: `localStorage.setItem('hsh.nowork', '1')` }, maxBuffer: 1 << 26 });
  const R = Object.assign({}, ...out.split('\n').filter(l => l.startsWith('=> {')).map(l => JSON.parse(l.slice(3)))), fails = [], ok = (c, m) => { if (!c) fails.push(m); };
  if (process.env.V) console.log(JSON.stringify(R));
  ok(!R.err, R.err); ok(R.b && R.b.stops >= 5, 'no tall building with a lift near');
  if (!R.err) {
    ok(R.wall, 'the shaft wall or the lobby floor is not in the world'); ok(R.doors && R.doors[0] === R.b.stops && R.doors[1] >= R.b.stops - 1, 'landing doors: ' + R.doors);
    ok(R.open && R.wait < 25, `the car did not open for the call (${R.wait} s)`); ok(R.in && Math.abs(R.feet) < 2, 'not standing in the car: ' + R.feet);
    ok(R.up > 20 && R.vmax > 7 && R.vmax <= 8.2, `the car did not climb at its speed: ${R.up} cells, ${R.vmax} cells/s`); ok(Math.abs(R.with - R.feet) < .2, 'the rider did not rise with the car');
    ok(R.stays, 'got out between two floors'); ok(R.at >= 2 && R.off < .1 && R.stop < 12, `did not stop level with a floor: floor ${R.at}, off ${R.off}, ${R.stop} s`);
    ok(R.out && !R.out.riding && Math.abs(R.out.dy) < .6 && R.out.d < 1.5 && R.out.floor, 'not set down in the lobby of the floor: ' + JSON.stringify(R.out));
  }
  console.log(fails.length ? '✗ ' + fails.join('\n✗ ') : `✓ called, boarded, up ${R.up} cells at ${R.vmax} cells/s, stopped level with floor ${R.at + 1} (${Math.round(R.off * 200)} mm off), out into its lobby`);
  process.exit(fails.length ? 1 : 0);
}
