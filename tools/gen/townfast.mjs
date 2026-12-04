// The town planner made faster without changing a town (builds 421, 447): the running counts of the taken cells (Settle.plan resat) are
// counted again only in the rows a lot changed, from its first changed cell, and the basement passages ask only the tunnels of their 32-cell bucket (Under.lay inT).
// Here a copy of the game with the old code (the whole table summed after every lot, every tunnel and chamber of the town looked through for
// every cell) plans the same towns: the map of the town, its buildings and its underground must be the same, byte for byte.
import { game, land, seeds, many, fnv } from './lib.mjs';
// the plain way: every row's running counts again after every lot (build 447 recounts only the rows that changed, from the first changed cell)
const OLD_RESAT = "    const resat = own => { for (let z = 0; z < S; z++) rpRow(z, 0); if (!own && FACED) faced(); if (!own) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) satS[(z + 1) * W1 + x + 1] = satS[z * W1 + x + 1] + rp[z * W1 + x + 1]; };";
const END = "satS[(z + 1) * W1 + x + 1] = satS[z * W1 + x + 1] + rp[z * W1 + x + 1];\n    };\n";
const OLD_INT = '    const inT = (x, z) => this.inside({ t: U.E.concat(U.C) }, x, z);';
export async function run(R, W) {
  const old = await game({ patch: s => {
    const a = s.indexOf('    const resat = own => {\n'), b = s.indexOf(END, a);
    const c = s.indexOf('    const TI = new Map(); for (const o of U.E.concat(U.C)) {'), d = s.indexOf('    const inT = (x, z) => { const a = TI.get(', c);
    if (a < 0 || b < 0 || c < 0 || d < 0) throw new Error('the fast resat / inT are not where this test expects them (34_settle.js plan, 35_under.js lay)');
    const e = s.indexOf('\n', d) + 1, f = b + END.length;
    return s.slice(0, a) + OLD_RESAT + '\n' + s.slice(f, c) + OLD_INT + '\n' + s.slice(e);
  } });
  const hash = (K, L, s) => {
    const P = K.Settle.plan(L, s), h = fnv(); for (let i = 0; i < P.m.length; i++) h(P.m[i]);
    const j = JSON.stringify(P.bld.map(b => [b.x0, b.z0, b.x1, b.z1, b.kind, b.h, b.dir])); for (let i = 0; i < j.length; i++) h(j.charCodeAt(i));
    const U = P.ug ? K.Under.lay(P) : null; if (U) { const u = JSON.stringify([U.E.map(e => [e.ax, e.az, e.bx, e.bz, e.hin]), U.C.map(c => [c.x, c.z, c.hs, c.kind]), U.M.map(o => [o.x0, o.z0, o.how]), U.B.map(B => [B.x0, B.z0, B.Bs]), U.Q.map(Q => [Q.K, Q.ex, Q.ez])]); for (let i = 0; i < u.length; i++) h(u.charCodeAt(i)); }
    return [h.hex(), U ? U.Q.length : 0];
  };
  let n = 0, q = 0, ta = 0, tb = 0;
  for (const seed of seeds(many(2), 47)) {
    const spec = { seed, site: ['town'] }, a = land(W, spec).L, b = land(old, spec).L;
    const towns = W.Settle.over(a.T, -6000, -6000, 6000, 6000, []).filter(s => s.kind >= 1).sort((x, y) => Math.hypot(x.x, x.z) - Math.hypot(y.x, y.z)).slice(0, 3);
    for (const s of towns) {
      const sb = old.Settle.cell(b.T, s.gx, s.gz).s; if (!R.ok(sb && sb.x === s.x && sb.z === s.z, `seed ${seed}: the town of cell ${s.gx},${s.gz} stands elsewhere in the old copy`)) continue;
      let t = performance.now(); const [ha, nq] = hash(W, a, s); ta += performance.now() - t; t = performance.now(); const [hb] = hash(old, b, sb); tb += performance.now() - t;
      n++; q += nq; R.ok(ha === hb, () => `seed ${seed}: ${s.name} (kind ${s.kind}, R ${s.R}) is planned differently by the fast planner`);
    }
  }
  R.ok(n >= 2, `only ${n} towns were compared`);
  R.log(`${n} towns (${q} basement passages): the same plans, ${ta.toFixed(0)} ms against ${tb.toFixed(0)} ms with the old code`);
}
