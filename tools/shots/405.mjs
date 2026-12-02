// v405: the work tractors of 96_work.mjs on the fields of the farming year (79_farm.js FARM_MACH): the mower on a hay meadow, the
// plough lowered on a harvested field
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, site: ['lake'], biome: 'meadow', trees: 2, flowers: 1, pets: 0, garden: 1, fence: 1, furnish: 1, town: 0 };
// the helpers every scene uses: the eye at (x, y, z) looking at (tx, ty, tz); the clock at hour h of world day D
const HELP = `(()=>{ const W = G.Walk; window.eyeAt = (x, y, z, tx, ty, tz) => { const p = W.p; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; W.eyeY = y; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); return 1; };
  window.hourAt = (D, h) => { const L = G.Life; L.T = D * 24 + h; L.h = h; W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Sky.t = null; return 1; };
  window.run = (n, f) => { for (let i = 0; i < n; i++) { W.update(1 / 30); if (f) f(); } return 1; };
  G.Quality.lock = 5; G.Wx.hold = 0; G.Wx.setMode(1); G.Fp.on = false; return 1; })()`.replace(/\n/g, ' ');
// keep the eye where it was put while the world runs
const hold = n => `(()=>{ const p = G.Walk.p, x = p.x, y = p.y, z = p.z, yw = p.yaw, pt = p.pitch; return run(${n}, () => { p.x = x; p.y = y; p.z = z; p.vy = 0; p.yaw = yw; p.pitch = pt; }); })()`;
// the machine of operation op over the nearest plot of a kind ok(k) that it works by daylight (a cycle is a whole number of days, so a
// plot worked at night always is), at the moment it is well inside the plot; the eye behind and above it
const mach = (op, ok, tag) => `(()=>{ const F = G.Farm, s = G.Walk.w.meta.spawn, ok = ${ok}; let m = null, T = 0;
  for (let r = 0; r < 30 && !m; r++) for (let gz = -r; gz <= r && !m; gz++) for (let gx = -r; gx <= r && !m; gx++) { if (Math.max(Math.abs(gx), Math.abs(gz)) !== r) continue;
    const Z = Math.floor(s.z / 112) + gz, X = Math.floor((s.x + (Z & 1) * 32) / 64) + gx, k = F.field(X, Z); if (!k || !ok(k)) continue;
    for (let d = 60; d < 60 + G.FARM.L && !m; d += .002) { const h = d * 24 % 24; if (h < 9 || h > 17) continue; const q = F.machine(X, Z, ${op}, d * 24); if (q && q.x > q.o.x0 + 6 && q.x < q.o.x0 + 54 && q.z > q.o.z0 + 20 && q.z < q.o.z0 + 90) { m = q; T = d * 24; } } }
  if (!m) return 'no ${tag} found'; hourAt(Math.floor(T / 24), T % 24); window.FM = m; const y = F.w.T.at(m.x, m.z); eyeAt(m.x - 12, y + 14, m.z - 22, m.x, y + 2, m.z + 4); return '${tag} at ' + [m.x, m.z].map(Math.round) + ', day ' + (T / 24).toFixed(2); })()`.replace(/\n/g, ' ');
const W = +(process.env.SW || 1280), H = +(process.env.SH || 800), start = [...game(P, 5), HELP, LOAD, 'wait:6000'];
const scene = (id, shots) => ({ id, w: W, h: H, dpr: 1, start, shots });
export default { scenes: [
  scene('tractors', [
    { name: 'farm-mower', title: 'A tractor with a side mower mows a hay meadow, the cut grass left in windrows behind it', steps: [mach(3, 'k => k === 6', 'mower'), LOAD, 'wait:4000', hold(90), 'wait:6000'] },
    { name: 'farm-plough', title: 'A tractor with its plough lowered turns the stubble of a harvested field', steps: [mach(1, 'k => k === 1 || k === 2 || k === 5', 'plough'), LOAD, 'wait:4000', hold(90), 'wait:6000'] },
  ]),
] };
