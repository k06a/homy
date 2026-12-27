// ---------- a lane kept free: the traffic of a way somebody holds ----------
// Contract. Town.keep(c, l, s) says: car c follows line l (a Navi line) and is at s of it, and the lane it goes along is kept free for it
// for KEPT.far cells ahead. Town.keptAt(x, z, yaw) answers for any place and heading whether it is in that lane. Nothing is taken off the road and
// no car is moved: the lane is simply not fed, the way a ramp meter holds the cars back before a road, not on it (Papageorgiou et al., "ALINEA", 1991).
//   Whoever would come into the world there does not come: the door of all vehicles asks it (Spawn.way), whatever they are (cars, vans, buses, tractors),
//   the stream of a road asks before it makes a car (rdTraffic), the far look of the same stream does not show one there (RdFar.frame).
//   The other way of the road, the other lanes, the side roads are as busy as ever: only a place on the way itself, heading the way it goes, is kept.
// While a lane is held the roads carry KEPT.share of their usual stream (Town.rdOn): a rare car that comes the other way, not the morning peak.
// The hold lapses by itself KEPT.hold seconds after it was last said (nobody has to give it back) and is never made in a world shared with
// other players: there the traffic is one for everybody. Used by the cruise (79_cruise.js).
const KEPT = { far: 2400, back: 30, step: 8, cell: 16, wid: 8, turn: .6, every: 1, hold: 3, share: .4 };
Object.assign(Town, {
  kq: null,
  keep(c, l, s) {
    const t = Wx.clock(), K = this.kq; if (K && K.c === c && K.l === l && t >= K.t && t - K.t < KEPT.every && s >= K.s) return K;
    return this.kq = { c, l, s, t, M: this.keepMap(l, s) };
  },
  // the points of the lane by squares of KEPT.cell: ckey of a square: [x, z, sin yaw, cos yaw, …]
  keepMap(l, s) {
    const M = new Map(), e = Math.min(l.L, s + KEPT.far);
    for (let d = Math.max(0, s - KEPT.back); d <= e; d += KEPT.step) { const a = Navi.at(l, d), k = ckey(Math.floor(a.x / KEPT.cell), Math.floor(a.z / KEPT.cell)); let r = M.get(k); if (!r) M.set(k, r = []); r.push(a.x, a.z, Math.sin(a.yaw), Math.cos(a.yaw)); }
    return M;
  },
  // does somebody hold a lane now
  kept() { const K = this.kq, t = K ? Wx.clock() : 0; return !!K && t >= K.t && t - K.t <= KEPT.hold && !Lock.net(); },
  keptAt(x, z, yaw) {
    if (!this.kept()) return false; const K = this.kq;
    const i = Math.floor(x / KEPT.cell), j = Math.floor(z / KEPT.cell), sy = Math.sin(yaw), cy = Math.cos(yaw);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const r = K.M.get(ckey(i + a, j + b)); if (!r) continue;
      for (let q = 0; q < r.length; q += 4) {
        const u = r[q + 2], v = r[q + 3]; if (u * sy + v * cy < KEPT.turn) continue;
        const dx = x - r[q], dz = z - r[q + 1]; if (Math.abs(dx * u + dz * v) <= KEPT.step && Math.abs(dx * v - dz * u) < KEPT.wid) return true;
      }
    }
    return false;
  },
});
