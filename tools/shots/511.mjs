// more that glows at night: moss in a cave, moss on the north side of trunks, beads of light on lianas, the bed of the sea, the glowing surf
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, area: 1, extras: ['furnish'], lot: 2, water: [], outs: [], yard: [], trees: 1, fence: 0, roof: 'any', style: 'any', town: 0, life: ['wild'] };
// bio.at(h, [x, y, z, yaw, pitch]): the hour and the camera; the finders pick a place by what grows there, not by its coordinates
const LIB = `window.bio={
  at(h,c){const W=G.Walk,L=G.Life,p=W.p,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<h&&d<1e5)d++;W.dayT=d;L.T+=h-h0;L.h=h;G.Sky.t=null;p.fly=true;p.x=c[0];p.y=c[1];p.z=c[2];p.yaw=c[3];p.pitch=c[4];p.vy=0;return 1},
  cave(){const L=G.Walk.w,T=L.T,gm=new Set(L.gfx().moss);let b=null;
    for(const c of T.caves(-1200,-1200,1200,1200,[]).filter(c=>!c.hot&&!c.wet))for(let j=8;j<c.n.length-8;j+=4){const x=Math.floor(c.n[j]),y=Math.floor(c.n[j+1]),z=Math.floor(c.n[j+2]);if(L.get(x,y,z)||y>T.at(x,z)-8)continue;let n=0;
      for(let dz=-9;dz<=9;dz+=2)for(let dx=-9;dx<=9;dx+=2)for(let dy=-6;dy<=6;dy++)if(gm.has(L.get(x+dx,y+dy,z+dz)))n++;
      const s=n-Math.hypot(x,z)*.02;if(!b||s>b.s)b={s,x,y,z,a:Math.atan2(c.n[j+4]-c.n[j],c.n[j+6]-c.n[j+2])}}
    return [b.x+.5,b.y-3,b.z+.5,b.a,0]},
  tree(){const L=G.Walk.w,T=L.T;let b=null;
    for(const t of T.smalls(-300,-300,300,300,[]).filter(t=>t.sp&&G.SP[t.sp].f==='b'&&!G.SP[t.sp].dead&&!t.lot&&G.Sp.glows(L,t))){const s=t.H+(G.SP[t.sp].st?40:0)-Math.hypot(t.x,t.z)*.1;if(!b||s>b.s)b={s,x:t.x,y:t.y,z:t.z,H:t.H}}
    return b},
  trunk(){const L=G.Walk.w,T=L.T;let b=null;
    for(const t of T.smalls(-600,-600,600,600,[]).filter(t=>t.sp&&G.SP[t.sp].f==='b'&&!G.SP[t.sp].dead&&!t.lot&&G.Sp.glows(L,t))){const s=t.H+(G.SP[t.sp].st?0:30)+(T.glow(t.x,t.z)<.15?60:0)-Math.hypot(t.x,t.z)*.05;if(!b||s>b.s)b={s,x:t.x,y:t.y,z:t.z,H:t.H}}
    return b},
  sea(){const L=G.Walk.w,T=L.T,cr=new Set(L.gfx().coral);let b=null,sh=null;
    for(let z=-900;z<=900;z+=16)for(let x=-900;x<=900;x+=16){const h=T.at(x,z);if(!T.sea)continue;const dep=T.wl-h;
      if(dep>5&&dep<12){let n=0;for(let dz=0;dz<16;dz+=2)for(let dx=0;dx<16;dx+=2)for(let y=Math.floor(h)-2;y<Math.floor(h)+5;y++)if(cr.has(L.get(x+dx,y,z+dz)))n++;const s=n-Math.hypot(x,z)*.01;if(!b||s>b.s)b={s,x,z,wl:T.wl}}
      if(dep>-1&&dep<2&&G.Sea.bloom(x,z)>.9&&(!sh||Math.hypot(x,z)<Math.hypot(sh.x,sh.z)))sh={x,z,wl:T.wl}}
    return {b,sh}}};1`;
const scene = (id, o, seed, shots) => ({ id, w: 1180, h: 820, dpr: 2, start: [...game({ ...P, ...o }, seed), '(()=>{ G.Quality.lock=6; return 1 })()', 'wait:20000', LIB], shots });
const shot = (name, note, title, js) => ({ name, note, title, steps: [`(()=>{ ${js} })()`, LOAD, 'wait:25000'] });
export default { scenes: [
  scene('glow-cave', { site: ['mount'], biome: 'meadow' }, 4242, [
    shot('glow-cave-moss', 2, 'Glowing moss on the walls and the ceiling of a cave: cushions of light, the dark stays dark', 'return bio.at(23, bio.cave())'),
    shot('glow-cave-day', 7, 'The same cave at noon: no light of the sky down here, so the moss and the mushrooms glow by day too', 'return bio.at(12, bio.cave())'),
  ]),
  scene('glow-jungle', { site: ['forest'], biome: 'tropic' }, 777777, [
    shot('glow-lianas', 4, 'Beads of light on the lianas of a jungle tree in a night garden', 'const t=bio.tree(); return bio.at(23, [t.x+.5, t.y+3, t.z+14, Math.PI, .3])'),
    shot('glow-trunk-north', 3, 'A big trunk seen from the north: the glowing moss climbs this side of it', 'const t=bio.trunk(); return bio.at(23, [t.x+.5, t.y+t.H*.22, t.z-13, 0, 0])'),
    shot('glow-trunk-south', 3, 'The same trunk seen from the south: no moss on this side, the forest shows where north is', 'const t=bio.trunk(); return bio.at(23, [t.x+.5, t.y+t.H*.22, t.z+14, Math.PI, 0])'),
  ]),
  scene('glow-sea', { site: ['sea'], biome: 'tropic' }, 777777, [
    shot('glow-surf', 6, 'The glowing sea: where plankton blooms the surf lights up blue at night', 'const s=bio.sea().sh; return bio.at(23, [s.x, s.wl+7, s.z-16, 0, -.3])'),
    shot('glow-seabed', 5, 'The bed of the sea at night: anemones, heads of coral and sea pens', 'const b=bio.sea().b; return bio.at(23, [b.x+8, b.wl-2.5, b.z+20, Math.PI, -.25])'),
  ]),
] };
