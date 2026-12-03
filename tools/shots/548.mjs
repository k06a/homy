// v548: a station's place along its line by its grade, the roads and the land at once (35_track.js RL_OVER_GW, gw 97), in the worlds made
// by the generators before (gw 96) and now (gw 97). Seed 4: a road crossed the track where the train stands at El Luz, now the station
// stands clear of it. Seed 1: the highway of Neuberg, held at the level of the city by its ring, met the loop a platform's length from the
// station and was built in a dip 8 cells under the rails; now the loop turns back on the other side of the city and its station stands there.
import { READY, LOAD, TOWN } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const P0 = { ...TOWN, biome: 'any', furnish: 0, site: ['town'] };
const start = (P, seed, gw) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); G.P.gw = ${gw}; G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE,
  `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; }; 1`,
  'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); 1', LOAD, 'wait:6000',
  `(()=>{ const o = []; for (const r of G.Rail.list(G.Walk.w.T, -6000, -6000, 6000, 6000, 1)) if (!r.ln) for (const s of r.st) o.push(s.name + ' ' + Math.round(r.px[s.i]) + ',' + Math.round(r.pz[s.i])); return 'gw ' + G.Walk.w.T.gw + ' loop stations: ' + o.join('; '); })()`];
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:6000'];
// the eye over the track B cells before the station called name and E cells over its platform, looking along the track at the point S cells past it
const station = (name, B, E, S) => [`(()=>{ const T = G.Walk.w.T; let q = null, r0 = null; for (const r of G.Rail.list(T, -6000, -6000, 6000, 6000, 1)) for (const s of r.st) if (s.name === '${name}' && !r.ln) { q = s; r0 = r; } if (!q) return 0; const tx = r0.px[q.i + 1] - r0.px[q.i - 1], tz = r0.pz[q.i + 1] - r0.pz[q.i - 1], tl = Math.hypot(tx, tz), x = r0.px[q.i], z = r0.pz[q.i]; return camAt(x - tx / tl * ${B}, z - tz / tl * ${B}, q.y + ${E}, x + tx / tl * ${S}, z + tz / tl * ${S}, q.y); })()`, ...SETTLE];
const at = (...a) => [`camAt(${a.join(', ')})`, ...SETTLE];
export default {
  scenes: [
    { id: 'luz-before', w: 1280, h: 720, dpr: 1, start: start(P0, 4, 96), shots: [{ name: 'station-before', note: 1, title: 'Before: a road crossed the track where the train stands at the station of El Luz', steps: station('El Luz', 260, 90, 60) }] },
    { id: 'luz-after', w: 1280, h: 720, dpr: 1, start: start(P0, 4, 97), shots: [{ name: 'station-after', note: 1, title: 'After: the station of El Luz stands along its line where no road crosses under the train', steps: station('El Luz', 260, 90, 60) }] },
    { id: 'berg-before', w: 1280, h: 720, dpr: 1, start: start(P0, 1, 96), shots: [{ name: 'highway-before', note: 2, title: 'Before: the highway of Neuberg met the track a platform from the station and was built in a dip 8 blocks under the rails', steps: at(378, 3279, 164, 116, 3462, 94) }] },
    { id: 'berg-after', w: 1280, h: 720, dpr: 1, start: start(P0, 1, 97), shots: [
      { name: 'highway-after', note: 2, title: 'After: the same highway of Neuberg, the loop turns back on the other side of the city', steps: at(378, 3279, 164, 116, 3462, 94) },
      { name: 'station-side', note: 2, title: 'After: the station of Neuberg on that side, the run of a climb away from the highways the city holds', steps: station('Neuberg', -170, 55, -80) }] },
  ],
};
