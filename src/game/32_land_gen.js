// ---------- endless world column generation: terrain strata, caves, roads, lots, structures & wild flora ----------
// Extends Land.prototype with lairDraw, propDraw, trees, and gen(cx, cz) decomposed into <14 KB stages
// (_genCaves, _genBuilt, _genWild), finishing with uniform brick folding and Vox.sumCol column summaries (Step 3).

const LandGen = Object.assign(Land.prototype, {
  lairDraw(l, X0, Z0, X1, Z1, put, gh, kp) {
    const B = this.B, R = l.r || 14, y = l.y, k = l.kind, sd = l.seed, dc = [1, 0, -1, 0][l.d], ds = [0, 1, 0, -1][l.d], top = l.top;
    const leafC = l.b === 4 ? B.aleaf[sd & 1] : l.b === 5 ? B.pleaf : l.b === 3 ? B.tleaf[0] : l.b === 1 ? B.snowleaf : B.leaf[sd & 3];
    for (let z = Math.max(Z0, l.z - R); z <= Math.min(Z1, l.z + R); z++) for (let x = Math.max(X0, l.x - R); x <= Math.min(X1, l.x + R); x++) {
      const dx = x - l.x, dz = z - l.z, u = dx * dc + dz * ds, v = dz * dc - dx * ds, av = Math.abs(v), au = Math.abs(u);
      const d = Math.hypot(dx, dz), g = gh(x, z), n = hash2(x, z, sd), ang = Math.atan2(v, u);
      const fill = (y0, y1, id, soft) => { for (let Y = y0; Y < y1; Y++) put(x, Y, z, id, soft); if (kp && !id) kp(x, z, y1); };
      const mound = (r, hg, id, cap) => { if (d >= r) return; const t = y + Math.round(hg * (1 - d * d / (r * r))); fill(Math.min(g, y), t, id); if (cap && t > g) put(x, t - 1, z, cap); };
      const nest = (r, Y) => {
        if (d < r) put(x, Y, z, d < r * .6 ? B.hay : B.twig);
        if (d >= r - 1.3 && d < r + .3) { put(x, Y + 1, z, B.twig); if (((x + z + (sd & 3)) & 1) && d >= r - .8) put(x, Y + 2, z, B.twig); }
        else if (d < 1.5 && n < .72) put(x, Y + 1, z, B.dot);
      };
      const reed = () => { if (g < WL - 3) return; const t = Math.max(g, WL) + 3 + (n * 1000 & 7); fill(g, t, B.reed); if ((n * 100 & 7) < 3) fill(t, t + 2, B.cat); };

      if (k === 'burrow') {
        // Warrens in an overgrown mossy knoll with arched root-framed entrance, excavated soil apron, side bolt-hole, clover/mushrooms & warm hay chamber
        const wob = 1 + .14 * Math.sin(ang * 3 + (sd & 7));
        const rM = 7.4 * wob;
        if (d < rM) {
          const hg = 4.6 * (1 - (d / rM) ** 1.75);
          const t = y + Math.round(hg);
          fill(Math.min(g, y) - 2, t, n < .25 ? B.stone : B.dirt);
          if (t > g) {
            put(x, t - 1, z, l.b === 1 ? B.snow : B.bg[l.b]);
            if (d > 1.8 && n < .14 && l.b !== 1 && l.b !== 2) { put(x, t, z, B.stem, true); put(x, t + 1, z, B.flower[(n * 43 | 0) % 6], true); }
            else if (d < 4.5 && n > .93 && l.b !== 1) put(x, t, z, B.cap3[(n * 19 | 0) % 3], true);
            else if (n < .28 && l.b === 0) put(x, t, z, B.tuft, true);
          }
        }
        // Excavated earth fan & stepping pebbles in front of main entrance (u = 4..8)
        if (u >= 3.5 && u <= 8.5 && av <= 2.4 - (u - 3.5) * .2) {
          put(x, Math.min(g, y) - 1, z, n < .25 ? B.stone : B.dirt);
          if (kp) kp(x, z, y + 4);
        }
        // Twisted tree root arch framing the entrance mouth
        if (u >= 2 && u <= 4 && (av === 2 || av <= 2)) {
          const archY = y + 3 - (av === 2 ? 1 : 0);
          if (av === 2) fill(Math.min(g, y), archY, B.bark);
          else if (u === 3) put(x, archY, z, B.bark);
        }
        // Sloping entrance tunnel into cozy underground sleeping chamber
        if (av <= 1.4 && u >= -1 && u <= 5.5) {
          const fl = y - Math.floor(clamp((4.5 - u) * .55, 0, 3));
          const ch = av < 1 ? 3 : 2;
          fill(fl, fl + ch, 0);
          put(x, fl - 1, z, B.dirt);
        }
        // Main underground chamber (u = -4..1.5, av <= 3) with hay bedding
        if (Math.hypot(u + 1.2, v * .85) < 3.4) {
          const fl = y - 3;
          fill(fl, fl + 3, 0);
          put(x, fl - 1, z, n < .72 ? B.hay : B.dry);
        }
        // Secondary side bolt-hole escape tunnel
        const sb = Math.hypot(u + 1.5, v - 4.4);
        if (sb < 1.6) { fill(y - 2, y + 2, 0); if (sb >= 1.0 && n < .6) put(x, y + 1, z, B.bark); }
      } else if (k === 'den') {
        // Fox / badger sett beneath the gnarled buttress roots of an ancient hollow mossy stump
        const rM = 9.5;
        if (d < 6.8) {
          const t = y + Math.round(3.6 * (1 - (d / 6.8) ** 1.8));
          fill(Math.min(g, y) - 2, t, B.dirt);
          if (t > g) put(x, t - 1, z, l.b === 1 ? B.snow : B.bg[l.b]);
        }
        // Ancient hollow stump rising above the mound + 5 spreading buttress roots
        const rootW = Math.cos(ang * 5 + (sd & 3)), rStump = 3.4 + Math.max(0, rootW) * 2.8 * Math.max(0, 1 - (d - 2) / 6);
        if (d < rStump) {
          const sh = d < 3.3 ? 6 + ((hash2(x + 3, z, sd) * 4) | 0) - Math.round(d * .6) : Math.max(1, Math.round(3.5 - (d - 3.3) * .8));
          if (d >= 1.9 || d < 3.3) {
            const yTop = y + 2 + sh;
            if (d >= 1.8) fill(Math.min(g, y), yTop, B.bark);
            else fill(y + 3, y + 4, B.bark); // roof of hollow
            if (n < .38 && d >= 1.8) put(x, yTop, z, l.b === 1 ? B.snow : B.tuft, true);
            if (d >= 2.8 && d < 3.8 && n > .88) put(x, y + 3, z, B.cap3[1]); // shelf fungus on bark
          }
        }
        // Overhanging mossy stone & bark brow over the front entrance
        if (u >= 2 && u <= 5.5 && av <= 2.6) {
          if (av >= 1.8) fill(Math.min(g, y), y + 3, n < .6 ? B.bark : B.stone);
          else if (u <= 4.2) put(x, y + 3, z, B.bark);
        }
        // Entrance burrow & cozy autumn-leaf chamber under the stump
        if (av <= 1.6 && u >= -1 && u <= 6.5) {
          const fl = y - Math.floor(clamp((5 - u) * .5, 0, 3));
          fill(fl, y + (av < 1.1 ? 3 : 2), 0);
          put(x, fl - 1, z, B.dirt);
        }
        if (Math.hypot(u + 1.2, v * .85) < 3.8) {
          const fl = y - 3;
          fill(fl, fl + 4, 0);
          put(x, fl - 1, z, n < .7 ? B.aleaf[(n * 12 | 0) % 3] : B.hay);
          if (n > .88 && av <= 2) put(x, fl, z, B.bone);
        }
        // Berry bush growing beside the stump
        if (Math.hypot(u - 1.5, v + 5.2) < 2.3) {
          const bt = g + Math.round(2.6 * (1 - Math.hypot(u - 1.5, v + 5.2) / 2.4));
          for (let Y = g; Y < bt; Y++) put(x, Y, z, n < .18 ? B.flower[0] : leafC, true);
        }
      } else if (k === 'cave') {
        // Rugged layered crag bear/wolf den with overhanging rock brow, flanking boulders, mossy ledges, fallen log & vaulted interior
        const cragR = 12.6 * (1 - .12 * Math.cos(ang * 3 + (sd & 7)) - Math.max(0, u) * .025);
        if (d < cragR && !(u > 4.5 && av < 3.6)) {
          const q = 1 - (d / cragR) ** 1.65;
          const terr = Math.round(13.5 * q + 1.5 * vnoise(x / 5, z / 5, sd & 0xffff));
          const t = y + Math.max(1, terr);
          for (let Y = Math.min(g, y) - 2; Y < t; Y++) {
            const strat = ((Y + (n * 3 | 0)) % 4 === 0) ? B.stone : B.rock;
            put(x, Y, z, strat);
          }
          if (t > g) {
            if (l.b === 1) put(x, t, z, B.snow);
            else if (n < .36 && l.b !== 2) { put(x, t - 1, z, B.bg[l.b]); if (n < .18) put(x, t, z, B.tuft, true); }
          }
        }
        // Overhanging rock arch brow & flanking guardian boulders at the mouth (u = 3..8)
        if (u >= 3 && u <= 7.5 && av <= 5.2) {
          if (av >= 3.3) {
            const bh = y + Math.round(6.5 - (u - 3) * .8 - (av - 3.3) * 1.2);
            if (bh > g) fill(Math.min(g, y), bh, n < .5 ? B.stone : B.rock);
          } else if (u <= 6.2) {
            const archTop = y + Math.round(7.5 - (av * av) * .35 - (u - 3) * .35);
            fill(archTop, archTop + 3, n < .4 ? B.stone : B.rock);
            if (u >= 5.2 && n < .45 && l.b !== 1 && l.b !== 2) put(x, archTop - 1, z, leafC, true); // hanging ivy/fern curtain
          }
        }
        // Vaulted den interior & dry pine/moss sleeping nest at the back
        const inVault = (u >= -6.5 && u <= 7.5) && av <= 3.8 - Math.max(0, -u - 2) * .35;
        if (inVault) {
          const fl = y - (u < 1 ? 1 : 0);
          const ceilH = Math.max(3, Math.round(7.2 - (av * av) * .35 - Math.max(0, -u - 2) * .5));
          fill(fl, fl + ceilH, 0);
          put(x, fl - 1, z, u < 0 ? (n < .65 ? B.dry : B.hay) : (n < .4 ? B.dirt : B.stone));
          if (u >= -5 && u <= 3 && n > .92 && av <= 2.5) put(x, fl, z, B.bone);
        }
        // Fallen mossy trunk beside the den entrance
        if (v >= 5.5 && v <= 6.8 && u >= -1 && u <= 6) {
          fill(Math.min(g, y), y + 2, B.bark);
          if (n < .3 && l.b !== 1) put(x, y + 2, z, B.tuft, true);
        }
      } else if (k === 'hoard') {
        mound(23.5, 22, n < .45 ? B.rock : B.stone, l.b === 1 ? B.snow : n < .2 ? B.tuft : 0);
        const hh = 16 - (av >= 10 ? 6 : av === 9 ? 3 : av === 8 ? 1 : 0);
        if (av <= 10 && u >= -9) fill(y, y + hh, 0); else if (av <= 10 && u === -10) fill(y, y + hh, B.hole);
        const gd = Math.hypot(u + 4, v * .7);
        if (gd < 7.5 && av <= 9) {
          const t = y + Math.round(4.6 * (1 - gd * gd / 56));
          for (let Y = y; Y < t; Y++) put(x, Y, z, n < .58 ? B.hive : n < .85 ? B.hay : B.glow);
          if (n > .92) put(x, t, z, n > .97 ? B.bio[5] : B.bone);
        } else if (av <= 9 && u >= 4 && u <= 16 && n < .06) put(x, y, z, B.bone);
      } else if (k === 'glade') {
        if (d >= 5.2 && d < 8.5 && n < .62) { put(x, g, z, B.stem, true); put(x, g + 1, z, B.flower[(n * 37 | 0) % 6], true); }
        else if (d >= 8.5 && d < 11 && n < .18) put(x, g, z, B.bio[(n * 23 | 0) % 4], true);
        else if (d < 4.5) { if (kp) kp(x, z, g + 1); if (n < .12) put(x, g, z, B.flower[4], true); }
      } else {
        this._lairTreeShore(l, x, z, y, g, u, v, au, av, d, n, ang, top, leafC, put, fill, mound, nest, reed, kp);
      }
    }
    if (k === 'oasis') this._lairOasisPalms(l, X0, Z0, X1, Z1, put);
  },
  _lairTreeShore(l, x, z, y, g, u, v, au, av, d, n, ang, top, leafC, put, fill, mound, nest, reed, kp) {
    const B = this.B, k = l.kind, sd = l.seed, dx = x - l.x, dz = z - l.z, dc = [1, 0, -1, 0][l.d], ds = [0, 1, 0, -1][l.d];
    if (k === 'hive') {
      // Gnarled honey-tree with spreading roots, leafy bough & tiered golden wild beehive hanging over wildflowers
      const rT = d < 2.2 ? 1 : (d < 3.4 && Math.cos(ang * 4 + (sd & 3)) > .45 ? -1 : 0);
      if (rT === 1) fill(Math.min(g, y), y + 11, B.bark);
      else if (rT === -1) fill(Math.min(g, y), y + 2, B.bark);
      if (av <= .8 && u >= 1 && u <= 5) put(x, y + 9 + (u > 3 ? 1 : 0), z, B.bark);
      const cd = Math.hypot(dx - dc * 1.5, dz - ds * 1.5);
      if (cd < 5.6) {
        const ch = Math.round(4.2 * Math.sqrt(Math.max(0, 1 - (cd / 5.6) ** 2)));
        for (let Y = y + 10; Y < y + 11 + ch; Y++) put(x, Y, z, leafC, true);
      }
      const hd = Math.hypot(u - 3.5, v);
      if (hd < 2.1) {
        for (let hy = 0; hy < 5; hy++) {
          const hr = hy === 0 || hy === 4 ? 1.2 : 2.05;
          if (hd <= hr) put(x, y + 4 + hy, z, (hy & 1) ? B.hive : B.hive2);
        }
        if (Math.round(u) === 5 && av === 0) put(x, y + 5, z, B.hole);
      }
      if (d >= 2.4 && d < 7.5 && n < .24 && g >= WL) { put(x, g, z, B.stem, true); put(x, g + 1, z, B.flower[(n * 41 | 0) % 6], true); }
    } else if (k === 'hollow') {
      const butt = Math.cos(ang * 5 + (sd & 7)) > .35;
      if (d < 2.9) {
        const th = 13 + ((sd >> 4) & 3);
        if (d >= 1.5) fill(Math.min(g, y), y + th, B.bark);
        else { fill(Math.min(g, y), y + 4, B.bark); put(x, y + 3, z, B.hay); fill(y + 8, y + th, B.bark); }
        if (u >= 1.4 && u <= 3.1 && av <= .9) fill(y + 4, y + 7, 0);
      } else if (d < 4.4 && butt) {
        fill(Math.min(g, y), y + Math.max(1, Math.round(4.5 - d)), B.bark);
      }
      if (av === 0 && (u === 3 || u === 4)) put(x, y + 3, z, B.bark);
      if (d < 6.8) {
        const ch = Math.round(5.2 * Math.sqrt(Math.max(0, 1 - (d / 6.8) ** 2)));
        for (let Y = y + 12; Y < y + 13 + ch; Y++) put(x, Y, z, leafC, true);
      }
    } else if (k === 'leafpile') {
      if (v >= 2.2 && v <= 3.6 && au <= 4.2) { fill(Math.min(g, y), y + 2, B.bark); if (n < .35) put(x, y + 2, z, B.tuft, true); }
      const ld = Math.hypot(u, v + .5);
      if (ld < 4.0) {
        const lt = y + Math.round(3.4 * (1 - (ld / 4.0) ** 1.7));
        fill(Math.min(g, y), lt, n < .65 ? B.aleaf[(n * 18 | 0) % 3] : B.dry, true);
        if (u >= 2.2 && u <= 4.0 && Math.abs(v + .5) <= .8) fill(y, y + 2, 0);
      }
    } else if (k === 'shed') {
      if ((au === 4 || au === 0) && av === 5) fill(Math.min(g, y), y + 12, B.bark);
      else if (u === -4 && av <= 5) fill(Math.min(g, y), y + 11, B.plank);
      else if (av === 5 && u >= -4 && u <= 1) fill(Math.min(g, y), y + 5, B.plank);
      if (au <= 5 && av <= 6) {
        const ry = y + 12 + Math.max(0, 3 - Math.floor(av * .5));
        put(x, ry, z, B.roof);
        if (av === 6 || au === 5) put(x, ry - 1, z, B.plank);
      }
      if (u >= -3 && u <= -1 && av <= 3) fill(Math.min(g, y), y + 2 + (n < .5 ? 1 : 0), B.hay);
      else if (u >= 2 && u <= 3 && av >= 1 && av <= 3) {
        if (av === 1 || av === 3 || u === 2 || u === 3) put(x, g, z, B.plank);
        if (u === 2 && av === 2) put(x, g, z, B.lake[1]);
      }
    } else if (k === 'coop') {
      if (au <= 3 && av <= 3) {
        if (au === 3 && av === 3) fill(Math.min(g, y), y + 3, B.rail);
        if (au === 3 || av === 3) fill(y + 2, y + 7, B.plank);
        else { put(x, y + 2, z, B.hay); fill(y + 3, y + 7, 0); }
        if (u === 3 && !av) fill(y + 3, y + 5, 0);
      }
      if (au <= 4 && av <= 4) fill(y + 7, y + 8 + Math.min(3, 4 - au), B.roof);
      if (!av && (u >= 4 && u <= 6)) put(x, Math.max(g, y + 6 - u), z, B.plank);
    } else if (k === 'snag') {
      if (d < 1.5) fill(Math.min(g, y), top, B.dead);
      else if (d < 2.8 && Math.cos(ang * 3) > .4) fill(Math.min(g, y), y + 2, B.dead);
      if (!av && (u >= 1 && u <= 3)) put(x, y + 5 + (u >> 1), z, B.dead);
      else if (!au && (v === -1 || v === -2)) put(x, y + 8, z, B.dead);
      nest(3.0, top);
    } else if (k === 'eyrie') {
      const cr = 5.8 * (1 + .15 * Math.sin(ang * 4 + (sd & 3)));
      if (d < cr) {
        const py = y + Math.round((top - y) * Math.pow(Math.max(0, 1 - d / cr), .75));
        fill(Math.min(g, y) - 2, py, ((py + x) & 3) ? B.rock : B.stone);
      }
      nest(4.1, top);
    } else if (k === 'rocknest') { mound(4.8, 3.6, n < .5 ? B.rock : B.stone); nest(2.8, top); }
    else if (k === 'reednest') {
      if ((sd & 3) === 0) {
        if (d < 4.6) {
          const lt = Math.max(WL, y) + Math.round(4.4 * (1 - (d / 4.6) ** 1.7));
          for (let Y = Math.min(g, WL - 2); Y < lt; Y++) put(x, Y, z, ((Y + x + z) & 1) ? B.twig : B.bark);
          if (d < 2.2) { fill(WL, WL + 2, 0); put(x, WL - 1, z, B.hay); }
        } else if (d >= 5 && d < 9 && n < .22) reed();
      } else {
        if (d >= 1.5 && d < 3.0) { put(x, Math.max(g, WL), z, B.hay); if (d >= 2.1 && n < .6) put(x, Math.max(g, WL) + 1, z, B.twig); }
        else if (d < 1.5 && g >= WL - 1) { put(x, Math.max(g, WL), z, B.hay); if (n < .65) put(x, Math.max(g, WL) + 1, z, B.dot); }
        else if (d >= 3.5 && d < 8.5 && n < .2) reed();
        else if (g < WL && d >= 3 && d < 8 && n > .92) put(x, WL, z, B.lily, true);
      }
    }
    else if (k === 'reeds') { if (d < 8.5 && n < .24) reed(); else if (g < WL && d < 8 && n > .9) put(x, WL, z, B.lily, true); }
    else if (k === 'sandnest') {
      if (d >= 1.8 && d < 3.5) put(x, g, z, B.sand);
      else if (d < 1.8) { if (g > WL) put(x, g - 1, z, B.sand); if (n < .65) put(x, g, z, B.dot); }
      else if (d >= 4 && d < 6.5 && av <= .8 && u > 0) put(x, g, z, B.dead);
    }
    else if (k === 'crabs') {
      if (d < 6.5 && g >= WL) {
        if (d < 2.4) fill(g, g + (d < 1.4 ? 2 : 1), B.rock);
        else if (n < .055) { put(x, g - 1, z, B.hole); put(x, g, z, 0); }
        else if (n > .93) put(x, g, z, B.shell, true);
      }
    }
    else if (k === 'rookery') {
      for (let i = 0; i < 5; i++) {
        const dd = i < 4 ? Math.hypot(dx - Math.round(Math.cos(i * 1.6 + 1) * 5), dz - Math.round(Math.sin(i * 1.6 + 1) * 5)) : d;
        if (dd >= 1.1 && dd < 2.5) { put(x, g, z, B.stone); if (n < .4) put(x, g + 1, z, B.stone); }
        else if (dd < 1.1) put(x, g, z, B.dot);
      }
    } else if (k === 'bed') {
      if (u < -1.5 && d >= 3.2 && d < 5.6 && l.b !== 1 && l.b !== 2) {
        const bh = g + 1 + ((n * 3) | 0);
        for (let Y = g; Y < bh; Y++) put(x, Y, z, leafC, true);
      } else if (dx * dx + dz * dz * 1.5 < 24 && n < .68) {
        put(x, g, z, n < .45 ? B.dry : B.hay, true);
      }
    } else if (k === 'oasis') {
      const rr = 7.5 + n * 1.2; if (d >= rr) return;
      if (g > y) fill(y, g, 0); else if (g < y) fill(g, y, B.bg[l.b]);
      if (d < 2.6) { put(x, y - 1, z, this.wid(false, 3)); put(x, y - 2, z, this.wid(false, 3)); if (kp) kp(x, z, y + 1); }
      else if (d < 3.8) { put(x, y - 1, z, this.wid(false, 1)); if (kp) kp(x, z, y + 1); }
      else if (d < 5.6 + n) {
        put(x, y - 1, z, B.bg[0]);
        if (n < .3) put(x, y, z, B.tuft, true); else if (n > .93) { put(x, y, z, B.reed); put(x, y + 1, z, B.reed); }
      }
    }
  },
  _lairOasisPalms(l, X0, Z0, X1, Z1, put) {
    const B = this.B, y = l.y, sd = l.seed;
    for (let i = 0; i < 2 + (sd & 1); i++) {
      const a = (sd >>> 4 & 255) / 40.7 + i * 2.3, X0p = Math.round(l.x + Math.cos(a) * 4.6), Z0p = Math.round(l.z + Math.sin(a) * 4.6);
      const hh = 11 + (sd >>> (8 + i * 2) & 3) * 2, lean = .25;
      if (X0p < X0 - 8 || X0p > X1 + 8 || Z0p < Z0 - 8 || Z0p > Z1 + 8) continue;
      let X = X0p, Z = Z0p;
      for (let Y = 0; Y <= hh; Y++) {
        X = Math.round(X0p + Math.cos(a) * lean * Y * Y / hh); Z = Math.round(Z0p + Math.sin(a) * lean * Y * Y / hh);
        if (X >= X0 && X <= X1 && Z >= Z0 && Z <= Z1) put(X, y + Y, Z, B.pbark);
      }
      for (let j = 0; j < 7; j++) {
        const b = j / 7 * TAU + a, L = 5 + (j & 1) * 2;
        for (let q = 1; q <= L; q++) {
          const yy = y + hh + 1 - Math.round(q * q * .1), px = X + Math.round(Math.cos(b) * q), pz = Z + Math.round(Math.sin(b) * q);
          if (px >= X0 && px <= X1 && pz >= Z0 && pz <= Z1) put(px, yy, pz, B.tleaf[j & 1], true);
        }
      }
      if (X >= X0 && X <= X1 && Z >= Z0 && Z <= Z1) put(X, y + hh + 1, Z, B.tleaf[0], true);
    }
  },
  propDraw(p, X0, Z0, X1, Z1, put, gh) {
    const B = this.B, R = 8, y = p.y, k = p.kind, sd = p.seed, dc = [1, 0, -1, 0][p.d], ds = [0, 1, 0, -1][p.d], b = p.b, pr = p.r;
    const leaf = b === 4 ? B.aleaf[sd & 1] : b === 5 ? B.pleaf : b === 3 ? B.tleaf[1] : B.leaf[1];
    for (let z = Math.max(Z0, p.z - R); z <= Math.min(Z1, p.z + R); z++) for (let x = Math.max(X0, p.x - R); x <= Math.min(X1, p.x + R); x++) {
      const dx = x - p.x, dz = z - p.z, u = dx * dc + dz * ds, v = dz * dc - dx * ds, d = Math.hypot(dx, dz), g = gh(x, z), n = hash2(x, z, sd);
      const fill = (y0, y1, id, soft) => { for (let Y = y0; Y < y1; Y++) put(x, Y, z, id, soft); };
      const blob = (r, cy, ry, id, cap) => {
        const q = 1 - d * d / (r * r); if (q <= 0) return;
        const hh = Math.sqrt(q) * ry, t = Math.round(cy + hh);
        fill(Math.min(g, Math.round(cy - hh)), t, id);
        if (cap && n < .5) put(x, t, z, cap, true); else if (cap === B.snow) put(x, t - 1, z, cap);
      };
      if (k === 'log' || k === 'driftwood') {
        const L = 4 + Math.floor(pr * 4), th = k === 'log' ? 2 : 1, id = k === 'log' ? B.bark : B.dead;
        if (Math.abs(u) <= L && v >= 0 && v < th) { fill(Math.min(g, y), y + th, id); if (k === 'log' && n < .28) put(x, y + th, z, b === 8 ? B.cap3[1] : B.tuft, true); }
        else if (k === 'driftwood' && u === 2 && v === 1) fill(g, y + 3, id);
      } else if (k === 'stump') { if (d < 2) fill(g, y + 2 + (n < .4 ? 1 : 0), B.bark); else if (d < 3 && n < .25) fill(g, y + 1, B.bark); }
      else if (k === 'bush') {
        const q = 1 - d * d / 9;
        if (q > 0) {
          const t = y + Math.round(Math.sqrt(q) * 3.4);
          for (let Y = g; Y < t; Y++) put(x, Y, z, hash2(x + Y * 7, z, sd) < .09 ? (sd & 2 ? B.cap : B.flower[5]) : leaf, true);
        }
      } else if (k === 'boulder') {
        const r = 2 + pr * 2.6;
        blob(r, y + r * .25, r * .75, n < .5 ? B.rock : B.stone, b === 1 ? B.snow : b === 0 || b === 3 || b === 5 || b === 7 ? B.tuft : 0);
      } else if (k === 'searock') { const r = 2.5 + pr * 2.5; blob(r, WL - 1, WL - y + 1 + pr * 3, n < .5 ? B.rock : B.stone, 0); }
      else if (k === 'patch') { if (d < 5.5 && n < .2 && g >= y - 2) { put(x, g, z, B.stem, true); put(x, g + 1, z, B.flower[(sd >>> 4) % 6], true); } }
      else if (k === 'spire') { const r = 1.8 + pr * 1.4, hh = 4 + pr * 6; if (d < r) fill(g, y + Math.round(hh * (1 - d / r) + 1), b === 6 ? B.mud : B.sstone); }
      else if (k === 'ice') {
        for (let i = 0; i < 3; i++) {
          const ox = Math.round(Math.cos(i * 2.1 + pr * 6) * 2.2), oz = Math.round(Math.sin(i * 2.1 + pr * 6) * 2.2);
          const dd = Math.max(Math.abs(dx - ox), Math.abs(dz - oz));
          if (dd <= 1) fill(g, y + (dd ? 2 : 5) + (i * 2 + (pr * 8 | 0)) % 5, B.ice);
        }
      } else if (k === 'drift') { const q = 1 - d * d / 36; if (q > 0) fill(g, y + Math.round(q * 2.5), B.snow); }
      else if (k === 'pumpkin') {
        for (let i = 0; i < 3; i++) {
          const ox = Math.round(Math.cos(i * 2.3 + pr * 6) * 3), oz = Math.round(Math.sin(i * 2.3 + pr * 6) * 3);
          const ex = dx - ox, ez = dz - oz;
          if (ex >= 0 && ex < 2 && ez >= 0 && ez < 2) { fill(g, g + 2, B.pump); if (!ex && !ez) put(x, g + 2, z, B.stem); }
        }
      } else if (k === 'lantern') {
        const m = Math.max(Math.abs(dx), Math.abs(dz));
        if (!m) { fill(g, y + 4, B.stone); put(x, y + 4, z, B.glow); fill(y + 5, y + 7, B.stone); }
        else if (m === 1) { put(x, y + 3, z, B.stone); put(x, y + 5, z, B.stone); if (dx && dz) put(x, y + 4, z, B.stone); if (g <= y) put(x, g, z, B.stone); }
      } else if (k === 'shrooms') {
        for (let i = 0; i < 5; i++) {
          const ox = Math.round(Math.cos(i * 1.9 + pr * 6) * (2 + i % 3 * 1.5)), oz = Math.round(Math.sin(i * 1.9 + pr * 6) * (2 + i % 3 * 1.5));
          const m = Math.max(Math.abs(dx - ox), Math.abs(dz - oz)), hh = 1 + (i & 1);
          if (!m) { fill(g, g + hh, B.dot); put(x, g + hh, z, B.gcap); } else if (m === 1 && i % 3 === 0) put(x, g + hh, z, B.gcap, true);
        }
      } else if (k === 'bones') {
        if (v === 0 && Math.abs(u) <= 3) put(x, g, z, B.bone, true);
        else if ((u === -2 || u === 0 || u === 2) && Math.abs(v) <= 2) {
          put(x, g, z, B.bone, true);
          if (Math.abs(v) === 2) put(x, g + 1, z, B.bone, true);
          if (Math.abs(v) === 1) put(x, g + 2, z, B.bone, true);
        }
      }
    }
  },
  trees(X0, Z0, X1, Z1, put, what = 3) {
    const T = this.T, B = this.B;
    if (what & 1) for (const t of T.giants(X0, Z0, X1, Z1, [])) {
      if (t.b === 8 && (t.seed % 10) < 4) {
        const th = Math.floor(t.H * .62), rc = t.H * .36, hc = t.H * .3, cap = B.cap3[(t.seed >>> 3) % 3], cy0 = t.y + th;
        const gl = (t.seed >>> 6) % 5 < 3 ? B.bio[[0, 3, 2][(t.seed >>> 6) % 5]] : 0;
        for (let z = Math.max(Z0, Math.floor(t.z - t.r - 2)); z <= Math.min(Z1, Math.ceil(t.z + t.r + 2)); z++) {
          for (let x = Math.max(X0, Math.floor(t.x - t.r - 2)); x <= Math.min(X1, Math.ceil(t.x + t.r + 2)); x++) {
            const d = Math.hypot(x + .5 - t.x, z + .5 - t.z);
            for (let y = t.y - 3; y < cy0 + 4; y++) { const k = (y - t.y) / th; if (d <= t.r * (.9 - k * .25) + (k < .1 ? (.1 - k) * 20 : 0)) put(x, y, z, B.dot); }
          }
        }
        for (let my = cy0 >> 2; my <= Math.floor((cy0 + hc) / 4); my++) {
          for (let mz = Math.max(Z0 >> 2, Math.floor((t.z - rc) / 4)); mz <= Math.min(Z1 >> 2, Math.floor((t.z + rc) / 4)); mz++) {
            for (let mx = Math.max(X0 >> 2, Math.floor((t.x - rc) / 4)); mx <= Math.min(X1 >> 2, Math.floor((t.x + rc) / 4)); mx++) {
              const ex = (mx * 4 + 2 - t.x) / rc, ey = (my * 4 + 2 - cy0) / hc, ez = (mz * 4 + 2 - t.z) / rc, d2 = ex * ex + ey * ey + ez * ez;
              if (d2 > 1 || (d2 < .5 && ey > .22)) continue;
              const id = ey < .22 ? (gl ? gl : B.gill) : hash2(mx * 5 + my, mz, t.seed) < .14 ? (gl ? gl : B.dot) : cap;
              for (let y = my * 4; y < my * 4 + 4; y++) for (let z = mz * 4; z < mz * 4 + 4; z++) for (let x = mx * 4; x < mx * 4 + 4; x++) put(x, y, z, id, true);
            }
          }
        }
        continue;
      }
      const lf = this.gleaf(t), lf2 = this.gleaf({ b: t.b, kind: t.kind, seed: t.seed + 8 }), sd = t.seed;
      if ((T.hole || T._fastHz) && (this._lt | 0) >= 2) {
        const bk = this.gbark(t), tr = Math.max(1, Math.round(t.r));
        for (let y = t.y; y < t.y + t.H * .68; y++) for (let dz = -tr; dz <= tr; dz++) for (let dx = -tr; dx <= tr; dx++) {
          if (dx * dx + dz * dz <= tr * tr && t.x + dx >= X0 && t.x + dx <= X1 && t.z + dz >= Z0 && t.z + dz <= Z1) put(t.x + dx, y, t.z + dz, bk);
        }
        for (const c of T.clumps(t)) {
          const [cx, cy, cz, rx, ry] = c;
          if (cx + rx < X0 || cx - rx > X1 || cz + rx < Z0 || cz - rx > Z1) continue;
          const irx2 = 1 / (rx * rx), iry2 = 1 / (ry * ry);
          for (let z = Math.max(Z0, Math.floor(cz - rx)); z <= Math.min(Z1, Math.ceil(cz + rx)); z++) {
            const dz2 = (z - cz) * (z - cz) * irx2; if (dz2 >= 1) continue;
            for (let x = Math.max(X0, Math.floor(cx - rx)); x <= Math.min(X1, Math.ceil(cx + rx)); x++) {
              const d2 = dz2 + (x - cx) * (x - cx) * irx2; if (d2 >= 1) continue;
              for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(LSY - 1, Math.ceil(cy + ry)); y++) {
                if (d2 + (y - cy) * (y - cy) * iry2 < .96) put(x, y, z, lf, true);
              }
            }
          }
        }
        continue;
      }
      Flora.draw(T.giant(t), X0, Z0, X1, Z1, put, this.gbark(t), (x, y, z) => hash2(x, y * 3 + z, sd) < .22 ? lf2 : lf, 2, true);
    }
    const far2 = LodMesh.on && (this._lt | 0) >= 2;
    const blob = (t, cx, cy, cz, rx, ry, lf, lf2, cone) => {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let z = Math.max(Z0, Math.floor(cz - rx)); z <= Math.min(Z1, Math.ceil(cz + rx)); z++) {
          for (let x = Math.max(X0, Math.floor(cx - rx)); x <= Math.min(X1, Math.ceil(cx + rx)); x++) {
            const k = (y - cy) / ry, rr = cone ? rx * (1 - (k + 1) / 2) + ((y & 3) < 2 ? 1 : 0) : rx;
            const ex = (x + .5 - cx) / rr, ez = (z + .5 - cz) / rr;
            if ((cone ? ex * ex + ez * ez : ex * ex + k * k + ez * ez) < 1 - hash2(x + y * 31, z, t.seed) * .3) {
              put(x, y, z, !far2 && lf2 && (cone ? (y & 3) === 3 : k > .2 && hash2(x, y * 7 + z, t.seed) < .5) ? lf2 : lf, true);
            }
          }
        }
      }
    };
    const trunk = (t, hh, bark, tw) => { for (let y = t.y; y < t.y + hh; y++) for (let i = 0; i < tw; i++) for (let k = 0; k < tw; k++) put(t.x + i, y, t.z + k, bark); };
    if (what & 2 && Z0 < Math.max(SLOT, this.lot.sz) + 60 && Z1 > -60) {
      const soft = (x, y, z, id) => put(x, y, z, id, true), far = this._lt | 0;
      if (this.meta.flora) {
        for (const t of this.meta.flora) if (!(t.x + t.R < X0 || t.x - t.R > X1 || t.z + t.R < Z0 || t.z - t.R > Z1)) Sp.draw(this, t, X0, Z0, X1, Z1, soft);
      }
      if (Z0 < SLOT && Z1 >= 0) for (let i = Math.floor(X0 / SLOT); i <= Math.floor(X1 / SLOT); i++) if (T.built(i)) {
        const sl = this.slot(i); if (sl.shop) continue;
        if (!sl.flora) { if (far > 4) continue; this.slotWorld(sl); }
        for (const t of sl.flora) if (!(t.x + t.R < X0 || t.x - t.R > X1 || t.z + t.R < Z0 || t.z - t.R > Z1)) Sp.draw(this, t, X0, Z0, X1, Z1, soft);
      }
    }
    if (what & 2) for (const t of T.smalls(X0, Z0, X1, Z1, [])) {
      const b = t.b, k = t.k, H = t.H, tw = H > 24 ? 2 : 1;
      if (Fire.list.length) {
        const fs = Fire.of(Math.floor(t.x / 30), Math.floor(t.z / 30));
        if (fs) { Fire.draw(this, t, fs, X0, Z0, X1, Z1, put); continue; }
      }
      if (t.sp) { if (this._lt >= 8 && H < 30) continue; Sp.draw(this, t, X0, Z0, X1, Z1, put); continue; }
      if (t.palm || (b === 3 && k < 2)) {
        const hh = 14 + (H >> 1), a0 = hash2(t.x, t.z, 3) * TAU, lean = hash2(t.x, t.z, 4) * .2; let X = t.x, Z = t.z;
        for (let y = 0; y <= hh; y++) {
          X = Math.round(t.x + Math.cos(a0) * lean * y * y / hh); Z = Math.round(t.z + Math.sin(a0) * lean * y * y / hh);
          put(X, t.y + y, Z, B.pbark);
        }
        for (let i = 0; i < 7; i++) {
          const a = i / 7 * TAU + a0, L = 6 + (i & 1) * 2, plf = B.tleaf[far2 ? 0 : i & 1];
          for (let j = 1; j <= L; j++) {
            const yy = t.y + hh + 1 - Math.round(j * j * .09), px = X + Math.round(Math.cos(a) * j), pz = Z + Math.round(Math.sin(a) * j);
            put(px, yy, pz, plf, true); put(px + (i & 1 ? 1 : 0), yy, pz + (i & 1 ? 0 : 1), plf, true);
          }
        }
        put(X, t.y + hh + 1, Z, B.tleaf[0], true);
      } else if (b === 2) {
        if (k < 3) {
          const hh = 5 + (H & 7); trunk(t, hh, B.cactus, hh > 9 ? 2 : 1);
          if (hh > 6) {
            const s = k & 1 ? 1 : -1, ay = t.y + 3 + (H & 1);
            put(t.x + s, ay, t.z, B.cactus); put(t.x + 2 * s, ay, t.z, B.cactus);
            for (let y = 1; y <= 3; y++) put(t.x + 2 * s, ay + y, t.z, B.cactus);
            if (hh > 8) {
              put(t.x, ay + 2, t.z - s, B.cactus); put(t.x, ay + 2, t.z - 2 * s, B.cactus);
              put(t.x, ay + 3, t.z - 2 * s, B.cactus); put(t.x, ay + 4, t.z - 2 * s, B.cactus);
            }
          }
          if (H & 2) put(t.x, t.y + hh, t.z, H & 4 ? B.bio[5] : B.flower[3], true);
        } else for (let i = 0; i < 5; i++) put(t.x + (i % 3) - 1, t.y + (i >> 1), t.z + ((i * 2) % 3) - 1, B.dry, true);
      } else if (b === 1) {
        trunk(t, H * .9, B.bark, tw);
        blob(t, t.x + .5, t.y + H * .55, t.z + .5, Math.max(4, H * .22), H * .42, B.leaf[2], B.snowleaf, true);
      } else if (b === 6) {
        Flora.draw(T.tree(t, 'acacia'), X0, Z0, X1, Z1, put, B.bark, far2 ? () => B.dry2 : (x, y, z) => hash2(x, y + z * 5, t.seed) < .3 ? B.sleaf : B.dry2, 1);
      } else if (b === 7) {
        Flora.draw(T.tree(t, 'swamp'), X0, Z0, X1, Z1, put, B.bark, far2 ? () => B.wleaf[0] : (x, y, z) => hash2(x, y + z * 5, t.seed) < .4 ? B.wleaf[1] : B.wleaf[0], 1);
        const rx = Math.max(4, H * .3), cy = t.y + H * .66;
        for (let i = 0; i < rx * 5; i++) {
          const a = hash2(i, 1, t.seed) * TAU, rr = rx * (.5 + hash2(i, 2, t.seed) * .5);
          const x = Math.floor(t.x + Math.cos(a) * rr), z = Math.floor(t.z + Math.sin(a) * rr);
          const L = 2 + Math.floor(hash2(i, 3, t.seed) * 6), yb = Math.floor(cy - rx * .5);
          for (let j = 0; j < L; j++) put(x, yb - j, z, j === L - 1 && i % 3 === 0 ? B.bio[1] : B.wleaf[1], true);
        }
      } else if (b === 8) {
        const hh = Math.max(3, H >> 1), rc = Math.max(2.5, H * .3), cap = B.cap3[k % 3];
        trunk(t, hh, B.dot, tw);
        for (let y = 0; y <= rc * .6; y++) {
          for (let z = Math.max(Z0, Math.floor(t.z - rc)); z <= Math.min(Z1, Math.ceil(t.z + rc)); z++) {
            for (let x = Math.max(X0, Math.floor(t.x - rc)); x <= Math.min(X1, Math.ceil(t.x + rc)); x++) {
              const ex = (x + .5 - t.x - tw / 2 + .5) / rc, ez = (z + .5 - t.z - tw / 2 + .5) / rc, ey = y / (rc * .6);
              const d2 = ex * ex + ey * ey + ez * ez;
              if (d2 <= 1 && (d2 > .45 || y === 0)) {
                const cid = y === 0 && d2 < .7 ? (k & 1 ? B.bio[k === 1 ? 0 : 3] : B.gill) : !far2 && hash2(x * 3 + y, z, t.seed) < .12 ? B.dot : cap;
                put(x, t.y + hh + y, z, cid, true);
              }
            }
          }
        }
      } else if (b === 3) {
        Flora.draw(T.tree(t, 'jungle'), X0, Z0, X1, Z1, put, B.bark, far2 ? () => B.tleaf[0] : (x, y, z) => {
          const q = hash2(x, y + z * 5, t.seed);
          return q < .02 && k > 2 ? B.bio[3 + (t.seed & 1)] : q < .35 ? B.tleaf[1] : B.tleaf[0];
        }, 1);
      } else {
        const pine = b === 0 && k === 4, birch = k === 2 && b !== 5;
        const lf = b === 4 ? B.aleaf[k % 3] : b === 5 ? B.leaf[4] : B.leaf[k === 3 ? 3 : pine ? 2 : k % 2];
        const lf2 = far2 ? null : b === 4 ? B.aleaf[(k + 1) % 3] : b === 5 ? B.pleaf : null;
        if (pine) { trunk(t, H * .9, B.bark, tw); blob(t, t.x + .5, t.y + H * .55, t.z + .5, Math.max(4, H * .22), H * .42, lf, lf2, true); }
        else if ((T.hole || T._fastHz) && far2) {
          trunk(t, H * .68, birch ? B.bark2 : B.bark, tw);
          blob(t, t.x + .5, t.y + H * .68, t.z + .5, Math.max(4, H * (birch ? .19 : .3)), H * (birch ? .32 : .25), lf, lf2, false);
        }
        else Flora.draw(T.tree(t, birch ? 'birch' : 'leafy'), X0, Z0, X1, Z1, put, birch ? B.bark2 : B.bark, (x, y, z) => lf2 && hash2(x, y + z * 5, t.seed) < .3 ? lf2 : lf, 1);
      }
    }
  },
  // ---- column generation ----
  gen(cx, cz) {
    const T = this.T, B = this.B, X0 = cx * 16, Z0 = cz * 16;
    Farm.geo(T);
    const chArr = new Array(LNCY).fill(0);
    const col = { cx, cz, key: ckey(cx, cz), ch: chArr, occ: null, mod: 0, mesh: null, todo: 0, ready: false, fT: Farm.T };
    if (this.opt.hole && X0 >= 1 && X0 + 16 <= this.lot.sx - 1 && Z0 >= 1 && Z0 + 16 <= this.lot.sz - 1) {
      for (let cy = 0, topCy = this.ly >> 4; cy < topCy; cy++) chArr[cy] = B.rock;
      return this.foldGen(col);
    }
    let hmin = 1e9, hmax = -1e9, pmax = 0, wmax = 0, vol = null, lq0 = 9, lq1 = 0, nrb = 0, ntn = 0, slb = null;
    T.colBegin(X0 - 1, Z0 - 1, X0 + 16, Z0 + 16);
    try {
      for (let k = 0; k < 18; k++) for (let i = 0; i < 18; i++) {
        const q = k * 18 + i, hv = T.at(X0 + i - 1, Z0 + k - 1), h = Math.floor(hv);
        _hs[q] = h; _hf[q] = hv; _mf[q * 2] = T.m; _mf[q * 2 + 1] = T.f;
        _fl[q] = T.flat > .999 ? 1 : 0; _ew[q] = T.ew; _vg[q] = T.vg; _pl[q] = T.pool; _wl[q] = WL; _rk[q] = T.rk;
        _bi[q] = T.b; _sd[q] = T.sand; _se[q] = T.sea; _lf[q] = T.lf; _fq[q] = T.lq;
        _rd[q] = T.rd; _rl[q] = T.rdl; _rt[q] = T.rdt; _rm[q] = T.rd && T.rdr ? Roads.px(T.rdr, T.rdt) : 0; _rq[q] = T.rd && T.rd !== 7 ? T.rdr : null;
        _rb[q] = T.rdb; _dk[q] = T.dk; _rg[q] = T.rdg;
        _rrl[q] = T.rrl; _rr[q] = T.rd === 7 ? T.rdr : T.rrl < 50 ? T.rrr : null;
        _rtn[q] = T.rtn; if (T.rtn) { _rtl[q] = T.rtl; _rtt[q] = T.rtt; _rtr[q] = T.rtr; }
        if (T.rdb || T.dk) nrb++;
        _tn[q] = T.tn; if (T.tn) { _tnl[q] = T.tnl; _tnt[q] = T.tnt; _tnc[q] = T.tnc; _tnr[q] = T.tnr; ntn++; }
        if (T.so) (slb || (slb = [])).push(q, T.so, Math.floor(T.sb), T.st, T.m, T.sj);
        if (T.lq > .01) { vol = T.vq; if (T.lq < lq0) lq0 = T.lq; if (T.lq > lq1) lq1 = T.lq; }
        if (i > 0 && i < 17 && k > 0 && k < 17) {
          if (h < hmin) hmin = h; if (h > hmax) hmax = h;
          if (h < WL && WL > wmax) wmax = WL;
          if (T.pool > pmax) pmax = T.pool;
        }
      }
    } finally { T.colEnd(); }
    const snow = new Uint8Array(256);
    let top = Math.max(hmax + 1, wmax, pmax);
    const reach = vol ? Volc.reach(vol) : 1;
    if (vol) { col.vq = vol; col.lq0 = lq0; col.lq1 = lq1; }
    const surf = new Uint16Array(256), under = new Uint16Array(256), lk = T.link, mk = Mark.on(T);
    const lkx = lk && X0 + 15 >= lk.x - lk.w && X0 < lk.x + lk.w && Z0 <= ROAD.z0 && Z0 + 15 >= lk.z1;
    const trl = Wood.near(T, X0, Z0, X0 + 15, Z0 + 15, 3, []), tw = trl && trl.length ? WOOD.tw : 0;
    const eco = Eco.on(T);
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const q = (k + 1) * 18 + i + 1, h = _hs[q], x = X0 + i, z = Z0 + k, b0 = _bi[q]; WL = _wl[q];
      const sl = Math.max(Math.abs(h - _hs[q - 1]), Math.abs(h - _hs[q + 1]), Math.abs(h - _hs[q - 18]), Math.abs(h - _hs[q + 18]));
      let s, u, rk, rd = 1, tr = 0; _rc[k * 16 + i] = 0;
      const rs = _fl[q] ? T.road(x, z) : 0;
      if (_fl[q] && z >= ROAD.side0 && z <= ROAD.side1 && lkx && z < ROAD.z0 && x >= lk.x - lk.w && x < lk.x + lk.w) { u = B.stone; s = B.asph; }
      else if (rs === 1 && lkx && z >= ROAD.z0 && z <= ROAD.z1 && (z > ROAD.c + .5 ? x === lk.x - lk.w - 3 || x === lk.x - lk.w - 4 : z < ROAD.c - .5 && (x === lk.x + lk.w + 3 || x === lk.x + lk.w + 4))) { u = B.stone; s = B.line; }
      else if (rs) { s = rs === 1 ? B.asph : rs === 2 ? B.walk : rs === 3 ? B.curb : rs === 4 ? B.line : B.dirt; u = rs === 5 ? B.dirt : B.stone; }
      else if (lkx && z < ROAD.side0 && z >= lk.z1 && x >= lk.x - lk.w && x < lk.x + lk.w) {
        const d = x - lk.x; u = B.stone; _rc[k * 16 + i] = 1;
        s = (d === 0 || d === -1) && ((z % 20) + 20) % 20 < 10 && z < ROAD.side0 - 24 || d === lk.w - 2 || d === 1 - lk.w || d < -1 && d > 1 - lk.w && (z === ROAD.side0 - 21 || z === ROAD.side0 - 22) ? B.line : B.asph;
      } else if (_rd[q] === 7 && _rg[q]) {
        const P = Rail.pal(this); rk = Rail.surf(_rr[q], _rl[q], _rt[q], x, z);
        s = rk === 1 ? P.slp : rk === 2 ? P.plat : rk === 3 ? P.edge : rk === 4 ? P.bal2 : P.bal;
        u = B.stone; rd = 0;
      } else if (_rd[q] && _rg[q] && (rk = mk && _rq[q] ? Mark.at(T, x, z, _rq[q], _rt[q] / RD_STEP, _rl[q], _hf[q]) : Roads.surf(_rd[q], _rl[q], _rt[q], x, z, _rm[q])) < 4) {
        s = rk === 0 ? B.asph : rk === 1 ? B.line : rk === 2 ? B.curb : B.dirt;
        u = rk === 3 ? B.dirt : B.stone;
        if (_rd[q] !== 5) _rc[k * 16 + i] = 1;
        if (Math.abs(Math.abs(_rrl[q]) - RL_RAIL) < .5) s = Rail.pal(this).rail;
      } else {
        rd = 0; const lf = _lf[q];
        if (lf === 1 && sl >= 3 && !_rk[q] && !_fl[q]) _rk[q] = 1;
        this._nc = _fl[q] || _pl[q];
        s = this.surf(x, z, h, sl, _bi[q], _mf[q * 2], _mf[q * 2 + 1], _rk[q], _sd[q], 0, lf, lf === 4 && _fq[q] <= reach, _se[q]);
        u = this._u;
        if (eco && !_pl[q] && h >= WL) {   // (what grows here is of the nature that covers it; an earthwork has its own ground)
          if (!_fl[q] || _ew[q]) { s = Eco.work(this, x, z, h, sl, _ew[q], _vg[q], _bi[q], s, 0); u = this._u; }
          _bi[q] = Eco.biome(T, x, z, _bi[q]);
        }
        if (rk === 4) { _rc[k * 16 + i] = 1; rd = 1; }
        if (tw && !rd && this.trod(s) && !T.penNear(x, z, 4) && Wood.dist(trl, x + .5, z + .5) < tw + hash2(x, z, 78) * .8) { tr = 1; s = this.trail(); }
      }
      _bw[q] = Eco.way(T, b0, _bi[q]);   // (the snow of a way here, and of a deck over it: Span.build)
      if (rd && !_pl[q] && _hs[q] >= WL && Eco.snowy(T, x, z, _bw[q])) snow[k * 16 + i] = 1;
      surf[k * 16 + i] = s; under[k * 16 + i] = u;
      _kp[k * 16 + i] = s === B.asph || s === B.line || rs || _rd[q] || _rb[q] ? Math.max(h, _rb[q]) + (_rd[q] === 5 && !_rb[q] ? 14 : KEEP) : tr ? h + 14 : 0;
    }
    {
      const wf = T.fallNear(X0 + 8, Z0 + 8);
      if (wf && X0 + 15 >= wf.x - 5 && X0 <= wf.x + 5) {
        for (let z = Math.max(Z0, wf.z - 2); z <= Math.min(Z0 + 15, wf.z + FALL_D - 1); z++) {
          for (let x = Math.max(X0, wf.x - 5); x <= Math.min(X0 + 15, wf.x + 5); x++) _kp[(z - Z0) << 4 | (x - X0)] = LSY;
        }
      }
    }
    _sc.fill(0); _ss.fill(0); _cl.fill(LSY); _sf.fill(0);
    for (let o = 0; o < 256; o++) {
      const q = ((o >> 4) + 1) * 18 + (o & 15) + 1; if (!_rc[o]) continue;
      let lo = _hf[q], hi = lo;
      for (const j of [-19, -18, -17, -1, 1, 17, 18, 19]) { const v = _hf[q + j]; if (v < lo) lo = v; else if (v > hi) hi = v; }
      if (hi - lo < .03) continue;
      const hc = _shc, h0 = _hf[q]; hc[19] = h0;
      for (const [j, k] of [[1, 20], [18, 37], [19, 38]]) hc[k] = Math.abs(_hf[q + j] - h0) > .5 ? h0 : _hf[q + j];
      const c = Shape.fit(hc, 19), y = Shape.y; _hs[q] = y;
      if (y < hmin) hmin = y; if (y + 1 > top) top = y + 1;
      if (c) {
        _sc[o] = Shape.id(this, surf[o], c);
        if (snow && snow[o]) { _sc[o] = surf[o]; _ss[o] = Shape.id(this, B.snow, c); if (y + 2 > top) top = y + 2; }
      }
    }
    for (let cy = 0; cy < LNCY; cy++) {
      const y0 = cy * 16;
      if (y0 + 16 <= hmin - 6) { chArr[cy] = B.stone; continue; }
      if (y0 >= top) { chArr[cy] = 0; continue; }
      const a = chArr[cy] = new Uint16Array(4096);
      for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
        const q = (k + 1) * 18 + i + 1, h = _hs[q], wl = Math.max(_pl[q], _wl[q]), s = surf[k * 16 + i], u = under[k * 16 + i], o = k << 4 | i, bi = _bi[q];
        const deep = u === B.rock ? B.rock : B.stone, wat = bi === 7 ? B.swater : _pl[q] ? B.water : this.wid(_se[q], wl - h), ice = frozen(bi, _pl[q]) ? wl - 1 : -1;
        if (_rk[q]) {
          const x = X0 + i, z = Z0 + k, off = 64 + Math.floor(vnoise(x / 37, z / 37, this.seed + 91) * 14 + hash2(x, z, 9) * 1.3), S = _lf[q] === 1 ? this.rfx().red : B.strata;
          for (let ly = 0; ly < 16; ly++) { const y = y0 + ly; a[ly << 8 | o] = y < h - 1 ? S[((y + off) / 3 | 0) % 12] : y < h ? s : y < wl ? (y === ice ? B.ice : wat) : 0; }
        } else {
          for (let ly = 0; ly < 16; ly++) { const y = y0 + ly; a[ly << 8 | o] = y < h - 6 ? deep : y < h - 1 ? u : y < h ? s : y === h && _sc[o] ? _sc[o] : y < wl ? (y === ice ? B.ice : wat) : 0; }
        }
        if (snow[o]) { const sy = _ss[o] ? h + 1 : h; if (sy >= y0 && sy < y0 + 16) a[(sy - y0) << 8 | o] = _ss[o] || B.snow; }
      }
    }
    if (slb) this._genSlabs(col, chArr, X0, Z0, slb);
    this._genCaves(col, chArr, X0, Z0, ntn);
    let mode = 0; // 0: raw, 1: made, 2: wild
    const put = (x, y, z, id, soft) => {
      const lx = x - X0, lz = z - Z0; if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 0 || y >= LSY) return;
      const c = lz << 4 | lx;
      if (mode === 2) { if (y < _kp[c] || y > _cl[c]) return; }
      else if (mode === 1 && id && y + 12 > _kp[c]) _kp[c] = y + 12;
      const a = this._arr(col, y >> 4), q = (y & 15) << 8 | c;
      if (soft && a[q]) return;
      a[q] = id;
    };
    this._genBuilt(col, X0, Z0, nrb, put, m => { mode = m; });
    mode = 2;
    this._genWild(col, X0, Z0, surf, pmax, put, m => { mode = m; });
    return this.foldGen(col);
  },
  // the mood of a stretch of the deep, a hundred cells or so long: { moss — how far the glowing moss spreads, den — how thick dripstone, crystals and glowing plants
  // stand (1 — as in the old caves) }. Bare dark rock and gardens of light take turns, so there is something to walk towards; a hall is dressed by its own kind
  _deepMood(cvs, x, z) {
    const s = this.seed, v = vnoise(x / 95, z / 95, s + 811), w = vnoise(x / 60, z / 60, s + 812); let den = .1 + 1.1 * clamp((w - .3) * 2.2, 0, 1), moss = (v - .46) * .9;
    for (const c of cvs) if (c.halls) for (const h of c.halls) if (Math.hypot(x - h.x, z - h.z) < h.R + 8) { den = .12; moss = Math.min(moss, HALL_BARE[h.kind] ? -.5 : .02); }
    return { den, moss };
  },
  // the middle of a passage of the deep stays bare: nothing hangs or stands within two cells of the line one walks along (c.ways), else a thick
  // stand of dripstone could shut it. → a mark for each of the 256 cells of a column
  _deepWay(cvs, X0, Z0) {
    const m = this._dway || (this._dway = new Uint8Array(256)); m.fill(0);
    for (const c of cvs) if (c.ways) for (const w of c.ways) for (let i = 3; i < w.length; i += 3) {
      const ax = w[i - 3], az = w[i - 1], ux = w[i] - ax, uz = w[i + 2] - az, l2 = ux * ux + uz * uz || 1; if (Math.min(ax, w[i]) > X0 + 19 || Math.max(ax, w[i]) < X0 - 3 || Math.min(az, w[i + 2]) > Z0 + 19 || Math.max(az, w[i + 2]) < Z0 - 3) continue;
      for (let o = 0; o < 256; o++) { const x = X0 + (o & 15) + .5 - ax, z = Z0 + (o >> 4) + .5 - az, t = clamp((x * ux + z * uz) / l2, 0, 1); if ((x - ux * t) ** 2 + (z - uz * t) ** 2 < 5.3) m[o] = 1; }
    }
    return m;
  },
  // the unevenness of the deep's walls round a column (18 × 18, a cell of margin): a share of the radius, then cells to add
  _deepWob(X0, Z0) {
    let w = this._wob; if (w && w.X === X0 && w.Z === Z0) return w; w = this._wob = w || new Float32Array(648); w.X = X0; w.Z = Z0;
    for (let q = 0; q < 324; q++) { const x = X0 - 1 + q % 18, z = Z0 - 1 + (q / 18 | 0); w[q] = .88 + .16 * vnoise(x / 11, z / 11, this.seed + 805) + .07 * vnoise(x / 4, z / 4, this.seed + 806); w[q + 324] = (hash2(x, z, this.seed + 807) - .5) * 1.4; }
    return w;
  },
  // Slabs of tilted rock (31_terrcrag.js): slb = [index of the point in the 18 × 18 field, the slab, the ground under it, its thickness upright, m, which slab, …].
  // The beds of a slab lie along its back, so its layers are counted down from the surface; the room under its front is cut out exactly
  // (no roughness of a cave wall: every cell of the plate keeps the plate beside it down to the foot) and has the ground of the place for a floor.
  _genSlabs(col, chArr, X0, Z0, slb) {
    const T = this.T, B = this.B, red = this.rfx().red;
    for (let j = 0; j < slb.length; j += 6) {
      const q = slb[j], f = slb[j + 1], g = slb[j + 2], i = q % 18 - 1, k = (q / 18 | 0) - 1; if (i < 0 || i > 15 || k < 0 || k > 15 || _rd[q] || _rb[q]) continue;
      const o = k << 4 | i, h = _hs[q], S = _lf[q] === 1 ? red : B.strata, cs = 1 / Math.sqrt(1 + f.tn * f.tn), x = X0 + i, z = Z0 + k, w = f.sd % 12 + vnoise(x / 31, z / 31, f.sd) * 3;
      const y1 = T.slabOpen(f, slb[j + 5]) ? Math.floor(_hf[q] - slb[j + 3]) : 0;   // the lowest cell of the plate
      for (let y = Math.max(1, g - 6); y < h; y++) { const brk = chArr[y >> 4], a = typeof brk === 'number' ? this._arr(col, y >> 4) : brk; a[(y & 15) << 8 | o] = y >= g && y < y1 ? 0 : S[((h - y) * cs / 2.4 + w | 0) % 12]; }
      if (y1 > g) { WL = _wl[q]; this._nc = 1; const s = this.surf(x, z, g, 0, _bi[q], slb[j + 4], 0, 0, _sd[q], 0, 0, 0), u = this._u; for (let y = g - 5; y < g; y++) this._arr(col, y >> 4)[(y & 15) << 8 | o] = y === g - 1 ? s : u; }
    }
  },
  // Where the roof of a cave falls in: over a cave there are four cells of rock at least, or the sky. A sphere cut under a slope left a crust of
  // one to three cells with holes in it, and stones that hung in the air between them. Which columns are open is told by the smooth shape of the walls
  // (with their roughness every column would answer for itself, and lone ones would stay), and a column with two open neighbours goes with
  // them. → 18 × 18 marks (a cell of margin), then the same marks with the lone columns: [q + 324]
  _caveFall(cvs, X0, Z0) {
    let lo = LSY, on = 0; for (let q = 0; q < 324; q++) if (_hs[q] < lo) lo = _hs[q];
    const m = this._cfall || (this._cfall = new Uint8Array(648)); m.fill(0);
    for (const c of cvs) { if (c.rock || c.cy) continue; const n = c.n, wob = c.deep ? this._deepWob(X0, Z0) : null;
      for (let j = 0; j < n.length; j += 4) { const x = n[j], y = n[j + 1], z = n[j + 2], r = n[j + 3], e = r * 1.14 + 1; if (y + e < lo - 4 || x + e < X0 || x - e > X0 + 16 || z + e < Z0 || z - e > Z0 + 16) continue;
        for (let q = 0; q < 324; q++) { if (m[q] || _fl[q] || _pl[q] || _lf[q] === 4 || _hs[q] < _wl[q]) continue; const ax = X0 - .5 + q % 18 - x, az = Z0 - .5 + (q / 18 | 0) - z, rr = wob ? r * wob[q] : r, v = rr * rr - ax * ax - az * az; if (v > 0 && y + Math.sqrt(v) >= _hs[q] - 4) m[q] = on = 1; } } }
    if (on) for (let q = 19; q < 305; q++) m[q + 324] = m[q] || (m[q - 1] + m[q + 1] + m[q - 18] + m[q + 18] > 1 ? 1 : 0);
    return m;
  },
  _genCaves(col, chArr, X0, Z0, ntn) {
    const T = this.T, B = this.B, ring = [], cvs = T.caves(X0 - 2, Z0 - 2, X0 + 17, Z0 + 17, []);
    if (cvs.length) {
      const wfb = T.gw >= FALL_BED_GW ? T.fallNear(X0 + 8, Z0 + 8) : null;   // the waterfall whose channel may cross this column: a cave leaves the bed under its water
      const R = this.rfx(), wtr = B.lake[2], tr = this.transp, fall = T.karsts && T.gw >= DEEP_GW ? this._caveFall(cvs, X0, Z0) : null; let c0 = LSY, c1 = 0, hot = 0;
      const shore = q => _hs[q - 18] < Math.max(_pl[q - 18], _wl[q - 18]) || _hs[q - 1] < Math.max(_pl[q - 1], _wl[q - 1]) || _hs[q + 1] < Math.max(_pl[q + 1], _wl[q + 1]) || _hs[q + 18] < Math.max(_pl[q + 18], _wl[q + 18]);   // open water beside a column
      for (const c of cvs) {
        const n = c.n; if (c.hot) hot = 1;
        const wob = c.deep ? this._deepWob(X0, Z0) : null;   // the walls of the deep swell and draw in along the passage, with a roughness of a cell: a share of the radius drawn for every column apart would tear a wide vault into a forest of pillars
        for (let j = 0; j < n.length; j += 4) {
          const x = n[j], y = n[j + 1], z = n[j + 2], r = n[j + 3], cy = c.cy ? c.cy[j >> 2] : 0, fy = cy ? y : y - r * .55;
          const bs = c.b ? c.b[j >> 2] : 0, br2 = bs * r * bs * r, bd = c.w && c.w[j >> 2] || (bs > .5 ? 4 : 2), bl = c.l && c.l[j >> 2] || Math.ceil(fy) - 1, bf = c.l && c.l[j >> 2] ? bl : fy;   // a basin: bs — its share of the radius, bd — its depth, bl — the level of its water, bf — the floor it is sunk into
          {
            const e = r * 1.14 + 1.5;
            if (!(x + e < X0 || x - e > X0 + 16 || z + e < Z0 || z - e > Z0 + 16)) {
              for (let s = 0; s < 4; s++) for (let k = 0; k < 16; k++) {
                const X = s === 0 ? X0 - 1 : s === 1 ? X0 + 16 : X0 + k, Z = s === 2 ? Z0 - 1 : s === 3 ? Z0 + 16 : Z0 + k;
                const ax = X + .5 - x, az = Z + .5 - z; if (ax * ax + az * az >= r * r * 1.3) continue;
                const q = (Z - Z0 + 1) * 18 + X - X0 + 1, kept = _fl[q] || _pl[q] || _lf[q] === 4;
                if (kept && !c.karst) continue;
                const rr = c.rock ? r : wob ? r * wob[q] + wob[q + 324] : r * (.86 + .28 * hash2(X, Z, c.sd + (j >> 2))), v = rr * rr - ax * ax - az * az;
                if (v <= 0) continue;
                const dy = cy ? cy - y : Math.sqrt(v), h = _hs[q];
                if (kept && Math.min(h - 1, Math.floor(y + dy)) > h - 7) continue;
                let wl = c.deep ? 0 : _wl[q], fl = fy;
                if (bs && rr * rr - v < br2) { fl = bf - bd * (1 - (rr * rr - v) / br2); wl = Math.max(wl, bl); }
                const ya = Math.max(2, wl, Math.ceil(Math.max(fl, y - dy))), yb = Math.min(h - 3, Math.floor(y + dy));
                if (yb >= ya && !c.rock) ring.push(s === 0 ? k << 4 : s === 1 ? k << 4 | 15 : s === 2 ? k : 240 | k, ya, yb);
              }
            }
          }
          if (x + r + 1 < X0 || x - r > X0 + 16 || z + r + 1 < Z0 || z - r > Z0 + 16) continue;
          for (let Z = Math.max(Z0, Math.floor(z - r - 1)); Z <= Math.min(Z0 + 15, Math.ceil(z + r)); Z++) {
            for (let X = Math.max(X0, Math.floor(x - r - 1)); X <= Math.min(X0 + 15, Math.ceil(x + r)); X++) {
              const q = (Z - Z0 + 1) * 18 + X - X0 + 1, o = (Z - Z0) << 4 | (X - X0);
              const kept = _fl[q] || _pl[q] || _lf[q] === 4 || (_kp[o] && _kp[o] < LSY);
              if (kept && !c.karst) continue;
              const rr = c.rock ? r : wob ? r * wob[q] + wob[q + 324] : r * (.86 + .28 * hash2(X, Z, c.sd + (j >> 2)));
              const v = rr * rr - (X + .5 - x) * (X + .5 - x) - (Z + .5 - z) * (Z + .5 - z);
              if (v <= 0) continue;
              const dy = cy ? cy - y : Math.sqrt(v), h = _hs[q], bed = wfb && X >= wfb.x - 5 && X <= wfb.x + 5 && Z >= wfb.z && Z < wfb.z + FALL_D ? wfb.top - 6 : LSY; let yb = Math.min(h - 1, Math.floor(y + dy), bed);
              if (fall && !c.rock && !cy && bed === LSY && yb >= h - 12) { if (fall[q + 324]) yb = h - 1; else if (yb >= h - 4) yb = h - 5; }
              let wl = c.deep ? 0 : _wl[q], fl = fy;   // (the deep is dry under the level of the sea: its rock is whole)
              if ((kept || c.deep && h < _wl[q]) && yb > h - 7) continue;
              if (bs && rr * rr - v < br2) { fl = bf - bd * (1 - (rr * rr - v) / br2); wl = Math.max(wl, bl); }
              const ya = Math.max(1, Math.ceil(Math.max(fl, y - dy)));
              // the rock beside open water stays whole: a passage of the deep that comes to the side of a river, a lake or a brook leaves a wall
              let g0 = LSY, g1 = 0; if (c.deep) for (const e of [-18, -1, 1, 18]) { const u = Math.max(_pl[q + e], _wl[q + e]); if (_hs[q + e] < u) { if (_hs[q + e] < g0) g0 = _hs[q + e]; if (u > g1) g1 = u; } }
              if (g1 > g0 && yb >= h - 4) continue;   // (and all the way down: a lip over the passage would hold the water by itself)
              for (let Y = ya; Y <= yb; Y++) {
                if (Y >= g0 && Y < g1) continue;
                const brk = chArr[Y >> 4]; if (brk === 0) continue;
                const a = typeof brk === 'number' ? this._arr(col, Y >> 4) : brk, i = (Y & 15) << 8 | o, id = a[i];
                if (!id || tr[id] === 2) continue;
                a[i] = Y < wl ? wtr : 0;
              }
              if (yb >= ya) {
                if (!c.rock) { if (ya < c0) c0 = ya; if (yb > c1) c1 = yb; }
                if (yb >= h - 2) _kp[o] = LSY;
              }
            }
          }
        }
      }
      let trd = null;
      for (const c of cvs) if (c.f && c.f.length && c.x1 >= X0 && c.x0 <= X0 + 16 && c.z1 >= Z0 && c.z0 <= Z0 + 16) {
        const f = c.f;
        for (let j = 0; j < f.length; j += 3) {
          const x = f[j], z = f[j + 2]; if (x + 4 < X0 || x - 4 > X0 + 16 || z + 4 < Z0 || z - 4 > Z0 + 16) continue;
          const yf = Math.ceil(f[j + 1]);
          for (let Z = Math.max(Z0, Math.floor(z - 3.5)); Z <= Math.min(Z0 + 15, Math.ceil(z + 3.5)); Z++) {
            for (let X = Math.max(X0, Math.floor(x - 3.5)); X <= Math.min(X0 + 15, Math.ceil(x + 3.5)); X++) {
              if ((X + .5 - x) * (X + .5 - x) + (Z + .5 - z) * (Z + .5 - z) > 12.3) continue;
              const o = (Z - Z0) << 4 | (X - X0), q = (Z - Z0 + 1) * 18 + X - X0 + 1;
              const held = _fl[q] || _pl[q] || (_kp[o] && _kp[o] < LSY) || fall && shore(q), sky = fall && !held && yf + 13 > _hs[q] - 4, top = _hs[q] - (held ? 8 : sky ? 0 : 2);   // (the headroom of a stair keeps the law of the roof too: four cells of rock, or the sky)
              if (sky) _kp[o] = LSY;
              if (c.deep && _lf[q] === 2 && _hs[q] < yf && _wl[q] < _hs[q]) for (let Y = Math.max(1, Math.floor(_hs[q]) - 2); Y < yf; Y++) { const a = this._arr(col, Y >> 4), i = (Y & 15) << 8 | o; if (!a[i] || tr[a[i]] === 2) a[i] = B.rock; }   // a causeway over the bed of a dry gorge
              for (let Y = yf - 2; Y < yf + 13 && Y < top; Y++) {
                if (Y < 1) continue;
                const a = this._arr(col, Y >> 4), i = (Y & 15) << 8 | o, id = a[i];
                if (Y < yf) { if (!id || tr[id] === 2) a[i] = B.rock; }
                else if (id && tr[id] !== 2) a[i] = 0;
              }
              (trd || (trd = new Set())).add(yf << 8 | o);
            }
          }
        }
      }
      const at = (o, Y) => { const brk = chArr[Y >> 4]; return typeof brk === 'number' ? brk : brk[(Y & 15) << 8 | o]; };
      const wr = (o, Y, id) => { this._arr(col, Y >> 4)[(Y & 15) << 8 | o] = id; };
      const gm = ring && !hot ? this.gfx().moss : null, pm = this.pm, sdm = this.seed + 783, dm = cvs.some(c => c.deep) ? this._deepMood(cvs, X0 + 8, Z0 + 8) : null, gz = dm ? dm.moss : gm ? T.glow(X0 + 8, Z0 + 8) * .22 : 0, den = dm ? dm.den : 1;
      const moss = (o, Y, k) => {
        const id = at(o, Y); if (!id || Y > _hs[((o >> 4) + 1) * 18 + (o & 15) + 1] - 3) return;
        const m = pm[id]; if (m !== MAT.stone && m !== MAT.dirt) return;
        const x = X0 + (o & 15), z = Z0 + (o >> 4), zn = vnoise((x + Y * .7) / 23, (z - Y * .4) / 23, sdm) + gz - .66;
        if (zn <= 0) return;
        if (hash2((x >> 1) + (Y >> 1) * 57, z >> 1, sdm + 1) < Math.min(.4, zn * 2.5 + .08) * k) wr(o, Y, gm[(hash2(x >> 6, z >> 6, sdm + 2) * 4) | 0]);
      };
      if (c1 >= c0) {
        // Collect crystal geode chambers & skylight shafts touching this column
        const geodes = [], skies = [], way = dm ? this._deepWay(cvs, X0, Z0) : null;
        for (const c of cvs) {
          if (c.geodes) for (const g of c.geodes) if (g[0] + g[3] + 2 >= X0 && g[0] - g[3] - 2 <= X0 + 16 && g[2] + g[3] + 2 >= Z0 && g[2] - g[3] - 2 <= Z0 + 16) geodes.push(g);
          if (c.sky && c.sky.length >= 3) {
            const sr = c.sky[2] + 3;
            if (c.sky[0] + sr >= X0 && c.sky[0] - sr <= X0 + 16 && c.sky[1] + sr >= Z0 && c.sky[1] - sr <= Z0 + 16) skies.push(c.sky);
          }
        }
        for (let o = 0; o < 256; o++) {
          const q = ((o >> 4) + 1) * 18 + (o & 15) + 1, h = _hs[q], x = X0 + (o & 15), z = Z0 + (o >> 4);
          let inGeode = -1;
          for (let gi = 0; gi < geodes.length; gi++) {
            const g = geodes[gi];
            if ((x - g[0]) * (x - g[0]) + (z - g[2]) * (z - g[2]) <= (g[3] + 1.5) * (g[3] + 1.5)) { inGeode = g[4]; break; }
          }
          let nearSky = false;
          for (let si = 0; si < skies.length; si++) {
            const sk = skies[si], sd2 = (x - sk[0]) * (x - sk[0]) + (z - sk[1]) * (z - sk[1]);
            if (sd2 >= (sk[2] - 1.5) * (sk[2] - 1.5) && sd2 <= (sk[2] + 2.2) * (sk[2] + 2.2)) { nearSky = true; break; }
          }
          for (let Y = Math.max(2, c0); Y <= Math.min(c1, h - 2); Y++) {
            if (at(o, Y) || (trd && trd.has(Y << 8 | o)) || (way && way[o])) continue;
            const dn = at(o, Y - 1), up = at(o, Y + 1), r0 = hash2(x + Y * 57, z, this.seed + 601), r = dm ? (r0 < .5 ? Math.min(.5, r0 / den) : Math.max(.5, 1 - (1 - r0) / den)) : r0;
            if (dn && tr[dn] !== 2) {
              if (inGeode >= 0 && r < .42) {
                const cid = r < .12 ? B.bio[(inGeode * 2 + (r * 30 | 0)) % 8] : R.crys[inGeode % 3];
                const len = 1 + ((r * 1e4) % 4 | 0);
                for (let k = 0; k < len && !at(o, Y + k); k++) wr(o, Y + k, k === len - 1 && r < .22 ? B.bio[(inGeode + 3) % 8] : cid);
              } else if (r < .04) {
                wr(o, Y, B.bio[(hash2(x >> 3, z >> 3, this.seed + 602) * 8) | 0]);
                if (r < .018 && !up) wr(o, Y + 1, B.bio[(r * 2000) | 0]);
              } else if (r < .075) {
                const id = R.crys[(hash2(x >> 4, z >> 4, this.seed + 603) * 3) | 0], n = 1 + ((r * 1e4) % 4 | 0);
                for (let k = 0; k < n && !at(o, Y + k); k++) wr(o, Y + k, id);
              } else if (r < .145) {
                // Stalagmites & full floor-to-ceiling limestone columns where cave roof lies within 11 cells!
                let ceilD = 0;
                for (let k = 1; k <= 11 && Y + k < LSY; k++) if (at(o, Y + k)) { ceilD = k; break; }
                if (ceilD >= 5 && r < .092) {
                  for (let k = 0; k < ceilD; k++) wr(o, Y + k, (k === 0 || k === ceilD - 1) ? B.rock : B.stone);
                } else {
                  const n = 1 + ((r * 1e4) % 5 | 0);
                  for (let k = 0; k < n && !at(o, Y + k); k++) wr(o, Y + k, k === 0 ? B.rock : B.stone);
                }
              } else if (!hot && r > .965) {
                wr(o, Y, r > .985 ? B.gcap : B.cap3[(r * 900 | 0) % 3]);
              } else if (hot && r < .08) wr(o, Y - 1, R.lava);
            } else if (up && tr[up] !== 2) {
              if (inGeode >= 0 && r > .62) {
                const cid = r > .88 ? B.bio[(inGeode + 2) % 8] : R.crys[inGeode % 3];
                const len = 1 + ((r * 1e4) % 4 | 0);
                for (let k = 0; k < len && !at(o, Y - k) && Y - k > c0; k++) wr(o, Y - k, cid);
              } else if (nearSky && !hot && r > .68) {
                // Lush hanging skylight & grotto vines with occasional glowing biolume blossom tips
                const vlen = 2 + ((r * 1e4) % 7 | 0);
                for (let k = 0; k < vlen && !at(o, Y - k) && Y - k > c0; k++) wr(o, Y - k, k === vlen - 1 && r > .91 ? B.bio[1] : B.leaf[1]);
              } else if (r > .85) {
                const n = 1 + ((r * 1e4) % 5 | 0);
                for (let k = 0; k < n && !at(o, Y - k) && Y - k > c0; k++) wr(o, Y - k, k === n - 1 && r > .965 ? B.bio[6] : B.rock);
              }
            }
          }
        }
      }
      if (c1 >= c0) this._genHalls(cvs, X0, Z0, at, wr);   // (32_land_hall.js)
      if (gm) {
        for (let i = 0; i < ring.length; i += 3) for (let Y = ring[i + 1]; Y <= ring[i + 2]; Y++) moss(ring[i], Y, 1);
        if (c1 >= c0) for (let o = 0; o < 256; o++) {
          for (let Y = Math.max(2, c0), e = Math.min(c1, _hs[((o >> 4) + 1) * 18 + (o & 15) + 1] - 3); Y <= e; Y++) {
            if (at(o, Y)) continue;
            moss(o, Y - 1, .4); moss(o, Y + 1, 1);
            if (o & 15) moss(o - 1, Y, 1); if ((o & 15) < 15) moss(o + 1, Y, 1);
            if (o >> 4) moss(o - 16, Y, 1); if ((o >> 4) < 15) moss(o + 16, Y, 1);
          }
        }
      }
    }
    if (ntn) Tunnel.draw(this, col, X0, Z0, _kp);
  },
  _genBuilt(col, X0, Z0, nrb, put, setMode) {
    const T = this.T, B = this.B, lot = this.lot, lk = T.link, X1 = X0 + 15, Z1 = Z0 + 15;
    if (this.opt.hole && X1 >= 0 && X0 < lot.sx && Z1 >= 0 && Z0 < lot.sz) {
      for (let z = Math.max(Z0, 0); z <= Math.min(Z1, lot.sz - 1); z++) {
        for (let x = Math.max(X0, 0); x <= Math.min(X1, lot.sx - 1); x++) for (let y = this.ly; y < LSY; y++) put(x, y, z, 0);
      }
    } else if (X1 >= 0 && X0 < lot.sx && Z1 >= 0 && Z0 < lot.sz) {
      const lb = lot.blk, lm = this.lotMap, ly0 = this.ly;
      for (let z = Math.max(Z0, 0); z <= Math.min(Z1, lot.sz - 1); z++) {
        for (let x = Math.max(X0, 0); x <= Math.min(X1, lot.sx - 1); x++) {
          for (let y = 0; y < lot.sy; y++) put(x, y + ly0, z, lm[lb[(y * lot.sz + z) * lot.sx + x]]);
        }
      }
    }
    if (Z1 >= 0 && Z0 < SLOT && T.built(Math.floor(X0 / SLOT))) {
      const sl = this.slot(Math.floor(X0 / SLOT)), lw = this.slotWorld(sl), lr = lw.r, lo = lw.o, lm = sl.map, ly0 = this.ly, ax = sl.x0;
      for (let z = Math.max(Z0, 0); z <= Math.min(Z1, lw.sz - 1); z++) {
        for (let x = Math.max(X0, ax); x <= Math.min(X1, ax + lw.sx - 1); x++) {
          const q = z * lw.sx + x - ax; let y = 0;
          for (let i = lo[q], e = lo[q + 1]; i < e; i++) for (const y1 = lr[i * 2], id = lm[lr[i * 2 + 1]]; y < y1; y++) put(x, y + ly0, z, id);
          for (; y < lw.sy; y++) put(x, y + ly0, z, 0);
        }
      }
    }
    setMode(1);
    const inHome = X0 >= -64 && X1 <= T.lx + 64 && Z0 >= -24 && Z1 <= T.lz + 64;
    if (!inHome) { Settle.keep(this, X0, Z0, _kp, KEEP, _sf); Air.keep(this, X0, Z0, _kp, _cl); Port.keep(this, X0, Z0, _kp); }
    {
      const mb = T.moor() && T.moor().box;
      if (mb && X1 >= mb[0] && X0 <= mb[2] && Z1 >= mb[1] && Z0 <= mb[3]) {
        for (let z = Math.max(Z0, mb[1]); z <= Math.min(Z1, mb[3]); z++) {
          for (let x = Math.max(X0, mb[0]); x <= Math.min(X1, mb[2]); x++) {
            const o = (z - Z0) << 4 | (x - X0); if (_kp[o] < WL0 + 16) _kp[o] = WL0 + 16;
          }
        }
      }
    }
    if (col.vq || Lava.pic) Lava.draw(this, X0, Z0, put, (i, k) => (Z0 + k >= 0 && Z0 + k < SLOT) || _kp[k << 4 | i] ? -1 : _hs[(k + 1) * 18 + i + 1]);
    Rail.draw(this, X0, Z0, put, (k, i) => {
      const q = (k + 1) * 18 + i + 1;
      return _rtn[q] ? [_rtl[q], _rtt[q], _rtr[q], Math.floor(_rtn[q]), 1]
        : _rd[q] === 7 && _rg[q] && _rr[q] ? [_rl[q], _rt[q], _rr[q], _hs[q], 0] : null;
    });
    if (nrb) Span.draw(this, X0, Z0, put);
    if (Z0 <= ROAD.side0 + 3 && Z1 >= ROAD.side0 + 3) {
      for (let x = Math.ceil((X0 - 36) / 64) * 64 + 32; x <= X1 + 4; x += 64) {
        const z = ROAD.side0 + 3;
        if (!(T.flatAt(x, z) > .999) || T.road(x, z) !== 2 || T.joins(x, z)) continue;
        for (let y = LG; y < LG + 24; y++) put(x, y, z, B.metal);
        for (let k = 1; k <= 4; k++) put(x, LG + 23, z + k, B.metal);
        put(x, LG + 22, z + 4, B.glow); put(x, LG + 22, z + 3, B.glow);
      }
    }
    if ((T.isl || T.rv) && Z1 >= ROAD.side0 - 1 && Z0 <= ROAD.side1 + 1 && (T.brg(X0) || T.brg(X1))) {
      for (let x = X0; x <= X1; x++) {
        if (!T.brg(x)) continue;
        const trkB = (T.gw | 0) >= 123 && T.trk(x);
        const bz0 = trkB ? ROAD.c - 15 : ROAD.side0 - 1, bz1 = trkB ? ROAD.c + 15 : ROAD.side1 + 1;
        for (let z = Math.max(Z0, bz0); z <= Math.min(Z1, bz1); z++) {
          const q = (z - Z0 + 1) * 18 + x - X0 + 1; if (_fl[q]) continue;
          const rail = z === bz0 || z === bz1, rs = rail ? 3 : T.road(x, z);
          const pile = trkB
            ? (x & 15) < 2 && (z === bz0 + 2 || z === bz1 - 2 || z === ROAD.c)
            : (x & 31) < 2 && (z === ROAD.side0 + 2 || z === ROAD.side0 + 3 || z === ROAD.side1 - 2 || z === ROAD.side1 - 3 || Math.abs(z - ROAD.c) < 1);
          put(x, LG - 1, z, trkB ? B.plank : rs === 1 ? B.asph : rs === 2 ? B.walk : rs === 4 ? B.line : B.curb);
          put(x, LG - 2, z, trkB ? B.rail : B.stone); if (!trkB) put(x, LG - 3, z, B.stone);
          for (let y = LG; y < LG + 12; y++) put(x, y, z, 0);
          _kp[(z - Z0) << 4 | x - X0] = LG + KEEP;
          if (rail) { const rid = trkB ? B.rail : B.metal; put(x, LG + 3, z, rid); if ((x & 3) === 0) for (let y = LG; y < LG + 3; y++) put(x, y, z, rid); }
          if (pile) for (let y = Math.max(0, _hs[q] - 1); y < LG - (trkB ? 2 : 3); y++) put(x, y, z, trkB ? B.rail : B.stone);
        }
      }
    }
    const F = T.fer;
    if (F && Z1 >= ROAD.side0 - 3 && Z0 <= ROAD.side1 + 3) for (const [qx, d] of [[F.xi, -F.e], [F.xm, F.e]]) {
      if (qx < X0 - 3 || qx > X1 + 3) continue;
      const sign = this.bid(MAT.fabric, '#3a7fa8');
      for (let z = ROAD.side0 - 2; z <= ROAD.side1 + 2; z++) {
        for (let y = WL0 - 6; y < LG - 1; y++) put(qx, y, z, B.stone);
        put(qx, LG - 1, z, z >= ROAD.side0 && z <= ROAD.side1 ? B.line : B.stone);
        if (z === ROAD.side0 - 1 || z === ROAD.side0 || z === ROAD.side1 || z === ROAD.side1 + 1) { put(qx, LG, z, B.stone); put(qx, LG + 1, z, B.metal); }
      }
      const px = qx + d * 3, pz = ROAD.side1 - 2;
      for (let y = LG; y < LG + 10; y++) put(px, y, pz, B.metal);
      for (let y = LG + 6; y < LG + 10; y++) for (let k = -2; k <= 2; k++) put(px, y, pz + k, y === LG + 8 && k ? B.line : sign);
    }
    if (lk && X1 >= lk.hs - 8 && X0 <= lk.hs + 9 && Z0 <= ROAD.side1 && Z1 >= ROAD.side0 - 4) {
      const x = lk.hs, z = ROAD.side0 - 1, k = B.metal, g = this.bid(MAT.glass, '#bfe3f2');
      const sign = this.bid(MAT.fabric, '#3a7fa8'), wood = this.bid(MAT.wood, '#a47b52');
      const box = (x0, y0, z0, x1, y1, z1, id) => {
        for (let Y = y0; Y <= y1; Y++) for (let Z = z0; Z <= z1; Z++) for (let X = x0; X <= x1; X++) put(X, LG + Y, Z, id);
      };
      box(x - 6, -2, z - 2, x + 6, -1, z, B.walk); box(x - 6, 0, z - 2, x + 6, 13, z, 0);
      box(x - 5, 0, z - 1, x - 5, 11, z - 1, k); box(x + 5, 0, z - 1, x + 5, 11, z - 1, k);
      box(x - 4, 2, z - 1, x + 4, 10, z - 1, g); box(x - 5, 12, z - 1, x + 5, 12, z + 2, k);
      box(x - 3, 1, z, x + 3, 1, z, wood); box(x - 3, 0, z, x - 3, 0, z, k); box(x + 3, 0, z, x + 3, 0, z, k);
      for (const zz of [z + 1, ROAD.z1 + 2]) { box(x + 8, 0, zz, x + 8, 13, zz, k); box(x + 8, 11, zz, x + 9, 13, zz, sign); }
    }
    const wk = T.walk;
    if (wk && X1 >= wk.x - 7 && X0 <= wk.x + 7 && Z1 >= wk.z0 && Z0 <= wk.z1) {
      const hAt = (x, z) => _hs[(z - Z0 + 1) * 18 + x - X0 + 1];
      for (let z = Math.max(Z0, wk.z0); z <= Math.min(Z1, wk.z1); z++) {
        const hd = wk.head && z > wk.z1 - 9, hw = hd ? 6 : 3;
        for (let x = Math.max(X0, wk.x - hw); x <= Math.min(X1, wk.x + hw); x++) {
          const h = hAt(x, z), edge = Math.abs(x - wk.x) === hw, over = h < LG - 3;
          put(x, LG - 1, z, B.plank); for (let y = LG; y < LG + 10; y++) put(x, y, z, 0);
          if (over && edge) {
            if (z % 4 === 0) for (let y = LG; y < LG + 3; y++) put(x, y, z, B.rail);
            put(x, LG + 3, z, B.rail);
            if (z % 8 === 0) for (let y = Math.max(0, h); y < LG - 1; y++) put(x, y, z, B.rail);
          }
        }
      }
    }
    const hp = T.hutPlan();
    if (hp) {
      const R = hp.rot, hb = T.hutBox(), bx0 = Math.max(X0, hb[0]), bx1 = Math.min(X1, hb[2]), bz0 = Math.max(Z0, hb[1]), bz1 = Math.min(Z1, hb[3]);
      const fy = hp.fy, wood = this.bid(MAT.wood, '#7a5a3a'), wood2 = this.bid(MAT.wood, '#8a6a48');
      const rf = this.bid(MAT.roof, '#4a5a52'), gl = this.bid(MAT.glass, '#bfe3f2'), hx = hp.hx, hz = hp.hz, way = hp.cliff || hp.way, ber = !hp.cliff;
      for (let z = bz0; z <= bz1; z++) for (let x = bx0; x <= bx1; x++) {
        const u = R ? hp.x + z - R.oz : x, w = R ? (x - R.ox) * R.e : z;
        const h = _hs[(z - Z0 + 1) * 18 + x - X0 + 1], ax = Math.abs(u - hp.x), dx = u - hx, dz = w - hz;
        if (way && ax <= 3 && w >= hp.s0 && w <= hp.w1) {
          const y = hp.way ? fy : Math.max(fy, LG - 1 - (w - hp.s0)), door = u === hp.x + 3 && dz >= 4 && dz <= 6;
          if (h <= y) {
            put(x, y, z, B.plank); for (let Y = y + 1; Y < y + 11; Y++) put(x, Y, z, 0);
            if (ax === 3 && !door) {
              if (w % 4 === 0) for (let Y = y + 1; Y < y + 4; Y++) put(x, Y, z, B.rail);
              put(x, y + 4, z, B.rail);
              if (w % 8 === 0) for (let Y = Math.max(0, h); Y < y; Y++) put(x, Y, z, B.rail);
            }
          }
        }
        if (!way && u === hp.x + 3 && dz >= 4 && dz <= 6) for (let Y = LG; Y < LG + 8; Y++) put(x, Y, z, 0);
        if (dx >= 0 && dx <= 12 && dz >= 0 && dz <= 10) {
          const wall = dx === 0 || dx === 12 || dz === 0 || dz === 10, corner = (dx === 0 || dx === 12) && (dz === 0 || dz === 10);
          put(x, fy, z, B.plank);
          if (corner || (dx === 6 && (dz === 0 || dz === 10))) for (let Y = Math.max(0, h); Y < fy; Y++) put(x, Y, z, B.rail);
          for (let Y = fy + 1; Y <= fy + 8; Y++) {
            let id = 0;
            if (wall) {
              id = corner ? wood : (Y - fy) & 1 ? wood : wood2;
              if (dx === 0 && dz >= 4 && dz <= 6 && Y <= fy + 7) id = 0;
              else if (dz === 10 && dx >= 2 && dx <= 4 && Y <= fy + 7) id = 0;
              else if (Y >= fy + 4 && Y <= fy + 6 && ((dz === 10 && dx >= 7 && dx <= 10) || (dx === 12 && dz >= 3 && dz <= 7))) id = gl;
            }
            put(x, Y, z, id);
          }
          if (!wall) {
            if (dx >= 9 && dz <= 2) { put(x, fy + 1, z, wood2); put(x, fy + 2, z, wood2); if (dx === 10 && dz === 1) put(x, fy + 3, z, wood); }
            else if (dz === 9 && dx >= 6 && dx <= 11) put(x, fy + 2, z, B.plank);
          }
        }
        if (dx >= -1 && dx <= 13 && dz >= -1 && dz <= 11) {
          const r = Math.min(dx + 1, 13 - dx), y = fy + 9 + Math.min(r, 7) * .7 | 0;
          put(x, y, z, rf);
          if (dz === 0 || dz === 10) for (let Y = fy + 9; Y < y; Y++) put(x, Y, z, wood2);
        }
        if (dx >= 0 && dx <= 12 && dz >= 11 && dz <= 14) {
          put(x, fy, z, B.plank); const e = dz === 14 || dx === 0 || (dx === 12 && !ber);
          if (e) {
            put(x, fy + 3, z, B.rail);
            if ((dx & 3) === 0 || dz === 14 && dx === 12) {
              for (let Y = fy + 1; Y < fy + 3; Y++) put(x, Y, z, B.rail);
              for (let Y = Math.max(0, h); Y < fy; Y++) put(x, Y, z, B.rail);
            }
          }
          if (dz === 14 && (dx === 3 || dx === 9)) for (let Y = fy + 4; Y < fy + 9; Y++) put(x, Y, z, B.twig);
        }
        if (ber && dx >= 13 && dx <= 26 && dz >= -2 && dz <= 16) {
          if (dx <= 14 && dz >= 0 && dz <= 14) {
            put(x, fy, z, B.plank);
            if (dx === 14 && (dz & 7) === 0) for (let Y = Math.max(0, h); Y < fy; Y++) put(x, Y, z, B.rail);
          }
          if (dx === 25 && (dz === 0 || dz === 7 || dz === 14)) for (let Y = Math.max(0, h); Y <= fy + 5; Y++) put(x, Y, z, wood);
          if (dx >= 14) put(x, fy + 8 - ((dx - 13) >> 2), z, rf);
          if (dx === 13 && dz === 5) put(x, fy + 5, z, B.glow);
        }
      }
    }
    if (T.cliff) {
      const g2 = (x, z) => _hs[(z - Z0 + 1) * 18 + x - X0 + 1];
      const kp = (x, z, y) => { const o = (z - Z0) << 4 | (x - X0); if (_kp[o] < y) _kp[o] = y; };
      for (const s of T.stairs(X0, Z0, X1, Z1, [])) StairGen.draw(this, s, X0, Z0, X1, Z1, put, g2, kp);
    }
    {
      const g2 = (x, z) => { const q = (z - Z0 + 1) * 18 + x - X0 + 1; WL = _wl[q]; return _hs[q]; };
      const kp = (x, z, y) => { const o = (z - Z0) << 4 | (x - X0); if (_kp[o] < y) _kp[o] = y; };
      for (const r of T.rents(X0, Z0, X1, Z1, [])) RentGen.draw(this, r, X0, Z0, X1, Z1, put, g2, kp);
      if (!inHome) {
        for (const r of T.lifts(X0, Z0, X1, Z1, [])) SkiGen.draw(this, r, X0, Z0, X1, Z1, put, g2, kp);
        for (const r of T.mills(X0, Z0, X1, Z1, [])) MillGen.draw(this, r, X0, Z0, X1, Z1, put, g2, kp);
      }
    }
  },
  _genWild(col, X0, Z0, surf, pmax, put, setMode) {
    const T = this.T, B = this.B, X1 = X0 + 15, Z1 = Z0 + 15;
    const inHome = X0 >= -64 && X1 <= T.lx + 64 && Z0 >= -24 && Z1 <= T.lz + 64;
    this.trees(X0, Z0, X1, Z1, put);
    const gh = (x, z) => { const q = (z - Z0 + 1) * 18 + x - X0 + 1; WL = _wl[q]; return _hs[q]; };
    for (const p of T.props(X0, Z0, X1, Z1, [])) this.propDraw(p, X0, Z0, X1, Z1, put, gh);
    const kp = (x, z, y) => { const o = (z - Z0) << 4 | (x - X0); if (_kp[o] < y) _kp[o] = y; };
    if (!inHome) {
      for (const l of T.lairs(X0, Z0, X1, Z1, [])) this.lairDraw(l, X0, Z0, X1, Z1, put, gh, kp);
      for (const q of T.pens(X0, Z0, X1, Z1, [])) Pen.draw(this, q, X0, Z0, X1, Z1, put, gh, kp);
      for (const o of Odds.over(T, X0, Z0, X1, Z1, [])) Odds.draw(this, o, X0, Z0, X1, Z1, put, gh, kp);
    } else {
      for (const l of T.lairs0(X0, Z0, X1, Z1, [])) this.lairDraw(l, X0, Z0, X1, Z1, put, gh, kp);
    }
    const FF = this.ffx(), FM = Farm.pal(this).set;
    for (const p of T.unders(X0, Z0, X1, Z1, [])) Sp.under(this, p, X0, Z0, X1, Z1, put, gh);
    const reed = (x, z, h, r, g) => {
      const t = Math.max(h, WL) + 3 + (r * 1000 & 7);
      for (let y = h; y < t; y++) put(x, y, z, B.reed);
      if ((r * 100 & 7) < 3) { const c = g || B.cat; put(x, t, z, c); put(x, t + 1, z, c); }
    };
    const BIO = B.bio, sdg = this.seed + 777, GF = this.gfx(), sdb = this.seed + 787;
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const q = (k + 1) * 18 + i + 1, h = _hs[q], x = X0 + i, z = Z0 + k, s = surf[k * 16 + i], r = hash2(x, z, this.seed + 201), bi = _bi[q];
      if ((_fl[q] && !_sf[k * 16 + i]) || _kp[k * 16 + i]) continue;   // (levelled ground takes no cover of the land but that of a place: 33_meet.js)
      WL = _wl[q];
      if (h < WL + 2) {
        if (_pl[q]) continue;
        const dep = WL - h, cl = vnoise(x / 9, z / 9, this.seed + 301), gr = (x >> 5 ^ z >> 5 ^ this.seed) & 1;
        if (bi === 7) {
          if (dep > 0 && r < .03) put(x, WL - 1, z, B.wleaf[1]);
          else if (dep <= 3 && r < (cl > .5 ? .2 : .04)) reed(x, z, h, r, BIO[1]);
        } else if (GF && _se[q] && dep >= 4 && dep <= 44 && this.seabed(x, z, h, dep, r, sdb, T.glow(x, z), GF, put)) ;
        else if (_se[q]) {
          if (dep > 5 && cl > .6 && r < .04) {
            const L = Math.min(dep - 3, 2 + (r * 400 & 3));
            for (let y = 0; y < L; y++) put(x, h + y, z, y === L - 1 && gr ? BIO[2] : B.kelp);
          } else if (dep <= 0 && r < .006) put(x, h, z, r < .003 ? B.shell : B.dot, true);
        } else if (bi !== 1 && bi !== 2) {
          const g = GF && dep >= 2 && dep <= 14 ? T.glow(x, z) : 0;
          if (GF && dep >= 2 && dep <= 14 && (g > 0 || gr) && r > .6 && r < .68 + g * .1 && vnoise(x / 11, z / 11, sdb + 4) + g * .3 > .6) {
            const n = 1 + (r * 1000 & 1) + (dep > 4 ? 1 : 0);
            for (let y = 0; y < n; y++) put(x, h + y, z, BIO[y === n - 1 ? 1 : 7]);
          } else if (dep <= 3 && cl > .57 && r < (cl - .57) * 1.6) reed(x, z, h, r, gr ? BIO[0] : 0);
          else if (dep > 0 && dep <= 7 && cl < .42 && r < .022) {
            put(x, WL - 1, z, B.lily);
            if (r < .005) put(x, WL, z, gr ? BIO[r < .0025 ? 6 : 4] : B.flower[r < .0025 ? 4 : 3], true);
          }
        }
        continue;
      }
      if (FM && FM.has(s)) { Farm.plant(this, x, z, h, r, put); continue; }
      const ck = FF.k.get(s);
      if (ck) {
        if (ck === 1 || ck === 2) {
          if ((x & 7) !== 7 && r < .5) {
            const hh = (ck === 1 ? 3 : 2) + (r * 100 & 1), st = ck === 1 ? FF.wheat : FF.rye;
            for (let j = 0; j < hh; j++) put(x, h + j, z, st, true);
            put(x, h + hh, z, ck === 1 ? FF.ear : FF.rear, true);
          }
        } else if (ck === 3) {
          if (x % 3 === 0 && (z + (x & 1)) % 3 === 0 && r < .85) {
            const hh = 5 + (r * 100 & 1);
            for (let j = 0; j < hh; j++) put(x, h + j, z, B.stem, true);
            put(x, h + hh, z, FF.sun, true); put(x + 1, h + 2 + (r * 50 & 1), z, B.tuft, true);
            if (r < .3) put(x, h + hh, z - 1, FF.sunc, true);
          }
        } else if (ck === 4) {
          if (x % 5 < 2 && r < .85) {
            put(x, h, z, FF.lav, true); put(x, h + 1, z, r < .7 ? FF.lavf : FF.lav, true);
            if (r < .25) put(x, h + 2, z, FF.lavf, true);
          }
        } else if (ck === 5) { if (x % 3 === 0) put(x, h, z, FF.ridge, true); }
        else if (hash2(x >> 3, z >> 3, this.seed + 313) < .05 && (x & 7) < 3 && (z & 7) < 3 && (x >> 4) === ((x + 2) >> 4)) {
          put(x, h, z, FF.hay, true); put(x, h + 1, z, FF.hay, true);
          if ((x & 7) === 1) put(x, h + 2, z, FF.hay, true);
        } else if (r < .05) { put(x, h, z, B.stem, true); put(x, h + 1, z, B.flower[r < .025 ? 4 : 2], true); }
        continue;
      }
      if (s === B.fgrass || (bi && s === B.bg[bi] && bi !== 2 && bi !== 6 && bi !== 8)) {
        const tn = vnoise(x / 230, z / 230, this.seed + 131);
        if (tn > .6) {
          const tt = sstep(.6, .72, tn);
          if (r > .2 && r < .2 + tt * .3) { put(x, h, z, FF.moss, true); continue; }
          if (r > .56 && r < .56 + tt * .05) { put(x, h, z, B.stem, true); put(x, h + 1, z, B.tuft, true); continue; }
        }
      }
      if (r > .1 && (s === B.grass || s === B.sgrass || s === B.pgrass || s === B.agrass || s === B.tgrass)) {
        const mg = vnoise(x / 23, z / 23, this.seed + 311) - (s === B.tgrass ? .61 : .56);
        if (mg > 0 && r < .1 + mg * 2.4) {
          const id = s === B.sgrass ? B.dry2 : s === B.agrass ? FF.dryg : FF.tall, hh = 1 + ((r * 977 | 0) % 3);
          for (let j = 0; j < hh; j++) put(x, h + j, z, j && j === hh - 1 && s !== B.sgrass ? FF.tall2 : id, true);
          continue;
        }
        if (s !== B.sgrass && r > .9) {
          const fd = vnoise(x / 31, z / 31, this.seed + 312) - .62;
          if (fd > 0 && r < .9 + fd * .3) {
            put(x, h, z, B.stem, true);
            put(x, h + 1, z, B.flower[Math.floor(vnoise(x / 97, z / 97, this.seed + 314) * 9) % 6], true);
            continue;
          }
        }
      }
      const rg = hash2(x, z, sdg);
      if (rg < .25 && s !== B.rock && s !== B.sand || rg < .028) {
        const gd = vnoise(x / 19, z / 19, sdg) - (s === B.fgrass || bi === 8 || bi === 7 ? .42 : .52);
        const u = rg * 4.0, k2 = (rg * 9973 | 0) & 7;
        if (gd > 0 && u < gd * (bi === 8 ? 5 : 3.2)) {
          const stalk = (st, n, top) => { for (let j = 0; j < n; j++) put(x, h + j, z, st, true); put(x, h + n, z, top, true); };
          if (s === B.fgrass) { if (k2 < 4) put(x, h, z, BIO[7], true); else stalk(B.dot, 1 + (k2 & 1), BIO[k2 & 2 ? 1 : 0]); }
          else if (s === B.grass) stalk(B.stem, 1 + (k2 & 1), BIO[k2 & 4 ? 6 : 2]);
          else if (s === B.tgrass) { if (k2 < 2) put(x, h, z, BIO[7], true); else stalk(B.stem, 1 + (k2 & 1), BIO[k2 & 4 ? 3 : 4]); }
          else if (s === B.snow) { if (bi === 1) stalk(B.leaf[2], 1, BIO[6]); }
          else if (s === B.agrass) stalk(B.dot, 1 + (k2 & 1), BIO[k2 & 4 ? 1 : 5]);
          else if (s === B.pgrass) stalk(B.stem, 1, BIO[k2 & 4 ? 6 : 4]);
          else if (s === B.sgrass) stalk(B.dry2, 2 + (k2 & 1), BIO[5]);
          else if (s === B.wgrass) { if (k2 < 5) put(x, h, z, BIO[7], true); else stalk(B.dot, 1, BIO[k2 & 1 ? 3 : 1]); }
          else if (s === B.myc) { if (k2 < 2) put(x, h, z, BIO[3], true); else stalk(B.dot, 1 + (k2 & 3), BIO[k2 & 4 ? 0 : 3]); }
          else if (s === B.sand && bi === 2) stalk(B.dry, 1, BIO[5]);
          else if (s === B.rock || s === B.stone) put(x, h, z, BIO[7], true);
          continue;
        }
      }
      if (s === B.grass || s === B.tgrass) {
        if (r < .014) { put(x, h, z, B.stem, true); put(x, h + 1, z, B.flower[Math.floor(hash2(x, z, 5) * 6)], true); }
        else if (r < .075) { const tf = r < .045 ? B.tuft : B.stem; put(x, h, z, tf, true); if (r < .026) put(x, h + 1, z, tf, true); }
      } else if (s === B.fgrass || s === B.myc) {
        if (r < (s === B.myc ? .01 : .004)) {
          put(x, h, z, B.dot, true); put(x, h + 1, z, B.dot, true);
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) put(x + a, h + 2, z + b, (a + b) & 1 ? B.cap : B.dot, true);
          put(x, h + 3, z, B.cap, true);
        } else if (r < (s === B.myc ? .012 : .04)) put(x, h, z, s === B.myc ? B.cap3[1] : B.stem, true);
      } else if (s === B.rock && r < .0018) {
        const rr = 2 + Math.floor(hash2(x, z, 9) * 4);
        for (let a = -rr; a <= rr; a++) for (let b = -rr; b <= rr; b++) for (let c = -1; c <= rr; c++) {
          if (a * a + b * b + c * c * 1.6 <= rr * rr) put(x + a, h + c, z + b, B.stone, true);
        }
      } else if (s === B.sand && bi === 2) {
        if (r < .004) put(x, h, z, B.dry, true);
        else if (r < .0052) {
          const rr = 1 + Math.floor(hash2(x, z, 9) * 3);
          for (let a = -rr; a <= rr; a++) for (let b = -rr; b <= rr; b++) for (let c = -1; c <= rr; c++) {
            if (a * a + b * b + c * c * 1.6 <= rr * rr) put(x + a, h + c, z + b, B.sstone, true);
          }
        }
      } else if (s === B.sand) { if (r < .004) put(x, h, z, r < .002 ? B.shell : B.dot, true); }
      else if (s === B.sgrass) { if (r < .03) put(x, h, z, B.dry2, true); }
      else if (s === B.pgrass) { if (r < .02) put(x, h, z, B.flower[3], true); else if (r < .03) put(x, h, z, B.stem, true); }
      else if (s === B.agrass) { if (r < .012) put(x, h, z, B.aleaf[Math.floor(hash2(x, z, 5) * 3)], true); else if (r < .02) put(x, h, z, B.cap, true); }
      else if (s === B.wgrass) { if (r < .04) put(x, h, z, B.stem, true); }
      else if (s === B.snow && bi === 1 && r < .003) { put(x, h, z, B.leaf[2], true); put(x, h + 1, z, B.snowleaf, true); }
    }
    setMode(0);
    const bq = T.moor(), bb = bq && bq.box;
    if (bb && X1 >= bb[0] && X0 <= bb[2] && Z1 >= bb[1] && Z0 <= bb[3]) {
      for (let z = Math.max(Z0, bb[1]); z <= Math.min(Z1, bb[3]); z++) {
        for (let x = Math.max(X0, bb[0]); x <= Math.min(X1, bb[2]); x++) {
          const q = (z - Z0 + 1) * 18 + x - X0 + 1, wl = _wl[q];
          if (_hs[q] < wl - 1) for (let y = wl - 1; y <= wl + 2; y++) put(x, y, z, y < wl ? this.wid(_se[q], wl - _hs[q]) : 0);
        }
      }
    }
    const wf = T.fallNear(X0 + 8, Z0 + 8);
    if (wf && !wf.cut && X1 >= wf.x - 5 && X0 <= wf.x + 5) {
      for (let x = Math.max(X0, wf.x - 4); x <= Math.min(X1, wf.x + 4); x++) {
        for (let z = Math.max(Z0, wf.z); z <= Math.min(Z1, wf.z + 55); z++) for (let y = wf.top - 3; y < wf.top; y++) put(x, y, z, B.water, true);
        for (let z = Math.max(Z0, wf.z - 2); z <= Math.min(Z1, wf.z - 1); z++) for (let y = T.stream(wf).lp; y < wf.top; y++) put(x, y, z, B.water, true);
      }
    }
    {
      const sp = T.springAt(X0 + 8, Z0 + 8) || T.springAt(X0, Z0) || T.springAt(X0 + 15, Z0 + 15);
      if (sp && sp.melt && X0 + 15 >= sp.x - 12 && X0 <= sp.x + 12 && Z0 + 15 >= sp.z - 12 && Z0 <= sp.z + 12) {
        for (let k = 1; k <= 16; k++) for (let i = 1; i <= 16; i++) {
          const q = k * 18 + i, x = X0 + i - 1, z = Z0 + k - 1, d = Math.hypot(x - sp.x, z - sp.z), h = _hs[q];
          if (d < 4 || d > 12 || _pl[q] || h < sp.lp || d > 6 + (h - sp.lp) * 2) continue;
          put(x, h - 1, z, B.ice);
          if (hash2(x, z, T.s + 953) < .5) put(x, h, z, B.ice, true);
          if (d < 7 && hash2(x, z, T.s + 954) < .4) put(x, h + 1, z, B.ice, true);
        }
      }
    }
    if (pmax) for (let k = 1; k <= 16; k++) for (let i = 1; i <= 16; i++) {
      const q = k * 18 + i, L = _pl[q]; if (!L) continue;
      const up = Math.max(_pl[q - 1], _pl[q + 1], _pl[q - 18], _pl[q + 18]);
      if (up < L + 2 || up > L + 200) continue;
      for (let y = L; y < up; y++) put(X0 + i - 1, y, Z0 + k - 1, B.water, true);
    }
    if (pmax) for (let k = 1; k <= 16; k++) for (let i = 1; i <= 16; i++) {
      const q = k * 18 + i, L = _pl[q]; if (!L || L <= WL0) continue;
      const a = _pl[q - 1], b = _pl[q + 1], c = _pl[q - 18], d = _pl[q + 18];
      if (!(a && Math.abs(a - L) === 1 || b && Math.abs(b - L) === 1 || c && Math.abs(c - L) === 1 || d && Math.abs(d - L) === 1)) continue;
      const x = X0 + i - 1, z = Z0 + k - 1, r = hash2(x, z, this.T.s + 941);
      if (r > .16) continue;
      for (let y = L - 3; y <= L - (r < .05 ? 0 : 1); y++) put(x, y, z, r < .09 ? B.stone : B.rock, true);
    }
    if (!(X0 >= -64 && X0 + 15 <= this.T.lx + 64 && Z0 >= -24 && Z0 + 15 <= this.T.lz + 64)) {
      Settle.draw(this, X0, Z0, put);
      Air.draw(this, X0, Z0, put);
      Port.draw(this, X0, Z0, put);
      Air.ddraw(this, X0, Z0, put);
    }
  },
});
