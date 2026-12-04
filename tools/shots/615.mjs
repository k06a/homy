// A resident beside a crater stands on its floor: the height of a body on a plan has one writer a frame (Drop.stand in
// src/game/71_drop.js, Folk.place, Evt.body, Nav.chase; tools/feet.test.mjs).
import { FOLK_START } from './folk.lib.mjs';
// rest(n): the n-th resident around who is outdoors and stays where they are for a while (on a bench, on a square), the clock at that
// hour. boom(dx, n): a charge of power n goes off dx cells beside their place. WHO(): the camera on that resident, and where they
// stand against the real floor under them.
const LIB = `window.rest = (skip) => { const F = G.Folk; let n = 0; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(G.Walk.w, s); F.pop(P, s); const D = F.dayN();
  for (let h = 10; h < 18; h += .25) for (const a of P.folk) { F.budget = 1e9; const st = F.state(P, a, D, h), st2 = st && !st.go ? F.state(P, a, D, h + .4) : null; if (!st || st.go || st.drv || st.v.p.sh || st.v.p.home || !st2 || st2.go) continue; if (n++ < skip) { h += 1; break; }
    window.A0 = a; window.S0 = s; window.P0 = P; window.H0 = h; window.D0 = D; window.ST0 = { x: st.x, z: st.z }; setDay(D, h + .02); view(P, s, st, 14, 6, -.3); return s.name + ': a resident at ' + Math.round(st.x) + ', ' + Math.round(st.z) + ' at ' + F.hm(h); } } return 0; };
window.boom = (dx, n) => { const d = { x: Math.floor(ST0.x) + dx, y: Math.round(S0.y), z: Math.floor(ST0.z), n, own: true }; G.Boom.setPow(n); G.Boom.blast(d); return 'a charge of power ' + n + ' at ' + d.x + ', ' + d.z; };
window.WHO = () => { const c = G.Folk.act.get(A0.i); if (!c) return 'no body'; const g = G.Ground.at(c.x, c.z, c.y + 2); view(P0, S0, c, 13, 7, -.42); return 'the resident at ' + Math.round(c.x) + ', ' + Math.round(c.z) + ': feet ' + c.y.toFixed(1) + ', floor ' + (g == null ? '?' : g.toFixed(1)) + ', the level of the town ' + S0.y; }; 1`.replace(/\n/g, ' ');
export default {
  scenes: [
    { id: 'feet', start: [...FOLK_START, LIB], shots: [
      { name: 'crater-stand', note: 0, title: 'After a blast beside their bench: on the floor of the crater, not in the air over it', steps: ['rest(8)', 'run(150)', 'wait:12000', 'setDay(D0, H0 + .02)', 'run(60)', 'wait:3000', 'setDay(D0, H0 + .02)', 'run(30)', 'boom(7, 6)', 'run(240)', 'WHO()', 'run(3)', 'wait:700', 'WHO()'] },
    ] },
  ],
};
