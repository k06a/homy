// Build 725: what a draw is told goes through one door, whichever renderer draws (useModel, useLit, useSlots of 20_gl.js;
// tools/drawdoor.test.mjs). The fountain of an erupting volcano seen from the air by the home: the cubes of lava and sulphur fly
// over the crater. With the second renderer they stood by the last body drawn, at its size, near the eye.
import { game, view } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['river', 'forest'], biome: 'meadow', town: 1, relief: ['volcano'] };
// the eye 420 cells from the crater on the side of the home, a little over the rim, looking at the fountain; the eruption half an hour old
const LOOK = view(`G => { const W = G.Walk, p = W.p, V = G.Volc, v = W.w.T.hfm[0]; V.w = W.w; V.cur = v; V.go(.5); G.Wx.hold = 0; G.Wx.setMode(1); W.dayT = 400;
  const d = Math.hypot(p.x - v.x, p.z - v.z), x = v.x + (p.x - v.x) * 420 / d, z = v.z + (p.z - v.z) * 420 / d, y = v.lv + 25;
  return [x, z, y, Math.atan2(v.x - x, v.z - z), Math.atan2(v.lv + 70 - y, 420)]; }`.replace(/\n/g, ' '), 2, 45000);
export default {
  scenes: [
    { id: 'fountain', start: [...game(P, 20261223)], shots: [
      { name: 'volcano-fountain', note: 1, title: 'The fountain of an eruption: the cubes fly over the crater', steps: [...LOOK, 'until:G.Crash.list.length > 20'] },
    ] },
  ],
};
