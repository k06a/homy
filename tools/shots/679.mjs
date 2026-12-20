// Build 679: near clouds are of small cubes (19_wx.js WXC.sub, wxCast walks the small columns of a cell between four texels): from
// the street at noon and under a low sun, and from between the clouds.
import { game, TOWN, view, LOAD } from './lib.mjs';
const sun = `(G) => { const s = G.Walk.w.meta.spawn, S = G.Sky.sun; return [s.x, s.z - 20, s.y + 6, Math.atan2(S[0], S[2]), Math.asin(S[1]) - .15]; }`;
const at = (dx, dz, dy, yaw, pitch) => `(G) => { const s = G.Walk.w.meta.spawn; return [s.x + ${dx}, s.z + ${dz}, s.y + ${dy}, ${yaw}, ${pitch}]; }`;
const mode = m => `G.Wx.hold = 0; G.Wx.bolts.length = 0; G.Wx.setMode(${m}); 1`;
const day = t => `G.Walk.dayT = ${t}; G.Sky.t = null; 1`;
export default {
  start: ['size:900,560', ...game({ ...TOWN, site: ['town'] }, 20261129), LOAD, 'wait:8000'],
  shots: [
    { name: 'fine-clouds-street', title: 'Clouds over the street: small cubes, a rounded rim, a curved underside', note: 1, steps: [mode(2), day(250), ...view(sun, 0, 10000)] },
    { name: 'fine-clouds-up', title: 'Straight up from the street', note: 1, steps: [mode(2), day(400), ...view(at(0, -20, 6, 3.14, 1.1), 0, 10000)] },
    { name: 'fine-clouds-sunset', title: 'Under a low sun', note: 1, steps: [mode(2), day(1040), ...view(at(0, -20, 6, 3.14, .45), 0, 10000)] },
    { name: 'fine-clouds-side', title: 'From the height of the clouds', note: 1, steps: [mode(2), day(400), ...view(at(0, -20, 840, 3.14, -.05), 0, 10000)] },
  ],
};
