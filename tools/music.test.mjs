// The score generator (src/game/16_music.js) without sound: node tools/music.test.mjs
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game');
const util = fs.readFileSync(path.join(dir, '00_util.js'), 'utf8').split('const hex2rgb')[0];   // the random number helpers only
const src = fs.readFileSync(path.join(dir, '16_music.js'), 'utf8');
const { Music, MU_CH } = new Function('store', 'setInterval', util + src + '; return { Music, MU_CH };')({ get: (k, d) => d, set() {} }, () => 0);
const MOODS = { home: { home: 1, night: 0, fly: 0, town: 0, bio: 'meadow' }, out: { home: 0, night: 0, fly: 0, town: 0, bio: 'meadow' }, town: { home: 0, night: 0, fly: 0, town: 1, bio: 'sakura' },
  night: { home: 0, night: 1, fly: 0, town: 0, bio: 'snow' }, fly: { home: 0, night: 0, fly: 1, town: 0, bio: 'tropic' } };
const RANGE = [[50, 86], [55, 96], [55, 96], [36, 72], [72, 110]], MAJOR = [0, 2, 4, 5, 7, 9, 11];
const stat = {};
for (const seed of [1, 7, 20261129, -5]) for (const [name, m] of Object.entries(MOODS)) {
  Music.seed = seed; const st = stat[name] || (stat[name] = { notes: 0, lead: 0, rest: 0, bars: 0 }); let prev = '';
  for (let n = 0; n < 400; n++) {
    const P = Music.phrase(n, m), js = JSON.stringify(P);
    assert.equal(js, JSON.stringify(Music.phrase(n, m)), 'the same phrase twice');   // deterministic
    assert.notEqual(js, prev, 'two equal phrases in a row'); prev = js;
    assert.ok(P.bpm >= 60 && P.bpm <= 98, 'a walking tempo');
    const lead = P.ev.filter(e => e.l === 1);
    st.gr = st.gr || []; if (st.gr[st.gr.length - 1] !== P.groove) st.gr.push(P.groove);
    for (const e of P.ev) {
      if (e.l === 5) { assert.ok(e.p >= 0 && e.p <= 2 && e.v > 0 && e.v < .06 && e.t >= 0 && e.t < 8, 'percussion'); continue; }
      assert.ok(e.p >= RANGE[e.l][0] && e.p <= RANGE[e.l][1], `layer ${e.l} pitch ${e.p} (${name})`);
      assert.ok(e.t > -.1 && e.t < 8 && e.v > 0 && e.v <= .09, 'time and loudness');
      const pc = ((e.p - P.key) % 12 + 12) % 12;
      assert.ok(P.chs[e.b] === 7 ? pc !== 5 : MAJOR.includes(pc), `note ${pc} outside the key in chord ${P.chs[e.b]}`);   // nothing sour: the major scale, or its lydian colour over chord 7
    }
    if (lead.length) { const last = lead[lead.length - 1], pc = ((last.p - P.key) % 12 + 12) % 12; st.land = (st.land || 0) + MU_CH[P.chs[last.b]][1].slice(0, 3).includes(pc); st.ph = (st.ph || 0) + 1; }
    st.notes += P.ev.length; st.lead += lead.length; st.rest += !lead.length; st.bars += 2;
    for (let i = 1; i < lead.length; i++) assert.ok(Math.abs(lead[i].p - lead[i - 1].p) <= 9, 'no wild leaps in the melody');
  }
}
for (const [k, s] of Object.entries(stat)) {
  console.log(k.padEnd(6), 'notes per bar', (s.notes / s.bars).toFixed(1), '· melody notes per bar', (s.lead / s.bars).toFixed(2), '· silent phrases', Math.round(s.rest / s.bars * 200) + '%', '· grooves', s.gr.slice(0, 12).join(''), '· lands on a chord tone', Math.round(s.land / s.ph * 100) + '%');
  assert.ok(s.rest / s.bars * 2 < .25, 'the melody keeps going');
  assert.ok(s.notes / s.bars > 10, 'the music flows');
  assert.ok(s.gr.length >= 4 * 400 / 24 - 4, 'the groove changes every six sections, never to the same one');
  assert.ok(s.land / s.ph > .85, 'phrases end on a chord tone');
}
// different worlds sing different pieces
Music.seed = 1; const a = JSON.stringify(Music.phrase(0, MOODS.home)); Music.seed = 2; assert.notEqual(a, JSON.stringify(Music.phrase(0, MOODS.home)));
console.log('music: ok');
