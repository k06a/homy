// The road network without a browser: Terr + Settle + Roads (src/game/35_roads.js) in a Node vm.
//   node tools/roads.mjs map <file.ppm> [seed cx cz span px]   — a picture of the land with the settlements and the roads
//   node tools/roads.mjs test                                  — checks over many seeds (determinism, slopes, clearances)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
export function load(tail = '') {   // tail: more code run after the game files (a slice of a runtime file a test needs)
  const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, fetch: stub, requestAnimationFrame: () => 0, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, setTimeout,
    Stock: { seen() {} }, FOODS: {}, Lib: stub, Life: { T: 0, h: 12 }, Net: { mute: 0 }, Volc: { reach: () => 1 }, Minimap: {}, BigMap: {}, StShare: { pre: null }, structuredClone, now: () => performance.now() });
  const files = ['00_util', '08_mats', '30_lv', '19_neon', '09_rphys', '31_terrain', '31_terrlife', '31_terrforms', '31_terrgeo', '33_flora', '33_species', '34_epoch', '34_settle', '34_vill', '34_weave', '35_roads', '35_span', '35_track', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '36_arch', '36_detail', '36_cult', '37_estate', '38_air', '38_port', '38_seaway', '42_plan', '47_venue', '49_dwell', '73_navi'].filter(f => fs.existsSync(path.join(ROOT, 'src/game', f + '.js')));
  const code = files.map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n') + '\n' + tail;
  vm.runInContext(VM_FAST + code + '\n;const ckey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);\nglobalThis.X = { XB_GW: typeof XB_GW === "undefined" ? 1e9 : XB_GW, LN_UC: typeof LN_UC === "undefined" ? 0 : LN_UC, LN_LEAD: typeof LN_LEAD === "undefined" ? 0 : LN_LEAD, RL_RMIN: typeof RL_RMIN === "undefined" ? 0 : RL_RMIN, RD_FIT_GW: typeof RD_FIT_GW === "undefined" ? 1e9 : RD_FIT_GW, LN_XR_GW: typeof LN_XR_GW === "undefined" ? 0 : LN_XR_GW, LN_PLAT_GW: typeof LN_PLAT_GW === "undefined" ? 0 : LN_PLAT_GW, RL_PAIR_GW: typeof RL_PAIR_GW === "undefined" ? 0 : RL_PAIR_GW, RL_CTL_GW: typeof RL_CTL_GW === "undefined" ? 0 : RL_CTL_GW, RL_NOX: typeof RL_NOX === "undefined" ? 0 : RL_NOX, LN_XBAD: typeof LN_XBAD === "undefined" ? 0 : LN_XBAD, RL_MEET_GW: typeof RL_MEET_GW === "undefined" ? 0 : RL_MEET_GW, RL_TURN_GW: typeof RL_TURN_GW === "undefined" ? 0 : RL_TURN_GW, RL_SIDE_GW: typeof RL_SIDE_GW === "undefined" ? 0 : RL_SIDE_GW, wl: (T, x, z) => { T.nat(x, z); return WL; }, RLRD: typeof RL_RD_GW === "undefined" ? { GW: 1e9 } : { GW: RL_RD_GW, IN: RL_RD_IN }, TR: typeof TR_GW === "undefined" ? null : { GW: TR_GW, K: TR_K, E: TR_E, M: TR_M, DX: TR_DX, VR: TR_VR, H: TR_H, VJ: TR_VJ, YC: TR_YC, NEAR: TR_NEAR, RG: RL_G, DW: RL_DW, LEN: RL_LEN }, Xplan: typeof Xplan === "undefined" ? null : Xplan, Estate: typeof Estate === "undefined" ? null : Estate, Terr, Settle, Air, Span: typeof Span === "undefined" ? null : Span, Xing: typeof Xing === "undefined" ? null : Xing, SP_NAME: typeof BRT_NAME === "undefined" ? null : BRT_NAME, XG_NAME: typeof XG_NAME === "undefined" ? null : XG_NAME, Roads: typeof Roads === "undefined" ? null : Roads, Weave: typeof Weave === "undefined" ? null : Weave, Vill, ST_G, LG, hash2, ROAD, getWL: () => WL, Navi: typeof Navi === "undefined" ? null : Navi, Rail: typeof Rail === "undefined" ? null : Rail, RailPhys: typeof RailPhys === "undefined" ? null : RailPhys, Train: typeof Train === "undefined" ? null : Train, TRAIN_BODY: typeof TRAIN_BODY === "undefined" ? null : TRAIN_BODY, RL_LEN: typeof RL_LEN === "undefined" ? 0 : RL_LEN, RD_STEP, RD_CLS, RL_U: typeof RL_U === "undefined" ? 0 : RL_U, LN: typeof LN_D === "undefined" ? null : { D: LN_D, UB: LN_UB, UT1: LN_UT1, LC: LN_LC, VS: LN_VS }, RL_V: typeof RL_V === "undefined" ? 0 : RL_V, RL_PASS_GW: typeof RL_PASS_GW === "undefined" ? 0 : RL_PASS_GW, RL_OVER_GW: typeof RL_OVER_GW === "undefined" ? 0 : RL_OVER_GW, RL_REACH_GW: typeof RL_REACH_GW === "undefined" ? 0 : RL_REACH_GW, RL_REACH: typeof RL_REACH === "undefined" ? 0 : RL_REACH, Wl: () => WL };', ctx);
  if (ctx.XT) ctx.X.XT = ctx.XT;   // what the tail put aside (globalThis.XT = { … })
  return ctx.X;
}
const GW = +(process.env.GW || (await import('./genv.mjs')).GW);
const ppm = (file, W, H, img) => fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), img]));
export function drawMap(X, T, file, cx, cz, span, W) {
  const img = Buffer.alloc(W * W * 3), sc = span / W, R = X.Roads;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = Math.round(cx + (i - W / 2) * sc), z = Math.round(cz + (j - W / 2) * sc); T.q = sc > 8 ? Math.min(64, sc) : 0;
    const h = T.at(x, z), wl = Math.max(T.pool, X.getWL()); let c;
    if (T.rd) c = T.rd === 5 ? [235, 215, 150] : T.rd === 1 ? [150, 120, 80] : T.rd === 2 ? [70, 70, 76] : [230, 150, 40];
    else if (T.lk) c = [60, 60, 66];
    else if (h < wl) c = [60, 130, 200];
    else { const k = Math.min(1, Math.max(0, (h - 60) / 120)); c = T.flat > .99 ? [200, 190, 170] : T.m > .3 ? [140 + k * 80, 135 + k * 80, 130 + k * 80] : [90 + k * 60, 160 - k * 30, 80 + k * 40]; }
    const o = (j * W + i) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2];
  }
  T.q = 0;
  if (R && sc > 3) { const col = [0, [120, 80, 40], [30, 30, 34], [240, 130, 20], [220, 40, 40], [255, 245, 200]]; for (const r of R.list(T, cx - span / 2, cz - span / 2, cx + span / 2, cz + span / 2, process.env.HY).concat(R.paths(T, cx - span / 2, cz - span / 2, cx + span / 2, cz + span / 2))) for (let i = 0; i < r.n; i++) { const u = Math.round((r.px[i] - cx) / sc + W / 2), v = Math.round((r.pz[i] - cz) / sc + W / 2), c = r.tn && r.tn[i] ? [255, 0, 255] : r.br && r.br[i] ? [255, 255, 255] : col[r.cls]; for (let a = 0; a < (r.cls > 2 ? 2 : 1); a++) for (let b = 0; b < (r.cls > 2 ? 2 : 1); b++) if (u + a >= 0 && v + b >= 0 && u + a < W && v + b < W) { const o = ((v + b) * W + u + a) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; } } }
  ppm(file, W, W, img);
}
const cmd = import.meta.url === new URL('file://' + path.resolve(process.argv[1] || '')).href ? process.argv[2] : null;   // only when run, not when imported (tools/bridges.mjs)
if (cmd === 'map') {
  const X = load(), a = process.argv, seed = +(a[4] || 20261139), T = new X.Terr(seed, 120, 124, { site: ['town'], gw: GW });
  const t0 = performance.now(); drawMap(X, T, a[3], +(a[5] || 0), +(a[6] || 0), +(a[7] || 16000), +(a[8] || 800)); console.log('map', Math.round(performance.now() - t0), 'ms');
}
if (cmd === 'time') {
  const X = load(), T = new X.Terr(20261139, 120, 124, { site: ['town'] }); let t0 = performance.now(), s = 0;
  for (let i = 0; i < 200000; i++) s += T.nat(i * 37 % 50000, i * 91 % 50000); console.log('nat µs', (performance.now() - t0) / 200 * 1e0, s | 0);
  t0 = performance.now(); for (let i = 0; i < 200000; i++) s += T.at(i * 37 % 50000, i * 91 % 50000); console.log('at µs', (performance.now() - t0) / 200);
}
if (cmd === 'time2') {
  const X = load(), T = new X.Terr(20261139, 120, 124, { site: ['town'] });
  for (const q of [0, 8, 16, 32, 64, 128]) { T.q = q; let t0 = performance.now(), s = 0; for (let i = 0; i < 20000; i++) s += T.nat(i * 37 % 50000 + 3000, i * 91 % 50000 + 3000); console.log('q', q, 'nat µs', ((performance.now() - t0) / 20).toFixed(1)); }
  T.q = 0; let t0 = performance.now(), n = 0; for (let gx = 5; gx < 15; gx++) for (let gz = 5; gz < 15; gz++) if (X.Settle.cell(T, gx, gz).s) n++; console.log('site ms', (performance.now() - t0) / 100, n);
}
if (cmd === 'bench') {
  const X = load(), T = new X.Terr(20261139, 120, 124, { site: ['town'], gw: GW }), R = X.Roads; T.at(0, 0);
  let t0 = performance.now(); for (let gx = -9; gx < 9; gx++) for (let gz = -9; gz < 9; gz++) X.Settle.cell(T, gx, gz); console.log('sites', Math.round(performance.now() - t0));
  t0 = performance.now(); const L = R.list(T, -8000, -8000, 8000, 8000, 0); console.log('lines', Math.round(performance.now() - t0), L.length, 'lat', T._rn.lat.size);
  t0 = performance.now(); R.list(T, -8000, -8000, 8000, 8000, 1); console.log('heights', Math.round(performance.now() - t0), L.reduce((a, r) => a + r.n, 0));
  t0 = performance.now(); for (let gx = -5; gx < 5; gx++) for (let gz = -5; gz < 5; gz++) R.cell(T, T._rn, gx, gz); console.log('cells', Math.round(performance.now() - t0));
  const c = [0, 0, 0, 0, 0]; for (const r of L) c[r.cls]++; console.log('classes', c.join(' '));
}
if (cmd === 'test') {
  const X = load(), R = X.Roads, G = X.ST_G; let bad = 0, roads = 0, bridges = 0, steep = 0, worst = 0, paths = 0, plen = 0, pstr = 0, pmax = 0, psteep = 0; const kinds = [0, 0, 0]; const fail = m => { bad++; console.log('FAIL', m); };
  const sig = r => r.key + ':' + r.cls + ':' + r.n + ':' + Math.round(r.px[r.n >> 1]) + ':' + Math.round(r.pz[r.n >> 1]) + ':' + (r.hy ? r.hy[r.n >> 1].toFixed(2) : '');
  for (const seed of [20261139, 20261140, 7, 123456, 99]) for (const site of [['town'], ['river'], ['island', 'sea']]) {
    const mk = () => new X.Terr(seed, 120, 124, { site, gw: GW }), A = mk(), B = mk();
    // the same roads whatever is asked first: A walks the cells in reading order through Terr.at, B asks for lists from the far corner
    for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) A.at(gx * G + 800, gz * G + 800);
    const LB = []; for (let gz = 2; gz >= -2; gz--) for (let gx = 2; gx >= -2; gx--) for (const r of R.list(B, gx * G, gz * G, gx * G + G, gz * G + G, 1)) LB.push(r);
    const LA = R.list(A, -2 * G, -2 * G, 3 * G, 3 * G, 1), sa = new Set(LA.map(sig)), sb = new Set(LB.map(sig));
    for (const k of sa) if (!sb.has(k)) { fail(`seed ${seed} ${site}: road ${k} differs with the order of the questions`); break; }
    if (sa.size !== sb.size) fail(`seed ${seed} ${site}: ${sa.size} roads one way, ${sb.size} the other`);
    for (const r of LA) {
      roads++; const C = R.cls(r.cls), lim = C.sl * 16;
      for (let i = 1; i < r.n; i++) { const d = Math.abs(r.hy[i] - r.hy[i - 1]); if (d > worst) worst = d; if (d > lim * 2.5 + .5) steep++; if (!(r.hy[i] > 15 && r.hy[i] < 380)) { fail(`${r.key}: height ${r.hy[i]}`); break; } }
      if (r.br.some(v => v)) bridges++;
      // an edge keeps clear of the settlements it does not go to
      if (!r.ring) for (let i = 0; i < r.n; i += 4) { const s = X.Settle.at(A, r.px[i], r.pz[i]); if (s && s !== r.a && s !== r.b && Math.hypot(r.px[i] - s.x, r.pz[i] - s.z) < s.R) { fail(`${r.key} runs through ${s.name}`); break; } }
    }
    // footpaths: the same whatever is asked first, on the land, winding but not much longer than the straight line
    {
      const PB = []; for (let gz = 2; gz >= -2; gz--) for (let gx = 2; gx >= -2; gx--) for (const r of R.paths(B, gx * G, gz * G, gx * G + G, gz * G + G)) PB.push(r);
      const PA = R.paths(A, -2 * G, -2 * G, 3 * G, 3 * G), fs0 = r => sig(r).replace(/:[^:]*$/, ""), fa = new Set(PA.map(fs0)), fb = new Set(PB.map(fs0));
      for (const k of fa) if (!fb.has(k)) { fail(`seed ${seed} ${site}: footpath ${k} differs with the order of the questions`); break; }
      for (const r of PA) {
        paths++; plen += r.len; pstr += Math.hypot(r.px[r.n - 1] - r.px[0], r.pz[r.n - 1] - r.pz[0]); kinds[r.foot]++;
        for (let i = 1; i < r.n; i++) { const g = Math.abs(A.nat(r.px[i], r.pz[i]) - A.nat(r.px[i - 1], r.pz[i - 1])) / 16; if (g > pmax) pmax = g; if (g > .6) psteep++; }
        if (r.len > 2.2 * Math.hypot(r.px[r.n - 1] - r.px[0], r.pz[r.n - 1] - r.pz[0]) + 200) fail(`${r.key}: a footpath ${r.len | 0} long for ${Math.hypot(r.px[r.n - 1] - r.px[0], r.pz[r.n - 1] - r.pz[0]) | 0} straight`);
      }
      for (const r of PA.slice(0, 8)) { const i = r.n >> 1; A.at(r.px[i], r.pz[i]); if (A.rd !== 5 && !A.rd) fail(`${r.key}: no footpath flag on its own axis`); }
    }
    // every settlement near home has a road
    for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) { const s = X.Settle.cell(A, gx, gz).s; if (s && !R.into(A, s).length && !(A.link && A.link.s === s)) console.log('note: no road into', s.name, 'seed', seed); }
    // the land under a road is the road
    for (const r of LA.slice(0, 12)) { const i = r.n >> 1, h = A.at(r.px[i], r.pz[i]); if (A.tn && A.tnr === r) continue; if (!A.rd) fail(`${r.key}: no road flag on its own axis`); else if (!A.rdb && Math.abs(h - r.hy[i]) > 1.5 && A.rdr === r) fail(`${r.key}: land ${h.toFixed(1)} under a road at ${r.hy[i].toFixed(1)}`); }
  }
  console.log(`footpaths: ${paths} (${kinds.join(' / ')} between settlements / to hill tops / to water), ${(plen / Math.max(1, pstr)).toFixed(2)} times the straight line, steepest ${pmax.toFixed(2)}, ${psteep} pieces steeper than 0.6`);
  console.log(`${bad ? 'FAILED' : 'ok'}: ${roads} roads, ${bridges} with bridges, ${steep} steep steps, steepest step ${worst.toFixed(2)} cells per 16`);
  process.exit(bad ? 1 : 0);
}
if (cmd === 'start') {
  const X = load(); for (const gw of [GW]) { let t0 = performance.now(); const T = new X.Terr(20261139, 120, 124, { site: ['town'], gw }); T.at(0, 0); const a = performance.now() - t0; t0 = performance.now(); for (let z = -800; z < 800; z += 16) for (let x = -800; x < 800; x += 16) T.at(x, z); console.log('gw', gw, 'first at', Math.round(a), 'ms; 1600x1600 around home at 16:', Math.round(performance.now() - t0), 'ms'); }
}
if (cmd === 'prof') {
  const X = load(), R = X.Roads, T = new X.Terr(20261139, 120, 124, { site: ['town'], gw: GW }); T.at(-99999, -99999); const N = T._rn;
  const wrap = (o, k) => { const f = o[k]; let t = 0, n = 0, dep = 0; o[k] = function (...a) { if (dep++) { const r = f.apply(this, a); dep--; return r; } const t0 = performance.now(); const r = f.apply(this, a); t += performance.now() - t0; n++; dep--; return r; }; return () => console.log(k, Math.round(t), 'ms', n, 'calls'); };
  const rep = [wrap(X.Settle, 'site'), wrap(R, 'latN'), wrap(R, 'edge'), wrap(R, 'prof'), wrap(R, 'own')];
  const t0 = performance.now(); T.at(0, 0); console.log('first at', Math.round(performance.now() - t0), 'roads', N.roads.size, 'lat', N.lat.size, 'own', N.own.size); rep.forEach(f => f());
}
if (cmd === 'route') {
  // the navigator's search without the game: node tools/roads.mjs route <file.ppm> [seed bx bz]
  const X = load(), a = process.argv, seed = +(a[4] || 20261139), T = new X.Terr(seed, 120, 124, { site: ['town'], gw: GW }), w = { T }, p = { x: 60, z: 60 }, m = { x: +(a[5] || 9000), z: +(a[6] || -7000) };
  X.Settle.plan = () => null;   // no town plans here: the ways through the towns go straight (tools/navi.test.mjs has the streets)
  let t0 = performance.now(); const J = X.Navi.start(w, p, m); console.log('start', Math.round(performance.now() - t0), 'ms');
  t0 = performance.now(); let n = 0; while (!X.Navi.step(w, J, 4)) n++; console.log('search', Math.round(performance.now() - t0), 'ms in', n + 1, 'slices,', J.n | 0, 'nodes; way', Math.round(J.out.len / 5), 'm, straight', Math.round(Math.hypot(m.x - p.x, m.z - p.z) / 5), 'm,', J.out.pts.length, 'points, road', J.out.road);
  const x0 = Math.min(p.x, m.x) - 1500, x1 = Math.max(p.x, m.x) + 1500, z0 = Math.min(p.z, m.z) - 1500, z1 = Math.max(p.z, m.z) + 1500, span = Math.max(x1 - x0, z1 - z0), W = 900, sc = span / W, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, f = a[3] + '.tmp';
  drawMap(X, T, f, cx, cz, span, W); const buf = fs.readFileSync(f), off = buf.indexOf('255\n') + 4;
  for (let i = 1; i < J.out.pts.length; i++) { const A = J.out.pts[i - 1], B = J.out.pts[i], k = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / sc) + 1; for (let j = 0; j <= k; j++) { const u = Math.round((A[0] + (B[0] - A[0]) * j / k - cx) / sc + W / 2), v = Math.round((A[1] + (B[1] - A[1]) * j / k - cz) / sc + W / 2); for (let e = -1; e <= 1; e++) for (let g = -1; g <= 1; g++) if (u + e >= 0 && v + g >= 0 && u + e < W && v + g < W) { const o = off + ((v + g) * W + u + e) * 3; buf[o] = 255; buf[o + 1] = 40; buf[o + 2] = 220; } } }
  fs.writeFileSync(a[3], buf); fs.unlinkSync(f);
}
