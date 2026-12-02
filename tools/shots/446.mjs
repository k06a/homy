// Build 446: a broken dam runs like water (77_flood.js: invasion lowest first, outlets instead of walls, a front at the speed of a
// stream). On the land above the beach of the seed 3 sea world a reservoir of stone is built and filled (as the world would hold a
// pond behind a dam), then a slot is broken in its wall on the sea side: the water runs down the slope as a front into the sea and the
// pond sinks below the floor of the breach, and when it stops giving the slope runs dry. No sheet with a straight wall at the edge of the loaded land.
import { game } from './lib.mjs';
const SEA = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['sea'], biome: 'meadow', town: 0, pets: 0 };
// beach(): a land cell by the sea and the way to the water [x, y, z, dx, dz]; dam(back): a pond 16 x 20 behind stone walls 8 high on
// the ground `back` cells inland; breach(): a slot 4 wide through the wall on the sea side; flow(s): s game seconds; eye(...): the camera
const LIB = `window.ytop = (x, z) => { const w = G.Walk.w; for (let y = 300; y > 0; y--) { const id = w.get(x, y, z); if (id && w.pm[id] !== G.MAT.water) return [y, id]; } return [0, 0]; };
window.beach = () => { const W = G.Walk, w = W.w, p = W.p, water = id => id && w.pm[id] === G.MAT.water, top = (x, z) => { for (let y = 300; y > 0; y--) { const id = w.get(x, y, z); if (id) return [y, id]; } return [0, 0]; }, px = Math.floor(p.x), pz = Math.floor(p.z);
  for (let r = 4; r < 200; r += 2) for (let a = 0; a < 64; a++) { const x = px + Math.round(Math.cos(a / 64 * 6.283) * r), z = pz + Math.round(Math.sin(a / 64 * 6.283) * r), t = top(x, z); if (!t[1] || water(t[1])) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = top(x + dx * 3, z + dz * 3); if (water(u[1]) && t[0] - u[0] >= 0 && t[0] - u[0] <= 2) return window.B = [x, t[0], z, dx, dz]; } } return null; };
window.dam = back => { const W = G.Walk, w = W.w, [bx, by, bz, dx, dz] = B, L = 20, H = 16, cx = bx - dx * back, cz = bz - dz * back; let g = 0; const cells = [];
  for (let a = -1; a <= L; a++) for (let s = -H / 2 - 1; s <= H / 2; s++) { const x = cx - dx * a + dz * s, z = cz - dz * a - dx * s; g = Math.max(g, ytop(x, z)[0]); cells.push([x, z, a < 0 || a === L || s < -H / 2 || s === H / 2]); }
  const wall = w.B.stone, lake = w.B.lake[3]; window.TOP = g + 8; window.D = [cx, cz, dx, dz, g];
  G.Flood.mute++; G.Net.mute++; try { for (const [x, z, edge] of cells) for (let y = ytop(x, z)[0] + 1; y <= g + 9; y++) w.set(x, y, z, edge ? wall : y <= g + 8 ? lake : 0); } finally { G.Flood.mute--; G.Net.mute--; } return cells.length; };
window.breach = () => { const w = G.Walk.w, [cx, cz, dx, dz, g] = D; let n = 0; for (let s = -2; s < 2; s++) { const x = cx + dx + dz * s, z = cz + dz - dx * s; for (let y = g + 9; y > g + 3 && w.get(x, y, z) === w.B.stone; y--) { w.set(x, y, z, 0); n++; } } return n; };
window.flow = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return G.Flood.busy() ? 'pouring' : 'still'; };
window.eye = (along, up, side) => { const W = G.Walk, p = W.p, [cx, cz, dx, dz, g] = D, tx = cx + dx * 14, tz = cz + dz * 14, ex = tx - dx * along + dz * side, ez = tz - dz * along - dx * side; G.Fp.on = false; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');
  Object.assign(p, { x: ex, y: g + up, z: ez, vy: 0, yaw: Math.atan2(tx - ex, tz - ez), pitch: -Math.atan2(up + 4, Math.hypot(tx - ex, tz - ez)) }); return 1; }; 1`.replace(/\n/g, ' ');
const Q = '(()=>{ G.Quality.lock = 7; G.Walk.dayT = 300; G.Wx.setMode(1); G.Fp.on = false; return 1 })()';
export default {
  scenes: [
    { id: 'dam', start: [...game(SEA, 3), LIB, Q, 'wait:8000', '(()=>String(beach()))()'],
      shots: [
        { name: 'dam-full', note: 1, title: '🌊 A pond behind a stone dam on the slope above the beach', steps: ['dam(30)', 'flow(.2)', 'eye(-6, 20, 30)', 'wait:25000'] },
        { name: 'dam-front', note: 1, title: 'A slot is broken at the top of the dam: a third of a second later the stream runs down the slope as a front, not as a whole layer at once', steps: ['breach()', 'flow(.35)', 'wait:25000'] },
        { name: 'dam-run', note: 2, title: 'A second later: the water has found the lowest way down to the sea, the pond sinks layer by layer', steps: ['flow(1)', 'wait:25000'] },
        { name: 'dam-end', note: 3, title: 'The end: the pond stands just below the floor of the breach, the stream has run out into the sea and the slope is dry again; no film, no straight wall', steps: ['flow(15)', 'wait:25000'] },
      ] },
  ],
};
