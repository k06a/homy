// Charts of soak runs (tools/leak.soak.mjs).
//   node tools/leak.chart.mjs out.png before.json [after.json] [title]   a PNG (Playwright's Chromium)
//   import { chart, compact } from './leak.chart.mjs'                       the SVG text (release pictures: tools/shots/<build>.mjs)
// One panel per scenario; lines of the JS heap, the array buffers outside it, the GL vertex buffers and the game's own count, round
// by round. With two runs the "before" lines are dashed and the "after" ones solid, on the same scale.
import fs from 'node:fs';
export const SERIES = [['js', 'JS heap', '#4e79a7'], ['ext', 'array buffers', '#f28e2b'], ['glbuf', 'GL buffers', '#59a14f'], ['mem', 'game count', '#b07aa1']];
// only the numbers a chart needs, rounded: { scenario: [{ js, ext, glbuf, mem }, ...] }
export const compact = (all, keys = SERIES.map(s => s[0])) => Object.fromEntries(Object.entries(all).map(([k, rows]) => [k, rows.map(r => Object.fromEntries(keys.map(q => [q, Math.round((r[q] || 0) * 10) / 10])))]));
export function chart(A, B, title = 'Memory over soak rounds', S = SERIES, labels = {}) {
  const scen = [...new Set([...Object.keys(A), ...Object.keys(B || {})])];
  const cols = Math.min(3, scen.length), rows = Math.ceil(scen.length / cols), LW = 12 + S.length * 130 + (B ? 150 : 0);
  const W = Math.max(380, Math.ceil((LW - 20) / cols)), H = 230, P = 38;   // the legend fits in one line above the panels
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * W + 20}" height="${rows * H + 70}" font-family="system-ui,sans-serif" font-size="11"><rect width="100%" height="100%" fill="#fff"/>`;
  svg += `<text x="12" y="22" font-size="15" font-weight="600">${title}</text>`;
  S.forEach(([, n, c], i) => { svg += `<rect x="${12 + i * 130}" y="32" width="14" height="3" fill="${c}"/><text x="${30 + i * 130}" y="37">${n}, MB</text>`; });
  if (B) { const x0 = 12 + S.length * 130; svg += `<line x1="${x0}" y1="34" x2="${x0 + 20}" y2="34" stroke="#555" stroke-dasharray="4 3"/><text x="${x0 + 25}" y="37">before</text><line x1="${x0 + 75}" y1="34" x2="${x0 + 95}" y2="34" stroke="#555" stroke-width="2"/><text x="${x0 + 100}" y="37">after</text>`; }
  scen.forEach((sc, k) => {
    const ox = 10 + (k % cols) * W, oy = 50 + Math.floor(k / cols) * H, ra = A[sc] || [], rb = B ? B[sc] || [] : [];
    const n = Math.max(ra.length, rb.length) - 1 || 1, max = Math.max(1, ...[...ra, ...rb].flatMap(r => S.map(([q]) => r[q] || 0))) * 1.08;
    const x = i => ox + P + i / n * (W - P - 20), y = v => oy + H - 30 - v / max * (H - 60);
    svg += `<text x="${ox + P}" y="${oy + 14}" font-weight="600">${labels[sc] || sc}</text>`;
    for (let t = 0; t <= 4; t++) { const v = max * t / 4; svg += `<line x1="${ox + P}" x2="${ox + W - 20}" y1="${y(v)}" y2="${y(v)}" stroke="#eee"/><text x="${ox + P - 4}" y="${y(v) + 4}" text-anchor="end" fill="#777">${v.toFixed(0)}</text>`; }
    for (let i = 0; i <= n; i++) svg += `<text x="${x(i)}" y="${oy + H - 14}" text-anchor="middle" fill="#777">${i}</text>`;
    svg += `<text x="${ox + W - 20}" y="${oy + H - 2}" text-anchor="end" fill="#999">round</text>`;
    for (const [rs, dash] of [[ra, B ? '4 3' : ''], [rb, '']]) for (const [q, , c] of S) {
      if (!rs.length) continue; const pts = rs.map((r, i) => `${x(i).toFixed(1)},${y(r[q] || 0).toFixed(1)}`).join(' ');
      svg += `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2" ${dash ? `stroke-dasharray="${dash}" opacity=".7"` : ''}/>`;
    }
  });
  return svg + '</svg>';
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const [out, fa, fb, title] = process.argv.slice(2);
  const A = JSON.parse(fs.readFileSync(fa, 'utf8')), B = fb && fs.existsSync(fb) ? JSON.parse(fs.readFileSync(fb, 'utf8')) : null;
  const { chromium } = (await import('node:module')).createRequire(import.meta.url)('playwright');
  const b = await chromium.launch(), pg = await b.newPage({ deviceScaleFactor: 2 });
  await pg.setContent(`<body style="margin:0">${chart(A, B, title)}</body>`); await pg.locator('svg').screenshot({ path: out }); await b.close();
  console.log('wrote', out);
}
