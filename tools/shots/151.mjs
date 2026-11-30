// v151: a splash where the player drops into the water: a crown of voxel droplets and rings running over the surface
import { game } from './lib.mjs';
const Q = `(()=>{ G.Quality.lock=6; return 1 })()`;
// the sea follows a clock of its own, so the waves stand still while the picture is taken
const CLOCK = `(()=>{ const S=G.Sea, f=S.clock; window.ST=S.t; S.clock=function(t){ return f.call(this, window.ST) }; return 1 })()`;
// the player drops from a height of 8 m into the sea off the beach; the flight of the droplets is frozen n frames after the entry
const DROP = n => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T,C=G.Crash,S=G.Splash; C.hold=0; C.list.length=0; C.dirty=true; S.src.length=0; if(window.TK) S.tick=window.TK; W.night=false; p.fly=false; if(W.tp) W.act('tp');
  p.x=T.lx/2+6; p.z=T.coast(p.x)+90; p.y=T.wl+40; p.vy=0; let i=0; let v=0; for(;i<600&&!W.wet;i++){ v=p.vy; W.update(1/60); } const x=p.x, z=p.z; for(let j=0;j<${n};j++) W.update(1/60);
  C.hold=1; window.TK=S.tick; S.tick=()=>0; const k=C.list.length; p.fly=true; p.x=x+9; p.z=z-13; p.y=T.wl+8; p.vy=0; p.yaw=Math.atan2(x-p.x,z-p.z); p.pitch=-.42; return i+' frames, speed '+v.toFixed(0)+', droplets '+k+', rings '+S.src.length })()`;
export default {
  start: [...game({ site: ['sea'], biome: 'meadow' }, 42), Q, CLOCK, 'wait:15000'],
  shots: [
    { name: 'splash-crown', title: 'A jump into the sea from a height: a crown of voxel droplets flies up and the first ring spreads', steps: [DROP(16), 'wait:25000'] },
    { name: 'splash-rings', title: 'A moment later: the droplets fall back and two rings run over the water', steps: [DROP(50), 'wait:25000'] },
  ],
};
