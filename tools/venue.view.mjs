// Venue floor plan pictures: the same shops and cafés of the same towns at two generator versions side by side, drawn from the raster of
// tools/venue.test.mjs (what stands on the floor), the back rooms of 47_vplan.js by colour, the places of people, and what the critic found.
//   node tools/venue.view.mjs out_dir [gw0=44] [gw1=current] [kinds=cafe,grocery,...] [n=1]   — PNG through the Chromium of Playwright
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, fakeLand } from './doors.test.mjs';
import { local, reach } from './venue.test.mjs';
import { toPNG } from './plan.view.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOM = { stock: ['#e8dcb0', 'Stock'], kitchen: ['#f3c0a8', 'Kitchen'], bake: ['#f3d098', 'Bake room'], cold: ['#bfe3f3', 'Cold room'], wc: ['#c4d6f8', 'WC'], gwc: ['#a8c8f8', 'Guest WC'], staff: ['#e0d0f0', 'Staff'], disp: ['#d0ecc0', 'Dispensary'] };
const SPOT = { staff: '#2060d0', browse: '#20a040', queue: '#e08010', sit: '#8a4a20', lie: '#8040c0' };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// one plan: V of local(), its reach, the grade, at (ox, oy) with S pixels a cell; the street at the bottom
function draw(out, V, seen, G, ox, oy, S, title) {
  const { len, dep, g } = V, X = u => ox + u * S, Y = w => oy + (dep - 1 - w) * S;
  out.push(`<text x="${ox}" y="${oy - 8}" font-size="13" font-weight="bold">${esc(title)}</text>`);
  const lostAt = new Set(), wayAt = new Set();
  for (const s of V.sp) { if (s.k === 'cell') continue; let ok = false; for (let dw = -2; dw <= 1 && !ok; dw++) for (let du = -2; du <= 1; du++) { const a = s.u + du, b = s.w + dw; if (a >= 0 && b >= 0 && a < len && b < dep && seen[b * len + a]) { ok = true; break; } } if (!ok) lostAt.add(s); }
  const cov = (u, w) => { for (const [du, dw] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const x = u + du, y = w + dw; if (x >= 0 && y >= 0 && seen[y * len + x]) return true; } return false; };   // under the walker 2 × 2
  for (let w = 0; w < dep; w++) for (let u = 0; u < len; u++) {
    const c = g[w * len + u], rm = V.plan && V.plan.rooms.find(q => u >= q.u0 && u <= q.u1 && w >= q.w0 && w <= q.w1);
    const f = c === 2 ? '#3a3a3a' : c === 4 ? '#1a1a1a' : c === 1 ? '#8c98a0' : c === 3 ? '#c89060' : rm ? (ROOM[rm.t] || ['#ddd'])[0] : cov(u, w) ? '#fbfaf6' : '#f4c4c0';
    out.push(`<rect x="${X(u)}" y="${Y(w)}" width="${S}" height="${S}" fill="${f}"/>`);
  }
  if (V.plan) for (const r of V.plan.rooms) { const nm = (ROOM[r.t] || [0, r.t])[1], a = ((r.u1 - r.u0 + 1) * (r.w1 - r.w0 + 1) * .04).toFixed(1), cx = X((r.u0 + r.u1 + 1) / 2), cy = Y((r.w0 + r.w1) / 2) + 4, fs = Math.max(8, Math.min(11, (r.u1 - r.u0) * S / 7)); out.push(`<text x="${cx}" y="${cy}" font-size="${fs}" text-anchor="middle" fill="#222">${nm} ${a} m²</text>`); }
  for (const s of V.sp) { const col = SPOT[s.k]; if (!col) continue; out.push(`<circle cx="${X(s.u) + S / 2}" cy="${Y(s.w) + S / 2}" r="${S * .42}" fill="${col}" stroke="${lostAt.has(s) ? '#e0201a' : '#fff'}" stroke-width="${lostAt.has(s) ? 2.5 : 1}"/>`); }
  out.push(`<path d="M${X(V.mid) + S / 2} ${Y(-1) + 2} l-6 9 h12 z" fill="#e0302a"/>`);
  return { lost: lostAt.size };
}
const SAY = { lost: 'a place of a person cannot be reached', way: 'a way passes through a fitting', thru: 'customers pass through a staff room', aisle: 'the main aisle is under 1.2 m', stock: 'no stockroom of 10 % of the sales area', wc: 'no staff toilet of 0.9 × 1.2 m', guestwc: 'no customer toilet off the dining room', kitchen: 'the kitchen is too small or not behind the counter', seat: 'area per seat out of the range of the trade', share: 'the sales floor share is out of range' };
export function pairSVG(A, B, o) {
  const S = o.S || 9, w1 = (A.V.len + 2) * S, h = Math.max(A.V.dep, B.V.dep) * S, W = Math.max(w1 + (B.V.len + 2) * S, 640), lines = Math.max(A.G ? A.G.f.length : 0, B.G ? B.G.f.length : 0, 1);
  const H = 50 + h + 36 + 15 * (lines + 1) + 40, out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Helvetica,Arial,sans-serif">`, `<rect width="${W}" height="${H}" fill="#fff"/>`];
  out.push(`<text x="8" y="18" font-size="15" font-weight="bold">${esc(o.title)}</text>`);
  const ra = draw(out, A.V, A.seen, A.G, S, 50 + h - A.V.dep * S, S, A.title), rb = draw(out, B.V, B.seen, B.G, w1 + S, 50 + h - B.V.dep * S, S, B.title);
  const say = (x, R, G, way) => { const f = []; if (R.lost) f.push(`${R.lost} places out of reach (red ring)`); if (way) f.push(`${way} ways through fittings`); if (G) for (const q of G.f) if (q.k !== 'lost' && q.k !== 'way') f.push(SAY[q.k] || q.k); if (!f.length) f.push('no findings'); f.forEach((t, k) => out.push(`<text x="${x}" y="${50 + h + 28 + k * 15}" font-size="12" fill="${t === 'no findings' ? '#208040' : '#b02018'}">${esc(t)}</text>`)); };
  say(S, ra, A.G, A.way); say(w1 + S, rb, B.G, B.way);
  out.push(`<text x="8" y="${H - 24}" font-size="11" fill="#666">street ↓ · red ▲ door · grey fittings · brown seats · black partitions · dark: walls and the stair hall of the flats above</text>`, `<text x="8" y="${H - 9}" font-size="11" fill="#666">pink: floor a person 40 cm wide cannot reach · dots: blue staff, green browse, orange queue, brown sit · coloured: back rooms</text>`);
  out.push('</svg>'); return out.join('\n');
}
function wayN(V) { let n = 0; for (const s of V.sp) { const pts = [[V.mid, 1], ...s.via, [s.u, s.w]]; let hit = 0; for (let i = 1; i < pts.length; i++) { const [u0, w0] = pts[i - 1], [u1, w1] = pts[i], m = Math.max(Math.abs(u1 - u0), Math.abs(w1 - w0), 1); for (let k = 0; k <= m; k++) { const u = Math.round(u0 + (u1 - u0) * k / m), w = Math.round(w0 + (w1 - w0) * k / m); if (i === pts.length - 1 && Math.abs(u - s.u) + Math.abs(w - s.w) <= 3) continue; const c = V.g[w * V.len + u]; if (c === 1 || c === 2 || c === 4) hit++; } } if (hit) n++; } return n; }
if (import.meta.url === 'file://' + process.argv[1]) {
  const [dir, ...rest] = process.argv.slice(2), A = Object.fromEntries(rest.map(s => s.split('='))); fs.mkdirSync(dir, { recursive: true });
  const X = load(), cur = +/GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8'))[1], gw0 = +(A.gw0 || cur - 1), gw1 = +(A.gw1 || cur), per = +(A.n || 1);
  const kinds = (A.kinds || 'grocery,cafe,bakery,kebab,bar,pharmacy,market,tavern,barber,laundry,pizza,butcher').split(','), got = {}, files = [];
  const seeds = [20261139, 20261140, 7, 123456, 99, 20261133], SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
  const one = (gw, T, s, sh0) => { const L = fakeLand(X); L.T = T; L.opt = { gw }; const P = X.Settle.plan(L, s), sh = P.shops.find(q => q.kind === sh0.kind && q.v.x0 === sh0.v.x0 && q.v.z0 === sh0.v.z0); if (!sh) return null; const V = local(X, P, sh), seen = reach(V), G = V.plan && X.Vplan ? X.Vplan.grade(V.plan, V) : null; return { V, seen, G, way: wayN(V) }; };
  for (const [i, seed] of seeds.entries()) {
    const T0 = new X.Terr(seed, 120, 124, { site: SITES[i], gw: gw0 }), T1 = new X.Terr(seed, 120, 124, { site: SITES[i], gw: gw1 });
    for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) {
      const s0 = X.Settle.cell(T0, gx, gz).s, s1 = X.Settle.cell(T1, gx, gz).s; if (!s0 || !s1) continue;
      const L = fakeLand(X); L.T = T0; L.opt = { gw: gw0 }; const P0 = X.Settle.plan(L, s0);
      for (const sh of P0.shops) {
        if (!kinds.includes(sh.kind) || (got[sh.kind] || []).length >= 6 * per) continue;
        const a = one(gw0, T0, s0, sh); if (!a || a.V.len < 18 || a.V.dep < 20) continue;   // big enough to read
        const b = one(gw1, T1, s1, sh); if (b) (got[sh.kind] || (got[sh.kind] = [])).push({ a, b, sh, s: s0, seed });
      }
    }
  }
  for (const k of kinds) {   // the units with a visible fault before first
    const sc = q => (q.a.way > 0) * 2 + (q.b.V.plan && q.b.V.plan.rooms.length >= 2) * 3 + (q.b.G && q.b.G.err ? -9 : 0) + Math.min(3, q.a.V.len * q.a.V.dep / 600), c = (got[k] || []).sort((p, q) => sc(q) - sc(p)).slice(0, per);
    c.forEach(({ a, b, sh, s, seed }, j) => {
      const m = `${((a.V.len - 2) * .2).toFixed(1)} × ${((a.V.dep - 2) * .2).toFixed(1)} m`, f = `${dir}/${k}${j ? j + 1 : ''}.svg`;
      fs.writeFileSync(f, pairSVG({ ...a, title: `Before (gw ${gw0})` }, { ...b, title: `After (gw ${gw1})` }, { title: `${k}, ${m} inside, ${s.name || 'town'} (seed ${seed})` })); files.push(f);
    });
  }
  await toPNG(files); console.log(files.length + ' pictures in ' + dir + ': ' + files.map(f => path.basename(f, '.svg')).join(' '));
}
