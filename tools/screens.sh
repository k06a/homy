#!/bin/bash
# Скриншоты для README (размеры экранов iPad и iPhone) и картинка-превью для ссылок.
#   ./tools/screens.sh        — всё в docs/screens/ и preview.png
set -e
cd "$(dirname "$0")/.."
mkdir -p docs/screens
OUT="$(pwd)/docs/screens"
LANGSET="localStorage.setItem('hsh.lang', JSON.stringify('ru')); location.reload()"
HIDE="(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd{display:none!important}'; document.head.appendChild(s); window.S={ gen(){ Object.assign(G.P,{floors:2,beds:3,baths:2,garage:1,garden:2,pool:1,trees:2,flowers:1,terrace:1,fence:1,furnish:1,roof:'gable',style:'brick'}); G.Game.generate(); }, room(t,yaw,pitch){ const w=G.Walk.w,m=w.meta,r=m.rooms.find(r=>r[1]===t&&r[0]===0),p=G.Walk.p; p.fly=false; p.x=m.ox+(r[2]+r[4])/2+.5; p.z=m.oz+(r[3]+r[5])/2+.5; p.y=m.ly+11; p.yaw=yaw; p.pitch=pitch; }, at(x,y,z,yaw,pitch,fly){ const p=G.Walk.p; p.x=x; p.y=y; p.z=z; p.yaw=yaw; p.pitch=pitch; p.fly=!!fly; p.vy=0; } }; return 1})()"
AERIAL="(()=>{const w=G.Walk.w; w.fogR=1300; S.at(w.lot.sx/2+46,128,-96,-0.22,-0.36,1); return 1})()"
STREET="(()=>{const w=G.Walk.w; S.at(w.meta.spawn.x-10,64,-18,0.18,0.14,0); G.Walk.night=true; return 1})()"
FALLS="(()=>{const w=G.Walk.w,f=w.T.home; G.Walk.night=false; S.at(f.x-46,f.base+34,f.z-74,0.55,0.12,1); return 1})()"

shots() { # $1 — префикс файла
  node tools/shot.mjs wait:6000 "$LANGSET" wait:7500 "$HIDE" wait:800 "shot:$OUT/$1-1-start.png" \
    "S.gen()" wait:6500 "(()=>{const c=G.Picker.cards[1]; c.cut=c.plan.F; c.auto=false; c.pitch=.95; c.zoom=.5; G.Picker.labels(c); return 1})()" wait:1200 "shot:$OUT/$1-2-picker.png" \
    "G.Game.enter(G.Picker.cards[0]); 1" wait:6000 "S.room('living', 0.9, -0.22)" wait:2500 "shot:$OUT/$1-3-living.png" \
    "G.Walk.act('cat'); G.Catalog.showItem(G.Lib.byId.sofa_corner); G.Catalog.setColor('#3a5fa8'); 1" wait:900 "shot:$OUT/$1-4-catalog.png" \
    "G.Catalog.close(); G.Walk.p.pitch=-0.55; G.Build.startPlace(G.Lib.byId.grandfather_clock); 1" wait:900 "shot:$OUT/$1-5-place.png" \
    "G.Build.cancel(); G.Walk.act('clean'); 1" "$AERIAL" wait:14000 "shot:$OUT/$1-6-world.png" \
    "$STREET" wait:7000 "shot:$OUT/$1-7-night.png" \
    "$FALLS" wait:9000 "shot:$OUT/$1-8-waterfall.png"
}
W=1180 H=820 DPR=2 shots ipad
W=852 H=393 DPR=3 shots iphone
# превью для ссылок (Open Graph): вид сверху без интерфейса + заголовок
TITLE="(()=>{const d=document.createElement('div'); d.innerHTML='<div style=\"position:fixed;left:44px;bottom:36px;font:900 76px ui-rounded,system-ui,sans-serif;color:#fff;text-shadow:6px 6px 0 #181425,-2px -2px 0 #181425,2px -2px 0 #181425,-2px 2px 0 #181425;letter-spacing:1px\">🏡 Home Sweet Home<div style=\"font-size:30px;margin-top:6px\">voxel house builder · endless world · one HTML file</div></div>'; document.body.appendChild(d); document.querySelector('#hud #tr').style.display='none'; return 1})()"
W=1200 H=630 DPR=1 node tools/shot.mjs wait:6000 "$HIDE" "S.gen()" wait:6500 "G.Game.enter(G.Picker.cards[0]); 1" wait:5000 "G.Walk.act('clean'); 1" "$AERIAL" wait:14000 "$TITLE" wait:500 "shot:$(pwd)/preview.png"
ls -la docs/screens preview.png
