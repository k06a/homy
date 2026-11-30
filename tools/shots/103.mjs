// the sea with real waves: a steep stepped swell, breakers at the beach, the rowing boat on a wave, and the calm water of a lake
import { game, view } from './lib.mjs';
// automated runs are locked to a low quality level and draw three rings of waves: the pictures show the sea as a fast device draws it
const Q = `(()=>{ G.Quality.lock=6; G.Sea.max=5; return 1 })()`;
const sea = fn => `G=>{const T=G.Walk.w.T, x=T.lx/2, z=T.coast(x); return (${fn})(x, z)}`;
// the rowing boat is taken out to the open sea, the camera hangs beside it
const BOAT = `(()=>{ const W=G.Walk,p=W.p,T=W.w.T,c=G.Boat.c; if(!c) return 'no boat'; W.night=false; p.fly=true; c.x=T.lx/2+10; c.z=T.coast(c.x)+260; c.yaw=.6; p.x=c.x+13; p.z=c.z-17; p.y=T.wl+11; p.vy=0; p.yaw=-.62; p.pitch=-.3; return 1 })()`;
export default {
  scenes: [
    { id: 'sea', start: [...game({ site: ['sea'], biome: 'meadow' }, 42), Q, 'wait:15000'], shots: [
      { name: 'breakers-at-the-beach', title: 'The beach: the swell rises over the shallows, leans forward and breaks into lines of foam', steps: view(sea(`(x,z)=>[x, z-20, 75, 0, -.25]`), 0, 45000) },
      { name: 'steep-swell', title: 'The open sea at eye level: steep waves made of voxel steps, sharp crests and long flat troughs', steps: view(sea(`(x,z)=>[x, z+300, 66, .5, -.05]`), 0, 40000) },
      { name: 'swell-from-above', title: 'From above: lines of swell roll to the beach and break there; deep blue troughs lie between the crests', steps: view(sea(`(x,z)=>[x, z+200, 120, 2.6, -.6]`), 0, 30000) },
      { name: 'rowboat-on-a-wave', title: 'The rowing boat rides the swell: it rises with the wave and pitches along its slope', steps: [...view(sea(`(x,z)=>[x, z-10, 70, 0, -.2]`), 0, 8000), BOAT, 'wait:30000'] },
      { name: 'sea-at-night', title: 'The surf at night', steps: [...view(sea(`(x,z)=>[x, z-20, 75, 0, -.25]`), 0, 8000), `(()=>{ G.Walk.night=true; return 1 })()`, 'wait:30000'] },
    ] },
    { id: 'lake', start: [...game({ site: ['lake'], biome: 'meadow' }, 42), Q, 'wait:15000'], shots: [
      { name: 'calm-lake', title: 'A lake stays calm: clear at your feet, mirroring the sky further away, with a path of sun sparks', steps: view(`G=>{const T=G.Walk.w.T; return [T.lx/2, T.lz+40, 80, 0, -.3]}`, 0, 40000) },
    ] },
  ],
};
