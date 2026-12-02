// v429: the builders' work is worked out on every device and costs the network nothing. A blast at a neighbour's house, the crew at work
// (the same blocks on every screen), and the traffic of that repair by kind of message before and after (tools/netfix.test.mjs).
// The builders mend only what was built (Fix.mends): a blast on a road's verge, the road comes back and the field's crater stays (tools/fixnat.test.mjs)
import { game, TOWN } from './lib.mjs';
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.till = (f, max) => { let i = 0; for (; i < (max || 300) * 10 && !f(); i++) run(.1); return i / 10; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.A0 = () => { const a = [...G.Lock.A.values()].find(a => a.k === 'fix' && a.s); return a ? a.s : { ph: 0, w: 0 }; };
window.verge = () => { const F = G.Fix, T = G.Walk.w.T; let zb = -20; while (zb > -200 && F.paved(T, -150, zb - 1)) zb--; window.ZB = zb; window.GY = Math.ceil(T.at(-150, zb)); return zb; };
window.vlook = () => look(-150, GY + 26, ZB - 34, 0, -.62); 1`.replace(/\n/g, ' ');
const NEAR = 'look(-60, 82, -4, 0, -.42)';
// bytes a second of every kind of message during one repair (from the moment the truck sets out), measured by tools/netfix.test.mjs on the owner's device
const BEFORE = { b: 712, fa: 1153, lf: 364, tr: 178, c: 97, pose: 80, Lr: 31 }, AFTER = { b: 0, fa: 1103, lf: 382, tr: 215, c: 104, pose: 85, Lr: 34 };
const CHART = `(() => { const B = ${JSON.stringify(BEFORE)}, A = ${JSON.stringify(AFTER)}, keys = [...new Set([...Object.keys(B), ...Object.keys(A)])].sort((x, y) => (B[y] || 0) - (B[x] || 0)), max = Math.max(...Object.values(B), ...Object.values(A));
  const name = { b: 'block edits', fa: 'animals', lf: 'townsfolk', tr: 'traffic', pose: 'players', c: 'clock', Le: 'agents (Lock)', Lr: 'clock echo', Lh: 'agent check', Lq: 'clock ask' };
  const row = k => '<tr><td style="text-align:right;padding:2px 10px;white-space:nowrap">' + (name[k] || k) + ' <span style="opacity:.6">' + k + '</span></td><td style="width:460px"><div style="height:13px;background:#ff8a3d;width:' + ((B[k] || 0) / max * 100) + '%"></div><div style="height:13px;margin-top:2px;background:#4ad07a;width:' + ((A[k] || 0) / max * 100) + '%"></div></td><td style="padding:2px 10px;white-space:nowrap">' + (B[k] || 0) + ' → <b>' + (A[k] || 0) + '</b> B/s</td></tr>';
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#14161c;color:#eef;font:15px system-ui,sans-serif;padding:28px 34px';
  d.innerHTML = '<div style="font-size:21px;font-weight:600;margin-bottom:4px">Traffic of the owner of the world while the builders mend a blasted house</div><div style="opacity:.75;margin-bottom:16px">bytes a second by kind of message, from the moment the truck sets out to its leaving, about 90 s of the world: <span style="color:#ff8a3d">■ before (build 426)</span> &nbsp; <span style="color:#4ad07a">■ now</span></div><table style="border-collapse:collapse">' + keys.map(row).join('') + '</table>';
  document.body.appendChild(d); return 1; })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; G.Walk.dayT = 420; G.FIX.wait = 3; return 1 })()', NEAR, 'wait:4000'],
  shots: [
    { name: 'builders-local', title: 'The blasted wall during the repair: the bricks fly back into their places; in a shared world every device does this work itself, by the same rules and clock, and not one block of it travels', steps: [
      '(()=>{ G.Boom.blast({ x: -60, y: 65, z: 29, n: 3, own: true }); run(3); G.Crash.settle(); return G.Fix.sites.length })()', 'till(() => A0().ph === 2 && A0().w > 300)', NEAR, 'wait:5000'] },
    { name: 'verge-blast', note: 4, title: 'A blast on the verge of the road: half of the crater is the road and its bed, half is the field beside it', steps: [
      'till(() => !G.Fix.sites.length && ![...G.Lock.A.values()].some(a => a.k === "fix" && !a.gone))', 'verge()', 'vlook()', 'wait:3000', '(()=>{ G.Boom.blast({ x: -149.5, y: GY + 1, z: ZB + .5, n: 3, own: true }); run(2); G.Crash.settle(); return G.Fix.sites.length })()', 'vlook()', 'wait:5000'] },
    { name: 'verge-mended', note: 4, title: 'The builders put back the road and the ground under it; the crater in the field stays as it was left: nature is not theirs to mend', steps: [
      'till(() => A0().ph === 2)', 'till(() => A0().ph !== 2)', 'run(3)', 'vlook()', 'wait:6000'] },
    { name: 'repair-traffic', title: 'The traffic of a repair by kind of message: the block edits of the builders are gone, only the crash itself and a few dozen bytes of the builders’ events travel', steps: [CHART, 'wait:1500'] },
  ],
};
