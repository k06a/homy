// Build 755: a train fits under every bridge and through every tunnel of its track (35_track.js RL_FIT_GW). (Before: its roof ran through the
// slab of the bridge and through the crown of the tunnel, and in a curve its corner through the wall.)
import { TOWN, LOAD, game } from './lib.mjs';
// the clock of the world set to the moment when the head of a train passes point s (cells along) of the track nearest to x, z, and held there
const hold = (x, z, on) => `(()=>{ const T = G.Walk.w.T, RL = G.Rail; T.q = 0; let b = null; for (const r of RL.list(T, ${x} - 1500, ${z} - 1500, ${x} + 1500, ${z} + 1500, 1)) if (!r.ln) for (let i = 0; i < r.n - 1; i++) { const d = Math.hypot(r.px[i] - ${x}, r.pz[i] - ${z}); if (!b || d < b.d) b = { r, i, d }; }
  const r = b.r, s = b.i * 16 + ${on}, S = RL.when(r, s) - RL.tt(r).ph; window._r = b; G.Wx.clock = () => S; return r.key + ' ' + b.i + ' clock ' + S.toFixed(1); })()`;
// the camera u cells along the track from that point, a cells aside, up cells over the bed there, looking at the point lu cells along, ly over the bed
const cam = (u, a, up, lu, ly) => `(()=>{ const r = window._r.r, at = t => { const f = window._r.i + t / 16, i = Math.floor(f), k = f - i; return [r.px[i] + (r.px[i + 1] - r.px[i]) * k, r.hy[i] + (r.hy[i + 1] - r.hy[i]) * k, r.pz[i] + (r.pz[i + 1] - r.pz[i]) * k, r.px[i + 1] - r.px[i], r.pz[i + 1] - r.pz[i]]; };
  const c = at(${u}), l = at(${lu}), n = Math.hypot(c[3], c[4]) || 1, W = G.Walk, p = W.p; W.night = false; W.dayT = 420; G.Wx.hold = 0; G.Fp.on = false; if (!p.fly) W.act('fly'); clearInterval(window.CI);
  const x = c[0] - c[4] / n * ${a}, z = c[2] + c[3] / n * ${a}, y = c[1] + ${up}, dx = l[0] - x, dz = l[2] - z, set = () => Object.assign(p, { x, z, y, vy: 0, yaw: Math.atan2(dx, dz), pitch: Math.atan2(l[1] + ${ly} - y - 8, Math.hypot(dx, dz)) }); set(); window.CI = setInterval(set, 5); return [x, y, z].map(Math.round).join(); })()`;
const P = { ...TOWN, site: ['river'] };
const place = (x, z, on, ...c) => [hold(x, z, on), cam(...c), 'wait:4000', LOAD, 'wait:8000', LOAD, 'wait:6000'];
export default { scenes: [
  { id: 'under', dpr: 2, start: game(P, 99), shots: [{ name: 'train-under-bridge', note: 1, title: '🚆 A train passes under a bridge with air over its roof', steps: place(4075, 2, 60, 130, -24, 21, 0, 22) }] },
] };
