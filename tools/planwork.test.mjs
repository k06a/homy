// The plan of a town made by a worker for the page: node tools/planwork.test.mjs   (SEEDS=n worlds, default 2)
// Nothing is built on the main thread (docs/ARCHITECTURE.md), and the plan of a town was the largest build left there: 0.8 s of 12 on a
// phone that drove into a town. A worker makes it now and sends it (Settle.ask → Settle.wplan → Settle.pgot). A plan holds block ids,
// and the palettes of the page and of a worker differ, so the worker plans in the PAGE's ids. Here a "page" and a "worker" are two
// lands of one world whose palettes were deliberately grown apart before anything is planned. Checked for the settlements round the home:
//   same     the plan that came from the worker is, value for value, the plan the page makes itself (an id of the worker's palette
//            anywhere in it would show); it crossed as a structured clone; its land, its settlement, its districts are the page's
//   with     what the page works out of a plan at its first look came with it (the car net, the sewers, the census, the walkers' net),
//            the same as the page makes in another order; the frames of the dwellings answer as before the crossing
//   colours  the colours the page had not met got on the page the ids the worker assumed; the tables of the land (trees, made
//            ground) are those the page's own planning leaves
//   columns  block columns of the town drawn from that plan are the columns of the page's own plan
//   worker   the worker's own plan of that town is untouched, made again it is the same; a plan of its own that was half made goes on
//            from where it stood and comes out the same
//   grew     a palette that grew while the worker planned: the plan is let go, asked again it fits, and is the plan of a page with
//            that palette
//   back     a worker that failed hands the town back (the page makes the plan); a plan the page made meanwhile stays
import { game, world } from './critics/lib.mjs';
import { seeds, colHash } from './gen/lib.mjs';
import { dig } from './plandig.mjs';
import { GW } from './genv.mjs';
const W = await game(), S = W.Settle, N = +process.env.SEEDS || 2, KIND = ['village', 'town', 'city'];
const SITES = [['town'], ['town', 'river'], ['town', 'sea']];
let bad = 0, checks = 0; const fail = m => { bad++; console.log('✗ ' + m); }, ok = (c, m) => { checks++; if (!c) fail(m); return c; };
const junk = (L, tag, n) => { for (let i = 0; i < n; i++) L.bid(W.MAT.plain, '#' + tag + i.toString(16).padStart(4, '0')); };
const sig = P => { const o = {}; for (const k of Object.keys(P).sort()) if (!/^(L|s|zoneAt|_pk)$/.test(k)) o[k] = k === '_hnav' && P._hnav ? Object.assign({}, P._hnav, { byFn: null }) : k === 'urb' && P.urb ? { rc: P.urb.rc, c: P.urb.c, old: P.urb.old } : P[k]; return dig(o); };   // (all but what does not cross, Settle.wplan; the parts in one order)
const eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
// what the page works out of a plan at its first look (it comes with a worker's plan), the frames of the dwellings put to sleep and
// woken (the same keys in the same order as after a crossing)
const with_ = (P, s) => { const G = W.G; G.Urban.net(P); G.Under.lay(P); G.Folk.pop(P, s); G.Folk.nav(P); for (const b of P.bld) { G.Dwell.sleep(b.dw); G.Dwell.wake(b.dw); } return P; };
let seq = 1000, needs = 0, towns = 0, dwn = 0;
const job = (page, wk, gx, gz) => { const m = { t: 'plan', j: ++seq, gx, gz, pal: page.L.pal.slice(1) }; return structuredClone(S.wplan(wk.L, m)); };
const give = (page, s, a) => { const q = { j: a.j, s, L: page.L, pid: page.L.pid, n: 1, t: 0, bad: 0 }; s.pq = q; S.wq.set(a.j, q); S.pgot(a); return q; };

for (const [i, seed] of seeds(N, 91).entries()) {
  const site = SITES[i % SITES.length], mk = (tag, n) => { const K = world(W, seed, { spec: { site, gw: GW } }); K.T.q = 0; K.T.at(0, 0); junk(K.L, tag, n); return K; };
  const A = mk('aa', 37), C = mk('aa', 37), B = mk('bb', 91), g0 = Math.floor(A.T.lx / 2 / W.ST_G), cells = [];
  for (let gz = -1; gz <= 1; gz++) for (let gx = g0 - 1; gx <= g0 + 1; gx++) if (S.cell(A.T, gx, gz).s) cells.push([gx, gz]);
  cells.sort((a, b) => S.cell(A.T, b[0], b[1]).s.kind - S.cell(A.T, a[0], a[1]).s.kind); cells.length = Math.min(cells.length, 4);
  for (const [n, [gx, gz]] of cells.entries()) {
    const sA = S.cell(A.T, gx, gz).s, sB = S.cell(B.T, gx, gz).s, sC = S.cell(C.T, gx, gz).s, who = `${A.id} ${KIND[sA.kind]} ${sA.name}`; towns++;
    const PA = S.plan(A.L, sA); W.G.Urban.net(PA); W.G.Under.lay(PA); W.G.Folk.pop(PA, sA); W.G.Folk.nav(PA); const fr0 = PA.bld.map(b => b.dw ? [String(b.dw.pt(3, 2)), String(b.dw.rect(1, 1, 4, 5)), b.dw.st ? String(b.dw.st.rect(1, 2, 3, 4)) : ''].join() : ''); for (const b of PA.bld) { W.G.Dwell.sleep(b.dw); W.G.Dwell.wake(b.dw); }   // (the frames put to sleep and woken: the same keys in the same order as after a crossing; fr0: what they answered before)
    // (what the page works out of a plan at its first look, in an order of its own: it comes with the plan)
    const dA = sig(PA);
    const PB = S.plan(B.L, sB), dB = sig(PB);
    // ---- same, colours ----
    const a = job(C, B, gx, gz), n0 = C.L.pal.length; needs += a.need.length;
    ok(a.P && a.n0 === n0, `${who}: the worker gave no plan`);
    give(C, sC, a);
    const PC = sC.plan;
    if (!ok(PC && PC === a.P, `${who}: the plan of the worker did not become the plan of the page`)) continue;
    ok(PC.L === C.L && PC.s === sC && sC.pq === null && !sC.pj, `${who}: the plan that came is not tied to the page's land and settlement`);
    ok(sig(PC) === dA, `${who}: the plan from the worker differs from the plan the page makes (${Object.keys(PA).filter(k => !/^(L|s|urb|_pk|zoneAt)$/.test(k) && dig(PA[k]) !== dig(PC[k])).join(' ')})`);
    ok(C.L.pal.length === A.L.pal.length && eq(C.L.pal.map(String), A.L.pal.map(String)), `${who}: the page's palette after the worker's plan is not the palette after its own (${C.L.pal.length} and ${A.L.pal.length} colours)`);
    ok(eq(Array.from(C.L.nat), Array.from(A.L.nat)) && eq(Array.from(C.L.made), Array.from(A.L.made)), `${who}: the land's tables of trees and made ground differ from those the page's own plan leaves`);
    { let n = 0, d = 0; for (const [i, b] of PC.bld.entries()) { const y = b.dw; if (!fr0[i]) { if (y) d++; continue; } n++; if (!y || typeof y.pt !== 'function' || [String(y.pt(3, 2)), String(y.rect(1, 1, 4, 5)), y.st ? String(y.st.rect(1, 2, 3, 4)) : ''].join() !== fr0[i]) d++; }
      ok(!d, `${who}: the frames of ${d} of ${n} dwellings answer differently after the crossing`); dwn += n; }
    ok(!!PC.folk === !!PA.folk && !!PC.net === !!PA.net && PC.ugL !== undefined && (!PC._hnav || PC._hnav.byFn === W.G.Urban.bypass), `${who}: the plan came without its people, its car net or its sewers`);
    ok(S.lru.includes(sC), `${who}: the plan that came is not among the kept plans`);
    if (PA.zoneAt) { let z = 0; for (let k = 0; k < 200; k++) { const x = (k * 37) % PA.S, y = (k * 91) % PA.S; if (PA.zones.indexOf(PA.zoneAt(x, y)) !== PC.zones.indexOf(PC.zoneAt(x, y))) z++; } ok(typeof PC.zoneAt === 'function' && !z, `${who}: the districts of the plan that came answer differently at ${z} of 200 cells`); }
    // ---- columns ----
    if (n < 2) { let d = 0; const cx = Math.floor(sA.x / 16), cz = Math.floor(sA.z / 16); for (const [dx, dz] of [[0, 0], [1, 0], [0, 2], [-2, -1], [3, 3]]) if (colHash(A.L, cx + dx, cz + dz).hex() !== colHash(C.L, cx + dx, cz + dz).hex()) d++; ok(!d, `${who}: ${d} of 5 columns drawn from the worker's plan differ from the page's`); }
    // ---- worker ----
    ok(sB.plan === PB && sig(PB) === dB, `${who}: the worker's own plan was touched by the plan it made for the page`);
    sB.plan = null; ok(sig(S.plan(B.L, sB)) === dB, `${who}: the worker's own plan, made again after the job, is another plan`);
    if (n === 0) {
      sB.plan = null; for (let k = 0; k < 4; k++) S.step(B.L, sB, 0);
      const pj = sB.pj, at = pj && pj.n;
      ok(pj && S.pj === pj, `${who}: (test) no half-made plan to set aside`);
      const a2 = job(C, B, gx, gz);
      for (const b of a2.P ? a2.P.bld : []) W.G.Dwell.wake(b.dw); if (a2.P && a2.P._hnav) a2.P._hnav.byFn = W.G.Urban.bypass;
      ok(a2.P && !a2.need.length && sig(a2.P) === dA, `${who}: asked again with a half-made plan of the worker's own the answer is another plan`);
      ok(sB.pj === pj && S.pj === pj && pj.n === at && !sB.plan, `${who}: the worker's half-made plan was not put back as it stood`);
      ok(sig(S.plan(B.L, sB)) === dB, `${who}: the worker's half-made plan, brought to its end after the job, is another plan`);
      // ---- grew ----
      const D = mk('aa', 37), R = mk('aa', 37), sD = S.cell(D.T, gx, gz).s, sR = S.cell(R.T, gx, gz).s;
      const a3 = job(D, B, gx, gz); D.L.bid(W.MAT.plain, '#cc0001'); R.L.bid(W.MAT.plain, '#cc0001');
      const ag = S.again | 0, q = give(D, sD, a3);
      ok(a3.need.length && !sD.plan && (S.again | 0) === ag + 1 && sD.pq === q && !q.bad, `${who}: a plan in ids the page gave away meanwhile was taken (or the page had no new colour: ${a3.need.length})`);
      const a4 = job(D, B, gx, gz); give(D, sD, a4);
      ok(!a4.need.length && sD.plan && sig(sD.plan) === sig(with_(S.plan(R.L, sR), sR)), `${who}: asked again after the palette grew the plan does not fit the page`);
      // ---- back ----
      const E = mk('aa', 37), sE = S.cell(E.T, gx, gz).s, q5 = give(E, sE, { j: ++seq, err: 'failed' });
      ok(q5.bad === 1 && !sE.plan && sE.pq === q5, `${who}: a failed worker did not hand the town back to the page`);
      const PE = S.plan(E.L, sE), a6 = job(E, B, gx, gz); sE.pq = null; give(E, sE, a6);
      ok(sE.plan === PE && sE.pq === null, `${who}: a plan the page made meanwhile was replaced by the late answer`);
    }
  }
}
ok(needs > 0, `no plan brought a colour the page had not met: the test did not test the ids (${needs})`);
console.log(bad ? `✗ planwork: ${bad} of ${checks} checks failed` : `✓ planwork: ${towns} settlements, ${checks} checks, ${needs} colours given their ids by the page, ${dwn} dwellings woken`);
process.exit(bad ? 1 : 0);
