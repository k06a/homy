// v260: on the map the arrows are those of the screen, at the wheel too: a car facing west with → held brakes and backs up east
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const PLAY = `(()=>{ const B = G.BigMap; if (!B.on) G.Walk.act('bmplay'); else if (!B.play) B.setPlay(true); return 1 })()`;
const DRIVE = key => `(()=>{ const W = G.Walk, p = W.p, c = G.Town.cars.filter(c => c.kind === 'car' && c.mode !== 'cop' && c.units.length === 1).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!c) return 0; p.x = c.x; p.z = c.z; p.y = c.y; G.Drive.enter({ u: c, n: 0, now: 1 }); W.keys = { ${key}: true }; return 1 })()`;
export default {
  scenes: [
    { id: 'keys', w: 900, h: 600, start: [...game(P, 20261129), PLAY, 'wait:30000'], shots: [
      { name: 'play-arrow-right', title: '→ held at the wheel of a car facing west: up is up on the map, so it brakes and backs up to the east', steps: [DRIVE('ArrowRight'), 'wait:40000'] },
    ] },
  ],
};
