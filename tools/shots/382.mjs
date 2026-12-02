// v382: hay meadows (79_farm.js hay()): the meadow in flower before the mowing, the cut grass drying in windrows, the hay rolled into
// round bales (some wrapped in film) or built into haystacks on a pole, and straw bales on a harvested wheat field; every bale whole
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, site: ['lake'], biome: 'meadow', trees: 2, flowers: 1, pets: 0, garden: 1, fence: 1, furnish: 1, town: 0 };
// the helpers every scene uses: the eye at (x, y, z) looking at (tx, ty, tz); the clock at hour h of world day D
const HELP = `(()=>{ const W = G.Walk; window.eyeAt = (x, y, z, tx, ty, tz) => { const p = W.p; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; W.eyeY = y; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); return 1; };
  window.hourAt = (D, h) => { const L = G.Life; L.T = D * 24 + h; L.h = h; W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Sky.t = null; return 1; };
  window.run = (n, f) => { for (let i = 0; i < n; i++) { W.update(1 / 30); if (f) f(); } return 1; };
  G.Quality.lock = 5; G.Wx.hold = 0; G.Wx.setMode(1); G.Fp.on = false; return 1; })()`.replace(/\n/g, ' ');
// keep the eye where it was put while the world runs
const hold = n => `(()=>{ const p = G.Walk.p, x = p.x, y = p.y, z = p.z, yw = p.yaw, pt = p.pitch; return run(${n}, () => { p.x = x; p.y = y; p.z = z; p.vy = 0; p.yaw = yw; p.pitch = pt; }); })()`;
// a field plot near the house for which ok(k, gx, gz) holds, at the first hour between 10 and 15 o'clock when the day of its cycle
// is within [u0, u1); the eye over its corner, looking along it
const plotAt = (ok, u0, u1, tag) => `(()=>{ const F = G.Farm, FA = G.FARM, s = G.Walk.w.meta.spawn, S = G.Walk.w.T.s, ok = ${ok}; let b = null;
  for (let r = 0; r < 9 && !b; r++) for (let gz = -r; gz <= r && !b; gz++) for (let gx = -r; gx <= r && !b; gx++) { if (Math.max(Math.abs(gx), Math.abs(gz)) !== r) continue;
    const Z = Math.floor(s.z / 112) + gz, X = Math.floor((s.x + (Z & 1) * 32) / 64) + gx, k = F.field(X, Z); if (!k || !ok(k, X, Z)) continue;
    const d0 = F.start(X, Z, S, k); for (let n = 8; n < 40 && !b; n++) for (let u = ${u0}; u < ${u1} && !b; u += .01) { const T = 24 * (d0 + n * FA.L + u), h = T % 24; if (h >= 10 && h <= 15) b = [X, Z, k, T]; } }
  if (!b) return 'no plot'; const [X, Z, k, T] = b, o = F.plot(X * 64 + 33 - (Z & 1) * 32, Z * 112 + 57, {}), y = F.w.T.at(o.x0 + 30, o.z0 + 54);
  hourAt(Math.floor(T / 24), T % 24); G.Wx.setMode(1); window.PL = [o.x0, o.z0, y]; eyeAt(o.x0 + 30, y + 34, o.z0 - 18, o.x0 + 30, y + 2, o.z0 + 36); return '${tag}: plot ' + X + ',' + Z + ' kind ' + k + ' day ' + (T / 24).toFixed(2); })()`.replace(/\n/g, ' ');
// closer, from the side of the plot
const plotNear = `(()=>{ const [x0, z0, y] = PL; eyeAt(x0 + 14, y + 12, z0 + 14, x0 + 30, y + 2, z0 + 34); return 1; })()`;
const MEADOW = '(k, X, Z) => k === 6 && !G.Farm.stacks(X, Z, S)', STACKS = '(k, X, Z) => k === 6 && G.Farm.stacks(X, Z, S)', WHEAT = 'k => k === 1 || k === 5';
const W = +(process.env.SW || 1280), H = +(process.env.SH || 800), start = [...game(P, 5), HELP, LOAD, 'wait:6000'];
const scene = (id, shots) => ({ id, w: W, h: H, dpr: 1, start, shots });
export default { scenes: [
  scene('hay', [
    { name: 'meadow-bloom', title: 'A hay meadow in flower before the mowing: tall grass with buttercups, clover, cornflowers and daisies', steps: [plotAt(MEADOW, -.6, -.2, 'meadow'), LOAD, 'wait:4000', plotNear, hold(20), 'wait:6000'] },
    { name: 'hay-windrows', title: 'Mown: the cut grass dries in windrows across the meadow', steps: [plotAt(MEADOW, .1, .3, 'windrows'), LOAD, 'wait:4000', hold(20), 'wait:6000'] },
    { name: 'hay-bales', title: 'Then the hay is rolled into big round bales, on some meadows wrapped in white film; each bale whole, never cut by a road or a tree', steps: [plotAt(MEADOW, .6, 1.5, 'bales'), LOAD, 'wait:4000', hold(20), 'wait:6000', plotNear, hold(10), 'wait:4000'] },
    { name: 'hay-stacks', title: 'Or it is built into tall haystacks on a pole, which stand until the grass is two thirds grown again', steps: [plotAt(STACKS, .6, 3, 'stacks'), LOAD, 'wait:4000', hold(20), 'wait:6000', plotNear, hold(10), 'wait:4000'] },
    { name: 'straw-bales', title: 'On a harvested wheat field the straw is rolled into bales once the whole field is cut, and taken away before the plough', steps: [plotAt(WHEAT, .3, 1.2, 'straw'), LOAD, 'wait:4000', hold(20), 'wait:6000'] },
  ]),
] };
