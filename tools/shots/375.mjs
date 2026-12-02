// v375: the things of the world (79_art.js, build/items/99_art.mjs): nests in homes and on the land, the bottomless backpack, chests,
// treasure maps; what the things do: looking through (spyglass, kaleidoscope, night vision, thermal camera, a telescope on the planets
// and the moon), water jets, soap bubbles, spades.
import { game, TOWN } from './lib.mjs';
const SEED = 20261202;
// the helpers: A — Art, run s seconds, a floor of stone, sand and earth high in the sky over the house, stand on it, look at a point
const PRE = `const W=G.Walk,p=W.p,w=W.w,A=G.Art,UI=G.ArtUI,J=G.Jet,B=w.B,s=w.meta.spawn,X=Math.floor(s.x),Z=Math.floor(s.z),Y=Math.min(330,Math.floor(s.y)+60),run=t=>{for(let i=0;i<t*60;i++)W.update(1/60)},`
  + `fill=(x0,y0,z0,x1,y1,z1,id)=>{for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)w.set(x,y,z,id)},`
  + `floor=()=>{fill(X-40,Y-6,Z-40,X+40,Y+30,Z+40,0);fill(X-40,Y-3,Z-40,X+40,Y-1,Z+40,w.bid(G.MAT.grass,'#5f9a3c'));fill(X-40,Y-3,Z+8,X+40,Y-1,Z+40,w.bid(G.MAT.sand,'#e2cf96'));fill(X-40,Y-3,Z-40,X+40,Y-1,Z-24,w.bid(G.MAT.dirt,'#7a5a3a'))},`
  + `stand=(x,z,yaw,pitch,y)=>{p.fly=false;p.x=x;p.y=y==null?Y:y;p.z=z;p.vy=0;p.yaw=yaw;p.pitch=pitch},`
  + `look=(x,y,z)=>{const e=[p.x,W.eyeY,p.z],dx=x-e[0],dy=y-e[1],dz=z-e[2];p.yaw=Math.atan2(dx,dz);p.pitch=Math.atan2(dy,Math.hypot(dx,dz))},`
  + `sky=d=>{p.yaw=Math.atan2(d[0],d[2]);p.pitch=Math.asin(d[1])};`;
const NIGHT = `(()=>{const W=G.Walk; W.night=true; for(let i=0;i<30;i++) W.update(1/60); return G.Render.day})()`;
const KIT = ['spy_brass', 'bino_field', 'kal_classic', 'tele_tri', 'sq_blast', 'sq_octo', 'bub_jar', 'bub_ring', 'bub_glow', 'gum', 'spade', 'pail', 'mold_castle', 'gold_pan', 'tmap@0,0', 'coin', 'coin', 'nugget', 'thermal', 'peri'];
export default {
  scenes: [
    { id: 'home', start: [...game(TOWN, SEED, true)], shots: [
      { name: 'art-nest', title: 'Things lie in homes: the crosshair on a thing on a piece of furniture, the green button offers to take it', steps: [`(()=>{${PRE} G.Wx.setMode(1); W.setZoom(0); run(.1); const EY=W.eyeY-p.y; A.scan(); const L=[...A.units.values()].filter(u=>u.src==='h'); for(const u of L){ for(let i=0;i<16;i++){const a=i*.4,x=u.x-Math.sin(a)*3,z=u.z-Math.cos(a)*3,f=G.Ground.drop(x, z, u.y+1, 12); if(f==null||w.solid(Math.floor(x),f+1,Math.floor(z))||w.solid(Math.floor(x),f+6,Math.floor(z))) continue; const e=[x,f+EY,z],d=[u.x-e[0],u.y+.4-e[1],u.z-e[2]],l=Math.hypot(...d),h=w.raycast(e[0],e[1],e[2],d[0]/l,d[1]/l,d[2]/l,l,0); if(h&&h.t<l-.9) continue; stand(x,z,0,0,f); run(.1); look(u.x,u.y+.4,u.z); G.__u=u; return u.s+' '+u.k} } return 'none'})()`, 'wait:4000', `(()=>{const W=G.Walk,u=G.__u; W.aim(); G.Art.tick(.01); W.refreshActs(); return (W.focus()||{}).a})()`, 'wait:4000'] },
      { name: 'art-bag', title: 'The backpack (🎒, key I): everything found, as many as you like', steps: [`(()=>{${PRE} for(const s of ${JSON.stringify(KIT)}) A.add(s); UI.toggle(); return A.bag.length})()`, 'wait:5000'] },
      { name: 'art-chest', title: 'A chest opened: what is inside follows from the world, things move in and out', steps: [`(()=>{${PRE} UI.close(); const u=A.spawn('shot-chest','chest',p.x+Math.sin(p.yaw)*3,p.y,p.z+Math.cos(p.yaw)*3,p.yaw+3.14,'g'); UI.open(u); return A.inside('shot-chest').join()})()`, 'wait:5000'] },
      { name: 'art-map', title: 'A treasure map: the land around the cache, the cross and how far it is', steps: [`(()=>{${PRE} UI.close(); UI.map('tmap@'+A.mapFor('shot')); return 1})()`, 'wait:4000'] },
      { name: 'art-gallery', title: 'All 104 things of the first batch, laid out on a lawn', steps: [`(()=>{${PRE} UI.close(); floor(); A.init(); A.items.forEach((it,i)=>{const c=i%13,r=Math.floor(i/13); A.spawn('gal'+i,it.id.slice(4),X-12+c*2+.5,Y,Z-12+r*2.4+.5,3.14,'d')}); W.setZoom(0); stand(X+.5,Z-19,0,-.62); p.fly=true; p.y=Y+3; run(.1); W.hud.classList.add('clean'); document.body.classList.add('clean'); return A.units.size})()`, 'wait:12000', "G.Walk.hud.classList.remove('clean'); document.body.classList.remove('clean'); 1"] },
      { name: 'art-spray', title: 'A water blaster in the hand: a real jet that arcs, splashes and runs the tank dry', steps: [`(()=>{${PRE} for(const k of [...A.units.keys()]) if(k.startsWith('gal')) A.units.delete(k); A.add('sq_blast'); stand(X+.5,Z-30,0,.12); W.setZoom(0); A.hold('sq_blast'); return 1})()`, 'wait:2500',
        // a software renderer draws a frame a second: the held button is played in game time, then the bits stand still for the picture
        `(()=>{${PRE} W.keys.act=true; run(1.3); W.keys.act=false; J.hold=1; p.yaw=-.5; p.pitch=-.05; return J.list.length})()`, 'wait:5000', 'G.Jet.hold=0; 1'] },
      { name: 'art-bubbles', title: 'Soap bubbles: they drift with the wind, shimmer and pop', steps: [`(()=>{${PRE} J.list.length=0; A.add('bub_color'); A.hold('bub_color'); stand(X+.5,Z-30,0,.15); return 1})()`, 'wait:2500',
        `(()=>{${PRE} W.keys.act=true; run(2.5); W.keys.act=false; J.hold=1; p.x+=6; p.z-=7; run(.05); look(X+.5,Y+9,Z-26); return J.list.filter(q=>q.k===3).length})()`, 'wait:5000', 'G.Jet.hold=0; G.Jet.list.length=0; 1'] },
      { name: 'art-dig', title: 'A spade digs: holes in the earth, and a treasure cache brings up a chest of coins', steps: [`(()=>{${PRE} A.add('spade'); A.hold('spade'); W.setZoom(0); stand(X+.5,Z-30,3.14,-1.05); for(let i=0;i<5;i++){A.lastUse=0; A.use({x:X-2+i,y:Y-1,z:Z-33})} A.dropIn({k:'d0_qshot',s:'chest',x:X+3.5,y:Y,z:Z-32.5,yaw:-1.2,c:['coin','coin','spy_pirate','tmap@1,1']}); G.Sfx.play('bell',p); G.toast('💰 Treasure! A chest under the spade',6000); return 1})()`, 'wait:5000'] },
      { name: 'art-stars', title: 'A telescope on a tripod at night: stars the eye does not see', steps: [`(()=>{const W=G.Walk; W.night=true; for(let i=0;i<30;i++) W.update(1/60); return G.Render.day})()`, `(()=>{${PRE} A.free(); A.add('tele_tri'); stand(X+.5,Z-20,0,0); run(.2); A.hold('tele_tri'); A.lastUse=0; A.use(null); p.yaw=2.2; p.pitch=1.25; return A.zoom+' '+!!A.view})()`, 'wait:8000'] },
      { name: 'art-saturn', title: 'The large reflector on Saturn: its ring, lit by the sun', steps: [`(()=>{${PRE} A.unlook(); A.add('tele_refl'); stand(X+.5,Z-12,0,0); run(.2); A.hold('tele_refl'); A.lastUse=0; A.use(null); G.Planets.tick(); const u=G.Planets.u,i=3; sky([u[i*4],u[i*4+1],u[i*4+2]]); return A.zoom+' '+u[i*4+1].toFixed(2)})()`, 'wait:8000'] },
      { name: 'art-jupiter', title: 'Jupiter with its bands and four moons', steps: [`(()=>{${PRE} G.Planets.tick(); const u=G.Planets.u,i=2; sky([u[i*4],u[i*4+1],u[i*4+2]]); return u[i*4+1].toFixed(2)})()`, 'wait:6000'] },
      { name: 'art-moon', title: 'The Moon through a spyglass: seas and craters', steps: [`(()=>{${PRE} A.unlook(); A.free(); A.add('spy_brass'); p.fly=true; p.y=Y+160; A.hold('spy_brass'); A.lastUse=0; A.use(null); clearInterval(G.__mi); G.__mi=setInterval(()=>sky(G.Sky.moon),50); return A.zoom+' '+G.Sky.moon[1].toFixed(2)})()`, 'wait:7000'] },
    ] },
    { id: 'optics', start: [...game(TOWN, SEED)], shots: [
      { name: 'art-spyglass', title: 'Through a brass spyglass ×10 from above the street', steps: [`(()=>{${PRE} G.Wx.setMode(1); W.setZoom(0); A.add('spy_brass'); p.fly=true; p.x=20; p.z=-4; p.y=W.w.T.at(20,-4)+40; p.yaw=Math.PI/2; p.pitch=-.12; A.hold('spy_brass'); A.lastUse=0; A.use(null); return A.zoom})()`, 'wait:14000'] },
      { name: 'art-kaleidoscope', title: 'A kaleidoscope folds the world into a pattern', steps: [`(()=>{${PRE} A.unlook(); A.add('kal_classic'); A.hold('kal_classic'); A.lastUse=0; A.use(null); p.y-=26; p.yaw=2.6; p.pitch=-.35; return 1})()`, 'wait:6000'] },
      { name: 'art-flyeye', title: 'Fly-eye glasses', steps: [`(()=>{${PRE} A.unlook(); A.add('gfly'); A.hold('gfly'); A.lastUse=0; A.use(null); return 1})()`, 'wait:6000'] },
      { name: 'art-thermal', title: 'A thermal camera', steps: [`(()=>{${PRE} A.unlook(); A.add('thermal'); A.hold('thermal'); A.lastUse=0; A.use(null); return 1})()`, 'wait:6000'] },
      { name: 'art-night-vision', title: 'Night vision goggles at night', steps: [NIGHT, `(()=>{${PRE} A.unlook(); A.add('bino_night'); A.hold('bino_night'); A.lastUse=0; A.use(null); return G.Render.day})()`, 'wait:8000'] },
    ] },
  ],
};
