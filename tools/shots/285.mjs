// v285: the other players of a shared world on the big map: an arrow of their colour and their name, at the edge when off the screen
import { game, TOWN, LOAD } from './lib.mjs';
// three made-up players around the house (the picture needs no second device: only what arrives as their pose is set)
const PLAYERS = `(()=>{const N=G.Net,p=G.Walk.p; N.role='host'; const mk=(id,n,z,dx,dz,yaw)=>{const a=new Float32Array(9); a[0]=id; a[1]=p.x+dx; a[2]=p.y; a[3]=p.z+dz; a[4]=yaw; N.players.set(id,{id,n,z,to:a,me:null});}; mk(3,'Anna','🦊',30,-20,1); mk(4,'Boris','🐻',-60,25,-2); mk(5,'Vika','🐼',2500,-900,0); return 1})()`;
const Z = k => `(()=>{const B=G.BigMap; if(!B.on) B.open(); B.follow=true; const z=${k}; B.zt=z; B.setZ(z); B.moved=true; return 1})()`;
const START = [...game(TOWN, 20261139), LOAD, PLAYERS, 'wait:3000'];
export default {
  scenes: [
    { id: 'near', start: START, shots: [
      { name: 'map-players-near', title: 'Other players on the big map close in: their colour, where they look, their name; one far away waits at the edge in their direction', steps: [Z(2), 'wait:40000'] },
      { name: 'map-players-far', title: 'Zoomed out: the players are still marked over the world', steps: [Z(24), 'wait:40000'] },
    ] },
  ],
};
