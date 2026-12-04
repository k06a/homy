// The chibi voices (src/game/17_babble.js) without a browser: node tools/babble.test.mjs
// 1. every language of the game has a profile made of known sounds; a real line of the game in each of them renders into clean sound;
// 2. the same person saying the same line sounds the same every time (every device), another line or person sounds different;
// 3. the line on the screen sets the shape: syllables follow the words, a question rises, a statement falls;
// 4. the languages differ in their own ways: open syllables, closed ones, tones, stress, even morae;
// 5. the body and the mood set the voice: a child is higher than a woman, a woman than a man; fear is higher and faster, tiredness lower and slower;
// 6. it is cheap enough to render a line the moment a bubble appears.
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(ROOT, 'src/game');
const util = fs.readFileSync(path.join(dir, '00_util.js'), 'utf8');
const head = util.split('const hex2rgb')[0], langs = /const LANGS = (\[[\s\S]*?\]\]);/.exec(util)[1];
const src = fs.readFileSync(path.join(dir, '17_babble.js'), 'utf8');
const { Babble, BAB_L, BAB_V, BAB_C, BAB_T, BAB, LANGS } = new Function('store', head + `const LANGS = ${langs};` + src + '; return { Babble, BAB_L, BAB_V, BAB_C, BAB_T, BAB, LANGS };')({ get: (k, d) => d, set() {} });

// a line of the game in every language (the ru and en texts live in the code, the rest in the packs); {g:a|b} forms take the first
const EN = 'Hi! How are you today? Glad you’re here.', RU = 'Привет! Как ты сегодня? Хорошо, что ты здесь.', LC = {};
const line = l => LC[l] || (LC[l] = (l === 'en' ? EN : l === 'ru' ? RU : JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n', l + '.json'), 'utf8'))[EN]).replace(/\{g:([^|}]*)[^}]*\}/g, '$1'));
const ME = { k: 4242, sex: 'f', age: 30, role: 'a', mood: 'c' };
// pitch by autocorrelation every 10 ms (0 = silent or noisy)
const track = (a, sr) => {
  const W = Math.round(sr * .03), H = Math.round(sr * .01), out = [];
  for (let s = 0; s + W < a.length; s += H) {
    let e = 0; for (let i = 0; i < W; i++) e += a[s + i] * a[s + i]; if (Math.sqrt(e / W) < .05) { out.push(0); continue; }
    let best = 0, bl = 0;
    for (let l = Math.floor(sr / 800); l < sr / 90; l++) { let c = 0, n1 = 0, n2 = 0; for (let i = 0; i < W - l; i++) { c += a[s + i] * a[s + i + l]; n1 += a[s + i] * a[s + i]; n2 += a[s + i + l] * a[s + i + l]; } c /= Math.sqrt(n1 * n2) || 1; if (c > best) { best = c; bl = l; } }
    out.push(best > .6 ? sr / bl : 0);
  }
  return out;
};
const med = x => { const v = x.filter(Boolean).sort((a, b) => a - b); return v[v.length >> 1] || 0; };

// --- 1. profiles and a clean line in every language ---
assert.equal(LANGS.length, 27);
for (const [l] of LANGS) {
  const P = BAB_L[l]; assert.ok(P, 'a profile for ' + l);
  for (const ch of P.v + (P.h ? P.h.join('') : '')) assert.ok(BAB_V[ch], `${l}: vowel ${ch}`);
  for (const ch of P.c + P.o) assert.ok(BAB_C[ch], `${l}: consonant ${ch}`);
  if (P.t) assert.ok(BAB_T[l], `${l}: tones`);
}
const R = {};
for (const [l] of LANGS) {
  const t = line(l), b = Babble.line(t, l, ME, EN), a = b.a, sec = a.length / b.sr; let pk = 0, e = 0;
  for (const x of a) { assert.ok(Number.isFinite(x), l + ': finite'); pk = Math.max(pk, Math.abs(x)); e += x * x; }
  assert.ok(pk <= 1 && pk > .3, `${l}: the level (peak ${pk})`);
  assert.ok(sec > .8 && sec <= BAB.max + .6, `${l}: the line lasts ${sec.toFixed(2)} s`);
  assert.ok(b.S.length >= 5, `${l}: syllables ${b.S.length}`);
  assert.equal(a[0], 0, l + ': starts from silence'); assert.ok(Math.abs(a[a.length - 1]) < 1e-3, l + ': ends in silence');
  R[l] = b; console.log(l.padEnd(3), String(b.S.length).padStart(2), 'syllables', sec.toFixed(2) + ' s', b.S.map(s => s.on + s.v + s.co + (s.st ? 'ˈ' : '') + (s.p === 'c' ? ',' : s.p === 'q' ? '?' : s.p === 'x' ? '!' : s.p ? '.' : '')).join(' '));
}

// --- 2. the same everywhere, different for another line or person ---
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
assert.ok(same(Babble.line(EN, 'en', ME, EN).a, R.en.a), 'the same person and line sound the same every time');
assert.ok(!same(Babble.line(EN, 'en', ME, 'another line').a, R.en.a), 'another line, other syllables');
assert.ok(!same(Babble.line(EN, 'en', { ...ME, k: 7 }, EN).a, R.en.a), 'another person, another voice');

// --- 3. the shape of the line ---
assert.equal(Babble.count('hello'), 2); assert.equal(Babble.count('Привет'), 2); assert.equal(Babble.count('こんにちは'), 5); assert.equal(Babble.count('你好'), 2); assert.equal(Babble.count('안녕하세요'), 5);
const short = Babble.line('Hi!', 'en', ME, 'a'), long = Babble.line('Everybody here is right in their own way, interesting.', 'en', ME, 'b');
assert.ok(short.S.length <= 2 && long.S.length >= 12 && long.a.length > short.a.length * 3, 'syllables follow the words');
assert.ok(long.S.some(s => s.p === 'c'), 'a comma is a breath');
const ends = (t, k) => { const f = track(Babble.line(t, 'en', { ...ME, k }, t).a, BAB.sr).filter(Boolean); return [med(f.slice(-6)), med(f)]; };
let up = 0, down = 0; for (let k = 1; k <= 6; k++) { const [q, m] = ends('Are you coming home with us today?', k), [s, n] = ends('We are coming home with you today.', k); up += q > m * 1.08; down += s < n * .97; }
console.log('questions rising', up + '/6', '· statements falling', down + '/6');
assert.ok(up >= 5 && down >= 5, 'a question rises at the end, a statement falls');

// --- 4. the languages in their own ways ---
const many = l => { const S = []; for (let k = 0; k < 40; k++) S.push(...Babble.plan(line(l), l, k * 977 + 1, 40)); return S; };
const share = (S, f) => S.filter(f).length / S.length;
assert.ok(many('ja').every(s => !s.co || s.co === 'N'), 'Japanese syllables end in a vowel or n');
assert.ok(many('sw').every(s => !s.co), 'Swahili syllables are open');
assert.ok(share(many('de'), s => s.co) > .35 && share(many('en'), s => s.co) > .35, 'German and English close many syllables');
for (const l of ['zh', 'vi', 'th']) assert.ok(new Set(many(l).map(s => s.tn)).size === BAB_T[l].length, l + ' uses all its tones');
assert.ok(many('en').some(s => s.st) && share(many('en'), s => s.v === '@') > .15, 'English stresses and reduces');
assert.ok(!many('ja').some(s => s.st) && many('ja').some(s => s.hi), 'Japanese has a pitch accent, no stress');
const tr = many('tr'), front = new Set('ei2y'); let mixed = 0; for (let i = 1; i < tr.length; i++) if (tr[i].w === tr[i - 1].w && tr[i].i && front.has(tr[i].v) !== front.has(tr[i - 1].v)) mixed++;
assert.equal(mixed, 0, 'Turkish words keep their vowels front or back');
const rate = l => R[l].S.length / (R[l].a.length / BAB.sr);
console.log('syllables a second: ja', rate('ja').toFixed(1), '· de', rate('de').toFixed(1), '· es', rate('es').toFixed(1));
assert.ok(rate('ja') > rate('de'), 'Japanese runs faster than German');

// --- 5. the body and the mood ---
const f0 = o => med(track(Babble.line(EN, 'en', o, EN).a, BAB.sr));
const man = f0({ k: 11, sex: 'm', age: 35 }), woman = f0({ k: 11, sex: 'f', age: 35 }), kid = f0({ k: 11, sex: 'm', age: 7, role: 'k' }), gran = f0({ k: 11, sex: 'f', age: 80, role: 'o' });
console.log('pitch (Hz): man', man | 0, '· woman', woman | 0, '· child', kid | 0, '· grandmother', gran | 0);
assert.ok(kid > woman * 1.15 && woman > man * 1.5 && gran < woman && gran > man, 'small is high, big is low');
const M = mood => { const b = Babble.line(EN, 'en', { k: 11, sex: 'm', age: 35, mood }, EN); return { f: med(track(b.a, BAB.sr)), sec: b.a.length / BAB.sr }; };
const calm = M('c'), fear = M('f'), tired = M('t');
console.log('calm', JSON.stringify(calm), '· scared', JSON.stringify(fear), '· tired', JSON.stringify(tired));
assert.ok(fear.f > calm.f * 1.12 && fear.sec < calm.sec * .9, 'fear: higher and faster');
assert.ok(tired.f < calm.f * .95 && tired.sec > calm.sec * 1.1, 'tiredness: lower and slower');

// --- 6. the cost ---
for (let i = 0; i < 5; i++) Babble.line(line('ru'), 'ru', ME, i);
const t0 = performance.now(), N = 40; for (let i = 0; i < N; i++) Babble.line(line(LANGS[i % 27][0]), LANGS[i % 27][0], { ...ME, k: i }, i);
const ms = (performance.now() - t0) / N; console.log('a line renders in', ms.toFixed(1), 'ms');
assert.ok(ms < 25, 'a line is cheap to render');
console.log('babble: ok');
