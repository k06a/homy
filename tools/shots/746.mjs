// Build 746: the police helicopter keeps whom it took on board (tools/law.test.mjs part c). The SWAT team catches the player by the gate,
// the helicopter lifts them up the rope and sets off to the station; the picture is taken from the player's eyes 11 s after the arrest.
import { game, TOWN } from './lib.mjs';
const TAKE = `(()=>{ const W = G.Walk, L = G.Law, p = W.p; W.night = false; W.dayT = 400; L.reset(W.w); W.keys = {}; const [gx, gz] = L.gate(), run = s => { for (let i = 0; i < s * 30; i++) W.update(1 / 30); };
  p.fly = false; p.x = gx + 6; p.z = gz; p.y = G.Ground.road(p.x, p.z) + 1; run(1); L.wanted(); L.sta = L.station(p.x, p.z); L.next = 1e9;
  const H = L.copter('orbit'); L.H = H; H.x = p.x + 40; H.z = p.z; H.y = G.Ground.road(p.x, p.z) + 115; H.a = 0; L.swat(H, 0); const o = H.sw.pop(); o.x = p.x + 1; o.z = p.z; o.y = G.Ground.road(o.x, o.z); L.cops.push(o); L.arrest(o); run(11);
  p.pitch = -.55; console.log('engine on board', !!W.ride, 'height', Math.round(p.y - G.Ground.road(p.x, p.z))); return 1 })()`.replace(/\n\s*/g, ' ');
export default {
  start: game({ ...TOWN, site: ['town'] }, 20261129),
  shots: [{ name: 'taken-by-the-helicopter', note: 1, title: '🚁 The police helicopter takes whom it caught to the station', steps: [TAKE, 'wait:15000'] }],
};
