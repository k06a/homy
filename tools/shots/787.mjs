// Build 787: a seam is a band, not a line (src/game/31_ecotone.js), four seams of the world of seed 4242, at noon: a snowy wood by the sea,
// a lake shore beside a road, a highway in a cut and its verge.
import { game, TOWN, view } from './lib.mjs';
const at = (x, z, d, up, az) => `G => { G.Walk.dayT = 330; G.Wx.setMode(1); const T = G.Walk.w.T, cx = ${x} + Math.sin(${az}) * ${d}, cz = ${z} + Math.cos(${az}) * ${d}, h0 = T.at(${x}, ${z}), y = Math.max(T.at(cx, cz), h0) + ${up}; return [cx, cz, y, ${az} + Math.PI, -Math.atan2(y - h0, ${d})]; }`;
export default {
  start: game({ ...TOWN, site: 'meadow' }, 4242),
  shots: [
    { name: 'snow', note: 1, title: '🌾 Snow and meadow stand in patches in each other', steps: view(at(-336, -2520, 120, 70, 1), 0, 30000, true) },
    { name: 'shore', note: 2, title: '🪨 A lake with a shore of its own on every stretch', steps: view(at(-1433, -213, 100, 60, .6), 0, 30000, true) },
    { name: 'cut', note: 3, title: '⛰️ A high cut goes down by green ledges', steps: view(at(-2496, -1680, 110, 60, .6), 0, 30000, true) },
    { name: 'verge', note: 4, title: '🛣️ The verge of a highway and the bushes on its banks', steps: view(at(-2496, -1680, 60, 35, 2.16), 0, 30000, true) },
  ],
};
