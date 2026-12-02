// Plan pictures: storeys side by side, rooms by colour with their name and area, doors, windows, the front door, and what the critic
// (src/game/42_plan.js) found, as an SVG and a PNG (the PNG through the Chromium of Playwright).
//   node tools/plan.view.mjs out_dir [gh=8] [types=villa,cottage] [floors=2] [n=4] [seed=1000]
//   import { planSVG, toPNG } from './plan.view.mjs'   — for other tools (tools/plan.test.mjs writes the worst plans with it)
import fs from 'node:fs';
import path from 'node:path';
import { loadPlans } from './plan.lib.mjs';
const COL = { living: '#f6c88a', kitchen: '#f3e08a', dining: '#f2d3a0', bed: '#b9d3f0', bath: '#a8e6e8', wc: '#c4eef0', hall: '#e3d6c3', corr: '#eee6d8', stairs: '#d0c4b4', office: '#c8e0b8', play: '#f0c0d8', gym: '#c8c8d8', storage: '#d8d2c8', laundry: '#d8ecf0', wardrobe: '#e0d0f0', majlis: '#e8b86a', maid: '#cfe0c8', kd: '#f3d68a', studio: '#f0c4a0', cot: '#f0d4a8' };
const NAME = { living: 'Living', kitchen: 'Kitchen', dining: 'Dining', bed: 'Bedroom', bath: 'Bath', wc: 'WC', hall: 'Hall', corr: 'Corridor', stairs: 'Stairs', office: 'Office', play: 'Play', gym: 'Gym', storage: 'Store', laundry: 'Laundry', wardrobe: 'Closet', majlis: 'Majlis', maid: "Maid's room", kd: 'Kitchen-diner', studio: 'Studio', cot: 'Cottage room' };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// plan, g — the grade of Grade.plan; o.title — the caption; S — pixels per cell
export function planSVG(plan, g, o = {}) {
  const S = o.S || 6, F = plan.floors.length;
  let X0 = 0, Z0 = 0, X1 = plan.W, Z1 = plan.D;
  for (const fl of plan.floors) for (const r of fl.rooms) { X0 = Math.min(X0, r.x0); Z0 = Math.min(Z0, r.z0); X1 = Math.max(X1, r.x1); Z1 = Math.max(Z1, r.z1); }
  const pw = (X1 - X0 + 8) * S, ph = (Z1 - Z0 + 10) * S, lines = g ? g.list.length : 0, W = Math.max(pw * F, 520), H = ph + 44 + 15 * Math.min(lines, 16) + 10;
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Helvetica,Arial,sans-serif">`, `<rect width="${W}" height="${H}" fill="#fff"/>`];
  out.push(`<text x="8" y="18" font-size="14" font-weight="bold">${esc(o.title || '')}${g ? `  ·  score ${g.score} (${g.grade})` : ''}</text>`);
  const bad = new Map(); if (g) for (const q of g.list) { const k = q.f + ':' + q.i; if (!bad.has(k) || q.e) bad.set(k, q.e ? 2 : 1); }
  plan.floors.forEach((fl, f) => {
    const ox = f * pw + (4 - X0) * S, oy = 26 + (6 - Z0) * S, X = x => ox + x * S, Y = z => oy + (Z1 + Z0 - z) * S;   // the street (z = 0) at the bottom
    out.push(`<text x="${f * pw + 8}" y="40" font-size="12" fill="#555">${f ? 'storey ' + f : 'ground floor'}</text>`);
    for (const r of fl.rooms) out.push(`<rect x="${X(r.x0)}" y="${Y(r.z1)}" width="${(r.x1 - r.x0) * S}" height="${(r.z1 - r.z0) * S}" fill="${COL[r.type] || '#ddd'}" stroke="#333" stroke-width="2"/>`);
    // the problems: a red (error) or an orange (warning) frame inside the room
    fl.rooms.forEach((r, i) => { const b = bad.get(f + ':' + i); if (b) out.push(`<rect x="${X(r.x0) + 4}" y="${Y(r.z1) + 4}" width="${(r.x1 - r.x0) * S - 8}" height="${(r.z1 - r.z0) * S - 8}" fill="none" stroke="${b === 2 ? '#e0302a' : '#f0a020'}" stroke-width="2.5" stroke-dasharray="6 3"/>`); });
    for (const wn of fl.wins) out.push(wn.ax === 'x' ? `<line x1="${X(wn.x)}" y1="${Y(wn.z)}" x2="${X(wn.x + wn.w)}" y2="${Y(wn.z)}" stroke="#2a8adf" stroke-width="5"/>` : `<line x1="${X(wn.x)}" y1="${Y(wn.z)}" x2="${X(wn.x)}" y2="${Y(wn.z + wn.w)}" stroke="#2a8adf" stroke-width="5"/>`);
    const door = (d, c, wd) => out.push(d.ax === 'x' ? `<line x1="${X(d.x)}" y1="${Y(d.z)}" x2="${X(d.x + d.w)}" y2="${Y(d.z)}" stroke="${c}" stroke-width="${wd}"/>` : `<line x1="${X(d.x)}" y1="${Y(d.z)}" x2="${X(d.x)}" y2="${Y(d.z + d.w)}" stroke="${c}" stroke-width="${wd}"/>`);
    for (const d of fl.doors) door(d, '#fff', 4);
    for (const d of plan.xd || []) if (d.f === f) door({ ax: d.ax, x: d.x, z: d.z, w: d.w || 5 }, '#7fd0ff', 4);
    if (!f && plan.gdoor) door({ ax: 'x', x: plan.gdoor.x, z: plan.D, w: plan.gdoor.w }, '#7fd0ff', 4);
    if (!f && plan.door) { door({ ax: 'x', x: plan.door.x, z: 0, w: plan.door.w }, '#e0302a', 6); const cx = X(plan.door.x + plan.door.w / 2); out.push(`<path d="M${cx} ${Y(-5)} l-6 8 h12 z" fill="#e0302a"/>`); }
    for (const r of fl.rooms) {
      const a = r.x1 - r.x0 - 1, b = r.z1 - r.z0 - 1, cx = X((r.x0 + r.x1) / 2), cy = Y((r.z0 + r.z1) / 2), fs = Math.max(8, Math.min(12, Math.min(a, b) * S / 5));
      if (r.type === 'corr' && Math.min(a, b) < 10) continue;
      out.push(`<text x="${cx}" y="${cy}" font-size="${fs}" text-anchor="middle">${NAME[r.type] || r.type}</text>`, `<text x="${cx}" y="${cy + fs + 1}" font-size="${fs - 1}" text-anchor="middle" fill="#444">${(a * b * .04).toFixed(1)} m²</text>`);
    }
  });
  out.push(`<text x="8" y="${ph + 30}" font-size="11" fill="#777">street ↓ · red — front door · blue — windows · light blue — glass doors · dashed red / orange — an error / a warning of the critic</text>`);
  if (g) g.list.slice(0, 16).forEach((q, k) => out.push(`<text x="8" y="${ph + 48 + k * 15}" font-size="12" fill="${q.e ? '#c0201a' : '#a06000'}">${esc(o.say ? o.say[k] : q.k)}</text>`));
  out.push('</svg>');
  return out.join('\n');
}
// SVG files → PNG files (one headless Chrome for all of them, as tools/shot.mjs starts it)
export async function toPNG(files) {
  await import('./chrome.mjs'); const puppeteer = (await import('puppeteer-core')).default;
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', args: ['--no-sandbox'] }), p = await b.newPage();
  for (const f of files) { const svg = fs.readFileSync(f, 'utf8'), [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/); await p.setViewport({ width: +w, height: +h, deviceScaleFactor: 1 }); await p.setContent(`<html><body style="margin:0">${svg}</body></html>`); await p.screenshot({ path: f.replace(/\.svg$/, '.png') }); }
  await b.close();
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const [dir, ...rest] = process.argv.slice(2), A = Object.fromEntries(rest.map(s => s.split('=')));
  fs.mkdirSync(dir, { recursive: true });
  const T = await loadPlans(), gh = +(A.gh || 8), types = (A.types || 'cottage,villa').split(','), F = +(A.floors || 2), n = +(A.n || 4), s0 = +(A.seed || 1000), files = [];
  for (const type of types) for (let i = 0; i < n; i++) {
    const P = { type, floors: F, beds: 2 + i % 3, baths: 1 + i % 2, area: [0, 120, 160, 240][i % 4], size: 1, garage: 0, wings: 1, gh, biome: 'meadow' };
    const plan = T.genPlan(P, s0 + i * 37, i & 3), g = T.Grade.plan(plan), f = path.join(dir, `${type}-F${F}-${i}-gh${gh}.svg`);
    fs.writeFileSync(f, planSVG(plan, g, { title: `${type}, ${F} storeys, seed ${s0 + i * 37}, gh ${gh}`, say: T.Grade.say(plan, g) })); files.push(f);
  }
  await toPNG(files); console.log(files.length + ' pictures in ' + dir);
}
