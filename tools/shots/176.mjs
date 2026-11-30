// v176: the animals are shared when playing together (src/game/81_net.js, faOut / faIn). One page cannot show two devices: the picture is
// shy animals running from another player; two browsers that compare their animals are tools/net.test.mjs
import { game, TOWN } from './lib.mjs';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), 'wait:4000'],
  shots: [
    { name: 'animals-run-from-a-player', title: 'Playing together: the animals are the same on every device, and the shy ones run from whichever player is the nearest', steps: ['G.Net.open(); 1', 'until:G.Net.role === "host"', 'G.Net.close(); 1',
      `(()=>{ const N=G.Net,W=G.Walk,p=W.p,F=G.Fauna,L=G.Lib.byId; p.fly=true; p.x=66; p.z=-52; p.y=82; p.yaw=Math.atan2(-22,-16); p.pitch=-.5; N.addPlayer({id:1,u:'U1',n:'Mila',z:'🐼',me:{h:1}}); const a=new Float32Array(9); a[1]=44; a[2]=64; a[3]=-70; N.players.get(1).to=a; N.ui(); window.MX=[44,-70]; return 1 })()`, 'wait:6000',
      `(()=>{ const F=G.Fauna,L=G.Lib.byId, it=L.rabbit||L.hare||L.deer||L.sheep, out=[]; for(let i=0;i<5;i++){ const an=i*1.3, x=MX[0]+Math.cos(an)*7, z=MX[1]+Math.sin(an)*7, y=F.drop(x,80,z); if(y==null) continue; const c=F.make(it,x,y,z,an,null,false); c.wait=0; out.push(c.it.id); } return out.join() })()`, 'wait:5000'] },
  ],
};
