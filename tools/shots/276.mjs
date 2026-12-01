// flying saucers by night (src/game/79_ufo.js): a saucer is called over the spot, the world runs until the abduction reaches the
// wanted phase, and then everything of the saucer stops (Ufo.hold) while the picture is drawn
import { game } from './lib.mjs';
const Q = `(()=>{ G.Quality.lock = 6; G.Fp.on = false; G.Wx.setMode(1); return 1 })()`;
const hour = h => `W.dayT=${1080 + ((h - 21 + 24) % 24) / 10 * 360}; W._night=true;`;
// the world steps until the saucer s reaches phase ph of its abduction (and t seconds into it); k: what it takes ('nb', 'folk', 'me')
const until = (ph, t, k) => `for(let i=0;i<60*120;i++){ const ab=s.ab; if(ab&&ab.ph==='${ph}'&&ab.t>=${t}${k ? `&&ab.k==='${k}'` : ''}) break; W.update(1/60); } U.hold=1;`;
// the camera dist cells from the victim (or the saucer), up cells above the ground, looking at a point of the beam
const cam = (dist, up, side, look = .5) => `(()=>{ const W=G.Walk,p=W.p,U=G.Ufo,s=G._u; clearInterval(G._cam); if(!s) return 'no saucer'; const ab=s.ab, c=ab&&ab.c||s, a=${side}, gx=c.x, gz=c.z, gy=s.gy, ly=gy+(s.y-gy)*${look}; const go=()=>{ p.fly=true; p.x=gx-Math.sin(a)*${dist}; p.z=gz-Math.cos(a)*${dist}; p.y=gy+${up}-8; p.vy=0; p.yaw=a; p.pitch=Math.atan2(ly-(p.y+8),${dist}); }; go(); G._cam=setInterval(go,16); return (ab?ab.k+' '+ab.ph:'scan')+' at '+(c.x|0)+','+(c.z|0) })()`;
const street = `(()=>{ const W=G.Walk,p=W.p,U=G.Ufo; U.hold=0; ${hour(21.05)} for(let k=0;k<3000;k++) W.w.populate(); for(let i=0;i<60*20;i++) W.update(1/60); return 'h '+G.Life.h.toFixed(2) })()`;
const call = (x, z) => `const W=G.Walk,p=W.p,U=G.Ufo; clearInterval(G._cam); U.hold=0; for(const q of [...U.live.values()]) U.sleep(q); const s=G._u=U.call(${x}, ${z}); if(!s) return 'no saucer';`;
const town = `(()=>{ const W=G.Walk,p=W.p,T=W.w.T; clearInterval(G._cam); let b=null,bd=1e9; for(let z=-6000;z<=6000;z+=300) for(let x=-6000;x<=6000;x+=300){ const s=G.Settle.at(T,x,z); if(s){ const d=Math.hypot(s.x-p.x,s.z-p.z); if(d<bd){bd=d;b=s;} } } if(!b) return 'no town'; G._s=b; p.fly=true; for(let i=0;i<60*25;i++){ p.x=b.x; p.z=b.z; p.y=b.y+30; p.vy=0; W.update(1/60); } return 'town at '+(b.x|0)+','+(b.z|0) })()`;
export default {
  scenes: [
    { id: 'street', start: [...game({ type: 'cottage', floors: 2, site: ['town'], biome: 'meadow', town: 2 }, 20261129, true), Q, 'wait:4000', street], shots: [
      { name: 'ufo-street-lure', title: 'Night on the home street: the lights of a flying saucer lure a neighbour out into the yard, and the beam takes her up', steps: [`(()=>{ for(const c of G.Fauna.list) c.in=true; ${call('p.x+40', 'p.z+10')} ${until('lift', 2.6, 'nb')} return (s.ab?s.ab.k+' '+s.ab.ph:'none') })()`, cam(46, 6, 2.6, .45), 'wait:35000'] },
      { name: 'ufo-street-drop', title: 'The saucer puts the neighbour down on a sidewalk further along the street; she looks round and walks home', steps: [`(()=>{ const W=G.Walk,U=G.Ufo,s=G._u; clearInterval(G._cam); U.hold=0; ${until('down', 2.4)} return s.ab?s.ab.ph:'none' })()`, cam(40, 5, 2.2, .4), 'wait:35000'] },
      { name: 'ufo-player-ride', title: 'Step into the beam and the aliens take you too: you hang in the light under the saucer while it carries you over the roofs (third person view)', steps: [`(()=>{ ${call('p.x', 'p.z')} p.fly=false; for(const f of G.Life.fams.values()) for(const a of f.mem) if(!a.ufo) a.hide=true; ${until('carry', 1.2, 'me')} W.setZoom(.75); p.pitch=.32; return s.ab?s.ab.k+' '+s.ab.ph:'none' })()`, 'wait:35000'] },
    ] },
    { id: 'town', start: [...game({ type: 'cottage', floors: 2, site: ['town'], biome: 'meadow', town: 2 }, 20261129, true), Q, 'wait:4000', `(()=>{ const W=G.Walk; ${hour(21.6)} return 1 })()`, town], shots: [
      { name: 'ufo-town-lift', title: 'In a town at night: a resident who came out to look at the lights floats up the beam into the saucer', steps: [`(()=>{ const b=G._s; ${call('b.x+20', 'b.z+20')} ${until('lift', 2.8, 'folk')} return s.ab?s.ab.k+' '+s.ab.ph:'none' })()`, cam(50, 10, 2.4, .45), 'wait:35000'] },
      { name: 'ufo-town-far', title: 'A flying saucer over the roofs of a town, its beam lighting the street in whole cells', steps: [cam(120, 75, 2.0, .8), 'wait:35000'] },
    ] },
  ],
};
