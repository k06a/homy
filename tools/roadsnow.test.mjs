// The snow of a road is one law, whoever laid the road (docs/ARCHITECTURE.md "The cover of a way is the way's"): node tools/roadsnow.test.mjs
// No build, no browser: the game in a Node vm. A world of seed 20261129 with a home in the land of snow; every road within R cells of
// the home is walked along its axis on the real blocks (tools/critics/roads.mjs snow: the same look the critics take at every world).
// Before DKSNOW_GW the road on the land lay under its cell of snow and every deck of a bridge was bare: a quarter of the length of the
// snowy roads, and the far tiles drew those decks white, so the snow went as the player came near. Now:
//   - no cell of a road under the open sky in the land of snow is bare, on the land or on a deck;
//   - the decks are there to be looked at (thousands of cells), of every class of road;
//   - the far tiles say what the blocks say: over the same cells of road, white in the snow land (on the land and on a deck) and
//     nowhere else;
//   - a world made before the gate keeps its bare decks (old worlds stay as they were).
// Env: SEED, R.
import { game } from './gen/load.mjs';
import { world, Critic } from './critics/lib.mjs';
import { snow } from './critics/roads.mjs';
const seed = +(process.env.SEED || 20261129), R = +(process.env.R || 3000);
const W = await game(); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const look = gw => {
  const K = world(W, seed, { spec: Object.assign({ site: ['town'], biome: 'snow' }, gw ? { gw } : {}) }), { T } = K, { Roads } = W;
  T._rn || Roads.init(T);
  const roads = Roads.list(T, -R, -R, R, R, 1).filter(r => r.cls !== 5 && !r.rail), C = new Critic('roads'), sum = [0, 0, 0, 0], cls = {};
  const inside = (x, z) => Math.abs(x) <= R && Math.abs(z) <= R;
  for (const r of roads) { const o = snow(K, C, r, { inside }); for (let i = 0; i < 4; i++) sum[i] += o[i]; if (o[2]) cls[r.cls] = (cls[r.cls] || 0) + o[2]; }
  return { gw: T.gw, sum, cls, C, K, roads };
};
const now = look(0);
console.log(`gw ${now.gw}: ${now.sum[0]} cells of snowy roads looked at, ${now.sum[1]} bare; on decks ${now.sum[2]}, ${now.sum[3]} bare; decks by class ${JSON.stringify(now.cls)}`);
for (const f of now.C.worst('road.bare', 6)) console.log('  ', f.msg, 'at', f.x, f.z);
ok(now.gw >= W.DKSNOW_GW, 'a world with the snow on its decks: gw ' + now.gw);
ok(now.sum[0] > 5000 && now.sum[2] > 1000, `snowy roads and decks found: ${now.sum[0]}, ${now.sum[2]}`);
ok(Object.keys(now.cls).length >= 3, 'decks of three classes of road: ' + JSON.stringify(now.cls));
ok(now.sum[1] === 0, `no bare cell on a snowy road: ${now.sum[1]} (${now.sum[3]} on decks)`);
// near and far say the same: the far tile of the finest level (cells of 2, its ray field: the top and the colour of every cell) over
// the same cells of road. The far tiles painted a road of the snow land white whatever it lay on while the blocks of a deck were bare,
// so a bridge was white from afar and lost its snow as the player came near
{
  const K = now.K, { T, L } = K, st = 2, size = 64, n = size / st, tiles = new Map(), sc = L.pal[L.B.snow][1], hex = i => parseInt(sc.slice(i, i + 2), 16);
  const want = [hex(1) >> 2, hex(3) >> 1, hex(5) >> 2], far = (x, z) => { const tx = Math.floor(x / size), tz = Math.floor(z / size), k = tx + ',' + tz; let f = tiles.get(k); if (!f) { if (tiles.size > 400) tiles.clear(); tiles.set(k, f = new Uint32Array(L.lodData(tx, tz, size, st, 1, 5).buf)); }
    const v = f[Math.floor((z - tz * size) / st) * n + Math.floor((x - tx * size) / st)]; return [v & 511, (v >> 13 & 63) === want[0] && (v >> 19 & 127) === want[1] && (v >>> 26) === want[2]]; };
  const c = { land: [0, 0], deck: [0, 0], off: [0, 0] };
  for (const r of now.roads) for (let i = 1; i + 2 < r.n; i += 2) {
    const x = Math.round((r.px[i] + r.px[i + 1]) / 2), z = Math.round((r.pz[i] + r.pz[i + 1]) / 2); if (Math.abs(x) > R || Math.abs(z) > R) continue;
    T.q = 0; T.dk = null; T.rdb = 0; const h = T.at(x, z), b = T.b; if (T.tn || T.rtn || T.pool || h < W.getWL() && !T.dk) continue;
    let y = null, dk = 0; if (T.dk) for (const e of T.dk) if (e.r === r && e.d <= 1 && r.sp[r.spi[e.i] >= 0 ? r.spi[e.i] : 0].ty !== 7) { y = e.y; dk = 1; } if (y == null && !T.dk && T.rd && T.rdg && T.rdr === r) y = h; if (y == null) continue;
    const [top, white] = far(x, z); if (Math.abs(top - y) > 4) continue;   // (something over the road in this cell of the far tile: a crown, another deck)
    const o = b !== 1 ? c.off : dk ? c.deck : c.land; o[0]++; if (white) o[1]++;
  }
  console.log(`far tiles (cells of ${st}): white road cells in the snow land ${c.land[1]} of ${c.land[0]} on the land, ${c.deck[1]} of ${c.deck[0]} on decks; outside it ${c.off[1]} of ${c.off[0]}`);
  ok(c.land[0] > 100 && c.deck[0] > 30, `road cells of the far tiles found: ${c.land[0]} on the land, ${c.deck[0]} on decks`);
  ok(c.land[1] >= c.land[0] * .97, `the far tiles show the snow of a road on the land: ${c.land[1]} of ${c.land[0]}`);
  ok(c.deck[1] >= c.deck[0] * .97, `the far tiles show the snow of a deck: ${c.deck[1]} of ${c.deck[0]}`);
  ok(c.off[1] <= c.off[0] * .03, `no snow on a road outside the snow land from afar: ${c.off[1]} of ${c.off[0]}`);   // (a cell of 2 on the very border of the lands is asked at its own middle)
}
const old = look(W.DKSNOW_GW - 1);
console.log(`gw ${old.gw}: on decks ${old.sum[2]}, ${old.sum[3]} bare`);
ok(old.gw === W.DKSNOW_GW - 1 && old.sum[3] > old.sum[2] * .9, 'an older world keeps its bare decks: ' + old.sum[3] + ' of ' + old.sum[2]);
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('roadsnow: ok');
