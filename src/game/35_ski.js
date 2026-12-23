// ---------- the ski lifts of snowy slopes: where they are and what is built there ----------
// A grid of SKI_G cells; in a cell at most one chairlift, straight up a snowy slope of the snow lands (biome 1) or of a mountain high enough
// to keep its snow. The line runs along one of eight headings from the bottom station to the top one; the cable is held up by towers, as
// many and as tall as it takes for a chair (it hangs LIFT_HANG under the cable) to clear the ground by 3 cells everywhere. A strip along the
// line is kept clear of trees (kp), as on a real lift. SkiGen.draw builds the stations, the towers and the cable with the land; the chairs
// and the skis are things of the game (77_lift.js). Pure functions of the seed: tools load this file without the game.
const SKI_G = 896;
const SKI_TOP_GW = 137;   // worlds whose pistes come down from the apron of the top station (never over it)
const LIFT = { hang: 8.5, r: 3, gap: 28, v: 10, st: 9, clr: 3, span: 44, tmax: 42, out: 8, cut: 26, p0: 8, p1: 17, pb: 4, pg: .08, dev: 10 };   // hang: chair below the cable; r: bull wheel; v: cells/s; out: the cable level to here past a station; cut: the ground cut down near a station; p0…p1: the piste beside the line, pb: its blend into the land, pg: its least grade, dev: the most it may cut or fill
Object.assign(Terr.prototype, {
  // the lifts whose line or stations reach into [x0, x1] × [z0, z1]. of(gx, gz): the lift of a cell as far as the asker knows it (the
  // page inside a frame: Lift.of, the fact a worker works out); without it the generator's own (liftOf)
  lifts(x0, z0, x1, z1, out, of) {
    const G = SKI_G, R = 420;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const r = of ? of(gx, gz) : this.liftOf(gx, gz);
      if (r && Math.max(r.x, r.x2) + 30 >= x0 && Math.min(r.x, r.x2) - 30 <= x1 && Math.max(r.z, r.z2) + 30 >= z0 && Math.min(r.z, r.z2) - 30 <= z1) out.push(r);
    }
    return out;
  },
  // the lift of a cell of the grid (null: none), worked out once; liftPut: an answer worked out on another thread
  liftKey(gx, gz) { return (gx + 32768) * 65536 + gz + 32768; },
  liftOf(gx, gz) {
    const C = this.skc || (this.skc = new Map()), key = this.liftKey(gx, gz); let r = C.get(key);
    if (r === undefined) { const q = this.q, w0 = WL; this.q = 0; try { r = this.lift(gx, gz, key); } finally { this.q = q; WL = w0; } if (C.size > 2000) C.clear(); C.set(key, r); }
    return r;
  },
  liftPut(gx, gz, r) { const C = this.skc || (this.skc = new Map()); if (C.size > 2000) C.clear(); C.set(this.liftKey(gx, gz), r); },
  // snow underfoot at a point (after at()): the snow lands, or a mountain above the line where its snow stays
  snowy(x, z) { const h = this.at(x, z); return h > WL + 2 && !this.rd && !this.flat && !this.pool && !this.sea && (this.b === 1 || this.m > .22 && h > LG + 236); },
  // A lift in one cell of the grid: a few bottom points tried, from each the eight headings; the line climbs 18%…48% on average over
  // 150…330 cells, on snow at both ends and along most of the way, over no road, water, town, airport, giant tree or the home.
  lift(gx, gz, key) {
    const G = SKI_G, s = this.s, H = k => hash2(gx, gz, s + 900 + k);
    if (H(0) > .6) return null;
    const home = (x, z) => x > -200 && x < this.lx + 200 && z > ROAD.side0 - 160 && z < this.lz + 200;
    const town = (x, z) => { if (typeof Settle === 'undefined' || !Settle.on) return false; const st = Settle.at(this, x, z); return !!st && Math.hypot(x - st.x, z - st.z) < st.R + 40; };
    let best = null;
    for (let t = 0; t < 5; t++) {
      const bx = Math.round((gx + .15 + H(1 + t) * .7) * G), bz = Math.round((gz + .15 + H(8 + t) * .7) * G);
      if (home(bx, bz) || !this.snowy(bx, bz)) continue;
      const b0 = this.h;
      for (let k = 0; k < 8; k++) {
        const a = (k + (H(20 + t) - .5) * .2) / 8 * TAU, dx = Math.sin(a), dz = Math.cos(a);
        for (const D of [330, 260, 200, 150]) {
          const x2 = Math.round(bx + dx * D), z2 = Math.round(bz + dz * D); if (!this.snowy(x2, z2)) continue;
          const t0 = this.h, gr = (t0 - b0) / D; if (gr < .18 || gr > .48) continue;
          const sc = gr * (D / 330) ** .5; if (best && sc <= best.sc) continue;
          best = { sc, bx, bz, dx, dz, D, x2, z2 };
          break;
        }
      }
    }
    if (!best) return null;
    const { bx, bz, dx, dz, D, x2, z2 } = best;
    // the profile along the line, every 2 cells: snow along most of it, dry land, no road, water, town or airport under it
    const n = Math.ceil(D / 2), g = new Float32Array(n + 1); let snow = 0;
    for (let i = 0; i <= n; i++) {
      const u = i * D / n, x = Math.round(bx + dx * u), z = Math.round(bz + dz * u);
      if (this.snowy(x, z)) snow++; else if (this.h <= WL + 2 || this.rd || this.flat || this.pool || this.sea) return null;
      g[i] = this.h; if (home(x, z) || town(x, z)) return null;
      for (const v of [-7, 7]) g[i] = Math.max(g[i], this.at(Math.round(x - dz * v), Math.round(z + dx * v)));   // the highest across the width the chairs sweep
      if (typeof Air !== 'undefined' && Air.at(this, x, z)) return null;
    }
    if (snow < n * .75) return null;
    // the stations: level ground round each end (cut or built up to the platform), not in a town
    const plat = (x, z, ux, uz) => { let lo = 1e9, hi = -1e9; for (let u = -16; u <= 6; u += 4) for (let v = -13; v <= 13; v += 6.5) { const h = this.at(Math.round(x + ux * u - uz * v), Math.round(z + uz * u + ux * v)); if (this.rd || this.pool || this.sea || h <= WL + 2) return null; lo = Math.min(lo, h); hi = Math.max(hi, h); } return hi - lo > 9 ? null : Math.round((lo + hi) / 2); };
    const y0 = plat(bx, bz, dx, dz), y1 = plat(x2, z2, -dx, -dz); if (y0 == null || y1 == null) return null;
    for (const q of this.giants(Math.min(bx, x2) - 40, Math.min(bz, z2) - 40, Math.max(bx, x2) + 40, Math.max(bz, z2) + 40, [])) {   // no giant tree by the line
      const ox = q.x - bx, oz = q.z - bz, u = ox * dx + oz * dz, v = Math.abs(-ox * dz + oz * dx); if (u > -30 && u < D + 30 && v < (q.r || 20) + 14) return null;
    }
    // the cable: level through each station (from the bull wheel to the way out, u = ±LIFT.out), then straight from support to support.
    // Each span between the stations is checked against the ground under it (sampled every 2 cells) and its towers raised until a chair
    // clears the ground by LIFT.clr; too tall a tower: no lift here. Near the stations the ground is cut down instead (SkiGen.draw: the
    // chairs leave the platform low, where the slope begins)
    const O = LIFT.out, ns = Math.max(2, Math.ceil((D - 2 * O) / LIFT.span)), S = [], gAt = u => { const f = clamp(u / D * n, 0, n), i = Math.min(n - 1, Math.floor(f)); return g[i] + (g[i + 1] - g[i]) * (f - i); };
    S.push([-LIFT.r * 2, y0 + LIFT.st], [O, y0 + LIFT.st]); for (let i = 1; i < ns; i++) { const u = O + i * (D - 2 * O) / ns; S.push([u, Math.round(gAt(u)) + LIFT.hang + LIFT.clr + 4]); } S.push([D - O, y1 + LIFT.st], [D + LIFT.r * 2, y1 + LIFT.st]);
    const fixed = i => i < 2 || i > S.length - 3;
    for (let it = 0; ; it++) {
      let moved = false;
      for (let i = 1; i + 2 < S.length; i++) {
        const [ua, ya] = S[i], [ub, yb] = S[i + 1]; let need = 0;
        for (let u = Math.max(LIFT.cut, ua); u <= Math.min(D - LIFT.cut, ub); u += 2) { const c = ya + (yb - ya) * (u - ua) / (ub - ua), d = gAt(u) + LIFT.clr + LIFT.hang - c; if (d > need) need = d; }
        if (need > 0) { need = Math.ceil(need); if (!fixed(i)) S[i][1] += need; if (!fixed(i + 1)) S[i + 1][1] += need; moved = true; }
      }
      if (!moved) break;
      if (it === 12) return null;
    }
    for (let i = 2; i < S.length - 2; i++) if (S[i][1] - gAt(S[i][0]) > LIFT.tmax) return null;
    // the groomed piste on each side of the line (LIFT.p0 <= |v| <= LIFT.p1): the height of its snow (the first air cell) at every cell along u.
    // The land across the piste is levelled to its mean; along it the surface must never rise on the way down (no hollow to stop in, at
    // least LIFT.pg a cell). Of all such profiles the lowest one over the land fills every hollow, the highest under it cuts every bump:
    // the piste is their mean, so it cuts as much as it fills and keeps close to the land. Level with the platforms at both ends
    const nu = Math.ceil(D), P = [];
    for (const sd of [-1, 1]) {
      const m = new Float32Array(nu + 1), lo = new Float32Array(nu + 1), hi = new Float32Array(nu + 1), p = new Int16Array(nu + 1);
      for (let u = 0; u <= nu; u++) { let t = 0, k = 0; for (let v = LIFT.p0; v <= LIFT.p1; v += 3, k++) t += Math.floor(this.at(Math.round(bx + dx * u - dz * v * sd), Math.round(bz + dz * u + dx * v * sd))); m[u] = u <= LIFT.out ? y0 + 1 : u >= D - 14 ? y1 + 1 : t / k; }
      let q = -1e9; for (let u = 0; u <= nu; u++) lo[u] = q = Math.max(m[u], q + LIFT.pg);   // filled: over the land
      q = 1e9; for (let u = nu; u >= 0; u--) hi[u] = q = Math.min(m[u], q - LIFT.pg);        // cut: under the land
      // (worlds from SKI_TOP_GW: never over the line that comes down from the apron of the top station at the least grade. Land higher
      // than the platform beside it raised the mean, the pass below then lifted the profile of the apron to it, and the apron, cut
      // level with the platform, was a pit 6 cells deep at the top of the piste: the skis lay in it and went nowhere)
      const top = this.gw >= SKI_TOP_GW;
      for (let u = 0; u <= nu; u++) p[u] = u <= LIFT.out ? y0 + 1 : u >= D - 14 ? y1 + 1 : top ? Math.min(Math.round((lo[u] + hi[u]) / 2), Math.round(y1 + 1 - LIFT.pg * (D - 14 - u))) : Math.round((lo[u] + hi[u]) / 2);
      for (let u = 1; u <= nu; u++) if (p[u] < p[u - 1]) p[u] = p[u - 1];   // (the rounding never lets it rise downhill)
      for (let u = LIFT.out + 1; u < D - 14; u++) if (Math.abs(p[u] - m[u]) > LIFT.dev) return null;   // a canyon or a cliff beside the line: no piste, no lift here
      P.push(p);
    }
    return { x: bx, z: bz, x2, z2, dx, dz, D, y0, y1, S, P, key, seed: (gx * 83492791) ^ (gz * 19349663) ^ s, gx, gz };
  },
});
// the lift of a cell is a fact of the seed (Facts, 32_land.js): the page's own generator learns a worker's answer too
Facts.kind('lift', (T, gx, gz) => T.liftOf(gx, gz), (T, gx, gz, r) => T.liftPut(gx, gz, r), (T, gx, gz) => T.skc ? T.skc.get(T.liftKey(gx, gz)) : undefined);
// the cable of a lift at u along the line (between the bull wheels): the height of the straight piece between its supports
const liftCable = (r, u) => { const S = r.S; let i = 0; while (i < S.length - 2 && u > S[i + 1][0]) i++; const [ua, ya] = S[i], [ub, yb] = S[i + 1]; return ya + (yb - ya) * clamp((u - ua) / (ub - ua), 0, 1); };

const SkiGen = {
  // drawing with the land (Land.gen): the stations (a platform, a roof on posts over the bull wheel, a hut, a rail by the skis), the towers
  // and the two lines of the cable. u — along the line from the bottom station, v — across it (+: the side the chairs go up)
  draw(L, r, X0, Z0, X1, Z1, put, gh, kp) {
    const B = L.B, I = L._ski || (L._ski = { steel: L.bid(MAT.metal, '#c9ccd2'), dark: L.bid(MAT.metal, '#3a3f46'), cable: L.bid(MAT.metal, '#2a2c30'), roof: L.bid(MAT.metal, '#c8402e'), hut: L.bid(MAT.wood, '#8a5a34'), win: L.bid(MAT.glass, '#9fc6e0'), sign: L.bid(MAT.plain, '#2f6fd8'), rack: L.bid(MAT.wood, '#c89a5a') });
    const { dx, dz, D } = r, R = LIFT.r, wb = -R * 2, wt = D + R * 2;
    for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
      const ox = x + .5 - r.x, oz = z + .5 - r.z, u = ox * dx + oz * dz, v = -ox * dz + oz * dx, av = Math.abs(v);
      if (u < -24 || u > D + 24 || av > 23) continue;
      const g = gh(x, z), fill = (y0, y1, id) => { for (let Y = y0; Y < y1; Y++) put(x, Y, z, id); };
      kp(x, z, Math.max(g + 24, Math.ceil(liftCable(r, clamp(u, wb, wt))) + 3));   // a strip along the line stays clear of trees and bushes up over the cable
      // (wide enough that no crown from beside it reaches a chair; as high as the cable, since over a dip the chairs ride 60 cells up and more)
      if (av >= LIFT.p0 && av <= LIFT.p1 + LIFT.pb && u >= 0 && u <= D) {   // the piste: its snow at the height of the profile, blending into the land at its edges
        const y = r.P[v < 0 ? 0 : 1][Math.round(u)], t = clamp((av - LIFT.p1) / LIFT.pb, 0, 1), ys = Math.round(y + (g - y) * t);
        fill(Math.min(g, ys - 3), ys, B.snow); if (g > ys) fill(ys, g, 0);   // a lid of snow at least 3 deep: also over a cave mouth or a sinkhole the column's height does not show
      }
      if (av > 16) continue;   // (the widest thing below: the snow aprons of the top station)
      let gs = g;   // the surface under the chairs
      if (av < LIFT.p0 && u >= 0 && u <= D) {   // the chairs' way between the two pistes: one groomed surface from piste to piste, never into the chairs
        const ui = Math.round(u), a = r.P[0][ui], b = r.P[1][ui], lim = Math.floor(liftCable(r, u) - LIFT.hang) - 2;
        gs = Math.min(Math.round(a + (b - a) * (v + LIFT.p0) / (2 * LIFT.p0)), lim);
        fill(Math.min(g, gs - 3), gs, B.snow); if (g > gs) fill(gs, g, 0);
      }
      // the stations: the bottom one round u = 0, the top one round u = D (mirrored)
      for (const [top, uc, py] of [[0, 0, r.y0], [1, D, r.y1]]) {
        const w = top ? uc - u : u - uc;   // w: along the line, out of the station towards the slope; the bull wheel at w = -2R
        // at the top two aprons of packed snow run on downhill beside the way of the chairs (|v| > 7): the skis lie there, on snow they glide off
        if (w < -20 || av > (top && w > 2 ? 16 : 13) || w > (top && av > 7 ? 14 : 6)) continue;
        if (g < py) fill(g, py, B.stone); fill(py + 1, py + 22, 0); put(x, py, z, w > -2 ? B.snow : B.plank);   // the platform, level, the ground cut or built up: planks under the roof, packed snow out of it
        const wc = Math.hypot(w + R * 2, v);   // the bull wheel: a ring in the plane of the cable at the height of the cable
        if (Math.abs(wc - R) < .7) put(x, py + LIFT.st, z, I.dark);
        if (av < .7 && Math.abs(w + R * 2) < .7) fill(py + 1, py + LIFT.st, I.steel);   // its post
        if (w >= -13 && w <= 1 && av <= 7) { if ((Math.abs(w + 13) < .7 || Math.abs(w - 1) < .7) && av > 6.3) fill(py + 1, py + 13, I.steel); put(x, py + 13, z, I.roof); }   // the roof on four posts
        if (w >= -20 && w <= -15 && av <= 6) {   // the hut of the liftman behind it: plank walls, a window to the line
          const wall = Math.abs(w + 20) < .7 || Math.abs(w + 15) < .7 || av > 5.3; if (wall) fill(py + 1, py + 8, Math.abs(w + 15) < .7 && av < 3 ? I.win : I.hut); put(x, py + 8, z, I.roof);
        }
        if (top && Math.abs(v + 13) < .7 && w <= 6) { if ((Math.round(w) & 3) === 0) fill(py + 1, py + 4, I.rack); put(x, py + 4, z, I.rack); }   // a rail along the side where the skis lie
        if (!top && Math.abs(w - 3) < .7 && v >= 7 && v <= 9) fill(py + 1, py + 9, I.steel), put(x, py + 9, z, I.sign);   // a sign by the way in
      }
      // the towers: a steel column, a crossarm across both lines, a sheave under each line
      for (let i = 1; i < r.S.length - 1; i++) {
        const [ut, yt] = r.S[i], du = Math.abs(u - ut); if (du > .7) continue;
        if (av < .7) fill(gs, yt + 2, I.steel); if (av <= LIFT.r + 1.2) put(x, yt + 2, z, I.steel); if (Math.abs(av - LIFT.r) < .7) put(x, yt + 1, z, I.dark);
      }
      // the cable: the line up (+v) and the line down (-v), straight between the supports
      if (u > wb && u < wt && Math.abs(av - R) < .62) put(x, Math.round(liftCable(r, u)), z, I.cable);
    }
  },
};
