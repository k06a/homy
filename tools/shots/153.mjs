// v153: the neighbours are put together from the same parts as the player's character
import { game, TOWN } from './lib.mjs';
// a line-up in front of the camera: n people in rows, the kinds in turn
const line = (seed, rows) => `(()=>{const L=G.Life,P=G.Ppl,p=G.Walk.p,R=G.RNG(${seed}),K=[['a','m'],['k','f'],['o','m'],['a','f'],['k','m'],['o','f']]; P.show.length=0;
  for(let r=0;r<${rows};r++) for(let i=0;i<8;i++){const [ro,sx]=K[(i+r*2)%6], c=L.person(R,ro,sx,R.pick(['#f2c9a0','#e0ac7e','#9a6440','#6e4630']),p.x-14+i*4+r*1.3,p.z-17-r*5); c.y=p.y+r*2.2; c.yaw=.25-i*.07; c.gait=0; P.show.push(c)} return P.m.size})()`;
export default {
  start: [...game(TOWN, 20261129), `(()=>{const p=G.Walk.p; G.Walk.night=false; p.fly=false; p.x=20; p.z=-20; p.y=66; p.yaw=3.14; p.pitch=-.05; return 1})()`, 'wait:4000'],
  shots: [
    { name: 'neighbours-line-up', title: 'Neighbours are put together from the same parts as the player: 24 people in a row, no two alike', steps: [line(11, 3), 'wait:9000'] },
    { name: 'neighbours-another-two-dozen', title: 'Another two dozen: kids, teenagers, adults and grandparents each have their own range of hair, hats, glasses and clothes', steps: [line(4242, 3), 'wait:9000'] },
  ],
};
