// The weather (src/game/25_wx.js): node tools/wx.test.mjs
// Runs the generator without a browser: 1. the same seed and clock give the same map of clouds, whatever was asked before;
// 2. it rains only under a dense cloud and thunders only where it rains; 3. the clouds travel with the clock at one speed by day
// and by night; 4. over many days a place sees clear skies, rain and a thunderstorm now and then; 5. bolts strike only under
// thunderclouds, the same ones every time; 6. a weather chosen in the menu is what the map shows.
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/');
const read = f => fs.readFileSync(dir + f, 'utf8');
const pre = `const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, tr = (ru, en) => en, IN_WORKER = true;
const DAY_S = 1080, NIGHT_S = 360, CYC_S = 1440, HOUR_S = DAY_S / 14, ST_G = 1600, Settle = { on: false, pad: () => false, cell: () => ({ s: null }) };
const store = { get: (k, d) => d, set() {} }, compile = () => ({ p: 0, u: {} }), Mem = { setTex() {} }, Sfx = { rain() {}, thunder() {} }, Sky = { ray: [0, 0, 0], amb: [0, 0, 0], sun: [0, 1, 0], classic: false };
const Wind = { k: 1, dir0: 1, wx: 0, u: [1, 0, 0, 0], s: 0 }, Walk = { dayT: 0 }, Life = { T: 0 }, Town = { ppl: [] };
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function RNG(seed) { const r = mulberry(seed); r.range = (a, b) => a + r() * (b - a); r.chance = p => r() < p; return r; }
`;
const G = new Function(pre + read('31_terrain.js') + read('19_wx.js') + read('25_wx.js') + '; return { Wx, WX, Walk, Life, Wind };')();
const { Wx, WX, Walk, Life } = G, N = WX.N;
const world = seed => ({ seed, inf: true, T: { hb: 0, b: 0, biome() {}, at: () => 64 } });
// set the world clock to s real seconds after the start of the world (the way the game runs it: Life.T in hours, dayT in seconds)
const clockAt = s => { const d = s % 1440, days = Math.floor(s / 1440); Walk.dayT = d; Life.T = days * 24 + (d < 1080 ? 14 * d / 1080 : 14 + 10 * (d - 1080) / 360); };
const p = { x: 0, y: 70, z: 0 };
const build = (seed, s, mode) => { const w = world(seed); Wx.reset(w); Wx.mode = mode || 0; clockAt(s); Wx.tick(.016, p, w, false); return Wx.map.slice(); };
const same = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

// 1. determinism
for (const seed of [1, 7, 20261129]) {
  const a = build(seed, 5000); build(seed + 1, 123); build(seed, 90000); const b = build(seed, 5000);
  assert.ok(same(a, b), 'seed ' + seed + ': the map depends on what was asked before');
  assert.ok(!same(a, build(seed + 1, 5000)), 'another seed gives the same weather');
}
// 2. rain under dense cloud only, thunder where it rains
{ let rain = 0, st = 0;
  for (let s = 0; s < 40000; s += 1700) { const m = build(3, s); for (let i = 0; i < m.length; i += 4) { if (m[i + 1]) { rain++; assert.ok(m[i] >= 114, 'rain without a dense cloud above'); } if (m[i + 2]) { st++; assert.ok(m[i] >= 100, 'thunder without a cloud'); } } }
  assert.ok(rain > 0 && st > 0, 'no rain or no thunder anywhere in 24 maps'); }
// 3. one pace by day and by night, and no jump at sunset, at dawn or at midnight
{ clockAt(0); let t0 = Wx.clock();
  for (let s = 1; s < 3000; s++) { clockAt(s); const t = Wx.clock(); assert.ok(Math.abs(t - t0 - 1) < 1e-6, 'the weather clock does not tick a second per second at ' + s); t0 = t; } }
// 4. the climate of a place: sixty days at one point
{ const w = world(11); Wx.reset(w); Wx.mode = 0; let n = 0, clear = 0, rain = 0, st = 0;
  for (let s = 0; s < 1440 * 60; s += 20) { clockAt(s); Wx.tw = Wx.clock(); const x = -Wx.vx * Wx.tw, z = -Wx.vz * Wx.tw, m = Wx.humid(x, z); n++; if (m < .34) clear++; if (m > .63) rain++; if (m > .735) st++; }
  const f = v => (v / n).toFixed(3); console.log('climate: clear ' + f(clear) + ', rainy air ' + f(rain) + ', stormy air ' + f(st));
  assert.ok(clear / n > .08 && rain / n > .08 && rain / n < .35 && st / n > .015 && st / n < .15, 'the climate is off'); }
// 5. lightning: only under thunderclouds, and the same bolts for the same slot
{ const w = world(5); Wx.reset(w); Wx.mode = 4; clockAt(700); Wx.tick(.016, p, w, false);
  const plan = si => { Wx.plan.length = 0; Wx.strikes(si, p); return JSON.stringify(Wx.plan.map(q => [q.t, q.x, q.z, q.sd])); };
  let n = 0; for (let si = 200; si < 260; si++) { const a = plan(si); n += Wx.plan.length; assert.equal(a, plan(si), 'the bolts of a slot differ'); for (const q of Wx.plan) assert.ok(q.t >= si * WX.slot && q.t < (si + 1) * WX.slot, 'a bolt outside its slot'); }
  assert.ok(n > 20 && n < 160, 'a storm all over gives ' + n + ' bolts in 3 minutes');
  Wx.mode = 2; Wx.dirty = true; Wx.tick(.016, p, w, false); n = 0; for (let si = 200; si < 260; si++) { plan(si); n += Wx.plan.length; } assert.equal(n, 0, 'bolts out of fair-weather clouds'); Wx.plan.length = 0; }
// 6. the weather of the menu
{ const cnt = (m, k) => { let n = 0; for (let i = k; i < m.length; i += 4) if (m[i] > 60) n++; return n / (N * N); };
  const cl = build(9, 800, 1), cu = build(9, 800, 2), ra = build(9, 800, 3), st = build(9, 800, 4);
  assert.equal(cnt(cl, 0), 0, 'clear: clouds'); assert.ok(cnt(cu, 0) > .15 && cnt(cu, 1) === 0, 'clouds: none, or rain'); assert.ok(cnt(ra, 1) > .9 && cnt(ra, 2) === 0, 'rain: dry spots or thunder'); assert.ok(cnt(st, 2) > .9, 'thunderstorm: no thunder');
  console.log('clouds mode covers ' + cnt(cu, 0).toFixed(2) + ' of the sky'); }
console.log('weather: ok');
