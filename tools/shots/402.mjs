// build 402: one weather for every player of a shared world, chosen by its owner only; guests see the owner's choice locked (🔒)
import { game, TOWN, view } from './lib.mjs';
const at = (dx, dz, dy, yaw, pitch) => `(G) => { const s = G.Walk.w.meta.spawn; return [s.x + ${dx}, s.z + ${dz}, s.y + ${dy}, ${yaw}, ${pitch}]; }`;
const menu = "(() => { const W = G.Walk; W.mtab = 'w'; W.helpOn = false; W.menu(1); })(); 1";
// the owner (a world of one's own) chooses rain in ☰ → World; the same device then plays a guest of that world: the owner's rain
// comes with the clock (Net.clockIn), the rows of the clock and the weather are locked, and a tap on another weather says why
const own = ["G.Net.role = ''; G.Walk.act('m-wx', { dataset: { m: 3 } }); 1", ...view(at(-30, -34, 4, 1.57, .05), 2, 8000), menu, 'wait:6000'];
const guest = ["(() => { const N = G.Net, c = N.clockNow(); N.role = 'guest'; G.Wx.take(0); N.clockIn(c, true); G.Walk.menu(1); G.Walk.act('m-wx', { dataset: { m: 1 } }); return G.Wx.mode; })()", 'wait:5000'];
export default {
  start: ['size:900,560', ...game({ ...TOWN, site: ['town'] }, 20261129, true), 'wait:8000'],
  shots: [
    { name: 'weather-owner', note: 1, title: 'The owner of the world chooses the weather in ☰ → World: rain for everybody in the world', steps: own },
    { name: 'weather-guest', note: 1, title: 'A guest sees the owner’s rain; the rows of the time, the creatures and the weather are locked 🔒', steps: guest },
  ],
};
