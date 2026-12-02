// build 482: a person gets into a car by the door of the seat they take, and that door opens (78_drive.js Drive.board / through, the one way
// for the player, residents, police and builders)
import S from './405.mjs';
const start = S.scenes[0].start.slice(0, -2);   // without its LOAD of the whole view
const W = +(process.env.SW || 1280), H = +(process.env.SH || 800);
// a parked car near the spawn with four doors; a townsperson walks to its back door on the kerb side, the door opens and they get in by it
// (Drive.board: the same steps as the player's); f: how far into the step (0 standing beside the car, 1 in the seat)
const DOOR = f => `(()=>{ const p = G.Walk.p, D = G.Drive, w = G.Walk.w; let c = window.DC;
  if (!c) { let at = null; for (let r = 8; r < 90 && !at; r += 3) for (let a = 0; a < 6.28 && !at; a += .2) { const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, k = w.T.road(x, z), g = G.Town.ground(x, z, p.y + 4); if (k === 1 && g != null && Math.abs(g - p.y) < 6) at = [x, g, z]; }
    if (!at) return 'no road'; c = G.Town.build('car', at[0], at[2], 0, { solo: 1, seed: 7 }); if (!c) return 'no car'; c.mode = 'park'; c.v = 0; c.y = at[1]; G.Town.place(c, 0); G.Town.cars.push(c); }
  window.DC = c; const u = c.units[0];
  let o = window.DP || G.Town.ppl.slice().sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; if (!o || Math.hypot(o.x - c.x, o.z - c.z) > 60) { o = G.Life.person(G.RNG(5), 'a', 'f', '#c89a7a', c.x, c.z); if (!o) return 'nobody'; G.Town.ppl.push(o); } window.DP = o;
  const [x, z] = D.beside(u, 3, 3), at = [x, G.Town.ground(x, z, u.y + 2) || u.y, z], q = D.body(u, ...D.seatAB(u, 3), 2), B = D.board(u, 3, 'in', at, q), [, b] = D.seatAB(u, 3), sd = b >= 0 ? 1 : -1;
  const s = Math.sin(u.yaw), k = Math.cos(u.yaw), ex = u.x + k * sd * 22 - s * 14, ez = u.z - s * sd * 22 - k * 14; eyeAt(ex, u.y + 9, ez, u.x, u.y + 3, u.z);
  return run(Math.round(${f} * B.T * 30), () => { B.t = 0; D.through(B, ${f} * B.T, o); o.yaw = Math.atan2(q[0] - o.x, q[2] - o.z); o.gait = 0; }) && 'car ' + u.id + ' door ' + D.door(u, 3); })()`.replace(/\n/g, ' ');
const scene = (id, shots) => ({ id, w: W, h: H, dpr: 1, start, shots });
export default { scenes: [
  scene('door', [
    { name: 'door-open', title: 'Anybody gets into a car by the door of the seat they take: a townsperson walks to the back door on the kerb side, it opens, and in they go (the same steps as the player, residents, police and builders)', steps: ['wait:3000', DOOR(.4), 'wait:2500', DOOR(.4), 'wait:1500'] },
  ]),
] };
