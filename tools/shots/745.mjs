// Build 745: a fire engine called where it stands in the middle of a street eases into its lane and drives off (tools/slant.test.mjs,
// tools/pose.test.mjs part call). The street before the home, an engine sent from there to another road; the picture is taken 2.5 s after
// it sets out, from over the place it stood at.
import { game, TOWN } from './lib.mjs';
const CALL = `(()=>{ const W = G.Walk, p = W.p, T = G.Town, R = G.Roads, A = R.snap(W.w.T, p.x, p.z, 80); G.Fp.on = false; W.night = false; W.dayT = 400; G.Bake.soft = make => make(); let B = null;
  for (const [dx, dz] of [[220, 0], [-220, 0], [0, 220], [0, -220], [160, 160], [-160, -160], [160, -160], [-160, 160], [320, 0], [-320, 0], [0, 320], [0, -320]]) { const q = R.snap(W.w.T, p.x + dx, p.z + dz, 80); if (q && Math.hypot(q.x - A.x, q.z - A.z) > 120) { B = q; break; } }
  const q = G.Fire.callOf({ gx: 9001, gz: 9001, fx: A.x, fz: A.z, x: B.x, z: B.z, a: 0, c0: 0, cA: 14, o: 120 }); T.dispatch(q); const c = window.CE = T.calls.get(q.id), gy = c.y; window.A0 = A;
  window.here = () => { p.fly = true; p.x = A.x - 40; p.z = A.z + 40; p.y = gy + 62; p.vy = 0; p.yaw = Math.atan2(40, -40); p.pitch = -.8; }; const up = W.update; W.update = function () { here(); const r = up.apply(this, arguments); here(); return r; }; return 1 })()`.replace(/\n\s*/g, ' ');
const GO = `(()=>{ const c = window.CE; for (let i = 0; i < 372; i++) G.Walk.update(1 / 30); console.log('engine', Math.round(Math.hypot(c.x - A0.x, c.z - A0.z)), 'cells on, v', (c.v || 0).toFixed(1)); return 1 })()`;   // (it sets out 10 s after the call)
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), CALL, 'wait:15000', 'until:!!(CE.cl && CE.wG && CE.cl !== CE.wG)'],
  shots: [{ name: 'engine-eases-into-its-lane', note: 1, title: '🚒 A fire engine eases into its lane from where it stands', steps: [GO, 'wait:12000'] }],
};
