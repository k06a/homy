// The shares of a thread's time between its near and its far work (class Shares, src/game/29_jobs.js; the worker's queue, 99_worker.js),
// without a browser. Build 703 showed the whole distance on a phone with one worker: every far tile of a flight was due within a second
// or two, and the columns under the player waited behind them (holes in the ground). The rule: while near work waits, far work takes at
// most its share of the time; with no near work waiting it has the whole thread.
//   node tools/shares.test.mjs
import { game } from './gen/load.mjs';
const W = await game(), { Shares, JobQ, LODW } = W;
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
// a thread for `ms` of time: far jobs of `fd` ms always wait; a near job of `nd` ms arrives every `every` ms (0: none ever)
function sim(S, ms, nd, fd, every) {
  let t = 0, near = 0, far = 0, wait = 0, next = 0, q = [], idle = 0, worst = 0;
  while (t < ms) {
    while (every && next <= t) { q.push(next); next += every; }
    const k = S.pick(q.length, 1);
    if (k === 1) { t += fd; far += fd; S.done(1, fd); }
    else if (k === 0) { const a = q.shift(); wait += t - a; worst = Math.max(worst, t - a); t += nd; near += nd; S.done(0, nd); }
    else { idle++; t += 1; }
  }
  return { near, far, left: q.length, worst, idle };
}
{
  const r = sim(new Shares(.25, 1500), 60000, 20, 200, 20);   // more near work than the thread can do: 20 ms of it every 20 ms
  ok(r.far / (r.near + r.far) <= .27 && r.far / (r.near + r.far) >= .2, `with near work always waiting the far work takes its share and no more: ${(100 * r.far / (r.near + r.far)).toFixed(0)}% of the time (share 25%)`);
}
{
  const r = sim(new Shares(.25, 1500), 60000, 20, 200, 40);   // near work for half the time: it is all done, the far work has the rest
  ok(r.left <= 12 && r.far / 60000 > .45 && r.idle === 0, `near work that needs half the thread is all made (${r.left} waiting at the end, the longest wait ${Math.round(r.worst)} ms) and the far work has the rest (${(100 * r.far / 60000).toFixed(0)}%), nothing idles`);
  ok(r.worst <= 200 + 3 * 200 + 50, 'a near job waits one far job and what was owed at most');
}
{
  const r = sim(new Shares(.25, 1500), 10000, 20, 200, 0);
  ok(r.near === 0 && r.far >= 10000 && r.idle === 0, 'with no near work the far work has the whole thread');
  const S = new Shares(.25, 1500); for (let i = 0; i < 100; i++) S.done(1, 200);
  ok(S.owe === 1500, `what is owed for far work done while nothing near waited is kept up to ${S.max} ms, not for ever`);
}
{
  // the queue of build 704 for comparison: one queue, due first; far holes due in 0.5 to 2 s, columns of the path due in 2 to 5 s
  const Q = new JobQ(); let t = 0, near = 0, far = 0, n = 0;
  for (let i = 0; i < 400; i++) { Q.put('f' + i, .5 + (i % 4) * .5 + i * .2, 1); Q.put('n' + i, 2 + (i % 4) + i * .02, 0); }
  while (t < 20 && Q.size) { const j = Q.take(); if (j.d) { t += .2; far += .2; } else { t += .02; near += .02; n++; } }
  ok(far / (far + near) > .5, `(what it replaces) one queue due first gave the far tiles ${(100 * far / (far + near)).toFixed(0)}% of the first 20 s`);
}
ok(LODW.share > 0 && LODW.share <= .34, `the worker's far share is ${LODW.share}`);
console.log(fail ? fail + ' failed' : 'all passed'); process.exit(fail ? 1 : 0);
