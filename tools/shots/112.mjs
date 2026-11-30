// v112: everybody finds the way round walls and fences and gives way to each other; vehicles let people and animals go first
import { game, TOWN, view } from './lib.mjs';
// run the world holding the camera until the condition holds (at most n frames)
const run = (n, until = '0') => `(()=>{const W=G.Walk,T=G.Town,L=G.Life,F=G.Fauna,p=W.p,x=p.x,y=p.y,z=p.z; let i=0; for(;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0; if(${until}) break} return i})()`;
const cam = (x, z, y, tx, tz, pitch) => `(()=>{const p=G.Walk.p; G.Walk.night=false; p.fly=true; p.x=${x}; p.z=${z}; p.y=${y}; p.vy=0; p.yaw=Math.atan2(${tx}-(${x}),${tz}-(${z})); p.pitch=${pitch}; return 1})()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), 'wait:10000', 'G.Quality.lock=8; 1'],
  shots: [
    { name: 'dog-through-the-gate', title: 'The dog was called from the street into the garden: it does not go through the fence, it finds the gate', steps: [
      cam(52, -15, 79, 41, 1, -.7), 'wait:45000',
      `(()=>{const F=G.Fauna,d=F.list.find(c=>c.it.id==='pet_dog'); window.DOG=d; d.den=0; d.x=62.5; d.z=-3.5; d.y=64; d.hx=d.tx=36.5; d.hz=d.tz=14; d.go=true; d.wait=0; d.nv=null; return 1})()`,
      run(900, 'DOG.z>.4||!DOG.go'), 'wait:700'] },
    { name: 'cars-wait-for-the-cow', title: 'A cow and a sheep on the road: the cars stop and wait, then sound the horn and the animals trot off', steps: [
      cam(92, 10, 86, 58, -20, -.5), 'wait:30000',
      `(()=>{const F=G.Fauna,L=G.Lib.byId; const c=F.make(L.cow,58,64,-14,1.2,null,true); c.hx=58; c.hz=-14; c.wait=1e9; const s=F.make(L.sheep,50,64,-27,-.6,null,true); s.hx=50; s.hz=-27; s.wait=1e9; window.COW=[c,s]; return 1})()`,
      run(4000, 'T.cars.filter(c=>c.mode==="lane"&&c.v<.3&&Math.abs(c.x-55)<45).length>=2||T.cars.some(c=>c.shooT>1.2)'), 'wait:500'] },
    { name: 'cars-let-a-neighbour-cross', title: 'A neighbour steps up to the kerb: the cars that can still stop gently let them cross first', steps: [
      `(()=>{for(const c of COW){c.hx=20; c.hz=60; c.tx=20; c.tz=60; c.go=true; c.wait=0} return 1})()`,
      cam(-50, 8, 80, -80, -20, -.5), 'until:[...G.Life.fams.values()].some(f=>f.ready)', 'wait:3000',
      `(()=>{const L=G.Life,f=[...L.fams.values()].find(f=>f.ready); if(!f) return 'no family'; const a=f.mem.find(m=>m.role==='a')||f.mem[0], X=f.door.x+30; window.MAN=a; const P=[]; for(let k=0;k<60;k++){ P.push(k%2?[X,-39.5,1]:[X,-3.5,1]); P.push(k%2?[X,-3.5,0]:[X,-39.5,0]); } a.x=X+6; a.z=-3.5; a.y=64; a.hide=false; L.set(a,[{t:'go',pts:()=>P,say:'🚶 crossing the street'}]); window.MX=X; return X})()`,
      `(()=>{const p=G.Walk.p; p.fly=true; p.x=MX+30; p.z=8; p.y=84; p.yaw=Math.atan2(-30,-28); p.pitch=-.5; return 1})()`, 'wait:20000',
      run(12000, 'MAN.z<-9&&MAN.z>-30&&T.cars.some(c=>c.v<.5&&Math.abs(c.x-MX)<45&&Math.abs(c.z+20)<16)'), 'wait:500'] },
  ],
};
