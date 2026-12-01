// the world core, step 4: the land that loads is meshed by the Rust core in a worker of its own. A flight over fresh land and a look
// down at it: the land loads frame by frame (an update with a few ms, then the page breathes and the worker answers), as in the game
import { game, TOWN, LOAD } from './lib.mjs';
// fly to (x, z), up cells over the ground, and let the land load the way frames load it; the log gets how many chunks the worker meshed
const FLY = (x, z, yaw, pitch, up) => `(async()=>{ const W = G.Walk, p = W.p, w = W.w; W.night = false; if (!p.fly) W.act('fly'); G.Fp.on = false; G.MeshW.cnt = 0; G.MeshW.over = 0;
  const put = () => Object.assign(p, { x: ${x}, z: ${z}, y: w.T.at(${x}, ${z}) + ${up}, vy: 0, yaw: ${yaw}, pitch: ${pitch} }); put(); w.fogR = G.Quality.view();
  const t = performance.now(); while (performance.now() - t < 60000) { put(); w.update(p.x, p.y, p.z, 8, w.fx, w.fz); if (w._idle && !G.MeshW.n) break; await new Promise(r => setTimeout(r, 4)); }
  return ['worker meshed', G.MeshW.cnt, 'chunks, refused', G.MeshW.over, 'times when it had enough in hand'].join(' ') })()`.replace(/\n/g, ' ');
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'mesher-flight', title: 'Half a kilometre out, over a village never seen before: all of the land that loaded here (some 2200 chunks) was meshed in a worker by the Rust core, the main thread only handed the blocks over (35 to 50% of its meshing time is gone, the copy of the blocks is what is left)', steps: [FLY(2600, 600, 1.2, -.3, 220), LOAD, 'wait:6000'] },
    { name: 'mesher-down', title: '700 m out, looking down on a snowy forest that just loaded (some 4900 chunks from the worker): the same blocks and faces as the main thread makes them, checked chunk by chunk (tools/meshw.test.mjs: 9984 chunks, no difference)', steps: [FLY(3400, -900, 2.0, -1.0, 120), LOAD, 'wait:6000'] },
  ],
};
