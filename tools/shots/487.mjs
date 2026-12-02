// build 487: a world whose railway loop had one town left and no side of it that the grade suits was planned for ever (Rail.make,
// 35_track.js): the game froze while it made the world. The world of the report loads and shows its town.
import { game, TOWN, view } from './lib.mjs';
const W = +(process.env.SW || 1280), H = +(process.env.SH || 800);
export default { scenes: [
  { id: 'railhang', w: W, h: H, dpr: 1, start: game(TOWN, 20261146), shots: [
    { name: 'world-20261146', title: 'The world 20261146 with a house in a town is made and can be entered: the game froze for good while it planned the railway of the region next to it', steps: [...view(`G => { const s = G.Walk.w.meta.spawn; return [s.x - 70, s.z - 90, 150, .66, -.5]; }`, 2, 20000, true)] },
  ] },
] };
