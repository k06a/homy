// ---------- the top 100 building types of a town (worlds since GENV.gw BLDG_GW) ----------
// BLDG_TOP is the list: the 100 most common kinds of buildings and places of real towns, and where each lives in the generator.
// Forty-five of them were already there (homes of 36_arch.js, the venues of 47_venue.js, CIVIC of 34_settle.js, parks, squares,
// car parks, bus stops); this file adds the other 55 in two ways:
//   1. ground-floor venues (BLDG_VEN, `bg: 1`): a shoe shop, a dentist, a burger bar… They join VENUES, the quarters of a planned town
//      give them out by their menu (BLDG_MENU, merged into Urban.pick through P.menu) and the interior comes from the venue recipe of
//      47_venue.js or from a recipe here (`inn`).
//   2. buildings of their own (BLDG): a gas station, a cinema, a stadium, a building site with a crane… Bldg.place puts them on lots
//      by district rules (the role of the quarter, how far from the middle, how many for a village / town / city) right after the
//      public institutions, and Bldg.MK builds each one from volumes and boxes, so it is seen from afar like any other building.
//      The ones with a door are venues too: their interior is made when the player comes near (Bldg.inner).
// Everything is a pure function of the seed. Worlds made before BLDG_GW keep their towns: Settle.plan calls Bldg.place only for newer ones,
// and the new venues weigh nothing anywhere else.
const BLDG_GW = 12;
SM.DIRT = 13;   // bare ground inside a lot (a building site, a substation): drawn like a path, but no street and not driven on

// [id, emoji, ru, en, where]: 'have' — already in the game (venue / CIVIC / homes / places), 'ven' — a new ground-floor venue, 'own' —
// a new building of its own, 'thread' — made by a parallel piece of work (multistorey garages, airports)
const BLDG_TOP = [
  ['house', '🏠', 'have'], ['row', '🏘️', 'have'], ['block', '🏢', 'have'], ['tower', '🏙️', 'have'],
  ['market', '🛒', 'have'], ['grocery', '🥫', 'have'], ['general', '🏪', 'have'], ['bakery', '🥖', 'have'], ['butcher', '🥩', 'have'], ['fish', '🐟', 'have'], ['green', '🍎', 'have'], ['sweets', '🍬', 'ven'], ['wine', '🍷', 'ven'], ['hall', '🧺', 'own'],
  ['clothes', '👗', 'have'], ['shoes', '👟', 'ven'], ['jewel', '💍', 'ven'], ['optic', '👓', 'ven'], ['books', '📚', 'have'], ['toys', '🧸', 'have'], ['tech', '📺', 'have'], ['furniture', '🛋️', 'ven'], ['sport', '⚽', 'ven'],
  ['bikes', '🚲', 'ven'], ['music', '🎸', 'ven'], ['flowers', '🌷', 'have'], ['pets', '🐾', 'have'], ['hardware', '🔧', 'have'], ['dept', '🛍️', 'own'], ['mall', '🏬', 'own'], ['kiosk', '📰', 'own'],
  ['pharmacy', '💊', 'have'], ['hospital', '🏥', 'have'], ['clinic', '🩺', 'own'], ['dentist', '🦷', 'ven'], ['vet', '🐕', 'ven'],
  ['barber', '💈', 'have'], ['salon', '💅', 'ven'], ['laundry', '🫧', 'have'], ['tailor', '🧵', 'ven'], ['bank', '🏦', 'have'], ['post', '✉️', 'have'], ['realty', '🔑', 'ven'], ['office', '🏢', 'have'],
  ['cafe', '☕', 'have'], ['pizza', '🍕', 'have'], ['ice', '🍦', 'have'], ['tavern', '🍺', 'have'], ['bar', '🍸', 'have'], ['rest', '🍽️', 'ven'], ['burger', '🍔', 'ven'], ['noodle', '🍜', 'ven'], ['kebab', '🌯', 'ven'], ['tea', '🫖', 'ven'], ['club', '🪩', 'ven'],
  ['hotel', '🏨', 'own'], ['motel', '🛏️', 'own'],
  ['townhall', '🏛️', 'have'], ['police', '🚓', 'have'], ['fire', '🚒', 'have'], ['court', '⚖️', 'own'], ['culture', '🎭', 'own'],
  ['kinder', '🧒', 'have'], ['school', '🏫', 'have'], ['uni', '🎓', 'own'], ['library', '📖', 'have'],
  ['landmark', '⛪', 'have'], ['chapel', '🛐', 'own'], ['cemetery', '🪦', 'own'],
  ['cinema', '🎬', 'own'], ['theatre', '🎭', 'own'], ['museum', '🏺', 'own'], ['bowling', '🎳', 'own'], ['fair', '🎡', 'own'], ['park', '🌳', 'have'], ['square', '⛲', 'have'], ['play', '🛝', 'have'],
  ['stadium', '🏟️', 'own'], ['gym', '🏋️', 'ven'], ['pool', '🏊', 'own'], ['pitch', '🥅', 'own'], ['courts', '🎾', 'own'], ['skate', '🛹', 'own'],
  ['stop', '🚏', 'have'], ['carpark', '🅿️', 'have'], ['garage', '🏗️', 'thread'], ['airport', '✈️', 'thread'], ['busst', '🚌', 'own'], ['rail', '🚉', 'own'], ['fuel', '⛽', 'own'], ['wash', '🧽', 'own'], ['service', '🛠️', 'own'], ['dealer', '🚗', 'own'],
  ['works', '🛠️', 'have'], ['factory', '🏭', 'own'], ['warehouse', '📦', 'own'], ['site', '🏗️', 'own'], ['watertower', '🗼', 'own'], ['substation', '⚡', 'own'], ['farm', '🐄', 'own'],
];

// worlds whose railway stations have a hall by the line (RL_HGW of 35_track.js; kept here so the town plan does not need the railway code)
const BLDG_HALL_GW = 54;
// Worlds since REAL_GW (Anton asked on 2026-12-02 to check every construction against the size of people): the sports grounds and the halls
// people sit in at the sizes of real ones, against the person 1.75 m tall (build/scale.mjs, docs/SCALE.md). In cells of 20 cm:
//   goal — a futsal goal (FIFA Futsal Laws, law 1): 3 × 2 m clear; pitch — the smallest futsal pitch for national games, 25 × 16 m;
//   basket — a FIBA court 28 × 15 m, rim 3.05 m up, board 1.8 × 1.05 m from 2.9 m; tennis — an ITF doubles court 23.77 × 10.97 m, net
//   0.914 m in the middle (posts to 1 m); vnet / vcourt — FIVB beach volleyball, the top of the net 2.4 m up (2.43), court 16 × 8 m; lane — World Athletics, 1.22 m a lane;
//   row / seat — the pitch of the rows (0.95 m) and of the seats (0.55 × 1.15, our people are stocky) of a cinema, a theatre, a church.
// Earlier towns had them at a third to two thirds of that (a goal 1.4 m high, a lane 0.4 m wide, rows 0.6 m apart).
const REAL_GW = 71;
const SPR = { area: .15, goal: [15, 10], pitch: [125, 80], basket: [140, 75], rim: 15, board: [9, 5, 14], tennis: [119, 55], tnet: 4, vnet: 11, vcourt: [80, 40], lane: 6, row: 5, seat: 3, lit: 90 };
// the lots at the real sizes: the field, its run-off and the fence (stadium: the pitch, three lanes, five tiers of stands); the indoor pool
// holds a 25 m pool (FINA short course), the bowling alley 18.29 m lanes with the approach and the pinsetters behind them
// Open-air fields keep their lots: a futsal pitch (28 × 18 m with its margins), a tennis court in its run-off (37 × 19 m) or a track of real
// lanes round a pitch is bigger than any block between the streets of today's towns (measured over the 46 town cultures: not one fits), so
// they get the real heights (goals, hoops, boards, nets) on the field their lot holds, and the real lines only where the lot holds them
// (Bldg.courts: `fits`). The real fields wait for towns that leave room for them (docs/SCALE.md, owner: town layout)
const BLDG_RL = { pool: { w: [62, 70], d: [150, 158] }, bowling: { w: [46, 54], d: [134, 142] }, sand: { w: [96, 104], d: [56, 62] } };
// palettes of the new trades (merged into VEN_PAL)
const BLDG_PAL = {
  shoes: ['#2a2a30', '#8a5a36', '#f4f1ea', '#b8372c', '#3a5fa8', '#c9a26e'], jewel: ['#d8b040', '#e8eef2', '#c8d0d8', '#d8443c', '#3a7fa8', '#3e8948'],
  specs: ['#2a2a30', '#8a5a36', '#c8d0d8', '#3a5fa8', '#b8372c'], sport: ['#e8443c', '#3a9ad8', '#f2d24a', '#5ac85a', '#f4f1ea', '#2a2a30', '#f08a2a'],
  music: ['#5a3a22', '#8a5a36', '#2a2a30', '#d8b040', '#b8372c', '#f4f1ea'], fabric: ['#b8372c', '#3a5fa8', '#3e8948', '#e8a030', '#68386c', '#f4f1ea', '#c9a26e'],
};
// the new ground-floor venues. Fields as in VENUES; bg — belongs to this file (zero weight in towns made before BLDG_GW); inn — an interior recipe of Bldg.IN
const BLDG_VEN = {
  sweets: { e: '🍬', n: tr('Кондитерская', 'Sweet shop'), c: '#e86a9a', i: '......./X.XXX.X/XXXXXXX/XXXXXXX/X.XXX.X/......./.......', h: [9, 20], p: 'sweet', q: 'sweet', cen: 'low', ctr: 'disp', w: 0, old: 1 },
  wine: { e: '🍷', n: tr('Вино и напитки', 'Wine shop'), c: '#6a1f3a', i: '...X.../...X.../..XXX../..XXX../..X.X../..XXX../..XXX..', h: [10, 22], p: 'drink', q: 'drink', cen: 'gond', ctr: 'plain', w: 0, old: 1 },
  shoes: { e: '👟', n: tr('Обувь', 'Shoe shop'), c: '#8a5a36', i: '.XX..../.XX..../.XX..../.XXX.../.XXXXX./XXXXXXX/.......', h: [10, 20], p: 'shoes', q: 'shoes', pt: 3, cen: 'low', ctr: 'plain', w: 0, old: 1 },
  jewel: { e: '💍', n: tr('Ювелирный', 'Jeweller'), c: '#2a2a30', f: '#d8b040', i: '.XXXXX./XX.X.XX/XXXXXXX/.XXXXX./..XXX../...X.../.......', h: [10, 19], p: 'jewel', q: 'jewel', pt: 3, cen: 'low', ctr: 'disp', w: 0, old: 1 },
  optic: { e: '👓', n: tr('Оптика', 'Optics shop'), c: '#3a7fa8', i: '......./......./XXX.XXX/X.XXX.X/XXX.XXX/......./.......', h: [10, 19], p: 'specs', q: 'specs', pt: 3, cen: 'desk', ctr: 'plain', w: 0, j: tr('Окулист', 'Optician') },
  furniture: { e: '🛋️', n: tr('Мебель', 'Furniture store'), c: '#8a5a36', i: '......./.XXXXX./.X...X./XXXXXXX/XXXXXXX/X.....X/.......', h: [10, 20], p: 'fabric', q: 'fabric', inn: 'furniture', w: 0, old: 1 },
  sport: { e: '⚽', n: tr('Спорттовары', 'Sports shop'), c: '#3a9ad8', i: '..XXX../.X.X.X./XXXXXXX/X.XXX.X/XXXXXXX/.X.X.X./..XXX..', h: [10, 20], p: 'sport', q: 'sport', cen: 'rack', ctr: 'plain', w: 0 },
  bikes: { e: '🚲', n: tr('Велосипеды', 'Bike shop'), c: '#3e8948', i: '.....X./...XXX./..X.X../XX.X.XX/X.XX..X/XX...XX/.......', h: [10, 19], p: 'tools', q: 'sport', inn: 'bikes', w: 0, j: tr('Механик', 'Mechanic') },
  music: { e: '🎸', n: tr('Музыкальные инструменты', 'Music shop'), c: '#5a3a22', f: '#d8b040', i: '...XXXX/...X..X/...X..X/...X..X/.XXX.XX/XXXX.XX/.XX....', h: [10, 20], p: 'music', q: 'music', inn: 'music', w: 0, old: 1 },
  dentist: { e: '🦷', n: tr('Стоматология', 'Dental clinic'), c: '#f4f1ea', f: '#3a9ad8', i: '.XX.XX./XXXXXXX/XXXXXXX/.XXXXX./.XX.XX./.X...X./.X...X.', h: [8, 19], inn: 'dentist', w: 0, j: tr('Стоматолог', 'Dentist') },
  vet: { e: '🐕', n: tr('Ветклиника', 'Vet clinic'), c: '#3e8948', f: '#f4f1ea', i: 'X.....X/XX...XX/XXXXXXX/X.X.X.X/XXXXXXX/.XXXXX./..XXX..', h: [8, 20], p: 'feed', q: 'meds', inn: 'vet', w: 0, old: 1, j: tr('Ветеринар', 'Vet') },
  salon: { e: '💅', n: tr('Салон красоты', 'Beauty salon'), c: '#e86ad8', i: '..XXX../.X...X./.X...X./.X...X./..XXX../...X.../...X...', h: [9, 20], p: 'home', q: 'home', cen: 'chair', ctr: 'plain', w: 0, j: tr('Стилист', 'Stylist') },
  tailor: { e: '🧵', n: tr('Ателье', 'Tailor’s shop'), c: '#68386c', i: 'XXXXXXX/.X...X./.XXXXX./.XXXXX./.XXXXX./.X...X./XXXXXXX', h: [9, 19], p: 'fabric', q: 'fabric', inn: 'tailor', w: 0, old: 1, j: tr('Портной', 'Tailor') },
  realty: { e: '🔑', n: tr('Агентство недвижимости', 'Estate agency'), c: '#31506a', i: '...X.../..XXX../.XXXXX./XXXXXXX/.X...X./.X.X.X./.XXXXX.', h: [9, 18], p: 'parcel', q: 'books', pt: 3, cen: 'desk', ctr: 'plain', w: 0, j: tr('Риелтор', 'Estate agent') },
  rest: { e: '🍽️', n: tr('Ресторан', 'Restaurant'), c: '#2a2a30', f: '#d8b040', i: '...X.../..XXX../.XXXXX./XXXXXXX/XXXXXXX/......./XXXXXXX', h: [12, 24], p: 'drink', q: 'drink', cen: 'table', ctr: 'plain', back: 'oven', w: 0, old: 1, j: tr('Официант', 'Waiter') },
  burger: { e: '🍔', n: tr('Бургерная', 'Burger bar'), c: '#e8a030', f: '#b8372c', i: '..XXX../.XXXXX./......./XXXXXXX/......./.XXXXX./.......', h: [10, 23], p: 'drink', q: 'food', cen: 'table', ctr: 'plain', back: 'fridge', ext: 'table', w: 0, j: tr('Повар', 'Cook') },
  noodle: { e: '🍜', n: tr('Суши и лапша', 'Noodle bar'), c: '#b8372c', f: '#f4f1ea', i: '.....X./....X../...X.../XXXXXXX/.XXXXX./..XXX../.......', h: [11, 23], p: 'drink', q: 'fish', cen: 'table', ctr: 'bar', back: 'oven', w: 0, j: tr('Повар', 'Cook') },
  kebab: { e: '🌯', n: tr('Шаурма', 'Kebab shop'), c: '#d8443c', f: '#f2d24a', i: '...X.../..XXX../..XXX../..XXX../..XXX../...X.../...X...', h: [10, 24], p: 'drink', q: 'meat', cen: 'table', ctr: 'disp', back: 'oven', ext: 'table', w: 0, old: 1, j: tr('Повар', 'Cook') },
  tea: { e: '🫖', n: tr('Чайная', 'Tea house'), c: '#3e7a48', f: '#f2d24a', i: '......./..XXX.X/XXXXXXX/X.XXXX./XXXXXX./.XXXX../.......', h: [9, 22], p: 'drink', q: 'sweet', cen: 'table', ctr: 'bar', w: 0, old: 1 },
  club: { e: '🪩', n: tr('Ночной клуб', 'Nightclub'), c: '#2a2a30', f: '#e86ad8', i: '...X.../..XXX../.X.X.X./XXXXXXX/.X.X.X./..XXX../.......', h: [18, 24], p: 'drink', q: 'drink', inn: 'club', w: 0, j: tr('Диджей', 'DJ') },
  gym: { e: '🏋️', n: tr('Фитнес-клуб', 'Gym'), c: '#2a2a30', f: '#f08a2a', i: '......./X.....X/XX...XX/XXXXXXX/XX...XX/X.....X/.......', h: [7, 23], p: 'sport', q: 'sport', inn: 'gym', w: 0, j: tr('Тренер', 'Coach') },
  // buildings of their own that have a door (Bldg.MK registers them as venues; never picked for a shop of an ordinary building)
  hall: { e: '🧺', n: tr('Крытый рынок', 'Market hall'), c: '#b8743a', i: 'XXXXXXX/X.X.X.X/XXXXXXX/.X...X./.X...X./XXXXXXX/.......', h: [7, 18], p: 'veg', q: 'veg', inn: 'hall', w: 0, civ: 2, j: tr('Торговец', 'Trader') },
  dept: { e: '🛍️', n: tr('Универмаг', 'Department store'), c: '#b8372c', f: '#f2d24a', i: '..XXX../.X...X./XXXXXXX/XXXXXXX/XXXXXXX/XXXXXXX/XXXXXXX', h: [10, 21], p: 'cloth', q: 'cloth', inn: 'dept', w: 0, civ: 2 },
  mall: { e: '🏬', n: tr('Торговый центр', 'Shopping mall'), c: '#3a5fa8', f: '#f4f1ea', i: 'X.....X/XX...XX/X.X.X.X/X..X..X/X.....X/X.....X/.......', h: [10, 22], p: 'cloth', q: 'toys', inn: 'mall', w: 0, civ: 2 },
  clinic: { e: '🩺', n: tr('Поликлиника', 'Clinic'), c: '#3aa0a0', f: '#f4f1ea', i: '.XXXXX./XX.X.XX/X..X..X/XXXXXXX/X..X..X/XX.X.XX/.XXXXX.', h: [8, 20], p: 'meds', q: 'meds', inn: 'clinic', w: 0, civ: 2, j: tr('Врач', 'Doctor') },
  hotel: { e: '🏨', n: tr('Гостиница', 'Hotel'), c: '#31506a', f: '#d8b040', i: '......./X....../X.XX.../XXXXXXX/XXXXXXX/X.....X/.......', h: [0, 24], inn: 'hotel', w: 0, civ: 2, j: tr('Портье', 'Receptionist') },
  motel: { e: '🛏️', n: tr('Мотель', 'Motel'), c: '#d8443c', f: '#f2d24a', i: '......./X....../X.XX.../XXXXXXX/XXXXXXX/X.....X/.......', h: [0, 24], inn: 'motel', w: 0, civ: 2, j: tr('Портье', 'Receptionist') },
  court: { e: '⚖️', n: tr('Суд', 'Courthouse'), c: '#31506a', i: '...X.../XXXXXXX/X..X..X/X..X..X/XX.X.XX/...X.../.XXXXX.', h: [9, 17], inn: 'court', w: 0, civ: 2, j: tr('Судья', 'Judge') },
  culture: { e: '🎭', n: tr('Дом культуры', 'Community centre'), c: '#68386c', f: '#f2d24a', i: '...X.../..XXX../XXXXXXX/.XXXXX./..XXX../.XX.XX./X.....X', h: [10, 22], inn: 'stage', w: 0, civ: 2, j: tr('Служащий', 'Clerk') },
  uni: { e: '🎓', n: tr('Колледж', 'College'), c: '#31506a', f: '#f2d24a', i: '...X.../.XXXXX./XXXXXXX/.XXXXX./.X...X./.XXXXX./.......', h: [8, 20], inn: 'uni', w: 0, civ: 2, j: tr('Преподаватель', 'Lecturer') },
  chapel: { e: '🛐', n: tr('Храм', 'Place of worship'), c: '#d8b040', i: '...X.../..XXX../...X.../.XXXXX./...X.../...X.../...X...', h: [7, 20], inn: 'chapel', w: 0, civ: 2, nos: 1, j: tr('Священнослужитель', 'Clergy') },
  cinema: { e: '🎬', n: tr('Кинотеатр', 'Cinema'), c: '#b8372c', f: '#f2d24a', i: 'XXXXXXX/X.X.X.X/XXXXXXX/XXXXXXX/X.....X/X.....X/XXXXXXX', h: [12, 24], inn: 'cinema', w: 0, civ: 2, j: tr('Киномеханик', 'Projectionist') },
  theatre: { e: '🎭', n: tr('Театр', 'Theatre'), c: '#6a1f3a', f: '#d8b040', i: '.XXXXX./XXXXXXX/X.XXX.X/XXXXXXX/XX...XX/.XXXXX./..XXX..', h: [12, 23], inn: 'stage', w: 0, civ: 2, j: tr('Актёр', 'Actor') },
  museum: { e: '🏺', n: tr('Музей', 'Museum'), c: '#7a4a2a', f: '#f2d24a', i: '.XXXXX./..XXX../.XXXXX./XXXXXXX/XXXXXXX/.XXXXX./..XXX..', h: [10, 18], inn: 'museum', w: 0, civ: 2, j: tr('Экскурсовод', 'Guide') },
  bowling: { e: '🎳', n: tr('Боулинг', 'Bowling alley'), c: '#3a5fa8', f: '#f4f1ea', i: '.X...../XXX..../.X...../XXX.XX./XXXXXXX/XXX.XXX/XXX.XX.', h: [12, 24], inn: 'bowling', w: 0, civ: 2 },
  pool: { e: '🏊', n: tr('Бассейн', 'Swimming pool'), c: '#3a9ad8', f: '#f4f1ea', i: '......./.X.X.X./X.X.X.X/......./.X.X.X./X.X.X.X/.......', h: [7, 22], inn: 'pool', w: 0, civ: 2, j: tr('Тренер', 'Coach') },
  busst: { e: '🚌', n: tr('Автовокзал', 'Bus station'), c: '#3e8948', f: '#f4f1ea', i: 'XXXXXXX/X.X.X.X/X.X.X.X/XXXXXXX/XXXXXXX/.X...X./.......', h: [5, 23], inn: 'station', w: 0, civ: 2, j: tr('Кассир', 'Cashier') },
  rail: { e: '🚉', n: tr('Вокзал', 'Railway station'), c: '#31506a', f: '#f4f1ea', i: '.XXXXX./.X...X./.XXXXX./.XXXXX./.X.X.X./..X.X../.X...X.', h: [5, 24], inn: 'station', w: 0, civ: 2, j: tr('Кассир', 'Cashier') },
  fuel: { e: '⛽', n: tr('Заправка', 'Gas station'), c: '#d8443c', f: '#f4f1ea', i: 'XXXX.../X..X.X./X..X..X/XXXX..X/XXXX..X/XXXX.XX/XXXX...', h: [0, 24], p: 'drink', q: 'food', cen: 'gond', ctr: 'plain', back: 'fridge', w: 0, civ: 2, nos: 1 },
  wash: { e: '🧽', n: tr('Автомойка', 'Car wash'), c: '#3a9ad8', f: '#f4f1ea', i: '.X.X.X./X.X.X.X/......./.XXXXX./XXXXXXX/.X...X./.......', h: [8, 22], inn: 'wash', w: 0, civ: 2, j: tr('Мойщик', 'Car washer') },
  service: { e: '🛠️', n: tr('Автосервис', 'Car repair'), c: '#e8862a', f: '#2a2a30', i: '.X.X.X./XXXXXXX/.XX.XX./XX...XX/.XX.XX./XXXXXXX/.X.X.X.', h: [8, 19], p: 'tools', q: 'tools', inn: 'service', w: 0, civ: 2, j: tr('Механик', 'Mechanic') },
  dealer: { e: '🚗', n: tr('Автосалон', 'Car dealer'), c: '#2a2a30', f: '#6ad8f0', i: '......./..XXX../.X...X./XXXXXXX/XXXXXXX/.X...X./.......', h: [9, 20], inn: 'dealer', w: 0, civ: 2 },
  factory: { e: '🏭', n: tr('Завод', 'Factory'), c: '#5a6068', f: '#f2d24a', i: '......./X.X.X../XXXXXXX/XXXXXXX/X.X.X.X/XXXXXXX/XXXXXXX', h: [7, 19], inn: 'factory', w: 0, civ: 2, nos: 1, j: tr('Рабочий', 'Factory worker') },
  warehouse: { e: '📦', n: tr('Склад', 'Warehouse'), c: '#b8905a', i: 'XXXXXXX/X..X..X/XXXXXXX/XXXXXXX/X..X..X/XXXXXXX/.......', h: [7, 20], p: 'parcel', q: 'parcel', inn: 'warehouse', w: 0, civ: 2, nos: 1, j: tr('Кладовщик', 'Storekeeper') },
};
// what the quarters of a planned town give their ground floors to, on top of URB_MENU (Urban.pick reads P.menu)
const BLDG_MENU = {
  core: { shoes: 2, jewel: 1.5, optic: 1.5, sweets: 1.5, wine: 1, sport: 1.2, music: .8, realty: 1.5, salon: 1.2, tailor: .8, rest: 2, burger: 1.5, noodle: 1.2, kebab: 1, tea: .8, dentist: 1, furniture: .8, gym: .8 },
  fun: { rest: 3, burger: 3, noodle: 2.5, kebab: 2.5, tea: 1.5, club: 3, sweets: 1, music: 1, gym: 1 },
  work: { burger: 1.5, kebab: 1.5, furniture: 1, bikes: .8, realty: 1, gym: .6, noodle: .8 },
  res: { sweets: 1, wine: 1, salon: 1.5, dentist: 1.2, vet: 1, tailor: 1, bikes: .8, kebab: 1, burger: .8, tea: .6, gym: 1, shoes: .6, optic: .6 },
};

// the buildings of their own, in the order they are placed (those of the centre first, then the big ones). n — how many in a village / town / city (the fraction is a
// chance of one more); z — the quarters they stand in (planned towns); t — how far from the middle (0 … 1 of the town radius);
// w, d — the lot along / across the street; sb — the setback from the street; g — the gap to the neighbours; vill — also in a village
const BLDG = {
  dept: { n: [0, 0, 1], z: ['core'], t: [0, .55], w: [64, 76], d: [48, 58], sb: 2, g: 1 },
  museum: { n: [0, .2, .8], z: ['core'], t: [0, .6], w: [62, 74], d: [46, 54], sb: 10, g: 2 },
  theatre: { n: [0, .4, 1], z: ['core', 'fun'], t: [0, .55], w: [56, 66], d: [56, 64], sb: 10, g: 2 },
  court: { n: [0, .5, 1], z: ['core'], t: [0, .55], w: [52, 60], d: [44, 50], sb: 8, g: 2 },
  cinema: { n: [0, .8, 1.5], z: ['fun', 'core'], t: [0, .7], w: [50, 62], d: [54, 62], sb: 6, g: 2 },
  hall: { n: [0, .3, .8], z: ['core', 'res'], t: [0, .6], w: [62, 74], d: [44, 52], sb: 8, g: 2 },
  hotel: { n: [0, .6, 1.2], z: ['core', 'fun'], t: [0, .6], w: [44, 58], d: [36, 46], sb: 6, g: 2 },
  uni: { n: [0, 0, .8], z: ['core', 'res'], t: [.2, .75], w: [84, 100], d: [50, 58], sb: 22, g: 3 },
  stadium: { n: [0, .05, .6], z: ['res', 'work', 'fun'], t: [.45, .92], w: [112, 128], d: [86, 96], sb: 4, g: 4 },
  fair: { n: [0, .05, .6], z: ['fun', 'res'], t: [.35, .9], w: [88, 104], d: [70, 84], sb: 3, g: 3 },
  mall: { n: [0, .15, .8], z: ['work', 'res'], t: [.4, .9], w: [92, 108], d: [64, 74], sb: 30, g: 3 },
  factory: { n: [0, .25, 1], z: ['work'], t: [.35, .95], w: [84, 100], d: [58, 70], sb: 3, g: 4 },
  rail: { n: [0, .25, 1], z: ['work', 'res'], t: [.5, .92], w: [84, 100], d: [66, 74], sb: 6, g: 3 },
  cemetery: { n: [.35, .5, .8], t: [.68, .95], w: [52, 72], d: [44, 58], sb: 2, g: 3, vill: 1 },
  warehouse: { n: [0, .3, 1], z: ['work'], t: [.4, .95], w: [70, 86], d: [48, 58], sb: 10, g: 3 },
  culture: { n: [.15, .35, .8], z: ['res', 'core'], t: [0, .7], w: [54, 64], d: [46, 54], sb: 10, g: 3, vill: 1 },
  clinic: { n: [0, .5, 1.2], z: ['res', 'core'], t: [.15, .8], w: [44, 52], d: [36, 42], sb: 6, g: 3 },
  pool: { n: [0, .2, .6], z: ['res', 'fun'], t: [.2, .85], w: [56, 68], d: [44, 52], sb: 6, g: 3 },
  bowling: { n: [0, .3, .6], z: ['fun', 'work'], t: [.15, .85], w: [46, 54], d: [56, 66], sb: 6, g: 2 },
  busst: { n: [0, .4, 1], z: ['core', 'work', 'res'], t: [.2, .7], w: [64, 76], d: [56, 62], sb: 2, g: 3 },
  dealer: { n: [0, .3, .8], z: ['work', 'res'], t: [.5, .95], w: [60, 72], d: [40, 46], sb: 30, g: 3 },
  service: { n: [.1, .4, 1], z: ['work', 'res'], t: [.4, .95], w: [50, 58], d: [40, 46], sb: 12, g: 3, vill: 1 },
  wash: { n: [0, .25, .6], z: ['work', 'res'], t: [.4, .95], w: [36, 40], d: [46, 52], sb: 10, g: 3 },
  fuel: { n: [.2, .5, 1], t: [.55, .95], w: [46, 54], d: [46, 54], sb: 1, g: 3, vill: 1 },
  motel: { n: [0, .3, .8], t: [.65, .95], w: [76, 92], d: [26, 30], sb: 27, g: 3 },
  chapel: { n: [0, .5, 1], z: ['res'], t: [.2, .85], w: [32, 40], d: [50, 60], sb: 8, g: 3 },
  site: { n: [0, .5, 1], z: ['res', 'work', 'core'], t: [.1, .9], w: [56, 70], d: [46, 56], sb: 2, g: 2 },
  pitch: { n: [.4, .4, .8], z: ['res'], t: [.3, .95], w: [72, 80], d: [48, 54], sb: 2, g: 3, vill: 1 },
  courts: { n: [0, .4, 1], z: ['res'], t: [.2, .9], w: [46, 52], d: [30, 34], sb: 2, g: 2 },
  skate: { n: [0, .3, .8], z: ['res', 'fun'], t: [.2, .9], w: [42, 48], d: [30, 36], sb: 2, g: 2 },
  farm: { n: [.6, .2, 0], t: [.6, .95], w: [66, 80], d: [52, 62], sb: 6, g: 4, vill: 1 },
  substation: { n: [.1, .35, .8], z: ['work', 'res'], t: [.5, .95], w: [26, 32], d: [22, 26], sb: 3, g: 2, vill: 1 },
  watertower: { n: [.4, .4, .2], t: [.5, .95], w: [20, 22], d: [20, 22], sb: 3, g: 3, vill: 1 },
};
// what every quarter of a planned town must also open (after the musts of 37_urban.js): how many by village / town / city and from which list
const BLDG_MUST = {
  core: [[0, 2, 3], ['shoes', 'jewel', 'optic', 'realty', 'salon', 'rest', 'dentist', 'sweets', 'sport', 'wine', 'tailor', 'music']],
  fun: [[0, 2, 2], ['rest', 'club', 'burger', 'noodle', 'kebab', 'tea']],
  work: [[0, 1, 1], ['burger', 'furniture', 'bikes', 'kebab']],
  res: [[0, .5, 1], ['salon', 'dentist', 'vet', 'tailor', 'wine', 'sweets', 'gym', 'kebab']],
};
const BLDG_K = [1, .6, .75];   // all the counts of BLDG.n by village / town / city: the homes of a town keep most of its streets
const BLDG_FAITH = { euro: 'church', nordic: 'church', brick: 'church', rustic: 'church', medit: 'church', tropic: 'church', modern: 'church', adobe: 'mosque', asian: 'temple' };

const Bldg = {
  on(L) { return ((L.opt || 0).gw | 0) >= BLDG_GW; },
  real(L) { return ((L.opt || 0).gw | 0) >= REAL_GW; },
  // load time: the new venues and palettes join the tables of 47_venue.js
  reg() {
    for (const k in BLDG_VEN) { BLDG_VEN[k].bg = 1; VENUES[k] = BLDG_VEN[k]; VEN_KEYS.push(k); }
    Object.assign(VEN_PAL, BLDG_PAL);
  },
  // the menu of a quarter in a planned town (P.menu, read by Urban.pick)
  menu() { const o = {}; for (const r in URB_MENU) o[r] = Object.assign({}, URB_MENU[r], BLDG_MENU[r]); return o; },

  // ---- placing: Settle.plan calls this after the public institutions, before the parks and the houses ----
  // o: { A, place, mark, resat, c, Re, Rb, plaza } of Settle.plan
  place(P, s, o) {
    const R = RNG((s.seed ^ 0x6b1d9e) >>> 0), kind = s.kind, S = P.S, m = P.m, c = o.c, Rb = o.Rb, Re = o.Re, pl = o.plaza, Z = P.zones;
    P.menu = this.menu(); P.place = []; P.faith = BLDG_FAITH[s.style] || 'church'; P.sf[SM.DIRT] = P.lf[SM.DIRT] = P.I.path;   // bare ground of a site: looks like a path, but no street (cars do not drive in, it is no piece of the street net)
    if (Z) for (const q of Z) {   // more musts for the quarters: the ground floors of the centre become shoe shops, opticians, restaurants…
      const M = BLDG_MUST[q.role]; if (!M) continue; const L = M[1].filter(k => !P.urb.old || VENUES[k].old);
      for (let i = 0, n = M[0][kind] < 1 ? +(R() < M[0][kind]) : M[0][kind]; i < n && L.length; i++) {   // a repeated must gives its place up (the third office); otherwise it comes early, as the second or fourth shop
        const k = L.splice(R.int(0, L.length - 1), 1)[0], g = q.must; let j = -1; for (let t = 1; t < g.length && j < 0; t++) if (g.indexOf(g[t]) < t) j = t;
        if (j >= 0) g[j] = k; else { g.splice(Math.min(g.length, 1 + 2 * i), 0, k); q.cap++; }
      }
    }
    const H = Object.assign({ A: o.A, P, s, I: P.I, R, kind, L: P.L, snow: s.b === 1, dry: s.b === 2 || s.b === 6 }, o.A.H);
    H.C = this.pal(P.L, H.I);
    const hall = ((P.L.opt || 0).gw | 0) >= BLDG_HALL_GW;   // a world with station halls by the railway (35_track.js): no station of its own in town
    for (const k in BLDG) {
      const B = BLDG[k]; if (B.gw && (((P.L.opt || 0).gw) | 0) < B.gw) continue;   // a row of a later world version: older worlds keep their towns
      let n = (B.n[kind] || 0) * BLDG_K[kind]; if (hall && k === 'rail') n = 0; n = (n | 0) + (R() < n % 1 ? 1 : 0);
      const zs = Z && B.z ? Z.filter(q => B.z.includes(q.role)) : null, RL = this.real(P.L) && BLDG_RL[k];
      // a ground of real size (REAL_GW) is too big for a blind throw at a block between streets: after the throws, every point of a 6-cell
      // grid in its ring of the town is tried, in an order of the town's own dice (the first free superblock wins, deterministically)
      const scan = RL ? () => { const q = []; for (let z = 8; z < S - 8; z += 6) for (let x = 8; x < S - 8; x += 6) if (!m[z * S + x]) q.push([R(), x, z]); return q.sort((a, b) => a[0] - b[0]); } : null;
      let grid = null;
      for (let i = 0; i < (RL ? 240 + 1e5 : 240) && n > 0; i++) {
        let px, pz;
        // in a quarter of the right role, but away from its heart (its homes and shops gather there)
        if (i >= 240) { if (!grid) grid = scan(); const g = grid[i - 240]; if (!g) break; px = g[1]; pz = g[2]; }
        else if (zs && zs.length && i < 160) { const q = zs[R.int(0, zs.length - 1)], a = R() * TAU, rr = q.role === 'core' ? R() * P.urb.rc : R.range(80, Re * .4); px = Math.round(q.lx + Math.cos(a) * rr); pz = Math.round(q.lz + Math.sin(a) * rr); }
        else { const a = R() * TAU, rr = R.range(B.t[0], B.t[1]) * Rb; px = Math.round(c + Math.cos(a) * rr); pz = Math.round(c + Math.sin(a) * rr); }
        if (px < 8 || pz < 8 || px >= S - 8 || pz >= S - 8 || m[pz * S + px]) continue;
        const t = Math.hypot(px - c, pz - c) / Re; if (t < B.t[0] - .05 || t > B.t[1] + .05) continue;
        if (Math.hypot(px - pl[0], pz - pl[1]) < Math.abs(pl[2]) + (kind ? 50 : 18)) continue;   // the middle is kept for the landmark
        if (zs && zs.length && !B.z.includes(P.zoneAt(px, pz).role)) continue;
        const Bw = RL ? RL.w : B.w, Bd = RL ? RL.d : B.d, sm = i > 120 && !RL ? .86 : 1;   // a ground of real size never shrinks
        const r = o.place(px, pz, Math.round(R.int(Bw[0], Bw[1]) * sm), Math.round(R.int(Bd[0], Bd[1]) * sm), B.sb, B.g);
        if (!r) continue;
        o.mark(r, B.g); n--;
        const F = this.frame(H, r); F.k = k; this.MK[k](H, F, H.C, R);
        if (F.pl) P.place.push(F.pl);
        o.resat(1);
      }
    }
    this.kiosks(H, o);
  },
  // a lot as a frame: u runs along the street front (0 … len - 1), o out of the front (0 — the front line, negative — into the lot)
  frame(H, r0) {
    const r = H.W(r0), dir = r.dir, len = H.flen(r, dir), dep = H.flen(r, dir ^ 1), P = H.P;
    const fr = (u, o) => H.front(r, dir, u, o), rc = (u0, o0, u1, o1) => { const a = fr(u0, o0), b = fr(u1, o1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; };
    const F = { r0, r, dir, len, dep, mid: len >> 1, fr, rc, hz: !(dir & 1), sg: dir === 0 || dir === 3 ? 1 : -1 };
    F.bx = (u0, o0, y0, u1, o1, y1, id, lod) => { const q = rc(u0, o0, u1, o1); return H.box(q[0], y0, q[1], q[2], y1, q[3], id, lod); };
    F.on = (u0, o0, u1, o1, y0, h, x) => { const q = rc(u0, o0, u1, o1); return H.vol(q[0], q[1], q[2], q[3], y0, h, x); };
    F.paint = (u0, o0, u1, o1, v) => { const q = rc(u0, o0, u1, o1); for (let z = q[1]; z <= q[3]; z++) for (let x = q[0]; x <= q[2]; x++) { const lx = x - P.ox, lz = z - P.oz; if (lx >= 0 && lz >= 0 && lx < P.S && lz < P.S) P.m[lz * P.S + lx] = v; } };
    // a venue in volume v (the door in the middle of its front)
    F.ven = (vols, v, k, far) => { const bd = H.build(vols); return v ? H.A.shop(bd, v, dir, k, far) : bd; };
    // the place for the on-screen label (open-air places)
    F.label = k => { F.pl = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, k }; };
    return F;
  },
  pal(L, I) {
    const p = h => L.bid(MAT.plain, h);
    return { white: p('#f4f1ea'), red: p('#c8372c'), blue: p('#2f6fd8'), yellow: p('#f2c83a'), green: p('#3e8948'), orange: p('#e8862a'), black: p('#2a2a30'), grey: p('#8a8f96'), pink: p('#e86ad8'), teal: p('#3aa0a0'),
      steel: L.bid(MAT.metal, '#b8bcc2'), dark: I.dark, gold: I.gold, glass: I.glass, lit: I.lit, water: I.water, wood: I.floor, wood2: I.dark2, stone: I.stone, conc: I.slab, line: I.line,
      grass: L.bid(MAT.grass, '#4fa83c'), turf: L.bid(MAT.grass, '#3e9a3a'), sand: L.bid(MAT.sand, '#dcc890'), brick: L.bid(MAT.brick, '#a5503a'), marble: L.bid(MAT.marble, '#eeeae2'), tile: L.bid(MAT.tile, '#e8eef2'),
      clay: L.bid(MAT.plain, '#c8743c'), court: L.bid(MAT.plain, '#3a7a6a'), hard: L.bid(MAT.concrete, '#c9c6be'), yel: L.bid(MAT.metal, '#e8b830'), glow: L.bid(MAT.glow, '#ffe9a0'), neon: L.bid(MAT.glow, '#ff5ad8'), screen: L.bid(MAT.glow, '#cfe8ff'),
      cols: ['#d8443c', '#3a7fa8', '#3e8948', '#e8a030', '#68386c', '#f4f1ea', '#2a2a30', '#8fb8e0'].map(p), fab: ['#d8443c', '#3a7fa8', '#3e8948', '#e8a030', '#f4f1ea'].map(h => L.bid(MAT.fabric, h)) };
  },
  // a parked car of boxes (a showroom, a lot for sale): its back at (u, o), along the depth of the lot; col — the body colour
  car(F, u, o, y, col, C, lod) {
    const b = (u0, o0, y0, u1, o1, y1, id) => F.bx(u + u0, o - o0, y + y0, u + u1, o - o1, y + y1, id, lod);
    b(0, 2, 0, 0, 4, 1, C.black); b(7, 2, 0, 7, 4, 1, C.black); b(0, 13, 0, 0, 15, 1, C.black); b(7, 13, 0, 7, 15, 1, C.black);   // the wheels
    b(0, 0, 1, 7, 17, 3, col); b(1, 5, 4, 6, 12, 5, C.glass); b(1, 6, 6, 6, 11, 6, col); b(1, 17, 2, 2, 17, 2, C.glow); b(5, 17, 2, 6, 17, 2, C.glow);
  },
  // a round thing of radius r on (u, o): a column of rows (tanks, silos, carousels)
  disc(F, u, o, r, y0, y1, id, lod) { for (let d = -r; d <= r; d++) { const h = Math.floor(Math.sqrt(r * r - d * d) + .3); F.bx(u - h, o + d, y0, u + h, o + d, y1, id, lod); } },
  // a fence of posts and rails around the lot (inset k), a gate in the middle of the front (gw cells wide)
  fence(F, k, h, id, gw) {
    const L = F.len, D = F.dep, rail = (u0, o0, u1, o1) => { F.bx(u0, o0, h, u1, o1, h, id); F.bx(u0, o0, h >> 1, u1, o1, h >> 1, id); };
    for (let u = k; u <= L - 1 - k; u += 4) { if (Math.abs(u - F.mid) > gw) F.bx(u, -k, 0, u, -k, h, id); F.bx(u, -(D - 1 - k), 0, u, -(D - 1 - k), h, id); }
    for (let o = k; o <= D - 1 - k; o += 4) { F.bx(k, -o, 0, k, -o, h, id); F.bx(L - 1 - k, -o, 0, L - 1 - k, -o, h, id); }
    rail(k, -k, F.mid - gw - 1, -k); rail(F.mid + gw + 1, -k, L - 1 - k, -k); rail(k, -(D - 1 - k), L - 1 - k, -(D - 1 - k)); rail(k, -k, k, -(D - 1 - k)); rail(L - 1 - k, -k, L - 1 - k, -(D - 1 - k));
  },
  // classical columns along the front (u0 … u1), steps and a pediment on top (y — the height of the cornice)
  portico(F, u0, u1, y, C, id) {
    const dp = 6; F.bx(u0 - 1, 1, 0, u1 + 1, dp, 0, C.stone); F.bx(u0 - 2, dp + 1, -1, u1 + 2, dp + 2, -1, C.stone);
    for (let u = u0; u <= u1; u += 5) F.bx(u, 2, 1, u + 1, 3, y - 3, id, 1);
    F.bx(u0 - 1, 1, y - 2, u1 + 1, dp, y, id, 1);
    const w = u1 - u0 + 3; for (let i = 0; i < 6 && 2 * i < w / 2; i++) F.bx(u0 - 1 + i * 2 + 2, 1, y + 1 + i, u1 + 1 - i * 2 - 2, 1, y + 1 + i, id);
  },

  // ---- the street kiosks: on the edge of the main square, by the stations ----
  kiosks(H, o) {
    const P = H.P, S = P.S, m = P.m, R = H.R, C = H.C, pl = o.plaza, n = [0, 1 + (R() < .5 ? 1 : 0), 3][H.kind]; if (!n || pl[2] <= 0) return;
    for (let i = 0, got = 0; i < 40 && got < n; i++) {
      const a = R() * TAU, rr = pl[2] * R.range(.72, .86), x = Math.round(pl[0] + Math.cos(a) * rr), z = Math.round(pl[1] + Math.sin(a) * rr), hz = Math.abs(Math.cos(a)) < .7;
      let ok = true; for (let dz = -4; dz <= 4 && ok; dz++) for (let dx = -4; dx <= 4 && ok; dx++) { const q = (z + dz) * S + x + dx; ok = q >= 0 && q < S * S && m[q] === SM.PLAZA; }
      if (!ok) continue; got++;
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) m[(z + dz) * S + x + dx] = SM.BLD;
      const X = P.ox + x, Z = P.oz + z, b = (a0, y0, b0, a1, y1, b1, id) => hz ? H.box(X + a0, y0, Z + b0, X + a1, y1, Z + b1, id) : H.box(X + b0, y0, Z + a0, X + b1, y1, Z + a1, id), col = R.pick(C.cols.slice(0, 5)), sd = (hz ? Math.sin(a) : Math.cos(a)) > 0 ? -1 : 1;
      b(-3, 0, -2, 3, 8, 2, col); b(-2, 4, 2 * sd, 2, 7, 2 * sd, C.glass); b(-2, 3, 3 * sd, 2, 3, 3 * sd, C.wood); b(-4, 9, -3, 4, 9, 3, C.dark);
      for (let k = -2; k <= 2; k++) b(k, 4 + (k & 1), 3 * sd, k, 6, 3 * sd, R.pick(C.cols));   // newspapers and magazines on the counter
      P.place.push({ x0: X - 3, z0: Z - 3, x1: X + 3, z1: Z + 3, k: 'kiosk' });
    }
  },
};

// ---- the builders: one per kind; H — the architect's helpers, F — the lot, C — colours, R — the plan's own dice ----
Bldg.MK = {
  // a market hall: a long roof on brick piers, big windows, rows of stalls inside
  hall(H, F, C, R) {
    const v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, 22, { wl: R.pick(H.I.walls), w2: C.brick, fh: 22, rt: H.st.roofs.length ? 'gable' : 'flat', rid: H.roofId() || C.conc, k: .45, o: 2, slab: 0, door: F.dir, dw: 5, dh: 14, wp: 8, ww: 5, ws: 5, wh: 12, acc: 2, gx: F.hz ? 1 : 0 });
    F.ven([v], v, 'hall', 6); H.A.yard(F.r0, F.dir, H.P.S ? 6 : 0, () => SM.PLAZA);
  },
  // a department store: four floors over shop windows, a canopy and a name band along the top
  dept(H, F, C, R) {
    const n = 4, fh = H.st.fh, wl = R.pick(H.I.walls), v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, n * fh, { wl, fh, door: F.dir, dw: 4, gf: 1, band: 1, acc: 2, par: 2, rt: 'flat', rid: C.conc });
    const top = n * fh; F.bx(2, 1, top - 6, F.len - 3, 1, top - 2, C.red, 1); for (let u = 6; u < F.len - 6; u += 4) F.bx(u, 2, top - 5, u + 1, 2, top - 3, C.lit);
    F.bx(F.mid - 12, 1, 12, F.mid + 12, 4, 12, C.dark, 1);
    F.ven([v], v, 'dept');
  },
  // a shopping mall: two long floors, a glass atrium over the entrance, a car park in front
  mall(H, F, C, R) {
    const fh = 20, wl = R.pick([C.white, C.hard, ...H.I.walls]), vols = [], v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, 2 * fh, { wl, fh, door: F.dir, dw: 5, gf: 1, acc: 2, par: 2, rt: 'flat', rid: C.conc, wp: 10, ww: 8, ws: 4, wh: 10 }); vols.push(v);
    vols.push(F.on(F.mid - 14, 0, F.mid + 14, -14, 2 * fh, 12, { wl: C.glass, acc: 3, gl: C.glass, w2: C.steel, fh: 12, rt: 'flat', rid: C.steel, slab: 0, par: 1 }));
    for (const u of [F.mid - 15, F.mid + 15]) F.bx(u, 0, 0, u, 0, 2 * fh + 11, C.steel, 1);
    F.bx(F.mid - 20, 1, 2 * fh - 9, F.mid + 20, 1, 2 * fh - 3, C.blue, 1); for (let u = F.mid - 17; u <= F.mid + 17; u += 4) F.bx(u, 2, 2 * fh - 7, u + 1, 2, 2 * fh - 5, C.white);
    const sh = F.ven(vols, v, 'mall'); H.A.lot(F.r0, F.r, F.dir, sh);
  },
  // a clinic: two white floors, a green cross over the door, a few places to park
  clinic(H, F, C, R) {
    const fh = H.st.fh, v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, 2 * fh, { wl: R.pick([C.white, C.tile, ...H.I.walls]), w2: C.teal, fh, door: F.dir, dw: 3, acc: 2, par: 2, rt: 'flat', rid: C.conc });
    const y = 2 * fh - 8; F.bx(F.mid - 3, 1, y - 3, F.mid + 3, 1, y + 3, C.white); F.bx(F.mid - 1, 2, y - 2, F.mid + 1, 2, y + 2, C.green); F.bx(F.mid - 2, 2, y - 1, F.mid + 2, 2, y + 1, C.green);
    F.bx(F.mid - 7, 1, 12, F.mid + 7, 5, 12, C.teal); for (const d of [-7, 7]) F.bx(F.mid + d, 5, 0, F.mid + d, 5, 11, C.dark);
    F.ven([v], v, 'clinic', 4); H.A.yard(F.r0, F.dir, H.P.S ? 6 : 0, u => Math.abs(u - F.mid) <= 3 ? SM.WALK : SM.PARK);
  },
  // a hotel: a tall slab with balconies, a lit name down the corner, a canopy and flags over the entrance
  hotel(H, F, C, R) {
    const fh = H.st.fh, n = clamp(H.kind === 2 ? R.int(6, 10) : R.int(4, 6), 3, Math.floor(H.LIM / fh) - 3), wl = R.pick(H.I.walls);
    const v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, n * fh, { wl, fh, door: F.dir, dw: 3, gf: 1, band: 1, acc: 2, par: 2, rt: 'flat', rid: C.conc });
    for (let f = 1; f < n; f++) for (let u = 4; u + 4 < F.len - 4; u += 10) { F.bx(u, 1, f * fh, u + 5, 2, f * fh, C.conc); F.bx(u, 3, f * fh + 1, u + 5, 3, f * fh + 3, C.dark); }   // balconies
    for (let y = 2 * fh; y < n * fh - 4; y += 6) F.bx(1, 1, y, 1, 2, y + 4, C.lit, 1);   // the lit name down the corner
    F.bx(F.mid - 6, 1, 13, F.mid + 6, 8, 13, C.gold); for (const d of [-6, 6]) F.bx(F.mid + d, 8, 0, F.mid + d, 8, 12, C.gold);
    F.bx(F.mid - 2, 1, -1, F.mid + 2, 8, -1, C.fab[0]);   // the red carpet
    for (const d of [-14, -10, 10, 14]) if (F.mid + d > 1 && F.mid + d < F.len - 2) { F.bx(F.mid + d, 3, 0, F.mid + d, 3, 20, C.steel); F.bx(F.mid + d, 4, 15, F.mid + d, 6, 19, R.pick(C.cols.slice(0, 4))); }
    F.ven([v], v, 'hotel', 6);
  },
  // a motel: one long floor of rooms, a door each, a car park in front and a lit sign on a pole at the road
  motel(H, F, C, R) {
    const fh = H.st.fh, n = Math.max(2, Math.floor((F.len - 16) / 14)), gt = []; for (let i = 0; i < n; i++) gt.push(Math.round(-F.mid + 16 + i * 14 + 7));
    const v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, fh, { wl: R.pick(H.I.walls), fh, door: F.dir, dw: 2, gt: [-F.mid + 8, ...gt], acc: 2, par: 2, rt: H.st.roofs.length ? 'gable' : 'flat', rid: H.roofId() || C.conc, k: .4, o: 2, slab: 0, gx: F.hz ? 1 : 0 });
    const sh = F.ven([v], v, 'motel'); sh.x = F.fr(8, 1)[0]; sh.z = F.fr(8, 1)[1];
    H.A.lot(F.r0, F.r, F.dir, sh);
    const p = F.fr(2, 26); H.box(p[0], 0, p[1], p[0], 30, p[1], C.dark, 1); F.bx(0, 26, 24, 8, 26, 34, C.red, 1); F.bx(1, 27, 26, 7, 27, 32, C.glow);
  },
  // a courthouse: a stone block behind a portico with a pediment, the scales over the door
  court(H, F, C, R) {
    const fh = H.st.fh, h = 2 * fh + 4, v = F.on(0, -6, F.len - 1, -(F.dep - 1), 0, h, { wl: C.marble, w2: C.stone, fh: h / 2, door: F.dir, dw: 3, dh: 14, acc: 5, par: 2, rt: 'flat', rid: C.conc, wp: 8, ww: 3, ws: 4, wh: 12 });
    F.paint(0, 0, F.len - 1, -5, SM.PLAZA); this.colonnade(H, F, C, 3, F.len - 4, h);
    F.ven([v], v, 'court', 6);
  },
  colonnade(H, F, C, u0, u1, h) {   // columns in front of a volume set 6 cells back, steps and a pediment
    for (let u = u0; u <= u1; u += 6) F.bx(u, -2, 1, u + 1, -1, h - 3, C.marble, 1);
    F.bx(u0 - 1, 0, 0, u1 + 2, -5, 0, C.stone); F.bx(u0 - 2, 1, -1, u1 + 3, 1, -1, C.stone);
    F.bx(u0 - 1, 0, h - 2, u1 + 2, -5, h, C.marble, 1);
    for (let i = 0; i < 8 && 2 * i < (u1 - u0) / 2; i++) F.bx(u0 + 1 + i * 3, 0, h + 1 + i, u1 - i * 3, 0, h + 1 + i, C.marble);
  },
  // a community centre: two floors, a colonnade, a stage inside
  culture(H, F, C, R) {
    const fh = H.st.fh, h = 2 * fh, v = F.on(0, -6, F.len - 1, -(F.dep - 1), 0, h, { wl: R.pick(H.I.walls), w2: C.white, fh, door: F.dir, dw: 3, acc: 2, par: 2, rt: 'flat', rid: C.conc });
    F.paint(0, 0, F.len - 1, -5, SM.PLAZA); this.colonnade(H, F, C, F.mid - 14, F.mid + 13, h);
    F.ven([v], v, 'culture', 6);
  },
  // a college: three floors, a clock tower over the entrance, a forecourt with trees and benches
  uni(H, F, C, R) {
    const fh = H.st.fh, h = 3 * fh, wl = R.pick(H.I.walls), v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, h, { wl, fh, door: F.dir, dw: 3, acc: 2, par: 2, rt: H.st.roofs.length ? 'hip' : 'flat', rid: H.roofId() || C.conc, k: .5, o: 1, gx: F.hz ? 1 : 0 });
    const t = F.on(F.mid - 7, 0, F.mid + 7, -14, 0, h + 24, { wl, fh: h + 24, gl: 0, acc: 2, rt: 'hip', rid: H.st.roofs.length ? H.roofId() : C.dark, k: 1.4, o: 1, slab: 0 });
    F.bx(F.mid - 3, 1, h + 8, F.mid + 3, 1, h + 14, C.white); F.bx(F.mid, 2, h + 11, F.mid, 2, h + 13, C.black); F.bx(F.mid, 2, h + 11, F.mid + 2, 2, h + 11, C.black);
    F.ven([v, t], v, 'uni', 22);
    H.A.yard(F.r0, F.dir, 22, () => SM.PLAZA);
    for (const u of [8, F.len - 9]) { const b = F.fr(u, 3); H.A.bench(b[0], b[1], F.hz, F.sg); }
    for (const u of [4, F.mid - 18, F.mid + 18, F.len - 5]) { const p = F.fr(u, 16); H.P.trees.push({ x: p[0], z: p[1], y: H.s.y, H: R.int(16, 24), k: R.int(0, 4), seed: (H.s.seed ^ Math.imul(p[0] + 7, 83492791) ^ p[1]) | 0, b: H.s.b, palm: H.s.b === 2 ? 1 : 0 }); }
  },
  // a place of worship of the town's faith: a church with a bell tower, a small mosque with a minaret, a temple with layered roofs
  chapel(H, F, C, R) {
    const f = BLDG_FAITH[H.s.style] || 'church', wl = R.pick(H.I.walls), vols = [], ins = 4;
    if (f === 'church') {
      const v = F.on(ins, -10, F.len - 1 - ins, -(F.dep - 1), 0, 22, { wl, w2: C.stone, fh: 22, door: F.dir, dw: 3, dh: 14, acc: 5, wp: 8, ww: 3, ws: 6, wh: 12, rt: H.st.roofs.length ? 'gable' : 'gable', rid: H.roofId() || C.dark, k: 1.3, o: 1, slab: 0, gx: F.hz ? 0 : 1 }); vols.push(v);
      const tw = F.on(F.mid - 5, -2, F.mid + 5, -12, 0, 44, { wl, w2: C.stone, fh: 22, gl: 0, acc: 5, rt: 'hip', rid: C.dark, k: 2.6, o: 1, slab: 0, door: F.dir, dw: 2 }); vols.push(tw);
      F.bx(F.mid, 0, 44 + 16, F.mid, 0, 44 + 22, C.gold); F.bx(F.mid - 2, 0, 44 + 19, F.mid + 2, 0, 44 + 19, C.gold);
      const sh = F.ven(vols, tw, 'chapel', 2); sh.v = v;
    } else if (f === 'mosque') {
      const v = F.on(ins, -8, F.len - 1 - ins, -(F.dep - 1), 0, 20, { wl, w2: C.white, fh: 20, door: F.dir, dw: 3, dh: 14, acc: 8, wp: 7, ww: 3, ws: 6, wh: 9, rt: 'dome', rid: R() < .5 ? C.teal : C.gold, slab: 0, par: 2 }); vols.push(v);
      const p = F.rc(1, -2, 7, -8); vols.push(H.vol(p[0], p[1], p[2], p[3], 0, 52, { wl, gl: 0, acc: 0, fh: 52, rt: 'dome', rid: C.gold, slab: 0, par: 0 })); F.bx(0, -1, 40, 8, -9, 40, C.white, 1);
      F.ven(vols, v, 'chapel', 4);
    } else {
      const v = F.on(ins, -8, F.len - 1 - ins, -(F.dep - 1), 0, 16, { wl: C.red, w2: C.wood2, fh: 16, door: F.dir, dw: 3, acc: 9, wp: 6, ww: 4, ws: 3, wh: 7, rt: 'hip', rid: H.roofId() || C.dark, k: .6, o: 4, lift: 1, cap: 5, slab: 0 }); vols.push(v);
      vols.push(F.on(ins + 4, -12, F.len - 5 - ins, -(F.dep - 5), 16, 12, { wl: C.red, w2: C.wood2, fh: 12, acc: 9, wp: 6, ww: 4, ws: 3, wh: 6, rt: 'hip', rid: v.rid, k: .6, o: 4, lift: 1, cap: 999, slab: 0 }));
      for (const u of [F.mid - 7, F.mid + 7]) F.bx(u, 4, 0, u, 4, 18, C.red, 1); F.bx(F.mid - 10, 4, 17, F.mid + 10, 4, 18, C.red); F.bx(F.mid - 11, 4, 19, F.mid + 11, 4, 19, C.dark);   // the gate in front
      F.ven(vols, v, 'chapel', 6);
    }
    H.A.yard(F.r0, F.dir, F.sb || 8, u => Math.abs(u - F.mid) <= 3 ? SM.PLAZA : SM.PARK);
  },
  // a cemetery: a fence, a path from the gate, rows of headstones, a few dark trees
  cemetery(H, F, C, R) {
    const cross = (BLDG_FAITH[H.s.style] || 'church') === 'church', st = H.L.bid(MAT.stone, '#9a9890'), st2 = H.L.bid(MAT.stone, '#6f6d68');
    this.Bf(F, 1, 6, H.s.style === 'rustic' || H.s.style === 'nordic' ? C.wood : C.dark, 3);
    F.paint(F.mid - 2, -1, F.mid + 2, -(F.dep - 3), SM.WALK);
    for (let o = 8; o < F.dep - 6; o += 7) for (let u = 5; u < F.len - 5; u += 5) {
      if (Math.abs(u - F.mid) < 5 || R() < .12) continue; const id = R() < .7 ? st : st2, hh = R.int(3, 5);
      F.bx(u, -o, 0, u + 2, -o, hh, id); if (cross && R() < .45) { F.bx(u + 1, -o, hh + 1, u + 1, -o, hh + 4, id); F.bx(u, -o, hh + 3, u + 2, -o, hh + 3, id); }
      F.bx(u, -o - 1, -1, u + 2, -o - 4, -1, C.turf);   // the grave
    }
    for (let i = 0; i < 5; i++) { const p = F.fr(R.int(3, F.len - 4), -R.int(4, F.dep - 5)); H.P.trees.push({ x: p[0], z: p[1], y: H.s.y, H: R.int(18, 28), k: 3, seed: (H.s.seed ^ Math.imul(p[0] + 9, 83492791) ^ p[1]) | 0, b: H.s.b, palm: 0 }); }
    F.label('cemetery');
  },
  Bf(F, k, h, id, gw) { Bldg.fence(F, k, h, id, gw); },
  // a cinema: one tall hall, a marquee with bulbs and posters, a big sign board on the roof
  cinema(H, F, C, R) {
    const h = 26, wl = R.pick([C.black, C.red, ...H.I.walls]), v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, h, { wl, w2: C.gold, fh: h, door: F.dir, dw: 4, gl: 0, acc: 2, par: 2, rt: 'flat', rid: C.conc, slab: 0 });
    F.bx(4, 1, 12, F.len - 5, 6, 13, C.dark, 1); for (let u = 4; u <= F.len - 5; u += 2) F.bx(u, 6, 11, u, 6, 11, C.glow);   // the marquee and its bulbs
    for (const u of [5, 11, F.len - 16, F.len - 10]) if (Math.abs(u + 2 - F.mid) > 8) { F.bx(u, 1, 2, u + 4, 1, 9, C.gold); F.bx(u + 1, 1, 3, u + 3, 1, 8, R.pick(C.cols.slice(0, 5))); }   // posters
    F.bx(F.mid - 14, 1, h + 1, F.mid + 14, 1, h + 9, C.red, 1); for (let u = F.mid - 12; u <= F.mid + 12; u += 3) F.bx(u, 2, h + 3, u + 1, 2, h + 7, C.glow);
    F.ven([v], v, 'cinema', 6);
  },
  // a theatre: a classical front with columns and a pediment, a stage inside
  theatre(H, F, C, R) {
    const h = 28, v = F.on(0, -6, F.len - 1, -(F.dep - 1), 0, h, { wl: R.pick([C.marble, ...H.I.walls]), w2: C.white, fh: h, door: F.dir, dw: 4, dh: 14, acc: 2, par: 2, rt: 'flat', rid: C.conc, slab: 0, wp: 9, ww: 3, ws: 6, wh: 14 });
    F.paint(0, 0, F.len - 1, -5, SM.PLAZA); this.colonnade(H, F, C, 4, F.len - 5, h);
    F.ven([v], v, 'theatre', 6);
  },
  // a museum: a stone hall behind columns, a low dome
  museum(H, F, C, R) {
    const h = 24, vols = [], v = F.on(0, -6, F.len - 1, -(F.dep - 1), 0, h, { wl: C.marble, w2: C.stone, fh: h, door: F.dir, dw: 4, dh: 14, acc: 5, par: 2, rt: 'flat', rid: C.conc, slab: 0, wp: 10, ww: 3, ws: 6, wh: 12 }); vols.push(v);
    const q = F.rc(F.mid - 10, -16, F.mid + 10, -36); vols.push(H.vol(q[0], q[1], q[2], q[3], h, 6, { wl: C.marble, gl: 0, acc: 0, fh: 6, rt: 'dome', rid: C.teal, slab: 0, par: 0 }));
    F.paint(0, 0, F.len - 1, -5, SM.PLAZA); this.colonnade(H, F, C, F.mid - 17, F.mid + 16, h);
    F.ven(vols, v, 'museum', 6);
  },
  // a bowling alley: a box with a giant pin on the roof
  bowling(H, F, C, R) {
    const h = 18, v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, h, { wl: R.pick([C.blue, C.black, ...H.I.walls]), w2: C.white, fh: h, door: F.dir, dw: 3, acc: 2, par: 2, rt: 'flat', rid: C.conc, slab: 0, wp: 10, ww: 6, ws: 4, wh: 8 });
    const u = F.mid + 12, o = -6; Bldg.disc(F, u, o, 3, h, h + 3, C.white, 1); Bldg.disc(F, u, o, 2, h + 4, h + 6, C.white, 1); F.bx(u - 2, o + 2, h + 7, u + 2, o - 2, h + 7, C.red); Bldg.disc(F, u, o, 2, h + 8, h + 12, C.white, 1);
    F.bx(F.mid - 14, 1, h - 8, F.mid + 4, 1, h - 3, C.neon);
    F.ven([v], v, 'bowling', 6);
  },
  // an indoor pool: glass walls, a long low roof
  pool(H, F, C, R) {
    const h = 18, v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, h, { wl: C.white, w2: C.teal, gl: C.glass, fh: h, door: F.dir, dw: 3, acc: 2, par: 1, rt: 'flat', rid: C.teal, slab: 0, wp: 6, ww: 5, ws: 3, wh: 12 });
    F.ven([v], v, 'pool', 6);
  },
  // a bus station: a hall and a long canopy over the bays where buses stand
  busst(H, F, C, R) {
    const fh = H.st.fh, dp = F.dep - 28, v = F.on(0, -26, F.len - 1, -(F.dep - 1), 0, fh + 4, { wl: R.pick(H.I.walls), fh: fh + 4, door: F.dir, dw: 3, gf: 1, acc: 2, par: 2, rt: 'flat', rid: C.conc });
    F.paint(0, 0, F.len - 1, -25, SM.LOT);
    for (let u = 2; u < F.len - 2; u += 18) { F.bx(u, -1, -1, u, -22, -1, C.line); if (u + 18 < F.len) { F.bx(u + 2, -22, 0, u + 16, -24, 0, C.hard); } }   // the bays
    for (let u = 4; u < F.len - 4; u += 12) F.bx(u, -24, 0, u, -24, 14, C.steel, 1); F.bx(1, -20, 15, F.len - 2, -25, 15, C.green, 1);
    const sh = F.ven([v], v, 'busst', 26); void dp;
    for (let u = 9, i = 0; u + 12 < F.len - 2; u += 18, i++) if (i & 1) this.bus(F, u, -3, C, R);
  },
  bus(F, u, o, C, R) {   // a bus standing in a bay, its nose to the street
    const col = R.pick([C.yellow, C.blue, C.red, C.green]), b = (u0, o0, y0, u1, o1, y1, id) => F.bx(u + u0, o - o0, y0, u + u1, o - o1, y1, id, 1);
    b(0, 0, 1, 8, 17, 10, col); b(0, 1, 5, 8, 15, 8, C.glass); b(1, 0, 4, 7, 0, 8, C.glass); for (const q of [2, 13]) { b(-1, q, 0, -1, q + 2, 1, C.black); b(9, q, 0, 9, q + 2, 1, C.black); }
  },
  // a railway station: a hall with a clock, a platform behind it and two tracks with a train standing
  rail(H, F, C, R) {
    const fh = H.st.fh, back = F.dep - 1, hd = F.dep - 28, wl = R.pick(H.I.walls), vols = [];
    const v = F.on(0, 0, F.len - 1, -(hd - 1), 0, 2 * fh, { wl, fh, door: F.dir, dw: 4, dh: 14, acc: 2, par: 2, rt: H.st.roofs.length ? 'hip' : 'flat', rid: H.roofId() || C.conc, k: .5, o: 1, gx: F.hz ? 1 : 0 }); vols.push(v);
    vols.push(F.on(F.mid - 6, 0, F.mid + 6, -12, 0, 2 * fh + 18, { wl, fh: 2 * fh + 18, gl: 0, acc: 2, rt: 'hip', rid: H.roofId() || C.dark, k: 1.2, o: 1, slab: 0 }));
    F.bx(F.mid - 3, 1, 2 * fh + 8, F.mid + 3, 1, 2 * fh + 14, C.white); F.bx(F.mid, 2, 2 * fh + 11, F.mid, 2, 2 * fh + 13, C.black); F.bx(F.mid, 2, 2 * fh + 11, F.mid + 2, 2, 2 * fh + 11, C.black);
    F.ven(vols, v, 'rail', 6);
    // the platform, its roof, two tracks on sleepers
    const p0 = -hd, p1 = -hd - 7; F.bx(0, p0, 0, F.len - 1, p1, 1, C.hard, 1); for (let u = 3; u < F.len - 3; u += 14) F.bx(u, p0 - 2, 2, u, p0 - 2, 14, C.steel, 1); F.bx(0, p0, 15, F.len - 1, p1, 15, C.dark, 1);
    for (const t of [p1 - 5, p1 - 14]) { for (let u = 0; u < F.len; u += 3) F.bx(u, t + 2, -1, u, t - 2, -1, C.wood2); F.bx(0, t + 1, 0, F.len - 1, t + 1, 0, C.steel, 1); F.bx(0, t - 1, 0, F.len - 1, t - 1, 0, C.steel, 1); }
    F.paint(0, p0, F.len - 1, -back, SM.YARD);
    // a train on the far track: a locomotive and two carriages
    const t = p1 - 14, col = R.pick([C.red, C.blue, C.green]), b = (u0, y0, u1, y1, id, w) => F.bx(u0, t + (w || 4), y0, u1, t - (w || 4), y1, id, 1);
    let u = 4; b(u, 1, u + 20, 12, col); b(u + 2, 13, u + 8, 15, C.dark); b(u + 14, 6, u + 19, 10, C.glass, 5); u += 23;
    for (let k = 0; k < 2 && u + 30 < F.len; k++, u += 33) { b(u, 1, u + 30, 11, col === C.green ? C.white : C.green); for (let w = u + 3; w < u + 28; w += 6) b(w, 6, w + 3, 9, C.glass, 5); b(u, 12, u + 30, 12, C.grey); }
  },
  // a gas station: a canopy over two pump islands, a small shop at the back, a price sign at the road
  fuel(H, F, C, R) {
    const brand = R.pick([C.red, C.blue, C.green, C.yellow, C.orange]), fh = H.st.fh, sd = F.dep - 30;
    F.paint(0, 0, F.len - 1, -(F.dep - 1), SM.LOT);
    const v = F.on(4, -sd, F.len - 5, -(F.dep - 1), 0, fh, { wl: C.white, w2: brand, fh, door: F.dir, dw: 3, gf: 1, acc: 2, par: 2, rt: 'flat', rid: C.conc });
    F.bx(4, -sd + 1, fh - 3, F.len - 5, -sd + 1, fh - 1, brand, 1);
    const c0 = -6, c1 = -sd + 6, h = 15; for (const u of [10, F.len - 11]) for (const o of [c0 - 1, c1 + 1]) F.bx(u, o, 0, u + 1, o - 1, h, C.white, 1);
    F.bx(6, c0, h + 1, F.len - 7, c1, h + 3, C.white, 1); F.bx(6, c0, h + 1, F.len - 7, c0, h + 3, brand, 1); F.bx(6, c1, h + 1, F.len - 7, c1, h + 3, brand); F.bx(9, c0 - 3, h, F.len - 10, c1 + 3, h, C.lit);
    const om = (c0 + c1) >> 1; for (const u of [F.mid - 12, F.mid + 9]) { F.bx(u, om + 5, 0, u + 3, om - 5, 0, C.hard); for (const o of [om + 3, om - 3]) { F.bx(u + 1, o, 1, u + 2, o, 6, brand); F.bx(u + 1, o + (o > om ? 1 : -1), 4, u + 2, o + (o > om ? 1 : -1), 5, C.screen); } }
    const q = F.fr(1, 0); H.box(q[0], 0, q[1], q[0], 26, q[1], C.dark, 1); F.bx(0, 0, 18, 4, 0, 30, brand, 1); for (let y = 19; y < 28; y += 3) F.bx(1, 1, y, 3, 1, y + 1, C.glow);
    const sh = F.ven([v], v, 'fuel'); void sh;
  },
  // a car wash: a box with a tunnel through it, brushes inside
  wash(H, F, C, R) {
    const fh = 18, v = F.on(0, -10, F.len - 1, -(F.dep - 1), 0, fh, { wl: R.pick([C.white, C.blue, C.yellow]), w2: C.blue, fh, door: F.dir, dw: 7, dh: 14, gl: 0, acc: 2, par: 2, rt: 'flat', rid: C.conc });
    F.paint(0, 0, F.len - 1, -9, SM.LOT); F.bx(F.mid - 7, -1, -1, F.mid + 7, -8, -1, C.water);
    F.bx(2, 1, fh - 6, F.len - 3, 1, fh - 2, C.blue); for (let u = 4; u < F.len - 4; u += 3) F.bx(u, 2, fh - 5, u, 2, fh - 3, C.white);
    F.ven([v], v, 'wash', 12);
  },
  // a car repair shop: roll-up doors, tyres stacked outside
  service(H, F, C, R) {
    const fh = 18, v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, fh, { wl: R.pick(H.I.walls), w2: C.orange, fh, door: F.dir, dw: 5, dh: 15, gt: F.len >= 56 ? [-14, 0, 14] : [-8, 8], gl: 0, acc: 2, par: 2, rt: 'flat', rid: C.conc });
    F.paint(0, 1, F.len - 1, 10, SM.LOT); F.bx(2, 1, fh - 5, F.len - 3, 1, fh - 1, C.orange);
    for (const u of [1, F.len - 4]) for (let y = 0; y < 8; y += 2) Bldg.disc(F, u + 1, 3, 1, y, y + 1, C.black);
    F.ven([v], v, 'service', 12);
  },
  // a car dealer: a glass showroom, flags along the front, cars for sale on the forecourt
  dealer(H, F, C, R) {
    const fh = 18, v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, fh, { wl: C.glass, w2: C.steel, gl: C.glass, fh, door: F.dir, dw: 4, acc: 3, par: 1, rt: 'flat', rid: C.dark });
    F.bx(2, 1, fh - 4, F.len - 3, 1, fh - 1, C.dark, 1); for (let u = 4; u < F.len - 4; u += 3) F.bx(u, 2, fh - 3, u + 1, 2, fh - 2, C.screen);
    F.paint(0, 1, F.len - 1, 29, SM.LOT);
    for (let u = 2; u < F.len - 2; u += 12) { F.bx(u, 4, -1, u, 26, -1, C.line); if (u + 12 < F.len && Math.abs(u + 6 - F.mid) > 6) Bldg.car(F, u + 2, 25, 0, R.pick(C.cols), C); }
    for (let u = 2; u < F.len - 2; u += 10) { const q = F.fr(u, 29); H.box(q[0], 0, q[1], q[0], 20, q[1], C.steel); F.bx(u, 29, 15, u, 30, 19, R.pick(C.cols.slice(0, 4))); }
    F.ven([v], v, 'dealer', 30);
  },
  // a factory: a hall with a sawtooth roof, an office block in front, a tall chimney
  factory(H, F, C, R) {
    const h = 24, wl = R.pick([C.brick, ...H.I.walls]), vols = [], fh = H.st.fh;
    const v = F.on(0, -14, F.len - 1, -(F.dep - 1), 0, h, { wl, w2: C.grey, fh: h, gl: C.glass, acc: 2, par: 1, rt: 'flat', rid: C.conc, slab: 0, wp: 8, ww: 5, ws: 8, wh: 10, door: F.dir, dw: 4, dh: 15 }); vols.push(v);
    vols.push(F.on(0, 0, 26, -13, 0, 2 * fh, { wl: R.pick(H.I.walls), fh, acc: 2, par: 2, rt: 'flat', rid: C.conc }));
    for (let o = -16; o > -(F.dep - 6); o -= 12) for (let i = 0; i < 8; i++) F.bx(1, o - i, h + i, F.len - 2, o - i, h + i, i === 7 ? C.glass : C.grey, i === 3);   // the sawtooth
    const cu = F.len - 10, co = -(F.dep - 8); Bldg.disc(F, cu, co, 4, 0, Math.min(H.LIM - 4, 92), C.brick, 1); Bldg.disc(F, cu, co, 5, Math.min(H.LIM - 4, 92) - 4, Math.min(H.LIM - 4, 92) - 2, C.dark, 1);
    F.ven(vols, v, 'factory', 2);
  },
  // a warehouse: a long low shed, loading doors with a dock, pallets and a lorry
  warehouse(H, F, C, R) {
    const h = 20, gt = []; for (let g = -F.mid + 10; g < F.mid - 8; g += 14) gt.push(g);
    const v = F.on(0, 0, F.len - 1, -(F.dep - 1), 0, h, { wl: H.L.bid(MAT.siding, R.pick(['#8a8f96', '#5a7a9a', '#a8a49c', '#6a7a6a'])), w2: C.dark, fh: h, gl: 0, acc: 4, par: 0, rt: 'gable', rid: C.grey, k: .22, o: 1, slab: 0, door: F.dir, dw: 4, dh: 15, gt, gx: F.hz ? 1 : 0 });
    F.paint(0, 1, F.len - 1, 10, SM.LOT); F.bx(0, 1, 0, F.len - 1, 4, H.P.ent ? 1 : 2, C.hard);   // the loading dock (gw 20: one step lower, a person steps up onto it)
    for (let i = 0; i < 4; i++) { const u = R.int(2, F.len - 8); F.bx(u, 6, 0, u + 4, 8, 1, C.wood); F.bx(u, 6, 2, u + 4, 8, 4, H.L.bid(MAT.plain, '#b8905a')); }
    const lu = gt.length > 1 ? F.mid + gt[1] - 4 : 2, col = R.pick([C.white, C.blue, C.red]);   // the lorry backed up to a door
    F.bx(lu, 5, 0, lu, 26, 1, C.black); F.bx(lu + 8, 5, 0, lu + 8, 26, 1, C.black); F.bx(lu, 5, 2, lu + 8, 20, 11, col, 1); F.bx(lu, 21, 2, lu + 8, 27, 9, C.red, 1); F.bx(lu + 1, 27, 6, lu + 7, 27, 8, C.glass);
    F.ven([v], v, 'warehouse', 12);
  },
  // a building site: a hoarding, the concrete frame of a block going up, a tower crane, sand, bricks, a site cabin
  site(H, F, C, R) {
    const hoard = R.pick([C.blue, C.green, C.white, C.yellow]), L = F.len, D = F.dep, fh = H.st.fh, n = R.int(2, 4);
    for (const [u0, o0, u1, o1] of [[0, 0, F.mid - 6, 0], [F.mid + 6, 0, L - 1, 0], [0, -(D - 1), L - 1, -(D - 1)], [0, 0, 0, -(D - 1)], [L - 1, 0, L - 1, -(D - 1)]]) F.bx(u0, o0, 0, u1, o1, 8, hoard);
    F.paint(1, -1, L - 2, -(D - 2), SM.DIRT);
    const a0 = 6, a1 = L - 20, b0 = -8, b1 = -(D - 8);
    for (let f = 0; f <= n; f++) { const y = f * fh; for (let u = a0; u <= a1; u += 10) for (let o = b0; o >= b1; o -= 10) if (f < n || R() < .6) F.bx(u, o, y, u + 1, o - 1, Math.min(y + fh - 1, n * fh), C.hard, f === 0); if (f && f < n) F.bx(a0, b0, y, a1 + 1, b1 - 1, y, C.hard, 1); }
    for (let u = a0; u <= a1; u += 10) for (let o = b0; o >= b1; o -= 10) F.bx(u, o, n * fh, u, o, n * fh + 4, C.dark);   // rebar sticking out
    // the tower crane
    const cu = L - 10, co = -(D >> 1), top = Math.min(H.LIM - 6, n * fh + 46);
    for (const [du, dw] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.bx(cu + du, co + dw, 0, cu + du, co + dw, top, C.yel, 1);
    for (let y = 4; y < top; y += 6) F.bx(cu - 1, co - 1, y, cu + 1, co + 1, y, C.yel);
    const jl = Math.min(60, cu - 2), dirJ = -1; F.bx(cu + dirJ * jl, co, top + 1, cu + 1, co, top + 2, C.yel, 1); F.bx(cu, co, top + 1, cu + 14, co, top + 2, C.yel, 1); F.bx(cu + 10, co - 1, top - 3, cu + 14, co + 1, top, C.conc, 1);
    F.bx(cu - 2, co - 2, top - 5, cu + 1, co + 2, top - 1, C.white); F.bx(cu, co, top + 3, cu, co, top + 9, C.yel, 1);
    const hu = cu - 34; F.bx(hu, co, n * fh + 14, hu, co, top, C.dark); F.bx(hu - 2, co - 2, n * fh + 10, hu + 2, co + 2, n * fh + 13, H.L.bid(MAT.brick, '#b8553d'));
    // sand, bricks on pallets, the cabin
    for (let i = 0; i < 4; i++) F.bx(4 + i, -(D - 4 - i), 0, 12 - i, -(D - 12 + i), i, C.sand);
    for (let i = 0; i < 3; i++) { const u = 16 + i * 7; F.bx(u, -(D - 5), 0, u + 4, -(D - 9), 0, C.wood); F.bx(u, -(D - 5), 1, u + 4, -(D - 9), 4, C.brick); }
    F.bx(L - 18, -2, 0, L - 8, -7, 7, C.blue); F.bx(L - 16, -1, 3, L - 13, -1, 5, C.glass);
    F.label('site');
  },
  // a water tower on four legs, or a brick tower with the tank on top in brick towns
  watertower(H, F, C, R) {
    const u = F.mid, o = -(F.dep >> 1), h = 40, brick = H.s.style === 'brick' || H.s.style === 'euro';
    if (brick) { Bldg.disc(F, u, o, 5, 0, h, C.brick, 1); Bldg.disc(F, u, o, 8, h + 1, h + 12, C.brick, 1); }
    else { for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) F.bx(u + a, o + b, 0, u + a, o + b, h, C.steel, 1); for (let y = 8; y < h; y += 12) { F.bx(u - 5, o - 5, y, u + 5, o - 5, y, C.steel); F.bx(u - 5, o + 5, y, u + 5, o + 5, y, C.steel); F.bx(u - 5, o - 5, y, u - 5, o + 5, y, C.steel); F.bx(u + 5, o - 5, y, u + 5, o + 5, y, C.steel); } Bldg.disc(F, u, o, 8, h + 1, h + 12, R.pick([C.white, C.teal, C.steel]), 1); }
    for (let i = 0; i < 4; i++) Bldg.disc(F, u, o, 7 - 2 * i, h + 13 + i, h + 13 + i, C.dark, 1);
    F.label('watertower');
  },
  // a substation: transformers behind a mesh fence, a steel gantry, a warning sign
  substation(H, F, C, R) {
    Bldg.fence(F, 1, 8, C.dark, 2); F.paint(2, -2, F.len - 3, -(F.dep - 3), SM.DIRT);
    for (let u = 5; u + 6 < F.len - 4; u += 10) { F.bx(u, -6, 0, u + 5, -11, 6, C.grey); for (let k = 0; k < 6; k += 2) F.bx(u + k, -5, 1, u + k, -5, 5, C.dark); for (const d of [1, 4]) { F.bx(u + d, -8, 7, u + d, -8, 10, C.white); F.bx(u + d, -8, 11, u + d, -8, 11, C.dark); } }
    F.bx(3, -15, 0, 3, -15, 18, C.steel, 1); F.bx(F.len - 4, -15, 0, F.len - 4, -15, 18, C.steel, 1); F.bx(3, -15, 18, F.len - 4, -15, 18, C.steel, 1);
    F.bx(F.mid + 4, 0, 4, F.mid + 6, 0, 6, C.yellow);
    F.label('substation');
  },
  // a farm: a red barn with a tall roof, a silo with a dome, a paddock with hay
  farm(H, F, C, R) {
    const red = H.L.bid(MAT.wood, R.pick(['#a8382c', '#8a2f2a', '#7a5234'])), bw = Math.min(40, F.len - 26);
    const v = F.on(0, -4, bw, -Math.min(F.dep - 1, 34), 0, 16, { wl: red, w2: C.white, fh: 16, door: F.dir, dw: 5, dh: 13, gl: 0, acc: 4, rt: 'gable', rid: H.roofId() || C.dark, k: 1.1, o: 1, slab: 0, gx: F.hz ? 0 : 1 });
    H.build([v]); F.bx((bw >> 1) - 6, 1, 0, (bw >> 1) + 6, 1, 12, C.white);
    const su = bw + 9, so = -12; Bldg.disc(F, su, so, 5, 0, 36, C.steel, 1); for (let i = 0; i < 4; i++) Bldg.disc(F, su, so, 5 - i, 37 + i, 37 + i, C.steel, 1);
    Bldg.fence(F, 1, 4, C.wood, 3);
    for (let i = 0; i < 3; i++) { const u = R.int(bw + 4, F.len - 8), o = -R.int(24, F.dep - 6); F.bx(u, o, 0, u + 3, o - 2, 2, H.I.hay); }
    F.label('farm');
  },
  // open air: a football pitch with goals
  pitch(H, F, C, R) {
    F.paint(1, -1, F.len - 2, -(F.dep - 2), SM.PARK); const u0 = 4, u1 = F.len - 5, o0 = -4, o1 = -(F.dep - 5), mo = (o0 + o1) >> 1;
    this.lines(F, C, u0, o0, u1, o1); F.bx(F.mid, o0, -1, F.mid, o1, -1, C.line);
    const rl = Bldg.real(H.L), gw = rl ? (SPR.goal[0] + 1) >> 1 : 6, gh = rl ? SPR.goal[1] : 7, ar = rl ? Math.round(SPR.area * (u1 - u0)) : 8;   // the posts ±gw (clear between them), the bar at gh; the line of the area (futsal: 6 m of a 40 m field)
    for (const u of [u0, u1]) { const s = u === u0 ? 1 : -1; F.bx(u, mo + gw, 0, u, mo + gw, gh - 1, C.white); F.bx(u, mo - gw, 0, u, mo - gw, gh - 1, C.white); F.bx(u, mo + gw, gh, u, mo - gw, gh, C.white); F.bx(u - s * 3, mo + gw, 0, u - s * 3, mo - gw, 0, C.dark); F.bx(u + s * ar, mo + gw + ar - 2, -1, u + s * ar, mo - gw - ar + 2, -1, C.line); }
    F.pg = { gw, gh };
    Bldg.fence(F, 0, 4, C.dark, 3); for (let u = F.mid - 12; u <= F.mid + 12; u += 6) { F.bx(u, -2, 1, u + 4, -2, 1, C.wood); F.bx(u, -2, 0, u, -2, 0, C.dark); }
    F.label('pitch'); H.P.parks.push({ x: (F.r.x0 + F.r.x1) >> 1, z: (F.r.z0 + F.r.z1) >> 1, w: F.r.x1 - F.r.x0, d: F.r.z1 - F.r.z0, sp: 1 });
  },
  lines(F, C, u0, o0, u1, o1) { F.bx(u0, o0, -1, u1, o0, -1, C.line); F.bx(u0, o1, -1, u1, o1, -1, C.line); F.bx(u0, o0, -1, u0, o1, -1, C.line); F.bx(u1, o0, -1, u1, o1, -1, C.line); },
  // open air: a tennis court or a basketball court behind a high mesh fence
  courts(H, F, C, R) {
    const ten = R() < .5, u0 = 3, u1 = F.len - 4, o0 = -3, o1 = -(F.dep - 4), mo = (o0 + o1) >> 1;
    F.paint(1, -1, F.len - 2, -(F.dep - 2), SM.PLAZA); F.bx(1, -1, -1, F.len - 2, -(F.dep - 2), -1, ten ? C.court : C.clay); F.bx(u0 + 2, o0 - 2, -1, u1 - 2, o1 + 2, -1, ten ? C.green : C.orange);
    this.lines(F, C, u0 + 2, o0 - 2, u1 - 2, o1 + 2);
    const rl = Bldg.real(H.L), [cl, cw] = ten ? SPR.tennis : SPR.basket, fits = rl && cl + (ten ? 12 : 8) <= u1 - u0 && cw + (ten ? 12 : 4) <= o0 - o1;
    // a hoop since REAL_GW: the post, the board 1.8 × 1 m from 2.8 m up, the rim on top at 3 m (FIBA: 1.8 × 1.05, 2.9 and 3.05)
    const hoop = (u, s) => { const [bw, bh, by] = SPR.board; F.bx(u, mo, 0, u, mo, by + bh - 1, C.steel); F.bx(u + 2 * s, mo - (bw >> 1), by, u + 2 * s, mo + (bw >> 1), by + bh - 1, C.white); F.bx(u + 2 * s, mo, by, u + 2 * s, mo, by + bh - 1, C.steel); F.bx(u + 3 * s, mo, SPR.rim - 1, u + 5 * s, mo, SPR.rim - 1, C.red); };
    if (fits) {   // the lines of the real court in the middle of the lot: an ITF court in its run-off, a FIBA court with its two metres
      const a0 = F.mid - (cl >> 1), a1 = a0 + cl - 1, b0 = mo + (cw >> 1), b1 = b0 - cw + 1;
      F.bx(a0, b0, -1, a1, b1, -1, ten ? C.green : C.orange); this.lines(F, C, a0, b0, a1, b1); F.cr = [a0, b0, a1, b1];
      if (ten) { F.bx(F.mid, b0 + 3, 0, F.mid, b1 - 3, SPR.tnet, C.white); F.bx(a0 + 27, b0 - 7, -1, a1 - 27, b0 - 7, -1, C.line); F.bx(a0 + 27, b1 + 7, -1, a1 - 27, b1 + 7, -1, C.line); F.bx(a0 + 27, b0 - 7, -1, a0 + 27, b1 + 7, -1, C.line); F.bx(a1 - 27, b0 - 7, -1, a1 - 27, b1 + 7, -1, C.line); }
      else { F.bx(F.mid, b0, -1, F.mid, b1, -1, C.line); hoop(a0 - 2, 1); hoop(a1 + 2, -1); }
    } else if (ten) { F.bx(F.mid, o0 - 1, 0, F.mid, o1 + 1, rl ? SPR.tnet : 3, C.white); F.bx(u0 + 8, o0 - 2, -1, u0 + 8, o1 + 2, -1, C.line); F.bx(u1 - 8, o0 - 2, -1, u1 - 8, o1 + 2, -1, C.line); }
    else { F.bx(F.mid, o0 - 2, -1, F.mid, o1 + 2, -1, C.line); if (rl) { hoop(u0 - 1, 1); hoop(u1 + 1, -1); } else for (const [u, s] of [[u0 + 1, 1], [u1 - 1, -1]]) { F.bx(u, mo, 0, u, mo, 13, C.steel); F.bx(u + s, mo - 2, 10, u + s, mo + 2, 13, C.white); F.bx(u + 2 * s, mo, 10, u + 3 * s, mo, 10, C.red); } }
    Bldg.fence(F, 0, rl ? 18 : 10, C.dark, 2);   // a court fence of 3.6 m (real 3-4 m)
    F.label(ten ? 'tennis' : 'basket'); H.P.parks.push({ x: (F.r.x0 + F.r.x1) >> 1, z: (F.r.z0 + F.r.z1) >> 1, w: F.r.x1 - F.r.x0, d: F.r.z1 - F.r.z0, sp: 1 });
  },
  // open air: a skate park, ramps of concrete and a rail
  skate(H, F, C, R) {
    F.paint(1, -1, F.len - 2, -(F.dep - 2), SM.PLAZA); F.bx(1, -1, -1, F.len - 2, -(F.dep - 2), -1, C.hard);
    for (const [u0, s] of [[2, 1], [F.len - 3, -1]]) for (let i = 0; i < 6; i++) { const u = u0 + s * i, y = Math.round(6 - Math.sqrt(36 - (6 - i) * (6 - i))); F.bx(u, -3, 0, u, -(F.dep - 4), 6 - i + (i ? 0 : 1) - Math.max(0, y - y), C.hard, i === 0); }
    const mo = -(F.dep >> 1); F.bx(F.mid - 6, mo + 3, 0, F.mid + 6, mo - 3, 2, C.hard); for (let i = 0; i < 3; i++) F.bx(F.mid - 9 - i, mo + 3, 0, F.mid - 9 - i, mo - 3, 2 - i, C.hard); for (let i = 0; i < 3; i++) F.bx(F.mid + 9 + i, mo + 3, 0, F.mid + 9 + i, mo - 3, 2 - i, C.hard);
    F.bx(F.mid - 4, mo - 8, 3, F.mid + 4, mo - 8, 3, C.steel); for (const d of [-4, 4]) F.bx(F.mid + d, mo - 8, 0, F.mid + d, mo - 8, 2, C.steel);
    for (let i = 0; i < 6; i++) { const u = R.int(3, F.len - 4); F.bx(u, -2, 1, u + R.int(1, 3), -2, R.int(2, 5), R.pick([C.pink, C.yellow, C.teal, C.orange])); }   // graffiti on the ramp
    F.label('skate'); H.P.parks.push({ x: (F.r.x0 + F.r.x1) >> 1, z: (F.r.z0 + F.r.z1) >> 1, w: F.r.x1 - F.r.x0, d: F.r.z1 - F.r.z0, sp: 1 });
  },
  // a stadium: a pitch inside stands of four tiers, a roof over the main stand, floodlights at the corners
  stadium(H, F, C, R) {
    const L = F.len, D = F.dep, t = 4, n = 5, s0 = 2, home = R.pick([C.red, C.blue, C.green, C.yellow, C.orange]), away = C.white;
    const u0 = s0 + n * t + 2, u1 = L - 1 - u0, o0 = -(s0 + n * t + 2), o1 = -(D - 1 - (s0 + n * t + 2));
    // since SPORT_GW a running track of six cells goes round the pitch (79_sport.js): the pitch is that much smaller
    const rl = Bldg.real(H.L), ln = 2, T = typeof Sport !== 'undefined' && Sport.on(H.L) ? 3 * ln : 0, v0 = u0 + T, v1 = u1 - T, w0 = o0 - T, w1 = o1 + T;
    F.paint(u0, o0, u1, o1, SM.PARK); this.lines(F, C, v0 + 2, w0 - 2, v1 - 2, w1 + 2); F.bx(F.mid, w0 - 2, -1, F.mid, w1 + 2, -1, C.line);
    const gw = rl ? (SPR.goal[0] + 1) >> 1 : 5, gh = rl ? SPR.goal[1] : 6, ar = rl ? Math.round(SPR.area * (v1 - v0)) : 9;   // the goals: futsal ones since REAL_GW, the area in proportion to the field
    for (const u of [v0 + 2, v1 - 2]) { const mo = (w0 + w1) >> 1, s = u < F.mid ? 1 : -1; F.bx(u, mo + gw, 0, u, mo + gw, gh - 1, C.white); F.bx(u, mo - gw, 0, u, mo - gw, gh - 1, C.white); F.bx(u, mo + gw, gh, u, mo - gw, gh, C.white); F.bx(u + s * ar, mo + gw + ar - 4, -1, u + s * ar, mo - gw - ar + 4, -1, C.line); }
    if (T) {   // the track: red clay round the grass, two white lines between three lanes
      F.bx(u0, o0, -1, u1, w0 + 1, -1, C.clay); F.bx(u0, w1 - 1, -1, u1, o1, -1, C.clay); F.bx(u0, o0, -1, v0 - 1, o1, -1, C.clay); F.bx(v1 + 1, o0, -1, u1, o1, -1, C.clay);
      for (const k of [ln, 2 * ln]) { F.bx(u0 + k, o0 - k, -1, u1 - k, o0 - k, -1, C.white); F.bx(u0 + k, o1 + k, -1, u1 - k, o1 + k, -1, C.white); F.bx(u0 + k, o0 - k, -1, u0 + k, o1 + k, -1, C.white); F.bx(u1 - k, o0 - k, -1, u1 - k, o1 + k, -1, C.white); }
      Sport.reg(H.P, 'stadium', F, v0 + 2, w0 - 2, v1 - 2, w1 + 2, { gw, gh });
      const g = Sport.reg(H.P, 'track', F, u0, o0, u1, o1); g.lp = [g.hl - 1.5 * ln, g.hw - 1.5 * ln]; g.ln = ln;
    }
    for (let i = 0; i < n; i++) {   // the tiers: each one step higher and further out
      const a = s0 + (n - 1 - i) * t, y = 2 + i * 3, id = i & 1 ? home : away;
      F.bx(a, -a, 0, L - 1 - a, -(a + t - 1), y, id, i === 0); F.bx(a, -(D - 1 - a), 0, L - 1 - a, -(D - a - t), y, id, i === 0);
      F.bx(a, -a, 0, a + t - 1, -(D - 1 - a), y, id, i === 0); F.bx(L - 1 - a, -a, 0, L - a - t, -(D - 1 - a), y, id, i === 0);
    }
    F.bx(s0, -s0, 2 + n * 3 + 10, L - 1 - s0, -(s0 + n * t), 2 + n * 3 + 10, C.white, 1); for (let u = s0; u < L; u += 12) F.bx(u, -s0, 0, u, -s0, 2 + n * 3 + 9, C.steel);
    for (const [u, o] of [[s0, -s0], [L - 1 - s0, -s0], [s0, -(D - 1 - s0)], [L - 1 - s0, -(D - 1 - s0)]]) { F.bx(u, o, 0, u, o, 54, C.steel, 1); F.bx(u - 2, o, 50, u + 2, o, 55, C.lit, 1); }
    F.bx(F.mid - 8, -(D - 1 - s0), 18, F.mid + 8, -(D - 1 - s0), 26, C.black, 1); F.bx(F.mid - 6, -(D - 2 - s0), 20, F.mid + 6, -(D - 2 - s0), 24, C.screen);
    F.label('stadium');
  },
  // a funfair: a Ferris wheel, a carousel, stalls, a gate with an arch
  fair(H, F, C, R) {
    F.paint(1, -1, F.len - 2, -(F.dep - 2), SM.PLAZA); Bldg.fence(F, 0, 5, C.white, 4);
    F.bx(F.mid - 5, 0, 0, F.mid - 5, 0, 18, C.red, 1); F.bx(F.mid + 5, 0, 0, F.mid + 5, 0, 18, C.red, 1); F.bx(F.mid - 7, 0, 18, F.mid + 7, 0, 22, C.yellow, 1); for (let u = F.mid - 6; u <= F.mid + 6; u += 2) F.bx(u, 1, 20, u, 1, 20, C.glow);
    // the wheel: in the plane along the front, at the back of the lot
    // with a roller coaster (gw 53) the wheel stays inside its track: the rim and the gondolas clear the cars going round the corner
    const ride = typeof Coaster !== 'undefined' && Coaster.on(H.L), wo = -(F.dep - 14), wu = F.len - 34, Rw = Math.min(30, (H.LIM - 20) >> 1, ride ? Coaster.room(F.len) - wu : 99), cy = Rw + 6, seg = 40;
    for (let i = 0; i < seg; i++) { const a = i / seg * TAU, u = Math.round(wu + Math.cos(a) * Rw), y = Math.round(cy + Math.sin(a) * Rw); F.bx(u, wo, y, u, wo, y, C.white, 1); F.bx(u, wo - 2, y, u, wo - 2, y, C.white); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; for (let k = 2; k < Rw; k += 2) { const u = Math.round(wu + Math.cos(a) * k), y = Math.round(cy + Math.sin(a) * k); F.bx(u, wo - 1, y, u, wo - 1, y, C.steel); }
      const u = Math.round(wu + Math.cos(a) * Rw), y = Math.round(cy + Math.sin(a) * Rw); F.bx(u - 2, wo + 1, y - 5, u + 2, wo - 3, y - 1, C.cols[i % 5], 1); }
    for (const s of [-1, 1]) for (let k = 0; k <= cy; k += 2) { const u = Math.round(wu + s * (cy - k) * .5); F.bx(u, wo + 2, k, u, wo + 2, k + 1, C.steel, 1); F.bx(u, wo - 4, k, u, wo - 4, k + 1, C.steel, 1); }
    // the carousel
    const cu = 26, co = -(F.dep >> 1) + 4; Bldg.disc(F, cu, co, 12, 0, 0, C.wood); Bldg.disc(F, cu, co, 1, 1, 12, C.gold, 1);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, u = Math.round(cu + Math.cos(a) * 9), o = Math.round(co + Math.sin(a) * 9); F.bx(u, o, 1, u, o, 12, C.gold); F.bx(u, o, 4, u, o, 6, C.cols[i % 4]); }
    for (let i = 0; i < 6; i++) Bldg.disc(F, cu, co, 13 - 2 * i, 13 + i, 13 + i, i & 1 ? C.white : C.red, 1);
    for (let i = 0; i < 3; i++) { const u = 14 + i * 16, o = -12; for (const [du, dw] of [[0, 0], [8, 0], [0, -5], [8, -5]]) F.bx(u + du, o + dw, 0, u + du, o + dw, 8, C.white); F.bx(u - 1, o + 1, 9, u + 9, o - 6, 9, C.fab[i]); F.bx(u, o, 0, u + 8, o - 1, 3, C.wood); }
    // gw 53: a roller coaster round the inside of the fence, on dice of its own (79_coaster.js)
    if (ride) { const tr = Coaster.track(F.len, F.dep, H.LIM - 6), k = (H.P.coast || (H.P.coast = [])).length; Coaster.draw(H, F, C, RNG((H.s.seed ^ Math.imul(F.r.x0, 73856093) ^ Math.imul(F.r.z0, 19349663)) >>> 0), tr); H.P.coast.push(Coaster.rec(F, H, tr, k)); }
    F.label('fair');
  },
};

// ---- interiors of the new venues: K — the kit of Venue.inner (F, spot, lamps, table, wallShelf, gondW, crate, pots, …) ----
Bldg.inner = function (id, K) { const f = Bldg.IN[id]; return f ? f(K, K.C, K.I) : null; };
Bldg.IN = {
  // rows of seats facing the back wall: the screen or the stage. w0 — the first row, w1 — the last
  rows(K, w0, w1, col, gap) {
    const { a, b, mid, F, spot } = K, g = gap || 2;
    if (Bldg.real(K.L)) {   // REAL_GW: rows 1 m apart, seats 0.6 m apart, 0.4 × 0.4 m, 0.4 m up, the back to 1 m; 0.4 m clear between the rows
      for (let w = w0 + 1; w <= w1; w += SPR.row) for (let u = a + 2; u <= b - 3; u += SPR.seat) { if (Math.abs(u - mid) <= g + 1 || Math.abs(u + 1 - mid) <= g + 1) continue; F(u, 0, w - 1, u + 1, 1, w, col); F(u, 2, w + 1, u + 1, 4, w + 1, col); spot('sit', u, w, 2, [[mid, 3], [mid, w - 2], [u, w - 2]]); }
      return;
    }
    for (let w = w0; w <= w1; w += 3) for (let u = a + 2; u <= b - 2; u += 2) { if (Math.abs(u - mid) <= g) continue; F(u, 0, w, u, 1, w, col); F(u, 2, w + 1, u, 4, w + 1, col); spot('sit', u, w, 2, [[mid, 3], [mid, w - 1], [u, w - 1]]); }
  },
  part(K, w, gaps, id) {   // a wall across the room with doorways at u in gaps
    const { a, b, F, H } = K; let s = a; for (const g of [...gaps, 1e9]) { const t = Math.min(b, g - 3); if (t >= s) F(s, 0, w, t, H, w, id); if (g < 1e9) F(g - 2, 11, w, g + 2, H, w, id); s = g + 3; }
  },
  done(K, n) { K.lamps(n || 8); return { x: K.out, spots: K.spots, door: K.P2(K.mid, 1) }; },
  cinema(K, C, I) {
    const { a, b, e, mid, F, spot, H } = K, lw = 12, red = K.L.bid(MAT.fabric, '#b8372c');
    F(a + 1, 0, 5, a + 10, 4, 6, I.dark2); F(a + 1, 5, 5, a + 10, 5, 6, C.steel); spot('staff', a + 5, 8, 0, [[mid, 3], [mid, 9], [a + 5, 9]]); for (let k = 0; k < 3; k++) spot('queue', a + 5, 3, 2);
    F(b - 6, 0, 5, b - 2, 6, 7, I.glass); F(b - 5, 1, 6, b - 3, 4, 6, K.L.bid(MAT.plain, '#f2d24a'));   // popcorn
    Bldg.IN.part(K, lw, [mid], C.belt);
    F(a + 3, 6, e, b - 3, Math.min(H - 2, 20), e, C.screen); F(a + 2, 5, e, b - 2, 5, e, C.belt);
    Bldg.IN.rows(K, lw + 5, e - 9, red);
    return { x: K.out, spots: K.spots, door: K.P2(mid, 1) };
  },
  stage(K, C, I) {
    const { a, b, e, mid, F, H } = K, lw = 10, red = K.L.bid(MAT.fabric, '#8a1f2a'), sd = Math.min(14, (e - lw) >> 1);
    Bldg.IN.part(K, lw, [mid - 12, mid + 12], C.white); K.pots(a + 2, 3); K.pots(b - 2, 3); K.spot('staff', mid, 4, 0);
    F(a + 1, 0, e - sd, b - 1, 3, e, I.floor); F(a + 1, 4, e - sd, a + 8, H, e - sd, red); F(b - 8, 4, e - sd, b - 1, H, e - sd, red); F(a + 1, H - 3, e - sd, b - 1, H, e - sd, red); F(a + 2, 4, e, b - 2, H - 4, e, K.L.bid(MAT.plain, '#3a5f8a'));
    K.spot('staff', mid - 4, e - 4, 0, [[mid, 3], [mid, e - sd - 2], [a + 9, e - sd - 2], [a + 9, e - 3]], 4); K.spot('staff', mid + 4, e - 4, 0, [[mid, 3], [mid, e - sd - 2], [b - 9, e - sd - 2], [b - 9, e - 3]], 4);
    Bldg.IN.rows(K, lw + 5, e - sd - 4, red, 2);
    return Bldg.IN.done(K);
  },
  chapel(K, C, I) {
    const { a, b, e, mid, F, spot, sh } = K, f = K.P.faith || 'church';
    if (f === 'mosque') {
      for (let w = 6; w < e - 4; w += 4) F(a + 2, -1, w, b - 2, -1, w + 2, K.L.bid(MAT.fabric, (w >> 2) & 1 ? '#8a2f2a' : '#3a5f8a'));
      F(mid - 3, 0, e, mid + 3, 12, e, C.teal); F(mid - 2, 0, e, mid + 2, 10, e, I.gold); F(mid + 6, 0, e - 3, mid + 7, 6, e - 1, I.floor);
      for (let w = 9; w < e - 6; w += 4) for (let u = a + 3; u <= b - 3; u += 3) if (Math.abs(u - mid) > 1) spot('sit', u, w, 2, [[mid, 3], [mid, w - 1], [u, w - 1]]);
      spot('staff', mid, e - 3, 0, 1);
      return Bldg.IN.done(K);
    }
    if (f === 'temple') {
      F(mid - 5, 0, e - 6, mid + 5, 3, e - 1, I.dark2); F(mid - 2, 4, e - 4, mid + 2, 12, e - 2, I.gold); F(mid - 1, 13, e - 3, mid + 1, 14, e - 3, I.gold);
      for (const u of [mid - 8, mid + 8]) { F(u, 0, e - 8, u, 3, e - 8, I.gold); F(u, 4, e - 8, u, 4, e - 8, C.fire); }
      for (let w = 8; w < e - 10; w += 4) for (let u = a + 3; u <= b - 3; u += 4) if (Math.abs(u - mid) > 2) { F(u, 0, w, u + 1, 0, w + 1, K.L.bid(MAT.fabric, '#c8a040')); spot('sit', u, w, 2, [[mid, 3], [mid, w - 1], [u, w - 1]]); }
      spot('staff', mid, e - 8, 0, 1);
      return Bldg.IN.done(K);
    }
    const pp = Bldg.real(K.L) ? SPR.row : 4, pd = pp > 4 ? 1 : 0;   // pews 1 m apart, the seat 0.4 m deep since REAL_GW (before: 0.8 m, 0.2 m)
    for (let w = 8 + pd; w < e - 11; w += pp) for (const [u0, u1] of [[a + 2, mid - 3], [mid + 3, b - 2]]) { F(u0, 0, w - pd, u1, 1, w, I.floor); F(u0, 2, w + 1, u1, 4, w + 1, I.floor); for (let u = u0 + 1; u < u1; u += 3) spot('sit', u, w, 2, [[mid, 3], [mid, w - 1], [u, w - 1]]); }
    F(mid - 4, 0, e - 6, mid + 4, 3, e - 5, C.white); F(mid - 3, 4, e - 6, mid - 3, 5, e - 6, I.lit); F(mid + 3, 4, e - 6, mid + 3, 5, e - 6, I.lit);
    F(mid, 4, e, mid, 16, e, I.gold); F(mid - 3, 12, e, mid + 3, 12, e, I.gold); F(a + 2, 0, e - 2, a + 4, 0, e - 1, I.floor);
    spot('staff', mid, e - 3, 0, [[mid, 3], [mid, e - 8], [mid - 6, e - 8], [mid - 6, e - 3]]);
    void sh; return Bldg.IN.done(K, 9);
  },
  museum(K, C, I) {
    const { a, b, e, mid, F, spot, R, L } = K, bone = L.bid(MAT.plain, '#efe8d6');
    for (let w = 6; w < e - 2; w += 8) for (const u of [a, b]) { F(u, 5, w, u, 11, w + 5, I.gold); F(u, 6, w + 1, u, 10, w + 4, R.pick(C.cloth || C.food)); spot('browse', u === a ? u + 3 : u - 3, w + 2, u === a ? 3 : 1); }
    const big = e > 30 && b - a > 40, w0 = big ? (e >> 1) - 8 : 0;
    for (let w = 6; w < e - 3; w += 9) for (const u of [mid - 14, mid + 12]) { if (big && w > w0 - 6 && w < w0 + 18) continue; F(u, 0, w, u + 2, 3, w + 2, I.stone); F(u + 1, 4, w + 1, u + 1, 6, w + 1, R.pick([I.gold, C.pot, C.teal, C.steel])); spot('browse', u + 1, w + 4, 2, [[mid, 3], [mid, w + 4], [u + 1, w + 4]]); }
    if (big) {   // a dinosaur skeleton on a low plinth
      const u0 = mid - 12, w = w0; F(u0 - 2, 0, w - 3, u0 + 26, 0, w + 3, I.stone);
      F(u0 + 4, 9, w, u0 + 18, 10, w, bone); F(u0 + 18, 10, w, u0 + 24, 13, w, bone); F(u0 + 23, 13, w - 1, u0 + 27, 15, w + 1, bone); F(u0 - 4, 7, w, u0 + 4, 8, w, bone);
      for (const uu of [u0 + 6, u0 + 15]) for (const d of [-2, 2]) F(uu, 1, w + d, uu, 8, w + d, bone);
      for (let uu = u0 + 6; uu <= u0 + 16; uu += 2) F(uu, 6, w - 2, uu, 8, w + 2, bone);
      spot('browse', u0 + 10, w + 6, 2, [[mid, 3], [mid, w + 6], [u0 + 10, w + 6]]); spot('browse', u0 + 14, w - 6, 0, [[mid, 3], [mid, w - 6], [u0 + 14, w - 6]]);
    }
    spot('staff', a + 3, 4, 3);
    return Bldg.IN.done(K);
  },
  court(K, C, I) {
    const { a, b, e, mid, F, spot } = K;
    F(mid - 8, 0, e - 7, mid + 8, 2, e - 1, I.dark2); F(mid - 8, 3, e - 7, mid + 8, 7, e - 7, I.dark2); F(mid - 8, 8, e - 7, mid + 8, 8, e - 7, I.floor); F(mid, 9, e, mid, 15, e, I.gold); F(mid - 3, 13, e, mid + 3, 13, e, I.gold);
    spot('staff', mid, e - 4, 2, [[mid, 3], [mid, e - 10], [mid + 10, e - 10], [mid + 10, e - 4], [mid, e - 4]], 3);
    F(b - 8, 0, e - 12, b - 3, 4, e - 12, I.floor); spot('staff', b - 5, e - 10, 3, 1);
    for (let w = 6; w < e - 16; w += 4) for (const [u0, u1] of [[a + 2, mid - 3], [mid + 3, b - 2]]) { F(u0, 0, w, u1, 1, w, I.floor); F(u0, 2, w + 1, u1, 4, w + 1, I.floor); for (let u = u0 + 1; u < u1; u += 3) spot('sit', u, w, 2, [[mid, 3], [mid, w - 1], [u, w - 1]]); }
    return Bldg.IN.done(K);
  },
  clinic(K, C, I) {
    const { a, b, e, mid, F, spot, H } = K, lw = 14;
    F(a + 3, 0, 7, a + 13, 4, 8, C.white); F(a + 3, 5, 7, a + 13, 5, 8, C.teal); F(a + 5, 6, 8, a + 6, 7, 8, C.screen); spot('staff', a + 8, 10, 0, [[mid, 3], [mid, 11], [a + 8, 11]]);
    for (let k = 0; k < 3; k++) spot('queue', a + 6 + k * 3, 5, 2);
    for (let u = mid + 6; u <= b - 3; u += 3) { F(u, 0, 9, u, 1, 9, C.blue); F(u, 2, 10, u, 3, 10, C.blue); spot('sit', u, 9, 0, [[mid, 3], [u - 1, 3], [u - 1, 9]]); }
    const n = Math.max(2, Math.floor((b - a) / 16)), gaps = [];
    for (let i = 0; i < n; i++) {
      const u0 = a + Math.round(i * (b - a + 1) / n), u1 = a + Math.round((i + 1) * (b - a + 1) / n) - 1, gu = u0 + 4; gaps.push(gu); if (i) F(u0, 0, lw + 1, u0, H, e, C.white);
      F(u1 - 6, 0, e - 5, u1 - 2, 3, e - 4, I.floor); F(u1 - 5, 4, e - 4, u1 - 4, 6, e - 4, C.screen); spot('staff', u1 - 4, e - 2, 0, [[mid, 3], [mid, lw - 2], [gu, lw - 2], [gu, e - 2], [u1 - 4, e - 2]]);
      F(u1 - 4, 0, e - 8, u1 - 4, 1, e - 8, I.w2); spot('sit', u1 - 4, e - 8, 2, [[mid, 3], [mid, lw - 2], [gu, lw - 2], [gu, e - 8]]);
      F(u0 + 2, 0, lw + 6, u0 + 3, 2, lw + 15, C.white); F(u0 + 2, 3, lw + 13, u0 + 3, 3, lw + 15, C.teal);
    }
    Bldg.IN.part(K, lw, gaps, C.white);
    return Bldg.IN.done(K, 7);
  },
  hotel(K, C, I) {
    const { a, b, e, mid, F, spot } = K;
    F(a + 2, 0, 8, a + 14, 4, 9, I.dark2); F(a + 2, 5, 8, a + 14, 5, 9, I.stone); F(a + 4, 6, 9, a + 5, 7, 9, C.screen); spot('staff', a + 7, 11, 0, [[mid, 3], [mid, 12], [a + 7, 12]]); spot('queue', a + 7, 6, 2); spot('queue', a + 11, 6, 2);
    F(a, 5, 11, a, 11, 18, 0, K.shelf(K.C.parcel, K.aw, 3, I.dark2, 0));
    const su = mid + 8, sw = Math.min(e - 10, 14), soft = K.L.bid(MAT.fabric, '#3a5f8a');
    F(su - 1, 0, sw - 1, su + 1, 1, sw + 1, I.floor); for (const [du, dw, f] of [[-5, 0, 1], [5, 0, 3]]) { F(su + du, 0, sw + dw - 2, su + du, 1, sw + dw + 2, soft); F(su + du + (du < 0 ? -1 : 1), 2, sw + dw - 2, su + du + (du < 0 ? -1 : 1), 3, sw + dw + 2, soft); spot('sit', su + du, sw, f, 1); }
    for (const u of [mid - 6, mid + 4]) F(u, 0, e, u + 3, 11, e, C.steel); K.pots(a + 1, 2); K.pots(b - 1, 2); K.pots(b - 1, e - 1);
    F(b - 6, 0, 4, b - 5, 6, 4, I.gold); F(b - 6, 1, 4, b - 3, 1, 4, I.gold); F(b - 5, 2, 4, b - 4, 4, 4, R0(K).pick(C.cloth));
    return Bldg.IN.done(K, 7);
  },
  motel(K, C, I) {
    const { a, b, e, F, spot, H } = K, rec = 14;
    F(a + 2, 0, 5, a + 10, 4, 6, I.dark2); spot('staff', a + 6, 8, 0, [[8, 3], [8, 9], [a + 6, 9]]); spot('queue', a + 6, 3, 2, [[8, 3]]);
    F(a + rec, 0, 1, a + rec, H, e, C.white);
    for (let u = a + rec + 1; u + 12 <= b; u += 14) { F(u + 13, 0, 1, u + 13, H, e, C.white); F(u + 2, 0, e - 10, u + 10, 2, e, C.white); F(u + 2, 3, e - 10, u + 10, 3, e - 1, K.R.pick(C.soft)); F(u + 2, 3, e - 2, u + 10, 5, e, C.white); F(u + 11, 0, 3, u + 12, 3, 4, I.floor); F(u + 11, 4, 4, u + 12, 6, 4, C.screen); }
    return Bldg.IN.done(K, 7);
  },
  station(K, C, I) {
    const { a, b, e, mid, F, spot, sh } = K;
    for (let u = a + 3; u + 4 <= mid - 6; u += 8) { F(u, 0, e - 4, u + 5, 4, e - 3, I.floor); F(u, 5, e - 4, u + 5, 5, e - 3, I.stone); for (let uu = u; uu <= u + 5; uu++) if ((uu - u) % 6 > 0) F(uu, 6, e - 4, uu, 10, e - 4, I.glass); spot('staff', u + 2, e - 1, 0, [[mid, 3], [mid, e - 7], [u + 2, e - 7], [u + 2, e - 1]]); spot('queue', u + 2, e - 7, 2); }
    F(mid + 4, 9, e, b - 3, 15, e, C.belt); for (let u = mid + 5; u < b - 3; u += 2) for (let y = 10; y < 15; y += 2) F(u, y, e, u, y, e, K.R() < .6 ? C.fire : C.screen);   // the departures board
    for (let w = 7; w < e - 9; w += 6) for (const [u0, u1] of [[mid + 4, b - 4]]) { F(u0, 0, w, u1, 1, w, I.floor); F(u0, 2, w + 1, u1, 3, w + 1, I.floor); for (let u = u0 + 1; u < u1; u += 3) spot('sit', u, w, 2, [[mid, 3], [mid, w - 1], [u, w - 1]]); }
    F(mid - 1, 13, 2, mid + 1, 15, 2, C.white); void sh;
    return Bldg.IN.done(K);
  },
  hall(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K, goods = [C.veg, C.fruit || C.veg, C.meat, C.fish, C.bread, C.cheese || C.cold, C.sweet];
    for (let w = 7, i = 0; w + 6 < e - 2; w += 12) for (const [u0, u1] of [[a + 3, mid - 5], [mid + 5, b - 3]]) for (let u = u0; u + 8 <= u1; u += 11, i++) {
      const g = goods[(i + R.int(0, 2)) % goods.length]; F(u, 0, w, u + 8, 3, w + 2, I.floor); F(u, 4, w, u + 8, 4, w + 2, 0, K.heap(g, .08, 2));
      for (const [du, dw] of [[0, 4], [8, 4]]) F(u + du, 0, w + dw, u + du, 12, w + dw, I.dark2); F(u - 1, 13, w - 2, u + 9, 13, w + 5, R.pick(K.I.awn));
      spot('staff', u + 4, w + 4, 0, [[mid, 3], [mid, w + 7], [u + 4, w + 7]]); spot('browse', u + 4, w - 2, 2, [[mid, 3], [mid, w - 3], [u + 4, w - 3]]);
    }
    return Bldg.IN.done(K, 10);
  },
  dept(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K;
    for (const u of [mid - 12, mid + 8]) { F(u, 0, 6, u + 4, 3, 9, C.white); F(u, 4, 6, u + 4, 4, 9, 0, K.heap(C.home, .2, 2)); spot('staff', u + 2, 11, 0); spot('browse', u + 2, 4, 2); }
    for (let u = a + 3; u <= b - 3; u += 6) if (Math.abs(u - mid) > 16) for (let w = 14; w + 8 <= e - 10; w += 12) { F(u, 0, w, u, 7, w, I.dark); F(u, 0, w + 8, u, 7, w + 8, I.dark); F(u, 7, w, u, 7, w + 8, I.dark); F(u, 3, w + 1, u, 6, w + 7, 0, { k: 3, ids: C.cloth, ax: K.aw, sd: K.v.seed }); spot('browse', u + 2, w + 4, 3); }
    const fh = K.v.fh, n = fh - 1, w0 = e - n - 2, w1 = w0 + n - 1;
    if (K.P.ent && w0 >= 6) {
      // gw 20: the escalator climbs a cell a step to the floor above, through an opening cut in that floor (id -1); it ends two cells
      // short of the back wall, so one steps off onto the floor; a railing round the opening upstairs
      for (let i = 0; i < n; i++) F(mid - 3, i, w0 + i, mid + 3, i, w0 + i, C.steel);
      F(mid - 3, fh - 1, w0, mid + 3, fh - 1, w1, -1);
      for (const u of [mid - 4, mid + 4]) { F(u, 0, w0, u, fh - 1, w1, I.dark); F(u, fh, w0, u, fh + 2, w1, I.dark); }
      F(mid - 4, fh, w0 - 1, mid + 4, fh + 2, w0 - 1, I.dark);
    } else {   // before gw 20: twelve steps that end under the ceiling
      for (let i = 0; i < 12 && mid + 4 + i <= b - 2; i++) F(mid - 3, i, e - 12 + i, mid + 3, i, e - 12 + i, C.steel);
      F(mid - 4, 0, e - 13, mid - 4, 13, e, I.dark); F(mid + 4, 0, e - 13, mid + 4, 13, e, I.dark);
    }
    for (const u of [a + 2, b - 2]) K.mannequin(u, 2); void R;
    return Bldg.IN.done(K);
  },
  mall(K, C, I) {
    const { a, b, e, mid, F, spot, R, H } = K, uw = 16;
    for (const [u0, u1, s] of [[a, a + uw, 1], [b - uw, b, -1]]) for (let w = 4; w + 12 <= e - 2; w += 14) {
      const fu = s > 0 ? u1 : u0; F(fu, 0, w, fu, H - 4, w + 3, I.glass); F(fu, 0, w + 9, fu, H - 4, w + 12, I.glass); F(fu, 12, w + 4, fu, H - 4, w + 8, I.glass);   // a shop front with its door F(fu, H - 3, w, fu, H - 1, w + 12, R.pick(C.cols || C.toys));
      F(s > 0 ? u0 + 1 : u0 + 3, 0, w + 1, s > 0 ? u1 - 3 : u1 - 1, 6, w + 1, 0, K.shelf(R.pick([C.cloth, C.toys, C.tech, C.home, C.sport || C.toys]), K.au, 4, C.white, 1));
      spot('browse', fu - s * 3, w + 6, s > 0 ? 3 : 1); spot('staff', s > 0 ? u0 + 4 : u1 - 4, w + 8, s > 0 ? 1 : 3);
    }
    const fw = Math.min(e >> 1, 26); Bldg.IN.ring(K, mid, fw, 6, I.stone, I.water);
    for (const [du, dw, f] of [[-12, 0, 1], [12, 0, 3], [0, -12, 0], [0, 12, 2]]) { F(mid + du - (dw ? 2 : 0), 0, fw + dw - (du ? 2 : 0), mid + du + (dw ? 2 : 0), 1, fw + dw + (du ? 2 : 0), I.floor); spot('sit', mid + du, fw + dw, f, 1); }
    for (const u of [mid - 8, mid + 8]) for (const w of [fw - 8, fw + 8]) K.pots(u, w);
    return Bldg.IN.done(K, 9);
  },
  ring(K, u, w, r, rim, water) { const { F } = K; for (let d = -r; d <= r; d++) { const h = Math.floor(Math.sqrt(r * r - d * d)); F(u - h, 0, w + d, u + h, 1, w + d, rim); if (h > 1) F(u - h + 1, 1, w + d, u + h - 1, 1, w + d, water); } F(u, 2, w, u, 5, w, rim); F(u, 6, w, u, 7, w, water); },
  pool(K, C, I) {
    const { a, b, e, F, spot } = K, rope = [K.L.bid(MAT.plain, '#d8443c'), C.white];
    F(a + 4, -4, 6, b - 4, -1, e - 4, I.water); for (let u = a + 3; u <= b - 3; u++) for (const w of [5, e - 3]) F(u, -1, w, u, -1, w, I.tile || C.white);
    for (let u = a + 10; u < b - 6; u += Bldg.real(K.L) ? 12 : 7) F(u, -1, 7, u, -1, e - 5, 0, { k: 4, ids: rope });   // lanes of 2.5 m since REAL_GW (FINA), 1.4 m before
    for (let u = a + 4; u <= b - 6; u += 6) { F(u, 0, 2, u + 3, 0, 3, C.white); spot('sit', u + 1, 2, 2); }
    F(b - 2, 0, e - 8, b - 2, 7, e - 6, C.white); F(b - 3, 8, e - 8, b - 1, 8, e - 6, C.white); spot('staff', b - 2, e - 7, 1, [[K.mid, 3], [b - 2, 3], [b - 2, e - 7]], 9);
    return Bldg.IN.done(K, 8);
  },
  bowling(K, C, I) {
    const { a, b, e, mid, F, spot } = K, lane = K.L.bid(MAT.wood, '#d8b47a'), pin = C.white, n = Math.floor((b - a - 4) / 7);
    for (let i = 0; i < n; i++) {
      const u = a + 3 + i * 7; F(u, -1, 16, u + 4, -1, e - 2, lane); F(u - 1, -1, 16, u - 1, -1, e - 2, I.dark); F(u + 5, -1, 16, u + 5, -1, e - 2, I.dark);
      for (const [du, dw] of [[2, 0], [1, 1], [3, 1], [0, 2], [2, 2], [4, 2]]) F(u + du, 0, e - 6 + dw, u + du, 1, e - 6 + dw, pin);
      F(u, 6, 18, u + 4, 8, 18, C.screen); F(u + 5, 0, 13, u + 5, 2, 15, I.dark); F(u + 5, 3, 13, u + 5, 3, 13, K.R.pick(C.toys));
      spot('sit', u + 2, 10, 2, [[mid, 3], [mid, 8], [u + 2, 8]]);
    }
    F(a + 1, 0, 4, a + 12, 4, 5, I.dark2); spot('staff', a + 6, 7, 0, [[mid, 3], [mid, 8], [a + 6, 8]]);
    return Bldg.IN.done(K, 8);
  },
  wash(K, C, I) {
    const { a, b, e, mid, F } = K, br = K.L.bid(MAT.fabric, '#3a7fd8'), br2 = K.L.bid(MAT.fabric, '#d8443c');
    for (const w of [8, e - 10]) { for (const u of [mid - 7, mid + 7]) F(u, 0, w, u + (u < mid ? 1 : -1), 12, w + 2, w > 10 ? br2 : br); F(mid - 6, 13, w, mid + 6, 14, w + 2, br); }
    F(mid - 8, 15, 4, mid - 8, 15, e - 2, C.steel); F(mid + 8, 15, 4, mid + 8, 15, e - 2, C.steel);
    Bldg.car({ bx: (u0, o0, y0, u1, o1, y1, id) => F(u0, y0, -o0, u1, y1, -o1, id) }, mid - 4, -(e >> 1) + 9, 0, K.R.pick(C.toys), Object.assign({}, Bldg._c(K)));
    K.spot('staff', a + 3, e - 3, 3, 1); void b;
    return Bldg.IN.done(K, 10);
  },
  service(K, C, I) {
    const { a, b, e, mid, F, spot, v } = K, G = v.gt || [0];
    for (const g of G) { const u = mid + g; F(u - 6, 0, 10, u - 6, 12, 11, C.steel); F(u + 6, 0, 10, u + 6, 12, 11, C.steel); spot('staff', u - 3, 18, 2, [[u, 3], [u - 3, 3], [u - 3, 18]]); }
    if (G.length) { const u = mid + G[0]; F(u - 6, 7, 6, u + 6, 7, 24, C.steel); Bldg.car({ bx: (u0, o0, y0, u1, o1, y1, id) => F(u0, y0, -o0, u1, y1, -o1, id) }, u - 4, -6, 8, K.R.pick(C.toys), Bldg._c(K)); }
    F(a, 4, e - 6, a, 11, e - 1, 0, K.shelf(C.tools, K.aw, 4, 0, 1)); F(b, 4, e - 6, b, 11, e - 1, 0, K.shelf(C.tools, K.aw, 4, 0, 1));
    for (let u = a + 2; u < a + 12; u += 3) F(u, 0, e, u + 1, 3, e - 1, K.R.pick([C.red, C.blue]));
    for (let u = b - 10; u < b - 1; u += 3) for (let y = 0; y < 6; y += 2) F(u, y, e - 1, u + 1, y + 1, e, C.belt);
    return Bldg.IN.done(K, 9);
  },
  dealer(K, C, I) {
    const { a, b, e, mid, F, spot } = K, c = Bldg._c(K), fk = { bx: (u0, o0, y0, u1, o1, y1, id) => F(u0, y0, -o0, u1, y1, -o1, id) };
    for (let u = a + 4, i = 0; u + 9 <= b - 4; u += 16, i++) if (Math.abs(u + 4 - mid) > 6) { F(u - 2, -1, 5, u + 10, -1, 25, C.white); Bldg.car(fk, u, -5, 0, K.R.pick(C.toys), c); spot('browse', u + 12, 14, 3, [[mid, 3], [u + 12, 3]]); }
    for (let u = a + 4; u + 5 <= b - 4; u += 14) { F(u, 0, e - 5, u + 5, 3, e - 4, C.white); F(u + 2, 0, e - 7, u + 2, 1, e - 7, I.w2); spot('staff', u + 2, e - 2, 0, [[mid, 3], [mid, e - 9], [u + 2, e - 9], [u + 2, e - 2]]); spot('sit', u + 2, e - 7, 2, [[mid, 3], [mid, e - 9], [u + 2, e - 9]]); }
    return Bldg.IN.done(K, 8);
  },
  factory(K, C, I) {
    const { a, b, e, mid, F, spot } = K, belt = C.belt, cw = e >> 1;
    F(a + 3, 0, cw, b - 3, 3, cw + 1, C.steel); F(a + 3, 4, cw, b - 3, 4, cw + 1, belt); for (let u = a + 6; u < b - 6; u += 7) F(u, 5, cw, u + 2, 6, cw + 1, K.R.pick(C.parcel));
    for (let u = a + 6; u + 6 < b - 4; u += 16) for (const w of [cw - 10, cw + 6]) { F(u, 0, w, u + 6, 8, w + 4, K.R.pick([C.blue, K.L.bid(MAT.metal, '#5a6068'), C.red])); F(u + 2, 6, w + (w < cw ? 5 : -1), u + 4, 7, w + (w < cw ? 5 : -1), C.screen); spot('staff', u + 3, w < cw ? w + 7 : w - 3, w < cw ? 2 : 0, w < cw ? [[mid, 3], [mid, w + 7], [u + 3, w + 7]] : [[mid, 3], [mid, cw - 2], [u - 2, cw - 2], [u - 2, w - 3], [u + 3, w - 3]]); }
    for (let i = 0; i < 6; i++) { const u = K.R.int(a + 2, b - 6); F(u, 0, e - 3, u + 3, 2, e - 1, I.floor); F(u, 3, e - 3, u + 3, 5, e - 1, K.R.pick(C.parcel)); }
    return Bldg.IN.done(K, 10);
  },
  warehouse(K, C, I) {
    const { a, b, e, mid, F, spot } = K, yel = K.L.bid(MAT.metal, '#e8b830');
    for (let u = a + 4; u + 3 <= b - 4; u += 10) if (Math.abs(u + 1 - mid) > 5) { F(u, 0, 10, u + 3, 14, e - 3, 0, K.shelf(C.parcel, K.aw, 5, K.L.bid(MAT.metal, '#e8862a'), 1)); spot('staff', u + 6, K.R.int(12, e - 4), 3, [[mid, 3], [mid, 6], [u + 6, 6]]); }
    F(mid - 2, 0, 4, mid + 2, 3, 8, yel); F(mid - 1, 4, 6, mid + 1, 7, 8, I.glass); F(mid - 2, 0, 3, mid - 2, 6, 3, I.dark); F(mid + 2, 0, 3, mid + 2, 6, 3, I.dark);
    return Bldg.IN.done(K, 10);
  },
  uni(K, C, I) {
    const { a, b, e, mid, F, spot } = K;
    F(a + 4, 4, e, b - 4, 10, e, C.board); F(mid - 3, 0, e - 5, mid + 3, 4, e - 4, I.floor); spot('staff', mid, e - 2, 2, [[mid, 3], [mid + 6, 3], [mid + 6, e - 2], [mid, e - 2]]);
    for (let w = e - 9, i = 0; w > 6; w -= 3, i++) { const y = Math.min(6, i >> 1); for (let u = a + 2; u <= b - 2; u++) if (Math.abs(u - mid) > 2) { F(u, 0, w - 1, u, y, w + 1, I.floor); } for (let u = a + 3; u <= b - 3; u += 3) if (Math.abs(u - mid) > 3) spot('sit', u, w, 2, [[mid, 3], [mid, w], [u, w]], y + 1); }
    return Bldg.IN.done(K);
  },
  // the ground-floor trades with a recipe of their own
  furniture(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K;
    for (let w = 5; w + 8 <= e - 2; w += 11) for (const [u0, u1] of [[a + 2, mid - 4], [mid + 4, b - 2]]) for (let u = u0; u + 9 <= u1; u += 12) {
      const k = R.int(0, 2), col = R.pick(C.fabric);
      if (k === 0) { F(u, 0, w, u + 9, 2, w + 3, col); F(u, 3, w + 3, u + 9, 5, w + 3, col); F(u, 3, w, u, 3, w + 3, col); F(u + 9, 3, w, u + 9, 3, w + 3, col); }   // a sofa
      else if (k === 1) { F(u, 0, w, u + 7, 2, w + 8, I.floor); F(u, 3, w, u + 7, 3, w + 8, C.white); F(u, 3, w + 7, u + 7, 6, w + 8, I.floor); F(u + 1, 4, w + 5, u + 6, 4, w + 6, col); }   // a bed
      else { K.table(u + 4, w + 4, I.floor); }
      spot('browse', u + 4, w - 1, 2);
    }
    K.spot('staff', a + 3, e - 2, 0); return Bldg.IN.done(K);
  },
  bikes(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K, wh = C.belt;
    for (let w = 6; w + 2 <= e - 4; w += 5) for (const [u0, u1] of [[a + 2, mid - 4], [mid + 4, b - 2]]) for (let u = u0; u + 8 <= u1; u += 10) {
      const col = R.pick(C.sport); F(u, 0, w, u, 3, w, wh); F(u + 1, 4, w, u + 2, 4, w, wh); F(u + 1, 0, w, u + 2, 0, w, wh); F(u + 3, 0, w, u + 3, 3, w, wh);   // the back wheel
      F(u + 6, 0, w, u + 6, 3, w, wh); F(u + 7, 4, w, u + 8, 4, w, wh); F(u + 7, 0, w, u + 8, 0, w, wh); F(u + 9, 0, w, u + 9, 3, w, wh);   // the front wheel
      F(u + 2, 2, w, u + 7, 2, w, col); F(u + 4, 3, w, u + 4, 5, w, col); F(u + 3, 6, w, u + 5, 6, w, wh); F(u + 7, 3, w, u + 7, 6, w, col); F(u + 6, 7, w, u + 8, 7, w, wh);
      spot('browse', u + 5, w + 2, 2);
    }
    F(a, 4, 4, a, 10, e - 2, 0, K.shelf(C.tools, K.aw, 4, 0, 1)); K.spot('staff', b - 4, e - 3, 0);
    return Bldg.IN.done(K);
  },
  music(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K, wood = K.L.bid(MAT.wood, '#8a5a36'), blk = C.belt;
    for (const u of [a, b]) for (let w = 5; w + 2 <= e - 4; w += 4) { const col = R.pick(C.music); F(u, 4, w, u, 6, w + 1, col); F(u, 7, w, u, 11, w, col); F(u, 12, w, u, 12, w, blk); }   // guitars on the walls
    for (let k = 0, u = a + 4; k < 2 && u + 10 <= mid - 4; k++, u += 14) { F(u, 0, e - 9, u + 9, 4, e - 4, blk); F(u, 5, e - 9, u + 9, 5, e - 8, C.white); F(u, 5, e - 5, u + 9, 7, e - 4, blk); F(u + 3, 0, e - 12, u + 6, 1, e - 11, wood); spot('sit', u + 4, e - 11, 2, 1); }   // pianos
    for (let u = mid + 6; u + 4 <= b - 4; u += 7) { K.heap && F(u, 0, 8, u + 4, 3, 11, I.dark); F(u + 1, 4, 9, u + 3, 4, 10, C.steel); for (const d of [0, 4]) F(u + d, 4, 8, u + d, 6, 8, I.gold); }   // drum kits
    spot('browse', mid, 10, 2); spot('staff', b - 4, e - 2, 0);
    return Bldg.IN.done(K);
  },
  dentist(K, C, I) {
    const { a, b, e, mid, F, spot } = K, n = Math.max(1, Math.floor((b - a - 10) / 14));
    for (let u = a + 2; u <= a + 11; u += 3) { F(u, 0, 4, u, 1, 4, K.L.bid(MAT.plain, '#3a9ad8')); spot('sit', u, 4, 0, [[mid, 3], [u, 3]]); }
    for (let i = 0; i < n; i++) { const u = mid + 4 + i * 14 - (n > 1 ? 8 : 0); if (u + 8 > b - 1) break;
      F(u, 0, e - 12, u + 2, 2, e - 4, C.white); F(u, 3, e - 6, u + 2, 6, e - 4, C.white); F(u + 4, 0, e - 9, u + 4, 9, e - 9, C.steel); F(u + 1, 9, e - 9, u + 4, 9, e - 9, C.steel); F(u + 1, 8, e - 9, u + 1, 8, e - 9, I.lit);
      spot('lie', u + 1, e - 8, 2, [[mid, 3], [mid, e - 14], [u + 1, e - 14]], 3); spot('staff', u + 5, e - 6, 3, [[mid, 3], [mid, e - 14], [u + 6, e - 14], [u + 6, e - 6]]); }
    F(a + 1, 0, e - 3, a + 8, 4, e - 2, C.white); F(a + 2, 5, e - 2, a + 3, 6, e - 2, C.screen);
    return Bldg.IN.done(K, 7);
  },
  vet(K, C, I) {
    const { a, b, e, mid, F, spot } = K;
    F(mid - 3, 0, e - 10, mid + 3, 4, e - 7, C.steel); spot('staff', mid, e - 5, 2, [[mid, 3], [mid + 5, 3], [mid + 5, e - 5], [mid, e - 5]]);
    for (const u of [a, b - 2]) for (let w = 5; w + 4 <= e - 3; w += 6) for (let y = 0; y < 8; y += 4) { F(u, y, w, u + 2, y + 3, w + 4, 0, { k: 6, id: C.steel, ax: K.aw }); F(u, y, w, u + 2, y, w + 4, C.steel); }
    for (let u = a + 5; u <= mid - 6; u += 3) { F(u, 0, 4, u, 1, 4, K.L.bid(MAT.plain, '#3e8948')); spot('sit', u, 4, 0, [[mid, 3], [u, 3]]); }
    F(mid + 6, 0, 4, b - 4, 8, 4, 0, K.shelf(C.feed, K.au, 4, 0, 1));
    return Bldg.IN.done(K, 7);
  },
  tailor(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K;
    for (let u = a + 3; u + 6 <= mid - 4; u += 10) { F(u, 0, e - 9, u + 6, 3, e - 6, I.floor); F(u + 1, 4, e - 8, u + 3, 6, e - 7, C.white); F(u + 4, 4, e - 7, u + 5, 4, e - 7, R.pick(C.fabric)); spot('staff', u + 3, e - 4, 2, [[mid, 3], [mid, e - 3], [u + 3, e - 3]]); }
    for (let u = mid + 5; u <= b - 3; u += 5) { F(u, 0, 6, u, 7, 6, I.dark); F(u, 0, e - 6, u, 7, e - 6, I.dark); F(u, 7, 6, u, 7, e - 6, I.dark); F(u, 3, 7, u, 6, e - 7, 0, { k: 3, ids: C.cloth, ax: K.aw, sd: K.v.seed }); }
    K.mannequin(a + 3, 3); K.mannequin(a + 7, 3); F(b - 1, 2, e - 4, b - 1, 9, e - 1, C.mirror || C.white); spot('browse', b - 4, e - 3, 1);
    return Bldg.IN.done(K);
  },
  club(K, C, I) {
    const { a, b, e, mid, F, spot, R, H } = K, cols = ['#ff5ad8', '#5ad8ff', '#ffe14a', '#7aff6a'].map(h => K.L.bid(MAT.glow, h));
    for (let w = 8; w <= e - 10; w++) for (let u = a + 6; u <= b - 6; u++) if (((u >> 2) + (w >> 2)) & 1) F(u, -1, w, u, -1, w, cols[((u >> 2) * 3 + (w >> 2)) % 4]);
    F(mid - 5, 0, e - 6, mid + 5, 4, e - 4, C.belt); F(mid - 4, 5, e - 5, mid - 1, 5, e - 5, C.steel); F(mid + 1, 5, e - 5, mid + 4, 5, e - 5, C.steel); spot('staff', mid, e - 2, 0, [[mid, 3], [b - 3, 3], [b - 3, e - 2], [mid, e - 2]]);
    for (const [u0, u1] of [[a + 1, a + 2], [b - 2, b - 1]]) F(u0, 0, 5, u1, 4, e - 8, I.dark2);
    spot('staff', a + 4, 10, 3, [[mid, 3], [a + 4, 3]]);
    F(mid, H - 2, (e >> 1) - 1, mid, H, (e >> 1) - 1, C.belt); F(mid - 1, H - 5, (e >> 1) - 2, mid + 1, H - 3, e >> 1, C.mirror || C.white);
    for (let k = 0; k < 14; k++) { const u = R.int(a + 7, b - 7), w = R.int(9, e - 11); spot('browse', u, w, R.int(0, 3), [[mid, 3], [mid, w], [u, w]]); }
    for (let u = a + 4; u <= b - 4; u += 8) F(u, H, 4, u, H, 4, cols[u % 4]);
    return { x: K.out, spots: K.spots, door: K.P2(mid, 1) };
  },
  gym(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K, blk = C.belt;
    for (let u = a + 3; u + 3 <= mid - 4; u += 6) { F(u, 0, 5, u + 3, 1, 12, blk); F(u, 2, 12, u + 3, 6, 12, I.dark); F(u + 1, 5, 12, u + 2, 6, 12, C.screen); spot('browse', u + 1, 9, 2, [[mid, 3], [u + 1, 3], [u + 1, 9]], 2); }   // treadmills
    for (let u = mid + 5; u + 6 <= b - 3; u += 10) { F(u, 0, 8, u + 6, 2, 9, I.dark); F(u + 2, 0, 6, u + 2, 7, 6, C.steel); F(u - 2, 7, 6, u + 6, 7, 6, C.steel); F(u - 2, 6, 6, u - 2, 8, 6, blk); F(u + 6, 6, 6, u + 6, 8, 6, blk); spot('lie', u + 3, 8, 3, [[mid, 3], [u + 3, 3], [u + 3, 6]], 3); }   // benches with bars
    F(a + 1, 4, e, b - 1, 12, e, C.mirror || C.white); for (let u = a + 4; u <= b - 4; u += 3) F(u, 0, e - 2, u + 1, 1, e - 1, R.pick([blk, C.red, C.blue]));
    for (let k = 0; k < 4; k++) spot('browse', R.int(a + 4, b - 4), e - 5, 2);
    spot('staff', mid, (e >> 1) + 4, 0);
    return Bldg.IN.done(K, 8);
  },
};
// a random stream of the venue (the kit's own R)
const R0 = K => K.R;
// the colours a voxel car needs, from the venue kit
Bldg._c = K => ({ black: K.C.belt, glass: K.I.glass, glow: K.I.lit });

// ---- load time ----
if (typeof VENUES !== 'undefined') Bldg.reg();
// what people do in the new places (rules go to the end of FOLK_DO: the dice of the older rules stay as they were)
if (typeof FOLK_DO !== 'undefined') {
  const A = (id, e, n, o) => FOLK_DO[id] = Object.assign({ id, e, n, who: 'ako', per: 3, h: [9, 19], d: [.3, .5], pri: 3 }, o);
  A('movie', '🎬', tr('в кино', 'is at the cinema'), { at: ['cinema'], per: 7, h: [16.5, 19.2], d: [.8, 1.1], sit: 1, we: 2, t: 'soc' });
  A('show', '🎭', tr('на спектакле', 'is at a show'), { at: ['theatre', 'culture'], who: 'ao', per: 12, h: [17, 18.8], d: [1, 1.3], sit: 1, we: 2 });
  A('pray', '🛐', tr('в храме', 'is at the place of worship'), { at: ['chapel'], per: 7, h: [8.5, 11], d: [.5, .8], sit: 1, we: 4, old: 3 });
  A('sport', '🏋️', tr('тренируется', 'is working out'), { at: ['gym', 'pool', 'bowling'], who: 'ak', per: 3, h: [7.2, 19.5], d: [.6, 1], t: 'go' });
  A('dinner', '🍽️', tr('ужинает в ресторане', 'is having dinner out'), { at: ['rest', 'noodle', 'kebab', 'burger', 'tea'], who: 'ao', per: 6, h: [18, 19.6], d: [.6, .9], sit: 1, we: 2, t: 'soc' });
  A('dance', '🪩', tr('танцует в клубе', 'is dancing at the club'), { at: ['club'], who: 'a', per: 6, h: [18.6, 19.8], d: [.6, .9], we: 3, t: 'soc' });
  A('museum', '🏺', tr('в музее', 'is at the museum'), { at: ['museum'], per: 14, h: [11, 16], d: [.6, 1], we: 3, kid: 1.5 });
  A('teeth', '🦷', tr('у стоматолога', 'is at the dentist'), { at: ['dentist', 'clinic'], per: 24, d: [.4, .7], sit: 1 });
  A('vet', '🐕', tr('у ветеринара', 'is at the vet'), { at: ['vet'], who: 'ao', per: 20, d: [.3, .5], dog: 1, sit: 1 });
  A('trip', '🧳', tr('уезжает в соседний город', 'is off to the next town'), { at: ['busst', 'rail'], who: 'ao', per: 14, h: [8, 17], d: [.3, .5], sit: 1 });
  const add = (id, ks) => { const r = FOLK_DO[id]; if (r && Array.isArray(r.at)) for (const k of ks) if (!r.at.includes(k)) r.at.push(k); };
  add('food', ['hall']); add('fresh', ['hall']); add('things', ['shoes', 'jewel', 'optic', 'furniture', 'sport', 'bikes', 'music', 'sweets', 'wine', 'dept', 'mall']); add('errand', ['realty', 'court', 'tailor']);
  add('barber', ['salon']); add('doctor', ['clinic']); add('coffee', ['tea']); add('lunch', ['burger', 'kebab', 'noodle', 'rest']); add('pub', ['wine']);
  Object.assign(FOLK_ST, { hall: 4, dept: 3, mall: 4, clinic: 3, hotel: 2, motel: 1, court: 2, culture: 2, uni: 3, cinema: 2, theatre: 3, museum: 2, bowling: 2, pool: 2, busst: 2, rail: 2, fuel: 1, wash: 2, service: 3, dealer: 2, factory: 6, warehouse: 4, rest: 2, gym: 2, club: 2 });
  Object.assign(FOLK_ALWAYS, { hotel: 1, motel: 1, fuel: 1, busst: 1, rail: 1, cinema: 1, rest: 1, burger: 1, kebab: 1, club: 1, chapel: 1, mall: 1, hall: 1 });
  Object.assign(FOLK_WEEK, { court: 1, uni: 1, realty: 1, factory: 1, warehouse: 1, clinic: 1 });
  Object.assign(FOLK_UNI, { clinic: '#f4f1ea', dentist: '#f4f1ea', vet: '#3e8948', hotel: '#2a2a30', rest: '#2a2a30', burger: '#d8443c', fuel: '#d8443c', service: '#3a5fa8', factory: '#3a5fa8', warehouse: '#e8862a', court: '#2a2a30', chapel: '#2a2a30' });
}
// the on-screen label also names the open-air places (a stadium, a cemetery, a kiosk…)
const BLDG_LBL = {
  cemetery: ['🪦', tr('Кладбище', 'Cemetery')], site: ['🏗️', tr('Стройка', 'Building site')], watertower: ['🗼', tr('Водонапорная башня', 'Water tower')], substation: ['⚡', tr('Подстанция', 'Substation')],
  farm: ['🐄', tr('Ферма', 'Farm')], pitch: ['🥅', tr('Футбольное поле', 'Football pitch')], tennis: ['🎾', tr('Теннисный корт', 'Tennis court')], basket: ['🏀', tr('Баскетбольная площадка', 'Basketball court')],
  skate: ['🛹', tr('Скейт-парк', 'Skate park')], stadium: ['🏟️', tr('Стадион', 'Stadium')], fair: ['🎡', tr('Луна-парк', 'Funfair')], kiosk: ['📰', tr('Киоск', 'Kiosk')],
};
if (typeof Settle !== 'undefined') { const f = Settle.label; Settle.label = function (T, x, z) {
  const s = this.at(T, x, z), P = s && s.plan; if (P && P.place && !(P && Venue.at(P, x, z))) for (const q of P.place) if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) { const l = BLDG_LBL[q.k]; if (l) return l[0] + ' ' + l[1]; }
  return f.call(this, T, x, z);
}; }
