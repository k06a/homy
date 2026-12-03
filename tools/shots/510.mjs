// The farmers of the village at the wheel of the machines of the fields (79_farm_folk.js; the scene of tools/farmfolk.test.mjs):
// a machine at work with its farmer, the word he gives on a tap, and his card in the village while he is out in the field
import { game, TOWN } from './lib.mjs';
// the blocks with fields around the home, each asked for its village
const blocks = `(()=>{const W=G.Walk,T=W.w.T,p=W.p,F=G.Farm,L=window.FL=[]; for(let bz=Math.floor((p.z-3000)/336);bz<=Math.floor((p.z+3000)/336);bz++) for(let bx=Math.floor((p.x-3000)/256);bx<=Math.floor((p.x+3000)/256);bx++){ let any=false; for(let j=0;j<12&&!any;j++) any=!!F.fieldT(T,bx*4+(j&3),bz*3+(j>>2)); if(any) L.push([bx,bz]); } return L.length})()`;
const known = `until:(()=>{let n=0; for(const b of FL) if(G.FarmFolk.of(b[0],b[1])===undefined) n++; return !n})()`;
// a machine of operation op with a farmer, at work on a morning; the clock held at that hour, the camera by the machine
const pick = op => `(()=>{const W=G.Walk,p=W.p,T=W.w.T,F=G.Farm,FF=G.FarmFolk,C=[];
  window.hourAt=t=>{const L=G.Life,h=t%24; L.T=t; L.h=h; F.T=t; W.dayT=h>=7&&h<21?(h-7)/14*1080:1080+((h-21+24)%24)/10*360; G.Sky.t=null;};
  for(const b of FL){ const V=FF.of(b[0],b[1]); if(!V) continue; for(const o of [${op},0,1,3,2]){ const M=F.plan(b[0],b[1],o),f=M&&FF.row(V,b[0],b[1],o); if(f) C.push({bx:b[0],bz:b[1],op:o,M,V,f,d:(o===${op}?0:1e4)+Math.hypot(b[0]*256+128-V.x,b[1]*336+168-V.z)}); } }
  C.sort((a,b)=>a.d-b.d);
  for(const b of C) for(let d=60;d<60+G.FARM.L;d+=.004){ const h=d*24%24; if(h<9.6||h>10.4||Math.floor(d)%7===6) continue; const q=F.sOf(b.M,d*24); if(!q||!q.on) continue;
    window.FX={b,V:b.V,f:b.f,T:d*24,key:'farm:'+b.bx+':'+b.bz+':'+b.op+':'+q.n,s:FF.stl(b.V)}; return FX.key+' '+FX.s.name; }
  return 0})()`;
// the camera dist cells from the machine (where the clock has it, or the vehicle once it is made), up cells over it, on the side of its nose
const cam = (dist, up, pitch) => `(()=>{const W=G.Walk,p=W.p,F=G.Farm,c=F.cars.get(FX.key),q=F.sOf(FX.b.M,FX.T),a=c?[c.x,c.z,c.yaw]:FX.b.M.W.at(q.s); hourAt(FX.T); G.Wx.hold=0; G.Wx.setMode(1); W.night=false;
  const y=a[2]+.75, x=a[0]+Math.sin(y)*${dist}, z=a[1]+Math.cos(y)*${dist}; p.fly=true; p.x=x; p.z=z; p.y=(c?c.y:W.w.T.at(Math.floor(a[0]),Math.floor(a[1])))+${up}; p.vy=0; p.yaw=Math.atan2(a[0]-x,a[1]-z); p.pitch=${pitch}; return c?1:0})()`;
const made = (dist, up, pitch) => `until:(()=>{ ${cam(dist, up, pitch)}; return !!G.Farm.cars.get(FX.key) })()`;
const tap = `(()=>{const c=G.Farm.cars.get(FX.key),o=c&&(c.crew||[]).find(o=>o&&o.ag); if(!o) return 0; G.Town.tap(o); const t=document.querySelector('#toast'); G.toast(t?t.textContent:'',60000); return o.name})()`;   // (the word stays for the picture)
// in the village, by the field of his trade: the card of the farmer who is at the wheel
const card = `(()=>{const W=G.Walk,p=W.p,s=FX.s,P=G.Settle.plan(W.w,s),ag=P.folk[FX.f[0]],at=ag.job.pl||s; window.FA={P,ag,x:at.x+8,z:at.z+8}; hourAt(FX.T); p.fly=true; p.x=FA.x; p.z=FA.z; p.x=at.x-26; p.z=at.z-26; p.y=W.w.T.at(Math.floor(at.x),Math.floor(at.z))+34; p.vy=0; p.yaw=Math.PI/4; p.pitch=-.75; return ag.full})()`;   // (from above, looking down at the field of his trade)
const open = `(()=>{ hourAt(FX.T); if(G.Folk.P!==FA.P) return 0; G.Who.open(FA.P,FA.ag); G.Who.draw(); return G.FarmFolk.busy(FA.P,FA.ag)||'free' })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), blocks, known, pick(1)],
  shots: [
    { name: 'farmer-wheel', note: 1, title: 'A tractor ploughing its field: at the wheel a farmer of the nearest village, the same person on every visit and for every player', steps: [cam(26, 9, -.2), 'wait:8000', made(26, 9, -.2), 'wait:6000', cam(26, 9, -.2), 'wait:3000'] },
    { name: 'farmer-tap', note: 2, title: 'A tap on the driver: who he is, what he is doing and which village he is from', steps: [cam(13, 6, -.18), 'wait:4000', cam(13, 6, -.18), 'wait:1500', tap, 'wait:600'] },
    { name: 'farmer-card', note: 2, title: 'His card in the village at that hour: he is out ploughing, no second body of him walks there', steps: [`(()=>{G.toast('',1); return 1})()`, card, 'wait:12000', card, 'wait:6000', open, 'wait:1500', open, 'wait:500'] },
  ],
};
