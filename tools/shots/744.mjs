// v744: the villages of different countries (worlds since GENV.gw 147, src/game/36_vern.js). Three worlds hold every
// vernacular within three kilometres of home; each picture shows the village of one where the most houses stand together.
import { game, TOWN, LOAD } from './lib.mjs';
// VIL(id, x, z): the village of that vernacular at x, z (found by a scan of the settlements round the home); the camera over its thickest
// cluster of houses, so that the land there is made. SPOT(): of the places round the cluster, the one
// that sees most of its houses past the trees with nothing close before the eye, the landmark counted one and a half times
const LIB = `window.VIL = (id, X, Z) => { const w = G.Walk.w; let s = null, best = null; for (let gz = -10; gz <= 10; gz++) for (let gx = -10; gx <= 10; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (q && q.x === X && q.z === Z) s = q; } if (!s || s.ve !== id) throw new Error('no village of ' + id + ' there');
  const B = G.Settle.plan(w, s).bld.filter(b => !b.out).map(b => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, r: Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2, k: b.lmk ? 1.5 : 1 }));
  for (const c of B) { const N = B.filter(o => Math.hypot(o.x - c.x, o.z - c.z) < 120), n = N.reduce((a, o) => a + o.k, 0); if (!best || n > best.n) best = { n, N, s }; }
  const N = best.N, m = N.length; best.x = N.reduce((a, o) => a + o.x, 0) / m; best.z = N.reduce((a, o) => a + o.z, 0) / m; window.__v = best; PUT(best.x, best.z, best.s.y + 90, 0, -1.2); return [best.s.name, best.s.vg.ty, best.n, Math.round(best.x), Math.round(best.z)].join(' '); };
window.PUT = (x, z, y, yaw, pitch) => { const p = G.Walk.p; p.fly = true; for (let i = 0; i < 20; i++) { [p.x, p.y, p.z] = [x, y, z]; p.vy = 0; G.Walk.update(1 / 30); } [p.x, p.y, p.z] = [x, y, z]; p.yaw = yaw; p.pitch = pitch; return 1; };
window.SPOT = () => { const v = window.__v, w = G.Walk.w, y0 = v.s.y; let b = null;
  for (const d of [60, 80, 105, 135]) for (const h of [22, 34, 48]) for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, x = v.x + Math.sin(a) * d, z = v.z - Math.cos(a) * d, y = y0 + h; let sc = 0;
    let shut = 0; for (let e = -6; e <= 6; e += 3) for (let f = -6; f <= 6; f += 3) if (w.get(Math.round(x + e), Math.round(y + f), Math.round(z + e)) || w.get(Math.round(x + e), Math.round(y + f), Math.round(z - e))) shut++; if (shut) continue;
    const yaw = Math.atan2(v.x - x, v.z - z);
    for (const o of v.N) { const D = Math.hypot(o.x - x, o.z - z); let t = Math.atan2(o.x - x, o.z - z) - yaw; t = Math.atan2(Math.sin(t), Math.cos(t)); if (Math.abs(t) > .72 || D < 30) continue;
      for (const [ty, off] of [[7, 0], [15, 0], [11, .7], [11, -.7]]) { const tx = o.x + Math.cos(yaw) * off * o.r, tz = o.z - Math.sin(yaw) * off * o.r, n = Math.ceil(D / 1.5); let see = 1; for (let j = 3; j < n; j++) { const k = j / n; if (D * (1 - k) < o.r + 3) break; if (w.get(Math.round(x + (tx - x) * k), Math.round(y + (y0 + ty - y) * k), Math.round(z + (tz - z) * k))) { see = 0; break; } } sc += see * o.k * Math.min(1, 70 / D) * (a > 1.6 && a < 4.7 ? 1.15 : 1); } }
    let near = 0; for (const t of [-.6, -.3, 0, .3, .6]) for (const q of [.1, .35]) for (let j = 4; j < 32; j += 1.5) if (w.get(Math.round(x + Math.sin(yaw + t) * j), Math.round(y - q * j), Math.round(z + Math.cos(yaw + t) * j))) { near++; break; } sc *= 1 - near / 12;
    if (!b || sc > b.sc) b = { sc, x, z, y, yaw, pitch: -Math.atan2(h - 10, d) }; }
  PUT(b.x, b.z, b.y, b.yaw, b.pitch); return 'spot ' + b.sc.toFixed(1) + ' of ' + v.N.reduce((a, o) => a + o.k * 4, 0); };
window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`.replace(/\n/g, ' ');
const day = `(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); SETH(10.5); return 1 })()`;
const look = (id, x, z, title, name = id) => ({ name: 'village-' + name, title, note: id === 'izba' ? 2 : 1, steps: [`VIL('${id}', ${x}, ${z})`, 'wait:1500', LOAD, 'SPOT()', 'wait:1500', LOAD, 'wait:6000'] });
const scene = (id, seed, site, shots) => ({ id, start: [...game({ ...TOWN, site: [site] }, seed), LIB, day, 'wait:2000'], shots });
export default { scenes: [
  scene('rus', 20261311, 'town', [
    look('izba', 8763, -1974, 'An Old Russian village: log houses with carved window heads and horses on the ridge, palisades, a watchtower with a tent roof'),
    look('izba', 926, 5994, 'A small Old Russian village by a river: log houses, wells with sweeps', 'izba-river'),
    look('torf', 3628, 5115, 'Turf houses: rows of board gables under grass roofs'),
    look('norse', 5082, -4058, 'A norse farmstead: halls with bowed ridges and dragon heads, a stave hall'),
    look('choga', 743, -13147, 'Low thatched houses behind stone walls'),
  ]),
  scene('hills', 20261311, 'town', [
    look('aegean', -386, 13184, 'An island village of white cubes with a blue dome'),
    look('borgo', -12231, 9047, 'A stone hill village with a bell tower'),
    look('pueblo', -5520, 14079, 'A pueblo: earthen houses in steps, beams in the walls, round ovens'),
    look('thatch', -13473, 4155, 'An English village of honey stone under thatch round a green'),
  ]),
  scene('alps', 20261309, 'town', [
    look('chalet', 947, 1287, 'A mountain village: log chalets on stone, balconies, shallow roofs'),
    look('blanco', 5861, 1986, 'A white village of the south: tiled roofs, pots of flowers on the walls'),
    look('cabin', -10772, 5228, 'A settlement of log cabins on the frontier'),
    look('trullo', 13844, -9891, 'Dry stone houses under grey cones'),
  ]),
  scene('far', 20261309, 'town', [
    look('rumah', -736, 2147, 'Houses on posts under saddle roofs like horns'),
    look('gassho', -3621, 10552, 'Steep hands-in-prayer thatch over dark timber'),
    look('tulou', -2229, 13913, 'Earth houses round a ring fortress'),
    look('rondo', 1162, -8720, 'Round houses under cones behind thorn fences, a cattle kraal'),
  ]),
  scene('plain', 20261307, 'river', [
    look('halle', -1092, 6777, 'Hall houses of red brick and timber, crossed horse heads on the gables'),
    look('norman', -2096, 5749, 'Half-timbered thatched farms with a village hall'),
    look('polder', 4314, -3893, 'Brick farms under pyramid roofs, a windmill, tulips'),
    look('prairie', -3699, 1304, 'Farmsteads of the plains: white boards, red barns, silos, wind pumps'),
    look('hata', 8311, -1239, 'Whitewashed houses under thatch, wattle fences, sunflowers'),
  ]),
  scene('shore', 20261307, 'river', [
    look('falu', -4046, 9180, 'Red board houses with white corners round a maypole'),
    look('black', -5515, 7491, 'Blackhouses of dry stone under thatch'),
    look('fale', 2643, 7124, 'Oval thatched houses open to the wind'),
    look('bohio', 234, -9008, 'Painted board houses under palm thatch, white pickets'),
  ]),
  scene('dry', 20261307, 'river', [
    look('ksar', 529, -5588, 'A mud castle village with corner towers and a mud granary'),
    look('hive', -5401, 11666, 'Beehive houses of mud brick'),
    look('bhunga', -1189, 11785, 'Round painted houses under conical thatch behind mud walls'),
    look('ger', 10507, -2102, 'A camp of white gers on the steppe with a meeting tent'),
  ]),
] };
