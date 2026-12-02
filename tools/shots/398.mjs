// build 398: continents, oceans, climate belts and islands of 14 kinds (31_terrgeo.js, worlds since GENV.gw MACRO_GW); towns at river mouths,
// bays, confluences and on islands (34_settle.js); the big map out to 210 km (73_minimap_big.js)
// Two shots per browser: a release runner froze after four far camera jumps in one scene (build 383)
import { game, TOWN, LOAD } from './lib.mjs';
const SEED = 7;
// camAt: the camera flies to (x, z, y) and looks at (tx, tz, ty)
// isl(kind): the nearest island of that kind, seen from over the sea at an angle; stown(geo): the nearest town of that kind of place, from over its water
const CAM = `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0;
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; };
window.isl = kind => { const T = G.Walk.w.T, hx = T.lx / 2, hz = T.lz / 2; let I = null;
  for (const B of [40000, 100000, 250000]) { const L = T.isles(hx - B, hz - B, hx + B, hz + B).filter(i => i.kind === kind && (!i.sub || i.sub.length > 5)).sort((a, b) => Math.hypot(a.x - hx, a.z - hz) - Math.hypot(b.x - hx, b.z - hz)); if (L.length) { I = L[0]; break; } }
  if (!I) return 'no ' + kind; const r = I.r, D = r * 1.35 + 120, a = 2.3, x = I.x + Math.cos(a) * D, z = I.z + Math.sin(a) * D, top = Math.min(130, I.H);
  camAt(x, z, 60 + top * .7 + r * .42, I.x, I.z, 60 + top * .25); return kind + ' island at ' + [I.x, I.z] + ', r ' + r; };
window.stown = geo => { const T = G.Walk.w.T, S = G.Settle, hx = T.lx / 2, hz = T.lz / 2; let best = null;
  const L = geo === 'island' ? T.isles(hx - 60000, hz - 60000, hx + 60000, hz + 60000).map(I => S.cell(T, Math.floor(I.x / 1600), Math.floor(I.z / 1600)).s).filter(s => s && s.geo === 'island') : [];
  if (!L.length) { let cx = 0, cz = 0; for (let r = 4000; r < 200000 && !cx; r += 2000) for (let a = 0; a < 48; a++) { const x = hx + Math.cos(a / 48 * 6.2832) * r, z = hz + Math.sin(a / 48 * 6.2832) * r; if (T.macro(x, z) < 0) { cx = x; cz = z; break; } }
    const gx0 = Math.floor(cx / 1600), gz0 = Math.floor(cz / 1600); for (let gz = gz0 - 9; gz <= gz0 + 9; gz++) for (let gx = gx0 - 9; gx <= gx0 + 9; gx++) { const s = S.cell(T, gx, gz).s; if (s && s.geo === geo) L.push(s); } }
  for (const s of L) if (!best || Math.hypot(s.x - hx, s.z - hz) < Math.hypot(best.x - hx, best.z - hz)) best = s;
  if (!best) return 'no ' + geo; const s = best, R = s.R; let sx = 0, sz = 0;
  for (let i = 0; i < 24; i++) { const a = i * 6.2832 / 24, d = R + 400; if (T.seaE(s.x + Math.cos(a) * d, s.z + Math.sin(a) * d) < 0) { sx += Math.cos(a); sz += Math.sin(a); } }
  const l = Math.hypot(sx, sz) || 1, D = R * 1.6 + 200, x = s.x + sx / l * D, z = s.z + sz / l * D;
  camAt(x, z, s.y + R * .9 + 60, s.x, s.z, s.y); return geo + ' town ' + s.name + ' at ' + [s.x, s.z, s.y] + ', R ' + R; }; 1`.replace(/\n/g, ' ');
const START = [...game({ ...TOWN }, SEED), CAM, 'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); G.Quality.err=()=>2.2; G.Walk.w.lodC=260; 1', LOAD, 'wait:6000'];
const go = js => [js, LOAD, 'wait:20000', LOAD, 'wait:6000'];
// the big map without waiting for frames (a software renderer draws one in seconds)
const ff = `(()=>{ const B=G.BigMap,w=G.Walk.w,p=G.Walk.p,t=performance.now(); for(let i=0;i<1500&&performance.now()-t<90000;i++){ B.tk=0; B.tick(w,p); } return 1 })()`;
const zoom = z => [`G.BigMap.follow=true; G.BigMap.zoom(${z}, null, null, true); 1`, 'wait:500', ff, 'wait:1500', ff, 'wait:1500'];
export default {
  scenes: [
    { id: 'map', start: [...game({ ...TOWN }, SEED), "G.Walk.act('mm'); 1", 'wait:3000'], shots: [
      { name: 'map-continents', note: 1, title: 'The big map 210 km across: continents, oceans and the islands scattered over them', steps: zoom(4096) },
      { name: 'map-coast', note: 1, title: 'Closer: the coast cut into bays and headlands, the light shelf and the dark ocean, the islands off the coast', steps: zoom(1024) },
    ] },
    { id: 'isles1', start: START, shots: [
      { name: 'isle-volcano', note: 2, title: '🌋 A volcanic island: a cone with its crater, basalt flanks and black beaches', steps: go(`isl('volcano')`) },
      { name: 'isle-atoll', note: 2, title: '🪸 An atoll: a ring of sand and palms round a shallow lagoon, with passes in the reef', steps: go(`isl('atoll')`) },
    ] },
    { id: 'isles2', start: START, shots: [
      { name: 'isle-fjord', note: 2, title: '🏔️ A fjord island: narrow deep inlets between sheer walls', steps: go(`isl('fjord')`) },
      { name: 'isle-archipelago', note: 2, title: '🏝️ An archipelago of islets', steps: go(`isl('archipelago')`) },
    ] },
    { id: 'isles3', start: START, shots: [
      { name: 'isle-polar', note: 2, title: '🧊 A polar island in pack ice', steps: go(`isl('polar')`) },
      { name: 'isle-mesa', note: 2, title: '⛰️ A table mountain of red rock on its skirt of savanna', steps: go(`isl('mesa')`) },
    ] },
    { id: 'isles4', start: START, shots: [
      { name: 'isle-mangrove', note: 2, title: '🌿 A mangrove island with channels through it', steps: go(`isl('mangrove')`) },
      { name: 'isle-tropic', note: 2, title: '🌴 A tropical island with wide beaches', steps: go(`isl('tropic')`) },
    ] },
    { id: 'isles5', start: START, shots: [
      { name: 'isle-sakura', note: 2, title: '🌸 A sakura island', steps: go(`isl('sakura')`) },
      { name: 'isle-mushroom', note: 2, title: '🍄 A mushroom island', steps: go(`isl('mushroom')`) },
    ] },
    { id: 'isles6', start: START, shots: [
      { name: 'town-mouth', note: 5, title: 'A town at a river mouth', steps: go(`stown('mouth')`) },
      { name: 'town-bay', note: 5, title: 'A town at the head of a bay', steps: go(`stown('bay')`) },
    ] },
    { id: 'isles7', start: START, shots: [
      { name: 'town-island', note: 5, title: 'A town on an island', steps: go(`stown('island')`) },
    ] },
  ],
};
