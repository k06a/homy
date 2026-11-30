// v162: the view under water: the surface from below with Snell's window, caustics on the bottom, the haze of the water, bubbles
import { game } from './lib.mjs';
const Q = `(()=>{ G.Quality.lock=6; return 1 })()`;
// the camera dives off the beach: d cells under the surface, looking along the shore with the given pitch
const DIVE = (d, pitch, yaw = 1.2) => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T; W.night=false; G.Crash.hold=0; if(W.tp) W.act('tp'); p.fly=true; p.x=T.lx/2+6; p.z=T.coast(p.x)+110; p.y=T.wl-${d}-8; p.vy=0; p.yaw=${yaw}; p.pitch=${pitch}; return 1 })()`;
// the player sinks to the bottom and stands there for a few breaths, seen in the third person; the bubbles are frozen for the picture
const STAND = `(()=>{ const W=G.Walk,p=W.p,T=W.w.T,C=G.Crash; p.fly=false; p.pitch=.12; if(!W.tp) W.act('tp'); p.y=T.wl-10; let i=0; for(;i<900&&!(p.ground&&C.list.length>14);i++) W.update(1/60); C.hold=1; return i+' frames, bubbles '+C.list.length+', depth '+(T.wl-p.y).toFixed(0) })()`;
export default {
  start: [...game({ site: ['sea'], biome: 'meadow' }, 42), Q, 'wait:15000'],
  shots: [
    { name: 'snells-window', title: 'Looking up from under water: the sky and the sun squeeze into a bright round window, beyond its edge the surface mirrors the deep', steps: [DIVE(14, 1.05), 'wait:30000'] },
    { name: 'caustics-on-the-bottom', title: 'The bottom under water: a net of sun flecks runs over the sand, everything sinks into the blue haze with distance', steps: [DIVE(9, -.35), 'wait:30000'] },
    { name: 'bubbles', title: 'The character on the bottom: bubbles rise with every breath out', steps: [DIVE(6, 0), STAND, 'wait:25000'] },
  ],
};
