// A print keeps the form of its ground: node tools/trodshape.test.mjs
//   SEEDS=n worlds (default 2) · COLS=n columns of dirt roads a world (default 120) · V=1 prints every world
// The surface of a road is cut into shaped blocks where it climbs (10_shape.js): a slope of 5 cm facets instead of a stair. Feet and
// tyres print soft ground through one path (Grass.mark → show, 79_grass.js): the ground block of the cell is changed for its trodden
// twin until the print has grown back. The twin was made from the material and the colour alone, so on a shaped cell it was a WHOLE
// cube: where a walker stepped on the sloped earth or the grass strip of a dirt road, a full block rose under the feet and stood in the
// way until it grew back (a player's report: running along a country road, lumps of earth come up under the feet).
// The rule: a mark changes the colour of the ground and what grows on it, never its form. What is checked:
//   1. the trodden twin of a shaped block of every soft ground (grass, earth, sand, snow, the trail) has the same shape code, and
//      the twin leads back to its block;
//   2. the plain earth of a road takes no print cut to a slope either, as it takes none whole (its traffic would keep remeshing it);
//   3. on generated worlds: every shaped ground cell of a dirt road walked over (the feet of a person) keeps its walkable top at five points
//      of the cell while the print lies, and after the marks have run out the column is block for block what it was.
import { game, world } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
const W = await game(), G = W.G, R = W.Roads, Gr = G.Grass, Sh = G.Shape, MAT = W.MAT, N = +process.env.SEEDS || 2, COLS = +process.env.COLS || 120, V = process.env.V;
let bad = 0; const fail = m => { bad++; if (bad <= 20) console.log('✗ ' + m); };
const PTS = [[.1, .1], [.9, .1], [.1, .9], [.9, .9], [.5, .5]];
const list = [[20261139, ['town', 'river'], 'tropic'], ...seeds(N - 1, 9917).map(s => [s, ['town', 'river'], 'meadow'])];
let cells = 0, printed = 0;
for (const [seed, site, biome] of list) {
  const K = world(W, seed, { spec: { site, biome, town: 2 } }), L = K.L, B = L.B, id = `seed ${seed}`;
  Gr.reset(L);
  // 1, 2: the twins, block by block
  const soft = { grass: B.bg ? B.bg[0] : B.grass, mud: B.mud, sand: B.sand, snow: B.snow, trail: L.trail() };
  for (const [name, b] of Object.entries(soft)) {
    if (!b) continue;
    for (const c of [Sh.code(0, 1, 2, 3), Sh.code(4, 4, 2, 2), Sh.code(1, 1, 1, 1)]) {
      const s = Sh.id(L, b, c), t = Gr.trod(L, s);
      if (L.shp[t] !== c) fail(`${id}: the trodden twin of shaped ${name} (code ${c}) has the shape code ${L.shp[t]}`);
      if (L.pm[t] !== L.pm[s]) fail(`${id}: the trodden twin of shaped ${name} is of another material`);
      if (Gr.tint.get(-t) !== s) fail(`${id}: the trodden twin of shaped ${name} does not lead back to its block`);
      if (Gr.sv(L, s) !== Gr.sv(L, b)) fail(`${id}: shaped ${name} keeps a print for ${Gr.sv(L, s)} steps, whole for ${Gr.sv(L, b)}`);
    }
  }
  if (Gr.sv(L, Sh.id(L, B.dirt, Sh.code(0, 1, 2, 3))) !== 0) fail(`${id}: the plain earth of a road cut to a slope takes a print`);
  // 3: the shaped ground of the dirt roads of the made world under feet (their surface is earth and the grass of the land, 35_roads.js)
  G.Town.w = L; const T = K.T, Np = T._rn || R.init(T), T0 = 1000, seen = new Set(); let n = 0, nc = 0;
  for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) for (const r of R.cell(T, Np, gx, gz).roads || []) {
    if (r.cls !== 5) continue;
    for (let i = 0; i < r.n && nc < COLS; i += 4) {
      const cx = Math.floor(r.px[i] / 16), cz = Math.floor(r.pz[i] / 16), ck = cx + ',' + cz; if (seen.has(ck)) continue; seen.add(ck);
      const c = L.col(cx, cz); if (!c) continue; nc++;
      for (let o = 0; o < 256; o++) {
        const x = cx * 16 + (o & 15), z = cz * 16 + (o >> 4); let y = -1;
        for (let Y = W.LSY - 2; Y > 0; Y--) { const b = L.cell(c, o, Y); if (b && !L.soft[b] && L.transp[b] !== 2) { y = Y; break; } }
        if (y < 0) continue; const g = L.cell(c, o, y); if (!L.shp[g]) continue;
        const m = L.pm[g], bs = Sh.base(L, g); if (m !== MAT.grass && m !== MAT.dirt && m !== MAT.sand && bs !== B.snow) continue;
        n++; cells++;
        const col = []; for (let Y = y - 1; Y <= y + 4; Y++) col.push(L.cell(c, o, Y));
        const top = PTS.map(p => Sh.top(L, x + p[0], y, z + p[1]));
        Gr.mark(x, y + 1, z, T0, 0, 0); const rec = Gr.cells.get(Gr.key(x, z)); if (rec) Gr.show(rec, T0);
        const g1 = L.cell(c, o, y); if (g1 !== g) printed++;
        if (bs === B.dirt && g1 !== g) fail(`${id}: at ${x},${y},${z} the plain earth of a road took a print`);
        const top1 = PTS.map(p => Sh.top(L, x + p[0], y, z + p[1]));
        if (top.join() !== top1.join()) fail(`${id}: at ${x},${y},${z} a step on a shaped block of ${L.pal[bs]} moved its top from ${top.join(' ')} to ${top1.join(' ')}`);
        Gr.heal();
        for (let Y = y - 1, j = 0; Y <= y + 4; Y++, j++) if (L.cell(c, o, Y) !== col[j]) { fail(`${id}: at ${x},${Y},${z} the column is not what it was after the marks ran out`); break; }
      }
    }
  }
  if (V) console.log(`${id}: ${n} shaped soft ground cells stepped on`);
  if (!n) fail(`${id}: no shaped soft ground in the world: the test measures nothing`);
}
console.log(`${cells} shaped ground cells stepped on, ${printed} took a print`);
if (bad) { console.log(`FAIL: ${bad}`); process.exit(1); }
console.log('ok');
