// v366: the airport at night (Flare, 57_flare.js; Air.lamps): runway edge and centreline lights, the threshold and end lights, the approach
// lights with their running flashers, the PAPI, blue taxiway lights, the tower beacon; the planes' navigation lights, beacons, strobes and landing lights.
import { game, TOWN, LOAD } from './lib.mjs';
// AP: the airport nearest to the home. cam(u, v, h, tu, tv, th): the flying camera at (u, v) of the airport frame, h above the field, looking
// at (tu, tv, th). tk(n, stop): n steps of the world (1/30 s) or until stop(). fl(): the flights of AP. on(): the player on foot at (u, v).
const LIB = `(()=>{ G.Fp.on = false; const T = G.Walk.w.T, p0 = G.Walk.p; let best = null;
  for (let rx = -3; rx <= 2; rx++) for (let rz = -3; rz <= 2; rz++) { const A = G.Air.site(T, rx, rz); if (A && (!best || Math.hypot(A.x - p0.x, A.z - p0.z) < Math.hypot(best.x - p0.x, best.z - p0.z))) best = A; }
  window.AP = best;
  window.cam = (u, v, h, tu, tv, th) => { const W = G.Walk, p = W.p; W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (!p.fly) W.act('fly');
    const [x, z] = G.Air.xz(AP, u, v), [X, Z] = G.Air.xz(AP, tu, tv); Object.assign(p, { x, z, y: AP.y + h, vy: 0 }); p.yaw = Math.atan2(X - x, Z - z); p.pitch = Math.atan2(th - h, Math.hypot(X - x, Z - z)); return 1; };
  window.tk = (n, stop) => { let i = 0; for (; i < n; i++) { G.Walk.update(1 / 30); if (stop && stop()) break; } return i; };
  window.fl = () => G.Plane.flights(G.Walk.w.T, AP);
  window.on = (u, v, yaw) => { const W = G.Walk, p = W.p; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (p.fly) W.act('fly'); const [x, z] = G.Air.xz(AP, u, v); Object.assign(p, { x, z, y: AP.y, vy: 0, yaw, pitch: -.12 }); tk(10); return 1; };
  window.tp = on => { if (!!G.Walk.tp !== on) G.Walk.act('tp'); return 1; };
  return AP ? AP.name : 'no airport'; })()`.replace(/\n/g, ' ');
// a plane of the timetable waiting at a stand of AP, boarding for at least another 50 s
const GATE = `(()=>{ tk(9000, () => fl().some(f => f.left > 50)); const f = fl().find(f => f.left > 50), R = f.R; window.UK = [-240, -80, 80, 240][R.A === AP ? R.k : (R.k + 2) % 4];
  cam(UK + 120, 335, 40, UK, 250, 5); return f.to.name + ' ' + Math.round(f.left) + ' s'; })()`.replace(/\n/g, ' ');
// the pilot's own plane by the hangar: into the captain's seat from beside its front door
const COCKPIT = `(()=>{ AP = G.Air.at(G.Walk.w.T, G.Walk.p.x, G.Walk.p.z) || AP; on(-430, 150, G.Air.yaw(AP, -1, 0)); tk(30); on(-411, 208, 0); const f = G.Drive.find(G.Walk.p); if (!f) return 'no plane';
  G.Drive.enter(f); tk(60); window.PC = G.Walk.ride.car; tp(false); G.Walk.p.pitch = -.08; tk(2); return 1; })()`.replace(/\n/g, ' ');
// full power along the runway, the nose up once fast enough, then the climb-out
const TAKEOFF = `(()=>{ const W = G.Walk, p = W.p, c = PC, [x, z] = G.Air.xz(AP, -380, 0); c.x = x; c.z = z; c.yaw = G.Air.yaw(AP, 1, 0); G.Drive.yaw0 = c.yaw; p.yaw = c.yaw; p.pitch = 0; G.Town.place(c, 0);
  W.joy = [0, -1]; for (let i = 0; i < 900 && !c.air; i++) { W.update(1 / 30); if (c.v > 118) W.keys.hold_up = 1; } W.keys.hold_up = 0; tk(80); W.joy = [0, 0];
  tp(true); p.yaw = c.yaw + 2.5; p.pitch = -.22; tk(1); return Math.round(c.y - AP.y) + ' cells up'; })()`.replace(/\n/g, ' ');
// an approach from the lower side of the runway along a 1:16 glide path (🔽 held while above it), a flare and a touchdown
const LANDING = `(()=>{ const W = G.Walk, p = W.p, c = PC, T = W.w.T, hi = s => { let m = -1e9; for (let u = 340; u <= 1000; u += 60) { const [x, z] = G.Air.xz(AP, s * u, 0); m = Math.max(m, T.nat(x, z)); } return m; }, s = hi(-1) <= hi(1) ? -1 : 1;
  const [x, z] = G.Air.xz(AP, 1000 * s, 0); Object.assign(c, { x, z, y: AP.y + 50, yaw: G.Air.yaw(AP, -s, 0), air: 1, v: 140, vy: -8, pw: .3, bank: 0, toT: 0 }); G.Drive.yaw0 = c.yaw; p.yaw = c.yaw; p.pitch = -.1; G.Town.place(c, 0); W.joy = [0, 0];
  for (let i = 0; i < 1500 && c.air; i++) { const u = -s * G.Air.uv(AP, c.x, c.z)[0]; W.keys.hold_down = u < -300 && c.y > AP.y + Math.max(0, (-250 - u) / 16) + 1 ? 1 : 0; W.update(1 / 30); }
  W.keys.hold_down = 0; tk(12); p.yaw = c.yaw + 2.3; p.pitch = -.2; tk(1); return c.air ? 'still flying' : 'landed'; })()`.replace(/\n/g, ' ');
// night everywhere: the cam/on helpers turn the day on, so the night comes after them
const N = 'G.Walk.night = true; 1';
// the camera on the approach to the upper end, on the 1:16 glide path to the aiming point (u ∓350), looking along the runway
const APPROACH = d => `(()=>{ const s = 1; cam(s * (350 + ${d}), 0, ${d} / 16 + 1 - 8, s * 300, 0, -8); return 1 })()`;   // the eye is 8 cells over the feet
export default {
  start: [...game({ ...TOWN, site: ['town'] }, +(process.env.SEED || 20261129), true), LIB, 'wait:8000'],
  shots: [
    { name: 'runway-night-approach', title: 'On the approach at night: the approach lights with the flashers running to the runway, the green threshold, the white edge and centreline lights, the PAPI on the left (red and white by the angle of the glide path)', steps: [APPROACH(190), N, 'wait:2500', "until:(()=>{const w=G.Walk.w,p=G.Walk.p,t=performance.now(); w.fogR=G.Quality.view(); do w.update(p.x,p.y,p.z,200,w.fx,w.fz); while (!w._idle&&performance.now()-t<8000); return w._idle})()", N, 'wait:12000'] },
    { name: 'runway-night-overview', title: 'The field at night from above: edge, centreline and threshold lights, the approach rows, the blue taxiway edges, the floodlit apron and the tower beacon', steps: ['cam(-700, -330, 380, 0, 100, 0)', N, LOAD, N, 'wait:14000'] },
    { name: 'plane-night-stand', title: 'A plane at its stand at night: red and green at the wing tips, white at the tail', steps: [GATE, N, LOAD, N, 'wait:12000'] },
    { name: 'plane-night-takeoff', title: 'The take-off at night: landing lights, the red beacons and the white strobes', steps: [COCKPIT, TAKEOFF.replace('tk(80)', 'tk(30)'), N, 'wait:12000'] },
  ],
};
