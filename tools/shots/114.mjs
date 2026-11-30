// the two lighting modes side by side: realistic (sun arc, cast shadows, shafts) and classic (the even light of the earlier builds)
import { game } from './lib.mjs';
// a spot deep in the forest (the nearest one to the lot), the clock helper and "look relative to the sun"
const H = `(()=>{ const T=G.Walk.w.T; let b=null; for(let z=-20;z<T.lz+20;z+=4) for(let x=-60;x<T.lx+60;x+=4){ const d=Math.hypot(x-T.lx/2,z-T.lz/2); if(T.fs && T.edge(x,z)>.95 && (!b || d<b[2])) b=[x,z,d]; }
  const W=G.Walk, p=W.p; G.Quality.lock=6;
  window.at = t => { t = t<360 ? t*3 : 1080+(t-360)*2; W.dayT=t; W._night=t>1080; G.Sky.t=null; return 1 };
  window.go = (x,z,y) => { p.fly=true; p.x=x; p.z=z; p.y=y; p.vy=0; return 1 };
  window.look = (dy,pt) => { const L=G.Sky.L; p.yaw=Math.atan2(L[0],L[2])+dy; p.pitch=pt; return 1 };
  window.forest = () => go(b?b[0]:-40, b?b[1]:40, 67.7);
  window.yard = () => { const T=W.w.T; go(T.lx/2-45, -40, 100); p.yaw=.75; p.pitch=-.55; return 1 };
  return 1 })()`.replace(/\n\s*/g, ' ');
const shot = (name, title, js, wait = 20000) => ({ name, title, steps: [js, 'wait:' + wait] });
const mode = c => `G.Sky.classic=${c}; 1`;
export default {
  start: [...game({ site: ['forest'], biome: 'meadow', trees: 2 }, 21), H, 'forest()', 'wait:60000'],
  shots: [
    shot('yard-realistic', 'Realistic light: the yard at noon, everything casts a shadow', mode(false) + '; at(180); yard()', 30000),
    shot('yard-classic', 'Classic light: the same yard, even light and no cast shadows', mode(true) + '; yard()'),
    shot('forest-classic', 'Classic light in the forest: evenly lit under the crowns', 'at(150); forest(); look(.6,.05)'),
    shot('forest-realistic', 'Realistic light in the same place: dim under the crowns with patches of sunlight', mode(false) + '; forest(); look(.6,.05)', 30000),
    shot('menu-switch', 'The switch in the menu: “Realistic light”', `G.Walk.menu(1); 1`, 4000),
  ],
};
