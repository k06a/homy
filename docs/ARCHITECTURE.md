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

- **One vehicle lives on one device: the device of whoever sits at its wheel** (else of the player nearest to it). Its physics, its seats
  and the townsfolk in it are kept only there; every other player sees it in that player's poses and rides along in a seat that device
  books for them (`Net.crewIn`, `Net.paxTick`, `src/game/81_net.js`). When that player leaves it with other players aboard, or another
  player takes its free wheel, all of it goes over (`Net.give` / `Net.hand` → message `vh` = `Town.row` + who sits where → `Net.vhIn`):
  nobody is thrown out, nothing is left behind, and no two devices ever drive one vehicle. Vehicles that every device makes for itself
  or that belong to another system (route buses, taxis, trains, ferries, planes, dragons, beasts) do not go over (`Net.handy`). Any place
  a townsperson may take is a place for a player too (the rear seat of a bicycle, the second saddle of a horse, the stern of a boat), and a
  free wheel can be taken from a passenger seat (`Drive.wheelFree` / `Drive.wheel`, alone too). Tests: `tools/share.test.mjs` (one page,
  both sides played), `tools/pax.test.mjs` (two browsers).
