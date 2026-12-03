// v468: the police obey the rules of every vehicle (Anton): the SWAT helicopter flies by the physics of a helicopter (78_rotor.js), its pilot
// only works the controls; the police boat goes by the physics of every small boat with a helmsman; patrol cars brake and corner as their class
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
    { name: 'heli-lean', note: 1, title: 'The SWAT helicopter flies by the physics of a helicopter: nose down to speed up, leaning into the turn', steps: [
      `(()=>{ const W = G.Walk, L = G.Law, w = W.w, p = W.p; L.reset(w); W.keys = {}; const [gx, gz] = L.gate(); p.fly = false; p.x = gx + 6; p.z = gz; p.y = G.Ground.road(p.x, p.z) + 1; TK(1);
        L.wanted(); L.sta = L.station(p.x, p.z); L.next = 1e9; const H = L.copter('in'); L.H = H; H.x = p.x + 700; H.z = p.z + 300; H.y = G.Ground.road(H.x, H.z) + 115; G.Rotor.init(H);
        return TK(40, () => H.v > 90 && Math.abs(H.bank) > .08) })()`.replace(/\n/g, ' '),
      '(()=>{ const H = G.Law.H; return shoot(H.x, H.y + 4, H.z, 38, H.yaw + Math.PI / 2, 2) + "," + [H.v, H.tilt, H.bank].map(v => v.toFixed(2)) })()', LOAD, 'wait:9000'] },
    { name: 'heli-hover', note: 1, title: "Over the player it brakes nose up and hovers on its pilot's controls, then the team goes down the ropes", steps: [
      'back()', '(()=>{ const L = G.Law; return TK(60, () => L.H && L.H.k === "rope" && L.H.sw.length > 1) })()',
      '(()=>{ const H = G.Law.H; return shoot(H.x, H.y - 20, H.z, 70, H.yaw + 2.2, 10) })()', LOAD, 'wait:9000'] },
    { name: 'boat-helm', note: 2, title: 'The police boat is steered at the helm: the same water physics as a rowing boat, its engine and its turn', steps: [
      'back()', `(()=>{ const W = G.Walk, L = G.Law, w = W.w, T = w.T, p = W.p; L.reset(w);
        let at = null; for (let r = 20; r < 900 && !at; r += 10) for (let a = 0; a < 64; a++) { const x = Math.round(40 + Math.sin(a / 64 * 6.283) * r), z = Math.round(-40 + Math.cos(a / 64 * 6.283) * r); if (T.wl - T.at(x, z) > 6) { at = [x, z]; break; } }
        p.x = at[0] + .5; p.z = at[1] + .5; T.at(p.x, p.z); p.y = T.wl - 2; p.vy = 0; TK(1); L.wanted(); L.next = 1;
        return TK(60, () => { const c = L.cars.find(c => c.boat); return c && Math.hypot(c.x - p.x, c.z - p.z) < 90 }) })()`.replace(/\n/g, ' '),
      '(()=>{ const c = G.Law.cars.find(c => c.boat); return shoot(c.x, c.y + 2, c.z, 45, c.yaw + 2.4, 14) })()', LOAD, 'wait:9000'] },
  ],
};
