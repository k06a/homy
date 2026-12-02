// v357: playing from above (🎮) the side arrows turn the body itself: it faces the player's own turn (Walk.meTick), so ← → turn it where
// it stands, ↑ walks where it faces and ↓ walks it backwards facing ahead. Close in over the street in front of the house
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const PLAY = `(()=>{ const B = G.BigMap; if (!B.on) G.Walk.act('bmplay'); else if (!B.play) B.setPlay(true); B.pz = .3; return 1 })()`;
// on the sidewalk by the nearest street car, facing up the screen (north)
const STREET = `(()=>{ const W = G.Walk, p = W.p, c = G.Town.cars.filter(c => c.kind === 'car').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (c) { p.x = c.x + 6; p.z = c.z; p.y = c.y + 1; } p.yaw = Math.PI; for (let i = 0; i < 30; i++) { W.update(1 / 30); W.meTick(1 / 30); } return 1 })()`;
// keys held for s seconds of game time, frame by frame as the game runs them
const hold = (keys, s) => `(()=>{ const W = G.Walk; W.keys = ${JSON.stringify(keys)}; for (let i = 0; i < ${s} * 30; i++) { W.update(1 / 30); W.meTick(1 / 30); } W.keys = {}; for (let i = 0; i < 6; i++) { W.update(1 / 30); W.meTick(1 / 30); } return 1 })()`;
export default {
  scenes: [
    { id: 'turn', w: 900, h: 600, start: [...game(P, 20261129, true), PLAY, 'wait:30000', STREET, 'wait:15000'], shots: [
      { name: 'arrows-start', title: 'Playing from above: the body stands facing up the screen', steps: ['wait:3000'] },
      { name: 'arrows-right', title: '→ held for half a second: the body turned to its right where it stands (it now faces right on the screen)', steps: [hold({ ArrowRight: true }, .5), 'wait:8000'] },
      { name: 'arrows-forward', title: '↑ then: the body walks where it faces', steps: [hold({ ArrowUp: true }, 1), 'wait:8000'] },
      { name: 'arrows-back', title: '↓: it walks backwards and keeps facing ahead (it used to turn round)', steps: [hold({ ArrowDown: true }, 1), 'wait:8000'] },
    ] },
  ],
};
