// Build 791: the light in the air (Shaft), the bloom that adds as light (Glare), the tone of the hour (Tone); tools/air.test.mjs
import { game, LOAD, TOWN } from './lib.mjs';
import S from './372.mjs';
import N from './neon.mjs';
const LIB = S.start[S.start.length - 3], SIGNS = N.scenes[0].start.find(s => s.startsWith('window.night'));
// a clearing of the wood at hour h, the eye turned a little off the sun
const wood = (h, dy, pt) => [`(()=>{ const W = G.Walk, p = W.p; G.Quality.lock = 6; G.Fp.on = false; G.Wx.mode = 1; G.Wx.dirty = true; night(${h}); const L = G.Sky.L; if (!p.fly) W.act('fly'); Object.assign(p, { x: 124, z: 84, y: 67.7, vy: 0, yaw: Math.atan2(L[0], L[2]) + ${dy}, pitch: ${pt} }); return 1 })()`, LOAD, 'wait:20000'];
export default {
  scenes: [
    { id: 'wood', start: [...game({ site: ['forest'], biome: 'meadow', trees: 2 }, 21), LIB], shots: [
      { name: 'wood-morning', note: 1, title: '🌅 Rays of the sun through the crowns in the morning', steps: wood(9.3, .35, .25) },
      { name: 'wood-sunrise', note: 3, title: '🎨 The same clearing at sunrise', steps: wood(7.2, .35, .12) },
    ] },
    { id: 'car', start: S.start, shots: [
      { name: 'beams', note: 2, title: '🚗 The head lights of a car seen from ahead: cones of light in the air', steps: ['car("car", -60, -13.5, Math.PI / 2, 901)', 'night(23)', 'go(30, -.4)', 'go(30, 0)', 'cam(-Math.PI / 2 - .35, -.12, .45)', 'wait:20000'] },
    ] },
    { id: 'neon', start: [...game({ ...TOWN, site: ['town'] }, 20261129), SIGNS, 'wait:3000'], shots: [
      { name: 'neon', note: 2, title: '🌃 A neon sign with its halo', steps: ['(()=>{ G.Quality.lock = 6; G.Fp.on = false; return signs().length })()', 'night(23)', 'look(0,24,1,3)', LOAD, 'wait:22000'] },
    ] },
  ],
};
