// Build 793: a way turns white once, along one line (31_ecotone.js, WAY_SNOW_GW): a road where the snow begins, the world of seed 777 at noon.
import { game, TOWN, view } from './lib.mjs';
const at = (x, z, d, up, az) => `G => { G.Walk.dayT = 330; G.Wx.setMode(1); const T = G.Walk.w.T, cx = ${x} + Math.sin(${az}) * ${d}, cz = ${z} + Math.cos(${az}) * ${d}, h0 = T.at(${x}, ${z}), y = Math.max(T.at(cx, cz), h0) + ${up}; return [cx, cz, y, ${az} + Math.PI, -Math.atan2(y - h0, ${d})]; }`;
export default {
  start: game({ ...TOWN, site: 'meadow' }, 777),
  shots: [{ name: 'road-snow', note: 1, title: '❄️ The snow on a road begins along one line, beside it in patches', steps: view(at(1620, -32, 50, 24, 1.57), 0, 30000, true) }],
};
