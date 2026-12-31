// Build 790: crags (31_terrcrag.js), each seen from beside, over the low plants: slabs of tilted rock with the room under their front, a
// horn, a dome with the railway through it, karst towers in a bay, a butte on its rubble. One far jump per picture.
import { game, view } from './lib.mjs';
const P = { type: 'cottage', floors: 2, site: ['town'], biome: 'meadow', town: 1 };
// stands by the crag whose middle is at (x, z): beside a slab, looking along its strike; off a mountain by a third of its reach
const at = (x, z) => view(`G => { const T = G.Walk.w.T, C = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) C.push(...T.forms(Math.floor(${x} / 1200) + a, Math.floor(${z} / 1200) + b)); const f = C.find(f => f.x === ${x} && f.z === ${z}); G.Walk.dayT = 120; G.Wx.setMode(1); let cx = f.x, cz = f.z, D = f.R * 1.35 + 60, an = 2.2, H = 45; if (f.t === 6) { const S = f.S, u = S[0] + S[3] / f.tn * .55; cx += u * f.ax; cz += u * f.az; an = Math.atan2(f.az, f.ax) + 1.15; D = S[3] * 1.5 + 40; H = 22; } const x = cx + Math.cos(an) * D, z = cz + Math.sin(an) * D, y = T.at(x, z) + H; return [x, z, y, Math.atan2(cx - x, cz - z), Math.atan2((T.at(f.x, f.z) + T.at(x, z)) * .5 - y, D) * .8]; }`, 0, 5000, true);
export default { scenes: [
  { id: 'meadow', start: game(P, 39595), shots: [
    { name: 'slabs', note: 2, title: '🪨 A row of tilted slabs in a meadow: up the back to the crest, or into the room under the front', steps: at(4172, 432) },
    { name: 'horn', note: 1, title: '🗿 A lone peak on level land', steps: at(3218, -1908) }] },
  { id: 'dry', start: game(P, 4242), shots: [
    { name: 'redslab', note: 2, title: '🪨 A red slab in the savanna shows its beds', steps: at(1547, -5635) },
    { name: 'dome', note: 1, title: '🗿 A rock dome in the desert, and the railway goes through it', steps: at(5447, -5251) },
    { name: 'towers', note: 1, title: '🗿 Stone towers with green tops in a bay', steps: at(5186, -2036) }] },
  { id: 'butte', start: game(P, 20261129), shots: [
    { name: 'butte', note: 1, title: '🗿 A butte on the skirt of its own rubble', steps: at(-5533, 803) }] },
] };
