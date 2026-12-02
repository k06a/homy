// v403: where water may show (23_sea.js Sea.cover): waves never rise through solids, they run up the front and spill over the top
import { game, view } from './lib.mjs';
const Q = `(()=>{ G.Quality.lock=6; G.Sea.max=5; return 1 })()`;
// a storm (the swell 2.5 times taller) whose clock can be held at a moment (window.ST) for the picture
const STORM = `(()=>{ const S=G.Sea; window.AMP=2.5; if(!S._c0){ S._c0=S.clock; S.clock=function(t){ S._c0.call(this, window.ST!=null?window.ST:t); const k=window.AMP; this.wv.forEach((w,i)=>{ w.a*=k; this.K[i*4+3]=w.a; }); this.sum*=k; }; } return 1 })()`;
// hold the clock at the moment of the next half minute when most water lies on the pier deck (d: seconds after it); old: when most of the old
// sheet stood over the planks (the waves the old sheet drew through the deck)
const PICK = (d = 0, old = 0) => `(()=>{ const S=G.Sea,w=G.Walk.w,wk=w.T.walk,t0=G.Render.time,ml=S.Mk.gl; let best=t0,bn=-1;
  for(let t=t0;t<t0+30;t+=.25){ window.ST=t; S.clock(t); let n=0; for(let z=wk.z0+20;z<=wk.z1;z++) for(let x=wk.x-3;x<=wk.x+3;x++) if(${old} ? Math.round(S.raw(x+.5,z+.5,0))>4 : S.spill(x+.5,z+.5)) n++; if(n>bn){bn=n;best=t;} }
  window.ST=best+${d}; return bn })()`.replace(/\n/g, ' ');
const PIER = `G=>{const wk=G.Walk.w.T.walk; return [wk.x+.5, wk.z1-26, 72, 0, -.6]}`;
const BEACH = `G=>{const T=G.Walk.w.T, wk=T.walk, x=wk.x+34, z=T.coast(x); return [x, z-14, 72, -.5, -.45]}`;
export default {
  start: [...game({ site: ['sea'], biome: 'meadow' }, 42), Q, 'wait:15000', STORM],
  shots: [
    { name: 'pier-before', note: 1, title: 'Before, at the same moment of the storm: the sheet knew nothing of the pier, the crest ran on under the deck (and where it stood higher than the planks, it came up through them from below)', steps: [...view(PIER, 0, 20000), PICK(0), '(()=>{ G.Sea.wash=0; return 1 })()', 'wait:15000'] },
    { name: 'pier-overtopped', note: 2, title: 'Now: the same moment, the wave runs up the front of the pier and spills over the deck as foaming water', steps: ['(()=>{ G.Sea.wash=1; return 1 })()', 'wait:15000'] },
    { name: 'pier-draining', note: 2, title: 'Two seconds later the crest has passed: the water drains off the deck back into the sea', steps: [PICK(2), 'wait:15000'] },
    { name: 'beach-swash', note: 2, title: 'Up the beach: a breaking wave runs up the sand as a sheet of swash and slides back, the rocks are washed over', steps: [...view(BEACH, 0, 20000), '(()=>{ window.ST=null; return 1 })()', 'wait:15000'] },
  ],
};
