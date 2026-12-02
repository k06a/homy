// build 454: ships, ferries and saucers on their one physics (src/game/77_hull.js, src/game/78_hover.js): a sea-line ship turning in the
// basin off Havdal (seed 11) and coming astern onto the berth of Jodhsar, the island ferry under way (seed 3), a saucer tilted by its
// thrust between two stops. A ship is put on the wanted leg by moving the clock of the ships (Ships.clock), then the camera rides beside it
// while the helm sails it through Hull.phys.
import { game, TOWN, LOAD, view } from './lib.mjs';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.PT = n => G.Port.around(G.Walk.w.T, 0, 0, 7).find(p => p.name === n);
window.run = secs => { const W = G.Walk; for (let i = 0; i < 60 * secs; i++) W.update(1 / 60); return 1; };
window.legAt = (name, k, frac, back) => { const S = G.Ships, P = PT(name); for (const V of S.list) { if (V.kind !== 'line') continue; const st = []; let t = 0; for (const g of V.legs) { st.push(t); t += g.T; }
  for (let j = 0; j < V.legs.length; j++) { const g = V.legs[j]; if (g.k !== 'dock' || Math.hypot(g.b.x - P.x, g.b.z - P.z) > P.PL + 200) continue; let i = j;
    for (let n = 0; n < 6; n++) { i = back ? (i - 1 + V.legs.length) % V.legs.length : (i + 1) % V.legs.length; if (V.legs[i].k === k) break; }
    const want = st[i] + V.legs[i].T * frac, off = ((want - G.Wx.clock() - V.ph) % V.T + V.T) % V.T; S.clock = () => G.Wx.clock() + off; window.LV = V; return k + ' ' + Math.round(V.legs[i].T) + ' s'; } } return 'no line'; };
window.ride = (name, d, h, a, secs) => { const W = G.Walk, p = W.p, P = PT(name); if (W.tp) W.act('tp'); p.fly = true; W.night = false; let c = null;
  for (let i = 0; i < 60 * (secs + 3); i++) { c = c || G.Town.cars.find(q => q.kind === 'ship' && q.G === LV); const x = c ? c.x : P.x, z = c ? c.z : P.z, y = c ? c.yaw + a : 0;
    p.x = x + Math.sin(y) * d; p.z = z + Math.cos(y) * d; p.y = (P.y || 60) + h; p.vy = 0; p.yaw = Math.atan2(x - p.x, z - p.z); p.pitch = -Math.atan2(h, d); W.update(1 / 60); }
  return c ? 'phys ' + G.Hull.near(c, p) + ' v ' + c.v.toFixed(1) : 'no ship'; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; G.Wx.mode = 1; G.Wx.dirty = true; return 1 })()`;   // fair weather
const hour = h => `(()=>{ G.Walk.dayT = (${h} - 7) / 14 * 1080; return 1 })()`;
// the saucer: called over the street at night, the world runs until it pulls hard between two stops, then it holds still for the picture
const UFO = `(()=>{ const W=G.Walk,p=W.p,U=G.Ufo; W.dayT=1080+.05/10*360; W._night=true; U.hold=0; for(const q of [...U.live.values()]) U.sleep(q); const s=G._u=U.call(p.x+40, p.z+10); if(!s) return 'no saucer';
  let best=0; for(let i=0;i<60*150;i++){ W.update(1/60); const a=Math.hypot(s.ax||0,s.az||0); if(!s.ab&&!s.new&&a>40&&s.y-s.gy>20){ best=a; break; } } U.hold=1;
  const t=G.Hover.tilt(s); p.fly=true; const a=Math.atan2(s.vx,s.vz)+Math.PI/2; p.x=s.x-Math.sin(a)*55; p.z=s.z-Math.cos(a)*55; p.y=s.y-6; p.vy=0; p.yaw=a; p.pitch=.05;
  return 'pull '+best.toFixed(0)+' tilt '+(Math.hypot(t[0],t[1])*57.3).toFixed(1)+' deg' })()`.replace(/\n/g, ' ');
export default { scenes: [
  { id: 'sea', start: [...game({ ...TOWN, site: ['town'] }, 11, true), LIB, Q, 'wait:8000'], shots: [
    { name: 'ship-basin', note: 2, title: 'Off Havdal the ship of the line turns round in the turning basin, clear of the shore, before it sails for Jodhsar', steps: ['legAt("Havdal", "turn", .5, false)', 'ride("Havdal", 260, 170, 2.4, 4)', LOAD, 'wait:15000'] },
    { name: 'ship-astern', note: 2, title: 'At Jodhsar it comes onto the berth stern first, bow out, under its helm through the same hull physics', steps: ['legAt("Jodhsar", "run", .75, true)', 'ride("Jodhsar", 220, 110, 3.6, 4)', LOAD, 'wait:15000'] },
  ] },
  { id: 'ferry', start: game({ site: ['island'], biome: 'meadow', ferry: 1 }, 3), shots: [
    { name: 'ferry-helm', note: 1, title: 'The island ferry under way: its helm keeps the timetable as a plan and sails the hull to it', steps: [hour(9.85), ...view(`G=>{const F=G.Walk.w.T.fer; return [(F.xi+F.xm)/2, -150, 130, 0, -.6]}`, 0, 25000)] },
  ] },
  { id: 'ufo', start: [...game({ type: 'cottage', floors: 2, site: ['town'], biome: 'meadow', town: 2 }, 20261129, true), '(()=>{ G.Quality.lock = 6; G.Fp.on = false; G.Wx.setMode(1); return 1 })()', 'wait:4000'], shots: [
    { name: 'ufo-thrust', note: 3, title: 'A flying saucer between two stops: it pulls with its thrust and the disc tilts towards it', steps: [UFO, 'wait:35000'] },
  ] },
] };
