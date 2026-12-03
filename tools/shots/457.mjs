// build 457: ships, ferries and saucers on their one physics (src/game/77_hull.js, src/game/78_hover.js): a sea-line ship turning in the
// basin off its port (seed 8: the nearest port of a line, found when the pictures are taken, since the worlds move on with the generator) and coming astern onto the other berth, the island ferry under way (seed 3), a saucer tilted by its
// thrust between two stops. A ship is put on the wanted leg by moving the clock of the ships (Ships.clock), then the camera rides beside it
// while the helm sails it through Hull.phys.
import { game, TOWN, LOAD, view } from './lib.mjs';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.run = secs => { const W = G.Walk; for (let i = 0; i < 60 * secs; i++) W.update(1 / 60); return 1; };
window.goLine = () => { const W = G.Walk, T = W.w.T, p = W.p, hx = Math.floor(p.x / 1600), hz = Math.floor(p.z / 1600); const L = G.Port.around(T, hx, hz, 10).filter(P => G.Port.line(T, P)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); if (!L.length) return 'no line';
  const P = window.GP = L[0]; p.fly = true; p.x = P.x; p.z = P.z; p.y = 200; p.vy = 0; return P.name; };
/* the voyages of a port are facts a worker works out (Ships.spec): they come between the frames, so the wait for them is a step of its own, never a loop inside one */
window.lineUp = () => { const W = G.Walk, p = W.p; for (let k = 0; k < 30; k++) { W.update(1 / 60); p.x = GP.x; p.z = GP.z; p.y = 200; p.vy = 0; } return G.Ships.list.some(v => v.kind === 'line' && v.ends.some(b => b.P && b.P.key === GP.key)); };
window.legAt = (end, k, frac, back) => { const S = G.Ships, V = S.list.find(v => v.kind === 'line' && v.ends.some(b => b.P && b.P.key === GP.key)); if (!V) return 'no line'; const st = []; let t = 0; for (const g of V.legs) { st.push(t); t += g.T; }
  const D = V.legs.map((g, j) => j).filter(j => V.legs[j].k === 'dock'), j = D[end % D.length]; let i = j;
  for (let n = 0; n < 6; n++) { i = back ? (i - 1 + V.legs.length) % V.legs.length : (i + 1) % V.legs.length; if (V.legs[i].k === k) break; }
  const want = st[i] + V.legs[i].T * frac, off = ((want - G.Wx.clock() - V.ph) % V.T + V.T) % V.T; S.clock = () => G.Wx.clock() + off; window.LV = V; window.LB = V.legs[j].b; return k + ' ' + Math.round(V.legs[i].T) + ' s'; };
window.baked = () => { if (!window.LV) return true; run(.1); return !!G.Ships.it(LV.q.id, LV.q.n); };   /* the model of the ship bakes in a worker: wait between the steps */
window.afloat = () => { if (!window.LV) return true; const p = G.Walk.p; p.fly = true; p.x = LB.x; p.z = LB.z; p.y = 200; p.vy = 0; run(.1); return G.Town.cars.some(q => q.kind === 'ship' && q.G === LV); };   /* and the ship itself is made a moment after its model */
window.ride = (d, h, a, secs) => { if (!window.LV) return 'no line'; const W = G.Walk, p = W.p, B = LB; if (W.tp) W.act('tp'); p.fly = true; W.night = false; let c = G.Town.cars.find(q => q.kind === 'ship' && q.G === LV) || null;
  if (c) G.Ships.step(c, 0);   /* the clock was moved: the ship is seated on its plan (a step of no time), then its helm sails it from there */
  for (let i = 0; i < 60 * (secs + 3); i++) { c = c || G.Town.cars.find(q => q.kind === 'ship' && q.G === LV); const x = c ? c.x : B.x, z = c ? c.z : B.z, y = (c ? c.yaw : B.yaw) + a;
    p.x = x + Math.sin(y) * d; p.z = z + Math.cos(y) * d; p.y = 60 + h; p.vy = 0; p.yaw = Math.atan2(x - p.x, z - p.z); p.pitch = -Math.atan2(h, d); W.update(1 / 60); }
  return c ? 'phys ' + G.Hull.near(c, p) + ' v ' + c.v.toFixed(1) + ' r ' + c.r.toFixed(2) : 'no ship'; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Wx.mode = 1; G.Wx.dirty = true; return 1 })()`;   // fair weather, and no body of the player in a picture taken looking down from the air
const hour = h => `(()=>{ G.Walk.dayT = (${h} - 7) / 14 * 1080; return 1 })()`;
// the saucer: called over the street at night, the world runs until it pulls hard between two stops, then it holds still for the picture
const UFO = `(()=>{ const W=G.Walk,p=W.p,U=G.Ufo; W.dayT=1080+.05/10*360; W._night=true; for(let i=0;i<60*3;i++) W.update(1/60); U.hold=0; for(const q of [...U.live.values()]) U.sleep(q); const s=G._u=U.call(p.x+40, p.z+10); if(!s) return 'no saucer';
  let best=0; for(let i=0;i<60*150;i++){ W.update(1/60); const a=Math.hypot(s.ax||0,s.az||0); if(!s.ab&&!s.new&&a>40&&s.y-s.gy>20){ best=a; break; } } U.hold=1;
  const t=G.Hover.tilt(s); p.fly=true; const a=Math.atan2(s.vx,s.vz)+Math.PI/2; p.x=s.x-Math.sin(a)*55; p.z=s.z-Math.cos(a)*55; p.y=s.y-6; p.vy=0; p.yaw=a; p.pitch=.05;
  return 'pull '+best.toFixed(0)+' tilt '+(Math.hypot(t[0],t[1])*57.3).toFixed(1)+' deg' })()`.replace(/\n/g, ' ');
// A picture of a ship at a moment of its voyage: the land around the place is loaded first, with the game running (the far port is new
// land of a thousand columns, and its pieces come from the workers only between the frames: LOAD holds the page 8 s at a time, so right
// after a ride it got a dozen columns per try and never ended; with frames the same land is there in two minutes), then the clock is put
// back to the moment and the ship sails the last seconds under its helm before the picture is taken.
const land = ['until:(()=>{ run(.5); return G.Walk.w._idle })()', LOAD, 'wait:10000'];
const shipAt = (leg, ride) => [leg, 'until:baked()', 'until:afloat()', leg, ride, ...land, leg, ride, ...land, leg, ride, 'wait:1500'];
export default { scenes: [
  { id: 'sea', start: [...game({ ...TOWN, site: ['town'] }, 8, true), LIB, Q, 'wait:8000', 'goLine()', 'until:lineUp()'], shots: [
    { name: 'ship-basin', note: 2, title: 'Off its port the ship of the line turns round in the turning basin, clear of the shore, before it sails for the other port', steps: shipAt('legAt(0, "turn", -.2, false)', 'ride(220, 120, 2.4, 1)') },
    { name: 'ship-astern', note: 2, title: 'At the other end it comes onto the berth stern first, bow out, under its helm through the same hull physics', steps: shipAt('legAt(1, "run", .75, true)', 'ride(240, 110, 2.6, 1)') },
  ] },
  { id: 'ferry', start: game({ site: ['island'], biome: 'meadow', ferry: 1 }, 3), shots: [
    { name: 'ferry-helm', note: 1, title: 'The island ferry under way: its helm keeps the timetable as a plan and sails the hull to it', steps: [hour(9.85), ...view(`G=>{const F=G.Walk.w.T.fer; return [(F.xi+F.xm)/2, -150, 130, 0, -.6]}`, 0, 25000)] },
  ] },
  { id: 'ufo', start: [...game({ type: 'cottage', floors: 2, site: ['town'], biome: 'meadow', town: 2 }, 20261129, true), '(()=>{ G.Quality.lock = 6; G.Fp.on = false; G.Wx.setMode(1); return 1 })()', 'wait:4000'], shots: [
    { name: 'ufo-thrust', note: 3, title: 'A flying saucer between two stops: it pulls with its thrust and the disc tilts towards it', steps: [UFO, 'wait:35000'] },
  ] },
] };
