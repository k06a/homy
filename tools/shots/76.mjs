// the fishing hut in real water: at the foot of a cliff with a stair down from the lookout deck
import { game, view } from './lib.mjs';
export default {
  start: game({ site: ['cliff', 'sea'], outs: ['hut'], biome: 'sakura' }, 7),
  shots: [
    { name: 'hut-under-the-cliff', title: 'The fishing hut on stilts in the sea at the foot of the cliff, with a stair down from the lookout deck', steps: view(`G=>{const h=G.Walk.w.T.hutPlan(); return [h.hx+60, h.hz+30, h.fy+30, Math.PI+1.1, -.1]}`) },
    { name: 'hut-stair-from-the-deck', title: 'The stair from the lookout deck down to the hut', steps: view(`G=>{const T=G.Walk.w.T; return [T.bx, T.lz+29, 75, 0, -.55]}`) },
    { name: 'hut-porch', title: 'The porch of the hut over the water', steps: view(`G=>{const h=G.Walk.w.T.hutPlan(); return [h.hx-14, h.hz+26, h.fy+9, Math.PI/2+.5, -.1]}`) },
  ],
};
