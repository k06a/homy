// v391: the town underground (35_under.js): manholes in the streets, collectors and service tunnels along the street net, chambers and
// utility rooms where they meet, basements under the houses with a passage to the tunnel under their street, play from above underground,
// and the police who follow only if they saw the player go down.
import { game, TOWN, LOAD } from './lib.mjs';
// the nearest town to the home and its underground (G.__U), a collector manhole, a utility room, a basement with a passage
const FIND = `(()=>{const W=G.Walk,w=W.w; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;}
  const U=G.Under.lay(G.Settle.plan(w,s)), by=o=>Math.hypot(o.x-s.x,o.z-s.z); W.night=false;
  G.__s=s; G.__U=U; G.__M=U.M.filter(m=>m.how==='col').sort((a,b)=>by(a)-by(b))[0]||U.M.slice().sort((a,b)=>by(a)-by(b))[0];
  G.__C=U.C.filter(c=>c.kind==='pump'||c.kind==='power').sort((a,b)=>by(a)-by(b))[0]||U.C.filter(c=>c.kind)[0];
  G.__Q=U.Q.slice().sort((a,b)=>by(a.B.b)-by(b.B.b))[0];
  return s.name+': '+[U.E.length,U.M.length,U.C.length,U.B.length,U.Q.length].join('/')})()`;
// stand (not flying) at x, z on the height y, look along yaw/pitch, run the game a little; zoom: 0 first person, else third person
const STAND = (fn, zoom = 0, secs = .5) => [`(()=>{const W=G.Walk,p=W.p,U=G.__U; G.Law.hold=0; const [x,z,y,yaw,pitch]=(${fn})(G,U); p.fly=false; p.x=x; p.z=z; p.y=y; p.vy=0; p.yaw=yaw; p.pitch=pitch; W.setZoom(${zoom}); for(let i=0;i<60*${secs};i++) W.update(1/60); return [G.Under.lab,G.Under.inn,p.y.toFixed(1)].join(' ')})()`, LOAD, 'wait:12000'];
// the collector manhole: in the street, then at the foot of its shaft
const MH = '(G,U)=>{const M=G.__M, a=Math.atan2(-M.sx,-M.sz)+.5; return [M.x+.5-Math.sin(a)*2.2, M.z+.5-Math.cos(a)*2.2, U.gy+.2, a, -1.15]}';
const FOOT = '(G,U)=>{const M=G.__M; return [M.x+.5,M.z+.5,U.F+.2,Math.atan2(-M.sx,-M.sz),1.15]}';
// along a tunnel (k 1 collector, 0 service): on the walkway in its middle, looking along it
const ALONG = k => `(G,U)=>{const e=U.E.filter(e=>e.k===${k}&&e.len>30).sort((a,b)=>Math.hypot(a.ax-G.__s.x,a.az-G.__s.z)-Math.hypot(b.ax-G.__s.x,b.az-G.__s.z))[0]; const t=e.len*.3, l=(e.hin-2)*(${k}?1:0); return [e.ax+e.ux*t+e.nx*l, e.az+e.uz*t+e.nz*l, U.F+.2, Math.atan2(e.ux,e.uz)+${k ? '-.12' : '0'}, -.08]}`;
const ROOM = '(G,U)=>{const c=G.__C, a=.8; return [c.x-Math.sin(a)*(c.hs-3), c.z-Math.cos(a)*(c.hs-3), U.F+.2, a, -.2]}';
// the basement: at the foot of its stairs, looking into it; the passage: at its end in the tunnel, looking up it to the basement
const BASE = '(G,U)=>{const B=G.__Q.B, f=B.foot, c=[[B.x0+3,B.z0+3],[B.x1-3,B.z0+3],[B.x0+3,B.z1-3],[B.x1-3,B.z1-3]].sort((a,b)=>Math.hypot(b[0]-f[0],b[1]-f[1])-Math.hypot(a[0]-f[0],a[1]-f[1]))[0]; return [c[0]+.5, c[1]+.5, B.Bs+.2, Math.atan2(f[0]-c[0],f[1]-c[1]), .05]}';
const PASS = '(G,U)=>{const Q=G.__Q, d=Q.d, [x,z]=d.pt(d.mid-.5,-Q.K+1), [bx,bz]=d.pt(d.mid-.5,0); return [x, z, U.F+.2, Math.atan2(bx-x,bz-z), .25]}';
// the police: a patrol car by the manhole, its crew saw the player go down (seen) or stands far off (unseen)
const COPS = (dx, see, t = 2.2) => `(()=>{const L=G.Law,W=G.Walk,p=W.p,M=G.__M,U=G.__U; if(W.ride){L.let=1; G.Drive.exit(true); L.let=0;} L.reset(W.w); G.Under.reset(); p.fly=false; p.x=M.x+.5; p.z=M.z+.5; p.y=U.gy+.2; p.vy=0; L.wanted(); L.next=1e9;
  const c=L.make('car_police',M.x+${dx},M.z,0); c.y=G.Ground.road(c.x,c.z); G.Town.cars.push(c); L.cars.push(c); L.out(c); G.Under.toggle(); for(let i=0;i<60*${t};i++) W.update(1/60); return [G.Under.known, G.Under.inn, L.cops.length].join(' ')})()`;
const RUN = (secs, cond) => `(()=>{const W=G.Walk; for(let i=0;i<60*${secs};i++){ W.update(1/60); if(${cond || 'false'}) break; } return [G.Law.st, G.Law.cops.filter(o=>G.Under.under(o)).length, G.Law.hunters(), G.Walk.p.y.toFixed(1)].join(' ')})()`;
// the nearest town with service tunnels (a town of wide streets has collectors only)
const FIND2 = `(()=>{const W=G.Walk,w=W.w,all=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1) all.push(q);} all.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)); W.night=false;
  for(const s of all){const U=G.Under.lay(G.Settle.plan(w,s)); if(U&&U.E.some(e=>e.k===0&&e.len>30)){G.__s=s; G.__U=U; return s.name}} return 'none'})()`;
export default {
  scenes: [
    { id: 'under', start: [...game(TOWN, 20261133, true), FIND], shots: [
      { name: 'ug-manhole', title: '🕳️ A manhole in the carriageway: standing on its cover, the green button takes you down', steps: STAND(MH) },
      { name: 'ug-shaft', title: '🪜 At the foot of the shaft: rungs up to the cover, the green button climbs out', steps: STAND(FOOT) },
      { name: 'ug-collector', title: '🌊 A collector under a main street: a brick vault, the channel in the middle, walkways and lamps', steps: STAND(ALONG(1)) },
      { name: 'ug-room', title: '⚙️ A utility room where the tunnels meet', steps: STAND(ROOM) },
      { name: 'ug-basement', title: '🏚️ The basement of a town house: the stairs come down into it, lamps, shelves and a boiler', steps: STAND(BASE) },
      { name: 'ug-passage', title: '🚪 From the tunnel a passage goes up to the basement of the house over it', steps: STAND(PASS) },
      { name: 'ug-top', title: '🗺️ Playing from above under the ground: the town over the head is cut away, the plan of the tunnels shows', steps: [...STAND(ALONG(1)), `(()=>{const B=G.BigMap; if(!B.on) G.Walk.act('bmplay'); else if(!B.play) B.setPlay(true); B.pz=2.2; B.follow=true; return 1})()`, 'wait:25000'] },
      { name: 'ug-cops-seen', title: '🚨 The police saw the player go down: an officer climbs down the same shaft', steps: [`(()=>{const B=G.BigMap; if(B.on) B.close(); return 1})()`, COPS(16, 1, 1.75), `(()=>{const W=G.Walk,p=W.p,M=G.__M,U=G.__U,q=G.Under.edge(U,M.x,M.z),e=q.e,k=q.t+11<e.len?11:-11; p.x=M.x+.5+e.ux*k; p.z=M.z+.5+e.uz*k; p.vy=0; for(let i=0;i<30;i++) W.update(1/60); return [p.x.toFixed(0),p.z.toFixed(0),p.y.toFixed(1)].join(' ')})()`, RUN(25, 'G.Law.cops.some(o=>o.ugc&&o.ugc.t>1.1)'), `(()=>{const W=G.Walk,p=W.p,M=G.__M; p.yaw=Math.atan2(M.x+.5-p.x,M.z+.5-p.z); p.pitch=.32; W.setZoom(0); G.Law.hold=1; return 1})()`, 'wait:12000'] },
      { name: 'ug-cops-lost', title: '🤫 Nobody saw it: the officers search the street, and every minute in hiding one of them gives up', steps: [`(()=>{G.Law.hold=0; return 1})()`, COPS(95, 0), `(()=>{G.Law.next=8; G.Law.cops.forEach(o=>{o.x=G.__M.x+95; o.z=G.__M.z+4}); return 1})()`, 'wait:6000', RUN(80, 'G.Law.hunters()<2'), 'wait:600'] },
    ] },
    { id: 'service', start: [...game(TOWN, 20261133, true), FIND2], shots: [
      { name: 'ug-service', title: '🔌 A service tunnel under a side street: water pipes on one wall, cables on the other, a gutter in the floor', steps: STAND(ALONG(0)) },
    ] },
  ],
};
