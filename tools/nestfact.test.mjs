// The nest of a cell is a fact of the seed: node tools/nestfact.test.mjs
// A report from a phone (build 688, a flight): one frame of 122 ms, Nest.update 79 ms and Rail.roads 38 ms in it. Nest.cell asked the
// generator for the trees of its cell on the page; a tree asks what an airfield lets grow under its approach (Air.ceil → Air.olNear:
// the fields and the docks of 25 regions), and finding a field lists the roads and the railways of its land. In that world on the
// cloud machine the same read took up to 1.4 s in one frame.
// RULE (docs/ARCHITECTURE.md, "No land is made in a frame"): where the nest of a cell is (Terr.nest) is worked out by a worker
// (Facts 'nest'); Nest.cell gives undefined while the answer is on its way, and the scan comes again.
//   1. Terr.nest is a function of the seed and the cell: the same on a second terrain of the same world (a worker's), nests of both kinds;
//   2. in a streamed world Nest.cell asks nothing of the generator on the page while the fact is on its way, and gives the nest when
//      the fact has come, with what the cell's own numbers add (the eggs, the day of its year);
//   3. where no worker works the page works out one cell a scan; a world that is not streamed is asked at once;
//   4. the file of the nests reads no trees and no land by itself;
//   5. the same for every reader of the generator on the page (the lairs of the animals met the same read after the nests had left
//      it): the fields round a region are a fact (Facts 'aol'), Air.olTold finds no field itself, Land.readyAt asks it, and the
//      height an approach leaves (Air.ceil) is the same from the told fields as from the fields found here.
//   6. the sight corridor of a tunnel (Cover.focus, every frame): while the road net of the eye's place is on its way it reads
//      nothing and the answer of the frame before stands (at the start of that world the read made the cell on the page: 4.5 s).
import fs from 'node:fs';
import { game } from './gen/load.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const W0 = await game(), W = W0.G, N = W.Nest, F = W.Facts, GW = (await import('./genv.mjs')).GW;
const mk = () => new W0.Terr(20261139, 120, 124, { site: ['town'], gw: GW }), T = mk(), T2 = mk();
// 1
ok(typeof T.nest === 'function', 'the terrain says where the nest of a cell is (Terr.nest)');
// (as far round the home as three nests lie: what grows round a settlement changes with the versions of the world)
const cells = [], A = []; for (let d = 0; d < 40 && (d < 12 || A.filter(c => c && c.k === 'song').length < 3); d++) for (let gz = -d; gz <= d; gz++) for (let gx = -d; gx <= d; gx++) if (Math.max(Math.abs(gx), Math.abs(gz)) === d) { cells.push([gx, gz]); A.push(T.nest ? T.nest(gx, gz) : null); }
const sub = cells.map((c, i) => i).filter(i => A[i] || i % 9 === 0), B = sub.map(i => T2.nest(cells[i][0], cells[i][1]));
const kinds = A.reduce((o, c) => (c && (o[c.k] = (o[c.k] | 0) + 1), o), {});
ok(JSON.stringify(sub.map(i => A[i])) === JSON.stringify(B), `the same on a second terrain of the same world (${sub.length} cells of ${cells.length})`);
ok(kinds.song >= 3, 'cells of that land have nests: ' + JSON.stringify(kinds));
ok(A.every((c, i) => !c || (c.x >= cells[i][0] * W.NEST.G && c.x < (cells[i][0] + 1) * W.NEST.G && c.z >= cells[i][1] * W.NEST.G && c.z < (cells[i][1] + 1) * W.NEST.G)), 'a nest lies in its own cell');
// 2, 3
const keep = { w: N.w, cells: N.cells, fw: F.w, got: F.got, ask: F.ask, n: F.n, own: F.own, smalls: T.smalls, at: T.at };
let reads = 0; T.smalls = function () { reads++; return keep.smalls.apply(this, arguments); }; T.at = function () { reads++; return keep.at.apply(this, arguments); };
try {
  const L = { inf: 1, T, px: 0, pz: 0 }; N.w = L; N.cells = new Map(); F.reset(L); F.own = 0;
  const i = A.findIndex(c => c), [gx, gz] = cells[i];
  let c = N.cell(gx, gz);
  ok(c === undefined && reads === 0, `a streamed world, the fact on its way: Nest.cell gives undefined and reads nothing of the generator (${reads} reads)`);
  F.put('nest', gx, gz, A[i]); reads = 0; c = N.cell(gx, gz);
  ok(c && c.k === A[i].k && c.x === A[i].x && c.y0 === A[i].y0 && c.n >= 3 && c.n <= 8 && c.off >= 0 && c.off < W.NEST.C && c.id === 'nest:' + gx + ':' + gz && c.y === null && reads === 0, 'the fact has come: the nest with its eggs and the day of its year, still nothing read: ' + JSON.stringify(c));
  ok(c !== A[i] && N.cell(gx, gz) === c, 'the page keeps its own copy (it writes the height of the nest on it)');
  const j = A.findIndex((q, k) => q && k !== i), [hx, hz] = cells[j]; F.begin();
  const c1 = N.cell(hx, hz), k2 = A.findIndex((q, k) => q && k !== i && k !== j), c2 = N.cell(cells[k2][0], cells[k2][1]);
  ok(c1 && c1.x === A[j].x && c2 === undefined, 'no worker: the page works out one cell a scan and the next waits');
  N.w = { T }; N.cells = new Map(); const c3 = N.cell(cells[k2][0], cells[k2][1]);
  ok(c3 && c3.x === A[k2].x, 'a world that is not streamed is asked at once');
} finally { T.smalls = keep.smalls; T.at = keep.at; N.w = keep.w; N.cells = keep.cells; F.w = keep.fw; F.got = keep.got; F.ask = keep.ask; F.n = keep.n; F.own = keep.own; }
// 4
const src = fs.readFileSync(new URL('../src/game/72_nest.js', import.meta.url), 'utf8'), bad = src.split('\n').map((l, i) => /\.smalls\(|Night\.probe\(|T\.at\(|\.nat\(/.test(l.replace(/\/\/.*$/, '')) ? i + 1 : 0).filter(Boolean);
ok(!bad.length && /Facts\.get\('nest'/.test(src), 'the file of the nests reads no trees and no land by itself' + (bad.length ? ': lines ' + bad.join(', ') : ''));
// 5
{
  const Air = W.Air, G = W0.ST_G * 4, keepF = { w: F.w, got: F.got, ask: F.ask, n: F.n, own: F.own }, ks = { site: Air.site, dsite: Air.dsite }; let finds = 0;
  let reg = null; for (let d = 0; d <= 3 && !reg; d++) for (let rz = -d; rz <= d && !reg; rz++) for (let rx = -d; rx <= d && !reg; rx++) if (Math.max(Math.abs(rx), Math.abs(rz)) === d && Air.olNear(T2, rx, rz).length) reg = [rx, rz];
  ok(!!reg, 'the world has a region with an airfield round it' + (reg ? ` (${reg})` : ''));
  if (reg) {
    const [rx, rz] = reg, L = { inf: 1, T, px: 0, pz: 0 }, plain = JSON.parse(JSON.stringify(Air.olPlain(T2, rx, rz))), box = [rx * G + 10, rz * G + 10, rx * G + 200, rz * G + 200];
    Air.site = function () { finds++; return ks.site.apply(this, arguments); }; Air.dsite = function () { finds++; return ks.dsite.apply(this, arguments); };
    try {
      T._aol = null; T._acl = null; F.reset(L); F.own = 0;
      ok(Air.olTold(T, ...box) === false && finds === 0, `the fields not told yet: Air.olTold says so and finds no field itself (${finds} searches)`);
      F.put('aol', rx, rz, plain);
      ok(Air.olTold(T, ...box) === true && finds === 0, 'told by the fact: known, still no search');
      const A = Air.olNear(T2, rx, rz)[0], pts = []; for (let i = 0; i < 400; i++) { const u = -900 + (i % 20) * 90, v = -300 + Math.floor(i / 20) * 30, x = Math.floor(A.x + A.dx * u + A.nx * v), z = Math.floor(A.z + A.dz * u + A.nz * v); if (Math.floor(x / G) === rx && Math.floor(z / G) === rz) pts.push([x, z]); }
      let diff = 0, bound = 0; for (const [x, z] of pts) { T._acl = null; T2._acl = null; const a = Air.ceil(T, x, z, 9), b = Air.ceil(T2, x, z, 9); if (a !== b) diff++; if (b < Infinity) bound++; }
      ok(pts.length > 20 && bound > 0 && diff === 0 && finds === 0, `what an approach leaves is the same from the told fields as from the fields found here (${pts.length} places, ${bound} under a surface, ${diff} differ, ${finds} searches)`);
    } finally { Air.site = ks.site; Air.dsite = ks.dsite; Object.assign(F, keepF); }
  }
  const st = fs.readFileSync(new URL('../src/game/32_land_stream.js', import.meta.url), 'utf8'), ra = st.slice(st.indexOf('  readyAt('), st.indexOf('  tryCol('));
  ok(ra.includes("Air.olTold("), 'Land.readyAt asks whether the fields are told');
}
// 6
{
  const at = T.at; let reads = 0, asked = 0; T.at = function () { reads++; return at.apply(this, arguments); };
  try {
    const was = { ug: 0 }, L = { inf: 1, T, opt: {}, tun: was, lodR: () => 2000, readyAt: () => (asked++, false) };
    const r = W.Cover.focus(L, 500.5, 80, 300.5, 1, 0);
    ok(r === was && reads === 0 && asked > 0, `the net of the place on its way: the corridor reads nothing and keeps the answer of the frame before (${reads} reads)`);
    L.readyAt = () => true; reads = 0; W.Cover.focus(L, 500.5, 80, 300.5, 1, 0);
    ok(reads > 0, 'the net is there: the corridor reads the place');
  } finally { T.at = at; }
}
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
