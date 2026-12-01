// v254: no slipping between blocks that meet at a corner. Top-down maps drawn from the voxels of a live town: a wall built across the
// way of a resident and the way they really walked round it; a pillar built where somebody stands and where they are put a frame later
import { game, TOWN, LOAD } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const town = h => [`(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; p.fly=true; p.x=s.x+12; p.z=s.z+12; p.y=s.y+30; ${SETH} setH(${h}); return s.name})()`, 'wait:16000'];
// the live loop stands still between the steps (the steps run the world themselves)
const F = s => `(()=>{window.FRZ=0; try { return ${s} } finally { window.FRZ=1 }})()`;
const freeze = `(()=>{const W=G.Walk; if(!W._u){W._u=W.update; W.update=function(dt){ if(window.FRZ) return; return W._u.call(W,dt)};} window.FRZ=1; G.Wx.setMode(1); G.Fp.on=false; return 1})()`;
const pick = `(()=>{const W=G.Walk,w=W.w,p=W.p,Nv=G.Nav,M=Nv.MAN,Fo=G.Folk,px=p.x,py=p.y,pz=p.z; let c=null,best=0,dir=null;
  const way=o=>{const st=Fo.state(Fo.P,o.ag,Fo.dayN(),G.Life.h-(o.ag.lag||0)); if(!st||!st.r||!st.go||st.drv||st.v.car||st.bike||st.r.len-st.dist<40) return null; const q={}; Fo.along(st.r,st.dist+12,q,0,0); const l=Math.hypot(q.x-o.x,q.z-o.z); return l>6?[(q.x-o.x)/l,(q.z-o.z)/l]:null};
  const open=(o,fx,fz)=>{const y=Math.round(o.y); if(Nv.pass(o.x,o.z,y,o.x+fx*10,o.z+fz*10,M)<0) return 0; let sd=0; for(const s of [-7,7]) if(Nv.pass(o.x+fx*5,o.z+fz*5,y,o.x+fx*5+fz*s,o.z+fz*5-fx*s,M)>=0) sd++; if(!sd) return 0;
    let n=0; for(let a=-10;a<=10;a+=2) for(let b=-10;b<=10;b+=2) if(Nv.stand(Math.floor(o.x)+a,Math.floor(o.z)+b,y,M,1)===y) n++; return n+sd*20};
  const cnt=[0,0,0]; for(let f=0;f<1500&&!c;f++){ W.update(1/30); p.x=px;p.y=py;p.z=pz;p.vy=0; if(f<300||f%15) continue;
    for(const o of Fo.list){ if(!o.ag||!o.mob||o.on||o.inst.legs===1||o.hide||o.bike&&o.bike.on) continue; cnt[0]++; const v=way(o); if(!v) continue; cnt[1]++; const n=Nv.loaded(Math.floor(o.x),Math.floor(o.z))?open(o,v[0],v[1]):1; if(n) cnt[2]++; if(n>best){best=n;c=o;dir=v} } }
  if(!c) return 'none '+cnt+' folk '+Fo.list.length; G.__c=c; G.__f=dir; p.fly=true; p.x=c.x; p.z=c.z; p.y=c.y+30; return c.name+' '+best})()`;
// the wall 11 wide, 9 high, 4 cells ahead across the way; then the person is followed for up to 25 s and the cells under their feet are recorded
const go = `(()=>{const W=G.Walk,w=W.w,p=W.p,c=G.__c,[fx,fz]=G.__f,px=p.x,py=p.y,pz=p.z,cx=c.x+fx*4,cz=c.z+fz*4,y=Math.round(c.y),b=w.B.wall; const x0=c.x,z0=c.z; const wl=G.__wl=[];
  for(let s=-5;s<=5;s++){const X=Math.floor(cx+fz*s),Z=Math.floor(cz-fx*s); wl.push([X,Z]); for(let k=0;k<9;k++) if(!w.get(X,y+k,Z)) w.set(X,y+k,Z,b);}
  const tr=[]; let i=0,inside=0,past=0; for(;i<750;i++){ W.update(1/30); p.x=px;p.y=py;p.z=pz;p.vy=0; const la=tr[tr.length-1]; if(la&&!c.on){ const P={up:3,hh:6},st=(X,Z,yy)=>{for(let Y=yy+P.up;Y>=yy-8;Y--) if(w.solid(X,Y-1,Z)&&!w.solid(X,Y,Z)){for(let k=1;k<P.hh;k++) if(w.solid(X,Y+k,Z)) return -1; return Y} return -1};
    let pX=Math.floor(la[0]),pZ=Math.floor(la[2]),yy=st(pX,pZ,Math.round(la[1])),n=Math.ceil(Math.hypot(c.x-la[0],c.z-la[2])*3),bad=0; if(yy>=0) for(let q=1;q<=n&&!bad;q++){const t=q/n,X=Math.floor(la[0]+(c.x-la[0])*t),Z=Math.floor(la[2]+(c.z-la[2])*t); if(X===pX&&Z===pZ) continue; if(X!==pX&&Z!==pZ&&st(X,pZ,yy)<0&&st(pX,Z,yy)<0){bad='corner';break} const f=st(X,Z,yy); if(f<0){bad='cell';break} yy=f;pX=X;pZ=Z;}
    if(bad){ G.__th=(G.__th||[]); G.__th.push([i,bad,la[0].toFixed(2),la[2].toFixed(2),c.x.toFixed(2),c.z.toFixed(2),c._d]); } }
  tr.push([c.x,c.y,c.z,c._d?1:0]); if(G.Nav.inside(c,G.Nav.MAN)) inside++; const a=(c.x-x0)*fx+(c.z-z0)*fz; if(a>9&&!past) past=i; if(past&&i>past+45) break; }
  G.__t=tr; G.__w=[cx,y,cz,x0,z0]; return 'frames '+i+' past '+past+' inside '+inside+' end '+((c.x-x0)*fx+(c.z-z0)*fz).toFixed(1)+' side '+((c.x-x0)*fz-(c.z-z0)*fx).toFixed(1)})()`;
const draw = (title, sub) => `(()=>{const w=G.Walk.w,t=G.__t,[cx,y,cz,x0,z0]=G.__w,[fx,fz]=G.__f||[0,1],wl=G.__wl||[]; let a=1e9,b=-1e9,c=1e9,e=-1e9; for(const [x,,z] of t.concat(wl.map(q=>[q[0],0,q[1]]))){a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,z);e=Math.max(e,z)}
  const M=8; a=Math.floor(a)-M; b=Math.ceil(b)+M; c=Math.floor(c)-M; e=Math.ceil(e)+M; const W=1180,H=820,top=70,S=Math.max(4,Math.min((W-40)/(b-a),(H-top-20)/(e-c))),ox=(W-(b-a)*S)/2,oz=top+(H-top-20-(e-c)*S)/2;
  const cv=document.createElement('canvas'); cv.width=W; cv.height=H; cv.style.cssText='position:fixed;left:0;top:0;width:'+W+'px;height:'+H+'px;z-index:99999'; const g=cv.getContext('2d'); g.fillStyle='#f4f1ea'; g.fillRect(0,0,W,H);
  const px=x=>ox+(x-a)*S, pz=z=>oz+(z-c)*S, ws=new Set(wl.map(q=>q[0]+','+q[1]));
  for(let X=a;X<b;X++) for(let Z=c;Z<e;Z++){ let s=0; for(let k=1;k<7;k++) if(w.solid(X,y+k,Z)){s=1;break} const fl=w.solid(X,y-1,Z);
    g.fillStyle=ws.has(X+','+Z)?(s?'#3b6fd6':'#a9c4f5'):s?'#55524c':fl?'#dcd6c8':'#bfe0f0'; g.fillRect(px(X),pz(Z),S+.5,S+.5); }
  g.setLineDash([S*.8,S*.6]); g.strokeStyle='#e0a800'; g.lineWidth=Math.max(2,S*.35); g.beginPath(); g.moveTo(px(x0),pz(z0)); g.lineTo(px(x0+fx*40),pz(z0+fz*40)); g.stroke(); g.setLineDash([]);
  g.lineWidth=Math.max(2.5,S*.4); g.lineCap='round'; for(let i=1;i<t.length;i++){ g.strokeStyle=t[i][3]?'#e02424':'#7a1010'; g.beginPath(); g.moveTo(px(t[i-1][0]),pz(t[i-1][2])); g.lineTo(px(t[i][0]),pz(t[i][2])); g.stroke(); }
  const dot=(q,col,r)=>{g.fillStyle=col; g.beginPath(); g.arc(px(q[0]),pz(q[2]),r,0,7); g.fill(); g.strokeStyle='#fff'; g.lineWidth=2; g.stroke()}; dot(t[0],'#1f9d55',S*.9); dot(t[t.length-1],'#e02424',S*.9);
  g.fillStyle='#222'; g.font='bold 24px sans-serif'; g.fillText(${JSON.stringify(title)},20,34); g.font='17px sans-serif'; g.fillStyle='#444'; g.fillText(${JSON.stringify(sub)},20,58);
  document.body.appendChild(cv); G.__cv=cv; return 'scale '+S.toFixed(1)})()`;

const pillar = `(()=>{const W=G.Walk,w=W.w,p=W.p,Nv=G.Nav,Fo=G.Folk,px=p.x,py=p.y,pz=p.z; G.__cv&&G.__cv.remove(); let c=null;
  for(let f=0;f<900&&!c;f++){ W.update(1/30); p.x=px;p.y=py;p.z=pz;p.vy=0; if(f%5) continue; for(const o of Fo.list){ if(!o.ag||o.on||o.hide||o.inst.legs===1||!o._k||!Nv.loaded(Math.floor(o.x),Math.floor(o.z))||Math.hypot(o.x-px,o.z-pz)>60) continue; c=o; break } }
  if(!c) return 'none'; const X=Math.floor(c.x),Z=Math.floor(c.z),y=Math.round(c.y),b=w.B.stone,x0=c.x,z0=c.z,wl=G.__wl=[]; for(let a=-1;a<=1;a++)for(let e=-1;e<=1;e++){ wl.push([X+a,Z+e]); for(let k=0;k<7;k++) if(!w.get(X+a,y+k,Z+e)) w.set(X+a,y+k,Z+e,b);}
  const was=Nv.inside(c,Nv.MAN); W.update(1/30); p.x=px;p.y=py;p.z=pz; const t=[[x0,y,z0,0],[c.x,y,c.z,1]]; G.__t=t; G.__w=[X,y,Z,x0,z0]; G.__f=[0,0];
  return 'inside before '+was+' after '+Nv.inside(c,Nv.MAN)+' moved '+Math.hypot(c.x-x0,c.z-z0).toFixed(2)})()`;
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261133), ...town(12.5), run(60), freeze, F(pick), LOAD],
  shots: [
    { name: 'round-the-wall-map', title: 'A wall (blue) is built across the way of a resident: the red line is where they really walked, round its end and on; nowhere through it, not even between two blocks that meet at a corner', steps: [F(go), F(draw('A wall is built across the way of a resident (blue): they walk round it', 'grey: blocked at body height · beige: walkable floor · yellow dashes: the planned straight way · red: where they really walked · green dot: start')), 'wait:3000'] },
    { name: 'pillar-map', title: 'A 3x3 stone pillar (blue) is built right where a resident stands: one frame later they stand on the nearest free floor', steps: [F(pillar), F(draw('A 3x3 stone pillar (blue) is built right where a resident stands on a street', 'green: where they stood (inside the new stone) · red: where they are one frame later, the nearest free floor')), 'wait:3000'] },
  ],
};
