// build 613: the weather of a point is the same at every distance (19_wx.js, 25_wx.js): the shadow, the rain and the clouds
// themselves reach the edge of the view, on the meshes and on the ray of the far horizon alike
import { game, TOWN, LOAD } from './lib.mjs';
const put = (up, yaw, pitch) => `(()=>{ const W = G.Walk, p = W.p, s = W.w.meta.spawn; G.Quality.lock = 7; W.night = false; W.dayT = 400; G.Sky.t = null; p.fly = true; window.PUT = () => { p.x = s.x; p.z = s.z; p.y = s.y + ${up}; p.vy = 0; p.yaw = ${yaw}; p.pitch = ${pitch}; }; PUT(); if (!W.up0) { W.up0 = W.update.bind(W); W.update = dt => { W.up0(dt); PUT(); }; } return 1 })()`;
const mode = m => `G.Wx.hold = 0; G.Wx.bolts.length = 0; G.Wx.setMode(${m}); 1`;
export default {
  start: ['size:1180,820', ...game({ ...TOWN, site: ['town'] }, 20261129), put(700, 2.2, -.16), LOAD, 'wait:20000', LOAD, 'wait:10000'],
  shots: [
    { name: 'far-clear', title: 'A clear day from 140 m up: the land to the horizon in the sun', note: 1, steps: [mode(1), 'wait:8000'] },
    { name: 'far-rain', title: 'The same view under rain all over: the far land is as dark and as wet as the near land, to the edge of the view', note: 2, steps: [mode(3), 'wait:10000'] },
    { name: 'far-clouds', title: 'Fair-weather clouds: they and their shadows go on to the horizon', note: 4, steps: [mode(2), 'wait:10000'] },
  ],
};
