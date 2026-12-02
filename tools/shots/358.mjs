// v358: the Dubai villa (GENV gh 9, 40_house.js gulf, 41_villa.js): seen on the start screen as a whole, then storey by storey, and the majlis inside
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const base = { type: 'gulf', floors: 2, beds: 4, baths: 3, area: 4, extras: ['furnish', 'garage'], lot: 5, water: ['pool'], outs: [], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', site: [], biome: 'desert', town: 0, nb: 'none', life: [] };
const house = (P, seed) => [`(()=>{ Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); G.UIStart.build(); return 1 })()`, 'wait:30000'];
const cut = (c, yaw, pitch, zoom) => [`(()=>{ const d=G.UIStart.demo; d.cut=${c}; d.auto=false; d.yaw=${yaw}; d.pitch=${pitch}; d.zoom=${zoom}; G.UIStart.cutUI(); return 1 })()`, 'wait:12000'];
const villa = (id, what, P, seed) => ({ id, w: 1280, h: 800, dpr: 1, start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); 1`, 'wait:20000', HIDE], shots: [
  { name: `${id}-whole`, title: `A Dubai villa: ${what}`, steps: [...house(P, seed), ...cut(0, 2.6, .6, .55)] },
  { name: `${id}-ground`, title: `A Dubai villa: ${what}, the ground floor with the majlis by the entrance and the maid's room behind the kitchen`, steps: cut(P.floors, 3.6, 1.1, .85) },
  ...(P.floors > 1 ? [{ name: `${id}-upper`, title: `A Dubai villa: ${what}, the floor above`, steps: cut(1, 3.6, 1.1, .85) }] : []),
] });
export default { scenes: [
  villa('gulf-court', 'two storeys round a court with a pool (seed 11)', base, 11),
  villa('gulf-one', 'one storey (seed 5)', { ...base, floors: 1, beds: 3, baths: 2, area: 3 }, 5),
] };
