// v355: house plans graded by the critic of 42_plan.js (GENV gh 8). The same options and seed built by the generator of build 354
// (gh 7) and by the new one (gh 8), seen on the start screen cut storey by storey: the ground floor and the floor above
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const base = { floors: 2, beds: 3, baths: 1, area: 3, extras: ['furnish'], lot: 4, water: [], outs: [], yard: ['flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', site: [], biome: 'meadow', town: 0, nb: 'none', life: [] };
// the house of options P and seed by the generator gh; cut — the storey shown from above (0 the whole house, then the top storey first)
const house = (P, seed, gh) => [`(()=>{ Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); Object.assign(G.P, { gh: ${gh}, gl: 6, gw: ${gh === 8 ? 34 : 33} }); G.UIStart.build(); return 1 })()`, 'wait:30000'];
const cut = c => [`(()=>{ const d=G.UIStart.demo; d.cut=${c}; d.auto=false; d.yaw=3.6; d.pitch=1.1; d.zoom=.85; G.UIStart.cutUI(); return 1 })()`, 'wait:12000'];
const pair = (id, what, P, seed) => [7, 8].map(gh => {
  const k = gh === 7 ? 'before' : 'after', K = gh === 7 ? 'Before' : 'After';
  return { id: `${id}-${k}`, w: 1280, h: 800, dpr: 1, start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); 1`, 'wait:20000', HIDE], shots: [
    { name: `${id}-ground-${k}`, title: `${K}: ${what}, the ground floor`, steps: [...house(P, seed, gh), ...cut(2)] },
    { name: `${id}-upper-${k}`, title: `${K}: ${what}, the floor above`, steps: cut(1) },
  ] };
});
export default { scenes: [
  ...pair('cottage', 'a cottage of 3 bedrooms (seed 18)', { ...base, type: 'cottage', roof: 'gable', style: 'brick' }, 18),
  ...pair('riad', 'a riad of 4 bedrooms in the desert (seed 6)', { ...base, type: 'riad', beds: 4, baths: 2, area: 4, biome: 'desert' }, 6),
] };
