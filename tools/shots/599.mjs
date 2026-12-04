// Build 580: a footpath lies on the ground as it is made (35_span.js FP_MADE_GW). The world the towns critic found it in: the gate of
// the town Ocean Park, where the road comes in over a strait and a footpath ends beside it (tools/footmade.test.mjs).
// And a settlement knows the road of its airport (35_roads.js AIR_GATE_GW): the city Porto Sole of the world the reach critic found it
// in, where the road of the airport leaves the ring road and a street of the city now comes to meet it (tools/airgate.test.mjs).
import { game, view, LOAD } from './lib.mjs';
const P = { type: 'any', site: ['forest'], biome: 'any', town: 2, relief: [], way: 'any', nb: 'any' };
// from over the street of the town (no tree stands on one), looking along it at the end of the road and the street it hands over to
const gate = `G => { const s = G.Settle.over(G.Walk.w.T, 1900, 5200, 2700, 5900, []).sort((a, b) => b.R - a.R)[0], x = 2622, z = 5478, y = s.y + 30, tx = 2694, tz = 5449; console.log('settlement', s.name, s.x, s.z, 'level', s.y); G.Wx.mode = 1; G.Walk.dayT = 400; return [x, z, y, Math.atan2(tx - x, tz - z), Math.atan2(s.y - y - 8, Math.hypot(tx - x, tz - z))]; }`;
const PA = { type: 'any', site: ['town', 'river'], biome: 'any', town: 2, relief: [], way: 'any', nb: 'any' };
// from over the new street, looking along it at the roundabout where the road of the airport leaves the ring road of the city
const air = `G => { const s = G.Settle.over(G.Walk.w.T, 3800, 800, 4000, 1000, []).sort((a, b) => b.R - a.R)[0], x = 4400, z = 946, y = s.y + 60, tx = 4500, tz = 934; console.log('settlement', s.name, s.x, s.z, 'level', s.y); G.Wx.mode = 1; G.Walk.dayT = 400; return [x, z, y, Math.atan2(tx - x, tz - z), Math.atan2(s.y - y - 4, Math.hypot(tx - x, tz - z))]; }`;
// And a road that ends at a settlement is brought in by a street that reaches it (34_vill.js GATE_IN_GW): the village Granvik, one
// estate behind its wall, whose roads from the east and the south ended at the wall and now go round it to the gate (tools/gatenet.test.mjs)
const PG = { type: 'any', site: ['town', 'mount'], biome: 'any', town: 2, relief: [], way: 'any', nb: 'any' };
// from over the road that comes from the south-east, looking along the lane that runs round the wall to the gate
const wall = `G => { const s = G.Settle.over(G.Walk.w.T, -5300, 800, -5100, 1100, []).sort((a, b) => b.R - a.R)[0], x = -5050, z = 1120, y = s.y + 62, tx = -5260, tz = 1000; console.log('settlement', s.name, s.x, s.z, 'level', s.y); G.Wx.mode = 1; G.Walk.dayT = 400; return [x, z, y, Math.atan2(tx - x, tz - z), Math.atan2(s.y - y, Math.hypot(tx - x, tz - z))]; }`;
export default { scenes: [
  { id: 'gate', start: [...game(P, 1034294781, true), '(()=>{ G.Fp.on = false; return 1 })()'], shots: [
    { name: 'gate', note: 1, title: 'The way into Ocean Park: the road over the strait, the street of the town and the footpath beside them stand on the ground the town made', steps: [...view(gate, 1, 30000, true), LOAD, 'wait:10000'] },
  ] },
  { id: 'airport', start: [...game(PA, 567378838, true), '(()=>{ G.Fp.on = false; return 1 })()'], shots: [
    { name: 'airport-street', note: 3, title: 'Porto Sole: a street of the city runs to the roundabout where the road of the airport leaves the ring road', steps: [...view(air, 1, 30000, true), LOAD, 'wait:10000'] },
  ] },
  { id: 'wall', start: [...game(PG, 2760248808, true), '(()=>{ G.Fp.on = false; return 1 })()'], shots: [
    { name: 'round-the-wall', note: 4, title: 'Granvik: the roads from the east and the south go round the wall of the estate to its gate', steps: [...view(wall, 1, 30000, true), LOAD, 'wait:10000'] },
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
