#!/bin/bash
# The link preview picture (Open Graph, assets/preview.png): the lake house and living world from above with maximum
# voxel and far-horizon detail out to 12 km, native Retina resolution, and lossless ZopfliPNG compression.
#   ./tools/screens.sh        — writes assets/preview.png
set -e
cd "$(dirname "$0")/.."
READY="until:typeof G !== 'undefined' && G.Lib.done && G.Lib.loaded >= G.Lib.total && !!G.UIStart.demo"
GEN="(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news,#bubs{display:none!important}'; document.head.appendChild(s); Object.assign(G.P,{type:'cottage',floors:2,beds:3,baths:2,area:3,extras:['garage','furnish'],lot:4,water:['pool'],outs:[],yard:['terrace','flowers'],trees:2,fence:1,roof:'gable',style:'brick',site:['lake'],biome:'meadow',town:1,nb:'street'}); G.UIStart.render(); G.UIStart.setSeed(20261129); const d=G.UIStart.demo; d.v=0; G.UIStart.build(); return 1})()"
AERIAL="(()=>{const w=G.Walk.w,p=G.Walk.p; if(G.Walk.hud&&!G.Walk.hud.classList.contains('clean')) G.Walk.act('clean'); G.Quality.lock=16; G.Quality.bias=2; G.Quality.fine=1.2; G.Quality.px=()=>1260; G.Render.pixel=1260; w.lodC=140; w.fogR=G.Quality.view(); w.lplan=null; G.Walk.night=false; p.x=(w.lot?w.lot.sx:160)/2+46; p.y=128; p.z=-96; p.yaw=-0.22; p.pitch=-0.32; p.fly=true; p.vy=0; window._t0=performance.now(); return 1})()"
LOAD="until:(()=>{const w=G.Walk.w,p=G.Walk.p; for(let i=0;i<4;i++) w.update(p.x,p.y,p.z,60,w.fx,w.fz); const done = w._idle && w.lpend.size===0 && w.ltodo.length===0 && w.lloc.length===0 && w.gpend.size===0 && w.mneed.size===0 && !w.queue.length; return done || performance.now()-window._t0>45000})()"
TITLE="(()=>{const d=document.createElement('div'); d.innerHTML='<div style=\"position:fixed;left:44px;bottom:36px;font:900 76px ui-rounded,system-ui,sans-serif;color:#fff;text-shadow:6px 6px 0 #181425,-2px -2px 0 #181425,2px -2px 0 #181425,-2px 2px 0 #181425;letter-spacing:1px\">🏡 Homy<div style=\"font-size:28px;margin-top:6px\">1,180+ items · living towns · endless voxel world · one HTML file</div></div>'; document.body.appendChild(d); for(const q of ['#hud #tr','#bubs']){const e=document.querySelector(q); if(e) e.style.display='none';} return 1})()"
W=1200 H=630 DPR=2 node tools/shot.mjs wait:2500 "localStorage.setItem('hsh.lang', JSON.stringify('en')); 1" wait:3000 "$READY" "$GEN" wait:3500 "G.Game.play(); 1" "until:!!G.Walk.w" wait:2500 "$AERIAL" "$LOAD" wait:6000 "$TITLE" wait:600 "shot:$(pwd)/assets/preview.png"
zopflipng -q --lossy_transparent --lossy_8bit -y assets/preview.png assets/preview.png
ls -lh assets/preview.png
