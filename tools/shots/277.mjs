// v277: playing from above steers like the body or the seat: ↑ forward where it faces, ← → turn, on foot and at the wheel
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const PLAY = `(()=>{ const B = G.BigMap; if (!B.on) G.Walk.act('bmplay'); else if (!B.play) B.setPlay(true); return 1 })()`;
const DRIVE = keys => `(()=>{ const W = G.Walk, p = W.p, c = G.Town.cars.filter(c => c.kind === 'car' && c.mode !== 'cop' && c.units.length === 1).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!c) return 0; p.x = c.x; p.z = c.z; p.y = c.y; G.Drive.enter({ u: c, n: 0, now: 1 }); W.keys = ${JSON.stringify(keys)}; return 1 })()`;
export default {
  scenes: [
    { id: 'tank', w: 900, h: 600, start: [...game(P, 20261129, true), PLAY, 'wait:30000'], shots: [
      { name: 'play-hint', title: 'The hint of play from above: ↑ forward where you face, ↓ back, ← → turn, on foot and driving', steps: [`(()=>{ G.BigMap.hint(); return 1 })()`, 'wait:600'] },
      { name: 'play-drive-arc', title: 'At the wheel: ↑ and ← held, the car drives forward along its nose in a left arc', steps: [DRIVE({ ArrowUp: true, ArrowLeft: true }), 'wait:6000'] },
    ] },
  ],
};
