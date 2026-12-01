// v232: lava flows as a liquid (src/game/79_lava.js). During an eruption the vents on the flanks pour lava that runs down the real
// relief cell by cell (an integer cellular automaton, in a worker, in WebAssembly), grows a crust, sets into stone, freezes black in water.
// The cameras find the flow through its picture (G.Lava.pic): the front is the wet cell farthest from the crater.
import { game, view } from './lib.mjs';
const V = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['sea'], biome: 'meadow', town: 1, relief: ['volcano'] };
// the eruption at hour h, the camera near the volcano until the worker has answered and the columns are drawn again
const at = h => [`G.Lava.hold = false; G.Volc.go(${h}); 1`, ...view('G => { const v = G.Walk.w.T.hfm[0]; return [v.x + v.R * 1.2, v.z, v.lv + 90, -Math.PI / 2, -.5]; }', 2, 2000),
  'until:G.Lava.ready && G.Lava.pic && G.Lava.pic.k >= G.Lava.want - 40', 'wait:3000', 'G.Lava.hold = true; 1', 'until:!G.Lava.q.length && !G.Volc.q.length', 'wait:2000'];
// fn(v, p, cell) gives [x, z, y, tx, tz, ty]; cell(i) = [x, z, top, rock, heat] of the picture; front — the liquid cell farthest from the crater
const look = (fn, secs = 1, settle = 50000) => view(`G => { const v = G.Walk.w.T.hfm[0], p = G.Lava.pic, cs = 2;
  const cell = i => [p.x0 + (i % p.w) * cs + 1, p.z0 + Math.floor(i / p.w) * cs + 1, p.top[i], p.rk[i], p.ht[i]];
  let front = -1, fd = 0, rock = -1, rd = 0; for (let i = 0; i < p.w * p.h; i++) { const c = cell(i), d = Math.hypot(c[0] - v.x, c[1] - v.z); if (p.top[i] && d > fd) { fd = d; front = i; } if (p.rk[i] && d > rd) { rd = d; rock = i; } }
  const a = (${fn})(v, p, cell, front >= 0 ? cell(front) : cell(rock), rock >= 0 ? cell(rock) : null);
  return [a[0], a[1], a[2], Math.atan2(a[3] - a[0], a[4] - a[1]), Math.atan2(a[5] - a[2], Math.hypot(a[3] - a[0], a[4] - a[1]))]; }`, secs, settle);   // no wait for idle: one worker of a CI machine takes many minutes to fill the horizon
// from outside the cone, beyond point c, d cells further out and s to the side, h above it
const out = (d, s, h) => `(v, p, cell, c) => { const dx = c[0] - v.x, dz = c[1] - v.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; return [c[0] + ux * ${d} - uz * ${s}, c[1] + uz * ${d} + ux * ${s}, (c[2] || c[3]) + ${h}, c[0], c[1], c[2] || c[3]]; }`;
const QUIET = 'G.Volc.shift = 0; G.Life.T = Math.floor(G.Life.T / 24) * 24 + ((G.Walk.w.T.hfm[0].h0 + 12) % 24); 1';
export default {
  scenes: [
    { id: 'lava', start: [...game(V, 3), 'G.Quality.lock = 5; 1', QUIET],
      shots: [
        { name: 'lava-front', title: 'An eruption, an hour in: the front of a lava tongue creeps down the slope, its surface moving the way it runs; dark crust on the cooler edges', steps: [...at(1), ...look(out(26, 14, 22))] },
        { name: 'lava-flank', title: 'The whole flank: each vent feeds a flow that follows the relief, fills hollows and spreads into lobes on gentle ground', steps: [...at(1.8), ...look('(v, p, cell, c) => { const dx = c[0] - v.x, dz = c[1] - v.z, l = Math.hypot(dx, dz) || 1; return [v.x + dx / l * v.R * 1.35 + dz / l * 60, v.z + dz / l * v.R * 1.35 - dx / l * 60, v.lv + 60, v.x + dx / l * v.R * .55, v.z + dz / l * v.R * .55, v.lv - 70]; }', 1, 150000)] },
        { name: 'lava-crust', title: 'The eruption is over: the lava thickens under a dark crust and sets into stone from the thin edges inward', steps: [...at(3.2), ...look(out(22, -12, 18))] },
        { name: 'lava-night', title: 'At night the running lava glows through the cracks of its crust', steps: [...at(1.4), ...look(out(24, 10, 20), 1, 30000), 'G.Walk.night = true; G.Walk.dayT = 1260; 1', 'wait:25000'] },
        { name: 'lava-stone-field', title: 'Hours later: a new field of black stone lies on the flank where the lava ran', steps: [...at(9), ...look('(v, p, cell, c, r) => { const dx = r[0] - v.x, dz = r[1] - v.z, l = Math.hypot(dx, dz) || 1; return [r[0] + dx / l * 40 + dz / l * 30, r[1] + dz / l * 40 - dx / l * 30, r[3] + 45, (r[0] + v.x) / 2, (r[1] + v.z) / 2, r[3]]; }')] },
      ] },
  ],
};
