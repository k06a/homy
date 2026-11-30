# Interface rebuild plan

The game screen is rebuilt in stages, each one released on its own. The method is the "Product-Mind Fit" framework Anton gave:
intents first, every entity as state / history / actions, and a fix goes to the layer where the gap is (data, navigation, view).
Mockups: project files `ui-plan/v3`, `v4`, `v5`.

## Rules that hold for every stage

- **Corners keep their meaning.** Where and when (minimap, place) in one top corner, ☰ in the other. The bottom corner of the
  leading hand is the body and the hands; the other bottom corner only walks. The centre stays free.
- **One green button.** A press is the main action of what the crosshair looks at or what is selected; a hold opens petals with the
  rest. A tool in hand changes what the button does. Keyboard: G (hold G for the petals, digits pick one). Controllers: trigger.
- **Thumb reach.** Frequent targets within about 300 px of the bottom corners, at least 44 px on phones and 56 px on tablets.
  Rare things (map, menu) may sit at the top.
- **Leading hand.** Layout code is written as "leading side / other side", never left / right. `Walk.lh`, class `#hud.lh`.
- **Nodes under a finger never move or get replaced** (see `refreshActs`): only their contents change.
- No settings that only hide things; always on plus automatic adaptation.

## Stages

1. **Skeleton** (v168). Corners, the green button with petals (`Walk.focus`, `Walk.pet`), the crosshair offers furniture without a tap
   (`Walk.aim`), hands as one row of 8 (upright) or a 4×2 block by the thumb (wide), "nearer, farther" as one axis (`Walk.setZoom`:
   binoculars, own eyes, third person) instead of 🎥 and the field of view slider, flying turns jump and crouch into up and down,
   left-handed mode, ☰ by owner (this world, me, this device). Test: `tools/hud.test.mjs`.
2. **Take and place.** The pad of arrows only for a pinned spot (done in 1); recent items in the hands row; placing hints.
3. **Catalog.** Top level by kind (buildings, home, street, vehicles, animals, blocks, tools), facets (room × style × kind),
   opens on the room the player stands in, recents. **Tools** are a kind of the catalog: the lighter moves there, then the
   flamethrower and the bucket; later the axe, seeds, treats, fishing rod, phone, camera, torch.
4. **World creation.** A contents row that never hides: House, Lot, Nature, People; a touch on the thing in the preview opens the
   same group. New options: the way to the house (none, path, road, highway), neighbours by three facets (how many, how near,
   which tradition), relief, a landmark in view, the state of the house. Every option is a new row at the end of `Seed.F`.
   Previews are generated in workers.
5. **Buildings from the catalog.** The camera rises to the scale of the thing, the footprint is drawn in world cells, cube handles
   on the corners resize it by running the house generator again; a placed building stays an entity until it is edited inside.
6. **The map as the far end of the axis.** Bird view and the map continue "nearer, farther"; home, sun and friends on the rim of
   the minimap; the night switch moves from ☰ to the sun.
7. **Journal, start screen, help.** One world journal like a chat (mine, guests, world events) over Hist, Net and Evt; the start
   screen opens on the last world with "Continue"; the help texts and their 25 translations follow the new screen.

## Not decided yet

- Bare hands in VR stay as they are (walk, turn, zoom, one contextual action); controllers get the petals on a held trigger.
- "Realistic light" stays a switch until it is clear whether it is taste or performance.
- Flying speed from the height above the ground instead of a slider.
