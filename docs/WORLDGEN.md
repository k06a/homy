# World generator v2: layered, lazy, parallel

Anton asked (2026-12-02) for a new hierarchical deterministic generator that parallelises easily, with the architecture as the main
concern: fast and good even on weak devices.

**TL;DR.** The world is cut into **levels** (macro 20.5 km → region 5.12 km → district 1.28 km → block 320 m → lot 64 m → column).
A level is computed in **chunks** of a fixed size. A chunk reads **only levels above it**, inside a window of **declared padding**, and
draws every random number from a **hash of its key**. With these three rules:

- the cost of the first column has a fixed upper bound (a few chunks per level, not 400 to 570 settlement cells);
- chunks of one level are independent, so any worker can compute any chunk in any order and get the same bytes;
- a chunk is a small immutable record under a key, so workers share it and the next session reads it from the disk cache.

Decisions are **correct by construction**: a parent reserves space and assumptions, and its children are made to keep them. Critics
(overlap checks, floating pieces, unreachable doors) stay, but only in tests.

Visual review of the literature: https://claude.ai/artifact/6GoS98eNitdfrPxbuVCr5m (14 works, a schematic each, what we take and what
we don't).

## 1. Why: what the first column costs today

Measured in node (`tools/gen/load.mjs`, the worker path, current main, gw 55), first `Terr.at` in a fresh area:

| world | first `Terr.at` | `Terr.nat` calls | settlement cells | roads planned | one `Terr.nat` |
|---|---|---|---|---|---|
| canyon | 1189 ms | 194 004 | 387 | 133 | 7.3 µs |
| volcano + canyon | 1277 ms | 180 396 | 407 | 107 | 37.6 µs |
| plain | 1083 ms | 136 933 | 432 | 138 | 4.7 µs |

The perf thread measured the same in a canyon world in a worker: 2.0 s to the first column, 567 settlement cells in a 7.7 × 7.7 km
window, 228k `Terr.nat` calls (settlement sites 1.2 s, highway branches 0.6 s, lava 0.7 s, bridges 0.4 s), and **every worker repeats it**.

Where that time goes (`tools/cone.test.mjs`, the same three worlds; nested times overlap): settlement sites (`Settle.site`, mostly
`Settle.look`) 500–730 ms, lava flows traced for the volcanoes around (`Terr.lavaPlan`, also in worlds without a chosen relief)
220–340 ms, road lines, footpaths and profiles 150–400 ms; `Terr.nat` itself is 630–880 ms of it, spread over all of these.

The cause is structural, not a slow function:

1. **Coarse decisions read the fine field.** Where a town stands (`Settle.look`, 31 samples per try, up to 5 tries plus river/coast pulls
   per cell and per kind) is decided on `Terr.nat`, the full-detail height with dunes, landforms, lava stone and the home scene in it.
   A level reads a level below it, so the hierarchy is upside down.
2. **Transitive padding is undeclared.** A road cell asks for candidate roads 3 cells around (`Roads.cand`), each road's ends and the
   "nobody between them" test ask for settlements around them (`Roads.own`), each road profile asks for every crossing road
   (`prof` → `cand` over the road's whole bounding box), and so on. No layer states how far it reads, so the cone is whatever the
   recursion reaches: about 400 to 570 cells of 320 m for one road cell.
3. **Nothing is shared.** Each worker (and the main thread) holds its own `T._stm`, `T._rn` maps, so 4 to 6 workers do the same 2 s.
4. **Phones have no workers at all.** A worker is a second copy of the whole game (about 50 MB), so `LodPool` starts
   `min((cores/2) - 1, Mem.budget / 400)` of them: a phone (budget 140 to 480 MB) gets 0 and plans everything on the main thread.

## 2. What the field says (sources)

| Work | Takes | Leaves |
|---|---|---|
| Johansen, **LayerProcGen** (2013–2024), [dependencies](https://runevision.github.io/LayerProcGen/md_LayerDependencies.html), [effect distance](https://runevision.github.io/LayerProcGen/md_EffectDistance.html) | The frame: layers of chunks, declared padding ≥ effect distance, a DAG of layers, "same chunk, same result in any order" | Unloading without a cache |
| Merrell, Model Synthesis; Boris the Brave, [Infinite Modifying in Blocks](https://boristhebrave.com/2021/11/08/infinite-modifying-in-blocks) (2021) | Offset block grids (4 layers, 12 dependencies) for constraint patterns with a guaranteed fallback | Anything larger than a block |
| Salmon et al., [Parallel Random Numbers: As Easy as 1, 2, 3](https://users.cs.utah.edu/~hari/teaching/bigdata/random123sc11.pdf) (SC 2011); Eiserloh, Noise-Based RNG (GDC 2017) | Counter-based randomness: a number is a hash of its key, no state | Cryptographic strength |
| Minecraft `random_spread` structure placement (spacing, separation, salt); jigsaw size limit | One site per region cell inside a margin; a bounded structure size is the padding | |
| Toussaint, The relative neighbourhood graph (1980) | Our road rule already is the RNG; with a bounded edge length it is local | |
| Luby, A simple parallel algorithm for the maximal independent set problem (SIAM J. Comput. 1986) | Conflicts between candidates resolved by hashed priorities in 1–2 local rounds | Many rounds (each round grows the padding) |
| Parish & Müller, Procedural Modeling of Cities (SIGGRAPH 2001) | "Global goals, local constraints" as cost fields from the parent | Growth from one global queue (order-dependent) |
| Chen et al., [Interactive Procedural Street Modeling](https://web.engr.oregonstate.edu/~zhange/images/street_sig08.pdf) (SIGGRAPH 2008) | Street patterns from a local tensor field, traced inside one town | Tracing across a region |
| Lipp et al., [Layers of Procedural Content](https://www.cg.tuwien.ac.at/research/publications/2011/lipp2011a/lipp2011a-draft.pdf) (EG 2011) | Hard merge by priority: home > roads > towns > nature, the lower layer clipped by the upper | Global graph cut |
| Emilien et al., [Villages on arbitrary terrains](https://perso.liris.cnrs.fr/egalin/Articles/2012-villages.pdf) (TVC 2012) | Interest maps and road reuse inside one village | World-wide interest maps |
| Génevaux et al., [Terrain from hydrology](https://www.cs.purdue.edu/homes/bbenes/papers/Genevaux13ToG.pdf) (SIGGRAPH 2013) | Rivers first on a coarse level; height = local primitives with compact support | Growing the network over the whole domain |
| Smelik et al. 2014 [survey](https://www.cs.purdue.edu/homes/bbenes/papers/Smelik14CGF.pdf); Galin et al. 2019 [terrain review](https://www.cs.purdue.edu/homes/bbenes/papers/Galin19CGF.pdf) | Consistency between generators of different kinds through one direction of reading | Erosion at fine scale |
| Johansen, LayerProcGen, [contextual generation](https://runevision.github.io/LayerProcGen/md_ContextualGeneration.html); Johansen, [the simulation, functional and planning approaches](https://www.gamedeveloper.com/design/procedural-world-generation-the-simulation-functional-and-planning-approaches) (2015) | Two of the three ways neighbours agree: a thing that crosses is owned by one chunk and seen by the others through their padding; "each chunk is given certain criteria it must meet in order to fit into the overall plan" (rule 9: the criteria are a record of the border) | Leaving the agreement to each generator |
| [Plate-Local River Generation](https://arxiv.org/pdf/2610.00301) (2026) | The third way: what cannot be agreed cheaply does not cross (a river stays inside its plate, the margin is wider than the warp) | Rivers that end at every plate border |
| Cohen et al., Wang Tiles for Image and Texture Generation (SIGGRAPH 2003) | The edge is decided first and a tile is made to fit its four edges | A fixed tile set |
| No Man's Sky ([GDC 2017](https://gdcvault.com/play/1024265/Continuous-World-Generation-in-No)), Dwarf Fortress | Seed tree; "bake and keep" only for the top level | A finite pre-simulated world |

## 3. The levels

Sizes are powers of two times the settlement cell `ST_G` = 1600 cells (320 m), so today's cells nest exactly.

| Level | Chunk | Reads (padding) | Owns and publishes | Est. cost of a chunk* |
|---|---|---|---|---|
| **M** macro | 20.48 km | seed only (M ± 1 chunk for drainage) | continents, oceans, islands, climate belts, the river tree with Strahler orders, coarse height `H_M` at 320 m, the home scene's footprint | 20–40 ms, once per session, cached on disk |
| **R** region | 5.12 km | M (0) · R sites ± 1 settlement cell | coarse height `H_R` at 40 m with its error bound, settlement sites and kinds, cultures, the road graph (edges, classes), airports, ports, volcano and lair sites | 30–60 ms |
| **D** district | 1.28 km | R (± longest edge ≈ 1 km for lines) · M | road lines (bend on `H_R`), profiles, bridges, tunnels, junctions and ramps, rail, lava beds, river beds refined with fixed ends, `H_D` at 10 m | 20–50 ms |
| **B** block | 320 m | D (± 1 block) · R | the whole plan of the settlement it owns (streets, lots, buildings as volumes, squares, car parks), village growth, field patterns, keep-out masks | 5–80 ms (a city is the big one) |
| **L** lot | 64 m | B (± 8 m) · D | buildings in voxel form, interiors, furniture, trees and small plants, props | 1–10 ms |
| **C** column | 3.2 m | L, D, M (0) | voxels: height from local primitives + masks of all levels above | 2–3 ms (as today) |

Railway lines (gw 80, `src/game/35_track_net.js`) sit at the same levels as the loops. The choice of a line, its termini and middle
towns, double track and the yards belong to R, because they read only the region's settlement sites, kinds and heights. The polyline
round the settlement discs, the grade line, the spans and the signals belong to D. A line stays inside its region's reach box
(`RL_REACH`), like a loop, so its padding is the one already declared for rail.

Trunk lines (gw 92, `src/game/35_track_trunk.js`) add a level between R and the world: the corridor of a band of three rows of regions.
A joint reads only what lies below it and asks nothing back (the sites of the settlements around, the land, the airports and the home),
so it is the same whoever asks. A piece reads its two joints and the regions' settlement sites between them; which variant of a piece
is built (through, to a terminus, from a terminus) is settled by a question that passes along the corridor one way only. A region's own
railway reads the trunk pieces that can reach its box (`Rail.trCand`) and keeps clear of them.

Station roads (gw 100, `Rail.sroad`) are read the other way round: a road laid from a railway. A railway is laid over the roads, so
the two would read each other; the rule is that a railway being made (`Rail.mk`, held by `Rail.make` and by the laying of a trunk
piece) is given the net without station roads, whoever asked first, and `Roads.into` does not keep an answer given meanwhile. The
line of a station road needs only where its station stands and the site of its town, so its padding is that of a road of its town.

\* Estimates from today's per-call costs (a reduced height sample costs about 3 µs; a 128 × 128 field is about 16k samples). They are
targets to measure in each phase, not results.

**The first-column cone.** A chunk of level k needs the chunks of level k+1 that its rectangle plus padding touches: 1 to 4. So the first
column needs at most about 1 M + 4 R + 4 D + 4 B + 4 L chunks, i.e. about 0.3 to 0.6 s on one desktop thread cold, and the M/R/D
chunks are shared by every later column for kilometres. Moving 1 km costs a few D, B and L chunks; today it costs 230 to 290 ms in the
canyon and volcano worlds of the table above. Target: **first column cold ≤ 150 ms with workers, ≤ 400 ms on the low-end profile with
none; 0 ms from the disk cache**.

## 4. The rules every level follows

1. **Read up, never down.** A level reads only levels above it (and its own level inside its padding, for one negotiation round).
   `Settle.look` on `Terr.nat` becomes a lookup in `H_R`. The home scene (lot, home street, the cliff, lake, river and sea of the chosen
   location) is a pinned layer published by M with its footprint, so everything below reads it the same way.
2. **Declared padding.** Each level declares `{ size, reads: [[level, padding], …] }`. In tests, a guarded reader throws when a chunk reads
   outside its window (`tools/lv.test.mjs` "padding audit"). Padding must cover the effect distance of every rule (LayerProcGen);
   iterations add up, so negotiation is limited to one or two rounds.
3. **Randomness is a hash of the key.** `rnd(seedW, level, i, j, stream, n)`, a Squirrel5/PCG-style integer hash, the same in JS and Rust
   (`Dm` math for anything agents share). `RNG(seed)` with state is allowed only inside one chunk, seeded from that chunk's key.
4. **One owner.** Every object belongs to the one chunk of its level that holds its anchor point (a town's centre, an edge's lesser end as
   today in `Roads.own`, a bridge's middle). Neighbours see it through their padding and never re-decide it.
5. **Reserve, then fill (correct by construction).** A parent publishes reservations: a town disc with its level and skirt, a road corridor
   with its profile, a bridge deck, an airport strip. A child fills only inside what it was given and may not break the parent's
   assumption; the parent's assumption is enforced below (the pad levels the ground, the corridor masks plants). Conflicts at one level are
   resolved by hashed priorities (Luby MIS) in one round: a site wins if it has the highest priority among the sites it overlaps.
   Layers merge by fixed priority with a hard merge (Lipp): home > roads and rail > settlements > landforms > nature.
6. **Band-limited fields with a bound.** Each level publishes the fields its children decide on (height, slope, wetness, travel cost) at
   its own resolution: `H_M` 320 m, `H_R` 40 m, `H_D` 10 m. A field also publishes the largest amount finer detail can add
   (`|H − H_R| ≤ ε_R`, known from the amplitudes of the octaves left out), so a decision such as "relief across the town disc ≤ 44 m" is
   made conservatively on `H_R ± ε_R` and then made true below by the pad. No decision reads a finer field than its own level.
7. **Records, not object graphs.** A chunk's output is immutable typed arrays plus a small header (version, key, byte length, FNV hash),
   with no pointers to other chunks: references go by key (`R:i:j#k`). This is what makes a record transferable between workers, storable
   on disk and hashable in tests.
8. **Versioned keys.** A key carries the generator version of its level: `gw` today, a per-level version later. An old world keeps
   computing its old records; a changed generator simply misses the cache. Old worlds look the same forever (the GENV promise).

9. **A meeting is a record (edges before faces).** Wherever two pieces that are made apart meet, what passes between them is named
   once, in a record made above both, and each piece builds up to it; nothing passes beside it. The meetings and their records:
   two chunks of a level → the border between them (`Lv.edge`, below); two lines → the junction (`Xing`); a line and water → the span
   (`Span`); a line and a settlement → the gate (`Edge.gates`, today `Roads.into`); two water bodies of different levels → the fall or
   the rapids. Agreement is then one fact read twice, not something two generators arrive at separately.
   A border is declared as `Lv.edge(id, { lv, reads, make(T, ax, i, j, x0, z0, s) })`: `ax` 0 is the border x = i·s between the chunks
   (i − 1, j) and (i, j), `ax` 1 the border z = j·s between (i, j − 1) and (i, j). It reads the levels above only (never its own: its two
   chunks would read each other through it) and is made before both chunks; `Lv.side(T, id, i, j, d)` gives a chunk its four sides, the
   same object as its neighbour gets; a chunk declares `reads: { edgeId: 0 }`, and the audit records a read of any other border.
   A border record holds **ports** (what crosses: kind, class, the cells of the border under it, the heights along them, on the ground,
   a deck or a tunnel) and the **water** along it with its level. Today's world has one (`src/game/39_edge.js`, `Edge`): the border
   between two settlement cells, its ports read from the lines of the network (`Roads.all`, the same list a cell draws from) and its
   water from the natural land (`Terr.natC`), so no cutting, pad or embankment decides where water stands. Phases 4 to 6 make the B
   chunks from their four sides; until then the seam test (section 8) holds today's generator to the records.
   A new thing that crosses borders (a canal, a power line, a brook below a waterfall) becomes a kind of port.

## 5. Sharing between workers and sessions

**Store.** One `GenStore` per page, on the main thread: `key → ArrayBuffer` with an LRU by bytes and by distance to the player.
Budget `min(32 MB, Mem.budget / 8)`; upper-level records are small (R ≤ 64 KB, D ≤ 128 KB, a B town plan ≤ 256 KB).

**Single flight.** A worker that needs a record asks the store. If the store has it, it posts a copy (a memcpy of a few KB). If someone
is computing it, the request waits for that job. If nobody is, the store gives the job to the asking worker (it is idle anyway, waiting)
and every other asker waits for its answer. Each record is computed once per session.

**Scheduler.** A request for a column expands into its cone (rules 2 and 4 give the exact list of keys). The cone is a DAG, so chunks of
one level whose parents are ready go to whichever worker is idle, highest level first, nearest to the player first. This is where
"параллелить изи" comes from: no locks, no order, only keys.

**Disk.** IndexedDB store `gen`, key → record, written after a record is made, read before computing; budget 50 MB on a computer and
10 MB on a phone, evicted by last use. The version in the key makes stale entries harmless. Re-entering a world, or the next start of the
game, finds its M, R and D records on disk.

**Later, if measured worth it:** a `SharedArrayBuffer` store (needs cross-origin isolation, which GitHub Pages can only get through a
service-worker shim) would remove the copies; the copies are KBs, so it is not the first thing to do.

## 6. Weak devices

Today a phone gets no workers and plans everything on the main thread; parallelism alone cannot fix it. The design answers with:

- **A bounded cone** (section 3): the lever that works with 0 workers.
- **A planner worker that is not a copy of the game.** (Measured in phase 2: the code is only ~16 MB of a worker's 29–40 MB, so this was not built; phones got their worker by counting it at its measured cost.)
  The plan was: the levels M, R and D need only utilities and generator code (files 00–39 without
  items, meshes or renderer). Built as its own small worker script (about 5 to 10 MB in memory instead of about 50 MB), it fits a phone's
  budget, so a phone gets one planner worker and the main thread never plans.
- **Time slices.** A chunk of any level must fit 8 ms on the reference desktop thread and 30 ms on the low-end profile. If a level's chunk
  measures more, it is split into internal sub-levels (LayerProcGen's internal levels), never sped up by skipping rules.
- **Quality by level of detail, never by correctness.** A far tile and the big map read the same records (a town as its footprint and
  streets, a road as its line and profile) instead of running a different generator. A weak device sees less detail far away, never a
  different world.
- **Memory.** The store and the disk cache have budgets from `Mem`; dropping a record only costs recomputing it.
- **Measured on a weak profile.** The `cold` perf scenario (teleport into a fresh area, seconds until the world is ready) runs with
  0, 1 and 2 workers and with CPU throttling ×4 (`Emulation.setCPUThrottlingRate`), and the ratchet gates on it.

## 7. Where today's systems go

| Today | Level | Change |
|---|---|---|
| `Terr.geo`, `macroInit`, islands, climate belts (31_terrgeo.js) | M | Already noise fields: they become the M record plus `H_M`; river tree with Strahler order computed per M chunk with padding |
| `Settle.cell`, `geoSite`, `look`, `dress`, `Cult.pick` (34_settle.js, 36_cult.js) | R | Sites from `H_R` and the M rivers/coasts; Luby round at cell borders |
| `Roads.own` (edges), spurs, `Air` sites, `Port` sites, rare lairs (`Terr.rares`), volcano sites | R | Graph on R sites, edge length bounded (city edges ≤ 3.2 ST_G = the R padding) |
| `Roads.edge/bend/prof`, `Span.prof`, `Xing`, `Tunnel`, `Rail`, `Terr.lavaPlan` (31_terrforms.js), river beds | D | Lines on `H_R`, profiles on `H_D`; crossings found among the edges of the D window only |
| `Settle.plan`, `Vill`, `Urban`, `Arch`, `Bldg`, `Plaza`, `Garage`, fields (`Farm`) | B | A plan is the record of the block chunk that owns the town's centre; plans bigger than a block read their own owner by key |
| houses, furniture, `Flora` trees, props, `Odds` (31_terrain.js small/props, 33_*.js) | L | As today, keyed by the lot |
| `Land.gen` columns, far tiles (`lodData`), `RayFar`, big map | C and readers | Read records; far levels read R/D/B records instead of sampling `Terr.at` |

## 8. Tests (critics live here, not in the generator)

- **Order and worker independence:** every level's chunks computed in raster order on copy A and in a shuffled order across 3 game copies
  on B give the same record hashes (extends `tools/gen.test.mjs determinism`, which checks this for columns and tiles today).
- **Padding audit:** a guarded reader per chunk throws on a read outside the declared window.
- **Cone budget:** the number of chunks and the time per level for the first column of several worlds stay under a ceiling (a ratchet; the goal is kept beside it, `tools/cone.known.json`).
- **Invariants by property, over many seeds:** no two reservations of one level overlap; every road edge has its two ends; every town
  touches its roads; columns never float (the existing `gen.test` parts town, land, roads keep running).
- **Seams** (`tools/seam.test.mjs`, 12 worlds: cliffs, seas, rivers, lakes, an island, canyons, volcanoes, rifts): the records of 600
  borders are the same in any order and copy, and the two cells of a border list the same ports as the border; the built columns on
  both sides (1.9 million) have a surface at each port's height, no line is built across a border that the record does not name, water
  stands at one level on both sides, never as a wall and only where the record names it; from the end of every road a way without a
  step leads on into its settlement. What it finds is counted by kind in `tools/seam.known.json`, a ratchet that only falls.
- **Golden records per level** for pinned worlds (as `tools/gen/golden.json` today).
- **Speed:** the `cold` scenario A/B with 0/1/2 workers and throttling.

## 9. Migration plan

Every phase is its own build, merged only with a measured win in time-to-ready-world and the tests above. A phase that changes what a
world grows is gated by a new `GENV.gw` and gets golden worlds; older worlds keep their path and get only the phases that keep their
bytes.

| Phase | What | World changes? | Measure |
|---|---|---|---|
| 0 | (perf thread, in progress) settlement planning shared by the workers and cached; bytes identical | no | `cold` with 1–6 workers |
| 1 | **Frame** (build 427+, done): `Lv` levels with sizes and declared reads (`src/game/30_lv.js`), the key hash RNG `lvHash`/`lvRnd`, the padding audit, the cone ratchet on today's generator (`tools/lv.test.mjs`, `tools/cone.test.mjs`). The store with single flight and the IndexedDB cache come from phase 0 under `Lv.key` | no | the cone ratchet |
| 2 | **A worker for phones** (build 484, all worlds, bytes identical): measured first in headless Chromium after the `cold` scenario, a worker holds 29–40 MB (JS heap and buffers; the code ~16 MB of it, the rest the towns' plans, roads, railways and street lots it made). A script of the generator alone would save ~8 MB per worker and needs the game's top-level wiring split (`G`, registrations, the ship and fall jobs workers also run): not built. The lever was the count: a worker was counted as 400 MB, so a phone (budget 140–480 MB) got none; now `LodPool.count` counts 45 MB and lets the workers take a third of the budget, and a worker takes its page's budget with the land (`Mem.small` there too: the small caches). An iPhone emulated with the CPU 4× slower: the 3×3 around the camera 39.8 → 11.0 s, the whole land not within the scenario → 52.6 s, the page's memory no higher (`tools/wcost.bench.mjs`). Time slices: still open | no | `tools/wcount.test.mjs`, `cold` on the iPhone profile, 0 vs 1 worker |
| 3a | **Coarse decisions without the finer levels** (build 431, gw 57, done): town and airport sites, the ends and lines of roads and footpaths read `Terr.natC`, the land without the lava flows; no volcano traces its flows for them. Of 1489 towns and 2445 road lines in five worlds none moved and one line changed; `Terr.nat` of the first look −38…−52 %, the first look ~1.15 → ~0.83 s (node, 3 worlds). Measured against gw 56 (interchanges planned by nodes, build 430), which had grown the cone by 40–56 % (settlement cells 387–432 → 559–636, `Terr.nat` 135–183k → 165–280k, first look up to 1.9 s): gw 57 takes `Terr.nat` to 105–141k and the first look back to 0.85–1.1 s; the cells stay (phase 5). The ceilings of `tools/cone.known.json` were set again from gw 57 | gw 57 | the cone ratchet |
| 5a | **The roads of one settlement** (build after 433, all worlds, bytes identical): an edge is one object per pair of cells (`Roads.pair`), and the edges that end in a settlement (`Roads.ends`) read only the cells between it and its partners. `fork`, `greater` and `Roads.into` (the streets a town plan joins) used a scan of `own()` over 7×7 cells, which read 13×13 cells around each end. Cells of the first look 567/636/559 → 429/481/461; golden, xing, drive and rail unchanged. Anton's two scenes (a desert by home, the walls of a canyon 510 m out) join the cone ratchet as rings of far tiles | no | the cone ratchet |
| 5b | **Declared reach for the railways** (gw 61): a railway loop stays within its region's towns ±R ± `RL_REACH` (3000 cells; 1036 loops of 8 worlds measured at most 2482, none dropped) or is not built, `Rail.cand` skips regions whose box misses the query, and `make` asks `Air.site` only of the regions its box meets (an airport lies wholly in its region). Cells of the first look 429/481/461 → 379/181/345, rings of Anton's two scenes 611/591 → 482/467. Tried and dropped: a road reading the greater roads at its ends as their provisional lines (`line0`, no fork) cut 2–6 % more cells but gave 5 more clashes at two roundabouts of seed 5 (xing): the fork of a lesser road must see the finished greater road | gw 61 | the cone ratchet, `tools/rail.mjs test` |
| 5c | **Town plans without dead work** (build 447, all worlds, bytes identical): profiled, the near ring of far tiles in Anton's desert spent 80 % of its 2.5 s in four town plans (one city 1.1 s). `resat(1)` after each lot summed a 2D table again from the first changed cell to the far corner (up to 1700² cells a lot): now running counts per row, only the changed rows; the door flood over the whole town built an array per step: now a typed queue; a slanted street piece walked its bounding box: now only the cells near its line. Plans 2.05 → 1.18 s, the ring 2.5 → 1.5 s (node); golden, town, urban unchanged | no | golden, the cone ring times |
| 6a | **The far look of a town from a record, shared** (all worlds, tiles identical): far levels of cubes ≥ 8 cells read `Settle.far` (surface on a 4-cell lattice, volumes, wall) and the record goes to every worker through the page (`FarShare`). On 3 workers over Anton's scenes (`tools/farshare.bench.mjs`): town plans 14/17 → 10/12, all workers' time −16…22 %, the slowest worker of the desert 3.1–3.4 → 2.4 s (the canyon's slowest worker plans 8 towns either way). Tried and dropped: handing the towns around out ahead, one job per town (single flight): it planned towns no tile had asked for yet and the ring came later | no | `tools/farrec.test.mjs` |
| 3 | **Fields**: `H_M`, `H_R`, `H_D` with error bounds. Measured before building: a raster is not the way to cheapen the town look itself. A village is 30–45 m in radius and its look samples 31 points at 0.55 R and R, so a 40 m `H_R` cannot tell its relief, and an 8 m raster of a D chunk costs ~1600 samples per settlement cell against ~220 for the sparse looks; dropping fine octaves (`T.q`) barely cheapens `Terr.nat` (the climate, the seas and the landforms dominate). The fields serve the road lines (`Roads.latN` is already a 64 m lattice) and the far levels; the look stays sparse, and the win is in the cone (phase 5: 400 cells for one column) | new gw | cost per chunk, `ε` checked against `Terr.nat` |
| 4 | **Sites**: settlements, airports, ports, lairs, volcanoes on R from `H_R`, Luby round | new gw | first column, cone size |
| 5 | **Roads**: graph on R, lines and profiles on D, crossings within the D window | new gw | first column, drive scenario |
| 6 | **Plans** as B records; far tiles and the big map read records | new gw | lodData, map scenario |
| 7 | Rivers as an M tree with Strahler orders (Génevaux) replacing the level-crossing field; lava beds on D | new gw | geo tests, look |

Phases 0–2 speed up every world, old ones included. Phases 3–7 give new worlds the full win; old worlds keep looking as they do.

## 10. Open choices

- Region size 5.12 km (16 settlement cells) trades the count of R chunks in a cone against the cost of one; to be tuned by measurement
  in phase 4.
- Rivers: keep today's noise-line rivers (local, cheap) or build the drainage tree (better valleys, needs M padding and a divide rule so
  catchments stay inside a bounded window). Decided by a side-by-side look in phase 7.
