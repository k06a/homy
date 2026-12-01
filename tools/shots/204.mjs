// v204: every sound of the world has a place; walls of different materials, rooms and the turning head shape it (src/game/15_sfx.js).
// No pictures: three sound samples rendered offline through the game's own chain (Sfx.render), heard with headphones.
import { game } from './lib.mjs';
// a rig of voxels high above the start, the ear looks along +z (its right hand is -x)
const RIG = "(()=>{const W=G.Walk,w=W.w,p=W.p,S=G.Sfx; const E=window.E=[Math.floor(p.x)+400.5,300.5,Math.floor(p.z)+.5];" +
  "window.box=(x0,y0,z0,x1,y1,z1,m)=>{const id=m==null?0:w.bid(m,'#888888'); for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++) w.set(Math.floor(E[0])+x,Math.floor(E[1])+y,Math.floor(E[2])+z,id)};" +
  "window.clear=()=>box(-60,-30,-60,60,30,60,null); window.room=(a,h,m)=>{box(-a-1,-h-1,-a-1,a+1,h+1,a+1,m); box(-a,-h,-a,a,h,a,null)};" +
  "window.rel=(x,y,z)=>[E[0]+x,E[1]+y,E[2]+z]; clear(); return 1})()";
// a dog barks three times 5 m to the right: in the open, then behind 60 cm of leaves, glass, wood, brick, stone, then the stone wall with a doorway beside the line
const WALLS = "G.Sfx.render(15.5,at=>{const S=G.Sfx; [[null],[14],[8],[2],[1],[5],[5,1]].forEach((m,i)=>{clear(); if(m[0]!=null) box(-14,-25,-25,-12,25,25,m[0]); if(m[1]) box(-14,-4,1,-12,6,6,null); at(i*2.2+.2,[...E,0,0,1]); for(let k=0;k<3;k++){S.t0=i*2.2+.2+k*.42; S.animal('pet_dog',rel(-25,0,0))}}); clear()})";
// a block lands 1.6 m away: in the open, a wooden room, a stone room, a glass room, a stone hall 16 m across, a room hung with cloth
const ROOMS = "G.Sfx.render(19,at=>{const S=G.Sfx; [[0],[10,7,2],[10,7,5],[10,7,8],[40,20,5],[10,7,10]].forEach((r,i)=>{clear(); if(r[0]) room(r[0],r[1],r[2]); at(i*3.1+.2,[...E,0,0,1]); S.play('block',rel(-8,0,0)); S.t0=i*3.1+.9; S.play('door',rel(6,0,4))}); clear()})";
// a bicycle bell circles the head once (in the open air): right, behind, left, in front
const AROUND = "G.Sfx.render(9,at=>{const S=G.Sfx; clear(); for(let i=0;i<16;i++){const a=i/16*Math.PI*2; at(i*.52+.2,[...E,0,0,1]); S.play('bell',rel(-Math.cos(a)*20,0,-Math.sin(a)*20))}})";
export default {
  start: [...game({ site: [], biome: 'meadow', town: 1 }, 7), 'G.Sfx.init(); 1', RIG],
  shots: [
    { name: 'walls', file: 'walls.mp3', title: 'A dog barks 5 m to the right: in the open, behind 60 cm of leaves, glass, wood, brick, stone, then stone with a doorway nearby (headphones)', steps: ['audio:{file}=' + WALLS] },
    { name: 'rooms', file: 'rooms.mp3', title: 'A block lands and a door shuts: in the open, a wooden room, a stone room, a glass room, a stone hall, a room hung with cloth', steps: ['audio:{file}=' + ROOMS] },
    { name: 'around', file: 'around.mp3', title: 'A bicycle bell goes once round the head: right, behind, left, in front (headphones)', steps: ['audio:{file}=' + AROUND] },
  ],
};
