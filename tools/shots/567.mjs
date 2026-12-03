// The posts of buildings and the lives around them (FOLK_POST, Folk.post, Folk.outing in src/game/77_folk.js): the staff of a hospital at
// their posts, a class out in the park behind its teacher, the cards of a doctor (the day off) and of a village teacher.
import { game, TOWN } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the settlements around, the nearest first; day(D): the clock moves to day D
const LIB = `window.towns = () => { const w = G.Walk.w, T = []; for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (q) T.push(q); } return T.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)); };
window.setDay = (D, h) => { ${SETH} G.Life.T += (D - G.Folk.dayN()) * 24; setH(h); return G.Folk.dayN() + ' ' + G.Life.h.toFixed(2); };
window.weekday = () => { let D = G.Folk.dayN(); while (((D % 7) + 7) % 7 > 4) D++; return D; };
window.run = n => { const W = G.Walk, p = W.p, x = p.x, y = p.y, z = p.z; for (let i = 0; i < n; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; } return 1; };
window.venue = kind => { for (const s of towns()) { const P = G.Settle.plan(G.Walk.w, s), A = G.Folk.pop(P, s), L = P.shops.filter(sh => sh.kind === kind && !sh.v.y0).sort((a, b) => b.crew[0].length - a.crew[0].length); if (L.length && L[0].crew[0].length > 2) { const sh = L[0]; sh.inn = sh.inn || G.Venue.inner(P, sh); window.S0 = s; window.P0 = P; window.V0 = sh; return s.name + ': ' + A.filter(a => a.job.sh === sh).map(a => a.job.q + '/' + a.job.n).join(' '); } } return 0; };
window.inside = (uw, uw2, dy, pitch) => { const W = G.Walk, p = W.p, sh = V0, v = sh.v, dir = sh.dir, hz = !(dir & 1), len = hz ? v.x1 - v.x0 + 1 : v.z1 - v.z0 + 1, dep = hz ? v.z1 - v.z0 + 1 : v.x1 - v.x0 + 1, mid = len >> 1, e = dep - 2, b = len - 2;
  const pt = (u, w) => dir === 0 ? [v.x0 + u, v.z0 + w] : dir === 1 ? [v.x1 - w, v.z0 + u] : dir === 2 ? [v.x0 + u, v.z1 - w] : [v.x0 + w, v.z0 + u], q = pt(...uw(mid, e, b)), t = pt(...uw2(mid, e, b));
  W.night = false; p.fly = true; p.x = q[0] + .5; p.z = q[1] + .5; p.y = S0.y + v.y0 + dy; p.vy = 0; p.yaw = Math.atan2(t[0] - q[0], t[1] - q[1]); p.pitch = pitch; return 1; };
window.classOut = () => { const F = G.Folk, W = G.Walk; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s), A = F.pop(P, s), D0 = weekday();
  for (let D = D0; D < D0 + 28; D++) for (const a of A) { const J = a.job; if (J.rk !== 0 || J.gs == null || !F.works(a, ((D % 7) + 7) % 7)) continue; const o = F.outing(P, J, J.pl || F.shopPl(J.sh), D), n = A.filter(b => b.job.gs === J.gs).length; if (!o || !o.p.lp || n < 8) continue;
    setDay(D, o.s + .3); const st = F.state(P, a, D, G.Life.h) || o.p, p = W.p; W.night = false; p.fly = true; p.x = st.x + 13; p.z = st.z + 13; p.y = s.y + 15; p.vy = 0; p.yaw = Math.atan2(-13, -13); p.pitch = -.62; window.S0 = s; window.P0 = P; window.LEAD = a;
    return s.name + ', day ' + D + ': ' + n + ' of a ' + (J.sh ? J.sh.kind : 'home') + ' out at ' + F.hm(o.s); } } return 0; };
window.card = f => { const F = G.Folk, W = G.Walk; for (const s of towns()) { const P = G.Settle.plan(W.w, s), A = F.pop(P, s), a = A.find(f); if (!a) continue; const p = W.p, h = a.hh.home; W.night = false; p.fly = true; p.x = h.x + 16; p.z = h.z + 16; p.y = s.y + 18; p.vy = 0; p.yaw = Math.atan2(-16, -16); p.pitch = -.6; setDay(weekday(), 10); G.Who.open(P, a); return s.name + ': ' + a.i + ' ' + a.job.k + ' off ' + a.job.off; } return 0; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...game(TOWN, 20261139), LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:3000'],
  shots: [
    { name: 'posts-hospital', note: 1, title: 'A hospital on a weekday morning: the receptionist at the desk, the doctors in their rooms', steps: ['venue("hospital")', 'setDay(weekday(), 10.5)', 'inside((mid, e) => [mid, 1], (mid, e) => [mid, e], 12, -.5)', 'run(120)', 'wait:25000'] },
    { name: 'posts-police', note: 1, title: 'A police station: the duty officer at the desk, the others at theirs', steps: ['venue("police")', 'setDay(weekday(), 10.5)', 'inside((mid, e) => [mid, 1], (mid, e) => [mid, e], 12, -.5)', 'run(120)', 'wait:25000'] },
    { name: 'posts-day-off', note: 2, title: 'The card of somebody who works where work goes on all week: the post, the hours and the day off', steps: ['card(a => a.job.k === "staff" && a.job.off != null && a.job.sh.kind === "hospital" && a.job.n > 0)', 'run(30)', 'wait:6000'] },
    { name: 'posts-village-teacher', note: 3, title: 'A village without a school: the card of its teacher, the children learn at the teacher\'s home', steps: ['card(a => a.job.k === "teach")', 'run(30)', 'wait:6000'] },
    { name: 'posts-class-out', note: 4, title: 'A class out with its teacher: a file along the walk of the park', steps: ['G.Who.close(); classOut()', 'run(150)', 'wait:25000'] },
  ],
};
