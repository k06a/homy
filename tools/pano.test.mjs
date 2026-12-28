// The ride all around (79_pano.js). 1) The six views of the cube cover the sphere, meet at their edges, and the shader's table is the same as Pano.sides;
// the middle of the picture follows the vehicle slowly. 2) In a real page: no seam where two sides meet (the step of colour across an edge of the cube is
// no greater than beside it), the picture is of the asked size, what stands there does not dissolve and come again (Vis: the bodies seen by any side).
// PURE=1: only the first part. HTML: another build than index.html. SHOT: a file to put the picture in.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import vm from 'vm'; import { VM_FAST } from './vmfast.mjs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), src = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8'); let bad = 0;
const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
{
  const vr = src('76_vr.js'), eye = vr.slice(vr.indexOf('class EyeCam'), vr.indexOf('\n}\n', vr.indexOf('class EyeCam')) + 3);
  const box = { Math, Array, Float32Array, console, gl: {}, Render: { tgt: null, rt: {} }, Walk: { cam: {}, p: { yaw: 0 } }, canvas: { style: {} }, clamp: (v, a, b) => Math.min(b, Math.max(a, v)), _wrap: a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; } };
  box.Camera = class { constructor() { this.eye = [0, 0, 0]; this.f = [0, 0, 1]; this.r = [0, 0, 0]; this.u = [0, 0, 0]; this.v = new Float32Array(16); this.p = new Float32Array(16); this.vp = new Float32Array(16); } };
  box.M4 = { mul(o, a, b) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } } };
  vm.createContext(box); vm.runInContext(VM_FAST + eye + '\n' + src('79_pano.js') + '\nthis.Pano = Pano; this.PANO = PANO; this.FS = FS_PANO;', box); const { Pano, PANO, FS } = box;
  Pano.start(256, 100, 50); const E = [3, 5, 7];
  // the picture's pixel (lon, lat) → a direction of the world → the side the shader takes → that camera must see it, and where the shader looks
  const table = [...FS.matchAll(/l = d\.(\w) > 0\. \? (\d) : (\d); q = vec2\(([^)]*)\)/g)]; ok(table.length === 3, 'the table of the shader is read');
  let worst = 0, out = 0, edge = 0; const at = (d, k) => { const S = Pano.sides[k], dot = i => d[0] * S[i] + d[1] * S[i + 1] + d[2] * S[i + 2]; return [dot(0), dot(3), dot(6)]; };
  for (const yaw of [0, 1.1, -2.7]) { Pano.yaw = yaw; const cams = [0, 1, 2, 3, 4, 5].map(k => Pano.set(k, E, .35, 1200));
    for (let i = 0; i < 90; i++) for (let j = 1; j < 45; j++) {
      const lo = (i / 90 - .5) * 2 * Math.PI, la = (j / 45 - .5) * Math.PI, d = [Math.sin(lo) * Math.cos(la), Math.sin(la), Math.cos(lo) * Math.cos(la)], m = d.map(Math.abs);
      const a = m[2] >= m[0] && m[2] >= m[1] ? 2 : m[0] >= m[1] ? 0 : 1, row = table.find(t => t[1] === 'xyz'[a]), l = +(d[a] > 0 ? row[2] : row[3]);
      const [x, y, z] = d, q = new Function('d', 'return [' + row[4].replace(/0\./g, '0') + ']')({ x, y, z }).map(v => v / m[a]);
      const g = Math.sin(yaw), c = Math.cos(yaw), P = [E[0] + 50 * (-c * x + g * z), E[1] + 50 * y, E[2] + 50 * (g * x + c * z)], V = cams[l].vp, h = r => V[r] * P[0] + V[4 + r] * P[1] + V[8 + r] * P[2] + V[12 + r];
      const sx = h(0) / h(3) * Pano.tan(), sy = h(1) / h(3) * Pano.tan(); if (h(3) <= 0 || Math.abs(sx) > 1.001 || Math.abs(sy) > 1.001) out++; worst = Math.max(worst, Math.hypot(sx - q[0], sy - q[1]));
      const s = at(d, l); edge = Math.max(edge, Math.hypot(s[0] / s[2] - q[0], s[1] / s[2] - q[1]));
    } }
  ok(!out && worst < 1e-3 && edge < 1e-6, `every direction is seen by the side the shader takes it from (${out} out, ${worst.toExponential(1)} off)`);
  const L = cams => cams.map(c => c.vp); Pano.yaw = 0; const f0 = Pano.set(0, E, .35, 1200).f, r0 = Pano.cams[0].r; ok(f0[2] > .999 && r0[0] < -.999, 'the middle of the picture looks along the heading, its right is the right of the game');
  // the middle goes with the vehicle: not for a wiggle, never quicker than PANO.max, there in the end, without swinging past
  Pano.yaw = 0; Pano.vy = 0; for (let i = 0; i < 600; i++) Pano.follow(.2 * Math.sin(i / 20), 1 / 60); ok(Pano.yaw === 0, 'a wiggle of the wheel does not turn the picture');
  let top = 0, jerk = 0, v0 = 0, over = 0; for (let i = 0; i < 60 * 60; i++) { Pano.follow(1.6, 1 / 60); top = Math.max(top, Math.abs(Pano.vy)); jerk = Math.max(jerk, Math.abs(Pano.vy - v0) * 60); v0 = Pano.vy; over = Math.max(over, Pano.yaw - 1.6); }
  ok(top <= PANO.max + 1e-9 && jerk <= PANO.acc + 1e-6 && over <= 0 && Math.abs(1.6 - Pano.yaw) < PANO.dead + .05, `after a bend it comes round calmly (${top.toFixed(2)} rad/s, ends ${(1.6 - Pano.yaw).toFixed(2)} short)`);
  Pano.n = 1080; const e = Pano.err(); Pano.n = 2160; ok(e >= 2 && Pano.err() > e * 1.9, `the land is as fine by the angle whatever the size (${e.toFixed(2)}, ${Pano.err().toFixed(2)})`);
}
if (!process.env.PURE) {
  await import('./chrome.mjs');
  const { launch } = await import('./harness.mjs').catch(() => ({})), pup = launch ? null : (await import('puppeteer-core')).default;
  const b = await (launch ? launch() : pup.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0, args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] }));
  const p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.setViewport({ width: 960, height: 540 });
  await p.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')) + '?drive&t=100&pano=720&size=2048x1024'); await p.waitForFunction(() => window.G && G.Film.up, { timeout: 900000, polling: 100 }); await new Promise(r => setTimeout(r, 6000));
  const r = await p.evaluate(() => new Promise(res => { const o = G.Pano.present; G.Pano.present = function () {
    o.call(this); G.Pano.present = o; const c = document.querySelector('canvas'), k = document.createElement('canvas'), W = k.width = c.width, H = k.height = c.height, x = k.getContext('2d'); x.drawImage(c, 0, 0); const D = x.getImageData(0, 0, W, H).data;
    // the step of brightness between neighbours in column u, over the band of the picture where the sides of the cube meet upright
    const step = u => { let s = 0, n = 0; for (let v = Math.round(H * .32); v < H * .68; v++) { const i = (v * W + u) * 4, j = (v * W + (u + 1) % W) * 4; s += Math.abs(D[i] - D[j]) + Math.abs(D[i + 1] - D[j + 1]) + Math.abs(D[i + 2] - D[j + 2]); n++; } return s / n; };
    const q = []; for (const e of [1, 3, 5, 7]) { const u = Math.round(W * e / 8), at = Math.max(step(u - 1), step(u)); let s = 0, m = 0; for (let d = 3; d < 40; d++) { s += step(u - d) + step(u + d); m = Math.max(m, step(u - d), step(u + d)); } q.push([at, s / 74, m]); }
    let lit = 0; for (let i = 0; i < D.length; i += 4000) lit += D[i] + D[i + 1] + D[i + 2]; res({ W, H, q, lit: lit / (D.length / 4000), gh: G.Vis.gh.length, list: G.Vis.list.length, png: c.toDataURL('image/png') }); }; }));
  ok(r.W === 2048 && r.H === 1024 && r.lit > 5, `a picture of the asked size, with something in it (${r.W}×${r.H}, light ${r.lit.toFixed(0)})`);
  ok(r.q.every(([a, , m]) => a <= m * 1.15 + .5), 'no seam where two sides meet: ' + r.q.map(([a, s, m]) => `${a.toFixed(1)} (beside ${s.toFixed(1)}, up to ${m.toFixed(1)})`).join(', '));
  ok(r.list > 0 && r.gh < 12, `the bodies are known to be seen (${r.list}), few dissolve (${r.gh})`); ok(!errs.length, 'no errors ' + errs.slice(0, 2).join(' '));
  if (process.env.SHOT) fs.writeFileSync(process.env.SHOT, Buffer.from(r.png.split(',')[1], 'base64')); await b.close();
}
console.log(bad ? 'pano: ' + bad + ' failed' : 'pano: all ok'); process.exit(bad ? 1 : 0);
