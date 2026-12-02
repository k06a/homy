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

## Frame rate

- **The quality is spent only where it buys frames.** The frame rate controller (`Quality.tick`, `src/game/69_quality.js`) judges a step
  down by what it bought: a step that raises the rate less than 5% is deaf, and after two deaf steps in a row the quality goes back and
  the rate it stood at becomes a ceiling (`Quality.lim`, 🔒 in the frame counter). Browsers hold `requestAnimationFrame` below the display
  rate on their own (Safari Low Power Mode, Chrome Energy Saver: 30), and work the quality does not scale (the simulation) does the same;
  lowering the picture there costs sharpness and gains nothing (Anton, 2026-12-02: 30 fps at 4.3 ms of work, Q5 → Q2). Under a ceiling the
  quality climbs past its old level only while the frame's own work fits 60% of the frame of the rate to hold. Test: `tools/fps.test.mjs`.
- **A frame shows its CPU and GPU time apart** (`GpuT` in `src/game/99_main.js`, where the browser has `EXT_disjoint_timer_query_webgl2`):
  a low rate with both small is the browser or the display, not the game.
