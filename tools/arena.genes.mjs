// The genes of the driver of the game: the numbers a training in the arena may move (tools/arena.mjs train), each with the bounds it is
// kept in. `pace` is PILOT_PACE (the pace and the caution: bends, walls, people, other vehicles), `ctl` is PILOT_CTL (the wheel), both in
// src/game/73_pilot.js, where every number is explained. A bound is a law, not a guess of the search: no training may buy speed with less
// room than the lower bounds here leave (cells stopped short of a person or a vehicle, the share of the brakes counted on).
export const GENES = {
  pace: { ba: [.6, 1.4], ag: [.2, .6], bb: [.3, .9], lk: [.7, 1], lb: [.1, .6], pg: [2, 10], wr: [.15, .6], wb: [.3, .8], wm: [2, 8], wg: [1.5, 4], eb: [.25, .8],
    lf: [.3, .7], la: [8, 24], lt: [.4, 1.5], lg: [2, 5], lw: [.6, 1.6], cl: [1.5, 5], ch: [.4, 1.5], cf: [.3, .7], cg: [2.5, 6], ca: [8, 24], cw: [.2, 1.5], ct: [.3, 1.5], cm: [1, 4], cs: [.8, 1], kl: [.5, 2], km: [.5, 1.5], kb: [1, 3] },
  ctl: { pp: [.6, 1.5], a: [0, 6], b: [.1, .6], lo: [2, 10], w: [0, 1], ff: [0, 1], fj: [4, 16], st: [0, .8], k: [.5, 6], ks: [.2, 4] },
};
// The separable CMA evolution strategy (Ros & Hansen 2008, "A simple modification in CMA-ES achieving linear time and space complexity";
// Hansen's tutorial for the constants): a population drawn about a mean with a step of its own for every gene; the better half moves the
// mean, the path of the mean sets the common step σ (longer than chance: bigger; shorter: smaller), the spread of the winners sets the
// step of each gene. x in [0, 1] per gene (a draw past a bound is put on it). rnd: a seeded source, so a training is the same every time.
export function cma(n, x0, sigma, lambda, rnd) {
  const mu = lambda >> 1, w = Array.from({ length: mu }, (_, i) => Math.log(mu + .5) - Math.log(i + 1)), ws = w.reduce((a, b) => a + b, 0); for (let i = 0; i < mu; i++) w[i] /= ws;
  const mueff = 1 / w.reduce((a, b) => a + b * b, 0), cs = (mueff + 2) / (n + mueff + 5), ds = 1 + 2 * Math.max(0, Math.sqrt((mueff - 1) / (n + 1)) - 1) + cs, cc = (4 + mueff / n) / (n + 4 + 2 * mueff / n);
  const c1 = 2 / ((n + 1.3) ** 2 + mueff), cmu = Math.min(1 - c1, 2 * (mueff - 2 + 1 / mueff) / ((n + 2) ** 2 + mueff)), k = (n + 2) / 3, c1s = Math.min(1, c1 * k), cmus = Math.min(1 - c1s, cmu * k);   // (the diagonal learns (n + 2) / 3 times faster)
  const chiN = Math.sqrt(n) * (1 - 1 / (4 * n) + 1 / (21 * n * n)), gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const S = { mean: x0.slice(), sigma, C: new Array(n).fill(1), ps: new Array(n).fill(0), pc: new Array(n).fill(0), gen: 0, lambda };
  S.ask = () => Array.from({ length: lambda }, () => S.mean.map((m, i) => Math.min(1, Math.max(0, m + S.sigma * Math.sqrt(S.C[i]) * gauss()))));
  S.tell = (X, F) => {
    const ord = X.map((_, i) => i).sort((a, b) => F[a] - F[b]), old = S.mean.slice(), m = new Array(n).fill(0);
    for (let j = 0; j < mu; j++) for (let i = 0; i < n; i++) m[i] += w[j] * X[ord[j]][i];
    let pn = 0; for (let i = 0; i < n; i++) { const y = (m[i] - old[i]) / S.sigma; S.ps[i] = (1 - cs) * S.ps[i] + Math.sqrt(cs * (2 - cs) * mueff) * y / Math.sqrt(S.C[i]); pn += S.ps[i] * S.ps[i]; }
    pn = Math.sqrt(pn); const hs = pn / Math.sqrt(1 - (1 - cs) ** (2 * (S.gen + 1))) / chiN < 1.4 + 2 / (n + 1) ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const y = (m[i] - old[i]) / S.sigma; S.pc[i] = (1 - cc) * S.pc[i] + hs * Math.sqrt(cc * (2 - cc) * mueff) * y;
      let r = 0; for (let j = 0; j < mu; j++) { const z = (X[ord[j]][i] - old[i]) / S.sigma; r += w[j] * z * z; }
      S.C[i] = Math.max(1e-6, (1 - c1s - cmus) * S.C[i] + c1s * (S.pc[i] * S.pc[i] + (1 - hs) * cc * (2 - cc) * S.C[i]) + cmus * r);
    }
    S.sigma = Math.min(.5, S.sigma * Math.exp(cs / ds * (pn / chiN - 1))); S.mean = m; S.gen++; return ord;
  };
  return S;
}
// genes ↔ a point of [0, 1]^n (the order of GENES)
export const KEYS = Object.entries(GENES).flatMap(([t, o]) => Object.keys(o).map(k => [t, k]));
export const toX = g => KEYS.map(([t, k]) => { const [lo, hi] = GENES[t][k]; return Math.min(1, Math.max(0, (g[t][k] - lo) / (hi - lo))); });
export const toG = x => { const g = { pace: {}, ctl: {} }; KEYS.forEach(([t, k], i) => { const [lo, hi] = GENES[t][k]; g[t][k] = +(lo + (hi - lo) * x[i]).toPrecision(3); }); return g; };
