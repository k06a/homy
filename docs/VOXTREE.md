# The exact voxels as a tree

Design note, 2026-12-03. Asked for by Anton: keep the world as a hierarchical tree that pieces of any size and level of detail are
easy to take out of. The reader's version in Russian, with the same tables: https://claude.ai/artifact/7hqVtTHLGeU59htF3AiCaV.
The rules that follow from it are in `docs/ARCHITECTURE.md` ("The exact voxels are read as regions").

## 1. What is there, measured

The exact voxels are a shallow tree already: a hash of columns (16×16 cells in plan), 24 bricks of 16³ cells in each, a brick of one
kind of block kept as a number (`Land.cols`, `col.ch`, `32_land.js`); columns nobody touches are packed by a palette (`32_cold.js`).
The far land is not made of voxels at all: the generator answers at the step of each far level (`Land.lodData`).

`node tools/vox.stat.mjs` on a loaded world (build 526, seed 20261139, 506 columns, 12 thousand bricks):

| measured | number | so |
| --- | --- | --- |
| bricks of one block | 85 % (73 % air) | the uniform node already gives the main saving |
| the others: up to 4 kinds of blocks | 61 % | 1 to 2 bits a cell under a palette |
| the others: up to 16 kinds | 99.6 % | 4 bits a cell is nearly always enough |
| identical bricks among the others | 7 % | sharing equal subtrees (a DAG) gives nothing here |
| bricks uniform by cubes of 2³ | 11 % (by 4³ and 8³: none) | splitting a brick down to the voxel as an octree gives nothing: the surface is too mixed |
| the light window read row by row | 7.9 to 11.7 ms | 205 thousand copies of 16 cells, each through a new view |
| the same read brick by brick | 1.0 to 2.5 ms | air is skipped whole, no object is made |

What the tree lacks:

- **A contract.** 8 files outside the land walk `col.ch` by hand (21 places), and a region is gathered by five loops of their own: the
  light, the mesher's padded chunk, the stage of a blast, a crash, the water. While that holds, the storage cannot change.
- **Nodes above the brick.** A question about a large region (where is the top of the ground, did anything change, is there water) goes
  down to the voxels every time.
- **Levels inside the brick.** An edit seen from afar has a path of its own on the main thread (`modLay`).
- **The layer of edits as a law.** It exists in fact (`col.mod`, a bit per edited brick); saves, the net and the builders each read it
  their own way.

## 2. The levels

The world is endless in plan and 384 cells high, so above the brick the tree grows in plan only: a quadtree of columns, branching 4×4,
not an octree. Every size is a power of two and one the game already has (the tile of exact voxels is 64 cells, far tiles are 64 … 8192).

| level | size | holds | read by |
| --- | --- | --- | --- |
| voxel | 20 cm | a block id, 16 bits | everything |
| levels of a brick | cubes of 2, 4, 8 cells | the block of the cube by one stated folding rule; made lazily, by the brick's version | edits seen from afar, rays, coarse passes of light and gravity |
| brick | 16³ cells | a number (one block) or a palette and indices of 1 to 8 bits; a version | mesher, light, physics |
| column | 16×16×384 | 24 bricks; the map of tops 16×16; the lowest and highest solid cell; the mask of edits | the ground under feet and wheels, the minimap, sky light |
| tile | 64×64 in plan | the summary of its 16 columns: version, range of heights, edits, water | the stream, the sea, far level 0 |
| nodes of 256, 1024, 4096 | ×4 a level | the same summary folded up; a hash of the layer of edits | far tiles, saves, the net |
| root | a hash of nodes | | |

A summary enters a node together with a reader that asks for it, never ahead of one. Readers that exist today: the version (light and
sea read again only what changed), the map of tops (`Ground` takes 0.8 ms a frame, the minimap 0.5), the range of heights (rays and the
light window skip what is empty), the mask of edits (saves, builders, far tiles), the hash of edits (two devices compared from the top
down instead of sending everything).

One read for everybody: `Land.box(dst, x0, y0, z0, nx, ny, nz[, level])`. A column that is not there reads as air and is counted;
reading a region never makes land (the rule of the frame, `Land.fr`, carried on). A brick of air costs nothing, a brick of one block
one fill.

## 3. Two sources: the seed and the edits

| state of a node | where its data comes from | may be dropped | saved and sent |
| --- | --- | --- | --- |
| absent | nobody asked yet | | no |
| base | the generator, from the seed: a cache | yes, the generator makes it again | no |
| edit | the player, a blast, water, builders | no | yes, these nodes only |

The coarse level of the base comes from the generator, not from folding voxels: the generator is hierarchical itself
(`docs/WORLDGEN.md`) and answers at the step asked in 11 to 45 ms a far tile; making exact voxels for kilometres around to fold them
would cost two orders more. Folding voxels is for what the generator does not know: the edits. So the answer to "region R at level L"
is the generator's record at level L with the edits folded to level L over it; today those are two paths (a far tile in a worker, a
tile over an edit on the main thread), in the tree they are one.

The same holds for trees and buildings on far tiles, a third of the generator's time: a tree is drawn voxel by voxel and then folded
into cubes of 4 to 64 cells. A model is a small tree of levels itself; its folding can be made once and stamped. How many trees repeat
closely enough for that to pay is to be measured first.

## 4. What was taken from the field

Game engines with a world that changes agree: flat pieces in a hash plus levels, not a deep tree of pointers. Deep packed trees win
where the scene is static and traced by rays on the GPU.

| source | what it is | taken | left |
| --- | --- | --- | --- |
| VDB (Museth, ACM TOG 2013; https://www.openvdb.org/documentation/doxygen/faq.html) | a hash at the root, wide nodes of fixed depth, a tile value in place of a uniform node, the last path cached | fixed levels, tiles, summaries in nodes, the cached path (`lastCol`) | branching of 32 and 16 in height: the world is 24 bricks high |
| Roblox terrain (Kapoulkine 2017, https://zeux.io/2017/03/27/voxel-terrain-storage/) | a hash of 32³ chunks, a pyramid of 16³, 8³, 4³ in each, box reads; a tree was weighed and left for read speed and simplicity | the pyramid inside the brick, the box read as the door, "empty below means empty above" | row packing: the palette is there and denser |
| sparse 64-trees (2024, https://dubiousconst282.github.io/2024/10/03/voxel-ray-tracing) | branching 4³ with a 64-bit mask, 0.19 to 0.62 bytes a voxel; editing packed nodes is hard and not done there | branching 4 above the brick, occupancy masks | packed pointer nodes down to the voxel |
| HashDAG (Careil, Billeter, Eisemann, CGF 2020, https://diglib.eg.org/handle/10.1111/cgf13916) | a DAG sharing equal subtrees, edited through a hash of nodes, colour kept apart | a node's hash, for comparing two devices | the structure: 7 % of our bricks are equal |
| Aokana (2025, https://arxiv.org/html/2505.02017v1) | a DAG per 256³ chunk, a level made of 8 children by a density threshold, the level chosen by error and distance | a stated density threshold in the folding rule | storage for tracing on the GPU |
| palettes (https://ogyrecdev.github.io/posts/efficient-block-storage-palettes) | an index into the chunk's palette, 1 to 8 bits, one value for a uniform chunk | in the cold columns already; the format of every brick outside the hot zone | |

(The VDB paper itself could not be opened in the session that wrote this; its layout is given from the OpenVDB documentation.)

## 5. Migration

One PR a step, each with its test and its measurement; the game works after each. The contract first, then the summaries, and only
then the format of the memory.

| step | what changes | what it gives | the number comes from |
| --- | --- | --- | --- |
| 1. a region is read in one place | `Land.box` (`32_vox.js`), the light window goes through it; `split.bricks` may only go down | the light window 7.9–11.7 ms → 1.0–2.5 ms | measured, done |
| 2. every reader and writer through the tree | 2a, done: the doors of a column (`Land.cell / poke / one / topOf`) and of the seed's column (`Land.base / baseAt / asBase / back`), the save through `Land.edits / brickIn`; grass, field, minimap, sea, builders, police, crane, save moved: 28 hand walks (21 by the first, narrower count) → 11. 2b, done: water, crash, blast through `Land.brick / fillBrick / fold` → 0. The write of a region as one operation (one version, one record for the net and the undo) goes with the versions of step 3 | the storage is free to change; brick versions can be trusted; one cache of the seed's columns instead of three | counted in the code |
| 3. summaries of a column | the map of tops, the range of solid cells, a version per brick | the ground under wheels 0.8 ms a frame, the minimap 0.5; after a blast the light reads only what changed | profile of main, an estimate |
| 4. the light when its window moves | done: the window keeps what it holds and moves it; only the slab that came in is read and lit (`LightVol.shift`, `begin` with a box), an edit lights its own place with the reach of the light around it (`Land.ltAt`), the texture goes round in x and z and takes only the box that changed (`LightVol.put`) | a move of the window 24 ms instead of 1020 for the whole window, an edit 7–10 ms; 3–4 MB of texture a move and 1.4 MB an edit instead of 13.1 | measured in the built game (`tools/lightwin.test.mjs`); the kernel against full recomputes in `tools/lightbox.test.mjs` |
| 5. bricks in the memory of the WASM core | 5a, done: every idle column is packed by palette in the core's memory, near the player too, and read where it lies (`Cold.at / into`, `Land.raw` for a write and the column's own mesh). The quads of the meshes live on the card only (`QMesh.join`, columns 13.4 → 4.2 MB in the perf town). Left: the cells taken by furniture (1.2 MB), the kernels in Rust, the light in the same core | a town as a phone: columns 10.3 → 5.4 MB, reads no slower | 5a measured (tools/cold.test.mjs holds the behaviour) |
| 6. levels of a brick | `Land.box` with a level; a far tile over an edit is built in a worker the same way; tree models folded ahead | the main-thread path of edits goes; up to a third of the generator's time on trees | repetition of trees to be measured |
| 7. nodes of 64 … 4096 | a version and a hash of edits in the nodes | saves and the net carry the edited subtrees only; two devices compared by hashes from the top | an estimate |
| 8. workers and the disk | a worker answers with packed bricks; the base cached in IndexedDB under the generator's keys | copying answers is 0.6–0.7 s of 12 s today | profile of the workers |

Tests come with the steps: every kernel against a cell-by-cell read on random regions, a JS twin against Rust word for word, the
folding of levels against its rule on bricks built by hand.

## 6. Open choices

- The order after step 2: step 5a went first (the phone's memory was asked for), then frame time (4, 3), then the rest of 5.
- The folding rule over edits (a cube of 8 children is solid from a threshold on, its block by majority) changes how craters and
  buildings look from afar: variants are shown as pictures at step 6.
- Saves change their format at step 7; the old format stays readable.
- Step 4 meets the performance thread, the summaries of support the gravity of blast zones: they need the same door.
