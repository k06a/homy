// The woods as stands (33_species.js Wood, worlds since WOOD_GW): inside an old wood, its roof from below and from above, a gap,
// the edge to the meadow, a trail. (tools/shots/<build>.mjs re-exports this list)
import { game, TOWN, LOAD } from './lib.mjs';
const P = { ...TOWN, site: ['forest'], biome: 'meadow', town: 0 };
const HELP = `(()=>{ const W = G.Walk; window.eyeAt = (x, y, z, tx, ty, tz) => { const p = W.p; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; W.eyeY = y; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); return 1; };
  window.hourAt = (D, h) => { const L = G.Life; L.T = D * 24 + h; L.h = h; W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Sky.t = null; return 1; };
  const T = W.w.T, wd = (x, z) => { const h = T.at(x, z); return T.b === 0 && T.f > .62 && !T.flat && !T.rk && !T.pool && h > T.wl + 3 ? h : 0; };
  // a place deep in a wood: wooded for 130 cells every way, nearly level, the nearest such to the home that is 260 cells off
  window.WD = null; for (let r = 300; r < 4000 && !window.WD; r += 60) for (let a = 0; a < 6.28 && !window.WD; a += 60 / r) {
    const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r), h = wd(x, z); if (!h) continue; let ok = 1;
    for (const [dx, dz] of [[130, 0], [-130, 0], [0, 130], [0, -130], [90, 90], [-90, -90], [90, -90], [-90, 90]]) { const g = wd(x + dx, z + dz); if (!g || Math.abs(g - h) > 14) { ok = 0; break; } }
    if (ok) window.WD = { x, z, h }; }
  return JSON.stringify(window.WD); })()`.replace(/\n/g, ' ');
const at = (code, settle = 20000) => [`(()=>{ const d = WD; ${code}; return 1 })()`, 'wait:4000', LOAD, 'wait:' + settle];
export default {
  scenes: [
    { id: 'wood', w: 1180, h: 760, start: [...game(P, 20261129), HELP, 'hourAt(40, 9.5)', ...at('eyeAt(d.x, d.h + 8, d.z, d.x + 60, d.h + 14, d.z + 40)', 30000)], shots: [
      { name: 'wood-inside', note: 1, title: 'Inside an old wood in the morning: bare trunks with room to walk between them, the roof of crowns high above, the sun coming down through its gaps', steps: [] },
      { name: 'wood-roof', note: 1, title: 'The roof of the wood from below: closed crowns and the holes the light falls through', steps: at('eyeAt(d.x, d.h + 8, d.z, d.x + 20, d.h + 80, d.z + 12)') },
      { name: 'wood-above', note: 1, title: 'The same wood from above: a closed roof with gaps, the meadow beyond its edge', steps: at('eyeAt(d.x - 150, d.h + 330, d.z - 150, d.x + 40, d.h + 60, d.z + 40)', 40000) },
    ] },
  ],
};
