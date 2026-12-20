// v680: houses laid out by a parti (GENV gh 14, src/game/43_parti.js): the centre hall with a room in each corner, the sala of a
// one-storey house with its night lobby, the side hall with the rooms in a row; each seen whole on the start screen, then storey by storey
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const base = { type: 'manor', floors: 2, beds: 4, baths: 2, area: 3, extras: ['furnish'], lot: 3, water: [], outs: [], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', site: [], biome: 'meadow', town: 0, nb: 'none', life: [] };
const house = (P, seed) => [`(()=>{ Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); G.UIStart.build(); return 1 })()`, 'wait:30000'];
const cut = (c, yaw, pitch, zoom) => [`(()=>{ const d=G.UIStart.demo; d.cut=${c}; d.auto=false; d.yaw=${yaw}; d.pitch=${pitch}; d.zoom=${zoom}; G.UIStart.cutUI(); return 1 })()`, 'wait:12000'];
const scene = (id, note, what, P, seed, up) => ({ id, w: 1280, h: 800, dpr: 1, start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); 1`, 'wait:20000', HIDE], shots: [
  { name: `${id}-whole`, note, title: `${what}: the house from the street`, steps: [...house(P, seed), ...cut(0, 3.75, .35, 1.1)] },
  { name: `${id}-ground`, note, title: `${what}: the ground floor`, steps: cut(P.floors, 3.6, 1.15, .85) },
  ...(P.floors > 1 ? [{ name: `${id}-upper`, note, title: `${what}: ${up}`, steps: cut(1, 3.6, 1.15, .85) }] : []),
] });
export default { scenes: [
  scene('hall', 1, 'A manor with a centre hall (seed 1)', base, 1, 'the bedrooms in the corners upstairs, a bathroom and a dressing room between them'),
  scene('sala', 2, 'A one-storey Mediterranean house with a sala (seed 1)', { ...base, type: 'medit', floors: 1, beds: 2, baths: 1 }, 1),
  scene('side', 3, 'A Dutch house with a side hall (seed 1)', { ...base, type: 'dutch' }, 1, 'the bedrooms in a row along the corridor upstairs'),
] };
