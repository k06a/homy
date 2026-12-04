// ---------- realistic surface recovery & save delta pruning ----------
// Nature recovers only what naturally regenerates over time:
//  - Grass regrowing over trodden or stripped ground
//  - Snow drifting and settling over tracks, footprints and ruts
// All intentional terrain changes (rock excavations, mines, quarries, craters in stone, terraforming)
// and all player-built structures (wood, bricks, stone, roads, fences, lots) are PERMANENT.
// When surface tracks or worn grass naturally return to the generator baseline, matching chunks
// are released via Land.back(c, cy), pruning them from the save delta and keeping saves compact.
const RELAX = {
  cooldown: 20,    // seconds after last edit before grass/snow begins to recover
  stepRate: 0.1,   // seconds between recovery steps
  batch: 2,        // surface cells restored per step
};

const Relax = {
  t: 0,
  lastEdit: new Map(), // ckey(cx, cz) -> timestamp
  on: 1,

  reset() {
    this.t = 0;
    this.lastEdit.clear();
  },

  touch(x, z) {
    if (!this.on) return;
    const cx = x >> 4, cz = z >> 4;
    this.lastEdit.set(ckey(cx, cz), now());
    if (this.lastEdit.size > 2048) this.lastEdit.delete(this.lastEdit.keys().next().value);
  },

  // Only surface cover that naturally regenerates in the real world:
  // 1. Grass growing back over exposed dirt / trodden grass
  // 2. Snow settling and blowing back over trodden snow / snow tracks
  isNaturallyRecoverable(w, curId, genId) {
    if (!genId) return false;
    const genMat = w.pm[genId];
    const isGenGrass = genMat === MAT.grass || (w.B && genId === w.B.grass);
    const isGenSnow = (w.B && genId === w.B.snow);

    // Stone, rock, sand quarries, wood, brick, etc. NEVER naturally recover!
    if (!isGenGrass && !isGenSnow) return false;

    // For grass: curId can be bare dirt or air (flattened/cleared vegetation layer)
    if (isGenGrass) {
      const curMat = curId ? w.pm[curId] : 0;
      return !curId || curMat === MAT.dirt;
    }

    // For snow: curId can be air, exposed ground or ice under a track
    if (isGenSnow) {
      const curMat = curId ? w.pm[curId] : 0;
      return !curId || curMat === MAT.dirt || curMat === MAT.grass || curMat === MAT.stone || (w.B && curId === w.B.ice);
    }

    return false;
  },

  // returns true if cell is safe to relax (in the wild, not player owned, not a road/built)
  isRelaxable(w, x, y, z) {
    if (typeof Law !== 'undefined' && Law.own && Law.own(x, z)) return false;
    if (typeof Fix !== 'undefined') {
      if (Fix.way && Fix.way(w.T, x, z)) return false;
      if (Fix.lot && Fix.lot(w.T, x, z)) return false;
      const roof = Fix.roof ? Fix.roof(x, z) : -1;
      if (roof >= 0 && y <= roof) return false;
    }
    return true;
  },

  tick(dt, p, w) {
    if (!this.on || !w || !w.inf || !w.cols) return;
    this.t += dt;
    if (this.t < RELAX.stepRate) return;
    this.t = 0;

    const curTime = now();
    for (const c of w.cols.values()) {
      if (!c.mod) continue;
      const k = ckey(c.cx, c.cz);
      const last = this.lastEdit.get(k) || 0;
      if (curTime - last < RELAX.cooldown * 1000) continue;

      let columnChanged = false;
      const baseCol = w.base(c.cx, c.cz);

      for (let cy = 0; cy < LNCY; cy++) {
        if (!(c.mod >> cy & 1)) continue;

        if (w.asBase(c, cy)) {
          w.back(c, cy);
          columnChanged = true;
          continue;
        }

        const rawCh = w.raw(c).ch[cy];
        const baseCh = baseCol.ch[cy];
        if (typeof rawCh === 'number' || typeof baseCh === 'number') continue;

        let restored = 0;
        const ox = c.cx << 4, oz = c.cz << 4, oy = cy << 4;

        for (let i = 0; i < 4096 && restored < RELAX.batch; i++) {
          const curId = rawCh[i];
          const genId = baseCh[i];
          if (curId === genId) continue;

          const lx = i & 15, lz = (i >> 4) & 15, ly = (i >> 8) & 15;
          const wx = ox + lx, wy = oy + ly, wz = oz + lz;

          if (!this.isRelaxable(w, wx, wy, wz)) continue;
          if (!this.isNaturallyRecoverable(w, curId, genId)) continue;

          rawCh[i] = genId;
          c.sv = (c.sv | 0) + 1;
          restored++;
          columnChanged = true;

          const k32 = k * 32 + cy;
          w.dirty.add(k32);
        }

        if (w.asBase(c, cy)) {
          w.back(c, cy);
          columnChanged = true;
        }
      }

      if (columnChanged) {
        if (typeof Save !== 'undefined' && Save.touch) Save.touch();
        break;
      }
    }
  }
};

if (typeof globalThis !== 'undefined') {
  globalThis.Relax = Relax;
  globalThis.RELAX = RELAX;
}
