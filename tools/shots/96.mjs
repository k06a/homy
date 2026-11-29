// v96: the route home on the minimap and the enlargeable map
import { game, TOWN } from './lib.mjs';
const GO = `const W=G.Walk,p=W.p,T=W.w.T,k=T.link,M=G.Minimap,zoom=z=>{while(M.zi<z)W.act('mm+');while(M.zi>z)W.act('mm-')},at=(x,z,yaw,up)=>{W.night=false;p.fly=true;p.x=x;p.z=z;p.y=T.at(x,z)+up;p.vy=0;p.yaw=yaw;p.pitch=-.25};`;
export default {
  start: game(TOWN, 20261129),
  shots: [
    { name: 'route-street', title: 'On the home street the line on the minimap leads along the road to the gate', steps: [
      `(()=>{${GO} zoom(0); at(p.x+520,-20,1.2,9); return 1})()`, 'wait:20000'] },
    { name: 'route-town-road', title: 'The + button makes the map larger and wider: the route runs up the road from town and turns into the home street', steps: [
      `(()=>{${GO} if(!k) return 'no road to town'; zoom(3); at(k.x+6,(k.z1-20)/2,0,14); return 1})()`, 'wait:30000'] },
    { name: 'route-town', title: 'In town the route follows the streets to the town gate', steps: [
      `(()=>{${GO} if(!k) return 'no road to town'; zoom(2); at(k.s.x+60,k.s.z-80,0,16); return 1})()`, 'wait:40000'] },
  ],
};
