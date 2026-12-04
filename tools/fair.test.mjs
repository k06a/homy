// Fairs, holidays and fireworks without a browser (src/game/79_fair.js).
//   node tools/fair.test.mjs        — the checks (towns of many cultures, both kinds, every layout)
// Checked: the calendar (four holidays a year for everybody, a town day of its own for each town, never within three days of a holiday,
// the same twice); the stalls of the fair stand round the square on open ground, never in a building, on a road or a tree, apart from each
// other and from the carts, and they are walls for the walkers; the strings between them are short enough to hang; on a fair day many
// residents come to the fair, stand in front of a stall (never inside one) and face it; on a fireworks evening they stand round the heart of
// the square during the show and face it; everybody gets there and back with no jumps.
// @parts FAIR=a,b
import fs from 'node:fs';
// Towns of planned streets (worlds of gw 65), as tools/streets.test.mjs and tools/folk.test.mjs: since gw 66 a town grows from its land
// (34_weave.js). The fake land of city.mjs has no world number of its own, so from 66 the plan grows a town on a land that does not know
// it, a mix no player has (docs/ARCHITECTURE.md, the generator version floor): there too few towns have room for a fair, at 65 21 of 23
process.env.GW = process.env.GW || '65';
const { load, fakeLand, town } = await import('./city.mjs');
const Life = { T: 12, h: 12 };
const stubs = () => ({ Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [] }, toast() {},
  Sfx: { play() {} }, Mind: { like: () => 1 }, Town: { cars: [], ready: () => true }, _turn: (a, b) => b, lifeOn: () => true });
const mkX = () => { const X = load(['77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_caravan', '79_circus', '79_fair', '79_fest', '79_icevan'], stubs(), 'X.Folk = Folk; X.Fest = Fest; X.Fair = Fair; X.FAIR = FAIR; X.FAIR_DAYS = FAIR_DAYS; X.Circus = Circus'); X.Settle.tree = () => {};
  X.Circus.towns = (T, s) => ({ list: [{ gx: s.gx + 1, gz: s.gz, x: s.x + 400, z: s.z + 150 }], off: 0 });   // the circus is away (circus.test)
  return X; };
const X = mkX(), X2 = mkX();
const { Folk, Fest, Fair, FAIR, FAIR_DAYS, SM, CULT } = X;
const setH = (D, h) => { Life.h = h; Life.T = D * 24 + h; };
const TOWNS = [];
CULT.forEach((cu, i) => { const kind = 1 + (i & 1), lay = X.ST_LAYOUTS[kind]; TOWNS.push({ style: cu.f, cu: cu.id, kind, layout: lay[(i >> 1) % lay.length], seed: 11 + i * 13 }); });
const part = process.env.FAIR, only = process.env.ONLY, pick = only ? TOWNS.filter(t => only.split(',').includes(t.cu)) : part === 'a' ? TOWNS.slice(0, TOWNS.length >> 1) : part === 'b' ? TOWNS.slice(TOWNS.length >> 1) : TOWNS;
const mk = (Y, o) => { const L = fakeLand(Y, null), s = town(Y, L, o), P = Y.Settle.plan(L, s), A = Y.Folk.pop(P, s); Y.Folk.nav(P); return { L, s, P, A }; };
const OPEN = [SM.PLAZA, SM.WALK, SM.PATH, SM.PARK];
const Y = 48;

const T = { towns: 0, fair: 0, went: 0, fw: 0, front: 0, inside: 0, away: 0, jump: 0, worst: 0, at: '', fwOut: 0, fwAway: 0, fwSeen: 0 };
for (const o of pick) {
  const id = `${o.cu} (${o.style}) kind ${o.kind} ${o.layout}`;
  const a = mk(X, o), b = mk(X2, o), P = a.P, s = a.s; T.towns++;
  // the calendar: four holidays and the town day in every year, the same twice, the town day apart from the holidays
  const td = Fair.tday(s); if (td !== X2.Fair.tday(b.s)) throw new Error('the town day is not deterministic: ' + id);
  if (FAIR_DAYS.some(q => Math.min((td - q.yd + Y) % Y, (q.yd - td + Y) % Y) < 3)) throw new Error('the town day falls on a holiday: ' + id);
  let n = 0; for (let D = 0; D < Y; D++) if (Fair.day(s, D)) n++; if (n !== FAIR_DAYS.length + 1) throw new Error(`${n} holidays in a year: ${id}`);
  const fs1 = Fest.site(P); if (!fs1 || fs1.fair.length < 3) continue; T.fair++;
  // the stalls: open ground under the whole stall, no building, tree or cart, apart; walls of the walking grid
  const S = P.S, at = (x, z) => P.m[Math.min(S - 1, Math.max(0, Math.floor(z - P.oz))) * S + Math.min(S - 1, Math.max(0, Math.floor(x - P.ox)))], nv = P.nav;
  for (const k of fs1.fair) {
    const sx = Math.cos(k.yaw), sz = -Math.sin(k.yaw), fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    for (let u = -5.5; u <= 5.5; u += 1) for (let w = -3; w <= 3; w += 1) {
      const x = k.x + sx * u + fx * w, z = k.z + sz * u + fz * w; if (!OPEN.includes(at(x, z))) throw new Error(`a stall on ground ${at(x, z)}: ${id}`);
      for (const bl of P.bld) for (const v of bl.vols) if (x > v.x0 && x < v.x1 && z > v.z0 && z < v.z1 && v.y0 < 12) throw new Error('a stall in a building: ' + id);
      const q = (Math.floor(z - P.oz) >> 1) * nv.W + (Math.floor(x - P.ox) >> 1); if (nv.c[q]) throw new Error('a stall the walkers go through: ' + id);
    }
    for (const t of P.trees) if (Math.hypot(t.x - k.x, t.z - k.z) < 4) throw new Error('a stall on a tree: ' + id);
    for (const c of fs1.carts) if (Math.hypot(c.x - k.x, c.z - k.z) < 12) throw new Error('a stall on a cart: ' + id);
    for (const m of fs1.fair) if (m !== k && Math.hypot(m.x - k.x, m.z - k.z) < 12) throw new Error('two stalls on each other: ' + id);
  }
  for (const [x0, z0, x1, z1] of Fair.strings(fs1)) if (Math.hypot(x1 - x0, z1 - z0) > 48) throw new Error('a string too long to hang: ' + id);
  // the residents on the town day (a fair and fireworks): at the fair in front of a stall, at the fireworks round the square
  let D = 0; while (Fair.yd(D) !== td) D++;
  Folk.reset(); Folk.rc = new Map(); const last = new Map(), dt = 1 / 240, came = new Set(), fwc = new Set();
  for (let h = 9; h < 23; h += dt) {
    setH(D, h);
    for (const ag of a.A) {
      Folk.budget = 1e9; const st = Folk.state(P, ag, D, h); if (st === undefined) throw new Error('a way was not found in time: ' + id);
      const pr = last.get(ag.i);
      if (st && pr) { const d = Math.hypot(st.x - pr.x, st.z - pr.z); if (d > (st.drv || pr.drv ? 14 : 9)) { T.jump++; if (d > T.worst) { T.worst = d; T.at = `${id} ${ag.name} ${h.toFixed(3)}`; } } }
      last.set(ag.i, st ? { x: st.x, z: st.z, drv: st.drv } : null);
      if (!st || st.go || st.drv) continue; const p = st.v.p;
      if (st.v.id === 'fair' && p.fair) {
        if (!came.has(st.v)) { came.add(st.v); T.went++; }
        const k = p.fair, fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), sx = Math.cos(k.yaw), sz = -Math.sin(k.yaw), du = (st.x - k.x) * sx + (st.z - k.z) * sz, dw = (st.x - k.x) * fx + (st.z - k.z) * fz;
        if (Math.abs(du) < 5.5 && Math.abs(dw) < 3) T.inside++; else T.front++;
        if (Math.cos(st.yaw - Math.atan2(k.x - st.x, k.z - st.z)) < .3) T.away++;
      }
      if (st.v.id === 'fw' && p.fw && h >= FAIR.fw[0] + .05 && h < FAIR.fw[1]) {
        if (!fwc.has(st.v)) { fwc.add(st.v); T.fw++; }
        T.fwSeen++; if (Math.hypot(st.x - fs1.cx, st.z - fs1.cz) > fs1.cr + 4) T.fwOut++;
        if (Math.cos(st.yaw - Math.atan2(fs1.cx - st.x, fs1.cz - st.z)) < .5) T.fwAway++;
      }
    }
  }
}
console.log(`towns ${T.towns}, with a fair ${T.fair}; at the fair ${T.went} (in front ${T.front}, inside a stall ${T.inside}, looking away ${T.away}); at the fireworks ${T.fw} (checks ${T.fwSeen}, off the square ${T.fwOut}, looking away ${T.fwAway}); jumps ${T.jump}${T.jump ? ' worst ' + T.worst.toFixed(1) + ' ' + T.at : ''}`);
if (T.fair < T.towns * .8) throw new Error('too few towns have room for a fair');
if (T.jump) throw new Error('somebody jumped');
if (T.went < T.fair * 8) throw new Error('too few people come to the fair');
if (T.fw < T.fair * 5) throw new Error('too few people come to the fireworks');
if (T.inside) throw new Error('somebody stands inside a stall');
if (T.away > T.front * .05) throw new Error('the people at the fair look away from the stalls');
if (T.fwOut > T.fwSeen * .02) throw new Error('the people at the fireworks are not on the square');
if (T.fwAway > T.fwSeen * .05) throw new Error('the people at the fireworks look away');
console.log('ok');
