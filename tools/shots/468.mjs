// build 468: everything at its real size against the 1.75 m person (Anton: "Все масштабы теперь соблюдены относительно размеров людей?"):
// catalog models at their real size by meta.real (instruments, animals, huts, the double-decker, the police helicopter), and real sports
// grounds and venues (GENV gw 67: futsal pitches and goals, FIBA hoops at 3 m, ITF and FIVB courts and nets, 25 m pools, bowling lanes, seat rows)
import { game, TOWN } from './lib.mjs';
const PLACE = `(()=>{ const m=G.Walk.w.meta; const d={x:m.spawn.x, z:m.oz}; const y=m.spawn.y; window.D={x:d.x,z:d.z,y};
 const S=G.Ppl.show; S.length=0; const mk=(id,x,z,yaw)=>{ const it=G.Town.it(id); if(!it) return; const o=G.Town.make(it, it.meta.slots.map(s=>[s[1],G.MAT[s[2]]]), x, y, z, yaw); S.push(o); return o; };
 const P=(x,z)=>{ const it=G.Ppl.it(4, 3); const o=G.Town.make(it, ['#f2c9a0','#5a3a22','#3a5fa8','#2a2a30','#3a2a22','#1b1b1f','#d8443c','#1b1b1f','#feae34'].map((c,i)=>[c,G.MAT[G.PPL.slots[i][2]]]), x, y, z, Math.PI); o.inst.hip=it.hip; o.inst.legs=0; o.inst.arms=0; S.push(o); };
 const row=(z,a)=>{ S.length=0; for(const [k,x,yaw] of a) k==='P'?P(d.x+x,z):mk(k,d.x+x,z,yaw==null?Math.PI:yaw); return S.length; };
 window.L1=()=>row(d.z-12,[['guitar',-16],['ukulele',-13],['violin',-10.5],['P',-7],['cello',-3],['sitar',0.5],['didgeridoo',4],['harp',8],['koto',12,Math.PI/2]]);
 window.L2=()=>row(d.z-14,[['swan',-30],['P',-24],['camel',-15,Math.PI/2],['bison',-1,Math.PI/2],['P',9],['hippo',18,Math.PI/2],['elephant',36,Math.PI/2]]);
 window.L3=()=>row(d.z-16,[['bus_double',-32,Math.PI/2],['P',-12],['jeepney',2,Math.PI/2],['P',18],['heli_police',44,Math.PI/2]]);
 window.L4=()=>row(d.z-20,[['rondavel',-26],['P',-9],['bahay_kubo',6],['P',20],['fale',38]]);
 return 1 })()`.replace(/\n/g, ' ');
const CAM = (back, up = 1) => `(()=>{ const W=G.Walk,p=W.p; W.night=false; if(!p.fly) W.act('fly'); Object.assign(p,{x:D.x,z:D.z-${back},y:D.y+${up},vy:0,yaw:0,pitch:0}); W.dayT=420; return 1 })()`;
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the nearest building or open-air place of a kind in the towns around (as in tools/shots/249.mjs)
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
const out = (k, title, f = 1.1, up = .5) => ({ name: k, title, note: 2, steps: [`bld('${k}', ${f}, ${up})`, 'wait:24000', KEEP, 'wait:6000'] });
const inn = (k, title, f) => ({ name: k + '-inside', title, note: 3, steps: [`inshop('${k}', ${f})`, 'wait:24000', KEEP, 'wait:6000'] });
export default {
  scenes: [
    { id: 'lineup', start: [...game({ ...TOWN, site: [], town: 0, fence: 0, trees: 0, pets: 0 }, 20261129), '(()=>{ G.Quality.lock = 3; G.Fp.on = false; G.Law.harm = () => false; return 1 })()', PLACE], shots: [
      { name: 'instruments', title: 'Instruments at their real size next to a 1.75 m person: guitar 1 m, ukulele, violin, cello 1.25 m, sitar, didgeridoo, harp 1.8 m, koto', note: 1, steps: ['L1()', CAM(30, 2), 'wait:20000'] },
      { name: 'animals', title: 'Animals against people: a swan, a camel 3 m long, a bison, a hippo, an elephant 3.2 m tall', note: 1, steps: ['L2()', CAM(70, 2), 'wait:20000'] },
      { name: 'vehicles', title: 'A double-decker 4.4 m tall and 11 m long, a jeepney, the 12 m police helicopter, next to people', note: 1, steps: ['L3()', CAM(80, 2), 'wait:20000'] },
      { name: 'huts', title: 'A rondavel, a bahay kubo on stilts and a fale at the size of real homes, next to people', note: 1, steps: ['L4()', CAM(80, 3), 'wait:20000'] },
    ] },
    { id: 'town', start: [...game(TOWN, 20261139), HELP, 'G.Wx.hold = 0; G.Wx.setMode(1); 1'], shots: [
      out('stadium', 'A stadium: futsal goals of 3 × 2 m and the area in proportion to its pitch', 1, .3),
      out('pitch', 'A town football pitch: futsal goals of 3 × 2 m; the field itself waits for bigger town blocks', .9, .4),
      out('basket', 'A basketball court: hoops at 3 m with a 1.8 × 1 m board; the court itself waits for bigger town blocks', .9, .4),
      out('tennis', 'A tennis court: the net at 1 m; the court itself waits for bigger town blocks', .9, .4),
      inn('cinema', 'Inside the cinema: rows every 1 m and seats 0.6 m wide, the way people sit', '(a,b,mid,e)=>[mid,e-3,0,-1,-.12]'),
      inn('pool', 'A 25 m pool with 2.5 m lanes', '(a,b,mid,e)=>[mid,3,0,1,-.25]'),
      inn('bowling', 'A bowling alley deep enough for 18.3 m lanes and the approach', '(a,b,mid,e)=>[mid,3,0,1,-.15]'),
    ] },
  ],
};
