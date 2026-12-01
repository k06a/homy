// v281: roads and footpaths keep their corridors through towns and villages (GENV.gw 16): no lot on a road (Roads.keep), a footpath
// runs on into a village as a path to its nearest street (Roads.feetInto), a footpath goes round the settlements it does not go to
import { game, TOWN, LOAD } from './lib.mjs';
// place(name): the settlement of that name around home · entry(name, foot, D, H, inn): the camera D cells outside where a footpath (foot)
// or the biggest road comes into it, H cells up, looking inn cells into the town · above(name, H): high above the middle, looking down
const CAM = `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0;
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; };
window.place = name => { const T = G.Walk.w.T; for (let gz = -3; gz <= 3; gz++) for (let gx = -3; gx <= 3; gx++) { const s = G.Settle.cell(T, gx, gz).s; if (s && s.name === name) return s; } return null; };
window.entry = (name, foot, D, H, inn) => { const T = G.Walk.w.T, s = place(name); if (!s) return 'no ' + name;
  const L = foot ? G.Roads.feetInto(T, s) : G.Roads.into(T, s).slice().sort((a, b) => b.cls - a.cls); if (!L.length) return 'no way into ' + name; const e = L[0];
  const d = Math.hypot(e.x - s.x, e.z - s.z) || 1, ux = (e.x - s.x) / d, uz = (e.z - s.z) / d, cx = e.x + ux * D + uz * D * .35, cz = e.z + uz * D - ux * D * .35;
  camAt(cx, cz, Math.max(s.y, T.at(cx, cz)) + H, e.x - ux * inn, e.z - uz * inn, s.y); return name + ' at ' + Math.round(e.x) + ',' + Math.round(e.z); };
window.above = (name, H) => { const s = place(name); if (!s) return 'no ' + name; camAt(s.x, s.z + H * .35, s.y + H, s.x, s.z, s.y); return name; }; 1`.replace(/\n/g, ' ');
const START = (P, seed) => [...game(P, seed), CAM, 'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); G.Quality.err=()=>2.2; G.Walk.w.lodC=260; 1', LOAD, 'wait:6000'];
const go = js => [js, LOAD, 'wait:20000', LOAD, 'wait:6000'];
export default {
  scenes: [
    { id: 'corridors', start: START(TOWN, 20261139), shots: [
      { name: 'path-into-village', title: 'A footpath reaches the village and runs on as a path between the houses to its street; no house stands on it', steps: go(`entry('Akurnes', 1, 60, 40, 50)`) },
      { name: 'village-from-above', title: 'The village from above: the footpaths and tracks come in through gaps the houses leave for them', steps: go(`above('Akurnes', 260)`) },
      { name: 'road-into-city', title: 'A motorway comes into the city: the houses at its edge stand back from the road instead of on it', steps: go(`entry('Neufeld', 0, 170, 95, 80)`) },
    ] },
  ],
};
