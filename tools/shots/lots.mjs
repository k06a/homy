// The lots along the street after their dense worlds are kept as runs (Runs, src/game/32_vox.js; Land.slotWorld): the neighbours' houses
// and the shop stand as before, built from the runs. (tools/shots/<build>.mjs re-exports this list)
import { game, TOWN, LOAD, view } from './lib.mjs';
export default {
  scenes: [
    { id: 'lots', w: 1000, h: 640, start: [...game(TOWN, 20261129), LOAD], shots: [
      { name: 'lots-street', note: 1, title: 'The neighbours along the street: the house, its garden and the shop are copied into the land from runs by columns, cell for cell what the dense world gave (a twelfth of the memory per lot)', steps: [...view(`G => { const w = G.Walk.w, s = w.meta.spawn, S = G.dbg.SLOT; return [2.5 * S, -70, s.y + 34, 0, -0.42]; }`, 2, 8000), LOAD, 'wait:8000'] },
      { name: 'lots-far', note: 1, title: 'The same street from afar: the outline a far tile takes of each lot (roofs, walls, trees) is read from the same runs', steps: [...view(`G => { const w = G.Walk.w, s = w.meta.spawn, S = G.dbg.SLOT; return [1.5 * S, -330, s.y + 210, 0, -0.55]; }`, 2, 8000), LOAD, 'wait:8000'] },
    ] },
  ],
};
