// One sky for every player of a shared world, changed by its owner only (Anton, 2026-12-02): node tools/wxnet.test.mjs
// Two devices of one world, each with its own copy of the weather (25_wx.js), the net code (81_net.js) and the clock row (76_life.js):
// 1. the owner's clock message carries the weather; the guest that takes it builds the same cloud map, auto or chosen, at any hour;
// 2. a guest cannot choose the weather on its own device (setMode refuses, nothing changes);
// 3. a guest's requests to change the weather, jump the clock (🌙) or change its pace reach the owner and change nothing there;
// 4. the weather is the world's: saved with the clock and restored with it, a new world starts with the auto weather,
//    an old save without it takes the choice the device kept before;
// 5. the creatures that live in the world (☰ → World) are the owner's too: they travel with the clock.
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/');
const read = f => fs.readFileSync(dir + f, 'utf8');
const life = read('76_life.js'), a0 = life.indexOf("Ent.reg('clock'"), clockReg = life.slice(a0, life.indexOf('\n});', a0) + 4);
assert.ok(a0 > 0, "no Ent.reg('clock') in 76_life.js");

// a device: its own globals, the real Wx, Net and clock row on stubs of everything else
const device = (role, kept) => {
  const pre = `const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, tr = (ru, en) => en, IN_WORKER = true;
const DAY_S = 1080, NIGHT_S = 360, CYC_S = 1440, HOUR_S = DAY_S / 14, ST_G = 1600, BUILD = { n: 1 }, Settle = { on: false, pad: () => false, cell: () => ({ s: null }) };
const kept = ${JSON.stringify(kept || {})}, store = { get: (k, d) => k in kept ? kept[k] : d, set(k, v) { kept[k] = v; } }, compile = () => ({ p: 0, u: {} }), Mem = { setTex() {} };
const Sfx = { rain() {}, thunder() {}, play() {} }, Sky = { ray: [0, 0, 0], amb: [0, 0, 0], sun: [0, 1, 0], classic: false }, toasts = [], toast = s => toasts.push(s), now = () => Date.now();
const Wind = { k: 1, dir0: 1, wx: 0, u: [1, 0, 0, 0], s: 0 }, Town = { ppl: [] }, Aqua = { t: 0 }, Radio = { skew: 0 };
const Walk = { dayT: 0, tk: 1, w: { seed: 1 }, setTk(k) { this.tk = k; }, setNight(n) { this.dayT = n ? DAY_S + .01 : 0; Life.T += 5; } }, Life = { T: 0, h: 9 };
const Ent = { kinds: {}, reg(n, d) { this.kinds[n] = d; } }, LIFE = ['pet', 'wild', 'people', 'alien', 'magic'];
const Fauna = { life: LIFE.slice(), on(k) { return this.life.includes(k); }, sync(l) { this.life = LIFE.filter(k => l.includes(k)); } };
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function RNG(seed) { const r = mulberry(seed); r.range = (a, b) => a + r() * (b - a); r.chance = p => r() < p; return r; }
`;
  const d = new Function(pre + read('31_terrain.js') + read('19_wx.js') + read('25_wx.js') + read('81_net.js') + clockReg + '; return { Wx, WX, Net, Walk, Life, Ent, Fauna, toasts, kept };')();
  d.Net.role = role; return d;
};
const world = seed => ({ seed, inf: true, T: { hb: 0, b: 0, biome() {}, at: () => 64 } });
const clockAt = (d, s) => { const t = s % 1440, days = Math.floor(s / 1440); d.Walk.dayT = t; d.Life.T = days * 24 + (t < 1080 ? 14 * t / 1080 : 14 + 10 * (t - 1080) / 360); };
const p = { x: 0, y: 70, z: 0 };
const map = (d, w) => { d.Wx.dirty = true; d.Wx.tick(.016, p, w, false); return d.Wx.map.slice(); };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const enter = (d, w) => { d.Wx.reset(w); return w; };

const host = device('host'), guest = device('guest', { wx: 4 });   // the guest's device kept a thunderstorm of its own from before
const wh = enter(host, world(20261202)), wg = enter(guest, world(20261202));

// 1. the owner's weather reaches the guest with the clock, and both see the same sky (auto and every fixed weather, at several hours)
for (const m of [0, 3, 1, 4, 2, 0]) for (const s of [700, 30000, 97000]) {
  clockAt(host, s); assert.ok(host.Wx.setMode(m), 'the owner could not choose weather ' + m);
  const c = JSON.parse(JSON.stringify(host.Net.clockNow()));   // as it travels
  assert.equal(c.wx, m, 'the clock message does not carry the weather');
  clockAt(guest, 123); guest.Net.clockIn(c, true);
  assert.equal(guest.Wx.mode, m, 'the guest did not take the owner\'s weather ' + m);
  assert.ok(same(map(host, wh), map(guest, wg)), 'owner and guest see different skies: weather ' + m + ' at ' + s + ' s');
}
// and the auto weather really changes with the hours (the test above compares something that moves)
host.Wx.setMode(0); clockAt(host, 700); const m1 = map(host, wh); clockAt(host, 60000); assert.ok(!same(m1, map(host, wh)), 'the auto weather stands still');

// 2. a guest cannot choose: nothing changes, nothing is written on the device
host.Wx.setMode(3); guest.Net.clockIn(host.Net.clockNow(), true);
for (const m of [0, 1, 2, 4]) { assert.equal(guest.Wx.setMode(m), false, 'a guest chose weather ' + m); assert.equal(guest.Wx.mode, 3, 'a guest changed the weather'); }
assert.equal(guest.kept.wx, 4, 'a guest wrote the weather to its device');

// 3. what a guest asks for reaches the owner and changes nothing there; the owner answers with its clock at once
{ const P = { ready: true, ro: false, pid: 1, k: 'g' }, T0 = host.Life.T, d0 = host.Walk.dayT, k0 = host.Walk.tk;
  for (const o of [{ t: 'wx', m: 1 }, { t: 'n', v: 1 }, { t: 'n', v: 0 }, { t: 'ck', v: 8 }]) {
    host.Net.clockT = 999; await host.Net.hostMsg(P, o);
    assert.equal(host.Wx.mode, 3, 'a guest\'s ' + o.t + ' changed the weather of the owner');
    assert.ok(host.Life.T === T0 && host.Walk.dayT === d0 && host.Walk.tk === k0, 'a guest\'s ' + o.t + ' moved the owner\'s clock');
    assert.equal(host.Net.clockT, 0, 'the owner does not send its clock back after a guest\'s ' + o.t);
  }
  assert.equal(guest.Net.admin(), false); assert.equal(host.Net.admin(), true); }
// alone (not shared) the player is the owner of the world
{ const solo = device(''); enter(solo, world(5)); assert.ok(solo.Net.admin() && solo.Wx.setMode(2) && solo.Wx.mode === 2, 'a world played alone refused the weather'); }

// 4. the weather is saved with the world's clock and comes back with it; a new world starts with the auto weather
{ const K = host.Ent.kinds.clock; host.Wx.setMode(4); const rows = JSON.parse(JSON.stringify(K.save()));
  enter(host, world(77)); assert.equal(host.Wx.mode, 0, 'a new world did not start with the auto weather');
  K.load(rows, 2); assert.equal(host.Wx.mode, 4, 'the saved weather did not come back');
  const old = device('', { wx: 2 }); enter(old, world(8)); old.Ent.kinds.clock.load([{ h: 9, T: 30, day: 100 }], 2); assert.equal(old.Wx.mode, 2, 'an old save lost the weather its device kept'); }
// 5. creatures
{ host.Fauna.life = ['pet', 'people']; guest.Net.clockIn(JSON.parse(JSON.stringify(host.Net.clockNow())), true);
  assert.deepEqual(guest.Fauna.life, ['pet', 'people'], 'the guest does not have the owner\'s creatures'); }
console.log('shared weather: ok');
