// Build 614: what a city brings with it keeps off the home street (34_settle.js RING_OFF_GW). The world the reach critic found it in:
// the city Bellecourt beside the home street, whose ring road ran along the street and buried it (tools/ringhome.test.mjs).
// And the road from the street comes to a city on the level from before its ring (31_terrain.js mkLink): the city Chiang Nan, where
// the road climbed the skirt of the city under the deck of the ring and the slab stood across it.
import { game, view, LOAD } from './lib.mjs';
const P = { type: 'any', site: ['river', 'mount'], biome: 'any', town: 2, relief: [], way: 'any', nb: 'any' };
// from over the home street, looking along it past the place where the embankment of the ring lay on the carriageway
const street = `G => { const T = G.Walk.w.T, q = T.q; T.q = 0; const x = 720, z = 70, g = T.at(x, 0), y = g + 90, tx = 900, tz = -140; T.q = q; console.log('street level', g); G.Wx.mode = 1; G.Walk.dayT = 400; return [x, z, y, Math.atan2(tx - x, tz - z), Math.atan2(g - y, Math.hypot(tx - x, tz - z))]; }`;
// from over the road to town, looking along it at the ring of the city it now meets on the level
const ring = `G => { const k = G.Walk.w.T.link, s = k.s, x = k.x + 30, z = -190, y = s.y + 44, tx = k.x, tz = -330; console.log('settlement', s.name, s.x, s.z, 'level', s.y); G.Wx.mode = 1; G.Walk.dayT = 400; return [x, z, y, Math.atan2(tx - x, tz - z), Math.atan2(s.y - y, Math.hypot(tx - x, tz - z))]; }`;
export default { scenes: [
  { id: 'street', start: [...game(P, 880612074, true), '(()=>{ G.Fp.on = false; return 1 })()'], shots: [
    { name: 'home-street-and-ring', note: 1, title: 'The home street beside the city Bellecourt: the ring road of the city keeps off it, the street lies on its own level', steps: [...view(street, 1, 30000, true), LOAD, 'wait:10000'] },
  ] },
  { id: 'ring', start: [...game(P, 4242, true), '(()=>{ G.Fp.on = false; return 1 })()'], shots: [
    { name: 'road-to-the-ring', note: 2, title: 'Chiang Nan: the road from the home street comes to the ring of the city on its level', steps: [...view(ring, 1, 30000, true), LOAD, 'wait:10000'] },
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
