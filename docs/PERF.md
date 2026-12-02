# Performance pipeline

Anton (2026-12-02): "Добавь в пайплайн регулярное профилирование и поиск узких мест и исправления истинных причин и архитектурные
изменения для максимальной производительности - даже беспрецедентной".

## The pieces

| piece | where | what it does |
|---|---|---|
| Profiler | `src/game/98_perf.js` (`Perf`) | a clock on every per-frame entry of every system (found by name, not listed), Land's hot methods and the GL uploads; own time per label per frame, spikes with their culprits, budgets, worker answer times, streaming misses |
| Scenarios | `PERF_SCEN` in the same file | `idle`, `night` (lights, traffic), `drive` (216 km/h over the land), `flight` (100 m/s at 120 m), `tunnel` (a lit road tunnel at 90 km/h), `taxi` (a real ride to a town 0.5 km+ away), `map` (big map drag) |
| On a device | `?perf` / `?perf=drive,night` | live per-system overlay, or the scenarios with a 📋 copy of the full JSON report: real GPUs (Anton's M5 Max, phones) |
| Headless runner | `tools/perf.mjs` | one build or A/B by turns on one machine; `NODRAW` (default) counts draws without drawing; `PROF=1` adds the top functions of the main thread and the workers |
| Arithmetic | `tools/perf.lib.mjs` | medians of the turns, comparison with a threshold that grows with the noise, tables |
| CI | `.github/workflows/perf.yml` | each PR: PR vs main by turns, one updated comment, the check fails on a gating regression (the ratchet); nightly: main, all scenarios, 3 turns + CPU profiles → `history.json` on the `perf-data` branch |
| Dashboard | `perf/index.html` (Pages: /homy/perf/) | the nights per scenario, the systems over budget |
| Loop | scheduled task "Homy perf loop" | daily: read the latest night, take the top bottleneck no other thread owns, fix the cause, A/B, merge only objective wins, log it below |
| Tests | `tools/perf.test.mjs`, `tools/fps.test.mjs` | clocks cover the systems, own time adds up, spikes, the comparison; the frame rate controller |

## Rules

- A number from one run means nothing: runs differ by up to 30% and machines by more. Compare two builds by turns on one machine
  (`node tools/perf.mjs base.html head.html`), never a build with a stored number.
- Gating metrics: CPU mean and p95 per frame, spikes per minute, frames with the near land missing, columns made synchronously on
  the main thread, draws. A change counts only past both its tolerance and its absolute floor (`METRICS` in `tools/perf.lib.mjs`).
- Budgets (`PERF_BUDGET`): mean ms per frame at 60 fps. `Land.gen` has 0: the main thread never makes a column (workers do).
- Fix causes, not symptoms (Anton): a spike is explained by the systems that grew in that frame (`spikeList[].top`), a slow system by
  its CPU profile; architecture changes are welcome when the numbers show the structure is the limit.
- Merge a perf change only when the A/B shows an objective win beyond the noise; bring the rest as numbers.

## Ledger

| date | build | bottleneck | cause | change | A/B |
|---|---|---|---|---|---|
