// A car that has to turn round goes to where there is room for it (Plan.turn, Plan.toTurn, src/game/73_plan.js):   node tools/planturn.test.mjs
// (no page, a few seconds). A track on a bank is as wide as a pickup is long, corner to corner: it cannot turn there, and the search for a
// manoeuvre did not know. It tried every pose of the strip until its budget was gone, tier after tier, though twenty cells ahead the track
// came out on an open yard (the track into Leeuwijk, seed 20261129: a way from 5 of 24 poses at its end). Held here:
//   1. toTurn: how far that yard is; none in a room without one; 0 for a car that stands in the open;
//   2. from the strip, a yard 8 to 60 cells ahead or behind: the search with `turn` finds the way every time, on the budget of the game;
//      and with the budget of the first tier in the small room, as it was, it mostly does not (so the test would notice a scene grown too easy);
//   3. no pose of that way touches a wall, it ends on the goal, and it turns in the yard, not in the strip.
import { loadPlan } from './plancost.lib.mjs';
const { Plan } = loadPlan(), bad = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad.push(m); };
const wall = (x0, z0, x1, z1, out) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 2); for (let i = 0; i <= n; i++) out.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); };
const TIER = { arc: 5, lock: .9, margin: 1.45, sp: 1.2, cell: 2.5 }, WIDE = 90, EASE = 2.5, H = 15;   // (as PILOT_TIERS, PILOT_WIDE, PILOT_EASE)
const pickup = (x, yaw) => ({ x, z: 0, y: 0, yaw, len: 26.75, wid: 12, kin: { wb: 17, af: 8.5, ar: -8.5, st: true }, vc: { sa: .62 } });
// a strip along z, 30 cells between its walls, that opens on a yard of 75 by 90 from z = d on (s: on that side, 1 ahead of the car, -1 behind it)
const yard = (d, s) => { const C = [], w = (a, b, c, e) => wall(a, b * s, c, e * s, C); w(-H, -170, -H, d + 90); w(H, -170, H, d); w(H, d, 60, d); w(60, d, 60, d + 90); w(-H, d + 90, 60, d + 90); return C; };
const strip = () => { const C = []; wall(-H, -200, -H, 200, C); wall(H, -200, H, 200, C); return C; };
const box = (c, g, cones, R) => Plan.box(c, c.x, c.z, g[0], g[1], { cones, R });

{ const c = pickup(0, 0), g = [0, -45], D = [20, 40, 60].map(d => Plan.toTurn(c, box(c, g, yard(d, 1), WIDE), Math.PI, EASE));
  ok(D.every((v, i) => v > 12 + i * 20 && v < 50 + i * 20) && D[0] < D[1] && D[1] < D[2], `the yard 20, 40 and 60 cells ahead: a place to turn in ${D.map(v => v.toFixed(0)).join(', ')} cells of way`);
  ok(Plan.toTurn(c, box(c, g, strip(), WIDE), Math.PI, EASE) === Infinity, 'a strip and nothing else: no place to turn');
  ok(Plan.toTurn(c, box(c, g, [], WIDE), Math.PI, EASE) === 0, 'in the open: here'); }

{ let n = 0, all = 0, far = 0, old = 0, most = 0, hit = 0, off = 0, there = 0;
  for (const s of [1, -1]) for (const d of [8, 14, 20, 30, 45, 60]) for (const x of [-2, 0, 2]) {
    const c = pickup(x, 0), g = [-x, -45, Math.PI], C = yard(d, s), room = box(c, g, C, WIDE); all++;
    if (s > 0 && d >= 20) { far++; if (Plan.search(c, ...g, { ...TIER, max: 5000, room: box(c, g, C, 30) })) old++; }
    const S = Plan.search(c, ...g, { ...TIER, max: 15000, turn: EASE, room }); most = Math.max(most, Plan.last.n); if (!S) { console.log('     none', s, d, x); continue; } n++;
    const dk = Plan.discs(c, 1, .6, 0), e = S.P[S.P.length - 1]; let y = 0; for (const p of S.P) { if (!Plan.free(room, dk, p.x, p.z, p.y)) hit++; if (Math.abs(Math.cos(p.y)) < .2 && Math.abs(y) < 1) y = p.z * s; }
    if (Math.hypot(e.x + Math.sin(e.y) * 8.5 - g[0], e.z + Math.cos(e.y) * 8.5 - g[1]) > 2.5) off++; if (y > d - 14) there++; }
  ok(n === all, `a way from the strip: ${n} of ${all}, at most ${most} poses looked at`);
  ok(old <= far / 2, `the yard 20 cells ahead or more, the search without it: ${old} of ${far}`);
  ok(!hit && !off && there === n, `nothing touched (${hit}), the goal reached (${off} off), turned in the yard ${there} of ${n}`); }
console.log(bad.length ? bad.length + ' FAILED' : 'ok'); process.exit(bad.length ? 1 : 0);
