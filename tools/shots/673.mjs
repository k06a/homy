// Build 673: a cloud hides the sun behind it (20_gl.js FS_SKY: the far haze of a cloud takes the air, not the finished sky with
// its disc). The camera looks at the sun through a rain deck, and at the sun between heaps of cumulus.
import { game, view, LOAD } from './lib.mjs';
const sun = `(G) => { const s = G.Walk.w.meta.spawn, S = G.Sky.sun; return [s.x, s.z - 20, s.y + 6, Math.atan2(S[0], S[2]), Math.asin(S[1]) - .15]; }`;
const mode = m => `G.Wx.hold = 0; G.Wx.bolts.length = 0; G.Wx.setMode(${m}); 1`;
const day = t => `G.Walk.dayT = ${t}; G.Sky.t = null; 1`;
export default {
  start: ['size:900,560', ...game({ site: ['meadow'], biome: 'meadow' }, 20261129), LOAD, 'wait:8000'],
  shots: [
    { name: 'sun-behind-deck', title: 'The sun behind a rain deck: no disc on the cloud', note: 1, steps: [mode(3), day(250), ...view(sun, 0, 8000)] },
    { name: 'sun-between-heaps', title: 'The sun among heaps of cumulus: it shines only in the gaps', note: 1, steps: [mode(2), day(250), ...view(sun, 0, 8000)] },
    { name: 'sun-low-behind-heaps', title: 'A low sun behind the clouds: they stand dark against its glow, far ones melt into it', note: 1, steps: [mode(2), day(1040), ...view(sun, 0, 8000)] },
  ],
};
