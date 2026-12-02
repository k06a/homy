// v460: the machines of the farming year are vehicles with a resident at the wheel (79_farm.js): the combine harvesting with its farmer in
// the cab, its U-turn inside its own plot, the ploughing tractor with its driver, the player at the wheel of the combine with the farmer
// waiting beside it
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, site: ['lake'], biome: 'meadow', trees: 2, flowers: 1, pets: 0, garden: 1, fence: 1, furnish: 1, town: 0 };
const HELP = `(()=>{ const W = G.Walk; window.eyeAt = (x, y, z, tx, ty, tz) => { const p = W.p; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; W.eyeY = y; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); return 1; };
  window.hourAt = T => { const L = G.Life, h = T % 24; L.T = T; L.h = h; W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Sky.t = null; return 1; };
  window.car = op => [...G.Farm.cars.values()].find(c => c.fp.op === op);
  G.Quality.lock = 5; G.Wx.hold = 0; G.Wx.setMode(1); G.Fp.on = false; return 1; })()`.replace(/\n/g, ' ');
// the machine of operation op over the nearest plot of a kind ok(k) worked by daylight, at a moment when want(m, o, g) holds; the clock is held
// there while the land around loads (the machine is made as a vehicle once its land is there)
const mach = (op, ok, want, tag) => `(()=>{ const F = G.Farm, s = G.Walk.w.meta.spawn, ok = ${ok}, want = ${want}, g = F.g; let m = null, T = 0;
  for (let r = 0; r < 30 && !m; r++) for (let gz = -r; gz <= r && !m; gz++) for (let gx = -r; gx <= r && !m; gx++) { if (Math.max(Math.abs(gx), Math.abs(gz)) !== r) continue;
    const Z = Math.floor(s.z / 112) + gz, X = Math.floor((s.x + (Z & 1) * 32) / 64) + gx, k = F.field(X, Z); if (!k || !ok(k)) continue;
    for (let d = 60; d < 60 + G.FARM.L && !m; d += .001) { const h = d * 24 % 24; if (h < 9 || h > 16) continue; const q = F.machine(X, Z, ${op}, d * 24); if (q && q.on && want(q, q.o, g)) { m = q; T = d * 24; } } }
  if (!m) return 'no ${tag} found'; hourAt(T); window.FM = m; window.FT = T; const y = F.w.T.at(m.x, m.z); eyeAt(m.x - 30, y + 30, m.z - 30, m.x, y, m.z); return '${tag} at ' + [m.x, m.z].map(Math.round) + ', day ' + (T / 24).toFixed(2); })()`.replace(/\n/g, ' ');
// the clock held until the machine stands there as a vehicle, then n frames of its own driving
const settle = n => `(async () => { for (let i = 0; i < 3000 && !car(FM.o ? ${'${OP}'} : 0); i++) { hourAt(FT); G.Walk.update(1 / 30); if (i % 30 === 0) await new Promise(r => setTimeout(r, 20)); } for (let i = 0; i < ${'${N}'}; i++) G.Walk.update(1 / 30); return car(${'${OP}'}) ? 'driving' : 'no vehicle'; })()`;
const drive = (op, n) => settle().replace(/\$\{OP\}/g, op).replace(/\$\{N\}/g, n);
// the eye at a distance d from the machine, from its side (a: the angle from its heading, h: the height over its ground), looking at its cab
const look = (op, a, d, h) => `(()=>{ const c = car(${op}); if (!c) return 'no vehicle'; const y = c.yaw + ${a}; eyeAt(c.x + Math.sin(y) * ${d}, c.y + ${h}, c.z + Math.cos(y) * ${d}, c.x, c.y + 8, c.z); return [c.kind, c.mode, c.units[0].occ[0] ? 'driver' : 'nobody'].join(' '); })()`;
const W = +(process.env.SW || 1280), H = +(process.env.SH || 800), start = [...game(P, 5), HELP, LOAD, 'wait:6000'];
const mid = '(m, o, g) => m.x > o.x0 + 6 && m.x < o.x0 + 30 && m.z > o.z0 + g.A + 10 && m.z < o.z0 + g.A + g.S1 - 5';
const turn = '(m, o, g) => m.z > o.z0 + g.A + g.S1 + 12 && Math.abs(Math.sin(m.yaw)) > .95';
export default { scenes: [
  scene('combine', [
    { name: 'farm-combine-driver', note: 1, title: 'The combine harvests the wheat by itself with the shared physics of vehicles: a farmer sits in the cab at the wheel', steps: [mach(0, 'k => k === 1 || k === 2 || k === 5', mid, 'combine'), LOAD, 'wait:3000', drive(0, 150), look(0, 1.1, 34, 14), LOAD, 'wait:5000'] },
    { name: 'farm-combine-turn', note: 2, title: 'The combine steers with its rear wheels and turns round at the end of the strip onto the next one, inside its own plot', steps: [mach(0, 'k => k === 1 || k === 2 || k === 5', turn, 'combine'), LOAD, 'wait:3000', drive(0, 60), look(0, 3.6, 50, 55), LOAD, 'wait:5000'] },
    { name: 'farm-combine-mine', note: 1, title: 'The player at the wheel of the combine; the farmer waits beside it and takes it back when the player gets out', steps: [mach(0, 'k => k === 1 || k === 2 || k === 5', mid, 'combine'), LOAD, 'wait:3000', drive(0, 60), `(()=>{ const c = car(0), p = G.Walk.p; p.fly = false; p.x = c.x; p.z = c.z; p.y = c.y + 2; G.Drive.enter({ u: c.units[0], n: 0, now: 1 }); for (let i = 0; i < 60; i++) G.Walk.update(1 / 30); return G.Walk.ride ? 'riding' : 'not in'; })()`, `(()=>{ G.Walk.third = 1; return 1; })()`, look(0, -1.3, 30, 12), LOAD, 'wait:5000'] },
  ]),
  scene('plough', [
    { name: 'farm-plough-driver', note: 1, title: 'The ploughing tractor is a vehicle with its driver too, the plough lowered on the stubble', steps: [mach(1, 'k => k === 1 || k === 2 || k === 5', mid, 'plough'), LOAD, 'wait:3000', drive(1, 150), look(1, 1.2, 18, 9), LOAD, 'wait:5000'] },
  ]),
] };
function scene(id, shots) { return { id, w: W, h: H, dpr: 1, start, shots }; }
