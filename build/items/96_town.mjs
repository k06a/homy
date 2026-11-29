import { item } from '../dsl.mjs';
import { wheelPair } from './70_garden.mjs';

// Street life: cars that drive along the street (they can also be placed in the garden) and the neighbours (cat: 'town',
// not in the catalog: the engine walks them around the street, see src/game/74_town.js).
// Same conventions as the animals: the model faces +z (front at max z), stands on y = 0, centred on x.

// ---------- cars ----------
// a small round city car
item('car_mini', { name: 'Малолитражка', cat: 'garden', emoji: '🚙', size: [32, 30, 60], slots: [['Кузов', '#7bc4c4', 'metal'], ['Стёкла', '#9fc7dc', 'glass'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#e9ecef', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Салон', '#f4efe2', 'fabric', 0], ['Бампер', '#d9dde2', 'metal']] }, m => {
  // rounded body: a superellipse in plan view, lights and bumpers on its front and back faces
  const fz = x => 29.5 + 30 * Math.pow(Math.max(0, 1 - ((x + .5 - 16) / 16) ** 4), .25);
  m.fn(0, 4, 0, 32, 12, 60, (i, j, k) => {
    const x = i + .5 - 16, z = k + .5 - 30; if ((x / 16) ** 4 + (z / 30) ** 4 > 1) return null;
    const front = k + 1 >= fz(i) - .5, back = 59 - k + 1 >= fz(i) - .5, y = j + 4;
    if (y <= 5 && (front || back)) return [7, 4];
    if ((front || back) && y >= 9 && y <= 11 && (Math.abs(x) > 8 && Math.abs(x) < 13)) return [front ? 4 : 5, 4];
    return [0, j > 9 ? 5 : 4];
  });
  m.del(4, 6, 6, 24, 10, 48);   // hollow inside
  // cabin: a glass bubble with a roof and pillars
  for (let y = 16; y < 28; y++) {
    const t = (y - 16) / 12, hz = 19 * Math.sqrt(1 - t * t * .85), hx = 13.5 * Math.sqrt(1 - t * t * .5), cz = 27;
    for (let z = Math.ceil(cz - hz); z <= Math.floor(cz + hz); z++) for (let x = Math.ceil(16 - hx); x < Math.floor(16 + hx); x++) {
      const edge = x - (16 - hx) < 1.5 || (16 + hx) - x < 2.5 || z - (cz - hz) < 1.5 || (cz + hz) - z < 1.5;
      if (y >= 25) m.set(x, y, z, 0, 5);
      else if (edge) m.set(x, y, z, Math.abs(z - cz) < 1 || Math.abs(z - cz) > hz - 1 && (x < 4 || x > 27) ? 0 : 1);
    }
  }
  m.box(6, 15, 30, 20, 4, 6, 6); m.box(6, 15, 18, 20, 4, 6, 6); m.box(6, 19, 18, 20, 5, 2, 6, 5);   // seats
  for (const z of [12, 47]) for (const x0 of [0, 27]) m.del(x0, 4, z - 7, 5, 9, 14);
  for (const z of [12, 47]) wheelPair(m, z, 6, 5.9, [[0, 0], [28, 31]], 4, 2, 3);
});
// a boxy family van, two-tone
item('car_van', { name: 'Минивэн', cat: 'garden', emoji: '🚐', size: [38, 42, 80], slots: [['Кузов', '#f2c14e', 'metal'], ['Стёкла', '#9fc7dc', 'glass'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Салон', '#34343c', 'fabric', 0], ['Бампер', '#2a2a30', 'plain'], ['Верх', '#f6f3ec', 'metal']] }, m => {
  m.box(1, 4, 1, 36, 20, 78, 0); m.del(5, 7, 5, 28, 17, 70);
  // upper part: window band, pillars and a white roof; the windscreen leans forward over a short bonnet
  for (let y = 24; y < 40; y++) {
    const zf = 66 + Math.max(0, Math.round((y - 24) * -.55)) - Math.round((y - 24) * .25), roof = y >= 37;
    for (let z = 1; z <= zf; z++) for (let x = 1; x < 37; x++) {
      const side = x === 1 || x === 36, end = z === 1 || z === zf;
      if (roof) { if (y === 39 && (x === 1 || x === 36 || z === 1 || z === zf)) continue; m.set(x, y, z, 8); }
      else if (side || end) m.set(x, y, z, y < 26 || y > 34 || [1, 2, 22, 23, 44, 45].includes(z) || z >= zf - 1 && !end || x < 3 && end || x > 34 && end ? 8 : 1);
    }
  }
  m.box(1, 18, 66, 36, 6, 13, 0); m.del(1, 23, 74, 36, 1, 5);   // bonnet
  for (const x of [1, 36]) for (const z of [1, 78]) m.del(x, 4, z, 1, 36, 1);
  m.box(2, 4, 0, 34, 4, 1, 7); m.box(2, 4, 79, 34, 4, 1, 7);
  m.box(3, 12, 79, 7, 3, 1, 4); m.box(28, 12, 79, 7, 3, 1, 4); m.box(12, 10, 79, 14, 4, 1, 7, 3);
  m.box(2, 12, 0, 5, 6, 1, 5); m.box(31, 12, 0, 5, 6, 1, 5);
  m.box(6, 7, 50, 26, 8, 8, 6); m.box(6, 7, 30, 26, 8, 8, 6); m.box(6, 15, 30, 26, 10, 2, 6, 5); m.box(6, 15, 50, 26, 10, 2, 6, 5);
  for (const x of [1, 36]) { m.box(x, 14, 4, 1, 1, 60, 8, 5); m.box(x, 8, 30, 1, 1, 3, 3); }   // trim line and door handles
  for (const z of [14, 64]) for (const x0 of [1, 32]) m.del(x0, 4, z - 8, 5, 11, 16);
  for (const z of [14, 64]) wheelPair(m, z, 7, 6.9, [[0, 0], [33, 37]], 5, 2, 3);
});

// ---------- neighbours ----------
// Chibi townsfolk: big head, small body. Legs and arms swing while walking (walk: 1), in opposite phases.
// size [w, h, d]; s — scale of the body parts (1 for adults, smaller for kids); hair(m) draws the hairstyle; extra(m) — clothes details
const ppl = (id, name, size, slots, o) => item(id, { name, cat: 'town', emoji: '🧑', size, slots }, m => {
  const W = size[0], cx = W / 2, leg = o.leg, body = o.body, head = o.head, hw = o.hw, hd = o.hd, bz = Math.floor((size[2] - 5) / 2), hz = 0, period = .55;
  // legs (pants + shoes)
  for (const [x, ph] of [[cx - 3, 0], [cx + 1, Math.PI]]) m.part({ t: 'swing', axis: 'x', p: [x + 1, leg, bz + 2.5], amp: .55, period, walk: 1, ph }, () => {
    m.box(x, 2, bz + 1, 2, leg - 2, 3, 3); m.box(x, 0, bz + 1, 2, 2, 4, 4); if (o.skirt) m.box(x, 2, bz + 1, 2, 2, 3, 0);
  });
  // body (top), skirt or belt
  m.box(cx - 4, leg, bz, 8, body, 5, 2); m.box(cx - 2, leg + body - 1, bz + 4, 4, 1, 1, 0);
  if (o.skirt) { m.box(cx - 5, leg - 3, bz - 1, 10, 4, 7, 3); m.box(cx - 4, leg + 1, bz, 8, 1, 5, 3); }
  else m.box(cx - 4, leg, bz, 8, 1, 5, 3, 2);
  // arms (sleeves + hands)
  for (const [x, ph] of [[cx - 6, Math.PI], [cx + 4, 0]]) m.part({ t: 'swing', axis: 'x', p: [x + 1, leg + body - 1, bz + 2.5], amp: .5, period, walk: 1, ph }, () => {
    m.box(x, leg + 2, bz + 1, 2, body - 2, 3, 2); m.box(x, leg, bz + 1, 2, 2, 3, 0);
  });
  // head: skin, eyes, rosy cheeks and a smile on the front face
  const y0 = leg + body, x0 = Math.round(cx - hw / 2), zf = hz + hd - 1;
  m.box(x0, y0, hz, hw, head, hd, 0);
  m.del(x0, y0, hz, 1, 1, hd); m.del(x0 + hw - 1, y0, hz, 1, 1, hd);
  const ey = y0 + Math.round(head * .42);
  for (const ex of [Math.round(cx - hw * .27) - 1, Math.round(cx + hw * .27)]) { m.box(ex, ey, zf, 1, 2, 1, 5); m.set(ex, ey + 1, zf, 5, 7); }
  m.set(x0 + 1, ey - 1, zf, 0, 2); m.set(x0 + hw - 2, ey - 1, zf, 0, 2);
  m.box(Math.round(cx) - 1, ey - 2, zf, 2, 1, 1, 5, 2);
  o.hair(m, { x0, y0, hw, head, hd, hz, zf, cx });
  if (o.extra) o.extra(m, { x0, y0, hw, head, hd, hz, zf, cx, leg, body, bz });
});
const SKIN = ['Кожа', '#f2c9a0', 'plain'], HAIR = ['Волосы', '#5a3a22', 'fabric'], TOP = ['Кофта', '#e8604c', 'fabric'], LEGS = ['Брюки', '#3a5fa8', 'fabric'], SHOES = ['Обувь', '#3a2a22', 'leather'], EYES = ['Глаза', '#1b1b1f', 'plain'];
// short hair
ppl('npc_short', 'Сосед', [14, 33, 10], [SKIN, HAIR, TOP, LEGS, SHOES, EYES], {
  leg: 8, body: 9, head: 12, hw: 12, hd: 10,
  hair: (m, h) => { m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 + 4, h.hz, h.hw, h.head - 6, 2, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 6, h.hz, 1, h.head - 8, h.hd - 3, 1); m.box(h.x0 + 1, h.y0 + h.head - 3, h.zf, h.hw - 5, 1, 1, 1); },
});
// long hair and a skirt
ppl('npc_long', 'Соседка', [14, 33, 10], [SKIN, HAIR, ['Платье', '#f77bba', 'fabric'], ['Юбка', '#68386c', 'fabric'], SHOES, EYES], {
  leg: 8, body: 9, head: 12, hw: 12, hd: 10, skirt: 1,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 - 3, h.hz, h.hw, h.head + 1, 3, 1);
    for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 - 2, h.hz, 1, h.head - 2, h.hd - 2, 1);
    m.box(h.x0 + 1, h.y0 + h.head - 3, h.zf, h.hw - 2, 1, 1, 1); m.set(h.x0 + h.hw - 3, h.y0 + h.head - 1, h.zf - 1, 2, 6); m.set(h.x0 + h.hw - 2, h.y0 + h.head - 1, h.zf - 1, 2, 6);   // a bow
  },
});
// a kid in a cap
ppl('npc_kid', 'Ребёнок', [12, 25, 11], [SKIN, HAIR, ['Футболка', '#feae34', 'fabric'], ['Шорты', '#3e8948', 'fabric'], ['Кеды', '#f4f4f0', 'fabric'], EYES, ['Кепка', '#d8443c', 'fabric']], {
  leg: 5, body: 7, head: 11, hw: 10, hd: 9,
  hair: (m, h) => { m.box(h.x0, h.y0 + 5, h.hz, h.hw, h.head - 7, 2, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 6, h.hz, 1, 3, h.hd - 4, 1); m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 6); },
  extra: (m, h) => m.box(h.x0 + 1, h.y0 + h.head - 2, h.hz + h.hd, h.hw - 2, 1, 2, 6, 3),   // the peak of the cap
});
// a grandpa with a hat and a white beard
ppl('npc_old', 'Дедушка', [14, 34, 11], [SKIN, ['Седина', '#e6e2d6', 'fabric'], ['Пиджак', '#6e5a48', 'fabric'], ['Брюки', '#4a4e58', 'fabric'], SHOES, EYES, ['Шляпа', '#3a3a40', 'fabric']], {
  leg: 8, body: 9, head: 12, hw: 12, hd: 10,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + 4, h.hz, h.hw, 4, 2, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 4, h.hz, 1, 4, h.hd - 3, 1);
    m.box(h.x0 + 2, h.y0, h.zf, h.hw - 4, 3, 1, 1); m.box(h.cx - 1, h.y0 + 3, h.zf, 2, 1, 1, 1);   // beard and moustache
    m.box(h.x0 - 1, h.y0 + h.head - 2, h.hz, h.hw + 2, 1, h.hd + 1, 6); m.box(h.x0 + 1, h.y0 + h.head - 1, h.hz + 1, h.hw - 2, 3, h.hd - 2, 6); m.box(h.x0 + 1, h.y0 + h.head - 1, h.hz + 1, h.hw - 2, 1, h.hd - 2, 6, 2);
  },
});
// a girl with pigtails, bows and a dress
ppl('npc_girl', 'Девочка', [16, 25, 11], [SKIN, HAIR, ['Платье', '#f77bba', 'fabric'], ['Юбка', '#e8604c', 'fabric'], ['Туфли', '#f4f4f0', 'fabric'], EYES, ['Бантики', '#feae34', 'fabric']], {
  leg: 5, body: 7, head: 11, hw: 10, hd: 9, skirt: 1,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 + 3, h.hz, h.hw, h.head - 5, 2, 1); m.box(h.x0 + 1, h.y0 + h.head - 3, h.zf, h.hw - 2, 1, 1, 1);
    for (const x of [h.x0 - 2, h.x0 + h.hw]) { m.box(x, h.y0 + 2, h.hz + 3, 2, 5, 2, 1); m.box(x, h.y0 + 7, h.hz + 3, 2, 2, 2, 6); }
  },
});
// a teenager with a side fringe and headphones
ppl('npc_teen', 'Подросток', [14, 30, 10], [SKIN, HAIR, ['Худи', '#3a5fa8', 'fabric'], ['Джинсы', '#2a2a30', 'fabric'], ['Кеды', '#f4f4f0', 'fabric'], EYES, ['Наушники', '#e43b44', 'plain']], {
  leg: 7, body: 9, head: 11, hw: 11, hd: 10,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 + 4, h.hz, h.hw, h.head - 6, 2, 1); m.box(h.x0, h.y0 + h.head - 4, h.zf, h.hw - 4, 2, 1, 1); m.box(h.x0, h.y0 + 5, h.hz, 1, h.head - 7, h.hd - 2, 1);
    for (const x of [h.x0 - 1, h.x0 + h.hw]) m.box(x, h.y0 + 3, h.hz + 4, 1, 5, 3, 6); m.box(h.x0, h.y0 + h.head, h.hz + 4, h.hw, 1, 2, 6);
  },
});
// a grandma: a grey bun, glasses and a shawl
ppl('npc_gran', 'Бабушка', [14, 34, 11], [SKIN, ['Седина', '#e6e2d6', 'fabric'], ['Кофта', '#8a5a7a', 'fabric'], ['Юбка', '#4a4e58', 'fabric'], SHOES, EYES, ['Шаль и очки', '#c9785a', 'fabric']], {
  leg: 8, body: 9, head: 12, hw: 12, hd: 10, skirt: 1,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 + 3, h.hz, h.hw, h.head - 5, 2, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 5, h.hz, 1, h.head - 7, h.hd - 3, 1);
    m.box(h.cx - 2, h.y0 + h.head, h.hz + 1, 4, 3, 4, 1); m.box(h.x0 + 1, h.y0 + 7, h.zf, h.hw - 2, 1, 1, 6, 2);
  },
  extra: (m, h) => m.box(h.cx - 5, h.leg + h.body - 3, h.bz - 1, 10, 2, 7, 6),
});
// a man with a beard and a baseball cap
ppl('npc_beard', 'Сосед в кепке', [14, 33, 12], [SKIN, HAIR, ['Рубашка', '#3e8948', 'fabric'], LEGS, SHOES, EYES, ['Кепка', '#3a5fa8', 'fabric']], {
  leg: 8, body: 9, head: 12, hw: 12, hd: 10,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + 4, h.hz, h.hw, h.head - 6, 2, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 1, h.hz + 2, 1, h.head - 3, h.hd - 3, 1);
    m.box(h.x0 + 1, h.y0, h.zf, h.hw - 2, 3, 1, 1); m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 6);
  },
  extra: (m, h) => m.box(h.x0 + 1, h.y0 + h.head - 2, h.hz + h.hd, h.hw - 2, 1, 2, 6, 3),
});
// a woman with a bob haircut, trousers and a beret
ppl('npc_beret', 'Соседка в берете', [14, 34, 10], [SKIN, HAIR, ['Пальто', '#c9785a', 'fabric'], ['Брюки', '#2a2a30', 'fabric'], SHOES, EYES, ['Берет', '#b8443c', 'fabric']], {
  leg: 8, body: 9, head: 12, hw: 12, hd: 10,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 + 1, h.hz, h.hw, h.head - 3, 3, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 1, h.hz, 1, h.head - 3, h.hd - 2, 1);
    m.box(h.x0 + 1, h.y0 + h.head - 3, h.zf, h.hw - 2, 1, 1, 1); m.box(h.x0 + 1, h.y0 + h.head, h.hz + 1, h.hw - 2, 1, h.hd - 2, 6); m.set(h.cx, h.y0 + h.head + 1, h.hz + 5, 6);
  },
});
