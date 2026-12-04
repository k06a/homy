// v613: no two aircraft share ground (src/game/38_airslot.js Air.slot, 38_air.js Air.way and AIR_APART_GW): the timetable of an
// airport is made as one, the field has one runway in use, and in new worlds the runway lies clear of the taxiway by the wings.
import { game, TOWN, LOAD } from './lib.mjs';
// AP: the airport with the most routes near the home. at(S): the clock of the planes held at second S of the timetable (the planes
// of AP are made and seated there). moment(want): the second of the common period at which `want` of the moving aircraft of AP is
// best (it gets the list of those under way on its ground: { u, v, rw (the runway is its own), q }), or -1.
// cam(u, v, h, tu, tv, th): the flying camera in the frame of AP.
const LIB = `(()=>{ G.Fp.on = false; const T = G.Walk.w.T, p0 = G.Walk.p; let best = null, bn = 0;
  for (let rx = -3; rx <= 2; rx++) for (let rz = -3; rz <= 2; rz++) { const A = G.Air.site(T, rx, rz); if (!A) continue; let n = 0; for (let k = 0; k < 4; k++) if (G.Air.route(T, A, k)) n++; if (n > bn) { bn = n; best = A; } }
  window.AP = best; if (!best) return 'no airport'; window.RT = []; for (let k = 0; k < 4; k++) { const R = G.Air.route(T, AP, k); if (R) RT.push(R); }
  window.cam = (u, v, h, tu, tv, th) => { const W = G.Walk, p = W.p; W.night = false; W.dayT = 300; G.Wx.mode = 1; G.Wx.dirty = true; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (!p.fly) W.act('fly');
    const [x, z] = G.Air.xz(AP, u, v), [X, Z] = G.Air.xz(AP, tu, tv); Object.assign(p, { x, z, y: AP.y + h, vy: 0 }); p.yaw = Math.atan2(X - x, Z - z); p.pitch = Math.atan2(th - h, Math.hypot(X - x, Z - z)); return 1; };
  window.tk = (n, stop) => { let i = 0; for (; i < n; i++) { G.Walk.update(1 / 30); if (stop && stop()) break; } return i; };
  window.under = S => { const L = [], o = []; for (const R of RT) for (let i = 0; i < 2; i++) { const q = G.Air.when(R, i, S); if (q.gate) continue; const k = Math.min(q.p.n - 1, Math.round(q.t / .25)), X = q.t < q.p.tOff + 8 ? q.p.A : q.t > q.p.tTd - 8 ? q.p.B : null; if (X !== AP) continue;
    G.Air.pose(q.p, q.t, o); const uv = G.Air.uv(AP, o[0], o[2]); L.push({ u: uv[0], v: uv[1], rw: Math.abs(uv[1] - AP.rv) < 30, sp: o[6], q }); } return L; };
  window.moment = want => { let bs = -1, bv = 0; for (let S = 0; S < 1800; S += .5) { const v = want(under(S)); if (v > bv) { bv = v; bs = S; } } return bs; };
  window.at = S => { const W0 = G.Wx.clock(); window.PT = S; G.Plane.clock = () => PT; G.Plane.scanT = 0; cam(0, 200, 160, 0, 100, 0); tk(40); return 1; };
  return AP.name + ' ' + bn + ' routes, rv ' + AP.rv; })()`.replace(/\n/g, ' ');
// the fullest moment of the field: the most aircraft under way on its ground at once, seen from over the terminal
const BUSY = `(()=>{ const S = moment(L => L.length >= 2 ? L.length + (L.some(a => a.rw) && L.some(a => !a.rw) ? .5 : 0) : 0); if (S < 0) return 'never two under way'; at(S); cam(0, 500, 270, 0, 150, 0); tk(3); return 'S ' + S + ', under way ' + under(S).length; })()`;
// one on the runway beside one on the taxiway: the wing tips clear
const ABEAM = `(()=>{ const S = moment(L => { let b = 0; for (const a of L) for (const c of L) if (a.rw && Math.abs(a.v - AP.rv) < 3 && Math.abs(c.v - AP.tw) < 3) b = Math.max(b, 200 - Math.abs(a.u - c.u)); return b; }); if (S < 0) return 'never abeam';
  at(S); const L = under(S), a = L.find(a => a.rw), c = L.find(c => Math.abs(c.v - AP.tw) < 3), m = (a.u + c.u) / 2, w = G.Air.way(G.Walk.w.T, AP); cam(m - w * 200, (AP.rv + AP.tw) / 2, 48, m, (AP.rv + AP.tw) / 2, 8); tk(3); return 'S ' + S + ' du ' + Math.round(a.u - c.u); })()`;
// two on the taxiway, one behind the other, the same way
const ROW = `(()=>{ const S = moment(L => { let b = 0; for (const a of L) for (const c of L) if (a !== c && Math.abs(a.v - AP.tw) < 3 && Math.abs(c.v - AP.tw) < 3) b = Math.max(b, 500 - Math.abs(a.u - c.u)); return b; }); if (S < 0) return 'never two on the taxiway';
  at(S); const L = under(S).filter(a => Math.abs(a.v - AP.tw) < 3), m = (L[0].u + L[1].u) / 2; cam(m, AP.tw + 210, 110, m, AP.tw, 0); tk(3); return 'S ' + S + ' apart ' + Math.round(Math.abs(L[0].u - L[1].u)); })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261139, true), LIB, 'wait:8000'],
  shots: [
    { name: 'field-busy', note: 1, title: 'The fullest moment of an airport: several aircraft under way at once, on the runway, on the taxiway and at the stands, and no two share ground', steps: [BUSY, LOAD, 'wait:12000'] },
    { name: 'runway-taxiway', note: 3, title: 'One aircraft on the runway beside one on the taxiway: in new worlds the two lie 30 m apart and the wing tips clear', steps: [ABEAM, LOAD, 'wait:12000'] },
    { name: 'taxi-row', note: 2, title: 'One runway in use: two aircraft on the taxiway go the same way, one behind the other', steps: [ROW, LOAD, 'wait:12000'] },
  ],
};
