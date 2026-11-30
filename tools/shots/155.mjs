// v155: the list of players, the menu of a player, the way on the map, a guest's actions (src/game/81_net.js). One browser cannot
// hold two players, so the guests of these pictures are put in by hand (tools/net.test.mjs plays the real thing with three browsers)
import { game, TOWN } from './lib.mjs';
const SET = `(()=>{ const N=G.Net,W=G.Walk,s=W.w.meta.spawn,A='MILA234567ABCDEF',B='TIMK234567ABCDEF',C='ZOE2234567ABCDEF'; N.knocks.clear();
  const P=[[1,A,'Mila',{h:2,t:3,c:['#e8b48c','#5a3a22','#d8443c','#2a4a7a']},1.5,-4],[2,B,'Tim',{h:5,t:1,c:['#c68642','#181425','#3e8948','#3a4466']},-90,-160]];
  for(const [id,u,n,me,dx,dz] of P){ if(!N.players.has(id)) N.addPlayer({id,u,n,me}); N.roster.set(u,{u,n,me:N.players.get(id).me,t:Date.now(),ro:id===2,id}); const a=new Float32Array(9); a[1]=s.x+dx; a[2]=s.y; a[3]=s.z+dz; a[4]=Math.PI; N.players.get(id).to=a; }
  N.roster.set(C,{u:C,n:'Zoe',me:N.lookIn({h:7}),t:Date.now()-864e5,ro:false,id:0});
  if(!N.logs.has(A)){ const L=N.logFor(A),w=W.w,i=w.insts.find(i=>i&&!i.it.meta.walk); let e=N.logEnt(L,true); for(let k=0;k<14;k++){e.cells.set('a'+k,[0,0,k,0,5]);} L.cells+=14; e.t1=-1e9;
    e=N.logEnt(L,false); e.ops.push({a:1,r:N.row(i)}); e.t1=-1e9; e=N.logEnt(L,true); e.cr=1; for(let k=0;k<37;k++){e.cells.set('b'+k,[0,1,k,5,0]);} e.t1=-1e9; e=N.logEnt(L,true); for(let k=0;k<6;k++){e.cells.set('c'+k,[0,2,k,5,0]);} e.t1=-1e9; }
  N.close(); N.ui(); return 1 })()`;
export default {
  start: [...game(TOWN, 20261129, true), `(()=>{ const W=G.Walk,p=W.p,s=W.w.meta.spawn; localStorage.setItem('hsh.nick', JSON.stringify('Anton')); W.night=false; Object.assign(p,{x:s.x,y:s.y,z:s.z-14,yaw:0,pitch:-.05,vy:0}); return 1 })()`, 'wait:8000', 'G.Net.open(); 1', 'until:G.Net.role === "host"', SET, 'wait:4000'],
  shots: [
    { name: 'players-list-menu', title: 'The players under the map: here, looking only (👁️) and a past one; the owner\'s menu of a player', steps: [SET, `G.Net.sel='p1'; G.Net.ui(); 1`, 'wait:12000'] },
    { name: 'way-on-map', title: 'The way to a player on the map: a line along the roads, an arrow on the rim and the distance', steps: [SET, `G.Net.sel='p2'; G.Net.track=2; G.Minimap.zoom(1); G.Minimap.zoom(1); G.Net.ui(); 1`, 'wait:12000'] },
    { name: 'player-actions', title: 'Hold ↩️: everything a guest did, a crash as one step; a tap rolls the world back to a step', steps: [SET, `G.Net.track=-1; G.Net.sel='p1'; G.Net.logOpen('MILA234567ABCDEF'); G.Net.ui(); 1`, 'wait:8000'] },
    { name: 'players-phone', title: 'The same list and menu on a phone screen', steps: ['size:393,852', SET, `G.Net.logClose(); G.Net.sel='p1'; G.Net.ui(); 1`, 'wait:12000'] },
  ],
};
