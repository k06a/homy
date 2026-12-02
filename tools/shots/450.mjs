// v450: the turboprop (AIRC.prop in build/items/96_town_air.mjs), the airline network with its departures board and tickets with a
// transfer (src/game/77_plane.js, 38_air.js), and the long-haul airliners on the airways high over the clouds with their contrails
// (src/game/77_airway.js).
import { game, TOWN, LOAD } from './lib.mjs';
// AP: the airport nearest to the home. cam(u, v, h, tu, tv, th): the flying camera at (u, v) of the airport frame, h above the field, looking
// at (tu, tv, th). tk(n, stop): n steps of the world (1/30 s) or until stop(). on(u, v, yaw): the player on foot at (u, v).
// gate(): a turboprop of AP's timetable at its stand, boarding for a while yet. flying(): one of them in the air, seen from beside.
// sky(ty, side, back, up, dp, hmin): the world clock of the airways held still; the camera `side` cells off the airway of the nearest
// plane of type ty (in air of humidity hmin or more), `back` cells behind it, `up` cells over the ground, looking at it (dp: tilted up).
const LIB = `(()=>{ G.Fp.on = false; const T = G.Walk.w.T, p0 = G.Walk.p; let best = null;
  for (let rx = -3; rx <= 2; rx++) for (let rz = -3; rz <= 2; rz++) { const A = G.Air.site(T, rx, rz); if (A && (!best || Math.hypot(A.x - p0.x, A.z - p0.z) < Math.hypot(best.x - p0.x, best.z - p0.z))) best = A; }
  window.AP = best;
  window.cam = (u, v, h, tu, tv, th) => { const W = G.Walk, p = W.p; W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (!p.fly) W.act('fly');
    const [x, z] = G.Air.xz(AP, u, v), [X, Z] = G.Air.xz(AP, tu, tv); Object.assign(p, { x, z, y: AP.y + h, vy: 0 }); p.yaw = Math.atan2(X - x, Z - z); p.pitch = Math.atan2(th - h, Math.hypot(X - x, Z - z)); return 1; };
  window.tk = (n, stop) => { let i = 0; for (; i < n; i++) { G.Walk.update(1 / 30); if (stop && stop()) break; } return i; };
  window.on = (u, v, yaw) => { const W = G.Walk, p = W.p; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (p.fly) W.act('fly'); const [x, z] = G.Air.xz(AP, u, v); Object.assign(p, { x, z, y: AP.y, vy: 0, yaw, pitch: -.12 }); tk(10); return 1; };
  window.tp = on => { if (!!G.Walk.tp !== on) G.Walk.act('tp'); return 1; };
  window.props = () => G.Town.cars.filter(c => c.kind === 'plane' && c.it.id === 'plane_prop' && c.q);
  window.propR = () => { if (window.PR) return PR; const T = G.Walk.w.T; for (let r = 0; r <= 4; r++) for (let rx = -r; rx <= r; rx++) for (let rz = -r; rz <= r; rz++) { if (Math.max(Math.abs(rx), Math.abs(rz)) !== r) continue;
    const A = G.Air.site(T, rx, rz); if (A) for (let k = 0; k < 4; k++) { const R = G.Air.route(T, A, k); if (R && R.ty === 'prop') { window.AP = A; return (window.PR = R); } } } return null; };
  window.gate = () => { const R = propR(); if (!R) return 'no turboprop route'; cam(0, 200, 120, 0, 0, 0); const n = tk(30 * 1500, () => props().some(c => c.R === R && c.q.gate === AP && c.q.left > 50)); const c = props().find(c => c.R === R && c.q.gate === AP && c.q.left > 50); if (!c) return 'no turboprop at the gate';
    const U = G.Plane.stand(R, AP); cam(U + 95, 190, 38, U, 272, 6); tk(2); return AP.name + ' ' + n; };
  window.flying = () => { const R = propR(), ok = c => c.R === R && !c.q.gate && c.y - AP.y > 60 && c.v > 150; tk(30 * 1500, () => props().some(ok)); const c = props().find(ok); if (!c) return 'none in the air';
    const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); const f = () => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); Object.assign(p, { x: c.x + k * 120 + s * 40, z: c.z - s * 120 + k * 40, y: c.y + 12, vy: 0 }); p.yaw = Math.atan2(c.x - p.x, c.z - p.z); p.pitch = -.1; };
    f(); tk(1); f(); return Math.round(c.y - AP.y); };
  window.sky = (ty, side, back, up, dp, hmin) => { const A = G.Airway, W = G.Walk, p = W.p, T = W.w.T; W.night = false; G.Plane.hide(); if (W.tp) W.act('tp'); W.setZoom(0, true); if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (!p.fly) W.act('fly');
    A.held = null; const t = G.Wx.clock(); A.held = t; const x0 = p.x, z0 = p.z;
    for (let k = 0; k < 900; k++) { const a = k * 2.4, r = 400 * Math.sqrt(k), e = { x: x0 + r * Math.cos(a), z: z0 + r * Math.sin(a) };
      for (const c of A.find(T, e, t)) {
        if (c.L.ty !== ty || G.Wx.humid(c.x, c.z) < (hmin || 0)) continue;
        const L = c.L, x = c.x - L.dz * side - L.dx * back, z = c.z + L.dx * side - L.dz * back; T.q = 0; const y = Math.max(T.at(x, z), 40) + up;
        A.pk[0] = x; A.pk[1] = z; if (A.hid([x, y + 1.6, z], c.x, c.y, c.z)) continue;
        Object.assign(p, { x, z, y, vy: 0 }); p.yaw = Math.atan2(c.x - x, c.z - z); p.pitch = Math.atan2(c.y - y, Math.hypot(c.x - x, c.z - z)) + (dp || 0); tk(3);
        return [L.ty, Math.round(Math.hypot(c.x - x, c.y - y, c.z - z)), +G.Wx.humid(c.x, c.z).toFixed(2)]; } }
    return 'none'; };
  return AP ? AP.name : 'no airport'; })()`.replace(/\n/g, ' ');
const SETH = h => `(()=>{ const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < ${h} && d < 1e5) d++; W.dayT = d; L.T += ${h} - h0; L.h = ${h}; return 1 })()`;
// the departures board at the check-in desks, once the network around has been looked up
const BOARD = `(()=>{ on(30, 380, G.Air.yaw(AP, 0, -1)); tk(30 * 40); G.Plane.board(); tp(true); G.Walk.p.pitch = -.15; tk(30 * 4); return document.querySelectorAll('#fly .yr').length; })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, SETH(12), 'wait:8000'],
  shots: [
    { name: 'prop-gate', note: 1, title: 'The turboprop at its stand: the high wing, the two engines with their propellers, the T-tail, the stairs at the front door', steps: ['gate()', LOAD, 'wait:12000'] },
    { name: 'prop-flight', note: 1, title: 'A turboprop of the timetable climbing out, its propellers a blur', steps: ['flying()', 'G.Airway.held = null; 1', 'wait:10000'] },
    { name: 'tickets-board', note: 3, title: 'The departures board at the check-in desks: direct flights and flights with a transfer, boarding, gate and arrival', steps: [BOARD, 'wait:10000'] },
    { name: 'airway-contrail', note: 4, title: 'A long-haul airliner high over the clouds on its airway, its contrail across the sky', steps: [`(()=>{ G.Wx.setMode(2); tk(30); return sky('jet', 600, 1100, 380, .1, .4) })()`, LOAD, 'wait:12000'] },
    { name: 'airway-zoom', note: 5, title: 'Through the telescope: the two lines from the engines merge into one that grows and drifts with the wind', steps: [`(()=>{ G.Wx.setMode(2); const r = sky('jet', 700, 900, 120, 0, .35); G.Walk.setZoom(-1, true); return r })()`, 'wait:12000', `(()=>{ G.Wx.setMode(2); const r = sky('jet', 700, 900, 120, 0, .35); G.Walk.setZoom(-1, true); return r })()`, 'wait:1500'] },   // aimed again after the wait: the clouds drift and may have covered the plane (the weather is set to clouds, humid .4: clear air leaves no contrail, a grey rainy sky hides all above the clouds)
    { name: 'airway-sunset', note: 5, title: 'At sunset the contrails turn pink', steps: [SETH(20.8), `(()=>{ G.Wx.setMode(2); tk(30); return sky('jet', 900, 1500, 300, .02, .4) })()`, LOAD, 'wait:12000'] },
    { name: 'airway-night', note: 5, title: 'At night: the red and green lights at the wing tips, the beacon and the strobes', steps: [SETH(23.5), `(()=>{ G.Wx.setMode(1); tk(30); const r = sky('jet', 300, 100, 300, 0, 0); G.Walk.night = true; G.Walk.setZoom(-.5, true); tk(3); return r })()`, 'wait:12000'] },
  ],
};
