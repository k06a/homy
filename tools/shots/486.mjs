// build 486: the 🌈 HDR switch shows what the screen shows. A browser that refuses the HDR canvas (made here by an adapter request that
// answers with nothing; headless: Hdr.dry): the switch of the open menu goes off by itself and the toast has the browser's own words.
// HDR is never switched off for speed (20_hdr.js, tools/glow.test.mjs PART=slow)
import S372 from './372.mjs';
const on = `(()=>{ const H = G.Hdr, W = G.Walk; H.dry = true; H.scr = () => true; H.can = () => true; H.want = 0; H.user = 0; navigator.gpu.requestAdapter = async () => null; W.mtab = 'd'; W.helpOn = false; W.menu(1); document.querySelector('#menu [data-act=m-hdr]').click(); return 1 })()`;
// (a frame takes seconds in software, longer than the toast stays: it is held on the screen for the picture)
const stay = `(()=>{ const t = document.querySelector('#toast'); new MutationObserver(() => t.classList.remove('hidden')).observe(t, { attributes: true }); t.classList.remove('hidden'); return 1 })()`;
const hdr = { id: 'hdr-honest', w: 1180, h: 820, start: S372.start, shots: [
  { name: 'hdr-off-says-why', title: 'The browser refused HDR: the 🌈 switch went off by itself and the toast says why in the browser\'s own words', steps: ['car("car", -60, -13.5, Math.PI / 2, 901)', 'night(23)', 'go(40, -.6)', 'cam(Math.PI / 2 + .35, -.15, .35)', 'wait:12000', on, 'until:G.Hdr.state === "fail"', stay, 'wait:300'] },
] };
export default { scenes: [hdr] };
