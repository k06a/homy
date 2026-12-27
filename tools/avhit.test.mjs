// A pair is culled before it is measured (docs/ARCHITECTURE.md, same name): node tools/avhit.test.mjs
// A driver that is out of its lane asks of every vehicle of the street how far its body rolls along its line before the two touch
// (Town.avHit, src/game/74_town_round.js), and the answer comes from the exact check of two bodies (Drive.rects, src/game/78_drive.js).
// The cull in front of that check may only ever save work. This test holds, for bodies of every kind (a cyclist, a car, a bus, a horse
// in front of a cart, a truck with a trailer) on straight and bent lines:
//  1. same    the answer is the one of the check with no cull (the law as it was written first, kept below as the reference), for
//             every pair, and Drive.rects answers as the reference does;
//  2. once    the line of a driver is walked once for one look, however many vehicles it asks about, and again after the driver says
//             that its line is a new one (Town.avS.c = null);
//  3. far     a vehicle away from the line costs no exact check at all;
//  4. nothing the two functions make nothing: no array, no object and no closure in their text.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const bad = [], ok = (c, s) => { if (!c) bad.push(s); };
const cut = (t, a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found in the source: ' + a); return t.slice(i, j); };
const drive = src('78_drive.js'), rectsT = cut(drive, '  rects(u, ux, uz, yaw, o) {', '  buried(c, x, z, yaw, soft, leave) {');
const round = src('74_town_round.js'), hitT = cut(round, 'Town.avS = {', '// the line a car that is out of its lane still takes');
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + 'const Town = {}, Drive = {\n' + rectsT + '};\n' + hitT + '\nglobalThis.X = { Town, Drive };', ctx);
const { Town, Drive } = ctx.X;

// the reference: the law with no cull
const REF = {
  inside(u, ux, uz, yaw, x, z, pad) { const s = Math.sin(yaw), c = Math.cos(yaw), dx = x - ux, dz = z - uz; return Math.abs(dx * s + dz * c) < u.len / 2 + pad && Math.abs(dx * c - dz * s) < u.wid / 2 + pad; },
  rects(u, ux, uz, yaw, o) {
    const s = Math.sin(yaw), c = Math.cos(yaw), hl = u.len / 2, hw = u.wid / 2, na = Math.max(1, Math.ceil(hl / 1.5));
    for (let i = -na; i <= na; i++) for (const j of [-1, 1]) { const a = hl * i / na, b = hw * j; if (this.inside(o, o.x, o.z, o.yaw, ux + s * a + c * b, uz + c * a - s * b, 0)) return true; }
    const os = Math.sin(o.yaw), oc = Math.cos(o.yaw), nb = Math.max(1, Math.ceil(o.len / 3));
    for (let i = -nb; i <= nb; i++) for (const j of [-1, 1]) { const a = o.len / 2 * i / nb, b = o.wid / 2 * j; if (this.inside(u, ux, uz, yaw, o.x + os * a + oc * b, o.z + oc * a - os * b, 0)) return true; }
    return false;
  },
  hit(c, W, s, k) {
    const hd = c.head || 0, tl = c.tail || 0, me = { len: c.len + hd + tl, wid: c.wid + 1 }, mo = (hd - tl) / 2;
    for (let d = 0; d < 70; d += 2) { const q = W.at(s + d + mo); if (Math.abs(q[0] - k.x) < 80 && Math.abs(q[1] - k.z) < 80 && k.units.some(u => REF.rects(me, q[0], q[1], q[2], u))) return d; }
    return null;
  },
};

let seed = 20261203; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, rr = (a, b) => a + (b - a) * rnd();
const KINDS = [[9, 3], [22, 9], [56, 13], [30, 10, 14, 0], [40, 12, 0, 36]];   // len, wid, head (a horse in front), tail (a trailer behind)
const body = (x, z) => { const K = KINDS[Math.floor(rnd() * KINDS.length)], yaw = rr(-Math.PI, Math.PI), c = { x, z, yaw, len: K[0], wid: K[1], head: K[2] || 0, tail: K[3] || 0 };
  c.units = [{ x, z, yaw, len: c.len, wid: c.wid }];
  if (c.tail) { const y2 = yaw + rr(-.5, .5), d = c.len / 2 + c.tail / 2; c.units.push({ x: x - Math.sin(yaw) * d, z: z - Math.cos(yaw) * d, yaw: y2, len: c.tail - 2, wid: c.wid }); }
  if (c.head) { const d = c.len / 2 + c.head / 2; c.units.push({ x: x + Math.sin(yaw) * d, z: z + Math.cos(yaw) * d, yaw, len: c.head - 2, wid: 4 }); }
  return c; };
// lines: the ray of a lane (either way), a lane moved sideways by an S-curve, a bend
let walks = 0;
const line = () => { const k = Math.floor(rnd() * 3), dir = rnd() < .5 ? 1 : -1, z0 = rr(-20, 20), o = rr(-14, 14), L = rr(20, 60), s1 = rr(-40, 40), R = rr(40, 200);
  const at = k === 0 ? s => [s * dir, z0, dir * Math.PI / 2]
    : k === 1 ? s => { const t = Math.min(1, Math.max(0, (s - s1) / L)), e = o * t * t * (3 - 2 * t), sl = o * 6 * t * (1 - t) / L; return [s * dir, z0 + e, dir * Math.PI / 2 - Math.atan(sl)]; }
    : s => { const a = s / R; return [Math.sin(a) * R, z0 + (1 - Math.cos(a)) * R, Math.PI / 2 - a]; };
  return { L: 1e9, at(s) { walks++; return at(s); } }; };

// ---- 1. the same answers ----
let pairs = 0, hits = 0, exact = 0, exact0 = 0, diff = 0, rdiff = 0;
const rects = Drive.rects; Drive.rects = function (u, ux, uz, yaw, o) { exact++; return rects.call(this, u, ux, uz, yaw, o); };
for (let n = 0; n < 4000; n++) {
  const c = body(0, 0), W = line(), s = rr(-60, 60), q = W.at(s), spread = n % 4 ? 90 : 300; Town.avS.c = null;
  for (let i = 0; i < 12; i++) {
    const k = body(q[0] + rr(-spread, spread), q[1] + rr(-spread / 3, spread / 3)), a = Town.avHit(c, W, s, k), b = REF.hit(c, W, s, k); pairs++; if (b != null) hits++;
    if (a !== b && diff++ < 3) bad.push(`same: the cull changed an answer (${a} for ${b}) of a body ${c.len}×${c.wid} against one ${k.len}×${k.wid} at ${k.x.toFixed(1)}, ${k.z.toFixed(1)}`);
    for (const u of k.units) { exact0 += 35; const x = q[0] + rr(-30, 30), z = q[1] + rr(-30, 30), y = rr(-3, 3); if (rects.call(Drive, c, x, z, y, u) !== REF.rects(c, x, z, y, u)) rdiff++; }
  }
}
ok(!rdiff, `same: Drive.rects answers otherwise than the reference for ${rdiff} pairs`);
ok(hits > pairs * .05 && hits < pairs * .6, `same: the scenes do not try the law (${hits} of ${pairs} pairs touch)`);

// ---- 2. the line is walked once for one look ----
{ const c = body(0, 0), W = line(), ks = []; for (let i = 0; i < 40; i++) ks.push(body(rr(-100, 100), rr(-40, 40)));
  Town.avS.c = null; walks = 0; for (const k of ks) Town.avHit(c, W, 5, k);
  ok(walks === 35, `once: the line of one look was walked ${walks / 35} times for 40 vehicles`);
  for (const k of ks) Town.avHit(c, W, 7, k); ok(walks === 70, 'once: from another place along the line the kept line was used');
  Town.avS.c = null; Town.avHit(c, W, 7, ks[0]); ok(walks === 105, 'once: a driver that says its line is new got the kept one'); }

// ---- 3. a vehicle away from the line costs nothing ----
{ const c = { x: 0, z: 0, yaw: Math.PI / 2, len: 22, wid: 9 }, W = { L: 1e9, at: s => [s, 0, Math.PI / 2] }; Town.avS.c = null; Town.avHit(c, W, 0, body(30, 0)); exact = 0; walks = 0; let far = 0;
  for (let i = 0; i < 400; i++) { const k = body(rr(-40, 110), (i % 2 ? 1 : -1) * rr(75, 79)); if (Town.avHit(c, W, 0, k) != null) far++; }   // (inside the old box of 80 cells, where every one was measured 35 times)
  ok(!far && exact === 0, `far: ${exact} exact checks for 400 vehicles that stand 75 to 79 cells beside the line of a car`); }
ok(exact0 > 0 && pairs > 0, 'no pairs');

// ---- 4. nothing is made ----
for (const [n, t] of [['Drive.rects', rectsT.slice(0, rectsT.lastIndexOf('  },'))], ['Town.avHit', hitT.slice(hitT.indexOf('Town.avHit ='))]]) {
  const code = t.replace(/\/\/.*$/gm, '');
  ok(!/=>|\bfunction\b[^(]*\([^)]*\)\s*{[^]*\bfunction\b|\[[^\]]*,[^\]]*\]|\bnew\b|[=(,]\s*{|\.(some|map|filter|forEach|slice|concat)\(/.test(code.replace(/^Town\.avHit = function/, '')), `nothing: ${n} makes an array, an object or a closure`);
}

console.log(`avhit: ${pairs} pairs, ${hits} touch, same answers ${pairs - diff}; exact checks along the lines ${exact}`);
if (bad.length) { console.log('✗ ' + bad.join('\n✗ ')); process.exit(1); }
console.log('✓ avhit');
