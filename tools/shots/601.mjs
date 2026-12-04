// Build 601: the water carries the ship that sails it (src/game/38_port.js KEEL_GW, Port.keel; src/game/77_ship.js Ships.sound, Ships.fit).
// A shallow bay (seed 70): the voyages of its port are sailed by ships of little draught, the catamaran ferry that drew twice the water
// of the bay is gone. The port and its ship are found on the page when the picture is taken: the worlds move on with the generator.
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.eye = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); p.fly = true; W.night = false; window.EYE = [x, z, y]; p.x = x; p.z = z; p.y = y; p.vy = 0; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = -Math.atan2(y - ty, Math.hypot(tx - x, tz - z)); return 1; };
window.hold = (secs, dt) => { const W = G.Walk, p = W.p, n = Math.ceil(secs / (dt || 1 / 60)); for (let i = 0; i < n; i++) { W.update(dt || 1 / 60); p.x = EYE[0]; p.z = EYE[1]; p.y = EYE[2]; p.vy = 0; } return 1; };
/* the port round the home whose voyages are all sailed by ships that draw the least water: the shallow bay */
window.bay = () => { const W = G.Walk, T = W.w.T, hx = Math.floor(W.p.x / 1600), hz = Math.floor(W.p.z / 1600); let best = null;
  for (const P of G.Port.around(T, hx, hz, 4)) { const vs = G.Ships.spec(T, P.gx, P.gz).vs; if (!vs.length) continue; const d = Math.max(...vs.map(v => G.SHIP.look(v.ship.id, v.ship.n).T)); if (!best || d < best.d) best = { P, d, vs }; }
  if (!best) return 'no port with a voyage'; const P = window.PT = best.P, [x, z] = G.Port.xz(P, 0, P.PL / 2); window.PX = [x, z]; eye(x, z, 200, x + 1, z + 1, 0); hold(2);
  return P.name + ': ' + best.vs.map(v => v.ship.id + ' (needs ' + G.Port.keel(G.SHIP.look(v.ship.id, v.ship.n)) + ' cells of water)').join(', '); };
/* beside the ship of the port that is nearest its pier, else beside the pier */
window.ship = (side, up) => { const c = G.Town.cars.filter(q => q.kind === 'ship').sort((a, b) => Math.hypot(a.x - PX[0], a.z - PX[1]) - Math.hypot(b.x - PX[0], b.z - PX[1]))[0], t = c ? [c.x, c.z] : PX, y = c ? c.yaw : 0;
  eye(t[0] + Math.cos(y) * side - Math.sin(y) * side * .5, t[1] - Math.sin(y) * side - Math.cos(y) * side * .5, G.WL0 + up, t[0], t[1], G.WL0 + 6); hold(1); return c ? c.G.q.id + ' ' + Math.round(Math.hypot(c.x - PX[0], c.z - PX[1])) + ' cells from the pier' : 'no ship in sight'; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Wx.mode = 1; G.Wx.dirty = true; G.Walk.dayT = 300; return 1 })()`;
const land = ['until:(()=>{ hold(.5); return G.Walk.w._idle })()', LOAD, 'wait:10000'];
export default { scenes: [
  { id: 'keel', start: [...game({ ...TOWN, site: ['town'] }, 70, true), LIB, Q, 'wait:8000', 'bay()', ...land], shots: [
    { name: 'shallow-bay-ship', note: 2, title: 'The port of a shallow bay: its voyages are sailed by ships of little draught, which the water of the bay carries all along their way', steps: ['hold(20)', 'ship(150, 60)', ...land, 'ship(150, 60)', 'wait:1500'] },
  ] },
] };
