# Rust → WebAssembly core: a measured spike (build 164, 2026-11-30)

Question: is a Rust core compiled to WebAssembly inside the web build enough, so that a native Rust app is not needed?

Short answer: **for CPU work WebAssembly gets about 70–75 % of native speed, so a native app is not justified by CPU alone.**
But the gain over JavaScript depends on the browser engine: about 2.4× in Chrome (V8) and only about 1.2× in Safari's engine
(JavaScriptCore) on the hottest kernel. The larger levers are elsewhere: using more cores for exact voxels, and (for a native app)
the GPU and the memory limits, which this spike could not measure (the cloud machine has a software renderer and no Apple hardware).

## 1. Where the time goes today

CPU profile of the real game in headless Chrome (`tools/wasm/profile.mjs`), workers off so everything is in one profile.

Flying 1200 cells in a straight line (the world is built as it comes: 2270 columns, 316 far tiles, 4.3 s of JS):

| part | share of JS time |
| --- | --- |
| exact meshing (`Land.meshChunk`: greedy quads + AO + vertices) | 50 % |
| column generation (`Land.gen`) | 33 % |
| far tiles (`Land.lodData`, runs in workers in the game) | 17 % |
| garbage collector | 1.1 % |

The landscape function `Terr.at` (noise, biomes, rivers, roads) is 29 % of all JS: it is shared by column generation and far tiles.

First load of a world (380 columns, 271 far tiles, 3.1 s of JS): far tiles 60 % (of it town planning `Settle.plan` 38 %, landscape 20 %),
meshing 11 %, a thumbnail `drawImage` 21 %. Standing still, the JS of a frame is small next to the drawing.

So the kernels worth porting are, in order: the chunk mesher, the landscape function (noise), the far tile builder.

A bug found on the way and fixed in build 165 (PR #144): since v163 the worker threads of the far tiles died at start
(`new Set(store.get('vmute', []))` got the worker "hole" instead of the default), so all far tiles were built on the main thread.
That alone cost more than anything measured below; the build now fails if the game does not load page-less.

## 2. What was ported

`wasm/` is a `no_std` Rust crate without an allocator and without wasm-bindgen: **11.1 KB** of WebAssembly.

- `mesh.rs`: the chunk mesher, a 1:1 port of `greedyQuads` + `quadsToVerts` as `Land.meshChunk` uses them.
  It is wired into the game (`src/game/09_core.js`, `Core`): the padded chunk copy is written straight into the module's memory.
  Off by default; `localStorage hsh.core = 1` or `G.Core.on = true` turns it on.
- `noise.rs`: `hash2` / `vnoise` / `fbm` of the landscape, one point, a whole grid, and a grid with hand-written SIMD.
  Benchmark only: in the game the noise is called point by point from inside `Terr.nat`, so it pays only with the whole landscape function ported.

## 3. Determinism

- Mesher: `tools/wasm/verify.mjs` flies through worlds with `G.Core.verify = true` (every chunk is built by both and compared byte by byte).
  **24 worlds (different seeds, sites and biomes), 107 743 chunks: all bytes equal.**
- Noise: bit-equal doubles on 81 920 points in V8 and in JavaScriptCore. The noise uses only + − × ÷ and floor, which are exact in both.
- Caveat for a bigger port: `Math.sin / cos / pow / exp` are not specified bit-exactly and already may differ between browsers.
  A Rust port of code that uses them must carry its own implementation and the JS side must switch to the same one, or worlds diverge.

## 4. Speed

Machine: Intel Xeon 2.1 GHz (cloud, x86-64). Node 22 (V8) and the `jsc` shell of WebKitGTK 2.52 (JavaScriptCore, the engine of Safari).
Standalone benchmark on 1000 real chunks recorded in the game (`tools/wasm/mkbench.mjs` → `bench.js`, `bench.html`); median of 15 passes.

Chunk mesher, µs per chunk (lower is better):

| | JS | Rust WASM | WASM vs JS | native Rust | native vs WASM |
| --- | --- | --- | --- | --- | --- |
| V8 (Chrome) | 221 | 92 | **2.4×** | 69 | 1.33× |
| JavaScriptCore (Safari) | 125 | 102 | **1.23×** | 69 | 1.48× |

Landscape noise (fbm, 6 octaves), ns per point:

| | JS | WASM, call per point | WASM, whole grid | WASM grid + SIMD | native |
| --- | --- | --- | --- | --- | --- |
| V8 | 128 | 90 (1.42×) | 82 (1.57×) | 86 (1.5×) | 71–91 |
| JavaScriptCore | 73 | 74 (0.99×) | 68 (1.08×) | 67 (1.10×) | 71–91 |

(native: 91 for a baseline x86-64 build, 71 with `-C target-cpu=native`.)

On a real iPhone (iOS 18.7, WebKit in an app web view, `bench.html`, run by Anton): mesher JS 47 → WASM 36 µs per chunk, **1.31×**,
bytes equal; compile + instantiate 2 ms. In Low Power Mode everything is twice slower with the same ratio (95 → 73 µs, 1.30×, 5 ms).
The noise lines there are 1–3 ms in total on a 1 ms timer, so their ratio cannot be read. The prediction from the `jsc` shell (1.23×) holds on the device.

- SIMD gives nothing here: the data are doubles (two lanes) and the cost is integer hashing with a data-dependent flow. It agrees with
  the earlier spike of the architecture thread (heights 1.4–1.9×, AO 1.25×).
- A JS-only rewrite of the greedy loop in an engine-friendly style (constants instead of small arrays, one "solid" table; same output)
  makes it 1.53× faster in V8 (198 → 129 µs) and 1.25× in JavaScriptCore (110 → 88 µs). After that WebAssembly leads by about 1.5× in
  Chrome and about 1.0–1.1× in Safari.

Whole pipeline in the game (the same 1200-cell flight, Chrome, two runs each):

| | JS mesher | Rust WASM mesher | |
| --- | --- | --- | --- |
| `meshChunk` total | 2138 / 2076 ms | 1108 / 1088 ms | 1.92× |
| all JS of the flight | 4403 / 4164 ms | 3368 / 3396 ms | **1.26×** |
| garbage collector | 50 ms (1.1 %) | 43 ms (1.3 %) | no difference |

Half of what is left in `meshChunk` is JS around the kernel (nine column lookups and the padded copy), which a wider port would take in.

## 5. Costs

- Bundle: +16.4 KB (1638.4 → 1654.8 KB), gzip +7 KB (768.4 → 775.4 KB) for 11.1 KB of WebAssembly as base64 plus the glue.
  A full core (landscape, columns, far tiles, towns: about 250 KB of JS source today) would be an estimated 150–300 KB of WebAssembly.
- Memory: 3.6 MB of linear memory, static (two worst-case vertex buffers; can be cut to about 1 MB). One more copy per worker that uses it.
- Start: compile + instantiate 0.4 ms (V8), 0.9 ms (JavaScriptCore), synchronous.
- Complexity: a second language and toolchain; every ported kernel needs a byte-exact twin test while both exist.

## 6. Threads on GitHub Pages

WebAssembly threads need `SharedArrayBuffer`, which needs the COOP/COEP headers that GitHub Pages cannot send. A service worker can add
them to its own responses: `tools/wasm/coi/` proves it on a plain static server in Chromium (`crossOriginIsolated = true`, a shared
`WebAssembly.Memory` written from a worker). The price: a service worker in front of the single-file game and a reload on the first visit.
It is not needed for the generators: they are pure functions of the seed, the present workers with transferable buffers already fit,
and every worker can instantiate the same small module.

## 7. Recommendation

1. **CPU is not a reason for a native app.** WebAssembly reaches 70–75 % of native on these kernels; the native app would win 1.3–1.5× on
   world building, which is background work, not frame time.
2. **In Safari (iPhone, Mac, Vision Pro) WebAssembly gives 1.0–1.25× on these kernels.** JavaScriptCore already compiles this kind of JS well.
   The 2.4× is a Chrome result, and two thirds of it can be had by rewriting the hot loop in JS.
3. Cheaper levers than a port, in order of gain per effort:
   - exact voxels (`gen` + `meshChunk`) in the worker pool, as far tiles already are: ×(number of cores), and it frees the main thread;
   - the engine-friendly JS mesher (1.5× in Chrome, free, same bytes);
   - skipping work (uniform layers, cached landscape samples shared by `gen` and `lodData`).
4. A Rust core still makes sense as **shared code**, not as a speed-up: if the native app is built for the GPU (Metal), for memory beyond a
   browser tab and for shared-memory threads, the same crate compiled to WebAssembly can serve the web build, and kernels can move one at a
   time under the byte-exact check shown here. Decide the native app on GPU and memory measurements on real devices, which are still missing.
5. **Decision (Anton, 2026-11-30, after the iPhone run): it pays off, and Safari's WebAssembly is expected to get faster.**
   The Rust mesher is on by default since build 167; the JS mesher stays as the reference and the fallback. Next kernels move
   one at a time under the same byte-exact check.

## How to repeat

```sh
wasm/build.sh                                         # Rust → wasm/homy_core.wasm
BUILD_N=164 node build/build.mjs                      # the bundle with the core (CORE=0 leaves it out)
node tools/wasm/verify.mjs "$PWD/index.html" 1 2 3    # byte-exact check on seeds
node tools/wasm/mkbench.mjs "$PWD/index.html" /tmp/b  # record chunks, write bench.js / bench.html
node /tmp/b/bench.js; jsc /tmp/b/bench.js             # V8 and JavaScriptCore; bench.html runs in any browser
(cd wasm && cargo run --release --bin native -- /tmp/b)
MINIFY=0 … then node tools/wasm/profile.mjs <html>    # CPU profile; CORE=1 for the Rust mesher; node tools/wasm/top.mjs <file>
```

## 8. Meshing and voxel physics: what is left to port (build 392, 2026-12-02)

Anton's rule for every performance port: measure it, merge only a win of tens of percent, bring everything else as numbers.
Tools: `tools/wasm/town.prof.mjs` (CPU of the walk's frames without drawing: a town at rest `town`, 40 cars `traffic`, a taxi ride
`taxi`; `QB=1` records every voxel query of a ride and replays it; `PRE=` an A/B switch), `tools/wasm/model.rec.mjs` +
`tools/wasm/model.bench.mjs` (the model mesher on recorded inputs; runs in node and, generated for it, in the `jsc` shell),
`tools/model.test.mjs` (parity in the built game). Container: 4-core Xeon, V8 = Chrome/node 22, JSC = `jsc` from apt.

| Candidate | Measured | Verdict |
| --- | --- | --- |
| Near chunks (greedy + AO) | already Rust (v167) and in a worker (v273): main thread 0.1 ms a frame on a fast ride | done |
| Rust writes the 16-byte QMesh records itself (no `packQuads`) | same bytes on 1000 real chunks; 80 µs → 74 µs a chunk in the worker (7–10 %) | not merged |
| A cache of 256 columns in front of `Land.col` | `lastCol` already answers 97 % of lookups: `solid` 20 ns, `get` 10 ns a query; the cache was slower | not merged |
| Vehicle voxel physics (`worldFree`, `buried`, `Town.ground`, `shove`) in WASM | 0.2 ms a frame in a still town, 0.6 ms with 40 cars, 1 ms on a taxi ride with 8 moving (about 0.1 ms per moving vehicle); `Town.ground` 0.4 µs a call | not worth it: the queries need the voxels in JS, a whole-kernel port saves < 0.5 ms a frame |
| **Item models (cars, people, catalog) in Rust: `mesh_box`** | same quads for 1121 items, 300 car looks, 96 people; mesher **2.58× in V8, 1.59× in JSC**; a car model when it first drives in: **14.3 → 9.2 ms (−35 %)** on the main thread | **merged** |

Costs of the merge: `homy_core.wasm` +3.6 KB (bundle +4 KB gzip), a scratch block in the core's memory that grows to the biggest model
(+3 MB measured over 2000 parts).

What the profiles show instead (for other threads): on a taxi ride the main thread spends more on the light volume upload
(`lightTick`, 255 ms spikes in swiftshader), `Land.gen` of columns (1 ms a frame) and the town's own rules (`Town.update` 0.9 ms)
than on voxel physics; with 40 cars `World.buildFurn` re-uploads furniture batches every frame (`bufferData` 0.47 ms a frame);
a car's DSL drawing (`bakeItem`, about 4 ms) is now the larger half of a car's first appearance.

## 9. The world generator: what WASM would give, and what gave more (build 397, 2026-12-02)

Question: move the generator (`Terr.nat` and the planners of roads, towns, railways and airports, `Land.gen`, `Land.lodData`) to Rust WASM
in the workers, with the same output. Measured in node 22 (V8 as in a worker) on a 4-core Xeon, `node tools/genbench.mjs`.

| Candidate | Measured | Verdict |
| --- | --- | --- |
| Noise (`fbm`, `vnoise`) through the Rust core (`homy_core.wasm` already exports both) | same column hashes; columns 0–8 % faster, far tiles ±5 %: within the spread of runs | not merged |
| The whole generator in Rust | noise is 12–15 % of a new region's cost; the rest is rule code (Terr.nat with its landforms, seas and rivers, and the planners: 40–60 % on a first visit) that runs 1.2–1.5× faster as WASM in V8 and about 1.1× in JSC (sections 2–4): at best ~25 % in Chrome, ~10 % in Safari, for a port of the most actively changing code (~10 k lines) | not started |
| **One Land per world per worker thread** (32_land.js): far tiles and columns of a worker used two Lands, so every region was planned twice | same far tiles byte for byte and same columns colour for colour; columns **1.2–1.8× faster**, the worker **9–22 % less** work in all on a drive | **merged** |
| **Test tools: builtins as lexical names in vm scripts** (`tools/vmfast.mjs`) | a vm context looks every global up through an interceptor: `Terr.nat` 35 µs instead of 1.4 µs; `gen.test` golden + determinism + workers **13 min 20 s → 1 min 19 s**, the same results | **merged** |

Rules that came out of it:
- **One world, one Land per thread.** Everything a thread builds for a world goes through one Land, so the plans its Terr keeps are made
  once. The plans hold the Land they were made for (`Settle.plan` bids its colours there), so a second Land of the same world cannot borrow
  them: it plans again. Checked by `tools/gen/workers.mjs` (columns from the worker land that has just built far tiles equal the page's).
- **Every script given to `vm.runInContext` starts with `VM_FAST`** (`tools/vmfast.test.mjs` fails on one that does not). Profiles taken
  in a vm sandbox are wrong by an order of magnitude (they made `hash2` look like 67 % of the generator); profile in a real worker,
  in the page, or through `tools/gen/load.mjs`.

Left for later (measured, not done): the planning is still done once per worker, so with W workers a region is planned W times (on a
6-worker Mac five of six plans are repeats); handing out the tiles and columns of one planning cell to one worker would remove that.
The start screen's preview Land and the game's Land of the same seed plan the home region twice at the start of a game.

### Critics and planners (the same day, Anton: "Сколько компьюта уходит на переделки из-за критиков?", "детерминистичные генераторы на васм?")

Measured with timing wrappers on 4 worlds (a world start, 29 street lots each, a worker's drive as `tools/genbench.mjs`):

| Where | Critic and rejected tries | Note |
| --- | --- | --- |
| The home house (`genPlan`, start screen) | 95–99 % of `genPlan`: ~80 graded tries for the one that wins; the critic alone 22 % of a world start | |
| Neighbours' houses along the street (`Land.slot`, main thread and workers) | ~98 %: 171 tries and 45 grades a house, 10–15 ms a house; the critic 49 %, the tries 37 % | the slot loop asks `genPlan` again when the house is too big for its lot |
| Town buildings' insides (`Dwell`, `Grade.dwell`) | 0.1 % of the drive | |
| The world stream (far tiles and columns of a drive) | critics ~1 % in all | the cost is the planners and the height function |

Planners on the drive (share of all / of that, inside `Terr.nat`): roads 11 % / 71 %, town sites 6 % / 88 %, airports 5 % / 88 %,
railways 5 % / 86 %, bridge profiles 3 % / 54 %; town voxel plans 3 % / 0 %. A planner in WASM alone moves 12–29 % of its own time:
1–3 % of the stream. `Terr.nat` is 32 % of the stream; at 1.2–1.5× in V8 that is 5–10 %, about 3 % in JSC.

Merged (build 400): **a critic never grades a try that cannot win.** The critic's costs are ≥ 0, so a try whose penalty alone is no
better than the best cost so far is skipped (`genPlan`, villas). The same plans (`gen.test critic`: 300 houses compared against a copy that
grades every try; 1500 checked while measuring); grades 67 k → 12 k, house planning **1.84×** faster, the street's lots **31 %** faster.
Then (build 401): **a try is given up once its penalty can no longer win** (`tryPlan(…, cut)`: past the ground floor the penalty only
grows, so a try at or over the best is dropped before its other storeys, doors and windows). Same plans (the `critic` test now compares
with a copy that builds and grades every try); 1500 plans 5.6 s → 4.4 s (1.29×), street lots 7–15 % (noisy).
Left: neighbour lots ask `genPlan` up to 10 times when a house is too big for its lot (`Land.slot`), each with up to 8 area rounds of 40 tries.
