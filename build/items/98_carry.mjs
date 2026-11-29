import { item } from '../dsl.mjs';

// Things people carry (cat: 'town', not in the catalog: the engine puts them into the hands of the townsfolk, see src/game/77_folk.js).
// Same conventions as the people: stands on y = 0, centred on x and z.

// a shopping bag with two handles; the engine paints it in the colour of the shop
item('bag', { name: 'Сумка с покупками', cat: 'town', emoji: '🛍️', size: [3, 7, 5], slots: [['Сумка', '#d8443c', 'fabric'], ['Ручки', '#f4f1ea', 'fabric']] }, m => {
  m.box(0, 0, 0, 3, 4, 5, 0); m.box(1, 4, 1, 1, 2, 1, 1); m.box(1, 4, 3, 1, 2, 1, 1); m.box(1, 6, 1, 1, 1, 3, 1);
});
