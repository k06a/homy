// What a family does together (Folk.escorts, Folk.pair, Folk.fam in src/game/77_folk.js): a small child taken to the nursery by one of
// the household, two of a household on the way to the groceries, a family round the blanket of a picnic.
import { FOLK_START } from './folk.lib.mjs';
// (see() and view() come from folk.lib.mjs.) escort(): the first household of a town
// whose small child is taken in the morning, the clock in the middle of their way; pairOut(): two on the way to the shop;
// picnic(): a family of three or more on the grass, the clock a quarter of an hour into the picnic. The clock of the game runs on
// while the land loads, and whoever walks walks on: AIM() puts the clock and the camera back right before the picture.
const LIB = `window.escort = () => { const F = G.Folk, W = G.Walk; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s), A = F.pop(P, s), D = weekday(), wd = ((D % 7) + 7) % 7;
  for (const hh of P.hh) for (const [k, E] of F.escorts(hh, wd)) { if (!E.am || E.am.role === 'k' || k.job.k !== 'kinder') continue; const v = F.day(P, k, D).V.find(v => v.job), pl = k.job.pl || F.shopPl(k.job.sh); if (!v || v.s - v.dep < .12) continue;
    const t = v.dep + (v.s - v.dep) * .45, aim = () => { setDay(D, t); F.budget = 1e9; const st = F.state(P, k, D, t); if (st && st.go) see(s, st, 6, 8, -.6); return st && st.go; }; if (!aim()) continue; window.AIM = aim; window.S0 = s; window.P0 = P; window.KID = k; return s.name + ': child ' + k.i + ' (' + k.age + ') with ' + E.am.i + ' (' + E.am.role + E.am.age + ') at ' + F.hm(G.Life.h); } } return 0; };
window.pairOut = () => { const F = G.Folk, W = G.Walk; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s), A = F.pop(P, s), D0 = weekday();
  for (let D = D0; D < D0 + 7; D++) for (const hh of P.hh) { const pr = F.pair(P, hh, D, ((D % 7) + 7) % 7); if (!pr) continue; const v = F.day(P, pr.a, D).V.find(v => v.two), u = F.day(P, pr.b, D).V.find(v => v.two); if (!v || !u || Math.abs(v.dep - u.dep) > .02 || v.s - v.dep < .15) continue;
    const t = v.dep + (v.s - v.dep) * .5, aim = () => { setDay(D, t); F.budget = 1e9; const st = F.state(P, pr.a, D, t); if (st && st.go) see(s, st, 6, 8, -.6); return st && st.go; }; if (!aim()) continue; window.AIM = aim; window.S0 = s; window.P0 = P; return s.name + ', day ' + D + ': ' + pr.a.i + ' and ' + pr.b.i + ' to ' + pr.w.p.sh.kind + ' at ' + F.hm(G.Life.h); } } return 0; };
window.picnic = () => { const F = G.Folk, W = G.Walk; for (const s of towns()) { const P = G.Settle.plan(W.w, s), A = F.pop(P, s), D0 = weekday() + 5 - ((weekday() % 7) + 7) % 7;
  for (let D = D0; D < D0 + 30; D++) for (const hh of P.hh) { const wd = ((D % 7) + 7) % 7, f = wd > 4 ? F.fam(P, hh, D, wd) : null; if (!f || !f.q || hh.mem.length < 3) continue; const n = hh.mem.filter(m => F.day(P, m, D).V.some(v => v.p.ring)).length; if (n < hh.mem.length) continue;
    setDay(D, f.s + .25); see(s, f.q, 8, 10, -.6); window.S0 = s; window.P0 = P; window.HH = hh; return s.name + ', day ' + D + ': a family of ' + n + ' at ' + F.hm(f.s) + ' for ' + f.d.toFixed(1) + ' h'; } } return 0; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...FOLK_START, LIB],
  shots: [
    { name: 'family-nursery', note: 1, title: 'A weekday morning: one of the family takes the small child to the nursery, they left the house together', steps: ['escort()', 'run(150)', 'wait:20000', 'AIM()', 'run(3)', 'wait:700'] },
    { name: 'family-shopping', note: 2, title: 'Two of a household on the way to the groceries together', steps: ['pairOut()', 'run(150)', 'wait:20000', 'AIM()', 'run(3)', 'wait:700'] },
    { name: 'family-picnic', note: 3, title: 'A weekend picnic: the family round a checked blanket on the lawn of the park', steps: ['picnic()', 'run(150)', 'wait:25000'] },
  ],
};
