// v295: the road goes onto every bridge without a gap (no strip of grass, bushes or fences across it at the bridge end)
import { game, TOWN, LOAD } from './lib.mjs';
// entry(k): the k-th nearest end of a bridge in a town (or beside one), the camera above the road before it, looking along it onto the deck
const ENTRY = `window.entry = (k, town) => { const W = G.Walk, T = W.w.T, p = W.p, out = [];
  for (const o of G.Span.find(T, 0, 0, 3000)) { const r = o.r, sp = o.sp; if (r.cls < 2 || r.cls > 4 || r.ramp || (sp.i1 - sp.i0) < 3) continue;
    for (const [e, sg] of [[sp.i0, -1], [sp.i1, 1]]) { const b = e + sg * 4; if (b < 0 || b > r.n - 1 || r.br[b]) continue; if (town && !G.Settle.at(T, r.px[e], r.pz[e])) continue; out.push({ r, e, sg, o, d: Math.hypot(r.px[e], r.pz[e]) }); } }
  out.sort((a, b) => a.d - b.d); const q = out[k || 0]; if (!q) return 'none of ' + out.length; const r = q.r, P = f => { f = Math.max(0, Math.min(r.n - 1.001, f)); const i = Math.floor(f), t = f - i; return [r.px[i] + (r.px[i + 1] - r.px[i]) * t, r.pz[i] + (r.pz[i + 1] - r.pz[i]) * t, r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t]; };
  const [cx, cz, cy] = P(q.e + q.sg * 3.2), [tx, tz, ty] = P(q.e - q.sg * 1.5); W.night = false; p.fly = true; const put = () => { p.x = cx; p.z = cz; p.y = cy + 14; p.vy = 0; }; put();
  const dx = tx - cx, dz = tz - cz; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - cy - 22, Math.hypot(dx, dz)); for (let i = 0; i < 30; i++) { W.update(1 / 60); put(); }
  return q.o.name + ' at ' + [r.px[q.e], r.pz[q.e]].map(Math.round) + (G.Settle.at(T, r.px[q.e], r.pz[q.e]) ? ' in a town' : ''); }; 1`.replace(/\n/g, ' ');
const START = (P, seed) => [...game(P, seed), ENTRY, 'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); 1', LOAD, 'wait:6000'];
const go = js => [js, LOAD, 'wait:15000', LOAD, 'wait:5000'];
export default {
  scenes: [
    { id: 'town', start: START({ ...TOWN, town: 3 }, 20261129), shots: [
      { name: 'bridge-entry-town', title: 'A town street onto a bridge: the asphalt runs on, nothing across it', steps: go('entry(0, 1)') },
      { name: 'bridge-entry-town-2', title: 'Another bridge end in a town', steps: go('entry(1, 1)') },
    ] },
    { id: 'river', start: START({ ...TOWN, site: ['river', 'mount'], town: 3 }, 20261139), shots: [
      { name: 'bridge-entry-road', title: 'A country road onto a bridge', steps: go('entry(0, 0)') },
    ] },
  ],
};
