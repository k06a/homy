// v205: the weather — clouds that travel over the world, rain under them, thunderstorms with lightning, the 🌦️ row of the ☰ menu
import { game, TOWN, view, LOAD } from './lib.mjs';
const at = (dx, dz, dy, yaw, pitch) => `(G) => { const s = G.Walk.w.meta.spawn; return [s.x + ${dx}, s.z + ${dz}, s.y + ${dy}, ${yaw}, ${pitch}]; }`;
const mode = m => `G.Wx.hold = 0; G.Wx.bolts.length = 0; G.Wx.setMode(${m}); 1`;
// a bolt d cells ahead of the camera that stays lit for the picture
const bolt = d => `(() => { const W = G.Walk, p = W.p, X = G.Wx; X.hold = 1; X.bolts.length = 0; X.strike({ t: 0, x: p.x + Math.sin(p.yaw) * ${d}, z: p.z + Math.cos(p.yaw) * ${d}, sd: 5 }, p, W.w); return 1; })()`;
// the weather of the world itself: wind the clock on to the first hour a thunderstorm stands 1.5 to 2.6 km/5 away while the sky over the house is clear, and look at it
const far = `(() => { const W = G.Walk, p = W.p, X = G.Wx, L = G.Life, s = W.w.meta.spawn; X.hold = 0; X.bolts.length = 0; X.setMode(0); p.fly = true; p.x = s.x; p.z = s.z; p.y = s.y + 150;
  for (let i = 0; i < 4000; i++) { L.T += .05; X.tick(.016, p, W.w, false); if (X.at(p.x, p.z, 0) > .2) continue;
    let b = null; for (let a = 0; a < 6.28; a += .1) for (let d = 1500; d < 2600; d += 150) { const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (X.at(x, z, 2) > .9 && [350, 600, 850, 1100].every(e => X.at(p.x + Math.sin(a) * e, p.z + Math.cos(a) * e, 0) < .2) && (!b || d < b[1])) b = [a, d]; }
    if (b) { p.yaw = b[0]; p.pitch = .12; X.hold = 1; X.strike({ t: 0, x: p.x + Math.sin(b[0]) * (b[1] + 200), z: p.z + Math.cos(b[0]) * (b[1] + 200), sd: 9 }, p, W.w); return 'storm ' + Math.round(b[1] / 5) + ' m away'; } }
  return 'no storm found'; })()`;
// step the world n frames with the camera held, until the condition holds
const run = (n, until = '0') => `(() => { const W = G.Walk, L = G.Life, p = W.p, x = p.x, y = p.y, z = p.z; let i = 0; for (; i < ${n}; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; if (${until}) break; } return i; })()`;
const out = `G.Town.ppl.filter(c => c.fam && !L.inHouse(c.fam, c.x, c.z) && !L.asleep(c))`;
// the neighbours: stand over the street by the first family, wait until two of them are outdoors, then let it rain and open the card of one who runs
const folk = [`(() => { const L = G.Life, W = G.Walk, p = W.p; G.Wx.hold = 0; G.Wx.bolts.length = 0; G.Wx.setMode(1); W.night = false; for (let i = 0; i < 300; i++) W.update(1 / 30); const f = [...L.fams.values()][0]; if (!f) return 0; p.fly = true; p.x = f.door.x + 18; p.z = 6; p.y = W.w.meta.spawn.y + 16; p.yaw = Math.atan2(-18, 20); p.pitch = -.5; return 1; })()`, 'wait:8000',
  run(12000, out + '.length >= 2'), 'G.Wx.setMode(3); 1', run(75, out + '.some(c => c.wxF)'), `(() => { const L = G.Life, O = ${out}, a = O.find(c => c.wxF) || O[0]; if (!a) return 0; G.Who.open(null, a); return 1; })()`, run(20), 'wait:6000'];
const menu = "(() => { const W = G.Walk; W.mtab = 'w'; W.helpOn = false; W.menu(1); })(); 1";
const shut = "(() => { const W = G.Walk; if (!document.querySelector('#menu').classList.contains('hidden')) W.menu(); })(); 1";
export default {
  start: ['size:900,560', ...game({ ...TOWN, site: ['town'], nb: 'dense' }, 20261129), LOAD, 'wait:15000', LOAD, 'wait:8000'],
  shots: [
    { name: 'weather-storm', title: 'A thunderstorm overhead: a dark sky, a downpour and a bolt', steps: [mode(4), ...view(at(0, -20, 4, 3.14, .3), 2, 15000), bolt(420), 'wait:4000'] },
    { name: 'weather-indoors', title: 'Under a roof it is dry: the rain stays outside the windows', steps: [mode(3), `(() => { const W = G.Walk, p = W.p, b = W.w.meta.box; p.fly = true; p.x = (b.x0 + b.x1) / 2; p.z = (b.z0 + b.z1) / 2; p.y = (W.w.meta.ly || 0) + 13; p.yaw = 3.14; p.pitch = 0; for (let i = 0; i < 120; i++) W.update(1 / 60); return 1; })()`, 'wait:12000'] },
    { name: 'weather-rain', title: 'Rain in the street', steps: [mode(3), ...view(at(-30, -34, 4, 1.57, .05), 2, 12000)] },
    { name: 'weather-clouds', title: 'Fair-weather clouds are voxels too, and their shadows travel over the land', steps: [mode(2), ...view(at(0, -20, 260, 3.14, -.35), 2, 15000)] },
    { name: 'weather-far-storm', title: 'The weather of the world itself: a thunderstorm in the distance, rain hanging under its cloud', steps: [far, 'wait:15000'] },
    { name: 'weather-night', title: 'A storm at night', steps: [mode(4), ...view(at(0, -20, 4, 3.14, .3), 2, 3000), 'G.Walk.night = true; 1', 'wait:12000', bolt(380), 'wait:4000', ] },
    { name: 'weather-neighbours', title: 'Neighbours caught by the rain in the street run home and wait there', steps: folk },
    { name: 'weather-menu', title: 'The 🌦️ Weather row of the ☰ menu: as the world goes, or clear, clouds, rain, a thunderstorm', steps: ['G.Who.close && G.Who.close(); 1', mode(0), 'G.Walk.night = false; 1', menu, 'wait:6000'] },
  ],
};
