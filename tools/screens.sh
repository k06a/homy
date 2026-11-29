#!/bin/bash
# Screenshots for the README (iPad and iPhone screen sizes) and the link preview picture.
#   ./tools/screens.sh        — everything goes to docs/screens/ and preview.png
set -e
cd "$(dirname "$0")/.."
mkdir -p docs/screens
OUT="$(pwd)/docs/screens"
LANGSET="localStorage.setItem('hsh.lang', JSON.stringify('en')); location.reload()"
HIDE="(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); window.S={ gen(){ Object.assign(G.P,{type:'cottage',floors:2,beds:3,baths:2,size:1,garage:1,garden:2,pool:1,trees:2,flowers:1,terrace:1,fence:1,furnish:1,roof:'gable',style:'brick',site:'lake',biome:'meadow',town:1,pets:2}); const d=G.UIStart.demo; d.seed=20261129; d.v=0; G.UIStart.build(); }, room(t,yaw,pitch){ const w=G.Walk.w,m=w.meta,r=m.rooms.find(r=>r[1]===t&&r[0]===0),p=G.Walk.p; p.fly=false; p.x=m.ox+(r[2]+r[4])/2+.5; p.z=m.oz+(r[3]+r[5])/2+.5; p.y=m.ly+11; p.yaw=yaw; p.pitch=pitch; }, at(x,y,z,yaw,pitch,fly){ const p=G.Walk.p; p.x=x; p.y=y; p.z=z; p.yaw=yaw; p.pitch=pitch; p.fly=!!fly; p.vy=0; } }; return 1})()"
AERIAL="(()=>{const w=G.Walk.w; w.fogR=3200; S.at(w.lot.sx/2+46,128,-96,-0.22,-0.36,1); return 1})()"
STREET="(()=>{const w=G.Walk.w; S.at(w.meta.spawn.x-10,64,-18,0.18,0.14,0); G.Walk.night=true; return 1})()"
# neighbours on errands and cars waiting at the zebra crossing (seed 20261129: shops at slots 1 and 2)
STREETDAY="(()=>{G.Walk.night=false; G.Walk.w.fogR=3200; S.at(-44,76,-34,-0.62,-0.16,1); return 1})()"
SPAWN="(()=>{const L=G.Life,T=G.Town; let i=0; for(const f of L.fams.values()) if(f.ready) for(const a of f.mem){ L.finish(a); L.plan(a, ['dogwalk','stroll','famwalk','shop'][i++%4]); } for(let k=0;k<400;k++) T.update(.05,G.Walk.p); return T.ppl.length})()"
FALLS="(()=>{const w=G.Walk.w,f=w.T.home; G.Walk.night=false; S.at(f.x-46,f.base+34,f.z-74,0.55,0.12,1); return 1})()"

# start screen: the first variant, then the seventh (another house type), the ground floor cut with room labels
VAR1="(()=>{const d=G.UIStart.demo; d.seed=20261129; d.v=0; d.auto=false; d.yaw=3.75; G.UIStart.build(); return 1})()"
VAR7="(()=>{const d=G.UIStart.demo; Object.assign(G.P,{site:'sea',biome:'tropic'}); G.UIStart.render(); d.v=6; G.UIStart.build(); d.cut=d.plan.F; d.pitch=.95; d.zoom=.62; d.yaw=3.5; G.Picker.labels(d); return 1})()"
shots() { # $1 — file prefix
  node tools/shot.mjs wait:6000 "$LANGSET" wait:7500 "$HIDE" "$VAR1" wait:3500 "shot:$OUT/$1-1-start.png" \
    "$VAR7" wait:3500 "shot:$OUT/$1-2-picker.png" \
    "S.gen()" wait:8000 "G.Game.play(); 1" wait:6000 "S.room('living', 0.9, -0.22)" wait:2500 "shot:$OUT/$1-3-living.png" \
    "G.Walk.act('cat'); G.Catalog.showItem(G.Lib.byId.sofa_corner); G.Catalog.setColor('#3a5fa8'); 1" wait:900 "shot:$OUT/$1-4-catalog.png" \
    "G.Catalog.close(); G.Walk.p.pitch=-0.55; G.Build.startPlace(G.Lib.byId.grandfather_clock); 1" wait:900 "shot:$OUT/$1-5-place.png" \
    "G.Build.cancel(); G.Walk.act('clean'); 1" "$AERIAL" wait:45000 "shot:$OUT/$1-6-world.png" \
    "$STREET" wait:7000 "shot:$OUT/$1-7-night.png" \
    "$FALLS" wait:9000 "shot:$OUT/$1-8-waterfall.png"
}
# animals by the lake: pets and "guests" from the catalog next to the pier
ZOO="(()=>{const w=G.Walk.w,F=G.Fauna,L=G.Lib.byId,k=w.T.walk,x=k.x,z=w.lot.sz+16; G.Walk.night=false; S.at(x-16,66,z-9,0.95,-0.12,0); const put=(id,dx,dz,yaw)=>{const c=F.make(L[id],x+dx,64,z+dz,yaw,null,true); c.wait=60; return c}; put('cow',2,6,-1.2); put('sheep',-4,10,-2); put('horse',9,12,-2.4); put('chicken',-6,2,1); put('chicken',-3,0,2.4); put('pet_dog',-9,4,1.8); put('deer',14,3,-1.9); put('rabbit',-1,3,2.6); for(const id of ['duck','duck','swan']){const c=F.make(L[id],x+8+Math.random()*10,59.88,z+40+Math.random()*12,Math.random()*6,null,false); c.wait=30;} return 1})()"
# another house in another place: $1 — file, $2 — type, $3 — location, $4 — nature, $5 — JS expression placing the camera
other() {
  node tools/shot.mjs wait:6000 "$LANGSET" wait:7500 "$HIDE" "Object.assign(G.P,{type:'$2',floors:2,beds:3,baths:2,size:1,garage:0,garden:1,pool:1,trees:2,flowers:1,terrace:1,fence:1,furnish:1,roof:'any',style:'any',site:'$3',biome:'$4',town:1,pets:2}); G.UIStart.build(); 1" wait:15000 \
    "G.Game.play(); 1" wait:5000 "G.Walk.act('clean'); G.Walk.w.fogR=3200; 1" "$5" wait:45000 "shot:$OUT/$1.png"
}
W=1180 H=820 DPR=2 shots ipad
W=1180 H=820 DPR=2 node tools/shot.mjs wait:6000 "$LANGSET" wait:7500 "$HIDE" "S.gen()" wait:8000 "G.Game.play(); 1" wait:6000 "G.Walk.act('clean'); 1" "$ZOO" wait:6000 "shot:$OUT/ipad-9-animals.png"
W=1180 H=820 DPR=2 node tools/shot.mjs wait:6000 "$LANGSET" wait:7500 "$HIDE" "Object.assign(G.P,{type:'cottage',floors:2,beds:3,baths:2,size:1,garage:1,garden:2,pool:0,trees:2,flowers:1,terrace:1,fence:1,furnish:1,roof:'any',style:'any',site:'town',biome:'autumn',town:2,pets:1}); G.UIStart.setSeed(20261129); 1" wait:15000 "G.Game.play(); 1" wait:5000 "G.Walk.act('clean'); 1" "$STREETDAY" wait:8000 "$SPAWN" wait:3000 "$SPAWN" wait:3000 "$SPAWN" wait:4000 "$SPAWN" wait:4000 "shot:$OUT/ipad-13-street.png"
W=1180 H=820 DPR=2 other ipad-10-sea villa sea tropic "(()=>{const w=G.Walk.w; S.at(w.lot.sx/2-34,82,w.lot.sz+84,2.78,-0.24,1); return 1})()"
W=1180 H=820 DPR=2 other ipad-11-snow chalet lake snow "(()=>{const w=G.Walk.w; S.at(w.lot.sx/2+60,92,-58,-0.5,-0.3,1); return 1})()"
W=1180 H=820 DPR=2 other ipad-12-sakura japan cliff sakura "(()=>{const w=G.Walk.w; S.at(w.lot.sx/2-52,88,-52,0.55,-0.22,1); return 1})()"
W=852 H=393 DPR=3 shots iphone
# link preview (Open Graph): a view from above without the UI + a title
TITLE="(()=>{const d=document.createElement('div'); d.innerHTML='<div style=\"position:fixed;left:44px;bottom:36px;font:900 76px ui-rounded,system-ui,sans-serif;color:#fff;text-shadow:6px 6px 0 #181425,-2px -2px 0 #181425,2px -2px 0 #181425,-2px 2px 0 #181425;letter-spacing:1px\">🏡 Homy<div style=\"font-size:30px;margin-top:6px\">voxel house builder · endless world · one HTML file</div></div>'; document.body.appendChild(d); document.querySelector('#hud #tr').style.display='none'; return 1})()"
W=1200 H=630 DPR=1 node tools/shot.mjs wait:6000 "$HIDE" "S.gen()" wait:8000 "G.Game.play(); 1" wait:5000 "G.Walk.act('clean'); 1" "$AERIAL" wait:45000 "$TITLE" wait:500 "shot:$(pwd)/preview.png"
ls -la docs/screens preview.png
