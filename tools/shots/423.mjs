// build 423: the far levels of the land stand at the height of the exact voxels (Land.lodData: the top cell is floor(h) - 1, as gen fills it)
import S from './372.mjs';
// the exact voxels of the tiles ahead of the car are held back (as on a fast drive before they are built), so the 0.4 m far level
// meets them right in the beam of the head lights
const CUT = '(()=>{ const w = G.Walk.w, f = w.fineReady.bind(w); w.fineReady = (tx, tz) => tx >= 0 && tx < 4 ? false : f(tx, tz); return 1 })()';
export default {
  start: S.start,
  shots: [
    { name: 'night-road-seam', title: 'Night, head lights on the street where the exact voxels end and the far level of the land begins (held back here as on a fast drive): no step across the road any more, the light runs on', steps: ['car("car", -60, -13.5, Math.PI / 2, 901)', 'night(23)', 'go(40, -.6)', CUT, 'cam(Math.PI / 2, -.35, .5)', 'wait:25000'] },
    { name: 'night-road-seam-low', title: 'The same from behind the car, lower', steps: ['cam(Math.PI / 2, -.12, .35)', 'wait:20000'] },
  ],
};
