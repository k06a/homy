// v395: moving lights on tiles of the ground (57_beam.js, Beam.tiled): every head light in view lights the street, not only the 16 best
import S from './372.mjs';
// 60 extra pairs of head lights over the street (the light bench, 99_zbench.js), the same picture with the old list of 16 and with the tiles
const SET = '(()=>{ G.Fp.on = false; night(23); const sp = G.Walk.w.meta.spawn; window.SPY = sp.y; eye(-60, sp.y + 70, -110, 0, -.62); LBench.stress(60, -60, 10, sp.y); return 1 })()';
export default {
  start: S.start,
  shots: [
    { name: 'lights-list-before', title: 'Before: 60 pairs of head lights at night, the old short list lights only the 16 that matter most, the rest of the street stays dark', steps: [SET, 'G.Beam.tiled = false; 1', 'wait:25000'] },
    { name: 'lights-tiles-after', title: 'After: the same 60 pairs, every one lights its pool on the road and the lawns; a pixel looks only at the lights of its own tile of the ground', steps: ['G.Beam.tiled = true; 1', 'wait:20000'] },
    { name: 'lights-street', title: 'At eye level on the street: the pools of many cars side by side, in whole bands like the rest of the light of the world', steps: ['(()=>{ const sp = G.Walk.w.meta.spawn; eye(-110, sp.y + 9, -13.5, Math.PI / 2, -.12); LBench.stress(60, -10, -13.5, sp.y); return 1 })()', 'wait:20000'] },
  ],
};
