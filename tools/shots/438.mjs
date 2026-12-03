// v438: caught by the SWAT team, the player goes up the rope into their helicopter, flies to the police station and lands on its pad,
// then the cell, now four times the floor with its bars whole (Anton)
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `window.TK = (s, cond) => { const W = G.Walk; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); if (cond && cond()) break; } return G.Law.st; };
window.shoot = (tx, ty, tz, d, ang, up) => { const W = G.Walk, p = W.p, L = G.Law; L.hold = 1; if (W.tp) W.act('tp');
  if (!window.P0) { window.P0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw }; const me = W.me; if (me && !W.ride && !L.inH) L.units.push(Object.assign({}, me, { x: p.x, y: p.y, z: p.z, yaw: p.yaw })); }
  const x = tx + Math.sin(ang) * d, z = tz + Math.cos(ang) * d, y = ty + up; p.fly = true; Object.assign(p, { x, y, z, vy: 0, yaw: Math.atan2(tx - x, tz - z), pitch: Math.atan2(ty - y, d) }); return 1; };
window.back = () => { const W = G.Walk, p = W.p; if (window.P0) { p.fly = false; Object.assign(p, P0, { vy: 0 }); window.P0 = null; } G.Law.hold = 0; return 1; }; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, day, 'wait:4000'],
  shots: [
    { name: 'swat-rope', title: 'Caught by the SWAT team: no patrol car, their helicopter pulls the player up on the rope', steps: [
      `(()=>{ const W = G.Walk, L = G.Law, w = W.w, p = W.p; L.reset(w); W.keys = {}; const [gx, gz] = L.gate(); p.fly = false; p.x = gx + 6; p.z = gz; p.y = G.Ground.road(p.x, p.z) + 1; TK(1);
        L.wanted(); L.sta = L.station(p.x, p.z); L.next = 1e9; const H = L.copter('orbit'); L.H = H; H.x = p.x + 40; H.z = p.z; H.y = G.Ground.road(p.x, p.z) + 115; H.a = 0; L.swat(H, 0);
        const o = H.sw.pop(); o.x = p.x + 1; o.z = p.z; o.y = G.Ground.road(o.x, o.z); L.cops.push(o); L.arrest(o); return TK(90, () => !L.inH && p.y - G.Ground.road(p.x, p.z) > 14) })()`.replace(/\n/g, ' '),
      '(()=>{ const p = G.Walk.p; return shoot(p.x, p.y + 4, p.z, 40, 2.2, -2) })()', LOAD, 'wait:9000'] },
    { name: 'swat-fly', title: 'On board: the helicopter flies the player over the town to the police station', steps: [
      'back()', '(()=>{ const L = G.Law; return TK(120, () => L.inH && L.H && L.H.k === "go" && L.sta && Math.hypot(L.H.x - L.sta.x, L.H.z - L.sta.z) < 220) })()',
      '(()=>{ const H = G.Law.H; return shoot(H.x, H.y, H.z, 34, H.a + 2.4, 8) })()', LOAD, 'wait:9000'] },
    { name: 'swat-land', title: 'It lands right at the station, and from there it is the cell', steps: [
      'back()', '(()=>{ const L = G.Law; return TK(240, () => L.H && L.H.k === "land" && L.H.y - G.Ground.road(L.H.x, L.H.z) < 8) })()',
      '(()=>{ const H = G.Law.H, S = G.Law.sta; shoot(H.x, H.y, H.z, 14, 2.6, 120); return JSON.stringify([H.pad && H.pad.map(Math.round), Math.round(S.x), Math.round(S.z)]) })()', LOAD, 'wait:9000'] },
    { name: 'jail-cell', title: 'The holding cell is four times the floor it was, and its bars are whole: a barred door in a steel frame', steps: [
      'back()', '(()=>{ return TK(120, () => G.Law.st === 4) })()', 'TK(1)',
      '(()=>{ const C = G.Law.cell(); window.CC = C; return shoot(C.x, C.y + 5, C.z, Math.hypot(C.x - C.bx, C.z - C.bz) - .6, Math.atan2(-C.ux, -C.uz), 3) })()', LOAD, 'wait:8000',
      '(()=>{ return [G.Law.st, +CC.r.toFixed(1)] })()'] },
  ],
};
