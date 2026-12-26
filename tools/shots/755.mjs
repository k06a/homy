// v755: the world has no religion (docs/ARCHITECTURE.md): the landmarks of villages and towns are houses of the people themselves, a town
// has a neighbours' house, a moon gate stands in the sakura lands, twelve things of the catalog gave their place to others.
import { game, view, TOWN, LOAD } from './lib.mjs';
// LMK(x, z): the landmark of the settlement at x, z, from its front (the way its door looks), past the trees: of the places before it the
// one that sees the most of it; put the camera there. PUT holds the camera while the land loads.
const LIB = `window.PUT = (x, z, y, yaw, pitch) => { const p = G.Walk.p; clearInterval(window.CI); const set = () => { p.fly = true; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); }; set(); window.CI = setInterval(set, 5); return 1; };
window.LMK = (X, Z) => { const w = G.Walk.w; let s = null; for (let gz = -10; gz <= 10; gz++) for (let gx = -10; gx <= 10; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (q && q.x === X && q.z === Z) s = q; }
  if (!s) return 'no settlement'; const b = G.Settle.plan(w, s).bld.find(b => b.lmk); if (!b) return 'no landmark'; const v = b.vols.find(v => v.door >= 0) || b.vols[0], d = v.door;
  window.__l = { s, b, x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, f: [Math.PI, Math.PI / 2, 0, -Math.PI / 2][d < 0 ? 2 : d], h: Math.max(...b.vols.map(v => v.y0 + v.h)) }; PUT(__l.x, __l.z, s.y + 100, 0, -1.2); return [s.name, d, __l.h, __l.x, __l.z].join(' '); };
window.COM = () => { const w = G.Walk.w, T = w.T, seen = new Set(), S = [T.link && T.link.s]; for (let r = 0; r <= 8; r++) for (let gz = -r; gz <= r; gz++) for (let gx = -r; gx <= r; gx++) if (Math.max(Math.abs(gx), Math.abs(gz)) === r) S.push(G.Settle.cell(T, gx, gz).s);
  for (const s of S) { if (!s || seen.has(s) || s.kind < 1) continue; seen.add(s); const q = G.Settle.plan(w, s).shops.find(q => q.kind === 'commons'); if (!q) continue; const v = q.v;
    window.__l = { s, b: { x0: v.x0, x1: v.x1, z0: v.z0, z1: v.z1 }, x: (v.x0 + v.x1) / 2, z: (v.z0 + v.z1) / 2, f: [Math.PI, Math.PI / 2, 0, -Math.PI / 2][q.dir], h: v.y0 + v.h + 14 }; PUT(__l.x, __l.z, s.y + 100, 0, -1.2); return [s.name, q.dir, __l.x, __l.z].join(' '); } return 'none'; };
window.FRONT = () => { const l = window.__l, w = G.Walk.w, y0 = l.s.y; let best = null;
  for (const d of [46, 58, 72, 88]) for (const h of [12, 20, 30, 42]) for (let i = -5; i <= 5; i++) { const a = l.f + i * .16, x = l.x + Math.sin(a) * d, z = l.z + Math.cos(a) * d, y = y0 + h; let sc = 0, shut = 0;
    for (let e = -3; e <= 3; e++) for (let q = -3; q <= 3; q++) for (let k = -3; k <= 3; k++) if (w.get(Math.round(x + e), Math.round(y + q), Math.round(z + k))) shut++; if (shut) continue;
    for (const u of [-14, -7, 0, 7, 14]) for (let t = 2; t < l.h + 8; t += 6) { const tx = l.x + Math.cos(l.f) * u, tz = l.z - Math.sin(l.f) * u, D = Math.hypot(tx - x, tz - z), n = Math.ceil(D); let see = 1;
      for (let j = 2; j < n; j++) { const k = j / n, px = x + (tx - x) * k, pz = z + (tz - z) * k; if (px > l.b.x0 - 4 && px < l.b.x1 + 4 && pz > l.b.z0 - 4 && pz < l.b.z1 + 4) break; if (w.get(Math.round(px), Math.round(y + (y0 + t - y) * k), Math.round(pz))) { see = 0; break; } } sc += see; }
    sc *= (1 - Math.abs(Math.abs(i) - 2) * .03) * (d < l.h * 1.2 ? .7 : 1) * (1 - Math.abs(d - 64) * .003); if (!best || sc > best.sc) best = { sc, x, z, y, yaw: Math.atan2(l.x - x, l.z - z), pitch: -Math.atan2(h - l.h * .45, d) }; }
  PUT(best.x, best.z, best.y, best.yaw, best.pitch); return 'front ' + best.sc.toFixed(1); };
window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx.hold = 0; G.Wx.setMode(1); SETH(11); return 1 })()';
const lm = (name, x, z, title) => ({ name: 'landmark-' + name, note: 1, title: '🏛️ ' + title, steps: [`LMK(${x}, ${z})`, 'wait:1500', LOAD, 'FRONT()', 'wait:1500', LOAD, 'wait:5000'] });
const scene = (id, seed, site, shots) => ({ id, dpr: 2, start: [...game({ ...TOWN, site: [site] }, seed), LIB, day, 'wait:2000'], shots });
const SET = '(()=>{ G.Fp.on = false; G.Walk.dayT = 600; G.Wx.hold = 0; G.Wx.setMode(1); return 1 })()';
export default { scenes: [
  scene('rus', 20261311, 'town', [
    lm('watch', 8763, -1974, 'An Old Russian village: a moot house of logs and a watchtower under a tent roof'),
    lm('ting', 5082, -4058, 'A norse moot hall: a bowed ridge, dragons on its ends'),
    lm('commune', -12231, 9047, 'The house of the commune in a stone hill village, its clock tower beside it'),
  ]),
  scene('plain', 20261307, 'river', [
    lm('hall', -2096, 5749, 'The hall of a village of thatched farms, a clock house on its ridge'),
    lm('granary', 529, -5588, 'A castle of earth where a village of the desert keeps its grain'),
  ]),
  scene('far', 20261309, 'town', [lm('drum', -3621, 10552, 'A drum tower in a village of steep thatch')]),
  scene('town', 20261139, 'town', [{ name: 'commons', note: 2, title: '🫖 The neighbours\' house of a town', steps: ['COM()', 'wait:1500', LOAD, 'FRONT()', 'wait:1500', LOAD, 'wait:5000'] }]),
  { id: 'sakura', dpr: 2, start: [...game({ type: 'any', site: ['sea'], biome: 'sakura', town: 1 }, 22066), SET], shots: [
    { name: 'moongate', note: 3, title: '🌕 A moon gate in the sakura land, a stone path and two stone lanterns', steps: view(`G=>{ const T = G.Walk.w.T, o = G.Odds.near(T, 'moongate', 39, -200, 400, null) || G.Odds.near(T, 'moongate', 0, 0, 2400, null);
      const a = Math.PI - .25 + o.d * Math.PI / 2, x = o.x + Math.sin(a) * 20, z = o.z + Math.cos(a) * 20, y = Math.max(o.y, T.at(x, z)) + 6; return [x, z, y, Math.atan2(o.x - x, o.z - z), -Math.atan2(y - o.y - 4, 20)] }`.replace(/\n\s*/g, ' '), 0, 20000, true) },
  ] },
] };
