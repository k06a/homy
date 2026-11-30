// v152: playing together (src/game/81_net.js). One browser cannot hold two players here, so the guest of these pictures is put
// in by hand: a knock, then a player with a pose next to the camera (tools/net.test.mjs plays the real thing with three browsers)
import { game, TOWN } from './lib.mjs';
const POSE = (x, z, yaw) => `(()=>{ const N=G.Net,W=G.Walk,s=W.w.meta.spawn; N.knocks.clear(); if(!N.players.has(1)) N.addPlayer({id:1,n:'Mila',me:{h:2,t:3,c:['#e8b48c','#5a3a22','#d8443c','#2a4a7a']}}); const a=new Float32Array(9); a[1]=s.x+${x}; a[2]=s.y; a[3]=s.z+${z}; a[4]=${yaw}; N.players.get(1).to=a; N.close(); N.ui(); return 1 })()`;
export default {
  start: [...game(TOWN, 20261129, true), `(()=>{ const W=G.Walk,p=W.p,s=W.w.meta.spawn; localStorage.setItem('hsh.nick', JSON.stringify('Anton')); W.night=false; Object.assign(p,{x:s.x,y:s.y,z:s.z-14,yaw:0,pitch:-.05,vy:0}); return 1 })()`, 'wait:8000'],
  shots: [
    { name: 'invite-qr', title: '☰ → Play together: the QR code and the link of the invitation, the code to type, the list of players', steps: ['G.Net.open(); 1', 'until:G.Net.role === "host"', 'wait:6000'] },
    { name: 'guest-knocks', title: 'A guest knocks: nothing is sent and no connection is made until the owner taps Let in', steps: [`(()=>{ const N=G.Net; N.close(); N.knocks.set('demo',{g:'demo',n:'Mila',me:{h:2,t:3,c:['#e8b48c','#5a3a22','#d8443c','#2a4a7a']}}); N.ui(); return 1 })()`, 'wait:6000'] },
    { name: 'players-together', title: 'The guest in the owner\'s world: a body of the townsfolk kind with the name above the head', steps: [POSE(1.5, -4, Math.PI), 'wait:20000'] },
    { name: 'players-phone', title: 'The same on a phone screen with the panel open', steps: ['size:393,852', POSE(0, -6, Math.PI), 'G.Net.open(); 1', 'wait:20000'] },
  ],
};
