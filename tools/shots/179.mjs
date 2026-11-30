// v179: friends (src/game/83_pals.js). One page cannot show two devices: the list and the card are filled by hand here;
// two browsers where one really asks the other to join are tools/net.test.mjs
import { game, TOWN } from './lib.mjs';
const FILL = `(()=>{ const P=G.Pal; P.start=()=>Promise.resolve(); P.linked=()=>true; P.send=()=>{}; P.save=()=>{}; const L=P.load(); L.clear(); P.on.clear(); P.asks.clear();
  [['U1','Mila','🐼',1],['U2','Tim','🦊',2],['U3','Sofia','🐸',3],['U4','Leo','🐨',9]].forEach(([u,n,z,d])=>L.set(u,{u,n,z,xk:'x'.repeat(88),t:Date.now()-d*864e5,w:''}));
  P.on.set('U1',{t:1e12,w:'Mila’s house',s:2,g:1}); P.on.set('U2',{t:1e12,w:'',s:0,g:0}); return L.size })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), 'wait:3000'],
  shots: [
    { name: 'friends-list', title: 'Friends: the people you have played with, who of them is in the game now, and the button to ask to join', steps: [FILL, 'G.Pal.open(); 1', 'wait:800'] },
    { name: 'friend-asks-to-join', title: 'A friend asks to join: a card on your screen, nothing happens before you answer', steps: [FILL, 'G.Pal.close(); G.Pal.asks.set("U2", 1e12); G.Pal.ui(); 1', 'wait:800'] },
  ],
};
