// the top 100 kinds of town buildings (79_bldg.js, GENV.gw 12): a gas station, a cinema, a stadium, a funfair, a building site with a crane,
// a station, a factory, a cemetery, a neighbours' house… seen from the street, and a few of the new interiors
import { game, TOWN } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the nearest building of a kind in the towns around: the linked town first, then the cells around home; outside: the camera on the street side
// (open-air places: from the south-east), f — how far out in sizes of the lot, up — how high
const HELP = `window.plans = () => { if (window.PS) return window.PS; const w=G.Walk.w, out=[], seen=new Set(), add=s=>{ if(s&&!seen.has(s)&&s.kind>=1){ seen.add(s); out.push(G.Settle.plan(w,s)); } };
  add(w.T.link&&w.T.link.s); for(let r=1;r<=10;r++) for(let gz=-r;gz<=r;gz++) for(let gx=-r;gx<=r;gx++) if(Math.max(Math.abs(gx),Math.abs(gz))===r) add(G.Settle.cell(w.T,gx,gz).s); return window.PS=out; };
  window.find = k => { for (const P of plans()) { const sh=P.shops.find(h=>h.kind===k); if(sh) return {P,sh}; const q=(P.place||[]).find(q=>q.k===k); if(q) return {P,q}; } return null; };
  window.bld = (k, f, up) => { const r=find(k); if(!r) return 'none'; const W=G.Walk,p=W.p,P=r.P; ${SETH} setH(11); W.night=false; if(W.tp) W.act('tp'); p.fly=true; p.vy=0;
    if (r.sh) { const v=r.sh.v, d=r.sh.dir, cx=(v.x0+v.x1)/2, cz=(v.z0+v.z1)/2, ix=[0,-1,0,1][d], iz=[1,0,-1,0][d], L=Math.max(v.x1-v.x0,v.z1-v.z0), D=L*f+20, s=.35*D;
      p.x=cx-ix*D+iz*s; p.z=cz-iz*D-ix*s; p.y=P.y+L*up+8; p.yaw=Math.atan2(cx-p.x,cz-p.z); p.pitch=-Math.atan2(p.y-P.y-6,Math.hypot(cx-p.x,cz-p.z)); }
    else { const q=r.q, cx=(q.x0+q.x1)/2, cz=(q.z0+q.z1)/2, L=Math.max(q.x1-q.x0,q.z1-q.z0), D=L*f+16; p.x=cx+D*.7; p.z=cz+D*.7; p.y=P.y+L*up+10; p.yaw=Math.atan2(-1,-1); p.pitch=-Math.atan2(p.y-P.y,D); }
    window.keep=[p.x,p.y,p.z]; return k; };
  window.inshop = (k, f) => { const r=find(k); if(!r||!r.sh) return 'none'; const W=G.Walk,p=W.p,P=r.P,sh=r.sh,v=sh.v,d=sh.dir,hz=!(d&1),len=hz?v.x1-v.x0+1:v.z1-v.z0+1,dep=hz?v.z1-v.z0+1:v.x1-v.x0+1;
    const pt=(u,w)=>d===0?[v.x0+u,v.z0+w]:d===1?[v.x1-w,v.z0+u]:d===2?[v.x0+u,v.z1-w]:[v.x0+w,v.z0+u];
    const [u,w,du,dw,pitch]=f(1,len-2,len>>1,dep-2), q=pt(u,w), o=pt(0,0), t=pt(du,dw); ${SETH} setH(15);
    W.night=false; if(W.tp) W.act('tp'); p.fly=true; p.x=q[0]+.5; p.z=q[1]+.5; p.y=P.y+(v.y0||0)+.3; p.vy=0; p.yaw=Math.atan2(t[0]-o[0],t[1]-o[1]); p.pitch=pitch; window.keep=[p.x,p.y,p.z]; return k; }; 1`.replace(/\n\s*/g, ' ');
const KEEP = '(()=>{const p=G.Walk.p; [p.x,p.y,p.z]=keep; p.vy=0; return 1})()';
const out = (k, title, f = 1.1, up = .5) => ({ name: k, title, steps: [`bld('${k}', ${f}, ${up})`, 'wait:24000', KEEP, 'wait:6000'] });
const inn = (k, title, f) => ({ name: k + '-inside', title, steps: [`inshop('${k}', ${f})`, 'wait:24000', KEEP, 'wait:6000'] });
export default {
  start: [...game(TOWN, 20261139), HELP, 'G.Wx.hold = 0; G.Wx.setMode(1); 1'],
  shots: [
    out('fuel', 'A gas station: pumps under a lit canopy, the shop behind them, a price sign by the road'),
    out('cinema', 'A cinema: one tall hall, a marquee with bulbs and posters, a big sign on the roof'),
    out('stadium', 'A stadium: the pitch inside four tiers of stands, a roof over the main stand, floodlights at the corners', 1, .3),
    out('fair', 'A funfair: a Ferris wheel, a carousel, stalls and a gate with an arch', .8, .4),
    out('site', 'A building site: a hoarding, the concrete frame of a block going up, a tower crane, sand and bricks, a site cabin', 1.5, .6),
    out('rail', 'A railway station: a hall with a clock, the platform behind it and a train standing on the tracks'),
    out('factory', 'A factory: a hall with a sawtooth roof, an office block in front, a tall chimney', .9, .5),
    out('cemetery', 'A cemetery: a fence, a path from the gate, rows of headstones and dark trees', .7, .7),
    out('commons', 'The neighbours\' house in the forms of the town\'s culture: long tables, tea and a clock on the front'),
    out('mall', 'A shopping mall with its car park in front'),
    out('hotel', 'A hotel: a tall slab with balconies, its lit name down the corner, a canopy and flags over the door', 1, .9),
    out('dealer', 'A car dealer: a glass showroom, flags along the front, cars for sale on the forecourt'),
    inn('cinema', 'Inside the cinema: rows of seats facing the screen', '(a,b,mid,e)=>[mid,3,0,1,-.12]'),
    inn('bowling', 'Inside the bowling alley: lanes, balls and pins', '(a,b,mid,e)=>[mid,3,0,1,-.15]'),
    inn('rest', 'A restaurant on a ground floor: tables, the bar and the kitchen', '(a,b,mid,e)=>[mid,2,0,1,-.25]'),
    inn('gym', 'A gym: treadmills, weights and mats', '(a,b,mid,e)=>[mid,2,0,1,-.25]'),
  ],
};
