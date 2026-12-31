// The pitches of a feast (carts, stalls, acts: Fest.onNavG, 79_fest.js) in the settlements of a real world, without a browser:
//   node tools/festroad.test.mjs        (SEEDS=1,2 other worlds, R=2 the settlements that many cells of the net round home)
// Rule of docs/ARCHITECTURE.md "A feast stands beside the street": no cell of a pitch lies on a way of vehicles, of the plan (Settle.way) or
// of the land (a road or the link road through the place), all of them stand on the level of the place, and a village has its feast all the same.
import fs from 'node:fs';
process.env.GW = process.env.GW || /const GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(new URL('../src/game/75_seed.js', import.meta.url), 'utf8'))[1];
const { load, fakeLand } = await import('./city.mjs');
const Life = { T: 12, h: 12 }, gw = +process.env.GW, R = +(process.env.R || 1);
const X = load(['31_terrcrag', '31_terrforms', '31_terrgeo', '32_vox', '35_roads', '35_span', '35_track', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '38_air', '38_port', '38_seaway', '39_edge', '47_vplan', '71_ground', '71_nav', '73_navi',
  '77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_fest', '79_icevan'], { BigMap: {}, Minimap: {}, StShare: {}, LodPool: { ok: false, use: () => false }, now: () => performance.now(), Volc: { reach: () => 1 }, Ent: { reg() {} },
  Life, LIFE_DOGS: ['Rex'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [] }, toast() {}, Sfx: { play() {} }, Mind: { like: () => 1 }, Town: { cars: [], ready: () => true }, _turn: (a, b) => b, lifeOn: () => true },
  'X.Folk = Folk; X.Terr = Terr; X.Fest = Fest;');
// The pitches are laid in steps (Fest.onNavG): in one piece they took a frame of 140 ms in a city (tools/townstart.test.mjs). Each settlement
// is laid REP times, a step counts as its shortest time (a pause of the machine is not the work), and no step is more than half of the whole.
const REP = 4, most = { all: 0 }, lay = X.Fest.onNavG;
X.Fest.onNavG = function* (P, nv) {
  const c = nv.c.slice(); let best = null;
  for (let k = 0; k < REP; k++) { P.fs = undefined; nv.c.set(c); const g = lay.call(this, P, nv), L = []; for (let r; !(r && r.done);) { const t = performance.now(); r = g.next(); L.push(performance.now() - t); } best = best ? best.map((v, i) => Math.min(v, L[i])) : L; }
  const all = best.reduce((a, b) => a + b, 0); if (all > most.all) Object.assign(most, { all, one: Math.max(...best), n: best.length, s: P.s });
};
const KIND = ['villages', 'towns', 'cities'], N = [0, 0, 0], bad = []; let n = 0;
for (const seed of (process.env.SEEDS || '20261139').split(',').map(Number)) {
  const T = new X.Terr(seed, 120, 124, { site: ['town'], gw }); T.at(0, 0); const w = fakeLand(X, null); w.T = T; w.opt = { gw }; w.inf = 1;
  for (let gz = -R; gz <= R; gz++) for (let gx = -R; gx <= R; gx++) {
    const s = X.Settle.cell(T, gx, gz).s; if (!s) continue; const P = X.Settle.plan(w, s); if (!P) continue; X.Folk.pop(P, s); X.Folk.nav(P); const f = P.fs, id = `${seed} ${KIND[s.kind]} at ${s.x}, ${s.z}`; N[s.kind]++;
    if (!s.kind && !(f && f.carts.length && f.acts.length && f.fair.length)) bad.push(`${id}: no feast`); if (!f) continue;
    for (const [what, L, hx, hz] of [['cart', f.carts, 5, 3], ['act', f.acts, 2, 2], ['stall', f.fair, 5.5, 3]]) for (const q of L) { n++; let on = 0, lv = 0; const sy = Math.sin(q.yaw), cy = Math.cos(q.yaw);
      for (let a = -hx; a <= hx; a++) for (let b = -hz; b <= hz; b++) { const x = Math.floor(q.x + cy * a + sy * b), z = Math.floor(q.z - sy * a + cy * b); T.q = 0; const h = T.at(x, z); if (T.rd && T.rd !== 5 || T.lk || X.Settle.way(P, s.kind === 0, x, z)) on++; if (!s.kind && Math.abs(h - s.y) > 1) lv++; }
      if (on) bad.push(`${id}: a ${what} at ${q.x}, ${q.z} with ${on} cells on a way of vehicles`); if (lv) bad.push(`${id}: a ${what} at ${q.x}, ${q.z} with ${lv} cells off the level of the place`); } } }
if (!N[0]) bad.push('no village looked at'); if (!(most.all > 0) || most.one > most.all / 2) bad.push(`the pitches at ${most.s && most.s.x}, ${most.s && most.s.z} take ${most.one && most.one.toFixed(1)} ms of ${most.all.toFixed(1)} in one step`); for (const b of bad.slice(0, 20)) console.log('FAIL ' + b);
console.log(bad.length ? `festroad: ${bad.length} FAILED` : `ok: festroad, ${n} pitches in ${KIND.map((k, i) => N[i] + ' ' + k).join(', ')} stand beside the ways, the dearest laid in ${most.n} steps, the longest ${(most.one / most.all * 100).toFixed(0)} % of it`); process.exit(bad.length ? 1 : 0);
