// v227: the police. A hole knocked into a neighbour's house brings a patrol car a minute; the officers climb walls, handcuff the player,
// drive them to the station, three minutes in the cell with talkative inmates, home on a ten-minute parole; after ten cars a helicopter
// with a SWAT team on ropes, by night with a searchlight
import { game, TOWN } from './lib.mjs';
// TK(s, cond): s seconds of the world (until cond). tower(x, z, h, n): an n×n block pillar h cells high in front of the home lot, returns
// its top. stand(): the player there. vandal(): a hole in the first house of the neighbours down the street (seen by somebody, or the alarm).
// shoot(tx, ty, tz, d, ang, up): the police stand still (Law.hold) and a free camera looks at (tx, ty, tz) from d cells away, up cells
// higher; the player's body stays where it was. back(): the player returns and the world goes on
const LIB = `window.TK = (s, cond) => { const W = G.Walk; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); if (cond && cond()) break; } return G.Law.st; };
window.tower = (x0, z0, h, n) => { const W = G.Walk, w = W.w, cells = []; let g = 0; for (let x = x0; x < x0 + n; x++) for (let z = z0; z < z0 + n; z++) g = Math.max(g, Math.ceil(w.T.at(x, z))); for (let x = x0; x < x0 + n; x++) for (let z = z0; z < z0 + n; z++) for (let y = g - 2; y < g + h; y++) cells.push([x, y, z, 1]); W.setMode('add'); G.Build.setBlocks(cells); W.setMode('look'); return g + h; };
window.stand = (x, y, z, yaw) => { const p = G.Walk.p; p.fly = false; Object.assign(p, { x, y, z, vy: 0, yaw: yaw || 0 }); return 1; };
window.vandal = () => { const w = G.Walk.w, T = w.T, ok = (x, y, z) => { const id = w.get(x, y, z); return id && !G.Law.nat.includes(w.pm[id]) && w.transp[id] !== 2 && G.Law.born(x, y, z, id); }; let b = null;
  for (let x = -30; x > -170 && !b; x--) for (let z = 4; z < 60 && !b; z++) { const g = Math.floor(T.at(x, z)); let wall = !w.get(x, g + 3, z - 1); for (let dx = 0; dx < 3 && wall; dx++) for (let y = g + 1; y < g + 6; y++) if (!ok(x - dx, y, z)) { wall = false; break; } if (wall) b = [x, g + 2, z]; }
  const c = []; for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) c.push([b[0] - dx, b[1] + dy, b[2], 0]); G.Walk.setMode('del'); G.Build.setBlocks(c); G.Walk.setMode('look'); window.B = b; return b; };
window.shoot = (tx, ty, tz, d, ang, up) => { const W = G.Walk, p = W.p, L = G.Law; L.hold = 1; if (W.tp) W.act('tp');
  if (!window.P0) { window.P0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw }; const me = W.me; if (me && !W.ride) L.units.push(Object.assign({}, me, { x: p.x, y: p.y, z: p.z, yaw: p.yaw })); }
  const x = tx + Math.sin(ang) * d, z = tz + Math.cos(ang) * d, y = ty + up; p.fly = true; Object.assign(p, { x, y, z, vy: 0, yaw: Math.atan2(tx - x, tz - z), pitch: Math.atan2(ty - y, d) }); return 1; };
window.back = () => { const W = G.Walk, p = W.p; if (window.P0) { p.fly = false; Object.assign(p, P0, { vy: 0 }); window.P0 = null; } G.Law.hold = 0; return 1; };
window.cop = () => G.Law.cops.find(o => o.cl) || G.Law.cops[0]; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, day, 'wait:4000'],
  shots: [
    { name: 'police-called', title: 'A hole in a neighbour’s house: somebody phones the police, and the hunt is on', steps: [
      '(()=>{ window.TOP = tower(58, -40, 10, 4); stand(60, TOP, -38.5, 0); vandal(); return TK(20, () => G.Law.st) })()',
      'shoot(B[0] - 1, B[1] + 1, B[2], 30, Math.PI + .35, 4)', 'wait:9000'] },
    { name: 'police-climb', title: 'A patrol car comes every minute with two officers, and they climb walls up to 2.8 m to get you', steps: [
      'back()', 'TK(60, () => G.Law.cops.some(o => o.cl && o.y > o.cl.y - 6))', 'TK(.3)',
      '(()=>{ const o = cop(); return shoot(60, TOP - 4, -38.5, 24, Math.atan2(o.x - 60, o.z + 38.5) + .5, 8) })()', 'wait:9000'] },
    { name: 'police-arrest', title: 'Caught: hands cuffed behind the back, and the patrol car comes to pick you up', steps: [
      'back()', '(()=>{ stand(50, Math.ceil(G.Walk.w.T.at(50, -14)), -14, 0); return TK(40, () => G.Law.st === 2) })()', 'TK(1)',
      '(()=>{ const p = G.Walk.p, o = G.Law.by; return shoot(p.x, p.y + 4, p.z, 18, Math.atan2(p.x - o.x, p.z - o.z) + .6, 4) })()', 'wait:9000'] },
    { name: 'police-cell', title: 'Three minutes in the cell of the town’s police station; the cellmates explain why one should not do that', steps: [
      'back()', 'TK(120, () => G.Law.st === 4)', '(()=>{ G.Law.talkT = 0; G.Law.talkN = 1; TK(.2); G.Law.talkT = 0; TK(.2); G.Law.hold = 1; return 1 })()', 'wait:9000'] },
    { name: 'police-parole', title: 'Driven home and set free on parole: ten minutes of walking only, the countdown stays on screen', steps: [
      '(()=>{ G.Law.hold = 0; G.Law.t = .5; TK(5); return TK(120, () => G.Law.st === 6) })()', 'TK(2)',
      `(()=>{ const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = Math.PI; p.pitch = -.3; G.Law.hold = 1; return 1 })()`, 'wait:9000'] },
    { name: 'police-swat', title: 'After ten patrol cars a helicopter comes and lets a SWAT team down on ropes', steps: [
      `(()=>{ const W = G.Walk; if (W.tp) W.act('tp'); G.Law.hold = 0; window.TOP = tower(58, -40, 26, 4); stand(60, TOP, -38.5, 0); const L = G.Law; L.st = 0; L.wanted(); L.sent = 10; L.next = 0; return TK(40, () => L.H && L.H.k === 'rope' && L.H.n >= 4 && L.H.sw.length >= 3) })()`,
      '(()=>{ const H = G.Law.H; return shoot(H.x, H.y - 14, H.z, 46, Math.atan2(60 - H.x, -38.5 - H.z) + .9, -8) })()', 'wait:10000'] },
    { name: 'police-searchlight', title: 'By night the helicopter circles over you with its searchlight; the team waits below: “Come down! You are surrounded!”', steps: [
      'back()', '(()=>{ G.Walk.night = true; TK(25, () => G.Law.H && G.Law.H.k === \'orbit\'); return TK(4) })()',
      '(()=>{ const H = G.Law.H; return shoot((60 + H.x) / 2, (TOP + H.y) / 2 - 6, (H.z - 38.5) / 2, 95, Math.atan2(60 - H.x, -38.5 - H.z) + .6, 0) })()', 'wait:12000'] },
  ],
};
