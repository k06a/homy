// Build 549: no port lies idle (src/game/38_port.js Port.tour, Port.leaves). A port in a small bay near the home of seed 70 (the nearest
// port whose home ship sails a tour shorter than the old rule allowed, found when the picture is taken, since the worlds move on with
// the generator): before, its pier stood without a ship. The ship is shown on its way out, seen from over the shore behind the root of
// its pier, the shores of its bay round it. The clock of the ships is moved to a few seconds before the moment (Ships.clock) and the
// helm sails the ship into it.
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.eye = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); p.fly = true; W.night = false; window.EYE = [x, z, y]; p.x = x; p.z = z; p.y = y; p.vy = 0; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = -Math.atan2(y - ty, Math.hypot(tx - x, tz - z)); return 1; };
window.hold = secs => { const W = G.Walk, p = W.p; for (let i = 0; i < 60 * secs; i++) { W.update(1 / 60); p.x = EYE[0]; p.z = EYE[1]; p.y = EYE[2]; p.vy = 0; } return 1; };
/* the nearest port whose tour is shorter than the 1400 cells the old rule began at */
window.goBay = () => { const W = G.Walk, T = W.w.T, p = W.p, hx = Math.floor(p.x / 1600), hz = Math.floor(p.z / 1600); const L = G.Port.around(T, hx, hz, 10).filter(P => { const V = G.Port.loop(T, P); return V && Math.hypot(V[2] - V[0], V[3] - V[1]) < 1380; }).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); if (!L.length) return 'no port with a short tour';
  const P = window.GP = L[0], V = G.Port.loop(T, P); eye(P.x, P.z, 200, P.x + P.nx, P.z + P.nz, 60); return P.name + ': a tour ' + Math.round(Math.hypot(V[2] - V[0], V[3] - V[1]) / 5) + ' m out'; };
/* the voyages of a port are facts a worker works out (Ships.spec): they come between the frames, so the wait for them is a step of its own, never a loop inside one */
window.tours = () => G.Ships.list.filter(v => v.kind === 'home' && v.ends.some(b => b.P && b.P.key === GP.key));
window.toursUp = () => { hold(.5); return tours().length >= 1; };
/* the moment of its timetable when the home ship, on its way out, is first k of the way to the far point of its tour */
window.far = k => { const S = G.Ships, V = tours()[0], a = [0, 0, 0, 0, 0, 0]; let best = null, mo = null; if (!V) return 'no tour';
  for (let t = 0; t < V.T; t++) { S.pose(V, 0, t, a); const d = Math.hypot(a[0] - GP.x, a[1] - GP.z); if (!best || d > best.d) best = { d, t }; }
  for (let i = 0; i < V.T && !mo; i++) { const t = (best.t - V.T / 2 + i + V.T) % V.T; S.pose(V, 0, t, a); const d = Math.hypot(a[0] - GP.x, a[1] - GP.z); if (d >= best.d * k && V.legs[a[4]].k === 'sail') mo = { d, t: Math.round(t), Tc: V.T, x: a[0], z: a[1], G: [V] }; }
  window.MO = mo; return mo ? V.q.id + ' of ' + V.q.L + ' m, ' + Math.round(mo.d / 5) + ' m from the root of its pier at ' + mo.t + ' s of ' + Math.round(V.T) + ' (the far point of its tour: ' + Math.round(best.d / 5) + ' m)' : 'no such moment'; };
/* the camera over the shore behind the root of the pier, looking out along it at the ship in its bay */
window.look = (back, side, up) => { const m = MO, P = GP; if (!m) return 'no tour'; const [x, z] = G.Port.xz(P, side, -back), [ex, ez] = G.Port.xz(P, 0, P.PL); eye(x, z, 60 + up, (m.x + ex) / 2, (m.z + ez) / 2, 62); return 1; };
/* the clock of the ships a few seconds before the moment: the ships that are there are seated on their plans (a step of no time), their helms sail them from there */
window.at = lead => { const S = G.Ships, m = MO; if (!m) return 'no tour'; const off = (((m.t - lead - G.Wx.clock()) % m.Tc) + m.Tc) % m.Tc; S.clock = () => G.Wx.clock() + off; for (const c of G.Town.cars) if (c.kind === 'ship') S.step(c, 0); return 1; };
/* the models of the ships bake in a worker and the ships themselves are made a moment after: wait between the steps */
window.afloat = () => { if (!window.MO) return true; hold(.1); return MO.G.every(V => G.Ships.it(V.q.id, V.q.n) && G.Town.cars.some(q => q.kind === 'ship' && q.G === V)); }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Wx.mode = 1; G.Wx.dirty = true; G.Walk.dayT = 300; return 1 })()`;   // fair weather by day, and no body of the player in a picture taken from the air
// the land round a far place: with the game running first (its columns come from the workers between the frames), then all of it
const land = ['until:(()=>{ hold(.5); return G.Walk.w._idle })()', LOAD, 'wait:10000'];
const shot = (moment, look, lead) => { const sail = [`at(${lead})`, `hold(${lead})`]; return [moment, look, `at(${lead})`, 'until:afloat()', ...sail, ...land, ...sail, ...land, ...sail, 'wait:1500']; };
export default { scenes: [
  { id: 'bay', start: [...game({ ...TOWN, site: ['town'] }, 70, true), LIB, Q, 'wait:8000', 'goBay()', 'until:toursUp()'], shots: [
    { name: 'tour-of-a-small-bay', note: 1, title: 'The ship of a port in a small bay on its way out from its pier, the shores of the bay round it: the tour of a home ship is as long as its water (before, a tour was 280 m out at least or none at all, and this pier stood without a ship)', steps: shot('far(.4)', 'look(200, 170, 200)', 4) },
  ] },
] };
