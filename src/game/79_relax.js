// ---------- procedural relaxation & natural terrain recovery ----------
// Anton's principle: nature recovers by itself; builders mend what people made.
// Where crashes, blasts or digging alter wild terrain (sand, dirt, stone, water) outside player lots
// and built structures, nature slowly settles and reclaims the land over time.
// As natural cells return to their generator baseline, matching chunks are released from the modified set
// via Land.back(c, cy), shrinking the save delta (Save.pack) and keeping the world footprint minimal.
// Player-built structures (wood, bricks, glass, roads, furniture) and player lots are NEVER touched.
const RELAX = {
  cooldown: 30,    // seconds after last edit before nature begins to relax a column
  stepRate: 0.1,   // seconds between relaxation steps
  batch: 2,        // natural cells restored per step
  maxDist: 320,    // cells from player: far columns are relaxed quietly without graphics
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

  // check if a block id is purely natural terrain that belongs to the wild
  isWildTerrain(w, id) {
    if (!id) return true; // air is neutral
    if (typeof Fix !== 'undefined' && Fix.wild) return Fix.wild(id);
    const m = w.pm[id];
    return m === MAT.grass || m === MAT.dirt || m === MAT.sand || m === MAT.stone || m === MAT.water;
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
    // find a modified column that has cooled down
    for (const c of w.cols.values()) {
      if (!c.mod) continue;
      const k = ckey(c.cx, c.cz);
      const last = this.lastEdit.get(k) || 0;
      if (curTime - last < RELAX.cooldown * 1000) continue;

      let columnChanged = false;
      const baseCol = w.base(c.cx, c.cz);

      for (let cy = 0; cy < LNCY; cy++) {
        if (!(c.mod >> cy & 1)) continue;

        // check if this chunk already matches the generator baseline
        if (w.asBase(c, cy)) {
          w.back(c, cy);
          columnChanged = true;
          continue;
        }

        // if the chunk has player-placed artificial blocks, we preserve them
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

          // do not touch player lots, roads, or non-wild structures
          if (!this.isRelaxable(w, wx, wy, wz)) continue;
          if (!this.isWildTerrain(w, curId) || !this.isWildTerrain(w, genId)) continue;

          // naturally restore this cell to generator baseline
          rawCh[i] = genId;
          c.sv = (c.sv | 0) + 1;
          restored++;
          columnChanged = true;

          // mark mesh dirty
          const k32 = k * 32 + cy;
          w.dirty.add(k32);
        }

        // if after restoring it now matches base, release the edit flag!
        if (w.asBase(c, cy)) {
          w.back(c, cy);
          columnChanged = true;
        }
      }

      if (columnChanged) {
        if (typeof Save !== 'undefined' && Save.touch) Save.touch();
        break; // process one column per step to avoid any frame spikes
      }
    }
  }
};

if (typeof globalThis !== 'undefined') { globalThis.Relax = Relax; globalThis.RELAX = RELAX; }
