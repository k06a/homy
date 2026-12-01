// v303: on foot the joystick of play from above is of the screen: the body runs where the finger drags it (the keys stay those of the body)
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const PLAY = `(()=>{ const B = G.BigMap; if (!B.on) G.Walk.act('bmplay'); else if (!B.play) B.setPlay(true); return 1 })()`;
// to the street in front of the house (the nearest street car's place), then a finger drags the stick down and to the right
const STREET = `(()=>{ const W = G.Walk, p = W.p, c = G.Town.cars.filter(c => c.kind === 'car').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (c) { p.x = c.x + 6; p.z = c.z; p.y = c.y + 1; } p.yaw = Math.PI; return 1 })()`;
const DRAG = `(()=>{ const B = G.BigMap; B.stick(7, 600, 420); B.stick(7, 640, 460); return 1 })()`;
export default {
  scenes: [
    { id: 'stick', w: 900, h: 600, start: [...game(P, 20261129, true), PLAY, 'wait:30000'], shots: [
      { name: 'play-hint-touch', title: 'The touch hint: on foot you run where you drag the joystick; driving, up is the gas, down reverse, the sides steer', steps: [`(()=>{ G.BigMap.hint(); return 1 })()`, 'wait:1000'] },
      { name: 'play-stick-run', title: 'The joystick dragged down and to the right: the body (facing up a moment ago) turned and runs down-right on the screen', steps: [STREET, 'wait:3000', DRAG, 'wait:8000'] },
    ] },
  ],
};
