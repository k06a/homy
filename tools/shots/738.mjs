// Build 738: a world left and entered again has the ground of its far land (QMesh.pack, Land.packViewSnap, applyViewSnap;
// tools/viewsnap.test.mjs). The home by a lake among volcanoes: the view is kept with its world, the page is opened anew, and the
// picture is the far land that came back from what was kept.
import { game, view, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['lake'], biome: 'forest', town: 1, pets: 0, relief: ['volcano'] };
const AIR = 'G => { const p = G.Walk.p; G.Wx.setMode(1); window.X0 ??= [p.x, p.z]; return [X0[0], X0[1], 210, 0, -.35]; }';
// the view put back in place of the one on the card, as at an entry: nothing of it is made by a worker again
const BACK = `(() => { const w = G.Walk.w, s = structuredClone(w.packViewSnap()); for (const m of w.lods) { for (const l of m.values()) if (l.mesh) l.mesh.free(); for (const [k, l] of m) if (l.mesh) m.delete(k); } return w.applyViewSnap(s) !== false; })()`;
export default {
  start: [...game(P, 20261225), ...view(AIR), LOAD],
  shots: [{ name: 'far-land-after-return', note: 1, title: '🏞️ A world entered again: the far land comes back with its ground, not with its crowns alone', steps: [BACK, ...view(AIR, 0, 15000)] }],
};
