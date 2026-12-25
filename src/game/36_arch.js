// ---------- the architect's grammar: facades and building types of the settlements ----------
// A settlement has one style (34_settle.js), and a style is a small grammar (ST_STYLES[..].A):
//   fa — facade programs: how a wall is divided into bays and storeys and what stands out of it;
//   ty — building types by zone (0 the centre, 1 the ring around it, 2 the edge): which massing rule builds on a lot;
//   a town draws its own theme from the style (a few wall colours, one or two roofs), so its streets belong together.
// A facade is a pure function of the cell: Arch.wall gives the block of the wall plane, Arch.out the blocks up to F.dp cells in front
// of it (balconies, bay windows, cornices, awnings, flower boxes). Nothing is stored per window: a building is a few volumes that
// point to a shared program, and the same rules draw it block by block when its column is generated.
//
// A facade program F (all fields optional but the bay):
//   wp, ww, ws, wh — bay pitch, window width, sill height, window height;  gs, gh — the same for the ground floor;  ts, th — for the top floor;
//   nh — a taller window on the first upper floor;  sp — bay pitch of a shop front;  cm — blank cells at the corners (2);
//   ar — arched window heads;  fr — 1 sill, 2 sill and lintel, 3 a frame all around;  sh — shutters;  mu — glazing bars: 1 a post, 2 a cross, 3 slats, 4 small panes;
//   bd — floor bands: 1 every storey, 2 above the ground floor and under the roof;  cn — rows of cornice;  qn — corners: 1 boards, 2 toothed quoins;
//   pl — plinth height;  tb — timber frame: 1 braced (Fachwerk), 2 close studs, 3 posts and beams;  pi — a pilaster after every pi-th bay;
//   at — 2: the top storey is a mansard (in the roof material);
//   ck — cornice depth;  bk — balconies: 1 iron, 2 solid, 3 glass, 4 wood;  bp — chance per bay;  bc — 1: a continuous one on the first and the last
//   full storey, 2: on every storey;  bd2 — balcony depth;  fb — chance of a flower box;  vg — beam ends;  ln — a lantern by the door;  od — depth of a bay window;
//   pr — the wall is a row of piers (an arcade, a porch, a gallery): ap — pitch, pw — extra pier width, ar — 1 round, 2 pointed, 3 brackets; all — open on four sides; rl — a rail between the posts.
// A volume adds: F, f0 — storeys below it, nf — storeys of the whole building, pw — blind (party) sides as a bit mask, ap — sides with things in front,
//   gm — the wall of the ground floor, ac — accent (shutters), aw — awning colour, orm — bay windows: 1 the middle bay, 2 the outer bays, ge — the gable form.
// A house is as wide as a room to live in (ARCH_ROOM_GW): a free-standing house took its width from what its two side margins left
// of the lot, and on a lot of 19 or 20 cells with margins of 4 it stood 11 or 12 cells wide: a room of 1.8 to 2 m inside (eight
// houses of two towns of tools/inside.test.mjs). ARCH_ROOM is the room of 12 cells (2.4 m, the least room to live in of the codes
// tools/inside.mjs names) with its two walls; the margins give way down to a cell each.
const ARCH_ROOM_GW = 136, ARCH_ROOM = 14;
const Arch = {
  force: null,   // a test may fix the character of every town (the index in Arch.G[style])
  b: -1, p: 0, n: 0, ws: 0, wh: 0, ww: 0, wp: 0,
  // the bay of wall cell u on storey fa: this.b — its number (−1: none), this.p — the cell in it (0..ww−1 the window, ww and −1 / wp−1 its jambs)
  bay(v, F, len, u, fa, nfa) {
    let wp = F.wp, ww = F.ww, ws = F.ws, wh = F.wh;
    if (!fa) { if (v.gf) { wp = F.sp || wp + 3; ww = wp - 2; ws = 2; wh = v.gs || 8; } else if (F.gh) { ws = F.gs; wh = F.gh; } }
    else if (fa === nfa - 1 && nfa > 2 && F.th) { ws = F.ts; wh = F.th; }
    else if (fa === 1 && nfa > 2 && F.nh) wh = F.nh;
    const cm = v.sh ? Math.max(0, (len - 11) >> 1) : F.cm == null ? 2 : F.cm, sp = len - 2 * cm, n = Math.max(1, Math.floor((sp + wp - ww) / wp)), p = u - cm - ((sp - (n * wp - (wp - ww))) >> 1);
    this.n = n; this.ws = ws; this.wh = wh; this.ww = ww; this.wp = wp;
    if (p < -1 || p > (n - 1) * wp + ww || sp < ww) { this.b = -1; return; }
    if (p < 0) { this.b = 0; this.p = -1; return; }
    this.b = (p / wp) | 0; this.p = p % wp;
  },
  // a balcony at bay b of storey fa: 0 none, 1 its own, 2 a part of a continuous one
  balc(v, F, b, fa, nfa, side) {
    if (!F.bk || fa < 1 || (F.at === 2 && fa === nfa - 1) || !((v.ap == null ? 15 : v.ap) >> side & 1)) return 0;
    if (F.bc === 2 || (F.bc === 1 && (fa === 1 || (fa === nfa - 2 && nfa > 4)))) return 2;
    return F.bp && b >= 0 && hash2(b, fa * 4 + side, v.seed + 9) < F.bp ? 1 : 0;
  },
  // a bay window in front of bay b
  orb(v, F, b, n, fa, nfa) { return fa >= 1 && fa < nfa - (F.at === 2 ? 1 : 0) && (v.orm === 1 ? n > 2 && b === n >> 1 : n > 3 && (b === 0 || b === n - 1)); },
  wall(v, F, side, u, len, yy) {
    if (F.pr) return this.pier(v, F, side, u, len, yy);
    const fh = v.fh, f = (yy / fh) | 0, fy = yy - f * fh, f0 = v.f0 | 0, fa = f + f0, nfa = v.nf || Math.round(v.h / fh) + f0, top = fa === nfa - 1, c0 = u === 0 || u === len - 1;
    let dd = 99; if (side === v.door && !fa) dd = Math.abs(u - (len >> 1));
    if (dd < 99 && yy <= v.dh) { if (dd <= v.dw && yy < v.dh) return 0; if (dd <= v.dw + 1) return v.w2; }
    let wl = v.wl; if (!fa && v.gm) wl = v.gm; else if (top && F.at === 2 && nfa > 1) wl = v.rid; else if (v.swl && side !== v.door) wl = v.swl; else if (F.lg && yy & 1) wl = v.lg;
    if (yy < (F.pl | 0) && !v.y0) return v.pl || v.w2;
    const tb = F.tb && (fa || !v.gm) ? F.tb : 0;
    if (F.qn && !(top && F.at === 2)) { if (c0) { if (F.qn === 1 || (yy >> 1) & 1) return v.w2; } else if (F.qn === 2 && (u === 1 || u === len - 2) && !((yy >> 1) & 1)) return v.w2; }
    const blind = v.pw >> side & 1; let b = -1, p = 0, ww = 0, ws = 0, wh = 0;
    if ((!blind && v.gl) || tb) { this.bay(v, F, len, u, fa, nfa); b = this.b; p = this.p; ww = this.ww; ws = this.ws; wh = this.wh; }
    if (b >= 0 && !blind && v.gl) {
      const bal = fa ? this.balc(v, F, b, fa, nfa, side) : 0;
      if (fa && v.orm && side === v.door && p >= 0 && p < ww && fy < fh - 1 && fy > 0 && this.orb(v, F, b, this.n, fa, nfa)) return 0;   // open into the bay window
      if (bal) { wh += ws - 1; ws = 1; }                                                                                    // a glass door to the balcony
      if (dd > v.dw + 2) {
        if (p >= 0 && p < ww) {
          if (fy >= ws && fy < ws + wh) {
            if (F.ar && fy === ws + wh - 1 && ww >= 3 && (p === 0 || p === ww - 1)) return F.fr ? v.w2 : wl;
            const mu = v.gf && !fa ? 0 : F.mu;
            if (mu === 1) { if (ww & 1 && ww >= 3 && p === ww >> 1) return v.w2; }
            else if (mu === 2) { if ((ww & 1 && ww >= 3 && p === ww >> 1) || fy === ws + wh - 1 - (wh / 3 | 0)) return v.w2; }
            else if (mu === 3) { if (p & 1) return v.w2; }
            else if (mu === 4) { if (p % 3 === 2 || (fy - ws) % 3 === 2) return v.w2; }
            return hash2(b, fa * 4 + side, v.seed) < .09 ? v.lit : v.gl;
          }
          if (F.fr && ((fy === ws - 1 && ws > 1) || (F.fr >= 2 && fy === ws + wh && fy < fh - 1))) return v.w2;
        } else if (!(v.gf && !fa)) {   // a jamb
          if (fy >= ws && fy < ws + wh) { if (F.sh && !bal) return v.ac; if (F.fr === 3) return v.w2; }
          else if (F.fr === 3 && ((fy === ws - 1 && ws > 1) || fy === ws + wh)) return v.w2;
        }
      }
    }
    if (F.bd && fy === fh - 1 && (F.bd === 1 || !fa || fa === nfa - 2 + (F.at === 2 ? 0 : 1))) return v.w2;
    if (F.cn && top && yy >= v.h - F.cn) return v.w2;
    if (F.bn && !v.y0 | (F.bn === 1 && v.y0 > 3)) { const c = this.band(v, F, u, yy); if (c) return c; }
    if (tb === 1) {   // a braced frame: posts at the windows, rails under and over them, a brace in every other pier
      if (c0 || fy === fh - 1) return v.w2;
      if (b >= 0) { if (p === -1 || p === ww) return v.w2; if (fy === ws - 1 && p < ww) return v.w2; if (p > ww && (b + fa) & 1 && fy > ws && p - ww === 1 + ((fy - ws) * (this.wp - ww - 2) / wh | 0)) return v.w2; }
      else { const e = Math.min(u, len - 1 - u); if (e === 1 + (fy * 2 / fh | 0) && fy > 0) return v.w2; }
    } else if (tb === 2) { if (c0 || fy === fh - 1 || (fy === 0 && fa) || (u % 3 === 0 && (b < 0 || p < 0 || p >= ww || fy < ws - 1 || fy > ws + wh))) return v.w2; }
    else if (tb === 3) { if (c0 || fy === fh - 1 || (yy === 0 && !f0) || (b >= 0 && (p < 0 || p === ww || p === this.wp - 1)) || fy === ws + wh) return v.w2; }
    if (F.pi && fa && b >= 0 && b % F.pi === F.pi - 1 && b + 1 < this.n && p === ww + ((this.wp - ww) >> 1) && !(top && F.at === 2)) return v.w2;
    return wl;
  },
  // a painted band (36_vern.js): bn 1 toothed bands over the ground and under the eaves, 2 the ribbons of a felt tent, 3 rows of lozenges
  band(v, F, u, yy) {
    const h = v.h, b = F.bn;
    if (b === 2) return yy === h - 3 || yy === h - 5 ? v.ac : yy === h - 4 ? ((u >> 1) & 1 ? v.w2 : v.ac) : yy === 5 && u % 3 ? v.w2 : 0;
    if (b === 3) { const y = yy - 2 < 5 ? yy - 2 : yy - h + 6; if (y < 0 || y > 4) return 0; const d = Math.abs(u % 6 - 2) + Math.abs(y - 2); return d === 2 ? v.ac : d === 0 ? v.w2 : 0; }
    return yy === 1 || yy === 4 || yy === h - 2 ? v.ac : yy === 2 || yy === 3 ? ((u + yy) >> 1 & 1 ? v.w2 : v.ac) : 0;
  },
  // a wall that is a row of piers: the arcade in front of a shop, a porch, the gallery of an upper storey
  pier(v, F, side, u, len, yy) {
    const fh = v.fh, fy = yy % fh, ap = F.ap || 8, bk = (v.door + 2) & 3;
    if (side === bk && !F.all) return 0;
    let d = Math.min(u, len - 1 - u);
    if (side === v.door || F.all) { const k = (Math.abs(u - (len >> 1)) + (ap >> 1)) % ap; d = Math.min(d, k, ap - k); }
    const pw = F.pw | 0;
    if (d <= pw) return yy < (F.pl | 0) ? v.pl || v.w2 : v.wl;
    if (fy === fh - 1) return F.ar === 3 ? v.w2 : v.wl;
    if (F.rl && fy < 3 && (side === v.door || F.all || v.y0)) return v.rg && side === v.door && Math.abs(u - (len >> 1)) <= 1 ? 0 : fy === 2 || !(u & 1) ? v.w2 : 0;   // rg: a gap in the railing at the top of the steps
    if (F.ar === 1) { if ((fy === fh - 2 && d <= 2 + pw) || (fy === fh - 3 && d <= 1 + pw)) return v.wl; }
    else if (F.ar === 2) { if (fy >= fh - 4 && d <= fy - (fh - 5) + pw) return v.wl; }
    else if (F.ar === 3) { if (fy === fh - 2 && d === 1) return v.w2; }
    return 0;
  },
  // what stands d cells in front of the wall
  out(v, F, side, u, len, yy, d) {
    const fh = v.fh, f = (yy / fh) | 0, fy = yy - f * fh, f0 = v.f0 | 0, fa = f + f0, nfa = v.nf || Math.round(v.h / fh) + f0, front = side === v.door, I = F.I;
    if (F.ck && d <= F.ck && yy === v.h - 1 && fa === nfa - 1) return v.w2;
    if (v.pw >> side & 1) return 0;
    if (v.aw && front && !fa) return ((yy === (v.gs || 8) + 4 && d <= 3) || (yy === (v.gs || 8) + 3 && d === 3)) && u > 0 && u < len - 1 ? ((u >> 1) & 1 ? v.aw : I.white) : 0;
    if (F.pr) return 0;
    if (F.lg && d === 1 && (u === 0 || u === len - 1)) return !(!fa && v.gm) && (yy + side) & 1 ? v.le : 0;   // the ends of the logs, crossing at the corner
    this.bay(v, F, len, u, fa, nfa); const b = this.b, p = this.p, ww = this.ww, ws = this.ws, wh = this.wh;
    if (v.orm && front && b >= 0 && d <= (F.od || 2) && this.orb(v, F, b, this.n, fa, nfa)) {
      const e = p < 0 || p === ww; if (p > ww) return 0;
      if (fy === 0 || fy === fh - 1) return v.w2;
      if (d === (F.od || 2)) return e ? v.w2 : fy >= ws && fy < ws + wh ? v.gl : v.wl;
      return e ? (fy >= ws && fy < ws + wh ? v.gl : v.wl) : 0;
    }
    if (F.bk && !F.bl && fa >= 1 && fy <= 3 && d <= (F.bd2 || 2)) {
      const k = this.balc(v, F, b, fa, nfa, side);
      if (k) {
        const inn = k === 2 ? u >= 1 && u <= len - 2 : b >= 0 && p <= ww, e = k === 2 ? u === 1 || u === len - 2 : p < 0 || p === ww;
        if (inn) { if (fy === 0) return v.bs || v.w2; if (d === (F.bd2 || 2) || e) { const bk = F.bk; return bk === 1 ? (fy === 3 || !(u & 1) ? I.dark : 0) : bk === 2 ? (F.bc === 2 ? v.ac : v.wl) : bk === 3 ? (fy === 3 ? I.dark : v.gl) : fy === 3 || !(u & 1) ? v.w2 : 0; } return 0; }
      }
    }
    if (F.fb && d === 1 && b >= 0 && !(F.bl && F.bk && fa >= 1 && this.balc(v, F, b, fa, nfa, side)) && !(v.ent && front && !fa && Math.abs(u - (len >> 1)) <= v.dw + 2) && p >= 0 && p < ww && ws >= 3 && !(v.gf && !fa) && (fy === ws - 1 || fy === ws) && hash2(b, fa * 4 + side, v.seed + 5) < F.fb) return fy === ws ? (hash2(u, yy, v.seed) < .7 ? I.flowers[(b + fa + p) % I.flowers.length] : 0) : I.dark2;
    if (F.nl && d === 1 && b >= 0 && !(v.pw >> side & 1) && !(front && !fa && Math.abs(u - (len >> 1)) <= v.dw + 3)) {   // the carved head and the sill board of a window
      if ((fy === ws + wh || fy === ws - 1) && p <= ww) return v.w2; if (fy === ws + wh + 1 && p >= 0 && p < ww) return p === ww >> 1 ? v.ac : v.w2; if (fy === ws + wh + 2 && p === ww >> 1) return v.w2; }
    if (F.vg && d === 1 && fy === fh - 3 && u % 4 === 1) return I.dark2;
    if (F.ln && front && !fa && d === 1 && Math.abs(u - (len >> 1)) === v.dw + 2 && (yy === 8 || yy === 9)) return yy === 9 ? I.dark : v.lit;
    return 0;
  },
  // the wall of a gable: w — the cell across it, gl — its width, y — above the eaves, pk — the height of the ridge
  gable(v, F, w, gl, y, hi, pk) {
    const c = Math.abs(w - (gl - 1) / 2);
    if (v.gw !== 0 && pk >= 9 && y >= 2 && y < Math.min(pk - 3, 7)) { if (c < (pk >= 14 ? 1.6 : 1.1)) return v.gl; if (F.fr === 3 && c < (pk >= 14 ? 2.6 : 2.1)) return v.w2; }
    if (F.tb === 1 || F.tb === 2) { if (y % 5 === 4 || Math.abs(c - Math.round(c / 4) * 4) < .5) return v.w2; }
    else if (F.tb === 3 && y % 6 === 5) return v.w2;
    return v.gwl || (F.lg && y & 1 ? v.lg : v.wl);
  },

  // ---- building types ----
  // H — the tools of the plan's architect (Settle.arch): vol, box, build, front, flen, shop, tree and the plan itself
  kit(H) {
    const { P, s, st, I, rnd, kind, vol, box, build, front, flen, LIM } = H, A = st.A, top9 = Math.max(2, Math.floor(LIM / st.fh) - 3), fh = st.fh, snow = s.b === 1, L = P.L, id = p => L.bid(p[0], p[1]), sdw = 4;   // sdw — half the width of a shop door: 9 cells (1.8 m)
    // the facade programs of this plan: the style's ones with the plan's block ids and the depth they need
    const FA = {}, fa = (k, shop) => {
      const key = k + (shop ? '$' : ''); let F = FA[key];
      if (!F) { F = FA[key] = Object.assign({ I }, A.fa[k] || Arch.FA0[k]); F.bl = 1;   // (bl: its balconies are drawn by the one law, Detail.balcs)
        F.dp = Math.max(F.ck | 0, F.bk && !F.bl ? F.bd2 || 2 : 0, F.fb || F.vg || F.ln || F.lg || F.nl ? 1 : 0, F.od | 0, shop ? 3 : 0); }
      return F;
    };
    const tone = (i, d) => { const p = L.pal[i]; return L.bid(p[0], Cult.tint(p[1], 0, 0, d)); }, logs = wl => ({ lg: tone(wl, -.07), le: tone(wl, .1) });   // the two tones of a log wall, the cut ends of its logs
    const pick = (a, n) => { const c = a.slice(), o = []; while (o.length < n && c.length) o.push(c.splice(rnd.int(0, c.length - 1), 1)[0]); return o; };
    // the theme of the town
    P.arcOn = rnd() < (A.arcT == null ? .5 : A.arcT);
    const TH = { walls: pick(I.walls, A.nw || 4), roofs: I.roofs.length ? pick(I.roofs, A.nr || 2) : [I.slab], tr: (A.tr || [st.w2]).map(id), ac: (A.ac || [st.w2]).map(id), gm: (A.gm || []).map(id), pl: A.pl ? id(A.pl) : 0, var: rnd.int(0, 99) };
    const hedge = L.bid(MAT.leaves, snow ? '#e8eef0' : '#3d8a3c');
    // the frame of a lot: u runs along its front, w into it
    const fm = (r, dir) => {
      const len = flen(r, dir), dep = flen(r, dir ^ 1), pt = (u, w) => dir === 0 ? [r.x0 + u, r.z0 + w] : dir === 1 ? [r.x1 - w, r.z0 + u] : dir === 2 ? [r.x0 + u, r.z1 - w] : [r.x0 + w, r.z0 + u];
      return { len, dep, pt, rc: (u0, w0, u1, w1) => { const a = pt(u0, w0), b = pt(u1, w1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; } };
    };
    const bx = (f, u0, w0, y0, u1, w1, y1, bid, lod) => { const a = f.pt(u0, w0), b = f.pt(u1, w1); return box(a[0], y0, a[1], b[0], y1, b[1], bid, lod); };
    const roofOf = () => snow && rnd() < .8 ? I.park : rnd.pick(TH.roofs);
    const side = dir => (1 << ((dir + 1) & 3)) | (1 << ((dir + 3) & 3));
    // one mass on rectangle R = [x0, z0, x1, z1] with its front to `dir`; o — { n: storeys, fa, roof: gf / ef / hip / flat / man, k, ov, ge, jet, arc, sk: the venue of its shop, pw, ap, wl, w2, ac, gm … }
    // (HOIST_GW: a mass too narrow for a lift beside its stairs is no higher than one climbs on foot, 49_dwell.js: walk gives the
    // storeys of a mass that wants n of them from y0 up on a front len long)
    const walk = (n, y0, len) => HO && y0 + (n - 1) * fh > HOIST.rise && len < W1 + HOIST.W ? Math.max(1, Math.floor((HOIST.rise - y0) / fh) + 1) : n;
    const mass = (R, dir, o) => {
      const f = fm({ x0: R[0], z0: R[1], x1: R[2], z1: R[3] }, dir), n0 = RM && o.n > 1 && !o.up && !Dwell.fits(f.len, f.dep - (o.arc | 0), fh, !!o.sk) ? 1 : o.n, n = walk(n0, o.y0 | 0, f.len), vols = [], shop = !!o.sk, seed = rnd.int(0, 1e6), arc = o.arc | 0, jet = o.jet && n > 1 ? 1 : 0;   // (o.up: storeys over another mass, the stairs come up from it)
      const base = { wl: o.wl, w2: o.w2, ac: o.ac, pw: o.pw | 0, ap: o.ap == null ? 15 : o.ap, nf: n, seed, gl: o.gl === 0 ? 0 : o.gl || I.glass, pl: o.pl, bs: o.bs, fl: o.fl || I.floor, gwl: o.gwl };
      if (o.sh) { base.sh = o.sh; base.cv = o.cv | 0; } if (o.swl) base.swl = id(o.swl); if (fa(o.fa).lg) Object.assign(base, logs(o.wl));
      const V = (rc, y0, h, x) => { const v = vol(rc[0], rc[1], rc[2], rc[3], y0, h, Object.assign({}, base, x)); vols.push(v); return v; };
      const split = n > 1 && (arc || jet || shop || o.gm), y0 = o.y0 | 0;
      let G, T;
      if (split) {
        G = V(f.rc(0, arc, f.len - 1, f.dep - 1), y0, fh, { F: fa(o.fa, shop), door: dir, dw: o.dw || (shop ? sdw : 2), gf: shop ? 1 : 0, gm: o.gm, aw: shop && o.aw && !arc ? o.aw : 0, par: 0 });
        T = V(f.rc(0, -jet, f.len - 1, f.dep - 1), y0 + fh, (n - 1) * fh, { F: fa(o.fa), f0: 1, orm: o.orm });
      } else G = T = V(f.rc(0, arc, f.len - 1, f.dep - 1), y0, n * fh, { F: fa(o.fa, shop), door: dir, dw: o.dw || (shop ? sdw : 2), gf: shop ? 1 : 0, gm: o.gm, aw: shop && o.aw && !arc ? o.aw : 0, orm: o.orm });
      if (arc) V(f.rc(0, 0, f.len - 1, arc - 1), y0, fh, { F: fa(o.arcF || 'arc'), door: dir, wl: o.awl || o.wl, gl: 0, fl: I.plaza, par: 0, pw: 0, sl: n > 1 ? I.slab : o.rid || I.slab, f0: 0, nf: 1 });
      // the roof
      const rf = o.roof, top = y0 + n * fh, rid = o.rid || roofOf();
      T.rid = rid; T.k = o.k || st.k; T.o = o.ov == null ? st.o : o.ov;
      if (rf === 'gf' || rf === 'ef') { T.rt = 'gable'; T.gx = (rf === 'gf') === !!(dir & 1) ? 1 : 0; T.ge = o.ge | 0; if (T.ge) T.o = 0; T.gw = o.gw; if (o.sd) T.sd = o.sd; if (o.bb) T.bb = o.w2; }
      else if (rf === 'hip') { T.rt = 'hip'; T.lift = st.lift || 0; if (o.cap) T.cap = o.cap; }
      else if (rf === 'man') { T.rt = 'flat'; T.par = 0; T.sl = rid; const c = vol(T.x0 + 1, T.z0 + 1, T.x1 - 1, T.z1 - 1, top, 1, { wl: rid, rid, rt: 'hip', k: .34, o: 1, gl: 0, slab: 0, fl: rid, cap: 5 }); vols.push(c); }
      else { T.rt = 'flat'; T.par = o.par == null ? 2 : o.par; T.mer = o.mer; T.o = 0; if (o.pid) T.pid = o.pid; if (rid === o.wl) T.sl = o.wl; }
      // dormers along the eaves over the street (and the garden)
      if (rf === 'ef' && o.dorm && T.k >= .7) {
        const k = T.k, nd = Math.max(1, Math.round(f.len / 13)), dpt = Math.ceil(4 / k) + 1;
        for (const [w0, sg] of o.dorm > 1 ? [[0, 1], [f.dep - 1, -1]] : [[0, 1]]) for (let i = 0; i < nd; i++) {
          const u = Math.round(f.len * (i + .5) / nd), y = top + Math.floor(1.5 * k), wa = w0 + sg - jet * (sg > 0 ? 1 : 0), wb = wa + sg * dpt;
          bx(f, u - 1, wa, y, u + 1, wb, y + 3, o.wl); bx(f, u, wa, y + 1, u, wa, y + 2, I.glass); bx(f, u - 2, wa - sg, y + 4, u + 2, wb, y + 4, rid);
        }
      }
      if (rf === 'ef' && o.dorm && T.k >= .7) T.dm = 1;   // (no roof window among the dormers: 36_detail.js)
      // a chimney stands where a flue comes up, on the ridge a little in from an end wall (the hearth is at the wall between two houses),
      // its top 1 m over the ridge (a flue within 0.6 m of a ridge ends at least 0.6 m over it: Approved Document J, diagram 17), under a
      // crown of stone with clay pots; before, a bare shaft at a place the dice chose
      if (o.chim && T.rt !== 'flat' && typeof Detail !== 'undefined' && Detail.on(L.T)) {
        const d1 = rnd.int(T.x0 + 3, Math.max(T.x0 + 3, T.x1 - 4)), d2 = rnd.int(T.z0 + 3, Math.max(T.z0 + 3, T.z1 - 4));   // (the two dice of the old rule: the towns stay as they were, with new chimneys)
        const r = Detail.roof(T), ax = r.ax, alen = ax ? r.lx : r.lz, e = Math.min(alen >> 1, 4 + (d1 + d2) % 5), far = (d1 ^ d2) & 1, a0 = (ax ? T.x0 : T.z0) + (far ? alen - 2 - e : e), c0 = (ax ? r.ez0 : r.ex0) + (((ax ? r.lz : r.lx) + 2 * r.o) >> 1) - 1, hip = T.rt === 'hip';
        const cx = ax ? a0 : c0, cz = ax ? c0 : a0, pk = hip ? Math.min(T.cap, Math.floor(Math.min(r.lx, r.lz) / 2 * r.k)) : r.ridge, yt = top - r.drop + Math.min(pk, 40) + 5, cid = o.chim === 2 ? I.stone : o.cwl || o.wl, D = Detail.ids(P);
        box(cx, top - 2, cz, cx + 1, yt - 1, cz + 1, cid); box(cx - 1, yt, cz - 1, cx + 2, yt, cz + 2, I.stone); box(cx, yt + 1, cz, cx, yt + 2, cz, D.pot); if (d1 % 5 < 3) box(cx + 1, yt + 1, cz + 1, cx + 1, yt + 2, cz + 1, D.pot);
        T.ch = [cx, cz];
      } else
      if (o.chim && T.rt !== 'flat') { const cx = rnd.int(T.x0 + 3, Math.max(T.x0 + 3, T.x1 - 4)), cz = rnd.int(T.z0 + 3, Math.max(T.z0 + 3, T.z1 - 4)), rise = Math.min(T.x1 - T.x0, T.z1 - T.z0) / 2 * T.k; box(cx, top - 2, cz, cx + 1, Math.round(top + Math.min(rise, 30) + 3), cz + 1, o.chim === 2 ? I.stone : o.cwl || o.wl); }
      return { vols, G, T, top, f };
    };
    const sp = p => P.zone ? Urban.shopP(P, p) : p;   // a planned town: the quarter decides how often a ground floor is a venue (37_urban.js)
    const home = (G, dir) => { const d = front(G, dir, flen(G, dir) >> 1, 1), b = P.bld[P.bld.length - 1]; P.homes.push(b.hm = { x: d[0] + .5, z: d[1] + .5, b }); };   // b: the building (the flats in it: Folk.flats)
    const done = (m, dir, sk) => { const bd = build(m.vols); if (sk) H.shop(bd, m.G, dir, sk); else home(m.G, dir); return bd; };
    // the colours of one house in the theme of the town
    const cols = o => { const wl = rnd.pick(TH.walls), c = { wl, w2: rnd.pick(TH.tr), ac: rnd.pick(TH.ac), gm: o.gm && TH.gm.length ? rnd.pick(TH.gm) : 0, aw: rnd.pick(I.awn), pl: TH.pl }; if (o.tint) c.gl = rnd.pick(I.tints); if (o.wr) c.rid = wl; return c; };
    const storeys = (o, z) => clamp(rnd.int(o.n[0], o.n[1]) - (z > 1 && o.n[1] > 2 ? 1 : 0), 1, Math.floor(LIM / fh) - 3);
    // (49_dwell.js): a building is as large as what is inside it needs. Upper storeys want stairs to the building codes and a
    // room beside them, so a type asks Dwell.fits before it builds: the least front on a lot `dep` deep (minW: the stairs along the
    // back wall of a wide house, along a side wall of a narrow deep one; 0 — too shallow for either, one storey), the least depth
    // behind a front (minD), and mass() itself builds one storey where the rest would have no way up
    const HO = ((L && L.T || 0).gw | 0) >= HOIST_GW;
    const RW = ((L && L.T || 0).gw | 0) >= ARCH_ROOM_GW;
    const RM = Dwell.roomy(L), SD = Dwell.stairs(fh), W1 = SD.run + DW_ST.W + 2, D1 = SD.across + 3 + DW_ST.RM, W2 = SD.across + DW_ST.WAY + 2, D2 = SD.run + DW_ST.W + 3 + DW_ST.RM, D1s = SD.across + 5 + DW_ST.SH;   // D1s: the depth of a house over a shop
    const minW = dep => dep >= D2 ? W2 : dep >= D1 ? W1 : 0, minD = (len, sk) => len >= W1 ? (sk ? D1s : D1) : len >= W2 && !sk ? D2 : 0;
    const K = {
      TH, fa, fm, mass, tree: H.tree, lift: HO ? HOIST.W : 0, fh, lotW: RM ? W1 + 4 : 0, lotD: RM ? D1 + 6 : 0, lotDs: RM ? D1s + 6 : 0, rowD: RM ? D2 : 0, rowW: RM ? W2 : 0, shopLot: true,   // lotW, lotD: the least lot of a building with upper storeys
      // a row of houses wall to wall, each with its own colour, height and gable (o.even: one height and one cornice line along the street)
      row(r0, r, dir, z, o) {
        const f = fm(r, dir), arc0 = o.arc && (o.arcP == null || P.arcOn) ? o.arc : 0; let nu = Math.max(1, Math.round(f.len / rnd.int(o.uw[0], o.uw[1]))), last = 0; const n0 = storeys(o, z);   // (the dice in the order of the worlds before)
        // houses of a row as wide as their stairs and a room want on a lot this deep (a single storey: a room), and no shorter at the back
        const mw = RM ? minW(f.dep - arc0) : 0, uwMin = RM ? (n0 > 1 && mw ? mw : W2) : 1; if (RM) nu = Math.max(1, Math.min(nu, Math.floor(f.len / uwMin)));
        for (let i = 0; i < nu; i++) {
          const u0 = Math.round(f.len * i / nu), u1 = Math.round(f.len * (i + 1) / nu) - 1, c = cols(o); if (c.wl === last) c.wl = rnd.pick(TH.walls); last = c.wl;
          const dn = rnd() < .4 ? rnd.int(-1, 1) : 0, n = clamp(n0 + (o.even ? 0 : dn), 1, top9), sk = rnd() < sp((o.shop || 0) * (z ? .5 : 1)) && kind + P.shops.length > 0 ? Venue.pick(P, s, rnd) : '';
          const pw = (i > 0 || o.pwE ? 1 << ((dir + (dir & 2 ? 1 : 3)) & 3) : 0) | (i < nu - 1 || o.pwE ? 1 << ((dir + (dir & 2 ? 3 : 1)) & 3) : 0);
          const roof = Array.isArray(o.roof) ? rnd.pick(o.roof) : o.roof, ge = Array.isArray(o.ge) ? rnd.pick(o.ge) : o.ge;
          const bk = o.back ? rnd.int(0, o.back) : 0, md = RM && n > 1 ? minD(u1 - u0 + 1, sk) : 0;
          const m = mass(f.rc(u0, 0, u1, f.dep - 1 - (md ? Math.max(0, Math.min(bk, f.dep - arc0 - md)) : bk)), dir, Object.assign({}, o, c, { n, sk, pw, ap: (1 << dir) | (1 << ((dir + 2) & 3)), roof, ge, jet: o.jet && rnd() < o.jet, arc: o.arc && (o.arcP == null || P.arcOn) ? o.arc : 0, orm: o.orm && rnd() < o.orm ? (u1 - u0 > 26 && rnd() < .4 ? 2 : 1) : 0, dorm: o.dorm && rnd() < o.dorm ? 1 : 0, chim: o.chim && rnd() < .8 ? o.chim : 0, k: o.k ? rnd.range(o.k[0], o.k[1]) : 0, aw: o.aw ? c.aw : 0 }));
          done(m, dir, sk);
          if (o.stoop && !sk && !o.arc) { const mid = (u0 + u1) >> 1; bx(f, mid - 2, -1, 0, mid + 2, -1, 0, I.stone); }
        }
        return o.arc && (o.arcP == null || P.arcOn) ? o.arc : 0;
      },
      // a free-standing house in its garden
      house(r0, r, dir, z, o) {
        const f = fm(r, dir), c = cols(o), n = storeys(o, z); let fg = rnd.int(o.fg[0], o.fg[1]); const ms = rnd.int(2, 4); let hw = Math.min(f.len - 2 * ms, rnd.int(o.hw[0], o.hw[1])), u0 = rnd() < .5 ? ms : f.len - ms - hw, hd = Math.min(f.dep - fg - 3, rnd.int(o.hd[0], o.hd[1]));
        if (RW && hw < ARCH_ROOM && f.len >= ARCH_ROOM + 2) { const m2 = (f.len - ARCH_ROOM) >> 1; u0 = u0 === ms ? m2 : f.len - m2 - ARCH_ROOM; hw = ARCH_ROOM; }   // (a house as wide as a room: its margins give way)
        if (o.sh) {   // a round house: as wide as deep, an odd number of cells; on a plot too small for a room in a circle it keeps its corners
          fg = clamp(f.dep - 3 - o.hw[0], 3, fg); hd = Math.min(f.dep - fg - 3, Math.max(hd, o.hd[0])); const D = Math.min(hw, hd, f.len - 4) - 1 | 1;
          if (D < 23) o = Object.assign({}, o, { sh: 0, cv: 0, crown: 0 }); else { u0 = clamp(u0 + ((hw - D) >> 1), 2, f.len - 2 - D); hw = hd = D; }
        }
        const roof = Array.isArray(o.roof) ? rnd.pick(o.roof) : o.roof, k = o.k ? rnd.range(o.k[0], o.k[1]) : 0, rid = c.rid || roofOf(), y0 = o.st | 0, sk = rnd() < sp(o.shop || 0) && kind + P.shops.length > 0 ? Venue.pick(P, s, rnd) : '';
        // a house of several storeys is as wide and as deep as its stairs and a room want (its garden in front gives way first)
        if (RM && n > 1) {
          hw = Math.min(f.len - 4, Math.max(W1, hw + Math.max(0, W1 - o.hw[0]))); { const D = sk ? D1s : D1; hd = Math.max(D, hd + Math.max(0, D - o.hd[0])); } if (hd > f.dep - fg - 3) { if (!y0) fg = Math.max(Math.min(fg, 3), f.dep - 3 - hd); hd = Math.min(hd, f.dep - fg - 3); }   // (the sizes its style draws, moved up so that the least of them holds the stairs)
          u0 = Math.min(u0, f.len - 2 - hw); if (u0 < 2) u0 = 2;
        }
        // a yard behind a fence is reached past the house: a way of 4 cells between the two on one side (VERN_GW; the house gives a cell or two for it)
        if (o.fen || o.yard) { if (!o.sh) hw = Math.min(hw, Math.max(n > 1 ? W1 : ARCH_ROOM, f.len - 7)); if (Math.max(u0, f.len - u0 - hw) < 5) u0 = 2; }
        const m = mass(f.rc(u0, fg, u0 + hw - 1, fg + hd - 1), dir, Object.assign({}, o, c, { n, roof, k, rid, y0, sk, aw: sk && o.aw ? c.aw : 0, chim: o.chim && rnd() < .8 ? o.chim : 0, dorm: o.dorm && rnd() < o.dorm ? 2 : 0, ge: 0, arc: 0, jet: o.jet && rnd() < o.jet }));
        // a wing to the back on one side
        if (o.wing && hd < f.dep - fg - 14 && rnd() < o.wing) { const ww = Math.round(hw * rnd.range(.4, .55)), lf = rnd() < .5, w = mass(f.rc(lf ? u0 : u0 + hw - ww, fg + hd, lf ? u0 + ww - 1 : u0 + hw - 1, Math.min(f.dep - 3, fg + hd + rnd.int(8, 14))), dir, Object.assign({}, o, c, { up: 1, n: Math.max(1, n - 1), roof: roof === 'ef' ? 'gf' : roof, k, rid, y0, arc: 0, jet: 0 })); w.G.door = -1; m.vols.push(...w.vols); }
        // a porch over the door
        const mid = u0 + (hw >> 1);
        if (y0) {   // a house on posts: a veranda along the front, a stair down to the path
          for (let u = u0; u < u0 + hw; u += Math.max(6, Math.round((hw - 1) / Math.round(hw / 9)))) for (const w of [fg, fg + (hd >> 1), fg + hd - 1]) bx(f, Math.min(u, u0 + hw - 1), w, 0, Math.min(u, u0 + hw - 1), w, y0 - 2, c.w2);
          bx(f, u0 + hw - 1, fg, 0, u0 + hw - 1, fg, y0 - 2, c.w2); bx(f, u0 + hw - 1, fg + hd - 1, 0, u0 + hw - 1, fg + hd - 1, y0 - 2, c.w2);
          if (fg >= 5) { const pv = vol(...f.rc(u0, fg - 4, u0 + hw - 1, fg - 1), y0, 11, { F: fa('ver'), fh: 11, door: dir, wl: c.w2, w2: c.w2, gl: 0, fl: I.floor, par: 0, sl: rid, rid, slab: 1, nf: 1, rg: 1 }); m.vols.push(pv); for (const u of [u0, u0 + hw - 1]) bx(f, u, fg - 4, 0, u, fg - 4, y0 - 2, c.w2); }
          const w0 = fg >= 5 ? fg - 5 : fg - 1;
          if (w0 + 1 < y0 && w0 >= 2) {   // the garden in front is too short for a straight flight: a landing at the top, the steps run along the front
            const sg = mid + y0 + 1 < f.len ? 1 : -1; bx(f, mid - 1, w0 - 2, y0 - 1, mid + 1, w0, y0 - 1, I.floor);
            for (let j = 1; j < y0; j++) bx(f, mid + sg * (1 + j), w0 - 2, y0 - 1 - j, mid + sg * (1 + j), w0, y0 - 1 - j, I.floor);
          } else for (let i = 0; i < y0 && w0 - i >= 0; i++) bx(f, mid - 1, w0 - i, y0 - 1 - i, mid + 1, w0 - i, y0 - 1 - i, I.floor);
        } else if (o.porch && rnd() < o.porch && fg >= 5) { const pv = vol(...f.rc(mid - 5, fg - 4, mid + 5, fg - 1), 0, 11, { F: fa(o.porchF || 'porch'), fh: 11, door: dir, wl: c.w2, w2: c.w2, gl: 0, fl: I.floor, par: 0, sl: rid, rid, slab: 1, nf: 1 }); m.vols.push(pv); }
        const VQ = { P, L, I, s, f, bx, box, vol, build, mass, paint: H.paint, tree: H.tree, rnd, snow, dir, rid, wl: c.wl, w2: c.w2, ac: c.ac, fa: o.fa, bb: o.bb, fen: o.fen, wd: L.bid(MAT.wood, '#8a6a48'), old: o.old && id(o.old) };
        if (o.hs) Vern.ridge(VQ, m.T, o.hs, o.hs === 3 ? c.w2 : I.dark2); if (o.cone) Vern.cones(VQ, m, { cone: o.cone, rid }); if (o.crown) Vern.crown(VQ, m.T); if (o.keep) Vern.keep(VQ, m);
        // the ground of the house in the mask of the plan: every volume that starts lower than 9 cells, and every volume that
        // stands on the posts of the house however high they are (no tree grows through its floor); what is open below (a porch of piers)
        // or starts higher (a jetty) leaves the ground free
        const top = Math.max(8, y0), own = v => (v.y0 | 0) <= top;
        H.paint(r.x0, r.z0, r.x1, r.z1, SM.YARD); for (const v of m.vols) if (own(v) && !(v.F && v.F.pr)) H.paint(v.x0, v.z0, v.x1, v.z1, SM.BLD);
        done(m, dir, sk);
        // the garden: a hedge, a fence or a wall along the street with a gate, a path to the door, a tree, flowers
        const gk = o.gard || 0, gid = gk === 1 ? hedge : gk === 2 ? c.w2 : gk === 3 ? I.stone : gk === 4 ? I.white : 0, gh = gk === 1 ? 3 : gk === 3 ? 4 : 2;
        if (gid && fg >= 3) { bx(f, 0, 0, 0, mid - 3, 0, gh, gid); bx(f, mid + 3, 0, 0, f.len - 1, 0, gh, gid); bx(f, 0, 0, 0, 0, fg + hd, gh, gid); bx(f, f.len - 1, 0, 0, f.len - 1, fg + hd, gh, gid); if (gk > 1) for (const u of [mid - 3, mid + 3]) bx(f, u, 0, 0, u, 0, gh + 1, gid); }
        if (o.fen && fg >= 3) Vern.fence(VQ, o.fen, mid, f.dep - 2, !(P.s.seed >> 3 & 1), !o.sh && f.len - 2 - hw < 5 ? fg + hd : 0);
        if (fg >= 3) bx(f, mid - 1, 0, -1, mid + 1, fg - 1, -1, I.walk);
        const taken = o.yard && Vern.yard(VQ, o.yard, [u0, fg - (y0 ? 4 : 0), u0 + hw - 1, fg + hd - 1], mid);
        if (!snow && o.beds !== 0) for (const u of [u0 + 2, u0 + hw - 4]) if (Math.abs(u - mid) > 5 && fg >= 4) { bx(f, u, fg - 2, 0, u + 2, fg - 2, 0, I.soil); for (let i = 0; i < 3; i++) if (rnd() < .8) bx(f, u + i, fg - 2, 1, u + i, fg - 2, 1, rnd.pick(I.flowers)); }
        const spot = () => [u0 > f.len - u0 - hw ? rnd.int(3, Math.max(3, u0 - 4)) : rnd.int(Math.min(f.len - 4, u0 + hw + 3), f.len - 4), rnd.int(fg + 2, f.dep - 4)];
        let tr = spot(); for (let i = 0; tr && taken && taken(tr[0], tr[1]); i++) tr = i < 7 ? spot() : null;   // (the tree of a yard stands beside its things)
        const tp = tr && f.pt(tr[0], tr[1]);
        if (f.len - hw >= 12 && rnd() < (o.treeP == null ? .7 : o.treeP) && tp) H.tree(tp[0], tp[1], rnd.int(12, 20));
        return 0;
      },
      // a big block that fills its lot: several shops in the ground floor, with a court when the lot is deep
      block(r0, r, dir, z, o) {
        const f = fm(r, dir), c = cols(o), n = walk(Math.max(2, storeys(o, z)), 0, f.len), lw = HO && (n - 1) * fh > HOIST.rise ? W1 + HOIST.W : 0, roof = Array.isArray(o.roof) ? rnd.pick(o.roof) : o.roof, arc = o.arc && (o.arcP == null || P.arcOn) ? o.arc : 0, rid = c.rid || roofOf();
        const ct = o.court && f.len >= 50 && f.dep >= 52 && rnd() < o.court, t0 = ct ? rnd.int(15, 18) : 0, t = RM && ct ? Math.max(t0, (o.shop ? D1s : D1) + arc) : t0, court = ct && !(RM && (f.len < 2 * t + 12 || f.dep < 2 * t + 12)),   // (the ranges round a court are as deep as a flat with its stairs)
          O = Object.assign({}, o, c, { n, roof, rid, arc: 0, sk: '', k: o.k ? rnd.range(o.k[0], o.k[1]) : 0, orm: 0 });
        const up = mass(court ? f.rc(0, 0, f.len - 1, t - 1) : f.rc(0, 0, f.len - 1, f.dep - 1), dir, Object.assign({}, O, { up: 1, y0: fh, n: n - 1, gm: 0, jet: 0, orm: o.orm && rnd() < o.orm ? 2 : 0, chim: o.chim }));
        for (const v of up.vols) { v.f0 = (v.f0 | 0) + 1; v.nf = n; v.door = -1; } build(up.vols);
        if (court) { const wings = [f.rc(0, f.dep - t, f.len - 1, f.dep - 1), f.rc(0, t, t - 1, f.dep - t - 1), f.rc(f.len - t, t, f.len - 1, f.dep - t - 1)], vs = []; for (const R of wings) { const w = mass(R, dir, Object.assign({}, O, { gm: 0, up: 1 })); w.G.door = -1; vs.push(...w.vols); } build(vs); const tp = f.pt(f.len >> 1, f.dep >> 1); if (f.len - 2 * t >= 16) H.tree(tp[0], tp[1], rnd.int(12, 18)); }
        // the ground floor of the street front: a row of shops (or flats), behind an arcade if the town has them
        // (lw: under a block higher than one climbs on foot every unit is as wide as its stairs with the lift beside them, HOIST_GW)
        const ns0 = Math.max(1, Math.round(f.len / rnd.int(22, 30))), ns = RM ? Math.max(1, Math.min(ns0, Math.floor(f.len / Math.max(lw, minW((court ? t : f.dep) - arc) || W1)))) : ns0, gd = court ? t - 1 : f.dep - 1;
        for (let i = 0; i < ns; i++) {
          const u0 = Math.round(f.len * i / ns), u1 = Math.round(f.len * (i + 1) / ns) - 1, sk = rnd() < sp((o.shop || 0) * (z ? .5 : 1)) ? Venue.pick(P, s, rnd) : '';
          const g = vol(...f.rc(u0, arc, u1, gd), 0, fh, { wl: c.wl, w2: c.w2, ac: c.ac, gm: c.gm, F: fa(o.fa, !!sk), door: dir, dw: sk ? 3 : 2, gf: sk ? 1 : 0, aw: sk && o.aw && !arc ? rnd.pick(I.awn) : 0, par: 0, nf: n, pw: (i > 0 ? 1 << ((dir + (dir & 2 ? 1 : 3)) & 3) : 0) | (i < ns - 1 ? 1 << ((dir + (dir & 2 ? 3 : 1)) & 3) : 0), ap: 1 << dir, seed: rnd.int(0, 1e6) });
          const bd = build([g]); if (sk) H.shop(bd, g, dir, sk); else home(g, dir);
        }
        if (arc) build([vol(...f.rc(0, 0, f.len - 1, arc - 1), 0, fh, { F: fa(o.arcF || 'arc'), door: dir, wl: c.gm || c.wl, w2: c.w2, gl: 0, fl: I.plaza, par: 0, nf: 1 })]);
        // on the roof: a tank, a lift house or a roof garden
        if (up.T.rt === 'flat' && o.rooft) { const T = up.T, x = rnd.int(T.x0 + 3, Math.max(T.x0 + 3, T.x1 - 9)), zz = rnd.int(T.z0 + 3, Math.max(T.z0 + 3, T.z1 - 9)), y = n * fh; if (o.rooft === 1) { for (const [a, b] of [[0, 0], [5, 0], [0, 5], [5, 5]]) box(x + a, y, zz + b, x + a, y + 5, zz + b, I.dark); box(x, y + 6, zz, x + 5, y + 12, zz + 5, I.dark2, 1); box(x - 1, y + 13, zz - 1, x + 6, y + 13, zz + 6, I.dark); } else box(x, y, zz, x + 5, y + 4, zz + 4, I.dark); }
        return arc;
      },
      // a tower on a podium of shops: the shaft stands back from the street, the top steps in once more
      tower(r0, r, dir, z, o) {
        const f = fm(r, dir), c = cols(o), pn = o.pod || 1, n = walk(clamp(rnd.int(o.n[0], o.n[1]) - z * 2, 4, top9 - pn - 1), pn * fh, f.len); let ins = rnd.int(2, 5); const sk = rnd() < sp(o.shop || 0) ? Venue.pick(P, s, rnd) : '';   // (a lot too narrow for a lift: no higher than one climbs)
        // (the shaft and its stepped top stand back only as far as the stairs up through them leave room)
        const lim = RM ? Math.min(f.len - W1 - 4 - (HO ? HOIST.W : 0), f.dep - D1 - 4) : 1e3; if (ins * 2 > lim) ins = Math.max(0, lim >> 1);   // (and of the lift beside them, HOIST_GW)
        const pod = mass(f.rc(0, 0, f.len - 1, f.dep - 1), dir, Object.assign({}, o, c, { n: pn, fa: o.pfa || o.fa, roof: 'flat', par: 1, sk, gl: 0 || I.glass, aw: 0 })); done(pod, dir, sk);
        const step0 = o.step && n > 7 && rnd() < o.step ? Math.max(2, Math.round(n * rnd.range(.2, .35))) : 0, step = RM && ins * 2 + 6 > lim ? 0 : step0, vs = [];
        const sh = mass(f.rc(ins, ins + 1, f.len - 1 - ins, f.dep - 1 - ins), dir, Object.assign({}, o, c, { up: 1, y0: pn * fh, n: n - step, roof: 'flat', par: 1, sk: '', gm: 0 })); vs.push(...sh.vols);
        let T = sh.T; if (step) { const s2 = mass(f.rc(ins + 3, ins + 4, f.len - 4 - ins, f.dep - 4 - ins), dir, Object.assign({}, o, c, { up: 1, y0: (pn + n - step) * fh, n: step, roof: 'flat', par: 1, sk: '', gm: 0 })); for (const v of s2.vols) v.f0 = (v.f0 | 0) + n - step; vs.push(...s2.vols); T = s2.T; }
        for (const v of vs) { v.f0 = (v.f0 | 0) + pn; v.nf = n + pn; v.door = -1; }
        build(vs); const y = (pn + n) * fh, cx = (T.x0 + T.x1) >> 1, cz = (T.z0 + T.z1) >> 1; box(cx - 3, y, cz - 3, cx + 3, y + 5, cz + 3, I.dark, 1); if (rnd() < .5) box(cx, y + 6, cz, cx, y + 6 + rnd.int(8, 20), cz, I.dark);
        return 0;
      },
      // cubes stacked into terraces: every storey is smaller than the one below, its roof is the terrace of the next
      stack(r0, r, dir, z, o) {
        const f = fm(r, dir), c = cols(o), n = clamp(rnd.int(o.n[0], o.n[1]) - (z > 1 ? 1 : 0), 1, 4), sk = rnd() < sp((o.shop || 0) * (z ? .5 : 1)) ? Venue.pick(P, s, rnd) : '', vs = [];
        let u0 = 0, u1 = f.len - 1, w0 = 0, w1 = f.dep - 1, T = null, cs = null;
        for (let i = 0; i < n; i++) {
          // (a terrace keeps the room of the stairs up to it, or is not built)
          if (i) { let cu = Math.round((u1 - u0) * rnd.range(.25, .45)), cw = Math.round((w1 - w0) * rnd.range(.2, .4)); const c = rnd() < .5;
            if (RM) { cu = Math.min(cu, u1 - u0 + 1 - W1); cw = Math.min(cw, w1 - w0 + 1 - D1); if (cu < 4 || cw < 4) break; }
            if (cs == null) cs = c; if (cs) u0 += cu; else u1 -= cu; w0 += cw; if (u1 - u0 < 16 || w1 - w0 < 16) break; if (RM && !Dwell.fits(u1 - u0 + 1, w1 - w0 + 1, fh)) break; }   // every terrace steps back from the same side, so the stairs in the back corner reach them all
          const m = mass(f.rc(u0, w0, u1, w1), dir, Object.assign({}, o, c, o.mix && i ? { wl: rnd.pick(TH.walls) } : null, { y0: i * fh, n: 1, roof: 'flat', par: 2, sk: i ? '' : sk, gm: 0, arc: 0, jet: 0 }));
          if (i) { for (const v of m.vols) { v.f0 = i; v.door = dir; v.dw = 1; } vs.push(...m.vols); } else done(m, dir, sk);
          T = m.T;
        }
        if (vs.length) build(vs);
        if (o.dome && T && rnd() < o.dome) { const d = Math.min(T.x1 - T.x0, T.z1 - T.z0, 14) - 2, cx = (T.x0 + T.x1) >> 1, cz = (T.z0 + T.z1) >> 1, h = d >> 1; if (d >= 8) build([vol(cx - h, cz - h, cx + h, cz + h, T.y0 + T.h, 2, { wl: c.wl, rt: 'dome', rid: c.ac, gl: 0, slab: 0, fl: c.wl, sl: c.wl })]); }
        return 0;
      },
    };
    return K;
  },
  FA0: { barn: { wp: 9, ww: 3, ws: 4, wh: 5, qn: 1, bd: 2 }, arc: { pr: 1, ap: 8, ar: 1 }, porch: { pr: 1, ap: 10, ar: 3 }, post: { pr: 1, ap: 8, ar: 3 }, ver: { pr: 1, ap: 8, ar: 3, rl: 1 } },
  // which type builds on the next lot of zone z, and the lot it wants: { ty, o, w, d, g, sb }
  next(K, A, z, rnd, shop) {
    const list = A.ty[Math.min(z, A.ty.length - 1)]; let tot = 0; for (const t of list) tot += t[1];
    let r = rnd() * tot, t = list[0]; for (const q of list) { r -= q[1]; if (r < 0) { t = q; break; } }
    const o = t[2], D = Arch.LOT[t[0]], w = o.lw || D.w, d = o.ld || D.d;
    const up = K.lotW && o.n && o.n[1] > 1;   // a type that may have upper storeys asks for a lot that holds their stairs, on its second try too (34_settle.js)
    // (and one that may rise higher than one climbs on foot for a lot that holds the lift beside its stairs too, HOIST_GW)
    const lw = up && K.lift && t[0] !== 'row' && (o.n[1] + (o.pod | 0) - 1) * K.fh > HOIST.rise ? K.lift : 0;
    return { ty: t[0], o, w: Math.max(rnd.int(w[0], w[1]), up ? K.lotW + lw : 0), d: Math.max(rnd.int(d[0], d[1]), up ? (t[0] === 'row' ? K.rowD + (o.arc | 0) : (shop === undefined ? o.shop : shop) ? K.lotDs : K.lotD) : 0),   // (a row: deep enough for narrow houses with their stairs along a side wall)
      g: o.g == null ? D.g : o.g, sb: D.sb, nw: up ? (t[0] === 'row' ? K.rowW : K.lotW + lw) : o.sh ? o.hw[0] + 4 : 20, nd: up ? (t[0] === 'row' ? K.rowD + (o.arc | 0) : (shop === undefined ? o.shop : shop) ? K.lotDs : K.lotD) : o.sh ? o.hw[0] + o.fg[1] + 3 : 24 };   // (a round house needs its whole breadth: the room in it is a square)
  },
  // the lot a type asks for: width along the street, depth, the gap to the neighbours, the setback
  LOT: { row: { w: [34, 62], d: [34, 46], g: 0, sb: 0 }, house: { w: [36, 52], d: [38, 52], g: 1, sb: 0 }, block: { w: [48, 76], d: [44, 66], g: 0, sb: 0 }, tower: { w: [44, 60], d: [44, 60], g: 2, sb: 0 }, stack: { w: [30, 46], d: [32, 46], g: 0, sb: 0 } },
};

// ---------- the grammars: for every style a few characters of town (a town draws one by its seed) ----------
// st — traits of the style this character changes (34_settle.js: roofs, k, o, road, lm …); walls, tr (trim), ac (shutters), gm (ground floors), pl (plinth) — colours;
// fa — facade programs; ty — building types by zone: [type, weight, options]; nw, nr — how many wall colours and roofs one town takes; arcT — chance that the town has arcades
Arch.G = {
  euro: [
    // a half-timbered town: narrow houses with their gables to the street, upper storeys that lean out, arcades around the market
    { walls: [[0, '#efe4c8'], [0, '#e8d8b0'], [0, '#f3ead8'], [0, '#e9c9a0'], [0, '#f0d9c0'], [0, '#e8b8a8'], [0, '#d8dcc0'], [0, '#f2d27a']], tr: [[2, '#4a3324'], [2, '#5a3a22'], [2, '#3a2a20'], [2, '#6a3a2a']], ac: [[2, '#2f5a3a'], [2, '#7a2a2a'], [2, '#34506b'], [2, '#4a3324']], gm: [[5, '#b8ae9c'], [5, '#a39c8f'], [0, '#e8dcc0']],
      fa: { fw: { wp: 7, ww: 3, ws: 4, wh: 6, cm: 3, tb: 1, mu: 1, fb: .3, ln: 1 }, st: { wp: 7, ww: 3, ws: 4, wh: 6, ar: 1, fr: 2, qn: 2, bd: 2, sh: 1, fb: .25, ln: 1, pl: 2 }, arc: { pr: 1, ap: 10, ar: 1 } },
      ty: [
        [['row', 5, { n: [3, 4], uw: [20, 28], fa: 'fw', roof: 'gf', k: [1.2, 1.6], jet: .7, gm: 1, shop: .7, arc: 6, arcP: 1, aw: 1, chim: 1 }], ['row', 2, { n: [3, 4], uw: [22, 30], fa: 'st', roof: 'gf', ge: [1, 1, 0], k: [1.2, 1.5], shop: .6, aw: 1, chim: 1 }]],
        [['row', 4, { n: [2, 3], uw: [22, 30], fa: 'fw', roof: ['ef', 'ef', 'gf'], k: [1.1, 1.4], jet: .5, gm: 1, shop: .25, aw: 1, dorm: .6, chim: 1 }], ['house', 2, { n: [1, 2], fa: 'fw', roof: ['ef', 'gf'], k: [1.1, 1.4], fg: [4, 8], hw: [26, 36], hd: [22, 30], gard: 1, wing: .3, chim: 1, gm: 1, dorm: .4 }]],
        [['house', 1, { n: [1, 2], fa: 'fw', roof: ['ef', 'gf'], k: [1.1, 1.4], fg: [4, 8], hw: [26, 36], hd: [22, 30], gard: 1, wing: .3, chim: 1, gm: 1, dorm: .4 }]],
      ] },
    // a brick merchant town of the north: tall narrow fronts, stepped and neck gables, big windows in white frames, stoops
    { st: { roofs: [[11, '#7a3a2e'], [11, '#4a4a50'], [11, '#8c4a34']], road: [1, '#8a6a5c'], walk: [1, '#9a7a68'], plaza: [1, '#a08672'] },
      walls: [[1, '#9a4a36'], [1, '#7a3a2e'], [1, '#b0583c'], [1, '#8a5a40'], [1, '#5a3a34'], [1, '#a86a4a'], [0, '#e8dcc0'], [1, '#6a4038']], tr: [[0, '#f1ece0'], [5, '#d8d0c0']], ac: [[2, '#2f5a3a'], [2, '#7a2a2a'], [2, '#1f3a4a']], pl: [5, '#8f8b85'], nw: 5,
      fa: { du: { wp: 6, ww: 3, ws: 3, wh: 8, nh: 9, ts: 4, th: 5, fr: 2, mu: 2, pl: 2, ln: 1, cm: 2 }, lo: { wp: 7, ww: 3, ws: 4, wh: 6, fr: 2, mu: 2, sh: 1, pl: 2, ln: 1 } },
      ty: [
        [['row', 1, { n: [3, 5], uw: [16, 22], fa: 'du', roof: 'gf', ge: [1, 2, 2, 2, 0], k: [1.3, 1.7], shop: .5, aw: 1, stoop: 1, pwE: 1, back: 6 }]],
        [['row', 3, { n: [2, 3], uw: [17, 24], fa: 'du', roof: 'gf', ge: [1, 2, 0], k: [1.2, 1.5], shop: .2, aw: 1, stoop: 1, chim: 1 }], ['row', 1, { n: [2, 2], uw: [20, 26], fa: 'lo', roof: 'ef', k: [1.1, 1.3], dorm: .7, chim: 1 }]],
        [['house', 1, { n: [1, 2], fa: 'lo', roof: ['ef', 'gf'], k: [1.1, 1.4], fg: [4, 8], hw: [24, 34], hd: [22, 30], gard: 1, chim: 1, dorm: .5 }], ['row', 1, { n: [2, 2], uw: [20, 26], fa: 'lo', roof: 'ef', k: [1.1, 1.3], dorm: .7, chim: 1 }]],
      ] },
  ],
  medit: [
    // an Italian hill town: ochre and pink plaster, green shutters, low tile roofs, iron balconies, arcades and courts
    { st: { k: .45 }, walls: [[0, '#e8c48a'], [0, '#d9a066'], [0, '#e6b89a'], [0, '#f0d9a8'], [0, '#c98a5a'], [0, '#e9d6c0'], [0, '#d88c6a'], [0, '#f2e2b8']], tr: [[5, '#d8cdb8'], [0, '#f4ecd8']], ac: [[2, '#3f6a4a'], [2, '#4a6a7a'], [2, '#6a4a30'], [2, '#2f5a3a']], gm: [[5, '#c8bca4'], [0, '#e9d6c0']], nw: 5,
      fa: { it: { wp: 7, ww: 3, ws: 3, wh: 7, sh: 1, fr: 1, bd: 2, bk: 1, bp: .3, ck: 1, fb: .15, pl: 1, ln: 1 }, pz: { wp: 8, ww: 3, ws: 3, wh: 8, nh: 9, ar: 1, fr: 2, bd: 1, bk: 1, bc: 1, ck: 2, cn: 1, qn: 2 }, arc: { pr: 1, ap: 9, ar: 1, pw: 0 } },
      ty: [
        [['block', 3, { n: [3, 5], fa: 'pz', roof: 'hip', k: [.4, .5], arc: 6, arcP: 1, court: .8, shop: .7, aw: 1 }], ['row', 3, { n: [3, 4], uw: [22, 30], fa: 'it', roof: 'ef', k: [.4, .5], shop: .6, arc: 6, arcP: 1, aw: 1 }]],
        [['row', 3, { n: [2, 3], uw: [22, 30], fa: 'it', roof: 'ef', k: [.4, .5], shop: .25, aw: 1 }], ['house', 2, { n: [2, 2], fa: 'it', roof: 'hip', k: [.4, .5], fg: [5, 9], hw: [28, 38], hd: [24, 32], gard: 3, porch: .4, porchF: 'arc', wing: .3 }]],
        [['house', 1, { n: [1, 2], fa: 'it', roof: 'hip', k: [.4, .5], fg: [5, 9], hw: [28, 38], hd: [24, 32], gard: 3, porch: .4, porchF: 'arc', wing: .4 }]],
      ] },
    // an island town: white cubes piled up the slope, blue doors, shutters and domes, roof terraces
    { st: { rt: ['flat'], road: [5, '#d8d4c8'], walk: [5, '#e4e0d4'], plaza: [5, '#e4e0d4'], wallP: 0 }, walls: [[0, '#ffffff'], [0, '#f7f3ea'], [0, '#f4f1e8'], [0, '#fbf6ee']], tr: [[0, '#ffffff']], ac: [[0, '#2f6fb0'], [0, '#1f5a9a'], [0, '#3a8ab0'], [0, '#2f6fb0'], [0, '#b0503a']], arcT: 0,
      fa: { cy: { wp: 8, ww: 2, ws: 4, wh: 6, sh: 1, cm: 3, fb: .25 }, post: { pr: 1, ap: 8, ar: 1 } },
      ty: [
        [['stack', 4, { n: [2, 4], fa: 'cy', shop: .6, aw: 1, wr: 1, dome: .2 }], ['row', 2, { n: [2, 3], uw: [18, 26], fa: 'cy', roof: 'flat', par: 2, shop: .5, aw: 1, wr: 1 }]],
        [['stack', 4, { n: [2, 3], fa: 'cy', shop: .2, wr: 1, dome: .12 }], ['row', 1, { n: [1, 2], uw: [18, 26], fa: 'cy', roof: 'flat', par: 2, wr: 1 }]],
        [['stack', 2, { n: [1, 2], fa: 'cy', wr: 1 }], ['house', 1, { n: [1, 1], fa: 'cy', roof: 'flat', par: 2, wr: 1, fg: [4, 8], hw: [22, 30], hd: [20, 28], gard: 4, porch: .5, porchF: 'post' }]],
      ] },
  ],
  nordic: [
    // a wooden harbour town: painted board houses, white corner boards and frames, steep slate roofs, wharf rows in the middle
    { walls: [[19, '#a8382c'], [19, '#b8402f'], [19, '#d9a53a'], [19, '#3d6a8a'], [19, '#e8e2d2'], [19, '#5a7a5a'], [19, '#8a2f2a'], [19, '#c8703a']], tr: [[0, '#f4f1e8']], ac: [[0, '#f4f1e8']], pl: [5, '#8f8b85'], nw: 6,
      fa: { no: { wp: 7, ww: 3, ws: 4, wh: 6, fr: 3, qn: 1, mu: 2, pl: 2, ln: 1 } },
      ty: [
        [['row', 1, { n: [2, 3], uw: [18, 24], fa: 'no', roof: 'gf', k: [1.3, 1.6], shop: .5, back: 8 }]],
        [['row', 1, { n: [2, 2], uw: [20, 26], fa: 'no', roof: ['gf', 'ef'], k: [1.3, 1.5], shop: .2, chim: 1 }], ['house', 3, { n: [1, 2], fa: 'no', roof: ['ef', 'gf'], k: [1.2, 1.5], fg: [4, 8], hw: [24, 34], hd: [20, 28], gard: 4, porch: .5, chim: 1, dorm: .3 }]],
        [['house', 1, { n: [1, 2], fa: 'no', roof: ['ef', 'gf'], k: [1.2, 1.5], fg: [5, 9], hw: [24, 34], hd: [20, 28], gard: 4, porch: .5, chim: 1, wing: .4 }]],
      ] },
    // a mountain village: broad chalets under low roofs with deep eaves, a stone ground floor, wooden balconies full of flowers
    { st: { k: .6, o: 3, roofs: [[11, '#5a4a3c'], [11, '#6a5a4a'], [5, '#6a6a70']], lm: 'church' }, walls: [[0, '#f1ece0'], [2, '#7a5234'], [2, '#8b5f3d'], [0, '#ece4d0'], [2, '#6a4630']], tr: [[2, '#4a3324'], [2, '#5a3a22']], ac: [[2, '#2f5a3a'], [2, '#7a2a2a'], [2, '#4a3324']], gm: [[5, '#a39c8f'], [5, '#b8ae9c'], [0, '#f1ece0']],
      fa: { ch: { wp: 7, ww: 3, ws: 4, wh: 5, sh: 1, bk: 4, bc: 1, bd2: 3, fb: .6, vg: 1 } },
      ty: [
        [['house', 1, { n: [3, 3], fa: 'ch', roof: 'gf', k: [.55, .7], ov: 3, gm: 1, fg: [3, 5], hw: [32, 42], hd: [28, 36], chim: 2, shop: .5 }]],
        [['house', 1, { n: [2, 3], fa: 'ch', roof: 'gf', k: [.55, .7], ov: 3, gm: 1, fg: [4, 8], hw: [30, 40], hd: [26, 34], gard: 2, chim: 2 }]],
        [['house', 1, { n: [2, 2], fa: 'ch', roof: 'gf', k: [.55, .7], ov: 3, gm: 1, fg: [4, 8], hw: [28, 36], hd: [24, 32], gard: 2, chim: 2 }]],
      ] },
  ],
  asian: [
    // a town of merchant houses: dark wooden fronts with lattice windows, grey tile roofs with deep eaves, gardens behind white walls
    { st: { k: .6, o: 2 }, walls: [[2, '#6a4630'], [2, '#7a5234'], [0, '#f3eee0'], [2, '#5a3a28'], [0, '#efe8d6']], tr: [[2, '#3a2a20'], [2, '#4a3324']], ac: [[2, '#3a2a20']], gm: [[2, '#5a3a28'], [2, '#6a4630']], pl: [5, '#8f8b85'],
      fa: { ma: { wp: 6, ww: 4, ws: 3, wh: 7, gs: 2, gh: 9, mu: 3, tb: 3, cm: 1, ln: 1, pl: 1 }, te: { wp: 8, ww: 5, ws: 2, wh: 9, mu: 4, tb: 3, cm: 2, pl: 2 } },
      ty: [
        [['row', 1, { n: [2, 2], uw: [20, 28], fa: 'ma', roof: 'ef', k: [.55, .7], ov: 2, shop: .6, aw: 1, back: 8 }]],
        [['row', 2, { n: [1, 2], uw: [20, 28], fa: 'ma', roof: 'ef', k: [.55, .7], ov: 2, shop: .25 }], ['house', 2, { n: [1, 2], fa: 'te', roof: 'hip', k: [.6, .75], ov: 3, fg: [6, 10], hw: [26, 36], hd: [22, 30], gard: 4, porch: .5, porchF: 'post', treeP: .9, beds: 0 }]],
        [['house', 1, { n: [1, 1], fa: 'te', roof: 'hip', k: [.6, .75], ov: 3, fg: [6, 10], hw: [26, 36], hd: [22, 30], gard: 4, porch: .5, porchF: 'post', treeP: .9, beds: 0 }]],
      ] },
    // a white-walled water town: tall blank walls with small windows, black tiles, fire walls that step up between the houses, courts inside
    { st: { k: .7, o: 1, roofs: [[11, '#33363c'], [11, '#2c3036'], [11, '#3d4046']], road: [5, '#a8a8a4'], walk: [5, '#b8b6b0'], plaza: [5, '#b8b6b0'] }, walls: [[0, '#f4f2ec'], [0, '#efede6'], [0, '#e8e6de'], [0, '#f8f6f0']], tr: [[5, '#3a3d44'], [5, '#33363c']], ac: [[2, '#5a2a22'], [2, '#3a2a20']], pl: [5, '#8f8b85'],
      fa: { hz: { wp: 9, ww: 2, ws: 5, wh: 5, fr: 2, cm: 3, pl: 2, ln: 1 }, ct: { wp: 6, ww: 4, ws: 3, wh: 7, mu: 3, cm: 2, pl: 1 } },
      ty: [
        [['row', 3, { n: [2, 3], uw: [22, 30], fa: 'hz', roof: 'ef', ge: 1, k: [.6, .8], shop: .6, aw: 1, pwE: 1 }], ['block', 1, { n: [2, 2], fa: 'ct', roof: 'hip', k: [.6, .7], court: 1, shop: .3, lw: [50, 60], ld: [54, 64] }]],
        [['row', 3, { n: [2, 2], uw: [22, 30], fa: 'hz', roof: 'ef', ge: 1, k: [.6, .8], shop: .2 }], ['block', 1, { n: [2, 2], fa: 'ct', roof: 'hip', k: [.6, .7], court: 1, shop: 0, lw: [50, 60], ld: [54, 64] }]],
        [['row', 1, { n: [1, 2], uw: [24, 32], fa: 'hz', roof: 'ef', ge: 1, k: [.6, .8], g: 2 }]],
      ] },
  ],
  adobe: [
    // a medina: blank earth walls around courts, a souk under pointed arches, wooden bay windows, flat roofs with toothed parapets
    { walls: [[0, '#d9b98a'], [0, '#cfa878'], [0, '#e0c59a'], [0, '#c79a6a'], [0, '#e6d2a8'], [0, '#d4a880']], tr: [[2, '#6a4a30'], [2, '#5a3a22']], ac: [[2, '#2f6a6a'], [2, '#34506b'], [2, '#6a4a30']], arcT: .8,
      fa: { ad: { wp: 9, ww: 2, ws: 6, wh: 4, vg: 1, cm: 3, ar: 1 }, ri: { wp: 7, ww: 3, ws: 4, wh: 6, ar: 1, mu: 3, cm: 3, od: 2 }, arc: { pr: 1, ap: 8, ar: 2 } },
      ty: [
        [['block', 3, { n: [2, 3], fa: 'ri', roof: 'flat', par: 2, mer: 1, court: 1, shop: .7, arc: 6, arcP: 1, aw: 1, orm: .7, wr: 1 }], ['stack', 2, { n: [2, 3], fa: 'ad', shop: .5, aw: 1, wr: 1, mer: 1 }]],
        [['stack', 3, { n: [1, 3], fa: 'ad', shop: .2, wr: 1 }], ['block', 1, { n: [2, 2], fa: 'ri', roof: 'flat', par: 2, court: 1, shop: .2, wr: 1, lw: [50, 58], ld: [54, 62] }]],
        [['stack', 1, { n: [1, 2], fa: 'ad', wr: 1 }]],
      ] },
    // a town of tower houses: tall narrow houses of dark earth, every window in a white frame, white bands and battlements
    { st: { lm: 'mosque' }, walls: [[0, '#b0825a'], [0, '#a07450'], [0, '#bc8e64'], [0, '#96684a'], [0, '#c49a70']], tr: [[0, '#f4f1e8']], ac: [[2, '#2f6a6a'], [2, '#6a4a30']], arcT: 0,
      fa: { ye: { wp: 6, ww: 2, ws: 4, wh: 6, ts: 4, th: 7, fr: 3, bd: 1, ar: 1, cm: 2 } },
      ty: [
        [['row', 1, { n: [4, 6], uw: [16, 21], fa: 'ye', roof: 'flat', par: 2, mer: 1, shop: .5, aw: 1, wr: 1, pwE: 1, back: 8, pid: 0 }]],
        [['row', 1, { n: [3, 5], uw: [16, 21], fa: 'ye', roof: 'flat', par: 2, mer: 1, shop: .2, wr: 1, g: 1 }]],
        [['row', 1, { n: [2, 4], uw: [18, 22], fa: 'ye', roof: 'flat', par: 2, mer: 1, wr: 1, g: 2, lw: [18, 40] }]],
      ] },
  ],
  modern: [
    // a downtown: glass towers on podiums of shops, slabs of flats with glass balconies, flat-roofed town houses at the edge
    { walls: [[6, '#e9ecef'], [6, '#d2d8de'], [0, '#c9ccd2'], [0, '#f4f4f2'], [6, '#b8c0c8'], [7, '#3d4450'], [0, '#e6dfd0']], tr: [[7, '#3d4450'], [7, '#5a626c'], [6, '#e9ecef']], ac: [[7, '#3d4450']], gm: [[7, '#3d4450'], [6, '#8d8f92']], nw: 5,
      fa: { cw: { wp: 4, ww: 3, ws: 1, wh: 12, cm: 0, bd: 1 }, gr: { wp: 5, ww: 3, ws: 2, wh: 10, cm: 1, pi: 1 }, ap: { wp: 8, ww: 5, ws: 3, wh: 8, bk: 3, bc: 2, bd2: 3, cm: 1 }, th: { wp: 9, ww: 6, ws: 2, wh: 9, gs: 2, gh: 9, cm: 2, bk: 3, bp: .4, bd2: 2 } },
      ty: [
        [['tower', 4, { n: [10, 26], fa: 'cw', pfa: 'gr', pod: 2, shop: .8, tint: 1, step: .5 }], ['tower', 2, { n: [8, 18], fa: 'gr', pod: 1, shop: .7, tint: 1, step: .3 }], ['block', 2, { n: [5, 8], fa: 'ap', roof: 'flat', par: 1, shop: .7, aw: 1, rooft: 2 }]],
        [['block', 3, { n: [4, 7], fa: 'ap', roof: 'flat', par: 1, shop: .4, aw: 1, rooft: 2, court: .4 }], ['tower', 1, { n: [8, 14], fa: 'gr', pod: 1, shop: .5, tint: 1 }], ['row', 2, { n: [2, 3], uw: [20, 26], fa: 'th', roof: 'flat', par: 1, gm: 1 }]],
        [['row', 1, { n: [2, 3], uw: [20, 26], fa: 'th', roof: 'flat', par: 1, gm: 1 }], ['house', 2, { n: [1, 2], fa: 'th', roof: 'flat', par: 1, fg: [5, 9], hw: [28, 38], hd: [22, 30], gard: 1 }]],
      ] },
    // a district of panel blocks: long slabs with rows of balconies standing in green yards, a few shops in the ground floors
    { st: { lm: 'tower' }, walls: [[6, '#d8d4c8'], [6, '#c8ccd0'], [6, '#e0d8c0'], [6, '#c9d2c4'], [6, '#d8c8c0'], [6, '#bcc4cc']], tr: [[6, '#f1ece0'], [6, '#a8aab0']], ac: [[0, '#6a9ab8'], [0, '#c8a04a'], [0, '#8ab08a'], [0, '#c87a5a']], gm: [[6, '#8d8f92']],
      fa: { pn: { wp: 7, ww: 4, ws: 4, wh: 6, bk: 2, bc: 2, bd2: 2, bd: 1, cm: 2 }, pt: { wp: 7, ww: 3, ws: 4, wh: 6, bd: 1, cm: 3, bk: 2, bp: .5 } },
      ty: [
        [['block', 3, { n: [5, 9], fa: 'pn', roof: 'flat', par: 1, shop: .6, aw: 1, rooft: 2, g: 3, lw: [64, 96], ld: [30, 36] }], ['tower', 1, { n: [9, 16], fa: 'pt', pod: 1, shop: .5 }]],
        [['block', 1, { n: [5, 9], fa: 'pn', roof: 'flat', par: 1, shop: .2, rooft: 2, g: 4, lw: [64, 96], ld: [30, 36] }]],
        [['block', 1, { n: [4, 5], fa: 'pn', roof: 'flat', par: 1, shop: .1, rooft: 2, g: 4, lw: [56, 80], ld: [30, 36] }]],
      ] },
  ],
  brick: [
    // a mill town: brick terraces with bay windows and chimney pots, warehouses with arched windows between brick piers
    { walls: [[1, '#a5503a'], [1, '#8c4b3b'], [1, '#b4553d'], [1, '#96523f'], [1, '#7a4436'], [1, '#c47a52']], tr: [[5, '#d8cfc0'], [0, '#f1ece0']], ac: [[2, '#2f4a3a'], [2, '#1f3a4a'], [2, '#5a2a22']], pl: [5, '#6a6660'],
      fa: { tr: { wp: 6, ww: 3, ws: 4, wh: 7, fr: 2, mu: 1, pl: 1, ln: 1, od: 2 }, wh: { wp: 6, ww: 3, ws: 4, wh: 8, ar: 1, pi: 2, bd: 2, cn: 1, ck: 1, mu: 4 } },
      ty: [
        [['block', 3, { n: [3, 5], fa: 'wh', roof: 'flat', par: 2, shop: .7, aw: 1, rooft: 1 }], ['row', 2, { n: [3, 3], uw: [18, 22], fa: 'tr', roof: 'ef', k: [.8, 1], shop: .6, aw: 1, chim: 1, orm: .4 }]],
        [['row', 4, { n: [2, 3], uw: [16, 20], fa: 'tr', roof: 'ef', k: [.8, 1], chim: 1, orm: .6, stoop: 1, lw: [48, 80] }], ['block', 1, { n: [2, 4], fa: 'wh', roof: ['flat', 'ef'], k: [.5, .6], par: 2, shop: .2, rooft: 1 }]],
        [['row', 3, { n: [2, 2], uw: [16, 20], fa: 'tr', roof: 'ef', k: [.8, 1], chim: 1, orm: .5, stoop: 1 }], ['house', 1, { n: [2, 2], fa: 'tr', roof: ['ef', 'hip'], k: [.8, 1], fg: [4, 8], hw: [24, 32], hd: [22, 28], gard: 1, chim: 1 }]],
      ] },
    // a city of brownstones: high stoops, heavy cornices, fire escapes, mansards, cast-iron fronts on the avenues
    { st: { roofs: [[11, '#3a3d44'], [11, '#4a4f5c']] }, walls: [[5, '#6a4a3a'], [5, '#7a5644'], [1, '#8c4b3b'], [5, '#5a4034'], [1, '#a5503a'], [5, '#8a7a6a'], [0, '#d8d0c0']], tr: [[5, '#4a3a30'], [5, '#d8cfc0'], [7, '#3a3a40']], ac: [[7, '#3a3a40']], pl: [5, '#5a5650'], nw: 5,
      fa: { bs: { wp: 6, ww: 3, ws: 3, wh: 8, fr: 2, ck: 2, cn: 2, bd: 2, bk: 1, bp: .18, pl: 3, ln: 1, od: 2 }, ma: { wp: 6, ww: 3, ws: 3, wh: 8, ts: 3, th: 5, fr: 2, ck: 1, bd: 2, at: 2, pl: 3, ln: 1 }, ci: { wp: 5, ww: 3, ws: 2, wh: 10, pi: 1, bd: 1, ck: 2, cn: 2, cm: 1 } },
      ty: [
        [['block', 3, { n: [4, 6], fa: 'ci', roof: 'flat', par: 1, shop: .8, aw: 1, rooft: 1 }], ['row', 2, { n: [4, 5], uw: [18, 22], fa: 'bs', roof: 'flat', par: 1, shop: .5, aw: 1, orm: .3 }], ['tower', 1, { n: [8, 14], fa: 'ci', pod: 1, shop: .7, step: .8 }]],
        [['row', 3, { n: [3, 4], uw: [18, 22], fa: 'bs', roof: 'flat', par: 1, stoop: 1, orm: .4, lw: [54, 84] }], ['row', 2, { n: [3, 4], uw: [18, 22], fa: 'ma', roof: 'man', stoop: 1, lw: [54, 84] }]],
        [['row', 1, { n: [3, 3], uw: [18, 22], fa: 'bs', roof: 'flat', par: 1, stoop: 1, orm: .4 }], ['row', 1, { n: [3, 3], uw: [18, 22], fa: 'ma', roof: 'man', stoop: 1 }]],
      ] },
  ],
  rustic: [
    // a farming village: thatched cottages behind picket fences, porches, barns with big doors
    { walls: [[0, '#efe6d0'], [19, '#8b5f3d'], [0, '#e8dcc0'], [5, '#a8a094'], [19, '#9a6e44'], [0, '#f1e4c4']], tr: [[2, '#5a3a22'], [2, '#4a3324']], ac: [[2, '#2f5a3a'], [2, '#34506b'], [2, '#7a2a2a']],
      fa: { cot: { wp: 9, ww: 3, ws: 5, wh: 5, mu: 2, sh: 1, fb: .35, ln: 1 }, barn: { wp: 12, ww: 2, ws: 8, wh: 3, tb: 2 } },
      ty: [
        [['house', 3, { n: [1, 2], fa: 'cot', roof: ['hip', 'ef'], k: [1, 1.25], ov: 2, fg: [4, 7], hw: [26, 36], hd: [20, 28], gard: 2, porch: .5, chim: 2, shop: .4 }], ['row', 1, { n: [1, 2], uw: [24, 30], fa: 'cot', roof: 'ef', k: [1, 1.2], ov: 1, shop: .6, aw: 1, chim: 2 }]],
        [['house', 4, { n: [1, 1], fa: 'cot', roof: ['hip', 'ef', 'gf'], k: [1, 1.25], ov: 2, fg: [5, 9], hw: [24, 34], hd: [20, 26], gard: 2, porch: .5, chim: 2, wing: .4 }], ['house', 1, { n: [1, 1], fa: 'barn', roof: 'gf', k: [1.1, 1.3], ov: 1, fg: [6, 10], hw: [26, 34], hd: [30, 40], dw: 4, beds: 0, barn: 1 }]],
        [['house', 3, { n: [1, 1], fa: 'cot', roof: ['hip', 'ef', 'gf'], k: [1, 1.25], ov: 2, fg: [5, 9], hw: [24, 34], hd: [20, 26], gard: 2, porch: .5, chim: 2, wing: .4 }], ['house', 1, { n: [1, 1], fa: 'barn', roof: 'gf', k: [1.1, 1.3], ov: 1, fg: [6, 10], hw: [26, 34], hd: [30, 40], dw: 4, beds: 0, barn: 1 }]],
      ] },
    // a frontier town: board houses with square false fronts along one dusty main street, a boardwalk under porch roofs
    { st: { roofs: [[2, '#6a5a48'], [2, '#5a4a3c'], [7, '#8a8a88']], road: [12, '#a08458'], walk: [2, '#8a6a48'], plaza: [12, '#a88c60'], path: [12, '#a08458'], k: .7, lm: 'windmill' }, walls: [[19, '#b8a888'], [19, '#9a8468'], [19, '#c8b490'], [19, '#8a3a2c'], [19, '#6a7a6a'], [19, '#d8c8a0'], [19, '#7a6a58'], [19, '#a86a3a']], tr: [[2, '#5a4a3c'], [0, '#e8e0cc']], ac: [[2, '#5a4a3c']], arcT: 1, nw: 6,
      fa: { ff: { wp: 7, ww: 3, ws: 3, wh: 7, fr: 2, mu: 2, qn: 1, cm: 2, ck: 1 }, post: { pr: 1, ap: 8, ar: 3 }, ho: { wp: 8, ww: 3, ws: 4, wh: 6, fr: 2, mu: 2, qn: 1 } },
      ty: [
        [['row', 1, { n: [1, 2], uw: [20, 28], fa: 'ff', roof: 'gf', ge: 3, k: [.6, .8], shop: .8, arc: 5, arcF: 'post', back: 10 }]],
        [['row', 1, { n: [1, 2], uw: [20, 28], fa: 'ff', roof: 'gf', ge: [3, 3, 0], k: [.6, .8], shop: .3, arc: 5, arcF: 'post' }], ['house', 2, { n: [1, 2], fa: 'ho', roof: ['gf', 'ef'], k: [.8, 1], ov: 1, fg: [5, 9], hw: [22, 30], hd: [20, 28], gard: 2, porch: .8, porchF: 'post', chim: 1, beds: 0 }]],
        [['house', 1, { n: [1, 1], fa: 'ho', roof: ['gf', 'ef'], k: [.8, 1], ov: 1, fg: [5, 9], hw: [22, 30], hd: [20, 28], gard: 2, porch: .8, porchF: 'post', chim: 1, beds: 0 }]],
      ] },
  ],
  tropic: [
    // a village on posts: wooden houses under steep palm thatch, a veranda along the front, a stair to the ground
    { walls: [[2, '#b98b5b'], [2, '#a47b52'], [2, '#caa470'], [2, '#8f6a44']], tr: [[2, '#6e4a2e'], [2, '#5a3a22']], ac: [[2, '#6e4a2e']],
      fa: { tp: { wp: 8, ww: 4, ws: 4, wh: 6, mu: 3, cm: 2 } },
      ty: [
        [['house', 1, { n: [1, 1], fa: 'tp', roof: ['hip', 'gf'], k: [1.2, 1.6], ov: 2, st: 7, fg: [9, 12], hw: [26, 36], hd: [20, 28], beds: 0, treeP: .9, shop: .4 }]],
        [['house', 1, { n: [1, 1], fa: 'tp', roof: ['hip', 'gf'], k: [1.2, 1.6], ov: 2, st: 7, fg: [9, 12], hw: [22, 32], hd: [18, 26], beds: 0, treeP: .9 }]],
        [['house', 1, { n: [1, 1], fa: 'tp', roof: ['hip', 'gf'], k: [1.2, 1.6], ov: 2, st: 7, fg: [9, 12], hw: [22, 32], hd: [18, 26], beds: 0, treeP: .9 }]],
      ] },
    // a colonial port: pastel board houses with tall shuttered doors, galleries on posts over the sidewalk, tin roofs
    { st: { stilt: 0, k: .6, o: 1, roofs: [[7, '#a8b0b4'], [7, '#b84a3a'], [7, '#5a8a7a'], [7, '#8a9096']], road: [5, '#b8b0a0'], walk: [5, '#c8c0b0'], plaza: [5, '#c8c0b0'], sw: 2, lm: 'church' }, walls: [[19, '#f2c9d0'], [19, '#bfe0d8'], [19, '#f6e3a0'], [19, '#cfe0f2'], [19, '#f4f1e8'], [19, '#f0b890'], [19, '#c8e0a8'], [19, '#e8a8a0']], tr: [[0, '#ffffff']], ac: [[2, '#2f6a6a'], [2, '#34506b'], [2, '#3f6a4a'], [2, '#ffffff']], arcT: 1, nw: 6,
      fa: { cb: { wp: 6, ww: 2, ws: 2, wh: 9, sh: 1, bk: 4, bc: 2, bd2: 3, qn: 1, cm: 2 }, cv: { wp: 7, ww: 3, ws: 3, wh: 7, sh: 1, qn: 1, fr: 1 }, post: { pr: 1, ap: 7, ar: 3 } },
      ty: [
        [['row', 1, { n: [2, 3], uw: [20, 26], fa: 'cb', roof: ['hip', 'ef'], k: [.55, .7], shop: .7, arc: 4, arcF: 'post' }]],
        [['row', 1, { n: [2, 2], uw: [20, 26], fa: 'cb', roof: ['hip', 'ef'], k: [.55, .7], shop: .2, arc: 4, arcF: 'post' }], ['house', 2, { n: [1, 2], fa: 'cv', roof: 'hip', k: [.55, .7], ov: 2, fg: [6, 9], hw: [24, 32], hd: [20, 28], gard: 4, porch: .9, porchF: 'post', treeP: .9 }]],
        [['house', 1, { n: [1, 1], fa: 'cv', roof: 'hip', k: [.55, .7], ov: 2, fg: [6, 9], hw: [24, 32], hd: [20, 28], gard: 4, porch: .9, porchF: 'post', treeP: .9 }]],
      ] },
  ],
};
