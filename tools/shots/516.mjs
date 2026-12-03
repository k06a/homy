// Build 516: a cell that empties after the water has found its way joins a pour at once (77_flood.js Flood.open). A big crater on the
// beach of the seed 3 sea world, blown as a guest's; single blocks of one layer under the level of the sea (every fourth cell each way)
// stay where they were while the sea finds its way round them, and leave once most of the water is written, cell by cell, as a falling
// block that moves on does. Since build 468 such a cell went into a list nobody read any more: 8 s later 95 of the 177 cells were still
// bubbles under the water, and the water was not at rest after 90 s. Now the sea is still in under a minute with no bubble: still() and
// dry() say so in the log.
import { game } from './lib.mjs';
const SEA = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['sea'], biome: 'meadow', town: 0, pets: 0 };
const LIB = `window.ytop = (x, z) => { const w = G.Walk.w; for (let y = 300; y > 0; y--) { const id = w.get(x, y, z); if (id) return [y, id]; } return [0, 0]; };
window.beach = () => { const W = G.Walk, w = W.w, p = W.p, water = id => id && w.pm[id] === G.MAT.water, px = Math.floor(p.x), pz = Math.floor(p.z);
  for (let r = 4; r < 200; r += 2) for (let a = 0; a < 64; a++) { const x = px + Math.round(Math.cos(a / 64 * 6.283) * r), z = pz + Math.round(Math.sin(a / 64 * 6.283) * r), t = ytop(x, z); if (!t[1] || water(t[1])) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = ytop(x + dx * 3, z + dz * 3); if (water(u[1]) && t[0] - u[0] >= 0 && t[0] - u[0] <= 2) return window.B = [x, t[0], z, dx, dz]; } } return null; };
window.guest = n => { const W = G.Walk, w = W.w, [x, y, z] = B; window.R = G.BOOM.R(n); const all = G.Boom.scan(w, { x, y, z }, R, Math.ceil(R * 1.1), (x * 73 + z * 31 + y * 7) | 0), by = y - Math.round(R * .55);
  window.C = []; window.K = []; for (let i = 0; i < all.length; i += 4) (all[i + 1] === by && (all[i] - x) % 4 === 0 && (all[i + 2] - z) % 4 === 0 && Math.hypot(all[i] - x, all[i + 2] - z) < R * .5 ? K : C).push(all[i], all[i + 1], all[i + 2], all[i + 3]);
  G.Flood.remote(3, 77, () => { G.Net.mute++; try { w.clear(C); } finally { G.Net.mute--; } }); return C.length / 4 + ' cells, blocks left standing ' + K.length / 4; };
window.lift = () => { const W = G.Walk, w = W.w, F = G.Flood; let i = 0; for (; i < 1200 && !F.ps.some(P => P.st === 3 && P.wn > P.n * .6); i++) W.update(1 / 60);
  F.remote(3, 77, () => { G.Net.mute++; try { for (let j = 0; j < K.length; j += 4) w.set(K[j], K[j + 1], K[j + 2], 0); } finally { G.Net.mute--; } });   /* cell by cell, as a falling block leaves its place (78_crash.js, 79_boom.js) */ return 'lifted after ' + i + ' frames, pours ' + F.ps.length; };
window.flow = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return G.Flood.busy() ? 'pouring' : 'still'; };
window.still = () => { const W = G.Walk; let i = 0; for (; i < 60 * 90 && G.Flood.busy(); i++) W.update(1 / 60); return (G.Flood.busy() ? 'still pouring after ' : 'still after ') + (i / 60).toFixed(1) + ' s'; };
window.dry = () => { const w = G.Walk.w; let n = 0; for (let i = 0; i < K.length; i += 4) if (!w.get(K[i], K[i + 1], K[i + 2])) n++; return 'dry cells where the blocks were: ' + n + ' of ' + K.length / 4; };
window.eye = (back, up, side) => { const W = G.Walk, p = W.p, [x, y, z, dx, dz] = B, ex = x - dx * back + dz * side, ez = z - dz * back - dx * side; G.Fp.on = false; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');
  Object.assign(p, { x: ex, y: y + up, z: ez, vy: 0, yaw: Math.atan2(x - ex, z - ez), pitch: -Math.atan2(up + R * .3, Math.hypot(x - ex, z - ez)) }); return 1; }; 1`.replace(/\n/g, ' ');
const Q = '(()=>{ G.Quality.lock = 7; G.Walk.dayT = 300; G.Wx.setMode(1); G.Fp.on = false; return 1 })()';
export default {
  scenes: [
    { id: 'sea', start: [...game(SEA, 3), LIB, Q, 'wait:8000', '(()=>String(beach()))()'],
      shots: [
        { name: 'crater-no-bubbles', note: 1, title: '🌊 A big crater on the beach, full to the level of the sea and at rest. Single blocks stood in it while the water found its way round them and left afterwards, as falling blocks do: the sea closed over every one of those cells, no bubble of air is left under the water', steps: ['guest(12)', 'lift()', 'still()', 'dry()', 'eye(R * .4, R * .8, R * .5)', 'wait:25000'] },
      ] },
  ],
};
