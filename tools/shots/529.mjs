// build 524: the builders mend only what people built (79_fix.js: Fix.way, Fix.lot, Fix.mends). A house by the sea: a pit dug with the
// pickaxe in the sand beside the house is still there after the builders' waiting time has passed many times over (no site, no truck),
// while a hole dug in the road in front of the house brings the works truck and its crew.
import { game, view, LOAD } from './lib.mjs';
const SEA = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garden: 1, trees: 2, site: ['sea'], biome: 'meadow', town: 1, roof: 'any', style: 'any' };
const HELP = `(()=>{ const F=G.Fix, W=G.Walk, w=W.w; G.Law.harm=()=>false; G.FIX.wait=3; G.Wx.hold=0; G.Wx.setMode(1); W.dayT=400;
  window.gen=(x,y,z)=>{ const g=F.gen(x>>4,z>>4)[y>>4]; return typeof g==='number'?g:g[(y&15)<<8|(z&15)<<4|(x&15)]; };
  window.gtop=(x,z)=>{ let y=300; while(y>0&&!gen(x,y,z)) y--; return y; };
  window.dig=(x,z,r,d)=>{ const c=[], y0=gtop(x,z); for(let a=-r;a<=r;a++) for(let b=-r;b<=r;b++) for(let y=gtop(x+a,z+b);y>y0-d;y--) c.push([x+a,y,z+b,0]); W.setMode('del'); G.Build.setBlocks(c); W.setMode('look'); window.PIT=c; return c.length; };
  window.run=s=>{ for(let i=0;i<s*30;i++){ W.update(1/30); w.update(W.p.x,W.p.y,W.p.z,60); } return 1; };
  window.crew=()=>[...G.Lock.A.values()].filter(a=>a.k==='fix'&&!a.gone).length;
  window.open=()=>window.PIT.filter(c=>!w.get(c[0],c[1],c[2])).length;
  return 1 })()`.replace(/\n/g, ' ');
// a patch of plain sand beside the house, outside the player's lot
const SAND = `(()=>{ const F=G.Fix, w=G.Walk.w, T=w.T; let at=null; for(let z=40;z<150&&!at;z+=4) for(let x=-20;x>-300&&!at;x-=4){ let ok=true; for(let d=-5;d<=5&&ok;d++) for(let e=-5;e<=5&&ok;e++){ const t=gtop(x+d,z+e), v=gen(x+d,t,z+e); ok=w.pm[v]===G.MAT.sand&&F.roof(x+d,z+e)<0&&(T.at(x+d,z+e),!T.rd); } if(ok) at=[x,z]; } window.AT=at; return at&&at.join(' ') })()`;
export default {
  start: [...game(SEA, 21), HELP, SAND],
  shots: [
    { name: 'sand-pit-stays', title: 'A pit dug in the sand beside the house a minute ago: the builders wait 3 seconds here, and nobody came to fill it', note: 1,
      steps: [...view('G => [AT[0], AT[1] - 10, gtop(AT[0], AT[1]) + 9, 0, -.7]', 0, 4000), `'dug ' + dig(AT[0], AT[1], 3, 3)`, 'run(60)', `'a minute later: open cells ' + open() + ' of ' + PIT.length + ', sites ' + G.Fix.sites.length + ', crews ' + crew()`, LOAD, 'wait:15000'] },
    { name: 'road-is-mended', title: 'A hole dug in the road in front of the house: the works truck has come and stands over it, while the pit in the sand behind stays', note: 2,
      steps: [...view('G => [-60, -58, gtop(-60, -27) + 24, 0, -.75]', 0, 4000), `'dug ' + dig(-60, -27, 3, 2)`, `(()=>{ let n=0; for(let i=0;i<400&&!(crew()&&open()<PIT.length*.7);i++){ run(.25); n++; } return 'after '+n/4+' s: crews '+crew()+', open '+open()+' of '+PIT.length })()`, LOAD, 'wait:15000'] },
  ],
};
