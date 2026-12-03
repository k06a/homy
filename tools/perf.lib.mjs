// The arithmetic of tools/perf.mjs: the reports of Perf.run (src/game/98_perf.js) from several runs folded into medians, and two builds
// compared metric by metric with a threshold that grows with the noise the runs themselves show. Pure functions: tools/perf.test.mjs.
//
// Why A/B on one machine: a cloud runner differs from the next by tens of percent and a run differs from the next by up to 30% (the workers,
// the clock of the page); a stored baseline cannot be compared with that. Both builds run by turns on the same machine.
//
// What counts as a change (compare): the medians differ by more than the tolerance and the floor of the metric (the size that matters),
// AND the turns of the two builds stand apart: of the n × n pairs (a turn of one, a turn of the other) at most LEAK(n) stand the wrong
// way round, AND there are TURNS turns of each build.
// Why so many: two turns of the same build against two more of it stand wholly apart, one way, once in 6 runs; a run compares some
// forty numbers, fifteen of them noisy, so two turns call the same build slower in most runs (measured on the PRs of 2 December 2026:
// 65% of 110 runs where both sides were one file, by the older rule "beyond the range of the two turns"). Eight turns with at most
// three pairs the wrong way round happen by chance once in 1840 (7 of the C(16, 8) orders), under 1% a run; and a build 30% slower
// under 8% of noise is still caught 9 times in 10, where "wholly apart" would lose it to one unlucky turn.
// How it stays cheap (ab): every scenario gets REP turns; a metric that looks worse after them is a suspicion, and only its scenario
// gets two more turns of each build, until its turns mix (cleared) or TURNS of them still stand apart (a regression).
export const TURNS = 8;
const LEAK = n => n >= 8 ? 3 : n >= 6 ? 2 : n >= 4 ? 1 : 0;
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
  // columns made inside a frame outside the own scopes of the land and the player's body (Land.fgen, 32_land.js block access): a read
  // cannot make one, so this is a system calling col directly; there should be none, one more is a regression whatever the noise
  // (a build that does not report them: no comparison then)
  'read gens': [r => r.reads, 0, 1, true],
  'upload MB/s': [r => r.upMB, .25, .5, false],
  'draws': [r => r.draws, .03, 5, true],
  'tris': [r => r.tris, .05, 20000, false],
  'dark': [r => r.dark, .5, .3, false],
  // the memory the game counts as its own at the end of the scenario (Perf.mem: vertex buffers, fixed textures, columns, models), MB.
  // Shown and compared, not gating yet: the quality number is free in these runs and moves the sum (render targets, how far the land is made)
  'mem MB': [r => r.mem ? r.mem.all : null, .15, 12, false],
};
// in a scenario where the world fills in while it is measured (cold: a fresh region), a faster build has more to show in the same seconds:
// what grows with the amount shown never gates there
export const FILLED = new Set(['draws', 'tris', 'upload MB/s', 'mem MB']);
const med = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n & 1 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
export { med };
// runs: [[report of scenario, …] per run] → { scenario: { metric: { med, lo, hi, n }, sys: { label: med mean } } }
export function fold(runs) {
  const by = {};
  for (const run of runs) for (const r of run) if (r && !r.skip && !r.bench) (by[r.name] = by[r.name] || []).push(r);
  const out = {};
  for (const [name, rs] of Object.entries(by)) {
    const m = {};
    for (const [k, [get]] of Object.entries(METRICS)) { const v = rs.map(get).filter(x => x != null && !isNaN(x)); m[k] = { med: med(v), lo: Math.min(...v), hi: Math.max(...v), n: v.length, v }; }
    const sys = {}; for (const r of rs) for (const [l, s] of Object.entries(r.sys || {})) (sys[l] = sys[l] || []).push(s.mean);
    for (const l in sys) sys[l] = med(sys[l]);
    out[name] = { m, sys, sec: med(rs.map(r => r.sec).filter(x => x > 0)), note: rs[0].note || '', fill: !!rs[0].fill, budget: Object.fromEntries(Object.entries(rs[0].sys || {}).filter(([, s]) => s.budget != null).map(([l, s]) => [l, s.budget])) };
  }
  return out;
}
// a vs b (folded): per scenario and metric { a, b, ratio, thr, n, verdict: 'worse' | 'better' | '', suspect: the same before there are
// o.turns turns of each (default TURNS) }; verdict of the whole: worse if any gating metric of any scenario is worse.
// suspect (of the whole): the gating rows that look worse and need more turns to be told
export function compare(A, B, o = {}) {
  const rows = [], need = o.turns != null ? o.turns : TURNS;
  for (const name of Object.keys(B)) {
    if (!A[name]) continue;
    const sec = Math.min(A[name].sec || Infinity, B[name].sec || Infinity);
    for (const [key, [, tol, floor0, gate, events]] of Object.entries(METRICS)) {
      const a = A[name].m[key], b = B[name].m[key]; if (!a || !b || isNaN(a.med) || isNaN(b.med)) continue;
      const floor = events && sec < Infinity ? Math.max(floor0, events / Math.max(.1, sec / 60)) : floor0;   // (a rate of counted frames: at least so many frames)
      const d = b.med - a.med, ratio = a.med > 0 ? b.med / a.med : (b.med > 0 ? Infinity : 1), n = Math.min(a.n, b.n);
      let u = 0; for (const x of a.v) for (const y of b.v) if (d > 0 ? x >= y : y >= x) u++;   // pairs of turns the wrong way round
      const apart = u <= LEAK(n);
      const is = Math.abs(d) >= floor && (a.med === 0 || Math.abs(ratio - 1) > tol) && apart ? (d > 0 ? 'worse' : 'better') : '';
      rows.push({ scen: name, key, a: a.med, b: b.med, ratio, thr: tol, n, gate: B[name].fill && FILLED.has(key) ? false : gate, verdict: n >= need ? is : '', suspect: n >= need ? '' : is });
    }
  }
  // spikes gate unless the frames got faster: while the frame time itself is only a suspicion of faster, the spikes wait for its turns too
  for (const r of rows) if (r.gate === 'jank') r.gate = !rows.some(c => c.scen === r.scen && c.key === 'cpu.mean' && c.verdict === 'better');
  const worse = rows.filter(r => r.gate && r.verdict === 'worse');
  return { rows, worse, better: rows.filter(r => r.verdict === 'better'), suspect: rows.filter(r => r.gate && r.suspect === 'worse'), verdict: worse.length ? 'worse' : 'ok' };
}
// An A/B to a verdict. turn(scen) runs one turn of each build (scen: the names of the scenarios, null = all of the run) and gives
// [reports of A, reports of B]. → { F: [folded A, folded B], cmp, turns: how many were run, more: { scenario: turns beyond rep } }
export async function ab(turn, o = {}) {
  const rep = o.rep || 2, need = o.turns != null ? o.turns : TURNS, runs = [[], []], more = {};
  const add = async scen => { const t = await turn(scen); runs[0].push(t[0] || []); runs[1].push(t[1] || []); };
  for (let i = 0; i < rep; i++) await add(null);
  for (;;) {
    const F = runs.map(fold), cmp = compare(F[0], F[1], { turns: need }), sus = [...new Set(cmp.suspect.map(r => r.scen))];
    if (!sus.length) return { F, cmp, turns: runs[0].length, more };
    for (const s of sus) more[s] = (more[s] || 0) + 2;
    await add(sus); await add(sus);
  }
}
const fmt = v => v == null || isNaN(v) ? '–' : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
// a markdown table of a comparison (a PR comment) or of one build (no a)
export function markdown(B, cmp, o = {}) {
  const L = [];
  if (cmp) {
    L.push(cmp.verdict === 'worse' ? `❌ **Slower than ${o.a || 'main'}** in ${cmp.worse.length} gating metric(s)` : `✅ No regression against ${o.a || 'main'}` + (cmp.better.length ? ` · faster in ${cmp.better.length}` : ''));
    if (o.more && Object.keys(o.more).length) L.push('', 'More turns to settle a suspicion: ' + Object.entries(o.more).map(([s, n]) => `${s} +${n}`).join(', ') + ' (a difference counts when the turns of the two builds stand apart, ' + (o.turns || TURNS) + ' turns each).');
    L.push('', '| scenario | metric | ' + (o.a || 'base') + ' | ' + (o.b || 'head') + ' | Δ | threshold | turns |', '|---|---|---:|---:|---:|---:|---:|');
    for (const r of cmp.rows) if (r.verdict || o.all) L.push(`| ${r.scen} | ${r.key} | ${fmt(r.a)} | ${fmt(r.b)} | ${r.ratio === Infinity ? 'new' : ((r.ratio - 1) * 100).toFixed(0) + '%'} ${r.verdict === 'worse' ? (r.gate ? '❌' : '⚠️') : r.verdict === 'better' ? '✅' : ''} | ±${(r.thr * 100).toFixed(0)}% | ${r.n} |`);
    if (!cmp.rows.some(r => r.verdict)) L.push('| – | no change beyond the noise | | | | | |');
  }
  L.push('', '| scenario | CPU mean | p95 | max | slow/min | spikes/min | miss | sync gens | read gens | draws | mem MB | top systems (ms/frame) |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|');
  for (const [name, s] of Object.entries(B)) {
    const m = s.m, top = Object.entries(s.sys).filter(([l]) => !/^Render\.frame$|^Walk\.draw$/.test(l)).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([l, v]) => `${l} ${fmt(v)}${s.budget[l] != null && v > s.budget[l] ? '⚠️' : ''}`).join(', ');
    L.push(`| ${name} | ${fmt(m['cpu.mean'].med)} | ${fmt(m['cpu.p95'].med)} | ${fmt(m['cpu.max'].med)} | ${fmt(m['slow/min'].med)} | ${fmt(m['spikes/min'].med)} | ${(m.miss.med * 100).toFixed(0)}% | ${fmt(m['sync gens'].med)} | ${m['read gens'] && m['read gens'].n ? fmt(m['read gens'].med) : '–'} | ${fmt(m.draws.med)} | ${m['mem MB'] && m['mem MB'].n ? fmt(m['mem MB'].med) : '–'} | ${top} |`);
  }
  return L.join('\n');
}
// over-budget systems of a folded build, worst first: [[scenario, label, ms, budget]]
export function overBudget(B) {
  const o = [];
  for (const [name, s] of Object.entries(B)) for (const [l, b] of Object.entries(s.budget)) if (s.sys[l] != null && s.sys[l] > b) o.push([name, l, s.sys[l], b]);
  return o.sort((x, y) => (y[2] - y[3]) - (x[2] - x[3]));
}
// Chrome on a shared runner can take longer to start than the launcher waits (a PR run died on "Timed out after 30000 ms while waiting
// for the WS endpoint URL" before its first turn): what failed by time alone is tried again, n times in all; any other failure is thrown at once
export async function again(fn, n = 3, timed = e => /TimeoutError|Timed out|timeout/i.test(String(e && (e.name + ' ' + e.message)))) {
  for (let i = 1; ; i++) { try { return await fn(i); } catch (e) { if (i >= n || !timed(e)) throw e; } }
}
