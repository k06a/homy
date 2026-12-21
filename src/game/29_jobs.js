// ---------- Jobs: one queue for the work that builds the world ----------
// Everything the world is built from (columns of exact voxels, far tiles, chunk meshes, and whatever comes next: the light window, the
// plans of a region, the plans of a town) is a job: a piece of work with a key, a time by which it is due, and askers who still want it.
// A thread has one queue of them (the page: Land.jq; a worker: the queue of 99_main.js), and the next job is always the one due first.
//
//  · KEY. A job is named by what it makes, never by who asked: `Jobs.key(kind, level, x, z)` (kind: JOB; level 0 = the column, k = a
//    tile of far level k - 1: "region x, z at level L", the same address the tree of the world uses, docs/VOXTREE.md). Asked twice, it
//    is one job (single flight): the second asker joins the first.
//  · DUE. The clock is real seconds; `due` is the moment the result is needed (a column: when the player can be there, Land.due). The
//    queue is earliest deadline first, ties in the order of asking. A deadline is absolute, so a job that nobody pushes forward still
//    comes to the front as time passes: nothing starves, and no separate ageing rule is needed. `aim` moves a deadline when the reason
//    for it moved (the player turned, sped up, stopped): a job is ordered by what is true now, not by what was true when it was asked.
//  · TICKETS. An asker holds a ticket (a bit of JOB_WHO). `cut` gives one back; the job is cancelled when the last is given back and
//    it has not begun. Work that has begun is never interrupted (jobs are small: a column, a tile, a chunk); its answer is dropped by
//    whoever asked if it is no longer wanted.
//  · BUDGET. `run(ms, …)` makes jobs in order until the time is up, at least one a call (so the queue always moves), and a job that
//    cannot be made yet (it waits for another) is put aside for this call and comes back with a later deadline of its own choosing.
//    A job that is due now may take the frame a bounded time over the budget (`over`, `soon`): the budget is there to keep the
//    frame short for work that can wait, and what the player is about to stand on cannot.
//
// What this is built on: the queue itself is an indexed binary heap (a position per job: move and remove in O(log n)), as the scheduler of
// React keeps its tasks by expiration time and yields to the frame after a slice of 5 ms; deadlines instead of fixed classes, the rule of
// earliest deadline first (Liu and Layland 1973); the tickets and the cancelling of work nobody holds, as the chunks of Minecraft are
// loaded and let go (and as PaperMC cancels a chunk whose last request left before it began, and moves its priority with the player);
// the change of a priority after a job was posted and its abort by the asker, as the browser's own Prioritized Task Scheduling API.
// The rules and the tests: docs/ARCHITECTURE.md "One queue builds the world", tools/jobs.test.mjs.
// THE KEY IS FULL: the kinds 1..7 are taken (town: the plan of a settlement in steps, Settle.step, its x and z are the settlement's cell
// of ST_G). The next kind widens the field of the kind: the key has 14 bits to spare below 2^53, so `* 8` and `% 8` of Jobs become
// `* 64` and `% 64` (key, kind, lv, x, z, nothing else: nobody takes a key apart by hand, tools/jobs.test.mjs holds them together).
const JOB = { col: 1, mesh: 2, here: 3, tile: 4, light: 5, node: 6, town: 7 };   // kinds of a key (light: a slab of the light window; node: a node of the tree of the world, its level n has a side of 16 * 4^n cells, docs/VOXTREE.md: both reserved for the work that joins next)
const JOB_WHO = { plan: 1, near: 2, held: 4, edit: 8, way: 16 };   // askers: the plan of wanted tiles, a neighbour of a column to be drawn, work on the land out of sight (Land.have), an edit, the way of a ride
const Jobs = {
  // kind 1..7, level 0..15, x and z within ±32768: a whole number below 2^53
  key(kind, lv, x, z) { return (((x + 32768) * 65536 + (z + 32768)) * 16 + lv) * 8 + kind; },
  kind(key) { return key % 8; },
  lv(key) { return Math.floor(key / 8) % 16; },
  x(key) { return Math.floor(key / 8388608) - 32768; },
  z(key) { return Math.floor(key / 128) % 65536 - 32768; },
};
class JobQ {
  constructor() {
    this.h = []; this.by = new Map(); this.seq = 0;
    // put: asked; hit: asked again while it waited (one job); aim: deadlines moved; cut: cancelled before they began; run: made;
    // late: made after their deadline; wait: seconds the made jobs waited, in all
    this.st = { put: 0, hit: 0, aim: 0, cut: 0, run: 0, late: 0, wait: 0 };
  }
  get size() { return this.h.length; }
  has(key) { return this.by.has(key); }
  get(key) { return this.by.get(key) || null; }
  // ask for the job `key`, due at `due`, for the asker `who`; d: what its maker needs. Asked again: the same job, due at the earlier of
  // the two, held by both askers (its d stays the first one's unless the new one is given)
  put(key, due, d, who, t) {
    let j = this.by.get(key);
    if (j) { this.st.hit++; j.w |= who || 1; if (d !== undefined) j.d = d; if (due < j.due) { j.due = due; this.up(j.i); } return j; }
    j = { key, due, d, w: who || 1, q: ++this.seq, i: this.h.length, t: t || 0 }; this.st.put++;
    this.h.push(j); this.by.set(key, j); this.up(j.i); return j;
  }
  // move the deadline of a job that waits (false: there is none)
  aim(key, due) {
    const j = this.by.get(key); if (!j) return false; if (due === j.due) return true;
    const less = due < j.due; j.due = due; this.st.aim++; if (less) this.up(j.i); else this.down(j.i); return true;
  }
  // an asker gives its ticket back (who 0 or left out: every asker); the job leaves the queue when nobody holds it → the job that left, or null
  cut(key, who) {
    const j = this.by.get(key); if (!j) return null;
    if (who) { j.w &= ~who; if (j.w) return null; }
    this.rm(j); this.st.cut++; return j;
  }
  // cancel every waiting job `f(job)` says so of → how many
  cutIf(f) { const L = []; for (const j of this.h) if (f(j)) L.push(j); for (const j of L) { this.rm(j); this.st.cut++; } return L.length; }
  peek() { return this.h[0] || null; }
  // the job due first leaves the queue to be made (t: the clock, for the counts)
  take(t) {
    const j = this.h[0]; if (!j) return null; this.rm(j); this.count(j, t, 1); return j;
  }
  // Make jobs in the order they are due for `ms` milliseconds (clock(): milliseconds), at least one. make(job) → falsy: done; a number:
  // it could not be made yet and is due again at that time (seconds), not sooner than the next call of run. → how many were made.
  // over: milliseconds more for jobs that are due now (before t + soon seconds): the budget is for work that can wait, and a job
  // whose time has come (the land the player is about to stand on) is worth a longer frame, up to this bound.
  run(ms, make, clock, t, over, soon) {
    const t0 = clock(), back = [], end = ms + (over || 0), tu = t + (soon || 0); let n = 0, d;
    while (this.h.length && (!n || (d = clock() - t0) < ms || (d < end && this.h[0].due <= tu))) {
      const j = this.take(t), r = make(j);
      if (typeof r === 'number') { this.count(j, t, -1); back.push(j, r); } else n++;   // (not made: it is counted when it is)
      if (back.length > 128) break;   // (everything at the front waits for something else: the rest is for the next call)
    }
    for (let i = 0; i < back.length; i += 2) { const j = back[i], o = this.by.get(j.key); if (o) { o.w |= j.w; continue; } j.due = back[i + 1]; j.i = this.h.length; this.h.push(j); this.by.set(j.key, j); this.up(j.i); }   // (asked anew meanwhile: that one stands)
    return n;
  }
  // the counts of a job made at the time t (s: 1; -1 takes them back for a job that turned out to wait)
  count(j, t, s) { const st = this.st; st.run += s; if (t != null) { if (t > j.due) st.late += s; if (j.t) st.wait += s * Math.max(0, t - j.t); } }
  clear() { this.h.length = 0; this.by.clear(); }
  // ---- the heap: h[0] is due first; earlier asked first among equals ----
  less(a, b) { return a.due < b.due || (a.due === b.due && a.q < b.q); }
  up(i) { const h = this.h, j = h[i]; while (i > 0) { const p = (i - 1) >> 1, o = h[p]; if (!this.less(j, o)) break; h[i] = o; o.i = i; i = p; } h[i] = j; j.i = i; }
  down(i) {
    const h = this.h, n = h.length, j = h[i];
    for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && this.less(h[c + 1], h[c])) c++; if (!this.less(h[c], j)) break; h[i] = h[c]; h[i].i = i; i = c; }
    h[i] = j; j.i = i;
  }
  rm(j) {
    const h = this.h, i = j.i, last = h.pop(); this.by.delete(j.key); j.i = -1;
    if (last !== j) { h[i] = last; last.i = i; this.up(i); this.down(last.i); }
  }
}
// ---------- Shares: the near work of a thread is never left behind its far work ----------
// One queue due-first is fair between jobs and blind to what they are for: with the whole distance shown, the far tiles of a flight
// are all "holes" due within a second or two, each takes the thread for a long piece, and the columns under the player wait behind
// them (0 of 81 stood for 45 s of a flight on a one-worker phone: holes in the ground). So a thread keeps two queues, each due-first
// inside (EDF), and divides its TIME between them by shares, as weighted fair queueing divides a link: the far work may take at most
// `far` of the time while near work waits. After a far job of d ms the near queue is owed d·(1 − far)/far ms before the next far
// job (kept up to `max`, so a burst of far work done while nothing near waited is paid back when the near work comes). With no near
// work waiting the far work has the whole thread: nothing idles. Non-preemptive, like the jobs.
// Prior art: Demers, Keshav & Shenker 1989 (fair queueing), Parekh & Gallager 1993 (weighted shares give each class its part of
// the capacity whatever the others do), Stoica & Abdel-Wahab 1995 (EEVDF: shares first, deadlines among the eligible).
class Shares {
  constructor(far = .25, max = 1500) { this.far = far; this.max = max; this.owe = 0; }
  pick(near, far) { return far && (!near || this.owe <= 0) ? 1 : near ? 0 : -1; }   // → 1: a far job next, 0: a near one, -1: nothing waits
  done(far, ms) { this.owe = far ? Math.min(this.max, this.owe + ms * (1 - this.far) / this.far) : Math.max(0, this.owe - ms); }
}
