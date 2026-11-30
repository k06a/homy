// an island with a ferry instead of the bridge: quays, the timetable, two ferrymen in shifts
import { game, view } from './lib.mjs';
const hour = h => `(()=>{ G.Walk.dayT = (${h} - 7) / 14 * 1080; return 1 })()`;
export default {
  start: game({ site: ['island'], biome: 'meadow', ferry: 1 }, 3),
  shots: [
    { name: 'ferry-at-the-quay', title: 'The ferry at the mainland quay, the ferryman at the wheel', steps: [hour(9.1), ...view(`G=>{const F=G.Walk.w.T.fer; return [F.xm+F.e*30, -20, 67, -F.e*Math.PI/2, -.1]}`, 0, 40000)] },
    { name: 'ferry-crossing', title: 'The ferry on its way to the island', steps: [hour(9.85), ...view(`G=>{const F=G.Walk.w.T.fer; return [(F.xi+F.xm)/2, -150, 130, 0, -.6]}`, 0, 25000)] },
    { name: 'ferry-shift-change', title: 'The change of shifts at the quay with the turning place', steps: [hour(12.2), ...view(`G=>{const F=G.Walk.w.T.fer; return [F.xm+F.e*60, -40, 80, -F.e*2.2, -.45]}`, 0, 25000)] },
  ],
};
