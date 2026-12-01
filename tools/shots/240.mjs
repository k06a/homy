// v240: the police and the fire brigade drive along the roads: the shortest way over the road network (the navigator's search), through the
// towns along their streets, on the right side of the road
import { game, TOWN, LOAD } from './lib.mjs';
// TK(s, cond): s seconds of the world (until cond). shoot(tx, ty, tz, d, ang, up): the police stand still (Law.hold) and a free camera looks at
// (tx, ty, tz) from d cells away, up cells higher. back(): the player returns and the world goes on. still(on): the fire engines stop in time
const LIB = `window.TK = (s, cond) => { const W = G.Walk; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); if (cond && cond()) break; } return G.Law.st; };
window.shoot = (tx, ty, tz, d, ang, up) => { const W = G.Walk, p = W.p, L = G.Law; L.hold = 1; if (W.tp) W.act('tp');
  if (!window.P0) window.P0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw };
  const x = tx + Math.sin(ang) * d, z = tz + Math.cos(ang) * d, y = ty + up; p.fly = true; Object.assign(p, { x, y, z, vy: 0, yaw: Math.atan2(tx - x, tz - z), pitch: Math.atan2(ty - y, d) }); return 1; };
window.back = () => { const W = G.Walk, p = W.p; if (window.P0) { p.fly = false; Object.assign(p, P0, { vy: 0 }); window.P0 = null; } G.Law.hold = 0; return 1; };
window.still = on => { const T = G.Town; if (!T._sc) T._sc = T.stepCall; T.stepCall = on ? (c, dt, p) => T._sc.call(T, c, 0, p) : T._sc; return 1; };
window.eng = () => [...G.Town.calls.values()][0];
window.onRoad = c => { const p = G.Walk.p, d = Math.hypot(c.x - p.x, c.z - p.z), B = G.Roads.snap(G.Walk.w.T, c.x, c.z, 40); return c.v > 0 && d > 70 && d < 220 && B && B.d < 9 && G.Town.loaded(c.x, c.z); }; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, day, 'wait:4000'],
  shots: [
    { name: 'fire-road', title: 'The fire engine races from the station of the nearest town; where there is no road it drives across the country around houses, trees and deep water', steps: [
      '(()=>{ const w = G.Walk.w, T = w.T, t = T.smalls(-400, 40, 400, 600, []).filter(t => !G.Law.own(t.x, t.z)).sort((a, b) => Math.hypot(a.x - 50, a.z - 100) - Math.hypot(b.x - 50, b.z - 100))[0]; G.Fire.tap({ x: t.x, y: Math.floor(T.at(t.x, t.z)), z: t.z }); const f = G.Fire.list[G.Fire.list.length - 1]; G.Law.reset(w); G.Fire.call("fire", { f }); TK(40, () => { const c = eng(); return c && c.rl; }); const c = eng(); if (!c) return 0; c.ct = c.cA - Math.min(c.rl.L * .8, 160) / c.rV; G.Town.stepCall(c, 0, G.Walk.p); return 1 })()',
      'still(1)', '(()=>{ const c = eng(); return shoot(c.x, c.y + 2, c.z, 46, -2.3, 16) })()', 'wait:12000'] },
    { name: 'police-road', title: 'A patrol car set out from the police station of the nearest town and takes the shortest way along the roads, like the navigator', steps: [
      'still(0)', 'back()', '(()=>{ G.Law.reset(G.Walk.w); G.Law.call({ k: "vandal" }, null); return TK(90, () => { const c = G.Law.cars[0]; return c && !c.hid && c.lg.k === "come" && onRoad(c); }) })()',
      '(()=>{ const c = G.Law.cars[0]; return shoot(c.x, c.y + 2, c.z, 44, -2.2, 16) })()', 'wait:12000'] },
    { name: 'police-station', title: 'Under arrest: the ride to the station goes along the roads too, and in town along its streets', steps: [
      'back()', 'TK(300, () => G.Law.st === 3)', 'TK(90, () => { const c = G.Law.car, L = c && c.lg; return L && L.k === "go" && L.l && L.s > L.l.L - 260; })',
      '(()=>{ const W = G.Walk, c = G.Law.car; G.Law.fade = null; G.Law.hold = 1; W.setZoom(1); W.p.yaw = c.yaw + .5; W.p.pitch = -.32; return 1 })()', LOAD, 'wait:15000'] },
  ],
};
