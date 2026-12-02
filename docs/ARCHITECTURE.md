# Architecture rules

General rules that come out of Anton's remarks and measurements. Each names the system it governs and the test that enforces it.

## Light

- **No light in view is dropped for a lack of room; the cost per pixel follows the lights that reach it.** Moving lights (head lights,
  brake lamps, beacons, torches, landing lights: `src/game/57_beam.js`) are binned on a grid of ground tiles around the eye
  (`Beam.tiles`), and a pixel loops only over the lights of its own tile (`vlight()` in `FS_MAIN`, `src/game/20_gl.js`). A fixed short list
  of the "best N" lights makes lights pop in and out as soon as a scene has more of them than the list holds. Test: `tools/tiles.test.mjs`.
- **Still lights that must not shine through walls stay in the light volume** (`src/game/35_light.js`): its flood fill is what stops lamp
  light at a wall. Tiles have no occlusion, so they are for moving lights only (which light only open-sky faces when they stand under the sky).
- **Move work to the GPU only where the frame spends it.** Measured on 2026-12-02 (M5 Max, `?lbench`, `src/game/99_zbench.js`): particles,
  waves (already in a shader) and clouds cost < 0.2 ms of a ~24 ms CPU frame, so WebGPU compute cannot win there; WebGL2 and WebGPU share
  no resources, so a WebGPU result reaches a WebGL texture only through the CPU. Measure before porting (`?lbench`, a GPU timer per frame,
  the two ways by turns).

## Playing together

- **What belongs to the whole world is one for every player and has one author: the owner of the world (admin).** Anton, 2026-12-02:
  "the weather is the same for every player and only the admin changes it". The weather follows from the seed and the world clock
  (`src/game/25_wx.js`), so the clock is part of it: the time of day (🌙 jump), the pace of the clock and the weather chosen in ☰ are
  changed on the owner's device only (`Net.admin()`, `src/game/81_net.js`), travel inside the owner's clock message (`Net.clockNow` /
  `clockIn`, `wx`; the 🐾 creatures of ☰ → World likewise as `cr`) and are saved with the world's clock (`Ent` row `clock`, `src/game/76_life.js`), never on the device. A guest's
  controls for them are shown as they are and locked (🔒, a tap says why); a guest's request is ignored by the owner, who answers with
  its clock. A new world-wide setting goes the same way: a field of the world, sent with the clock, guarded by `Net.admin()`.
  Test: `tools/wxnet.test.mjs` (two devices see the same sky in every weather; a guest's choice, 🌙 and pace change nothing;
  the creatures follow the owner), and the browser part of `tools/net.test.mjs`.

## Where water may show

**Rule.** Moving water shows only where the column over the still water is open. A wave never rises through a solid voxel (a pier deck or
its posts, a seawall, a rock, a boathouse, the sand of a beach, ice): under a solid it stays below it, and over a solid it gets only by
running up the front and spilling over the top edge, then draining back. The same rule keeps a frozen sea still (ice stands in the surface).

**How.** The wave sheet (`src/game/23_sea.js`) used to know only a coarse depth field (8-cell texels), so its columns were drawn through
anything the voxel world put there. Now `Sea.mask` keeps a per-cell mask of the solids over the still water in a 256×256 window around the
player, read from the exact voxels of the loaded columns (`Sea.mblock`, read again whenever `Land.set`, `clear`, `regen` or `meshChunk` bump `col.sv`, and sent to the GPU at once): the lowest solid,
its top, the room over the top up to the next solid, and the way to the nearest open water (`Sea.reach`, a brushfire from the open cells). `VS_SEAC` clips every
column to it and computes the run-up from the wave at that open cell: against a steep face the reflected wave climbs 1.35× higher, a breaking
wave runs up a beach as swash (half its unbroken height); 2/3 of the head above the edge flows over it (the critical depth over a weir),
thinning as it spreads and arriving later the further it runs. The spill is one water level for the whole top, measured from the crest
(the edge it pours over), so a post, a rail or a rock standing on a flooded top sticks out of it or is just awash, never carries a pillar of
water of its own, and up a slope the sheet ends where the sand rises over it. `Sea.h`, `Sea.lift` and `Sea.spill` are the same rule in JS, so everything
that floats or swims sits on the water that is actually drawn.

**Applies to** every system that draws or places water over the voxel world: the sea sheet, floating animals and boats (`Sea.h`/`lift`),
swimmers, and any future moving water (rivers, floods, tides) must consult the same mask instead of a depth or height field alone.

**Test.** `node tools/seawash.test.mjs`: in a storm the drawn columns are read back from the GPU (`Sea.peek`) and none may contain a solid
voxel of a loaded column; the pier deck gets wet and dries again, the beach gets swash, a calm sea leaves the deck dry, and the JS mirror
agrees with the drawn columns. `tools/iceplay.test.mjs` part 5 checks the frozen sea under the same rule.

## Liquids in the voxel world

- **Water that settles to a known end is moved as whole volumes, coarse to fine, never cell by cell.** Anton, 2026-12-02: "water runs
  into pits slowly, it needs a better engine, a hierarchical one" (a crater 40 m wide by the sea stayed dry: 900 cells a second and a cap
  of 60 000 cells per opening). `src/game/77_flood.js`: an opening finds its basin as a flood fill over chunks of 16³, bit-parallel
  inside a chunk (128 words, shifts per axis) and FIFO between chunks (1M cells in ~30 ms); the source is walked as a 2D surface and is
  endless when it runs into land not loaded, is not flat (a river) or is wider than twice the basin, else it is a lake and both end at
  one level; the volume poured follows Torricelli (3·A·√(2gΔh) cells/s, A = cells of the breach) with a floor of the whole basin in
  `FLOOD.T` s; layers are written per chunk (one bookkeeping and one remesh per chunk, a chunk all of one id becomes one number again),
  recorded as chunk bitsets (`Wet`) for undo and sent to guests as changed words (`fw`). The end state depends only on the world and the
  opening (never on frame times); water never climbs above its source and never takes cells reserved for falling rubble
  (`Crash.rc`). Any other liquid that settles (lava pools, drained ponds, tides) takes the same path: basin → source → volume → layers.
  Tests: `tools/floodk.test.mjs` (offline: sea, lake, river, shaft, shades, undo, net, determinism, a million cells in < `FLOOD.T` + 2 s),
  `tools/flood.test.mjs` (the built game: a crater by the sea, undo/redo, a dry inland pit); speed: `tools/flood.bench.mjs <power>`.
