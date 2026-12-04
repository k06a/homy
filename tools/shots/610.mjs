// Build 610: windmills by the villages and wind farms (src/game/35_mill.js, 77_mill.js, MILL_GW)
import { game, TOWN, LOAD, view } from './lib.mjs';
// the sites of the land around the home, the nearest first (the generator of the page itself: a picture is no frame)
const R = 7000, scan = `(()=>{ const w = G.Walk.w, T = w.T, p = G.Walk.p; G.Fp.on = false; window.SITES = T.mills(p.x - ${R}, p.z - ${R}, p.x + ${R}, p.z + ${R}, []).map(r => ({ r, d: Math.hypot(r.x - p.x, r.z - p.z) })).sort((a, b) => a.d - b.d); return window.SITES.map(s => s.r.kind + ':' + s.r.ms.length + '@' + (s.d | 0)).join(' '); })()`;
// the camera dist cells from the middle machine of the nearest site of a kind, da round from where the wind comes, up cells over its floor
const at = (kind, dist, up, da, look = .62) => `G => { const p = G.Walk.p, s = window.SITES.filter(s => s.r.kind === '${kind}')[0]; if (!s) throw new Error('no ${kind} within ${R} cells'); const r = s.r, m = r.ms[r.ms.length >> 1], K = G.MILL_KIND[r.kind], a = G.Mill.into(G.Wx.clock()) + ${da}; window.MILL = m;
  const x = m.x + .5 + Math.sin(a) * ${dist}, z = m.z + .5 + Math.cos(a) * ${dist}, y = Math.max(m.y + ${up}, G.Walk.w.T.at(x, z) + 9); G.Walk.dayT = 400; return [x, z, y, Math.atan2(m.x - x, m.z - z), -Math.atan2(y - m.y - K.hub * ${look}, ${dist})]; }`.replace(/\n/g, ' ');
const shot = (name, note, title, kind, dist, up, da, look, more = []) => ({ name, note, title, steps: [...view(at(kind, dist, up, da, look), 3, 12000), LOAD, 'wait:9000', LOAD, 'wait:5000', ...more] });
const tap = kind => `(()=>{ const c = G.Town.cars.find(c => c.mill && c.mill.r.kind === '${kind}'); if (c) G.Mill.tap(c); return c ? 'run ' + c.run + ' rpm ' + G.Mill.rpm(c.mill.K, c.rot.v).toFixed(1) : 'no machine'; })()`;
export default { scenes: [
  { id: 'mills', start: [...game({ ...TOWN, town: 1 }, 2026, true), scan], shots: [
    shot('mill-dutch', 1, 'A Dutch windmill on the rise by its village: brick to the stage, boards above, the cap and four sails turning in the wind', 'dutch', 150, 44, .6),
    shot('mill-dutch-stage', 1, 'The same mill from its yard: the sails pass over the rail of the stage', 'dutch', 74, 12, -.5),
    shot('mill-tower', 1, 'A tower mill with its white cap', 'tower', 118, 30, .6),
    shot('mill-medit', 1, 'A white Mediterranean windmill under its cone of thatch', 'medit', 104, 24, .5),
    shot('mill-post', 1, 'A wooden post mill: the whole buck turns on its post into the wind', 'post', 86, 20, .6),
    shot('mill-pump', 1, 'A wind pump of the ranch lands with its water tank', 'pump', 62, 22, .7),
    shot('mill-tap', 3, 'Tap a mill to learn its turns a minute and the wind there', 'dutch', 120, 30, .3, .62, [tap('dutch'), 'wait:500']),
  ] },
  { id: 'farm', start: [...game({ ...TOWN, town: 1 }, 2026, true), scan], shots: [
    shot('farm-row', 2, 'A wind farm: a row of turbines across the prevailing wind, rotors of 52 m on towers of 65 m', 'turbine', 620, 190, .45, .5),
    shot('farm-foot', 2, 'At the foot of a turbine: the blades pass far over the trees', 'turbine', 210, 12, .9, .7),
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };
