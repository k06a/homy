// The snow of a road is one law, whoever laid the road (docs/ARCHITECTURE.md "The cover of a way is the way's"): node tools/roadsnow.test.mjs
// No build, no browser: the game in a Node vm. A world of seed 20261129 with a home in the land of snow; every road within R cells of
// the home is walked along its axis on the real blocks (tools/critics/roads.mjs snow: the same look the critics take at every world).
// Before DKSNOW_GW the road on the land lay under its cell of snow and every deck of a bridge was bare: a quarter of the length of the
// snowy roads, and the far tiles drew those decks white, so the snow went as the player came near. Now:
//   - no cell of a road under the open sky in the land of snow is bare, on the land or on a deck;
//   - the decks are there to be looked at (thousands of cells), of every class of road;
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
  return { gw: T.gw, sum, cls, C };
};
const now = look(0);
console.log(`gw ${now.gw}: ${now.sum[0]} cells of snowy roads looked at, ${now.sum[1]} bare; on decks ${now.sum[2]}, ${now.sum[3]} bare; decks by class ${JSON.stringify(now.cls)}`);
for (const f of now.C.worst('road.bare', 6)) console.log('  ', f.msg, 'at', f.x, f.z);
ok(now.gw >= W.DKSNOW_GW, 'a world with the snow on its decks: gw ' + now.gw);
ok(now.sum[0] > 5000 && now.sum[2] > 1000, `snowy roads and decks found: ${now.sum[0]}, ${now.sum[2]}`);
ok(Object.keys(now.cls).length >= 3, 'decks of three classes of road: ' + JSON.stringify(now.cls));
ok(now.sum[1] === 0, `no bare cell on a snowy road: ${now.sum[1]} (${now.sum[3]} on decks)`);
const old = look(W.DKSNOW_GW - 1);
console.log(`gw ${old.gw}: on decks ${old.sum[2]}, ${old.sum[3]} bare`);
ok(old.gw === W.DKSNOW_GW - 1 && old.sum[3] > old.sum[2] * .9, 'an older world keeps its bare decks: ' + old.sum[3] + ' of ' + old.sum[2]);
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('roadsnow: ok');
