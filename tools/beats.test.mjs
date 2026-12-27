// The music of a street musician (Fest.tune) and of the ice-cream van (IceVan.tune): beats of the world's clock.
//   node tools/beats.test.mjs
// Checked: the walk along the beats always ends (a beat is a whole number: a time made of it and divided by the beat again may come out a
// hair short of it, then the walk stands on one beat for ever); every beat comes once and in turn, at any frame rate and on any day of
// the world; two devices with different frame rates play the same notes.
import fs from 'node:fs';
import assert from 'node:assert/strict';
process.env.GW = process.env.GW || /const GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(new URL('../src/game/75_seed.js', import.meta.url), 'utf8'))[1];
const { load } = await import('./city.mjs');
const Life = { T: 12, h: 12 }, ctx = { currentTime: 0 };
let out = [], steps = 0;
const stubs = { Life, LIFE_DOGS: ['Rex'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [] }, toast() {}, Mind: { like: () => 1 },
  Town: { cars: [], ready: () => true }, _turn: (a, b) => b, lifeOn: () => true, Sfx: { play() {}, spot: () => ({}) }, JAM_DEG: [0, 2, 4, 5, 7, 9, 11],
  Jam: { ready: () => ({ c: ctx }), note: (g, id, midi, at) => { out.push([midi, at]); return { stop() {} }; } } };
const X = load(['77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_fest', '79_icevan'], stubs, 'X.Fest = Fest; X.IceVan = IceVan; X.TUNES = FEST_TUNES; X.INST = FEST_INST; X.ICE = ICEVAN_TUNE; X.HOUR_S = HOUR_S;');
const { Fest, IceVan, HOUR_S } = X;
// the notes of a tune that count how often they are looked through: more than a second of music needs, and the walk does not end
const counted = N => { const it = N[Symbol.iterator].bind(N); N[Symbol.iterator] = () => { if (++steps > 200) throw new Error(`the walk along the beats does not end at ${Life.T * HOUR_S} s`); return it(); }; return N; };
// secs of play from the world's hour h on, fps frames a second: the notes as [pitch, the world's second it sounds at]
const play = (tune, h, secs, fps) => {
  const res = []; for (let f = 0; f < secs * fps; f++) { Life.T = h + f / fps / HOUR_S; Life.h = Life.T % 24; ctx.currentTime = 100 + f / fps; out = []; steps = 0; tune(1 / fps); for (const [m, at] of out) res.push([m, h * HOUR_S + at - 100]); }
  return res;
};
const c = { x: 0, y: 0, z: 0 }, p = { x: 1, y: 0, z: 0 };
const first = o => Object.keys(o)[0];
const kinds = {
  musician: () => { const o = { r: { inst: first(X.INST), tune: first(X.TUNES) } }; o.N = counted(Fest.notes(X.TUNES[o.r.tune])); return dt => Fest.tune(o, c, dt, p); },
  van: () => { IceVan.tb = null; IceVan.N = counted(Fest.notes(X.ICE)); return dt => IceVan.tune(c, dt, p); },
};
let n = 0;
for (const [k, mk] of Object.entries(kinds)) for (const day of [0, 1, 2, 5, 9, 40, 365]) for (const h of [0, 7.3, 13.1, 21.9]) {
  const H = day * 24 + h, a = play(mk(), H, 40, 60), b = play(mk(), H, 40, 23); n += a.length;
  assert.ok(a.length > 5, `${k}: there is music on day ${day} at ${h}`);
  for (let i = 1; i < a.length; i++) assert.ok(a[i][1] > a[i - 1][1] + .1, `${k}: a note sounds once, day ${day} at ${h}: ${a[i - 1]} then ${a[i]}`);
  const m = Math.min(a.length, b.length); assert.ok(Math.abs(a.length - b.length) <= 1, `${k}: as many notes at another frame rate: ${a.length}, ${b.length}`);
  for (let i = 1; i < m; i++) assert.ok(a[i][0] === b[i][0] && Math.abs(a[i][1] - b[i][1]) < .05, `${k}: the same note at another frame rate, day ${day} at ${h}: ${a[i]} and ${b[i]}`);
}
// no other walk of the game finds its step again from a time: b = floor(x / s) ... x = (b + 1) * s
const dir = new URL('../src/game/', import.meta.url);
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) { const s = fs.readFileSync(new URL(f, dir), 'utf8');
  for (const m of s.matchAll(/(\w+) = Math\.floor\(([\w.]+) \/ ([\w.]+)\)/g)) assert.ok(!s.slice(m.index, m.index + 1500).includes(`${m[2]} = (${m[1]} + 1) * ${m[3]}`), `${f}: a step found again from its time: ${m[0]}`); }
console.log(`ok: ${n} notes, each once and in turn, on 7 days of the world`);
