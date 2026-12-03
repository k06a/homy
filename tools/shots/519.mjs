// The end of a road is nobody's parking place (74_town.js: Town.roam, rdTurn; the scenes of tools/rdend.test.mjs): the gate of a town
// in the morning peak without the rule and with it, and a vehicle that turns round at the end of a track into a village
import { game, TOWN, LOAD } from './lib.mjs';
// the road ends within reach: into a planned town with streets and a gate (EA), tracks into villages (EB), nearest first
const ends = `(()=>{const W=G.Walk,p=W.p,T=G.Town,w=W.w,A=[],B=[];
  for(const r of G.Roads.list(w.T,p.x-5000,p.z-5000,p.x+5000,p.z+5000,1)) if(!r.ring) for(const dir of [0,1]){
    const P=T.rdPath(r,dir,0),n0=P.n,e=n0-1; if(n0<500) continue; const x=P.x[e],z=P.z[e],s=G.Settle.at(w.T,x,z); if(!s) continue;
    const Q=G.Settle.plan(w,s),d=Math.hypot(x-p.x,z-p.z); if(!Q) continue;
    if(!Q.zones){ if(r.cls===1&&!r.home) B.push({d,r,dir,name:s.name}); continue; }
    const net=G.Urban.net(Q); if(!net||!net.E.length||r.cls<2) continue; const hx=x-P.x[n0-8],hz=z-P.z[n0-8],hl=Math.hypot(hx,hz)||1; if(G.Urban.gate(Q,net,x,z,hx/hl,hz/hl)) A.push({d,r,dir,name:s.name});
  }
  A.sort((a,b)=>a.d-b.d); B.sort((a,b)=>a.d-b.d); window.EA=A; window.EB=B; return (A[0]&&A[0].name)+' / '+(B[0]&&B[0].name)})()`;
// the camera over lane `which` (0 the road into the town, 1 the track into the village), `back` cells before its end, looking along
// it to the end; 8:00, the morning peak, clear weather. HERE() holds it there while the frames run
const cam = (which, back, side, up, pitch) => `(()=>{const W=G.Walk,p=W.p,T=G.Town,E=(${which}?EB:EA)[0],P=window.RP=T.rdPath(E.r,E.dir,0),e=P.n-${back},f=Math.min(P.n-1,e+60);
  const yaw=Math.atan2(P.x[f]-P.x[e],P.z[f]-P.z[e]),x=P.x[e]+Math.cos(yaw)*${side},z=P.z[e]-Math.sin(yaw)*${side},y=T.hAt(P.x[e],P.z[e],P)+${up};
  window.RQ=T.rdQ(P,E.r,E.dir,0); W.night=false; W.dayT=1/14*1080; G.Wx.hold=0; G.Wx.setMode(1);
  window.HERE=()=>{p.fly=true; p.x=x; p.z=z; p.y=y; p.vy=0; p.yaw=yaw; p.pitch=${pitch};}; HERE(); return E.name})()`;
// the frames of `sec` seconds of the game (or until `stop` holds), the camera held
const run = (sec, stop) => `(async()=>{const W=G.Walk; let f=0; for(;f<30*${sec};f++){ HERE(); W.update(1/30); if(${stop || 'false'}) break; if(f%20===19) await new Promise(r=>setTimeout(r,4)); } HERE(); return f})()`;
// every stall of the town taken; the cars of the stream made anew from here
const full = `(()=>{const T=G.Town; T.held=()=>true; for(let i=T.cars.length-1;i>=0;i--) if(T.cars[i].rj!=null) T.cars.splice(i,1); for(const k of [0,1]){ const L=T.rdPath(EA[0].r,k,0); if(L.made) L.made.clear(); } return 1})()`;
// the game as it was: with no stall to take a car pulls up in its lane and waits
const old = `(()=>{const T=G.Town; T.roam=()=>null; T.rdTurn=()=>{}; return 1})()`;
// a vehicle of the stream of a few minutes ago put on the track `at` cells before its end
const make = at => `(()=>{const T=G.Town,P=RP,Q=RQ,M=P.made||(P.made=new Set()); let j=Math.floor(G.Wx.clock()/Q.D)-1,c=null;
  for(let k=0;k<60&&!c;k++,j--){ if(M.has(j)) continue; c=T.rdMake(P,Q,j,P.n-${at}); if(c&&c.units.length>1){ T.cars.splice(T.cars.indexOf(c),1); c=null; } else if(c) M.add(j); }
  window.RC=c; return c?c.kind:0})()`;
// the camera by that vehicle: of the places round it, the one with the clearest line of sight to it (trees stand by the track)
const by = () => `(()=>{const W=G.Walk,p=W.p,w=W.w,c=RC; let best=null,bn=1e9;
  for(const [dist,up] of [[15,8],[12,12],[9,16]]) for(let k=0;k<12;k++){ const a=c.yaw+k*Math.PI/6+.3,x=c.x+Math.sin(a)*dist,z=c.z+Math.cos(a)*dist,y=c.y+up; let n=0;
    for(let i=1;i<40;i++){ const t=i/40; if(w.get(Math.floor(x+(c.x-x)*t),Math.floor(y+(c.y+3-y)*t),Math.floor(z+(c.z-z)*t))) n++; } for(let i=-2;i<=2;i++) if(w.get(Math.floor(x),Math.floor(y+i),Math.floor(z))) n+=5;
    if(n<bn){ bn=n; best={x,y,z,yaw:Math.atan2(c.x-x,c.z-z),pitch:-Math.atan2(up-2,dist)}; } }
  window.HERE=()=>{p.fly=true; p.x=best.x; p.z=best.z; p.y=best.y; p.vy=0; p.yaw=best.yaw; p.pitch=best.pitch;}; HERE(); return bn})()`;
// a car of the stream on the lane in front of the camera, on its way in
const coming = `G.Town.cars.some(c=>c.rk===RP&&c.route&&c.route.path===RP&&c.route.s>RP.n-215&&c.route.s<RP.n-185)`;
const world = [...game({ ...TOWN, site: ['town'] }, 20261129, true), ends];
export default {
  scenes: [
    { id: 'before', start: [...world, cam(0, 250, 9, 26, -.3), run(8), 'wait:4000', old, full], shots: [
      { name: 'gate-row-before', note: 1, title: '🚗 Before: with every stall of the town taken, the cars of the morning peak pulled up in the lane at its gate and stood there in a row', steps: [run(150), LOAD, 'wait:3000', run(.2)] }] },
    { id: 'after', start: [...world, cam(0, 250, 9, 26, -.3), run(8), 'wait:4000', full], shots: [
      { name: 'gate-drive-on', note: 1, title: '🚗 Now: the same gate at the same hour: with no stall to take a car drives on along the streets, the lane stays clear', steps: [run(150), LOAD, run(90, coming), 'wait:2000'] },
      { name: 'village-turn', note: 2, title: '↩️ At the end of a track into a village the driver turns round, forward and back, and drives off the way it came', steps: [cam(1, 60, 14, 22, -.5), run(8), 'wait:4000', make(120), run(60, 'RC.route&&RC.route.tb&&RC.route.tb.m'), by(), run(3), LOAD, 'wait:2500', run(.2)] }] },
  ],
};
