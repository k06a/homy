// The side of a body that leads: node tools/side.test.mjs
// Every person has a hand that leads and a foot that pushes, and one place says which (Side, src/game/63_side.js): the player by the
// hand of the settings and the stance, another player by the bits of their pose, a townsman by their looks, which follow from the seed.
// Checked here without a browser, on the game's own functions and a real model of a person:
//   · the sides are true: the right arm is the one on the model's −x (the model's +x is the left of whoever faces +z), and the arm a
//     right-hander does things with is that one: before this test every one-armed pose was played by the left arm and every board was
//     ridden goofy, while the code called it "right";
//   · every pose of one arm (a wave, a cup, a bag, a hammer, a bow, a racket, a fist, a tool) is played by the arm that leads and by the
//     other arm of a left-hander, as a mirror; the leash and the walking stick are in the other hand, the leading one stays free;
//   · the fist of the leading arm (Side.fist, where a tool is put for whoever sees the body from outside) is on that side, in front of
//     the body and at the height of the pose;
//   · the leash starts beside the hand that holds it (Leash.hand) for a right-hander, a left-hander and the player in the left-hand mode;
//   · the player: the left-hand mode makes the left hand lead and, until a stance is chosen, the left foot push; the stance of the
//     settings wins over the hand;
//   · townsfolk: about one in ten is left-handed (10.6 %, Papadatou-Pastou et al. 2020), about a third ride goofy, the two do not follow
//     each other (Mascarenhas 2023), and the same looks give the same side every time;
//   · on a board ridden sideways a regular rider stands with the left foot in front and the chest to the right of the way and pushes
//     with the right foot on that side; a goofy rider is the mirror; neither has the legs crossed; on a kick scooter (ridden facing
//     ahead) only the pushing foot and its side change;
//   · the two bits and the tool bit travel in the flags of a pose (a 32-bit float) without loss;
//   · no number of an arm pose is used twice in posed() (the racket swing was dead code behind the shaken fist, both numbered 16);
//   · nothing else in src/game names a right or a left limb of a body (the words are counted per file, a ratchet).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { game } from './gen/load.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = await game(), { Side, Kick, Life, Leash, Walk, Town, Grip, TOWN_VEH, Anim } = W;
let bad = 0, n = 0; const ok = (c, ...m) => { n++; if (!c) { bad++; console.log('✗', ...m); } return c; };
const COL = ['#e0b090', '#333333', '#aa3333', '#333355', '#222222', '#111111', '#aa3333', '#111111', '#aa3333'];
const person = (bits, yaw = .7) => { const o = Life.wear([4, 3, COL], 10, 20); o.sd = bits; o.yaw = yaw; o.y = 5; o.gait = 0; o.ph = 0; return o; };
// a world point in the frame of body c: [to its left, up from the feet, ahead]
const loc = (c, p) => { const dx = p[0] - c.x, dz = p[2] - c.z, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); return [dx * cs - dz * sn, p[1] - c.y, dx * sn + dz * cs]; };
const fist = (c, lead) => loc(c, Side.fist(c, lead, [0, 0, 0]));

// ---- 1. the sides are true ----
{ const c = person(0), A = Grip.arms(c.inst), m = c.it.model;
  ok(A.length === 2 && A.some(a => a[2] === 0 && a[0][0] < m.size[0] / 2) && A.some(a => a[2] === 1 && a[0][0] > m.size[0] / 2), 'a person has a right arm on the model\'s −x and a left arm on its +x');
  ok(Side.hand(c) === -1 && Side.off(c) === 1 && Side.foot(c) === -1, 'a right-handed regular rider: the hand and the foot on −x', Side.hand(c), Side.foot(c));
  const l = person(3); ok(Side.hand(l) === 1 && Side.off(l) === -1 && Side.foot(l) === 1, 'a left-handed goofy rider: the hand and the foot on +x');
  ok(Side.bits(null) === 0 && Side.bits({}) === 0, 'a body nobody knows anything about is right-handed and regular');
}

// ---- 2. the poses of one arm: the leading arm does it, a left-hander is the mirror ----
{ const UP = { 3: 'a wave', 15: 'a statue', 21: 'a shaken fist', 9: 'a hammer', 22: 'a tool', 13: 'a bow', 16: 'a racket', 2: 'a cup' };
  for (const bits of [0, 1]) for (const k in UP) {
    const c = person(bits); c.inst.arms = +k; c.inst.sw = .5; Anim.t = .9;   // (.9: the cup is on its way up)
    const a = fist(c, 1), b = fist(c, 0), sg = bits ? 1 : -1;
    ok(a[0] * sg > 0 && b[0] * sg < 0, UP[k], 'the leading fist of a', bits ? 'left' : 'right', '-hander is on the wrong side:', a[0].toFixed(2), b[0].toFixed(2));
    if (+k !== 13) ok(a[1] > b[1] + .2 || a[2] > b[2] + .2, UP[k], bits, 'the leading arm should be the one raised: lead', a.map(v => v.toFixed(2)), 'other', b.map(v => v.toFixed(2)));
    else ok(a[1] < b[1], 'a violin: the arm that leads bows, lower than the hand on the neck');
    // the mirror: the same pose of the other-handed body, seen in a mirror
    const o = person(bits ^ 1); o.inst.arms = +k; o.inst.sw = .5; const a2 = fist(o, 1), b2 = fist(o, 0);
    ok(Math.abs(a2[0] + a[0]) < 1e-4 && Math.abs(a2[1] - a[1]) < 1e-4 && Math.abs(a2[2] - a[2]) < 1e-4 && Math.abs(b2[0] + b[0]) < 1e-4 && Math.abs(b2[1] - b[1]) < 1e-4, UP[k], 'a left-hander is not the mirror of a right-hander');
  }
  // a bag hangs still in the leading hand while the other arm swings; a leash or a stick is held out by the other hand
  for (const bits of [0, 1]) {
    const c = person(bits); c.gait = 1; Anim.t = .31; c.inst.arms = 7; const a = fist(c, 1), b = fist(c, 0); Anim.t = .58; const a1 = fist(c, 1), b1 = fist(c, 0);
    ok(Math.abs(a[2] - a1[2]) < 1e-4 && Math.abs(b[2] - b1[2]) > .1, 'a bag: the leading arm hangs still, the other swings', a[2].toFixed(2), a1[2].toFixed(2), b[2].toFixed(2), b1[2].toFixed(2));
    c.gait = 0; c.inst.arms = 6; const l = fist(c, 1), f = fist(c, 0);
    ok(f[2] > l[2] + .3 && f[0] * (bits ? -1 : 1) > 0, 'a leash: held out by the hand that does not lead', f.map(v => v.toFixed(2)), l.map(v => v.toFixed(2)));
    const H = loc(c, Leash.hand(c, [0, 0, 0]));
    ok(H[0] * f[0] > 0 && Math.abs(H[0] - f[0]) < .6, 'the leash starts', H[0].toFixed(2), 'to the left, its fist is', f[0].toFixed(2));
    c.inst.arms = 22; c.inst.lsh = 1; const t = fist(c, 1), q = fist(c, 0); ok(t[2] > 1 && q[2] > .3 && t[0] * q[0] < 0, 'a tool and a leash: one in each hand');
  }
}

// ---- 3. the player: the hand of the settings, the stance ----
{ const me = person(0); me.me = true; const lh0 = Walk.lh, st0 = Walk.st;
  Walk.lh = 0; Walk.st = null; ok(Side.bits(me) === 0, 'the right-hand mode: the right hand, the right foot');
  Walk.lh = 1; ok(Side.bits(me) === 3, 'the left-hand mode: the left hand leads and the left foot pushes', Side.bits(me));
  me.inst.arms = 22; me.inst.sw = 0; const a = fist(me, 1); ok(a[0] > 0 && a[2] > 1, 'the left-hand mode: the tool hand of the body is the left one, held in front', a.map(v => v.toFixed(2)));
  const H = loc(me, Leash.hand({ x: me.x, y: me.y, z: me.z, yaw: me.yaw, me: true }, [0, 0, 0])); ok(H[0] < 0, 'the left-hand mode: the leash is in the right hand', H[0]);
  Walk.st = 0; ok(Side.bits(me) === 1, 'a stance chosen wins over the hand: left-handed, pushing with the right foot');
  Walk.lh = 0; Walk.st = 1; ok(Side.bits(me) === 2, 'right-handed and goofy');
  Walk.lh = 0; Walk.st = null; Walk.me = null;
  const net = person(0); net.sdn = 3; ok(Side.bits(net) === 3, 'another player: as their device says');
  Walk.lh = lh0; Walk.st = st0;
}

// ---- 4. townsfolk: from their looks ----
{ let lh = 0, go = 0, both = 0, N = 0; const C = ['#e0b090', '#c68642', '#8d5524', '#333333', '#aa3333', '#335577', '#2f6f4f', '#d8a020', '#f4f4f0', '#111111'];
  for (let k = 0; k < 8; k++) for (let s = 0; s < 40; s++) for (let j = 0; j < 60; j++) {
    const c = COL.map((_, i) => C[(k * 7 + s * 3 + j * (i + 1) + (j >> 3) * i) % C.length]), b = Side.seed([k, s, c]); N++; lh += b & 1; go += b >> 1; both += b === 3 ? 1 : 0;
    if (j === 0) ok(Side.seed([k, s, c.slice()]) === b, 'the same looks give the same side');
  }
  ok(lh / N > .085 && lh / N < .13, 'left-handers:', (lh / N * 100).toFixed(1), '% of', N, '(10.6 % of people)');
  ok(go / N > .29 && go / N < .39, 'goofy riders:', (go / N * 100).toFixed(1), '% (about a third)');
  ok(Math.abs(both / lh - go / N) < .07, 'the stance does not follow the hand: goofy among left-handers', (both / lh * 100).toFixed(1), '%, among all', (go / N * 100).toFixed(1), '%');
  const o = Life.wear([4, 3, COL], 0, 0), p = Life.wear([4, 3, COL], 0, 0); ok(Side.bits(o) === Side.bits(p) && Side.bits(o) === Side.seed([4, 3, COL]), 'a townsman takes the side of their looks');
}

// ---- 5. the stance on a board ----
{ const V = TOWN_VEH.skateboard, P = Kick.of({ id: 'skateboard' });
  for (const bits of [0, 2]) for (const yaw of [0, .7, 2.9]) {
    const reg = !(bits & 2), r = person(bits), u = { id: 'skateboard', veh: V, x: 100, y: 20, z: 50, yaw, kk: Kick.make() }, sn = Math.sin(yaw), cs = Math.cos(yaw);
    // the deck points as the model gives them: [0] in front, [1] behind
    const F = [[0, 0, 0], [0, 0, 0]], deck = () => { F[0][0] = u.x + sn; F[0][1] = u.y + 1.25; F[0][2] = u.z + cs; F[1][0] = u.x - sn; F[1][1] = u.y + 1.25; F[1][2] = u.z - cs; };
    const fc = Kick.face(u, r); ok(Math.abs(Math.abs(fc) - Math.PI / 2) < 1e-9 && (fc < 0) === reg, reg ? 'regular' : 'goofy', 'coasting, the chest is to the', reg ? 'right' : 'left', 'of the way:', fc);
    r.x = u.x; r.z = u.z; r.yaw = u.yaw + fc; deck(); Kick.feet(u, F, reg);
    const R = loc(r, F[0]), L = loc(r, F[1]), along = p => (p[0] - u.x) * sn + (p[2] - u.z) * cs;
    ok(L[0] > R[0] + 1, reg ? 'regular' : 'goofy', 'the legs are crossed: the left foot', L[0].toFixed(2), 'the right', R[0].toFixed(2));
    ok(reg ? along(F[1]) > along(F[0]) : along(F[0]) > along(F[1]), reg ? 'regular: the left foot is in front' : 'goofy: the right foot is in front');
    // a push: the back foot goes to the ground on the side the rider faces, the front foot stays on the deck
    const v = 9, dt = 1 / 120; let side = 0, low = 9, front = 0;
    for (let i = 0; i < 600 && u.kk.n < 1; i++) { Kick.step(u.kk, P, v, 1, dt); u.x += sn * v * dt; u.z += cs * v * dt; deck(); Kick.feet(u, F, reg);
      if (u.kk.st === 1) { const q = F[reg ? 0 : 1], s = F[reg ? 1 : 0]; side = (q[0] - u.x) * cs - (q[2] - u.z) * sn; low = Math.min(low, q[1] - u.y); front = Math.max(front, Math.abs(s[1] - u.y - 1.25)); } }
    ok(Math.abs(low) < 1e-9 && front < 1e-9, reg ? 'regular: the right' : 'goofy: the left', 'foot pushes on the ground, the other stays on the deck', low, front);
    ok(Math.abs(side - (reg ? -P.out : P.out)) < 1e-6, reg ? 'regular' : 'goofy', 'the pushing foot is', side.toFixed(2), 'to the left of the board');
    const fp = Kick.face(u, r); ok(Math.abs(fp) < .9 && (fp < 0) === reg, 'pushing, the rider is turned to face ahead, still on the side of the stance', fp);
  }
  // a kick scooter: ridden facing ahead, the feet side by side
  { const S = { id: 'kick_scooter', veh: TOWN_VEH.kick_scooter, x: 0, y: 0, z: 0, yaw: 0, kk: Kick.make() }, Ps = Kick.of(S);
    for (const reg of [true, false]) { S.kk = Kick.make(); const F = [[-.3, 1, 0], [.3, 1, 0]]; let x = 0, st = 0;
      for (let i = 0; i < 600 && S.kk.n < 1; i++) { Kick.step(S.kk, Ps, 8, 1, 1 / 120); F[0][0] = -.3; F[0][1] = 1; F[1][0] = .3; F[1][1] = 1; Kick.feet(S, F, reg); if (S.kk.st === 1) { x = F[reg ? 0 : 1][0]; st = F[reg ? 1 : 0][1]; } }
      ok(Math.abs(x - (reg ? -Ps.out : Ps.out)) < 1e-6 && st === 1, 'a kick scooter:', reg ? 'the right' : 'the left', 'foot pushes on its own side', x, st);
      ok(Kick.face(S, { sd: reg ? 0 : 2 }) === 0, 'and the rider faces ahead'); } }
}

// ---- 6. the flags of a pose carry the side ----
for (const b of [0, 1, 2, 3]) for (const tool of [0, 1]) { const f = Math.fround((5 | 3 << 3 | 64 | 127 << 9 | 3 << 16) + (b << 18) + (tool << 20)); ok((f >> 18 & 3) === b && (f >> 20 & 1) === tool && (f & 7) === 5 && (f >> 9 & 127) === 127, 'the side', b, 'does not survive a 32-bit float'); }

// ---- 7. the source: a pose number once; no other file names a side of a body ----
{ const dir = path.join(ROOT, 'src/game'), life = fs.readFileSync(path.join(dir, '76_life.js'), 'utf8'), a = life.indexOf('function posed('), body = life.slice(a, life.indexOf('\n}', a));
  const seen = new Set(); for (const m of body.matchAll(/case (\d+):/g)) { ok(!seen.has(m[1]), 'posed(): the arm pose ' + m[1] + ' is defined twice, the second is never reached'); seen.add(m[1]); }
  ok(seen.size >= 20 && !/\bright\b/.test(body), 'posed() speaks of the arm that leads, not of the right one');
  // files that may: the headset (real hands), the two grips of a wheel (which hand takes which point), this rule, voxel statues, the HUD
  const MAY = { '63_side.js': 9, '63_grip.js': 2, '76_vr.js': 4, '38_plaza.js': 1, '70_walk.js': 1, '79_fp.js': 0, '78_glide.js': 6, '79_leash.js': 0 };
  const re = /\b(right|left) (hand|arm|foot|leg|fist)\b(?! (side|column|lane))/gi;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) { const c = (fs.readFileSync(path.join(dir, f), 'utf8').match(re) || []).length; ok(c <= (MAY[f] || 0), f + ' names a right or a left limb ' + c + ' times (allowed ' + (MAY[f] || 0) + '): the side of a body comes from Side (63_side.js)'); }
}

console.log(bad ? `❌ side: ${bad} of ${n} checks failed` : `✅ side: ${n} checks`);
process.exit(bad ? 1 : 0);
