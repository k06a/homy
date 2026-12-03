// ---------- legs: knees, feet on the pedals, in the stirrups, on the pegs, and the seat of a rider by the gait ----------
// The leg of a person is two parts (build/items/96_town.mjs, pplDraw): the thigh swings about the hip and says where its knee is (kn),
// the shin with the shoe swings about the knee and says where its hip is (hy), so its matrix is the thigh's times its own bend.
// One rule poses every leg of every person (partState → Legs.part):
//   · where something they ride says where the feet go (a grip set with f points, 63_grip.js: the pedals on the crank of a bicycle, the
//     stirrups of a horse, a camel, a dragon, the pegs of a motorcycle, the floor board of a scooter), the foot goes there by analytic
//     two-bone IK: the leg plane is turned out about the hip towards the target (abduction, a turn about z, the way the arm aims in Grip.arm),
//     then in that plane the law of cosines gives the hip and the knee angles, the knee always bending forward (R. Juckett, "Analytic
//     Two-Bone IK in 2D"; D. Holden, "Simple Two Joint IK"). Out of reach the leg points at its target straight;
//   · otherwise the pose of inst.legs (walking with the knee folding in the swing, sitting with the shins down, a squat, the exercise bike)
//     gives the two angles directly.
// The pedals turn with the wheels through a gear (Legs.roll: the cadence follows the speed, ~70 rpm cruising, ~100 at the top of a bike,
// the 80–90 rpm of a real rider in between), and freewheel when the rider slows down: the cranks come level. A rider on an animal sits to
// its gait (Legs.seat): a walk is sat, a trot is risen once per stride (the rising trot), a canter or a gallop is ridden standing in the
// stirrups and leaning forward (the two-point seat); the feet stay in the stirrups and the knees take up the difference by the same IK.
// Costs: per leg part drawn a few trig calls and two 4×4 products; nothing is stored.
const LEG_FOOT = .5;       // the foot point: the middle of the sole, this high above the bottom of the leg (model voxels); a foot target (grip f) is the
                           // tread the sole stands on, so the foot point goes this much above it
const LEG_COAST = 1.5;     // slowing down faster than this (cells/s²) the rider stops pedalling and the cranks freewheel to level
const LEG_AB = 1.1;        // the furthest a leg turns out sideways (rad)
const _LH = M4.create(), _LK = M4.create(), _LQ = [0, 0, 0], _LO = [0, 0, 0];
const Legs = {
  // two-bone IK in the plane of the leg: the hip at 0, the target tz forward, ty up; L1 the thigh, L2 the shin. Returns into o [thigh, knee]
  // in the angles of the model's swing about x (a negative thigh angle swings forward, a positive knee folds the shin back)
  ik2(L1, L2, tz, ty, o) {
    const th0 = Math.atan2(-tz, -ty);
    if (!(L2 > 0)) { o[0] = th0; o[1] = 0; return o; }   // a leg of one part: it points at the target
    const d = clamp(Math.hypot(tz, ty), Math.abs(L1 - L2) + 1e-4, L1 + L2 - 1e-6);
    o[0] = th0 - Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    o[1] = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    return o;
  },
  // the same in 3D, the target (vx, vy, vz) from the hip: the leg plane turned out by b about z first. Returns into o [b, thigh, knee]
  reach(L1, L2, vx, vy, vz, o) {
    const b = clamp(Math.atan2(vx, -vy), -LEG_AB, LEG_AB), cb = Math.cos(b), sb = Math.sin(b);
    this.ik2(L1, L2, vz, -sb * vx + cb * vy, _LO); o[0] = b; o[1] = _LO[0]; o[2] = _LO[1]; return o;
  },
  // where the foot is for these angles, from the hip (the forward kinematics of reach; the tests check one against the other)
  fk(L1, L2, b, th, kn) {
    const z = -L1 * Math.sin(th) - L2 * Math.sin(th + kn), y = -L1 * Math.cos(th) - L2 * Math.cos(th + kn);
    return [-Math.sin(b) * y, Math.cos(b) * y, z];
  },
  // the pose of a leg with nothing to stand on, by inst.legs (the same numbers as the other players send, 81_net.js): into o [thigh, knee].
  // ang — the walking swing of the thigh (swingAng), L1/L2 — the leg
  mode(a, inst, ang, t, L1, L2, o) {
    const g = inst.gait || 0, ph = a.ph || 0, kid = inst.hip < 11;
    switch (inst.legs) {
      case 1: o[0] = -1.45; o[1] = kid ? .5 : 1.05; return o;                      // in a seat: the thighs forward, the shins down and forward
      case 6: o[0] = -1.5; o[1] = kid ? .85 : 1.5; return o;                       // on a chair or a bench: the shins straight down to the floor
      case 3: o[0] = -1.3 + ang * .4; o[1] = 2.6; return o;                         // a squat: the knees forward, the feet back under the hips
      case 4: o[0] = -1.45; o[1] = 1.35 + .3 * Math.sin(TAU * t * .45 + ph); return o;   // sitting on an edge: the shins hang and swing
      case 7: { const sw = inst.sw || 0; if (ph) { o[0] = ang * .3; o[1] = .15; return o; }   // a kick (79_sport.js, sw 1 at the strike): the kicking leg
        o[0] = .5 - 1.9 * sw; o[1] = 1.4 * (1 - sw) * (1 - sw); return o; }   // winds up behind with the knee folded and swings through straight
      case 2: {   // pedalling where there are no pedals to see (the exercise bike): the feet go round a crank in front of and below the hips
        const L = L1 + L2, c = TAU * t * 1.3 + ph, r = .17 * L;
        return this.ik2(L1, L2, .25 * L + r * Math.sin(c), -.78 * L + r * Math.cos(c), o);
      }
    }
    // walking and running: the thigh swings, the knee folds while the leg swings forward (the thigh angle falling) and is straight under the weight
    // (the swing is amp·gait·sin φ, so it swings forward while cos φ < 0; the knee bends most as the foot passes under the body)
    o[0] = ang; o[1] = Math.min(2, 1.6 * (a.amp || .5) * g * Math.max(0, -Math.cos(TAU * t / (a.period || 1) + ph))); return o;
  },
  // the matrix of a leg part of a person into _PM (like partState); ang — the swing it would have otherwise
  part(a, inst, ang, t) {
    const shin = a.hy != null, hy = shin ? a.hy : a.p[1], ky = shin ? a.p[1] : a.kn, L1 = ky != null ? hy - ky : hy - LEG_FOOT, L2 = ky != null ? ky - LEG_FOOT : 0;
    const o = this.mode(a, inst, ang, t, L1, L2, _LQ); let b = 0, th = o[0], kn = o[1];
    const F = inst.fw && inst.gf === Grip.fr ? inst.fw : null, k = F ? (inst.fk == null ? 1 : inst.fk) : 0;
    if (k > 0) {   // a foot target in the world (Grip.hold): into the person's own voxels (the matrix is a turn times a scale, see Grip.arm)
      const m = inst.it.model, G = F[a.p[0] > m.size[0] / 2 ? 1 : 0], M = inst.M, s2 = M[0] * M[0] + M[1] * M[1] + M[2] * M[2];
      const wx = G[0] - M[12], wy = G[1] - M[13], wz = G[2] - M[14];
      const vx = (M[0] * wx + M[1] * wy + M[2] * wz) / s2 - a.p[0], vy = (M[4] * wx + M[5] * wy + M[6] * wz) / s2 + LEG_FOOT - hy, vz = (M[8] * wx + M[9] * wy + M[10] * wz) / s2 - a.p[2];
      const r = this.reach(L1, L2, vx, vy, vz, _LQ); b = r[0] * k; th += (r[1] - th) * k; kn += (r[2] - kn) * k;
    }
    // Rz(b)·Rx(th) about the hip (as Grip.arm), then for the shin Rx(kn) about the knee
    const L = _LH, cb = Math.cos(b), sb = Math.sin(b), c1 = Math.cos(th), s1 = Math.sin(th), px = a.p[0], pz = a.p[2];
    L[0] = cb; L[1] = sb; L[2] = 0; L[3] = 0; L[4] = -sb * c1; L[5] = cb * c1; L[6] = s1; L[7] = 0; L[8] = sb * s1; L[9] = -cb * s1; L[10] = c1; L[11] = 0;
    L[12] = px - (L[0] * px + L[4] * hy + L[8] * pz); L[13] = hy - (L[1] * px + L[5] * hy + L[9] * pz); L[14] = pz - (L[6] * hy + L[10] * pz); L[15] = 1;
    if (!shin) { M4.mul(_PM, inst.M, L); return 1; }
    const K = _LK, ck = Math.cos(kn), sk = Math.sin(kn), ky2 = a.p[1]; K.fill(0); K[0] = K[15] = 1; K[5] = ck; K[6] = sk; K[9] = -sk; K[10] = ck;
    K[13] = ky2 - (ck * ky2 - sk * pz); K[14] = pz - (sk * ky2 + ck * pz);
    M4.mul(_PM, inst.M, L); M4.mul(_PM, _PM, K); return 1;
  },
  // the wheels of unit u rolled to the distance dist (cells) at speed v: u.roll for the wheels, and, for a vehicle with pedals (veh.gear:
  // turns of the cranks per turn of the wheels), u.crank for the cranks: on while the rider keeps the speed or speeds up, freewheeling
  // to level cranks while slowing down. Used by everything that moves a unit with wheels (Town.place, other players' vehicles, a bike prop)
  roll(u, dist, v, dt) {
    const V = u.veh, r = dist / (V.wr / 4), d = r - (u.roll || 0); u.roll = r; if (!V.gear) return;
    const acc = dt > 0 ? (v - (u.pv == null ? v : u.pv)) / dt : 0; u.pv = v;
    u.pk = (u.pk || 0) + ((v > .3 && acc > -LEG_COAST ? 1 : 0) - (u.pk || 0)) * Math.min(1, dt * 4);
    const p = u.crank || 0;
    if (u.pk > .5) u.crank = p + Math.max(0, d) * V.gear;
    else { const q = Math.round((p - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2; u.crank = p + clamp(q - p, -dt * 2.5, dt * 2.5); }
  },
  // how a rider sits on unit u going at speed v: { up — the hips above the saddle (voxels), lean — forward (rad) }, by the style of the
  // vehicle (veh.ride): 'gait' an animal (its stride clock u.sc, veh.per seconds per stride), 'bike', 'moto', 'fly', 'kick' (pushed with a foot)
  seat(u, v, t0, o) {
    o.up = 0; o.lean = 0; const V = u && u.veh, st = V && V.ride; if (!st) return o;
    const a = Math.abs(v || 0), sm = (e0, e1, x) => { x = clamp((x - e0) / (e1 - e0), 0, 1); return x * x * (3 - 2 * x); };
    if (st === 'gait') {
      const ph = TAU * ((u.sc != null ? u.sc : t0) + (u.ph || 0)) / (V.per || 1), tr = sm(7, 13, a), ga = sm(23, 30, a), rise = .5 - .5 * Math.cos(ph);
      o.up = (1 - ga) * tr * 2 * rise + ga * (2.2 + .4 * (.5 - .5 * Math.cos(2 * ph)));   // the rising trot; standing in the stirrups at a gallop
      o.lean = .05 + .03 * (1 - tr) * Math.sin(ph) + .14 * tr * (1 - ga) + .5 * ga;      // the hips follow the back at a walk; forward at a trot, more at a gallop
    } else if (st === 'bike') o.lean = .26 + .08 * sm(5, 25, a);
    else if (st === 'moto') o.lean = .2 + .1 * sm(10, 50, a);
    else if (st === 'fly') o.lean = .12 + .38 * sm(10, 40, a);
    else if (st === 'kick') { if (u.kk) Kick.sq(u.kk, Kick.of(u), V, o); else o.up = -1.5; }   // on a board: the knees a little bent, down on the standing knee for a push (78_glide.js)
    return o;
  },
};
