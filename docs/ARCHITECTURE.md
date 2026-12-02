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

## Frame rate

- **The quality is spent only where it buys frames.** The frame rate controller (`Quality.tick`, `src/game/69_quality.js`) judges a step
  down by what it bought: a step that raises the rate less than 5% is deaf, and after two deaf steps in a row the quality goes back and
  the rate it stood at becomes a ceiling (`Quality.lim`, 🔒 in the frame counter). Browsers hold `requestAnimationFrame` below the display
  rate on their own (Safari Low Power Mode, Chrome Energy Saver: 30), and work the quality does not scale (the simulation) does the same;
  lowering the picture there costs sharpness and gains nothing (Anton, 2026-12-02: 30 fps at 4.3 ms of work, Q5 → Q2). Under a ceiling the
  quality climbs past its old level only while the frame's own work fits 60% of the frame of the rate to hold. Test: `tools/fps.test.mjs`.
- **A frame shows its CPU and GPU time apart** (`GpuT` in `src/game/99_main.js`, where the browser has `EXT_disjoint_timer_query_webgl2`):
  a low rate with both small is the browser or the display, not the game.

## Robustness

- **A cached count or flag is reset in the same place as the thing it counts.** `pl.vn` (posed units of another player's vehicle) is
  derived from `pl.vu` in `Net.tick`; `Net.rideIn` dropped `pl.vu` but kept `pl.vn`, and every reader of `pl.vn ? pl.vu[i]` threw until
  the next tick (build 392 freeze). Whoever clears the source clears what is derived from it. Test: `tools/netride.test.mjs` (random
  join/ride/tick sequences keep `!pl.vn || pl.vu.length >= pl.vn`).
- **No loop dies from one system's error.** `frame()` (`src/game/99_main.js`) asks for its next frame in `finally`; `Bg.step` runs its
  parts (`Bg.parts`: world, own body, animations, network) each in its own `try`, so a throwing world never stops the network step that
  heals the shared state. An error is logged once a second per message (`errOnce`), not once per frame. Test: `tools/netride.test.mjs` parts 2 and 3.
- **Every key the code reads from a constant table exists.** `LAMP.rev` had slipped into a comment (build 378) and the one branch that
  reads it threw at night for every reversing car. Test: `tools/config.test.mjs` checks each `NAME.key` read in `src/game` against the
  table on `window.G` (all-caps, data only), and draws every lamp state of a real car.
- **An object answers from the moment it is made.** A `Camera` made its frustum planes only in `update`, so a system that asked
  `boxVisible` before the first frame (the circus on a guest's first frames, build 392) threw. State that others read is created in the
  constructor with a safe meaning (planes of zeros: everything visible), never lazily by one particular caller. Test: `tools/config.test.mjs` part 3.
