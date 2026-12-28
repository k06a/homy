// A door opens onto its street: node tools/doorway.test.mjs
//   12 seeds (those of doors.test.mjs) · GW=n another generator version · SEEDS=a,b,c · list: every door that fails · PIC=n: a map of the first n
// Every building of every settlement (village, town, city; houses, rows, shops, institutions, landmarks: whatever has a door on the
// ground) is drawn as the game draws it (Settle.draw, the walker of doors.test.mjs: 2 × 2 cells, 9 of headroom, steps of 2 up and 4
// down), and each door is looked at from the outside:
//   step   — there is a place to stand right outside the door;
//   ahead  — walking straight out of the door nothing stands across the way for AHEAD cells (1.6 m), unless a street comes first
//            (in a town a street, a pavement or a square, not a footpath): no fence, hedge or wall of a yard, no other building, no
//            drop, no water;
//   way    — from the doorstep the walker gets to a street, pavement, square or footpath, and the way is not much longer than the
//            straight line to the nearest of them (3 times and 40 cells: round a corner of the house, not round the block);
//   front  — the door is on a side of the house that sees a street: looking straight out of each side (within 60° of straight ahead),
//            the door's side sees one within SLACK cells of the nearest any side sees (the rule of front.test.mjs for villages, here
//            for every settlement and every building).
// The towns failed it (GW=100: 13 % of the doors of towns and 20 % of the doors of cities fail "ahead", 16 and 19 % "front"): a lot turned
// its front to whatever was taken around it in most cells (Settle.plan, place: the summed table of what a lot may face counted every
// taken cell: the yard of a school behind its fence, the wall of a hospital, a car park, water).
// The rule (FACE_GW, 34_settle.js; docs/ARCHITECTURE.md "Every door and every yard has its way"): a lot faces a way first; a lot that
// sees none keeps its front open; the door is put last on the side that sees furthest; a house no way comes up to gets its own footpath.
// Nothing of a lot's own stands across the way out of its door (DOOR_FREE_GW, 34_settle_plan.js): the gate of an allotment is before the door
// of its arbour (the arbour stands at an end of its plot and the gate stood on the plot's axis: the door looked at its own pickets), the
// apron of a car wash is a floor (it was a sheet of water set into the ground), the stacks and the lorry of a warehouse keep off its
// door. These three classes are held at none.
// What is left, by class (list BY=1): fire stations, car dealers and fuel stations whose
// door looks at their own forecourt, a gym beside a house in a village, village barns and houses with something of their own yard
// before the door. The sheds of gardens open into their gardens and are looked at by tools/gardens.test.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { load, fakeLand, walkTown, what } from './doors.test.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), cmd = process.argv[2] || 'test';
const X = load(), SM = X.SM, GW = +(process.env.GW || /GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8'))[1]);
const STREET = new Set([SM.ROAD, SM.LINE, SM.PATH, SM.PLAZA, SM.WALK]), AHEAD = 8, SLACK = 10, FAR = 50, KIND = ['village', 'town', 'city'];
const seeds = (process.env.SEEDS || '20261139,20261140,7,123456,99,20261133,4242,31337,555,8080,2718,161803').split(',').map(Number), SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
// the share of the doors of each kind of settlement that may fail each check (what is left is named in the architecture; they only fall)
// (measured at the gate over the 12 worlds: ahead 9 / 11 / 6, way 1 / 0 / 0, front 4 / 10 / 6 of 758 / 1477 / 959 doors; worlds made before
// the gate are only measured: GW=100 shows 13 % and 20 % of the doors of towns and cities with something across the way)
const MAX = { step: [0, 0, 0], ahead: [.004, .005, .004], way: [0, 0, 0], front: [.006, .001, .002] };   // (gw 139: ahead 2 / 7 / 1, way none, front 4 / 7 / 3 doors of 707 / 1688 / 519; gw 152: front 4 / 0 / 0, the forecourts apart)
// a place with a forecourt of its own (cars stand, are filled or wait there) has its door on the forecourt, whichever side the street is nearest to: held apart,
// as a share of the doors of these kinds (gw 152: 9 of 88 in the 12 seeds)
const FORE = /^shop:(fire|dealer|service|fuel|motel)$/, FORE_MAX = .12;
const n = [0, 0, 0], bad = { step: [0, 0, 0], ahead: [0, 0, 0], way: [0, 0, 0], front: [0, 0, 0] }, by = {}, own = {}, fore = [0, 0], t0 = performance.now(); let towns = 0, pics = 0;
// The whole run is a quarter of an hour of one core on a runner, and a slow one once took longer than a job may (25 minutes). So the worlds
// are dealt to HANDS processes (HAND=k takes every HANDS-th world from k on), each counts its doors, and the shares are judged over all of
// them together as before: a share of one hand's few doors would say nothing. One world asked for by name, a list or a map stays here.
const HANDS = 3, HAND = process.env.HAND == null ? -1 : +process.env.HAND, deal = HAND < 0 && cmd === 'test' && seeds.length > HANDS && !process.env.PIC && !process.env.HERE;
if (deal) for (const r of await Promise.all(Array.from({ length: HANDS }, (_, k) => new Promise((res, rej) => {
  let o = ''; const c = spawn(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, HAND: k }, stdio: ['ignore', 'pipe', 'inherit'] });
  c.stdout.on('data', d => { o += d; }); c.on('error', rej); c.on('close', code => { const l = o.split('\n').find(l => l.startsWith('HAND ')); if (code || !l) rej(new Error(`the worlds of hand ${k} were not looked at (exit ${code}): ${o.slice(-600)}`)); else res(JSON.parse(l.slice(5))); });
})))) {
  towns += r.towns; r.n.forEach((c, k) => { n[k] += c; }); for (const c in bad) r.bad[c].forEach((a, k) => { bad[c][k] += a; });
  fore[0] += r.fore[0]; fore[1] += r.fore[1];
  for (const [to, from] of [[by, r.by], [own, r.own]]) for (const k in from) to[k] = (to[k] || 0) + from[k];
}
for (const [i, seed] of seeds.entries()) {
  if (deal || HAND >= 0 && i % HANDS !== HAND) continue;
  const site = SITES[i % SITES.length], T = new X.Terr(seed, 120, 124, { site, gw: GW }), L = fakeLand(X); L.T = T; L.opt = { gw: GW };
  for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) {
    const s = X.Settle.cell(T, gx, gz).s; if (!s) continue; towns++;
    const P = X.Settle.plan(L, s), E = walkTown(X, L, s, P, null, 1).env, { S, ox, oz, YB, HY, gy, vox, ids, stand, PW, UP, DOWN } = E, m = P.m, K = s.kind;
    const mk = (x, z) => { const lx = x - ox, lz = z - oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; };
    const foot = (lx, lz, y) => { for (let yy = y + UP; yy >= y - DOWN; yy--) if (stand(lx, lz, yy)) return yy; return -1; };
    const onSt = (lx, lz, noPath) => { for (let a = 0; a < PW; a++) for (let c = 0; c < PW; c++) { const v = m[(lz + c) * S + lx + a]; if (STREET.has(v) && !(noPath && v === SM.PATH)) return true; } return false; };
    // how far the nearest street is from the middle of each side of v, looking out of that side within 60° of straight ahead
    const look = v => {
      const mx = (v.x0 + v.x1) / 2, mz = (v.z0 + v.z1) / 2, F = [[mx, v.z0 - .5, 0, -1], [v.x1 + .5, mz, 1, 0], [mx, v.z1 + .5, 0, 1], [v.x0 - .5, mz, -1, 0]], ds = [FAR + 1, FAR + 1, FAR + 1, FAR + 1];
      for (let z = v.z0 - FAR; z <= v.z1 + FAR; z++) for (let x = v.x0 - FAR; x <= v.x1 + FAR; x++) {
        if (!STREET.has(mk(x, z))) continue;
        for (let d = 0; d < 4; d++) { const [fx, fz, nx, nz] = F[d], dx = x - fx, dz = z - fz, l = Math.hypot(dx, dz), a = dx * nx + dz * nz; if (a > 0 && a >= .5 * l && l < ds[d]) ds[d] = l; }
      }
      return ds.map(Math.round);
    };
    for (const b of P.bld) for (const v of b.vols) {
      if (v.lo || v.door < 0 || v.y0 > 3 || v.F && v.F.pr || b.out) continue;   // (out: a shed of a garden opens into its garden: tools/gardens.test.mjs)
      const d = v.door, hz = !(d & 1), len = hz ? v.x1 - v.x0 + 1 : v.z1 - v.z0 + 1, mid = len >> 1, nx = [0, 1, 0, -1][d], nz = [-1, 0, 1, 0][d];
      const pt = (u, w) => d === 0 ? [v.x0 + u, v.z0 + w] : d === 1 ? [v.x1 - w, v.z0 + u] : d === 2 ? [v.x0 + u, v.z1 - w] : [v.x0 + w, v.z0 + u];
      const at = w => { const [x, z] = pt(mid, w), [x2, z2] = pt(mid - 1, w - 1); return [Math.min(x, x2) - ox, Math.min(z, z2) - oz]; };   // the walker's corner, its body on the line of the door, w cells out
      const [dx, dz] = pt(mid, 0), ds = look(v), near = Math.min(...ds); if (near > FAR) continue;   // (no street near it at all: a hut in the fields, a building of an estate)
      n[K]++; const fails = [], fc = K > 0 && FORE.test(what(X, b)); if (fc) fore[0]++;
      let w0 = 0, y0 = -1; for (const w of [-1, -2, -3]) { const [lx, lz] = at(w); y0 = foot(lx, lz, gy + v.y0 - YB); if (y0 >= 0) { w0 = w; break; } }
      if (y0 < 0) fails.push('step');
      else {
        // straight out of the door
        let y = y0, stop = '';
        for (let k = 1; k <= AHEAD; k++) {
          const [lx, lz] = at(w0 - k); if (lx < 0 || lz < 0 || lx + PW > S || lz + PW > S) break; if (onSt(lx, lz, K > 0)) break;   // (in a town a footpath does not end the look: the path of a house in the depth of a block starts at its door)
          const ny = foot(lx, lz, y);
          if (ny < 0) { const o = (lz * S + lx) * HY; let c = ''; for (let yy = y; yy < y + 9 && !c; yy++) for (let a = 0; a < PW && !c; a++) for (let e = 0; e < PW; e++) { const oo = ((lz + e) * S + lx + a) * HY; if (vox[oo + yy] === 1) { c = (L.pal[ids[oo + yy]] || []).join('/').replace(/#[0-9a-f]+/, ''); break; } }
            const hit = P.bld.find(q => q !== b && q.vols.some(u => !u.lo && u.x0 <= lx + ox + 1 && u.x1 >= lx + ox && u.z0 <= lz + oz + 1 && u.z1 >= lz + oz)); stop = (hit ? 'the wall of ' + what(X, hit) : c ? 'a block' : 'no ground') + ' ' + k + ' cells out'; break; }
          y = ny;
        }
        if (stop) fails.push('ahead: ' + stop);
        // the way to a street: a flood from the doorstep, as far as the limit
        let d0 = 1e9; for (let z = dz - FAR; z <= dz + FAR; z++) for (let x = dx - FAR; x <= dx + FAR; x++) if (STREET.has(mk(x, z))) { const l = Math.hypot(x - dx, z - dz); if (l < d0) d0 = l; }
        const LIM = Math.round(3 * d0 + 40), [sx, sz] = at(w0), seen = new Map([[(sz * S + sx) * HY + y0, 0]]); let Q = [[sx, sz, y0]], got = onSt(sx, sz) ? 0 : -1;
        for (let st = 1; st <= LIM && got < 0 && Q.length; st++) { const N = []; for (const [lx, lz, yy] of Q) { for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const qx = lx + ax, qz = lz + az, ny = foot(qx, qz, yy); if (ny < 0) continue; const key = (qz * S + qx) * HY + ny; if (seen.has(key)) continue; seen.set(key, st); if (onSt(qx, qz)) { got = st; break; } N.push([qx, qz, ny]); } if (got >= 0) break; } Q = N; }
        if (got < 0) fails.push(`way: no street within ${LIM} steps (the nearest is ${Math.round(d0)} cells off)`);
      }
      if (ds[d] > near + SLACK && fc) fore[1]++; else if (ds[d] > near + SLACK) fails.push(`front: the street is ${ds.map(q => q > FAR ? '-' : q).join(' / ')} cells ahead of sides 0..3`);
      for (const f of fails) if (f.startsWith('ahead')) { const o = b.arb ? 'an arbour of an allotment (its gate is before its door)' : what(X, b) === 'shop:wash' && f.includes('no ground') ? 'a car wash (a floor before its bay)' : what(X, b) === 'shop:warehouse' && f.includes('a block') ? 'a warehouse (its stacks and its lorry keep off its door)' : ''; if (o) own[o] = (own[o] || 0) + 1; }
      for (const f of fails) { const k = f.split(':')[0]; bad[k][K]++; const kk = KIND[K] + ' ' + what(X, b) + ' ' + f.replace(/ \d+ cells out| within.*|: the street.*/, ''); by[kk] = (by[kk] || 0) + 1; }
      if (fails.length && cmd === 'list') console.log(`  seed ${seed} ${site} ${KIND[K]} ${s.name}: ${what(X, b)} at ${v.x0},${v.z0}..${v.x1},${v.z1} door to side ${d} at ${dx},${dz}: ${fails.join('; ')}${b.src ? ' ' + b.src : ''}`);
      if (fails.length && pics < +(process.env.PIC || 0) && (!process.env.ONLY || fails.join().includes(process.env.ONLY)) && (process.env.K == null || +process.env.K === K) && (!process.env.WHAT || what(X, b).includes(process.env.WHAT))) { pics++;
        const yb = gy + v.y0 - YB, rows = []; for (let z = dz - 16; z <= dz + 16; z++) { let l = ''; for (let x = dx - 30; x <= dx + 30; x++) { const lx = x - ox, lz = z - oz; if (lx < 0 || lz < 0 || lx >= S || lz >= S) { l += '?'; continue; } const o = (lz * S + lx) * HY, mm = m[lz * S + lx]; let top = -1; for (let yy = yb + 11; yy >= yb - 4; yy--) if (vox[o + yy] === 1) { top = yy - yb; break; } const inb = x >= v.x0 && x <= v.x1 && z >= v.z0 && z <= v.z1; l += x === dx && z === dz ? 'D' : top >= 8 ? (inb ? '#' : '@') : top >= 1 ? String(Math.min(9, top)) : STREET.has(mm) ? '=' : inb ? '_' : mm === SM.PARK ? ',' : mm === 0 ? ' ' : '.'; } rows.push(l); }
        console.log(`seed ${seed} ${KIND[K]} ${s.name}: ${what(X, b)} door to side ${d} at ${dx},${dz}: ${fails.join('; ')} ${b.src || ''}\n` + rows.join('\n') + '\n   (D the door · # its walls · @ another wall of a storey · 1-7 a thing that high · = street · , park · . taken ground)'); }
    }
  }
}
if (HAND >= 0) { console.log('HAND ' + JSON.stringify({ towns, n, bad, by, own, fore })); process.exit(0); }
let fail = 0;
// the ground kept free of trees before a door (Settle.doorRect) lies on the side the door is on, before its middle
if (GW >= 147) for (let d = 0; d < 4; d++) {
  const v = { x0: 10, z0: 20, x1: 39, z1: 41, door: d, dw: 3 }, r = X.Settle.doorRect(v, { gw: GW }, 8), hz = !(d & 1), out = [r[3] === 19, r[0] === 40, r[1] === 42, r[2] === 9][d];
  const c = hz ? (r[0] + r[2]) / 2 - 24.5 : (r[1] + r[3]) / 2 - 30.5, deep = hz ? r[3] - r[1] + 1 : r[2] - r[0] + 1, wide = hz ? r[2] - r[0] + 1 : r[3] - r[1] + 1;
  if (!out || Math.abs(c) > .5 || deep !== 8 || wide < 7) { fail++; console.log(`✗ the way out of a door to side ${d} is kept free at ${r}`); }
}
for (const [k, c] of Object.entries(own)) if (GW >= 139) { fail++; console.log(`✗ ${c} doors of ${k} have something of their own lot across the way out`); }
const pc = (a, k) => (a / (n[k] || 1) * 100).toFixed(1) + ' %';
for (const c of ['step', 'ahead', 'way', 'front']) for (let k = 0; k < 3; k++) if (bad[c][k] > MAX[c][k] * n[k]) { fail++; console.log(`✗ ${KIND[k]}: ${bad[c][k]} of ${n[k]} doors fail "${c}" (${pc(bad[c][k], k)}, at most ${(MAX[c][k] * 100).toFixed(1)} %)`); }
if (fore[1] > fore[0] * FORE_MAX) { fail++; console.log(`✗ ${fore[1]} of ${fore[0]} places with a forecourt have the street nearer to another side (at most ${FORE_MAX * 100} %)`); }
if (process.env.BY || cmd === 'list') for (const [k, c] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(String(c).padStart(6), k);
console.log(`gw ${GW}: ${towns} settlements, doors ${n.map((c, k) => c + ' ' + KIND[k]).join(', ')}`);
for (const c of ['step', 'ahead', 'way', 'front']) console.log(`  ${c.padEnd(6)} ${bad[c].map((a, k) => `${KIND[k]} ${a} (${pc(a, k)})`).join(' · ')}`);
console.log(`  places with a forecourt: ${fore[1]} of ${fore[0]} with the street nearer to another side`);
if (n[0] + n[1] + n[2] < 2500 && !process.env.SEEDS) { fail++; console.log(`✗ only ${n[0] + n[1] + n[2]} doors looked at: the test has lost its towns`); }
console.log((fail ? 'FAILED' : 'ok') + ': a door opens onto its street', Math.round((performance.now() - t0) / 1000) + ' s');
process.exit(fail ? 1 : 0);
