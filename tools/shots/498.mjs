// Build 495: the bed of a station keeps the width of its nearest segment (35_span.js SPW_GW, GENV.gw 81). In worlds of gw 77 to 80 the land
// beside the ends of every station hall was left as the hill was: a wall of land (or a pit) across the platform. The same station of the
// same world, made by gw 80 and by this build. The fault was found by the seam test of this build (tools/seam.test.mjs) and is held by
// tools/bed.test.mjs.
import { READY, LOAD, TOWN } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// a new game like lib.mjs game(), made by the generator number gw (0: this build's)
const start = gw => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify({ ...TOWN, site: ['town'] })}); G.UIStart.setSeed(20261129); ${gw ? 'G.P.gw = ' + gw + '; ' : ''}1`, 'wait:25000', READY, `${gw ? 'G.P.gw = ' + gw + '; if (G.UIStart.PP) G.UIStart.PP.gw = ' + gw + '; ' : ''}G.Game.play(); 1`, 'until:!!G.Walk.w', 'wait:12000', HIDE];
// the station hall, of those within 9000 cells of home, beside whose end the natural land stands farthest from the line: [u, a] is the
// place (along the line from the hall's middle, across it on the hall's side) where that is
const find = `(()=>{ const T=G.Walk.w.T, L=G.Rail.list(T,-9000,-9000,9000,9000,1); let b=null; for(const r of L) for(const q of r.st){ if(!q.hall) continue; const ss=q.i*16+q.hu;
  for(const u of [-150,-120,-90,90,120,150]) for(const a of [30,42,54]){ const [x,z]=G.Train.pt(r, ss+u, q.side*a), d=Math.abs(T.natC(x,z)-q.y); if(!b||d>b.d) b={r,q,d,u,a}; } }
  window._b=b; return b.q.name+' gw '+T.gw+' step '+b.d.toFixed(1)+' at '+b.u+','+b.a })()`.replace(/\n\s*/g, ' ');
// the camera over the far side of the tracks, past the end of the hall, looking at that place (clear weather, by day)
const fly = `(()=>{ const b=window._b, r=b.r, q=b.q, ss=q.i*16+q.hu, s=Math.sign(b.u), [x,z]=G.Train.pt(r, ss+b.u+s*110, -q.side*60), [x2,z2]=G.Train.pt(r, ss+b.u, q.side*b.a); const W=G.Walk,p=W.p; G.Wx.hold=0; G.Wx.bolts.length=0; G.Wx.setMode(1); W.night=false; p.fly=true; p.x=x; p.z=z; p.y=q.y+85; p.vy=0; p.yaw=Math.atan2(x2-x,z2-z); p.pitch=Math.atan2(-85, Math.hypot(x2-x,z2-z)); return 1 })()`;
const shot = (name, title) => ({ name, note: 3, title, steps: [find, fly, 'wait:20000', LOAD, 'wait:15000'] });
export default {
  scenes: [
    { id: 'gw80', start: start(80), shots: [shot('station-bed-before', 'Before (a world of generator 80): beside the end of the station hall the land was left as the hill was, a wall of land across the platform')] },
    { id: 'gw81', start: start(0), shots: [shot('station-bed-after', 'After: the same station of the same world, the bed of the station is level to the end of its platform')] },
  ],
};
