// A climb up the fire escape of a house of flats, in a real game, headless: node tools/fireclimb.test.mjs   (browser; needs the bundle of the tree)
// (src/game/36_detail.js Detail.escape; docs/ARCHITECTURE.md "A walk-up of flats carries a fire escape")
// In a world with towns, at the nearest house whose escape has a flight to the ground, the player on its own feet (the stick
// forward, nothing else):
//  1) from the yard up the bottom flight onto the first deck, and so up every flight to the top deck: each flight lifts the feet
//     by one storey, each deck is floor under them;
//  2) back along the lane by the wall to the foot of the next flight, past the guard of the well, without a fall;
//  3) from the top deck through its door into the room behind it, on the floor of that storey.
// The columns of the land are made by the page here (hsh.nowork), as in tools/hoistride.test.mjs.
import { execFileSync } from 'node:child_process';
import { game, LOAD, TOWN, NODRAW, DRAW } from './shots/lib.mjs';
const PRE = `const W = G.Walk, w = W.w, p = W.p, R = {}; G.Fp.on = false; W.night = false; W.dayT = 500;
  const E = window.EB && EB.e, C = (a, d) => [E.o[0] + E.u[0] * a + E.n[0] * d + .5, E.o[1] + E.u[1] * a + E.n[1] * d + .5];
  const go = (a, d, secs) => { const t = C(a, d); let low = p.y; for (let i = 0; i < (secs || 20) * 30; i++) { const dx = t[0] - p.x, dz = t[1] - p.z; if (Math.hypot(dx, dz) < .5) { W.joy = [0, 0]; return low; }
    p.yaw = Math.atan2(dx, dz); W.joy = [0, -1]; W.update(1 / 30); low = Math.min(low, p.y); if (i % 10 === 0) w.update(p.x, p.y, p.z, 60); } W.joy = [0, 0]; return -1e9; };`;
const wrap = b => `(()=>{ try { return (()=>{ ${PRE} ${b} return JSON.stringify(R); })(); } catch (e) { return JSON.stringify({ err: String(e.stack).slice(0, 900) }); } })()`.replace(/\n/g, ' ');
// the nearest house with an escape that stands on the ground; the player into the yard before its bottom flight
export const FIND = wrap(`
  let best = null; const T = w.T;
  for (let gz = -3; gz <= 3; gz++) for (let gx = -3; gx <= 3; gx++) { const s = G.Settle.cell(T, gx, gz).s; if (!s) continue; const P = G.Settle.plan(w, s);
    for (const b of P.bld) { G.Detail.plan(P, s, b); const e = b.esc; if (!e || !e.gr) continue; const far = Math.hypot(e.o[0] - p.x, e.o[1] - p.z) - e.nf * 40; if (!best || far < best.far) best = { s, P, b, e, far }; } }
  if (!best) { R.err = 'no house with a fire escape to the ground'; return JSON.stringify(R); }
  window.EB = best; const e = best.e, c = [e.o[0] + e.u[0] * 1 + e.n[0] * 6 + .5, e.o[1] + e.u[1] * 1 + e.n[1] * 6 + .5];
  R.b = { nf: e.nf, fh: e.fh, town: best.s.name, style: best.s.style, doors: e.doors.length };
  p.fly = true; p.x = c[0]; p.z = c[1]; p.y = best.s.y + e.y0 + 1; p.vy = 0; p.yaw = Math.atan2(e.u[0], e.u[1]); p.pitch = .2;`);
// up every flight; back along the lane by the wall to the foot of the next one
export const CLIMB = wrap(`const gy = EB.s.y, B0 = E.fh + 2; p.fly = false; for (let i = 0; i < 30; i++) W.update(1 / 30); R.ground = +(p.y - gy - E.y0).toFixed(2); R.up = []; R.fall = 0;
  for (let f = 0; f < E.nf - 1; f++) { const y0 = p.y; go(B0 + 1, 6); R.up.push(+(p.y - gy - E.y0 - (f + 1) * E.fh).toFixed(2));
    if (f < E.nf - 2) { let low = Math.min(go(B0 + 1, 2), go(1, 2), go(1, 6)); if (low < p.y - 1.5) R.fall++; } }
  R.top = { deck: !!w.get(Math.floor(p.x), Math.floor(p.y - .5), Math.floor(p.z)), y: +(p.y - gy - E.y0).toFixed(2) };`);
// through the door of the top deck into the room
export const INSIDE = wrap(`const gy = EB.s.y, q = E.doors[E.doors.length - 1], f = (q.y - E.y0) / E.fh, top = f === E.nf - 1; R.door = { f, top };
  if (top) { go(E.fh + 3, 2); go(q.a + 1, 2); go(q.a + 1, -4, 8); const dx = p.x - .5 - E.o[0], dz = p.z - .5 - E.o[1]; R.door.in = +(-(dx * E.n[0] + dz * E.n[1])).toFixed(1); R.door.y = +(p.y - gy - q.y).toFixed(2); }`);
// the camera for a picture: a cells along the wall, d out of it, y over the ground, looking at the middle of the escape h high
export const look = (a, d, y, h) => wrap(`const gy = EB.s.y, c = C(a = ${a}, ${d}), t = C(E.L / 2, 4); var a; p.fly = true; p.vy = 0; p.x = c[0]; p.z = c[1]; p.y = gy + E.y0 + ${y};
  const dx = t[0] - p.x, dz = t[1] - p.z; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(gy + E.y0 + ${h} - p.y - 8, Math.hypot(dx, dz));`);
export const steps = shot => [NODRAW, FIND, LOAD, 'wait:15000', LOAD, ...shot('yard'), CLIMB, ...shot('top'), INSIDE, ...shot('room')];
if (process.argv[1] && process.argv[1].endsWith('fireclimb.test.mjs')) {
  const dir = process.env.SHOT, shot = dir ? n => [DRAW, 'wait:4000', `shot:${dir}/escape-${n}.png`, NODRAW] : () => [];
  const out = execFileSync('node', ['tools/shot.mjs', ...game(TOWN, +(process.env.SEED || 20261132)), ...steps(shot)], { encoding: 'utf8', env: { ...process.env, SHOT: '', MOUSE: '1', PRE: `localStorage.setItem('hsh.nowork', '1')` }, maxBuffer: 1 << 26 });
  const R = Object.assign({}, ...out.split('\n').filter(l => l.startsWith('=> {')).map(l => JSON.parse(l.slice(3)))), fails = [], ok = (c, m) => { if (!c) fails.push(m); };
  if (process.env.V) console.log(JSON.stringify(R));
  ok(!R.err, R.err); ok(R.b, 'no house with a fire escape near');
  if (!R.err && R.b) {
    ok(Math.abs(R.ground) < .6, 'not standing in the yard before the bottom flight: ' + R.ground);
    ok(R.up && R.up.length === R.b.nf - 1 && R.up.every(d => Math.abs(d) < .6), 'a flight did not lift the feet by its storey: ' + JSON.stringify(R.up));
    ok(!R.fall, `fell on the way back along the lane ${R.fall} times`); ok(R.top && R.top.deck, 'no deck under the feet at the top');
    if (R.door && R.door.top) ok(R.door.in >= 2 && Math.abs(R.door.y) < .6, 'not through the door into the room: ' + JSON.stringify(R.door));
  }
  console.log(fails.length ? '✗ ' + fails.join('\n✗ ') : `✓ ${R.b.town} (${R.b.style}): up ${R.up.length} flights of ${R.b.fh} cells on foot to the top deck${R.door && R.door.top ? `, through its door ${R.door.in} cells into the room` : ''}`);
  process.exit(fails.length ? 1 : 0);
}
