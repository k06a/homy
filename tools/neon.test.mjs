// @parts PART=rule,page
// Neon signs (src/game/19_neon.js, the sign of 47_venue.js, MAT.neon in 20_gl.js):  node tools/neon.test.mjs
//   rule — without a browser. The one rule of a lit sign (Neon.p): a later closing hour never lights fewer signs, a trade whose sign
//          always shone is lit everywhere, the leisure quarter lights more than the centre and that more than housing, modern streets
//          more than iron ones, those more than rustic ones, a village fewer than a town; over thousands of signs the share that is
//          lit is the rule's number, most of them steady, more of them moving where the street is at its most electric; the tubes
//          never take the colour of their board. The programs (Neon.lit): nothing is lit by day, every sign is struck by full night
//          and they strike one by one through dusk; a flasher keeps its duty; a chaser has two of three cells lit and the dark one
//          walks a cell per step; a speller adds a row per step from the top, holds, goes dark; an old tube is lit nearly always and
//          never out; every program meets itself where the clock wraps. Towns generated as the game does (Settle.plan, Venue.inner):
//          in worlds before NEON_GW no block of MAT.neon, the lit signs of those trades as they were; since it Kowloon lights more
//          signs than Paris and Paris more than a rustic town, a sign's program carries its top row, the same town twice is the same.
//   page — the game at night in a town: the picture holds a tube over white, by day none; the shader's program is Neon.lit: every
//          program at a dozen moments of the clock, tube by tube.
import path from 'node:path';
import assert from 'node:assert';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PART = process.env.PART || '';
const ok = (c, m) => { assert.ok(c, m); };
if (!PART || PART === 'rule') {
  process.env.GW = '71';
  const { load, fakeLand, town } = await import('./city.mjs');
  const X = load([], {}, 'X.Neon = Neon; X.NEON = NEON; X.NEON_GW = NEON_GW; X.NEON_GLSL = NEON_GLSL; X.PLZ = typeof PLZ === "undefined" ? null : PLZ; X.hex2rgb = hex2rgb; X.GENV_OK = 1');
  const { Neon, NEON, VENUES, MAT } = X, T = NEON.t;
  // ---- the rule ----
  ok(Neon.night([9, 17]) === 0 && Neon.night([0, 24]) === 1 && Neon.night([16, 24]) === 1 && Math.abs(Neon.night([8, 21]) - .5) < 1e-9, 'the share of the evening a venue is open');
  for (let a = 18; a < 24; a++) ok(Neon.night([8, a + 1]) > Neon.night([8, a]), 'a later closing hour, a longer evening');
  const bar = VENUES.bar, cafe = VENUES.cafe, bank = VENUES.bank, pharm = VENUES.pharmacy;
  ok(Neon.p(bank, 1, 'fun') === 0, 'a bank that shuts at five has no reason to light its sign');
  ok(Neon.p(pharm, .01, 'res') >= 1 && Neon.p(bar, 0, '') >= 1, 'a trade whose sign always shone is lit in any town');
  ok(Neon.p(cafe, 1, 'fun') > Neon.p(cafe, 1, 'core') && Neon.p(cafe, 1, 'core') > Neon.p(cafe, 1, '') && Neon.p(cafe, 1, '') > Neon.p(cafe, 1, 'work') && Neon.p(cafe, 1, 'work') > Neon.p(cafe, 1, 'res'), 'the quarters in their order');
  ok(Neon.town({ fur: 'modern' }, 'modern', 1) > Neon.town({ fur: 'iron' }, 'euro', 1) && Neon.town({ fur: 'iron' }, 'euro', 1) > Neon.town({ fur: 'stone' }, 'medit', 1) && Neon.town({ fur: 'wood' }, 'nordic', 1) > Neon.town({ fur: 'rustic' }, 'rustic', 1), 'the cultures by their street furniture');
  ok(Neon.town({ fur: 'modern', neon: 1.6 }, 'modern', 1) === 1.6 && Neon.town({ fur: 'iron' }, 'euro', 0) < Neon.town({ fur: 'iron' }, 'euro', 1), 'a culture may say it itself; a village lights fewer');
  ok(Neon.town(null, 'modern', 1) === NEON.fur.modern && Neon.town(null, 'rustic', 1) === NEON.fur.rustic, 'a town without a culture: by the furniture of its family');
  for (const k of Object.keys(NEON.fur)) ok(X.PLZ.FUR_OK.includes(k), 'the furniture kinds of 38_plaza.js: ' + k);
  for (const k of Object.keys(NEON.role)) ok(['core', 'fun', 'work', 'res'].includes(k), 'the roles of 37_urban.js: ' + k);
  // thousands of signs: the share, the programs, the colours
  const draw = (Tr, town, role, n = 4000) => { const o = { lit: 0, kinds: [0, 0, 0, 0, 0] }; for (let i = 0; i < n; i++) { const s = Neon.sign(Tr, { seed: i * 7919 + 13, town, role, top: 83 + (i % 9) }); if (!s) continue; o.lit++; o.kinds[s.kind]++;
    ok(s.code >= 64 && s.code < 224 && (s.code & 7) === ((83 + (i % 9)) & 7), 'the program carries the top row of the sign'); const c = X.hex2rgb(s.hex), b = X.hex2rgb(Tr.c); ok(Tr.f ? s.hex === Tr.f : Math.abs(c[0] - b[0]) + Math.abs(c[1] - b[1]) + Math.abs(c[2] - b[2]) > 200, 'the tubes stand off the board: ' + s.hex + ' on ' + Tr.c); } o.share = o.lit / n; return o; };
  for (const [Tr, town, role] of [[cafe, 1, 'fun'], [cafe, .55, 'core'], [VENUES.grocery, .55, 'res'], [VENUES.pizza, .2, ''], [VENUES.laundry, .08, '']]) { const p = Math.min(1, Neon.p(Tr, town, role)), d = draw(Tr, town, role);
    ok(Math.abs(d.share - p) < .03, `the share of lit signs is the rule's number: ${d.share.toFixed(3)} for ${p.toFixed(3)}`); }
  { const a = draw(cafe, .6, ''), b = draw(bar, 1.6, 'fun'), mv = d => (d.kinds[1] + d.kinds[2] + d.kinds[3]) / d.lit;
    ok(a.kinds[0] / a.lit > .65, 'most lit signs are steady: ' + (a.kinds[0] / a.lit).toFixed(2)); ok(a.kinds.every(n => n > 0) && b.kinds.every(n => n > 0), 'every program is met');
    ok(mv(b) > 2 * mv(a) && b.kinds[0] / b.lit > .2, `a show street moves more: ${mv(b).toFixed(2)} against ${mv(a).toFixed(2)}`);
    ok(Math.abs(a.kinds[4] / a.lit - NEON.mix.fail) < .015 && Math.abs(b.kinds[4] / b.lit - NEON.mix.fail) < .015, 'old tubes are as common anywhere'); }
  ok(JSON.stringify(Neon.sign(cafe, { seed: 77, town: 1, role: 'fun', top: 90 })) === JSON.stringify(Neon.sign(cafe, { seed: 77, town: 1, role: 'fun', top: 90 })), 'the same sign twice');
  // ---- the programs ----
  const code = (k, a = 3, b = 0) => Neon.code(k, a, b);
  // the programs count the clock in whole ticks (NEON.hz a second); here the moments are given in seconds
  const lit = (c, x, y, z, t, d) => Neon.lit(c, x, y, z, Math.floor(t * NEON.hz + 1e-6), d);
  { const K = Neon.ticks(), W = NEON.day * NEON.hz; ok([T.blink * NEON.hz, T.blink * NEON.hz * T.on, NEON.hz / T.chase, NEON.hz / T.spell, T.fit * NEON.hz, NEON.hz / T.flick].every(v => Math.abs(v - Math.round(v)) < 1e-9), 'every period is a whole number of ticks');
    ok([K.P, K.ch * 3, K.sp * 10, K.fit * 60, K.fl * 240].every(v => W % v === 0) && W < 2 ** 24, 'every program divides the wrap of the clock, and the wrap is exact in a float: ' + W + ' ticks'); }
  for (let k = 0; k < 5; k++) for (let b = 0; b < 4; b++) { for (let t = 0; t < 40; t += .37) ok(lit(code(k, 3, b), 5, 9, 2, t, 1) === 0 && lit(code(k, 3, b), 5, 9, 2, t, NEON.dusk + NEON.spread) === 0, 'nothing is lit by day'); ok(Neon.struck(code(k, 3, b), 0) && Neon.struck(code(k, 3, b), NEON.dusk - NEON.spread / 2), 'every sign is struck by night'); }
  { const at = d => [0, 1, 2, 3].filter(b => Neon.struck(code(0, 0, b), d)).length; let last = 0, steps = 0; for (let d = NEON.dusk + NEON.spread; d >= NEON.dusk - NEON.spread; d -= .002) { const n = at(d); ok(n >= last, 'a struck sign stays on as it gets darker'); if (n > last) steps++; last = n; } ok(last === 4 && steps === 4, 'the signs strike one by one through dusk: ' + steps); }
  ok(lit(0, 1, 2, 3, 5, 0) === 1 && lit(code(0), 1, 2, 3, 5, 0) === 1, 'a block without a program is a steady tube');
  { let on = 0, n = 0; for (let t = 0; t < T.blink * 50; t += .01) { on += lit(code(1), 0, 0, 0, t, 0); n++; } ok(Math.abs(on / n - T.on) < .01, 'a flasher keeps its duty: ' + (on / n).toFixed(3));
    let diff = 0; for (let t = 0; t < 20; t += .05) if (lit(code(1, 0, 0), 0, 0, 0, t, 0) !== lit(code(1, 0, 2), 0, 0, 0, t, 0)) diff++; ok(diff > 100, 'two flashers with different staggers are out of step'); }
  { for (let t = 0; t < 9; t += .11) { const row = []; for (let x = 0; x < 9; x++) row.push(lit(code(2), x, 40, 7, t, 0)); for (let x = 0; x + 2 < 9; x++) ok(row[x] + row[x + 1] + row[x + 2] === 2, 'a chaser: two of three cells lit'); }
    const dark = t => [0, 1, 2].find(x => !lit(code(2), x, 0, 0, t, 0)); for (let n = 0; n < 12; n++) ok((dark((n + 1.5) / T.chase) - dark((n + .5) / T.chase) + 3) % 3 === 1, 'the dark cell walks one cell per step'); }
  { const top = 93, c = code(3, top, 0), rows = t => { let n = 0, gap = false; for (let r = 0; r < 7; r++) { const l = lit(c, 4, top - r, 4, t, 0); if (l) { ok(!gap, 'a speller lights from the top without gaps'); n++; } else gap = true; } return n; };
    const seq = []; for (let n = 0; n < 20; n++) seq.push(rows((n + .5) / T.spell)); ok(seq.join() === '1,2,3,4,5,6,7,7,7,0,1,2,3,4,5,6,7,7,7,0', 'a speller: a row per step, the whole sign holds, dark, again: ' + seq.join()); }
  { let on = 0, dim = 0, n = 0, fits = 0, was = 1; for (let t = 0; t < 600; t += 1 / 60) { const l = lit(code(4, 5, 1), 0, 0, 0, t, 0); ok(l > 0, 'an old tube is never out'); if (l === 1) on++; else { dim++; ok(l === NEON.dim, 'its flicker is dim'); } if (l < 1 && was === 1) fits++; was = l; n++; }
    ok(on / n > .8 && dim > 0 && fits > 20, `an old tube: lit ${(on / n * 100).toFixed(0)}% of the time, ${fits} flickers in ten minutes`); }
  for (let k = 0; k < 5; k++) for (let b = 0; b < 4; b++) for (let i = 0; i < 400; i++) { const t = i * .731 % 60, x = i % 5, y = 80 + i % 7; ok(lit(code(k, 3, b), x, y, 2, t, 0) === lit(code(k, 3, b), x, y, 2, t + NEON.day, 0), `the program ${NEON.kinds[k]} meets itself where the clock wraps`); }
  ok(/uniform float uClock/.test(X.NEON_GLSL) && X.NEON_GLSL.includes(Neon.ticks().P.toFixed(1)) && X.NEON_GLSL.includes((+NEON.dusk).toFixed(4)), 'the shader twin is written from the same table');
  // ---- towns ----
  const signs = (o, gw) => { process.env.GW = String(gw); const L = fakeLand(X, null), s = town(X, L, o), P = X.Settle.plan(L, s), out = [];
    for (const sh of P.shops) { const Tr = VENUES[sh.kind]; if (Tr.nos) continue; const inn = X.Venue.inner(P, sh), q = (inn.x || inn).find(b => b[7] && b[7].k === 5); if (!q) continue; const e = L.pal[q[7].fg]; out.push({ kind: sh.kind, mat: e[0], hex: e[1], top: Math.floor(P.y) + q[7].y, role: P.zones && P.zones[sh.zn] ? P.zones[sh.zn].role : '' }); }
    return { out, L, P }; };
  const TOWNS = [{ cu: 'kowloon', style: 'modern' }, { cu: 'paris', style: 'euro' }, { cu: 'farm', style: 'rustic' }];
  const share = {};
  for (const tw of TOWNS) { let lit = 0, all = 0, old = 0;
    for (let i = 0; i < 4; i++) { const o = { style: tw.style, cu: tw.cu, kind: 2, layout: X.ST_LAYOUTS[2][i % X.ST_LAYOUTS[2].length], seed: 31 + i * 17 }; if (!X.ST_STYLES[tw.style].kinds[2]) o.kind = 1, o.layout = X.ST_LAYOUTS[1][i % X.ST_LAYOUTS[1].length];
      const a = signs(o, X.NEON_GW), b = signs(o, X.NEON_GW), z = signs(o, X.NEON_GW - 1);
      ok(JSON.stringify(a.out) === JSON.stringify(b.out), 'the same town twice has the same signs');
      for (const g of z.out) { ok(g.mat !== MAT.neon, 'no neon in a world before NEON_GW'); const Tr = VENUES[g.kind]; ok(Tr.f ? g.mat === MAT.glow && g.hex === Tr.f : g.mat === MAT.plain, 'the old sign of ' + g.kind + ' is as it was'); if (Tr.f) old++; }
      ok(a.L.pal.filter(e => e && e[0] === MAT.neon).length > 0 || !a.out.some(g => VENUES[g.kind].f), 'the palette holds the tubes');
      for (const g of a.out) { all++; const Tr = VENUES[g.kind]; if (g.mat === MAT.neon) { lit++; const m = /^(#[0-9a-f]{6})~(\d+)$/.exec(g.hex); ok(m, 'a tube is a colour with a program: ' + g.hex); ok((+m[2] & 7) === (g.top & 7), 'the program carries the top row'); ok(Neon.p(Tr, a.P.neon, g.role) > 0, 'a lit sign has a reason'); }
        else { ok(g.mat === MAT.plain, 'a sign that is not lit is painted'); ok(!Tr.f, 'a trade whose sign always shone is lit: ' + g.kind); ok(Neon.p(Tr, a.P.neon, g.role) < 1, 'a painted sign could have been lit or not'); } } }
    ok(all > 20, `${tw.cu}: ${all} signs`); share[tw.cu] = lit / all; }
  ok(share.kowloon > share.paris + .05 && share.paris > share.farm + .05, 'Kowloon lights more signs than Paris, Paris more than a farm town: ' + JSON.stringify(share, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
  console.log('neon rule: ok, lit share ' + Object.entries(share).map(([k, v]) => k + ' ' + (v * 100).toFixed(0) + '%').join(', '));
}
if (!PART || PART === 'page') {
  const { execFileSync } = await import('node:child_process');
  const S = (await import('./shots/neon.mjs')).default.scenes[0];
  // In the page: a wall of tubes in the air in front of the eye, a column per program and stagger, every second cell; the picture
  // before the post pass (a float target) read at the middle of each tube; then a real sign of the town, cell by cell
  const LIB = `window.rdF = (fbo, w, h) => { const gl = document.getElementById('c').getContext('webgl2'); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); const a = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, a); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return a; };
window.frm = () => { const R = G.Render, gl = document.getElementById('c').getContext('webgl2'); R.frame(window.T0 || (window.T0 = performance.now()), 0); gl.finish(); };
window.pump = () => { const w = G.Walk.w, p = G.Walk.p, t = performance.now(); for (; performance.now() - t < 6000;) { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); if (w._idle) break; } return w._idle; };
window.proj = (x, y, z) => { const m = G.Walk.cam.vp, rt = G.Render.rt, X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Wc = m[3] * x + m[7] * y + m[11] * z + m[15]; return Wc <= 0 ? null : [Math.round((X / Wc * .5 + .5) * rt.w), Math.round((Y / Wc * .5 + .5) * rt.h)]; };
window.px = (a, q) => { const rt = G.Render.rt; if (!q || q[0] < 1 || q[1] < 1 || q[0] >= rt.w - 1 || q[1] >= rt.h - 1) return -1; const i = (q[1] * rt.w + q[0]) * 4; return Math.max(a[i], a[i + 1], a[i + 2]); };
window.face = (cx, cy, cz) => { const p = G.Walk.p; let best = null; for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { p.yaw = yaw; p.pitch = 0; G.Walk.update(1 / 60); frm(); const q = proj(cx, cy, cz), rt = G.Render.rt; if (q && q[0] > rt.w * .3 && q[0] < rt.w * .7 && q[1] > rt.h * .2 && q[1] < rt.h * .8) { best = yaw; break; } } return best; };
1`.replace(/\n/g, ' ');
  // (a block set in the world is meshed by a worker: its answer comes between steps, so each part builds, waits with until:, then reads)
  const WALL = `(()=>{ try { const W = G.Walk, L = W.w, p = W.p, N = G.Neon, out = window.NW = { bad: [], n: 0 };
  G.Wind.tick = () => {}; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');
  const ex = Math.floor(p.x), ey = Math.floor(L.meta.spawn.y) + 46, ez = Math.floor(p.z); Object.assign(p, { x: ex + .5, y: ey, z: ez + .5, vy: 0 });
  const cols = []; for (let k = 0; k < 5; k++) for (const b of [0, 2]) cols.push([k, b]);
  W.update(1 / 60); frm(); const eh = Math.round(W.cam.eye[1] - p.y), x0 = ex - cols.length - 1, y0 = ey + eh - 6, z0 = ez - 26, top = y0 + 12, cells = window.NC = [];   /* eh: the eye stands this far above the feet */
  cols.forEach(([k, b], i) => { const code = N.code(k, top, b), id = L.bid(G.MAT.neon, N.hex('#ff3b1f', code)); for (let r = 0; r < 7; r++) { const x = x0 + i * 2, y = top - r * 2; L.set(x, y, z0, id); cells.push({ k, b, code, x, y, z: z0, top }); } });
  /* a speller reads its rows from the top of the sign: its tubes stand in rows one cell apart too */
  { const code = N.code(3, top, 1), id = L.bid(G.MAT.neon, N.hex('#3fa9ff', code)), x = x0 + cols.length * 2 + 2; for (let r = 0; r < 7; r++) { L.set(x, top - r, z0, id); L.set(x + 1, top - r, z0, id); cells.push({ k: 3, b: 1, code, x: x + .5, y: top - r, z: z0, sp: 1, top }); } }
  out.eh = eh; out.day0 = +night(23); G.Wind.t = 0; out.yaw = face(ex + .5, ey + eh, z0 + .5); return 'wall ' + out.yaw; } catch (e) { return 'ERR ' + (e.stack || e); } })()`.replace(/\n/g, ' ');
  // the tubes are in the picture once their chunks are meshed. Every tube must have been seen alight, not a few of the first columns: the
  // wall spans several chunks and a worker may hand back the chunk of its far end (the speller) after the near one, and a read made before
  // that finds sky where a tube is wanted (2 red runs of 8 on one build). A tube shows it is meshed at a moment its program lights it,
  // so the wait walks the clock over moments that light every tube at least once (asked of the rule itself, Neon.lit)
  const SEEN = `until:(()=>{ const rt = G.Render.rt, C = NC, N = G.Neon, T = [0, .3, .9, 1.25, 2.1, 3.3, 4.75, 7.2]; pump(); NW.tries = (NW.tries || 0) + 1;
  for (const t of T) { G.Wind.t = t; frm(); const a = rdF(rt.fbo, rt.w, rt.h), ck = N.clock(); for (const c of C) if (N.lit(c.code, Math.floor(c.x), c.y, c.z, ck, G.Render.day) === 1) { c.can = 1; if (px(a, proj(c.x + .5, c.y + .5, c.z + 1)) > 1.4) c.seen = 1; } }
  G.Wind.t = 0; NW.unseen = C.filter(c => c.can && !c.seen).length; NW.never = C.filter(c => !c.can).length; return !NW.unseen || NW.tries > 60; })()`.replace(/\n/g, ' ');
  const READ = `(()=>{ try { const W = G.Walk, L = W.w, N = G.Neon, NE = G.NEON, rt = G.Render.rt, out = NW, cells = NC; out.scale = +G.Glow.scale(G.GLOW.lum[G.MAT.neon], G.Render.day).toFixed(3);
  const check = (t, day, tag) => { G.Wind.t = t; frm(); const a = rdF(rt.fbo, rt.w, rt.h), ck = N.clock();
    for (const c of cells) { const want = N.lit(c.code, Math.floor(c.x), c.y, c.z, ck, day), v = px(a, proj(c.x + .5, c.y + .5, c.z + 1)); out.n++; if (v < 0) { out.bad.push('off screen ' + JSON.stringify(c)); continue; }
      const okv = want === 1 ? v > 1.4 : want > 0 ? v > .15 && v < .7 : v < (day > .9 ? 1.001 : .5); if (!okv && out.bad.length < 12) out.bad.push(tag + ' t=' + t + ' ' + NE.kinds[c.k] + ' b' + c.b + ' row ' + (c.top - c.y) + ': ' + v.toFixed(2) + ' want ' + want);
      if (want === 1) out.lit = Math.min(out.lit || 9, +v.toFixed(2)); if (want === 0) out.off = Math.max(out.off || 0, +v.toFixed(2)); if (want > 0 && want < 1) { out.dim = +v.toFixed(2); out.dims = (out.dims || 0) + 1; } } };
  for (const t of [0, .3, .9, 1.25, 2.1, 3.3, 4.75, 7.2, 11.05, 47.6, 1801.4, 3599.9, 3600.2, 86400 * 3 + 12.3]) check(t, G.Render.day, 'night');
  out.dayN = G.Render.day; out.struck = N.struck(64, G.Render.day);
  out.dayD = +night(13); frm(); for (const t of [0, 1.25, 4.75]) check(t, G.Render.day, 'day');
  night(23); frm(); for (const c of cells) L.set(Math.floor(c.x), c.y, c.z, 0), c.sp && L.set(Math.floor(c.x) + 1, c.y, c.z, 0);
  return JSON.stringify(out); } catch (e) { return JSON.stringify({ err: String(e.stack || e) }); } })()`.replace(/\n/g, ' ');
  // a real sign of the town: its lit cells from the pictogram of its trade
  const SIGN = `(()=>{ try { const W = G.Walk, L = W.w, p = W.p, out = window.NS = { signs: SG.length, kinds: {} }; for (const a of SG) { const k = G.NEON.kinds[(a.code >> 5) - 2]; out.kinds[k] = (out.kinds[k] || 0) + 1; }
  const s = ST, a0 = SG.find(a => (a.code >> 5) === 2); out.town = (s.cu || s.style) + ' kind ' + s.kind; if (!a0) { out.err = 'no steady sign'; return 'ERR'; }
  const q = a0.q, pat = q[7], ax = q[0] === q[3] ? 0 : 1, cells = []; for (let y = q[1]; y <= q[4]; y++) for (let z = q[2]; z <= q[5]; z++) for (let x = q[0]; x <= q[3]; x++) { const id = G.Venue.cell(pat, x, y - q[1], y, z); cells.push({ x, y: s.y + y, z, lit: id === pat.fg }); }
  out.kind = a0.kind; out.cells = cells.length; out.tubes = cells.filter(c => c.lit).length;
  const d = 14, cx = (q[0] + q[3]) / 2 + .5, cz = (q[2] + q[5]) / 2 + .5, cy = s.y + (q[1] + q[4]) / 2 + .5;
  if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); G.Wind.tick = () => {}; G.Wind.t = 5; night(23);
  Object.assign(p, { x: cx + (ax ? 0 : d), z: cz + (ax ? d : 0), y: cy, vy: 0 }); W.update(1 / 60); frm(); p.y = cy - (W.cam.eye[1] - p.y); W.update(1 / 60); window.NSV = [cx, cy, cz];
  window.readS = () => { frm(); const rt = G.Render.rt, a = rdF(rt.fbo, rt.w, rt.h); let on = 0, bg = 0, seen = 0; for (const c of cells) { const v = px(a, proj(c.x + .5 + (ax ? 0 : .5), c.y + .5, c.z + .5 + (ax ? .5 : 0))); if (v < 0) continue; seen++; if (c.lit && v > 1.25) on++; if (!c.lit && v > 1.001) bg++; } return { on, bg, seen }; };
  return 'sign ' + a0.kind; } catch (e) { return 'ERR ' + (e.stack || e); } })()`.replace(/\n/g, ' ');
  const SSEEN = `until:(()=>{ pump(); if (NS.yaw == null) NS.yaw = face(NSV[0], NSV[1], NSV[2]); NS.tries = (NS.tries || 0) + 1; const r = readS(); return r.on >= NS.tubes * .7 || NS.tries > 60; })()`;
  const SREAD = `(()=>{ try { const out = NS; night(23); out.night = readS(); night(13); out.day = readS(); night(23); frm(); return JSON.stringify(out); } catch (e) { return JSON.stringify({ err: String(e.stack || e) }); } })()`;
  const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...S.start, LIB, WALL, 'wait:1500', SEEN, READ, SIGN, 'wait:3000', SSEEN, SREAD], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const err = out.split('\n').filter(l => /\[pageerror\]/.test(l)); if (err.length) console.log(err.join('\n'));
  const r = out.split('\n').filter(l => l.startsWith('=> {')).map(l => JSON.parse(l.slice(3)));
  if (r.length < 2) console.log(out.split('\n').slice(-12).join('\n'));
  const [Wl, Sg] = r; console.log(Wl, Sg);
  ok(Wl && !Wl.err && Sg && !Sg.err, 'the page ran: ' + ((Wl && Wl.err) || (Sg && Sg.err) || ''));
  ok(Wl.yaw != null && Wl.tries <= 60 && Wl.n >= 14 * 84, 'the wall of tubes is in view, read ' + Wl.n + ' times');
  ok(Wl.never === 0 && Wl.unseen === 0, `the wait saw every tube alight before the read: ${Wl.unseen} not seen, ${Wl.never} never lit at its moments (after ${Wl.tries} looks)`);
  ok(Wl.struck && Wl.dayD > .9, 'night and day: the sky ' + Wl.dayN + ' and ' + Wl.dayD);
  ok(Wl.bad.length === 0, 'the shader is Neon.lit, tube by tube, at every moment:\n  ' + Wl.bad.join('\n  '));
  ok(Wl.lit > 1.4 && Wl.off < 1.001 && Wl.dims > 0, `a lit tube is over white (at least ${Wl.lit}), a dark one is not (at most ${Wl.off}), an old tube flickers dim (${Wl.dim}, ${Wl.dims} times)`);
  ok(Sg.signs > 3, 'a settlement near the home (' + Sg.town + ') has lit signs: ' + Sg.signs + ' ' + JSON.stringify(Sg.kinds));
  ok(Sg.tubes >= 10 && Sg.night.seen >= Sg.cells * .8, `a steady sign (${Sg.kind}) of ${Sg.tubes} tubes is in view`);
  ok(Sg.night.on >= Sg.tubes * .7 && Sg.night.bg === 0, `at night its tubes are over white and its board is not: ${JSON.stringify(Sg.night)}`);
  ok(Sg.day.on === 0 && Sg.day.bg === 0, `by day nothing of it is over white: ${JSON.stringify(Sg.day)}`);
  console.log('neon page: ok');
}
