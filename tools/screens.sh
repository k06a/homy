#!/bin/bash
# The link preview picture (Open Graph): the lake house from above without the UI, plus a title. It is served by GitHub Pages, so it lives in git.
# The README screenshots are not made here: they are release assets, see tools/shots/readme.mjs.
#   ./tools/screens.sh        — writes preview.png
set -e
cd "$(dirname "$0")/.."
READY="until:typeof G !== 'undefined' && G.Lib.done && G.Lib.loaded >= G.Lib.total && !!G.UIStart.demo"
GEN="(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news,#bubs{display:none!important}'; document.head.appendChild(s); Object.assign(G.P,{type:'cottage',floors:2,beds:3,baths:2,area:3,extras:['garage','furnish'],lot:4,water:['pool'],outs:[],yard:['terrace','flowers'],trees:2,fence:1,roof:'gable',style:'brick',site:['lake'],biome:'meadow',town:1,nb:'street'}); G.UIStart.render(); G.UIStart.setSeed(20261129); const d=G.UIStart.demo; d.v=0; G.UIStart.build(); return 1})()"
AERIAL="(()=>{const w=G.Walk.w,p=G.Walk.p; if(G.Walk.hud&&!G.Walk.hud.classList.contains('clean')) G.Walk.act('clean'); G.Quality.lock=7; G.Walk.night=false; p.x=(w.lot?w.lot.sx:160)/2+46; p.y=128; p.z=-96; p.yaw=-0.22; p.pitch=-0.36; p.fly=true; p.vy=0; return 1})()"
LOAD="until:(()=>{const w=G.Walk.w,p=G.Walk.p,t=performance.now(); w.fogR=G.Quality.view(); do w.update(p.x,p.y,p.z,200,w.fx,w.fz); while(!w._idle&&performance.now()-t<8000); return w._idle})()"
TITLE="(()=>{const d=document.createElement('div'); d.innerHTML='<div style=\"position:fixed;left:44px;bottom:36px;font:900 76px ui-rounded,system-ui,sans-serif;color:#fff;text-shadow:6px 6px 0 #181425,-2px -2px 0 #181425,2px -2px 0 #181425,-2px 2px 0 #181425;letter-spacing:1px\">🏡 Homy<div style=\"font-size:28px;margin-top:6px\">1,180+ items · living towns · endless voxel world · one HTML file</div></div>'; document.body.appendChild(d); for(const q of ['#hud #tr','#bubs']){const e=document.querySelector(q); if(e) e.style.display='none';} return 1})()"
W=1200 H=630 DPR=1 node tools/shot.mjs wait:6000 "localStorage.setItem('hsh.lang', JSON.stringify('en')); 1" wait:9000 "$READY" "$GEN" wait:10000 "G.Game.play(); 1" "until:!!G.Walk.w" wait:8000 "$AERIAL" "$LOAD" wait:45000 "$TITLE" wait:500 "shot:$(pwd)/preview.png"
node tools/pngquant.mjs preview.png
ls -la preview.png
