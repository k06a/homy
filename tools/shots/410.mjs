// build 408: what the green-tests work changed that can be seen: snow on the tree crowns of the snowy land again (a helper hid the
// tree in build 364), and the strands of tropical trees hang from a leaf (gw 51) instead of from the air
import { game, LOAD } from './lib.mjs';
const SNOW = { type: 'north', floors: 1, beds: 2, baths: 1, site: ['lake', 'forest'], biome: 'snow', trees: 2, flowers: 0, garden: 1, fence: 1, furnish: 1 };
const TROPIC = { type: 'any', floors: 1, beds: 2, baths: 1, site: ['town', 'forest'], biome: 'tropic', trees: 2, garden: 1, furnish: 1 };
// the eye at a height over the ground some cells off the spawn, looking back at it and down
const look = (dx, dz, up, pitch) => `(()=>{ const W = G.Walk, p = W.p, s = W.w.meta.spawn, x = s.x + ${dx}, z = s.z + ${dz}, y = W.w.T.at(x, z) + ${up};
  G.Quality.lock = 5; G.Fp.on = false; G.Wx.hold = 0; G.Wx.setMode(1); W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; W.eyeY = y;
  p.yaw = Math.atan2(s.x - x, s.z - z); p.pitch = ${pitch}; return 1; })()`.replace(/\n/g, ' ');
export default { scenes: [
  { id: 'snow', w: 1280, h: 800, dpr: 1, start: [...game(SNOW, 777777), LOAD, 'wait:6000'], shots: [
    { name: 'snow-crowns', note: 1, title: 'Snow lies on the crowns of the trees in the snowy land again', steps: [look(70, 70, 45, -.45), LOAD, 'wait:15000'] },
  ] },
  { id: 'tropic', w: 1280, h: 800, dpr: 1, start: [...game(TROPIC, 144965597), LOAD, 'wait:6000'], shots: [
    { name: 'tropic-strands', note: 2, title: 'Lianas hang from the leaves of their clump, none hangs in the air', steps: [look(40, 50, 22, -.25), LOAD, 'wait:15000'] },
  ] },
] };
