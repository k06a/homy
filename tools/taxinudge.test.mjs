// The patience of the taxi with a vehicle that does not give way (Taxi.patience, 79_taxi.js), as a unit test in a Node vm:
// node tools/taxinudge.test.mjs. Rule of docs/ARCHITECTURE.md "A nudge ends when the one ahead drives on".
//  - one that stands at the nose of the taxi: after 3 s the taxi nudges it (c.pt > 3), and goes on while it is there;
//  - the nudged one drives on and there is room between them: the nudge is over at once, however long that one stays ahead;
//  - nothing ahead: over; land not made yet: the count stays as it was.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + fs.readFileSync(new URL('../src/game/79_taxi.js', import.meta.url), 'utf8').split('\nLock.reg(')[0] + '\n;globalThis.T = { Taxi, TAXI };', ctx);
const { Taxi, TAXI } = ctx.T; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const run = (c, blk, be, sec, v) => { c.v = v; for (let t = 0; t < sec; t += 1 / 30) Taxi.patience(c, blk, be, 1 / 30); return c.pt; };
const c = {}; ok(run(c, 'car', 4, 2.5, 0) < 3, 'it waits first'); ok(run(c, 'car', 4, 1, 0) > 3, 'then it nudges');
ok(run(c, 'car', 2, 2, TAXI.push) > 3, 'and rolls on against it');
ok(run(c, 'car', TAXI.gap + 1, .1, TAXI.push) === 0, 'the one ahead drives on: the nudge is over'); ok(run(c, 'car', 30, 20, 40) === 0, 'and following it is no nudge');
run(c, 'car', 4, 4, 0); const p = c.pt; ok(run(c, 'land', 4, 1, 0) === p, 'land not made yet: the count stays'); ok(run(c, '', 1e9, .1, 5) === 0, 'nothing ahead: over');
console.log(bad ? 'FAIL' : 'ok: taxinudge'); process.exit(bad ? 1 : 0);
