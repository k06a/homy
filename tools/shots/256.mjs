// v256: no slipping between blocks that meet at a corner. Top-down maps drawn from the voxels of a live town: a wall built across the
// way of a resident and the way they really walked round it; a pillar built where somebody stands and where they are put a frame later
import { game, TOWN, LOAD } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const town = h => [`(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; p.fly=true; p.x=s.x+12; p.z=s.z+12; p.y=s.y+30; ${SETH} setH(${h}); return s.name})()`, 'wait:16000'];
// the live loop stands still between the steps (the steps run the world themselves)
const F = s => `(()=>{window.FRZ=0; try { return ${s} } finally { window.FRZ=1 }})()`;
const freeze = `(()=>{const W=G.Walk; if(!W._u){W._u=W.update; W.update=function(dt){ if(window.FRZ) return; return W._u.call(W,dt)};} window.FRZ=1; G.Wx.setMode(1); G.Fp.on=false; return 1})()`;
// one scene: a resident walking on a level way (12 cells free ahead), the camera over them, a wall (11 wide, 9 high) 4 cells ahead
// across the way of their plan; kept only if the wall really blocks the way and they go round it (else the wall goes and the next one)
const scene = `(()=>{const W=G.Walk,w=W.w,p=W.p,Nv=G.Nav,M=Nv.MAN,Fo=G.Folk,tried=new Set(); let log='';
  const hold=(x,y,z)=>{p.x=x;p.y=y;p.z=z;p.vy=0};
  const load=()=>{const t=performance.now(); w.fogR=G.Quality.view(); do w.update(p.x,p.y,p.z,200,w.fx,w.fz); while (!w._idle&&performance.now()-t<8000)};
  const way=o=>{const st=Fo.state(Fo.P,o.ag,Fo.dayN(),G.Life.h-(o.ag.lag||0)); if(!st||!st.r||!st.go||st.drv||st.v.car||st.bike||st.r.len-st.dist<40) return null; const q={}; Fo.along(st.r,st.dist+12,q,0,0); const l=Math.hypot(q.x-o.x,q.z-o.z); return l>6?[(q.x-o.x)/l,(q.z-o.z)/l]:null};
  for(let att=0;att<10;att++){
    const px=p.x,py=p.y,pz=p.z; let c=null,dir=null;
    for(let f=0;f<900&&!c;f++){ W.update(1/30); hold(px,py,pz); if(f<(att?30:300)||f%10) continue; for(const o of Fo.list){ if(!o.ag||!o.mob||o.on||o.hide||o.inst.legs===1||o.bike&&o.bike.on||tried.has(o)) continue; const v=way(o); if(v){c=o;dir=v;break} } }
    if(!c){ log+=' none'; continue; } tried.add(c); hold(c.x,c.y+30,c.z); load();
    const [fx,fz]=dir,y=Math.round(c.y); if(!Nv.loaded(Math.floor(c.x),Math.floor(c.z))||Nv.stand(Math.floor(c.x),Math.floor(c.z),y,M,1)!==y||Nv.pass(c.x,c.z,y,c.x+fx*12,c.z+fz*12,M)!==y){ log+=' uneven'; continue; }
    const cx=c.x+fx*4,cz=c.z+fz*4,b=w.B.wall,put=[],wl=[],x0=c.x,z0=c.z;
    for(let s=-5;s<=5;s++){const X=Math.floor(cx+fz*s),Z=Math.floor(cz-fx*s); wl.push([X,Z]); for(let k=0;k<9;k++) if(!w.get(X,y+k,Z)){ w.set(X,y+k,Z,b); put.push([X,y+k,Z]); }}
    const undo=()=>{ for(const [X,Y,Z] of put) w.set(X,Y,Z,0) };
    if(Nv.pass(x0,z0,y,x0+fx*8,z0+fz*8,M)>=0){ undo(); log+=' open'; continue; }
    const tr=[],hx=p.x,hy=p.y,hz=p.z; let i=0,det=0,past=0; for(;i<900;i++){ W.update(1/30); hold(hx,hy,hz); if(c.on||c.hide) break; const lt=tr[tr.length-1]; if(lt&&Math.hypot(c.x-lt[0],c.z-lt[2])>2) { past=0; break; } tr.push([c.x,c.y,c.z,c._d?1:0]); if(c._d) det++; const a=(c.x-x0)*fx+(c.z-z0)*fz; if(a>7&&!past) past=i; if(past&&i>past+40) break; }
    if(!det||!past){ undo(); log+=' det '+det+' past '+past; continue; }
    G.__t=tr; G.__wl=wl; G.__w=[cx,y,cz,x0,z0]; G.__f=dir; return 'ok after'+log+' frames '+i+' detour '+det;
  }
  return 'FAIL'+log})()`;
const draw = (title, sub) => `(()=>{const w=G.Walk.w,t=G.__t,[cx,y,cz,x0,z0]=G.__w,[fx,fz]=G.__f||[0,1],wl=G.__wl||[]; let a=1e9,b=-1e9,c=1e9,e=-1e9; for(const [x,,z] of t.concat(wl.map(q=>[q[0],0,q[1]]))){a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,z);e=Math.max(e,z)}
  const M=8; a=Math.floor(a)-M; b=Math.ceil(b)+M; c=Math.floor(c)-M; e=Math.ceil(e)+M; const W=1180,H=820,top=70,S=Math.max(4,Math.min((W-40)/(b-a),(H-top-20)/(e-c))),ox=(W-(b-a)*S)/2,oz=top+(H-top-20-(e-c)*S)/2;
  const cv=document.createElement('canvas'); cv.width=W; cv.height=H; cv.style.cssText='position:fixed;left:0;top:0;width:'+W+'px;height:'+H+'px;z-index:99999'; const g=cv.getContext('2d'); g.fillStyle='#f4f1ea'; g.fillRect(0,0,W,H);
  const px=x=>ox+(x-a)*S, pz=z=>oz+(z-c)*S, ws=new Set(wl.map(q=>q[0]+','+q[1]));
  const Nv=G.Nav; for(let X=a;X<b;X++) for(let Z=c;Z<e;Z++){ const f=Nv.stand(X,Z,y,Nv.MAN,1);
    g.fillStyle=ws.has(X+','+Z)?'#3b6fd6':f<0?'#55524c':f===y?'#dcd6c8':'#c9bfa8'; g.fillRect(px(X),pz(Z),S+.5,S+.5); }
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
  start: [...game({ ...TOWN, site: ['town'] }, 20261133), ...town(12.5), run(60), freeze],
  shots: [
    { name: 'round-the-wall-map', title: 'A wall (blue) is built across the way of a resident: the red line is where they really walked, round its end and on; nowhere through it, not even between two blocks that meet at a corner', steps: [F(scene), LOAD, F(draw('A wall is built across the way of a resident (blue): they walk round it', 'grey: no way at body height · beige: floor (darker: a step) · yellow: the planned straight way · red: the real walk (bright: going round) · green: start')), 'wait:3000'] },
    { name: 'pillar-map', title: 'A 3x3 stone pillar (blue) is built right where a resident stands: one frame later they stand on the nearest free floor', steps: [F(pillar), F(draw('A 3x3 stone pillar (blue) is built right where a resident stands on a street', 'green: where they stood (inside the new stone) · red: where they are one frame later, the nearest free floor')), 'wait:3000'] },
  ],
};
