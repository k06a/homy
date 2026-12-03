// a fire engine on a call drives the way found along the roads, on its wheels (before: from the moment the way was found its body
// "tumbled" with that way for its record, and the game reported a height that was not a number in every frame)
import { game, TOWN, LOAD } from './lib.mjs';
// the same call as tools/pose.test.mjs part call: from the road by the house to a road 220 cells away
const CALL = `(()=>{ const W = G.Walk, p = W.p, T = G.Town, R = G.Roads, A = R.snap(W.w.T, p.x, p.z, 80); W.night = false; W.dayT = 400; let B = null;
  for (const [dx, dz] of [[220, 0], [-220, 0], [0, 220], [0, -220]]) { const q = R.snap(W.w.T, p.x + dx, p.z + dz, 80); if (q && Math.hypot(q.x - A.x, q.z - A.z) > 120) { B = q; break; } }
  const q = G.Fire.callOf({ gx: 9001, gz: 9001, fx: A.x, fz: A.z, x: B.x, z: B.z, a: 0, c0: 0, cA: 14, o: 120 }); T.dispatch(q); window.CE = T.calls.get(q.id); window.A0 = A; return !!CE; })()`.replace(/\n/g, ' ');
const WAY = 'until:(()=>{ for (let i = 0; i < 15; i++) G.Walk.update(1 / 30); return !!(CE.cl && CE.wG && CE.cl !== CE.wG) })()';
// 40 cells along its way the engine is held for the picture (its step alone), the player flies ahead of it and looks back at it
const SEE = `(()=>{ const W = G.Walk, p = W.p, c = CE; for (let i = 0; i < 30 * 40 && Math.hypot(c.x - A0.x, c.z - A0.z) < 40; i++) W.update(1 / 30); G.Town.stepCall = () => {};
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), x = c.x + fx * 62 + fz * 24, z = c.z + fz * 62 - fx * 24; if (!p.fly) W.act('fly');
  Object.assign(p, { x, z, y: c.y + 15, vy: 0, yaw: Math.atan2(c.x - x, c.z - z), pitch: -.18 }); return [Math.round(c.v), c.tpd || 0, G.Guard.errs.size]; })()`.replace(/\n/g, ' ');
export default {
  start: game(TOWN, 20261129),
  shots: [{ name: 'fire-engine-on-its-call', title: 'A fire engine on a call drives its way along the roads on its wheels', steps: [CALL, WAY, SEE, LOAD, 'wait:6000'] }],
};
