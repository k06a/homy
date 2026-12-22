// Airways without a browser (src/game/77_airway.js in a Node vm): node tools/airway.test.mjs
// Over many worlds, places and moments: the planes in sight move straight at their speed and are the same when asked again, there are
// some in the sky most of the time and never a crowd, no two ever come close (crossing lines fly at different levels), the jets are
// above the turboprops and both above the clouds, and a contrail starts behind its plane, stays put along the line and fits its box budget.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, sessionStorage: stub, location: stub, addEventListener: () => 0, setInterval: () => 0, clearInterval: () => 0, setTimeout, requestAnimationFrame: () => 0, MutationObserver: stub, Image: stub, fetch: stub, performance, BUILD: { n: 0 }, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, Crash: { faces: () => new Int8Array(72).fill(1, 3, 6) }, Flare: { on() {} }, Plane: { T: () => null }, Town: { ready: () => 1 }, Sfx: { play() {} }, Sky: { dc: [1, .9, .8] },
  Wind: { u: new Float32Array([.6, .8, 1, 0]), at() { return { x: this.u[0], z: this.u[1], s: this.u[2] }; } },   // (one wind everywhere: Wind.at of 22_wind.js)
  Wx: { clock: () => 0, humid: () => 1, ambient: () => [.5, .5, .6], hides: () => false }, MAT: { glow: 15 }, EYE: 1.6 });
const src = f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8');
const air = src('38_air'), lines = air.split('\n').find(s => s.startsWith('const AIR_LINES')), ter = src('31_terrain'), h2 = ter.slice(ter.indexOf('function hash2'), ter.indexOf('function vnoise'));
vm.runInContext(VM_FAST + src('00_util') + '\n' + h2 + '\n' + src('24_mote') + '\n' + lines + '\n' + src('77_airway') + '\nglobalThis.X = { Airway, SKY, hash2 };', ctx);
const { Airway, SKY } = ctx.X;
let bad = 0; const fail = m => { if (bad++ < 20) console.log('FAIL', m); };
let n = 0, empty = 0, most = 0, near = 1e9, jets = 0, props = 0, trailMax = 0, sum = 0;
const R = (s => () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296)(7);
for (let w = 0; w < 40; w++) {
  const T = { s: 20261100 + w * 7 };
  for (let k = 0; k < 60; k++) {
    const e = { x: (R() - .5) * 400000, y: 80, z: (R() - .5) * 400000 }, t = R() * 1e6;
    const a = Airway.find(T, e, t).map(c => ({ ...c })), b = Airway.find(T, e, t).map(c => ({ ...c })), c1 = Airway.find(T, e, t + 1).map(c => ({ ...c }));
    n++; if (!a.length) empty++; most = Math.max(most, a.length); sum += a.length;
    if (JSON.stringify(a.map(c => [c.x, c.y, c.z])) !== JSON.stringify(b.map(c => [c.x, c.y, c.z]))) fail('not the same when asked again');
    for (const c of a) {
      const d = c1.find(q => q.L.id === c.L.id && q.n === c.n);
      if (d && Math.abs(Math.hypot(d.x - c.x, d.z - c.z) - c.L.v) > 1e-3 * c.L.v) fail(`plane ${c.L.id}/${c.n} jumps ${Math.hypot(d.x - c.x, d.z - c.z)} in a second at ${c.L.v}`);
      if (Math.abs(Math.atan2(Math.sin(c.yaw - Math.atan2(c.L.dx, c.L.dz)), Math.cos(c.yaw - Math.atan2(c.L.dx, c.L.dz)))) > 1e-6) fail('heading off the line');
      if (Math.hypot(c.x - e.x, c.z - e.z) > SKY.R * 1.01) fail('a plane out of range');
      if (c.L.ty === 'jet') { jets++; if (c.y < 1400) fail('a jet below 1400: ' + c.y); } else { props++; if (c.y < 800 || c.y >= 1400) fail('a turboprop at ' + c.y); }
      for (const q of a) if (q !== c) near = Math.min(near, Math.hypot(q.x - c.x, (q.y - c.y) * 4, q.z - c.z));
    }
    // the contrails of the jets: behind the plane, within the budget, the same puffs a moment later (they stay put along the line)
    const Tr = Airway.trail; Tr.begin(e.x, e.y, e.z);
    for (const c of a) if (c.L.ty === 'jet') {
      const m0 = Tr.n; Airway.contrail(c, e, Tr); trailMax = Math.max(trailMax, Tr.n - m0);
      if (Tr.n === m0) fail('a jet without a contrail in humid air');
      // split at a place along the line into the old part (built now and then) and the young one (every frame): the same puffs
      const m1 = Tr.n, cut = c.s - c.L.v * (SKY.A[1] + .3); Airway.contrail(c, e, Tr, -Infinity, cut); Airway.contrail(c, e, Tr, cut, Infinity);
      if (Tr.n - m1 !== m1 - m0 && Tr.n < Tr.max) fail(`the old and the young part of a contrail: ${Tr.n - m1} puffs, not ${m1 - m0}`);
      Tr.n = m1;
    }
  }
}
// a puff is where it was: the trail of one plane, built at two moments, shares its old puffs
{
  const T = { s: 5 }; let c = null, e = null, t = 0;
  for (let k = 0; k < 400 && !c; k++) { e = { x: k * 3000, y: 80, z: 0 }; t = k * 37; c = Airway.find(T, e, t).find(q => q.L.ty === 'jet'); }
  const Tr = Airway.trail, grab = () => { const out = new Set(); for (let i = 0; i < Tr.n; i++) { const s = i * 24 * 8, I = Tr.i16; out.add(Math.round((I[s] + I[s + 8]) / 8) + ',' + Math.round((I[s + 2] + I[s + 10]) / 8)); } return out; };   // the middle of a puff, in whole cells (it grows and sinks a little)
  ctx.Wind.u[0] = 0; ctx.Wind.u[1] = 0; Tr.begin(e.x, e.y, e.z); Airway.contrail({ ...c }, e); const A = grab();
  const c2 = { ...c, s: c.s + .05 * c.L.v }; Tr.begin(e.x, e.y, e.z); Airway.contrail(c2, e); const B = grab();
  let same = 0; for (const k of A) if (B.has(k)) same++;
  if (same < A.size * .5) fail(`the contrail moved with the plane: ${same} of ${A.size} puffs stayed`);
}
console.log(`${n} looks: ${(sum / n).toFixed(2)} planes in sight on average (${jets} jets, ${props} turboprops), the sky empty in ${(100 * empty / n).toFixed(0)}%, at most ${most}; the closest pair ${near.toFixed(0)} cells apart (heights ×4); the longest contrail ${trailMax} boxes`);
if (sum / n < .6 || sum / n > 4) fail('traffic out of range: ' + (sum / n).toFixed(2));
if (most > 10) fail('a crowd in the sky: ' + most);
if (near < 450) fail('two planes too close: ' + near.toFixed(0));
if (trailMax > SKY.trail) fail('a contrail over its budget: ' + trailMax);
if (bad) { console.log(bad, 'failures'); process.exit(1); }
console.log('✓ airways: straight, steady, the same everywhere, apart, with contrails that stay put');
