// v164: the neighbours live one life on every device (src/game/81_net.js, lifeOut / lifeIn). The picture shows the owner's side with a second
// player near; the real thing, with two browsers that compare the lives of a family, is played by tools/net.test.mjs
import { game, TOWN } from './lib.mjs';
export default {
  start: [...game(TOWN, 20261129, true), 'wait:4000'],
  shots: [
    { name: 'neighbours-one-life', title: 'Playing together: the owner decides for the neighbours nearby, the guest replays the same plans (what they do is on the card of a neighbour)', steps: ['G.Net.open(); 1', 'until:G.Net.role === "host"', `(()=>{ const N=G.Net,W=G.Walk,p=W.p; N.addPlayer({id:1,u:'U1',n:'Mila',z:'🐼',me:{h:1}}); const a=new Float32Array(9); a[1]=p.x+6; a[2]=p.y; a[3]=p.z-8; N.players.get(1).to=a; N.close&&0; N.ui(); return 1 })()`, 'until:[...G.Life.fams.values()].some(f => f.ready)', `(()=>{ const f=[...G.Life.fams.values()].find(f=>f.ready), a=f.mem.find(m=>!m.hide)||f.mem[0]; G.Who.open(null,a); return 1 })()`, 'wait:5000'] },
  ],
};
