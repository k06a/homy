// The plan of a settlement is made in steps: node tools/townplan.test.mjs
//   SEEDS=n worlds (default 3) · SEED=<n> SITE=town+river one world · GW=<n> the world version · V=1 every settlement, STEPS=1 every stage
// Settle.plan was one piece of work: the frame that first asked for a town made its whole plan (0.1..0.8 s on a phone, the report of the
// residents' start, 2026-12-03). Now its body is a generator (Settle.planG) that stops between its stages; Settle.plan runs it to its end
// at once (workers, tools), Settle.step runs it for a few milliseconds (the page: a job of the land's queue), and between the steps nobody
// sees the half-made plan. What is checked, for the settlements of the 3 × 3 cells round the home of each world:
//   again   a plan dropped and made again is the same plan (the list of kept plans, Settle.lru, relies on it)
//   same    made step by step (one stage a step, reads of the land and of the settlement between them) it is the plan made at once
//   hidden  between the steps s.plan is empty and Settle.ready gives nothing; a reader of the land or of the label finds no half-made town
//           (and whatever scale of the terrain the reader leaves behind, T.q, the next step works at the plan's own)
//   middle  asked for at once in the middle of its steps it comes whole and the same; another settlement asked for at once in the middle
//           comes whole and the same, and the one that waited is whole then too (one plan is under way at a time)
//   short   the longest step, with the roads and the grown plan of the settlement there: at most LONG ms of the reference machine
//           (tools/cost.mjs: the least of three runs, each in units of the gauge run beside it). A ratchet: it goes down, never up.
//   far     for its far look alone (Settle.far) the plan stops at the stage 'built' and waits there: the record made from it is the record
//           of the whole plan, value for value; the waiting plan is hidden and is not the plan under way (another settlement is planned
//           meanwhile, the same); brought to its end from there it is the plan made at once
//   queue   on the page the steps are a job of the land's queue (Land.townAsk, JOB.town): a player who comes to a town at the speed of a
//           car finds the job asked ahead; a system of the frame that asks for the plan (Settle.soon) gets nothing until it is whole,
//           then the same plan; no plan is brought to its end inside a frame (Settle.late stays 0)
//   ahead   a plan is asked for ahead for a player who is arriving, on the way they move, not all round (Land.townAhead, Land.townOff).
//           At the speed of a car on a road (75 cells a second) along a straight line: every settlement whose disc the line passes
//           within the reach of the frame systems (300 cells) is asked for two seconds and more before the player is there, and none
//           that the line leaves 500 cells and more beyond that reach. At 100 m/s (a flight, a car at 216 km/h: passing, not
//           arriving) nothing is asked for ahead: the frame systems ask for a place when they need it. (Asked all round, with a
//           radius that grew with the speed, the flight of the performance check had the page make the plans of 38 places where
//           the build before made three: Settle.step took 17 ms of every frame, pull request #674.)
import { game, world } from './critics/lib.mjs';
import { seeds, fnv } from './gen/lib.mjs';
import { gaugeWork, COST_REF } from './cost.mjs';
import { GW } from './genv.mjs';
const W = await game(), S = W.Settle, gw = +(process.env.GW || GW), N = +process.env.SEEDS || 3, V = process.env.V, KIND = ['village', 'town', 'city'];
const LONG = 20;   // ms: the longest step allowed (never raise it: split the stage that grew). 205 in one piece of "civic" when the stages were first cut, 40 until the land value, the distance fields of the meeting, the doors and the grounds were cut finer (32 → 13 measured); what is left is one graph of the car net of a city (Urban.graph, 13 ms), one building, one dwelling laid out
const SITES = [['town'], ['town', 'river'], ['town', 'sea'], ['river'], ['town', 'mount']];
const list = process.env.SEED ? [[+process.env.SEED, (process.env.SITE || 'town').split('+')]] : seeds(N, 91).map((s, i) => [s, SITES[i % SITES.length]]);
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); };

// ---- the digest of a plan: everything it holds but the land it belongs to, in the order it was put there ----
const F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer), tag = v => Object.prototype.toString.call(v).slice(8, -1);
function dig(v0) {
  const f = fnv(), seen = new Map();
  const str = s => { f(s.length); for (let i = 0; i < s.length; i++) f(s.charCodeAt(i)); }, num = v => { if (Number.isInteger(v) && v > -2147483648 && v < 2147483648) f(v); else { F64[0] = v; f(U32[0]); f(U32[1]); } };
  const go = v => {
    if (v == null) return f(v === null ? 1 : 2);
    const t = typeof v; if (t === 'number') return num(v); if (t === 'string') return str(v); if (t === 'boolean') return f(v ? 3 : 4); if (t === 'function') return f(5);
    if (seen.has(v)) { f(6); return f(seen.get(v)); } seen.set(v, seen.size);
    if (ArrayBuffer.isView(v)) { f(v.length); for (let i = 0; i < v.length; i++) num(v[i]); return; }
    const g = tag(v);
    if (g === 'Array') { f(v.length); for (let i = 0; i < v.length; i++) go(v[i]); return; }
    if (g === 'Map') { f(v.size); for (const [k, o] of v) { go(k); go(o); } return; }
    if (g === 'Set') { f(v.size); for (const o of v) go(o); return; }
    f(7); for (const k of Object.keys(v)) { if (k === 'L') continue; str(k); go(v[k]); }
  };
  go(v0); return f.hex();
}
// which parts of two plans differ (a plan is a record of lists and tables)
const parts = P => { const o = {}; for (const k of Object.keys(P)) if (k !== 'L') o[k] = dig(P[k]); return o; };
const diff = (a, b) => { const out = []; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k]) out.push(k); return out.join(' ') || 'the order of its parts'; };
const sig = P => ({ d: dig(P), p: parts(P) });

// ---- the gauge by the wall clock (a step is too short for the ticks of the processor time of a thread) ----
for (let i = 0; i < 6; i++) gaugeWork();
const gaugeMs = () => { const t0 = performance.now(); let n = 0, t = t0; do { gaugeWork(); n++; t = performance.now(); } while (t - t0 < 60); return (t - t0) / n; };
const G = [];

const towns = K => { const T = K.T, g0 = Math.floor(T.lx / 2 / W.ST_G), out = []; for (let gz = -1; gz <= 1; gz++) for (let gx = g0 - 1; gx <= g0 + 1; gx++) { const s = S.cell(T, gx, gz).s; if (s) out.push(s); } return out; };
const drop = (K, L0) => { S.forget(K.L); for (const s of L0) { s.plan = null; s.pj = null; } S.pj = null; };
// one step; a game without steps (before this rule) makes the plan whole in one
const step = (L, s) => S.step ? S.step(L, s, 0) : (S.plan(L, s), true);
// what the page does between two steps: it reads the land in and round the settlement, its label, the settlements of the place
const reads = (K, s, i) => { const T = K.T, a = i * 2.399963, r = s.R * ((i * 7) % 10) / 9, x = Math.round(s.x + Math.cos(a) * r), z = Math.round(s.z + Math.sin(a) * r); T.q = 0; T.at(x, z); S.label(T, x, z); S.at(T, x, z); S.over(T, x - 40, z - 40, x + 40, z + 40, []); T.q = i % 3 ? 4 : 0; };   // (and leaves the scale of the terrain as a far tile would: the plan keeps its own)

let nFar = 0, farMs = 0, restMs = 0;
let nS = 0, nSteps = 0, worst = { ms: 0 }, whole = 0; const byStage = new Map();
for (const [seed, site] of list) {
  let A, B; try { A = world(W, seed, { spec: { site, gw } }); B = world(W, seed, { spec: { site, gw } }); } catch (e) { fail(`seed ${seed} ${JSON.stringify(site)}: the world threw ${e.message}`); continue; }
  A.T.q = 0; A.T.at(0, 0); B.T.q = 0; B.T.at(0, 0);
  const LA = towns(A), LB = towns(B), who = i => `seed ${seed} ${JSON.stringify(site)}: ${KIND[LA[i].kind]} ${LA[i].name} (R ${LA[i].R}) at ${LA[i].x},${LA[i].z}`;
  if (LA.length !== LB.length) { fail(`seed ${seed}: two worlds of one seed have ${LA.length} and ${LB.length} settlements`); continue; }
  // A: every plan at once (the first time fills the palette of the land and the tables of the modules, the second is the one compared)
  const first = [], ref = [];
  try { for (const s of LA) first.push(dig(S.plan(A.L, s))); drop(A, LA); for (const s of LA) { ref.push(sig(S.plan(A.L, s))); drop(A, LA); } } catch (e) { fail(`seed ${seed} ${JSON.stringify(site)}: a plan at once threw ${e.stack}`); continue; }
  for (let i = 0; i < LA.length; i++) if (first[i] !== ref[i].d) fail(`${who(i)}: dropped and made again it is another plan (again)`);
  // B: the same first pass, then step by step, three times: the time of a step is the least of its times, each in units of the gauge
  // run beside it (another job on the machine slows the step and its gauge alike); a step over the bound is measured three times more
  try { for (const s of LB) S.plan(B.L, s); } catch (e) { fail(`seed ${seed}: the first plans of the second world threw ${e.message}`); continue; }
  drop(B, LB);
  for (let i = 0; i < LB.length; i++) {
    const s = LB[i], L = B.L, tm = [], at = []; nS++; let n = 0, tw = 0;
    for (let run = 0; run < 3 || run < 6 && Math.max(...tm) * COST_REF > LONG; run++) {
      drop(B, LB); const gr = gaugeMs(); G.push(gr);
      let k = 0, done = false;
      try {
        while (!done) {
          const t0 = performance.now(); done = step(L, s); const dt = (performance.now() - t0) / gr;
          if (run === 0) { tm.push(dt); at.push(done ? 'end' : s.pj.at); } else if (dt < tm[k]) tm[k] = dt;
          k++;
          if (!done) {
            if (s.plan || S.ready(s)) { fail(`${who(i)}: after step ${k} (${s.pj.at}) the half-made plan is in s.plan (hidden)`); break; }
            if (run === 0) { try { reads(B, s, k); } catch (e) { fail(`${who(i)}: a read between the steps threw after step ${k} (${s.pj && s.pj.at}): ${e.message} (hidden)`); break; }
              if (s.plan) { fail(`${who(i)}: a read between the steps made the plan whole after step ${k} (hidden)`); break; } }
          }
          if (k > 100000) { fail(`${who(i)}: the plan has no end`); break; }
        }
      } catch (e) { fail(`${who(i)}: a step threw: ${e.stack}`); break; }
      if (!done) break;
      if (run === 0) { n = k; const d = sig(s.plan); if (d.d !== ref[i].d) fail(`${who(i)}: made in ${k} steps it is another plan than made at once: ${diff(d.p, ref[i].p)} (same)`); }
      else if (k !== n) fail(`${who(i)}: ${n} steps the first time, ${k} the next`);
    }
    for (let k = 0; k < tm.length; k++) { tw += tm[k]; const e = byStage.get(at[k]) || { mx: 0, t: 0, n: 0 }; e.t += tm[k]; e.n++; if (tm[k] > e.mx) e.mx = tm[k]; byStage.set(at[k], e); if (tm[k] > worst.ms) worst = { ms: tm[k], at: at[k], who: who(i), n: tm.length, whole: tw }; }
    if (worst.who === who(i)) worst.whole = tw;
    nSteps += n; whole = Math.max(whole, tw);
    if (V) console.log(`  ${who(i)}: ${n} steps, ${tw.toFixed(0)} ms in all, the longest ${Math.max(...tm).toFixed(1)} ms (${at[tm.indexOf(Math.max(...tm))]})`);
    if (!S.step) continue;
    // asked for at once in the middle of its own steps
    try {
      drop(B, LB); for (let k = 0; k < (n >> 1); k++) step(L, s);
      const d = dig(S.plan(L, s)); if (d !== ref[i].d) fail(`${who(i)}: asked for at once after ${n >> 1} of its ${n} steps it is another plan (middle)`);
      if (s.pj || S.pj) fail(`${who(i)}: whole, and still under way (middle)`);
      // another settlement asked for at once in the middle
      const j = (i + 1) % LB.length, o = LB[j];
      if (o !== s) {
        drop(B, LB); for (let k = 0; k < (n >> 1); k++) step(L, s);
        const d2 = dig(S.plan(L, o)); if (d2 !== ref[j].d) fail(`${who(j)}: asked for at once in the middle of the steps of ${s.name} it is another plan (middle)`);
        if (!s.plan || s.pj) fail(`${who(i)}: another plan was made at once while this one waited half-made, and it still waits (middle)`);
        else if (dig(s.plan) !== ref[i].d) fail(`${who(i)}: brought to its end by the plan of ${o.name} it is another plan (middle)`);
      }
    } catch (e) { fail(`${who(i)}: asked for in the middle it threw: ${e.stack}`); }
    // the far look of the town alone (Settle.far): the plan stops at 'built' and waits there
    if (S.planFar) try {
      const fresh = () => { drop(B, LB); B.T._fr = null; for (const q of LB) delete q.fr; };
      fresh(); const rw = S.farRec(L, s, S.plan(L, s)), whole = dig(rw);
      fresh(); const t0 = performance.now(); S.far(L, s); const tf = performance.now() - t0, at = s.pj && s.pj.at; nFar++; farMs += tf;
      if (dig(B.T._fr.get(S.fkey(s))) !== whole) fail(`${who(i)}: the far record of a plan that stopped at 'built' is another record than that of the whole plan: ${diff(parts(B.T._fr.get(S.fkey(s))), parts(rw))} (far)`);
      if (at !== 'built') fail(`${who(i)}: for its far look the plan went on to ${at || 'its end'} (far)`);
      if (s.plan || S.ready(s)) fail(`${who(i)}: the plan that waits at 'built' is in s.plan (far)`);
      if (S.pj) fail(`${who(i)}: a plan that waits at 'built' is still the plan under way: no other could be made in steps (far)`);
      S.far(L, s); if (!s.pj || s.pj.at !== 'built') fail(`${who(i)}: asked for its far look again the plan moved on (far)`);
      const j = (i + 1) % LB.length, o = LB[j];
      if (o !== s) { const d2 = dig(S.plan(L, o)); if (d2 !== ref[j].d) fail(`${who(j)}: made at once while ${s.name} waits at 'built' it is another plan (far)`); if (!s.pj || s.plan) fail(`${who(i)}: the plan of ${o.name} did not leave this one waiting (far)`); }
      delete s.fr;   // (the record as this land uses it, kept on the settlement: no part of the plan)
      const t1 = performance.now(), d = dig(S.plan(L, s)); restMs += performance.now() - t1;
      if (d !== ref[i].d) fail(`${who(i)}: brought to its end from 'built' it is another plan than made at once: ${diff(parts(s.plan), ref[i].p)} (far)`);
      if (s.pj || S.pj || S.pk.length) fail(`${who(i)}: whole, and still waiting (far)`);
      fresh();
      // a waiting plan that had to give its room to another (Settle.park, one plan on a small device) is let go: made again it is the same
      { const keep = S.PARK; S.PARK = 0;
        try { S.far(L, s); if (s.pj || S.pk.length) fail(`${who(i)}: no room to wait, and the plan stopped at 'built' is still kept (room)`);
          delete s.fr; B.T._fr = null; S.far(L, s); if (dig(B.T._fr.get(S.fkey(s))) !== whole) fail(`${who(i)}: let go at 'built' and made again its far record is another: ${diff(parts(B.T._fr.get(S.fkey(s))), parts(rw))} (room)`);
          delete s.fr; const d3 = dig(S.plan(L, s)); if (d3 !== ref[i].d) fail(`${who(i)}: let go at 'built' and made again it is another plan than made at once: ${diff(parts(s.plan), ref[i].p)} (room)`);
        } finally { S.PARK = keep; } fresh(); }
    } catch (e) { fail(`${who(i)}: its far look threw: ${e.stack}`); }
  }
  drop(A, LA); drop(B, LB);
}
if (nFar) console.log(`  far: ${nFar} settlements, the plan as far as the far look reads it ${farMs.toFixed(0)} ms, the rest of it ${restMs.toFixed(0)} ms (${(restMs / (farMs + restMs) * 100).toFixed(0)}% of a plan is left undone for a town seen from afar)`);
// ---- the page: which plans a moving player has asked for ahead (the rule alone: the speed is set, the queue is read, nothing is made) ----
if (S.step && S.soon) ahead: {
  const [seed, site] = list[0], K = world(W, seed, { spec: { site, gw } }), L = K.L, T = K.T, G = W.ST_G; T.q = 0; T.at(0, 0);
  if (!L.townAhead) { fail('Land.townAhead is not there (ahead)'); break ahead; }
  const DT = .1, LEN = 9000, REACH = 300, SIDE = 500, x0 = T.lx / 2, z0 = T.lz / 2, all = [], asked = new Map();
  for (const [SP, a] of [[75, .7], [75, 2.9], [75, 4.6], [500, .7], [500, 2.9], [300, 4.6]]) {
    const ux = Math.sin(a), uz = Math.cos(a), x1 = x0 + ux * LEN, z1 = z0 + uz * LEN, lead = SP < 200 ? 8 * SP : 0;
    for (let gz = Math.floor((Math.min(z0, z1) - 6000) / G); gz <= Math.floor((Math.max(z0, z1) + 6000) / G); gz++) for (let gx = Math.floor((Math.min(x0, x1) - 6000) / G); gx <= Math.floor((Math.max(x0, x1) + 6000) / G); gx++) { const s = S.kmax(T, gx, gz) < 0 ? null : S.cell(T, gx, gz).s; if (s && !all.includes(s)) all.push(s); }
    drop(K, all); L.jq.cutIf(() => true); L.tjn = 0; asked.clear(); L.vx = ux * SP; L.vz = uz * SP; L.vs = SP; L.fx = ux; L.fz = uz;
    // how far the line of the way passes the disc of s, and how far along the line that is (the line goes on by the lead: at its end the player is still on the way)
    const off = (s, len = LEN) => { const t = Math.max(0, Math.min(len, (s.x - x0) * ux + (s.z - z0) * uz)); return [Math.hypot(s.x - x0 - ux * t, s.z - z0 - uz * t) - s.R, t]; };
    for (let d = 0; d <= LEN; d += SP * DT) { const px = x0 + ux * d, pz = z0 + uz * d; L.px = px; L.pz = pz; L.townAhead(px, pz);
      for (const s of all) if (!asked.has(s) && L.jq.has(W.Jobs.key(W.JOB.town, 0, s.gx, s.gz))) asked.set(s, d); }
    let want = 0, far = 0, late = 0;
    for (const s of all) { const [o, t] = off(s), at = asked.get(s), o2 = off(s, LEN + lead)[0];
      if (o < REACH) want++;
      if (lead && o < REACH) { const need = t - Math.sqrt(Math.max(0, (s.R + REACH) ** 2 - (o + s.R) ** 2)); if (at === undefined) { late++; fail(`${KIND[s.kind]} ${s.name} at ${s.x},${s.z}: the way passes ${Math.round(o)} cells from its disc at ${SP} cells a second and its plan was never asked for (ahead)`); } else if (need > 2 * SP && need - at < 2 * SP) { late++; fail(`${KIND[s.kind]} ${s.name}: asked for ${Math.round(need - at)} cells before the player is within ${REACH} cells of its disc: under two seconds at ${SP} cells a second (ahead)`); } }
      if (at !== undefined && (lead ? o2 > REACH + SIDE : true)) { far++; if (far <= 4) fail(lead ? `${KIND[s.kind]} ${s.name} at ${s.x},${s.z}: its plan was asked for and the way passes ${Math.round(o2)} cells from its disc: nobody would have asked for it (ahead)` : `${KIND[s.kind]} ${s.name} at ${s.x},${s.z}: its plan was asked for ahead of a player who passes at ${SP} cells a second, ${Math.round(o)} cells from its disc (ahead)`); } }
    console.log(`  ahead: seed ${seed}, ${LEN} cells at ${SP} cells a second, heading ${a}: ${asked.size} plans asked for of ${all.length} places around, ${want} within ${REACH} cells of the line${far ? `, ${far} that nobody would ask for` : ''}${late ? `, ${late} late or missing` : ''}`);
    L.jq.cutIf(() => true); L.tjn = 0;
  }
  L.vx = L.vz = L.vs = 0; drop(K, all);
}
// ---- the page: a walk to a town, frame by frame (the land without workers makes its columns itself, in the same queue) ----
if (S.step && S.soon) queue: {
  const [seed, site] = list[0], K = world(W, seed, { spec: { site, gw } }), L = K.L, T = K.T, Land = L.constructor; T.q = 0; T.at(0, 0);
  const s = towns(K).find(q => q.kind > 0) || towns(K)[0]; if (!s) { fail(`seed ${seed}: no settlement to walk to (queue)`); break queue; }
  const refd = dig(S.plan(L, s)); drop(K, [s]); const who = `seed ${seed} ${JSON.stringify(site)}: ${KIND[s.kind]} ${s.name}`, key = W.Jobs.key(W.JOB.town, 0, s.gx, s.gz);
  const late0 = S.late, V0 = 2.5, D0 = s.R + 1500; let d = D0, asked = -1, first = -1, got = -1, n = 0, steps = 0; const st = S.step;
  let madeD = null; L.noGen = true; L.lodStep = () => false;   // (no worker here: the land would make the columns and the far tiles of the town itself, each asking for the plan at once; in the game they are the workers', and the walk looks at the queue alone)
  S.step = function (L1, s1, ms) { if (s1 === s && ms !== Infinity) steps++; const r = st.call(this, L1, s1, ms); if (s1 === s && r && !madeD && s.plan) madeD = dig(s.plan); return r; };
  S.spy = s1 => { if (process.env.V) console.log('  late: ' + s1.name + '\n' + new Error().stack.split('\n').slice(2, 9).join('\n')); };
  try {
    for (; n < 4000 && got < 0; n++) {
      d = Math.max(s.R * .5, d - V0); const x = s.x + d, z = s.z;
      Land.fr = 1; try {
        L.update(x, s.y + 8, z, 3, -1, 0);
        if (asked < 0 && (L.jq.has(key) || s.pj || s.plan)) asked = d;
        if (d < s.R + 260) { const P = S.soon(L, s); if (first < 0) first = n; if (P) { got = n; if (s.pj) fail(`${who}: Settle.soon gave a plan that is still under way (queue)`); else if (madeD !== refd) fail(`${who}: the plan made by the queue is another plan than made at once (queue)`); } else if (s.plan) fail(`${who}: Settle.soon gave nothing and the half-made plan is in s.plan (queue)`); }
      } finally { Land.fr = 0; }
    }
  } catch (e) { fail(`${who}: a frame of the walk threw: ${e.stack} (queue)`); } finally { S.step = st; S.spy = null; }
  if (got < 0) fail(`${who}: ${n} frames of a walk into it and its plan is not whole (queue)`);
  if (asked < s.R + 300) fail(`${who}: the plan was first asked for ${asked < 0 ? 'never' : Math.round(asked - s.R) + ' cells from its edge'}, not ahead (queue)`);
  if (S.late !== late0) fail(`${who}: ${S.late - late0} plans were brought to their end inside a frame (queue)`);
  console.log(`  queue: ${who}: asked ${Math.round(asked - s.R)} cells before its edge, whole ${got - first} frames after the first system asked (${steps} frames worked on it)`);
  drop(K, [s]);
}
G.push(gaugeMs()); G.sort((a, b) => a - b); const g = G[G.length >> 1], ref = u => u * COST_REF;   // (the times are in units of the gauge already)
if (process.env.STEPS) for (const [k, e] of [...byStage].sort((a, b) => b[1].mx - a[1].mx)) console.log(`  ${k.padEnd(14)} longest ${ref(e.mx).toFixed(1).padStart(7)} ms, in all ${ref(e.t).toFixed(0).padStart(6)} ms in ${e.n} steps`);
if (!nS) fail('no settlement was planned');
if (worst.who && ref(worst.ms) > LONG) fail(`${worst.who}: the step "${worst.at}" takes ${ref(worst.ms).toFixed(0)} ms, more than ${LONG} (short)`);
console.log(`${bad ? '✗' : 'ok:'} ${nS} settlements of ${list.length} worlds, ${nSteps} steps; the longest step ${ref(worst.ms).toFixed(1)} ms ("${worst.at}", ${worst.who}), the longest plan ${ref(whole).toFixed(0)} ms in all (this machine: ${(g / COST_REF).toFixed(2)} of the reference)`);
process.exit(bad ? 1 : 0);
