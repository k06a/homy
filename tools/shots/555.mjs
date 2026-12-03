// The ground of a settlement decides the junctions in its streets (worlds since GENV.gw 98, XN_PIN_GW): the south-west way into the city
// east of the home of seed 20261129, where the road and the ring road met 4 cells under the city and a wall stood at the edge of its paving
import { game, TOWN, view } from './lib.mjs';
const LIB = `window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`;
const day = `(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); return SETH(10.5) })()`;
// the camera d cells from [cx, cz] in the direction a, h cells over the ground there, looking at it
const AT = (cx, cz, d, h, a) => `G => { const y = G.Walk.w.T.at(${cx}, ${cz}) + ${h}, x = ${cx} + Math.sin(${a}) * ${d}, z = ${cz} - Math.cos(${a}) * ${d}; return [x, z, y, Math.atan2(${cx} - x, ${cz} - z), -Math.atan2(${h}, ${d})]; }`;
// A way keeps right on a road however it was found (src/game/73_navi.js Navi.onRoad). World 20261140, the home in a town: the way of the
// navigator from the home to a point on open land 3000 cells east. Its last stretch leaves the road that runs on from the home street;
// before, that stretch ran on along the road for 76 cells on the oncoming side before it left. The big map shows the way where it leaves.
const WAY = `(()=>{ const { Navi, BigMap: B, Walk } = G, w = Walk.w, p = Walk.p; Navi.car = () => true; window._b = [p.x + 3000, p.z]; if (!B.on) B.open(); Navi.add(w, window._b[0], window._b[1]); return 1 })()`;
const FOUND = `until:(()=>{ const { Navi, Walk } = G; Navi.tick(Walk.w, Walk.p); return !!Navi.rt && Navi.rt.pts.length > 2 && !Navi.job })()`;
// the map over the place where the way leaves the road (the last point of the way that the land names a road of the network under)
const MAP = span => `(()=>{ const B = G.BigMap, R = G.Navi.rt, T = G.Walk.w.T; let q = R.pts[0]; for (const p of R.pts) { T.at(p[0], p[1]); if (T.rd && T.rd !== 5 && T.rdr) q = p; } B.follow = false; B.cx = q[0]; B.cz = q[1]; const z = ${span} * B.k / Math.max(1, B.vw); B.zt = z; B.setZ(z); B.moved = true;
  return 'the way ' + Math.round(R.len) + ' cells, leaves the road at ' + Math.round(q[0]) + ',' + Math.round(q[1]) })()`.replace(/\n/g, ' ');
export default { scenes: [
  { id: 'gate', start: [...game({ ...TOWN, site: ['town', 'mount'] }, 20261129), LIB, day, 'wait:3000'], shots: [{ name: 'city-gate-level', title: 'The way into a city from the south-west: the road, the ring road and the streets of the city lie at one level', note: 0, steps: [...view(AT(3420, 1432, 110, 60, -2.2), 0, 30000, true)] }] },
  { id: 'way', start: [...game(TOWN, 20261140), '(()=>{ G.Walk.night = false; G.Walk.dayT = 400; return 1 })()', 'wait:3000'], shots: [{ name: 'way-leaves-road', note: 2, title: 'The way of a car to a place on open land, where it leaves the road: it keeps to the right-hand lane up to the point it turns off', steps: [WAY, 'wait:4000', FOUND, MAP(500), 'wait:25000'] }] },
] };
