// Water thrown by a blast is spray: a charge of power 9 in the river by the bridge leaves the street dry (the world of the report)
import { byCode, NODRAW, DRAW, LOAD } from './lib.mjs';
const CODE = '01fe0b065f0c01441c480030aa80890c010a0004000000000000000012a5040280';
// a clear noon over the bridge, the player held in the air south-east of it
const here = `(()=>{ const W=G.Walk,p=W.p; W.night=false; W.dayT=400; G.Wx.setMode(1); G.Law.harm=()=>false; G.Fix.on=0; if(!p.fly) W.act('fly'); window.put=()=>{p.x=-20; p.z=-33; p.y=92; p.vy=0}; put(); p.yaw=1.5708; p.pitch=-.62; window.run=s=>{for(let i=0;i<s*60;i++){put(); W.update(1/60);} return 1}; return 1 })()`;
// the charge on the river 20 cells north of the bridge, its fuse, the rubble and the water after it
const blast = `(()=>{ const W=G.Walk,w=W.w; let y=140; while(y>0&&!w.get(-54,y,-75)) y--; W.setMode('boom'); G.Boom.setPow(9); G.Boom.last=0; G.Build.tap({x:-54,y,z:-75,nx:0,ny:1,nz:0,id:w.get(-54,y,-75)}); W.setMode('walk'); run(10.4); return 1 })()`;
const still = 'until:(run(1), !G.Boom.jobs.length && !G.Crash.jobs.size && !G.Crash.bat && !G.Flood.dr.length && !G.Crash.list.some(q => q.cmd) && !G.Boom.q.length)';
export default {
  start: byCode(CODE),
  shots: [
    { name: 'street-before', title: 'The street and its bridge over the river before the blast', note: 1, steps: [here, LOAD, 'wait:20000'] },
    { name: 'street-after', title: 'After a charge of power 9 in the river by the bridge: the water flew as spray, the street is dry (8400 cubes of water came down before, 5000 of them on the road)', note: 1, steps: [NODRAW, blast, still, 'run(6)', `(()=>{ for (const f of G.Boom.fires || []) f.t = 0; G.Wx.setMode(1); G.Walk.night=false; return 1 })()`, DRAW, 'wait:25000'] },
  ],
};
