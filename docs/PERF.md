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
| CI | `.github/workflows/perf.yml` | by hand only; with the number of a PR: PR vs main by turns, one updated comment, the run fails on a gating regression (the ratchet); with none: main, all scenarios, 3 turns + CPU profiles → `history.json` on the `perf-data` branch |
| Dashboard | `perf/index.html` (Pages: /homy/perf/) | the nights per scenario, the systems over budget |
| Loop | scheduled task "Homy perf loop" | daily: read the latest night, take the top bottleneck no other thread owns, fix the cause, A/B, merge only objective wins, log it below |
| Draws per system | `Perf.hookDraw`, `by` in every report | every draw call and its triangles go to the innermost system with a clock, the shadow pass apart: who fills the frame with calls |
| Memory | `Perf.mem`, `mem` in every report, `mem MB` in the tables | the game's own count by part: vertex buffers, the fixed textures by name (light volume, shadow maps, horizon, render targets), columns, models; the JS heap where the browser tells it. The whole process (heaps of the page and the workers, array buffers, WebAssembly, WebGL by format): `tools/leak.soak.mjs` |
| Render bench | `?perf=gpu` on a device, `SCEN=gpu NODRAW=0 node tools/perf.mjs` | what the drawing of each system costs: a still frame drawn whole, with the draws of one system left out, with the shadows off, at a quarter of the pixels, by turns; the card's own timer where the browser has one. Two pictures: the street, the land from above |
| Generator bench | `node tools/genbench.mjs`, `?perf=cold` on a device | ms per column and per far tile of each level through the worker's real protocol; with `node --cpu-prof` and `node tools/cpuprof.mjs` the stages by source file (own time, and time with what they call) |
| Tests | `tools/perf.test.mjs`, `tools/fps.test.mjs` | clocks cover the systems, own time adds up, spikes, the comparison, whose the draws are, the render bench on a made-up card, the memory of a report; the frame rate controller |

## Rules

- A number from one run means nothing: runs differ by up to 30% and machines by more. Compare two builds by turns on one machine
  (`node tools/perf.mjs base.html head.html`), never a build with a stored number.
- Gating metrics: CPU mean and p95 per frame, frames over 50 ms per minute (spikes, three times the running median, only point at the system that jumped: faster frames make the same hitches count as more spikes), frames with the near land missing, columns made synchronously on
  the main thread, draws. A change counts only past both its tolerance and its absolute floor (`METRICS` in `tools/perf.lib.mjs`).
- Budgets (`PERF_BUDGET`): mean ms per frame at 60 fps. `Land.gen` has 0: the main thread never makes a column (workers do).
- A read never makes land: inside a frame a read of a column that is not loaded finds nothing; only the land itself, a write and the
  player's own body make columns (docs/ARCHITECTURE.md, Performance). `read gens` (columns made inside a frame outside the own scopes)
  gates at zero; `blind reads` (looks past the loaded land, with who looked) are reported; `tools/readgen.test.mjs` tests the rule.
- A clock outside the graphics card measures its queue too. A browser hands the draw calls of a frame to the card and returns; the
  work is done later, and whoever waits for the card next pays for all of it. So a frame timed by the wall (no timer of the card:
  every iPhone) starts on an idle card (one pixel read back first) and is the mean of a few frames in a row; parts are compared only
  when each was measured from the same state. Anton's iPhone, 2026-12-03: the parts measured after 4 untimed frames and the whole
  frame after 12 made every part "cost" 60% of the frame, a part of 148 triangles too (`tools/perf.test.mjs`, a card with a queue).
- Fix causes, not symptoms (Anton): a spike is explained by the systems that grew in that frame (`spikeList[].top`), a slow system by
  its CPU profile; architecture changes are welcome when the numbers show the structure is the limit.
- Merge a perf change only when the A/B shows an objective win beyond the noise; bring the rest as numbers.

## Where the time and the memory go

The map of 2026-12-03 (build 526; a cloud machine of 4 cores, 3 workers, Chrome with a software card: the processor's numbers are
true, the card's are not). It says what to change and by which remedy; it is redrawn whenever a row is done or the profile changes.
The remedies in their order (docs/ARCHITECTURE.md, Performance): take the work away, take it out of the frame, ask less often, and
only then change the engine it runs on (WebAssembly, the graphics card).

**The frame** (mean ms per frame · frames over 50 ms per minute · the longest frame): idle 12 · 30 · 72; night 12 · 18 · 88;
drive 99 · 363 · 508; flight 41 · 160 · 577; tunnel 29 · 220 · 217; taxi 18 · 68 · 181; cold 22 · 30 · 298; map 51 · 60 · 403.

**The generator** (node, 109 s of profile): a column 2.7–3.2 ms; a far tile 11–23 ms (level 0) to 29–45 ms (levels 2, 3). Time
inside: far tiles 60% and columns 22%; under them the land function `Terr.at` 44% (its natural land 26%, biome 9%, noise 5% own),
the trees of far tiles 32–34% (`Flora.draw` 19%, `Sp.draw` 14%), the plan of roads and rails 20%, settlement sites 7%, the collector 5%.

**The memory** (a computer, after two drives): about 380 MB in all against the game's own count of 149. Outside the count: three
workers of 35 MB each (a whole copy of the game), WebAssembly memories 31, the JS heap 50. On a phone about 70 MB are textures of a
fixed size: the light volume 31, shadows 10, the far horizon 7–28.

**A street frame** (quality 3): 209 draws, 273 thousand triangles. The land 68 draws / 149k, furniture 22 / 68k, the moving bodies and
their shadows 90 draws for 9% of the triangles, all shadow passes 56 draws / 16%.

| # | what | measured | verdict | expected |
|---|---|---|---|---|
| 1 | a per-frame system asks the generator about a fresh area (`Plane`, `Folk`, `Herd`, `Nest`, `Fauna`, `Odds`) | hitches of 200–580 ms in flight and drive | out of the frame: the next kinds of `Facts` (32_land.js), never a second way | the longest frames of flight and drive |
| 2 | the light volume: the whole window is copied and relit on each move of 32 cells (`Land.lightTick`) | 32 of 99 ms a frame in drive; 22 MB + a 13 MB texture | the algorithm first (a window addressed by modulo, only the new slab), then the card (only shaders read the result) after the bench on a device | drive mean −30% |
| 3 | trees of far tiles are drawn voxel by voxel, then coarsened | a third of the generator | in place: a stamp per species, size and step | generator −25% |
| 4 | each worker plans roads and rails again | 20% of the generator | one plan per world, shared and kept in IndexedDB (docs/WORLDGEN.md, phase 0) | generator −15–20%, a second visit near zero |
| 5 | the land function | 44% of the generator | not WebAssembly now (Safari −10% at most, Chrome up to −25%: docs/WASM_SPIKE.md); fewer calls first; one Rust source only with the new generator | |
| 6 | columns made on the main thread at speed | `Land.gen` 10.6 ms a frame in drive | a consequence of rows 3 and 4 (workers fall behind) | |
| 7 | `Town.update` reads the ground and blocks per body | 5.3 ms a frame in drive | in place: tops of columns and a dense index | |
| 8 | one draw call per moving body | 90 of 209 draws for 9% of the triangles; 0.7 ms a frame of binding | the card: instancing, one buffer of matrices | draws −40% |
| 9 | the minimap and the big map sample the land point by point | `BigMap.focus` 21 ms a frame, `Minimap.sample` 0.44 | the card: an ortho picture drawn from the far tiles | map mean −50% |
| 10 | messages between threads | 0.6–0.7 s per 12 s | done in part (build 580): the buffers were handed over already, the price was the count of messages; chunks go to the mesher in packs, far tiles are stored by the worker that built them (docs/ARCHITECTURE.md, "What crosses between threads"). Left: 4,100 asks of a column per 12 s of a ride, about 20–50 µs each, which a pack does not help | drive −3%, flight −2% of the page's time |
| 11 | a worker is a whole copy of the game | 35 MB each | a bundle of the generator alone | −60 MB with three workers |

**An iPhone** (Anton's, build 548: `?perf=gpu` with the card waited for before the clock, quality 4, a picture of 660×1194, noise
±0.25 ms; and `?perf=cold,drive`). The three reports before it (builds 537, 538) had the card's queue in every line (the rule
above); what was worked back from them, about 2 ms a million triangles, held.

| view | whole frame | draws | triangles | the land | the pixels | shadows | the sea |
|---|---|---|---|---|---|---|---|
| street | 6.75 ms | 475 | 2.42M | 4.75 ms (70%) | 2.67 ms | 0.75 ms | 0.00 |
| above | 8.25 ms | 496 | 2.52M | 6.50 ms (79%) | 3.67 ms | 1.00 ms | 0.50 ms |

The land by level (street · above, triangles): exact voxels 299k · 356k; cubes of 0.4 m 729k · 750k; cubes of 0.8 m 1.04M · 1.06M;
cubes of 1.6 m 67k · 74k. Drawing (the page's side of it included: no timer of the card on an iPhone) is 40 to 50% of a 60 fps
frame at the quality the controller had reached: the controller turns what is spare into quality, so the card is used, not
starved. 83% of the land's triangles are the two middle far levels and the exact voxels are a seventh: the one lever on the card's
side is the triangles of those levels (2.2 to 2.9 ms a million). The shadows and the sea stay as they are; the moving bodies and
their shadows are lines of 0.25 ms there, so row 8 is no gain on this phone.

The page's side, `drive` (45.8 fps; CPU of a frame p50 10, p95 26, max 234 ms; quality 5.5), by harm:

| # | what | measured on the phone | whose | remedy |
|---|---|---|---|---|
| 1 | `Land.lightTick` | 3.3 ms a frame of a budget of 1, p95 14; in 7 of the 10 longest frames; 13.7 MB of texture a relight (140 MB/s of uploads) | row 2 (the tree of the world) | the algorithm, then the card |
| 2 | a per-frame system asks the generator | `Folk.update` 208 ms, `Train.update` 88, `Plane.update` 77 (cold), `Aqua.update` 15 to 29 | row 1 | the next kinds of `Facts`, `Folk` first |
| 3 | `Sea.tick` | 2.2 ms a frame, one frame of 68 (521 ms on a new land, build 579) | done: the depth field comes in blocks from a worker (`Facts` 'sea') | `tools/seafill.test.mjs` |
| 3a | a new cell of the road net (`Roads.near` → `Roads.cell`) | 0.5 to 1.9 s once a cell of 320 m; by parts: the ground records of settlements a third, then the railways (`Rail.cand`), the footpaths (`Roads.walk`), the lines of the roads | done: the records and the cells come from a worker (`Facts` 'grd', 'rdc'); left: the cells of the first frames of a game (`Roads.late`, `Settle.late`), and the lines the navigator and the traffic ask of the page (`Roads.list`) | `tools/grdfact.test.mjs`, `tools/rdcell.test.mjs` |
| 4 | `Navi.tick`, `Navi.step` | 147 ms once at the start, 42 to 76 on the way | open | the search out of the frame |
| 5 | `Land.meshChunk`, `Land.lodData` | 1.1 ms a frame of a budget of 1; 16 to 17 ms on the main thread | open | |
| 6 | `Mem.step` | 18 ms in one frame | the memory work | |
| 7 | `Town.update` | 22 ms in one frame | row 7 | |
| 8 | blind reads | 26 by a reader without a name | open | name the reader first |

`cold` on the phone: the near land after 0.36 s, the view after 0.6 s, everything after 4.35 s (the cloud machine: 1.67, 1.92,
4.98); a far tile 1.7 ms and a column 0.48 ms of a worker's time, about eight times the cloud machine's cores. The start there is
not held by the generator. Rows 1, 2 and 4 are one cause: work that follows the world, not the frame, is done inside the frame.

The memory is that phone's hard limit: 187 MB of a budget of 260 after the drive at quality 5.5 (the picture's targets with the
canvas 39, buffers 35, columns 35, the light volume 31, the far horizon 28, shadows 10), and 239 at quality 2.5 in an earlier,
longer session (buffers 76, columns 58). A budget of 169 in a report is 260 less one death: the system had closed that page for
memory once (`Mem.lvl`, 00_util.js), and the quality then starts at 1 at most. The canvas with its copy is 24 MB at the display's
3×: a canvas of the picture's own size scaled by the browser would free most of it. Outside the count: the worker (about 30 MB),
the WebAssembly memories and the JS heap.

Already in WebAssembly: the mesher of chunks and models, the kernel of the light, lava. Rows 2 and 7 belong to the work on the tree
of the world. To draw the map again:

```
MINIFY=0 BUILD_N=999 node build/build.mjs && cp index.html tmp/main.html
PROF=1 REP=2 CORES=8 OUT=tmp/prof node tools/perf.mjs tmp/main.html          # the frame, the systems, the functions of the page
node --cpu-prof --cpu-prof-dir=tmp/prof tools/genbench.mjs && node tools/cpuprof.mjs tmp/prof/CPU.*.cpuprofile   # the generator
node tools/leak.soak.mjs                                                     # the memory by kind
?perf=gpu on the device itself                                               # the card: what each part of the frame costs
```

## Ledger

| date | build | bottleneck | cause | change | A/B |
|---|---|---|---|---|---|
| 2026-12-02 | 420 | `Land.lodData` on the main thread, up to 130 ms a frame at speed | `lodLocal` kept every far tile of levels 0/1 over the street row on the main thread ("needs the furnished houses"), though a worker builds them byte for byte the same | only edited and lava tiles stay local; test `gen.test workers` (street tiles) | drive CPU mean −29% / −14% (two A/B sessions), p95 −20%, lodData 5.7 → 0.3 ms/frame; taxi lodData 0.43 → 0.04; flight −11%; frames over 50 ms unchanged (relight, other thread) |
| 2026-12-02 | 420 | the ratchet failed a faster build | spikes counted against the running median: faster frames make the same hitches count as more spikes | gating on frames over 50 ms per minute instead; spikes stay as a pointer to the system | `tools/perf.test.mjs` |
| 2026-12-02 | 427 | a fresh region (a guest over a canyon) takes seconds to show | every worker planned the same settlement cells again (each first column of a region: 1–2.5 s of `Settle.cell`); the town planner tested every tunnel cell against every tunnel (`Under.lay` 1.0 s) and rebuilt its whole summed-area table after each placed piece (0.4 s) | settlement cells made once and shared by the page (`StShare`), 'st' jobs first in the queue; a 32-cell index of tunnels; an incremental summed-area table; tests `gen.test workers`, `townfast` (the same plans) | cold (3 workers): near tile 1.9 → 0.96 s, 3×3 view 3.0 → 1.6 s (−46%), all done 5.0 → 3.2 s (−36%), worker time −30%, CPU per frame −43%; drive CPU −14% |
| 2026-12-02 | 427 | the worker answered nothing in the browser | a comment swallowed the push to the worker's job queue; every vm test called `LodPool.serve` directly | the vm harness drives the worker's real queue (`W.post`, `W.pump`) | `gen.test workers` (queue order and answers) |
| 2026-12-02 | 441 | draws +7–16% (night, drive, tunnel) after knees (build 432) | every moving part of a model was its own draw call; knees made a leg two parts | parts drawn in groups of up to 8, each on its own bone matrix (`uBone`, `partGroups` in 62_items.js); 241 models: 1030 parts → 421 calls | draws idle −29%, night −28%, drive −23%, tunnel −38% vs main (REP 2); CPU within noise |
| 2026-12-03 | tools | the comparison of a PR died before its first turn ("Timed out after 30000 ms while waiting for the WS endpoint URL"), then the comment step crashed on the missing table | Chrome on a shared runner can take longer to start than the launcher waits | a start that only ran out of time is tried again, three times in all, each with 90 s (`again` in tools/perf.lib.mjs); a run without a table says so plainly. The loop of that day had also taken chairlifts out of the frame (`Lift.update` 4–8 ms a frame, hitches of 270–690 ms); main got the same through Facts (32_land.js, build 520) first, so that one mechanism stays and the loop's own was dropped: the next systems of that class (residents, herds, finds) register kinds of Facts | `tools/perf.test.mjs` (three checks of `again`; own time on a made-up clock) |
| 2026-12-03 | 527 | no map of where the time and the memory go: what moves to WebAssembly or to the card was argued by the name of the technique | a report said how long a system ran, not whose draws and triangles a frame is made of, what a part of it costs on the card, nor what the memory is made of | draws and triangles per system and the memory by part in every `?perf` report (`by`, `mem`; `mem MB` in the A/B, not gating); the render bench `?perf=gpu` (`Perf.gpu`: a still frame whole, without one system, without shadows, at a quarter of the pixels, by turns); `tools/cpuprof.mjs`; the map above | `tools/perf.test.mjs` (a made-up card: the cost of each part is recovered); no speed change in this build |
| 2026-12-03 | 539 | on an iPhone the render bench said every part costs 60% of the frame (a part of 148 triangles too), and a report copied early ended in "null" | no timer of the card there, so the wall clock: the card does the work of the untimed frames when it is next waited for, and the whole frame was timed after 12 of them, a part after 4; nothing on the screen said the second view was still being measured | a wall-clock frame starts on an idle card and is the mean of 4 in a row; the bench names the view it measures and the wait for the land; a copy made during a run says it is not whole; the land's draws and triangles by level of detail in every report (`land`) | `tools/perf.test.mjs` (a card with a queue; the copy of an unfinished run; the levels) |
| 2026-12-03 | 548 | the render bench on an iPhone said 330×597 for a view drawn at 660×1194, and the memory after it counted the picture's targets 12 MB short | the size was read after the last turn, which for a view of seven parts and eight turns ends on the quarter picture; the picture's size was put back but no frame was drawn before the memory was read | the size is taken when the parts are counted; the bench hands the picture back as it found it and draws it once (`Perf.gpu`) | `perf.test`: a made-up card whose targets follow the picture's size, the turn that ends on the quarter picture |
| 2026-12-05 | 650 | worker RAM duplication (row 11), Far-LOD triangle flood (83% of GPU land tris), per-body draw calls (row 8), and `Land.gen` / `Terr.at` redundant spatial checks (row 5) | each worker loaded the full client/catalog bundle; Far-LOD `k=0..2` emitted unmerged cell quads; repeated rigid/stationary models issued separate draw calls; `Terr.at` re-queried road/air/port/fall cells 256× per column | `wkSrc` strips client & 1,185 catalog items (`3,697.5 → 1,698.9 KB`, −54.0% worker JS, 0 extra HTML bytes); `LodMesh` 2D greedy coalescing (`−48.6%` Far-LOD tris & VBO); `InstBatch` `drawElementsInstanced` (`aIm0..aIm3`); `Terr.colBegin`/`colEnd` column presence scoping (`Terr.at` 38.2 µs, `Land.gen` 32.6 ms/col, 2.15× faster); sliding `LightVol` window (#673) | `perf_arch.test`, `lightbox.test`, `gen_prof.mjs` |
| 2026-12-20 | 668 | a flight: the workers 90–100% busy, far tiles 0.2 s late at the median, the main thread at 72 ms a frame | half of the workers' time was whole plans of towns only seen from afar (the far record needs streets and volumes; the town's plants and the index are 31–42% of a plan); the site of every windmill was searched by each worker (51 searches for 15 mills). Not the cause, though the profile suggested it: plans made twice (counted: 11 plans for 9 towns) | the plan for a far tile stops at the stage `built` and is finished only for who needs it whole (`Settle.planFar`); the sites of mills and wind farms are worked out once and passed round (`MemoShare`); a perf report counts town plans (`plans`); `tools/prof.mjs` got `ISO`, `PRE`, `POST` | flight, 3 turns each, 4 workers: CPU mean 72.0 → 50.6 ms (−30%), p95 168 → 128 (−24%), triangles of far land drawn in the same seconds +27%, draws +13%; whole plans in a flight 11 → 1–2 |
