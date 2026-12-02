// v255: the chase. Cars follow a player at the wheel, a police boat comes over the water after a swimmer, helicopters fly after a player on a
// dragon; and the ride to the station (the picture v240 missed)
import { game, TOWN, LOAD } from './lib.mjs';
// TK(s, cond): s seconds of the world (until cond). shoot(tx, ty, tz, d, ang, up): the police stand still (Law.hold), the player's body stays
// where it is and a free camera looks at (tx, ty, tz) from d cells away, up cells higher. back(): the player returns and the world goes on.
// off(): out of whatever the player rides. side(a, b): the angle that looks at the pair a, b from the side
const LIB = `window.TK = (s, cond) => { const W = G.Walk; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); if (cond && cond()) break; } return G.Law.st; };
window.shoot = (tx, ty, tz, d, ang, up) => { const W = G.Walk, p = W.p, L = G.Law; L.hold = 1; W.joy = [0, 0]; W.keys = {}; if (W.tp) W.act('tp');
  if (!window.P0) { window.P0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw }; const me = W.me; if (me && !W.ride) L.units.push(Object.assign({}, me, { x: p.x, y: p.y, z: p.z, yaw: p.yaw })); }
  const x = tx + Math.sin(ang) * d, z = tz + Math.cos(ang) * d, y = ty + up; p.fly = true; Object.assign(p, { x, y, z, vy: 0, yaw: Math.atan2(tx - x, tz - z), pitch: Math.atan2(ty - y, d) }); return 1; };
window.back = () => { const W = G.Walk, p = W.p; if (window.P0) { p.fly = false; Object.assign(p, P0, { vy: 0 }); window.P0 = null; } G.Law.hold = 0; return 1; };
window.off = () => { const W = G.Walk, L = G.Law; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } return 1; };
window.side = (a, b) => Math.atan2(b.z - a.z, -(b.x - a.x)); 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, day, 'wait:4000'],
  shots: [
    { name: 'chase-car', title: 'You drive off: the patrol car follows you along the roads and across the fields, and pulls up right behind you', steps: [
      '(()=>{ const W = G.Walk, L = G.Law; L.reset(W.w); const [gx, gz] = L.gate(), c = G.Drive.own("car", null, gx, G.Ground.road(gx, gz), gz, Math.PI / 2, 0); G.Town.place(c, 0); G.Drive.enter({ u: c, n: 0, now: 1 }); window.HC = c; L.wanted(); L.next = 1; return 1 })()',
      '(()=>{ const W = G.Walk, L = G.Law, near = () => L.cars.find(q => !q.hid && q.lg && q.lg.k === "chase" && Math.hypot(q.x - HC.x, q.z - HC.z) < 45); for (let i = 0; i < 150 * 30 && !near(); i++) { W.joy = [0, i < 40 * 30 ? -.7 : 0]; W.update(1 / 30); } W.joy = [0, 0]; return !!near() })()',
      '(()=>{ const L = G.Law, q = L.cars.filter(q => !q.hid).sort((a, b) => Math.hypot(a.x - HC.x, a.z - HC.z) - Math.hypot(b.x - HC.x, b.z - HC.z))[0]; L.hold = 1; off(); return shoot((q.x + HC.x) / 2, HC.y + 2, (q.z + HC.z) / 2, 42, side(HC, q), 15) })()', LOAD, 'wait:12000'] },
    { name: 'police-station', title: 'Caught: the patrol car takes you to the police station of the nearest town along the roads', steps: [
      'back()', 'TK(60, () => G.Law.st >= 3)', '(()=>{ const L = G.Law, S = L.sta; return TK(200, () => { const c = L.car; return L.st === 3 && c && !L.fade && Math.hypot(c.x - S.x, c.z - S.z) < 170; }) })()',
      '(()=>{ const W = G.Walk, p = W.p, L = G.Law, c = L.car; L.hold = 1; off(); window.P0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw }; return shoot(c.x, c.y + 2, c.z, 40, c.yaw + 2.3, 15) })()', LOAD, 'wait:12000'] },
    { name: 'chase-boat', title: 'You swim away: a police boat comes over the water from far away, and takes you on board', steps: [
      'back()', '(()=>{ const W = G.Walk, L = G.Law, w = W.w, T = w.T, p = W.p; off(); L.reset(w); let at = null; for (let r = 20; r < 900 && !at; r += 10) for (let a = 0; a < 64; a++) { const x = Math.round(40 + Math.sin(a / 64 * 6.283) * r), z = Math.round(-40 + Math.cos(a / 64 * 6.283) * r); if (T.wl - T.at(x, z) > 6) { at = [x, z]; break; } } if (!at) return 0; p.fly = false; p.x = at[0] + .5; p.z = at[1] + .5; T.at(p.x, p.z); p.y = T.wl - 2; p.vy = 0; TK(1); L.wanted(); L.next = 1; return TK(90, () => { const b = L.cars.find(c => c.boat); return b && Math.hypot(b.x - p.x, b.z - p.z) < 60; }) })()',
      '(()=>{ const p = G.Walk.p, b = G.Law.cars.find(c => c.boat); return shoot((b.x + p.x) / 2, b.y + 2, (b.z + p.z) / 2, 46, side(p, b), 16) })()', LOAD, 'wait:12000'] },
    { name: 'chase-heli', title: 'You fly away on a dragon: a police helicopter takes off from the station and keeps close, off to your side', steps: [
      'back()', '(()=>{ const W = G.Walk, L = G.Law, p = W.p; off(); L.reset(W.w); p.fly = false; p.x = 60; p.z = -3; p.y = G.Ground.road(60, -3) + 1; TK(1); const b = G.Fauna.make(G.Lib.byId.dragon, p.x + 2, p.y + 12, p.z + 9, 2.4), u = G.Drive.mount(b); G.Drive.enter({ u, n: 0, now: 1 }); TK(1); W.keys = { KeyW: true }; p.pitch = .5; TK(4); L.wanted(); L.next = 1; for (let i = 0; i < 40 * 30; i++) { W.keys = { KeyW: true }; p.yaw += .004; p.pitch = p.y - G.Ground.road(p.x, p.z) < 60 ? .15 : -.05; W.update(1 / 30); } return L.air.length })()',
      // the dragon and its rider stay in the air as pictures (copies among the police bodies); the real dragon, let go, is put away
      '(()=>{ const W = G.Walk, L = G.Law, p = W.p, u = W.ride, h = L.air[0]; if (!u || !h) return 0; L.hold = 1; W.keys = {}; L.units.push(Object.assign({}, u)); if (W.me) L.units.push(Object.assign({}, W.me)); window.P0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw }; off(); const F = G.Fauna.list, i = F.findIndex(b => b.it.id === "dragon" && Math.hypot(b.x - u.x, b.z - u.z) < 40); if (i >= 0) F.splice(i, 1); return shoot((u.x + h.x) / 2, (u.y + h.y) / 2, (u.z + h.z) / 2, 80, side(u, h), 12) })()', LOAD, 'wait:15000'] },
  ],
};
