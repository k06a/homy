// Build 757: a hull is checked with its whole length along its voyage (38_seaway.js Seaway.struck). (Before: a 64 m paddle steamer kept its
// middle in a clear lane and swung its bow under the low railway bridge beside the turn.)
import { TOWN, LOAD, game } from './lib.mjs';
const X = 54010, Z = -377986;   // the deck of the railway beside the turn, seed 126; the port is of the cell (34, -237)
// the camera by the bridge, up cells over the water, held there by day
const cam = (dx, dz, up) => `(()=>{ const W = G.Walk, p = W.p; W.night = false; W.dayT = 420; G.Wx.hold = 0; G.Fp.on = false; if (!p.fly) W.act('fly'); clearInterval(window.CI);
  const x = ${X + dx}, z = ${Z + dz}, y = 60 + ${up}, ex = ${X} - 40 - x, ez = ${Z} - 40 - z, set = () => Object.assign(p, { x, z, y, vy: 0, yaw: Math.atan2(ex, ez), pitch: Math.atan2(70 - y, Math.hypot(ex, ez)) }); set(); window.CI = setInterval(set, 5); return 1; })()`;
// the clock of the world held at the moment when the ship of the port's second voyage is nearest to that deck
const hold = `(()=>{ const T = G.Walk.w.T, S = G.Ships, V = S.all(T, G.Port.site(T, 34, -237)), g = V.find(q => q.id.endsWith(':1')); G.Seaway.sails(T, g); const o = [0, 0, 0, 0, 0, 0], L = g.q.L * 2.5; let b = 1e9, bt = 0;
  for (let t = 0; t < g.T; t += .25) { S.pose(g, 0, t - g.ph, o); const s = Math.sin(o[2]), c = Math.cos(o[2]), k = Math.max(-L, Math.min(L, (${X} - o[0]) * s + (${Z} - o[1]) * c)), d = Math.hypot(${X} - o[0] - s * k, ${Z} - o[1] - c * k); if (d < b) { b = d; bt = t; } }
  const C = bt - g.ph + 4 * g.T; G.Wx.clock = () => C; return [g.id, g.q.id, g.sail, 'nearest', b.toFixed(1), 'at', bt].join(' '); })()`;
export default { scenes: [
  { id: 'bow', dpr: 2, start: game({ ...TOWN, site: ['sea'] }, 126), shots: [{ name: 'ship-clear-of-bridge', note: 1, title: '🚢 The ship of a small bay turns clear of the railway bridge', steps: [cam(150, 190, 90), 'wait:4000', LOAD, hold, 'wait:8000', LOAD, 'wait:6000'] }] },
] };
