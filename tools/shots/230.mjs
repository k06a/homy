// v230: the far ground of hilly tiles as one sloped surface of pixel-sized cells
import { game, view } from './lib.mjs';
export default {
  start: [...game({ site: ['lake'] }, 323441721), `(()=>{ G.Quality.lock=5; return 1 })()`],
  shots: [
    { name: 'far-slopes', title: 'From 240 m up: the far hills are sloped cells smaller than a pixel, the same picture with a third of the triangles', steps: view('G=>[0,0,1200,1.0,-.5]', 0, 120000) },
  ],
};
