// build 468: the HDR setting: ✨ Glow (how bright every light of its own is, 0 to ×2) and 🌈 HDR in ☰ → Screen and sound (19_glow.js,
// 20_hdr.js); one night street at Glow off, ×1 and ×2, and the menu with the two new controls
import S372 from './372.mjs';
const K = k => `(()=>{ G.Glow.setK(${k}); return 1 })()`;
const menu = "(() => { const W = G.Walk; W.mtab = 'd'; W.helpOn = false; W.menu(1); })(); 1", shut = "(() => { document.querySelector('#menu').classList.add('hidden'); })(); 1";
const street = { id: 'glow-set', w: 1180, h: 820, start: S372.start, shots: [
  { name: 'glow-set-menu', title: '☰ → Screen and sound: 🌈 HDR in the Picture row and the ✨ Glow slider under it', steps: ['car("car", -60, -13.5, Math.PI / 2, 901)', 'night(23)', 'go(40, -.6)', 'cam(Math.PI / 2 + .35, -.15, .35)', K(1), 'wait:12000', menu, 'wait:1500'] },
  { name: 'glow-set-0', title: 'Glow off: every lamp stops at white, no halo', steps: [shut, K(0), 'wait:3000'] },
  { name: 'glow-set-1', title: 'Glow ×1 (the default)', steps: [K(1), 'wait:3000'] },
  { name: 'glow-set-2', title: 'Glow ×2: twice the light over white, a wider halo', steps: [K(2), 'wait:3000', K(1)] },
] };
export default { scenes: [street] };
