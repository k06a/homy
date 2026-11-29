// v87: the neighbours of the home street get the card and the follow camera, carry the shopping home
import { game, TOWN } from './lib.mjs';
const run = (n, until = '0') => `(()=>{const W=G.Walk; let i=0; for(;i<${n};i++){W.update(1/30); G.Who.tick(1/30,W.p); if(${until}) break} for(let k=0;k<45;k++){W.update(1/30); G.Who.tick(1/30,W.p)} const a=G.Who.ag; if(a) W.p.yaw=a.yaw+2.6; return i})()`;
export default {
  start: game(TOWN, 20261129),
  shots: [
    { name: 'neighbour-card', title: 'A neighbour of the home street: the card with what they and the family are doing, and the follow camera', steps: [
      'wait:10000', run(150), `(()=>{const L=G.Life,a=G.Town.ppl.find(c=>c.fam&&!L.inHouse(c.fam,c.x,c.z))||G.Town.ppl.find(c=>c.fam)||[...L.fams.values()].filter(f=>f.ready).flatMap(f=>f.mem)[0]; if(!a) return 0; L.tap(a); G.Who.follow(true); G.Who.d=12; return a.name})()`, run(60), 'wait:5000'] },
    { name: 'neighbour-bag', title: 'A neighbour walks home from the shop with a bag', steps: [
      `(()=>{const L=G.Life,sh=L.shops; L.shops=x=>{const o=sh.call(L,x); return o.length?o:sh.call(L,x+352)}; for(const f of L.fams.values()) if(f.ready&&L.shops(f.door.x).length) for(const a of f.mem) if(!a.hide&&a.role!=='k'&&!L.asleep(a)){L.set(a,[]); L.plan(a,'shop'); G.Who.open(null,a); G.Who.on=false; G.Who.follow(true); G.Who.d=11; return a.name} return 0})()`, run(9000, 'G.Life.bags.length'), 'wait:5000'] },
  ],
};
