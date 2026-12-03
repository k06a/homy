// v516: a station's place along its line by both rules at once (35_track.js RL_OVER_GW, gw 90). The station of Bjorndal in the worlds of seed 12
// made by the generators before (gw 89) and now (gw 90): a road crossed the track at the end of its platform, now it stands clear of it.
import { READY, LOAD, TOWN } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const P0 = { ...TOWN, biome: 'any', furnish: 0, site: ['town'] };
const start = (P, seed, gw) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); G.P.gw = ${gw}; G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE,
  `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; }; 1`,
  'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); 1', LOAD, 'wait:6000'];
// the eye over the track B cells before the station called name and E cells over its platform, looking along the track at the point S cells past it
const station = (name, B, E, S) => [`(()=>{ const T = G.Walk.w.T; let q = null, r0 = null; for (const r of G.Rail.list(T, -4000, -4000, 4000, 4000, 1)) for (const s of r.st) if (s.name === '${name}' && !r.ln) { q = s; r0 = r; } if (!q) return 0; const tx = r0.px[q.i + 1] - r0.px[q.i - 1], tz = r0.pz[q.i + 1] - r0.pz[q.i - 1], tl = Math.hypot(tx, tz), x = r0.px[q.i], z = r0.pz[q.i]; return camAt(x - tx / tl * ${B}, z - tz / tl * ${B}, q.y + ${E}, x + tx / tl * ${S}, z + tz / tl * ${S}, q.y); })()`, LOAD, 'wait:20000', LOAD, 'wait:6000'];
const T0 = { 89: 'Before: a road crossed the track 32 m from the middle of the platform of Bjorndal, where the train stands', 90: 'After: the station stands further along its line, clear of the roads' };
export default {
  scenes: [89, 90].map(gw => ({ id: gw === 89 ? 'before' : 'after', w: 1280, h: 720, dpr: 1, start: start(P0, 12, gw),
    shots: [{ name: 'station-' + (gw === 89 ? 'before' : 'after'), title: T0[gw], steps: station('Bjorndal', 150, 60, 110) }] })),
};
