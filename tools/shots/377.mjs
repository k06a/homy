// v356: nature by the clock of the world. Night life (72_night.js): fireflies over warm meadows by water, bats at dusk, owls on tall
// trees; nests (72_nest.js) with eggs that hatch at known hours; the rainbow opposite a low sun in the rain (FS_SKY, Wx.bow); the wind
// of the weather (22_wind.js) turning vanes, flags and mills downwind; the farming year (79_farm.js) with the combine at work; bees
// between their hive and the bloom (79_bloom.js); an earthquake that opens a fault across the street (79_quake.js)
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, site: ['lake'], biome: 'meadow', trees: 2, flowers: 1, pets: 0, garden: 1, fence: 1, furnish: 1, town: 0 };
// the helpers every scene uses: the eye at (x, y, z) looking at (tx, ty, tz); the clock at hour h of world day D
const HELP = `(()=>{ const W = G.Walk; window.eyeAt = (x, y, z, tx, ty, tz) => { const p = W.p; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; W.eyeY = y; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); return 1; };
  window.hourAt = (D, h) => { const L = G.Life; L.T = D * 24 + h; L.h = h; W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Sky.t = null; return 1; };
  window.run = (n, f) => { for (let i = 0; i < n; i++) { W.update(1 / 30); if (f) f(); } return 1; };
  G.Quality.lock = 5; G.Wx.hold = 0; G.Wx.setMode(1); G.Fp.on = false; return 1; })()`.replace(/\n/g, ' ');
// keep the eye where it was put while the world runs
const hold = n => `(()=>{ const p = G.Walk.p, x = p.x, y = p.y, z = p.z, yw = p.yaw, pt = p.pitch; return run(${n}, () => { p.x = x; p.y = y; p.z = z; p.vy = 0; p.yaw = yw; p.pitch = pt; }); })()`;
// fireflies: 22:10, the densest patch within 60 cells of the house, seen from 9 cells away at the height of a person
const flies = `(()=>{ const N = G.Night, s = G.Walk.w.meta.spawn; hourAt(40, 22.2); let b = null;
  for (let gz = -25; gz <= 25; gz++) for (let gx = -25; gx <= 25; gx++) { const c = N.flyCell(Math.floor(s.x / 6) + gx, Math.floor(s.z / 6) + gz); if (!c) continue; const o = N.probe(c.x, c.z); if (o.h < o.wl + 3) continue; if (!b || c.n > b.n || c.n === b.n && Math.hypot(gx, gz) < b.d) { b = c; b.d = Math.hypot(gx, gz); } }
  if (!b) return 'no fireflies'; window.FC = b; eyeAt(b.x - 16, b.h + 12, b.z - 14, b.x, b.h + 3, b.z); return 'patch of ' + b.n; })()`;
const fliesNear = `(()=>{ const b = FC, y = b.y || b.h; eyeAt(b.x - 11, y + 4, b.z - 10, b.x, y + 5, b.z); return 1; })()`;   // a little under them: the flashes against the dark trees and sky
// an owl: an hour after midnight, the nearest owl tree; the eye beside the crown
const owl = `(()=>{ hourAt(41, 1); const N = G.Night, s = G.Walk.w.meta.spawn, S = G.NIGHT.oG; let b = null;
  for (let r = 0; r < 7 && !b; r++) for (let gz = -r; gz <= r && !b; gz++) for (let gx = -r; gx <= r && !b; gx++) if (Math.max(Math.abs(gx), Math.abs(gz)) === r) b = N.owlCell(Math.floor(s.x / S) + gx, Math.floor(s.z / S) + gz);
  if (!b) return 'no owl tree'; const t = b.tr[0]; eyeAt(t.x - 12, t.y + 4, t.z - 12, t.x, t.y, t.z); run(30); return 'owl trees at ' + [t.x, t.y, t.z].map(Math.round); })()`.replace(/\n/g, ' ');
const owlFind = `(()=>{ run(30); const o = [...G.Night.mem.values()].find(c => c.it.id === 'owl'); if (!o) return 'no owl'; window.OW = o; return 'owl at ' + [o.x, o.y, o.z].map(Math.round) + (o.gait > .5 ? ' flying' : ' sitting'); })()`;
const owlNear = `(()=>{ if (!window.OW) return 'no owl'; const o = OW, N = G.Night; N.hold = N.clock(); eyeAt(o.x - 10, o.y - 4, o.z - 10, o.x, o.y + 1, o.z); return 1; })()`;   // from below: the owl against the night sky, out of the leaves
// bats at dusk: 21:20, the nearest hunting ground, looked at from below against the evening sky
const bats = `(()=>{ hourAt(42, 21.3); run(30); const N = G.Night; const b = [...N.mem.values()].filter(c => c.it.id === 'bat'); if (!b.length) return 'no bats'; const c = b[0]; eyeAt(c.x - 14, c.y - 3, c.z - 14, c.x, c.y + 1, c.z); N.hold = N.clock(); return b.length + ' bats'; })()`;
// a nest at age u of its year whose moment falls in the light of day; the eye a little above it
const nest = (u, kind) => `(()=>{ const N = G.Nest, NE = G.NEST, s = G.Walk.w.meta.spawn; let b = null;
  for (let r = 0; r < 9 && !b; r++) for (let gz = -r; gz <= r; gz++) for (let gx = -r; gx <= r; gx++) { if (Math.max(Math.abs(gx), Math.abs(gz)) !== r) continue;
    const c = N.cell(Math.floor(s.x / NE.G) + gx, Math.floor(s.z / NE.G) + gz); if (!c || c.k !== '${kind}') continue; const h = ((${u} - c.off) * 24 % 24 + 24) % 24; if (h > 9 && h < 17 && !b) b = [c, h]; }
  if (!b) return 'no nest'; const [c, h] = b, T0 = (${u} - c.off) * 24, T = T0 + 24 * NE.C * Math.ceil((24 * 60 - T0) / (24 * NE.C)), D = Math.round((T - h) / 24);
  hourAt(D, h); window.NS = c; eyeAt(c.x - 4, c.y0 + 6, c.z - 3, c.x, c.y0, c.z); return '${kind} nest, ' + c.n + ' eggs, age ' + N.age(c, G.Life.T).toFixed(3); })()`.replace(/\n/g, ' ');
const nestNear = d => `(()=>{ const c = NS, y = c.y != null ? c.y : c.y0; eyeAt(c.x - ${d} * .5, y + ${d} * 1.4, c.z - ${d} * .4, c.x, y, c.z); return 'nest y ' + y; })()`;
// a rainbow: the first late afternoon of the world when the sky over the house is clear and rain falls 300 to 1500 cells away opposite the sun
const bow = `(()=>{ const W = G.Walk, p = W.p, X = G.Wx, S = G.Sky, s = W.w.meta.spawn; X.setMode(0); p.fly = true; p.x = s.x; p.z = s.z; p.y = s.y + 12;
  for (let D = 30; D < 200; D++) for (let h = 15.5; h < 19.6; h += .1) { hourAt(D, h); S.tick(0, W.dayT); X.tick(.016, p, W.w, false); if (X.at(p.x, p.z, 0) > .1) continue;
    const ax = -S.sun[0], az = -S.sun[2], l = Math.hypot(ax, az); if (S.sun[1] < .06 || S.sun[1] > .5) continue;
    if ([300, 600, 900, 1200, 1500].filter(d => X.at(p.x + ax / l * d, p.z + az / l * d, 1) > .4).length >= 2 && [100, 200].every(d => X.at(p.x + ax / l * d, p.z + az / l * d, 0) < .3)) {
      p.yaw = Math.atan2(ax, az); p.pitch = .32; return 'day ' + D + ' ' + h.toFixed(1) + ' h, sun at ' + Math.round(Math.asin(S.sun[1]) * 57.3) + '°'; } }
  return 'no rainbow weather'; })()`.replace(/\n/g, ' ');
// the wind: a weather vane, a flag and a pinwheel set out on the lawn, seen at two hours of different wind
const wind = `(()=>{ const W = G.Walk, p = W.p, s = W.w.meta.spawn, put = (id, x, z, r) => { const i = G.dbg.makeInst(G.Lib.byId[id], x, Math.floor(W.w.T.at(x, z)), z, r || 0); W.w.addInst(i); return i; };
  hourAt(43, 11); G.Wx.setMode(0); const x = Math.round(s.x) + 6, z = Math.round(s.z) - 26; put('weather_vane', x, z); put('flag_pole', x + 22, z + 4); put('pinwheel', x + 12, z - 4);
  window.WD = [x + 10, Math.floor(W.w.T.at(x + 10, z)), z]; eyeAt(x + 10, WD[1] + 22, z - 34, x + 10, WD[1] + 10, z); return 1; })()`.replace(/\n/g, ' ');
const windAt = (D, h) => `(()=>{ hourAt(${D}, ${h}); const p = G.Walk.p, x = p.x, y = p.y, z = p.z; run(40, () => { p.x = x; p.y = y; p.z = z; p.vy = 0; }); const Wd = G.Wind; return 'wind from ' + Math.round(Wd.dir * 57.3) + '°, ' + Wd.s.toFixed(2); })()`;
// the farming year: the nearest field plot, and the first daylight hour of a harvest in its block, the combine seen from behind and above
const farm = `(()=>{ const F = G.Farm, s = G.Walk.w.meta.spawn; let b = null;
  for (let r = 0; r < 30 && !b; r++) for (let gz = -r; gz <= r && !b; gz++) for (let gx = -r; gx <= r && !b; gx++) { if (Math.max(Math.abs(gx), Math.abs(gz)) !== r) continue;
    const X = Math.floor((s.x + 32) / 64) + gx, Z = Math.floor(s.z / 112) + gz, k = F.field(X, Z); if (k && k !== 4 && k !== 6) b = [X, Z]; }
  if (!b) return 'no field'; let m = null, T = 0;
  for (let d = 60; d < 80 && !m; d += .002) { const h = d * 24 % 24; if (h < 9 || h > 16) continue; const q = F.machine(b[0], b[1], 0, d * 24); if (q && q.x > q.o.x0 + 10 && q.x < q.o.x0 + 20 && q.z > q.o.z0 + 50 && q.z < q.o.z0 + 70) { m = q; T = d * 24; } }
  if (!m) return 'no harvest found'; hourAt(Math.floor(T / 24), T % 24); window.FM = m; eyeAt(m.x - 14, F.w.T.at(m.x, m.z) + 22, m.z - 34, m.x, F.w.T.at(m.x, m.z) + 3, m.z + 6); return 'combine at ' + [m.x, m.z].map(Math.round) + ', day ' + (T / 24).toFixed(2); })()`.replace(/\n/g, ' ');
// the patchwork of the fields from high up: plots at every stage of their year at the same hour
const fields = `(()=>{ const m = FM, F = G.Farm, y = F.w.T.at(m.x, m.z); eyeAt(m.x - 140, y + 150, m.z - 160, m.x, y, m.z + 40); return 1; })()`;
// bees: the nearest wild hive at noon, seen from a few steps away
const bees = `(()=>{ const B = G.Bloom, W = G.Walk, s = W.w.meta.spawn; hourAt(62, 12.5); G.Wx.setMode(1); const l = B.hives(W.w.T, s.x, s.z, 1500).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
  if (!l) return 'no hive'; window.HV = l; eyeAt(l.x - 7, l.y + 9, l.z - 8, l.x, l.y + 5, l.z); return 'hive at ' + [l.x, l.y, l.z]; })()`.replace(/\n/g, ' ');
const beesNear = `(()=>{ const l = HV; eyeAt(l.x - 7, l.y + 9, l.z - 8, l.x, l.y + 5, l.z); return G.Bloom.n + ' bees and butterflies'; })()`;
// an earthquake of magnitude 5.6 whose fault runs across the home street; then the repair crew at work on it
const quake = `(()=>{ const W = G.Walk, s = W.w.meta.spawn, Q = G.Quake; hourAt(63, 11); G.Wx.setMode(1); const q = { id: 'shot', x: Math.round(s.x) + 34, z: Math.round(s.z) - 34, M: 5.6, a: 1.2, L: 150, sd: 777, dur: 20, t: G.Life.T };
  window.QK = q; eyeAt(q.x - 40, s.y + 34, q.z - 46, q.x, s.y, q.z); return 1; })()`.replace(/\n/g, ' ');
const quakeOpen = `(()=>{ const q = QK; const n = G.Quake.open(q); run(60); return n + ' cells broken'; })()`;
const fixWait = `(()=>{ const p = G.Walk.p, x = p.x, y = p.y, z = p.z; let i = 0; for (; i < 4000; i++) { G.Walk.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; if (G.Fix.sites.some(s => s.ph >= 2)) break; } run(300, () => { p.x = x; p.y = y; p.z = z; p.vy = 0; }); return i + ' frames until the crew came, ' + G.Fix.sites.length + ' sites'; })()`;
const W = +(process.env.SW || 1280), H = +(process.env.SH || 800), start = [...game(P, 5), HELP, LOAD, 'wait:6000'];
const scene = (id, shots) => ({ id, w: W, h: H, dpr: 1, start, shots });
export default { scenes: [
  scene('night', [
    { name: 'night-fireflies', title: 'Fireflies over a warm meadow at 22:10: patches flash in waves, never over water, roads or lots, never in the cold or the desert', steps: [flies, LOAD, 'wait:4000', fliesNear, hold(60), 'wait:6000'] },
    { name: 'night-owl', title: 'An owl on the top of a tall tree after midnight: it sits, hoots, glides to the next tree and dives for mice', steps: [owl, LOAD, 'wait:4000', owlFind, owlNear, hold(20), 'wait:6000'] },
    { name: 'night-bats', title: 'Bats come out at dusk over their hunting ground and loop after moths, all back before the light', steps: [bats, LOAD, 'wait:4000', bats, hold(10), 'wait:6000'] },
  ]),
  scene('nest', [
    { name: 'nest-eggs', title: 'A songbird nest on top of a tree: the eggs, the first of them rocking minutes before it hatches', steps: [nest(3.785, 'song'), LOAD, 'wait:4000', hold(30), nestNear(4), hold(10), 'wait:6000'] },
    { name: 'nest-chicks', title: 'The same kind of nest days later: grown chicks gaping while a parent is back with food', steps: [nest(5.0, 'song'), LOAD, 'wait:4000', hold(30), nestNear(4), hold(10), 'wait:6000'] },
  ]),
  scene('sky', [
    { name: 'rainbow', title: 'A rainbow after rain: the real arc of 42° opposite a low sun, a fainter second one outside it with its colours reversed, only where rain falls', steps: [bow, 'wait:2000', LOAD, 'wait:4000', hold(30), 'wait:8000'] },
    { name: 'wind-1', title: 'The wind of the weather: the vane, the flag and the pinwheel all turn downwind', steps: [wind, LOAD, 'wait:4000', windAt(43, 11), 'wait:6000'] },
    { name: 'wind-2', title: 'Hours later the wind has turned, and so have they, together', steps: [windAt(44, 15), 'wait:6000'] },
  ]),
  scene('farm', [
    { name: 'farm-harvest', title: 'The farming year: a combine harvests a wheat field strip by strip; behind it stubble with round bales, ahead the ripe gold', steps: [farm, LOAD, 'wait:4000', hold(150), 'wait:8000'] },
    { name: 'farm-fields', title: 'The same hour from high up: every plot at its own stage of the year, ploughed, sown, green, ripening, harvested', steps: [fields, LOAD, 'wait:4000', hold(120), 'wait:8000'] },
    { name: 'bees', title: 'Bees fly out of a wild hive to the bloom around and back; fields near hives set more seed', steps: [bees, LOAD, 'wait:4000', beesNear, hold(40), 'wait:6000'] },
  ]),
  scene('quake', [
    { name: 'quake', title: 'An earthquake of magnitude 5.6: a fault opens across the street, walls and fences on it are cut and fall', steps: [quake, LOAD, 'wait:4000', quakeOpen, 'wait:8000'] },
    { name: 'quake-repair', title: 'The repair crew comes and puts the street back the way the world made it', steps: [fixWait, 'wait:8000'] },
  ]),
] };
