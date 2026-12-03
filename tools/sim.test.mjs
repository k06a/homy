// One simulation level for every mover (docs/ARCHITECTURE.md "One simulation level"): node tools/sim.test.mjs   (--list: the inventory)
// The law lives in src/game/71_sim.js: a mover has a plan (seed and clock); near an eye it gets a body (coarse) and the shared physics
// (exact); what a player does to it is a deviation kept in memory only and forgotten when no eye is near. This test holds:
//  1. the law of the levels: by distance from the player, at least coarse under the big map, with hysteresis at both edges;
//  2. the law of the change (Sim.step): up from the plan a mover starts on its plan, down to the plan it is put back on it, between
//     coarse and exact nothing is reset; a coarse mover sits on the plan unless it is bent;
//  3. deviations: kept while an eye is near, forgotten once none is (also when nobody asks about that mover), after which the mover is
//     on its plan; the same plan time gives the same place whatever happened in between;
//  4. the layer is memory alone: 71_sim.js saves nothing and sends nothing (no Ent, DB, Net, Lock, localStorage in it);
//  5. the ratchet (tools/rules/ratchet.json), which only goes down:
//     sim.own   modules that still keep radii and a law of their own for when a mover has a body (the list below),
//     sim.end   places where a mover is ended for good (a function or a field named for dying or killing),
//     sim.random, sim.clock   draws of Math.random and reads of the device's clock in the living systems (src/game/7*.js);
//  6. chance in a rule is Sim.rnd(seed, id, t, stream): the same for the same key in any order, different for any other key, even.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const bad = [], say = s => bad.push(s), ok = (c, s) => { if (!c) say(s); };

const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + 'const Walk = { p: { x: 0, y: 0, z: 0 } };\n' + src('71_sim.js') + '\nglobalThis.X = { Sim, SIM, Walk };', ctx);
const { Sim, SIM, Walk } = ctx.X, R = [100, 300];

// ---- 1. the levels ----
ok(Sim.level(50, 0, R, 0) === SIM.EXACT && Sim.level(150, 0, R, 0) === SIM.COARSE && Sim.level(0, 350, R, 0) === SIM.PLAN, 'the level does not follow the distance from the player: exact inside R[0], coarse inside R[1], the plan beyond');
ok(Sim.level(105, 0, R, SIM.EXACT) === SIM.EXACT && Sim.level(105, 0, R, SIM.COARSE) === SIM.COARSE, 'no hysteresis at the edge of exact: a mover just outside stays exact, one that comes from outside is not yet');
ok(Sim.level(320, 0, R, SIM.COARSE) === SIM.COARSE && Sim.level(320, 0, R, 0) === SIM.PLAN && Sim.level(100 * (1 + SIM.H) + 1, 0, R, SIM.EXACT) === SIM.COARSE && Sim.level(300 * (1 + SIM.H) + 1, 0, R, SIM.EXACT) === SIM.PLAN, 'no hysteresis at the edge of coarse, or a level is never left');
Sim.E = { x: 5000, y: 0, z: 0, r: 200 };
ok(Sim.level(5050, 0, R, 0) === SIM.COARSE && Sim.level(5300, 0, R, 0) === SIM.PLAN, 'under the big map that watches a mover is coarse (a body, no physics), outside it on its plan');
Sim.E = null;
{ const p = Walk.p; Walk.p = null; ok(Sim.level(0, 0, R, 0) === SIM.PLAN, 'with no player everything is on its plan'); Walk.p = p; }

// ---- 2. the change of level ----
// a mover whose plan is a walk along x at 2 cells a second; the "physics" lags behind and is pushed by what the player did
const log = [], kit = {
  plan(o, t) { o.x = 2 * t; o.z = 0; o.v = 2; log.push('plan'); },
  exact(o, t, dt) { o.x += o.v * dt + (o.push || 0); o.push = 0; log.push('exact'); },
  coarse(o, t, dt) { const b = Sim.bent(o.id); o.x += Math.sign(2 * t - o.x) * Math.min(Math.abs(2 * t - o.x), 8 * dt); if (Math.abs(2 * t - o.x) < 1e-9) Sim.mend(o.id); log.push('coarse'); },
};
const at = (px, o, t) => { Walk.p.x = px; Walk.p.z = 0; log.length = 0; return Sim.step(o, R, kit, t, 1); };
{
  const o = { id: 'a', x: 2000, z: 0 };
  ok(at(0, o, 1000) === SIM.PLAN && o.x === 2000 && log.join() === 'plan', 'far from the player a mover is not on its plan');
  ok(at(1900, o, 1001) === SIM.COARSE && log.join() === 'plan,plan' && o.x === 2002 && o.v === 2, 'coming up from the plan a mover does not start on its plan with the plan\'s velocity');
  ok(at(1900, o, 1002) === SIM.COARSE && log.join() === 'plan' && o.x === 2004, 'a coarse mover that is not bent does not sit on its plan');
  ok(at(2000, o, 1003) === SIM.EXACT && log.join() === 'exact' && o.x === 2006, 'from coarse to exact the mover is reset or not moved by the physics: ' + log.join());
  o.push = 30; Sim.bend(o.id, o.x, o.z, { why: 'pushed' });
  ok(at(2000, o, 1004) === SIM.EXACT && o.x === 2038 && Sim.bent('a').why === 'pushed', 'what the player did to an exact mover is lost while the player is there');
  ok(at(1850, o, 1005) === SIM.COARSE && log.join() === 'coarse' && o.x === 2030, 'a bent coarse mover is put on its plan at once: it goes back by itself (kit.coarse)');
  for (let t = 1006; t < 1012; t++) at(1850, o, t);
  ok(o.x === 2 * 1011 && Sim.bent('a') === null, 'a bent mover that walked back to its plan is still bent, or is not on it: x ' + o.x);
  o.push = 50; at(2010, o, 1012); Sim.bend(o.id, o.x, o.z, { why: 'pushed again' });
  ok(at(0, o, 1013) === SIM.PLAN && o.x === 2026 && Sim.bent('a') === null && log.join() === 'plan,plan', 'going down to the plan a mover is not put back on it, or its deviation is kept');
}

// ---- 3. deviations are forgotten when no eye is near ----
{
  Walk.p.x = 0; Walk.p.z = 0; Sim.dev.clear();
  Sim.bend('b', 10, 10, { scared: 1 }); Sim.bend('b', 12, 10, { ran: 1 }); Sim.bend('c', SIM.KEEP - 5, 0, { stopped: 1 });
  const b = Sim.bent('b'); ok(b && b.scared === 1 && b.ran === 1, 'what is told about a deviation is not merged');
  Sim.forget(); ok(Sim.dev.size === 2, 'a deviation is forgotten while the player is near it');
  Walk.p.x = 9000;
  for (let i = 0; i <= SIM.SWEEP; i++) Sim.live(0, 0);   // nobody asks about b or c: the questions of others bring the sweep
  ok(Sim.dev.size === 0, 'deviations are kept after the player left, when nobody asked about those movers');
  Walk.p.x = 0; ok(Sim.bent('b') === null && Sim.bent('c') === null, 'a deviation comes back when the player returns');
  Walk.p.x = 9000; Sim.E = { x: 0, y: 0, z: 0, r: 100 }; Sim.bend('d', 20, 0, {}); Sim.forget();
  ok(Sim.dev.size === 1, 'a deviation under the big map that watches is forgotten'); Sim.E = null; Sim.forget(); ok(Sim.dev.size === 0, 'a deviation is kept when the map looks away');
  // the same plan time gives the same place whatever happened in between
  const o1 = { id: 'e', x: 0, z: 0 }, o2 = { id: 'f', x: 0, z: 0 };
  at(0, o1, 10); o1.push = 77; at(15, o1, 11); Sim.bend('e', o1.x, 0, {}); at(9000, o1, 500); at(9000, o2, 500);
  ok(o1.x === o2.x && o1.v === o2.v && (o1.lv | 0) === (o2.lv | 0), 'a mover that was bent and left alone is not where an untouched one is at the same time');
}

// ---- 4. memory alone ----
{
  const code = src('71_sim.js').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n').replace(/\/\/.*$/gm, '');
  const m = code.match(/\b(?:Ent|DB|Net|Lock|localStorage|indexedDB|Save)\s*\./g);
  ok(!m, `71_sim.js saves or sends something (${m && m.join(' ')}): a deviation lives in memory alone`);
}

// ---- 6. chance with a key ----
{
  const a = [], b = []; for (let i = 0; i < 2000; i++) a.push(Sim.rnd(77, i % 50, i, i % 3));
  for (let i = 1999; i >= 0; i--) b[i] = Sim.rnd(77, i % 50, i, i % 3);
  ok(a.every((v, i) => v === b[i]), 'Sim.rnd depends on the order of the calls');
  ok(a.every(v => v >= 0 && v < 1), 'Sim.rnd leaves [0, 1)');
  ok(Sim.rnd(77, 'folk:12', 5, 0) === Sim.rnd(77, 'folk:12', 5, 0) && Sim.rnd(77, 'folk:12', 5, 0) !== Sim.rnd(77, 'folk:13', 5, 0), 'Sim.rnd does not take a name for the mover');
  const base = Sim.rnd(1, 2, 3, 4); ok([Sim.rnd(2, 2, 3, 4), Sim.rnd(1, 3, 3, 4), Sim.rnd(1, 2, 4, 4), Sim.rnd(1, 2, 3, 5)].every(v => v !== base), 'a part of the key (seed, mover, tick, stream) does not change the draw');
  // even: 20 000 draws over movers and ticks fall into 20 bins within 15 % of their share, and neighbours in a key are not alike
  const bins = new Array(20).fill(0); let cor = 0, pv = 0, n = 0;
  for (let id = 0; id < 100; id++) for (let t = 0; t < 200; t++) { const v = Sim.rnd(20261203, id, t, 0); bins[v * 20 | 0]++; if (t) cor += (v - .5) * (pv - .5); pv = v; n++; }
  ok(bins.every(c => Math.abs(c - n / 20) < n / 20 * .15), 'Sim.rnd is not even: ' + bins.join(' '));
  ok(Math.abs(cor / n * 12) < .05, 'draws of one mover at ticks next to each other are alike: correlation ' + (cor / n * 12).toFixed(3));
}

// ---- 5. the ratchet ----
// modules with radii and a law of their own for when a mover has a body or is moved by the physics: 'file:CONSTANT — what it decides'
const OWN = [
  '73_pilot.js:PILOT_R — cars driven through the physics within it',
  '76_life.js:LIFE_R — a family appears when its house is this close',
  '77_folk.js:FOLK_R — bodies of the townsfolk',
  '77_folk.js:FOLK_CAR_R — cars of the residents, made and kept',
  '77_lift.js:LIFT_NEAR — chairs and riders of a lift',
  '77_hull.js:Helm.keep — a hull on the plan far away',
  '78_hover.js:Hover.keep — a saucer on the plan far away',
];
const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort();
const now = { 'sim.own': 0, 'sim.end': 0, 'sim.random': 0, 'sim.clock': 0 }, where = { 'sim.own': [], 'sim.end': [], 'sim.random': [], 'sim.clock': [] };
for (const e of OWN) {
  const [f, n] = e.split(' — ')[0].split(':'), t = src(f), name = n.split('.').pop();
  if (new RegExp(n.includes('.') ? `^\\s*${name}\\s*\\(` : `^const [^\\n]*\\b${name}\\b`, 'm').test(t)) { now['sim.own']++; where['sim.own'].push(e); }
  else say(`${e}: it is gone from ${f}. If it moved under Sim.level / Sim.step, delete its line here and lower sim.own`);
}
const END = /\b(?:die|dies|died|kill|kills|killed|death|corpse)\w*\s*[(:=]|\.(?:killed|died|corpse)\b/g;
for (const f of files) if (/^7\d_/.test(f)) {
  const t = src(f).split('\n');
  const per = { 'sim.random': 0, 'sim.clock': 0 };
  t.forEach((l, i) => {
    const c = l.replace(/\/\/.*$/, ''), m = c.match(END); if (m) { now['sim.end'] += m.length; where['sim.end'].push(`${f}:${i + 1} ${m.join(' ')}`); }
    per['sim.random'] += (c.match(/\bMath\.random\b/g) || []).length; per['sim.clock'] += (c.match(/\bDate\.now\b|\bperformance\.now\b|\bnew Date\b/g) || []).length;
  });
  for (const k in per) if (per[k]) { now[k] += per[k]; where[k].push(`${f} ${per[k]}`); }
}
const RF = path.join(ROOT, 'tools/rules/ratchet.json'), RT = JSON.parse(fs.readFileSync(RF, 'utf8')), lower = [];
for (const k of Object.keys(now)) {
  if (RT[k] == null) { say(`tools/rules/ratchet.json has no '${k}': add it (${now[k]})`); continue; }
  if (now[k] > RT[k]) say(`${k} went up: ${now[k]} > ${RT[k]}. ${{ 'sim.own': 'A mover gets its level from Sim.level and changes it by Sim.step, with its radii as data', 'sim.end': 'Nothing a player does ends a mover for good: it is a deviation (Sim.bend) and is forgotten when the player leaves', 'sim.random': 'Chance in a rule is Sim.rnd(seed, id, t, stream); Math.random is for what only the eye sees, and that lives in the drawing', 'sim.clock': 'A rule reads the world clock or the tick it is given, never the clock of the device' }[k]}\n    ${where[k].join('\n    ')}`);
  else if (now[k] < RT[k]) lower.push(`${k} ${RT[k]} → ${now[k]}`);
}
if (process.argv.includes('--list')) for (const k of Object.keys(now)) console.log(`${k} ${now[k]}:\n  ${where[k].join('\n  ')}`);
if (lower.length) console.log(`the ratchet can go down, lower it in tools/rules/ratchet.json: ${lower.join(', ')}`);

if (bad.length) { console.error(`sim.test: ${bad.length} failed\n  ` + bad.join('\n  ')); process.exit(1); }
console.log(`sim.test ok: levels, change of level, deviations forgotten, keyed chance; own laws left ${now['sim.own']}, endings ${now['sim.end']}, Math.random ${now['sim.random']}, device clock ${now['sim.clock']}`);
