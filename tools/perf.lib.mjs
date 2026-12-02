// The arithmetic of tools/perf.mjs: the reports of Perf.run (src/game/98_perf.js) from several runs folded into medians, and two builds
// compared metric by metric with a threshold that grows with the noise the runs themselves show. Pure functions: tools/perf.test.mjs.
//
// Why A/B on one machine: a cloud runner differs from the next by tens of percent and a run differs from the next by up to 30% (the workers,
// the clock of the page); a stored baseline cannot be compared with that. Both builds run by turns on the same machine, the medians of the
// turns are compared, and a change counts only when it is bigger than the spread between turns of the same build.
export const METRICS = {
  // key: [read(report), tolerance (relative), floor (absolute: smaller changes never count), gating (a regression fails the check), better]
  'cpu.mean': [r => r.cpu.mean, .10, .3, true],
  'cpu.p95': [r => r.cpu.p95, .15, 1, true],
  'cpu.max': [r => r.cpu.max, .5, 15, false],
  // frames over 50 ms (three frames at 60 Hz): the hitch a player sees. Spikes (over three times the running median and 12 ms over it):
  // the jank of a scenario. When every frame gets faster the same hitches stand out more and count as more spikes, so spikes gate only
  // where the frames did not get faster ('jank': the scenario's cpu.mean is not better). Build 412 let the flight go from 12 to 30 spikes
  // a minute with the frames 61% faster, and nothing gated; this holds it from build 460 on (a ratchet: what one PR wins, none gives back
  // unless it pays for it with faster frames)
  // Both are counts of frames shown as a rate. A scenario of 8 s with one spike reads "7.5 a minute": the rate changes by hundreds of
  // percent on a frame or two, which is the chance of a turn, not the build (a PR that changed nothing failed on idle 0.5 → 2 spikes).
  // So a change counts only from EVENTS frames per turn on (the sixth number), whatever that is as a rate for the length of the scenario
  'slow/min': [r => r.slow == null ? null : r.slow / Math.max(.1, r.sec / 60), .3, 6, true, 3],
  'spikes/min': [r => r.spikes / Math.max(.1, r.sec / 60), .5, 3, 'jank', 3],
  'miss': [r => r.miss, .3, .04, true],
  // cold: seconds until a fresh part of the world shows (the 3×3 tiles around with exact voxels) and until nothing is left to make
  'ready s': [r => r.ready ? r.ready.view : null, .2, .5, true],
  'all done s': [r => r.ready ? r.ready.all : null, .2, 1, false],
  'worker ms': [r => r.work ? r.work.genMs + r.work.lodMs : null, .2, 200, false],
  'sync gens': [r => r.gens, .3, 3, true],
  'upload MB/s': [r => r.upMB, .25, .5, false],
  'draws': [r => r.draws, .03, 5, true],
  'tris': [r => r.tris, .05, 20000, false],
  'dark': [r => r.dark, .5, .3, false],
};
// in a scenario where the world fills in while it is measured (cold: a fresh region), a faster build has more to show in the same seconds:
// what grows with the amount shown never gates there
export const FILLED = new Set(['draws', 'tris', 'upload MB/s']);
const med = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n & 1 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
export { med };
// runs: [[report of scenario, …] per run] → { scenario: { metric: { med, lo, hi, n }, sys: { label: med mean } } }
export function fold(runs) {
  const by = {};
  for (const run of runs) for (const r of run) if (r && !r.skip) (by[r.name] = by[r.name] || []).push(r);
  const out = {};
  for (const [name, rs] of Object.entries(by)) {
    const m = {};
    for (const [k, [get]] of Object.entries(METRICS)) { const v = rs.map(get).filter(x => x != null && !isNaN(x)); m[k] = { med: med(v), lo: Math.min(...v), hi: Math.max(...v), n: v.length }; }
    const sys = {}; for (const r of rs) for (const [l, s] of Object.entries(r.sys || {})) (sys[l] = sys[l] || []).push(s.mean);
    for (const l in sys) sys[l] = med(sys[l]);
    out[name] = { m, sys, sec: med(rs.map(r => r.sec).filter(x => x > 0)), note: rs[0].note || '', fill: !!rs[0].fill, budget: Object.fromEntries(Object.entries(rs[0].sys || {}).filter(([, s]) => s.budget != null).map(([l, s]) => [l, s.budget])) };
  }
  return out;
}
// the relative spread of one build's turns: (hi − lo) / med
const spread = x => x && x.med > 0 && x.n > 1 ? (x.hi - x.lo) / x.med : 0;
// a vs b (folded): per scenario and metric { a, b, ratio, thr, verdict: 'worse' | 'better' | '' }; verdict of the whole: worse if any gating
// metric of any scenario is worse
export function compare(A, B, o = {}) {
  const rows = [], k = o.noiseK != null ? o.noiseK : 1;
  for (const name of Object.keys(B)) {
    if (!A[name]) continue;
    const sec = Math.min(A[name].sec || Infinity, B[name].sec || Infinity);
    for (const [key, [, tol, floor0, gate, events]] of Object.entries(METRICS)) {
      const a = A[name].m[key], b = B[name].m[key]; if (!a || !b || isNaN(a.med) || isNaN(b.med)) continue;
      const floor = events && sec < Infinity ? Math.max(floor0, events / Math.max(.1, sec / 60)) : floor0;   // (a rate of counted frames: at least so many frames)
      const thr = Math.max(tol, k * Math.max(spread(a), spread(b))), d = b.med - a.med, ratio = a.med > 0 ? b.med / a.med : (b.med > 0 ? Infinity : 1);
      let verdict = '';
      if (Math.abs(d) >= floor && (a.med === 0 || Math.abs(ratio - 1) > thr)) verdict = d > 0 ? 'worse' : 'better';
      rows.push({ scen: name, key, a: a.med, b: b.med, ratio, thr, gate: B[name].fill && FILLED.has(key) ? false : gate, verdict });
    }
  }
  for (const r of rows) if (r.gate === 'jank') r.gate = !rows.some(c => c.scen === r.scen && c.key === 'cpu.mean' && c.verdict === 'better');
  const worse = rows.filter(r => r.gate && r.verdict === 'worse');
  return { rows, worse, better: rows.filter(r => r.verdict === 'better'), verdict: worse.length ? 'worse' : 'ok' };
}
const fmt = v => v == null || isNaN(v) ? '–' : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
// a markdown table of a comparison (a PR comment) or of one build (no a)
export function markdown(B, cmp, o = {}) {
  const L = [];
  if (cmp) {
    L.push(cmp.verdict === 'worse' ? `❌ **Slower than ${o.a || 'main'}** in ${cmp.worse.length} gating metric(s)` : `✅ No regression against ${o.a || 'main'}` + (cmp.better.length ? ` · faster in ${cmp.better.length}` : ''));
    L.push('', '| scenario | metric | ' + (o.a || 'base') + ' | ' + (o.b || 'head') + ' | Δ | threshold |', '|---|---|---:|---:|---:|---:|');
    for (const r of cmp.rows) if (r.verdict || o.all) L.push(`| ${r.scen} | ${r.key} | ${fmt(r.a)} | ${fmt(r.b)} | ${r.ratio === Infinity ? 'new' : ((r.ratio - 1) * 100).toFixed(0) + '%'} ${r.verdict === 'worse' ? (r.gate ? '❌' : '⚠️') : r.verdict === 'better' ? '✅' : ''} | ±${(r.thr * 100).toFixed(0)}% |`);
    if (!cmp.rows.some(r => r.verdict)) L.push('| – | no change beyond the noise | | | | |');
  }
  L.push('', '| scenario | CPU mean | p95 | max | slow/min | spikes/min | miss | sync gens | draws | top systems (ms/frame) |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---|');
  for (const [name, s] of Object.entries(B)) {
    const m = s.m, top = Object.entries(s.sys).filter(([l]) => !/^Render\.frame$|^Walk\.draw$/.test(l)).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([l, v]) => `${l} ${fmt(v)}${s.budget[l] != null && v > s.budget[l] ? '⚠️' : ''}`).join(', ');
    L.push(`| ${name} | ${fmt(m['cpu.mean'].med)} | ${fmt(m['cpu.p95'].med)} | ${fmt(m['cpu.max'].med)} | ${fmt(m['slow/min'].med)} | ${fmt(m['spikes/min'].med)} | ${(m.miss.med * 100).toFixed(0)}% | ${fmt(m['sync gens'].med)} | ${fmt(m.draws.med)} | ${top} |`);
  }
  return L.join('\n');
}
// over-budget systems of a folded build, worst first: [[scenario, label, ms, budget]]
export function overBudget(B) {
  const o = [];
  for (const [name, s] of Object.entries(B)) for (const [l, b] of Object.entries(s.budget)) if (s.sys[l] != null && s.sys[l] > b) o.push([name, l, s.sys[l], b]);
  return o.sort((x, y) => (y[2] - y[3]) - (x[2] - x[3]));
}
