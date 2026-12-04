// ---------- endless landscape: a determinif (b !== 1 && b !== 7) for (const g of this.giants(x, z, x, z, [])) { const d = Math.hypot(g.x - x, g.z - z); if (d < g.r + 5) cap = 0; else if (st) { if (d < g.r + 5 + WOOD.D) cap = 0; } else if (d < g.H * .36) cap = Math.min(cap, g.H * .3); }
          H = Math.round(Math.min(cap, st ? S.H[1] * (.88 + .46 * a) : S.H[0] + (S.H[1] - S.H[0]) * Math.pow(a, 1.25)));
          if (st && H < S.H[1] * .8) { st = 0; H = Math.min(H, S.H[1]); }
          // under the surfaces of a runway a tree stays as low as they allow (38_air.js AIR_OL)
          if (H >= 6) { air = Air.ceil(this, x, z, 0); if (air < LSY) { H = Math.min(H, Math.floor(air - y)); if (H >= 6) H = Math.min(H, Math.floor(Air.ceil(this, x, z, Math.ceil(Sp.reach(sp, H, st ? Sp.he(sp, H, seed) : 0))) - y)); } }
          if (H < 6) sp = null; else R = Math.ceil(Sp.reach(sp, H, st ? Sp.he(sp, H, seed) : 0));
        }
        if (sp || !BS || palm || sand || (b === 3 && k < 1)) t = { x, z, y, H: sp ? H : 12 + Math.floor(U(114) * 26), k: !sp && b === 3 ? 0 : k, seed, b, palm, sp, th, R };
        if (t && st && sp) t.st = 1;
<<<<<<< HEAD
          if (b !== 1 && b !== 7) for (const g of this.giants(x, z, x, z, [])) { const d = Math.hypot(g.x - x, g.z - z); if (d < g.r + 5) cap = 0; else if (st) { if (d < g.r + 5 + WOOD.D) cap = 0; } else if (d < g.H * .36) cap = Math.min(cap, g.H * .3); }   // (a tree of a stand keeps a walker's way off a giant and grows on beside it)
          H = Math.round(Math.min(cap, st ? S.H[1] * (.88 + .46 * a) : S.H[0] + (S.H[1] - S.H[0]) * Math.pow(a, 1.25)));
          if (st && H < S.H[1] * .8) { st = 0; H = Math.min(H, S.H[1]); }   // (kept low by the lot or a giant: the tree of the open land)
          if (H < 6) sp = null; else R = Math.ceil(Sp.reach(sp, H, st ? Sp.he(sp, H, seed) : 0));
        }
        if (sp || !BS || palm || sand || (b === 3 && k < 1)) t = { x, z, y, H: sp ? H : 12 + Math.floor(U(114) * 26), k: !sp && b === 3 ? 0 : k, seed, b, palm, sp, th, R };
        if (t && st && sp) t.st = 1;
=======
          if (b !== 1 && b !== 7) for (const g of this.giants(x, z, x, z, [])) { const d = Math.hypot(g.x - x, g.z - z); if (d < g.r + 5) cap = 0; else if (d < g.H * .36) cap = Math.min(cap, g.H * .3); }
          H = Math.round(Math.min(cap, S.H[0] + (S.H[1] - S.H[0]) * Math.pow(a, 1.25)));
          // under the surfaces of a runway a tree stays as low as they allow, its crown too (38_air.js AIR_OL): a wood there is a low one
          if (H >= 6) { air = Air.ceil(this, x, z, 0); if (air < LSY) { H = Math.min(H, Math.floor(air - y)); if (H >= 6) H = Math.min(H, Math.floor(Air.ceil(this, x, z, Math.ceil(Sp.reach(sp, H))) - y)); } }
          if (H < 6) sp = null; else R = Math.ceil(Sp.reach(sp, H));
        }
        if (sp || !BS || palm || sand || (b === 3 && k < 1)) t = { x, z, y, H: sp ? H : 12 + Math.floor(U(114) * 26), k: !sp && b === 3 ? 0 : k, seed, b, palm, sp, th, R };
        if (t && !sp && y + Math.max(t.H, 14 + (t.H >> 1)) + 3 > Air.ceil(this, x, z, 9)) t = null;   // a palm, a cactus, a mushroom, a tree without a species has one height: where it does not fit under a runway's surfaces there is none
>>>>>>> origin/claude/project-thread-dnf1qk
        if (t && sp && this.gw >= FARM_HL_GW && R > 5 && this.onField(x, z, R)) t = null;   // (nor a crown over a field: the header of a combine turning on the headland would run into it)
        if (t && this.gw >= MILL_GW && this.millYard(t)) t = null;   // nor in the yard of a windmill, nor a top in the sweep of a turbine (35_mill.js)
      }
    }
    this.q = q0; WL = w0; if (this.smc.size > 30000) this.smc.clear(); this.smc.set(key, t); return t;
  }
  // The undergrowth: a 10×10 grid, at most one thing per cell (memoised). In a wood: ferns, bushes,
  // young trees of the stand, stumps and fallen trunks, all of it denser in a thicket; in open land a few bushes and tussocks.
  unders(x0, z0, x1, z1, out) {
    for (let gz = Math.floor((z0 - 24) / 10); gz <= Math.floor((z1 + 24) / 10); gz++) for (let gx = Math.floor((x0 - 24) / 10); gx <= Math.floor((x1 + 24) / 10); gx++) {
      const p = this.under(gx, gz); if (p && p.x + p.R >= x0 && p.x - p.R <= x1 && p.z + p.R >= z0 && p.z - p.R <= z1) out.push(p);
    }
    return out;
  }
  under(gx, gz) {
    const key = (gx + 32768) * 65536 + (gz + 32768); let p = this.uc.get(key); if (p !== undefined) return p;
    const s = this.s, U = k => hash2(gx, gz, s + 500 + k), r = U(0); p = null;
    const x = Math.floor((gx + .1 + U(1) * .8) * 10), z = Math.floor((gz + .1 + U(2) * .8) * 10);
    if (r < .66 && !(x > -8 && z > ROAD.side0 - 8 && x < this.lx + 8 && z < this.lz + 8)) {
      const q0 = this.q, w0 = WL; this.q = 0;
      const pn = this.gw >= PEN_GW && this.penNear(x, z, 6) || this.gw >= MILL_GW && this.millNear(x, z, 3);   // the inside of a pen and the pasture of a fold stay clear (79_pen.js)
      const h = this.at(x, z), b = this.b, f = this.f, m = this.m, BS = SP_BIOME[b];
      if (BS && !(pn || this.flat > 0 || h < WL + 2 || m > .5 || this.pool || this.rk || this.sand || this.lf > 1 || this.deck(x, z, 5) || this.crop(x, z, b, m, f) || !this.clear(x, z, 3) || this.gw >= FARM_HL_GW && this.onField(x, z, 4) || this.gw >= TRUNK_GW && this.cavOpen(x, z, h, 1))) {
        const wood = b === 6 ? 0 : b ? TREE_DENS[b] * (.45 + 1.5 * vnoise(x / 90, z / 90, s + 134))  > .2 ? 1 : .4 : sstep(.3, .5, f); let th = (b === 6 ? 0 : b ? 1 : wood) * sstep(.6, .72, vnoise(x / 230, z / 230, s + 131));
        // (worlds since WOOD_GW, Wood) zone: 0 open land — a bush or a tussock here and there, 1 a gap or the edge of a wood — fallen trunks,
        // young trees, ferns and bushes, thick; 2 under the closed roof — ferns and a stump now and then: the floor stays clear to walk
        let zone = -1;
        if (this.gw >= WOOD_GW && (b === 0 || WOOD_LO[b])) { const c = Wood.stand(this, x, z, b, f, m), w = Wood.w; zone = w <= 0 ? 0 : c > .5 ? 2 : 1; th = w * sstep(.6, .72, vnoise(x / 230, z / 230, s + 131)); }
        if (r < (zone < 0 ? wood > .3 ? .2 * wood + th * .46 : .045 : zone === 2 ? .1 + th * .08 : zone ? .42 : .045)) {
          const v = U(3), y = Math.floor(h), seed = (gx * 2654435761) ^ (gz * 40503) ^ s, o = { x, z, y, b, th, seed, v: U(4), a: U(5) * TAU, R: 6, kind: 'bush' };
          if (zone < 0 ? wood <= .3 : !zone) { if (v > .7 && b !== 1) { o.kind = 'tuss'; o.R = 4; } }
          else if (zone === 2) { if (v < .05) { o.kind = 'stump'; o.R = 4; } else { o.kind = 'fern'; o.R = 8; } }
          else if (v < .07 + th * .07) {
            o.kind = 'log'; o.len = 5 + U(6) * 8 + th * 5; o.rad = 1 + U(7) * (1 + th); o.R = Math.ceil(o.len + o.rad * 3 + 3);
            o.y0 = Math.floor(this.at(x - Math.cos(o.a) * o.len, z - Math.sin(o.a) * o.len)); o.y1 = Math.floor(this.at(x + Math.cos(o.a) * o.len, z + Math.sin(o.a) * o.len));
            if (Math.abs(o.y0 - o.y1) > o.len || Math.min(o.y0, o.y1) < WL + 1) o.kind = 'fern';   // too steep for a trunk to lie, or it would lie in the water
            else if (!this.clear(x - Math.cos(o.a) * o.len, z - Math.sin(o.a) * o.len, o.rad + 2) || !this.clear(x + Math.cos(o.a) * o.len, z + Math.sin(o.a) * o.len, o.rad + 2) || !this.clear(x, z, o.rad + 2)) o.kind = 'fern';   // nor across a road or a path
          }
          else if (v < .12 + th * .08) { o.kind = 'stump'; o.R = 4; }
          else if (v < .26 + th * .1) { const L = BS.t, n = L.length; o.kind = 'sap'; o.sp = L[Math.floor(vnoise(x / 190, z / 190, s + 132) * 4.3 * n) % n]; o.H = Math.round(Math.max(6, Math.min(18, SP[o.sp].H[0] * (.35 + U(6) * .5)))); o.R = Math.ceil(Sp.reach(o.sp, o.H)); o.lot = 1; }
          else if (v < .66) { o.kind = 'fern'; o.R = 8; }
          p = this.gw >= PEN_WAY_GW && o.R > 6 && this.penNear(x, z, o.R) ? null : o;   // nothing reaches the fence of a pen or the drove way of a fold: a trunk lay across it (79_pen.js)
        }
      }
      this.q = q0; WL = w0;
    }
    if (this.uc.size > 60000) this.uc.clear(); this.uc.set(key, p); return p;
  }
  // Crops: farmland comes in districts on open level land of the mild biomes, cut into plots laid like
  // bricks with a balk between them. 0 — no field, 1 wheat, 2 green rye, 3 sunflowers, 4 lavender, 5 a ploughed field, 6 a hay meadow
  crop(x, z, b, m, f) {
    if ((b !== 0 && b !== 4 && b !== 5) || f > .2 || m > .08) return 0;
    const s = this.s; if (vnoise(x / 420, z / 420, s + 140) < .56) return 0;
    const gz = Math.floor(z / 112), xo = x + (gz & 1) * 32, gx = Math.floor(xo / 64); if (xo - gx * 64 < 2 || z - gz * 112 < 2) return 0;
    if (this.gw >= FARM_HL_GW && !this.tillable(gx, gz)) return 0;
    return 1 + Math.floor(hash2(gx, gz, s + 141) * 6);
  }
  // can plot (gx, gz) of the fields be worked (since FARM_HL_GW): its machines are vehicles with the physics of all of them, so no part of a
  // field slopes more than 3 in 10 (the land on a 6-cell grid from edge to edge: a tenth of the plots of a hilly land is steeper) and none of it is under water; such a plot stays a meadow. Once per plot; the sample this land was
  // asked for before is left as it was
  tillable(gx, gz) {
    const M = this._till || (this._till = new Map()), key = gx * 100003 + gz; let v = M.get(key); if (v !== undefined) return v;
    const sv = [this.crk, this.ed, this.f, this.lf, this.lq, this.m, this.sand, this.sea, this.wl, this.b], wl0 = WL, H = _tillH, n = 11, x0 = gx * 64 + 2 - (gz & 1) * 32, z0 = gz * 112 + 2, q0 = this.q;
    if (this.gw >= TILL_GW) this.q = 0;   // the land itself, whoever asks first (TILL_GW)
    v = true;   // (and dry all over: a plot that runs down into a lake or the sea is no field — a machine would drive into the water)
    for (let k = 0; k < 19; k++) for (let i = 0; i < n; i++) { const h = H[k * n + i] = this.natC(x0 + Math.round(i * 6.1), z0 + Math.round(k * 109 / 18)); if (h < this.wl + 1) v = false; }
    for (let k = 0; k < 19 && v; k++) for (let i = 0; i < n; i++) { const h = H[k * n + i]; if (i && Math.abs(h - H[k * n + i - 1]) > 1.8 || k && Math.abs(h - H[(k - 1) * n + i]) > 1.8) { v = false; break; } }
    [this.crk, this.ed, this.f, this.lf, this.lq, this.m, this.sand, this.sea, this.wl, this.b] = sv; WL = wl0; this.q = q0;
    if (M.size > 8192) M.clear(); M.set(key, v); return v;
  }
  // ordinary trees, cacti, palms, mushrooms: a 30×30 grid. b — biome, palm — a palm on the beach
  smalls(x0, z0, x1, z1, out) {
    // species with sizes of their own: a tree knows how far it reaches (t.R)
    for (let gz = Math.floor((z0 - 64) / 30); gz <= Math.floor((z1 + 64) / 30); gz++) for (let gx = Math.floor((x0 - 64) / 30); gx <= Math.floor((x1 + 64) / 30); gx++) {
      const t = this.small(gx, gz); if (t && t.x + t.R >= x0 && t.x - t.R <= x1 && t.z + t.R >= z0 && t.z - t.R <= z1) out.push(t);
    }
    return out;
  }
}
