// @parts PART=1,2,3
// Every building of a town has a way in: the whole world generator (Terr + Settle + Roads + every town grammar) in a Node vm,
// the blocks of each town drawn by Settle.draw (the same columns the game makes), and a walker as wide and as tall as the player
// (2 × 2 cells, 9 cells of headroom, steps of 2 cells up and 4 down) let loose from the streets, the pavements, the squares and the
// footpaths. A building passes when the walker gets onto the floor of its lowest storey, and onto every storey with rooms and stairs
// (49_dwell.js) up to the height the test draws, and up the escalator of a department store onto its first floor.
//   node tools/doors.test.mjs            — 12 seeds (the seeds and sites of corridor.test.mjs); GW=n another generator version (at or above the floor, 75_seed.js GFLOOR), V=1 per town
//   node tools/doors.test.mjs list       — the same, every building without a way in printed (SRC=1: which generator built it)
//   DUMP=n [ONLY=kind] [PIC=1]           — for the first n of each kind: the cells across its doorway, or (PIC) a map of its ground storey
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
export function load(extra = [], more = {}, expose = '') {   // extra: more files of src/game, more: globals they need, expose: what else to put on X
  if (extra.includes('77_folk')) {
    for (const k of ['71_sim', '77_citizen', '77_folk_work']) if (!extra.includes(k)) extra = [...extra, k];
  }
  const ctx = vm.createContext({ console, Math, structuredClone, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, fetch: stub, requestAnimationFrame: () => 0, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, setTimeout,
    Stock: { seen() {} }, FOODS: {}, Lib: stub, Life: { T: 0, h: 12 }, Net: { mute: 0 }, Ent: { reg() {} }, Volc: { reach: () => 1 }, Minimap: {}, BigMap: {}, now: () => performance.now(), IN_WORKER: true, treeId: (L, id) => id, ...more });   // treeId: 32_land.js marks the blocks of trees (not loaded here)
  const base = ['00_util', '08_mats', '19_field', '19_neon', '30_genstore', '30_lv', '31_ecotone', '31_terrain', '31_terrcrag', '31_terrforms', '31_terrgeo', '31_terrlife', '33_flora', '33_species', '33_meet', '34_epoch', '34_settle', '34_settle_plan', '35_marks', '34_vill', '34_weave', '35_roads', '35_span', '35_xing', '35_track', '35_track_prof', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '35_under', '36_arch', '36_cult', '36_detail', '36_vern', '37_estate', '37_garage', '37_urban', '38_air', '38_plaza', '38_port', '38_seaway', '39_edge', '42_plan', '47_venue', '47_vplan', '49_dwell', '73_hnav', '73_navi', '79_bldg', '79_bldg_civic', '79_pen'];
  const files = [...new Set([...base, ...extra])].filter(f => fs.existsSync(path.join(ROOT, 'src/game', f + '.js'))).sort();
  let code = files.map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
  code = 'const StShare = { on: false, pre: null };\n' + code;   // (the street cells the page shares with workers, 32_land.js: not in this test)
  if (process.env.SRC) code = code.replace('P.bld.push(b); return b;', 'P.bld.push(b); b.src = new Error().stack.split("\\n").slice(2, 5).map(l => l.trim().replace(/^at /, "").replace(/ \\(.*:(\\d+):\\d+\\)$/, "@$1")).join(" < "); return b;');
  vm.runInContext(VM_FAST + code + '\n;globalThis.X = { Detail: typeof Detail === "undefined" ? null : Detail, DETAIL_ST: typeof DETAIL_ST === "undefined" ? null : DETAIL_ST, Terr, Settle, Roads, Dwell, VENUES, SM, MAT, Grade, Under, UG, UG_ROOMS, Venue, Vplan: typeof Vplan === "undefined" ? null : Vplan };' + expose, ctx);
  return ctx.X;
}
export function fakeLand(X) {
  const pal = [null], key = new Map(), bid = (m, c) => { const k = m + c; let i = key.get(k); if (!i) { i = pal.length; pal.push([m, c]); key.set(k, i); } return i; };
  const B = new Proxy({}, { get: (o, k) => o[k] || (o[k] = typeof k === 'string' && /^(flower|bg|leaf|tleaf|aleaf|wleaf|cap3|bio)$/.test(k) ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : bid(1, String(k))) });
  // (what a land answers to the generators besides its blocks, 32_land.js: the leaf of a street tree and the blocks that glow at night, since BIO_GW)
  let G = null; return { pal, bid, B, opt: {}, T: null, sleaf: () => 1, gfx: () => G || (G = glowIds(bid, X.MAT.gmoss, X.MAT.biolum)) };
}
// the blocks of what glows at night as Land.gfx gives them: moss, coral (the material of glowing moss) and the beads of light on a strand
export const glowIds = (bid, gmoss, biolum) => ({ moss: [0, 1, 2, 3].map(i => bid(gmoss, '#moss' + i)), coral: [0, 1, 2, 3].map(i => bid(gmoss, '#coral' + i)), bead: [0, 1, 2, 3, 4].map(i => bid(biolum, '#bead' + i)) });
const PW = 2, HEAD = 9, UP = 2, DOWN = 4, YLO = 8, HY = 96;   // the walker; the drawn slab of a town: YLO cells below its ground, HY cells in all
// walk a town: which buildings can be entered from its streets. Returns [{ b, why }] for the ones that cannot
// extra(put): blocks a test adds after the town is drawn (a wall planted to see that the walker reports it)
// keep: the blocks by their ids are kept too (bad.env, for the tests that look at what stands where)
export function walkTown(X, L, s, P, extra, keep) {
  const T = L.T, S = P.S, ox = P.ox, oz = P.oz, gy = s.y, YB = gy - YLO, N = S * S, SM = X.SM, m = P.m;
  const vox = new Uint8Array(N * HY), WATER = L.B.water;   // 0 air, 1 solid, 2 water
  // the ground: a town is levelled to s.y within its radius (Settle.pad); outside it the walker does not go
  const hg = new Int16Array(N).fill(-1), R2 = s.R * s.R;
  for (let lz = 0; lz < S; lz++) for (let lx = 0; lx < S; lx++) {
    const q = lz * S + lx, dx = ox + lx - s.x, dz = oz + lz - s.z; vox.fill(1, q * HY, q * HY + YLO); if (dx * dx + dz * dz <= R2) hg[q] = gy;
  }
  const ids = process.env.DUMP || keep ? new Uint16Array(N * HY) : null;
  const put = (x, y, z, id, soft) => { if (soft) return; const lx = x - ox, lz = z - oz, yy = y - YB; if (lx < 0 || lz < 0 || lx >= S || lz >= S || yy < 0 || yy >= HY) return; const q = (lz * S + lx) * HY + yy; vox[q] = !id ? 0 : id === WATER ? 2 : 1; if (ids) ids[q] = id; };
  for (let Z0 = Math.floor(oz / 16) * 16; Z0 < oz + S; Z0 += 16) for (let X0 = Math.floor(ox / 16) * 16; X0 < ox + S; X0 += 16) X.Settle.draw(L, X0, Z0, put);
  if (extra) extra(put);
  // a place to stand: the walker's corner column (lx, lz), feet in cell yy
  const stand = (lx, lz, yy) => {
    if (lx < 0 || lz < 0 || lx + PW > S || lz + PW > S || yy < 1 || yy + HEAD > HY) return false;
    let sup = 0;
    for (let a = 0; a < PW; a++) for (let c = 0; c < PW; c++) { const q = (lz + c) * S + lx + a, o = q * HY; if (hg[q] < 0) return false; for (let y = yy; y < yy + HEAD; y++) if (vox[o + y]) return false; if (vox[o + yy - 1] === 1) sup = 1; }
    return sup;
  };
  const seen = new Uint8Array(N * HY), Q = new Int32Array(N * 4); let qh = 0, qt = 0; const grow = () => { if (qt >= Q.length) throw new Error('queue'); };
  const push = (lx, lz, yy) => { const i = (lz * S + lx) * HY + yy; if (seen[i]) return; seen[i] = 1; if (qt >= Q.length) return; Q[qt++] = i; };
  const STREET = new Set([SM.ROAD, SM.WALK, SM.PLAZA, SM.PATH, SM.LINE]);
  for (let lz = 0; lz + PW <= S; lz++) for (let lx = 0; lx + PW <= S; lx++) {
    if (!STREET.has(m[lz * S + lx])) continue; const yy = hg[lz * S + lx] - YB;
    for (let d = 0; d <= 3; d++) if (stand(lx, lz, yy + d)) { push(lx, lz, yy + d); break; }
  }
  while (qh < qt) {
    const i = Q[qh++], yy = i % HY, c = (i - yy) / HY, lx = c % S, lz = (c - lx) / S;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = lx + dx, nz = lz + dz;
      for (let y = yy + UP; y >= yy - DOWN; y--) if (stand(nx, nz, y)) { push(nx, nz, y); break; }
    }
  }
  const got = (x0, z0, x1, z1, ya, yb) => { for (let z = z0; z <= z1 - PW + 1; z++) for (let x = x0; x <= x1 - PW + 1; x++) { const lx = x - ox, lz = z - oz; if (lx < 0 || lz < 0 || lx >= S || lz >= S) continue; for (let y = Math.max(0, ya - YB); y <= Math.min(HY - 1, yb - YB); y++) if (seen[(lz * S + lx) * HY + y]) return true; } return false; };
  const bad = [];
  bad.map2 = (b, yo = 0) => {   // a picture of the ground storey of b: # wall at the walker's knees, . reached, o stood on but not reached, space free
    const lines = [], v0 = b.vols.filter(v => !v.lo).reduce((a, v) => v.y0 < a.y0 ? v : a), yy = gy + v0.y0 + yo - YB;
    for (let z = b.z0 - 6; z <= b.z1 + 6; z++) { let l = ''; for (let x = b.x0 - 6; x <= b.x1 + 6; x++) { const lx = x - ox, lz = z - oz; if (lx < 0 || lz < 0 || lx >= S || lz >= S) { l += '?'; continue; } const o = (lz * S + lx) * HY; let r = 0; for (let y = yy - 1; y <= yy + 1; y++) if (seen[o + y]) r = 1; l += r ? '.' : vox[o + yy + 1] ? '#' : vox[o + yy + 4] ? '=' : vox[o + yy - 1] ? 'o' : ' '; } lines.push(l); }
    return lines.join('\n');
  };
  bad.door = b => {   // the column profile through the doorway of each volume with a door: w −3…+3 across the wall at the middle, feet and up
    const out = [];
    for (const v of b.vols) { if (v.door < 0 || v.lo) continue; const d = v.door, hz = !(d & 1), len = hz ? v.x1 - v.x0 + 1 : v.z1 - v.z0 + 1, mid = len >> 1;
      const pt = (u, w) => d === 0 ? [v.x0 + u, v.z0 + w] : d === 1 ? [v.x1 - w, v.z0 + u] : d === 2 ? [v.x0 + u, v.z1 - w] : [v.x0 + w, v.z0 + u];
      const yy = gy + v.y0 - YB; let l = `vol y0 ${v.y0} door ${d} dw ${v.dw} len ${len} F ${v.F ? 1 : 0}:`;
      for (let w = -3; w <= 3; w++) { const [x, z] = pt(mid, w), o = ((z - oz) * S + x - ox) * HY; let c = ''; for (let y = yy - 1; y < yy + 12; y++) c += vox[o + y] === 1 ? '#' : vox[o + y] ? '~' : seen[o + y] ? '*' : '.'; l += ' ' + c; if (w === -1) for (let y = yy; y < yy + 9; y++) if (vox[o + y] === 1) l += '[' + (y - yy) + ':' + (L.pal[ids[o + y]] || []).join('/').replace(/\[object Object\]/, 'm') + ']'; }
      const [fx, fz] = pt(mid, -2), hit = P.bld.filter(c => c !== b && c.x0 <= fx && c.x1 >= fx && c.z0 <= fz && c.z1 >= fz); for (const c of hit) l += '\n    in front: ' + what(X, c) + ' ' + (c.src || '') + ' ' + [c.x0, c.z0, c.x1, c.z1]; l += ' mask in front ' + [-1, -2, -4, -8].map(w => { const [x, z] = pt(mid, w); return m[(z - oz) * S + x - ox]; });
      out.push(l); }
    return out.join('\n');
  };
  bad.rooms = []; bad.nrooms = 0;
  for (const b of P.bld) {
    const vs = b.vols.filter(v => !v.lo); if (!vs.length) continue;
    const y0 = Math.min(...vs.map(v => v.y0)), low = vs.filter(v => v.y0 === y0);
    if (gy + y0 + HEAD >= YB + HY) continue;
    if (y0 > 3 && !low.some(v => v.door >= 0) && !low.some(v => v.slab)) continue;   // an ornament on a roof (a dome, a lantern) made as a building of its own
    if (!low.some(v => got(v.x0 + 1, v.z0 + 1, v.x1 - 1, v.z1 - 1, gy + v.y0 - 1, gy + v.y0 + 1))) { bad.push({ b, why: 'shut' }); continue; }
    const d = X.Dwell.lay(P, b);
    if (!d) {   // a department store: the escalator rises through an opening onto the first floor
      const sv = b.shop && b.shop.kind === 'dept' && b.shop.v, Y = sv && gy + sv.y0 + sv.fh;
      if (sv && Y + HEAD < YB + HY && !got(sv.x0 + 1, sv.z0 + 1, sv.x1 - 1, sv.z1 - 1, Y - 1, Y + 1)) bad.push({ b, why: 'storey 1 up the escalator' });
      continue;
    }
    const v = d.base, Y0 = gy + v.y0;
    // every room of every storey the walker got onto: a part of its floor stood on (an L round the stairs: any of its parts)
    for (const lv of d.rooms) { const Y = Y0 + lv.i * d.fh; if (Y + HEAD >= YB + HY) break; if (!got(v.x0 + 1, v.z0 + 1, v.x1 - 1, v.z1 - 1, Y - 1, Y + 1)) break;
      for (const q of lv.rs) { bad.nrooms++; const ps = q.L ? q.L.map(r => d.rect(...r)) : [q.r]; if (!ps.some(r => got(r[0], r[1], r[2], r[3], Y - 1, Y + 1))) bad.rooms.push({ b, i: lv.i, t: q.t, r: q.r, y: Y }); } }
    for (let i = d.s0; i < d.n; i++) { const Y = Y0 + i * d.fh; if (Y + HEAD >= YB + HY) break; if (!got(v.x0 + 1, v.z0 + 1, v.x1 - 1, v.z1 - 1, Y - 1, Y + 1)) { bad.push({ b, why: 'storey ' + i + (d.s0 ? ' over a shop' : '') + (d.st ? '' : ' without stairs') + (process.env.DIM ? ` len ${d.len} dep ${d.dep} fh ${d.fh} n ${d.n}` : '') }); break; } }
  }
  // the yards: every piece of garden ground of the plan (SM.YARD, 4 neighbours, 60 cells or more) with how much of it the walker stood on
  bad.yards = []; bad.nyards = 0;
  { const comp = new Uint8Array(N), q = new Int32Array(N), YARD = SM.YARD;
    for (let c0 = 0; c0 < N; c0++) { if (m[c0] !== YARD || comp[c0] || hg[c0] < 0) continue; let h = 0, t = 0, n = 0, r = 0, sx = 0, sz = 0; q[t++] = c0; comp[c0] = 1;
      while (h < t) { const c = q[h++], x = c % S, z = (c - x) / S, o = c * HY, yy = gy - YB; n++; sx += x; sz += z; for (let y = yy - 1; y <= yy + 3; y++) if (seen[o + y]) { r++; break; }
        for (const e of [x > 0 ? c - 1 : -1, x < S - 1 ? c + 1 : -1, c - S, c + S]) if (e >= 0 && e < N && !comp[e] && m[e] === YARD && hg[e] >= 0) { comp[e] = 1; q[t++] = e; } }
      if (n < 60) continue; bad.nyards++; if (!r) bad.yards.push({ x: ox + Math.round(sx / n), z: oz + Math.round(sz / n), n }); } }
  bad.env = { vox, ids, stand, seen, hg, S, ox, oz, YB, HY, gy, PW, HEAD, UP, DOWN };
  return bad;
}
// what a building is, for the report
export function what(X, b) {
  const v = b.vols.find(v => !v.lo) || b.vols[0];
  if (b.shop) return 'shop:' + b.shop.kind;
  if (b.lmk) return 'landmark';
  return (v.F ? 'arch' : 'vol') + (v.door >= 0 ? '' : ':nodoor') + (v.y0 ? ':y' + v.y0 : '') + (v.gl === 0 ? ':blind' : '');
}
const cmd = process.argv[2] || 'test';
if (import.meta.url === new URL('file://' + path.resolve(process.argv[1] || '')).href) {
  const PART = +(process.env.PART || 0), X = load(), GW = +(process.env.GW || /GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8'))[1]);
  const seeds = (process.env.SEEDS || '20261139,20261140,7,123456,99,20261133,4242,31337,555,8080,2718,161803').split(',').map(Number), SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
  let towns = 0, blds = 0, nbad = 0, nohy = 0; const by = {}, t0 = performance.now();
  for (const [n, seed] of seeds.entries()) if (!PART || n % 3 === PART - 1) for (const site of process.env.ALL ? SITES : [SITES[n % SITES.length]]) {
    const T = new X.Terr(seed, 120, 124, { site, gw: GW }), L = fakeLand(X); L.T = T; L.opt = { gw: GW };
    for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) {
      const s = X.Settle.cell(T, gx, gz).s; if (!s) continue; towns++;
      const t1 = performance.now(), P = X.Settle.plan(L, s), bad = walkTown(X, L, s, P);
      blds += P.bld.length; nbad += bad.length;
      // a volume with no height of its floor is a building that is not there (the hall of a place without stilts was one: not a cell drawn)
      for (const b of P.bld) for (const v of b.vols) if (!Number.isFinite(v.y0) || !Number.isFinite(v.h)) { nohy++; if (cmd === 'list' || nohy < 4) console.log(`  seed ${seed} ${site} ${s.name}: ${what(X, b)} at ${b.x0},${b.z0}..${b.x1},${b.z1} has a volume with no height (y0 ${v.y0}, h ${v.h})`); }
      for (const { b, why } of bad) { const k = what(X, b) + ' ' + why.replace(/ \d+/, ''); by[k] = (by[k] || 0) + 1; if (process.env.DUMP && (by[k] <= +process.env.DUMP) && (!process.env.ONLY || k.includes(process.env.ONLY))) console.log(k, b.src || '', '\n' + (process.env.PIC ? bad.map2(b, +(process.env.YO || 0)) : bad.door(b))); if (cmd === 'list') console.log(`  seed ${seed} ${site} ${s.name}: ${what(X, b)} at ${b.x0},${b.z0}..${b.x1},${b.z1} ${why}${b.src ? ' ' + b.src : ''}`); }
      if (process.env.V) console.log(seed, site + '', s.name, s.geo || '', 'kind', s.kind, 'S', P.S, P.bld.length, 'buildings', bad.length, 'shut', Math.round(performance.now() - t1), 'ms');
    }
  }
  // what is left (0.6 % at gw 20): a building whose every side faces another lot that was put over its yard. The bar stops a regression
  // (gw 24: grown villages hold about 15 % fewer buildings than the full discs did, the same ~53 shut ones then weigh 0.8 %)
  // since gw 29 (towns by geography, 34_settle.js geoSite) about twice as many cities find a place round home, and cities keep more of these
  // shut yards than towns and villages: 1.2 % there against 0.85 % at gw 25 (92 of 7513 against 56 of 6596), from the same town planner
  // since FACE_GW (a lot looks at a way, the door is put last on the side that sees furthest, 34_settle.js): 7 of 3751 (0.19 %), against
  // 29 of 3898 in the worlds just before it; what is left are storeys over shops and volumes without a door of their own
  const MAX = +(process.env.MAX || .0027), most = blds * MAX, fail = nbad > most + (PART ? 1.5 * Math.sqrt(most) : 0) || nohy > 0;   // (.003 until the hall of LMK_HALL_GW: 9 of 3528 today; a third of the seeds may have more than its share, as chance spreads so few)
  if (nohy) console.log(`FAILED: ${nohy} volumes with no height of their floor`);
  console.log(`${fail ? 'FAILED' : 'ok'}: ${towns} settlements, ${blds} buildings, ${nbad} without a way in (${(nbad / blds * 100).toFixed(2)} %, at most ${(MAX * 100).toFixed(2)} %)`, JSON.stringify(by), Math.round((performance.now() - t0) / 1000) + ' s');
  process.exit(fail ? 1 : 0);
}
