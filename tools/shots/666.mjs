// Build 666: the clouds are bodies of voxels (19_wx.js WXC, wxCast): seen from the street, from between them and from above, at
// noon and under a low sun, and a storm deck from over it.
import { game, TOWN, view, LOAD } from './lib.mjs';
const at = (dx, dz, dy, yaw, pitch) => `(G) => { const s = G.Walk.w.meta.spawn; return [s.x + ${dx}, s.z + ${dz}, s.y + ${dy}, ${yaw}, ${pitch}]; }`;
// the same stand with the yaw counted from the sun (0: towards it)
const sun = (dy, off, pitch) => `(G) => { const s = G.Walk.w.meta.spawn, S = G.Sky.sun; return [s.x, s.z - 20, s.y + ${dy}, Math.atan2(S[0], S[2]) + ${off}, ${pitch}]; }`;
// the nearest place at dy over the home that is in the open air with a cloud within 1500 cells ahead: between the clouds
const between = dy => `(G) => { const s = G.Walk.w.meta.spawn, X = G.Wx, y = s.y + ${dy};
  for (let r = 0; r < 4000; r += 100) for (let a = 0; a < 6.28; a += .4) { const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
    for (let yaw = 0; yaw < 6.28; yaw += .5) { const t = X.cast(x, y, z, Math.sin(yaw), 0, Math.cos(yaw), 1500); if (t > 500 && X.cast(x, y, z, Math.sin(yaw + .6), 0, Math.cos(yaw + .6), 300) < 0 && X.cast(x, y, z, Math.sin(yaw - .6), 0, Math.cos(yaw - .6), 300) < 0) return [x, z, y, yaw, -.05]; } }
  return [s.x, s.z, y, 0, 0]; }`.replace(/\n/g, ' ');
const mode = m => `G.Wx.hold = 0; G.Wx.bolts.length = 0; G.Wx.setMode(${m}); 1`;
const day = t => `G.Walk.dayT = ${t}; G.Sky.t = null; 1`;
export default {
  start: ['size:900,560', ...game({ ...TOWN, site: ['town'] }, 20261129), LOAD, 'wait:8000'],
  shots: [
    { name: 'clouds-street', title: 'Clouds from the street: bodies of voxels with a base, sides and sunlit tops', note: 1, steps: [mode(2), day(400), ...view(at(0, -20, 6, 3.14, .45), 2, 10000)] },
    { name: 'clouds-between', title: 'Between the clouds: fly up to one and around it', note: 2, steps: [mode(2), day(400), ...view(between(820), 0, 10000)] },
    { name: 'clouds-above', title: 'Above the clouds: the land shows through the gaps', note: 2, steps: [mode(2), day(400), ...view(at(0, -20, 1500, 3.14, -.35), 0, 10000)] },
    { name: 'clouds-sunset', title: 'A low sun lights the sides and the bases warm, the shade turns violet', note: 3, steps: [mode(2), day(1040), ...view(sun(6, .7, .35), 2, 10000)] },
    { name: 'clouds-sunset-above', title: 'Sunset over the clouds', note: 3, steps: [mode(2), day(1040), ...view(sun(1100, 2.3, -.15), 0, 10000)] },
    { name: 'clouds-world', title: 'The weather of the world itself: heaps of cumulus over the town', note: 1, steps: [mode(0), day(400), ...view(at(0, -20, 6, 1.2, .3), 2, 10000)] },
    { name: 'clouds-storm-above', title: 'Over a thunderstorm: the top of the deck', note: 2, steps: [mode(4), day(400), ...view(at(0, -20, 1700, 3.14, -.3), 0, 10000)] },
  ],
};
