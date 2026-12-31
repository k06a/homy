// v792: the caves have no end (gw 157, src/game/31_terrkarst_deep.js), their great halls (32_land_hall.js) and who lives there (72_cavern.js).
// The camera is put from the caves themselves: the nearest hall of a kind (HL), a dweller of a species in it, a passage, a way out.
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['town'], biome: 'meadow', town: 1, relief: [] };
const LIB = `(()=>{ const W=G.Walk,T=W.w.T; G.Quality.lock=5; G.Fp.on=false; window.HL={}; window.CV=[];
  for(let gz=-3;gz<3;gz++)for(let gx=-3;gx<3;gx++){const c=T.karst(gx,gz); if(c){CV.push(c); for(const h of c.halls)(HL[h.kind]=HL[h.kind]||[]).push([h,c])}}
  for(const k in HL)HL[k].sort((a,b)=>Math.hypot(a[0].x,a[0].z)-Math.hypot(b[0].x,b[0].z));
  window.ONE=(k,n)=>n<0?HL[k].slice(0,-n).sort((a,b)=>b[0].r-a[0].r)[0][0]:HL[k][n][0];
  window.LOOK=(x,y,z,tx,ty,tz)=>{const p=W.p; W.night=false; if(W.tp)W.act('tp'); if(!p.fly)W.act('fly'); Object.assign(p,{x,y,z,vy:0,yaw:Math.atan2(tx-x,tz-z),pitch:Math.atan2(ty-y-8,Math.hypot(tx-x,tz-z))}); return 1};
  window.HALL=(k,n,f=.8,up=9,ty=8,da=0)=>{G.Night.hold=null; const h=ONE(k,n),w=h.ways[0]||[1,0],a=Math.atan2(w[1],w[0])+da; return LOOK(h.x+Math.cos(a)*h.r*f,h.y+up,h.z+Math.sin(a)*h.r*f,h.x,h.y+ty,h.z)};
  window.MEET=(k,n,sp,d,up=4,da=.5)=>{const h=ONE(k,n),l=G.Fauna.list.filter(c=>c.ext===G.Cavern&&c.it.id===sp).sort((a,b)=>Math.hypot(a.x-h.x,a.z-h.z)-Math.hypot(b.x-h.x,b.z-h.z)); if(!l.length)return 0; G.Night.hold=G.Night.clock(); const c=l[0],a=Math.atan2(h.x-c.x,h.z-c.z)+da; return LOOK(c.x+Math.sin(a)*d,c.y+up,c.z+Math.cos(a)*d,c.x,c.y+c.ht*.5,c.z)};
  return 1 })()`.replace(/\n\s*/g, ' ');
const SETTLE = [LOAD, 'wait:9000', LOAD, 'wait:6000'];
const hall = (name, title, note, ...a) => ({ name, title, note, steps: [`HALL(${JSON.stringify(a).slice(1, -1)})`, ...SETTLE] });
const meet = (name, title, note, k, n, sp, d, up, da) => ({ name, title, note, steps: [`HALL(${JSON.stringify([k, n]).slice(1, -1)})`, ...SETTLE, `MEET(${JSON.stringify([k, n, sp, d, up, da].filter(v => v !== undefined)).slice(1, -1)})`, 'wait:7000'] });
const start = [...game(P, 1), LIB];
export default {
  scenes: [
    { id: 'halls', start, shots: [
      hall('crystal', 'A hall of giant crystals', 2, 'crystal', 0),
      hall('shroom', 'A forest of mushrooms as tall as houses', 2, 'shroom', 0),
      hall('garden', 'A lost garden under a vault that fell in', 2, 'garden', 0),
      hall('lake', 'An underground lake lit by hanging threads of light', 2, 'lake', 0),
      hall('stars', 'The hall of living stars: a ceiling of glow-worms', 2, 'stars', -6),
    ] },
    { id: 'halls2', start, shots: [
      hall('bones', 'The bones of a beast nobody has seen alive', 2, 'bones', 0),
      hall('ice', 'A hall of ice that never saw the summer', 2, 'ice', -6, .75, 9, 9, .4),
      hall('tiers', 'Stone basins one above another', 2, 'tiers', 0),
      hall('paint', 'The hall of paintings', 2, 'paint', -6, -.6, 5, 11),
      hall('mine', 'An old mine', 2, 'mine', 0, .7, 6, 7, .5),
      hall('falls', 'A river falls out of the ceiling', 2, 'falls', -6),
    ] },
    { id: 'life', start, shots: [
      meet('beetle', 'Crystal beetles', 3, 'crystal', 0, 'crystal_beetle', 11, 4),
      meet('strider', 'A lamp strider among the mushrooms', 3, 'shroom', 0, 'lamp_strider', 26, 5),
      meet('olm', 'Star olms in a lake', 3, 'lake', 0, 'star_olm', 11, 5),
      meet('hare', 'Moss hares in the garden', 3, 'garden', 0, 'moss_hare', 9, 2),
    ] },
    { id: 'life2', start, shots: [
      meet('pebbling', 'Pebblings stand still while they are looked at', 3, 'bones', 0, 'pebbling', 9, 2),
      meet('moth', 'Ember moths', 3, 'stars', -6, 'ember_moth', 12, 0),
      meet('ray', 'A cavern ray under the vault', 3, 'falls', -6, 'cave_ray', 20, -5),
      meet('snail', 'A lantern snail', 3, 'shroom', 0, 'lantern_snail', 9, 2),
    ] },
    { id: 'abyss', start, shots: [
      hall('abyss', 'The abyss: the way across is a bridge of rock', 2, 'abyss', 1),
      meet('jelly', 'Air jellies over the abyss', 3, 'abyss', 1, 'air_jelly', 34, -3),
      meet('train', 'A glow train in a passage by the old mine', 3, 'mine', 0, 'glow_train', 13, 4, 1),
    ] },
    { id: 'ways', start, shots: [
      { name: 'gallery', title: 'A gallery that goes on into the dark', note: 1, steps: [`(()=>{ const c=HL.shroom[0][1], w=c.ways.filter(w=>w.length>=30&&Math.abs(w[1]-w[w.length-2])<4).sort((a,b)=>b.length-a.length)[0]; return LOOK(w[3],w[4]+5,w[5],w[15],w[16]+6,w[17]) })()`, ...SETTLE] },
      { name: 'mouth', title: 'A way in on a hillside', note: 1, steps: [`(()=>{ const T=G.Walk.w.T; G.Walk.dayT=78; G.Wx.setMode(1); const m=CV.flatMap(c=>c.mouths.filter(m=>m.k==='side')).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0]; let b=0,bd=1e9; for(let i=0;i<16;i++){const a=i*Math.PI/8,h=T.at(m.x+Math.cos(a)*24,m.z+Math.sin(a)*24); if(h<bd){bd=h;b=a}} return LOOK(m.x+Math.cos(b+.4)*26,m.y+5,m.z+Math.sin(b+.4)*26,m.x,m.y+7,m.z) })()`, ...SETTLE] },
      { name: 'stair', title: 'A stair down from open land', note: 1, steps: [`(()=>{ const T=G.Walk.w.T; G.Walk.dayT=78; G.Wx.setMode(1); const m=CV.flatMap(c=>c.mouths.filter(m=>m.k==='stair'&&!T.giants(m.x-45,m.z-45,m.x+45,m.z+45,[]).length).map(m=>[m,c])).sort((a,b)=>Math.hypot(a[0].x,a[0].z)-Math.hypot(b[0].x,b[0].z))[0]; const e=(w,i)=>Math.hypot(w[i]-m[0].x,w[i+2]-m[0].z), w=m[1].ways.map(w=>e(w,0)<e(w,w.length-3)?[e(w,0),w[3],w[5]]:[e(w,w.length-3),w[w.length-6],w[w.length-4]]).sort((a,b)=>a[0]-b[0])[0], a=Math.atan2(m[0].z-w[2],m[0].x-w[1]); return LOOK(m[0].x+Math.cos(a)*18,m[0].y+9,m[0].z+Math.sin(a)*18,m[0].x-Math.cos(a)*8,m[0].y,m[0].z-Math.sin(a)*8) })()`, ...SETTLE] },
    ] },
  ],
};
