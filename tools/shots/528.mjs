// Build 528: two hulls never take the same water at the same time (src/game/77_ship.js Ships.slot / Ships.apart, src/game/38_port.js
// Port.moor). A harbour with a line and a ship of its own (seed 70: the nearest port of a line, found when the pictures are taken, since
// the worlds move on with the generator), seen from the air at two moments of its timetable, found on the page from the voyages
// themselves: the ship of the line swinging round in its turning basin while the other lies at its berth (the picture that showed the
// fault: the turning hull lay across the bow of the ship at the berth), and the moment the two come nearest to each other while both
// are under way. The clock of the ships is moved to a few seconds before the moment (Ships.clock) and the helms sail them into it.
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.eye = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); p.fly = true; W.night = false; window.EYE = [x, z, y]; p.x = x; p.z = z; p.y = y; p.vy = 0; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = -Math.atan2(y - ty, Math.hypot(tx - x, tz - z)); return 1; };
window.hold = secs => { const W = G.Walk, p = W.p; for (let i = 0; i < 60 * secs; i++) { W.update(1 / 60); p.x = EYE[0]; p.z = EYE[1]; p.y = EYE[2]; p.vy = 0; } return 1; };
window.goLine = () => { const W = G.Walk, T = W.w.T, p = W.p, hx = Math.floor(p.x / 1600), hz = Math.floor(p.z / 1600); const L = G.Port.around(T, hx, hz, 10).filter(P => G.Port.line(T, P)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); if (!L.length) return 'no line';
  const P = window.GP = L[0]; eye(P.x, P.z, 200, P.x + P.nx, P.z + P.nz, 60); return P.name; };
/* the voyages of a harbour are facts a worker works out (Ships.spec): they come between the frames, so the wait for them is a step of its own, never a loop inside one */
window.harbour = () => G.Ships.list.filter(v => v.ends.some(b => b.P && b.P.key === GP.key));
window.harbourUp = () => { hold(.5); return harbour().length >= 2; };
/* a moment of the common period of the harbour: two ships of two of its voyages, the one on a leg of A and the other on a leg of B, both by this port, as near to each other as they ever come; of the seconds they are that near, the middle one of the first run */
window.moment = (A, B) => { const S = G.Ships, V = harbour(), Tc = Math.max(0, ...V.map(v => v.T)), a = [0, 0, 0, 0, 0, 0], b = [0, 0, 0, 0, 0, 0]; let best = null;
  for (let i = 0; i < V.length; i++) for (let j = 0; j < V.length; j++) { if (i === j) continue; for (let m = 0; m < V[i].n; m++) for (let n = 0; n < V[j].n; n++) for (let t = 0; t < Tc; t++) {
    S.pose(V[i], m, t, a); if (!A.includes(V[i].legs[a[4]].k) || Math.hypot(a[0] - GP.x, a[1] - GP.z) > 3000) continue; S.pose(V[j], n, t, b); if (!B.includes(V[j].legs[b[4]].k) || Math.hypot(b[0] - GP.x, b[1] - GP.z) > 3000) continue;
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (best && Math.abs(d - best.d) < .5 && best.k === i + ' ' + j + ' ' + m + ' ' + n && t === best.t1 + 1) { best.t1 = t; continue; }
    if (!best || d < best.d - .5) best = { d, t0: t, t1: t, k: i + ' ' + j + ' ' + m + ' ' + n, Tc, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, G: [V[i], V[j]] }; } }
  window.MO = best; if (!best) return 'no pair among ' + V.length + ' voyages'; best.t = Math.round((best.t0 + best.t1) / 2); return best.G.map(v => v.kind + ' ' + v.q.id + ' of ' + v.q.L + ' m').join(' and ') + ', ' + Math.round(best.d / 5) + ' m between their middles at ' + best.t + ' s of ' + Math.round(Tc); };
/* the camera out at sea beyond the two, looking back at them and the pier */
window.look = (out, side, up) => { const m = MO, P = GP; if (!m) return 'no pair'; const [u, v] = G.Port.uv(P, m.x, m.z), [x, z] = G.Port.xz(P, u + side, v + out); eye(x, z, 60 + up, m.x, m.z, 62); return 1; };
/* the clock of the ships a few seconds before the moment: the ships that are there are seated on their plans (a step of no time), their helms sail them from there */
window.at = lead => { const S = G.Ships, m = MO; if (!m) return 'no pair'; const off = (((m.t - lead - G.Wx.clock()) % m.Tc) + m.Tc) % m.Tc; S.clock = () => G.Wx.clock() + off; for (const c of G.Town.cars) if (c.kind === 'ship') S.step(c, 0); return 1; };
/* the models of the ships bake in a worker and the ships themselves are made a moment after: wait between the steps */
window.afloat = () => { if (!window.MO) return true; hold(.1); return MO.G.every(V => G.Ships.it(V.q.id, V.q.n) && G.Town.cars.some(q => q.kind === 'ship' && q.G === V)); }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Wx.mode = 1; G.Wx.dirty = true; G.Walk.dayT = 300; return 1 })()`;   // fair weather by day, and no body of the player in a picture taken from the air
// the land round a far place: with the game running first (its columns come from the workers between the frames), then all of it
const land = ['until:(()=>{ hold(.5); return G.Walk.w._idle })()', LOAD, 'wait:10000'];
// a picture of the harbour at a moment of its timetable: the moment is found, the camera put, the ships waited for; then, three times
// over (the land of the place comes in between), the clock is put a few seconds before the moment and the helms sail the ships into it
const shot = (moment, look, lead) => { const sail = [`at(${lead})`, `hold(${lead})`]; return [moment, look, `at(${lead})`, 'until:afloat()', ...sail, ...land, ...sail, ...land, ...sail, 'wait:1500']; };
export default { scenes: [
  { id: 'harbour', start: [...game({ ...TOWN, site: ['town'] }, 70, true), LIB, Q, 'wait:8000', 'goLine()', 'until:harbourUp()'], shots: [
    { name: 'basin-clear-of-berth', note: 2, title: 'The ship of the line swings round in its turning basin off the end of the pier while the ship of the port lies at its berth: the water of a berth belongs to the ship that lies there, and no basin and no lane is laid over it', steps: shot('moment(["turn"], ["dock"])', 'look(640, 120, 380)', 4) },
    { name: 'two-ships-one-harbour', note: 1, title: 'The moment of the timetable when two ships of one harbour come nearest to each other while both are under way: the timetables of a harbour are made as one, so each has its water to itself', steps: shot('moment(["sail", "turn", "run", "side"], ["sail", "turn", "run", "side"])', 'look(640, 120, 380)', 4) },
  ] },
] };
