// v331: the airliner at its real size (30 m long, 28 m span: a big model drawn in chunks, 59_dsl.js) and the airports re-laid for it.
// The passenger: the check-in desk, the hall, the stairs, the walk along the aisle to the seat, the take-off. The pilot: the cockpit, the take-off, a landing.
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
  cam(UK + 110, 200, 34, UK + 8, 286, 6); return f.to.name + ' ' + Math.round(f.left) + ' s'; })()`.replace(/\n/g, ' ');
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
export default {
  start: [...game({ ...TOWN, site: ['town'] }, +(process.env.SEED || 20261129), true), LIB, 'wait:8000'],
  shots: [
    { name: 'airport-overview', title: 'The airport re-laid for the 30 m airliner: a 168 m runway, the taxiway, four stands 32 m apart, the terminal, the tower and the hangar', steps: ['cam(-520, -260, 420, 20, 220, 0)', LOAD, 'wait:15000'] },
    { name: 'airport-gate', title: 'The airliner at its real size at a stand: 30 m long, 28 m across the wings, the stairs at the front door', steps: [GATE, LOAD, 'wait:12000'] },
    { name: 'airport-desk', title: 'In the terminal at the check-in desks: the ✈️ Board button', steps: ['on(30, 383, G.Air.yaw(AP, 0, -1))', 'tp(true)', 'tk(10)', 'wait:10000'] },
    { name: 'airport-hall', title: 'Boarding: the player is led through the hall to the gate door', steps: ['(()=>{ for (let k = 0; k < 80 && !G.Plane.go; k++) { G.Plane.board(); if (!G.Plane.go) tk(150); } tk(400, () => !G.Plane.go || G.Plane.go.i >= 3); return !!G.Plane.go })()', 'wait:10000'] },
    { name: 'airport-stairs', title: 'Across the apron and up the stairs to the front door', steps: ['(()=>{ tk(1500, () => !G.Plane.go || G.Plane.go.i >= 8); return 1 })()', 'wait:10000'] },
    { name: 'airport-cabin', title: 'Inside: 82 seats, two and two by an aisle as wide as a person, the passenger walks along it to the seat', steps: ['(()=>{ tk(400, () => !G.Plane.go || G.Plane.go.i >= 10); tp(false); const c = G.Walk.ride ? G.Walk.ride.car : G.Plane.go && G.Plane.go.c; if (c) G.Walk.p.yaw = c.yaw + Math.PI; G.Walk.p.pitch = -.05; tk(1); return 1 })()', 'wait:10000'] },
    { name: 'airport-takeoff', title: 'The flight: pushback, taxi, the take-off roll and the climb-out, the player in a window seat', steps: ['(()=>{ tk(1500, () => !G.Plane.go); tk(6000, () => G.Plane.fl && G.Plane.fl.st === "roll"); tk(200); const c = G.Walk.ride.car; tp(true); G.Walk.p.yaw = c.yaw + 2.4; G.Walk.p.pitch = -.15; tk(1); return 1 })()', 'wait:12000'] },
    { name: 'airport-arrival', title: 'Landed in another town: out of the plane and through its terminal to the town side', steps: ['(()=>{ tk(9000, () => !G.Plane.fl && !G.Plane.go); const p = G.Walk.p, A = G.Air.at(G.Walk.w.T, p.x, p.z); tp(true); if (A) p.yaw = G.Air.yaw(A, 0, 1); p.pitch = -.1; tk(1); return A ? A.name : "?" })()', LOAD, 'wait:12000'] },
    { name: 'pilot-cockpit', title: 'The pilot: one\'s own plane by the hangar, the view from the captain\'s seat', steps: [COCKPIT, 'wait:10000'] },
    { name: 'pilot-takeoff', title: 'Full power down the runway, 🔼 at speed, and the plane climbs out and turns where the pilot looks', steps: [TAKEOFF, 'wait:12000'] },
    { name: 'pilot-landing', title: 'A gentle approach and a soft landing on the runway', steps: [LANDING, 'wait:12000'] },
  ],
};
