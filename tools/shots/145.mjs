// v145: a wave carries the swimmer: the player rises onto the crest and sinks into the trough with the water
import { game } from './lib.mjs';
// automated runs draw three rings of waves: the pictures show the sea as a fast device draws it
const Q = `(()=>{ G.Quality.lock=6; G.Sea.max=5; return 1 })()`;
// the player swims in the open sea (the jump key held keeps a swimmer at the surface), seen from behind in the third person
const SWIM = `(()=>{ const W=G.Walk,p=W.p,T=W.w.T; W.night=false; p.fly=false; p.x=T.lx/2; p.z=T.coast(p.x)+200; p.y=T.wl; p.vy=0; p.yaw=1.2; p.pitch=-.22; W.keys.Space=true; if(!W.tp) W.act('tp'); return 1 })()`;
// the sea follows a clock of its own here, so the waves and the swimmer advance together whatever the frame rate of the machine taking the picture
const CLOCK = `(()=>{ const S=G.Sea, f=S.clock; window.ST=S.t; S.clock=function(t){ return f.call(this, window.ST) }; return 1 })()`;
// swim on (at most n frames) until the wave under the player satisfies the condition
const run = (n, until) => `(()=>{ const W=G.Walk,p=W.p,S=G.Sea; let i=0, h=0; for(;i<${n};i++){ window.ST+=1/60; S.clock(); W.update(1/60); h=S.h(p.x,p.z); if(i>120&&(${until})) break } return i+' wave '+h.toFixed(1)+' hips '+(p.y+3-W.w.T.wl).toFixed(1) })()`;
export default {
  start: [...game({ site: ['sea'], biome: 'meadow' }, 42), Q, CLOCK, SWIM, 'wait:20000', run(600, '0')],
  shots: [
    { name: 'swimmer-on-a-crest', title: 'The swimmer on a crest: the wave has lifted the player with the water', steps: [run(1800, 'h>9'), 'wait:25000'] },
    { name: 'swimmer-in-a-trough', title: 'The same swimmer a few seconds later, down in the trough between two waves', steps: [run(1800, 'h<.3'), 'wait:25000'] },
  ],
};
