// The posts of buildings and the lives around them (FOLK_POST, Folk.post, Folk.outing in src/game/77_folk.js): the staff of a hospital at
// their posts (their cards: the camera of a headless page does not see into a building), a class out in the park behind its teacher,
// the cards of a doctor (the day off) and of a village teacher.
import { FOLK_START } from './folk.lib.mjs';
// (towns, setDay, weekday, run, see and view come from folk.lib.mjs.)
// classOut(): the first class or group of a town out in a park with a walk, the clock a third of an hour into the round; the clock
// of the game runs on while the land loads, and who walks walks on: AIM() puts the clock and the camera back right before the picture
const LIB = `window.classOut = () => { const F = G.Folk, W = G.Walk; let best = null; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s), A = F.pop(P, s), D0 = weekday();
  for (let D = D0; D < D0 + 14; D++) for (const a of A) { const J = a.job; if (J.rk !== 0 || J.gs == null || !F.works(a, ((D % 7) + 7) % 7)) continue; const o = F.outing(P, J, J.pl || F.shopPl(J.sh), D), M = A.filter(b => b.job.gs === J.gs); if (!o || !o.p.lp || M.length < 8) continue;
    const at = () => { setDay(D, o.s + .3); F.budget = 1e9; const L = M.map(b => F.state(P, b, D, G.Life.h)).filter(q => q && q.x != null), c = { x: 0, z: 0 }; let r = 0; for (const q of L) { c.x += q.x / L.length; c.z += q.z / L.length; } for (const q of L) r = Math.max(r, Math.hypot(q.x - c.x, q.z - c.z)); return { L, c, r }; };
    const q = at(); if (q.L.length < 6) continue; const sc = Math.min(q.r, 14) - 4 * P.trees.filter(t => Math.hypot(t.x - q.c.x, t.z - q.c.z) < q.r + 6).length - 6 * P.boxes.filter(b => q.c.x > b[0] - 4 && q.c.x < b[3] + 4 && q.c.z > b[2] - 4 && q.c.z < b[5] + 4).length;
    if (!best || sc > best.sc) best = { sc, s, P, a, D, n: M.length, J, o, r: q.r, aim: () => { const q = at(); view(P, s, q.c, 8 + q.r * .5, 10 + q.r * .6, -.8); return q.L.length; } }; } if (best && best.sc > 4) break; }
  if (!best) return 0; best.aim(); window.AIM = best.aim; window.S0 = best.s; window.P0 = best.P; window.LEAD = best.a;
  return best.s.name + ', day ' + best.D + ': ' + best.n + ' of a ' + (best.J.sh ? best.J.sh.kind : 'home') + ' out at ' + F.hm(best.o.s) + ', spread ' + best.r.toFixed(1) + ', score ' + best.sc.toFixed(1); };
window.card = f => { const F = G.Folk, W = G.Walk; for (const s of towns()) { const P = G.Settle.plan(W.w, s), A = F.pop(P, s), a = A.find(f); if (!a) continue; const h = a.hh.home; see(s, h, 30, 44, -.95); setDay(weekday(), 10); G.Who.open(P, a); return s.name + ': ' + a.i + ' ' + a.job.k + ' off ' + a.job.off; } return 0; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...FOLK_START, LIB],
  shots: [
    { name: 'posts-hospital', note: 1, title: 'The card of a paramedic: a hospital has a receptionist, doctors, a paramedic, an ambulance driver and a nurse, each with a post, hours and a home', steps: ['card(a => a.job.k === "staff" && a.job.sh.kind === "hospital" && a.job.n === 3 && a.job.q === 0)', 'run(30)', 'wait:6000'] },
    { name: 'posts-police', note: 1, title: 'The card of a patrol officer: the round of the streets is in the day', steps: ['card(a => a.job.k === "staff" && a.job.sh.kind === "police" && a.job.w === "r")', 'run(30)', 'wait:6000'] },
    { name: 'posts-day-off', note: 2, title: 'The card of somebody who works where work goes on all week: the post, the hours and the day off', steps: ['card(a => a.job.k === "staff" && a.job.off != null && a.job.sh.kind === "hospital" && a.job.n > 0)', 'run(30)', 'wait:6000'] },
    { name: 'posts-village-teacher', note: 3, title: 'A village without a school: the card of its teacher, the children learn at the teacher\'s home', steps: ['card(a => a.job.k === "teach")', 'run(30)', 'wait:6000'] },
    { name: 'posts-class-out', note: 4, title: 'A class out with its teacher: the children in a file behind the teacher on the way round the park', steps: ['G.Who.close(); classOut()', 'run(150)', 'wait:25000', 'AIM()', 'run(3)', 'wait:700'] },
  ],
};
