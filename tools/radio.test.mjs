// The car radio's composer and the horn's voices (src/game/78_radio.js) without sound: node tools/radio.test.mjs
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game');
const util = fs.readFileSync(path.join(dir, '00_util.js'), 'utf8').split('const hex2rgb')[0];   // the random number helpers only
const hash = /function hash2[\s\S]*?\n}\n/.exec(fs.readFileSync(path.join(dir, '31_terrain.js'), 'utf8'))[0];
const src = fs.readFileSync(path.join(dir, '78_radio.js'), 'utf8');
const { Radio, Horn, RADIO_ST, RADIO_G, JAM_V } = new Function('store', 'setInterval', 'tr', 'JAM_V', util + hash + src + '; return { Radio, Horn, RADIO_ST, RADIO_G, JAM_V };')({ get: (k, d) => d, set() {} }, () => 0, (a, b) => b, {});
for (const g of Object.values(RADIO_G)) for (const v of [g.cv, g.bv, g.pad, ...g.lv].filter(Boolean)) assert.ok(JAM_V[v] || ['pluck', 'keys', 'twang', 'harp', 'bow', 'reed', 'flute', 'wood'].includes(v), 'a known voice: ' + v);
const H0 = 494000;   // an hour of 2026
for (let si = 0; si < RADIO_ST.length; si++) {
  const S = RADIO_ST[si], G = RADIO_G[S.g]; let songs = 0, bars = 0, lead = 0, out = 0, notes = 0, tempo = [];
  for (let h = H0; h < H0 + 3; h++) {
    const L = Radio.hour(si, h);
    // the hour is filled: songs one after another, the last one cut by the pips
    assert.ok(L[0].t0 < 5 && L[L.length - 1].t0 + L[L.length - 1].D > 3593 - 3, 'songs fill the hour');
    for (let i = 1; i < L.length; i++) assert.ok(L[i].t0 > L[i - 1].t0 + L[i - 1].D, 'songs do not overlap');
    for (const s of L) {
      const P = Radio.plan(si, h, s.j); songs++; tempo.push(P.bpm);
      assert.equal(JSON.stringify(P.bars), JSON.stringify(Radio.pl.delete(si + ':' + h + ':' + s.j) && Radio.plan(si, h, s.j).bars), 'the same song twice');
      assert.ok(P.bpm >= G.bpm[0] && P.bpm <= G.bpm[1]);
      assert.ok(s.D > 40 && s.D < 240, 'a song of 40 s to 4 min: ' + s.D.toFixed(0));
      for (let b = 0; b < P.bars.length; b++) {
        const ev = Radio.bar(P, b); bars++; notes += ev.length;
        assert.equal(JSON.stringify(ev), JSON.stringify(Radio.bar(P, b)), 'the same bar twice');
        for (const e of ev) {
          assert.ok(e[3] >= 0 && e[3] < P.bpb && e[4] > 0 && e[5] > 0 && e[5] < 1.6, 'time, length and loudness of ' + e);
          if (e[0] === 'd') continue;
          assert.ok(e[2] >= 30 && e[2] <= 100, 'pitch ' + e[2]);
          if (e[0] === 'l') { lead++; const pc = ((e[2] - P.tonic) % 12 + 12) % 12; if (!P.sc.includes(pc)) out++; }
        }
      }
    }
  }
  console.log(`${S.f} ${S.g.padEnd(7)} songs/h ${(songs / 3).toFixed(1)} · bpm ${Math.min(...tempo)}-${Math.max(...tempo)} · notes per bar ${(notes / bars).toFixed(1)} · melody notes per bar ${(lead / bars).toFixed(2)}`);
  assert.equal(out, 0, 'the melody stays in the key');
  assert.ok(lead / bars > .8, 'there is a tune');
}
// any moment maps to exactly one piece, and moments inside one bar map to the same bar: a radio switched on at any time is in step
for (let k = 0; k < 4000; k++) {
  const si = k % RADIO_ST.length, T = H0 * 3600 + k * 7.37, q = Radio.at(si, T);
  assert.ok(q.t0 <= T + 1e-6 && T < q.t1 && q.t1 - q.t0 < 9, `segment ${q.k} ${q.t0} ${T} ${q.t1}`);
  if (q.k === 'bar') { const r = Radio.at(si, (q.t0 + q.t1) / 2); assert.equal(r.b, q.b); assert.equal(r.t0, q.t0); }
}
// stepping from any start runs through the same chain of segments
for (const si of [0, 3]) {
  const T0 = H0 * 3600 + 1234.5, A = [];
  for (let t = T0; t < T0 + 300;) { const q = Radio.at(si, t); A.push(q.t1); t = q.t1; }
  for (let t = T0 + 97.3; t < T0 + 300;) { const q = Radio.at(si, t); assert.ok(A.includes(q.t1), 'the same bar lines'); t = q.t1; }
}
// stations differ, songs differ
assert.notEqual(Radio.plan(0, H0, 0).bpm + ':' + Radio.plan(0, H0, 0).tonic, Radio.plan(1, H0, 0).bpm + ':' + Radio.plan(1, H0, 0).tonic);
// the horn: every car its own pair of notes, buses deeper, bicycles ring
const car = s => Horn.spec({ id: 'car', seed: s }), a = car(1), b = car(2);
assert.ok(a.k === 'tone' && a.f.length === 2 && a.f[0] !== b.f[0] && a.f[0] > 300 && a.f[0] < 500);
assert.ok(Horn.spec({ id: 'car_bus', seed: 3 }).f[0] < 250 && Horn.spec({ id: 'bicycle' }).k === 'bell' && Horn.spec({ id: 'horse' }).k === 'horse');
assert.equal(Radio.has({ id: 'car_van' }), true); assert.equal(Radio.has({ id: 'bicycle' }), false);
console.log('radio: ok');
