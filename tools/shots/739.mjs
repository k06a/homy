// v739: the villages of different countries (worlds since GENV.gw 143, src/game/36_vern.js). Three worlds hold every vernacular within an hour's
// walk of home; each picture stands over the nearest village of one, on the side its street comes from.
import { game, TOWN, LOAD } from './lib.mjs';
// VIL(id): the village of that vernacular nearest to home, among those with enough houses. EYE(d, h, a): the camera d cells from the middle of
// the houses in the direction a, h cells over the ground, looking at the middle
const LIB = `window.VIL = id => { const w = G.Walk.w, L = []; for (let gz = -5; gz <= 5; gz++) for (let gx = -5; gx <= 5; gx++) { const s = G.Settle.cell(w.T, gx, gz).s; if (s && !s.kind && s.ve === id) L.push(s); } L.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  let b = null, bn = 0; for (const s of L.slice(0, 3)) { const n = Math.min(12, G.Settle.plan(w, s).bld.filter(q => !q.out).length); if (n > bn) { bn = n; b = s; } } G.__s = b; return b.name + ' ' + b.vg.ty + ' ' + bn; };
window.EYE = (d, h, a) => { const p = G.Walk.p, s = G.__s, B = G.Settle.plan(G.Walk.w, s).bld.filter(q => !q.out), lm = B.find(q => q.lmk) || B[0], mx = (lm.x0 + lm.x1) / 2, mz = (lm.z0 + lm.z1) / 2;
  let cx = 0, cz = 0, n = 0; for (const q of B) { const x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2, k = Math.hypot(x - mx, z - mz) < 150 ? 1 : 0; cx += x * k; cz += z * k; n += k; } cx /= n; cz /= n;
  p.fly = true; p.x = cx + Math.sin(a) * d; p.z = cz - Math.cos(a) * d; p.y = s.y + h; p.yaw = Math.atan2(cx - p.x, cz - p.z); p.pitch = -Math.atan2(h - 12, d); const c = [p.x, p.y, p.z]; for (let i = 0; i < 20; i++) { G.Walk.update(1 / 30); [p.x, p.y, p.z] = c; p.vy = 0; } return 1; };
window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`.replace(/\n/g, ' ');
const day = `(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); SETH(10.5); return 1 })()`;
const look = (id, title, d = 150, h = 80, a = 2.5) => ({ name: 'village-' + id, title, note: id === 'izba' ? 2 : 1, steps: [`VIL('${id}')`, `EYE(${d}, ${h}, ${a})`, LOAD, 'wait:9000'] });
const scene = (id, seed, site, shots) => ({ id, start: [...game({ ...TOWN, site: [site] }, seed), LIB, day, 'wait:2000'], shots });
export default { scenes: [
  scene('rus', 20261309, 'town', [
    look('izba', 'An Old Russian village: log houses with carved window heads and horses on the ridge, palisades, a wooden tent church', 130, 62),
    look('blanco', 'A white village of the south: tiled roofs, pots of flowers on the walls'),
    look('chalet', 'A mountain village: log chalets on stone, balconies, shallow roofs'),
    look('aegean', 'An island village of white cubes with a blue dome'),
  ]),
  scene('west', 20261309, 'town', [
    look('thatch', 'An English village of honey stone under thatch round a green'),
    look('pueblo', 'A pueblo: earthen houses in steps, beams in the walls, round ovens'),
    look('bhunga', 'Round painted houses under conical thatch behind mud walls'),
    look('cabin', 'A settlement of log cabins in the woods'),
  ]),
  scene('steppe', 20261310, 'river', [
    look('ger', 'A camp of white gers on the steppe with a meeting tent', 120, 55),
    look('hive', 'Beehive houses of mud brick', 120, 55),
    look('trullo', 'Dry stone houses under grey cones', 120, 55),
  ]),
  scene('north', 20261307, 'river', [
    look('norse', 'A norse farmstead: halls with bowed ridges and dragon heads, a stave church'),
    look('torf', 'Turf houses: rows of board gables under grass roofs'),
    look('falu', 'Red board houses with white corners round a maypole'),
    look('black', 'Blackhouses of dry stone under thatch', 120, 55),
    look('hata', 'Whitewashed houses under thatch, wattle fences, sunflowers'),
  ]),
  scene('plain', 20261307, 'river', [
    look('halle', 'Hall houses of red brick and timber, crossed horse heads on the gables'),
    look('polder', 'Brick farms under pyramid roofs, a windmill, tulips'),
    look('norman', 'Half-timbered thatched farms with a church'),
    look('borgo', 'A stone hill village with a bell tower'),
    look('prairie', 'Farmsteads of the plains: white boards, red barns, silos, wind pumps', 170, 90),
  ]),
  scene('east', 20261307, 'river', [
    look('gassho', 'Steep hands-in-prayer thatch over dark timber'),
    look('choga', 'Low thatched houses behind stone walls'),
    look('tulou', 'Earth houses round a ring fortress'),
    look('rumah', 'Houses on posts under saddle roofs like horns', 130, 60),
  ]),
  scene('south', 20261307, 'river', [
    look('fale', 'Oval thatched houses open to the wind', 120, 55),
    look('rondo', 'Round houses under cones behind thorn fences, a cattle kraal', 120, 55),
    look('ksar', 'A mud castle village with corner towers and a mud mosque'),
    look('bohio', 'Painted board houses under palm thatch, white pickets'),
  ]),
] };
