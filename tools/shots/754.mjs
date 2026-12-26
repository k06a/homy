// Build 754: a lake of the top beside a street of a town of the basin stands behind a bank, the street is dry; a junction beside a railway
// lies at the height of the tracks, so the road crosses them on the level. (Before: half of the street lay under the lake and the other half
// had the lake beside it as a wall; the road went over the tracks by a bridge its ramp was too short for.)
import { LOAD, game } from './lib.mjs';
const P = { type: 'cottage', biome: 'meadow', town: 1 };
const cam = (x, z, up, dx, dz, pitch) => `(()=>{ const W = G.Walk, p = W.p, T = W.w.T; W.night = false; W.dayT = 420; G.Wx.hold = 0; G.Wx.setMode(1); G.Fp.on = false; if (!p.fly) W.act('fly');
  T.q = 0; const y = T.at(${x}, ${z}); clearInterval(window.CI); const set = () => Object.assign(p, { x: ${x} + ${dx}, z: ${z} + ${dz}, y: y + ${up}, vy: 0, yaw: Math.atan2(${-dx}, ${-dz}), pitch: ${pitch} }); set(); window.CI = setInterval(set, 5); return [T.lx, T.lz, y, T.wl].join(' '); })()`;
const at = (...a) => [cam(...a), 'wait:4000', LOAD, 'wait:6000', LOAD, 'wait:4000'];
export default { scenes: [
  { id: 'lake', dpr: 2, start: game({ ...P, site: ['cliff', 'lake'] }, 20261129), shots: [{ name: 'lake-bank', note: 1, title: '🏞 A lake above a town street is held by a bank', steps: at(1170, 2520, 46, 10, -70, -.45) }] },
  { id: 'junction', dpr: 2, start: game({ ...P, site: ['river'] }, 99), shots: [{ name: 'junction-tracks', note: 3, title: '🚧 A junction beside a railway lies at the height of the tracks', steps: at(-3455, 1610, 52, 80, 20, -.5) }] },
] };
