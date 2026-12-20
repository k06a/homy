// ---------- house generator: layout → 20 cm blocks ----------
const FH = 15;   // storey height in cells (3 m: 13 clear cells + ceiling + floor)
const GY = 10;   // ground level (top of the grass)
// Interior metrics, measured against the body: the player is 8.6 cells tall with the eyes at 8 and collides as a 1.6-cell column (70_walk.js PH, EYE, PW),
// a person is 3 cells wide with the arms (PPL, see tools/seats.test.mjs). Houses are true to the scale of the person (1.75 m tall, 0.6 m wide as
// drawn) and of the furniture, which is drawn to real sizes (a double bed 1.8 × 2.2 m, a 2.2 m sofa, a 0.75 m table) (build/scale.mjs):
// k — the linear factor of rooms and room depths against the old real-size ones (×1.2: the person is drawn a little wider than a real one;
// the floor area the player picks stays the nominal one, plan.area counts cells / k²), cw — the hallway (1.6 m, two people pass), hw — the
// entrance hall, g — the gallery of a villa, dw × dh — a door opening (1.2 × 2.4 m, 1.0 × 2.2 m clear inside the frame: widths are ×1.15 of
// real), door / glass — the library items that fill such a door, fh — a storey of 17 cells (3.0 m clear), wk — the window factor across,
// st — the tread of a step, 2 cells (20 cm risers on 40 cm treads, about 27°), ga — the garage a 2.1 m tall van gets into: w × d cells
// outside, h — its wall, di — the door inset from each side wall, dh — the door height (3.0 × 2.4 m). The house and the outbuildings of its
// lot share them (HM).
const HM = { k: 1.2, cw: 8, hw: 12, g: 9, dw: 6, dh: 12, door: 'door_w', glass: 'door_glass_w', fh: 17, wk: 1, st: 2, ga: { w: 18, d: 30, h: 14, di: 2, dh: 12 } };
const houseM = () => HM, outM = () => HM;
// the stairs of a storey fh cells tall: two flights 5 cells wide with a landing at the end ze of the stairwell (12 cells wall to wall across).
// The first flight climbs n1 steps of one cell, the landing one more, the second flight (n2 steps) the rest; t — the tread of a step in cells.
// sd — the depth of the stairwell (where the second flight comes out), s1 — where the first flight starts, both counted back from the landing end.
// Treads of one cell keep the old rule n1 = (fh - 3) >> 1 (old houses stay the same blocks)
const stairOf = (fh, t = 1) => { const n1 = t > 1 ? (fh - 2) >> 1 : (fh - 3) >> 1, n2 = fh - n1 - 2; return { n1, n2, t, sd: n2 * t + 5, s1: n1 * t + 5 }; };
const stairM = plan => stairOf(fhOf(plan), planM(plan).st || 1);
const fhOf = plan => planM(plan).fh || FH;
const planM = plan => plan.hm || HM;
// a window n in a wall of room r; GR_LIVE — the rooms one lives in (they need daylight, 42_plan.js)
const winOf = (r, n) => n.ax === 'x' ? (n.z === r.z0 || n.z === r.z1) && n.x < r.x1 && n.x + n.w > r.x0 + 1 : (n.x === r.x0 || n.x === r.x1) && n.z < r.z1 && n.z + n.w > r.z0 + 1;
const GR_LIVE = { bed: 1, living: 1, dining: 1, kitchen: 1, office: 1, play: 1, gym: 1 };
// the widest a service room grows along its strip, in cells of the old real-size metrics (× k)
const HM_MAXW = { wc: 9, bath: 15, storage: 13, laundry: 14, wardrobe: 15 };
const ROOM = {
  living: { n: tr('Гостиная', 'Living room'), e: '🛋️', fl: [MAT.wood, '#b07a48'] },
  kitchen: { n: tr('Кухня', 'Kitchen'), e: '🍳', fl: [MAT.checker, '#e9e2d0'] },
  dining: { n: tr('Столовая', 'Dining room'), e: '🍽️', fl: [MAT.wood, '#b88a58'] },
  bed: { n: tr('Спальня', 'Bedroom'), e: '🛏️', fl: [MAT.wood, '#c9a273'] },
  bath: { n: tr('Ванная', 'Bathroom'), e: '🛁', fl: [MAT.tile, '#bfe3ee'] },
  wc: { n: tr('Туалет', 'Toilet'), e: '🚽', fl: [MAT.tile, '#d5e4e8'] },
  hall: { n: tr('Прихожая', 'Entryway'), e: '🚪', fl: [MAT.tile, '#cdbb9c'] },
  corr: { n: tr('Коридор', 'Hallway'), e: '', fl: [MAT.wood, '#a8794a'] },
  stairs: { n: tr('Лестница', 'Stairs'), e: '🪜', fl: [MAT.wood, '#a8794a'] },
  office: { n: tr('Кабинет', 'Office'), e: '💻', fl: [MAT.wood, '#8f6a48'] },
  play: { n: tr('Игровая', 'Playroom'), e: '🎮', fl: [MAT.fabric, '#7fb0d8'] },
  gym: { n: tr('Спортзал', 'Gym'), e: '🏋️', fl: [MAT.fabric, '#5a6470'] },
  storage: { n: tr('Кладовая', 'Storage'), e: '📦', fl: [MAT.concrete, '#b9b4aa'] },
  laundry: { n: tr('Постирочная', 'Laundry'), e: '🧺', fl: [MAT.tile, '#e6e6e0'] },
  wardrobe: { n: tr('Гардероб', 'Walk-in closet'), e: '👗', fl: [MAT.wood, '#c9a273'] },
  // the rooms of a Gulf villa (41_villa.js): the reception room for guests by the entrance, the room of a live-in helper by the kitchen
  majlis: { n: tr('Маджлис', 'Majlis'), e: '🫖', fl: [MAT.tile, '#d8c8a8'] },
  maid: { n: tr('Комната помощницы', "Maid's room"), e: '🧹', fl: [MAT.tile, '#e2d8c4'] },
};
// wall styles: the facade material and the colours the seed picks from; rm — the roof material when it is not tiles (thatch)
const STYLES = {
  brick: { n: tr('Кирпич', 'Brick'), mat: MAT.brick, walls: ['#b4553d', '#a25a44', '#c47a52', '#8c4b3b', '#caa27a'], trim: '#efe6d6', roofs: ['#5b4a47', '#7c3d33', '#414b5a'] },
  modern: { n: tr('Белая штукатурка', 'White plaster'), mat: MAT.plain, walls: ['#f1eee6', '#e4e0d6', '#dfe7ea', '#d2d8d9', '#f6f4ee'], trim: '#3d4450', roofs: ['#3c4350', '#575e68', '#2f3640'] },
  stucco: { n: tr('Цветная штукатурка', 'Coloured plaster'), mat: MAT.plain, walls: ['#f0d9a8', '#e8c48a', '#f2e2c0', '#e3b98c', '#f4ead6', '#d9a070', '#e9cf8f'], trim: '#f8f2e4', roofs: ['#c8693e', '#b85a34', '#d07a4a', '#a8523a'] },
  wood: { n: tr('Вагонка', 'Siding'), mat: MAT.siding, walls: ['#b98b5b', '#8b5f3d', '#caa470', '#74845c', '#7b90a2', '#a54b40', '#e8dcc0'], trim: '#f4efe2', roofs: ['#4a403c', '#6d3a30', '#3f5247'] },
  falu: { n: tr('Крашеная доска', 'Painted boards'), mat: MAT.siding, walls: ['#a8382c', '#b8402f', '#8a2f2a', '#d9a53a', '#3d6a8a', '#5a7a5a', '#a8382c'], trim: '#f4f1e8', roofs: ['#3a3d44', '#2f3338', '#4a4038'] },
  log: { n: tr('Бревно', 'Logs'), mat: MAT.wood, walls: ['#b0854f', '#a57a48', '#8f7558', '#9a8468', '#b8905a', '#96693c'], trim: '#f1e8d4', roofs: ['#4f4640', '#5a4a3a', '#6a5a48', '#4a403c'], srub: 1 },   // srub — a log frame: courses of round logs, ends sticking out at the corners
  dark: { n: tr('Тёмное дерево', 'Dark wood'), mat: MAT.siding, walls: ['#2a2a2e', '#3a3632', '#33383d', '#4a3a2e'], trim: '#1e1e22', roofs: ['#232326', '#2e3238', '#3a3632'] },
  stone: { n: tr('Камень', 'Stone'), mat: MAT.stone, walls: ['#9a968f', '#8a8c90', '#a39b8c', '#807c78', '#b0a898'], trim: '#5e5850', roofs: ['#4a4f5c', '#5b3a34', '#39424d', '#6b2f2f'] },
  sand: { mat: MAT.plain, walls: ['#eadcc2', '#e4d2b2', '#f1e8d6', '#dcc8a4', '#efe6d4', '#e8d8bc'], trim: '#f7f3ea', roofs: ['#c9b48e', '#b8a47e'] },   // the sand and ivory render of the Gulf (a style of a house type only)
  clay: { n: tr('Глина', 'Clay'), mat: MAT.plain, walls: ['#d9b98a', '#cfa878', '#e0c59a', '#c79a6a', '#d6a67a'], trim: '#3fa8a0', roofs: ['#b98a5a', '#a87a50'] },
  // styles that only come with a house type
  paper: { mat: MAT.plain, walls: ['#f3eee0', '#efe8d6', '#e9e2cf'], trim: '#3a2a20', roofs: ['#3a4048', '#2f3a40', '#4a4a52', '#40484a'] },
  timber: { mat: MAT.plain, walls: ['#f3eee0', '#efe6cf', '#f1e3c4', '#e8dcc0'], trim: '#3a2a20', roofs: ['#7c3d33', '#5b4a47', '#8c4a34', '#4a403c'] },
  white: { mat: MAT.plain, walls: ['#ffffff', '#f7f6f2', '#f4f1ea'], trim: '#2f6fb0', roofs: ['#2f6fb0', '#3a7fc0', '#2a5f9a'] },
  pastel: { mat: MAT.siding, walls: ['#e8c4c8', '#c8dce8', '#d8e8c8', '#f0e0a8', '#d4c4e4', '#a8d0c8', '#e8b89a'], trim: '#ffffff', roofs: ['#4a4f5c', '#5b3a34', '#39424d'] },
  grey: { mat: MAT.brick, walls: ['#8a8c8e', '#7c8084', '#96989a'], trim: '#a8322a', roofs: ['#4a5054', '#3f4a4a', '#565c60', '#3f6a52', '#c8a030'] },
  bamboo: { mat: MAT.wood, walls: ['#b98b5b', '#a47b52', '#caa470', '#8f6a44'], trim: '#6e4a2e', roofs: ['#9c9a52', '#b0a060', '#8a8c48', '#a89858'], rm: MAT.sand },
  carved: { mat: MAT.wood, walls: ['#7a3a2a', '#8a4a30', '#6a3a28', '#93502f'], trim: '#e8c860', roofs: ['#2f2a28', '#3a3230', '#4a3a30'], rm: MAT.sand },
};
const STYLE_UI = { brick: '🧱', modern: '⬜', stucco: '🟨', wood: '🪵', falu: '🟥', log: '🌲', dark: '⬛', stone: '🪨', clay: '🟫' };
// roof forms: a profile is the height of the roof over the distance from the eave (see buildHouse)
const ROOFS = {
  flat: { n: tr('Плоская', 'Flat'), e: '▬' }, gable: { n: tr('Двускатная', 'Gable'), e: '⛺' }, hip: { n: tr('Вальмовая', 'Hip'), e: '🔺' },
  mansard: { n: tr('Мансардная', 'Mansard'), e: '🎩' }, gambrel: { n: tr('Ломаная', 'Gambrel'), e: '🛖' }, saddle: { n: tr('Седловидная', 'Saddleback'), e: '🌙' },
};
// windows per room class: [sill, height, max width] for public rooms, the kitchen and private rooms; p — a row of narrow windows with this pitch, a — a pointed top
const WINS = {
  std: { v: [[2, 10, 16], [5, 6, 12], [4, 7, 12]] }, wide: { v: [[1, 11, 24], [5, 7, 16], [2, 10, 16]] }, shoji: { v: [[1, 11, 18], [5, 6, 12], [3, 8, 14]] },
  slit: { v: [[3, 9, 3], [3, 9, 3], [3, 9, 3]], p: 9, a: 1 }, small: { v: [[4, 7, 7], [5, 6, 6], [5, 6, 6]], p: 15 },
  tall: { v: [[2, 11, 5], [4, 8, 5], [3, 9, 5]], p: 9 }, case: { v: [[3, 8, 8], [5, 6, 7], [4, 7, 7]], p: 13 }, arch: { v: [[2, 10, 6], [5, 6, 5], [4, 7, 5]], p: 10, a: 1 },
};
const winSpec = (K, t) => { const v = WINS[K.win].v; return t === 'living' || t === 'dining' ? v[0] : t === 'kitchen' ? v[1] : ['bed', 'office', 'play', 'gym'].includes(t) ? v[2] : [8, 3, 3]; };
// House types. A type is a row of traits, one per aspect of the facade, and the generator only knows the traits, never the type names:
// a new tradition is a new row. g — the group (culture) in the menu, cul — the tag interiors can follow, styles / roofs — what the seed picks from.
// Traits: win — window profile (WINS), ov / sl — eave overhang and roof slope, up — upturned roof corners, rc — own roof colours, w2 — chance of another finish upstairs,
// fr — timber frame ('post' | 'half'), fc — its colour, base — a rough stone ground floor, cb — corner boards, logs — log ends at the corners, nal — carved window surrounds,
// shut / flow — shutters and flower boxes, chim — chimney material, par — parapet of a flat roof, tw — corner towers ([x, z] in 0 | 1), edge — wall length they take,
// eng — a gallery on posts around the house, ver — a veranda along the front ('post' | 'arch'), cols — a portico, balc — a balcony, dorm — dormers,
// stepg — stepped gables, gglass — glazed gables, vigas, dome, onion, turf — chance of a grass roof, gate, lamp, pad — clear ground around, th — interior themes,
// big / small — trees of the garden when the biome does not insist, fence — fence colour, pl — weights of the partis the seed lays the house out by (43_parti.js).
const NORTH_T = [['pine', 'pine', 'birch', 'oak', 'maple'], ['pine', 'birch', 'birch', 'apple', 'apple', 'oak']], SOUTH_T = [['oak', 'oak', 'pine', 'willow'], ['palm', 'oak', 'apple', 'apple', 'pine']];
const EAST_T = [['sakura', 'sakura', 'maple', 'pine', 'willow'], ['sakura', 'maple', 'pine']], TROPIC_T = [['oak', 'willow', 'oak'], ['palm', 'palm', 'palm', 'oak']];
const HT = (g, e, n, cul, styles, roofs, o) => Object.assign({ g, e, n, cul, styles, roofs, win: 'std', ov: 2, sl: .5 }, o);
const HTYPES = {
  cottage: HT('west', '🏡', tr('Коттедж', 'Cottage'), 'west', ['brick', 'wood', 'brick', 'wood'], ['gable', 'hip', 'gable', 'hip'], { w2: .4, shut: 1, flow: 1, chim: 'brick', pl: { tri: 1, side: 1 } }),
  tudor: HT('west', '🌹', tr('Фахверк', 'Half-timbered house'), 'west', ['timber'], ['gable'], { sl: .8, win: 'case', fr: 'half', gx: 1, xg: [2, 7], flow: 1, chim: 'brick', th: [1, 4, 0], pl: { side: 1.5 } }),
  french: HT('west', '⚜️', tr('Мансардный дом', 'Mansard house'), 'west', ['stucco', 'modern', 'stucco'], ['mansard'], { ov: 1, win: 'tall', dorm: 1, quoin: 1, bal: 1, chim: 'brick', rc: ['#4a5560', '#3d4650', '#5a5f68', '#39424d'], th: [4, 5, 1], pl: { tri: 2 } }),
  dutch: HT('west', '🌷', tr('Голландский дом', 'Dutch gable house'), 'west', ['brick'], ['gable'], { sl: .9, cap: 22, gz: 1, dk: 1.3, wg: 'none', win: 'tall', stepg: 1, shut: '#2f5a3a', flow: 1, chim: 'brick', th: [4, 0, 1], pl: { side: 4 } }),
  castle: HT('west', '🏰', tr('Замок', 'Castle'), 'castle', ['stone'], ['flat'], { win: 'slit', par: 'batt', tw: [[0, 0], [1, 0], [0, 1], [1, 1]], edge: 9, portal: 1, pad: 7, fence: [MAT.stone, '#8a8680'], th: [1, 4] }),
  manor: HT('west', '🏛️', tr('Усадьба', 'Manor'), 'west', ['stucco', 'modern', 'stucco'], ['hip'], { sl: .4, win: 'tall', cols: 1, wg: 'none', dk: .8, xg: [1, 5], chim: 'brick', rc: ['#5b6a5a', '#4a5560', '#7c3d33', '#575e68'], th: [4, 5, 1], pl: { tri: 5, strip: 1 } }),
  chalet: HT('north', '🏔️', tr('Шале', 'Chalet'), 'alpine', ['log'], ['gable'], { ov: 5, sl: .45, gz: 1, base: 1, balc: 1, shut: '#3f6b4a', flow: 2, chim: 'rough', big: NORTH_T[0], th: [1, 0, 2] }),
  nordic: HT('north', '🦌', tr('Скандинавский дом', 'Nordic house'), 'nordic', ['falu'], ['gable'], { sl: .7, cb: 1, gx: 1, wg: 'none', dk: .72, turf: .35, chim: 'brick', big: NORTH_T[0], small: NORTH_T[1], th: [2, 0], pl: { tri: 1 } }),
  izba: HT('north', '🪵', tr('Изба', 'Izba'), 'slavic', ['log'], ['gable'], { ov: 3, sl: .8, cap: 20, gz: 1, dk: 1.15, wg: 'none', win: 'small', nal: 1, barge: 1, okh: 1, kryl: 1, chim: 'white', big: NORTH_T[0], small: NORTH_T[1], th: [1, 5, 2] }),
  terem: HT('north', '🪆', tr('Терем', 'Terem'), 'slavic', ['log'], ['hip'], { ov: 3, sl: 1.1, win: 'small', cap: 28, nal: 1, onion: 1, kryl: 1, xg: [2, 6], rc: ['#3f6a52', '#8a2f2a', '#2f5f8a', '#5a3a2c'], big: NORTH_T[0], small: NORTH_T[1], th: [1, 4] }),
  medit: HT('south', '🫒', tr('Средиземноморский дом', 'Mediterranean house'), 'medit', ['stucco'], ['hip', 'gable', 'hip'], { sl: .3, win: 'arch', shut: 1, flow: 1, ver: 'arch', belv: 1, big: SOUTH_T[0], small: SOUTH_T[1], th: [1, 5, 0], pl: { tri: 2 } }),
  greek: HT('south', '🏺', tr('Кикладский дом', 'Cycladic house'), 'medit', ['white'], ['flat'], { win: 'small', par: 'plain', wg: 'low', shut: '#2f6fb0', dome: 1, stair: 1, pad: 6, big: SOUTH_T[0], small: SOUTH_T[1], fence: [MAT.plain, '#f4f1ea'], th: [0, 2] }),
  riad: HT('south', '🕌', tr('Риад', 'Riad'), 'arab', ['stucco', 'clay', 'stucco'], ['flat'], { win: 'arch', par: 'merlon', wg: 'court', penth: 'tower', tiles: 1, lamp: '#ffb84a', big: SOUTH_T[0], small: SOUTH_T[1], th: [1, 4] }),
  adobe: HT('south', '🌵', tr('Пуэбло', 'Adobe house'), 'adobe', ['clay'], ['flat'], { win: 'small', par: 'adobe', wg: 'low', penth: 'room', vigas: 1, ver: 'post', big: SOUTH_T[0], small: SOUTH_T[1], fence: [MAT.plain, '#cfa878'], th: [1, 0] }),
  japan: HT('asia', '⛩️', tr('Минка', 'Minka'), 'japan', ['paper'], ['hip'], { ov: 5, dk: .88, win: 'shoji', fr: 'post', up: 1, iri: 1, ridge: 1, eng: 1, band: 1, gate: 1, pad: 5, big: EAST_T[0], small: EAST_T[1], fence: [MAT.wood, '#5a4632'], th: [2, 0] }),
  china: HT('asia', '🏮', tr('Китайский дом', 'Chinese house'), 'china', ['grey'], ['hip'], { ov: 5, win: 'shoji', fr: 'post', fc: '#a8322a', wg: 'court', up: 2, ridge: 1, eng: 1, band: 1, lamp: '#ff5a3a', pad: 5, big: EAST_T[0], small: EAST_T[1], fence: [MAT.brick, '#8a8c8e'], th: [1, 4] }),
  tropic: HT('asia', '🌴', tr('Бунгало', 'Bungalow'), 'tropic', ['bamboo'], ['hip'], { ov: 5, sl: .9, cap: 26, wg: 'none', eng: 1, band: 1, fc: '#6e4a2e', pad: 5, big: TROPIC_T[0], small: TROPIC_T[1], fence: [MAT.wood, '#a47b52'], th: [2, 0, 5] }),
  gadang: HT('asia', '🐃', tr('Румах-гаданг', 'Rumah gadang'), 'tropic', ['carved'], ['saddle'], { ov: 3, sl: .8, fr: 'post', fc: '#e8c860', big: TROPIC_T[0], small: TROPIC_T[1], fence: [MAT.wood, '#7a3a2a'], th: [1, 5] }),
  villa: HT('new', '🏙️', tr('Вилла', 'Villa'), 'modern', ['modern'], ['flat'], { w2: .7, win: 'wide', par: 'glass', mull: 1, ov: 3, th: [3, 2, 0], vil: { pt: { bar: 3, ell: 3, court: 2, aitch: 2, atrium: 1.5, cross: 4 }, cant: .6, pil: .6, bold: 1 } }),
  barnhouse: HT('new', '⬛', tr('Барнхаус', 'Barnhouse'), 'modern', ['dark'], ['gable'], { ov: 0, sl: .9, cap: 20, dk: .88, wg: 'none', win: 'wide', gglass: 1, mull: 1, th: [3, 2], pl: { side: 1 } }),
  farm: HT('new', '🚜', tr('Фермерский дом', 'Farmhouse'), 'west', ['falu', 'wood', 'falu'], ['gambrel'], { ov: 1, gz: 1, cb: 1, ver: 'post', rail: 1, flow: 1, chim: 'brick', th: [0, 1, 5], pl: { tri: 2, side: .5 } }),
  victorian: HT('new', '🎩', tr('Викторианский дом', 'Victorian house'), 'west', ['pastel'], ['gable'], { sl: .9, win: 'tall', cb: 1, gx: 1, xg: [1, 9], tw: [[0, 0]], edge: 9, ver: 'post', rail: 1, chim: 'brick', th: [4, 5, 1], pl: { side: 2, tri: 1 } }),
  // villas: the plan is composed of bars around outdoor rooms (41_villa.js); vil — the partis the seed picks from, the glazing, the loggia
  patio: HT('south', '⛲', tr('Вилла с патио', 'Patio villa'), 'medit', ['stucco'], ['hip'], { sl: .3, win: 'arch', shut: 1, flow: 1, ver: 'arch', big: SOUTH_T[0], small: SOUTH_T[1], th: [1, 5, 0], vil: { pt: { court: 4, atrium: 4, ell: 2, aitch: 1 }, gl: 'arch', log: 'arch', cant: 0 } }),
  pavilion: HT('asia', '🏝️', tr('Тропическая вилла', 'Tropical villa'), 'tropic', ['bamboo'], ['hip'], { ov: 4, sl: .8, cap: 13, wg: 'none', fc: '#6e4a2e', pad: 5, big: TROPIC_T[0], small: TROPIC_T[1], fence: [MAT.wood, '#a47b52'], th: [2, 0, 5], vil: { pt: { court: 4, ell: 3, aitch: 2, bar: 2 }, gl: 'open', log: 'post', cant: .3 } }),
  // the villa of Dubai and the Gulf:
  // a flat roof behind a parapet, glass to the court and the pool, a screen of mashrabiya before the street face, a majlis for the guests by the
  // entrance with a door of its own, the maid's room with a shower behind the kitchen, a garage, a solid wall round the lot (41_villa.js gulf)
  gulf: HT('south', '🌇', tr('Дубайская вилла', 'Dubai villa'), 'arab', ['sand'], ['flat'], { w2: .7, win: 'wide', par: 'gulf', mull: 1, ov: 1, big: SOUTH_T[0], small: ['palm', 'palm', 'palm', 'oak'], fence: [MAT.plain, '#e4d2b2'], th: [1, 4, 0], vil: { pt: { court: 3, atrium: 3, ell: 2, bar: 1.5, aitch: 1 }, cant: .35, pil: .15, bold: 1, gulf: 1 } }),
};
const HTYPE_IDS = Object.keys(HTYPES);
// groups of the menu: the seed picks inside a group when the option names a group rather than a type
const HGROUPS = {
  west: { e: '🏰', n: tr('Западная Европа', 'Western Europe') }, north: { e: '🌲', n: tr('Север и горы', 'North and mountains') }, south: { e: '🌞', n: tr('Юг и пустыни', 'South and deserts') },
  asia: { e: '🏯', n: tr('Азия', 'Asia') }, new: { e: '🏙️', n: tr('Новое время', 'Modern times') },
};
for (const g in HGROUPS) HGROUPS[g].ids = HTYPE_IDS.filter(k => HTYPES[k].g === g);
// where each group feels at home: weights per biome (BIOMES order) for the houses the seed places itself
const HG_BIO = { west: [4, 1, 0, 0, 4, 1, 1, 2, 2], north: [2, 6, 0, 0, 3, 1, 0, 3, 2], south: [1, 0, 6, 2, 1, 0, 4, 0, 0], asia: [1, 0, 0, 5, 1, 6, 1, 2, 2], new: [2, 1, 1, 1, 2, 1, 1, 0, 1] };
// the type the seed picks: of a group, or of any group weighted by the biome; h — a number 0..1
function pickGroup(bio, h) { const gs = Object.keys(HGROUPS), wt = gs.map(g => HG_BIO[g][bio | 0] + .5), tot = wt.reduce((a, b) => a + b, 0); let p = h * tot, i = 0; while (i < gs.length - 1 && p >= wt[i]) p -= wt[i++]; return [gs[i], p / wt[i]]; }
// The villas of 41_villa.js are not one type in twenty-two: when the seed picks the type (want = 'any') a good part of the houses are villas: mostly the modern one with its bold moves, a patio villa in the south, a tropical one in the tropics
const VIL_FAM_ = [['villa', () => 4], ['patio', b => HG_BIO.south[b] * .5], ['pavilion', b => HG_BIO.asia[b] * .4], ['gulf', b => Math.max(0, HG_BIO.south[b] - 2) * 1.2]];   // the Dubai villa: the desert and the savanna only
function pickType(want, bio, h) {
  const VIL_FAM = VIL_FAM_;
  const pv = want === 'any' || want == null ? .45 : want === 'new' ? .55 : 0;
  if (h < pv) { const wt = VIL_FAM.map(([, f]) => f(bio | 0)), tot = wt.reduce((a, b) => a + b, 0); let p = h / pv * tot, i = 0; while (i < wt.length - 1 && p >= wt[i]) p -= wt[i++]; return VIL_FAM[i][0]; }
  if (pv) h = (h - pv) / (1 - pv);
  let g = want; if (!HGROUPS[g]) [g, h] = pickGroup(bio, h);
  const ids = HGROUPS[g].ids; return ids[Math.min(ids.length - 1, Math.floor(h * ids.length))];
}
// lot ground per biome (the same colours as the landscape around)
const LOT_GROUND = [[MAT.grass, '#62b046'], [MAT.plain, '#f2f5f9'], [MAT.sand, '#e0d0a0'], [MAT.grass, '#3fa83c'], [MAT.grass, '#9aa843'], [MAT.grass, '#86c765'], [MAT.grass, '#b3a94a'], [MAT.grass, '#4f7a3c'], [MAT.grass, '#8f6aa0']];
const BED_FLOORS = [[MAT.wood, '#c9a273'], [MAT.wood, '#dcc09a'], [MAT.fabric, '#b9a9c9'], [MAT.fabric, '#9fb8a0'], [MAT.wood, '#9a7250'], [MAT.fabric, '#d9b9a8']];

// rooms share a wall along x (in one strip; an "end" room borders both strips)
const planAdj = (a, b) => (a.x1 === b.x0 || b.x1 === a.x0) && (a.col || b.col || a.z0 === b.z0);
function tryPlan(P, seed, kind, ht, cut = Infinity) {
  // P.cabin — a garden house: one storey, a small living room, a kitchenette, a bedroom and a toilet.
  // P.am / P.dk / P.extra — room area and depth multipliers and extra rooms: genPlan tunes them to reach the target house area
  const cabin = !!P.cabin, R = RNG(seed), F = cabin ? 1 : P.floors, dk = cabin ? .78 : (P.dk || 1) * ((HTYPES[ht] || {}).dk || 1);   // dk of a type: a deep narrow house or a long shallow one
  const M = houseM(P), k = M.k, df = Math.round(R.int(17, 22) * dk * k), db = Math.max(Math.round(R.int(18, 23) * dk * k), F > 1 && M.st ? stairOf(M.fh, M.st).sd + 1 : 0), cw = M.cw, hw = M.hw, oh = M.fh - 2;   // oh — an opening as tall as the storey
  const zf = df + 1, zc = zf + cw + 1, D = zc + db + 1;
  // room programme per floor
  const prog = []; for (let f = 0; f < F; f++) prog.push([]);
  const am = (P.am || [.84, 1, 1.2][P.size == null ? 1 : P.size]) * k * k;   // room size: compact / normal / spacious
  const add = (f, type, a0, a1, minW) => prog[f].push({ type, area: Math.round(R.int(a0, a1) * am), minW: Math.round(minW * k) });
  const beds = cabin ? 0 : P.beds, baths = cabin ? 0 : P.baths;
  if (cabin) { add(0, 'living', 300, 370, 12); add(0, 'kitchen', 160, 210, 9); add(0, 'bed', 200, 250, 10); add(0, 'wc', 60, 80, 6); }
  else { add(0, 'living', 600, 780, 16); add(0, 'kitchen', 340, 450, 13); }
  const bedsOn = new Array(F).fill(0);
  if (F === 1) bedsOn[0] = beds;
  else for (let i = 0; i < beds; i++) {
    let ok = false;
    for (let k = 0; k < F - 1 && !ok; k++) { const f = 1 + (i + k) % (F - 1); if (bedsOn[f] < 4) { bedsOn[f]++; ok = true; } }
    if (!ok) bedsOn[0]++;
  }
  const order = []; for (let f = 1; f < F; f++) if (bedsOn[f]) order.push(f); order.push(0);
  const bathsOn = new Array(F).fill(0);
  for (let i = 0; i < baths; i++) bathsOn[order[i % order.length]]++;
  for (let f = 1; f < F; f++) if (bedsOn[f] && !bathsOn[f]) bathsOn[f] = 1;   // every storey with bedrooms has a bathroom of its own (42_plan.js wetfloor)
  for (let f = 0; f < F; f++) {
    for (let i = 0; i < bedsOn[f]; i++) i === 0 ? add(f, 'bed', 380, 470, 14) : add(f, 'bed', 280, 350, 13);
    for (let i = 0; i < bathsOn[f]; i++) bedsOn[f] ? add(f, 'bath', 150, 200, 9) : add(f, 'wc', 70, 95, 6);
  }
  if (!cabin) {
    if (R.chance(.35)) add(0, 'dining', 260, 340, 12);
    if (F > 1 && !prog[0].some(r => r.type === 'wc' || r.type === 'bath')) add(0, 'wc', 70, 95, 6);   // a toilet by the living rooms (42_plan.js guestwc)
    if (R.chance(.3)) add(0, R.pick(['storage', 'laundry']), 90, 130, 7);
  }
  const fillers = R.shuffle(['office', 'play', 'gym', 'wardrobe']);
  for (let f = 1; f < F; f++) while (prog[f].length < 2) add(f, fillers.pop() || 'storage', 240, 340, 11);
  // extra rooms of a big house, spread over the floors from the top down
  if (P.extra) { const more = R.shuffle(['office', 'play', 'gym', 'wardrobe', 'dining', 'laundry', 'storage', 'office', 'play']); for (let i = 0; i < P.extra; i++) { const f = F - 1 - i % F, t = more[i % more.length]; add(f, t, t === 'storage' || t === 'laundry' ? 120 : 240, t === 'storage' || t === 'laundry' ? 180 : 340, 9); } }

  // an "end" room spanning the full depth of the house
  const hasCol = (kind & 1) === 1 && !cabin; let cx = 0; const cols = [];
  if (hasCol) for (let f = 0; f < F; f++) {
    const rs = prog[f]; let bi = 0;
    if (f === 0) bi = rs.findIndex(r => r.type === 'living'); else rs.forEach((r, i) => { if (r.area > rs[bi].area) bi = i; });
    const r = rs.splice(bi, 1)[0]; cols[f] = r; cx = Math.max(cx, clamp(Math.round(r.area * 1.25 / (D - 1)), Math.round(17 * k), Math.round(26 * k)));
  }
  if (hasCol) cx = Math.max(cx, Math.ceil((D - 1) / 2) + 1);   // a room through the whole depth is at most twice as long as wide (no pencil case)
  let Ws = Math.round((cabin ? 30 : 36) * k);
  for (let f = 0; f < F; f++) {
    let a = 0; for (const r of prog[f]) a += r.area;
    if (F > 1) a += 12 * db; if (f === 0) a += hw * df;
    Ws = Math.max(Ws, Math.round(a / (df + db)) + Math.ceil(prog[f].length / 2) + 1);
  }
  Ws = Math.min(Ws, Math.round(88 * k));
  const xa = cx, xb = cx + Ws, W = xb;
  // stairwell (12 cells wall to wall): in the same place on all floors
  let sx0 = -1;
  if (F > 1) {
    const mode = R.pick(['mid', 'mid', 'far', 'near']);
    sx0 = mode === 'near' ? xa : mode === 'far' ? xb - 12 : xa + Math.round((Ws - 12) * R.range(.3, .7));
    if (sx0 - xa < 10) sx0 = xa; else if (xb - sx0 - 12 < 10) sx0 = xb - 12;
  }
  // entrance hall (hw cells): opposite the stairs where possible
  let hx0 = sx0 >= 0 && R.chance(.7) ? clamp(sx0 + 1, xa, xb - hw) : xa + Math.round((Ws - hw) * R.range(.15, .85));
  if (hx0 - xa < 10) hx0 = xa; else if (xb - hx0 - hw < 10) hx0 = xb - hw;

  const floors = []; let pen = 0;
  for (let f = 0; f < F; f++) {
    const bins = [], rooms = [];
    const addBin = (x0, x1, s) => { if (x1 - x0 >= 7) bins.push({ x0, x1, s, rooms: [], dep: s === 'f' ? df : db }); };
    if (f === 0) { addBin(xa, hx0, 'f'); addBin(hx0 + hw, xb, 'f'); } else addBin(xa, xb, 'f');
    if (F > 1) { addBin(xa, sx0, 'b'); addBin(sx0 + 12, xb, 'b'); } else addBin(xa, xb, 'b');
    const rs = prog[f].slice().sort((a, b) => b.area - a.area);
    const fl = f === 0 ? ['storage', 'laundry', 'office', 'dining'] : ['office', 'play', 'gym', 'wardrobe'];
    const used = new Set(rs.map(r => r.type));
    while (rs.length < bins.length) { const t = fl.find(t => !used.has(t)) || 'storage'; used.add(t); rs.push({ type: t, area: Math.round(260 * k * k), minW: Math.round(9 * k) }); pen += .5; }
    bins.sort((a, b) => (b.x1 - b.x0) * b.dep - (a.x1 - a.x0) * a.dep);
    // the zones of a house. The day rooms (living, dining, kitchen) are one run along the garden, in the order living – dining – kitchen,
    // so they open into each other; the rest fills the street side and what is left (42_plan.js kitchen, privacy)
    const PUB = { living: 0, dining: 1, kitchen: 2 }, run = f === 0 ? rs.filter(r => r.type in PUB).sort((a, b) => PUB[a.type] - PUB[b.type]) : [];
    // a living room through the whole depth (an end room) heads the run: the run starts at its wall, dining first
    const head = f === 0 && hasCol && cols[0].type === 'living'; let garden = run.length > (head ? 0 : 1) ? bins.filter(bn => bn.s === 'b').sort((a, b) => (head ? (a.x0 === xa) - (b.x0 === xa) : 0) || (b.x1 - b.x0) - (a.x1 - a.x0))[0] : null;
    if (head && garden && garden.x0 !== xa) garden = null;
    const runW = run.reduce((a, r) => a + r.minW + 1, 0);
    if (!head && run.length > 1 && !(garden && runW <= garden.x1 - garden.x0)) garden = bins.filter(bn => runW <= bn.x1 - bn.x0).sort((a, b) => (b.s === 'b') - (a.s === 'b') || (b.x1 - b.x0) - (a.x1 - a.x0))[0] || null;   // too narrow behind the stairs: the run looks at the street
    if (garden && runW <= garden.x1 - garden.x0) {
      if (!head && R.chance(.5)) run.reverse();
      garden.rooms.push(...run); garden.run = head ? 2 : 1;
      const rest = rs.filter(r => !run.includes(r)), free = bins.filter(bn => bn !== garden);
      free.forEach((bn, i) => { if (rest[i]) bn.rooms.push(rest[i]); });
      for (let i = free.length; i < rest.length; i++) {
        let best = null, bs = -1e9;
        for (const bn of bins) { let u = 0; for (const r of bn.rooms) u += r.area / bn.dep + 1; const s = (bn.x1 - bn.x0) - u - rest[i].area / bn.dep; if (s > bs) { bs = s; best = bn; } }
        best.rooms.push(rest[i]);
      }
    } else {
      bins.forEach((bn, i) => bn.rooms.push(rs[i]));
      for (let i = bins.length; i < rs.length; i++) {
        let best = null, bs = -1e9;
        for (const bn of bins) { let u = 0; for (const r of bn.rooms) u += r.area / bn.dep + 1; const s = (bn.x1 - bn.x0) - u - rs[i].area / bn.dep; if (s > bs) { bs = s; best = bn; } }
        best.rooms.push(rs[i]);
      }
    }
    // a bathroom, a toilet, a closet do not grow without end (a 36 m² bathroom is a waste): a bin of such rooms only gets a spare room
    // one lives in too (a study, a playroom), which takes the rest
    // and a room one lives in stays between half and twice the depth of its strip wide (no pencil case either way)
    const LIVE = GR_LIVE, capOf = (r, dep) => HM_MAXW[r.type] ? Math.round(HM_MAXW[r.type] * k) : LIVE[r.type] ? 2 * dep - 1 : 1e9, cap = r => capOf(r, r._dep || 99);
    for (const bn of bins) for (const r of bn.rooms) { r._dep = bn.dep - 1; if (LIVE[r.type]) r.minW = Math.max(r.minW, Math.ceil((bn.dep - 1) / 2)); }
    for (const bn of bins) {
      const tot = bn.x1 - bn.x0 - bn.rooms.length; let cs = 0; for (const r of bn.rooms) cs += cap(r);
      if (cs < tot - Math.round(10 * k)) { const t = (f ? ['office', 'play', 'gym'] : ['office', 'play', 'gym']).find(t => !rooms.some(q => q.type === t) && !bins.some(b => b.rooms.some(q => q.type === t))) || 'office'; bn.rooms.push({ type: t, area: Math.round((tot - cs) * bn.dep), minW: Math.round(9 * k) }); pen += .3; }
    }
    for (const bn of bins) {
      const n = bn.rooms.length, tot = bn.x1 - bn.x0 - n; let need = 0, wsum = 0;
      for (const r of bn.rooms) { need += r.minW; wsum += r.area; }
      if (need > tot) return null;
      if (bn.run) { const rn = bn.rooms.filter(r => r.type in PUB), ot = R.shuffle(bn.rooms.filter(r => !(r.type in PUB))); bn.rooms = bn.run === 2 || R.chance(.5) ? rn.concat(ot) : ot.concat(rn); }   // the run stays whole, the others at one end
      else R.shuffle(bn.rooms);
      // a bathroom upstairs goes to the end of its strip that stands over a wet room of the ground floor (one stack of pipes)
      if (f > 0) for (const t of ['bath', 'wc']) {
        const i = bn.rooms.findIndex(r => r.type === t); if (i < 0 || bn.rooms.length < 2) continue;
        const z0 = bn.s === 'f' ? 0 : zc, wet = floors[0].rooms.filter(q => (q.type === 'bath' || q.type === 'wc' || q.type === 'kitchen' || q.type === 'laundry') && q.z0 === z0), w = bn.rooms[i].minW + 2;
        const over = (a, b) => wet.some(q => q.x0 < b - 1 && a < q.x1 - 1), r = bn.rooms.splice(i, 1)[0];
        if (over(bn.x0, bn.x0 + w)) bn.rooms.unshift(r); else if (over(bn.x1 - w, bn.x1)) bn.rooms.push(r); else bn.rooms.splice(i, 0, r);
      }
      const extra = tot - need, tgt = bn.rooms.map(r => Math.max(0, tot * r.area / wsum - r.minW)), ts = tgt.reduce((a, b) => a + b, 0) || 1;
      let given = 0, cum = 0, x = bn.x0;
      // the extra width is poured in by the same shares, but a capped room is full at its cap and the rest goes on to the others
      let gw = null;
      {
        gw = bn.rooms.map(() => 0); let left = extra;
        for (let it = 0; it < 6 && left > 0; it++) {
          const open = bn.rooms.map((r, i) => i).filter(i => r_ok(i)); if (!open.length) break;
          const ws = open.map(i => tgt[i] + 1), sw = ws.reduce((a, b) => a + b, 0); let cum2 = 0, gv = 0;
          open.forEach((i, j) => { cum2 += ws[j] / sw * left; const add = Math.min(Math.round(cum2) - gv, cap(bn.rooms[i]) - bn.rooms[i].minW - gw[i]); gw[i] += add; gv += add; });
          if (!gv) { gw[open[0]] += left; gv = left; } left -= gv;
        }
        if (left > 0) gw[gw.length - 1] += left;
        function r_ok(i) { return bn.rooms[i].minW + gw[i] < cap(bn.rooms[i]); }
      }
      bn.rooms.forEach((r, i) => {
        cum += tgt[i] / ts * extra; const g = gw ? gw[i] : i === n - 1 ? extra - given : Math.round(cum) - given; given += g;
        const w = r.minW + g;
        rooms.push({ type: r.type, x0: x, x1: x + w + 1, z0: bn.s === 'f' ? 0 : zc, z1: bn.s === 'f' ? zf : D });
        x += w + 1; pen += Math.abs(w * bn.dep - r.area) / r.area;
      });
    }
    if (hasCol) rooms.push({ type: cols[f].type, x0: 0, x1: cx, z0: 0, z1: D, col: true });
    rooms.push({ type: 'corr', x0: xa, x1: xb, z0: zf, z1: zc });
    if (f === 0) rooms.push({ type: 'hall', x0: hx0, x1: hx0 + hw, z0: 0, z1: zf });
    if (F > 1) rooms.push({ type: 'stairs', x0: sx0, x1: sx0 + 12, z0: zc, z1: D });
    // thoughtfulness: the kitchen next to the dining or living room, a bathroom next to a bedroom, no "pencil case" rooms, shared rooms facing the garden
    const by = t => rooms.filter(r => r.type === t), near = (a, b) => planAdj(a, b) || (!a.col && !b.col && a.z0 !== b.z0 && a.x0 < b.x1 - 4 && b.x0 < a.x1 - 4);
    const some = (as, bs) => as.some(a => bs.some(b => near(a, b)));
    const kit = by('kitchen'), din = by('dining'), liv = by('living'), beds = by('bed'), baths = by('bath');
    if (kit.length && !some(kit, din.concat(liv))) pen += 1.2;
    if (din.length && !some(din, kit)) pen += .8;
    if (beds.length && baths.length && !some(beds, baths)) pen += .4;
    if (f === 0 && liv.concat(kit, din).some(r => r.z1 === D)) pen -= .3;
    for (const r of rooms) if (!['corr', 'hall', 'stairs'].includes(r.type)) { const a = r.x1 - r.x0 - 1, b = r.z1 - r.z0 - 1, ar = Math.max(a / b, b / a); if (ar > 2.1) pen += (ar - 2.1) * .8; }
    floors.push({ rooms, doors: [], wins: [] });
    // cut: the penalty that can no longer win (genPlan). Past its first storey a try's penalty only grows (the one bonus, rooms at the
    // garden, is on the ground floor), so once it reaches cut the try is given up before its other storeys, doors and windows: same winner
    if (pen >= cut) return null;
  }
  // mirror along X for variety
  if (R.chance(.5)) {
    for (const fl of floors) for (const r of fl.rooms) { const a = W - r.x1, b = W - r.x0; r.x0 = a; r.x1 = b; }
    if (sx0 >= 0) sx0 = W - sx0 - 12;
  }
  const plan = { seed, kind, W, D, F, zf, zc, floors, cabin, stairs: F > 1 ? { x0: sx0, flip: R.chance(.5) } : null, garage: !!P.garage && !cabin, pen, area: Math.round((W - 1) * (D - 1) * .04 * F / (k * k)) };
  plan.hm = M;

  // --- doors ---
  floors.forEach((fl, f) => {
    for (const r of fl.rooms) {
      const iw = r.x1 - r.x0 - 1;
      if (r.type === 'corr') continue;
      if (r.col) { const open = f === 0; fl.doors.push({ ax: 'z', x: r.x0 === 0 ? r.x1 : r.x0, z: zf + 1, w: open ? M.dw + 1 : M.dw, h: open ? oh : M.dh }); continue; }
      const z = r.z0 === 0 ? zf : zc;
      if (r.type === 'hall' || r.type === 'stairs') { fl.doors.push({ ax: 'x', x: r.x0 + 1, z, w: iw, h: oh }); continue; }
      const pub = f === 0 && (r.type === 'living' || r.type === 'dining' || (r.type === 'kitchen' && (R.chance(.6), true)));   // the kitchen always opens wide (to the living room across the hallway; the dice stay thrown, so the plans keep their shape)
      if (pub && iw >= 9) fl.doors.push({ ax: 'x', x: r.x0 + 2, z, w: iw - 2, h: oh });
      else { const w = Math.min(M.dw, iw), x = iw >= 9 ? (R.chance(.5) ? r.x0 + 2 : r.x1 - 1 - w) : r.x0 + 1 + ((iw - w) >> 1); fl.doors.push({ ax: 'x', x, z, w, h: M.dh }); }
    }
  });
  floors.forEach((fl, f) => {
    const pub = t => t === 'living' || t === 'dining' || t === 'kitchen'; let suite = false;
    for (const a of fl.rooms) for (const b of fl.rooms) {
      if (a === b || a.x1 !== b.x0 || !planAdj(a, b)) continue;
      const s = a.col ? b : b.col ? a : a;   // in depth the opening stays within the smaller of the two rooms
      if (f === 0 && pub(a.type) && pub(b.type) && a.type !== b.type && (R.chance(.8), true)) { fl.doors.push({ ax: 'z', x: a.x1, z: s.z0 + 3, w: s.z1 - s.z0 - 5, h: oh }); a.open = b.open = 1; }   // open plan
      else if (!suite && !a.col && !b.col && ((a.type === 'bed' && b.type === 'bath') || (a.type === 'bath' && b.type === 'bed')) && R.chance(.75)) { fl.doors.push({ ax: 'z', x: a.x1, z: a.z0 === 0 ? a.z1 - 8 : a.z0 + 4, w: M.dw, h: M.dh }); suite = true; }   // ensuite bathroom
    }
  });
  const hall = floors[0].rooms.find(r => r.type === 'hall');
  plan.door = { x: hall.x0 + 3, w: M.dw, h: M.dh };
  const prio = { kitchen: 0, dining: 1, living: 2 };
  const cand = floors[0].rooms.filter(r => r.z1 === D && !['stairs', 'wc', 'bath', 'storage', 'laundry'].includes(r.type)).sort((a, b) => (prio[a.type] ?? 3) - (prio[b.type] ?? 3));
  if (cand.length) { const r = cand[0], iw = r.x1 - r.x0 - 1; plan.gdoor = { x: r.x0 + 1 + Math.max(1, (iw >> 2) - 2), w: M.dw, h: M.dh }; }

  // --- windows: [sill, height, max width], depending on the house type ---
  const K = HTYPES[ht] || HTYPES.cottage, WP = WINS[K.win], wk = M.wk, kv = oh / 13, vs = v => Math.round(v * kv), spec = t => { const [a, b, c, d] = winSpec(K, t); return [vs(a), vs(b), Math.round(c * wk), d]; };   // wk, kv — a bigger house has bigger windows
  const blockers = (f, ax, fixed) => {
    const b = [];
    for (const [tx, tz] of K.tw || []) { const L = ax === 'x' ? W : D, c = ax === 'x' ? tx : tz; if ((ax === 'x' ? tz * D : tx * W) === fixed) b.push(c ? [L - 5, L + 9] : [-9, 5]); }   // corners taken by towers
    if (f) return b;
    if (ax === 'x' && fixed === 0) b.push([plan.door.x, plan.door.x + plan.door.w - 1]);
    if (ax === 'x' && fixed === D && plan.gdoor) b.push([plan.gdoor.x, plan.gdoor.x + plan.gdoor.w - 1]);
    if (ax === 'z' && fixed === W && plan.garage) b.push([0, 31]);
    return b;
  };
  const seg = (fl, f, ax, fixed, a0, a1, type) => {
    let parts = [[a0, a1]];
    for (const d of blockers(f, ax, fixed)) parts = parts.flatMap(([s, e]) => d[1] < s || d[0] > e ? [[s, e]] : [[s, d[0] - 2], [d[1] + 2, e]]);
    const [sill, h, maxW] = spec(type);
    for (const [s, e] of parts) {
      const L = e - s + 1; if (L < 5) continue;
      const row = WP.p && h > vs(3), slit = row && WP.a;   // a row of narrow windows (castle lancets, tall casements)
      const n = row ? Math.max(1, Math.floor(L / Math.round(WP.p * wk))) : maxW > 3 && L >= Math.round(28 * wk) ? 2 : 1, each = Math.floor(L / n);
      for (let i = 0; i < n; i++) {
        const w = maxW <= Math.round(3 * wk) ? Math.round(3 * wk) : clamp(each - 4, 3, maxW), a = s + i * each + ((each - w) >> 1);
        fl.wins.push(ax === 'x' ? { ax, x: a, z: fixed, w, sill, h, arch: slit ? 1 : 0 } : { ax, x: fixed, z: a, w, sill, h, arch: slit ? 1 : 0 });
      }
    }
  };
  floors.forEach((fl, f) => {
    for (const r of fl.rooms) {
      if (r.type === 'stairs') { fl.wins.push({ ax: 'x', x: r.x0 + (!K.edge ? 4 : r.x0 === 0 ? 6 : 2), z: D, w: 5, sill: f < F - 1 ? vs(10) : vs(5), h: vs(6) }); continue; }
      if (r.type === 'corr') {
        if (r.x0 === 0) fl.wins.push({ ax: 'z', x: 0, z: zf + 2, w: Math.round(4 * wk), sill: vs(5), h: vs(6) });
        if (r.x1 === W && !(f === 0 && plan.garage)) fl.wins.push({ ax: 'z', x: W, z: zf + 2, w: Math.round(4 * wk), sill: vs(5), h: vs(6) });
        continue;
      }
      if (r.z0 === 0) seg(fl, f, 'x', 0, r.x0 + 1, r.x1 - 1, r.type);
      if (r.z1 === D) seg(fl, f, 'x', D, r.x0 + 1, r.x1 - 1, r.type);
      if (r.x0 === 0) seg(fl, f, 'z', 0, r.z0 + 1, r.z1 - 1, r.type);
      if (r.x1 === W) seg(fl, f, 'z', W, r.z0 + 1, r.z1 - 1, r.type);
    }
  });
  // chalet: on the upper floors the facade windows reach the floor (balcony doors)
  if (K.balc) floors.forEach((fl, f) => { if (f) for (const wn of fl.wins) if (wn.ax === 'x' && wn.z === 0 && wn.h >= vs(6)) { wn.sill = 0; wn.h = vs(11); } });
  return plan;
}

// Wings: rectangular extensions of the main block, one room per storey each, so that houses are L-, T- or U-shaped rather than plain boxes.
// A back wing opens from a room at the garden side, a side wing from the end of the hallway; the bigger the house, the more wings.
// A wing is { side: 'back' | 'left' | 'right', x0, x1, z0, z1 (wall lines, in house coordinates), F (storeys) }.
function addWings(plan, seed, ht) {
  const M = planM(plan), k = M.k, sc = v => Math.round(v * k), R = RNG(seed ^ 0x51ed27), { W, D, F, zf, zc } = plan, fa = W * D * .04 / (k * k), wings = [], K = HTYPES[ht] || HTYPES.cottage, edge = K.edge || 0;   // corners that belong to towers
  // wg: 'none' — a plain block; 'court' — two wings at the garden side with a courtyard between them; 'low' — one-storey wings (stepped cubes)
  const court = K.wg === 'court', n = K.wg === 'none' ? 0 : court ? 2 : fa < 70 ? (R.chance(.45) ? 1 : 0) : fa < 110 ? R.pick([0, 1, 1, 1, 2]) : R.pick([1, 1, 2, 2, 3]);
  const cw = clamp(Math.round(W * .3), sc(14), sc(26)), cd = sc(R.int(18, 26));
  const corr = plan.floors[0].rooms.find(r => r.type === 'corr'), types = R.shuffle(['dining', 'office', 'play', 'gym', 'bed', 'living', 'wardrobe', 'office', 'play']);
  const tall = () => K.wg === 'low' ? 1 : R.chance(.55) ? F : R.int(1, F);
  for (const side of court ? ['back', 'back'] : R.shuffle(['back', 'back', 'left', 'right'])) {
    if (wings.length >= n) break;
    if (side === 'back') {
      const ww = court ? cw : R.int(sc(16), clamp(Math.round(W * .42), sc(16), sc(36))), wd = court ? cd : sc(R.int(12, 22));
      for (const x0 of court ? [edge, W - ww - edge] : R.shuffle([edge, W - ww - edge, R.int(edge + 4, Math.max(edge + 4, W - ww - edge - 4))])) {
        const x1 = x0 + ww;
        if (x0 < edge || x1 > W - edge) continue;
        if (plan.stairs && x0 < plan.stairs.x0 + 13 && x1 > plan.stairs.x0 - 1) continue;
        if (plan.gdoor && x0 < plan.gdoor.x + 8 && x1 > plan.gdoor.x - 3) { if (!court) continue; plan.gdoor.x = clamp((W >> 1) - 2, cw + 3, W - cw - 8); }   // the garden door moves into the courtyard
        if (wings.some(w => w.side === 'back' && x0 < w.x1 + 8 && x1 > w.x0 - 8)) continue;
        // a door on every storey: from a garden-side room that is wide enough along the shared wall
        const doors = [], want = tall(), host = [];
        for (let f = 0; f < want; f++) {
          const r = plan.floors[f].rooms.find(r => r.z1 === D && r.z0 < D && r.type !== 'stairs' && Math.min(r.x1, x1) - Math.max(r.x0, x0) >= 8);
          if (!r || r.type === 'bath' || r.type === 'wc') break;   // nobody walks through a bathroom into a wing
          if (r.type === 'bed' && (x1 - x0 > sc(16) || wd > sc(14))) break;   // a big wing never hangs off a bedroom (only its bathroom or closet does)
          const a = Math.max(r.x0, x0) + 1, b = Math.min(r.x1, x1) - M.dw - 1; doors.push(a + ((b - a) >> 1)); host.push(r.type);
        }
        if (doors.length) { const wg = { side, x0, x1, z0: D, z1: D + wd, F: doors.length, doors }; wg.host = host; wings.push(wg); break; }
      }
    } else {
      const left = side === 'left';
      if ((!left && plan.garage) || (left ? corr.x0 !== 0 : corr.x1 !== W) || D < sc(30) + edge * 2 || wings.some(w => w.side === side)) continue;
      const wl = R.int(sc(16), Math.min(sc(28), D - 4 - edge * 2)), ww = sc(R.int(12, 20)), z0 = clamp(zf - R.int(2, wl - 9), Math.max(2, edge), D - wl - Math.max(2, edge));
      if (z0 > zf - 1 || z0 + wl < zc) continue;
      wings.push({ side, x0: left ? -ww : W, x1: left ? 0 : W + ww, z0, z1: z0 + wl, F: tall(), doors: null });
    }
  }
  const WP = WINS[K.win], wk = M.wk || 1, kv = ((M.fh || FH) - 2) / 13, vs = v => Math.round(v * kv), spec = t => { const v = winSpec(K, t === 'living' || t === 'dining' ? t : 'bed'); return [vs(v[0]), vs(v[1]), Math.round(v[2] * wk), WP.a ? 1 : 0]; };
  wings.forEach((w, wi) => {
    const back = w.side === 'back', left = w.side === 'left';
    for (let f = 0; f < w.F; f++) {
      // a wing room belongs to the room it opens from (42_plan.js privacy): behind a bedroom its bathroom or its dressing room,
      // behind a day room another day room, never a bedroom one has to cross the living room to reach
      const fl = plan.floors[f], hs = w.host && w.host[f], has = t => fl.rooms.some(r => r.type === t), day = ['dining', 'office', 'play', 'gym', 'office'].filter(t => t !== 'dining' || !has('dining'));
      const type = !hs ? types[(wi * 3 + f) % types.length] : hs === 'bed' ? (fl.rooms.filter(r => r.type === 'bath').length < fl.rooms.filter(r => r.type === 'bed').length ? 'bath' : 'wardrobe') : day[(wi * 3 + f) % day.length], [sill, h, maxW, arch] = spec(type);
      // the main block loses the windows that the wing covers; a wing stops below a storey where it would take the last window of a room
      const kept = fl.wins.filter(n => back ? !(n.ax === 'x' && n.z === D && n.x < w.x1 + 2 && n.x + n.w > w.x0 - 2) : !(n.ax === 'z' && n.x === (left ? 0 : W) && n.z < w.z1 + 2 && n.z + n.w > w.z0 - 2));
      if (kept.length < fl.wins.length && fl.rooms.some(r => !r.wing && GR_LIVE[r.type] && fl.wins.some(n => winOf(r, n)) && !kept.some(n => winOf(r, n)))) { w.F = f; break; }
      fl.rooms.push({ type, x0: w.x0, x1: w.x1, z0: w.z0, z1: w.z1, wing: 1 });
      fl.wins = kept;
      fl.doors.push(back ? { ax: 'x', x: w.doors[f], z: D, w: M.dw, h: M.dh, wing: 1 } : { ax: 'z', x: left ? 0 : W, z: zf + 1, w: M.dw, h: M.dh, wing: 1 });
      // windows on the three outer walls: o — the outward direction
      const win = (ax, fixed, a0, a1, o) => { const L = a1 - a0 + 1; if (L < 5) return; const n = WP.p ? Math.max(1, Math.floor(L / Math.round(WP.p * wk))) : L >= Math.round(28 * wk) ? 2 : 1, each = Math.floor(L / n); for (let i = 0; i < n; i++) { const ww = maxW <= Math.round(3 * wk) ? Math.round(3 * wk) : clamp(each - 4, 3, maxW), a = a0 + i * each + ((each - ww) >> 1); fl.wins.push(ax === 'x' ? { ax, x: a, z: fixed, w: ww, sill, h, arch, o } : { ax, x: fixed, z: a, w: ww, sill, h, arch, o }); } };
      if (back) { win('x', w.z1, w.x0 + 2, w.x1 - 2, 1); win('z', w.x0, w.z0 + 2, w.z1 - 2, -1); win('z', w.x1, w.z0 + 2, w.z1 - 2, 1); }
      else { win('z', left ? w.x0 : w.x1, w.z0 + 2, w.z1 - 2, left ? -1 : 1); win('x', w.z0, w.x0 + 2, w.x1 - 2, -1); win('x', w.z1, w.x0 + 2, w.x1 - 2, 1); }
    }
    plan.area += Math.round((w.x1 - w.x0 - 1) * (w.z1 - w.z0 - 1) * .04 * w.F / (k * k));
  });
  for (let i = wings.length - 1; i >= 0; i--) if (!wings[i].F) wings.splice(i, 1);
  // a room the wings took every window from gets one back on a stretch of its outer wall they left free (42_plan.js daylight)
  plan.floors.forEach((fl, f) => {
    const cov = (ax, line, a) => wings.some(w => f < w.F && (ax === 'x' ? line === (w.side === 'back' ? D : -1) && a >= w.x0 - 1 && a <= w.x1 + 1 : (w.side === 'left' ? line === 0 : w.side === 'right' ? line === W : false) && a >= w.z0 - 1 && a <= w.z1 + 1));
    for (const r of fl.rooms) {
      if (r.wing || !GR_LIVE[r.type] || fl.wins.some(n => winOf(r, n))) continue;
      let best = null;
      for (const [ax, line, a0, a1, ok] of [['x', 0, r.x0 + 2, r.x1 - 2, r.z0 === 0], ['x', D, r.x0 + 2, r.x1 - 2, r.z1 === D], ['z', 0, r.z0 + 2, r.z1 - 2, r.x0 === 0], ['z', W, r.z0 + 2, r.z1 - 2, r.x1 === W]]) {
        if (!ok) continue;
        for (let a = a0; a <= a1; a++) { if (cov(ax, line, a) || (f === 0 && ax === 'x' && line === 0 && plan.door && a >= plan.door.x - 2 && a <= plan.door.x + plan.door.w + 1)) continue; let e = a; while (e < a1 && !cov(ax, line, e + 1)) e++; if (!best || e - a > best[3] - best[2]) best = [ax, line, a, e]; a = e; }
      }
      if (best && best[3] - best[2] >= 4) { const [sill, h, maxW, arch] = spec(r.type), L = best[3] - best[2] + 1, ww = Math.min(L - 2, maxW), a = best[2] + ((L - ww) >> 1); fl.wins.push(best[0] === 'x' ? { ax: 'x', x: a, z: best[1], w: ww, sill, h, arch } : { ax: 'z', x: best[1], z: a, w: ww, sill, h, arch }); }
    }
  });
  plan.wings = wings;
  plan.wl = Math.max(0, ...wings.map(w => -w.x0)); plan.wr = Math.max(0, ...wings.map(w => w.x1 - W)); plan.wb = Math.max(0, ...wings.map(w => w.z1 - D));
}

// hint — number of the house type when the type is not set
function genPlan(P, seed, kind, hint) {
  const type = HTYPES[P.type] ? P.type : pickType(P.type, BIO[P.biome], hint == null ? hash2(seed, kind, 71) : hint), T = HTYPES[type];
  const gen = Q => {
    let b = null;
    // the candidates are finished (wings) and graded by the critic of 42_plan.js; the best house wins, not the best fit of areas only
    {
      let bc = 1e9;
      for (let i = 0; i < 40; i++) {
        const p = tryPlan(Q, seed + i * 7919, kind, type, bc); if (!p) continue;
        p.wings = []; p.wl = p.wr = p.wb = 0; if (Q.wings && !p.cabin) addWings(p, seed, type);
        // the critic costs ≥ 0 (42_plan.js GR_COST), so a try whose own penalty is already no better than the best cost cannot win: it is
        // not graded. The same house wins as when every try is graded (tools/plan.test.mjs); the critic ran 40 times a house, ~half the time
        if (p.pen >= bc) continue;
        let siteCost = 0;
        if ((Q.gh | 0) >= 13 && p.floors && p.floors[0]) {
          // Architectural intimacy gradient & garden-vista daylight (non-negative cost >= 0 preserves branch-and-bound):
          let hasGardenDay = false;
          for (const r of p.floors[0].rooms) {
            if (r.z1 < p.D - 1) continue;
            if (r.type === 'living' || r.type === 'dining' || r.type === 'kd') hasGardenDay = true;
            else if (r.type === 'wc' || r.type === 'storage' || r.type === 'laundry') siteCost += 0.35;
          }
          if (!hasGardenDay && p.floors[0].rooms.some(r => r.type === 'living' || r.type === 'dining')) siteCost += 0.45;
        }
        const g = Grade.plan(p), c = p.pen + g.cost / 8 + siteCost; if (c < bc) { bc = c; b = p; b.grade = g.score; }
      }
      if (b) return b;
    }
    for (let i = 0; i < 40; i++) { const p = tryPlan(Q, seed + i * 7919, kind, type, b ? b.pen : Infinity); if (p && (!b || p.pen < b.pen)) b = p; }
    for (let i = 40; !b && i < 300; i++) b = tryPlan(Q, seed + i * 7919, kind, type);
    if (b) { b.wings = []; b.wl = b.wr = b.wb = 0; if (Q.wings && !b.cabin) addWings(b, seed, type); }
    return b;
  };
  let best = T.vil && !P.cabin ? villaPlan(P, seed, kind, type) : null;   // a villa has a generator of its own; when its rooms do not fit, the house is an ordinary block
  if (!best && (P.gh | 0) >= PARTI_GH && T.pl && !P.cabin) best = Parti.plan(P, seed, kind, type);   // a house laid out by a parti (43_parti.js); when it does not fit, the ordinary strips
  // P.area — the target floor area in m²: rooms grow or shrink first, then a big house gets extra rooms
  if (!best && P.area && !P.cabin) {
    let am = 1, extra = 0, err = 1e9;
    for (let it = 0; it < 8; it++) {
      const p = gen(Object.assign({}, P, { am, dk: clamp(Math.sqrt(am), .85, 1.3), extra }));
      if (!p) { if (!extra) break; extra--; continue; }   // too many rooms for one storey
      const e = Math.abs(Math.log(p.area / P.area)); if (e < err) { err = e; best = p; }
      if (e < .06) break;
      const r = P.area / p.area;
      if (r > 1) { if (am < 1.45) am = Math.min(1.5, am * r); else extra += Math.max(1, Math.round((P.area - p.area) / 22)); }
      else if (extra) extra = Math.max(0, extra - Math.max(1, Math.round((p.area - P.area) / 22)));
      else if (am > .72) am = Math.max(.7, am * r); else break;
    }
  }
  if (!best) best = gen(P);
  // a narrow type with many rooms on a tiny area may find no plan at all (seen with real-size stairs): fewer bedrooms, then fewer baths
  for (let Q = P; !best && (Q.beds > 1 || Q.baths > 1);) { Q = Object.assign({}, Q, Q.beds > 1 ? { beds: Q.beds - 1 } : { baths: Q.baths - 1 }); best = gen(Q); }
  const R = RNG(seed ^ 0x9e3779b9);
  best.type = type;
  best.style = STYLES[P.style] ? P.style : T.styles[(kind + (seed & 3)) % T.styles.length];
  best.roof = ROOFS[P.roof] ? P.roof : T.roofs[(kind + (seed >> 2 & 3)) % T.roofs.length];
  best.shutters = R.chance(.55) ? R.pick(['#3f6b4a', '#2f4f6b', '#7a3a30', '#5a4632', '#f1ece0']) : null;
  const st = STYLES[best.style], own = T.styles.includes(best.style);
  best.wallColor = R.pick(st.walls); best.roofColor = R.pick(own && T.rc || st.roofs); best.roofMat = st.rm || MAT.roof;
  if (T.turf && best.roof !== 'flat' && R.chance(T.turf)) { best.roofMat = MAT.grass; best.roofColor = R.pick(['#5aa844', '#4f9a3c', '#6bb04a']); }   // a grass roof
  best.accent = R.pick(['#2f6fb0', '#3f8a6a', '#c8372d', '#3d6a8a', '#e8b83a']);   // painted details: carved surrounds, tiles, flags
  best.wall2 = best.F > 1 && T.w2 && R.chance(T.w2) ? (best.style === 'modern' ? [MAT.siding, R.pick(['#7a5236', '#5e666e', '#a67c52'])] : [MAT.plain, R.pick(['#f1ece0', '#e6dcc6', '#dfe3e0'])]) : null;
  best.bedFloors = R.shuffle(BED_FLOORS.slice());
  return best;
}

// Lots grow the species of the world (33_species.js) at every size. A tree or a bush that fits the dense
// world of the lot is written into it; a taller tree goes to the list `flora` and the land draws it over the lot (Land.trees).
const LOT_T = { at: () => GY }, LOT_SP = { snowy: 'spruce', pine: 'pine', oak: 'oak', maple: 'maple', birch: 'birch', sakura: 'sakura', willow: 'willow', apple: 'apple' };
function lotPlant(w, t, flora) {
  if (flora && t.H > 30) { flora.push(t); return; }
  w.T = LOT_T; const put = (X, Y, Z, id) => { if (w.inb(X, Y, Z) && !w.get(X, Y, Z)) w.put(X, Y, Z, id); };
  if (t.kind) Sp.under(w, t, 0, 0, w.sx - 1, w.sz - 1, put, () => GY); else Sp.draw(w, t, 0, 0, w.sx - 1, w.sz - 1, put); w.T = null;
}
function growTree(w, R, x, z, kind) {
  const B = (m, c) => w.bid(m, c);
  const leaf = (X, Y, Z, id) => { if (w.inb(X, Y, Z) && !w.get(X, Y, Z)) w.put(X, Y, Z, id); };
  if (kind === 'pine') {
    const h = R.int(20, 28), tr = B(MAT.wood, '#5b3d27'), lf = B(MAT.leaves, R.pick(['#2f6b3a', '#2a5f3f', '#3a7a44'])), r0 = R.int(5, 7);
    w.fill(x, GY, z, x + 1, GY + h - 4, z + 1, tr);
    for (let y = 5; y <= h; y++) {
      const r = r0 * (1 - (y - 5) / (h - 4)) + ((y % 4) < 2 ? 1.2 : 0), r2 = r * r;
      for (let dz = -8; dz <= 9; dz++) for (let dx = -8; dx <= 9; dx++) if ((dx - .5) * (dx - .5) + (dz - .5) * (dz - .5) <= r2) leaf(x + dx, GY + y, z + dz, lf);
    }
    return;
  }
  if (kind === 'palm') {
    const h = R.int(16, 24), tr = B(MAT.wood, '#8a6a44'), lf = B(MAT.leaves, R.pick(['#4f9a3c', '#5aa844', '#3f8a3a'])), a0 = R() * TAU, lean = R.range(0, .22);
    let X = x, Z = z;
    for (let y = 0; y <= h; y++) { X = Math.round(x + Math.cos(a0) * lean * y * y / h); Z = Math.round(z + Math.sin(a0) * lean * y * y / h); w.put(X, GY + y, Z, tr); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + R() * .4, L = R.int(6, 8); for (let k = 1; k <= L; k++) { const yy = GY + h + 1 - Math.round(k * k * .09); leaf(X + Math.round(Math.cos(a) * k), yy, Z + Math.round(Math.sin(a) * k), lf); leaf(X + Math.round(Math.cos(a) * k + Math.sin(a) * .6), yy, Z + Math.round(Math.sin(a) * k - Math.cos(a) * .6), lf); } }
    leaf(X, GY + h + 1, Z, lf); if (R.chance(.6)) { const c = B(MAT.plain, '#6b4a2e'); w.put(X + 1, GY + h - 1, Z, c); w.put(X, GY + h - 1, Z + 1, c); }
    return;
  }
  const h = R.int(9, 14);
  const tr = B(MAT.wood, kind === 'birch' ? '#e8e4d8' : '#6b4a2e');
  const lf = B(MAT.leaves, kind === 'sakura' ? R.pick(['#f4a6c8', '#f7b9d2']) : kind === 'birch' ? '#8fc75a' : kind === 'maple' ? R.pick(['#d9772b', '#c8502c', '#e2a33a']) : R.pick(['#4f9a3c', '#5aa844', '#3f8a3a', '#6bb04a']));
  const fruit = B(MAT.plain, '#e43b44');
  w.fill(x, GY, z, x + 1, GY + h, z + 1, tr);
  const rx = R.int(5, 8), ry = R.int(4, 6), cy = GY + h + ry - 2;
  for (let dy = -ry; dy <= ry; dy++) for (let dz = -rx; dz <= rx + 1; dz++) for (let dx = -rx; dx <= rx + 1; dx++) {
    const d = (dx - .5) * (dx - .5) / (rx * rx) + dy * dy / (ry * ry) + (dz - .5) * (dz - .5) / (rx * rx);
    if (d < 1 - R() * .3) leaf(x + dx, cy + dy, z + dz, kind === 'apple' && d > .55 && R.chance(.05) ? fruit : lf);
  }
}

// the stairs of a storey (see stairOf), shared with villas: x0 — the stairwell, a0 / b0 — the first and the second flight, mid — the wall between them,
// ze — the end of the stairwell the landing stands at; the second flight comes out sd cells before it
function stairRun(hf, fy, S, x0, a0, b0, mid, ze, stepId, inner) {
  const { n1, n2, t, sd, s1 } = S, fh = n1 + n2 + 2;
  for (let k = 1; k <= n1; k++) { const z = ze - s1 + (k - 1) * t; hf(a0, fy + Math.max(1, k - 1), z, a0 + 4, fy + k, z + t - 1, stepId); }
  hf(x0 + 1, fy + n1, ze - 5, x0 + 11, fy + n1 + 1, ze - 1, stepId);
  for (let k = n1 + 2; k < fh; k++) { const z = ze - 6 - (k - n1 - 2) * t; hf(b0, fy + k - 1, z - t + 1, b0 + 4, fy + k, z, stepId); }
  hf(mid, fy + 1, ze - sd + 1, mid, fy + fh + 4, ze - 6, inner);
}
// the hole in the slab at fy over the stairs below: over the first flight from its foot, over the second one with its top step left whole
function stairHole(hf, fy, S, a0, b0, mid, ze) { const { t, sd, s1 } = S; hf(a0, fy - 1, ze - s1, a0 + 4, fy, ze - 1, 0); hf(b0, fy - 1, ze - sd + t, b0 + 4, fy, ze - 1, 0); hf(b0, fy, ze - sd, b0 + 4, fy, ze - sd + t - 1, 0); hf(mid, fy - 1, ze - 5, mid, fy, ze - 1, 0); }
// the railing along the hole on the top storey
function stairRail(hf, fy, a0, z, rail) { for (let x = a0; x <= a0 + 4; x += 2) hf(x, fy + 1, z, x, fy + 4, z, rail); hf(a0, fy + 4, z, a0 + 4, fy + 4, z, rail); }
