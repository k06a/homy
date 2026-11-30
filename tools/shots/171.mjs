// v171: the traffic is shared when playing together (src/game/81_net.js, trOut / trIn). One page cannot show two devices: the picture is the
// street with the traffic and another player on the road, whom the vehicles wait for; two browsers that compare their traffic are tools/net.test.mjs
import { game, TOWN } from './lib.mjs';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), 'wait:4000'],
  shots: [
    { name: 'traffic-waits-for-a-player', title: 'Playing together: the traffic is the same on every device and waits for the other players too', steps: ['G.Net.open(); 1', 'until:G.Net.role === "host"', 'G.Net.close(); 1',
      `(()=>{ const N=G.Net,W=G.Walk,p=W.p; p.fly=true; p.x=60; p.z=10; p.y=84; p.yaw=Math.atan2(-30,-30); p.pitch=-.45; N.addPlayer({id:1,u:'U1',n:'Mila',z:'🐼',me:{h:1}}); const a=new Float32Array(9); a[1]=36; a[2]=64; a[3]=-27; N.players.get(1).to=a; N.ui(); return 1 })()`,
      'until:G.Town.cars.some(c => c.mode === "lane" && c.v < .5 && Math.abs(c.x - 36) < 30) || (window._t = (window._t || 0) + 1) > 240', 'wait:3000'] },
  ],
};
