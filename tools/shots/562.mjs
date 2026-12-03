// The cab of the combine harvester is hollow (build/items/96_town.mjs): its panes open into air, so the farmer at the wheel shows
// through them (tools/windows.test.mjs: a pane whose every voxel has the body right behind it is a blind window)
import { game, LOAD, TOWN } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, site: ['lake'], biome: 'meadow', trees: 2, flowers: 1, pets: 0, garden: 1, fence: 1, furnish: 1, town: 0 };
const HELP = `(()=>{ const W = G.Walk; window.eyeAt = (x, y, z, tx, ty, tz) => { const p = W.p; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; W.eyeY = y; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); return 1; };
  window.hourAt = T => { const L = G.Life, h = T % 24; L.T = T; L.h = h; W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Sky.t = null; return 1; };
  window.car = () => [...G.Farm.cars.values()].find(c => c.fp.op === 0 && c.fp.bx === FB[0] && c.fp.bz === FB[1]);
  G.Quality.lock = 5; G.Wx.hold = 0; G.Wx.setMode(1); G.Fp.on = false; return 1; })()`.replace(/\n/g, ' ');
// the combine over the nearest plot of grain at work by daylight, in the middle of a strip; the clock is held there
const mach = `(()=>{ const F = G.Farm, s = G.Walk.w.meta.spawn, g = F.g; let m = null, T = 0;
  for (let r = 0; r < 30 && !m; r++) for (let gz = -r; gz <= r && !m; gz++) for (let gx = -r; gx <= r && !m; gx++) { if (Math.max(Math.abs(gx), Math.abs(gz)) !== r) continue;
    const Z = Math.floor(s.z / 112) + gz, X = Math.floor((s.x + (Z & 1) * 32) / 64) + gx, k = F.field(X, Z); if (k !== 1 && k !== 2 && k !== 5) continue;
    for (let d = 60; d < 60 + G.FARM.L && !m; d += .001) { const h = d * 24 % 24; if (h < 10 || h > 15) continue; const q = F.machine(X, Z, 0, d * 24), o = q && q.o; if (q && q.on && q.x > o.x0 + 6 && q.x < o.x0 + 30 && q.z > o.z0 + g.A + 10 && q.z < o.z0 + g.A + g.S1 - 5) { m = q; T = d * 24; } } }
  if (!m) return 'no combine found'; hourAt(T); window.FM = m; window.FT = T; window.FB = [m.o.gx >> 2, Math.floor(m.o.gz / 3)]; const y = F.w.T.at(m.x, m.z); eyeAt(m.x - 30, y + 30, m.z - 30, m.x, y, m.z); return 'combine at ' + [m.x, m.z].map(Math.round); })()`.replace(/\n/g, ' ');
// the clock held until the land is there and the machine stands on it as a vehicle (the wait is for the land, by the clock on the wall)
const settle = `(async () => { const t0 = performance.now(); for (let i = 0; !car() && performance.now() - t0 < 120000; i++) { hourAt(FT); G.Walk.update(1 / 30); if (i % 10 === 0) await new Promise(r => setTimeout(r, 30)); } for (let i = 0; i < 90; i++) G.Walk.update(1 / 30); return car() ? 'driving' : 'no vehicle'; })()`;
// the eye d cells from the machine at angle a from its heading, h over its ground, looking at its cab
const look = (a, d, h) => `(()=>{ const c = car(); if (!c) return 'no vehicle'; const y = c.yaw + ${a}; eyeAt(c.x + Math.sin(y) * ${d}, c.y + ${h}, c.z + Math.cos(y) * ${d}, c.x, c.y + 11, c.z); return [c.kind, c.units[0].occ[0] ? 'driver' : 'nobody'].join(' '); })()`;
// The road into Hällvik comes over a bridge (seed 20261129: the deck from x −197 to −231 at z 2540..2568, 14 cells over the land). The
// way of a car along the streets begins on that deck (Town.rdFrom, W.via). The morning peak runs for 75 s at the end of the road, as in
// tools/rdend.test.mjs part 1, and on until a car is on the deck or right before it; then the eye looks along the deck into the town: the
// cars roll off the bridge, nobody stands before the abutment
const gate = `(async () => { const W = G.Walk, T = G.Town, p = W.p, w = W.w, x = -205, z = 2566, y = 104, here = () => { p.fly = true; p.x = x; p.z = z; p.y = y; p.vy = 0; };
  W.night = false; W.dayT = 1 / 14 * 1080; here();
  for (let t = performance.now(); !w._idle && performance.now() - t < 90000;) { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 0)); }
  const near = r => T.cars.filter(c => c.mode === 'route' && Math.hypot(c.x + 215, c.z - 2552) < r);
  for (let f = 0; f < 30 * 75; f++) { here(); W.update(1 / 30); if (f % 20 === 19) await new Promise(r => setTimeout(r, 4)); }
  for (let f = 0; f < 30 * 240 && !near(26).length; f++) { here(); W.update(1 / 30); if (f % 20 === 19) await new Promise(r => setTimeout(r, 4)); }
  const on = near(140);
  eyeAt(-168, 99, 2580, -236, 80, 2550); return on.length + ' cars by the end of the bridge, ' + on.filter(c => Math.abs(c.v) < .5).length + ' of them standing'; })()`.replace(/\n/g, ' ');
export default { scenes: [{ id: 'bridge', w: +(process.env.SW || 1280), h: +(process.env.SH || 800), dpr: 1, start: [...game({ ...TOWN, site: ['town'] }, 20261129), HELP, LOAD, 'wait:6000'], shots: [
  { name: 'bridge-into-town', note: 7, title: 'Cars that came into the town over the bridge roll on along its streets: nobody stands before the abutment', steps: [gate, LOAD, 'wait:4000'] },
] }, { id: 'combine', w: +(process.env.SW || 1280), h: +(process.env.SH || 800), dpr: 1, start: [...game(P, 5), HELP, LOAD, 'wait:6000'], shots: [
  { name: 'combine-cab', note: 3, title: 'The cab of the combine harvester is hollow: the farmer at the wheel shows through the panes', steps: [mach, LOAD, 'wait:3000', settle, look(-1.0, 27, 17), LOAD, 'wait:5000'] },
] }] };
