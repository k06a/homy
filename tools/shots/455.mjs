// Build 455: the sea fills a crater by the shore all the way again (77_flood.js: the sea has no runoffs; cells where rubble lands are on
// the way like any empty cell). A big crater (power 12) on the beach of the seed 3 sea world, blown as a guest's (the owner's screen):
// the water comes in as a front and stands level with the sea, no half-dry crater, no wall of sea water.
import { game } from './lib.mjs';
const SEA = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['sea'], biome: 'meadow', town: 0, pets: 0 };
// beach(): a land cell by the sea; guest(n): the cells a charge of power n takes there, applied as a guest's 'b' batch (player 3,
// command 77); flow(s): s game seconds; undo(): the guest's 'fu' and the blocks back; eye(): the camera high on the land side
const LIB = `window.ytop = (x, z) => { const w = G.Walk.w; for (let y = 300; y > 0; y--) { const id = w.get(x, y, z); if (id) return [y, id]; } return [0, 0]; };
window.beach = () => { const W = G.Walk, w = W.w, p = W.p, water = id => id && w.pm[id] === G.MAT.water, px = Math.floor(p.x), pz = Math.floor(p.z);
  for (let r = 4; r < 200; r += 2) for (let a = 0; a < 64; a++) { const x = px + Math.round(Math.cos(a / 64 * 6.283) * r), z = pz + Math.round(Math.sin(a / 64 * 6.283) * r), t = ytop(x, z); if (!t[1] || water(t[1])) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = ytop(x + dx * 3, z + dz * 3); if (water(u[1]) && t[0] - u[0] >= 0 && t[0] - u[0] <= 2) return window.B = [x, t[0], z, dx, dz]; } } return null; };
window.guest = n => { const W = G.Walk, w = W.w, [x, y, z] = B; window.R = G.BOOM.R(n); window.C = G.Boom.scan(w, { x, y, z }, R, Math.ceil(R * 1.1), (x * 73 + z * 31 + y * 7) | 0);
  G.Flood.remote(3, 77, () => { G.Net.mute++; try { w.clear(C); } finally { G.Net.mute--; } }); return C.length / 4; };
window.flow = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return G.Flood.busy() ? 'pouring' : 'still'; };
window.undo = () => { const w = G.Walk.w; G.Flood.fu(3, 77, 1); G.Flood.remote(3, -1, () => { G.Net.mute++; try { for (let i = C.length - 4; i >= 0; i -= 4) w.set(C[i], C[i + 1], C[i + 2], C[i + 3]); } finally { G.Net.mute--; } }); return G.Flood.busy() ? 'pouring' : 'still'; };
window.eye = (back, up, side) => { const W = G.Walk, p = W.p, [x, y, z, dx, dz] = B, ex = x - dx * back + dz * side, ez = z - dz * back - dx * side; G.Fp.on = false; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');
  Object.assign(p, { x: ex, y: y + up, z: ez, vy: 0, yaw: Math.atan2(x - ex, z - ez), pitch: -Math.atan2(up + R * .3, Math.hypot(x - ex, z - ez)) }); return 1; }; 1`.replace(/\n/g, ' ');
const Q = '(()=>{ G.Quality.lock = 7; G.Walk.dayT = 300; G.Wx.setMode(1); G.Fp.on = false; return 1 })()';
export default {
  scenes: [
    { id: 'sea', start: [...game(SEA, 3), LIB, Q, 'wait:8000', '(()=>String(beach()))()'],
      shots: [
        { name: 'sea-crater-in', note: 1, title: '🌊 A big crater on the beach (power 12), half a second after the blast: the water is finding its way, the sea still stands at the old shore', steps: ['guest(12)', 'flow(.5)', 'eye(R * .55, R * 1.1, R * .75)', 'wait:25000'] },
        { name: 'sea-crater-full', note: 1, title: 'A few seconds later: the crater is full up to the level of the sea, no dry half, no wall of sea water', steps: ['flow(6)', 'wait:25000'] },
      ] },
  ],
};
