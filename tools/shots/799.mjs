// Build 799: a plant in the water is trodden whole and the water closes where it stood (Land.still, tools/reedway.test.mjs):
// a lane walked through the reeds of a lake, at night and by day
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 1, site: ['lake', 'forest'], biome: 'meadow', trees: 1 }, X = 36, Z = -132;
const stand = t => `(()=>{ const W = G.Walk, p = W.p; G.Wx.take(1); G.Quality.lock = 5; W.night = ${t > 1080}; W.dayT = ${t}; p.fly = true; const put = () => { Object.assign(p, { x: ${X}, z: ${Z - 7}, y: 66, vy: 0, yaw: 0, pitch: -.62 }); }; put(); clearInterval(window.hold); window.hold = setInterval(put, 20); return 1 })()`;
const walk = `(()=>{ const L = G.Walk.w; for (let x = ${X - 1}; x <= ${X + 1}; x++) for (let z = ${Z - 5}; z < ${Z + 6}; z++) G.Grass.mark(x, Math.floor(L.T.at(x, z)), z, G.Life.T, 1, 0); return 1 })()`;
export default { start: game(P, 5), shots: [
  { name: 'reeds-walked-night', note: 1, title: '🌙 Reeds of a lake at night, a lane walked through them', steps: [stand(1200), 'wait:25000', LOAD, walk, 'wait:12000'] },
  { name: 'reeds-walked-day', note: 1, title: '🌾 The same lane by day', steps: [stand(200), 'wait:6000', walk, 'wait:12000'] },
] };
