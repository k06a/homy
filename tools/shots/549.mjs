// the side of a body that leads (Side, src/game/63_side.js): the tool in the hand of the body seen from outside, right- and left-handed;
// a skateboard pushed with the right foot (regular) and with the left one (goofy, what the left-hand mode starts with).
import S from './547.mjs';
// side(lh, st): the hand of the settings and the stance (null: it follows the hand). tool(mode, x, z, yaw): the player stands on the street
// with that tool, the body facing yaw. front(d, pitch, zoom): the third person view from the body's front, turned by d. hit(u): the tool u of the way through a swing
const LIB = `window.hand = (lh, st) => { const W = G.Walk; W.lh = lh; W.st = st == null ? null : st; W.hud.classList.toggle('lh', !!lh); W.setMode('look'); return 1; };
window.tool = (mode, x, z, yaw) => { frz(0); const W = G.Walk, p = W.p, D = G.Drive; G.Fp.on = false; if (W.ride) { const o = W.ride; o.own = null; D.exit(true); D.end(); } G.Town.cars.length = 0; if (p.fly) W.act('fly'); W.night = false;
  const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); Object.assign(p, { x, y: g == null ? Math.floor(W.w.meta.spawn.y) : g, z, vy: 0, yaw, pitch: -.1, ground: true }); W.setMode(mode); window.BY = yaw; for (let i = 0; i < 20; i++) W.update(1 / 60); return W.me.inst.arms; };
window.front = (d, pitch, zoom) => { const W = G.Walk; cam(BY + Math.PI + (d || 0), pitch, zoom); frz(0); W.update(1e-4); W.me.yaw = BY; W.me.gait = 0; frz(1); return 1; };
window.hit = u => { G.Fp.sw = u; G.Walk.me.inst.sw = Math.sin(Math.PI * u); return 1; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...S.start, LIB],
  shots: [
    { name: 'side-tool-right', title: 'Seen from outside, the body now holds the tool that is chosen, in the hand that leads: a right-hander with the pickaxe', steps: ['hand(0)', 'tool("del", -70, -13.5, Math.PI)', 'front(.5, -.25, .72)', 'wait:7000'] },
    { name: 'side-tool-left', title: 'The left-hand mode: the same pickaxe is in the left hand', steps: ['hand(1)', 'tool("del", -70, -13.5, Math.PI)', 'front(.5, -.25, .72)', 'wait:7000'] },
    { name: 'side-tool-left-swing', title: 'A tap swings the tool with that arm (a brush, left-handed, from the other side)', steps: ['hand(1)', 'tool("paint", -70, -13.5, Math.PI)', 'hit(.5)', 'front(-.6, -.25, .72)', 'wait:7000'] },
    { name: 'side-skate-regular', title: 'A right-hander rides regular: the left foot in front, the right foot pushes (every board used to be ridden goofy)', steps: ['hand(0)', 'board("skateboard", -70, -13.5, Math.PI / 2)', 'push(150)', 'till(1, .9)', 'side(0, -.12, .9)', 'wait:7000'] },
    { name: 'side-skate-goofy', title: 'The left-hand mode starts goofy: the right foot in front, the left foot pushes; the stance has its own switch in the menu', steps: ['hand(1)', 'board("skateboard", -70, -13.5, Math.PI / 2)', 'push(150)', 'till(1, .9)', 'side(0, -.12, .9)', 'wait:7000'] },
    { name: 'side-skate-regular-coast', title: 'Coasting regular: across the board, the chest to the right of the way', steps: ['hand(0)', 'board("skateboard", -70, -13.5, Math.PI / 2)', 'push(150)', 'till(0, 0, 0)', 'till(0, 0, 0)', 'side(0, -.12, .9)', 'wait:6000'] },
  ],
};
