// What a piece of work costs, for a test with a time limit: a number that says the same on a fast machine and a slow one, alone or beside
// a dozen other tests. A limit on the wall clock (performance.now) measures the machine and its load with the work: the record of a town
// took 74 ms alone, 173 ms on a loaded runner of the merge queue and 298 ms beside 13 other tests on 4 cores, against a limit of 150.
// Three things make the number hold (docs/ARCHITECTURE.md, "A time limit of a test measures the work"):
//   1. the processor time of the thread, not the wall clock: time spent waiting for a core is not the work's (process.threadCpuUsage;
//      the whole process where a Node has none)
//   2. in units of a gauge: a fixed piece of work of the same kind (typed arrays, floats, objects, closures) timed in the same process
//      among the pieces measured; a slower processor, a core shared with a neighbour or a throttled runner slow both alike. The middle
//      of the gauges of a run is taken, so one unlucky gauge does not move the number
//   3. told in milliseconds of the reference machine (COST_REF: what the gauge takes there), so that a limit still reads as a time
//   const M = meter(); const r = M.run(() => work()); … ; M.ms()   — the cost of everything run, in ms of the reference machine
//   node tools/cost.mjs   — what the gauge takes on this machine (to set COST_REF on a new reference machine)
// Tested by tools/cost.test.mjs: the same work costs the same alone and with every core taken twice over.
export const COST_REF = 3.05;   // ms of processor time of one gauge on the reference machine (the cloud container of the threads, 2026-12)

// processor time of this thread so far, ms
export const cpu = () => { const u = process.threadCpuUsage ? process.threadCpuUsage() : process.cpuUsage(); return (u.user + u.system) / 1000; };

// the gauge: a least-cost search over a grid with a binary heap (floats in typed arrays), then records sorted and summed (objects,
// closures, a Map): the kinds of work the generators do. It always does the same work and returns the same number
const GN = 96, GC = new Float64Array(GN * GN), GH = new Int32Array(GN * GN * 4), GK = new Float64Array(GN * GN * 4);
export function gaugeWork() {
  let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const W = new Float32Array(GN * GN); for (let i = 0; i < W.length; i++) W[i] = 1 + rnd() * 3;
  GC.fill(Infinity); let n = 0;
  const push = (k, c) => { let i = n++; while (i) { const u = (i - 1) >> 1; if (GK[u] <= c) break; GH[i] = GH[u]; GK[i] = GK[u]; i = u; } GH[i] = k; GK[i] = c; };
  const pop = () => { const k = GH[0]; n--; if (n) { const lk = GH[n], lc = GK[n]; let i = 0; for (;;) { let m = 2 * i + 1; if (m >= n) break; if (m + 1 < n && GK[m + 1] < GK[m]) m++; if (GK[m] >= lc) break; GH[i] = GH[m]; GK[i] = GK[m]; i = m; } GH[i] = lk; GK[i] = lc; } return k; };
  GC[0] = 0; push(0, 0);
  while (n) { const c0 = GK[0], k = pop(); if (c0 > GC[k]) continue; const x = k % GN, z = (k - x) / GN;
    for (let d = 0; d < 8; d++) { const dx = [1, 1, 0, -1, -1, -1, 0, 1][d], dz = [0, 1, 1, 1, 0, -1, -1, -1][d], nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= GN || nz >= GN) continue;
      const j = nz * GN + nx, c = c0 + Math.sqrt(dx * dx + dz * dz) * .5 * (W[k] + W[j]); if (c < GC[j]) { GC[j] = c; push(j, c); } } }
  const R = []; for (let i = 0; i < 6000; i++) R.push({ x: rnd() * 100, z: rnd() * 100, w: 1 + (i & 7) });
  R.sort((a, b) => a.x - b.x || a.z - b.z); const M = new Map(); let t = 0;
  for (const r of R) { const key = (r.x | 0) * 128 + (r.z | 0); M.set(key, (M.get(key) || 0) + r.w); t += Math.hypot(r.x - 50, r.z - 50) * r.w; }
  return Math.round(GC[GN * GN - 1] * 1000 + t + M.size);
}
// what one gauge takes here, ms of processor time: gauges are run until BOX ms have gone by and the time is shared between them. (The
// processor time of a thread is counted in ticks of the kernel, 4 ms where the threads run: one gauge alone reads 0, 4 or 8 ms.)
export function gauge(BOX = 96) { const t0 = cpu(); let n = 0, t = t0; do { gaugeWork(); n++; t = cpu(); } while (t - t0 < BOX); return (t - t0) / n; }
for (let i = 0; i < 6; i++) gaugeWork();   // (compiled before the first gauge that counts)

// The gauge inside a page (a test in a browser that times a piece of the game's work): the page has no clock of its thread's processor,
// so it tells the wall time of one gauge there (gaugeMs()), the same way as gauge() here; a piece timed in the page is divided by the
// middle of the gauges taken round it and told in ms of the reference machine. What the wall clock adds to a single piece (the thread
// put aside for a neighbour, a collection) the test takes out by timing the same piece several times and keeping the least
//   await page.evaluate(PAGE_GAUGE); … const g = await page.evaluate(() => gaugeMs()); … cost = leastOfThree / g * COST_REF
export const PAGE_GAUGE = `(() => { const GN = ${GN}, GC = new Float64Array(GN * GN), GH = new Int32Array(GN * GN * 4), GK = new Float64Array(GN * GN * 4); ${gaugeWork.toString()}
  for (let i = 0; i < 6; i++) gaugeWork();
  window.gaugeMs = (BOX = 60) => { const t0 = performance.now(); let n = 0, t = t0; do { gaugeWork(); n++; t = performance.now(); } while (t - t0 < BOX); return (t - t0) / n; }; return 1; })()`;

// a meter: run(f) adds the processor time of f; a gauge is taken before the first piece, again whenever GAP ms of work have passed, and
// once more at the end, so the gauges lie among the work they measure
export function meter(GAP = 400) {
  const G = [], mid = () => { const a = G.slice().sort((p, q) => p - q); return a.length & 1 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; }; let used = 0, since = Infinity;
  const take = () => { G.push(gauge()); since = 0; };
  return {
    run(f) { if (since >= GAP) take(); const t0 = cpu(), r = f(), dt = cpu() - t0; used += dt; since += dt; return r; },
    ms() { if (since > 0) take(); return used / mid() * COST_REF; },   // in ms of the reference machine
    raw: () => used,                                                   // ms of processor time here
    slow() { if (!G.length) take(); return mid() / COST_REF; }        // how many times slower than the reference this machine is now
  };
}

if (process.argv[1] && process.argv[1].endsWith('cost.mjs')) { const a = []; for (let i = 0; i < 15; i++) a.push(gauge(400)); a.sort((p, q) => p - q); console.log(`gauge: ${a[7].toFixed(2)} ms (middle of 15; least ${a[0].toFixed(2)}, most ${a[14].toFixed(2)}); COST_REF ${COST_REF}; the work returns ${gaugeWork()}`); }
