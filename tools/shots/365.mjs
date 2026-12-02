// v365: town life (79_fest.js, 79_icevan.js): street-food carts of the town's culture, street acts (a mime, a juggler, a musician with
// the instrument of the region, a living statue, a bubble artist) with a hat for coins, and the ice-cream van that tours the streets
// while the kids run out to the kerb. The residents come by their own plans (FOLK_DO rows 'snack', 'show', 'van').
import { game, TOWN } from './lib.mjs';
const SETH = `window.setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the nearest town; clear sky; helpers: step the game, jump to a day where something is on, frame a point
const PREP = `(()=>{ ${SETH} const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;}
 window.S0=s; W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; setH(13); G.Wx.setMode(1); G.Quality.lock=3; const E=G.Evt,e0=E.emit; E.emit=function(o){return o&&o.k==='erupt'?null:e0.call(this,o)}; for(const e of E.list) if(e.k==='erupt') E.end(e); if(G.Fp) G.Fp.on=false; G.Law.harm=()=>false;
 window.STEP=(n,f)=>{for(let i=0;i<n;i++){W.update(1/30); f&&f();}};
 window.PL=()=>G.Settle.plan(w,s);
 window.DAY=k=>{G.Life.T+=24*k;};
 window.CLR=(x,y,z,d,h,a0)=>{const ac=(X,Y,Z)=>{const b=w.get(Math.floor(X),Math.floor(Y),Math.floor(Z)); return b&&!(w.plant&&w.plant[b]);}; const TR=PL().trees.filter(r=>Math.hypot(r.x-x,r.z-z)<d*1.5+30); let B=[a0,d,h],bc=1e9; for(const [dk,hk,pen] of [[1,1,0],[.75,1.3,1],[1.2,1.5,2],[.6,1.8,3],[.4,2.4,4],[.3,3,5]]) for(let i=0;i<24;i++){const a=a0+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12, D=d*dk, H=h*hk, cx=x+Math.sin(a)*D, cz=z+Math.cos(a)*D, cy=y+H; let c=pen+i*.05; for(let k=0;k<58;k++){const t=k/60,X=cx+(x-cx)*t,Y=cy+(y+3-cy)*t,Z=cz+(z-cz)*t; if(ac(X,Y,Z)) c+=k<4?20:1; for(const r of TR) if(Y>r.y+r.H*.3&&Y<r.y+r.H+2&&Math.hypot(X-r.x,Z-r.z)<r.H*.4+2) c++;} if(c<bc){bc=c;B=[a,D,H];}} window.BC=bc; return B;};
 window.LOOK=(x,y,z,d,h,a)=>{p.fly=true; p.x=x+Math.sin(a)*d; p.z=z+Math.cos(a)*d; p.y=y+h; p.vy=0; p.yaw=Math.atan2(x-p.x,z-p.z); p.pitch=Math.atan2(y+4-G.Walk.eyeY,d);};
 window.UP=()=>{p.pitch=1.5;};
 window.ACT=kinds=>{UP(); const P=PL(),fs=G.Fest.site(P); for(let k=0;k<21;k++){const D=G.Folk.dayN(); for(const a of fs.acts){const r=G.Fest.act(P,a,D); if(r&&kinds.split(',').includes(r.kind)){const q=r.sets[Math.min(1,r.sets.length-1)]; setH(q[0]+(q[1]-q[0])*.45); window.AA=a; return r.kind+' '+r.inst+' D'+D;}} DAY(1);} return 'none'};
 window.CART=()=>{UP(); const P=PL(),fs=G.Fest.site(P); if(!fs.carts.length) return 'no carts'; for(let k=0;k<14;k++){const D=G.Folk.dayN(); let b=null,n=0,t=13.5; for(const c of fs.carts){const hr=G.Fest.cartHours(P,c,D); if(!hr) continue; let m=0,t0=0; for(const ag of P.folk) for(const v of G.Folk.day(P,ag,D).V) if(v.id==='snack'&&v.p.cart===c&&v.s<16&&v.s>12){m++; t0=t0||v.s;} if(m>n||!b){n=m;b=c;t=t0?t0+.05:Math.max(13.5,hr[0]+.5);}} if(b&&n>0){window.KK=b; setH(t); return b.food+' '+n+' D'+D;} DAY(1);} return 'no customers'};
 window.VAN=()=>{const P=PL(); let bd=-1,bn=-1,bv=null; for(let k=0;k<14;k++){const D=G.Folk.dayN()+k,r=G.IceVan.day(P,D); if(!r) continue; for(const v of r.V){let c=0; for(const ag of P.folk) for(const u of G.Folk.day(P,ag,D).V) if(u.id==='van'&&u.p.van===P.iv.S[v.k]&&u.s>=v.a-.05&&u.s<=v.d) c++; if(c>bn){bn=c;bv=v;bd=k;}}} if(!bv) return 'none'; DAY(bd); window.VV=bv; window.VQ=P.iv.S[bv.k]; setH(bv.a-.06); return 'D+'+bd+' kids '+bn;};
 return s.name })()`.replace(/\n/g, ' ');
const close = '(()=>{ G.Who.close(); G.Mind.bubs.length=0; return 1 })()';
export default {
  start: [...game(TOWN, 20261129), PREP, 'wait:12000'],
  shots: [
    { name: 'cart', title: 'A street-food cart of the town\'s culture: the vendor behind the counter, residents queue in front of it and leave with their food', steps: [
      'CART()', 'wait:6000', `(()=>{ const k=KK; const A=CLR(k.x,S0.y,k.z,30,24,k.yaw+.5); STEP(120,()=>LOOK(k.x,S0.y,k.z,A[1],A[2],A[0])); return k.food })()`, 'wait:3000'] },
    { name: 'juggler', title: 'A juggler on the square with a hat for coins; the passers-by stop to watch', steps: [close,
      `ACT('juggle')`, 'wait:6000', `(()=>{ const a=AA; const A=CLR(a.x,S0.y,a.z,26,20,a.yaw+.5); STEP(150,()=>LOOK(a.x,S0.y,a.z,A[1],A[2],A[0])); return 1 })()`, 'wait:3000'] },
    { name: 'musician', title: 'A street musician plays the instrument of the region (an accordion, a violin or a guitar) sitting on a crate', steps: [close,
      `ACT('music')`, 'wait:6000', `(()=>{ const a=AA; const A=CLR(a.x,S0.y,a.z,22,16,a.yaw+.3); STEP(150,()=>LOOK(a.x,S0.y,a.z,A[1],A[2],A[0])); return 1 })()`, 'wait:3000'] },
    { name: 'mime', title: 'A mime feels for an invisible wall in front of the passers-by', steps: [close,
      `ACT('mime')`, 'wait:6000', `(()=>{ const a=AA; const A=CLR(a.x,S0.y,a.z,22,16,a.yaw+.3); STEP(150,()=>LOOK(a.x,S0.y,a.z,A[1],A[2],A[0])); return 1 })()`, 'wait:3000'] },
    { name: 'van', title: 'The ice-cream van tours the town with its jingle; the kids run out to the kerb and get a cone', steps: [close,
      'VAN()', 'wait:4000', `(()=>{ const q=VQ; LOOK(q.x,S0.y,q.z,30,12,Math.atan2(q.rx,q.rz)); G.Walk.p.yaw+=Math.PI; STEP(60); const c=G.IceVan.car; return c?'van '+Math.hypot(c.x-q.x,c.z-q.z).toFixed(0):'no van yet' })()`, 'wait:6000',
      `(()=>{ const q=VQ; setH(VV.a+.08); const A=CLR(q.x,S0.y,q.z,40,20,Math.atan2(q.rx,q.rz)+.7); STEP(240,()=>LOOK(q.x,S0.y,q.z,A[1],A[2],A[0])); const c=G.IceVan.car; const iv=G.Fest&&PL().iv; return c?('van '+Math.hypot(c.x-q.x,c.z-q.z).toFixed(1)+' lane '+Math.hypot(c.x-iv.p[2*q.i],c.z-iv.p[2*q.i+1]).toFixed(1)+' v '+c.v.toFixed(1)):'no van' })()`, 'wait:3000'] },
  ],
};
