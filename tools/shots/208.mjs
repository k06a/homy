// v208: traffic and delay by player (Net.stat in src/game/81_net.js). One browser has nobody to connect to, so the players and
// the numbers of their links are put up by hand; real links (an owner and guests, the two ends counting the same bytes, a guest
// reaching another guest through the owner) are played by tools/net.test.mjs and tools/voice.test.mjs
import { game, TOWN } from './lib.mjs';
const PEOPLE = `(()=>{ const N=G.Net,W=G.Walk,p=W.p; localStorage.setItem('hsh.nick', JSON.stringify('Anton')); [[1,'Mila','🐼',14,22],[2,'Tim','🦖',-16,30],[3,'Zoe','🦩',300,500]].forEach(([id,n,z,dx,dz])=>{ N.addPlayer({id,u:'U'+id,n,z,me:{h:id}}); N.roster.set('U'+id,{u:'U'+id,n,z,me:N.players.get(id).me,t:Date.now(),ro:false,id}); const a=new Float32Array(9); a[1]=p.x+dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw); a[2]=p.y; a[3]=p.z-dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw); a[4]=p.yaw+Math.PI; N.players.get(id).to=a; });
  N.roster.set('U9',{u:'U9',n:'Leo',z:'🐨',me:{h:9},t:Date.now()-864e5,ro:false,id:0});
  const T={p1:{ms:8,up:3.1e6,dn:412e3,via:0},p2:{ms:46,up:14.6e6,dn:2.2e6,via:0},p3:{ms:183,up:1.9e6,dn:96e3,via:0}}; N.statPoll=()=>{}; N.stat=q=>q&&q.pl?T[q.k]:null; N.ui(); N.statUi(); return 1 })()`;
const SEL = k => `G.Net.sel=${JSON.stringify(k)}; G.Net.ui(); 1`;
export default {
  start: [...game(TOWN, 20261129, true), 'wait:4000', 'G.Walk.p.pitch=-.08; G.Net.open(); 1', 'until:G.Net.role === "host"', 'G.Net.close(); 1', PEOPLE, 'wait:6000'],
  shots: [
    { name: 'traffic-and-ping-list', title: 'Under every player of the list: the delay to them and the traffic exchanged with them in this game. Those who are not in the game have no line', steps: [SEL(''), 'wait:2000'] },
    { name: 'traffic-and-ping-menu', title: 'The menu of a player splits the traffic: ↑ sent to them, ↓ received from them', steps: [SEL('p2'), 'wait:2000'] },
  ],
};
