// the panoramic house in the yard: glass walls all around, seen from outside, from inside and at night
import { game, view } from './lib.mjs';
const P = { type: 'villa', floors: 1, beds: 2, baths: 1, area: 2, extras: ['furnish'], lot: 5, water: [], outs: ['glass'], yard: ['flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', site: [], biome: 'meadow', town: 0, life: [] };
// the camera stands (dx, dz) cells from the centre of the house with its feet dy cells above the floor and looks at the point `up` cells above the floor
// (the floor level is found from the roof slab: 15 cells below its top)
const cam = (dx, dz, dy, up) => `G=>{const w=G.Walk.w,o=w.lot.meta.outs.find(o=>o.k==='glass'),cx=(o.x0+o.x1)/2,cz=(o.z0+o.z1)/2; let y=Math.floor(w.meta.spawn.y)+40; while(y>0&&!w.solid(o.x0-2,y-1,o.z0-2)) y--; return [cx+(${dx}), cz+(${dz}), y-15+(${dy}), Math.atan2(-(${dx}),-(${dz})), Math.atan2(${up}-(${dy})-8, Math.hypot(${dx},${dz}))]}`;
export default {
  start: game(P, 5),
  shots: [
    { name: 'panoramic-front', title: 'Panoramic house: every wall is glass from the floor to the ceiling, the studio inside is seen from the garden', steps: view(cam(0, -34, 8, 12), 0, 12000) },
    { name: 'panoramic-corner', title: 'Thin dark posts, a flat roof with an overhang, a wooden deck around', steps: view(cam(24, -28, 14, 12), 0, 12000) },
    { name: 'panoramic-inside', title: 'Inside: the garden on every side', steps: view(cam(0, -7, 0, 8), 0, 12000) },
    { name: 'panoramic-inside-back', title: 'Inside, looking back at the door and the main house', steps: view(cam(5, 7, 0, 8), 0, 12000) },
    { name: 'panoramic-night', title: 'At night the house glows in the garden', steps: [...view(cam(22, -26, 10, 12), 0, 1000), '(()=>{G.Walk.night=true; return 1})()', 'wait:15000'] },
  ],
};
