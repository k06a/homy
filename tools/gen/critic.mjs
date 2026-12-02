// The plan critic (42_plan.js Grade.plan) grades the tries of a house (40_house.js genPlan) and of a villa (41_villa.js); its costs are ≥ 0,
// so a try whose own penalty is no better than the best cost so far cannot win and is not graded. Here a copy of the game that grades
// every try and builds every try to the end (no cut in tryPlan) picks the same plan, for every house type and many option sets, and the critic runs far fewer times.
import { game, fnv } from './lib.mjs';
export async function run(R, W) {
  const all = await game({ patch: s => {
    const a = '        if (p.pen >= bc) continue;\n', b = "if (!b || p.pen < cost(b) && cost(p) < cost(b)) b = p;";
    if (!s.includes(a) || !s.includes(b)) throw new Error('the bound of the critic is not where this test expects it (40_house.js genPlan, 41_villa.js gen)');
    const c = 'tryPlan(Q, seed + i * 7919, kind, type, bc)', d = 'tryPlan(Q, seed + i * 7919, kind, type, b ? b.pen : Infinity)';
    if (!s.includes(c) || !s.includes(d)) throw new Error('the cut of the tries is not where this test expects it (40_house.js genPlan)');
    return s.replace(a, '').replace(b, 'if (!b || cost(p) < cost(b)) b = p;').replace(c, 'tryPlan(Q, seed + i * 7919, kind, type)').replace(d, 'tryPlan(Q, seed + i * 7919, kind, type)');
  } });
  const count = K => { const g = K.Grade, f = g.plan; let n = 0; g.plan = function (...a) { n++; return f.apply(this, a); }; return () => n; };
  const n1 = count(W), n0 = count(all), types = Object.keys(W.HTYPES), N = Math.max(6, Math.round(+(process.env.SEEDS || 12) * (process.env.FULL ? 4 : 1)));
  let cases = 0;
  for (let s = 1; s <= N; s++) for (const type of types) {
    const P = { type, floors: 1 + s % 3, beds: 1 + s % 4, baths: 1 + s % 2, garage: s % 4 === 0 ? 1 : 0, area: s % 5 ? 60 + (s * 37) % 260 : 0, wings: s % 3 ? 1 : 0, gh: 8 + s % 3, style: 'any', roof: 'any' };
    const h = K => { const p = K.genPlan(Object.assign({}, P), s * 1013, s & 3), f = fnv(), j = JSON.stringify(p); for (let i = 0; i < j.length; i++) f(j.charCodeAt(i)); return f.hex(); };
    cases++; R.ok(h(W) === h(all), () => `type ${type}, seed ${s * 1013}, ${JSON.stringify(P)}: another plan wins when every try is graded`);
  }
  R.ok(n1() < n0() * .6, () => `the bound saves too little: the critic ran ${n1()} times instead of ${n0()}`);
  R.log(`${cases} houses: the same plan, the critic ran ${n1()} times instead of ${n0()}`);
}
