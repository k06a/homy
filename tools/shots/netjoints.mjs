// A plan picture for a release (build 523), made without the browser:   node tools/shots/netjoints.mjs <out.png>
// The centre of one planned town (fachwerk, a city, organic, seed 7; gw 65 as in tools/streets.test.mjs) with the drives of its residents
// between their stalls drawn over the plan. Left: the car net with the reach of joints of before (Urban.graph with old), right: the net
// as what drives reads it now. Red: the pieces of a drive left of the middle of a two-way street.
import fs from 'node:fs';
import zlib from 'node:zlib';
process.env.GW = '65';
const { load, fakeLand, town } = await import('../city.mjs');
const X = load(['73_navi'], { Town: { loaded: () => false }, Roads: { into: () => [], ok: () => false }, RD_CLS: [], Walk: {} }, 'X.Navi = Navi; X.Street = Street');
const { Settle, Urban, SM } = X;
Settle.tree = () => {};
const C = X.CULT.find(c => c.id === 'fachwerk'), o = { style: C.f, cu: C.id, kind: 2, layout: 'organic', seed: 7, link: true };
const L = fakeLand(X, o.link), s = town(X, L, o), P = Settle.plan(L, s);
const R = 95, K = 6, W = 2 * R * K, GAP = 16, cx = P.ox + (P.S >> 1), cz = P.oz + (P.S >> 1), FW = W * 2 + GAP, buf = Buffer.alloc(FW * W * 3, 24);
const COL = { 1: [70, 72, 78], 4: [235, 235, 225], 2: [176, 172, 160], 3: [150, 146, 132], 12: [90, 92, 100], 8: [96, 150, 84], 11: [150, 96, 80], 10: [120, 160, 104], 9: [80, 130, 190] };
// the street piece under a point (as tools/streets.test.mjs judges it): side > 0 is right of the piece's way; a point in two streets is a crossing
const under = (x, z) => {
  let best = null, bd = 1e9, n = 0;
  for (const g of P.sg) { const ax = g[0] + P.ox, az = g[1] + P.oz, hx = g[2] - g[0], hz = g[3] - g[1], ll = hx * hx + hz * hz || 1, t = Math.max(0, Math.min(1, ((x - ax) * hx + (z - az) * hz) / ll)), px = ax + hx * t, pz = az + hz * t, d = Math.hypot(x - px, z - pz); if (d <= g[4] + 1 && t > 0 && t < 1) n++; if (d <= g[4] - 1 && d < bd && t > .02 && t < .98) { bd = d; const l = Math.sqrt(ll); best = { g, ux: hx / l, uz: hz / l, side: (x - px) * -hz / l + (z - pz) * hx / l }; } }
  return n > 1 ? null : best;
};
const graph = Urban.graph;
for (const half of [0, 1]) {
  const X0 = half * (W + GAP);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = Math.floor(cx - R + i / K - P.ox), z = Math.floor(cz - R + j / K - P.oz), c = COL[P.m[z * P.S + x]] || [128, 170, 110], q = (j * FW + X0 + i) * 3; buf[q] = c[0]; buf[q + 1] = c[1]; buf[q + 2] = c[2]; }
  const dot = (x, z, c, r) => { const i0 = Math.round((x - cx + R) * K), j0 = Math.round((z - cz + R) * K); for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= W || j >= W || di * di + dj * dj > r * r) continue; const q = (j * FW + X0 + i) * 3; buf[q] = c[0]; buf[q + 1] = c[1]; buf[q + 2] = c[2]; } };
  delete P.net; Urban.graph = half ? graph : function (G, chk) { return graph.call(this, G, chk, 1); };   // the net of before, then the net of now
  const st = []; for (const l of P.parking) for (const q of l.stalls) q.g = null; Urban.net(P); for (const l of P.parking) for (const q of l.stalls) if (q.g) st.push(q);
  for (let k = 0; k + 1 < st.length && k < 40; k++) {
    const a = st[(k * 7) % st.length], b = st[(k * 13 + 5) % st.length]; if (a === b) continue; const r = Urban.drive(P, a, b); if (!r) continue;
    for (let i = 2; i < r.p.length; i += 2) {
      const x0 = r.p[i - 2], z0 = r.p[i - 1], x1 = r.p[i], z1 = r.p[i + 1], d = Math.hypot(x1 - x0, z1 - z0), u = under((x0 + x1) / 2, (z0 + z1) / 2); let bad = false;
      if (u && u.g[7] && d > .3) { const dt = ((x1 - x0) * u.ux + (z1 - z0) * u.uz) / d, p = u.g[7]; bad = Math.abs(dt) >= .9 && !p.ow && p.n * p.lw >= 9 && u.side * Math.sign(dt) < -1; }
      for (let t = 0; t <= d; t += .15) dot(x0 + (x1 - x0) * t / (d || 1), z0 + (z1 - z0) * t / (d || 1), bad ? [255, 60, 50] : [80, 220, 255], bad ? 3 : 1);
    }
  }
}
Urban.graph = graph;
// a PNG (truecolour, 8 bits): the rows with filter 0, deflated
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (t, d) => { const h = Buffer.alloc(8), e = Buffer.alloc(4); h.writeUInt32BE(d.length, 0); h.write(t, 4, 'latin1'); e.writeUInt32BE(crc(Buffer.concat([h.subarray(4), d])), 0); return Buffer.concat([h, d, e]); };
const raw = Buffer.alloc((FW * 3 + 1) * W); for (let j = 0; j < W; j++) buf.copy(raw, j * (FW * 3 + 1) + 1, j * FW * 3, (j + 1) * FW * 3);
const ih = Buffer.alloc(13); ih.writeUInt32BE(FW, 0); ih.writeUInt32BE(W, 4); ih[8] = 8; ih[9] = 2;
fs.writeFileSync(process.argv[2] || 'net-joints.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
