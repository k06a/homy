// ---------- realistic surface recovery & save delta pruning ----------
// Nature recovers only what naturally regenerates over time:
//  - Grass regrowing over trodden or stripped ground
//  - Snow drifting and settling over tracks, footprints and ruts
// All intentional terrain changes (rock excavations, mines, quarries, craters in stone, terraforming)
// and all player-built structures (wood, bricks, stone, roads, fences, lots) are PERMANENT.
// Driven strictly by deterministic simulation time (never wall-clock Date/performance.now), and never
// runs synchronous Land.gen inside a frame: uncached baseline columns are requested asynchronously.
const RELAX = {
  cooldown: 20,    // simulation seconds after last edit before grass/snow begins to recover
  stepRate: 0.1,   // simulation seconds between recovery steps
  batch: 2,        // surface cells restored per step
  never: 32767,    // (Relax.ceil) nothing of the place is nature's to heal
};

const Relax = {
  t: 0,
  simT: 0,
  steps: 0,
  lastEdit: new Map(), // ckey(cx, cz) -> simulation seconds
  on: 1,

  reset() {
    this.t = 0;
    this.simT = 0;
    this.steps = 0;
    this.lastEdit.clear();
  },

  // Deterministic simulation clock in seconds (never performance.now / Date.now)
  clock() {
    if (typeof Sim !== 'undefined' && typeof Sim.t === 'number') return Sim.t;
    return this.simT;
  },

  touch(x, z) {
    if (!this.on) return;
    const cx = x >> 4, cz = z >> 4;
    this.lastEdit.set(ckey(cx, cz), this.clock());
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

    // Stone, rock, sand quarries, wood, brick, etc. NEVER naturally recover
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

  // The highest cell of the place (x, z) that is not nature's to heal: NEVER on the player's lot, a neighbour's lot and a way, the top of what
  // people built, -1 in the wild. It asks the generator (Terr.road, Terr.at), so it is asked last and once a place: see stepCol
  ceil(w, x, z) {
    if (typeof Law !== 'undefined' && Law.own && typeof Walk !== 'undefined' && Walk.w && Law.own(x, z)) return RELAX.never;
    if (w && w.T && x >= -4 && x < w.T.lx + 4 && z >= -4 && z < w.T.lz + 4) return RELAX.never;
    if (typeof Fix === 'undefined' || !w || !w.T) return -1;
    if (Fix.way && Fix.way(w.T, x, z) || Fix.lot && Fix.lot(w.T, x, z)) return RELAX.never;
    return Fix.roof && typeof Walk !== 'undefined' && Walk.w ? Fix.roof(x, z) : -1;
  },
  // Returns true if cell is safe to relax (in the wild, not player owned, not a road/built)
  isRelaxable(w, x, y, z) { return y > this.ceil(w, x, z); },

  // A column with nothing left to heal is at rest: it is not looked at again until something in it changes (Land counts the changes of a
  // column in sv, its edited chunks are the bits of mod). A quarry stays a quarry for ever, and so did the work of looking through it
  rests(c) { return c.rlM === c.mod && c.rlV === (c.sv | 0); },
  rest(c) { c.rlM = c.mod; c.rlV = c.sv | 0; c.rlC = null; },

  // O(1) memory-only recovery step on column `c` once `baseCol` is ready
  stepCol(w, c, baseCol) {
    let columnChanged = false;
    const k = ckey(c.cx, c.cz);
    const ox = c.cx << 4, oz = c.cz << 4, top = c.rlC || (c.rlC = new Int16Array(256).fill(-2));   // (ceil of its places, -2: not asked yet)

    for (let cy = 0; cy < LNCY; cy++) {
      if (!(c.mod >> cy & 1)) continue;

      if (w.asBase(c, cy)) {
        w.back(c, cy);
        columnChanged = true;
        continue;
      }

      const raw = w.brick ? null : w.raw(c);
      const curBr = w.brick ? w.brick(c, cy) : raw.ch[cy];
      const baseBr = w.brick ? w.brick(baseCol, cy) : baseCol.ch[cy];
      if (curBr === baseBr) continue;

      let restored = 0, dst = null;
      const oy = cy << 4;

      for (let i = 0; i < 4096 && restored < RELAX.batch; i++) {
        const curId = typeof curBr === 'number' ? curBr : curBr[i];
        const genId = typeof baseBr === 'number' ? baseBr : baseBr[i];
        if (curId === genId) continue;

        if (!this.isNaturallyRecoverable(w, curId, genId)) continue;   // (two reads: most of what is changed is stone and walls)
        const o2 = i & 255; let t = top[o2];
        if (t === -2) t = top[o2] = this.ceil(w, ox + (i & 15), oz + (o2 >> 4));
        if (oy + (i >> 8) <= t) continue;

        if (!dst) dst = w.arr ? w.arr(c, cy) : raw.ch[cy];
        dst[i] = genId;
        c.sv = (c.sv | 0) + 1;
        restored++;
        columnChanged = true;
        w.dirty.add(k * 32 + cy);
      }
      if (restored && w.ltCol) w.ltCol(c, cy);

      if (w.asBase(c, cy)) {
        w.back(c, cy);
        columnChanged = true;
      }
    }
    return columnChanged;
  },

  tick(dt, p, w) {
    if (!this.on || !w || !w.inf || !w.cols || !(dt > 0)) return;
    if (typeof Lock !== 'undefined' && Lock.live && Lock.n > 0) {
      const lt = Lock.n * Lock.DT;
      this.simT = lt > this.simT ? lt : this.simT + dt;
    } else {
      this.simT += dt;
    }
    const targetSteps = Math.floor((this.clock() + 1e-9) / RELAX.stepRate);
    if (targetSteps <= this.steps) return;
    if (targetSteps - this.steps > 64) this.steps = targetSteps - 64;

    while (this.steps < targetSteps) {
      this.steps++;
      const curTime = this.steps * RELAX.stepRate;
      for (const c of w.cols.values()) {
        if (!c.mod) { if (c._base) c._base = null; continue; }
        if (this.rests(c)) continue;
        const k = ckey(c.cx, c.cz);
        const last = this.lastEdit.get(k);
        if (last !== undefined && curTime + 1e-9 < last + RELAX.cooldown) continue;

        let baseCol = c._base || (w.peekBase ? w.peekBase(c.cx, c.cz) : null);
        if (!baseCol) {
          if (w.hasBase && w.hasBase(c)) {
            baseCol = c._base;
          } else if (w.askBase || typeof w.gen === 'function') {
            if (w.askBase) w.askBase(c.cx, c.cz);
            continue;
          } else if (w.base) {
            baseCol = w.base(c.cx, c.cz);
          }
          if (!baseCol) continue;
          c._base = baseCol;
        }

        if (this.stepCol(w, c, baseCol)) {
          if (typeof Save !== 'undefined' && Save.touch) Save.touch();
          break;
        }
        this.rest(c);
      }
    }
  }
};

if (typeof globalThis !== 'undefined') {
  globalThis.Relax = Relax;
  globalThis.RELAX = RELAX;
}
