// Comprehensive profiler for all stages of world generation
import { performance } from "node:perf_hooks";
import { game, land } from "./gen/lib.mjs";

const G = await game();
const seed = 4242;
console.log("=== WORLD GENERATOR BENCHMARK & PROFILE ===");
console.log("Seed:", seed);

const w = land(G, { seed, biome: "any", relief: ["canyon", "cave", "volcano"] });
const L = w.L;
const T = L.T;

// 1. Profile Terr.at (Elevation and Relief)
{
  const N = 50000;
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    const x = (i % 250) * 16;
    const z = Math.floor(i / 250) * 16;
    T.at(x, z);
  }
  const elapsed = performance.now() - t0;
  console.log(`1. Terr.at (Relief & Landforms):        ${(elapsed / N * 1000).toFixed(2)} µs/query (${(N / elapsed * 1000).toFixed(0)} queries/sec)`);
}

// 2. Profile Roads & Interchanges Planning
{
  const t0 = performance.now();
  G.Roads.init(T);
  const roads = G.Roads.list(T, -1000, -1000, 1000, 1000, 0);
  const elapsed = performance.now() - t0;
  console.log(`2. Roads.plan (Roads & Interchanges):    ${elapsed.toFixed(1)} ms (${roads.length} road links in 2x2km)`);
}

// 3. Profile Settlements & Urban Planning
{
  const t0 = performance.now();
  const towns = G.Settle.over(T, -2000, -2000, 2000, 2000, []);
  const elapsed = performance.now() - t0;
  console.log(`3. Settle.plan (Towns, Streets, Blocks): ${elapsed.toFixed(1)} ms (${towns.length} towns in 2x2km)`);
}

// 4. Profile Voxel Column Generation (Land.gen)
{
  const COLS = 64; // 8x8 chunk columns (128x128 meters = 1,048,576 voxels)
  const t0 = performance.now();
  for (let cz = 0; cz < 8; cz++) {
    for (let cx = 0; cx < 8; cx++) {
      L.gen(cx, cz);
    }
  }
  const elapsed = performance.now() - t0;
  console.log(`4. Land.gen (Voxel Columns with Caves):   ${(elapsed / COLS).toFixed(2)} ms/col (${elapsed.toFixed(1)} ms for 64 columns)`);
}

// 5. Profile Flora (Trees & Forest Foliage)
{
  const t0 = performance.now();
  const giants = T.giants(0, 0, 256, 256, []);
  const elapsed = performance.now() - t0;
  console.log(`5. Flora (Tree Placement & Crowns):      ${elapsed.toFixed(1)} ms (${giants.length} giant trees in 256x256m)`);
}

// 6. Profile Far LOD Data (lodData)
{
  const t0 = performance.now();
  const d = L.lodData(0, 0, 128 * 2, 2, 1, 0);
  const elapsed = performance.now() - t0;
  console.log(`6. LodData (Far Tile Voxel Coarsening):  ${elapsed.toFixed(1)} ms (Tile Level 0)`);
}

console.log("===========================================");
