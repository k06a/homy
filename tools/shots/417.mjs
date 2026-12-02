// Build 417: water runs into a crater by the sea as whole volumes (77_flood.js): the stream through the breach, the basin filling
// layer by layer from the bottom, the crater full up to the level of the sea a few seconds after the blast.
import { game } from './lib.mjs';
const SEA = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['sea'], biome: 'meadow', town: 0, pets: 0 };
// beach(): a land cell by the sea (as tools/flood.test.mjs) and the way to the water; blast(n): a charge there, its gravity settled, the
// water held; flow(s): s game seconds of the water; eye(back, up, side): the camera high on the land side, looking down into the crater
const LIB = `window.ytop = (x, z) => { const w = G.Walk.w; for (let y = 300; y > 0; y--) { const id = w.get(x, y, z); if (id) return [y, id]; } return [0, 0]; };
window.beach = () => { const W = G.Walk, w = W.w, p = W.p, water = id => id && w.pm[id] === G.MAT.water, px = Math.floor(p.x), pz = Math.floor(p.z);
  for (let r = 4; r < 200; r += 2) for (let a = 0; a < 64; a++) { const x = px + Math.round(Math.cos(a / 64 * 6.283) * r), z = pz + Math.round(Math.sin(a / 64 * 6.283) * r), t = ytop(x, z); if (!t[1] || water(t[1])) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = ytop(x + dx * 3, z + dz * 3); if (water(u[1]) && t[0] - u[0] >= 0 && t[0] - u[0] <= 2) return window.B = [x, t[0], z, dx, dz]; } } return null; };
window.blast = n => { const W = G.Walk, w = W.w, F = G.Flood, [x, y, z] = B, m0 = G.Build.mode || 'look'; W.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; G.Build.tap({ x, y, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y, z) }); window.R = G.BOOM.R(n);
  const u = F.update; F.update = () => 0; for (let i = 0; i < 640; i++) W.update(1 / 60); for (let k = 0; k < 900 && (G.Crash.jobs.size || G.Crash.bat); k++) W.update(1 / 60); for (let i = 0; i < 120; i++) W.update(1 / 60); F.update = u; W.setMode(m0); return R; };
window.flow = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return G.Flood.busy() ? 'pouring' : 'still'; };
window.eye = (back, up, side) => { const W = G.Walk, p = W.p, [x, y, z, dx, dz] = B, ex = x - dx * back + dz * side, ez = z - dz * back - dx * side; G.Fp.on = false; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');
  Object.assign(p, { x: ex, y: y + up, z: ez, vy: 0, yaw: Math.atan2(x - ex, z - ez), pitch: -Math.atan2(up + R * .3, Math.hypot(x - ex, z - ez)) }); return 1; }; 1`.replace(/\n/g, ' ');
const Q = '(()=>{ G.Quality.lock = 7; G.Walk.dayT = 300; G.Wx.setMode(1); G.Fp.on = false; return 1 })()';
export default {
  scenes: [
    { id: 'crater', start: [...game(SEA, 3), LIB, Q, 'wait:8000', '(()=>String(beach()))()'],
      shots: [
        { name: 'crater-dry', title: '🌊 A crater 24 m wide blown on the beach by the sea, a moment before the water: its basin is found as whole chunks of 16³ in a few milliseconds', steps: ['blast(12)', 'eye(R * .55, R * 1.1, R * .75)', 'wait:25000'] },
        { name: 'crater-pour', title: 'Second one: the sea pours in through the breach and a stream runs down to the bottom, the basin fills layer by layer from the bottom with a flat surface', steps: ['flow(.9)', 'wait:25000'] },
        { name: 'crater-full', title: 'Two and a half seconds later the crater is full up to the level of the sea and not a cell above it (before: 900 cells a second, a fifth of it after a minute)', steps: ['flow(3)', 'wait:25000'] },
      ] },
  ],
};
