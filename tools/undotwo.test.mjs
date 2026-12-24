// Two steps of the history at work together, on the game's own rubble rules (Crash.firm, Hist.hand), no browser: node tools/undotwo.test.mjs
// The rubble of a blast lies in the crater of the next one, the next one lifts it and lets it down where it was, and then the first one
// finds it lying on nothing and lets it go on down. Whatever each of them wrote, taking both back gives the ground as it was (eight
// charges close together used to leave thousands of holes and some stones in the air), and doing both again the craters as they became.
import assert from 'node:assert/strict';
import { game } from './gen/load.mjs';
const { G } = await game(), { Walk, Hist, Crash, Cmd, Flood, Occ, Save } = G, key = (x, y, z) => x + ',' + y + ',' + z, M = new Map();
const w = { inf: 0, pm: [0, 1, 1, 1], transp: [0, 0, 0, 0], insts: [], get: (x, y, z) => M.get(key(x, y, z)) || 0, set(x, y, z, id) { id ? M.set(key(x, y, z), id) : M.delete(key(x, y, z)); }, occAt: () => 0, inb: () => true };
Walk.w = w; Walk.refreshHist = () => {}; Save.touch = () => {}; Occ.body = () => false; Occ.out = () => {}; Crash.wets = () => {};
const full = () => [...M].sort().join(' '), put = (c, x, y, z, id) => { const n = c.rec.length; c.rec.push(x, y, z, w.get(x, y, z), id); w.set(x, y, z, id); c.grow(n); };
const step = () => Cmd.diff('🧨', 'add');
for (const lifted of [0, 1]) for (const packed of [0, 1]) {
  Hist.reset(); M.clear(); for (let y = 0; y < 9; y++) w.set(5, y, 5, 1); for (let x = -9; x < 20; x++) for (let z = -9; z < 20; z++) w.set(x, 0, z, 1); const s0 = full(), a = step(), b = step();
  put(a, 4, 1, 9, 1); Hist.push(a); for (let y = 8; y > 2; y--) put(b, 5, y, 5, 0); Hist.push(b);   // the second crater
  put(a, 5, 6, 5, 2);   // a stone of the first blast in it, on nothing
  if (lifted) { put(b, 5, 6, 5, 0); put(b, 5, 6, 5, 2); }   // gravity of the second lifts it and lets it down where it was
  while (Crash.firm(a)); assert.equal(w.get(5, 6, 5), 0); assert.equal([...M.values()].filter(id => id === 2).length, 1, 'the stone went on down');
  if (packed) { Hist.seal(a); assert.ok(Hist.ready(b)); Hist.seal(b); assert.ok(a.rec.zip && b.rec.zip); }
  const s2 = full(), t = `lifted ${lifted}, packed ${packed}`; for (let k = 0; k < 2; k++) { Hist.go(w, 0); assert.equal(full(), s0, 'taken back: ' + t); Hist.go(w, 2); assert.equal(full(), s2, 'done again: ' + t); }
  console.log('ok ' + t);
}
console.log('\n✅ two steps at work together are taken back exactly'); process.exit(0);
