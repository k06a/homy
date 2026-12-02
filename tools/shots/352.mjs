// v352: the home street has two lanes of about 4 m (worlds since GENV.gw 32, 31_terrain.js ROAD.use): the carriageway is 8.2 m instead
// of 5.4 m, the far sidewalk moved out with it. A car in each lane, seen from above the street and from the driver's height.
import { game, TOWN, view } from './lib.mjs';
const PRE = `const W=G.Walk,p=W.p,T=G.Town,R=G.dbg.ROAD,run=s=>{for(let i=0;i<s*60;i++)W.update(1/60)},clr=x=>{for(const c of T.cars.slice()) if(c.mode==='lane'&&Math.abs(c.x-x)<90) T.cars.splice(T.cars.indexOf(c),1)},mk=(kind,x,dir)=>{const c=T.spawnCar(p,{seed:5+x,kind,x,z:R.ln[dir],y:64,yaw:0,v:0,mode:0}); c.dir=dir; c.z=R.ln[dir]; c.yaw=dir*Math.PI/2; c.mode='lane'; c.v=0; return c;};`;
const CARS = `(()=>{${PRE} G.Fp.on=false; const x=G.Walk.w.T.lx/2+70; clr(x); mk('car_taxi',x,1); mk('car',x+30,-1); run(.3); return 1})()`;
export default {
  start: [...game(TOWN, 20261139)],
  shots: [
    { name: 'home-street-top', title: 'The home street from above: two lanes of 4 m each, a car (2.1 m) in each with room to spare', steps: [CARS, ...view('G => [G.Walk.w.T.lx/2+85, G.dbg.ROAD.c, G.Walk.p.y+60, Math.PI, -1.45]', 0, 20000)] },
    { name: 'home-street-low', title: 'Along the home street at eye height: the lanes, the centre line and the far sidewalk', steps: [CARS, ...view('G => [G.Walk.w.T.lx/2+10, G.dbg.ROAD.ln[1]+2, G.Walk.p.y+6, Math.PI/2, -.12]', 0, 20000)] },
  ],
};
