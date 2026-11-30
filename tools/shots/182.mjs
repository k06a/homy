// Towns built by the grammars of src/game/36_arch.js, car parks beside the avenue and at the shop of the home street (GENV.gw 1).
// Every scene is another world: its seed decides the style and the character of the town at the end of the road.
import { game, TOWN, LOAD } from './lib.mjs';
// look at the town of the road from above: d — how far from its middle (to the south-east), h — how high
const over = (d, h, pitch, dx = 1, dz = 1) => [`(()=>{ const W=G.Walk,p=W.p,s=G.Town.net().k.s; W.night=false; p.fly=true; p.x=s.x+${d * dx}; p.z=s.z+${d * dz}; p.y=s.y+${h}; p.vy=0; p.yaw=Math.atan2(${-dx},${-dz}); p.pitch=${pitch}; return 1 })()`, 'wait:25000', LOAD, 'wait:20000', LOAD, 'wait:12000'];
const hold = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<60*${secs};i++){ W.update(1/60); p.x=x;p.y=y;p.z=z;p.vy=0; if(window.STOP&&window.STOP()) break; } window.STOP=null; return 1 })()`;
const town = (id, seed, name, title, d = 150, h = 95, pitch = -.5, more = []) => ({ id, start: [...game({ ...TOWN, site: ['town'] }, seed), 'wait:3000'], shots: [{ name, title, steps: over(d, h, pitch) }, ...more] });
export default { scenes: [
  town('hanse', 20261139, 'town-of-gabled-houses', 'A town has one character: narrow gabled fronts wall to wall, a broad main street and lanes', 130, 80, -.48, [
    { name: 'car-park-by-the-avenue', title: 'A supermarket behind its car park beside the avenue: the traffic turns in nose first, people walk to the door', steps: [
      `(()=>{ const W=G.Walk,p=W.p,T=G.Town,a=T.net().a, sp=a.spots.find(q=>q.lot&&q.lot.shop)||a.spots.find(q=>q.lot); window.SP=sp; p.x=sp.x-sp.sd*52; p.z=sp.z+46; p.y=T.net().y+44; p.yaw=Math.atan2(sp.sd*52,-46); p.pitch=-.6; return 1 })()`, 'wait:15000', LOAD, 'wait:6000',
      `(()=>{ const T=G.Town, a=T.net().a; for (const sp of a.spots.filter(q=>q.lot===SP.lot)) { for (const c of T.cars.slice()) if (c.route && c.route.trip === sp) T.cars.splice(T.cars.indexOf(c),1); sp.car=null; } const L=a.spots.filter(q=>q.lot===SP.lot); T.trip(L[1], null); T.trip(L[L.length-1], null); const P=T.tripPath(SP); window.C=T.trip(SP, P.st-120); window.STOP=()=>C.route.at&&C.route.wait>7; return 1 })()`, hold(60), 'wait:6000'] },
    { name: 'backing-out-of-the-car-park', title: 'Leaving: the car backs out along the same bend into its lane and drives on', steps: [
      `(()=>{ const R=C.route; R.wait=R.stops[R.i].t-8; window.STOP=()=>R.s>R.path.rv[0]+15; return 1 })()`, hold(40), 'wait:6000'] },
  ]),
  { id: 'shop', start: [...game({ ...TOWN, site: ['town'] }, 20261139), 'wait:3000'], shots: [
    { name: 'car-park-at-the-street-shop', title: 'The shop of the home street has a car park: cars of the street turn in, their people go shopping', steps: [
      `(()=>{ const W=G.Walk,p=W.p,T=G.Town,L=T.shopLot(2); W.night=false; p.fly=true; p.x=L[0].sl.x0+60; p.z=-58; p.y=64+27; p.vy=0; p.yaw=0; p.pitch=-.42; return 1 })()`, 'wait:15000', LOAD, 'wait:6000',
      `(()=>{ const T=G.Town,L=T.shopLot(2); window.STOP=()=>{ let c=T.cars.find(k=>k.route&&k.route.shop); if(!c){ const l=T.cars.find(k=>k.mode==='lane'&&k.dir===1&&!k.edge&&k.units.length===1&&k.kind.slice(0,3)==='car'&&k.kind!=='car_bus'&&L[3].x-k.x>60&&L[3].x-k.x<200&&T.free(L[3])); if(l) T.shopTrip(l,L[3],null); return false; } return c.route.at&&c.route.wait>9; }; return 1 })()`, hold(200), 'wait:6000'] },
  ] },
  town('downtown', 20261140, 'downtown-of-glass-towers', 'A modern city: glass towers on podiums of shops, slabs of flats, town houses at the edge', 190, 130, -.42),
  town('timber', 20261146, 'half-timbered-city', 'An old city of half-timbered houses with jettied storeys and arcades'),
  town('brick', 20261133, 'brick-town', 'A brick town'),
  town('north', 20261137, 'northern-wooden-town', 'A wooden town of the north: painted board houses under steep roofs'),
] };
