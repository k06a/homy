// Build 797: the halo of a small lamp is steady while the eye moves (Halo, 20_hdr.js); tools/air.test.mjs PART=halo
import S from './372.mjs';
export default {
  start: S.start,
  shots: [
    { name: 'night-street', note: 0, title: '✨ A street at night: the halos of the lamps shine steadily as you walk', steps: ['night(23)', `(()=>{ const W = G.Walk, p = W.p; G.Quality.lock = 6; Object.assign(p, { x: -60, z: -13.5, yaw: Math.PI / 2, pitch: 0, vy: 0 }); return 1; })()`, 'wait:14000'] },
  ],
};
