// build 610: smoke is a puff of one law (src/game/24_smoke.js), not flying blocks: the crater of a volcano at rest and in an
// eruption, the cloud of a blast, the smoke a flame leaves.
import { game, view } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['town'], biome: 'meadow', town: 1, relief: ['volcano'] };
// look from [x, z, y] at [tx, tz, ty]: fn(T, V) returns the six numbers (V: the volcano)
const look = (fn, secs = 0, settle = 15000) => view(`G => { const T = G.Walk.w.T, a = (${fn})(T, T.hfm.find(f => f.t === 0)); return [a[0], a[1], a[2], Math.atan2(a[3] - a[0], a[4] - a[1]), Math.atan2(a[5] - a[2], Math.hypot(a[3] - a[0], a[4] - a[1]))]; }`, secs, settle);
const QUIET = 'G.Volc.shift = 0; G.Life.T = Math.floor(G.Life.T / 24) * 24 + ((G.Walk.w.T.hfm[0].h0 + 12) % 24); 1';   // the volcano rests: half a day from its eruption
const RIM = '(T, V) => [V.x + Math.cos(V.a0 + 2.4) * (V.rc + 22), V.z + Math.sin(V.a0 + 2.4) * (V.rc + 22), V.lv + 38, V.x, V.z, V.lv + 22]';
const FAR = '(T, V) => [V.x + (T.lx / 2 - V.x) * .42, V.z + (T.lz / 2 - V.z) * .42, 250, V.x, V.z, V.lv + 70]';
const hold = v => `(()=>{ G.Smoke.hold = G.Crash.hold = G.Jet.hold = ${v}; return 1 })()`;
// a spot on the lawn of the garden, and the camera looking at it from the house
const SPOT = `(()=>{ const W = G.Walk, p = W.p, w = W.w, x = 20, z = 122, cx = 13, cz = 94; let y = Math.floor(w.T.at(x, z)) + 6; while (y > 2 && !w.get(x, y - 1, z)) y--; window.SP = [x, y, z]; W.night = false; p.fly = true; Object.assign(p, { x: cx, y: y + 13, z: cz, vy: 0, yaw: Math.atan2(x - cx, z - cz), pitch: -.22 }); return SP })()`;
const run = s => `(()=>{ const W = G.Walk, p = W.p, q = [p.x, p.y, p.z]; for (let i = 0; i < ${s} * 60; i++) { W.update(1 / 60); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.vy = 0; } return 1 })()`;
// a flame held for two seconds from a nozzle over the spot (the jet itself, without a hand to hold the tool)
const FLAME = `(()=>{ const [x, y, z] = SP, st = {}; for (let i = 0; i < 150; i++) { G.Jet.emitAt('flame', [x - 9, y + 4, z], .97, .24, 0, 1 / 60, st, 1); G.Jet.update(1 / 60); G.Smoke.update(1 / 60); } return G.Smoke.list.length })()`;
export default {
  scenes: [
    { id: 'volc', start: [...game(P, 4242), 'G.Quality.lock = 5; 1', QUIET],
      shots: [
        { name: 'crater-smoke', title: 'A resting volcano smokes: translucent puffs rise from the crater, grow, thin out and drift with the wind, instead of solid grey blocks flying away', steps: look(RIM, 10) },
        { name: 'crater-smoke-far', title: 'The same smoke from afar: a thin plume leaning downwind', steps: look(FAR, 8) },
        { name: 'eruption-ash', title: 'An eruption: the column of ash is a cloud that widens with height; the lava and the bombs stay solid', steps: ['G.Volc.go(.9); 1', ...look(FAR, 12)] },
        { name: 'eruption-rim', title: 'The eruption from the rim of the crater', steps: look(RIM, 3) },
      ] },
    { id: 'fx', start: [...game(P, 4242), 'G.Quality.lock = 5; 1', QUIET],
      shots: [
        { name: 'blast-smoke', title: 'The cloud of a blast is the same smoke', steps: [SPOT, 'wait:8000', '(()=>{ const [x, y, z] = SP; G.Boom.add(x, y + 1, z, 4, .2, true); return 1 })()', run(.8), hold(1), 'wait:9000'] },
        { name: 'flame-smoke', title: 'A flame that burnt out leaves dark smoke that rises and thins', steps: [hold(0), run(8), 'G.Smoke.reset(); 1', FLAME, hold(1), 'wait:9000'] },
      ] },
  ],
};
