// the world core, step 5: the columns of exact voxels that load are generated in the workers (the same JS generator, the page's palette),
// meshed in the mesher worker, and the main thread only joins them. A flight over fresh land, frames as in the game; the log gets the counts
import { game, TOWN, LOAD } from './lib.mjs';
const FLY = (x, z, yaw, pitch, up) => `(async()=>{ const W = G.Walk, p = W.p, w = W.w; W.night = false; if (!p.fly) W.act('fly'); G.Fp.on = false; w.genN = 0; G.MeshW.cnt = 0; G.GENW.here = G.GENW.no = 0;
  const put = () => Object.assign(p, { x: ${x}, z: ${z}, y: w.T.at(${x}, ${z}) + ${up}, vy: 0, yaw: ${yaw}, pitch: ${pitch} }); put(); w.fogR = G.Quality.view();
  const t = performance.now(); while (performance.now() - t < 60000) { put(); w.update(p.x, p.y, p.z, 8, w.fx, w.fz); if (w._idle && !G.MeshW.n) break; await new Promise(r => setTimeout(r, 4)); }
  return ['workers generated', w.genN, 'columns, the page', G.GENW.here + G.GENW.no, '; the mesher worker meshed', G.MeshW.cnt, 'chunks'].join(' ') })()`.replace(/\n/g, ' ');
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'gen-flight', title: 'Six hundred metres out over land never seen before: every column here was generated in a worker (the same generator, block for block the same as the page makes, tools/genw.test.mjs) and meshed in another; the main thread spends about a third less on loading land', steps: [FLY(-3000, 900, -1.9, -.3, 200), LOAD, 'wait:6000'] },
    { name: 'gen-street', title: 'Along the street of the house: the lots of the neighbours and the shops are still built on the main thread (their houses come from the catalog), everything around them comes from the workers', steps: [FLY(-700, 260, 1.4, -.45, 110), LOAD, 'wait:6000'] },
  ],
};
