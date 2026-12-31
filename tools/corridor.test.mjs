// Roads and footpaths never run through buildings: the whole world generator (Terr + Settle + Roads + Span) in a Node vm.
//   node tools/corridor.test.mjs           — 12 seeds: no wall of a town building stands on a road, a ramp or a footpath of the network
//                                            (Terr.at flags T.rd there) or on a street of its own plan, and no road crosses the home lot or a
//                                            neighbour's lot along the home street. GW=n checks the worlds of another generator version
//                                            (15 and older fail: the corridors came with gw 16), ALL=1 every site for every seed, V=1 per town.
//   node tools/corridor.test.mjs list      — the same, with every failing town printed
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
export function load() {
  const ctx = vm.createContext({ console, Math, structuredClone, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, fetch: stub, requestAnimationFrame: () => 0, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, setTimeout,
    Stock: { seen() {} }, FOODS: {}, Lib: stub, Life: { T: 0, h: 12 }, Net: { mute: 0 }, Volc: { reach: () => 1 }, Minimap: {}, BigMap: {}, Ent: { reg() {} }, now: () => performance.now() });
  const files = ['00_util', '08_mats', '19_field', '19_neon', '30_genstore', '30_lv', '31_ecotone', '31_terrain', '31_terrcrag', '31_terrforms', '31_terrgeo', '31_terrlife', '33_flora', '33_species', '33_meet', '34_epoch', '34_settle', '34_settle_plan', '35_marks', '34_vill', '34_weave', '35_roads', '35_span', '35_xing', '35_track', '35_track_prof', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '36_arch', '36_cult', '36_detail', '36_vern', '37_estate', '37_garage', '37_urban', '38_air', '38_plaza', '38_port', '38_seaway', '39_edge', '42_plan', '47_venue', '49_dwell', '73_hnav', '73_navi', '79_bldg', '79_bldg_civic', '79_pen'].filter(f => fs.existsSync(path.join(ROOT, 'src/game', f + '.js')));
  const code = 'const StShare = { on: false, pre: null };\n' + files.map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
  vm.runInContext(VM_FAST + code + '\n;const ckey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);\nglobalThis.X = { Terr, Settle, Roads, Span, Air, SM, MAT, ST_G, ROAD, SLOT: typeof SLOT === "undefined" ? 0 : SLOT };', ctx);
  return ctx.X;
}
// a stand-in for Land (block ids are plain numbers: only the plans are looked at here)
function fakeLand(X) {
  const pal = [null], key = new Map(), bid = (m, c) => { const k = m + c; let i = key.get(k); if (!i) { i = pal.length; pal.push([m, c]); key.set(k, i); } return i; };
  const B = new Proxy({}, { get: (o, k) => o[k] || (o[k] = typeof k === 'string' && /^(flower|bg|leaf|tleaf|aleaf|wleaf|cap3|bio)$/.test(k) ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : bid(1, String(k))) });
  return { pal, bid, B, opt: {}, T: null, sleaf: () => 1 };
}
const cmd = process.argv[2] || 'test';
if (import.meta.url === new URL('file://' + path.resolve(process.argv[1] || '')).href) {
  const X = load(), GW = +(process.env.GW || /GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8'))[1]), G = X.ST_G, SM = X.SM;
  const seeds = (process.env.SEEDS || '20261139,20261140,7,123456,99,20261133,4242,31337,555,8080,2718,161803').split(',').map(Number), SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
  const STREET = new Set([SM.ROAD, SM.LINE, SM.PATH, SM.PLAZA]); let bad = 0, towns = 0, cells = 0; const by = {};
  const t0 = performance.now();
  for (const [n, seed] of seeds.entries()) for (const site of process.env.ALL ? SITES : [SITES[n % SITES.length]]) {
    const T = new X.Terr(seed, 120, 124, { site, gw: GW }), L = fakeLand(X); L.T = T; L.opt = { gw: GW };
    // the home lot and the neighbours' lots along the home street: no road or footpath of the network crosses them
    { let hit = 0; const lots = [[0, 0, T.lx, T.lz]]; for (let i = Math.max(T.rdi0, -12); i <= Math.min(T.rdi1, 12); i++) if (i && T.built(i)) lots.push([i * X.SLOT, 0, i * X.SLOT + X.SLOT - 1, X.SLOT - 1]);
      for (const [x0, z0, x1, z1] of lots) for (let z = z0; z <= z1; z += 2) for (let x = x0; x <= x1; x += 2) { if (!X.Roads.near(T, x, z)) continue; T.at(x, z); if (T.rd) { hit++; by.lot = (by.lot || 0) + 1; } }
      if (hit) { bad++; console.log(`FAIL seed ${seed} ${site}: ${hit} cells of the home lot or a neighbour's lot on a road`); } }
    for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) {
      const s = X.Settle.cell(T, gx, gz).s; if (!s) continue; towns++;
      const t1 = performance.now(), P = X.Settle.plan(L, s), S = P.S, m = P.m, t2 = performance.now(), seen = new Uint8Array(S * S); let hit = 0, inner = 0, first = null, nb = 0;
      for (const b of P.bld) for (const v of b.vols) {
        if (v.lo || v.y0 > 3) continue;   // the walls that stand on the ground (not a far-tile stand-in, not an upper storey)
        for (let z = v.z0; z <= v.z1; z++) for (let x = v.x0; x <= v.x1; x++) {
          const lx = x - P.ox, lz = z - P.oz; if (lx < 0 || lz < 0 || lx >= S || lz >= S || seen[lz * S + lx]) continue; seen[lz * S + lx] = 1; cells++; nb++;
          const mv = m[lz * S + lx]; if (STREET.has(mv)) { inner++; by['plan' + mv] = (by['plan' + mv] || 0) + 1; if (!first) first = [x, z, 'plan street ' + mv]; }
          if (!X.Roads.near(T, x, z) && !(T.link && Math.abs(x - T.link.x) < 20)) continue;   // no road of the network within the bucket
          T.at(x, z);
          if (T.rd || T.lk) { hit++; const key = (T.lk ? 'link' : 'cls' + T.rd) + (T.rdr && T.rdr.foot != null ? ' foot' + T.rdr.foot : T.rdr && T.rdr.ring ? ' ring' : ''); by[key] = (by[key] || 0) + 1; if (!first) first = [x, z, key, T.rdr && T.rdr.key]; }
        }
      }
      hit += inner;
      if (process.env.V) console.log(seed, site + '', s.name, s.kind, 'plan', Math.round(t2 - t1), 'scan', Math.round(performance.now() - t2), nb, hit);
      if (hit) { bad++; if (cmd === 'list' || bad <= 12) console.log(`FAIL seed ${seed} ${site}: ${s.name} (kind ${s.kind}, R ${s.R}) has ${hit} building cells on a road, first at ${first.join(' ')}`); }
    }
  }
  console.log(`${bad ? 'FAILED' : 'ok'}: ${towns} settlements, ${cells} building cells, ${bad} with a road through a building`, JSON.stringify(by), Math.round((performance.now() - t0) / 1000) + ' s');
  process.exit(bad ? 1 : 0);
}
