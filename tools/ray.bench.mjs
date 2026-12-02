// Ray horizon vs mesh far tiles: the same views at one fixed quality, frame time, draws, triangles, memory, loading.
// node tools/ray.bench.mjs  (Q=5 quality, N=frames per measurement; on Linux this is swiftshader, a CPU renderer)
import { execFileSync } from 'node:child_process';
import { game, READY } from './shots/lib.mjs';
const Q = +(process.env.Q || 5), N = +(process.env.N || 12);
const LAKE = { site: ['lake'], biome: 'meadow', trees: 2, town: 1 };
const RADII = (process.env.RADII || '2000,5000').split(',').map(Number);
const measure = `(async()=>{
  const W=G.Walk, w=W.w, p=W.p, Q=G.Quality, R=G.RayFar, out=[]; Q.lock=${Q}; W.night=false; p.fly=true;
  const v0=Q.view.bind(Q), sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const done=()=>!w.ltodo.length&&!w.lloc.length&&!w.lpend.size&&!w.lready.length;
  const VIEWS={ground:[30,-20,6,2.6,-.02], hill:[40,-60,150,2.6,-.2]};
  for (const [vn,[x,z,y,yaw,pitch]] of Object.entries(VIEWS)) for (const RR of ${JSON.stringify(RADII)}) for (const on of [0,1]) {
    Q.view=()=>RR/(on?2:1); if (R.on!==!!on) R.set(on,w); p.x=x; p.z=z; p.y=y; p.vy=0; p.yaw=yaw; p.pitch=pitch; w.fogR=RR;
    for (let i=0;i<3;i++){ G.Render.frame(performance.now()/1000,1/60); await sleep(50); }
    const t0=performance.now(); let it=0;
    for(;;){ w.fogR=RR; const t=performance.now(); for(;!done()&&performance.now()-t<4000;) w.update(p.x,p.y,p.z,200,w.fx,w.fz); w.fogR=RR; G.Render.frame(performance.now()/1000,1/60); if(done()&&++it>3) break; await sleep(200); if(performance.now()-t0>400000) break; }
    const load=Math.round(performance.now()-t0); w.fogR=RR;
    G.bench(2); w.fogR=RR; const b=G.bench(${N}); R.bench=on?${N}:0; if(on) G.bench(1);
    const r={view:vn, R:RR, mode:on?'ray':'mesh', fogR:Math.round(w.fogR), ms:b.ms, draws:b.draws, tris:b.tris, rayMs:on?+R.ms.toFixed(2):0, MB:Math.round(G.Mem.mb()), worldMB:Math.round(w.mem()/1048576), load, rt:G.Render.rt.w+'x'+G.Render.rt.h, lodC:Math.round(w.lodC), top:w.lodTop()};
    out.push(r); console.log('BENCH '+JSON.stringify(r));
  }
  Q.view=v0; return 1 })()`;
execFileSync('node', ['tools/shot.mjs', ...game(LAKE, 323441721), READY, measure, 'wait:1000'], { stdio: 'inherit' });
