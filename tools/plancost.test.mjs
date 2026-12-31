// What a manoeuvre search costs (Plan.gen, RS: 73_plan.js, 73_rs.js), without a page: node tools/plancost.test.mjs
// The search took a third of the frame of a town with a taxi and made half of its garbage (2026-12-03), for two reasons this test holds:
//  1. the Reeds–Shepp words: flat numbers, each word joins the two poses it was asked for, a word driven pose by pose (RS.walk) passes
//     the very poses RS.sample gives, stops at the first that does not fit, and its quick look passes a part of them;
//  2. the scenes of tools/plancost.lib.mjs: each ends as written down, and costs no more work (Plan.work: bodies set against the room,
//     not a clock) than written down. A cheaper search lowers the numbers;
//  3. a search makes little: under 20 KB of objects a pose looked at (it was 150 KB: the loop ran inside the generator, unoptimised,
//     every number of it an object, and every shot at the goal built arrays of poses to throw away);
//  4. a search in slices (as Pilot.job runs it over frames) finds the way of the search at once, and a slice is small by what it costs (PLAN_SLICE
//     bodies set against the room and the one pose it ends in), not by its poses: 256 poses among walls held a frame for 10 to 60 ms.
//  5. a search told that one way is held (o.not: Pilot.man ran into something there) begins the other way, and still gets to the goal.
import assert from 'node:assert';
import { loadPlan, run, made, SCENES, car } from './plancost.lib.mjs';
const T = loadPlan(), { Plan, RS } = T;

// 1
{ let seed = 12345, words = 0; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 400; i++) {
    const x0 = rnd() * 40 - 20, z0 = rnd() * 40 - 20, y0 = rnd() * 6.28 - 3.14, x1 = rnd() * 40 - 20, z1 = rnd() * 40 - 20, y1 = rnd() * 6.28 - 3.14, r = 8 + rnd() * 20;
    const n = RS.fillAt(x0, z0, y0, x1, z1, y1, r), W = []; assert(n > 0 && n <= 48, 'words ' + n); for (let j = 0; j < n; j++) W.push(RS.word(j));
    for (let j = 0; j < n; j++) {
      const w = W[j], P = RS.sample(w, x0, z0, y0, r, .5), e = P[P.length - 1]; words++;
      assert(Math.hypot(e.x - x1, e.z - z1) < 1e-6 * r + 1e-6 && Math.abs(Math.sin((e.y - y1) / 2)) < 1e-6, `the word ${w.w} [${w.l}] does not end on its goal`);
      const V = []; assert(RS.walk(w.w, w.l, 0, w.l.length, x0, z0, y0, r, .5, (x, z, y) => { V.push(x, z, y); }) === true);
      assert.strictEqual(V.length, P.length * 3); for (let k = 0; k < P.length; k++) assert(V[3 * k] === P[k].x && V[3 * k + 1] === P[k].z && V[3 * k + 2] === P[k].y, 'walk and sample part');
      let c = 0; assert(RS.walk(w.w, w.l, 0, w.l.length, x0, z0, y0, r, .5, () => ++c < 3) === (P.length < 3)); assert.strictEqual(c, Math.min(3, P.length), 'a walk goes on after a pose that does not fit');
      let q = 0; RS.walk(w.w, w.l, 0, w.l.length, x0, z0, y0, r, .5, (x, z, y) => { const k = 6 * ++q - 1; assert(x === P[k].x && z === P[k].z && y === P[k].y, 'the quick look is not every sixth pose'); }, 6); assert.strictEqual(q, Math.floor(P.length / 6));
    }
    const best = Math.min(...W.map(w => RS.len(w))); assert(Math.abs(best - RS.best(...RS.local(x0, z0, y0, x1, z1, y1, r))) < 1e-12 && best * r >= Math.hypot(x1 - x0, z1 - z0) - 1e-6, 'the shortest word');
  }
  console.log(`Reeds–Shepp: ${words} words end on their goals; a walk passes the poses of sample`); }

// 2 (the numbers of the day the search was made cheap; ways: the digest of the poses, the same search gives the same way)
const LIM = { open: [1, 143], round: [1, 1581435], deadend: [0, 2032244], behind: [1, 28805], park: [1, 365014], shut: [0, 586187], busround: [1, 114928], nose: [1, 2230] };
const R = {};
for (const name of Object.keys(SCENES)) {
  const r = R[name] = run(T, name), l = LIM[name]; console.log(`${name.padEnd(9)} ${r.ok ? 'found' : 'none '}  poses ${String(r.n).padStart(6)}  shots ${String(r.shots).padStart(5)}  words driven ${String(r.walked).padStart(6)}  work ${String(r.work).padStart(8)}`);
  assert.strictEqual(+r.ok, l[0], `${name}: ${r.ok ? 'a way where none is' : 'no way found'}`);
  assert(r.work <= l[1], `${name}: the search costs ${r.work} bodies set against the room, more than ${l[1]}`);
  assert.strictEqual(run(T, name).dig, r.dig, name + ': the same search gave another way');
}

// 3
for (const name of ['round', 'park', 'shut']) {
  const M = await made(() => run(T, name)), per = M.bytes / M.r.n; console.log(`${name}: ${(M.bytes / 1048576).toFixed(0)} MB made, ${(per / 1024).toFixed(1)} KB a pose  (${M.top.map(e => e[0] + ' ' + Math.round(e[1] / 1048576)).join(', ')})`);
  assert(per < 20 * 1024, `${name}: a search makes ${(per / 1024).toFixed(1)} KB a pose looked at (${M.top[0][0]} most of it)`);
}

// 4
for (const name of ['park', 'behind', 'round', 'busround']) {
  const S = SCENES[name](), G = Plan.gen(S.c, S.g[0], S.g[1], S.g[2], Object.assign({ cones: S.cones, R: 40 }, S.o)); let r, top = 0;
  do { const w = Plan.work; r = G.next(); top = Math.max(top, Plan.work - w); } while (!r.done);
  assert(top <= 800, `${name}: a slice of ${top} bodies set against the room`);
  let dig = 0; for (const p of r.value.P) dig = (dig * 31 + Math.round(p.x * 1000) * 7 + Math.round(p.z * 1000) * 13 + Math.round(p.y * 1000)) % 1000000007;
  assert.strictEqual(dig, R[name].dig, name + ': in slices another way');
}
// 5
{ const said = [];
  for (const name of ['open', 'round', 'park', 'behind', 'nose']) { const S = SCENES[name](), first = not => { const G = Plan.gen(S.c, S.g[0], S.g[1], S.g[2], Object.assign({ cones: S.cones, R: 40 }, S.o, { not })); let r; do r = G.next(); while (!r.done); return r.value && r.value.P[1].dir; };
    const d = first(0); assert(d, name); for (const not of [1, -1]) { const e = first({ d: not, tab: [[not, 1]] }); assert(e == null || e === -not, `${name}: held going ${not > 0 ? 'on' : 'back'}, the plan goes that way again`); said.push(e == null ? 0 : 1); } }
  assert(said.reduce((a, b) => a + b) >= 8, 'the other way is found: ' + said); console.log(`held one way, the plan begins the other way: ${said.reduce((a, b) => a + b)} of ${said.length} found`); }
console.log('ok');
