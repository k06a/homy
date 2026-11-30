// The pictures of the README: the best views and features of the game, each scene in a world of its own.
// They are release assets like all other screenshots (never files in git): a build that refreshes them re-exports this list
// from tools/shots/<build>.mjs and the README points at the assets of that release.
//   DRY=1 BUILD=readme node tools/release.mjs              (local check, pictures land in tmp/release/)
//   DRY=1 BUILD=readme SCENE=town,surf node tools/release.mjs
import { game, TOWN, view as flyTo, READY, LOAD } from './lib.mjs';
const view = (fn, secs) => flyTo(fn, secs, 15000, true);   // a frame at the new place, then LOAD and two more frames

// automated runs are locked to a low quality; the README shows the game at the top of the scale: the longest view (12 km),
// the finest far cubes and native pixels. Software rendering draws a frame of that in seconds and the game builds the world
// frame by frame, so LOAD builds everything in view directly, with no frames in between, until nothing is left to build.
const IDLE = LOAD;
const Q = (q = 16) => `(()=>{ G.Quality.lock=${q}; return 1 })()`;
const world = (P, seed, toast, q) => [...game(P, seed, toast), Q(q), 'wait:8000', IDLE];
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const PRE = `const W=G.Walk,p=W.p,T=G.Town,D=G.Drive,F=G.Fire,w=W.w,run=(s,h)=>{for(let i=0;i<s*60;i++){W.update(1/60); h&&h();}};`;
// the clock follows the sun (Walk.dayT): the hour is set by moving the sun, the day counter (Life.T) moves with it
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;

// ---- the lake house: the start screen, the rooms, the catalog, the world around, animals, the night ----
const HOUSE = { floors: 2, beds: 3, baths: 2, area: 3, extras: ['garage', 'furnish'], lot: 4, water: ['pool'], outs: [], yard: ['terrace', 'flowers'], trees: 2, fence: 1, roof: 'any', style: 'any', town: 1, life: ['pet', 'wild', 'people', 'alien', 'magic'] };
const LAKE = { ...HOUSE, type: 'cottage', roof: 'gable', style: 'brick', site: ['lake'], biome: 'meadow' };
const S = `(()=>{ window.S={ gen(){ Object.assign(G.P, ${JSON.stringify(LAKE)}); const d=G.UIStart.demo; d.seed=20261129; d.v=0; G.UIStart.build(); },
  room(t,yaw,pitch){ const w=G.Walk.w,m=w.meta,r=m.rooms.find(r=>r[1]===t&&r[0]===0),p=G.Walk.p; p.fly=false; p.x=m.ox+(r[2]+r[4])/2+.5; p.z=m.oz+(r[3]+r[5])/2+.5; p.y=m.ly+11; p.yaw=yaw; p.pitch=pitch; },
  at(x,y,z,yaw,pitch,fly){ const p=G.Walk.p; p.x=x; p.y=y; p.z=z; p.yaw=yaw; p.pitch=pitch; p.fly=!!fly; p.vy=0; } }; return 1 })()`;
const VAR1 = `(()=>{const d=G.UIStart.demo; Object.assign(G.P, ${JSON.stringify(LAKE)}); G.UIStart.render(); d.seed=20261129; d.v=0; d.auto=false; d.yaw=3.75; G.UIStart.build(); return 1})()`;
const VAR7 = `(()=>{const d=G.UIStart.demo; Object.assign(G.P,{site:['sea'],biome:'tropic',lot:1,type:'villa'}); G.UIStart.render(); d.v=6; G.UIStart.build(); d.cut=d.plan.F; d.pitch=.95; d.zoom=.8; d.yaw=3.5; return 1})()`;
const AERIAL = `(()=>{const w=G.Walk.w; G.Walk.night=false; S.at(w.lot.sx/2+46,128,-96,-0.22,-0.36,1); return 1})()`;
const NIGHT = `(()=>{const w=G.Walk.w; S.at(w.meta.spawn.x-10,64,-18,0.18,0.14,0); G.Walk.night=true; return 1})()`;
const PLANET = `(()=>{const w=G.Walk.w; S.at(w.lot.sx/2+60,330,-330,-0.18,-0.62,1); return 1})()`;
const ZOO = `(()=>{const w=G.Walk.w,F=G.Fauna,L=G.Lib.byId,k=w.T.walk,x=k.x,z=w.lot.sz+16; G.Walk.night=false; S.at(x-16,66,z-9,0.95,-0.12,0); const put=(id,dx,dz,yaw)=>{const c=F.make(L[id],x+dx,64,z+dz,yaw,null,true); c.wait=60; return c}; put('cow',2,6,-1.2); put('sheep',-4,10,-2); put('horse',9,12,-2.4); put('chicken',-6,2,1); put('chicken',-3,0,2.4); put('pet_dog',-9,4,1.8); put('deer',14,3,-1.9); put('rabbit',-1,3,2.6); for(const id of ['duck','duck','swan']){const c=F.make(L[id],x+8+Math.random()*10,59.88,z+40+Math.random()*12,Math.random()*6,null,false); c.wait=30;} return 1})()`;
const begin = ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); 1`, 'wait:9000', READY, HIDE, S];
const enter = ['S.gen()', 'wait:10000', 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:8000'];
const lake = (id, w, h, dpr, phone) => ({
  id, w, h, dpr, shots: phone ? [
    { name: id + '-start', title: 'The start screen on a phone', steps: [...begin, VAR1, 'wait:5000'] },
    { name: id + '-living', title: 'The living room on a phone', steps: [...enter, `S.room('living', 2.4, -0.15)`, 'wait:4000'] },
    { name: id + '-world', title: 'The world on a phone', steps: [`G.Walk.act('clean'); 1`, Q(), AERIAL, 'wait:15000', IDLE, 'wait:15000'] },
    { name: id + '-night', title: 'The night on a phone', steps: [NIGHT, 'wait:15000', IDLE, 'wait:15000'] },
  ] : [
    { name: 'start', title: 'Options with emoji, a world seed 🌱 with 🎲 and a live house in its world', steps: [...begin, VAR1, 'wait:5000'] },
    { name: 'start-japanese', title: '27 languages, switched at any moment with no reload', steps: ['lang:ja', 'wait:1500'] },
    { name: 'picker', title: 'The house can be rotated, zoomed and cut floor by floor', steps: ['lang:en', VAR7, 'wait:5000'] },
    { name: 'living', title: 'Walking through the house in first person', steps: [...enter, `S.room('living', 2.4, -0.15)`, 'wait:4000'] },
    { name: 'catalog', title: 'The catalog: colours and materials of every part of an item', steps: [`G.Walk.act('cat'); G.Catalog.showItem(G.Lib.byId.sofa_corner); G.Catalog.setColor('#3a5fa8'); 1`, 'wait:1500'] },
    { name: 'world', title: 'A lakeside house: the street, neighbours, forest and mountains far into the distance', steps: [`G.Catalog.close(); G.Walk.act('clean'); 1`, Q(), AERIAL, 'wait:15000', IDLE, 'wait:15000'] },
    { name: 'planet', title: 'The endless world from high above: the horizon curves away like a little planet', steps: [PLANET, 'wait:15000', IDLE, 'wait:15000'] },
    { name: 'animals', title: 'Pets, farm and wild animals, birds', steps: [ZOO, 'wait:15000', IDLE, 'wait:15000'] },
    { name: 'night', title: 'At night lamps and street lights really shine', steps: [NIGHT, 'wait:15000', IDLE, 'wait:15000'] },
  ],
});

// ---- the home street: driving, the dragon, the fire brigade (three sessions, each leaves the world in a state of its own) ----
const drive = { id: 'drive', shots: [
  { name: 'driving', title: 'Hail a car, take the wheel and drive: third person 🎥 works on foot and in any vehicle', steps: [
    ...world(TOWN, 20261129, false),
    `(()=>{${PRE} W.night=false; p.fly=false; p.x=40; p.z=-4; p.y=64; p.yaw=2.2; p.pitch=-.1; run(1); for(const c of T.cars.slice()) if(c.mode==='lane') T.cars.splice(T.cars.indexOf(c),1);
      const c=T.spawnCar(p,{seed:5,kind:'car_pickup',x:p.x-40,z:-13.5,y:64,yaw:0,v:12,mode:0}); c.dir=1; c.z=-13.5; c.yaw=Math.PI/2; c.mode='lane'; run(1.2); T.tap(c.units[0]); run(2.5);
      const u=c.units[0], q=D.world(u, D.seatAB(u,0)[0], u.wid/2+2.2); p.x=q[0]; p.z=q[1]; p.yaw=Math.atan2(c.x-p.x,c.z-p.z)+.5; run(.4); D.nearT=0; run(.1);
      W.tp=1; W.syncButtons&&W.syncButtons(); D.enter(D.find(p)); run(1.2); W.keys={KeyW:true}; run(3.5); W.keys={}; p.pitch=-.14; run(.2); return [W.seat, W.tpOn()]})()`, 'wait:30000'] },
] };
const DRG = `${PRE} const dr=()=>T.cars.find(c=>c.kind==='dragon'),look=(c,r,h)=>{const a=c.yaw+Math.PI/2; p.x=c.x+Math.sin(a)*r; p.z=c.z+Math.cos(a)*r; p.y=c.y+h; p.yaw=Math.atan2(c.x-p.x,c.z-p.z);};`;
const dragon = { id: 'dragon', shots: [
  { name: 'dragon', title: 'Touch a wild dragon to tame it: it visits you and takes you flying', steps: [
    ...world(TOWN, 20261129, false),
    `(()=>{${DRG} W.night=false; p.fly=false; p.x=60; p.z=-3; p.y=64; p.yaw=0; p.pitch=.12; run(1); G.Fauna.make(G.Lib.byId.dragon,p.x+2,p.y+3,p.z+13,2.4); run(.3); return 1})()`, 'wait:6000',
    `(()=>{${DRG} G.Fauna.tap(G.Fauna.list.find(c=>c.it.id==='dragon'&&!c.own),'look'); for(let i=0;i<60&&dr()&&dr().pet!=='visit';i++)run(1); const c=dr(); look(c,5.6,0); run(.4); look(c,5.6,0); D.nearT=0; run(.1); return c.pet})()`, 'wait:4000',
    // mounting is retried until it works: the dragon may still be landing when the step runs
    `until:(()=>{${DRG} const c=dr(); if(!c) return false; if(W.ride) return true; look(c,5.6,0); run(.4); look(c,5.6,0); const u=D.find(p); if(u){ W.tp=1; W.syncButtons&&W.syncButtons(); D.enter(u); } return !!W.ride})()`,
    `(()=>{${DRG} const c=dr(); W.keys={KeyW:true,Space:true}; run(3.2); p.pitch=-.12; run(.1);   /* the keys stay held: frames are slow here and a dragon left alone lands before the picture */ return [c.y|0,c.mode,W.tpOn(),W.seat]})()`, 'wait:20000'] },
] };
const CAM = `const f=F.list[0],k=F.park(f),cam=(a,b,h)=>()=>{p.x=k.x+k.uz*a+k.ux*b; p.z=k.z-k.ux*a+k.uz*b; p.y=f.y+h; p.vy=0;};`;
const fire = { id: 'fire', shots: [
  // one step from the lighter to the picture: the fire lives in real time, so waits between steps would let it burn out on a slow machine
  { name: 'fire', title: 'A forest fire set with the lighter 🔥: a neighbour phones, the fire engine arrives and the crew puts it out', steps: [
    ...world(TOWN, 20261129, false),
    // first stand where the picture will be taken and let the world around refine, the fire starts after that
    `(()=>{${PRE} W.night=false; const ts=w.T.smalls(p.x-500,p.z-500,p.x+500,p.z+500,[]).filter(t=>Math.abs(t.z-p.z)>40); ts.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)); const dry=t=>{for(let a=0;a<8;a++)for(const r of [18,36,54]) if(w.T.at(t.x+Math.cos(a*.785)*r,t.z+Math.sin(a*.785)*r)<=w.T.wl+1) return false; return true};   // the engine parks 34 cells away: no water around the tree
      const t=window.TT=ts.find(dry)||ts[Math.min(5,ts.length-1)];
      p.fly=true; p.vy=0; p.x=t.x-18; p.z=t.z-18; p.y=t.y+12; p.yaw=Math.atan2(1,1); p.pitch=-.3; return [t.x|0,t.z|0]})()`, 'wait:15000', IDLE,
    `(()=>{${PRE} const t=TT;
      F.tap({x:t.x,z:t.z}); ${CAM} p.fly=true; const h=cam(20,16,12); h(); p.yaw=Math.atan2(k.x-k.ux*4-p.x,k.z-k.uz*4-p.z); p.pitch=-.3; run(14,h); F.call('fire',f.ev,{name:'Anna'}); run(1,h);
      let c; for(let i=0;i<40&&!(c=T.cars.find(c=>c.mode==='call'));i++) run(.5,h); run(Math.max(0,c.cA-c.ct-1.2)+4,h); h(); p.yaw=Math.atan2((c.x*2+f.x)/3-p.x,(c.z*2+f.z)/3-p.z); return [F.units.length, f.live, f.a|0]})()`, 'wait:20000'] },
] };

// ---- a town: residents with lives of their own, shops, streets ----
const who = (pick, d = 13, yaw = 2.5) => [
  `(()=>{${SETH} const F=G.Folk,P=F.P,D=F.dayN(); for(const ag of P.folk){const day=F.day(P,ag,D),V=day.V; for(let k=0;k<V.length;k++){const t=(${pick})(V[k],k,V,ag,day); if(t!=null){setH(t); G.Who.open(P,ag); G.Who.on=false; G.Who.follow(true); G.Who.d=${d}; G.__a=ag; return ag.full}}} return 'nobody'})()`,
  'wait:9000', IDLE, `(()=>{const W=G.Walk,run=s=>{for(let i=0;i<s*60;i++)W.update(1/60)}; run(2); const c=G.Folk.act.get(G.__a.i); if(c){W.p.yaw=c.yaw+${yaw}; W.p.pitch=-.25} run(.5); return !!c})()`, 'wait:15000'];
const town = { id: 'town', shots: [
  { name: 'city', title: 'A city avenue: skyscrapers, buses at their bays, cars parked at the kerb', steps: [
    ...world(TOWN, 20261129, false), ...view('G=>{const N=G.Town.net(); return [N.kx-3,N.a.z1+30,N.y+55,Math.PI,-.5]}', 70, 60000)] },
  { name: 'resident', title: 'Every resident has a name, a family, a job and a plan for the day; tap one to see the card and follow them', steps: [
    `(()=>{const w=G.Walk.w,p=G.Walk.p,s=G.Settle.cell(w.T,-2,1).s; G.Walk.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; for(let i=0;i<9&&((G.Folk.dayN()%7)+7)%7!==1;i++) G.Life.T+=24; return s.name})()`, 'wait:25000',
    ...who('(v,k,V,ag)=>v.job&&ag.job.k==="staff"&&ag.job.sh.kind==="market"?v.s+.6:null', 9)] },
  { name: 'town', title: 'A half-timbered town from above: streets, zebra crossings and people on the sidewalks', steps: [
    `(()=>{${SETH} const P=G.Folk.P,z=P.zeb[P.zeb.length>>1],p=G.Walk.p; G.Who.close(); setH(12.5); p.fly=true; p.x=z[0]+34; p.z=z[1]+34; p.y=P.y+70; p.yaw=Math.atan2(-1,-1); p.pitch=-.8; return 1})()`, 'wait:15000', IDLE, 'wait:15000'] },
] };

// ---- other places for the house ----
const cliff = { id: 'cliff', shots: [
  { name: 'cliff', title: 'A house on a cliff top above the sea, among sakura trees: a fishing hut on stilts at the foot and a stair down from the lookout deck', steps: [
    ...world({ site: ['cliff', 'sea'], outs: ['hut'], biome: 'sakura' }, 7), ...view(`G=>{const h=G.Walk.w.T.hutPlan(); return [h.hx+60, h.hz+30, h.fy+30, Math.PI+1.1, -.1]}`, 0, 60000)] },
] };
const island = { id: 'island', shots: [
  { name: 'island', title: 'A house on an island in a forest lake: the street crosses the water on a bridge', steps: [
    ...world({ site: ['island', 'lake', 'forest'], outs: ['hut'], biome: 'meadow' }, 21), ...view(`G=>{const T=G.Walk.w.T; return [T.lx/2-110, -90, 104, .86, -.5]}`, 0, 70000)] },
  { name: 'jetty', title: 'The jetty behind the garden with a rowing boat and the fishing hut', steps: view(`G=>{const T=G.Walk.w.T,w=T.walk; return [w.x-34, w.z1+16, 78, Math.PI-.75, -.3]}`, 0, 40000) },
] };
const hour = h => `(()=>{ ${SETH} setH(${h}); return 1 })()`;
const ferry = { id: 'ferry', shots: [
  { name: 'ferry', title: 'Or a ferry instead of the bridge: it runs on a timetable, with two ferrymen in shifts', steps: [
    ...world({ site: ['island'], biome: 'meadow', ferry: 1 }, 3), hour(9.1), ...view(`G=>{const F=G.Walk.w.T.fer; return [F.xm+F.e*12, -22, 69, -F.e*Math.PI/2, -.15]}`, 0, 60000)] },
] };
const surf = { id: 'surf', shots: [
  { name: 'surf', title: 'A house on the beach: the surf rolls onto the sand in sets of waves', steps: [
    ...world({ site: ['sea'], biome: 'meadow' }, 7), ...view(`G=>{const T=G.Walk.w.T; return [T.lx/2, T.coast(T.lx/2)+10, 80, 0, -.35]}`, 0, 70000)] },
] };
const autumn = { id: 'autumn', shots: [
  { name: 'autumn', title: 'An autumn forest by a lake: every tree is grown branch by branch', steps: [
    ...world({ site: ['forest', 'lake'], biome: 'autumn' }, 323441721), ...view(`G=>{const p=G.Walk.p; return [p.x+40, p.z-30, p.y+34, p.yaw+2.4, -.2]}`, 0, 80000)] },
] };
const P2 = (type, site, biome) => ({ ...HOUSE, type, site: [site], biome });
const snow = { id: 'snow', shots: [
  { name: 'snow', title: 'A chalet by a frozen lake', steps: [...world(P2('chalet', 'lake', 'snow'), 20261129), ...view(`G=>{const w=G.Walk.w; return [w.lot.sx/2+60, -58, 92, -.5, -.3]}`, 0, 70000)] },
] };
const tropic = { id: 'tropic', shots: [
  { name: 'tropics', title: 'A tropical villa by the sea: a beach, palms and a pier', steps: [...world(P2('villa', 'sea', 'tropic'), 20261129), ...view(`G=>{const w=G.Walk.w; return [w.lot.sx/2-34, w.lot.sz+84, 82, 2.78, -.24]}`, 0, 70000)] },
] };

export default { scenes: [lake('lake', 1180, 820, 2), drive, dragon, fire, town, cliff, island, ferry, surf, autumn, snow, tropic, lake('iphone', 852, 393, 3, true)].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
