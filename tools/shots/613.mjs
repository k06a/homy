// Build 613: a way under the ground keeps its light and its bore at every distance (src/game/35_tunnel.js Cover; docs/ARCHITECTURE.md).
// The longest road tunnel (220 m) and the longest railway tunnel of world 20261139, by day and at one o'clock at night.
import { game, TOWN, LOAD } from './lib.mjs';
// hour(h): the clock at hour h, the sky settled at once
// way(kind, f, out): the eye on the axis of the longest tunnel of the kind ('road' | 'rail'), f of its length in (negative: on the way
// before its mouth), looking along it; out cells off the axis
const LIB = `window.hour = h => { const W = G.Walk; W.dayT = h < 21 && h >= 7 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Life.h = h; G.Sky.t = null; G.Sky.tick(0, W.dayT); return G.Render.day.toFixed(2); };
window.way = (kind, f, up) => { const W = G.Walk, p = W.p, T = W.w.T; let o = null;
  if (kind === 'rail') { for (const r of G.Rail.list(T, -6000, -6000, 6000, 6000, 1)) { if (!r.rtun) continue; for (let i = 0, a = -1; i <= r.n; i++) { if (i < r.n && r.rtun[i]) { if (a < 0) a = i; } else if (a >= 0) { if (!o || (i - a) * 16 > o.L) o = { r, t0: a * 16, L: (i - a) * 16, lane: 0 }; a = -1; } } } }
  else { const q = G.Tunnel.find(T, 0, 0, 9000).sort((a, b) => b.t.L - a.t.L)[0]; if (q) { const C = G.RD_CLS[q.r.cls]; o = { r: q.r, t0: (q.t.i0 - .5) * 16, L: q.t.L, lane: C.md ? (C.md + 1 + C.w) / 2 : 4 }; } }
  if (!o) return 'no ' + kind + ' tunnel'; const r = o.r;
  const at = t => { const i = Math.max(0, Math.min(r.n - 2, Math.floor(t / 16))), g = t / 16 - i, ux = r.px[i + 1] - r.px[i], uz = r.pz[i + 1] - r.pz[i], ul = Math.hypot(ux, uz) || 1; return [r.px[i] + ux * g + uz / ul * o.lane, r.hy[i] + (r.hy[i + 1] - r.hy[i]) * g, r.pz[i] + uz * g - ux / ul * o.lane]; };
  const t = o.t0 + o.L * f, a = at(t), b = at(t + 48), put = () => { p.x = a[0]; p.z = a[2]; p.y = a[1] + (up || 1); p.vy = 0; }; p.fly = true; put(); p.yaw = Math.atan2(b[0] - a[0], b[2] - a[2]); p.pitch = 0; for (let i = 0; i < 30; i++) { W.update(1 / 60); put(); }
  return kind + ' tunnel of ' + o.L + ' cells at ' + a.map(Math.round); }; 1`.replace(/\n/g, ' ');
const LIT = 'until:(()=>{ const w = G.Walk.w, lv = w.lv; return !!(lv && lv.tex && !lv.job && !w.ltDirty) })()';
const go = (kind, f, h, up) => [`way('${kind}', ${f}, ${up || 0})`, `hour(${h})`, LOAD, 'wait:15000', LOAD, 'wait:6000', LIT, 'wait:2000'];
export default { scenes: [
  { id: 'tunnels', start: [...game({ ...TOWN }, 20261139), LIB, 'G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); 1', LOAD, 'wait:4000'], shots: [
    { name: 'tunnel-day', note: 0, title: 'A road tunnel at noon, from a third of its length in: lit and drawn to its far end, 150 m ahead', steps: go('road', .3, 12) },
    { name: 'tunnel-night', note: 0, title: 'The same tunnel at one o\'clock at night', steps: go('road', .3, 1) },
    { name: 'tunnel-traffic', note: 1, title: 'Traffic in the tunnel at night: the cars far ahead are lit by its lamps', steps: go('road', .55, 1) },
    { name: 'tunnel-mouth-night', note: 1, title: 'The mouth of the tunnel from the road before it, at night: open and lit', steps: go('road', -.12, 1, 6) },
    { name: 'rail-tunnel-night', note: 2, title: 'A railway tunnel at night, from its middle: lit to the mouth', steps: go('rail', .4, 1, 6) },
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
