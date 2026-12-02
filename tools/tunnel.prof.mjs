// Driving into a road tunnel (35_tunnel.js): is the bore built before the car gets there, or does the far level's mountain stand in it?
//   node tools/tunnel.prof.mjs [html]
// Env: SEED (20261139, a town world with tunnels), V (cells/s along the road, 110 = 80 km/h), UP (eye over the road, 8), BEFORE (cells of
//      road before the portal where the run starts, 500), LODC (force the far-level constant), TEST=1 (fail when the far mountain stands
//      in the way inside the tunnel for more than BAD of the frames, .05), NODRAW (1, the default: draws only counted), N (tunnels, the nearest first, 3).
// The camera is carried along the road of each of the N nearest tunnels at least 160 cells long, in real time with the game's own frames, from BEFORE
// cells before the portal to the far end. Every frame: are the exact voxels drawn at the camera and 16, 32 and 48 cells ahead along the road
// (Land.fineReady of those tiles)? Where they are not, the 0.8 m and 0.4 m far tiles draw the mountain as solid: the bore is not there, the
// camera looks at the inside of the rock. Also: what the columns of the bore cost to make and to mesh, against the columns outside.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = process.argv[2] || path.join(ROOT, 'index.html'), SEED = +(process.env.SEED || 20261139), V = +(process.env.V || 110), UP = +(process.env.UP || 8);
const BEFORE = +(process.env.BEFORE || 500), N = +(process.env.N || 3), LODC = +(process.env.LODC || 0), BAD = +(process.env.BAD || .05), ND = process.env.NODRAW !== '0';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=1180,820'] });
const page = await browser.newPage(); await page.setViewport({ width: 1180, height: 820 });
const errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('[pageerror]', e.stack || e.message); });
page.on('console', m => { const t = m.text(); if (/^\[prof\]/.test(t)) console.log(t); });
await page.evaluateOnNewDocument(() => localStorage.setItem('hsh.lang', '"en"'));
await page.goto('file://' + html); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w', { timeout: 0, polling: 500 }); await sleep(4000);
await page.evaluate((nd, L) => {
  const gl = document.querySelector('canvas').getContext('webgl2'), C = window.GLC = { nd };
  for (const k of ['drawArraysInstanced', 'drawElementsInstanced', 'drawArrays', 'drawElements']) { const o = gl[k].bind(gl); gl[k] = (...a) => { if (!C.nd) o(...a); }; }
  const W = G.Walk, w = W.w, LP = Object.getPrototypeOf(w);
  if (L) { const up = LP.update; LP.update = function (...a) { this.lodC = L; return up.apply(this, a); }; }
  // the clocks of making and meshing a column: inside the bore against the rest
  const P = window.TP = { cm: [0, 0, 0, 0], on: 0 };
  const mc = LP.meshChunk; LP.meshChunk = function (col, cy) { const t0 = performance.now(); const r = mc.call(this, col, cy); if (P.on) { const i = P.bore && col && P.bore.has(col.key) ? 2 : 0; P.cm[i] += performance.now() - t0; P.cm[i + 1]++; } return r; };
}, ND, LODC);
const one = async ti => {
const info = await page.evaluate((ti, before) => { const P = TP, w = G.Walk.w; P.cm = [0, 0, 0, 0];
  const T = w.T, F = G.Tunnel.find(T, 0, 0, 9000).filter(o => o.t.L >= 160).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).filter((o, i, A) => A.findIndex(q => Math.hypot(q.x - o.x, q.z - o.z) < 64) === i); if (F.length <= ti) return null;   // (a road is listed once per region it crosses)
  const o = F[ti], r = o.r, t = o.t, n = r.px.length, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(r.px[i] - r.px[i - 1], r.pz[i] - r.pz[i - 1]));
  // the columns of the bore (the tunnel points and their sides)
  P.bore = new Set(); for (let i = t.i0; i <= t.i1; i++) for (let d = -16; d <= 16; d += 8) { const a = i + 1 < n ? Math.atan2(r.px[i + 1] - r.px[i], r.pz[i + 1] - r.pz[i]) : 0; P.bore.add(G.ckey(Math.floor((r.px[i] + Math.cos(a) * d) / 16), Math.floor((r.pz[i] - Math.sin(a) * d) / 16))); }
  const at = s => { let i = 1; while (i < n - 1 && S[i] < s) i++; const f = Math.min(1, Math.max(0, (s - S[i - 1]) / ((S[i] - S[i - 1]) || 1))); return { x: r.px[i - 1] + (r.px[i] - r.px[i - 1]) * f, z: r.pz[i - 1] + (r.pz[i] - r.pz[i - 1]) * f, y: r.hy[i - 1] + (r.hy[i] - r.hy[i - 1]) * f, yaw: Math.atan2(r.px[i] - r.px[i - 1], r.pz[i] - r.pz[i - 1]), i }; };
  P.at = at; P.s0 = Math.max(0, S[t.i0] - before); P.s1 = Math.min(S[n - 1], S[t.i1] + 30); P.t0 = S[t.i0]; P.t1 = S[t.i1];
  return { x: Math.round(o.x), z: Math.round(o.z), y: Math.round(o.y), L: Math.round(S[t.i1] - S[t.i0]), cls: r.cls, run: Math.round(P.s1 - P.s0) };
}, ti, BEFORE);
if (!info) return null;
console.log(`tunnel at ${info.x},${info.z} (y ${info.y}), ${(info.L / 5).toFixed(0)} m long, road class ${info.cls}; run ${(info.run / 5).toFixed(0)} m at ${(V / 5 * 3.6).toFixed(0)} km/h${ND ? ' (draws skipped)' : ''}`);
// the start: the camera stands BEFORE cells before the portal until the land there is idle, then goes
await page.evaluate(up => { const P = TP, W = G.Walk, p = W.p, a = P.at(P.s0); p.fly = true; p.x = a.x; p.z = a.z; p.y = a.y + up; p.vy = 0; p.yaw = a.yaw; p.pitch = 0; }, UP);
for (let i = 0; i < 240 && !(await page.evaluate(() => G.Walk.w._idle)); i++) await sleep(500);
await sleep(2000);
const r = await page.evaluate((v, up) => new Promise(done => { const P = TP, W = G.Walk, w = W.w, p = W.p; let s = P.s0, lt = 0; const st = { fr: 0, inF: 0, inBad: 0, outF: 0, outBad: 0, run: 0, maxRun: 0, here: 0, first: null, g0: [w.genN, w.genMs] }; P.on = 1;
  const ok = d => { const a = P.at(Math.min(P.s1, s + d)); return w.fineReady(Math.floor(a.x / 64), Math.floor(a.z / 64)); };
  const mv = t => { const dt = lt ? Math.min(.1, (t - lt) / 1000) : 0; lt = t; s += v * dt; const a = P.at(s); p.x = a.x; p.z = a.z; p.y = a.y + up; p.vy = 0; p.yaw = a.yaw; p.pitch = 0;
    if (dt) { st.fr++; const inside = s >= P.t0 - 8 && s <= P.t1, bad = !ok(0) || !ok(16) || !ok(32) || !ok(48);
      if (inside) { st.inF++; if (bad) { st.inBad++; st.run += dt; st.maxRun = Math.max(st.maxRun, st.run); if (st.first == null) st.first = Math.round(s - P.t0); } else st.run = 0; } else { st.outF++; if (bad) st.outBad++; } }
    if (s < P.s1) requestAnimationFrame(mv); else { P.on = 0; st.g1 = [w.genN, w.genMs]; st.cm = P.cm; done(st); } };
  requestAnimationFrame(mv); }), V, UP);
const cm = r.cm, ms = (a, b) => b ? (a / b).toFixed(2) + ' ms' : '-';
console.log(`frames ${r.fr}: inside the tunnel ${r.inF}, of them with the far mountain in the way (not built at the camera or up to 48 cells ahead) ${r.inBad} (${(r.inBad / Math.max(1, r.inF) * 100).toFixed(0)}%), longest such stretch ${r.maxRun.toFixed(1)} s, first at ${r.first ?? '-'} cells into it; outside ${r.outBad} of ${r.outF} (${(r.outBad / Math.max(1, r.outF) * 100).toFixed(0)}%)`);
console.log(`meshing a chunk on the main thread: in the bore ${ms(cm[2], cm[3])} (${cm[3]} chunks), elsewhere ${ms(cm[0], cm[1])} (${cm[1]} chunks); columns made by the workers ${r.g1[0] - r.g0[0]} at ${ms(r.g1[1] - r.g0[1], r.g1[0] - r.g0[0])} each`);
return r; };
let inF = 0, inBad = 0, maxRun = 0, n = 0;
for (let ti = 0; ti < N; ti++) { const r = await one(ti); if (!r) break; n++; inF += r.inF; inBad += r.inBad; maxRun = Math.max(maxRun, r.maxRun); }
if (!n) { console.log('no tunnel'); await browser.close(); process.exit(1); }
console.log(`${n} tunnels: the far mountain in the way inside ${inBad} of ${inF} frames (${(inBad / Math.max(1, inF) * 100).toFixed(0)}%), longest stretch ${maxRun.toFixed(1)} s`);
await browser.close();
if (errs.length) { console.log('page errors:', errs.slice(0, 3)); process.exit(1); }
if (process.env.TEST) { const f = inBad / Math.max(1, inF); if (f > BAD) { console.log(`FAIL: the far mountain stood in the tunnel in ${(f * 100).toFixed(0)}% of the frames (at most ${BAD * 100}%)`); process.exit(1); } console.log('tunnel.prof: ok'); }
