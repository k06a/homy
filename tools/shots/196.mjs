// Bold villas (GENV.gh 1, src/game/41_villa.js): a box turned across the ground floor and flying over the pool, a double-height living room,
// white frames, fins, roof decks, a pool running through the house, a sunken sitting court
import { game, view } from './lib.mjs';
const base = { type: 'villa', floors: 2, beds: 3, baths: 2, area: 4, lot: 5, water: ['pool'], yard: ['terrace', 'flowers'], outs: [], trees: 1, fence: 2, site: ['forest'], biome: 'meadow', town: 0, roof: 'any', style: 'any', extras: ['furnish'], life: [] };
// m — the lot, v — the villa, X/Z/Y — plan cells to the world (Y counts from the ground floor), to(x, z, y, tx, tz, pitch) — stand there and look at a point
const H = 'const m=G.Walk.w.meta,pl=G.Walk.w.lot.meta.plan,v=pl.vil,b=v.b,X=x=>m.ox+x,Z=z=>m.oz+z,Y=y=>m.ly+10+y,to=(x,z,y,tx,tz,p)=>[X(x),Z(z),Y(y),Math.atan2(tx-x,tz-z),p];';
const cam = body => `G=>{${H}${body}}`;
const garden = (h = 46, d = 46, side = .9) => cam(`const x=pl.W/2+pl.W*${side}/2; return to(x, pl.D+${d}, ${h}, pl.W/2, pl.D/2, -.62)`);
const street = (side = -.45) => cam(`return to(pl.W/2+pl.W*${side}, -34, 26, pl.W/2, pl.D/2, -.42)`);
const scene = (id, P, seed, shots) => ({ id, start: game(Object.assign({}, base, P), seed), shots });
const far = "s.x0-bx.x0<bx.x1-s.x0-12?bx.x1-9:bx.x0+9";   // the side of the top box away from the stairs
export default {
  scenes: [
    scene('cross', {}, 45, [
      { name: 'villa-cross-garden', title: 'The upper storey is a box turned across the ground floor: it flies out over the terrace and the pool', steps: view(garden(), 1, 40000) },
      { name: 'villa-cross-under', title: 'Under the flying box: the pool runs beneath it, a white frame with a balcony shades the glass of the bedrooms', steps: view(cam('const p=v.pool,bx=v.bars[1][0],c=(bx.x0+bx.x1)/2; return to(Math.abs(p.x1-c)>Math.abs(p.x0-c)?p.x1+16:p.x0-16, p.z1+14, 3, c, bx.z1-12, .14)'), 1, 40000) },
      { name: 'villa-cross-street', title: 'From the street: fins screen the upper box, the door stands under it', steps: view(cam('const bx=v.bars[1][0],c=(bx.x0+bx.x1)/2; return to(c+(c<pl.W/2?-34:34), -40, 22, c, 12, -.36)'), 1, 30000) },
      { name: 'villa-sunken-court', title: 'A sunken sitting court with a fire: its wall to the pool is glass, the water stands flush with its top', steps: view(cam('const s=b.sunk; return to(s.x1-4, s.z1-1, -5, s.x0+5, s.z0, -.06)'), 1, 30000) },
      { name: 'villa-roof-deck', title: 'The stairs go on to a roof deck: a glass headhouse, a glass rail, a pergola', steps: view(cam(`const s=pl.stairs,bx=v.bars[1][0],x=${far}; return to(x, 5, 31, (bx.x0+bx.x1)/2, bx.z1, -.12)`), 1, 30000) },
    ]),
    scene('double', {}, 11, [
      { name: 'villa-double-height-garden', title: 'A living room two storeys high behind one sheet of glass; the upper bar stops at its wall', steps: view(garden(40, 40, -.9), 1, 40000) },
      { name: 'villa-double-height-inside', title: 'Inside the double-height living room', steps: view(cam('const d=b.dh,c=(d.x0+d.x1)/2; return to(c, d.z0+4, 1, c, d.z1, .32)'), 1, 30000) },
    ]),
    scene('through', { floors: 1 }, 15, [
      { name: 'villa-pool-through', title: 'The pool runs through the house: under the glazed link between the night bar and the day bar', steps: view(cam('const p=v.pool,z=(p.z0+p.z1)/2; return to(-26, z-10, 22, pl.W/2, z, -.42)'), 1, 40000) },
      { name: 'villa-pool-glass-floor', title: 'The link is a bridge with a glass floor over the water', steps: view(cam('const r=pl.floors[0].rooms.find(r=>r.type==="corr"&&r.x1-r.x0===10&&r.z1-r.z0>14); return to(r.x0+5, r.z0+2, 1, r.x0+5, r.z1, -.55)'), 1, 30000) },
    ]),
    scene('three', { floors: 3, beds: 4, area: 5 }, 43, [
      { name: 'villa-three-storeys-garden', title: 'Three storeys: a framed top box with a balcony, a double-height living room, a roof deck', steps: view(garden(56, 46, .9), 1, 40000) },
      { name: 'villa-three-storeys-street', title: 'The same villa from the street: fins in front of the upper storeys', steps: view(street(), 1, 30000) },
    ]),
  ],
};
