// v392: every animal species lives by the rules of the real animal (72_etho.js): the house cat up on the furniture, a cat on the
// fence with the dog barking below, a squirrel up a trunk, a deer herd in flight, a hedgehog rolled up into a ball; the rare homes of
// the creatures of fairy tales (31_terrain.js RARE_LAIR): a dragon at its hoard cave, a unicorn's glade, a fairy ring at night.
import { game, TOWN, LOAD } from './lib.mjs';
// helpers: run the world, place an animal, put the camera d cells from a creature with a clear line of sight (look),
// let a creature look for high places until it is up at least h cells (up), the clock (SETH)
const PRE = `const W=G.Walk,p=W.p,w=W.w,F=G.Fauna,E=G.Etho,Lb=G.Lib.byId,WL0=w.T.wl||0,`
  + `free=(x,y,z)=>!w.get(Math.floor(x),Math.floor(y),Math.floor(z)),`
  + `look=(c,d,up,a0)=>{for(let k=0;k<48;k++){const a=(a0==null?c.yaw+.9:a0)+k*.53,dd=d*(k<16?1:k<32?.7:.5),x=c.x+Math.sin(a)*dd,z=c.z+Math.cos(a)*dd,y=c.y+c.ht*.5+up-8;let ok=free(x,y+8,z)&&free(x,y+9,z)&&free(x,y+7,z);`
  + `for(let t=.04;ok&&t<.88;t+=.04){if(!free(x+(c.x-x)*t,y+8+(c.y+c.ht*.5-y-8)*t,z+(c.z-z)*t))ok=false}if(ok){p.fly=true;p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=Math.atan2(c.x-x,c.z-z);p.pitch=Math.atan2(c.y+c.ht*.5-(y+8),dd);W.eyeY=y+8;return 1}}return 0},`
  + `mk=(id,x,z,own)=>{const g=Math.floor(w.T.at(x,z)),y=G.Ground.drop(x, z, g+10, 14);const c=own?F.adopt(Lb[id],x,y==null?g:y,z,0):F.make(Lb[id],x,y==null?g:y,z,0,null,false);c.hx=c.x;c.hy=c.y;c.hz=c.z;return c},`
  + `tick=s=>{for(let i=0;i<s*60;i++)F.update(1/60,p)},`
  + `up=(c,h,goal,out)=>{const y0=c.y;for(let k=0;k<24;k++){E.left=1;E.reach(c,k%4===3&&c.y-y0<h?'down':goal||'perch');for(let i=0;i<600&&(c.em==='path'||c.j);i++)F.update(1/60,p);let roof=0;for(let k2=2;k2<30;k2++)if(w.solid(Math.floor(c.x),Math.floor(c.y)+k2,Math.floor(c.z)))roof=1;if(c.y-y0>=h&&!c.j&&(!out||!roof))return c.y-y0;}return c.y-y0},`
  + `rare=sp=>{const L=w.T.rares(p.x-30000,p.z-30000,p.x+30000,p.z+30000,[]).filter(l=>l.sp===sp).sort((a,b)=>Math.hypot(a.x-75,a.z-100)-Math.hypot(b.x-75,b.z-100));return L[0]},`
  + `fly=(x,z,up,tx,tz,ty)=>{p.fly=true;p.x=x;p.z=z;p.y=Math.max(w.T.at(x,z),WL0)+up;p.vy=0;W.eyeY=p.y+8;p.yaw=Math.atan2(tx-x,tz-z);p.pitch=Math.atan2(ty-p.y-8,Math.hypot(tx-x,tz-z))},`
  + `pos=c=>[c.x,c.y,c.z].map(v=>+v.toFixed(1)),SETH=t=>{const L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const S = (js, wait = 14000) => [`(()=>{${PRE} ${js}})()`, 'wait:' + wait];
// the rare home of a species: the player flies over to it first (LOAD then builds the land there), G.__l keeps it
const RARE = (sp, h) => S(`SETH(${h}); const l=rare('${sp}'); if(!l) return 'none'; G.__l=l; const dc=[1,0,-1,0][l.d],ds=[0,1,0,-1][l.d]; fly(l.x+dc*40,l.z+ds*40,30,l.x,l.z,l.y); return JSON.stringify([l.x,l.y,l.z,Math.round(Math.hypot(l.x-75,l.z-100))])`, 2000);
export default {
  scenes: [
    { id: 'etho', start: [...game(TOWN, 20261129), '(()=>{ G.Fp.on = false; G.Wx.setMode(1); return 1 })()'], shots: [
      { name: 'cat-furniture', note: 2, title: 'The house cat jumps onto the furniture and sits up high, indoors', steps: S(`SETH(11); const c=F.list.find(k=>k.it.id==='pet_cat'&&k.own); p.x=c.x+40; p.z=c.z+40; const h=up(c,3); c.pin=1; c.gait=0; return JSON.stringify({h,ok:look(c,5,2)||look(c,3,1),c:pos(c)})`) },
      { name: 'cat-fence', note: 2, title: 'Outdoors: a cat up on a fence, and the dog that chased it barks below', steps: S(`const s=w.meta.spawn,c=mk('pet_cat',s.x+6,s.z-5,1),d=F.list.find(k=>k.it.id==='pet_dog'&&k.own); p.x=c.x+40; const h=up(c,3,'perch',1); c.pin=1; c.gait=0; if(d){d.x=c.x+1;d.z=c.z+3.5;d.y=G.Ground.drop(d.x, d.z, c.y+2, 14)||d.y;d.yaw=Math.atan2(c.x-d.x,c.z-d.z);d.em='bay';d.nod=0;d.lie=0;d.pin=1;d.gait=0;} return JSON.stringify({h,ok:look(c,11,5),c:pos(c)})`) },
      { name: 'hedgehog-ball', note: 3, title: 'A hedgehog rolls into a ball when a person comes close', steps: S(`const s=w.meta.spawn,c=mk('hedgehog',s.x-6,s.z+9); p.fly=false; p.x=c.x+3; p.z=c.z; p.y=c.y; tick(2); c.pin=1; return JSON.stringify({em:c.em,sq:c.sq,ok:look(c,4,2,1.2),c:pos(c)})`) },
    ] },
    // wild animals away from the house, a session of its own
    { id: 'wild', start: [...game(TOWN, 20261129), '(()=>{ G.Fp.on = false; G.Wx.setMode(1); return 1 })()'], shots: [
      { name: 'deer-herd', note: 3, title: 'A deer herd out of town bolts from a person, one flash of a white tail and they all run', steps: [...S(`SETH(8); const s=w.meta.spawn; let q=null,bd=1e9; for(const l of w.T.lairs0(s.x-6000,s.z-6000,s.x+6000,s.z+6000,[])){if(l.sp!=='deer')continue; const d=Math.hypot(l.x-s.x,l.z-s.z); if(d>600&&d<bd){bd=d;q=[l.x,l.z];}} if(!q) return 'no deer lair'; p.fly=true; p.x=q[0]; p.z=q[1]-30; p.y=w.T.at(q[0],q[1]-30)+6; G.__q=q; return JSON.stringify(q)`, 2000), LOAD, ...S(`const q=G.__q,g=-Math.floor(Math.random()*1e6)-1,dd=[]; for(let i=0;i<5;i++){const c=mk('deer',q[0]+(i%3)*5-5,q[1]+(i>>1)*4);c.grp=g;dd.push(c);} p.fly=false; p.x=q[0]; p.z=q[1]-60; p.y=w.T.at(p.x,p.z); let n=0; for(let i=0;i<400&&!dd.some(c=>c.em==='flee');i++){p.z+=.3;F.update(1/60,p);} for(let i=0;i<8;i++)F.update(1/60,p); for(const c of dd){c.pin=1;c.gait=1;} const L=dd[0],ok=look(L,16,7,Math.atan2(p.x-L.x,p.z-L.z)+.6)||look(L,12,5); return JSON.stringify({ems:dd.map(c=>c.em),ok,c:pos(L)})`, 20000)] },
    ] },
    // the rare homes of the creatures of fairy tales: far away from the house (km), a session of their own
    { id: 'tale', start: [...game(TOWN, 20261129), '(()=>{ G.Fp.on = false; G.Wx.setMode(1); return 1 })()'], shots: [
      { name: 'dragon-hoard', note: 8, title: 'A dragon by its hoard: a cave with gold high in the mountains, one per several km² of the world', steps: [...RARE('dragon', 10), LOAD, ...S(`const l=G.__l,dc=[1,0,-1,0][l.d],ds=[0,1,0,-1][l.d]; F.settle(p); for(let i=0;i<240;i++)F.update(1/60,p); const c=F.list.find(k=>k.it.id==='dragon'&&k.home&&k.home.key===l.key)||mk('dragon',l.x+dc*20,l.z+ds*20); c.x=l.x+.5+dc*14; c.z=l.z+.5+ds*14; c.y=G.Ground.drop(c.x, c.z, l.y+14, 14)||l.y; c.yaw=Math.atan2(dc,ds)+.7; c.go=false; c.pin=1; c.gait=0; if(!look(c,46,16,Math.atan2(dc,ds)+.3)){const cx=l.x+dc*44-ds*12,cz=l.z+ds*44+dc*12; fly(cx,cz,0,l.x+dc*8,l.z+ds*8,l.y+2); p.y=Math.max(p.y,l.y+22); W.eyeY=p.y+8; p.pitch=Math.atan2(l.y+2-p.y-8,Math.hypot(l.x+dc*8-cx,l.z+ds*8-cz));} return JSON.stringify({c:pos(c),home:!!c.home})`), LOAD, 'wait:15000'] },
      { name: 'unicorn-glade', note: 8, title: 'A unicorn on its glade in a ring of flowers', steps: [...RARE('unicorn', 9), LOAD, ...S(`const l=G.__l; F.settle(p); for(let i=0;i<240;i++)F.update(1/60,p); const c=F.list.find(k=>k.it.id==='unicorn'&&k.home&&k.home.key===l.key)||mk('unicorn',l.x+.5,l.z+.5); c.x=l.x+1.5; c.z=l.z+.5; c.y=G.Ground.drop(c.x, c.z, l.y+8, 14)||l.y; c.go=false; c.pin=1; c.gait=0; look(c,16,5)||fly(l.x+17,l.z+6,7,l.x,l.z,l.y+2); return JSON.stringify({c:pos(c),home:!!c.home})`), LOAD, 'wait:15000'] },
      { name: 'fairy-ring', note: 8, title: 'At night fairies circle over a fairy ring of glowing mushrooms', steps: [...RARE('fairy', 22), LOAD, ...S(`const l=G.__l; F.settle(p); for(let i=0;i<300;i++)F.update(1/60,p); const ff=F.list.filter(k=>k.it.id==='fairy'&&k.home&&k.home.key===l.key); ff.forEach((c,i)=>{const a=i*2.1;c.x=l.x+.5+Math.sin(a)*3;c.z=l.z+.5+Math.cos(a)*3;c.y=l.y+2+i*.7;c.yaw=a+1.6;c.go=false;c.pin=1;}); fly(l.x+10,l.z+4,4,l.x,l.z,l.y+1); return JSON.stringify({n:ff.length,c:ff.map(pos)})`), LOAD, 'wait:15000'] },
    ] },
  ],
};
