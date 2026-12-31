// Build 788: what gives way to a body does not hold the eye (Land.eyeRay, tools/eyeway.test.mjs): the camera behind the back among
// the reeds of a pond stays where it is set, and the walker stands on the ground among the glowing flowers of a wood, not on their stems.
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', site: [], biome: 'meadow', trees: 2, town: 1, lot: 5, area: 3 };
const stand = (x, z, yaw, pitch, zoom) => [`(()=>{ const W = G.Walk, p = W.p, w = W.w; if (p.fly) W.act('fly'); G.Wx.take(1); G.Quality.lock = 5; Object.assign(p, { x: ${x}, z: ${z}, y: w.T.at(${x}, ${z}) + 3, vy: 0, yaw: ${yaw}, pitch: ${pitch} }); W.setZoom(${zoom}); return 1 })()`, 'wait:20000', LOAD, 'wait:12000'];
export default {
  start: game(P, 323441721),
  shots: [
    { name: 'reeds-behind', note: 1, title: '🎥 The camera behind the back among the reeds of a pond', steps: stand(80, -327, .7, -.2, .4) },
    { name: 'wood-flowers', note: 2, title: '🌸 Among the glowing flowers of a wood', steps: stand(909.5, -424, 0, -.35, .25) },
  ],
};
