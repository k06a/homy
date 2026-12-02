# Homy: architecture

## Nothing is inside anything

Anton (2026-12-02, a rowing boat appeared on a rock): no object or agent may ever overlap solid blocks or another body, at the level
of the physics, whatever put it there: a spawn, a generator, a restore after a reload, a teleport, getting out of a vehicle, or a move.

**The rule.** A body never shares space with solid blocks or with another body. Bodies are vehicles and boats (each unit is the columns
of its model, `u.hc`, standing on its floor), people, animals and the player (a column of their height over their feet). Foliage
(leaves, petals, glowing plants) is passable; a wheel may share the lowest `DRIVE_STEP + 1` cells with a kerb or a step it climbs; a
hull has no such slack and needs open water under every column (two cells of liquid water: not ice, not the bank, not a pond). Bodies
that are linked are one body (the units of a vehicle, a hitch and what hangs on it). Two bodies that only touch (`OCC_SLACK`) do not
overlap.

**One service.** `src/game/71_occ.js` (`G.Occ`) is the only place that answers "may this body be here", and everything that gives a body
a place asks it:

| Question | Call | Used by |
|---|---|---|
| solid cells inside a vehicle at a pose | `Occ.solid(c, x, z, yaw, { fine })` | every vehicle move each frame (`Drive.buried` delegates, coarse), spawns, restores, the scan (fine: all model columns) |
| the whole test | `Occ.free(c, x, z, yaw)` | `Boat.step` (rowing, kayaks), spawns |
| the nearest free pose | `Occ.fit(c, { R })` | deterministic: rings a cell apart, one fixed order of tries, bounded |
| the door into the street | `Occ.add(c, 'skip' \| 'fit' \| 'must')` | instead of `Town.cars.push`: traffic and parked cars `skip` (not made now), restores and boats `fit`, the player's own vehicles, taxi, police, works trucks `must` (a vehicle that had to be let in without room counts in `Occ.miss`, which the test fails on) |
| a body on foot | `Occ.foot`, `Occ.onCar`, `Occ.stand` | getting out of a vehicle lands on free floor beside the door, never in a wall or another car |
| what is wrong now | `Occ.scan(p, R)` → `[{ rule, what, a, b, x, z, at }]` | `tools/occ.test.mjs`, the console; `rule` ids: `occ.vehicle-block`, `occ.hull-water`, `occ.vehicle-vehicle`, `occ.body-block`, `occ.body-vehicle` |

Walkers keep the rule while they move through `Nav` (`Nav.feet` for blocks, `Nav.crowd` between bodies, vehicles as rows of discs).
Kinematic bodies on their own ways (trains on rails, the ferry, a fire engine on a call, planes in flight, copies of another player's
vehicles) are placed by their scripts, and the scan still watches them.

**Generators first.** A generator places a body only on space that is free by construction, then the runtime checks again with the real
blocks (layers, not trust). `Terr.open(x, z)` says where a hull may float; `Terr.moor()` chooses the mooring of the home's rowing boat
(the boathouse berth, or the nearest place beside the boardwalk with open water under the whole hull) and `Land.gen` keeps that water
clear of rocks, reeds and ice; kayak rentals are not put on frozen rivers (`GENV.gw` 49, `MOOR_GW`). Roads too: no tree, giant, bush or fallen trunk of the wild stands on a road or a footpath (`Terr.clear`, `CLEAR_GW` 49):
up close the land cuts whatever reaches into a road (`_kp`), but the far tiles draw the trees whole, so a tree has to be left out by its
generator, and the far tiles keep the same corridor clear of the crowns (`Land.lodTrees`). A new placer of bodies (ships,
parked cars, herds) follows the same pattern: choose from the generator's own fields where the whole body fits, keep the space clear,
and let `Occ.add` refuse the rest.

**Tests.** `node tools/gen.test.mjs moor`: every mooring of many worlds (rowing boats, rental kayaks, cold and warm, with and without
the boathouse) floats on open water with no block in its hull, measured with the real models against the real voxels.
`node tools/gen.test.mjs clear`: no wild thing of the generators on a road or a path over a wide square of many worlds, and no trunk
or leaves over the asphalt up to the height of a bus in the real voxels.
`node tools/occ.test.mjs`: headless worlds of different scenes run by themselves at the house, the mooring, a kayak rental and a town;
`Occ.scan` must find nothing, `Occ.miss` must stay 0, and getting out of a vehicle must land the player on free floor.
