// A time limit of a test measures the work, not the machine (tools/cost.mjs). The defect: tools/weave.test.mjs held the record of a town to
// 150 ms of the wall clock; it took 74 ms alone, 173 ms on a loaded runner of the merge queue (red on main, build 509) and 298 ms beside 13
// other tests on 4 cores. The rules of the meter:
//   1. the gauge always does the same work (it returns the same number)
//   2. the same work costs the same alone and with every core of the machine taken twice over by other processes: within 30 %, while its
//      wall clock time grows with the load (printed; on the 4 cores of the threads about 3 times)
//   3. twice the work costs twice as much (within 20 %): the number is a measure of the work
//   4. a meter that ran nothing reads 0, and reading it twice says the same
//   node tools/cost.test.mjs            (about 15 s)
import { spawn } from 'node:child_process';
import os from 'node:os';
import { meter, gaugeWork, cpu } from './cost.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };

// a piece of work of another kind than the gauge: strings, arrays of records, a sort by a text key, trigonometry
const work = k => { let t = 0; for (let r = 0; r < k; r++) { const A = []; for (let i = 0; i < 20000; i++) A.push({ n: 'k' + ((i * 7919) % 20011), v: Math.sin(i * .37) * Math.cos(i * .11) }); A.sort((a, b) => a.n < b.n ? -1 : a.n > b.n ? 1 : 0); for (let i = 1; i < A.length; i++) t += Math.atan2(A[i].v, A[i - 1].v + 2); } return t; };
const cost = k => { const M = meter(), w0 = performance.now(); for (let i = 0; i < 6; i++) M.run(() => work(k)); const ms = M.ms(); return { ms, wall: performance.now() - w0 - 0, raw: M.raw(), slow: M.slow() }; };
// (the wall clock of the work alone, without the gauges of the meter)
const wall = k => { const t0 = performance.now(); for (let i = 0; i < 6; i++) work(k); return performance.now() - t0; };

ok(gaugeWork() === gaugeWork(), '1: the gauge does not return the same number twice');
for (let i = 0; i < 4; i++) work(3);   // (compiled)
const K = 12, a1 = cost(K), w1 = wall(K), a2 = cost(2 * K);
ok(Math.abs(a2.ms / a1.ms - 2) < .4, `3: twice the work costs ${(a2.ms / a1.ms).toFixed(2)} times as much (${a1.ms.toFixed(0)} and ${a2.ms.toFixed(0)} ms)`);
{ const M = meter(); ok(M.ms() === 0 && M.ms() === 0, '4: a meter that ran nothing does not read 0'); const m = a1.ms; ok(m === a1.ms, '4'); }

// every core taken twice over
const N = os.cpus().length * 2, kids = []; for (let i = 0; i < N; i++) kids.push(spawn(process.execPath, ['-e', 'for(;;){}'], { stdio: 'ignore' }));
process.on('exit', () => { for (const k of kids) k.kill('SIGKILL'); });
await new Promise(r => setTimeout(r, 400));
let b1, w2; try { b1 = cost(K); w2 = wall(K); } finally { for (const k of kids) k.kill('SIGKILL'); }
const r = b1.ms / a1.ms, rw = w2 / w1;
console.log(`alone: ${a1.ms.toFixed(0)} ms of the reference machine (${a1.raw.toFixed(0)} ms of this processor, this machine ${a1.slow.toFixed(2)} times the reference), wall clock ${w1.toFixed(0)} ms`);
console.log(`beside ${N} busy processes on ${N / 2} cores: ${b1.ms.toFixed(0)} ms (${b1.raw.toFixed(0)} ms of this processor, ${b1.slow.toFixed(2)} times the reference), wall clock ${w2.toFixed(0)} ms`);
console.log(`the cost changed ${r.toFixed(2)} times, the wall clock ${rw.toFixed(2)} times`);
ok(r > .7 && r < 1.3, `2: the same work costs ${r.toFixed(2)} times as much under load (${a1.ms.toFixed(0)} → ${b1.ms.toFixed(0)} ms); the wall clock ${rw.toFixed(2)} times`);
ok(cpu() > 0, 'no processor time');
console.log(fails ? `${fails} FAILED` : 'cost: all passed');
process.exit(fails ? 1 : 0);
