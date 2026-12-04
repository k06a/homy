// The houses of a town are furnished whoever made their blocks:  node tools/dwellseen.test.mjs   (browser; needs the bundle of the tree)
// Found on 2026-12-04 behind a report of town houses with nothing on their upper storeys: the page noted a building for furniture, the
// stock of a shop and the parasols of a cafe when it drew one of its columns itself (Settle.draw), and since the columns of the land come
// from worker threads it draws next to none: the towns stood with stairs and partitions (blocks) and not a chair. Now the page finds the
// buildings round the player in the plan of the settlement (Dwell.look, docs/ARCHITECTURE.md "A building is as large as what is inside
// it needs"). Here: a world with a town, the player set over its densest group of houses, the land let load (the worker pool on), and then most of
// the buildings with an inside within 100 cells must be noted and furnished. URL=file:///…/old.html runs it on another build.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { game, TOWN, LOAD, NODRAW } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const town = `(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} const P=G.Settle.plan(w,s),bs=P.bld.filter(b=>G.Dwell.lay(P,b)),c=b=>[(b.x0+b.x1)/2,(b.z0+b.z1)/2]; let best=null,bn=-1; for(const b of bs){const q=c(b); let n=0; for(const o of bs){const r=c(o); if(Math.hypot(r[0]-q[0],r[1]-q[1])<=90) n++;} if(n>bn){bn=n;best=q;}} W.night=false; p.fly=true; p.x=best[0]; p.z=best[1]; p.y=s.y+60; G.__s=s; return 'TOWN '+s.name+' '+bn})()`;   // over the densest group of buildings with an inside
const stat = `(()=>{const w=G.Walk.w,p=G.Walk.p,s=G.__s,P=G.Settle.plan(w,s); let near=0,reg=0,furn=0; for(const b of P.bld){ const d=Math.hypot((b.x0+b.x1)/2-p.x,(b.z0+b.z1)/2-p.z); if(d>100||!G.Dwell.lay(P,b)) continue; near++; const e=G.Dwell.m.get(b); if(e){reg++; if(e.lv.size) furn++;} } return 'STAT '+JSON.stringify({near,reg,furn,pool:!!G.LodPool.ok,cols:w.cols.size,stat:G.Dwell.stat()})})()`;
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
const steps = [...game(TOWN, 20261133), NODRAW, town, 'wait:15000', run(60), LOAD, 'wait:15000', run(240), 'wait:5000', run(240), stat];
const env = Object.assign({}, process.env); delete env.SHOT;
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...steps], { cwd: ROOT, encoding: 'utf8', timeout: 1500000, env, maxBuffer: 1 << 26 });
if (process.env.LOG) console.log(out);
const m = /STAT (\{.*\})/.exec(out); let fails = 0; const ok = (c, t) => { if (!c) { fails++; console.log('FAIL ' + t); } else console.log('  ok ' + t); };
if (!m) { console.log(out.slice(-2000)); console.log('FAIL no answer from the page'); process.exit(1); }
const s = JSON.parse(m[1]);
ok(s.pool, 'the columns of the land come from the worker pool');
ok(s.near >= 2, `the player stands among buildings with an inside (${s.near} within 100 cells)`);
ok(s.reg >= s.near * .9, `the page has noted them: ${s.reg} of ${s.near}`);
ok(s.furn >= s.near * .6 && s.stat.items > 20, `and furnished them: ${s.furn} of ${s.near} (${s.stat.items} items on ${s.stat.storeys} storeys)`);
console.log(fails ? 'FAILED: dwellseen' : 'ok: dwellseen'); process.exit(fails ? 1 : 0);
