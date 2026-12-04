// Sports grounds and games without a browser (src/game/79_sport.js on the law of 78_ball.js).
//   node tools/sport.test.mjs            — the checks (towns of many cultures, both kinds, every layout)
// @parts SPORT=a,b,c,d
// Checked:
//   · the table: exactly 50 things to play, each on grounds that exist and by rules (a mode) that exist;
//   · the grounds come out the same twice; every kind of ground is found in some town (the yard box, hopscotch, ping-pong, bars, the
//     playground, the pitch, the stadium and its track, tennis, basketball, beach volleyball, lawns, meadows); a meadow lies on free ground
//     of the levelled disc (no building, road, tree crown under it); a world before SPORT_GW keeps its towns (no new grounds, no yards);
//   · over two weeks every one of the 50 is played somewhere by enough people, and nobody is in two games at once;
//   · the games: a background game is the same twice; nobody leaves the ground; with a ball, the ball is played (touches per minute), and
//     football has goals; rally games have rallies;
//   · a frame makes at most its budget of records of the background games (Sport.bud), the rest comes in the next frames;
//   · through a day the residents who play are on their ground while playing, and get there and back with no jumps;
//   · live play: the player walks to the ball of a game and the game goes on in real time with the real ball: the townsfolk play it, the
//     player's jump kicks it, and the game lets go of it when the player walks away.
import fs from 'node:fs';
process.env.GW = process.env.GW || /const GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(new URL('../src/game/75_seed.js', import.meta.url), 'utf8'))[1];
const { load, fakeLand, town } = await import('./city.mjs');
const Life = { T: 12, h: 12, vis: [], dogs: [] }, Anim = { t: 0 };
const stubs = () => ({ Life, Anim, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: { on: null }, Evt: { list: [] }, toast() {},
  Sfx: { play() {} }, Mind: { like: () => 1, strings: [] }, Town: { cars: [], ready: () => true, it: () => null, hitU: () => false }, _turn: (a, b) => b, lifeOn: () => true,
  Walk: { p: null, ride: null, runK: 0, cam: null }, clearTimeout: () => 0, PW: .8, PH: 8.6, PHC: 5.6 });
const mkX = gw => { const X = load(['71_drop', '77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '78_ball', '79_circus', '79_fest', '79_icevan', '79_sport'], stubs(), 'X.Folk = Folk; X.Sport = Sport; X.SPORT = SPORT; X.SPORT_G = SPORT_G; X.SPORT_MD = SPORT_MD; X.Ball = Ball; X.BALL = BALL; X.Bldg = Bldg; X.HOUR_S = HOUR_S; X.Circus = Circus; X.Walk = Walk'); X.Settle.tree = () => {}; X.Circus.towns = (T, s) => ({ list: [s, { gx: s.gx + 1, gz: s.gz }], off: 0 }); return X; };
const X = mkX(), X2 = mkX();
if (process.env.DBGA) { const a0 = X.Sport.at; X.Sport.at = function (se, j, ag, D, t0, t1, h, o, B) { const r = a0.apply(this, arguments); if (ag.name.includes(process.env.DBGA) && Math.abs(h - +process.env.DBGH) < .006) console.log('AT', h.toFixed(4), 't0', t0.toFixed(4), 't1', t1.toFixed(4), 'se.s', se.s.toFixed(4), 'r', !!(o.r && o.r.p), o.r && o.r.p && o.r.p.slice(-2), 'B', B.x, B.z, '->', o.x.toFixed(1), o.z.toFixed(1)); return r; }; }
const { Folk, Sport, SPORT, SPORT_G, SPORT_MD, SM, CULT, Ball } = X;
const setH = (D, h) => { Life.h = h; Life.T = D * 24 + h; };
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } else console.log('✓ ' + m); };

// ---- the table ----
const ids = Object.keys(SPORT);
ok(ids.length === 50, `50 things to play (${ids.length})`);
ok(ids.every(k => SPORT[k].g.length && SPORT[k].g.every(g => SPORT_G[g]) && SPORT_MD[SPORT[k].m]), 'each on grounds and by rules that exist');
ok(ids.every(k => !SPORT[k].b || X.BALL[SPORT[k].b]), 'each ball is a kind of 78_ball.js');

const TOWNS = [];
CULT.forEach((cu, i) => { const kind = 1 + (i & 1), lay = X.ST_LAYOUTS[kind]; TOWNS.push({ style: cu.f, cu: cu.id, kind, layout: lay[(i >> 1) % lay.length], seed: 17 + i * 31 }); });
const part = process.env.SPORT, pick0 = part ? TOWNS.filter((t, i) => i % 4 === 'abcd'.indexOf(part)) : TOWNS, pick1 = process.env.ONLY ? pick0.filter(t => process.env.ONLY.split(',').includes(t.cu)) : pick0, pick = process.env.N ? pick1.slice(0, +process.env.N) : pick1;
const mk = (Y, o, gw) => { const L = fakeLand(Y, null); if (gw) L.opt.gw = gw; const s = town(Y, L, o), P = Y.Settle.plan(L, s); P.s = s; s.plan = P; const A = Y.Folk.pop(P, s); Y.Folk.nav(P); return { L, s, P, A }; };
const sig = v => JSON.stringify(v, (k, x) => typeof x === 'number' ? Math.round(x * 100) : k === 'P' || k === 'eq' ? undefined : x);
const FREE = [0, SM.PARK, 13];
const kinds = {}, played = {}, T = { towns: 0, sess: 0, games: 0, inv: 0, came: 0, short: 0, gone: 0, out: 0, jump: 0, worst: 0, at: '', onG: 0, offG: 0, goals: 0, fb: 0, rally: 0, rallies: 0, touch: [], two: 0 };
let liveDone = false; const SIMT = {}, TINV = [0, 0];

for (const o of pick) {
  const id = `${o.cu} (${o.style}) kind ${o.kind} ${o.layout}`;
  const a = mk(X, o), b = mk(X2, o), P = a.P, s = a.s; T.towns++;
  Folk.P = P; X2.Folk.P = b.P; Sport.P = P; X2.Sport.P = b.P;
  const G = Sport.grounds(P), G2 = X2.Sport.grounds(b.P);
  if (sig(G) !== sig(G2)) { ok(false, 'the grounds are not the same twice: ' + id); continue; }
  for (const g of G) kinds[g.k] = (kinds[g.k] || 0) + 1;
  // meadows on free ground
  const S = P.S, at = (x, z) => P.m[Math.min(S - 1, Math.max(0, Math.floor(z - P.oz))) * S + Math.min(S - 1, Math.max(0, Math.floor(x - P.ox)))];
  for (const g of G) if (g.meadow) {
    let bad = 0; for (let u = -g.hl; u <= g.hl; u += 2) for (let v = -g.hw; v <= g.hw; v += 2) { const w = Sport.w(g, u, v); if (!FREE.includes(at(w[0], w[1]))) { bad++; if (process.env.DBG) console.log('BUSY', g.k, u, v, at(w[0], w[1])); } if (P.trees.some(t => Math.hypot(t.x - w[0], t.z - w[1]) < Math.max(2, t.H * .3))) { bad++; if (process.env.DBG) console.log('TREE', g.k, u, v); } }
    if (bad) ok(false, `a ${g.k} on ${bad} busy cells: ${id}`);
    if (Math.hypot(g.x - s.x, g.z - s.z) + Math.max(g.hl, g.hw) > s.R) ok(false, `a ${g.k} off the levelled ground: ${id}`);
  }
  // two weeks of sessions
  for (let D = 0; D < 14; D++) {
    const ti0 = performance.now(), L = Sport.day(P, D), M = Sport.inv(P, D), tinv = performance.now() - ti0, M2 = X2.Sport.inv(b.P, D);
    if (sig([...M].map(([k, v]) => [k, v.map(q => [q[0].i, q[1]])])) !== sig([...M2].map(([k, v]) => [k, v.map(q => [q[0].i, q[1]])]))) ok(false, 'the invitations differ: ' + id + ' D' + D);
    TINV[0]++; TINV[1] = Math.max(TINV[1], tinv); for (const se of L) { T.sess++; if (se.who && se.who.length >= se.sp.N[0]) played[se.sp.id] = (played[se.sp.id] || 0) + 1; }
    for (const [, v] of M) for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) { const p = v[i][0], q = v[j][0]; if (p.s < q.s + q.d && q.s < p.s + p.d) T.two++; }
  }
  // the games of two days: the background simulations, then the residents through a day
  for (const D of [2, 5]) {
    Folk.reset(); Folk.rc = new Map(); Folk.P = P;
    for (const ag of a.A) Folk.day(P, ag, D);
    for (const se of Sport.day(P, D)) {
      // no game goes on after the last of its players has to be home (a game set for 19:34 to 20:49 had one of its eight players)
      if (se.s + se.d > Math.max(...[...se.sp.w].map(r => Folk.eve(r))) + .01) { T.gone++; if (process.env.DBG) console.log('GONE', id, 'D' + D, se.sp.id, se.s.toFixed(2), (se.s + se.d).toFixed(2)); }
      if (!se.who || !se.who.length) continue;
      // who is invited comes: an invitation goes only to somebody whose day has room for the game (work, a meeting with a friend, the
      // family walk, the hour to be home by), so a game has the players it was set up for
      { const on = Sport.here(se); T.inv += se.who.length; T.came += on.length; if (on.length < se.sp.N[0]) T.short++;
        if (process.env.DBG) for (const ag of se.who) if (!on.includes(ag)) console.log('ABSENT', id, 'D' + D, se.sp.id, se.s.toFixed(2), (se.s + se.d).toFixed(2), ag.role, ag.age | 0, Folk.day(P, ag, D).V.map(v => (v.e || '?') + (v.s == null ? '-' : v.s.toFixed(2)) + '..' + v.t.toFixed(2)).join(' ')); }
      let give = 0; const g0 = Sport.give; Sport.give = function (...q) { give++; return g0.apply(this, q); };
      const t0s = performance.now(), S = Sport.sim(se), tms = performance.now() - t0s; Sport.give = g0; if (!S) continue; T.games++; if (process.env.SIMT) { const q = SIMT[se.sp.id] || (SIMT[se.sp.id] = [0, 0, 0]); q[0]++; q[1] += tms; q[2] = Math.max(q[2], tms); }
      // the same twice (the other copy of the world)
      const se2 = X2.Sport.day(b.P, D)[se.i]; X2.Folk.reset(); X2.Folk.P = b.P; for (const ag of b.A) X2.Folk.day(b.P, ag, D);
      const S2 = X2.Sport.sim(se2); if (!S2 || S2.rec.p.length !== S.rec.p.length || S2.rec.p.some((v, i) => Math.abs(v - S.rec.p[i]) > 1e-3)) ok(false, `the game ${se.sp.id} is not the same twice: ${id}`);
      const r = S.rec, g = se.G, mx = g.hl + (S.M.md.out || 4) + .5, my = g.hw + (S.M.md.out || 4) + .5;
      for (let k = 0; k < r.n; k++) for (let j = 0; j < r.np; j++) { const q = (k * r.np + j) * 6, A = r.p[q], B = r.p[q + 1]; if (!isFinite(A) || !isFinite(B) || Math.abs(A) > mx || Math.abs(B) > my) { T.out++; if (process.env.DBG) console.log('OUT', se.sp.id, g.k, j, k, A.toFixed(1), B.toFixed(1), mx, my); break; } }
      if (S.M.b && S.M.md.live && se.sp.m !== 'shoot') { const min = r.n / 10 / 60; T.touch.push([se.sp.id, give / Math.max(.2, min)]); }
      if (se.sp.m === 'goal' && se.sp.b === 'foot') { T.fb++; T.goals += S.M.st.sc[0] + S.M.st.sc[1]; }
      if (se.sp.m === 'rally') { T.rally++; T.rallies += give; }
      // live play once: the player comes to the ball of a football game
      if (!liveDone && se.sp.m === 'goal' && se.sp.b === 'foot') liveDone = live(se, S, P, s, D);
    }
    // a frame makes only its budget of records of the background games: a town full of games coming into view never stalls a frame
    if (!T.bud) { const se = Sport.day(P, D).find(q => q.who && q.who.length >= q.sp.N[0]); if (se) { T.bud = 1; const h0 = se.s + se.d * .6; Sport.sims.clear(); Sport.bud = 60; Folk.budget = 1e9;
      for (const ag of a.A) Folk.state(P, ag, D, h0); const made = [...Sport.sims.values()].reduce((n, S) => n + S.k, 0); Sport.bud = Infinity; Sport.sims.clear();
      ok(made > 0 && made <= 60, `a frame makes at most its budget of game records (${made} of 60)`); } }
    // the residents through the day: on their ground while playing, no jumps
    const last = new Map(), dt = 1 / 300;
    for (let h = 9; h < 21; h += dt) {
      setH(D, h); Anim.t = h * X.HOUR_S;
      for (const ag of a.A) {
        Folk.budget = 1e9; const st = Folk.state(P, ag, D, h); if (st === undefined) { ok(false, 'a way was not found in time: ' + id); break; }
        const pr = last.get(ag.i);
        if (st && pr) { const d = Math.hypot(st.x - pr.x, st.z - pr.z); if (d > (st.drv || pr.drv ? 14 : 9)) { T.jump++; if (process.env.DBG) console.log('JUMP', ag.name, h.toFixed(4), d.toFixed(1), st.v.id, st.go, pr.x.toFixed(1), pr.z.toFixed(1), st.x.toFixed(1), st.z.toFixed(1), st.v.s && st.v.s.toFixed(3), st.v.t && st.v.t.toFixed(3)); if (d > T.worst) { T.worst = d; T.at = `${id} ${ag.name} D${D} ${h.toFixed(3)} ${st.v.id}`; } } }
        last.set(ag.i, st ? { x: st.x, z: st.z, drv: st.drv } : null);
        if (!st || st.go || !st.v.game || st.drv) continue;
        const g = st.v.game.G, q = Sport.l(g, st.x, st.z), sm = st.v.game.sp.m, out = (SPORT_MD[sm].out || 4) + 3;
        if (h > st.v.s + .02 && h < st.v.s + st.v.game.d - .02) { if (Math.abs(q[0]) > g.hl + out || Math.abs(q[1]) > g.hw + out) T.offG++; else T.onG++; }
      }
    }
  }
}
// the player in a game: walk to the ball, the game goes live; kick it; walk away and the game lets go
function live(se, S, P, s, D) {
  const g = se.G, h = se.s + se.d * .4, tt = (h - se.s) * X.HOUR_S; setH(D, h);
  const w = { solid: (x, y) => y < s.y, get: (x, y) => y < s.y ? 1 : 0, pm: [0, X.MAT.grass], transp: [0, 0] }; X.Walk.w = w;
  const r = S.rec, k = Math.round(tt * 10), bx = r.o[k * r.no * 3], bz = r.o[k * r.no * 3 + 1], wb = Sport.w(g, bx, bz);
  const p = { x: wb[0] - 2, y: s.y, z: wb[1], yaw: Math.PI / 2, pitch: 0 }; X.Walk.p = p;
  Sport.join(se, S, tt); const L = se.live; if (!L) { ok(false, 'live play does not start'); return true; }
  const SS = L.S, ball = SS.wb; let aiTouch = 0, myKick = 0, nan = 0; const g0 = Ball.kick; Ball.kick = function (b, ...q) { if (b === ball && q[3] !== p) aiTouch++; return g0.call(this, b, ...q); };
  for (let t = 0; t < 60; t += 1 / 30) {
    Anim.t += 1 / 30; Life.h += 1 / 30 / X.HOUR_S; Life.T += 1 / 30 / X.HOUR_S;
    // the player runs to the side of the ball away from the goal it attacks, then faces that goal and presses jump
    const gl = Sport.w(g, (SS.me.tm ? -1 : 1) * g.hl, 0), ux = gl[0] - ball.x, uz = gl[1] - ball.z, ul = Math.hypot(ux, uz) || 1, tx = ball.x - ux / ul * 1.4, tz = ball.z - uz / ul * 1.4;
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); if (d > .3) { const v = Math.min(d, 20 / 30); p.x += dx / d * v; p.z += dz / d * v; }
    const db = Math.hypot(ball.x - p.x, ball.z - p.z); p.yaw = d < 1.2 ? Math.atan2(ux, uz) : Math.atan2(dx, dz);
    if (Ball.kickIn(p, db < 2.6 && d < 1.2 && ((t * 30) | 0) % 15 === 0, 1 / 30) && ball.by === p) myKick++;
    Sport.liveTick(se, [], 1 / 30, p); Ball.tick(1 / 30, p);
    if (!isFinite(ball.x + ball.y + ball.z) || SS.P.some(q => !isFinite(q.a + q.b))) nan++;
    if (process.env.DBGL && ((t * 30) | 0) % 15 === 0) { const b = SS.b; console.log('L', t.toFixed(1), se.sp.id, g.k, 'ball', b.a.toFixed(1), b.b.toFixed(1), b.y.toFixed(1), 'v', b.va.toFixed(1), b.vb.toFixed(1), 'own', b.own, 'st', JSON.stringify(SS.st, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v), 'me', SS.me.a.toFixed(1), SS.me.b.toFixed(1), 'tm', SS.me.tm, 'P', SS.P.slice(0, -1).map(q => q.a.toFixed(0) + ',' + q.b.toFixed(0)).join(' '), 'hl', g.hl, g.hw); }
    if (!se.live) break;
  }
  Ball.kick = g0;
  ok(!nan, 'live play keeps numbers finite');
  ok(aiTouch > 3, `the townsfolk play the real ball in live play (${aiTouch} touches in a minute)`);
  ok(myKick > 0, `the player's jump kicks the ball in the game (${myKick})`);
  // walk away
  for (let t = 0; t < 8 && se.live; t += 1 / 30) { Anim.t += 1 / 30; p.x += 30 / 30; Sport.liveTick(se, [], 1 / 30, p); Ball.tick(1 / 30, p); }
  ok(!se.live && !Ball.list.includes(ball), 'walking away ends live play and lets the ball go');
  return true;
}
// the world before SPORT_GW: no new grounds
{
  const o = TOWNS[3], SGW = +/const SPORT_GW = (\d+)/.exec(fs.readFileSync(new URL('../src/game/79_sport.js', import.meta.url), 'utf8'))[1], a = mk(X, o, SGW - 1);   // (the last world before it; it was gw 46, which no build makes any more)
  ok(!a.P.gnd && !Sport.grounds(a.P).length && !a.P.place.some(q => q.k === 'yard' || q.k === 'sand'), 'a world before SPORT_GW keeps its towns (no grounds, no yards)');
}
// a part of the towns: the kinds of ground are still counted over all of them (planning a town is quick, its days are not)
// (and their timetables with them: "every game is played somewhere" is a claim about all the towns. A part asked it of its own eleven,
// where two pitches made a relay once in two weeks: a town with fewer residents has fewer sessions, and the part went red by its sample)
const tp0 = performance.now();
for (const o of TOWNS) if (!pick.includes(o)) {
  const a = mk(X, o); for (const g of Sport.grounds(a.P)) kinds[g.k] = (kinds[g.k] || 0) + 1;
  Folk.P = a.P; Sport.P = a.P; for (let D = 0; D < 14; D++) { const L = Sport.day(a.P, D); Sport.inv(a.P, D); for (const se of L) if (se.who && se.who.length >= se.sp.N[0]) played[se.sp.id] = (played[se.sp.id] || 0) + 1; }
}
console.log(`timetables of the other ${TOWNS.length - pick.length} towns: ${Math.round((performance.now() - tp0) / 1000)} s`);
const want = Object.keys(SPORT_G);
console.log('grounds:', want.map(k => `${k} ${kinds[k] || 0}`).join(', '));
ok(want.every(k => kinds[k] || k === 'stadium' || k === 'track'), 'every kind of ground is found in some town');
ok(kinds.stadium > 0 && kinds.track > 0 || pick.length < TOWNS.length, 'stadiums have their track');
const never = ids.filter(k => !played[k] && SPORT[k].g.some(g => kinds[g]));
const rare = ids.filter(k => played[k] < 3).map(k => k + ' ' + played[k]); if (rare.length) console.log('played under 3 times in all the towns: ' + rare.join(', '));
ok(!never.length, `over two weeks all 50 are played (${ids.length - never.length}${never.length ? ', never: ' + never.join(' ') : ''})`);
ok(!T.two, 'nobody is in two games at once');
ok(!T.gone, `no game goes on after its players have to be home (${T.gone})`);
ok(T.came === T.inv && !T.short, `who is invited to a game comes (${T.came} of ${T.inv}; games with fewer than they need: ${T.short})`);
// a game that fewer came to than it needs is not played (they wait at their places): baseball with its pitcher alone had no batter to throw to
{
  const o = pick[0], a = mk(X, o), P = a.P; Folk.reset(); Folk.rc = new Map(); Folk.P = P; Sport.P = P; let n = 0, bad = '';
  for (let D = 0; D < 7 && n < 40; D++) for (const se of (Sport.inv(P, D), Sport.day(P, D))) { if (!se.who || se.who.length < 2 || se.sp.N[0] < 2) continue; n++; se.on = se.who.slice(0, se.sp.N[0] - 1); Sport.sims.delete(se); let S; try { S = Sport.sim(se); } catch (e) { bad = se.sp.id + ': ' + e.message; break; } if (S) { bad = se.sp.id + ' is played by ' + se.on.length + ' of the ' + se.sp.N[0] + ' it needs'; break; } delete se.on; Sport.sims.delete(se); }
  ok(n > 0 && !bad, `a game with fewer players than it needs is not played (${n} games${bad ? ', ' + bad : ''})`);
}
ok(!T.out, `nobody leaves the ground in ${T.games} games`);
const slow = T.touch.filter(q => q[1] < 2);
ok(T.touch.length && slow.length < T.touch.length * .1, `the ball is played (games with under 2 touches a minute: ${slow.length} of ${T.touch.length}: ${slow.slice(0, 6).map(q => q[0] + ' ' + q[1].toFixed(1)).join(', ')})`);
ok(!T.fb || T.goals > 0, `football has goals (${T.goals} in ${T.fb} games)`);
ok(!T.rally || T.rallies > T.rally * 10, `rally games have rallies (${T.rallies} hits in ${T.rally} games)`);
ok(T.onG > 0 && T.offG < T.onG * .02, `players are on their ground while playing (${T.onG} on, ${T.offG} off)`);
ok(!T.jump, `no jumps (${T.jump}${T.jump ? ', worst ' + T.worst.toFixed(1) + ' at ' + T.at : ''})`);
ok(liveDone || pick.length < TOWNS.length, 'live play was tried');
if (process.env.SIMT) console.log('day+inv max ' + TINV[1].toFixed(1) + ' ms');
if (process.env.SIMT) console.log(Object.entries(SIMT).sort((a, b) => b[1][2] - a[1][2]).slice(0, 15).map(([k, q]) => `${k} ${(q[1] / q[0]).toFixed(1)}/${q[2].toFixed(1)} ms`).join(', '));
console.log(`towns ${T.towns}, sessions ${T.sess}, games simulated ${T.games}`);
if (fails) { console.log(`\n${fails} check(s) failed`); process.exit(1); }
console.log('\nall sport checks passed');
