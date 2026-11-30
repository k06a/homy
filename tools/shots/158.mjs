// v158: playing together survives an update (src/game/81_net.js). The card of a guest whose owner has updated is put up by hand;
// the real thing, with two builds and three browsers, is played by tools/net.test.mjs
import { game, TOWN } from './lib.mjs';
export default {
  start: [...game(TOWN, 20261129, true), 'wait:4000'],
  shots: [
    { name: 'animals-on-map', title: 'Every player has an animal: before the name, on the map and on its rim in the direction of those who are far; picked in the Play together panel, the taken ones are dimmed', steps: ['G.Net.open(); 1', 'until:G.Net.role === "host"', `(()=>{ const N=G.Net,W=G.Walk,s=W.w.meta.spawn; localStorage.setItem('hsh.nick', JSON.stringify('Anton')); [[1,'Mila','🐼',12,-30],[2,'Tim','🦖',-420,-260],[3,'Zoe','🦩',300,500]].forEach(([id,n,z,dx,dz])=>{ N.addPlayer({id,u:'U'+id,n,z,me:{h:id}}); N.roster.set('U'+id,{u:'U'+id,n,z,me:N.players.get(id).me,t:Date.now(),ro:false,id}); const a=new Float32Array(9); a[1]=s.x+dx; a[2]=s.y; a[3]=s.z+dz; N.players.get(id).to=a; }); G.Minimap.zoom(1); N.ui(); return 1 })()`, 'wait:8000'] },
    { name: 'guest-updates-itself', title: 'The owner has updated the game: the guest updates by itself and comes back to the same world', steps: [`(()=>{ const N=G.Net; N.role='guest'; N.code='K7M2QX'; N.inWorld=false; N.st='ver'; N.stT=performance.now(); N.hostB=99999; N.updT=performance.now()+1e9; N.ui(); return 1 })()`, 'wait:6000'] },
  ],
};
