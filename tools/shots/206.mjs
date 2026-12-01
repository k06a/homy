// v206: liquids run downhill (Terr.flow in src/game/31_terrforms.js). The stream of a waterfall: a plunge pool sunk into the ground at the
// foot of the fall, a stony bed down the slope to the nearest water or to a pond in a hollow. Lava flows lie in the beds they found down
// the flanks of the volcano; where one reaches water it stands on a fan of black stone, and steam rises while lava arrives.
// The cameras find everything through the generator: T.home.st (samples x, z, level, way) and T.hfm[0].lp (the lava flows).
import { game, view } from './lib.mjs';
const W = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['town', 'river'], biome: 'meadow', town: 1 };
const V = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['sea'], biome: 'meadow', town: 1, relief: ['volcano'] };
// look from [x, z, y] at [tx, tz, ty]: fn(T, w, S, P) for the fall, fn(T, v, F) for the volcano (F — the flow that reached water, else the longest)
const cam = (pre, fn, secs = 0, settle = 30000) => view(`G => { const T = G.Walk.w.T; ${pre} const a = (${fn}); return [a[0], a[1], a[2], Math.atan2(a[3] - a[0], a[4] - a[1]), Math.atan2(a[5] - a[2], Math.hypot(a[3] - a[0], a[4] - a[1]))]; }`, secs, settle, true);
const fall = (fn, secs, settle) => cam('const w = T.home; T.at(w.x, w.z - 11); const S = w.st, P = S.P, n = S.n, at = i => { i = Math.max(0, Math.min(n - 1, Math.round(i))) * 4; return [P[i], P[i + 1], P[i + 2]]; };', fn, secs, settle);
const lava = (fn, secs, settle) => cam('const v = T.hfm[0]; T.at(v.x + 60, v.z); const F = v.lp.find(f => f.dr) || v.lp.slice().sort((a, b) => b.L - a.L)[0], P = F.P, n = F.n, at = i => { i = Math.max(0, Math.min(n - 1, Math.round(i))) * 4; return [P[i], P[i + 1], T.at(P[i], P[i + 1])]; };', fn, secs, settle);
const QUIET = 'G.Volc.shift = 0; G.Life.T = Math.floor(G.Life.T / 24) * 24 + ((G.Walk.w.T.hfm[0].h0 + 12) % 24); 1';
export default {
  scenes: [
    { id: 'water', start: [...game(W, 20261129), 'G.Quality.lock = 5; 1', `(()=>{ const T = G.Walk.w.T, w = T.home; T.at(w.x, w.z - 11); console.log('stream', JSON.stringify({ x: w.x, z: w.z, base: w.base, lp: w.lp, n: w.st.n, end: w.st.end, L: w.st.L })); return 1 })()`],
      shots: [
        { name: 'plunge-pool', title: 'The foot of a waterfall: the plunge pool is sunk into the ground, level with the lowest land around it, and the stream leaves over its rim', steps: fall('[w.x + 13, w.z - 31, w.lp + 17, w.x, w.z - 9, w.lp - 2]') },
        { name: 'stream-down-the-slope', title: 'The stream follows the fall line of the slope in a stony bed and steps down with it', steps: fall('(() => { const a = at(2), b = at(Math.min(n - 1, 34)); return [a[0], a[1], a[2] + 14, b[0], b[1], b[2]]; })()') },
        { name: 'stream-cascades', title: 'Further down: where the ground drops, the water falls in small cascades from step to step', steps: fall('(() => { let k = 30, d = 0; for (let i = 20; i < n - 20; i++) { const e = at(i)[2] - at(i + 8)[2]; if (e > d) { d = e; k = i; } } const a = at(k + 22), b = at(k + 4); return [a[0], a[1], a[2] + 9, b[0], b[1], b[2] + 2]; })()') },
        { name: 'stream-end', title: 'Where the stream ends: it runs into the water below (on dry land it would gather in a pond the ground holds)', steps: fall('(() => { const a = at(n - 16), b = at(n - 1); return [a[0], a[1], a[2] + 12, b[0], b[1], b[2]]; })()') },
      ] },
    { id: 'lava', start: [...game(V, 3), 'G.Quality.lock = 5; 1', QUIET, `(()=>{ const T = G.Walk.w.T, v = T.hfm[0]; T.at(v.x + 60, v.z); console.log('lava', JSON.stringify(v.lp.map(F => ({ end: F.end, L: F.L, dr: F.dr || 0 })))); return 1 })()`],
      shots: [
        { name: 'lava-black-stone', title: 'Where lava met the water it froze into a fan of black stone; between eruptions the flow rests far up the flank', steps: lava('[F.dx + F.az * 34 + F.ax * 16, F.dz - F.ax * 34 + F.az * 16, F.wl + 22, F.dx, F.dz, F.wl]') },
        { name: 'lava-down-the-relief', title: 'An eruption: each lava flow lies in the bed it found down the relief of the flank, between levees of basalt', steps: ['G.Volc.go(1.3); 1', ...lava('(() => { const a = at(n * .55), b = at(n * .2); return [a[0] + F.az * 50, a[1] - F.ax * 50, a[2] + 70, b[0], b[1], b[2]]; })()', 6, 20000)] },
        { name: 'lava-meets-water', title: 'Lava reaches the water: it runs out over the black stone and steam boils up around it', steps: ['G.Volc.go(1.4); 1', ...lava('[F.dx + F.az * 30 + F.ax * 22, F.dz - F.ax * 30 + F.az * 22, F.wl + 18, F.dx, F.dz, F.wl + 2]', 8, 12000)] },
        { name: 'lava-meets-water-night', title: 'The same at night: the lava glows, the steam drifts up over the black shore', steps: ['G.Volc.go(1.45); 1', ...lava('[F.dx - F.az * 26 + F.ax * 30, F.dz + F.ax * 26 + F.az * 30, F.wl + 14, F.dx, F.dz, F.wl + 3]', 8, 4000), 'G.Walk.night = true; G.Walk.dayT = 1260; 1', 'wait:25000'] },
      ] },
  ],
};
