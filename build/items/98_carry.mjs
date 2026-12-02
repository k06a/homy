import { item } from '../dsl.mjs';

// Things people carry (cat: 'town', not in the catalog: the engine puts them into the hands of the townsfolk, see src/game/77_folk.js).
// Same conventions as the people: stands on y = 0, centred on x and z.

// a shopping bag with two handles; the engine paints it in the colour of the shop
item('bag', { name: 'Сумка с покупками', cat: 'town', emoji: '🛍️', size: [3, 7, 5], slots: [['Сумка', '#d8443c', 'fabric'], ['Ручки', '#f4f1ea', 'fabric']] }, m => {
  m.box(0, 0, 0, 3, 4, 5, 0); m.box(1, 4, 1, 1, 2, 1, 1); m.box(1, 4, 3, 1, 2, 1, 1); m.box(1, 6, 1, 1, 1, 3, 1);
});

// ---- toys and things of the residents' occupations (79_mind.js holds them in a hand, lays them on a lap or flies them on a string) ----
// a butterfly net: a pole with a hoop and a bag of netting
item('toy_net', { name: 'Сачок', cat: 'town', emoji: '🦋', size: [5, 20, 3], slots: [['Ручка', '#c9a46a', 'wood'], ['Ткань', '#f4f4f0', 'fabric'], ['Узор', '#e43b44', 'plain']] }, m => {
  m.box(2, 0, 1, 1, 14, 1, 0); m.box(0, 14, 1, 5, 1, 1, 2); m.box(0, 19, 1, 5, 1, 1, 2); m.box(0, 15, 1, 1, 4, 1, 2); m.box(4, 15, 1, 1, 4, 1, 2); m.box(1, 15, 2, 3, 4, 1, 1); m.box(1, 15, 0, 3, 4, 1, 1);
});
// a water pistol: a bright body, a tank on top, a grip
item('toy_squirt', { name: 'Водный пистолет', cat: 'town', emoji: '💦', size: [3, 6, 7], slots: [['Корпус', '#3fa7f5', 'plain'], ['Ручка', '#feae34', 'plain'], ['Шар', '#e43b44', 'plain']] }, m => {
  m.box(0, 2, 0, 3, 2, 6, 0); m.box(1, 2, 6, 1, 1, 1, 1); m.box(1, 0, 1, 1, 2, 2, 1); m.box(0, 4, 1, 3, 2, 3, 2);
});
// a kite: a diamond in two colours (the string is drawn by the engine)
item('toy_kite', { name: 'Воздушный змей', cat: 'town', emoji: '🪁', size: [9, 13, 1], slots: [['Ткань', '#e43b44', 'fabric'], ['Полоски', '#feae34', 'fabric'], ['Хвост', '#2f6fd6', 'fabric']] }, m => {
  for (let y = 0; y < 13; y++) { const h = y <= 8 ? Math.round(y / 2) : Math.round((12 - y) * 1.1); for (let x = 4 - h; x <= 4 + h; x++) m.set(x, y, 0, (x < 4) === (y < 8) ? 0 : 1); }
  m.box(4, 0, 0, 1, 13, 1, 2); m.box(0, 8, 0, 9, 1, 1, 2);
});
// a soap bubble wand
item('toy_wand', { name: 'Мыльные пузыри', cat: 'town', emoji: '🫧', size: [3, 9, 1], slots: [['Ручка', '#f77bba', 'plain'], ['Шар', '#7ad0ff', 'plain']] }, m => {
  m.box(1, 0, 0, 1, 6, 1, 0); m.box(0, 6, 0, 3, 1, 1, 1); m.box(0, 8, 0, 3, 1, 1, 1); m.box(0, 7, 0, 1, 1, 1, 1); m.box(2, 7, 0, 1, 1, 1, 1);
});
// a balloon on a string (held at the bottom end)
item('toy_balloon', { name: 'Воздушный шарик', cat: 'town', emoji: '🎈', size: [5, 21, 5], slots: [['Шар', '#e43b44', 'plain'], ['Ручка', '#f4f4f0', 'fabric']] }, m => {
  m.box(2, 0, 2, 1, 14, 1, 1); m.box(1, 14, 1, 3, 1, 3, 0); m.box(0, 15, 1, 5, 4, 3, 0); m.box(1, 15, 0, 3, 4, 5, 0); m.box(1, 19, 1, 3, 2, 3, 0);
});
// a football
item('toy_ball', { name: 'Мяч', cat: 'town', emoji: '⚽', size: [4, 4, 4], slots: [['Белые', '#f4f4f0', 'plain'], ['Чёрные', '#1b1b1f', 'plain']] }, m => {
  m.box(0, 1, 1, 4, 2, 2, 0); m.box(1, 0, 1, 2, 4, 2, 0); m.box(1, 1, 0, 2, 2, 4, 0); m.set(1, 2, 0, 1); m.set(2, 1, 3, 1); m.set(0, 1, 2, 1); m.set(3, 2, 1, 1); m.set(2, 3, 2, 1); m.set(1, 0, 1, 1);
});
// a camera
item('prop_camera', { name: 'Фотоаппарат', cat: 'town', emoji: '📷', size: [5, 3, 3], slots: [['Корпус', '#2a2a30', 'metal'], ['Экран', '#8ab4d8', 'plain']] }, m => {
  m.box(0, 0, 0, 5, 3, 2, 0); m.box(1, 0, 2, 2, 2, 1, 0); m.set(1, 1, 2, 1); m.set(4, 3 - 1, 1, 1);
});
// a sketchbook, open
item('prop_sketch', { name: 'Альбом для рисования', cat: 'town', emoji: '🎨', size: [6, 1, 4], slots: [['Страницы', '#f4f1ea', 'plain'], ['Узор', '#3a5fa8', 'plain']] }, m => {
  m.box(0, 0, 0, 6, 1, 4, 0); m.box(1, 0, 1, 1, 1, 2, 1); m.set(2, 0, 2, 1); m.set(4, 0, 1, 1);
});
// a guitar (stands on its bottom end; the engine leans it across the lap)
item('prop_guitar', { name: 'Гитара', cat: 'town', emoji: '🎸', size: [5, 16, 2], slots: [['Корпус', '#c8783a', 'wood'], ['Гриф', '#3a2a22', 'wood'], ['Узор', '#1b1b1f', 'plain']] }, m => {
  m.box(0, 0, 0, 5, 3, 2, 0); m.box(1, 3, 0, 3, 1, 2, 0); m.box(0, 4, 0, 5, 3, 2, 0); m.set(2, 4, 1, 2); m.box(2, 7, 0, 1, 7, 1, 1); m.box(1, 14, 0, 3, 2, 1, 1);
});
// a phone
item('prop_phone', { name: 'Телефон', cat: 'town', emoji: '📱', size: [2, 3, 1], slots: [['Корпус', '#1b1b1f', 'plain'], ['Экран', '#7ad0ff', 'glow']] }, m => {
  m.box(0, 0, 0, 2, 3, 1, 0); m.box(0, 1, 0, 2, 2, 1, 1);
});
// a newspaper, held open
item('prop_paper', { name: 'Газета', cat: 'town', emoji: '📰', size: [8, 5, 1], slots: [['Бумага', '#ece8dc', 'plain'], ['Узор', '#4a4e58', 'plain']] }, m => {
  m.box(0, 0, 0, 8, 5, 1, 0); m.box(1, 3, 0, 6, 1, 1, 1); m.box(1, 1, 0, 2, 1, 1, 1); m.box(5, 1, 0, 2, 1, 1, 1);
});
// a ball of yarn with the needles in it
item('prop_knit', { name: 'Вязание', cat: 'town', emoji: '🧶', size: [5, 4, 3], slots: [['Шар', '#e85a9a', 'fabric'], ['Ручки', '#c9c4bc', 'metal']] }, m => {
  m.box(0, 0, 0, 3, 3, 3, 0); m.box(1, 1, 1, 4, 1, 1, 1); m.box(1, 2, 1, 4, 1, 1, 1); m.set(1, 3, 1, 0);
});
// a walking stick with a hooked handle
item('prop_cane', { name: 'Трость', cat: 'town', emoji: '🦯', size: [3, 12, 1], slots: [['Дерево', '#6e4a2a', 'wood']] }, m => {
  m.box(1, 0, 0, 1, 11, 1, 0); m.box(0, 11, 0, 3, 1, 1, 0); m.set(0, 10, 0, 0);
});
// a travel chess board with a few pieces
item('prop_chess', { name: 'Шахматная доска', cat: 'town', emoji: '♟️', size: [6, 3, 6], slots: [['Белые', '#f1ead8', 'plain'], ['Чёрные', '#3a2a22', 'plain'], ['Доска', '#1b1b1f', 'plain']] }, m => {
  for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) m.set(x, 0, z, (x + z) & 1);
  for (const [x, z, h] of [[1, 0, 2], [3, 0, 1], [4, 1, 1], [2, 5, 2], [0, 4, 1], [5, 4, 1]]) m.box(x, 1, z, 1, h, 1, z < 3 ? 0 : 2);
});
// a bag for litter
item('prop_litter', { name: 'Мешок для мусора', cat: 'town', emoji: '🧤', size: [3, 5, 3], slots: [['Сумка', '#2f5a2f', 'plain']] }, m => {
  m.box(0, 0, 0, 3, 4, 3, 0); m.box(1, 4, 1, 1, 1, 1, 0);
});
