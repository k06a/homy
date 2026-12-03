# Performance pipeline

Anton (2026-12-02): regular profiling in the pipeline, finding the bottlenecks, fixing root causes and changing the architecture for the highest performance.

## The pieces

| piece | where | what it does |
|---|---|---|
| Profiler | `src/game/98_perf.js` (`Perf`) | a clock on every per-frame entry of every system (found by name, not listed), Land's hot methods and the GL uploads; own time per label per frame, spikes with their culprits, budgets, worker answer times, streaming misses |
| Scenarios | `PERF_SCEN` in the same file | `idle`, `night` (lights, traffic), `drive` (216 km/h over the land), `flight` (100 m/s at 120 m), `tunnel` (a lit road tunnel at 90 km/h), `taxi` (a real ride to a town 0.5 km+ away), `map` (big map drag) |
| On a device | `?perf` / `?perf=drive,night` | live per-system overlay, or the scenarios with a 📋 copy of the full JSON report: real GPUs (Anton's M5 Max, phones) |
| Headless runner | `tools/perf.mjs` | one build or A/B by turns on one machine; `NODRAW` (default) counts draws without drawing; `PROF=1` adds the top functions of the main thread and the workers |
| Arithmetic | `tools/perf.lib.mjs` | medians of the turns; a difference counts by its size (tolerance, floor) and only when the turns of the two builds stand apart, eight turns each; a suspicion after two turns gets more turns of its scenario alone; tables |
| CI | `.github/workflows/perf.yml` | each PR: PR vs main by turns, one updated comment, the check fails on a gating regression (the ratchet); nightly: main, all scenarios, 3 turns + CPU profiles → `history.json` on the `perf-data` branch |
| Dashboard | `perf/index.html` (Pages: /homy/perf/) | the nights per scenario, the systems over budget |
| Loop | scheduled task "Homy perf loop" | daily: read the latest night, take the top bottleneck no other thread owns, fix the cause, A/B, merge only objective wins, log it below |
| Tests | `tools/perf.test.mjs`, `tools/fps.test.mjs` | clocks cover the systems, own time adds up, spikes, the comparison; the frame rate controller |

## Rules

- A number from one run means nothing: runs differ by up to 30% and machines by more. Compare two builds by turns on one machine
  (`node tools/perf.mjs base.html head.html`), never a build with a stored number.
- Gating metrics: CPU mean and p95 per frame, frames over 50 ms per minute (spikes, three times the running median, only point at the system that jumped: faster frames make the same hitches count as more spikes), frames with the near land missing, columns made synchronously on
  the main thread, draws. A change counts only past both its tolerance and its absolute floor (`METRICS` in `tools/perf.lib.mjs`).
- Budgets (`PERF_BUDGET`): mean ms per frame at 60 fps. `Land.gen` has 0: the main thread never makes a column (workers do).
- A read never makes land: inside a frame a read of a column that is not loaded finds nothing; only the land itself, a write and the
  player's own body make columns (docs/ARCHITECTURE.md, Performance). `read gens` (columns made inside a frame outside the own scopes)
  gates at zero; `blind reads` (looks past the loaded land, with who looked) are reported; `tools/readgen.test.mjs` tests the rule.
- Fix causes, not symptoms (Anton): a spike is explained by the systems that grew in that frame (`spikeList[].top`), a slow system by
  its CPU profile; architecture changes are welcome when the numbers show the structure is the limit.
- Merge a perf change only when the A/B shows an objective win beyond the noise; bring the rest as numbers.

## Ledger

| date | build | bottleneck | cause | change | A/B |
|---|---|---|---|---|---|
| 2026-12-02 | 420 | `Land.lodData` on the main thread, up to 130 ms a frame at speed | `lodLocal` kept every far tile of levels 0/1 over the street row on the main thread ("needs the furnished houses"), though a worker builds them byte for byte the same | only edited and lava tiles stay local; test `gen.test workers` (street tiles) | drive CPU mean −29% / −14% (two A/B sessions), p95 −20%, lodData 5.7 → 0.3 ms/frame; taxi lodData 0.43 → 0.04; flight −11%; frames over 50 ms unchanged (relight, other thread) |
| 2026-12-02 | 420 | the ratchet failed a faster build | spikes counted against the running median: faster frames make the same hitches count as more spikes | gating on frames over 50 ms per minute instead; spikes stay as a pointer to the system | `tools/perf.test.mjs` |
| 2026-12-02 | 427 | a fresh region (a guest over a canyon) takes seconds to show | every worker planned the same settlement cells again (each first column of a region: 1–2.5 s of `Settle.cell`); the town planner tested every tunnel cell against every tunnel (`Under.lay` 1.0 s) and rebuilt its whole summed-area table after each placed piece (0.4 s) | settlement cells made once and shared by the page (`StShare`), 'st' jobs first in the queue; a 32-cell index of tunnels; an incremental summed-area table; tests `gen.test workers`, `townfast` (the same plans) | cold (3 workers): near tile 1.9 → 0.96 s, 3×3 view 3.0 → 1.6 s (−46%), all done 5.0 → 3.2 s (−36%), worker time −30%, CPU per frame −43%; drive CPU −14% |
| 2026-12-02 | 427 | the worker answered nothing in the browser | a comment swallowed the push to the worker's job queue; every vm test called `LodPool.serve` directly | the vm harness drives the worker's real queue (`W.post`, `W.pump`) | `gen.test workers` (queue order and answers) |
| 2026-12-02 | 441 | draws +7–16% (night, drive, tunnel) after knees (build 432) | every moving part of a model was its own draw call; knees made a leg two parts | parts drawn in groups of up to 8, each on its own bone matrix (`uBone`, `partGroups` in 62_items.js); 241 models: 1030 parts → 421 calls | draws idle −29%, night −28%, drive −23%, tunnel −38% vs main (REP 2); CPU within noise |
| 2026-12-03 | 516 | `Lift.update` 4–8 ms a frame at speed, single frames of 270…690 ms (drive, flight) | every 0.5 s the chairlifts within 520 cells were asked of the generator on the main thread; each new cell of their 896-cell grid reads the land over hundreds of cells and plans what that needs (0.1…2.4 s in node) | records of the generator asked of the workers (`GenStore`, kind `lift`): the frame reads what is there, each missing cell goes to one worker once, every record made by any thread is shared; `frame plans` gates at 0; test `gen.test genstore` | A/B by turns, 3 workers: `Lift.update` drive 4.1–8.5 → 0 ms/frame (max 274–618 → 0), flight 1.5–3.9 → 0.02 (max 180–322 → ≤ 5.5); the whole frame within the noise: the same kind of hitch remains in `Folk.update` (town plan, 600–1100 ms), `Herd.update` (240–540), `Odds.over` under main-thread columns (350–540), `Bloom`, `Fauna`, `Train`, `Aqua` (270–570): the next kinds |
