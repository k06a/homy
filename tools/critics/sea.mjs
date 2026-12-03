// The critic of the sea: the lanes the ships sail (38_port.js: the line between two ports, the home voyage of a port's own ship) lie on
// navigable water all along, as wide as a hull, and nothing a ship cannot pass crosses them.
//   sea.land   — a cell of a lane's strip (HULL cells to either side) is land or water shallower than a ship draws (DRAFT)
//   sea.bridge — a road or a railway crosses a lane on a deck lower than a ship is tall over the water (AIR), or on the water itself (a
//                causeway, a road at sea level)
//   sea.pier   — the pier of a port does not stand in water deep enough for the ships that berth at it
// Every port within PORTS settlement cells of the square is looked at; a lane is counted once.
const HULL = 30, DRAFT = 6, AIR = 60, PORTS = 3;
export const KINDS = ['sea.land', 'sea.bridge', 'sea.pier', 'sea.throw'];
export function run(K, C, sq) {
  const { W, T } = K, Port = W.Port; if (!Port || !Port.ok(T)) return;
  const seen = run.seen && run.seen.K === K ? run.seen : (run.seen = { K, s: new Set() });
  const at = (x, z) => { T.q = 0; T.dk = null; T.rdb = 0; const h = T.at(Math.round(x), Math.round(z)); return { h, wl: Math.max(T.pool || 0, W.getWL()), dk: T.dk, rd: T.rd, rdb: T.rdb }; };
  const lane = (V, what) => {
    let land = 0, la = null, br = 0, ba = null, bc = 0, cells = 0;
    for (let i = 0; i + 3 < V.length; i += 2) {
      const ax = V[i], az = V[i + 1], bx = V[i + 2], bz = V[i + 3], L = Math.hypot(bx - ax, bz - az) || 1, px = -(bz - az) / L, pz = (bx - ax) / L, n = Math.ceil(L / 6);
      for (let k = 0; k <= n; k++) { const t = k / n; cells += 6; for (const o of [0, HULL, -HULL]) {
        const x = ax + (bx - ax) * t + px * o, z = az + (bz - az) * t + pz * o, c = at(x, z);
        const deck = c.dk && c.dk.find(e => e.d <= e.r.w + 2 && e.r.cls !== 5);
        if (deck) { const clr = deck.y - c.wl; if (clr < AIR) { br++; if (!ba || clr < bc) { ba = [x, z]; bc = clr; } } }
        else if (c.rd && c.rd !== 5 && c.h >= c.wl - 1) { br++; if (!ba) { ba = [x, z]; bc = 0; } }
        else if (c.h > c.wl - DRAFT) { land++; la = la || [x, z, c.wl - c.h]; }
      } }
    }
    C.unit('lane cells of the sea', cells);
    if (land) C.add('sea.land', la[0], la[1], `${what}: ${land * 6} cells of its strip on land or in water under ${DRAFT} cells deep (${Math.max(0, la[2]).toFixed(0)} here)`, 2 + land / 10);
    if (br) C.add('sea.bridge', ba[0], ba[1], `${what}: crossed by a road or a railway ${bc.toFixed(0)} cells over the water (${br * 6} cells of its strip)`, 6 + (AIR - bc) / 10);
  };
  for (const P of Port.around(T, sq.gx, sq.gz, PORTS)) {
    if (seen.s.has(P.key)) continue; seen.s.add(P.key); C.unit('ports');
    for (const v of [130, P.PL / 2, P.PL - 40]) for (const u of [0, 70, -70]) { const [x, z] = Port.xz(P, u, v), c = at(x, z); if (c.h > c.wl - DRAFT) { C.add('sea.pier', x, z, `port ${P.name}: ${Math.max(0, c.wl - c.h).toFixed(0)} cells of water by its pier`, 3); break; } }
    const L = Port.line(T, P); if (L && L.A === P) { C.unit('lines'); lane(L.V, `the line ${L.A.name} – ${L.B.name}`); }
    const V = Port.loop(T, P); if (V) { C.unit('home voyages'); lane(V, `the home voyage of ${P.name}`); }
  }
}
