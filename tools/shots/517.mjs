// v517: rock standing free (31_terrforms.js ROCK_GW). The finder picks a form by what it is (the nearest to the home of its kind whose
// stone stands, as tools/rocks.test.mjs looks for them), not by coordinates; every view is from the side (a first-person camera that
// looks straight down shows the player). One far jump per scene: each kind stands in its own lands, thousands of cells apart.
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['town'], biome: 'meadow', town: 1 };
// rk.find(kind, biomes): the nearest form of the kind that shows well: its biggest stone stands at its full height on level open ground
// (no forest, no water, nothing built in a ring around it), in one of the biomes when given. { x, z, g (the ground beside it), px, pz
// (across a fin; x, z is its window) }. rk.cam(f, dx, dz, up, at): the camera dx, dz from the place and `up` over the ground beside the
// stone, looking at the place `at` cells over that ground; clear weather, day
const LIB = `window.rk={
  find(kind,bs){const T=G.Walk.w.T;let b=null;
    for(let gz=-8;gz<8;gz++)for(let gx=-8;gx<8;gx++)for(const f of T.forms(gx,gz)){if(f.t<3)continue;if((f.t===4?'fin':['hoodoo','tor','erratic'][f.k])!==kind)continue;
      let x,z,H,r,px=0,pz=0;
      if(f.t===4){const c=T.rockCaves(f.x-2,f.z-2,f.x+2,f.z+2,[]).find(c=>c.rock&&Math.hypot(c.n[0]-f.x,c.n[2]-f.z)<f.R);if(!c)continue;x=Math.round(c.n[0]);z=Math.round(c.n[2]);H=f.H;r=f.th;px=-f.az;pz=f.ax}
      else{let m=0;for(let j=0;j<f.S.length;j+=4)if(f.S[j+3]>f.S[m+3])m=j;x=Math.round(f.S[m]);z=Math.round(f.S[m+1]);r=f.S[m+2];H=f.S[m+3]}
      const top=T.at(x,z);if(f.t!==4&&!T.sf)continue;if(bs&&!bs.includes(T.b))continue;let g=1e9,bad=0;
      for(let a=0;a<8;a++){const R=f.t===4?40:r*1.6+4+(a&1?25:0),h=T.at(x+Math.cos(a*.785)*R,z+Math.sin(a*.785)*R);if(!T.sf)g=Math.min(g,h);if(T.f>.05||T.flat>0||T.rd||T.pool)bad=1}
      if(bad||top-g<H*.8||top-g>H*1.4)continue;const d=Math.hypot(x,z);if(!b||d<b.d)b={d,x,z,g,px,pz}}
    return b},
  cam(f,dx,dz,up,at){const W=G.Walk,p=W.p;G.Wx.hold=0;G.Wx.setMode(1);W.night=false;if(W.tp)W.act('tp');if(!p.fly)W.act('fly');
    const a=[f.x+dx,f.g+up,f.z+dz,f.x,f.g+at,f.z];Object.assign(p,{x:a[0],y:a[1],z:a[2],vy:0,yaw:Math.atan2(a[3]-a[0],a[5]-a[2]),pitch:Math.atan2(a[4]-a[1],Math.hypot(a[3]-a[0],a[5]-a[2]))});return 1}};1`;
const SETTLE = [LOAD, 'wait:25000', LOAD, 'wait:10000'];
const shot = (name, title, js, note) => ({ name, title, note, steps: [`(()=>{ ${js} })()`, ...SETTLE] });
const scene = (id, shots) => ({ id, start: [...game(P, 1), 'G.Quality.lock = 5; 1', LIB], shots });
export default {
  scenes: [
    scene('hoodoos', [
      shot('hoodoos', 'A field of hoodoos: spires of layered rock, each with a thin neck under a cap of hard rock', `const f=rk.find('hoodoo',[2]); return rk.cam(f, 66, -60, 30, 24)`, 1),
      shot('hoodoo', 'The same spires from among them: a person stands under the caps', `const f=rk.find('hoodoo',[2]); return rk.cam(f, 24, -18, 6, 30)`, 1),
    ]),
    scene('arch', [shot('arch', 'A fin with an arch: a window through the wall of red rock, down to the ground', `const f=rk.find('fin',[2]); return rk.cam(f, Math.round(f.px*60), Math.round(f.pz*60), 12, 12)`, 2)]),
    scene('tor', [shot('tor', 'A tor: rounded blocks of granite leaning on each other', `const f=rk.find('tor'); return rk.cam(f, 36, -32, 14, 5)`, 3)]),
    scene('erratic', [shot('erratic', 'An erratic boulder left on the plain by the ice', `const f=rk.find('erratic'); return rk.cam(f, 26, -24, 9, 6)`, 4)]),
  ],
};
