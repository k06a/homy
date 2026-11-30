// Villas: plans grown from the seed out of bars around courts and pools (src/game/41_villa.js)
import { game, view } from './lib.mjs';
const base = { floors: 1, beds: 3, baths: 2, area: 4, lot: 5, water: ['pool'], yard: ['terrace', 'flowers'], outs: [], trees: 1, fence: 2, site: ['forest'], biome: 'meadow', town: 0, roof: 'any', style: 'any', extras: ['furnish'], life: [] };
// the camera looks at the house: from the garden corner, from the street, and from the hall into the house
const garden = (h = 46, d = 46, side = .9) => `G=>{const m=G.Walk.w.meta,b=m.box,cx=(b.x0+b.x1)/2,x=cx+(b.x1-b.x0)*${side}/2,z=b.z1+${d}; return [x, z, m.ly+10+${h}, Math.atan2(cx-x, (b.z0+b.z1)/2-z), -.62]}`;
const street = `G=>{const m=G.Walk.w.meta,b=m.box,cx=(b.x0+b.x1)/2,x=cx-(b.x1-b.x0)*.45; return [x, b.z0-34, m.ly+10+26, Math.atan2(cx-x, (b.z0+b.z1)/2-b.z0+34), -.42]}`;
const above = `G=>{const m=G.Walk.w.meta,b=m.box; return [(b.x0+b.x1)/2, (b.z0+b.z1)/2-12, m.ly+10+120, 0, -1.45]}`;
const inside = `G=>{const m=G.Walk.w.meta,r=m.rooms.find(r=>r[0]===0&&r[1]==='living'); return [m.ox+(r[2]+r[4])/2+3, m.oz+r[3]+(r[5]-r[3])*.3, m.ly+10+9, 0, -.1]}`;
const scene = (id, P, seed, shots) => ({ id, start: game(Object.assign({}, base, P), seed), shots });
export default {
  scenes: [
    scene('modern', { type: 'villa', floors: 2 }, 11, [
      { name: 'villa-modern-garden', title: 'A modern villa: an upper box over a glazed ground floor, roof terraces, the pool in the court', steps: view(garden(), 1, 40000) },
      { name: 'villa-modern-street', title: 'The street side is closed: a ribbon of light under the roof, a rough stone wall at the door', steps: view(street, 1, 30000) },
      { name: 'villa-modern-living', title: 'The living room: one open space with the dining room and the kitchen, glass from floor to ceiling', steps: view(inside, 1, 30000) },
    ]),
    scene('court', { type: 'villa', floors: 1, beds: 4, area: 5 }, 23, [
      { name: 'villa-court-above', title: 'One storey around a court: the plan from above', steps: view(above, 1, 40000) },
      { name: 'villa-court-garden', title: 'Every room looks into the court, the galleries run along the outer walls', steps: view(garden(40, 40, -.9), 1, 30000) },
    ]),
    scene('patio', { type: 'patio', floors: 1, beds: 4, area: 5, biome: 'savanna' }, 5, [
      { name: 'villa-patio', title: 'A patio villa: tiled hip roofs over every wing, an arcade around the court', steps: view(garden(44, 40), 1, 40000) },
      { name: 'villa-patio-above', title: 'The patio villa from above', steps: view(above, 1, 30000) },
    ]),
    scene('tropic', { type: 'pavilion', floors: 1, beds: 3, area: 4, biome: 'tropic', site: ['sea'] }, 8, [
      { name: 'villa-tropical', title: 'A tropical villa: steep thatched roofs, a living room open to the pool', steps: view(garden(40, 40), 1, 40000) },
      { name: 'villa-tropical-street', title: 'The tropical villa from the street', steps: view(street, 1, 30000) },
    ]),
  ],
};
