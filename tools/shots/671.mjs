// Build 671: on a touch screen a hand with a mark acts where the mark is (Walk.tapHit). The wide pickaxe on a phone on its side: its
// box at the crosshair and a finger (the ring) that comes down away from it, then the land after the tap.
import { game, TOWN, LOAD } from './lib.mjs';
const FX = 600, FY = 130;
const SET = `(()=>{ const W = G.Walk, p = W.p, s = W.w.meta.spawn; W.night = false; G.Law.harm = () => false; G.Fix.on = 0; if (W.tp) W.act('tp');
  Object.assign(p, { x: s.x + .5, z: s.z - 30.5, yaw: 3.14, pitch: -.6 }); W.setMode('del'); G.Build.setDig(3);
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:${FX - 22}px;top:${FY - 22}px;width:44px;height:44px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px rgba(0,0,0,.6);background:rgba(255,255,255,.25);pointer-events:none;z-index:99';
  document.body.appendChild(d); return 1; })()`.replace(/\n/g, ' ');
export default {
  start: ['size:852,393', ...game({ ...TOWN, site: ['town'] }, 20261129), SET, LOAD, 'wait:6000'],
  shots: [
    { name: 'pickaxe-mark', title: 'The mark of the wide pickaxe at the crosshair; the finger comes down away from it (the ring)', note: 1, steps: ['wait:3000'] },
    { name: 'pickaxe-tap', title: 'After the tap: the pickaxe took the box its mark showed, the land under the finger is whole', note: 1, steps: [`G.Build.tap(G.Walk.tapHit(${FX}, ${FY})); 1`, 'wait:6000'] },
  ],
};
