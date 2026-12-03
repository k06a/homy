// The light of the world after its window is read through Land.box (src/game/32_vox.js, docs/VOXTREE.md): the same picture, read 5 times
// faster. (tools/shots/<build>.mjs re-exports this list)
import { game, TOWN, LOAD, view } from './lib.mjs';
// the light's own job is run to its end, so the picture shows the window that was just read
const LIT = `until:(()=>{ const w = G.Walk.w; w.update(G.Walk.p.x, G.Walk.p.y, G.Walk.p.z, 200, w.fx, w.fz); return !!w.lv && !!w.lv.tex && !w.lv.job && !w.ltDirty })()`;
export default {
  scenes: [
    { id: 'vox', w: 1000, h: 640, start: [...game(TOWN, 20261129), LOAD], shots: [
      { name: 'light-house', note: 1, title: 'By the house in the day: the lamps of the rooms and the porch, the shade under the eaves and the crowns, from the window of blocks read in one call', steps: [LIT, 'wait:4000'] },
      { name: 'light-street', note: 1, title: 'The street: the shade under roofs and crowns comes from the same window', steps: [...view(`G => { const p = G.Walk.p; return [p.x + 30, p.z + 60, p.y + 14, 0.5, -0.35]; }`, 0, 8000), LOAD, LIT, 'wait:4000'] },
      { name: 'light-night', note: 1, title: 'At night: the glowing plants by the pond light the ground and the water around them', steps: ['G.Walk.night = true; G.Walk.w.ltDirty = true; 1', LIT, 'wait:6000'] },
    ] },
  ],
};
