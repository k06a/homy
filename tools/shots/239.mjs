// multistorey car parks in towns and cities: decks, ramps, parked cars, the P on the stair tower, the roof, a car driving up
import { game, TOWN } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the best garage of the towns around (two rows, the most decks); G.__g — the garage, GP(a, b) — a point of it in its own cells (a along the front,
// b inwards, 37_garage.js). look(a, b, y, ta, tb, ty): the camera at (a, b, y) looking at (ta, tb, ty); with free = true it first slides back along
// that line until no building of the plan stands between it and the target
const FIND = `(()=>{const W=G.Walk,w=W.w; let best=null,sc=-1; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(!q||q.kind<1) continue; const Q=G.Settle.plan(w,q); for(const g of Q.garages||[]){const v=g.two*10+g.K+g.n*.5-Math.hypot(q.x,q.z)/4000; if(v>sc){sc=v;best=[q,Q,g];}}}
  const [s,P,g]=best; G.__s=s; G.__P=P; G.__g=g; window.GP=(a,b)=>G.Garage.pt(g,a,b); W.night=false; G.Wx.hold=0; G.Wx.setMode(1); ${SETH} setH(11);
  const hit=(x,y,z,X,Y,Z)=>{for(const b of P.bld){if(b.x1>=g.x0&&b.x0<=g.x1&&b.z1>=g.z0&&b.z0<=g.z1) continue; let top=0; for(const v of b.vols) top=Math.max(top,v.y0+v.h+12); for(let t=0;t<=1;t+=.02){const px=x+(X-x)*t,pz=z+(Z-z)*t,py=y+(Y-y)*t; if(px>=b.x0-1&&px<=b.x1+1&&pz>=b.z0-1&&pz<=b.z1+1&&py<=top) return true;}} return false};
  window.look=(a,b,y,ta,tb,ty,free)=>{const p=W.p,[X,Z]=GP(ta,tb),gy=G.__s.y; let [x,z]=GP(a,b); if(free) for(let k=0;k<40&&hit(x,y,z,X,ty,Z);k++){const d=Math.hypot(x-X,z-Z); x+=(x-X)/d*6; z+=(z-Z)/d*6; y+=4;} if(W.ride){G.Drive.exit(true);G.Drive.end();} if(!p.fly) W.act('fly'); Object.assign(p,{x:x+.5,z:z+.5,y:gy+y,vy:0,yaw:Math.atan2(X-x,Z-z),pitch:Math.atan2(ty-y,Math.hypot(X-x,Z-z))}); const st={x:p.x,y:p.y,z:p.z}; for(let i=0;i<150;i++){W.update(1/60); Object.assign(p,st,{vy:0});} return Math.round(y)};
  return s.name+' ('+s.style+'): '+g.K+' decks, '+g.n+' stalls a row, '+(g.two?'two rows':'one row')})()`.replace(/\n/g, ' ');
// the player at the wheel of a car at the way in, driving straight up the first ramp: how high it gets
const DRIVE = `(()=>{const W=G.Walk,T=G.Town,g=G.__g,p=W.p,[x,z]=GP(6,-6),[X,Z]=GP(6,20),yaw=Math.atan2(X-x,Z-z); if(p.fly) W.act('fly'); T.carT=1e9; T.routeT=1e9; T.cars.length=0;
  const c=T.build('car',x+.5,z+.5,yaw,{solo:1,seed:77}); T.cars.push(c); c.y=G.__s.y; c.mode='park'; c.v=0; T.place(c,0); Object.assign(p,{x:x+3,y:c.y,z,vy:0,yaw,pitch:-.1,ground:true}); G.Drive.enter({u:c,n:0,now:1}); G.Drive.end(); p.yaw=yaw; window.HC=c;
  W.joy=[0,-.6]; let top=0,i=0; for(;i<900&&top<13;i++){W.update(1/60); top=Math.max(top,c.y-G.__s.y);} for(let j=0;j<25;j++) W.update(1/60); W.joy=[0,0]; c.v=0; for(let j=0;j<60;j++) W.update(1/60); return 'up '+(c.y-G.__s.y)+' cells (a deck is 14) in '+(i/60).toFixed(1)+' s'})()`.replace(/\n/g, ' ');
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261133), FIND, 'wait:8000'],
  shots: [
    { name: 'garage-street', title: 'A multistorey car park in the city: open decks with a coloured stripe, the ramps seen through the side, the stair tower with a big P, the way in from the street', steps: [`look(-30, -40, G.__g.K * 14 + 10, G.__g.W >> 1, G.__g.D >> 1, 20, 1)`, 'wait:30000'] },
    { name: 'garage-front', title: 'The car park among the houses of its quarter, seen from over the street it faces', steps: [`look(G.__g.W >> 1, -70, G.__g.K * 9, G.__g.W >> 1, 0, G.__g.K * 7, 1)`, 'wait:30000'] },
    { name: 'garage-ramp-side', title: 'The ramp side: one straight ramp per storey, stacked up to the roof, the sloped parapets follow them', steps: [`look(-45, G.__g.D >> 1, G.__g.K * 7 + 8, 6, G.__g.D >> 1, G.__g.K * 7, 1)`, 'wait:30000'] },
    { name: 'garage-deck', title: 'Inside, on the first deck: stalls on both sides of the aisle, lamps under the deck above, cars of townsfolk', steps: [`look(G.__g.two ? 42 : 20, G.__g.D - 6, 22, G.__g.two ? 42 : 20, 4, 15)`, 'wait:25000'] },
    { name: 'garage-roof', title: 'The roof deck is parked on too, the last ramp comes up through it', steps: [`look(G.__g.W + 20, G.__g.D + 20, G.__g.K * 14 + 40, G.__g.W >> 1, G.__g.D >> 1, G.__g.K * 14, 1)`, 'wait:30000'] },
    { name: 'garage-night', title: 'At night the decks are lit', steps: [`(()=>{${SETH} setH(22.5); G.Walk.night=true; return 1})()`, `look(-30, -40, G.__g.K * 14 + 10, G.__g.W >> 1, G.__g.D >> 1, 20, 1)`, 'wait:30000'] },
    { name: 'garage-drive', title: 'Any car drives in and up the ramp to the next deck (3.5 s from the street)', steps: [`(()=>{${SETH} setH(11); G.Walk.night=false; return 1})()`, DRIVE, `(()=>{const W=G.Walk,p=W.p; if(!W.tp) W.act('tp'); p.yaw+=2.6; p.pitch=-.25; for(let i=0;i<30;i++) W.update(1/60); return 1})()`, 'wait:25000'] },
  ],
};
