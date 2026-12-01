// v222: stop and look: while the camera stands still, the view grows up to twice as far
import { game, view } from './lib.mjs';
const SB = b => `(()=>{ G.Quality.lock=5; G.Quality.sb=${b}; return 1 })()`;
export default {
  start: [...game({ site: ['lake'] }, 323441721), 'wait:3000'],
  shots: [
    { name: 'moving', title: 'Moving: the usual view distance', steps: [SB(1), ...view('G=>[0,0,500,1.0,-.12]', 0, 60000)] },
    { name: 'standing-still', title: 'After a few seconds of standing still: the view reaches twice as far', steps: [SB(2), 'wait:90000'] },
  ],
};
