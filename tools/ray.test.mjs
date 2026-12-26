// The ray horizon (33_ray.js) is on by default and has no switch; the big map gets meshes for its far levels and the walk gets the
// ray fields back when it closes; a big sharp screen (a large lodC) takes the 2048 texture and does not reload tiles standing still.
// node tools/ray.test.mjs
// No picture is looked at, so nothing is drawn; and the page breathes after every step of the land. The land was asked for in one loop of
// 4 seconds with no way for a worker to answer inside it: one answer in 4 seconds, no end within 25 minutes. The test did not read its
// own verdict either: it ended well whatever failed.
import { spawnSync } from 'node:child_process';
import { game, READY } from './shots/lib.mjs';
const LAKE = { site: ['lake'], biome: 'meadow', trees: 2, town: 1 };
const test = `(async()=>{
  const W=G.Walk, w=W.w, p=W.p, Q=G.Quality, R=G.RayFar, sleep=ms=>new Promise(r=>setTimeout(r,ms)), bad=[];
  const ok=(c,m)=>{ if(!c) bad.push(m); console.log((c?'ok   ':'FAIL ')+m); };
  const done=()=>!w.ltodo.length&&!w.lloc.length&&!w.lpend.size&&!w.lready.length;
  const settle=async(s)=>{ const t0=performance.now(); for(let it=0;;){ const t=performance.now(); for(;!done()&&performance.now()-t<4000;){ w.update(p.x,p.y,p.z,8,w.fx,w.fz); await sleep(0); } G.Render.frame(performance.now()/1000,1/60); if(done()&&++it>3) break; await sleep(200); if(performance.now()-t0>s*1000) break; } };
  ok(R.on, 'the ray is on by default');
  ok(!/m-ray/.test(W.menu.toString()+W.act.toString()), 'no ray switch in the menu');
  Q.lock=3; W.night=false; p.fly=true; p.x=40; p.z=-60; p.y=150; p.vy=0; p.yaw=2.6; p.pitch=-.15;
  await settle(240); const k3=[...w.lods[3].values()];
  ok(k3.length>0 && k3.every(l=>l.f), 'walk: level 3 is ray fields ('+k3.length+')');
  // the big map: its level gets real meshes
  G.BigMap.open(); G.BigMap.zoom(24, null, null, true); for(let i=0;i<20;i++){ G.Render.frame(performance.now()/1000,1/60); await sleep(100); }
  await settle(240); const K=w.lodU-1, mk=[...w.lods[K].values()];
  ok(K>=3, 'map level '+K+' is a ray level of the walk'); ok(mk.length>0 && mk.every(l=>!l.f) && mk.some(l=>l.no>0), 'map: level '+K+' tiles are meshes ('+mk.length+')');
  G.BigMap.close(); for(let i=0;i<20;i++){ G.Render.frame(performance.now()/1000,1/60); await sleep(100); }
  await settle(240); const b3=[...w.lods[3].values()];
  ok(b3.length>0 && b3.every(l=>l.f), 'walk again: level 3 is ray fields ('+b3.length+')');
  // a big sharp screen: lodC as on a 2048×1536 picture
  Q.acuity=()=>{}; Q.fine=.6; for(let i=0;i<60;i++){ G.Render.frame(performance.now()/1000,1/30); await sleep(30); }
  await settle(400); ok(R.rs===2048, 'lodC '+Math.round(w.lodC)+' takes the 2048 texture (rs '+R.rs+')');
  if(!R._p){ R._p=R.put; R.put=function(...a){ this.np++; return this._p(...a); }; } R.np=0;
  for(let i=0;i<40;i++){ w.update(p.x,p.y,p.z,200,w.fx,w.fz); G.Render.frame(performance.now()/1000,1/60); await sleep(250); }
  ok(R.np<5, 'standing still: '+R.np+' tiles put in 10 s');
  // a GPU that fails the ray: meshes again
  R.fail(w, 'test'); for(let i=0;i<5;i++){ G.Render.frame(performance.now()/1000,1/60); await sleep(100); }
  await settle(300); const all=w.lods.flatMap(m=>[...m.values()]), tk=w.lodTop(); ok(!R.on && all.every(l=>!l.f) && w.lods[tk].size>0, 'after a failure every far tile is a mesh ('+all.length+', top level '+tk+': '+w.lods[tk].size+')');
  console.log(bad.length ? 'RAY TEST FAILED: '+bad.join('; ') : 'RAY TEST PASSED'); return 1 })()`;
const BLIND = `(()=>{ for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) if (C.prototype[k]) C.prototype[k] = () => {}; return 1 })()`;
const out = spawnSync('node', ['tools/shot.mjs', ...process.env.DRAW ? [] : [BLIND], ...game(LAKE, 323441721), READY, test], { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', maxBuffer: 1 << 26 }).stdout;
console.log(out.split('\n').filter(l => /ok   |FAIL|RAY TEST|error/.test(l)).join('\n')); process.exit(/RAY TEST PASSED/.test(out) ? 0 : 1);
