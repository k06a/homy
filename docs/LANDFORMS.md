# 🏔️ Landforms: what the real world has and what the generator makes

The catalogue of real landforms the world generator should know, by the process that makes them, with the state of each and the
mechanism it rides on. A landform is never a prop: it is a rule over one of a few mechanisms, so every scale of the world (voxels, far
cubes, the map) gets it, and a new landform of a family costs a few lines.

## The mechanisms

| Mechanism | What it gives | Code |
|---|---|---|
| **Height rule** | anything that is a shape of the surface: a rule over `Terr.nat` | `Terr.form` (`31_terrforms.js`), `Terr.geo` (`31_terrgeo.js`) |
| **Sparse grid** | anything with a place and a size: one roll of the dice per cell | `Terr.forms`, `Odds.cell` |
| **Carved volume** | anything under the surface: lists of spheres cut out by `Land.gen`, with basins of water | `Terr.caves`, `Terr.karst` (`31_terrkarst.js`, `31_terrkarst_deep.js`) |
| **Traced liquid** | anything that runs downhill: one tracer for water and lava | `Terr.flow` |
| **Field isoline** | long lines: rivers, coasts | `Terr.geo` |

Limits that shape every decision: the world is 384 cells high (76.8 m at 20 cm a cell) and the plains lie 12 m over its floor, so depth
lives inside mountains and table lands; all open water but the cliff basin stands at one level, so a river has no fall until the river
tree of the new generator (docs/WORLDGEN.md, phase 7) gives rivers levels.

## The catalogue

Status: ✅ in the game · 🟡 partly · ⬜ planned (the number is the batch).

### Karst and the underground
| Landform | Status | How |
|---|---|---|
| Cave with a mouth in a slope, stalagmites, crystals | ✅ v173 | carved volume |
| Sinkhole (shaft, terraced bowl with a lake) | ✅ v173 | height rule, sparse grid |
| Cave system: pit, galleries on horizons, shafts, chambers | ✅ `KARST_GW` | carved volume, Paris et al. 2021 |
| Endless network under the land: twelve kinds of halls (crystals, ice, mushrooms, a lost garden, an abyss, a lake, terraces, a fall …), their dwellers | ✅ `DEEP_GW` | carved volume, Paris et al. 2021, borders as records |
| Underground lake, underground stream | ✅ `KARST_GW` | basins of the carved volume |
| Spring where a cave stream comes out | 🟡 `KARST_GW` (the mouth; the brook is batch 2) | traced liquid |
| Tower karst (a group of steep stones with green tops on a plain) | ✅ `CRAG_GW` | sparse grid + height rule (`Terr.mkMount`) |
| Limestone pavement, cenote open to the sea | ⬜ 5 | height rule |

### Running water
| Landform | Status | How |
|---|---|---|
| Rivers, tributaries, estuaries | ✅ gw 29, 49 | field isoline |
| Waterfall with a plunge pool and a stream | ✅ v173 | traced liquid |
| Waterfall as a step of its mountain (never higher than the land behind it), melt water streams from the snow line | ✅ `FALL_GW` | traced liquid |
| Springs and mountain brooks with cascades and steps, a brook over a cliff as a waterfall | ✅ `SPRING_GW` | traced liquid |
| Rapids: boulders where running water steps down | 🟡 `SPRING_GW` (brooks and streams; white water, a fast current and rapids of rivers: batch 2b) | Peytavie et al. 2019 (channel type by slope) |
| River islands and bars, fords | ✅ `RIVF_GW` | height rule along the river |
| Oxbow lakes: the horseshoe of a cut-off meander on its own flood plain | ✅ `RIVF_GW` | sparse grid (`Terr.oxbow`) + height rule |
| Gorge, delta | ⬜ with the river tree (a gorge needs a river with a fall, a delta the mouth of one) | height rule along the river |
| Rivers with levels (a fall along the course, real waterfalls on rivers) | ⬜ river tree of WORLDGEN phase 7 | not this plan |

### Slopes and rock
| Landform | Status | How |
|---|---|---|
| Table lands, canyons, slot canyons, rifts | ✅ v173 | height rule |
| Scree and talus fans under cliffs, alluvial fans | 🟡 3 | stones and tongues of scree under the rock are in the ground (`Eco.cover`, `ECO_GW`); the fans as a shape are to come: a height rule from the slope above |
| Hoodoos (spires under caps of hard rock), fins with arches, tors, erratic boulders | ✅ `ROCK_GW` | sparse grid + height rule + carved volume (`Terr.mkRocks`, `Terr.rockCave`); the split of a form into a height field and what is cut out of it follows Peytavie et al. 2009, "Arches" |
| Lone mountains on a plain: bornhardt domes, horns, buttes on a skirt of rubble | ✅ `CRAG_GW` | sparse grid + height rule (`Terr.crag`, `31_terrcrag.js`); landforms as primitives placed on the land follow Génevaux et al. 2015, "Terrain Modelling from Feature Primitives" |
| Tilted slabs: hogbacks, rows of flatirons, single plates with room under the front | ✅ `CRAG_GW` | sparse grid + height rule, the room left out of the voxels and the far tiles (`Terr.mkSlabs`, `Land._genSlabs`); dip slope and front as in a homoclinal ridge |
| Overhangs of cliffs, badlands | ⬜ 3b | carved volume + height rule |
| Basalt columns, boulder fields | ⬜ 3b | sparse grid |

### Ice
| Landform | Status | How |
|---|---|---|
| Frozen water of the cold lands | ✅ | water rule |
| Glacier tongue with crevasses, ice cave | ⬜ 4 | traced liquid (ice as the thickest liquid), carved volume (Argudo et al. 2020) |
| Cirque with a tarn, moraine, U-shaped valley | ⬜ 4 | height rule |

### Wind and dry lands
| Landform | Status | How |
|---|---|---|
| Dunes (one ridged noise) | 🟡 | height rule |
| Barchans, linear and star dunes by the wind | ⬜ 4 | height rule (Paris et al. 2019, "Desertscape Simulation") |
| Oasis, salt flat, dry wash | ⬜ 4 | sparse grid |

### Coast
| Landform | Status | How |
|---|---|---|
| Beaches, coves, 14 kinds of islands, atolls, fjords | ✅ gw 49 | field isoline, sparse grid |
| Sea cave (grotto) | ✅ v173 | carved volume |
| Sea arch (a cave through a headland) | ⬜ 5 (needs narrow headlands: measured, no sea cave of 60 worlds has the sea within 48 m behind it) | height rule + carved volume |
| Sea stacks, cliffs with a wave-cut platform | ⬜ 5 | height rule |
| Spits, lagoons, tombolos, tidal flats | ⬜ 5 | height rule along the coast |

### Volcanic and hot ground
| Landform | Status | How |
|---|---|---|
| Volcano, crater lake, lava flows, eruptions, black stone at water | ✅ v173 | height rule, traced liquid |
| Lava tube | ✅ v173 | carved volume |
| Skylight of a lava tube | ✅ `KARST_GW` | carved volume |
| Hot spring | ✅ build 383 | sparse grid |
| Geysers, fumaroles, mud pots, calderas, cinder cones | ⬜ 5 | sparse grid + the world clock |

## Sources

- A. Paris, E. Guérin, A. Peytavie, P. Collon, E. Galin. *Synthesizing Geologically Coherent Cave Networks.* Computer Graphics Forum 40(7), 2021. https://hal.science/hal-03331697 (code, MIT: https://github.com/aparis69/Karst-Synthesis). Used for the cave systems: nodes on inception horizons, an anisotropic cost along fractures, the network as cheapest paths from sinks to a spring.
- A. Peytavie, T. Dupont, E. Guérin, Y. Cortial, B. Benes, J. Gain, E. Galin. *Procedural Riverscapes.* Computer Graphics Forum 38(7), 2019. https://www.cs.purdue.edu/homes/bbenes/papers/Peytavie19CGF.pdf
- J.-D. Génevaux, E. Galin, E. Guérin, A. Peytavie, B. Benes. *Terrain Generation Using Procedural Models Based on Hydrology.* ACM TOG 32(4), 2013.
- E. Galin et al. *A Review of Digital Terrain Modeling.* Computer Graphics Forum 38(2), 2019. https://www.cs.purdue.edu/homes/bbenes/papers/Galin19CGF.pdf
- A. Peytavie, E. Galin, J. Grosjean, S. Mérillou. *Arches: a Framework for Modeling Complex Terrains.* Computer Graphics Forum 28(2), 2009. https://perso.liris.cnrs.fr/egalin/Articles/2009-arches.pdf
- A. Paris, A. Peytavie, E. Guérin, O. Argudo, E. Galin. *Desertscape Simulation.* Computer Graphics Forum 38(7), 2019.
- O. Argudo, E. Galin, A. Peytavie, A. Paris, E. Guérin. *Simulation, Modeling and Authoring of Glaciers.* ACM TOG 39(6), 2020.
- Wikipedia, *Glossary of landforms* (the checklist of what exists, by process).
