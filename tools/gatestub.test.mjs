// A road known only by its name is not a road yet: node tools/gatestub.test.mjs
// The page of a streamed world gets its roads from the workers cell by cell (Roads.take). A record that names a road whose own cell has
// not come yet holds a stand-in for it: { key, stub: 1 }, filled when that cell comes. A phone (build 688) drove towards a level
// crossing whose railway had come and whose road had not: Train.mkGate read the width of the road's class from the stand-in, threw
// in every frame, and the guard put all the trains to rest for seconds at a time.
// RULE (docs/ARCHITECTURE.md): who reaches a road through another record (the two ways of a crossing) asks Roads.whole first and comes
// again; the lists of roads (Roads.listAvail, Rail.listAvail) already leave stand-ins out.
//   1. the barriers of a crossing whose road is a stand-in are not made, and nothing throws;
//   2. when the road's record has come (the same object, filled), the barriers are made;
//   3. no code above the net reads a way of a crossing (j.A, j.B) without that question.
import fs from 'node:fs';
import { game } from './gen/load.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const W0 = await game(), W = W0.G, T = W.Train, Tn = W.Town;
const rail = { key: 'ln1', rail: 1 }, road = { key: 'e1:2', stub: 1 }, j = { key: 'x1', A: road, B: rail, ta: [1, 0], tb: [0, 1], sn: 1, x: 100, z: 200, iA: 3, iB: 7, yA: 60, yB: 60, lc: 1 };
const keep = { it: Tn.it, make: Tn.make }; let made = 0;
const gate = W.Lib.byId.rail_gate; Tn.it = id => id === 'rail_gate' ? gate : keep.it.call(Tn, id); Tn.make = () => (made++, { rad: 0, inst: {} });
try {
  let G, err = null; try { G = T.mkGate(rail, j); } catch (e) { err = e; }
  ok(!err && G === null && !made, 'a crossing whose road has not come yet: no barriers, nothing thrown' + (err ? ` (${err.message})` : ''));
  ok(W.Roads.whole(road) === false && W.Roads.whole(rail) === true && W.Roads.whole(null) === false, 'Roads.whole tells a stand-in from a road');
  Object.assign(road, { cls: 1, w: W.RD_CLS[1].w, px: new Float32Array(8), pz: new Float32Array(8), n: 8 }); delete road.stub;   // (Roads.take fills the same object)
  err = null; try { G = T.mkGate(rail, j); } catch (e) { err = e; }
  ok(!err && G && G.g.length === 2 && made === 6, 'the road has come: the barriers of both sides are made' + (err ? ` (${err.message})` : ` (${made} bodies)`));
} finally { Tn.it = keep.it; Tn.make = keep.make; }
// 3. the ways of a crossing, read above the net
const bad = [];
for (const f of fs.readdirSync(new URL('../src/game/', import.meta.url))) { if (!/^[4-9]\d_/.test(f)) continue;
  fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8').split('\n').forEach((l, i, L) => { if (/\bj\.[AB]\.(cls|w|px|pz|n|hy)\b|\b(rA|me) \? j\.B : j\.A\b/.test(l) && !/Roads\.whole\(/.test(l + (L[i + 1] || ''))) bad.push(`${f}:${i + 1}`); }); }
ok(!bad.length, 'the code above the net asks Roads.whole before it reads a way of a crossing' + (bad.length ? ': ' + bad.join(', ') : ''));
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
