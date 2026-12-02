// The plan critic (src/game/42_plan.js) over the houses and villas of every type: node tools/plan.test.mjs [out_dir]
// 1. houses of the current version (the current GENV.gh) keep the hard rules of architecture: every room reached from the front door, the front door
//    into a hall (not a bedroom), room to stop inside it, nobody walks through a bedroom or a bathroom, every room one lives in has a window;
//    and they grade well: few plans with any error, a high mean score;
// 2. nobody falls from an edge: in the blocks of built houses every edge one can walk to with a drop of 0.8 m has a wall or a rail;
// 3. the same options give the same plan (the critic picks among candidates, it must not depend on anything else);
// 4. prints the grades of the version before (gh 7) next to them: what the critic found there and what is left.
// With out_dir: pictures (SVG and PNG, tools/plan.view.mjs) of the worst plans of both versions.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlans } from './plan.lib.mjs';
const T = loadPlans(), { genPlan, buildHouse, HTYPES, Grade } = T, out = process.argv[2];
const AREAS = [0, 60, 120, 160, 240, 320], N = +(process.env.N || 6), HARD = ['reach', 'broken', 'entry', 'landing', 'passbed', 'passwet', 'passmaj', 'dark', 'pencil'];
const P0 = (type, floors, i, gh) => ({ type, floors, beds: 1 + i % 5, baths: 1 + i % 3, area: AREAS[i % AREAS.length], size: 1, garage: i % 4 === 0 ? 1 : 0, wings: 1, gh, gl: 6, biome: 'meadow', garden: 1, lot: [0, 900, 1600][i % 3], furnish: 0 });
const grade = gh => {
  const R = { n: 0, sum: 0, err: 0, kinds: {}, hard: [], worst: [] };
  for (const type of Object.keys(HTYPES)) for (let F = 1; F <= 3; F++) for (let i = 0; i < N; i++) {
    const P = P0(type, F, i, gh), seed = 1000 + i * 37 + F * 131, plan = genPlan(P, seed, i & 3), g = Grade.plan(plan);
    R.n++; R.sum += g.score; if (g.errs) R.err++;
    for (const q of g.list) { R.kinds[q.k] = (R.kinds[q.k] || 0) + 1; if (q.e && HARD.includes(q.k)) R.hard.push(`${type} F${F} seed ${seed}: ${Grade.TEXT[q.k]} (storey ${q.f}, ${q.t})`); }
    R.worst.push({ s: g.score, type, F, i, seed, plan, g });
  }
  R.worst.sort((a, b) => a.s - b.s); R.worst.length = 6; R.mean = R.sum / R.n;
  return R;
};
const NOW = 9, old = grade(7), now = grade(NOW);   // NOW — GENV.gh of the current build
console.log(`gh 7: ${old.n} plans, mean score ${old.mean.toFixed(1)}, ${(100 * old.err / old.n).toFixed(1)}% with errors`);
console.log(`gh ${NOW}: ${now.n} plans, mean score ${now.mean.toFixed(1)}, ${(100 * now.err / now.n).toFixed(1)}% with errors`);
for (const k of Object.keys(Grade.TEXT)) if (old.kinds[k] || now.kinds[k]) console.log(`  ${String(old.kinds[k] || 0).padStart(4)} → ${String(now.kinds[k] || 0).padStart(4)}  ${Grade.TEXT[k]}`);
let bad = 0; const say = t => { bad++; if (bad < 25) console.log('✗ ' + t); };
for (const h of now.hard) say(h);
if (now.err / now.n > .02) say(`${(100 * now.err / now.n).toFixed(1)}% of the plans have errors (at most 2%)`);
if (now.mean < 97) say(`mean score ${now.mean.toFixed(1)} (at least 97)`);
// determinism: the same options, the same plan
for (const type of ['cottage', 'villa', 'riad', 'japan', 'gulf']) { const a = JSON.stringify(genPlan(P0(type, 2, 3, NOW), 77, 1)), b = JSON.stringify(genPlan(P0(type, 2, 3, NOW), 77, 1)); if (a !== b) say(`${type}: two plans of the same options differ`); }
// the edges one falls from, in the blocks of built houses (walked from inside the front door)
let nb = 0;
for (const type of Object.keys(HTYPES)) for (let F = 2; F <= 3; F++) for (let i = 0; i < 2; i++) {
  const P = Object.assign(P0(type, F, i + 1, NOW), { furnish: 0 }), plan = genPlan(P, 500 + i * 41 + F, i & 3), w = buildHouse(plan, P), m = w.meta;
  const box = [m.ox - 2 - (plan.wl || 0), 11, m.oz - 2, m.ox + plan.W + 2 + (plan.wr || 0), w.sy - 9, m.oz + plan.D + 2 + (plan.wb || 0)];
  const fs_ = Grade.falls((x, y, z) => w.get(x, y, z), box, [m.ox + plan.door.x + 2, 11, m.oz + 2]); nb++;
  if (fs_.length) say(`${type} F${F} seed ${500 + i * 41 + F}: ${fs_.length} edges to fall from, e.g. ${fs_.slice(0, 2).map(q => `(${q[0] - m.ox}, ${q[1]}, ${q[2] - m.oz})`).join(' ')}`);
}
console.log(`${nb} built houses walked for edges to fall from`);
if (out) {
  const { planSVG, toPNG } = await import('./plan.view.mjs'), files = []; fs.mkdirSync(out, { recursive: true });
  for (const [gh, R] of [[7, old], [NOW, now]]) R.worst.forEach((w, k) => { const f = path.join(out, `worst-gh${gh}-${k}.svg`); fs.writeFileSync(f, planSVG(w.plan, w.g, { title: `${w.type}, ${w.F} storeys, seed ${w.seed}, gh ${gh}`, say: Grade.say(w.plan, w.g) })); files.push(f); });
  await toPNG(files); console.log(`pictures in ${out}`);
}
console.log(`${bad} problems`);
assert(bad === 0, 'the plans break the rules of the critic');
