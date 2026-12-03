// ---------- the leading side of a body ----------
// Every person has a hand that leads and a foot that pushes, and everything that is done with one limb goes to that side by the two
// numbers of this file; nothing else in the code says "right" or "left" about a body:
//   · the hand that leads holds what is used (a tool, a phone, a bag, a racket, a bow, a hammer) and does what one arm does (a wave, a cup
//     to the mouth, a shaken fist); the other hand holds what must leave the leading one free (a leash, a walking stick, the neck of a
//     violin). The poses of the arms take their side here (posed(), 76_life.js: inst.sdh), the things beside a hand theirs (Side.hand,
//     Side.off: the sign of the model's x there; the model's +x is the left side of whoever faces +z);
//   · the foot that pushes a board, a longboard, a kick scooter is the back one of the stance: the right foot of a regular rider (the left
//     foot in front, the body turned to the right of the way), the left foot of a goofy one (Kick, 78_glide.js: inst.sdf).
// Where the two numbers come from, for every body by the same call (Side.bits):
//   · the player: the hand of the settings (Walk.lh, the one that also lays the screen out) and the stance (Walk.st; not chosen, it
//     follows the hand);
//   · another player: the same two bits, which travel with their pose (81_net.js);
//   · a townsman, a neighbour, a busker, a builder: from their looks (o.lk), which follow from the seed of the world, so the same person
//     is left-handed on every screen and every day. One in ten leads with the left hand (10.6 %: Papadatou-Pastou et al., Psychological
//     Bulletin 2020, a meta-analysis of 2.4 million people); the stance does not follow the hand (Mascarenhas 2023, arXiv 2310.11460:
//     165 skateboarders, no relation, p = .77), and about a third ride goofy (shares between a quarter and a half are reported).
const SIDE_LH = .106, SIDE_GOOFY = .34;
const Side = {
  // bits: 1 — the left hand leads, 2 — the left foot pushes (goofy)
  mine() { const lh = Walk.lh ? 1 : 0, st = Walk.st; return lh | ((st == null ? lh : st ? 1 : 0) << 1); },
  seed(lk) {
    let h = 2166136261; const s = lk[0] + '/' + lk[1] + '/' + (lk[2] ? lk[2].join('') : '');
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
    h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ h >>> 12, 0x297a2d39) >>> 0; h = (h ^ h >>> 15) >>> 0;
    return ((h & 0xffff) / 65536 < SIDE_LH ? 1 : 0) | ((h >>> 16) / 65536 < SIDE_GOOFY ? 2 : 0);
  },
  bits(c) {
    if (!c) return 0; if (c.me) return this.mine(); if (c.sdn != null) return c.sdn;   // sdn: as another player's device says
    if (c.sd == null) c.sd = c.lk ? this.seed(c.lk) : 0;
    return c.sd;
  },
  hand(c) { return this.bits(c) & 1 ? 1 : -1; },   // the side of the hand that leads, as the sign of the model's x (+x is the left)
  off(c) { return this.bits(c) & 1 ? -1 : 1; },    // … of the other hand
  foot(c) { return this.bits(c) & 2 ? 1 : -1; },   // … of the foot that pushes
  // where the fist of the arm that leads (lead) or of the other one is now, in the world, as the arm is posed (the same matrices the
  // body is drawn with): what is held is put there
  fist(c, lead, out) {
    const i = c.inst, want = (this.bits(c) & 1) ^ (lead ? 0 : 1);
    for (const [P, L, sd, a] of Grip.arms(i)) if (sd === want) {
      Town.mat(c); i.gait = c.gait || 0; const t = Anim.t; Anim.t = t + (c.ph || 0); partState(a, i); Anim.t = t;
      const M = _PM, y = P[1] - L; out[0] = M[0] * P[0] + M[4] * y + M[8] * P[2] + M[12]; out[1] = M[1] * P[0] + M[5] * y + M[9] * P[2] + M[13]; out[2] = M[2] * P[0] + M[6] * y + M[10] * P[2] + M[14];
      return out;
    }
    return null;
  },
  // onto the instance, where the poses read it (posed(), Legs, Kick): every body passes here before it is drawn (Town.mat, Grip.hold)
  put(c) { const b = this.bits(c), i = c.inst; i.sdh = b & 1; i.sdf = b >> 1 & 1; return b; },
};
