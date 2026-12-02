// ---------- house generator: layout → 20 cm blocks ----------
const FH = 15;   // storey height in cells (3 m: 13 clear cells + ceiling + floor)
const GY = 10;   // ground level (top of the grass)
// Interior metrics, measured against the body: the player is 8.6 cells tall with the eyes at 8 and collides as a 1.6-cell column (70_walk.js PH, EYE, PW),
// a person is 3 cells wide with the arms (PPL, see tools/seats.test.mjs). The old metrics were real-life ones (a 1.2 m hallway, 1 m doors),
// which feel cramped through a camera. Houses made since GENV.gh 2 are about 25% roomier: k — the linear factor of rooms and room depths (×1.56 in area),
// cw — the hallway (1.2 → 1.6 m, 2.7 bodies: two people pass), hw — the entrance hall, g — the gallery of a villa, dw × dh — a door (1.0 × 2.2 → 1.2 × 2.4 m,
// two bodies wide; the ceiling is 2.6 m), door / glass — the library items that fill such a door. The stairs keep their 1 m flights.
// The floor area the player picks stays the nominal one: plan.area counts cells / k².
// Houses made since GENV.gh 5 (HM_XL) are 50% bigger again in all three directions, so that the furniture looks in place: rooms ×1.875 against the old
// ones (×3.5 in area), a 2.4 m hallway, fh — a storey of 21 cells (3.8 m clear instead of 2.6 m) with stairs of more steps, windows ×1.5 (wk across, by fh up).
// The doors keep their size: a 2.4 m door under a 3.8 m ceiling is a real one.
// Houses made since GENV.gh 6 (HM_REAL) are true to the scale of the person (1.75 m tall, 0.6 m wide as drawn) and of the furniture, which is
// drawn to real sizes (a double bed 1.8 × 2.2 m, a 2.2 m sofa, a 0.75 m table): rooms ×1.2 of the old real-size ones (the person is drawn a
// little wider than a real one), a 1.6 m hallway, 1.0 × 2.2 m door openings (a 0.9 × 2.1 m leaf in its frame), a storey of 17 cells (3.0 m clear)
// and stairs of real steepness: st — the tread of a step, 2 cells (20 cm risers on 40 cm treads, about 27°; one-cell treads made a 45° ladder of them)
const HM_OLD = { k: 1, cw: 6, hw: 10, g: 7, dw: 5, dh: 11, door: 'door', glass: 'door_glass', fh: 15, wk: 1 }, HM_NEW = { k: 1.25, cw: 8, hw: 12, g: 9, dw: 6, dh: 12, door: 'door_w', glass: 'door_glass_w', fh: 15, wk: 1 };
const HM_XL = { k: 1.875, cw: 12, hw: 18, g: 13, dw: 6, dh: 12, door: 'door_w', glass: 'door_glass_w', fh: 21, wk: 1.5 };
const HM_REAL = { k: 1.2, cw: 8, hw: 12, g: 9, dw: 5, dh: 11, door: 'door', glass: 'door_glass', fh: 17, wk: 1, st: 2 };
// Since GENV.gh 7 (HM_R7, build/scale.mjs): door openings 1.2 × 2.4 m, 1.0 × 2.2 m clear inside the frame (widths are ×1.15 of real, as the
// person is drawn 0.6 m wide), and a garage a 2.1 m tall van gets into: ga — the garage, w × d cells outside, h — its wall, di — the door
// inset from each side wall, dh — the door height (old garages: a door 2.6 × 2.0 m, now 3.0 × 2.4 m)
const HM_R7 = Object.assign({}, HM_REAL, { dw: 6, dh: 12, door: 'door_w', glass: 'door_glass_w', ga: { w: 18, d: 30, h: 14, di: 2, dh: 12 } });
const GA0 = { w: 18, d: 30, h: 12, di: 3, dh: 10 };
const houseM = P => (P && P.gh | 0) >= 7 ? HM_R7 : (P && P.gh | 0) >= 6 ? HM_REAL : (P && P.gh | 0) >= 5 ? HM_XL : (P && P.gh | 0) >= 2 ? HM_NEW : HM_OLD;
const outM = P => (P.gl | 0) >= 6 ? HM_R7 : (P.gl | 0) >= 5 ? HM_REAL : (P.gl | 0) >= 4 ? HM_XL : (P.gl | 0) >= 2 ? HM_NEW : HM_OLD;   // outM — the outbuildings of a lot
// the stairs of a storey fh cells tall: two flights 5 cells wide with a landing at the end ze of the stairwell (12 cells wall to wall across).
// The first flight climbs n1 steps of one cell, the landing one more, the second flight (n2 steps) the rest; t — the tread of a step in cells.
// sd — the depth of the stairwell (where the second flight comes out), s1 — where the first flight starts, both counted back from the landing end.
// Treads of one cell keep the old rule n1 = (fh - 3) >> 1 (old houses stay the same blocks)
const stairOf = (fh, t = 1) => { const n1 = t > 1 ? (fh - 2) >> 1 : (fh - 3) >> 1, n2 = fh - n1 - 2; return { n1, n2, t, sd: n2 * t + 5, s1: n1 * t + 5 }; };
const stairM = plan => stairOf(fhOf(plan), (plan.hm || HM_OLD).st || 1);
const fhOf = plan => (plan.hm || HM_OLD).fh || FH;
const planM = plan => plan.hm || HM_OLD;
// a window n in a wall of room r; GR_LIVE — the rooms one lives in (they need daylight, 42_plan.js)
const winOf = (r, n) => n.ax === 'x' ? (n.z === r.z0 || n.z === r.z1) && n.x < r.x1 && n.x + n.w > r.x0 + 1 : (n.x === r.x0 || n.x === r.x1) && n.z < r.z1 && n.z + n.w > r.z0 + 1;
const GR_LIVE = { bed: 1, living: 1, dining: 1, kitchen: 1, office: 1, play: 1, gym: 1 };
// gh 8: the widest a service room grows along its strip, in cells of HM_OLD (× k)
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
  // the rooms of a Gulf villa (41_villa.js, GENV.gh 9): the reception room for guests by the entrance, the room of a live-in helper by the kitchen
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
// big / small — trees of the garden when the biome does not insist, fence — fence colour.
const NORTH_T = [['pine', 'pine', 'birch', 'oak', 'maple'], ['pine', 'birch', 'birch', 'apple', 'apple', 'oak']], SOUTH_T = [['oak', 'oak', 'pine', 'willow'], ['palm', 'oak', 'apple', 'apple', 'pine']];
const EAST_T = [['sakura', 'sakura', 'maple', 'pine', 'willow'], ['sakura', 'maple', 'pine']], TROPIC_T = [['oak', 'willow', 'oak'], ['palm', 'palm', 'palm', 'oak']];
const HT = (g, e, n, cul, styles, roofs, o) => Object.assign({ g, e, n, cul, styles, roofs, win: 'std', ov: 2, sl: .5 }, o);
const HTYPES = {
  cottage: HT('west', '🏡', tr('Коттедж', 'Cottage'), 'west', ['brick', 'wood', 'brick', 'wood'], ['gable', 'hip', 'gable', 'hip'], { w2: .4, shut: 1, flow: 1, chim: 'brick' }),
  tudor: HT('west', '🌹', tr('Фахверк', 'Half-timbered house'), 'west', ['timber'], ['gable'], { sl: .8, win: 'case', fr: 'half', gx: 1, xg: [2, 7], flow: 1, chim: 'brick', th: [1, 4, 0] }),
  french: HT('west', '⚜️', tr('Мансардный дом', 'Mansard house'), 'west', ['stucco', 'modern', 'stucco'], ['mansard'], { ov: 1, win: 'tall', dorm: 1, quoin: 1, bal: 1, chim: 'brick', rc: ['#4a5560', '#3d4650', '#5a5f68', '#39424d'], th: [4, 5, 1] }),
  dutch: HT('west', '🌷', tr('Голландский дом', 'Dutch gable house'), 'west', ['brick'], ['gable'], { sl: .9, cap: 22, gz: 1, dk: 1.3, wg: 'none', win: 'tall', stepg: 1, shut: '#2f5a3a', flow: 1, chim: 'brick', th: [4, 0, 1] }),
  castle: HT('west', '🏰', tr('Замок', 'Castle'), 'castle', ['stone'], ['flat'], { win: 'slit', par: 'batt', tw: [[0, 0], [1, 0], [0, 1], [1, 1]], edge: 9, portal: 1, pad: 7, fence: [MAT.stone, '#8a8680'], th: [1, 4] }),
  manor: HT('west', '🏛️', tr('Усадьба', 'Manor'), 'west', ['stucco', 'modern', 'stucco'], ['hip'], { sl: .4, win: 'tall', cols: 1, wg: 'none', dk: .8, xg: [1, 5], chim: 'brick', rc: ['#5b6a5a', '#4a5560', '#7c3d33', '#575e68'], th: [4, 5, 1] }),
  chalet: HT('north', '🏔️', tr('Шале', 'Chalet'), 'alpine', ['log'], ['gable'], { ov: 5, sl: .45, gz: 1, base: 1, balc: 1, shut: '#3f6b4a', flow: 2, chim: 'rough', big: NORTH_T[0], th: [1, 0, 2] }),
  nordic: HT('north', '🦌', tr('Скандинавский дом', 'Nordic house'), 'nordic', ['falu'], ['gable'], { sl: .7, cb: 1, gx: 1, wg: 'none', dk: .72, turf: .35, chim: 'brick', big: NORTH_T[0], small: NORTH_T[1], th: [2, 0] }),
  izba: HT('north', '🪵', tr('Изба', 'Izba'), 'slavic', ['log'], ['gable'], { ov: 3, sl: .8, cap: 20, gz: 1, dk: 1.15, wg: 'none', win: 'small', nal: 1, barge: 1, okh: 1, kryl: 1, chim: 'white', big: NORTH_T[0], small: NORTH_T[1], th: [1, 5, 2] }),
  terem: HT('north', '🪆', tr('Терем', 'Terem'), 'slavic', ['log'], ['hip'], { ov: 3, sl: 1.1, win: 'small', cap: 28, nal: 1, onion: 1, kryl: 1, xg: [2, 6], rc: ['#3f6a52', '#8a2f2a', '#2f5f8a', '#5a3a2c'], big: NORTH_T[0], small: NORTH_T[1], th: [1, 4] }),
  medit: HT('south', '🫒', tr('Средиземноморский дом', 'Mediterranean house'), 'medit', ['stucco'], ['hip', 'gable', 'hip'], { sl: .3, win: 'arch', shut: 1, flow: 1, ver: 'arch', belv: 1, big: SOUTH_T[0], small: SOUTH_T[1], th: [1, 5, 0] }),
  greek: HT('south', '🏺', tr('Кикладский дом', 'Cycladic house'), 'medit', ['white'], ['flat'], { win: 'small', par: 'plain', wg: 'low', shut: '#2f6fb0', dome: 1, stair: 1, pad: 6, big: SOUTH_T[0], small: SOUTH_T[1], fence: [MAT.plain, '#f4f1ea'], th: [0, 2] }),
  riad: HT('south', '🕌', tr('Риад', 'Riad'), 'arab', ['stucco', 'clay', 'stucco'], ['flat'], { win: 'arch', par: 'merlon', wg: 'court', penth: 'tower', tiles: 1, lamp: '#ffb84a', big: SOUTH_T[0], small: SOUTH_T[1], th: [1, 4] }),
  adobe: HT('south', '🌵', tr('Пуэбло', 'Adobe house'), 'adobe', ['clay'], ['flat'], { win: 'small', par: 'adobe', wg: 'low', penth: 'room', vigas: 1, ver: 'post', big: SOUTH_T[0], small: SOUTH_T[1], fence: [MAT.plain, '#cfa878'], th: [1, 0] }),
  japan: HT('asia', '⛩️', tr('Минка', 'Minka'), 'japan', ['paper'], ['hip'], { ov: 5, dk: .88, win: 'shoji', fr: 'post', up: 1, iri: 1, ridge: 1, eng: 1, band: 1, gate: 1, pad: 5, big: EAST_T[0], small: EAST_T[1], fence: [MAT.wood, '#5a4632'], th: [2, 0] }),
  china: HT('asia', '🏮', tr('Китайский дом', 'Chinese house'), 'china', ['grey'], ['hip'], { ov: 5, win: 'shoji', fr: 'post', fc: '#a8322a', wg: 'court', up: 2, ridge: 1, eng: 1, band: 1, lamp: '#ff5a3a', pad: 5, big: EAST_T[0], small: EAST_T[1], fence: [MAT.brick, '#8a8c8e'], th: [1, 4] }),
  tropic: HT('asia', '🌴', tr('Бунгало', 'Bungalow'), 'tropic', ['bamboo'], ['hip'], { ov: 5, sl: .9, cap: 26, wg: 'none', eng: 1, band: 1, fc: '#6e4a2e', pad: 5, big: TROPIC_T[0], small: TROPIC_T[1], fence: [MAT.wood, '#a47b52'], th: [2, 0, 5] }),
  gadang: HT('asia', '🐃', tr('Румах-гаданг', 'Rumah gadang'), 'tropic', ['carved'], ['saddle'], { ov: 3, sl: .8, fr: 'post', fc: '#e8c860', big: TROPIC_T[0], small: TROPIC_T[1], fence: [MAT.wood, '#7a3a2a'], th: [1, 5] }),
  villa: HT('new', '🏙️', tr('Вилла', 'Villa'), 'modern', ['modern'], ['flat'], { w2: .7, win: 'wide', par: 'glass', mull: 1, ov: 3, th: [3, 2, 0], vil: { pt: { bar: 3, ell: 3, court: 2, aitch: 2, atrium: 1.5, cross: 4 }, cant: .6, pil: .6, bold: 1 } }),
  barnhouse: HT('new', '⬛', tr('Барнхаус', 'Barnhouse'), 'modern', ['dark'], ['gable'], { ov: 0, sl: .9, cap: 20, dk: .88, wg: 'none', win: 'wide', gglass: 1, mull: 1, th: [3, 2] }),
  farm: HT('new', '🚜', tr('Фермерский дом', 'Farmhouse'), 'west', ['falu', 'wood', 'falu'], ['gambrel'], { ov: 1, gz: 1, cb: 1, ver: 'post', rail: 1, flow: 1, chim: 'brick', th: [0, 1, 5] }),
  victorian: HT('new', '🎩', tr('Викторианский дом', 'Victorian house'), 'west', ['pastel'], ['gable'], { sl: .9, win: 'tall', cb: 1, gx: 1, xg: [1, 9], tw: [[0, 0]], edge: 9, ver: 'post', rail: 1, chim: 'brick', th: [4, 5, 1] }),
  // villas: the plan is composed of bars around outdoor rooms (41_villa.js); vil — the partis the seed picks from, the glazing, the loggia
  patio: HT('south', '⛲', tr('Вилла с патио', 'Patio villa'), 'medit', ['stucco'], ['hip'], { sl: .3, win: 'arch', shut: 1, flow: 1, ver: 'arch', big: SOUTH_T[0], small: SOUTH_T[1], th: [1, 5, 0], vil: { pt: { court: 4, atrium: 4, ell: 2, aitch: 1 }, gl: 'arch', log: 'arch', cant: 0 } }),
  pavilion: HT('asia', '🏝️', tr('Тропическая вилла', 'Tropical villa'), 'tropic', ['bamboo'], ['hip'], { ov: 4, sl: .8, cap: 13, wg: 'none', fc: '#6e4a2e', pad: 5, big: TROPIC_T[0], small: TROPIC_T[1], fence: [MAT.wood, '#a47b52'], th: [2, 0, 5], vil: { pt: { court: 4, ell: 3, aitch: 2, bar: 2 }, gl: 'open', log: 'post', cant: .3 } }),
  // since GENV.gh 9 (gh — the first generator that knows the type: the seed never picks it for an older house). The villa of Dubai and the Gulf:
  // a flat roof behind a parapet, glass to the court and the pool, a screen of mashrabiya before the street face, a majlis for the guests by the
  // entrance with a door of its own, the maid's room with a shower behind the kitchen, a garage, a solid wall round the lot (41_villa.js gulf)
  gulf: HT('south', '🌇', tr('Дубайская вилла', 'Dubai villa'), 'arab', ['sand'], ['flat'], { gh: 9, w2: .7, win: 'wide', par: 'gulf', mull: 1, ov: 1, big: SOUTH_T[0], small: ['palm', 'palm', 'palm', 'oak'], fence: [MAT.plain, '#e4d2b2'], th: [1, 4, 0], vil: { pt: { court: 3, atrium: 3, ell: 2, bar: 1.5, aitch: 1 }, cant: .35, pil: .15, bold: 1, gulf: 1 } }),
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
// gh — the house generator version (GENV.gh): since 3 the villas of 41_villa.js are no longer one type in twenty-two. When the seed picks the type
// (want = 'any') a good part of the houses are villas: mostly the modern one with its bold moves, a patio villa in the south, a tropical one in the tropics
const VIL_FAM_ = [['villa', () => 4], ['patio', b => HG_BIO.south[b] * .5], ['pavilion', b => HG_BIO.asia[b] * .4], ['gulf', b => Math.max(0, HG_BIO.south[b] - 2) * 1.2]];   // the Dubai villa: the desert and the savanna only
// a type that came with a later generator (gh) is not there for an older one: the older houses pick among the very same types as before
const htOf = (gh, ids) => ids.filter(k => !(HTYPES[k].gh > (gh | 0)));
function pickType(want, bio, h, gh) {
  const VIL_FAM = VIL_FAM_.filter(v => !(HTYPES[v[0]].gh > (gh | 0)));
  const pv = (gh | 0) < 3 ? 0 : want === 'any' || want == null ? .45 : want === 'new' ? .55 : 0;
  if (h < pv) { const wt = VIL_FAM.map(([, f]) => f(bio | 0)), tot = wt.reduce((a, b) => a + b, 0); let p = h / pv * tot, i = 0; while (i < wt.length - 1 && p >= wt[i]) p -= wt[i++]; return VIL_FAM[i][0]; }
  if (pv) h = (h - pv) / (1 - pv);
  let g = want; if (!HGROUPS[g]) [g, h] = pickGroup(bio, h);
  const ids = htOf(gh, HGROUPS[g].ids); return ids[Math.min(ids.length - 1, Math.floor(h * ids.length))];
}
// lot ground per biome (the same colours as the landscape around)
const LOT_GROUND = [[MAT.grass, '#62b046'], [MAT.plain, '#f2f5f9'], [MAT.sand, '#e0d0a0'], [MAT.grass, '#3fa83c'], [MAT.grass, '#9aa843'], [MAT.grass, '#86c765'], [MAT.grass, '#b3a94a'], [MAT.grass, '#4f7a3c'], [MAT.grass, '#8f6aa0']];
const BED_FLOORS = [[MAT.wood, '#c9a273'], [MAT.wood, '#dcc09a'], [MAT.fabric, '#b9a9c9'], [MAT.fabric, '#9fb8a0'], [MAT.wood, '#9a7250'], [MAT.fabric, '#d9b9a8']];

// rooms share a wall along x (in one strip; an "end" room borders both strips)
const planAdj = (a, b) => (a.x1 === b.x0 || b.x1 === a.x0) && (a.col || b.col || a.z0 === b.z0);
function tryPlan(P, seed, kind, ht, cut = Infinity) {
  // P.cabin — a garden house: one storey, a small living room, a kitchenette, a bedroom and a toilet.
  // P.am / P.dk / P.extra — room area and depth multipliers and extra rooms: genPlan tunes them to reach the target house area
  const cabin = !!P.cabin, R = RNG(seed), F = cabin ? 1 : P.floors, G8 = (P.gh | 0) >= 8, dk = cabin ? .78 : (P.dk || 1) * ((HTYPES[ht] || {}).dk || 1);   // dk of a type: a deep narrow house or a long shallow one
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
  if (G8) for (let f = 1; f < F; f++) if (bedsOn[f] && !bathsOn[f]) bathsOn[f] = 1;   // gh 8: every storey with bedrooms has a bathroom of its own (42_plan.js wetfloor)
  for (let f = 0; f < F; f++) {
    for (let i = 0; i < bedsOn[f]; i++) i === 0 ? add(f, 'bed', 380, 470, 14) : add(f, 'bed', 280, 350, 13);
    for (let i = 0; i < bathsOn[f]; i++) bedsOn[f] ? add(f, 'bath', 150, 200, 9) : add(f, 'wc', 70, 95, 6);
  }
  if (!cabin) {
    if (R.chance(.35)) add(0, 'dining', 260, 340, 12);
    if (G8 && F > 1 && !prog[0].some(r => r.type === 'wc' || r.type === 'bath')) add(0, 'wc', 70, 95, 6);   // gh 8: a toilet by the living rooms (42_plan.js guestwc)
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
  if (hasCol && G8) cx = Math.max(cx, Math.ceil((D - 1) / 2) + 1);   // gh 8: a room through the whole depth is at most twice as long as wide (no pencil case)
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
    // gh 8: the zones of a house. The day rooms (living, dining, kitchen) are one run along the garden, in the order living – dining – kitchen,
    // so they open into each other; the rest fills the street side and what is left (42_plan.js kitchen, privacy)
    const PUB = { living: 0, dining: 1, kitchen: 2 }, run = G8 && f === 0 ? rs.filter(r => r.type in PUB).sort((a, b) => PUB[a.type] - PUB[b.type]) : [];
    // a living room through the whole depth (an end room) heads the run: the run starts at its wall, dining first
    const head = G8 && f === 0 && hasCol && cols[0].type === 'living'; let garden = run.length > (head ? 0 : 1) ? bins.filter(bn => bn.s === 'b').sort((a, b) => (head ? (a.x0 === xa) - (b.x0 === xa) : 0) || (b.x1 - b.x0) - (a.x1 - a.x0))[0] : null;
    if (head && garden && garden.x0 !== xa) garden = null;
    const runW = run.reduce((a, r) => a + r.minW + 1, 0);
    if (G8 && !head && run.length > 1 && !(garden && runW <= garden.x1 - garden.x0)) garden = bins.filter(bn => runW <= bn.x1 - bn.x0).sort((a, b) => (b.s === 'b') - (a.s === 'b') || (b.x1 - b.x0) - (a.x1 - a.x0))[0] || null;   // too narrow behind the stairs: the run looks at the street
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
    // gh 8: a bathroom, a toilet, a closet do not grow without end (a 36 m² bathroom is a waste): a bin of such rooms only gets a spare room
    // one lives in too (a study, a playroom), which takes the rest
    // gh 8: and a room one lives in stays between half and twice the depth of its strip wide (no pencil case either way)
    const LIVE = GR_LIVE, capOf = (r, dep) => !G8 ? 1e9 : HM_MAXW[r.type] ? Math.round(HM_MAXW[r.type] * k) : LIVE[r.type] ? 2 * dep - 1 : 1e9, cap = r => capOf(r, r._dep || 99);
    if (G8) for (const bn of bins) for (const r of bn.rooms) { r._dep = bn.dep - 1; if (LIVE[r.type]) r.minW = Math.max(r.minW, Math.ceil((bn.dep - 1) / 2)); }
    if (G8) for (const bn of bins) {
      const tot = bn.x1 - bn.x0 - bn.rooms.length; let cs = 0; for (const r of bn.rooms) cs += cap(r);
      if (cs < tot - Math.round(10 * k)) { const t = (f ? ['office', 'play', 'gym'] : ['office', 'play', 'gym']).find(t => !rooms.some(q => q.type === t) && !bins.some(b => b.rooms.some(q => q.type === t))) || 'office'; bn.rooms.push({ type: t, area: Math.round((tot - cs) * bn.dep), minW: Math.round(9 * k) }); pen += .3; }
    }
    for (const bn of bins) {
      const n = bn.rooms.length, tot = bn.x1 - bn.x0 - n; let need = 0, wsum = 0;
      for (const r of bn.rooms) { need += r.minW; wsum += r.area; }
      if (need > tot) return null;
      if (bn.run) { const rn = bn.rooms.filter(r => r.type in PUB), ot = R.shuffle(bn.rooms.filter(r => !(r.type in PUB))); bn.rooms = bn.run === 2 || R.chance(.5) ? rn.concat(ot) : ot.concat(rn); }   // the run stays whole, the others at one end
      else R.shuffle(bn.rooms);
      // gh 8: a bathroom upstairs goes to the end of its strip that stands over a wet room of the ground floor (one stack of pipes)
      if (G8 && f > 0) for (const t of ['bath', 'wc']) {
        const i = bn.rooms.findIndex(r => r.type === t); if (i < 0 || bn.rooms.length < 2) continue;
        const z0 = bn.s === 'f' ? 0 : zc, wet = floors[0].rooms.filter(q => (q.type === 'bath' || q.type === 'wc' || q.type === 'kitchen' || q.type === 'laundry') && q.z0 === z0), w = bn.rooms[i].minW + 2;
        const over = (a, b) => wet.some(q => q.x0 < b - 1 && a < q.x1 - 1), r = bn.rooms.splice(i, 1)[0];
        if (over(bn.x0, bn.x0 + w)) bn.rooms.unshift(r); else if (over(bn.x1 - w, bn.x1)) bn.rooms.push(r); else bn.rooms.splice(i, 0, r);
      }
      const extra = tot - need, tgt = bn.rooms.map(r => Math.max(0, tot * r.area / wsum - r.minW)), ts = tgt.reduce((a, b) => a + b, 0) || 1;
      let given = 0, cum = 0, x = bn.x0;
      // gh 8: the extra width is poured in by the same shares, but a capped room is full at its cap and the rest goes on to the others
      let gw = null;
      if (G8) {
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
  if (k !== 1) plan.hm = M;

  // --- doors ---
  floors.forEach((fl, f) => {
    for (const r of fl.rooms) {
      const iw = r.x1 - r.x0 - 1;
      if (r.type === 'corr') continue;
      if (r.col) { const open = f === 0; fl.doors.push({ ax: 'z', x: r.x0 === 0 ? r.x1 : r.x0, z: zf + 1, w: open ? M.dw + 1 : M.dw, h: open ? oh : M.dh }); continue; }
      const z = r.z0 === 0 ? zf : zc;
      if (r.type === 'hall' || r.type === 'stairs') { fl.doors.push({ ax: 'x', x: r.x0 + 1, z, w: iw, h: oh }); continue; }
      const pub = f === 0 && (r.type === 'living' || r.type === 'dining' || (r.type === 'kitchen' && (R.chance(.6) || G8)));   // gh 8: the kitchen always opens wide (to the living room across the hallway)
      if (pub && iw >= 9) fl.doors.push({ ax: 'x', x: r.x0 + 2, z, w: iw - 2, h: oh });
      else { const w = Math.min(M.dw, iw), x = iw >= 9 ? (R.chance(.5) ? r.x0 + 2 : r.x1 - 1 - w) : r.x0 + 1 + ((iw - w) >> 1); fl.doors.push({ ax: 'x', x, z, w, h: M.dh }); }
    }
  });
  floors.forEach((fl, f) => {
    const pub = t => t === 'living' || t === 'dining' || t === 'kitchen'; let suite = false;
    for (const a of fl.rooms) for (const b of fl.rooms) {
      if (a === b || a.x1 !== b.x0 || !planAdj(a, b)) continue;
      const s = a.col ? b : b.col ? a : a;   // in depth the opening stays within the smaller of the two rooms
      if (f === 0 && pub(a.type) && pub(b.type) && a.type !== b.type && (R.chance(.8) || G8)) { fl.doors.push({ ax: 'z', x: a.x1, z: s.z0 + 3, w: s.z1 - s.z0 - 5, h: oh }); a.open = b.open = 1; }   // open plan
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
function addWings(plan, seed, ht, G8) {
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
          if (!r || (G8 && (r.type === 'bath' || r.type === 'wc'))) break;   // gh 8: nobody walks through a bathroom into a wing
          if (G8 && r.type === 'bed' && (x1 - x0 > sc(16) || wd > sc(14))) break;   // gh 8: a big wing never hangs off a bedroom (only its bathroom or closet does)
          const a = Math.max(r.x0, x0) + 1, b = Math.min(r.x1, x1) - M.dw - 1; doors.push(a + ((b - a) >> 1)); host.push(r.type);
        }
        if (doors.length) { const wg = { side, x0, x1, z0: D, z1: D + wd, F: doors.length, doors }; if (G8) wg.host = host; wings.push(wg); break; }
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
      // gh 8: a wing room belongs to the room it opens from (42_plan.js privacy): behind a bedroom its bathroom or its dressing room,
      // behind a day room another day room, never a bedroom one has to cross the living room to reach
      const fl = plan.floors[f], hs = w.host && w.host[f], has = t => fl.rooms.some(r => r.type === t), day = ['dining', 'office', 'play', 'gym', 'office'].filter(t => t !== 'dining' || !has('dining'));
      const type = !G8 || !hs ? types[(wi * 3 + f) % types.length] : hs === 'bed' ? (fl.rooms.filter(r => r.type === 'bath').length < fl.rooms.filter(r => r.type === 'bed').length ? 'bath' : 'wardrobe') : day[(wi * 3 + f) % day.length], [sill, h, maxW, arch] = spec(type);
      // the main block loses the windows that the wing covers; gh 8: a wing stops below a storey where it would take the last window of a room
      const kept = fl.wins.filter(n => back ? !(n.ax === 'x' && n.z === D && n.x < w.x1 + 2 && n.x + n.w > w.x0 - 2) : !(n.ax === 'z' && n.x === (left ? 0 : W) && n.z < w.z1 + 2 && n.z + n.w > w.z0 - 2));
      if (G8 && kept.length < fl.wins.length && fl.rooms.some(r => !r.wing && GR_LIVE[r.type] && fl.wins.some(n => winOf(r, n)) && !kept.some(n => winOf(r, n)))) { w.F = f; break; }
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
  if (G8) for (let i = wings.length - 1; i >= 0; i--) if (!wings[i].F) wings.splice(i, 1);
  // gh 8: a room the wings took every window from gets one back on a stretch of its outer wall they left free (42_plan.js daylight)
  if (G8) plan.floors.forEach((fl, f) => {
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
  const type = HTYPES[P.type] ? P.type : pickType(P.type, BIO[P.biome], hint == null ? hash2(seed, kind, 71) : hint, P.gh), T = HTYPES[type];
  const gen = Q => {
    let b = null;
    // gh 8: the candidates are finished (wings) and graded by the critic of 42_plan.js; the best house wins, not the best fit of areas only
    if ((Q.gh | 0) >= 8) {
      let bc = 1e9;
      for (let i = 0; i < 40; i++) {
        const p = tryPlan(Q, seed + i * 7919, kind, type, bc); if (!p) continue;
        p.wings = []; p.wl = p.wr = p.wb = 0; if (Q.wings && !p.cabin) addWings(p, seed, type, true);
        // the critic costs ≥ 0 (42_plan.js GR_COST), so a try whose own penalty is already no better than the best cost cannot win: it is
        // not graded. The same house wins as when every try is graded (tools/plan.test.mjs); the critic ran 40 times a house, ~half the time
        if (p.pen >= bc) continue;
        const g = Grade.plan(p), c = p.pen + g.cost / 8; if (c < bc) { bc = c; b = p; b.grade = g.score; }
      }
      if (b) return b;
    }
    for (let i = 0; i < 40; i++) { const p = tryPlan(Q, seed + i * 7919, kind, type, b ? b.pen : Infinity); if (p && (!b || p.pen < b.pen)) b = p; }
    for (let i = 40; !b && i < 300; i++) b = tryPlan(Q, seed + i * 7919, kind, type);
    if (b) { b.wings = []; b.wl = b.wr = b.wb = 0; if (Q.wings && !b.cabin) addWings(b, seed, type, (Q.gh | 0) >= 8); }
    return b;
  };
  let best = T.vil && !P.cabin ? villaPlan(P, seed, kind, type) : null;   // a villa has a generator of its own; when its rooms do not fit, the house is an ordinary block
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
  // a narrow type with many rooms on a tiny area may find no plan at all (seen with real-size stairs, HM_REAL): fewer bedrooms, then fewer baths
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

// Lots made since GENV.gl 1 grow the species of the world (33_species.js) at every size. A tree or a bush that fits the dense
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

// a majestic tree: a thick trunk with roots, branches and a crown of several "clouds". rad — crown radius in cells.
// Returns { h — height above the ground, c — leaf colour, r — radius } for the simplified view from afar.
const BIG_TREES = {
  oak: ['#5b3d27', ['#3f8a3a', '#4f9a3c', '#357a36']], maple: ['#4f3524', ['#d9772b', '#c8502c', '#e2a33a']], birch: ['#e8e4d8', ['#8fc75a', '#a4d468', '#7ab650']],
  sakura: ['#5a3a30', ['#f4a6c8', '#f7b9d2', '#ee8fb8']], willow: ['#5e4a2e', ['#7fae4a', '#93bd58', '#6f9e40']], pine: ['#4e3524', ['#2f6b3a', '#2a5f3f', '#3a7a44']],
  snowy: ['#4e3524', ['#2f6b3a', '#eef3f7', '#3a7a44']],
};
function bigTree(w, R, x, z, kind, rad) {
  const K = BIG_TREES[kind] || BIG_TREES.oak, bark = w.bid(MAT.wood, K[0]), lf = K[1].map(c => w.bid(MAT.leaves, c)), sd = (R() * 1e9) | 0;
  const put = (X, Y, Z, id, soft) => { if (w.inb(X, Y, Z) && (!soft || !w.get(X, Y, Z))) w.put(X, Y, Z, id); };
  const disc = (cx, y, cz, r, id, soft) => { const r2 = r * r, n = Math.ceil(r) + 1; for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) { const X = Math.floor(cx) + dx, Z = Math.floor(cz) + dz; if ((X + .5 - cx) * (X + .5 - cx) + (Z + .5 - cz) * (Z + .5 - cz) <= r2) put(X, y, Z, id, soft); } };
  const cx = x + 1, cz = z + 1;
  if (kind === 'pine' || kind === 'snowy') {
    rad = Math.min(rad, 10); const H = Math.min(48, Math.round(rad * 4.2)), t0 = Math.max(1.4, rad * .2);
    for (let y = 0; y < H - 3; y++) disc(cx, GY + y, cz, t0 * (1 - y / H * .7) + (y < 3 ? (3 - y) * .5 : 0), bark);
    for (let y = 7; y <= H; y++) { const k = (y - 7) / (H - 7), tier = (y - 7) % 6, r = rad * (1 - k) * (1 - tier * .08) + (tier < 2 ? 1.5 : 0) + .6; disc(cx, GY + y, cz, r, kind === 'snowy' && tier === 5 ? lf[1] : lf[(y >> 2) % 2 ? 0 : 2], true); }
    return { h: H, c: K[1][0], r: rad };
  }
  if (kind === 'birch') rad = Math.min(rad, 12);
  const H = Math.max(14, Math.round(rad * (kind === 'birch' ? 2.1 : kind === 'sakura' ? 1.3 : 1.6))), t0 = Math.max(1.4, rad * (kind === 'birch' ? .12 : .18)), top = GY + H;
  for (let y = 0; y <= H + 2; y++) disc(cx, GY + y, cz, t0 * (1 - y / H * .5) + (y < 4 ? (4 - y) * .45 : 0), bark);
  if (kind === 'birch') for (let y = 2; y < H; y += 3) put(x + (y % 2), GY + y, z + ((y >> 1) % 2), w.bid(MAT.wood, '#3a3530'));
  const n = kind === 'birch' ? 4 : rad > 13 ? 6 : 5, cl = [[cx, top + rad * .48, cz, rad * .6, rad * .5]];
  for (let i = 0; i < n; i++) {
    const a = (i + R() * .6) / n * TAU, rc = rad * R.range(.42, .52), rho = rad - rc - .5 - R() * rad * .08, cy = top + rad * R.range(.06, .32);
    cl.push([cx + Math.cos(a) * rho, cy, cz + Math.sin(a) * rho, rc, rc * R.range(.68, .82)]);
    const st = Math.ceil(rho * 1.3), y0 = top - 4;   // a branch from the trunk to a cloud
    for (let s = 0; s <= st; s++) { const k = s / st, X = Math.floor(cx + Math.cos(a) * rho * k), Y = Math.round(y0 + (cy - y0) * k * (.4 + .6 * k)), Z = Math.floor(cz + Math.sin(a) * rho * k); put(X, Y, Z, bark); if (rad > 11 && k < .6) put(X, Y - 1, Z, bark); }
  }
  cl.forEach((c, ci) => {
    const rx = c[3], ry = c[4];
    for (let Y = Math.floor(c[1] - ry); Y <= Math.ceil(c[1] + ry); Y++) for (let Z = Math.floor(c[2] - rx); Z <= Math.ceil(c[2] + rx); Z++) for (let X = Math.floor(c[0] - rx); X <= Math.ceil(c[0] + rx); X++) {
      const ex = (X + .5 - c[0]) / rx, ey = (Y + .5 - c[1]) / ry, ez = (Z + .5 - c[2]) / rx, nz = hash2((X >> 1) * 31 + (Y >> 1) * 17, Z >> 1, sd);
      if (ex * ex + ey * ey + ez * ez < 1 - nz * .34) put(X, Y, Z, lf[ey > .15 && nz > .45 ? 1 : ci % 2 ? 2 : 0], true);
    }
  });
  if (kind === 'willow') for (let i = 0; i < rad * rad * 1.2; i++) {   // weeping strands
    const a = R() * TAU, rr = Math.sqrt(R()) * (rad - 1), X = Math.floor(cx + Math.cos(a) * rr), Z = Math.floor(cz + Math.sin(a) * rr);
    let y = top + rad; while (y > GY + 9 && !w.get(X, y, Z)) y--;
    if (y > GY + 9 && w.get(X, y, Z) !== bark) for (let k = 1, L = R.int(4, 11); k <= L && y - k > GY + 8; k++) put(X, y - k, Z, lf[k % 3 === 0 ? 1 : 0], true);
  }
  return { h: Math.round(H + rad), c: K[1][0], r: rad };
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
function buildHouse(plan, P) {
  // Two layers, two seeds: the house draws from plan.seed, the lot from P.ls (the house seed when it is not given).
  // Every part of the lot (pool, pond, sheds, beds, each tree) has a stream of its own, so another house leaves the rest of the lot where it was
  const LS = (P.ls != null ? P.ls : plan.seed) >>> 0, sub = n => RNG((LS ^ Math.imul(n, 0x9E3779B1)) >>> 0);
  let R = RNG(plan.seed * 31 + 7); const { W, D, F, zf, zc } = plan, st = STYLES[plan.style], ht = plan.type || 'cottage', K = HTYPES[ht] || HTYPES.cottage;
  // fh — the storey of this plan (FH before GENV.gh 5), ct — the top of its walls over the floor, wk / vs — the window factors (see HM_XL)
  const hmB = planM(plan), fh = hmB.fh || FH, ct = fh - 2, wk = hmB.wk || 1, vs = v => Math.round(v * ct / 13), sO = stairM(plan);
  const GA = planM(plan).ga || GA0, gar = plan.garage ? GA.w : 0, V = plan.vil;   // V — a villa: its storeys, roofs and courts are built by villaBody
  let mL = 20, mR = 20 + gar, mB = [16, 52, 86][P.garden], G = P.garden, mF = 32;
  // P.lot — the target lot area in m²: the side margins grow a little with the lot, the rest goes into the depth of the garden.
  // G — garden level 0..2 (as the old "garden" option): it decides the terrace, the pool, how much is planted
  let Gn = 2, mB0 = 1e9;   // the garden level and depth of a house of the nominal size: what is planted does not follow the exact house
  if (P.lot) {
    const fw = W + 1 + gar + (plan.wl || 0) + (plan.wr || 0), side = clamp(Math.round(10 + 20 * clamp(Math.log(P.lot / 200) / Math.log(12), 0, 1)), 8, 30);
    // the nominal house of these options (floor area, storeys, garage): the lot is cut for it, so another house of the same options stands on the same lot.
    // Only a house that does not fit makes the lot wider or deeper
    const kk = planM(plan).k ** 2, fp = P.area ? P.area * kk / .04 / Math.max(1, F) : 0, W0 = fp ? Math.round(Math.sqrt(fp * 1.5)) : W, D0 = fp ? Math.round(fp / W0) : D, fw0 = fp ? W0 + 1 + gar : fw;
    // the lot differs from seed to seed inside its borders: the house stands off-centre, the front yard is deeper or shallower
    const Rl = RNG(Math.imul(LS, 131) + 77 >>> 0), tot = Math.max(16, side * 2), sh = Rl.range(.3, .7);   // the size of the lot follows the options only: the world around is cut for it
    mF = Rl.int(26, 44);
    const SXn = Math.max(Math.min(fw0 + tot, 170), fw + 16), free = SXn - fw; mL = clamp(Math.round(free * sh), 8, free - 8); mR = free - mL + gar;
    const SZt = Math.round(P.lot / .04 / SXn); mB = clamp(SZt - (mF + D + 1), 10, 420); mB0 = clamp(SZt - (mF + D0 + 1), 10, 420);
    Gn = mB0 < 34 ? 0 : mB0 < 70 ? 1 : 2; G = Math.min(Gn, mB < 34 ? 0 : mB < 70 ? 1 : 2);
  }
  // outbuildings and a pond need a back yard: a lot that is too shallow for them gets a little deeper
  const nOut = (P.outs || []).length + (P.pond ? 1 : 0) + ((P.outs || []).includes('glass') ? (P.pool ? 2 : 1) : 0);   // the panoramic house is big: it counts as two, as three beside a pool
  if (P.lot && nOut) { const q = Math.round([0, 40, 54, 66, 78, 90, 100, 114, 128, 142][Math.min(9, nOut)] * outM(P).k); mB = Math.max(mB, q); mB0 = Math.max(mB0, q); const m = Math.min(mB, mB0); G = m < 34 ? 0 : m < 70 ? 1 : 2; }
  if (P.deep) mB += 16 * P.deep;   // a second try with a deeper garden: the outbuildings asked for did not all fit (see below)
  const lotK = P.lot ? Math.floor(Math.max(0, Math.min(mB, mB0) - 86) / 60) : 0;   // a really big garden: more trees and flower beds
  const wl = plan.wl || 0, wr = plan.wr || 0, wb = plan.wb || 0; if (wb) mB = Math.max(mB, wb + 12);
  if (P.maxZ) mB = Math.max(wb + 10, Math.min(mB, P.maxZ - (mF + D + 1)));   // a neighbour's lot has to fit its slot on the street
  const ox = mL + wl, oz = mF, SX = ox + W + 1 + wr + mR, SZ = oz + D + 1 + mB;
  // the roof: the form gives a profile (height over the distance from the eave), the house type gives the overhang and the slope
  const rf = plan.roof, flat = rf === 'flat', hip = rf === 'hip' || rf === 'mansard', alongX = K.gz ? false : K.gx ? true : W >= D, span = hip ? Math.min(W, D) : alongX ? D : W;   // gz — the gable faces the street
  const ov = flat ? 2 : rf === 'mansard' || rf === 'gambrel' ? Math.min(K.ov, 1) : K.ov, slope = K.sl > .75 ? Math.min(K.sl, (K.cap || 18) / (span / 2 + ov)) : K.sl,   // a steep roof over a wide house stops growing
    ovg = rf === 'saddle' ? ov + 2 : K.stepg ? 0 : ov;   // ovg — the overhang at the gable ends
  const prof = rf === 'mansard' ? d => d <= 4 ? d * 2 : 8 + (d - 4) * .2 : rf === 'gambrel' ? d => d <= 4 ? d * 2 : 8 + (d - 4) * .5 : d => d * slope;
  const sad = rf === 'saddle' ? clamp(Math.round(Math.max(W, D) / 5), 5, 12) : 0;   // a saddle roof: how much the ridge rises to its ends
  const roofH = flat ? (K.par === 'batt' ? 5 : 3) : Math.ceil(prof(span / 2 + ov)) + 2 + sad;
  const SY = Math.max(GY + F * fh + roofH + (K.tw ? 26 : K.onion || K.dome ? 15 : K.cols ? 12 : K.stepg ? 30 : K.belv ? 22 : K.penth ? 18 : V && V.b && V.b.deck ? 18 : 8), P.trees ? GY + 52 : 0);
  const w = new World(SX, SY, SZ); w.tie = (P.gl | 0) >= 3; w.hang = (P.gl | 0) >= 8;   // trees of the lot hang together (Sp.tie), their strands hang from a leaf (Sp.hang)
  const B = (m, c) => w.bid(m, c);
  const hf = (x0, y0, z0, x1, y1, z1, id) => w.fill(ox + x0, y0, oz + z0, ox + x1, y1, oz + z1, id);
  const hp = (x, y, z, id) => w.put(ox + x, y, oz + z, id), hg = (x, y, z) => w.get(ox + x, y, oz + z);
  // --- ground ---
  w.fill(0, 0, 0, SX - 1, 0, SZ - 1, B(MAT.stone, '#6b6966'));
  w.fill(0, 1, 0, SX - 1, GY - 2, SZ - 1, B(MAT.dirt, '#7a5a3c'));
  const bio = BIO[P.biome] || 0, gnd = P.sand ? LOT_GROUND[2] : LOT_GROUND[bio], gid = B(gnd[0], gnd[1]), snowId = B(MAT.plain, '#f2f5f9');
  w.fill(0, GY - 1, 0, SX - 1, GY - 1, SZ - 1, gid); w.groundId = gid;
  if (bio === 2) w.fill(0, GY - 4, 0, SX - 1, GY - 2, SZ - 1, gid);

  const wall = B(st.mat, plan.wallColor), wall2 = plan.wall2 ? B(plan.wall2[0], plan.wall2[1]) : wall, trim = B(MAT.plain, st.trim);
  const inner = B(MAT.plain, '#f2ecdf'), ceil = B(MAT.plain, '#f7f4ed'), plinth = B(MAT.stone, '#8b8681'), glass = B(MAT.glass, '#c4ecfa');
  const stepId = B(MAT.wood, '#8a5a36'), corrFl = B(ROOM.corr.fl[0], ROOM.corr.fl[1]), rail = B(MAT.wood, '#6e4a2e');
  const rough = B(MAT.stone, '#8f8a82'), dark = B(MAT.wood, '#3a2a20');
  const frameC = K.fc ? B(MAT.wood, K.fc) : dark, acc = B(MAT.plain, plan.accent || '#2f6fb0'), tileA = B(MAT.tile, plan.accent || '#2f6fb0'), tileW = B(MAT.tile, '#f1ece0');
  const brickG = K.fr === 'half' ? B(MAT.brick, '#a25a44') : 0;
  const wallOf = f => K.base && F > 1 && f === 0 ? rough : brickG && F > 1 && f === 0 ? brickG : f === 0 ? wall : wall2;
  // cells that belong to a wing (house coordinates, walls included): decks, canopies and posts around the main block go around them
  const inWing = (x, z) => { for (const g of plan.wings || []) if (x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1) return true; return false; };
  const hfo = (x0, y0, z0, x1, y1, z1, id) => { if (!plan.wings || !plan.wings.length) return hf(x0, y0, z0, x1, y1, z1, id); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (!inWing(x, z)) hf(x, y0, z, x, y1, z, id); };
  const ring = (y0, y1, id) => { hf(0, y0, 0, W, y1, 0, id); hf(0, y0, D, W, y1, D, id); hf(0, y0, 0, 0, y1, D, id); hf(W, y0, 0, W, y1, D, id); };
  const shut = plan.shutters && K.shut ? B(MAT.siding, K.shut === 1 ? plan.shutters : K.shut) : 0;
  const boxId = B(MAT.wood, '#6e4a2e'), stemId = B(MAT.leaves, '#3f8f3a'), fcols = ['#e43b44', '#feae34', '#fee761', '#f77bba', '#ffffff', '#b55088', '#ff8f3f'];
  let bedN = 0;
  for (let f = 0; f < (V ? 0 : F); f++) {
    const fy = GY + f * fh, fl = plan.floors[f], s = plan.stairs, wf = wallOf(f);
    const a0 = s ? (s.flip ? s.x0 + 7 : s.x0 + 1) : 0, b0 = s ? (s.flip ? s.x0 + 1 : s.x0 + 7) : 0, mid = s ? s.x0 + 6 : 0;
    // floor
    hf(0, fy, 0, W, fy, D, corrFl);
    for (const r of fl.rooms) {
      let d = ROOM[r.type].fl; if (r.type === 'bed') d = plan.bedFloors[bedN++ % plan.bedFloors.length];
      hf(r.x0 + 1, fy, r.z0 + 1, r.x1 - 1, fy, r.z1 - 1, B(d[0], d[1]));
    }
    // stair opening in the slab
    if (s && f > 0) stairHole(hf, fy, sO, a0, b0, mid, D);
    // interior walls
    for (const r of fl.rooms) { hf(r.x0, fy + 1, r.z0, r.x1, fy + ct, r.z0, inner); hf(r.x0, fy + 1, r.z1, r.x1, fy + ct, r.z1, inner); hf(r.x0, fy + 1, r.z0, r.x0, fy + ct, r.z1, inner); hf(r.x1, fy + 1, r.z0, r.x1, fy + ct, r.z1, inner); }
    hf(1, fy + ct + 1, 1, W - 1, fy + ct + 1, D - 1, ceil);
    // exterior walls
    ring(fy, fy + ct + 1, wf);
    if (f === 0) ring(fy, K.base && F === 1 ? fy + 4 : fy, K.base ? rough : plinth);
    if (K.fr) {   // a timber frame: beams along the bottom and top of a storey, posts at the corners and along the walls
      const half = K.fr === 'half' && !(brickG && F > 1 && f === 0), fm = K.fr === 'half' && !half ? 0 : frameC;
      if (fm) {
        ring(fy + ct + 1, fy + ct + 1, fm); if (f) ring(fy, fy, fm);
        const pp = half ? 6 : 8, nx = Math.max(1, Math.round(W / pp)), nz = Math.max(1, Math.round(D / pp));
        for (let i = 0; i <= nx; i++) { const x = Math.round(i * W / nx); hf(x, fy + 1, 0, x, fy + ct, 0, fm); hf(x, fy + 1, D, x, fy + ct, D, fm); }
        for (let i = 0; i <= nz; i++) { const z = Math.round(i * D / nz); hf(0, fy + 1, z, 0, fy + ct, z, fm); hf(W, fy + 1, z, W, fy + ct, z, fm); }
        if (half) {   // half-timbering: a rail at mid height and braces leaning on the corner posts
          ring(fy + ((ct + 1) >> 1), fy + ((ct + 1) >> 1), fm);
          for (let i = 1; i <= 5; i++) for (const y of [fy + ct - 2 * i, fy + ct - 1 - 2 * i]) for (const zz of [0, D]) { hp(i, y, zz, fm); hp(W - i, y, zz, fm); hp(zz ? W : 0, y, zz ? D - i : i, fm); hp(zz ? 0 : W, y, zz ? D - i : i, fm); }
        }
      }
    }
    // inner layer of the exterior walls (40 cm wall: facade + finish)
    hf(1, fy + 1, 1, W - 1, fy + ct, 1, inner); hf(1, fy + 1, D - 1, W - 1, fy + ct, D - 1, inner); hf(1, fy + 1, 1, 1, fy + ct, D - 1, inner); hf(W - 1, fy + 1, 1, W - 1, fy + ct, D - 1, inner);
    // wings: three outer walls with a finish layer inside, a ceiling, a doorway through the wall shared with the main block
    for (const g of plan.wings || []) if (f < g.F) {
      const { x0, x1, z0, z1 } = g, back = g.side === 'back', left = g.side === 'left';
      const outer = (y0, y1, id) => { if (!back) { hf(x0, y0, z0, x1, y1, z0, id); hf(x0, y0, z1, x1, y1, z1, id); hf(left ? x0 : x1, y0, z0, left ? x0 : x1, y1, z1, id); } else { hf(x0, y0, z0, x0, y1, z1, id); hf(x1, y0, z0, x1, y1, z1, id); hf(x0, y0, z1, x1, y1, z1, id); } };
      outer(fy, fy + ct + 1, wf); if (f === 0) outer(fy, fy, K.base ? rough : plinth);
      hf(x0 + 1, fy + 1, z0 + 1, x1 - 1, fy + ct, z0 + 1, inner); hf(x0 + 1, fy + 1, z1 - 1, x1 - 1, fy + ct, z1 - 1, inner); hf(x0 + 1, fy + 1, z0 + 1, x0 + 1, fy + ct, z1 - 1, inner); hf(x1 - 1, fy + 1, z0 + 1, x1 - 1, fy + ct, z1 - 1, inner);
      hf(x0 + 2, fy + 1, z0 + 2, x1 - 2, fy + ct, z1 - 2, 0); hf(x0 + 1, fy + ct + 1, z0 + 1, x1 - 1, fy + ct + 1, z1 - 1, ceil);
      // the shared wall is an interior wall now
      if (back) hf(x0 + 1, fy + 1, D, x1 - 1, fy + ct, D, inner); else hf(left ? 0 : W, fy + 1, z0 + 1, left ? 0 : W, fy + ct, z1 - 1, inner);
      const d = fl.doors.find(d => d.wing && (back ? d.ax === 'x' && d.x > x0 && d.x < x1 : d.ax === 'z' && d.x === (left ? 0 : W)));
      if (d) back ? hf(d.x, fy + 1, D - 1, d.x + d.w - 1, fy + d.h, D + 1, 0) : hf(left ? -1 : W - 1, fy + 1, d.z, left ? 1 : W + 1, fy + d.h, d.z + d.w - 1, 0);
    }
    // doors and openings
    for (const d of fl.doors) d.ax === 'x' ? hf(d.x, fy + 1, d.z, d.x + d.w - 1, fy + d.h, d.z, 0) : hf(d.x, fy + 1, d.z, d.x, fy + d.h, d.z + d.w - 1, 0);
    if (f === 0) {
      hf(plan.door.x, fy + 1, 0, plan.door.x + plan.door.w - 1, fy + plan.door.h, 1, 0);
      if (plan.gdoor) hf(plan.gdoor.x, fy + 1, D - 1, plan.gdoor.x + plan.gdoor.w - 1, fy + plan.gdoor.h, D, 0);
    }
    // windows (glass + sill and lintel; every house type has its own details)
    for (const wn of fl.wins) {
      const y0 = fy + 1 + wn.sill, y1 = y0 + wn.h - 1, onX = wn.ax === 'x', x1 = onX ? wn.x + wn.w - 1 : wn.x, z1 = onX ? wn.z : wn.z + wn.w - 1;
      const out = wn.o || (onX ? (wn.z === 0 ? -1 : 1) : (wn.x === 0 ? -1 : 1));
      const at = (a, y, o, id) => onX ? hp(wn.x + a, y, wn.z + o, id) : hp(wn.x + o, y, wn.z + a, id);       // a — along the window, o — outwards from the wall
      const cell = (a, y) => onX ? hg(wn.x + a, y, wn.z) : hg(wn.x, y, wn.z + a);
      hf(wn.x, y0 - 1, wn.z, x1, y1 + 1, z1, K.tiles ? tileA : K.fr ? frameC : trim); hf(wn.x, y0, wn.z, x1, y1, z1, glass);
      if (onX) { const zi = wn.z - out; hf(wn.x, y0, zi, x1, y1, zi, 0); } else { const xi = wn.x - out; hf(xi, y0, wn.z, xi, y1, z1, 0); }
      if (wn.arch) { at(0, y1, 0, wf); at(wn.w - 1, y1, 0, wf); }                                             // pointed top
      if (K.win === 'shoji' && wn.w >= 5) { for (let a = 2; a < wn.w - 1; a += 3) for (let y = y0; y <= y1; y++) at(a, y, 0, frameC); if (wn.h >= vs(7)) for (let a = 0; a < wn.w; a++) at(a, y0 + (wn.h >> 1), 0, frameC); }   // shoji
      if (K.win === 'tall' && wn.h >= vs(8)) { for (let a = 0; a < wn.w; a++) at(a, y1 - vs(3), 0, trim); if (wn.w === Math.round(5 * wk)) for (let y = y0; y <= y1; y++) at(wn.w >> 1, y, 0, trim); }   // sash bars
      if (K.nal && wn.h > vs(3) && cell(-1, y0) === wf && cell(wn.w, y0) === wf) {   // carved surrounds: painted jambs and a crown
        for (const a of [-1, wn.w]) for (let y = y0 - 1; y <= y1 + 1; y++) at(a, y, 0, acc);
        if (y1 + 3 <= fy + ct) { for (let a = -1; a <= wn.w; a++) at(a, y1 + 2, 0, trim); for (let a = (wn.w >> 1) - 1; a <= (wn.w >> 1) + (wn.w & 1 ? 1 : 0); a++) at(a, y1 + 3, 0, trim); }
      }
      if (K.bal && f > 0 && wn.h >= vs(8) && !wn.o) { const ir = B(MAT.metal, '#2a2a2e'); for (let a = -1; a <= wn.w; a++) { at(a, y0 - 1, out, ir); at(a, y0 + 2, out, ir); if (a & 1 || a === -1 || a === wn.w) at(a, y0, out, ir), at(a, y0 + 1, out, ir); } }   // a wrought-iron balconette
      if (K.mull && wn.w >= Math.round(10 * wk)) for (let y = y0; y <= y1; y++) at(wn.w >> 1, y, 0, trim);
      if (shut && wn.w <= Math.round(12 * wk) && wn.h <= vs(8) && wn.h > vs(3)) for (const a of [-1, wn.w]) if (cell(a, y0) === wf) for (let y = y0; y <= y1; y++) at(a, y, 0, shut);   // shutters
      if (K.flow && P.flowers && onX && wn.sill >= vs(3) && wn.h > vs(3) && (f === 0 || K.flow > 1) && !(K.ver && f === 0 && wn.z === 0)) {   // flower boxes under the windows
        for (let a = 0; a < wn.w; a++) { at(a, y0 - 1, out, boxId); const r = R(); if (r < .8) at(a, y0, out, r < .5 ? B(MAT.petal, R.pick(fcols)) : stemId); }
      }
    }
    // stairs (two flights with a landing)
    if (s && f < F - 1) {
      stairRun(hf, fy, sO, s.x0, a0, b0, mid, D, stepId, inner);
    }
    if (s && f === F - 1 && f > 0) { // railing on the upper floor
      stairRail(hf, fy, a0, D - sO.s1 - 1, rail);
    }
  }
  // --- roof ---
  const ry = GY + F * fh, rid = B(plan.roofMat || MAT.roof, plan.roofColor), dr = plan.door, de = dr.w - 5, dhe = dr.h - 11, ge = plan.gdoor ? plan.gdoor.w - 5 : 0, stone = B(MAT.stone, '#a39c92');
  // a hip-and-gable roof: hipped at the eaves, a gable above; iri — how far in from the end eaves the gable stands
  const iri = K.iri && rf === 'hip' ? ov + 6 : 0, dAl = (x, z) => alongX ? Math.min(x + ov, W + ov - x) : Math.min(z + ov, D + ov - z), dAc = (x, z) => alongX ? Math.min(z + ov, D + ov - z) : Math.min(x + ov, W + ov - x);
  const rd = (x, z) => iri ? (dAl(x, z) >= iri ? dAc(x, z) : Math.min(dAc(x, z), dAl(x, z))) : hip ? Math.min(x + ov, W + ov - x, z + ov, D + ov - z) : alongX ? Math.min(z + ov, D + ov - z) : Math.min(x + ov, W + ov - x);
  // height of the roof at distance d from the eave; a saddle roof lifts its ridge towards the gable ends while the eaves stay level
  const hd = span / 2 + ov, rz = (d, x, z) => { let h = Math.floor(prof(d)); if (sad) { const t = alongX ? Math.abs(x - W / 2) / (W / 2 + ovg) : Math.abs(z - D / 2) / (D / 2 + ovg); h += Math.round(sad * t * t * Math.min(1, d / hd)); } return h; };
  const hgt = (x, z) => rz(rd(x, z), x, z);
  const conc = B(MAT.concrete, '#8d8f92'), inW = (x, z) => x >= 0 && x <= W && z >= 0 && z <= D;
  if (V) villaBody({ w, plan, P, K, R, hf, hp, hg, B, wallOf, ox, oz, bio, trim, inner, ceil, plinth, glass, stone, conc, rid, snowId, corrFl, stepId, rail, rough });
  else if (flat) {
    hf(0, ry, 0, W, ry, D, conc);
    if (K.par === 'batt') {   // battlements
      ring(ry, ry + 2, wall2);
      for (let x = 0; x <= W; x++) if ((x >> 1) % 2 === 0) { hf(x, ry + 3, 0, x, ry + 4, 0, wall2); hf(x, ry + 3, D, x, ry + 4, D, wall2); }
      for (let z = 0; z <= D; z++) if ((z >> 1) % 2 === 0) { hf(0, ry + 3, z, 0, ry + 4, z, wall2); hf(W, ry + 3, z, W, ry + 4, z, wall2); }
    } else if (K.par === 'glass') {   // a thin slab with an overhang, a roof terrace with a glass railing
      hf(-3, ry, -3, W + 3, ry, D + 3, trim); hf(1, ry, 1, W - 1, ry, D - 1, B(MAT.wood, '#a47b52'));
      ring(ry + 1, ry + 4, glass); for (const [x, z] of [[0, 0], [W, 0], [0, D], [W, D]]) hf(x, ry + 1, z, x, ry + 4, z, trim);
    } else if (K.par === 'merlon') {   // a band of glazed tiles and stepped merlons
      ring(ry, ry, tileA); ring(ry + 1, ry + 2, wall2);
      for (let x = 0; x <= W; x++) if (x % 4 < 2) { hp(x, ry + 3, 0, wall2); hp(x, ry + 3, D, wall2); }
      for (let z = 0; z <= D; z++) if (z % 4 < 2) { hp(0, ry + 3, z, wall2); hp(W, ry + 3, z, wall2); }
    } else if (K.par === 'adobe') {   // a thick clay parapet with raised corners
      ring(ry, ry + 2, wall2);
      for (const [x, z] of [[0, 0], [W, 0], [0, D], [W, D]]) { const sx = x ? -1 : 1, sz = z ? -1 : 1; hf(Math.min(x, x + 2 * sx), ry + 3, z, Math.max(x, x + 2 * sx), ry + 3, z, wall2); hf(x, ry + 3, Math.min(z, z + 2 * sz), x, ry + 3, Math.max(z, z + 2 * sz), wall2); hp(x, ry + 4, z, wall2); }
    } else if (K.par === 'plain') ring(ry, ry + 1, wall2);
    else { ring(ry, ry + 1, wall2); ring(ry + 2, ry + 2, trim); }
    if (bio === 1 && K.par !== 'glass') hf(1, ry + 1, 1, W - 1, ry + 1, D - 1, snowId);
    if (K.vigas) for (let x = 3; x < W - 2; x += 4) { hp(x, ry - 2, -1, rail); if (!inWing(x, D + 1)) hp(x, ry - 2, D + 1, rail); }   // roof beams sticking out of the wall
    if (K.penth) {   // a smaller storey set back on the roof ('room'), or a corner tower with merlons ('tower')
      const tw = K.penth === 'tower', x0 = tw ? W - 12 : Math.round(W * .45), x1 = W - (tw ? 1 : 3), z0 = tw ? D - 12 : Math.round(D * .4), z1 = D - (tw ? 1 : 3), h = tw ? 14 : 9;
      hf(x0, ry + 1, z0, x1, ry + h, z1, wall2); hf(x0 + 1, ry + 1, z0 + 1, x1 - 1, ry + h - 1, z1 - 1, 0); hf(x0, ry + h + 1, z0, x1, ry + h + (tw ? 1 : 2), z1, wall2); hf(x0 + 1, ry + h + 1, z0 + 1, x1 - 1, ry + h + 2, z1 - 1, 0);
      if (tw) { for (let a = 0; a <= 11; a++) if (a % 4 < 2) for (const [x, z] of [[x0 + a, z0], [x0 + a, z1], [x0, z0 + a], [x1, z0 + a]]) hp(Math.min(x, x1), ry + h + 2, Math.min(z, z1), wall2); for (const [x, z, ax] of [[x0 + 4, z0, 1], [x0, z0 + 4, 0]]) { hf(x, ry + 6, z, x + (ax ? 3 : 0), ry + 10, z + (ax ? 0 : 3), glass); hp(x, ry + 10, z, wall2); hp(x + (ax ? 3 : 0), ry + 10, z + (ax ? 0 : 3), wall2); } }
      else { for (let x = x0 + 2; x < x1; x += 4) hp(x, ry + h - 1, z0 - 1, rail); hf(x0 + 3, ry + 3, z0, x0 + 6, ry + 7, z0, glass); for (let y = ry + 1; y <= ry + h + 3; y++) { hp(x0 - 1, y, z0 + 3, rail); hp(x0 - 1, y, z0 + 6, rail); if ((y - ry) % 3 === 0) hf(x0 - 1, y, z0 + 4, x0 - 1, y, z0 + 5, rail); } }   // roof beams, a window, a ladder
    }
    if (K.stair && (gar || plan.wr ? !plan.wl : true)) {   // an outside stair along a side wall up to the roof terrace
      const rt = !gar && !plan.wr, xa = rt ? W + 1 : -3, xo = rt ? W + 3 : -3;
      for (let k = 0; k <= F * fh + 1 && D - 3 - k > 2; k++) { hf(xa, GY, D - 3 - k, xa + 2, GY + k, D - 3 - k, wall); hp(xo, GY + k + 1, D - 3 - k, wall); if (k % 4 === 0) hp(xo, GY + k + 2, D - 3 - k, wall); }
    }
    if (K.dome) {   // a dome on a low drum
      const r = clamp(Math.round(Math.min(W, D) / 5), 4, 7), cx = Math.round(W * .3), cz = D >> 1, dm = B(MAT.plain, plan.roofColor);
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const d = Math.hypot(dx, dz); if (d > r + .3) continue; hf(cx + dx, ry + 1, cz + dz, cx + dx, ry + 2, cz + dz, wall); const h = Math.round(Math.sqrt(Math.max(0, r * r - d * d))); if (h) hf(cx + dx, ry + 3, cz + dz, cx + dx, ry + 2 + h, cz + dz, dm); }
      hf(cx, ry + 3 + r, cz, cx, ry + 4 + r, cz, wall);
    }
  } else {
    let hmax = 0; const bargeId = B(MAT.wood, '#e3c79a'), ex0 = hip || !alongX ? ov : ovg, ez0 = hip || alongX ? ov : ovg, gend = (x, z) => !hip && (alongX ? x === 0 || x === W : z === 0 || z === D);
    for (let z = -ez0; z <= D + ez0; z++) for (let x = -ex0; x <= W + ex0; x++) {
      const d = rd(x, z), hb = rz(d, x, z); let up = 0; if (hb > hmax && inW(x, z)) hmax = hb;
      if (K.up) { const ex = x < 0 ? -x : x > W ? x - W : 0, ez = z < 0 ? -z : z > D ? z - D : 0, m = Math.min(ex, ez); if (m) up = m >= 3 ? K.up + 1 : m >= 2 ? K.up : 1; }   // upturned corners
      const h = hb + up, lo = up + Math.min(hb, d > 0 ? rz(d - 1, x, z) + 1 : hb);
      w.fill(ox + x, ry + lo, oz + z, ox + x, ry + h, oz + z, K.barge && !hip && (alongX ? x === -ex0 || x === W + ex0 : z === -ez0 || z === D + ez0) ? bargeId : rid); if (bio === 1) w.put(ox + x, ry + h + 1, oz + z, snowId);
      if (iri && dAl(x, z) === iri && dAc(x, z) > iri) hf(x, ry + Math.floor(prof(iri - 1)) + 1, z, x, ry + h - 1, z, wall2);   // the small gable of a hip-and-gable roof
      if (h > 0 && (x === 0 || x === W || z === 0 || z === D) && inW(x, z)) {
        if (K.gglass && gend(x, z) && h > 2) { hp(x, ry, z, wall2); hf(x, ry + 1, z, x, ry + h - 1, z, d % 6 === 5 ? trim : glass); }   // a glazed gable
        else hf(x, ry, z, x, ry + h - 1, z, wall2);
      }
    }
    if (sad) for (const e of [0, 1]) { const x = alongX ? (e ? W + ovg : -ovg) : W >> 1, z = alongX ? D >> 1 : e ? D + ovg : -ovg; hf(x, ry + hgt(x, z) + 1, z, x, ry + hgt(x, z) + 3, z, rid); }   // horns
    if (K.ridge) for (let z = 0; z <= D; z++) for (let x = 0; x <= W; x++) if (hgt(x, z) === hmax) hp(x, ry + hmax + 1, z, dark);   // ridge
    if (K.belv) {   // a square lookout tower over the garden corner with its own little roof
      const x1 = 11, z0 = D - 11, ty = ry + 11;
      hf(0, ry, z0, x1, ty, D, wall2); hf(1, ry + 5, z0 + 1, x1 - 1, ty - 1, D - 1, 0);
      for (const [a, b, c, d] of [[4, z0, 7, z0], [4, D, 7, D], [0, z0 + 4, 0, z0 + 7], [x1, z0 + 4, x1, z0 + 7]]) { hf(a, ry + 6, b, c, ry + 9, d, 0); }
      for (let k = 0; k <= 5; k++) hf(-1 + k, ty + 1 + (k >> 1), z0 - 1 + k, x1 + 1 - k, ty + 1 + (k >> 1), D + 1 - k, rid);
    }
    if (K.okh && !hip) {   // the ridge log runs out over the street gable and ends in a carved head
      const a0 = -ovg - 2, a1 = (alongX ? W : D) + ovg, put = (a, y) => alongX ? hp(a, y, D >> 1, dark) : hp(W >> 1, y, a, dark);
      for (let a = a0; a <= a1; a++) put(a, ry + hmax + 1); put(a0, ry + hmax + 2); put(a0, ry + hmax + 3); put(a0 - 1, ry + hmax + 3);
    }
    if (K.xg && (hip || alongX)) {   // cross gables on the street front: [how many, half width]; their ridges run back into the main roof
      const [n, hw] = K.xg, cs = n === 1 ? [clamp(dr.x + 2, hw + 2, W - hw - 2)] : [Math.round(W * .25), Math.round(W * .75)];
      for (const cx of cs) {
        for (let v = -hw - 1; v <= hw + 1; v++) {
          const x = cx + v, h = hw + 1 - Math.abs(v); if (x < 0 || x > W) continue;
          if (Math.abs(v) <= hw) hf(x, ry, 0, x, ry + h - 1, 0, K.fr && (v === 0 || Math.abs(v) === hw || h === 4) ? frameC : wall2);
          for (let z = -1; z <= D; z++) { if (z >= 0 && h <= hgt(x, z)) break; hp(x, ry + h, z, rid); if (bio === 1) hp(x, ry + h + 1, z, snowId); }
        }
        if (hw >= 5) { hf(cx - 1, ry + 1, 0, cx + 1, ry + Math.min(hw - 2, 5), 0, glass); hf(cx - 1, ry, 0, cx + 1, ry, 0, K.fr ? frameC : trim); }
      }
    }
    if (K.dorm) {   // dormers along the eaves
      const dm = (x0, z0, x1, z1, gx, gz, cx0, cz0, cx1, cz1) => { hf(x0, ry + 1, z0, x1, ry + 5, z1, trim); hf(gx[0], ry + 2, gz[0], gx[1], ry + 4, gz[1], glass); hf(cx0, ry + 6, cz0, cx1, ry + 6, cz1, rid); };
      for (let x = 4; x + 3 <= W - 4; x += 9) { dm(x, -1, x + 3, 0, [x + 1, x + 2], [-1, -1], x - 1, -2, x + 4, 1); if (!inWing(x - 1, D + 1) && !inWing(x + 4, D + 1)) dm(x, D, x + 3, D + 1, [x + 1, x + 2], [D + 1, D + 1], x - 1, D - 1, x + 4, D + 2); }
      if (hip) for (let z = 5; z + 3 <= D - 5; z += 9) { if (!inWing(-1, z - 1) && !inWing(-1, z + 4)) dm(-1, z, 0, z + 3, [-1, -1], [z + 1, z + 2], -2, z - 1, 1, z + 4); if (!gar && !inWing(W + 1, z - 1) && !inWing(W + 1, z + 4)) dm(W, z, W + 1, z + 3, [W + 1, W + 1], [z + 1, z + 2], W - 1, z - 1, W + 2, z + 4); }
    }
    if (K.onion) {   // an onion dome on a drum over the top of the roof
      const cx = W >> 1, cz = D >> 1, y0 = ry + hgt(cx, cz), gold = B(MAT.plain, '#e8b83a'), on = B(MAT.plain, plan.accent === '#e8b83a' ? '#2f6fb0' : plan.accent || '#2f6fb0');
      hf(cx - 1, y0, cz - 1, cx + 1, y0 + 4, cz + 1, wall);
      [2.3, 2.9, 2.6, 2, 1.3, .7].forEach((r, i) => { for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (Math.hypot(dx, dz) <= r) hp(cx + dx, y0 + 5 + i, cz + dz, on); });
      hf(cx, y0 + 11, cz, cx, y0 + 13, cz, gold); hp(cx - 1, y0 + 12, cz, gold); hp(cx + 1, y0 + 12, cz, gold);
    }
    if (K.chim) { // chimney
      const cx = R.int(5, W - 8), cz = R.int(5, D - 8), top = ry + hgt(cx + 1, cz + 1) + 5, br = K.chim === 'rough' ? rough : K.chim === 'white' ? B(MAT.plain, '#f1ece0') : B(MAT.brick, '#8a4a3a');
      hf(cx, ry, cz, cx + 2, top, cz + 2, br); hf(cx + 1, top, cz + 1, cx + 1, top, cz + 1, 0);
    }
  }
  // --- wing roofs: a gable (or a hip) running out from the main block; a wing as tall as the house joins the main roof ---
  for (const g of plan.wings || []) {
    const back = g.side === 'back', left = g.side === 'left', len = back ? g.z1 - g.z0 : g.x1 - g.x0, wid = back ? g.x1 - g.x0 : g.z1 - g.z0, gy = GY + g.F * fh;
    // (u, v): u — outwards from the shared wall, v — across the wing
    const X = (u, v) => back ? g.x0 + v : left ? -u : W + u, Z = (u, v) => back ? D + u : g.z0 + v;
    if (flat) {
      for (let u = 1; u <= len; u++) for (let v = 0; v <= wid; v++) {
        const rim = u === len || v === 0 || v === wid; hp(X(u, v), gy, Z(u, v), conc);
        if (rim) { hp(X(u, v), gy + 1, Z(u, v), K.par === 'glass' ? trim : wall2); if (K.par === 'batt') { hp(X(u, v), gy + 2, Z(u, v), wall2); if (((u + v) >> 1) % 2 === 0) hf(X(u, v), gy + 3, Z(u, v), X(u, v), gy + 4, Z(u, v), wall2); } else if (K.par !== 'glass' && K.par !== 'plain') hp(X(u, v), gy + 2, Z(u, v), K.par ? wall2 : trim); }
        else if (bio === 1) hp(X(u, v), gy + 1, Z(u, v), snowId);
      }
      continue;
    }
    const wd = (u, v) => Math.min(v + ov, wid + ov - v, hip ? len + ov - u : 1e9), wh = (u, v) => Math.floor(prof(wd(u, v)));
    for (let u = 1; u <= len + ov; u++) for (let v = -ov; v <= wid + ov; v++) {
      const h = wh(u, v), x = X(u, v), z = Z(u, v); if (hg(x, gy + h, z) && g.F < F && u <= 1) continue;
      hf(x, gy + Math.min(h, Math.floor(prof(wd(u, v) - 1)) + 1), z, x, gy + h, z, rid); if (bio === 1) hp(x, gy + h + 1, z, snowId);
      if (h > 0 && u <= len && v >= 0 && v <= wid && (v === 0 || v === wid || u === len)) hf(x, gy, z, x, gy + h - 1, z, wall2);
    }
    // the ridge runs on into the main roof until it sinks under it
    if (g.F === F) for (let u = 0; u > -Math.max(W, D); u--) { let any = false; for (let v = -ov; v <= wid + ov; v++) { const h = wh(1, v), x = X(u, v), z = Z(u, v); if (x < -ov || x > W + ov || z < -ov || z > D + ov) continue; if (h > hgt(x, z)) { hp(x, gy + h, z, rid); if (bio === 1) hp(x, gy + h + 1, z, snowId); any = true; } } if (!any) break; }
  }
  // --- details by house type ---
  if (K.eng) {
    const dark = frameC, deck = B(MAT.wood, '#8a6a48'), xr = gar ? W : W + 3;
    // engawa: a wooden gallery around the house
    hfo(-3, GY, -3, xr, GY, -1, deck); hfo(-3, GY, D + 1, xr, GY, D + 3, deck); hfo(-3, GY, -3, -1, GY, D + 3, deck); if (!gar) hfo(W + 1, GY, -3, W + 3, GY, D + 3, deck);
    // a canopy band between the floors
    if (K.band) for (let f = 1; f < F; f++) { const yb = GY + f * fh + 1; for (let z = -4; z <= D + 4; z++) for (let x = -4; x <= W + 4; x++) { const ex = x < 0 ? -x : x > W ? x - W : 0, ez = z < 0 ? -z : z > D ? z - D : 0, d = Math.max(ex, ez); if (d && !inWing(x, z)) hp(x, yb - (d >> 1) + (ex >= 3 && ez >= 3 ? 1 : 0), z, rid); } }
    // gallery posts
    const ptop = F > 1 ? GY + fh - 1 : ry, post = (x, z) => { if (!inWing(x, z)) hf(x, GY + 1, z, x, ptop, z, dark); };
    for (let x = -3; x <= xr; x += 6) { if (x < dr.x - 2 || x > dr.x + 6 + de) post(x, -3); if (!plan.gdoor || x < plan.gdoor.x - 1 || x > plan.gdoor.x + 5 + ge) post(x, D + 3); }
    for (let z = 3; z <= D; z += 6) { post(-3, z); if (!gar) post(W + 3, z); }
  }
  if (K.balc && F > 1) {   // a balcony along the facade on the first floor
    const by = GY + fh, deck = B(MAT.wood, '#8a5a36');
    hf(1, by, -4, W - 1, by, -1, deck);
    for (let x = 1; x <= W - 1; x += 2) hf(x, by + 1, -4, x, by + 3, -4, rail);
    hf(1, by + 4, -4, W - 1, by + 4, -4, rail); for (const x of [1, W - 1]) { hf(x, by + 1, -3, x, by + 3, -1, rail); hf(x, by + 4, -4, x, by + 4, -1, rail); }
    for (const x of [1, dr.x - 2, dr.x + 6 + de, W - 1]) hf(x, GY, -4, x, by - 1, -4, rail);
  }
  if (st.srub) {   // a log frame: courses of logs, every other one shaded; the logs of the two walls take turns sticking out at a corner
    const c = hex2rgb(plan.wallColor), lo = B(st.mat, rgb2hex(Math.round(c[0] * .72), Math.round(c[1] * .72), Math.round(c[2] * .72))), end = B(MAT.wood, '#d9b98a');
    const x0 = -(plan.wl || 0), x1 = W + (plan.wr || 0), z1 = D + (plan.wb || 0);
    for (let y = GY + 1; y < ry + roofH; y++) if ((y - GY) & 1) for (let z = 0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (hg(x, y, z) === wall) hp(x, y, z, lo);
    const tip = (x, y, z) => { if (!inWing(x, z) && !(gar && x > W && y <= GY + GA.h + 1)) hf(x, y, z, x, y + 1, z, end); };
    if (!V) for (let y = GY + 1; y < ry - 1; y += 2) for (const cx of [0, W]) for (const cz of [0, D]) { if ((y - GY) & 2) tip(cx ? W + 1 : -1, y, cz); else tip(cx, y, cz ? D + 1 : -1); }
  }
  if (K.stepg) {   // stepped gables on the street and garden fronts: they stand above any roof; a hoist beam with a hook at the top
    const sg = Math.min(slope, 22 / (W / 2));
    for (const z of [0, D]) for (let x = 0; x <= W; x++) { if (z && inWing(x, D + 1)) continue; const h = Math.floor((Math.min(x, W - x) + 2) * sg), hs = (Math.floor(h / 3) + 1) * 3; hf(x, ry, z, x, ry + hs, z, wall2); hp(x, ry + hs + 1, z, trim); }
    const cx = W >> 1, top = ry + (Math.floor(Math.floor((cx + 2) * sg) / 3) + 1) * 3;
    hf(cx, top - 3, -3, cx, top - 3, -1, dark); hp(cx, top - 4, -3, B(MAT.metal, '#3a3a40'));
    if (top - ry > 12) { hf(cx - 2, ry + 3, 0, cx + 2, ry + 8, 0, trim); hf(cx - 1, ry + 4, 0, cx + 1, ry + 7, 0, glass); }
  }
  if (K.quoin) for (const cx of [0, W]) for (const cz of [0, D]) for (let y = GY + 1; y < ry; y++) { hp(cx, y, cz, trim); if ((y - GY) % 4 < 2) { const sx = cx ? -1 : 1, sz = cz ? -1 : 1; if (hg(cx + sx, y, cz) === wall || hg(cx + sx, y, cz) === wall2) hp(cx + sx, y, cz, trim); if (hg(cx, y, cz + sz) === wall || hg(cx, y, cz + sz) === wall2) hp(cx, y, cz + sz, trim); } }   // corner stones
  if (K.cb) for (const cx of [0, W]) for (const cz of [0, D]) hf(cx, GY + 1, cz, cx, ry - 1, cz, trim);   // corner boards
  if (K.tw) {
    const cas = !!K.portal, TR = cas ? 5.5 : 4.5, th = ry + (cas ? 9 : 8), cr = cas ? 6.8 : 5.9, ch = cas ? 10 : 13, flagC = B(MAT.fabric, R.pick(['#c8372d', '#2f5fa8', '#e8b83a', '#3f8a4a']));
    for (const [tx, tz] of K.tw) {
      const cx = tx * W, cz = tz * D;
      if (gar && cx === W && cz === 0) continue;
      for (let dz = -7; dz <= 7; dz++) for (let dx = -7; dx <= 7; dx++) {
        const d = Math.hypot(dx, dz), X = cx + dx, Z = cz + dz, ins = X > 0 && X < W && Z > 0 && Z < D;
        if (d <= TR) for (let y = GY; y <= th; y++) if (!ins || y > ry) hp(X, y, Z, wall);
        for (let k = 0; k < ch; k++) if (d <= cr * (1 - k / ch)) hp(X, th + 1 + k, Z, rid);     // cone
      }
      if (cas) {
        for (let y = th + 3; y <= th + 9; y += 3) { hp(cx - 5, y, cz, 0); hp(cx + 5, y, cz, 0); hp(cx, y, cz - 5, 0); hp(cx, y, cz + 5, 0); }   // arrow slits
        hf(cx, th + 11, cz, cx, th + 16, cz, B(MAT.metal, '#3a3a40')); hf(cx + 1, th + 14, cz, cx + 3, th + 16, cz, flagC);
      } else {   // a turret: a window on every storey, a band under the cone, a spire
        const sx = tx ? 1 : -1, sz = tz ? 1 : -1;
        for (let f = 0; f <= F; f++) { const y = f < F ? GY + f * fh + 5 : ry + 1, y1 = f < F ? y + 5 : th - 1; if (y1 < y) continue; hf(cx - 1, y, cz + 4 * sz, cx + 1, y1, cz + 4 * sz, glass); hf(cx + 4 * sx, y, cz - 1, cx + 4 * sx, y1, cz + 1, glass); }
        for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) { const d = Math.hypot(dx, dz); if (d <= TR + .8 && d > TR - 1 && !(cx + dx > 0 && cx + dx < W && cz + dz > 0 && cz + dz < D)) hp(cx + dx, th, cz + dz, trim); }
        hf(cx, th + ch + 1, cz, cx, th + ch + 3, cz, B(MAT.metal, '#3a3a40'));
      }
    }
  }
  if (K.portal) {
    const flagC = B(MAT.fabric, R.pick(['#c8372d', '#2f5fa8', '#e8b83a', '#3f8a4a']));
    // entrance portal and banners
    hf(dr.x - 2, GY + 1, -1, dr.x - 1, GY + 13 + dhe, -1, plinth); hf(dr.x + 5 + de, GY + 1, -1, dr.x + 6 + de, GY + 13 + dhe, -1, plinth); hf(dr.x - 2, GY + 12 + dhe, -1, dr.x + 6 + de, GY + 14 + dhe, -1, plinth);
    for (const x of [dr.x - 2, dr.x + 2, dr.x + 6 + de]) hf(x, GY + 15 + dhe, -1, x, GY + 16 + dhe, -1, plinth);
    for (const x of [dr.x - 5, dr.x + 8 + de]) { let ok = true; for (let y = GY + 5; y <= GY + 12; y++) for (let a = 0; a < 2; a++) if (hg(x + a, y, 0) !== wall) ok = false; if (ok) hf(x, GY + 5, -1, x + 1, GY + 12, -1, flagC); }
  }
  if (K.tiles) {   // a portal of glazed tiles around the door, two colours in a checker
    for (let y = GY + 1; y <= GY + 14 + dhe; y++) for (let x = dr.x - 2; x <= dr.x + 6 + de; x++) if (x < dr.x || x > dr.x + 4 + de || y > GY + 11 + dhe || (y === GY + 11 + dhe && (x === dr.x || x === dr.x + 4 + de))) hp(x, y, -1, (x + y) & 1 ? tileA : tileW);
    for (const x of [dr.x - 2, dr.x + 2, dr.x + 6 + de]) hp(x, GY + 15 + dhe, -1, tileA);
  }
  if (K.cols) {   // a portico: columns as tall as two storeys, an entablature and a pediment
    const col = B(MAT.marble, '#f4f1ea'), pt = GY + Math.min(F, 2) * fh - 1, xa = Math.max(1, dr.x - 9), xb = Math.min(W - 2, dr.x + 12 + de);
    hf(xa - 1, GY, -7, xb + 2, GY, -1, stone); hf(xa - 1, pt, -7, xb + 2, pt + 1, -1, col); hf(xa - 1, pt + 2, -5, xb + 2, pt + 2, -1, rid);
    for (const x of [xa, dr.x - 3, dr.x + 6 + de, xb]) if (x >= xa && x <= xb) hf(x, GY + 1, -6, x + 1, pt - 1, -5, col);
    for (let k = 0; xa - 1 + 2 * k <= xb + 2 - 2 * k; k++) hf(xa - 1 + 2 * k, pt + 2 + k, -7, xb + 2 - 2 * k, pt + 2 + k, -6, col);
  }
  if (K.ver) {   // a veranda along the front: a lean-to roof on posts or on masonry arches
    const arch = K.ver === 'arch', pc = arch ? wall : trim, xs = (K.tw || []).some(t => !t[0] && !t[1]) ? 6 : 0, xe = (K.tw || []).some(t => t[0] && !t[1]) ? W - 6 : W;
    hf(xs, GY, -5, xe, GY, -1, arch ? stone : B(MAT.wood, '#a47b52')); hf(xs - 1, GY + 12, -6, xe + 1, GY + 12, -5, rid); hf(xs - 1, GY + 13, -4, xe + 1, GY + 13, -1, rid);
    const n = Math.max(2, Math.round((xe - xs) / 7)), xp = [];
    for (let i = 0; i <= n; i++) { let x = Math.round(xs + i * (xe - xs) / n); if (x > dr.x - 3 && x < dr.x + 2) x = dr.x - 2; else if (x >= dr.x + 2 && x < dr.x + 7 + de) x = dr.x + 6 + de; if (!xp.includes(x)) xp.push(x); }
    for (const x of [dr.x - 2, dr.x + 6 + de]) if (!xp.includes(x) && x >= xs && x <= xe) xp.push(x);
    xp.sort((a, b) => a - b);
    xp.forEach((x, i) => {
      hf(x, GY + 1, -5, x, GY + 11, -5, pc);
      const nx = xp[i + 1]; if (nx == null) return;
      if (arch) { hp(x + 1, GY + 11, -5, pc); hp(nx - 1, GY + 11, -5, pc); if (nx - x > 5) { hp(x + 1, GY + 10, -5, pc); hp(nx - 1, GY + 10, -5, pc); hp(x + 2, GY + 11, -5, pc); hp(nx - 2, GY + 11, -5, pc); } }
      if (K.rail && !(x >= dr.x - 2 && nx <= dr.x + 6 + de)) { hf(x + 1, GY + 4, -5, nx - 1, GY + 4, -5, pc); for (let a = x + 2; a < nx; a += 2) hf(a, GY + 1, -5, a, GY + 3, -5, pc); }
    });
  }
  if (K.lamp) { const gl = B(MAT.glow, K.lamp), lz = K.eng ? -6 : -1; for (const x of K.eng ? [dr.x - 2, dr.x + 6 + de] : [dr.x - 3, dr.x + 7 + de]) { hf(x, GY + 8, lz, x, GY + 9, lz, gl); hp(x, GY + 10, lz, dark); } }   // lanterns at the door
  if (K.kryl) {   // a porch on four posts under its own gable, with railings at the sides
    const wd = B(MAT.wood, '#8f6a44'), cx = dr.x + 2;
    hf(dr.x - 2, GY, -6, dr.x + 6 + de, GY, -1, wd);
    for (const x of [dr.x - 2, dr.x + 6 + de]) { for (const z of [-6, -1]) hf(x, GY + 1, z, x, GY + 11, z, wd); hf(x, GY + 4, -5, x, GY + 4, -2, wd); for (let z = -4; z <= -2; z += 2) hf(x, GY + 1, z, x, GY + 3, z, wd); }
    for (let v = -6; v <= 6; v++) hf(cx + v, GY + 12 + ((6 - Math.abs(v)) >> 1), -7, cx + v, GY + 12 + ((6 - Math.abs(v)) >> 1), -1, rid);
    for (let v = -4; v <= 4; v++) hf(cx + v, GY + 12, -6, cx + v, GY + 11 + ((6 - Math.abs(v)) >> 1), -6, wd);
  }
  // --- porch with a canopy ---
  hf(dr.x - 2, GY, -5, dr.x + 6 + de, GY, -1, stone);
  if (!V && !K.portal && !K.tiles && !K.cols && !K.ver && !K.kryl && !(K.balc && F > 1)) {
    if (!K.eng) hf(dr.x - 3, GY + 13, -6, dr.x + 7 + de, GY + 13, -1, flat ? trim : rid);
    const pc = K.eng ? frameC : trim, pt = K.eng ? (F > 1 ? GY + fh - 2 : ry) : GY + 12;
    hf(dr.x - 2, GY + 1, -5, dr.x - 2, pt, -5, pc); hf(dr.x + 6 + de, GY + 1, -5, dr.x + 6 + de, pt, -5, pc);
  }
  // --- garage ---
  if (gar) {
    const g0 = W, g1 = W + gar, gz = GA.d, gh = GA.h;
    hf(g0, GY, 0, g1, GY, gz, B(MAT.concrete, '#a5a5a0'));
    hf(g0, GY + 1, 0, g1, GY + gh, 0, wall); hf(g0, GY + 1, gz, g1, GY + gh, gz, wall); hf(g1, GY + 1, 0, g1, GY + gh, gz, wall);
    hf(g0, GY, 0, g1, GY, 0, plinth); hf(g1, GY, 0, g1, GY, gz, plinth); hf(g0, GY, gz, g1, GY, gz, plinth);
    hf(g0, GY + gh + 1, 0, g1, GY + gh + 1, gz, B(MAT.concrete, '#8d8f92')); hf(g0, GY + gh + 2, 0, g1, GY + gh + 2, 0, trim); hf(g1, GY + gh + 2, 0, g1, GY + gh + 2, gz, trim); hf(g0, GY + gh + 2, gz, g1, GY + gh + 2, gz, trim);
    hf(g0 + GA.di, GY + 1, 0, g1 - GA.di, GY + GA.dh, 0, 0);
    hf(g0 + 4, GY + 1, gz, g0 + 8, GY + 11, gz, 0);
    hf(g1, GY + 6, 10, g1, GY + 9, 18, glass);
    w.fill(ox + g0 + 2, GY - 1, 0, ox + g1 - 2, GY - 1, oz - 1, B(MAT.concrete, '#b3b1aa'));
  }
  // --- lot ---
  R = sub(1);
  const res = new Uint8Array(SX * SZ);
  const mark = (x0, z0, x1, z1) => { for (let z = Math.max(0, z0); z <= Math.min(SZ - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(SX - 1, x1); x++) res[z * SX + x] = 1; };
  const isFree = (x0, z0, x1, z1) => { if (x0 < 4 || z0 < 4 || x1 > SX - 5 || z1 > SZ - 5) return false; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (res[z * SX + x]) return false; return true; };
  const pad = K.pad || 3;
  mark(ox - pad, oz - 7, ox + W + gar + pad, oz + D + pad);
  for (const g of plan.wings || []) mark(ox + g.x0 - 3, oz + g.z0 - 3, ox + g.x1 + 3, oz + g.z1 + 3);
  const px = ox + dr.x + 2;
  w.fill(px - 3, GY - 1, 0, px + 3, GY - 1, oz - 6, B(MAT.stone, '#bdb5a6')); mark(px - 4, 0, px + 4, oz);
  if (gar) mark(ox + W, 0, ox + W + gar, oz);
  if (K.gate) {   // a torii over the path
    const red = B(MAT.plain, '#c8372d'), blk = B(MAT.plain, '#2a2624');
    for (const x of [px - 5, px + 4]) w.fill(x, GY, 10, x + 1, GY + 13, 11, red);
    w.fill(px - 6, GY + 10, 10, px + 6, GY + 11, 11, red); w.fill(px - 8, GY + 14, 10, px + 8, GY + 15, 11, red); w.fill(px - 9, GY + 16, 10, px + 9, GY + 16, 11, blk);
    mark(px - 7, 9, px + 7, 12);
  }
  let backZ = oz + D + wb, terr = null, pool = null;
  if (P.terrace && !(V && V.deck)) {
    const td = [9, 14, 20][G], x0 = ox + 2, x1 = ox + W - 2;
    hfo(2, GY, D + 1, W - 2, GY, D + td, B(MAT.wood, '#a47b52')); mark(x0 - 1, oz + D + 1, x1 + 1, oz + D + td + 2); backZ = Math.max(backZ, oz + D + td); terr = { x0, z0: oz + D + 1 };
  } else if (plan.gdoor) hf(plan.gdoor.x - 1, GY, D + 1, plan.gdoor.x + 5 + ge, GY, D + 3, stone);
  const bw = (plan.wings || []).filter(g => g.side === 'back');
  if (K.wg === 'court' && bw.length === 2) {   // a paved courtyard between the two wings with a fountain in the middle
    const a = Math.min(bw[0].x1, bw[1].x1), b = Math.max(bw[0].x0, bw[1].x0), zd = Math.min(bw[0].z1, bw[1].z1), cx = (a + b) >> 1, cz = D + ((zd - D) >> 1) + 1, wat = B(MAT.water, '#3fb6e0');
    hf(a + 1, GY, D + 1, b - 1, GY, zd, B(MAT.tile, '#d9c9a8'));
    if (b - a >= 12) { for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const d = Math.hypot(dx, dz); if (d <= 3.6) hp(cx + dx, GY + 1, cz + dz, d > 2.5 ? stone : wat); } hf(cx, GY + 1, cz, cx, GY + 3, cz, stone); hp(cx, GY + 4, cz, wat); }
    mark(ox + a, oz + D + 1, ox + b, oz + zd + 2); backZ = Math.max(backZ, oz + zd);
  }
  R = sub(2);
  if (V && V.pool) pool = { x0: ox + V.pool.x0, z0: oz + V.pool.z0, x1: ox + V.pool.x1, z1: oz + V.pool.z1 };   // the pool of a villa lies in its court
  else if (P.pool && G) {
    const pd = G === 2 ? R.int(22, 28) : 18, pw = Math.min(R.int(34, 46), SX - 24);
    const z0 = backZ + 7, z1 = z0 + pd - 1, x0 = P.lot ? R.int(10, Math.max(10, SX - pw - 10)) : clamp(ox + R.int(-6, Math.max(-6, W - pw + 6)), 10, SX - pw - 10), x1 = x0 + pw - 1;   // across the lot the pool lies where the lot seed puts it, behind whatever house stands there
    if (z1 < SZ - 8) {
      const tile = B(MAT.tile, '#8fd3e8'), cop = B(MAT.stone, '#d9d2c4'), wat = B(MAT.water, '#3fb6e0');
      w.fill(x0 - 3, GY - 1, z0 - 3, x1 + 3, GY - 1, z1 + 3, cop);
      w.fill(x0 - 1, GY - 8, z0 - 1, x1 + 1, GY - 1, z1 + 1, tile);
      w.fill(x0, GY - 7, z0, x1, GY - 2, z1, wat); w.fill(x0, GY - 1, z0, x1, GY - 1, z1, 0);
      for (let k = 1; k <= 6; k++) w.fill(x0 + k - 1, GY - 7, z0, x0 + k - 1, GY - 1 - k, z0 + 4, tile);
      mark(x0 - 5, z0 - 5, x1 + 5, z1 + 5); pool = { x0, z0, x1, z1 };
    }
  }
  const bx = SX >> 1;   // back gate: beyond it, a path to the water or into the forest
  mark(bx - 3, SZ - 9, bx + 3, SZ - 1);
  // --- a pond: an uneven oval with a shallow edge, pebbles and reeds on the bank, water lilies ---
  let pond = null;
  const mkPond = (cx, cz, rx, rz) => {
    const wat = B(MAT.water, '#3f9fc0'), mud = B(MAT.dirt, '#4e4436'), reed = B(MAT.leaves, '#5f9a3a'), cat = B(MAT.wood, '#5a3a22'), lily = B(MAT.leaves, '#4f9a3c'), sand = B(MAT.sand, '#d8c9a0');
    const peb = ['#9a968e', '#b5b0a6', '#7f7b75'].map(c => B(MAT.stone, c)), p1 = R() * TAU, p2 = R() * TAU, ex = Math.ceil(rx * 1.25) + 2, ez = Math.ceil(rz * 1.25) + 2;
    for (let z = cz - ez; z <= cz + ez; z++) for (let x = cx - ex; x <= cx + ex; x++) {
      const a = Math.atan2((z - cz) / rz, (x - cx) / rx), d = Math.hypot((x - cx) / rx, (z - cz) / rz) / (1 + .13 * Math.sin(a * 3 + p1) + .07 * Math.sin(a * 5 + p2)), r = R();
      if (d < 1) {
        const dp = d < .5 ? 3 : d < .8 ? 2 : 1;
        w.put(x, GY - 1, z, 0); w.fill(x, GY - 1 - dp, z, x, GY - 2, z, wat); w.put(x, GY - 2 - dp, z, dp === 1 ? sand : mud);
        if (d < .85 && r < .045) { w.put(x, GY - 1, z, lily); if (r < .015) w.put(x, GY, z, B(MAT.petal, r < .008 ? '#f7a8c8' : '#ffffff')); }
      } else if (d < 1.24) {
        if (r < .5) { w.put(x, GY - 1, z, peb[Math.floor(r * 6)]); if (r < .07) w.put(x, GY, z, peb[1]); }
        else if (r > .9) { const h = 1 + Math.floor((r - .9) * 30); w.fill(x, GY, z, x, GY + h - 1, z, reed); if (r > .96) w.put(x, GY + h, z, cat); }
        else w.put(x, GY - 1, z, sand);
      }
    }
    mark(cx - ex, cz - ez, cx + ex, cz + ez); pond = { x0: cx - ex + 2, z0: cz - ez + 2, x1: cx + ex - 2, z1: cz + ez - 2, cx, cz };
  };
  // --- outbuildings: a garden house, a fishing hut, a bathhouse, a greenhouse, a gazebo, a panoramic house. The door looks at the street side (-z) ---
  const OUT_KEYS = ['shed', 'hut', 'bath', 'green', 'gazebo'];
  // outbuildings of lots made since GENV.gl 2 are roomier by the same metrics as the house (HM_NEW): k × the size, wider and taller doors, a wall one cell taller
  // since GENV.gl 4 (HM_XL) half as big again, with walls 3.8 m tall
  const OM = outM(P), ok1 = v => Math.round(v * OM.k), odw = OM.dw - 1;
  const outs = [], xdoors = [], OUT_SIZE = OM.k === 1 ? { shed: [22, 16], hut: [13, 11], bath: [17, 13], green: [14, 20], gazebo: [14, 14], glass: [30, 18] } : OM === HM_XL ? { shed: [40, 30], hut: [24, 21], bath: [32, 24], green: [27, 38], gazebo: [27, 27], glass: [54, 36] } : { shed: [27, 20], hut: [16, 14], bath: [21, 16], green: [18, 25], gazebo: [18, 18], glass: [36, 24] };
  const plank = B(MAT.wood, '#a47b52');
  const mkOut = (k, x0, z0, bw = OUT_SIZE[k][0], bd = OUT_SIZE[k][1]) => {
    const x1 = x0 + bw, z1 = z0 + bd, wh = OM === HM_XL ? 19 : OM.dh + 1, yt = GY + wh;
    if (k === 'glass') {
      // A panoramic house: every wall is glass from the floor to the ceiling. Thin dark posts stand PANE cells apart (the sizes are multiples of it),
      // a flat slab with an overhang floats on top, a deck runs around; the glass door sits in the middle bay of the street side.
      const PANE = 6, fr = B(MAT.plain, '#2f343c'), slab = B(MAT.plain, '#f1eee6'), deck = B(MAT.wood, '#8f6a48'), fl = B(MAT.wood, '#d9c3a0'), top = yt + 1, dx = x0 + (Math.floor(bw / PANE / 2) * PANE) + 1;
      w.fill(x0 - 2, GY, z0 - 4, x1 + 2, GY, z1 + 2, deck); w.fill(x0, GY, z0, x1, GY, z1, fl);
      for (const [a, b, c, d] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) { w.fill(a, GY + 1, b, c, top, d, glass); w.fill(a, top, b, c, top, d, fr); }
      for (let x = x0; x <= x1; x += PANE) for (const z of [z0, z1]) w.fill(x, GY + 1, z, x, top, z, fr);
      for (let z = z0; z <= z1; z += PANE) for (const x of [x0, x1]) w.fill(x, GY + 1, z, x, top, z, fr);
      w.fill(x0 - 3, top + 1, z0 - 4, x1 + 3, top + 1, z1 + 3, slab);
      for (const [a, b, c, d] of [[x0 - 3, z0 - 4, x1 + 3, z0 - 4], [x0 - 3, z1 + 3, x1 + 3, z1 + 3], [x0 - 3, z0 - 4, x0 - 3, z1 + 3], [x1 + 3, z0 - 4, x1 + 3, z1 + 3]]) w.fill(a, top + 1, b, c, top + 1, d, fr);
      w.fill(dx, GY + 1, z0, dx + odw, GY + OM.dh, z0, 0); xdoors.push([OM.glass, dx, GY + 1, z0, 0]);
      w.fill(dx - 1, GY, z0 - 6, dx + odw + 1, GY, z0 - 5, stone);
      mark(x0 - 4, z0 - 7, x1 + 4, z1 + 4); outs.push({ k, x0, z0, x1, z1, h: wh + 1, rh: 1, wm: MAT.glass, wc: '#c4ecfa', rm: MAT.plain, rc: '#f1eee6' }); return;
    }
    if (k === 'gazebo') {
      const wd = B(MAT.wood, '#f1ece0'), rf = B(MAT.roof, plan.roofColor), mx = (x0 + x1) >> 1;
      w.fill(x0, GY, z0, x1, GY, z1, plank); w.fill(mx - 2, GY, z0 - 2, mx + 2, GY, z0 - 1, plank);
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [mx - 3, z0], [mx + 3, z0], [mx, z1], [x0, (z0 + z1) >> 1], [x1, (z0 + z1) >> 1]]) w.fill(x, GY + 1, z, x, yt, z, wd);
      for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) { if (z === z0 && Math.abs(x - mx) < 3) continue; w.put(x, GY + 3, z, wd); if ((x - x0) % 2 === 0) w.fill(x, GY + 1, z, x, GY + 2, z, wd); }
      for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) { w.put(x, GY + 3, z, wd); if ((z - z0) % 2 === 0) w.fill(x, GY + 1, z, x, GY + 2, z, wd); }
      w.fill(x0, yt, z0, x1, yt, z0, wd); w.fill(x0, yt, z1, x1, yt, z1, wd); w.fill(x0, yt, z0, x0, yt, z1, wd); w.fill(x1, yt, z0, x1, yt, z1, wd);
      for (let i = -2, y = yt + 1; i <= bw >> 1; y++, i += 2) { w.fill(x0 + i, y, z0 + i, x1 - i, y, z1 - i, rf); if (x1 - i - (x0 + i) > 3) w.fill(x0 + i + 2, y, z0 + i + 2, x1 - i - 2, y, z1 - i - 2, 0); }
      w.fill(mx, yt + 2 + (bw >> 2), (z0 + z1) >> 1, mx, yt + 5 + (bw >> 2), (z0 + z1) >> 1, wd);
      mark(x0 - 3, z0 - 4, x1 + 3, z1 + 3); outs.push({ k, x0, z0, x1, z1, h: wh, rh: 5, wm: MAT.wood, wc: '#f1ece0', rm: MAT.roof, rc: plan.roofColor }); return;
    }
    const logs = B(MAT.wood, '#9a6e44'), frame = B(MAT.plain, '#f1ece0');
    const S = { shed: [wall, plank, rid, trim, st.mat, plan.wallColor, MAT.roof, plan.roofColor], hut: [B(MAT.wood, '#7a5a3a'), B(MAT.wood, '#8a6a48'), B(MAT.roof, '#4a5a52'), dark, MAT.wood, '#7a5a3a', MAT.roof, '#4a5a52'],
      bath: [logs, plank, B(MAT.roof, '#5a3a2a'), dark, MAT.wood, '#9a6e44', MAT.roof, '#5a3a2a'], green: [glass, B(MAT.stone, '#bdb5a6'), glass, frame, MAT.glass, '#c4ecfa', MAT.glass, '#c4ecfa'] }[k];
    const wl2 = S[0], rf = S[2], tr2 = S[3], gr = k === 'green', dx = k === 'hut' || k === 'bath' ? x0 + 3 : x0 + ((bw - 4) >> 1);
    w.fill(x0, GY, z0, x1, GY, z1, S[1]);
    for (const [a, b, c, d] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) { w.fill(a, GY + 1, b, c, yt, d, wl2); w.fill(a, GY, b, c, GY, d, gr ? frame : plinth); w.fill(a, yt, b, c, yt, d, tr2); }
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) w.fill(x, GY + 1, z, x, yt, z, tr2);
    if (k === 'bath') for (let y = GY + 3; y < yt; y += 3) { w.fill(x0, y, z0, x1, y, z0, tr2); w.fill(x0, y, z1, x1, y, z1, tr2); w.fill(x0, y, z0, x0, y, z1, tr2); w.fill(x1, y, z0, x1, y, z1, tr2); }
    // a gable roof: the ridge runs along the longer side (along z for the greenhouse)
    const along = gr, c = along ? bw : bd, a0 = along ? z0 : x0, a1 = along ? z1 : x1, c0 = along ? x0 : z0, ov = gr ? 0 : 2, sl = gr ? .7 : .6;
    const pt = (a, v, y, id) => along ? w.put(c0 + v, y, a, id) : w.put(a, y, c0 + v, id);
    for (let v = -ov; v <= c + ov; v++) { const h = Math.floor(Math.min(v + ov, c + ov - v) * sl);
      for (let a = a0 - ov; a <= a1 + ov; a++) pt(a, v, yt + 1 + h, gr && ((a - a0) % 5 === 0 || v === c >> 1) ? frame : rf);
      if (v >= 0 && v <= c) for (let y = yt + 1; y <= yt + h; y++) { pt(a0, v, y, gr && v !== c >> 1 ? glass : wl2 === glass ? frame : wl2); pt(a1, v, y, gr && v !== c >> 1 ? glass : wl2 === glass ? frame : wl2); } }
    if (gr) for (let z = z0 + 5; z < z1; z += 5) { w.fill(x0, GY + 1, z, x0, yt, z, frame); w.fill(x1, GY + 1, z, x1, yt, z, frame); }
    // the door and a small porch
    w.fill(dx, GY + 1, z0, dx + odw, GY + OM.dh, z0, 0); xdoors.push([gr ? OM.glass : OM.door, dx, GY + 1, z0, 0]);
    w.fill(dx - 1, GY, z0 - (k === 'hut' ? 4 : 2), (k === 'hut' ? x1 : dx + odw + 1), GY, z0 - 1, k === 'shed' || gr ? stone : plank);
    if (!gr) {   // windows: next to the door, in the back wall and in a side wall
      if (x1 - dx - 5 >= 7) w.fill(dx + 8, GY + 6, z0, Math.min(dx + 12, x1 - 2), GY + 9, z0, glass);
      const mx = (x0 + x1) >> 1, mz = (z0 + z1) >> 1; if (k !== 'bath') w.fill(mx - 2, GY + 6, z1, mx + 2, GY + 9, z1, glass); w.fill(k === 'bath' ? x0 : x1, GY + (k === 'bath' ? 8 : 6), mz - 1, k === 'bath' ? x0 : x1, GY + 9, mz + (k === 'bath' ? 1 : 2), glass);
    }
    if (k === 'shed' && x1 - dx - 5 >= 7) {   // a flower box under the window
      for (let x = dx + 8; x <= Math.min(dx + 12, x1 - 2); x++) { w.put(x, GY + 4, z0 - 1, boxId); w.put(x, GY + 5, z0 - 1, R() < .6 ? B(MAT.petal, R.pick(fcols)) : stemId); }
    } else if (k === 'hut') {   // fishing rods at the wall, a barrel, a landing net
      for (const z of [z0 + 2, z0 + 5]) { w.fill(x1 + 1, GY, z, x1 + 1, GY + 13, z, dark); w.put(x1 + 1, GY + 14, z, B(MAT.plain, '#e8e4da')); }
      w.fill(x0 + 9, GY + 1, z0 - 3, x0 + 10, GY + 3, z0 - 2, logs); w.fill(x0 + 9, GY + 4, z0 - 3, x0 + 10, GY + 4, z0 - 2, B(MAT.water, '#3f9fc0'));
    } else if (k === 'bath') {   // a stone chimney, a tub of cold water and a bench at the wall
      const cs = B(MAT.stone, '#8b8681'); w.fill(x1 - 4, yt + 1, z1 - 4, x1 - 3, yt + 9, z1 - 3, cs);
      w.fill(x1 + 2, GY, z0 + 2, x1 + 6, GY + 3, z0 + 6, logs); w.fill(x1 + 3, GY + 1, z0 + 3, x1 + 5, GY + 3, z0 + 5, 0); w.fill(x1 + 3, GY + 1, z0 + 3, x1 + 5, GY + 2, z0 + 5, B(MAT.water, '#3f9fc0'));
      w.fill(dx + 7, GY + 2, z0 - 2, x1 - 1, GY + 2, z0 - 1, plank); for (const x of [dx + 7, x1 - 1]) w.fill(x, GY, z0 - 2, x, GY + 1, z0 - 1, dark);
    } else if (gr) {   // beds along the glass walls
      const soil = B(MAT.dirt, '#5a4030'), red = B(MAT.petal, '#e43b44');
      for (const [a, b] of [[x0 + 1, x0 + 4], [x1 - 4, x1 - 1]]) { w.fill(a, GY + 1, z0 + 2, b, GY + 2, z1 - 1, soil); w.fill(a === x0 + 1 ? b : a, GY + 1, z0 + 2, a === x0 + 1 ? b : a, GY + 2, z1 - 1, boxId);
        for (let z = z0 + 2; z < z1; z++) for (let x = a; x <= b; x++) if (w.get(x, GY + 2, z) === soil && R() < .6) { const h = R.int(1, 4); w.fill(x, GY + 3, z, x, GY + 2 + h, z, stemId); if (R() < .3) w.put(x, GY + 2 + h, z, R() < .6 ? red : B(MAT.petal, R.pick(fcols))); } }
    }
    const rh = Math.floor((c / 2 + ov) * sl) + 1;
    mark(x0 - 3, z0 - 5, x1 + 8, z1 + 3); outs.push({ k, x0, z0, x1, z1, h: wh, rh, wm: S[4], wc: S[5], rm: S[6], rc: S[7] });
  };
  // a free spot for a building: the back corners first, then anywhere behind the house, then anywhere at all
  const spot = (bw, bd, corners) => {
    const ok = (x, z) => isFree(x - 2, z - 5, x + bw + 7, z + bd + 2), c = [];
    if (corners) { const zb = SZ - 8 - bd; c.push([7, zb], [SX - 14 - bw, zb]); if (R() < .5) c.reverse(); }
    for (const q of c) if (ok(q[0], q[1])) return q;
    for (let t = 0; t < 160; t++) { const x = R.int(7, Math.max(7, SX - 14 - bw)), z = R.int(t < 90 ? Math.min(backZ + 6, SZ - 8 - bd) : 10, Math.max(10, SZ - 8 - bd)); if (ok(x, z)) return [x, z]; }
    // random tries missed a narrow gap (a pool and a pond take most of a small garden): look at every place, from the back fence forward
    for (let z = SZ - 8 - bd; z >= 9; z--) for (let x = 7; x <= SX - 14 - bw; x++) if (ok(x, z)) return [x, z];
    return null;
  };
  const want = k => (P.outs || []).includes(k);
  R = sub(3);
  // the panoramic house is the biggest, so it picks its place first, before the pond (worlds without it stay as they were); on a tight lot it shrinks to a cube of three bays
  if (want('glass')) for (const [bw, bd] of [OUT_SIZE.glass, OM.k === 1 ? [18, 18] : OM === HM_XL ? [36, 36] : [24, 24]]) { const q = spot(bw + 2, bd + 2, true); if (q) { mkOut('glass', q[0] + 1, q[1] + 1, bw, bd); break; } }
  R = sub(4);
  if (P.pond) {
    // with a fishing hut the pond lies right in front of it, with a jetty from the porch over the water
    const hutW = want('hut');
    for (let t = 0; t < 200 && !pond; t++) {
      const sm = t > 120 ? 1 : 0, rx = R.int(9, 12 + G * 2) - sm * 3, rz = R.int(6, 8 + G) - sm * 2, ex = Math.ceil(rx * 1.25) + 2, ez = Math.ceil(rz * 1.25) + 2, tail = hutW && t < 100 ? 20 : 0;
      const cx = R.int(6 + ex, Math.max(6 + ex, SX - 7 - ex)), cz = R.int(Math.min(backZ + 6 + ez, SZ - 8 - ez - tail), Math.max(10 + ez, SZ - 8 - ez - tail));
      const hx = clamp(cx - 5, 7, Math.max(7, SX - 14 - 13)), hz = cz + ez + 5;
      if (!isFree(cx - ex - 1, cz - ez - 1, cx + ex + 1, cz + ez + 1) || (tail && !isFree(hx - 2, cz + ez + 2, hx + 20, hz + 13))) continue;
      mkPond(cx, cz, rx, rz);
      if (tail) {
        mkOut('hut', hx, hz);
        for (let z = cz + Math.round(rz * .45); z <= hz - 5; z++) { w.fill(hx + 3, GY - 1, z, hx + 6, GY - 1, z, plank); if ((z & 3) === 0) for (const x of [hx + 3, hx + 6]) if (w.pm[w.get(x, GY - 2, z)] === MAT.water) w.fill(x, GY - 5, z, x, GY - 2, z, dark); }
      }
    }
  }
  for (const k of ['shed', 'hut', 'bath', 'green', 'gazebo']) if (want(k) && !outs.some(o => o.k === k)) { R = sub(10 + OUT_KEYS.indexOf(k)); const q = spot(OUT_SIZE[k][0], OUT_SIZE[k][1], k !== 'gazebo'); if (q) mkOut(k, q[0], q[1]); }
  // Whatever was asked for is built: when the garden is too full for it (a pool, a pond and several buildings on a narrow lot), the whole lot
  // is made again a little deeper. Lots where everything fits are not touched, so they stay as they were
  if (P.lot && !P.maxZ && (P.deep | 0) < 8 && (P.outs || []).some(k => OUT_SIZE[k] && !outs.some(o => o.k === k))) return buildHouse(plan, Object.assign({}, P, { deep: (P.deep | 0) + 1 }));
  R = sub(6);
  if (P.flowers) {
    const soil = B(MAT.dirt, '#5a4030');
    const bed = (x0, z0, x1, z1) => {
      if (x1 - x0 < 2) return; w.fill(x0, GY - 1, z0, x1, GY - 1, z1, soil);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const r = R(); if (r < .5) { w.put(x, GY, z, stemId); if (r < .32) w.put(x, GY + 1, z, B(MAT.petal, R.pick(fcols))); } }
      mark(x0 - 1, z0 - 1, x1 + 1, z1 + 1);
    };
    if (!K.eng && !K.tw && !K.ver && !K.cols) { bed(ox + 1, oz - 4, ox + dr.x - 4, oz - 2); bed(ox + dr.x + 8 + de, oz - 4, ox + W - 1, oz - 2); }
    for (let i = 0, t = 0; i < (G + lotK) * 2 && t < 60; t++) { const bw = R.int(6, 12), bd = R.int(4, 7), x = R.int(6, SX - bw - 6), z = R.int(oz + D + 6, Math.max(oz + D + 6, SZ - bd - 6)); if (isFree(x - 1, z - 1, x + bw + 1, z + bd + 1)) { bed(x, z, x + bw, z + bd); i++; } }
  }
  const trees = [];   // big trees of the lot: [x, z, height, crown radius, leaf colour], for the view from afar
  const flora = [];   // lots since GENV.gl 1: the trees too tall for the dense world of the lot, drawn by the land
  if (P.trees && (P.gl | 0) >= 1) {
    // The main trees take the roomiest spots and grow as tall as the room lets their kind: a slim birch or a spruce rises high in a
    // corner, an oak needs a lawn to spread. Fruit and ornamental trees fill smaller gaps, bushes of the biome stand between.
    const hx0 = ox - wl - 2, hz0 = oz - 8, hx1 = ox + W + gar + wr + 2, hz1 = backZ + 1, sb = bio === 2 ? 0 : bio;
    const bigKinds = bio === 1 ? ['spruce', 'spruce', 'fir', 'birch', 'pine', 'larch'] : bio === 4 ? ['maple', 'maple', 'birch', 'oak', 'linden', 'larch'] : bio === 5 ? ['sakura', 'sakura', 'willow', 'ginkgo', 'bpine'] : bio === 6 ? ['acacia', 'acacia', 'baobab'] :
      bio === 3 ? ['jtree', 'fig', 'kapok', 'jtree'] : bio === 7 ? ['willow', 'cypress'] : K.big ? K.big.map(k => LOT_SP[k] || 'oak') : ['oak', 'oak', 'maple', 'birch', 'linden', 'willow', 'pine', 'elm', 'spruce', 'aspen', 'sakura'];
    const nBig = bio === 2 ? 0 : P.trees === 1 ? 1 + (G > 0 ? 1 : 0) + lotK : 2 + (G + lotK) * 2, hcap = [56, 74, 92][Math.min(2, G)] + lotK * 16;
    for (let i = 0; i < nBig; i++) {
      R = sub(20 + i); let best = null;
      for (let t = 0; t < 70; t++) {
        const x = R.int(10, SX - 12), z = R.int(10, SZ - 12); if (!isFree(x - 3, z - 3, x + 4, z + 4)) continue;
        let r = Math.min(x - 1, SX - 3 - x, z - 1, SZ - 3 - z) * 1.3, rh = dRect(x + 1, z + 1, hx0, hz0, hx1, hz1) - 1; if (rh < 8) continue; r = Math.min(r, rh * 1.25);
        for (const o of [pool, pond].concat(outs)) if (o) r = Math.min(r, dRect(x + 1, z + 1, o.x0, o.z0, o.x1, o.z1) + 3);
        for (const o of trees) r = Math.min(r, Math.hypot(x - o[0], z - o[1]) - o[3] * .7);
        if (r >= 9 && (!best || r > best[2])) best = [x, z, r];
        if (best && best[2] >= 24) { best[2] = 24; break; }   // roomy enough: the first such spot is taken, so the tree stays where it is when the house beside it changes
      }
      if (!best) break;
      const sp = R.pick(bigKinds), S = SP[sp]; let H = Math.round(Math.min(hcap, S.H[1], Math.max(26, best[2] / (Sp.cr({ sp, H: 1 }) * .8))) * R.range(.8, 1));
      // a neighbour's tall tree stays inside the columns of its own slot of the street: only those columns know the lot
      if (P.maxZ) { const xl = best[0] + 1 + ((SLOT - SX) >> 1), room = Math.min(xl, SLOT - xl, best[1] + 1, SLOT - best[1] - 1) - 1; while (H > 30 && Sp.reach(sp, H) > room) H -= 2; }
      const t = { x: best[0] + 1, z: best[1] + 1, y: GY, H, sp, seed: (R() * 1e9) | 0, b: sb, lot: 1 };
      lotPlant(w, t, flora); mark(best[0] - 3, best[1] - 3, best[0] + 4, best[1] + 4); trees.push([t.x, t.z, H, Sp.cr(t), (bio === 4 && S.al || S.lf)[0], H > 30]);
    }
    const kinds = bio === 1 ? ['spruce', 'fir', 'birch'] : bio === 2 ? ['palm'] : bio === 3 ? ['palm', 'palm', 'jtree', 'bamboo'] : bio === 4 ? ['maple', 'birch', 'apple', 'jmaple'] : bio === 5 ? ['sakura', 'jmaple', 'bamboo', 'bpine'] : bio === 6 ? ['palm', 'acacia'] :
      K.small ? K.small.map(k => k === 'palm' ? k : LOT_SP[k] || 'apple') : ['apple', 'apple', 'birch', 'spruce', 'sakura', 'maple', 'jmaple', 'linden'];
    const n = (P.trees === 1 ? 1 + G + lotK : 3 + (G + lotK) * 2) + (bio === 2 ? 2 + G : 0);
    const clear = (x, z) => trees.every(o => Math.hypot(x - o[0], z - o[1]) > Math.min(o[3], 9) + 4);
    for (let i = 0, t = 0; i < n && t < 300; t++) {
      R = sub(100 + t); const x = R.int(8, SX - 10), z = R.int(8, SZ - 10); if (!isFree(x - 6, z - 6, x + 7, z + 7) || !clear(x, z)) continue;
      const k = R.pick(kinds); if (k === 'palm') growTree(w, R, x, z, k); else lotPlant(w, { x, z, y: GY, H: Math.min(SP[k].H[1], R.int(k === 'apple' ? 10 : 12, k === 'apple' || k === 'jmaple' ? 20 : 28)), sp: k, seed: (R() * 1e9) | 0, b: sb, lot: 1 }, null);
      mark(x - 3, z - 3, x + 4, z + 4); i++;
    }
    R = sub(8);
    for (let i = 0, t = 0; i < n + 3 + G * 2 && t < 240; t++) { const x = R.int(6, SX - 8), z = R.int(6, SZ - 8); if (isFree(x - 4, z - 4, x + 4, z + 4)) { lotPlant(w, { x, z, y: GY, kind: 'bush', b: sb, th: 0, seed: (R() * 1e9) | 0, v: R(), a: 0, R: 6 }, null); mark(x - 3, z - 3, x + 3, z + 3); i++; } }
  } else if (P.trees) {
    // majestic trees: look for the most spacious spots; the crown does not touch the house and does not hang over the pool
    const hx0 = ox - wl - 2, hz0 = oz - 8, hx1 = ox + W + gar + wr + 2, hz1 = backZ + 1;
    const bigKinds = bio === 1 ? ['snowy', 'snowy', 'birch'] : bio === 4 ? ['maple', 'maple', 'birch', 'oak'] : bio === 5 ? ['sakura', 'sakura', 'willow'] : bio === 2 || bio === 6 ? ['oak'] : bio === 3 ? ['oak', 'willow'] : bio === 7 ? ['willow', 'oak'] :
      K.big || ['oak', 'oak', 'maple', 'birch', 'sakura', 'willow', 'pine'];
    const nBig = bio === 2 ? 0 : P.trees === 1 ? 1 + (G > 0 ? 1 : 0) + lotK : 2 + (G + lotK) * 2;
    for (let i = 0; i < nBig; i++) {
      R = sub(20 + i); let best = null;
      for (let t = 0; t < 70; t++) {
        const x = R.int(10, SX - 12), z = R.int(10, SZ - 12); if (!isFree(x - 3, z - 3, x + 4, z + 4)) continue;
        let r = Math.min(x - 1, SX - 3 - x, z - 1, SZ - 3 - z, dRect(x + 1, z + 1, hx0, hz0, hx1, hz1) - 1);
        for (const o of [pool, pond].concat(outs)) if (o) r = Math.min(r, dRect(x + 1, z + 1, o.x0, o.z0, o.x1, o.z1) + 3);
        for (const o of trees) r = Math.min(r, Math.hypot(x - o[0], z - o[1]) - o[3] * .75);
        if (r >= 9 && (!best || r > best[2])) best = [x, z, r];
        if (best && best[2] >= 15) { best[2] = 15; break; }   // roomy enough: the first such spot is taken, so the tree stays where it is when the house beside it changes
      }
      if (!best) break;
      const info = bigTree(w, R, best[0], best[1], R.pick(bigKinds), Math.min(Math.floor(best[2]), R.int(12, 17)));
      mark(best[0] - 3, best[1] - 3, best[0] + 4, best[1] + 4); trees.push([best[0] + 1, best[1] + 1, info.h, info.r, info.c]);
    }
    const kinds = bio === 1 ? ['pine'] : bio === 2 ? ['palm'] : bio === 3 ? ['palm', 'palm', 'oak'] : bio === 4 ? ['maple', 'maple', 'birch'] : bio === 5 ? ['sakura'] : bio === 6 ? ['palm', 'oak'] : K.small ? K.small : ['oak', 'apple', 'apple', 'birch', 'pine', 'sakura', 'maple'];
    const n = (P.trees === 1 ? 1 + G + lotK : 3 + (G + lotK) * 2) + (bio === 2 ? 2 + G : 0);
    const clear = (x, z) => trees.every(o => Math.hypot(x - o[0], z - o[1]) > o[3] + 4);
    for (let i = 0, t = 0; i < n && t < 300; t++) { R = sub(100 + t); const x = R.int(8, SX - 10), z = R.int(8, SZ - 10); if (isFree(x - 6, z - 6, x + 7, z + 7) && clear(x, z)) { growTree(w, R, x, z, R.pick(kinds)); mark(x - 3, z - 3, x + 4, z + 4); i++; } }
    const bush = B(MAT.leaves, bio === 1 ? '#3a6a44' : bio === 2 ? '#8a9a4a' : bio === 4 ? '#c8802c' : '#4a9440');
    R = sub(8);
    for (let i = 0, t = 0; i < n + 2 && t < 200; t++) { const x = R.int(5, SX - 8), z = R.int(5, SZ - 8); if (isFree(x - 1, z - 1, x + 4, z + 4)) { w.fill(x, GY, z, x + 2, GY + 1, z + 2, bush); w.fill(x + 1, GY + 2, z, x + 1, GY + 2, z + 2, bush); w.fill(x, GY + 2, z + 1, x + 2, GY + 2, z + 1, bush); mark(x, z, x + 2, z + 2); i++; } }
  }
  R = sub(9);
  if (P.fence === 1) {
    const fc = K.fence ? B(K.fence[0], K.fence[1]) : B(MAT.wood, R.pick(['#f1ece0', '#9a6e44', '#6e4a2e']));
    // a Gulf villa (gh 9) stands behind a solid wall of about 1.8 m with a coping: the gate, the garage and the back gate stay open
    const wall = K.par === 'gulf' && (P.gh | 0) >= 9, cap = wall ? B(MAT.plain, '#f4eee2') : 0;
    const post = (x, z) => { if (z === SZ - 1 && Math.abs(x - bx) <= 2) return; if (z === 0 && (Math.abs(x - px) <= 3 || (gar && x >= ox + W + 2 && x <= ox + W + gar - 2))) return; if (wall) { w.fill(x, GY, z, x, GY + 8, z, fc); w.put(x, GY + 9, z, cap); return; } w.fill(x, GY, z, x, GY + ((x + z) % 6 === 0 ? 5 : (x + z) % 2 ? 3 : 4), z, fc); };
    for (let x = 0; x < SX; x++) { post(x, 0); post(x, SZ - 1); } for (let z = 1; z < SZ - 1; z++) { post(0, z); post(SX - 1, z); }
  } else if (P.fence === 2) {
    const hd = B(MAT.leaves, '#3d8a3c');
    const col = (x, z) => { if (z >= SZ - 2 && Math.abs(x - bx) <= 2) return; if (z < 2 && (Math.abs(x - px) <= 3 || (gar && x >= ox + W + 2 && x <= ox + W + gar - 2))) return; w.fill(x, GY, z, x, GY + 4 + (R() < .35 ? 1 : 0), z, hd); };
    for (let x = 0; x < SX; x++) for (const z of [0, 1, SZ - 2, SZ - 1]) col(x, z);
    for (let z = 2; z < SZ - 2; z++) for (const x of [0, 1, SX - 2, SX - 1]) col(x, z);
  }
  // doors in the openings (the "door" item from the library, opens when approached)
  const doors = [], hm = planM(plan), glassOf = d => (d.w || 5) === hm.dw ? hm.glass : 'door_glass';
  plan.floors.forEach((fl, f) => { for (const d of fl.doors) if (d.w === hm.dw && d.h === hm.dh) doors.push([hm.door, ox + d.x, GY + f * fh + 1, oz + d.z, d.ax === 'x' ? 0 : 1]); });
  for (const d of plan.xd || []) doors.push([d.s ? hm.door : glassOf(d), ox + d.x, GY + d.f * fh + 1, oz + d.z, d.ax === 'x' ? 0 : 1]);
  doors.push([hm.door, ox + dr.x, GY + 1, oz, 0]); if (plan.gdoor) doors.push([glassOf(plan.gdoor), ox + plan.gdoor.x, GY + 1, oz + D, 2]);
  for (const d of xdoors) doors.push(d);
  if (P.fence) { doors.push(['gate', px - 2, GY, 0, 0]); doors.push(['gate', bx - 2, GY, SZ - 1, 0]); }
  const rooms = [];
  plan.floors.forEach((fl, f) => { for (const r of fl.rooms) if (r.type !== 'corr') rooms.push([f, r.type, r.x0, r.z0, r.x1, r.z1]); });
  plan.floors.forEach((fl, f) => { for (const r of fl.rooms) if (r.type === 'corr') rooms.push([f, r.type, r.x0, r.z0, r.x1, r.z1]); });
  const box = { x0: ox, z0: oz, x1: ox + W + 1, z1: oz + D + 1, h: F * fh, rh: Math.max(2, roofH - 1), wm: st.mat, wc: plan.wallColor, rm: flat ? MAT.concrete : plan.roofMat || MAT.roof, rc: flat ? '#8d8f92' : plan.roofColor };   // simplified view of the house from afar
  w.meta = { garden: G, ox, oz, plan, doors, pool, pond, outs, terrace: terr, rooms, nf: F, fh, box, trees, flora, back: bx, spawn: { x: px + .5, y: GY, z: 3.5, yaw: 0 } };
  return w;
}
