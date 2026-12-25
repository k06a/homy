// ---------- the top 100 building types of a town (exteriors, menus & sports; civic interiors in 79_bldg_civic.js) ----------
// Pure function of the seed: ground-floor venues (BLDG_VEN, BLDG_MENU) and standalone buildings & grounds (BLDG, Bldg.placeG, Bldg.MK).
SM.DIRT = 13;

const SPR = { area: .15, goal: [15, 10], pitch: [125, 80], basket: [140, 75], rim: 15, board: [9, 5, 14], tennis: [119, 55], tnet: 4, vnet: 11, vcourt: [80, 40], lane: 6, row: 5, seat: 3, lit: 90 };
const BLDG_RL = { pool: { w: [62, 70], d: [150, 158] }, bowling: { w: [46, 54], d: [134, 142] }, sand: { w: [96, 104], d: [56, 62] } };
// palettes of the new trades (merged into VEN_PAL)
const BLDG_PAL = {
  shoes: ['#2a2a30', '#8a5a36', '#f4f1ea', '#b8372c', '#3a5fa8', '#c9a26e'], jewel: ['#d8b040', '#e8eef2', '#c8d0d8', '#d8443c', '#3a7fa8', '#3e8948'],
  specs: ['#2a2a30', '#8a5a36', '#c8d0d8', '#3a5fa8', '#b8372c'], sport: ['#e8443c', '#3a9ad8', '#f2d24a', '#5ac85a', '#f4f1ea', '#2a2a30', '#f08a2a'],
  music: ['#5a3a22', '#8a5a36', '#2a2a30', '#d8b040', '#b8372c', '#f4f1ea'], fabric: ['#b8372c', '#3a5fa8', '#3e8948', '#e8a030', '#68386c', '#f4f1ea', '#c9a26e'],
};
// the new ground-floor venues. Fields as in VENUES; bg — belongs to this file; inn — an interior recipe of Bldg.IN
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
const FARM_GATE_GW = 145;   // worlds where the barn of a farm stands inside its fence, behind the gate
const BLDG_K = [1, .6, .75];   // all the counts of BLDG.n by village / town / city: the homes of a town keep most of its streets
const BLDG_FAITH = { euro: 'church', nordic: 'church', brick: 'church', rustic: 'church', medit: 'church', tropic: 'church', modern: 'church', adobe: 'mosque', asian: 'temple' };

const Bldg = {
  real() { return true; },
  // load time: the new venues and palettes join the tables of 47_venue.js
  reg() {
    for (const k in BLDG_VEN) { BLDG_VEN[k].bg = 1; VENUES[k] = BLDG_VEN[k]; VEN_KEYS.push(k); }
    Object.assign(VEN_PAL, BLDG_PAL);
  },
  // the menu of a quarter in a planned town (P.menu, read by Urban.pick)
  menu() { const o = {}; for (const r in URB_MENU) o[r] = Object.assign({}, URB_MENU[r], BLDG_MENU[r]); return o; },

  // ---- placing: Settle.plan calls this after the public institutions, before the parks and the houses (a generator: a step of the plan
  // ends after every building placed and after every kind tried, 34_settle.js Settle.step) ----
  // o: { A, place, mark, resat, c, Re, Rb, plaza } of Settle.plan
  *placeG(P, s, o) {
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
    for (const k in BLDG) {
      const B = BLDG[k];
      let n = (B.n[kind] || 0) * BLDG_K[kind]; if (k === 'rail') n = 0; n = (n | 0) + (R() < n % 1 ? 1 : 0);
      const zs = Z && B.z ? Z.filter(q => B.z.includes(q.role)) : null, RL = BLDG_RL[k];
      // a ground of real size is too big for a blind throw at a block between streets: after the throws, every point of a 6-cell
      // grid in its ring of the town is tried, in an order of the town's own dice (the first free superblock wins, deterministically)
      const scan = RL ? () => { const q = []; for (let z = 8; z < S - 8; z += 6) for (let x = 8; x < S - 8; x += 6) if (!m[z * S + x]) q.push([R(), x, z]); return q.sort((a, b) => a[0] - b[0]); } : null;
      let grid = null;
      for (let i = 0; i < (RL ? 240 + 1e5 : 240) && n > 0; i++) {
        let px, pz; if ((i & 3) === 3) yield 'buildings';
        // in a quarter of the right role, but away from its heart (its homes and shops gather there)
        if (i >= 240) { if (!grid) { grid = scan(); yield 'buildings'; } const g = grid[i - 240]; if (!g) break; px = g[1]; pz = g[2]; }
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
        o.resat(1); yield 'buildings';
      }
    }
    yield 'buildings'; this.kiosks(H, o);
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
  // a fence of posts and rails around the lot (inset k), a gate in the front (gw cells to each side of gu, of the middle when not told)
  fence(F, k, h, id, gw, gu = F.mid) {
    const L = F.len, D = F.dep, rail = (u0, o0, u1, o1) => { F.bx(u0, o0, h, u1, o1, h, id); F.bx(u0, o0, h >> 1, u1, o1, h >> 1, id); };
    for (let u = k; u <= L - 1 - k; u += 4) { if (Math.abs(u - gu) > gw) F.bx(u, -k, 0, u, -k, h, id); F.bx(u, -(D - 1 - k), 0, u, -(D - 1 - k), h, id); }
    for (let o = k; o <= D - 1 - k; o += 4) { F.bx(k, -o, 0, k, -o, h, id); F.bx(L - 1 - k, -o, 0, L - 1 - k, -o, h, id); }
    rail(k, -k, gu - gw - 1, -k); rail(gu + gw + 1, -k, L - 1 - k, -k); rail(k, -(D - 1 - k), L - 1 - k, -(D - 1 - k)); rail(k, -k, k, -(D - 1 - k)); rail(L - 1 - k, -k, L - 1 - k, -(D - 1 - k));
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
      F.bx(F.mid, 0, 44 + 16, F.mid, 0, 44 + 23, C.gold);   // spire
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
      F.bx(u, -o, 0, u + 2, -o, hh, id); if (R() < .35) { F.bx(u, -o, hh + 1, u + 2, -o, hh + 1, C.wood || id); } // park pedestal / bench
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
    const fl = ((H.L || 0).T || 0).gw >= DOOR_FREE_GW;   // the apron before the bay: a floor with a drain across it (it was a sheet of water set into the ground: no place to stand before the door)
    F.paint(0, 0, F.len - 1, -9, SM.LOT); F.bx(F.mid - 7, -1, -1, F.mid + 7, -8, -1, fl ? C.hard : C.water); if (fl) F.bx(F.mid - 7, -5, -1, F.mid + 7, -5, -1, C.dark);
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
    F.paint(0, 1, F.len - 1, 10, SM.LOT); F.bx(0, 1, 0, F.len - 1, 4, 1, C.hard);   // the loading dock: one step high, a person steps up onto it
    const free = ((H.L || 0).T || 0).gw >= DOOR_FREE_GW, off = u => !free || u + 4 < F.mid - 3 || u > F.mid + 3;   // (the way out of the door stays free: a stack or the lorry before it goes elsewhere)
    for (let i = 0; i < 4; i++) { const u = R.int(2, F.len - 8); if (!off(u)) continue; F.bx(u, 6, 0, u + 4, 8, 1, C.wood); F.bx(u, 6, 2, u + 4, 8, 4, H.L.bid(MAT.plain, '#b8905a')); }
    let lu = gt.length > 1 ? F.mid + gt[1] - 4 : 2; const col = R.pick([C.white, C.blue, C.red]);   // the lorry backed up to a door
    if (!(lu + 8 < F.mid - 3 || lu > F.mid + 3) && free) { const g = gt.find(g => F.mid + g + 4 < F.mid - 3 || F.mid + g - 4 > F.mid + 3); lu = g != null ? F.mid + g - 4 : -99; }
    if (lu > -99) { F.bx(lu, 5, 0, lu, 26, 1, C.black); F.bx(lu + 8, 5, 0, lu + 8, 26, 1, C.black); F.bx(lu, 5, 2, lu + 8, 20, 11, col, 1); F.bx(lu, 21, 2, lu + 8, 27, 9, C.red, 1); F.bx(lu + 1, 27, 6, lu + 7, 27, 8, C.glass); }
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
    else {
      for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) F.bx(u + a, o + b, 0, u + a, o + b, h, C.steel, 1);
      for (let y = 8; y < h; y += 12) {
        F.bx(u - 5, o - 5, y, u + 5, o - 5, y, C.steel); F.bx(u - 5, o + 5, y, u + 5, o + 5, y, C.steel);
        F.bx(u - 5, o - 5, y, u - 5, o + 5, y, C.steel); F.bx(u + 5, o - 5, y, u + 5, o + 5, y, C.steel);
      }
      Bldg.disc(F, u, o, 8, h + 1, h + 12, R.pick([C.white, C.teal, C.steel]), 1);
    }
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
  // (FARM_GATE_GW: the barn stands inside the fence, its door looks out of the gate; before, the side of the fence went through the barn)
  farm(H, F, C, R) {
    const NEW = (H.P.L && H.P.L.T || 0).gw >= FARM_GATE_GW, b0 = NEW ? 5 : 0, fo = NEW ? -7 : -4;
    const red = H.L.bid(MAT.wood, R.pick(['#a8382c', '#8a2f2a', '#7a5234'])), bw = b0 + Math.min(40, F.len - 26 - b0), bm = b0 + ((bw - b0 + 1) >> 1);
    const v = F.on(b0, fo, bw, -Math.min(F.dep - 1, 30 - fo), 0, 16, { wl: red, w2: C.white, fh: 16, door: F.dir, dw: 5, dh: 13, gl: 0, acc: 4, rt: 'gable', rid: H.roofId() || C.dark, k: 1.1, o: 1, slab: 0, gx: F.hz ? 0 : 1 });
    H.build([v]);
    if (NEW) { for (const u of [bm - 4, bm + 4]) F.bx(u, fo + 1, 0, u, fo + 1, 13, C.white); F.bx(bm - 4, fo + 1, 14, bm + 4, fo + 1, 14, C.white); }   // the white frame of the door
    else F.bx((bw >> 1) - 6, 1, 0, (bw >> 1) + 6, 1, 12, C.white);
    const su = bw + 9, so = -12; Bldg.disc(F, su, so, 5, 0, 36, C.steel, 1); for (let i = 0; i < 4; i++) Bldg.disc(F, su, so, 5 - i, 37 + i, 37 + i, C.steel, 1);
    Bldg.fence(F, 1, 4, C.wood, 3, NEW ? bm : F.mid);
    for (let i = 0; i < 3; i++) { const u = R.int(bw + 4, F.len - 8), o = -R.int(24, F.dep - 6); F.bx(u, o, 0, u + 3, o - 2, 2, H.I.hay); }
    F.label('farm');
  },
  // open air: a football pitch with goals
  pitch(H, F, C, R) {
    F.paint(1, -1, F.len - 2, -(F.dep - 2), SM.PARK); const u0 = 4, u1 = F.len - 5, o0 = -4, o1 = -(F.dep - 5), mo = (o0 + o1) >> 1;
    this.lines(F, C, u0, o0, u1, o1); F.bx(F.mid, o0, -1, F.mid, o1, -1, C.line);
    const gw = (SPR.goal[0] + 1) >> 1, gh = SPR.goal[1], ar = Math.round(SPR.area * (u1 - u0));   // the posts ±gw (clear between them), the bar at gh; the line of the area (futsal: 6 m of a 40 m field)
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
    const [cl, cw] = ten ? SPR.tennis : SPR.basket, fits = cl + (ten ? 12 : 8) <= u1 - u0 && cw + (ten ? 12 : 4) <= o0 - o1;
    // a hoop: the post, the board 1.8 × 1 m from 2.8 m up, the rim on top at 3 m (FIBA: 1.8 × 1.05, 2.9 and 3.05)
    const hoop = (u, s) => { const [bw, bh, by] = SPR.board; F.bx(u, mo, 0, u, mo, by + bh - 1, C.steel); F.bx(u + 2 * s, mo - (bw >> 1), by, u + 2 * s, mo + (bw >> 1), by + bh - 1, C.white); F.bx(u + 2 * s, mo, by, u + 2 * s, mo, by + bh - 1, C.steel); F.bx(u + 3 * s, mo, SPR.rim - 1, u + 5 * s, mo, SPR.rim - 1, C.red); };
    if (fits) {   // the lines of the real court in the middle of the lot: an ITF court in its run-off, a FIBA court with its two metres
      const a0 = F.mid - (cl >> 1), a1 = a0 + cl - 1, b0 = mo + (cw >> 1), b1 = b0 - cw + 1;
      F.bx(a0, b0, -1, a1, b1, -1, ten ? C.green : C.orange); this.lines(F, C, a0, b0, a1, b1); F.cr = [a0, b0, a1, b1];
      if (ten) { F.bx(F.mid, b0 + 3, 0, F.mid, b1 - 3, SPR.tnet, C.white); F.bx(a0 + 27, b0 - 7, -1, a1 - 27, b0 - 7, -1, C.line); F.bx(a0 + 27, b1 + 7, -1, a1 - 27, b1 + 7, -1, C.line); F.bx(a0 + 27, b0 - 7, -1, a0 + 27, b1 + 7, -1, C.line); F.bx(a1 - 27, b0 - 7, -1, a1 - 27, b1 + 7, -1, C.line); }
      else { F.bx(F.mid, b0, -1, F.mid, b1, -1, C.line); hoop(a0 - 2, 1); hoop(a1 + 2, -1); }
    } else if (ten) { F.bx(F.mid, o0 - 1, 0, F.mid, o1 + 1, SPR.tnet, C.white); F.bx(u0 + 8, o0 - 2, -1, u0 + 8, o1 + 2, -1, C.line); F.bx(u1 - 8, o0 - 2, -1, u1 - 8, o1 + 2, -1, C.line); }
    else { F.bx(F.mid, o0 - 2, -1, F.mid, o1 + 2, -1, C.line); hoop(u0 - 1, 1); hoop(u1 + 1, -1); }
    Bldg.fence(F, 0, 18, C.dark, 2);   // a court fence of 3.6 m (real 3-4 m)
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
    // a running track of six cells goes round the pitch (79_sport.js): the pitch is that much smaller
    const ln = 2, T = typeof Sport !== 'undefined' && Sport.on(H.L) ? 3 * ln : 0, v0 = u0 + T, v1 = u1 - T, w0 = o0 - T, w1 = o1 + T;
    F.paint(u0, o0, u1, o1, SM.PARK); this.lines(F, C, v0 + 2, w0 - 2, v1 - 2, w1 + 2); F.bx(F.mid, w0 - 2, -1, F.mid, w1 + 2, -1, C.line);
    const gw = (SPR.goal[0] + 1) >> 1, gh = SPR.goal[1], ar = Math.round(SPR.area * (v1 - v0));   // the goals: futsal ones, the area in proportion to the field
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
    // with a roller coaster the wheel stays inside its track: the rim and the gondolas clear the cars going round the corner
    const ride = typeof Coaster !== 'undefined', wo = -(F.dep - 14), wu = F.len - 34, Rw = Math.min(30, (H.LIM - 20) >> 1, ride ? Coaster.room(F.len) - wu : 99), cy = Rw + 6, seg = 40;
    for (let i = 0; i < seg; i++) { const a = i / seg * TAU, u = Math.round(wu + Math.cos(a) * Rw), y = Math.round(cy + Math.sin(a) * Rw); F.bx(u, wo, y, u, wo, y, C.white, 1); F.bx(u, wo - 2, y, u, wo - 2, y, C.white); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; for (let k = 2; k < Rw; k += 2) { const u = Math.round(wu + Math.cos(a) * k), y = Math.round(cy + Math.sin(a) * k); F.bx(u, wo - 1, y, u, wo - 1, y, C.steel); }
      const u = Math.round(wu + Math.cos(a) * Rw), y = Math.round(cy + Math.sin(a) * Rw); F.bx(u - 2, wo + 1, y - 5, u + 2, wo - 3, y - 1, C.cols[i % 5], 1); }
    for (const s of [-1, 1]) for (let k = 0; k <= cy; k += 2) { const u = Math.round(wu + s * (cy - k) * .5); F.bx(u, wo + 2, k, u, wo + 2, k + 1, C.steel, 1); F.bx(u, wo - 4, k, u, wo - 4, k + 1, C.steel, 1); }
    // the carousel
    const cu = 26, co = -(F.dep >> 1) + 4; Bldg.disc(F, cu, co, 12, 0, 0, C.wood); Bldg.disc(F, cu, co, 1, 1, 12, C.gold, 1);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, u = Math.round(cu + Math.cos(a) * 9), o = Math.round(co + Math.sin(a) * 9); F.bx(u, o, 1, u, o, 12, C.gold); F.bx(u, o, 4, u, o, 6, C.cols[i % 4]); }
    for (let i = 0; i < 6; i++) Bldg.disc(F, cu, co, 13 - 2 * i, 13 + i, 13 + i, i & 1 ? C.white : C.red, 1);
    for (let i = 0; i < 3; i++) { const u = 14 + i * 16, o = -12; for (const [du, dw] of [[0, 0], [8, 0], [0, -5], [8, -5]]) F.bx(u + du, o + dw, 0, u + du, o + dw, 8, C.white); F.bx(u - 1, o + 1, 9, u + 9, o - 6, 9, C.fab[i]); F.bx(u, o, 0, u + 8, o - 1, 3, C.wood); }
    // a roller coaster round the inside of the fence, on dice of its own (79_coaster.js)
    if (ride) { const tr = Coaster.track(F.len, F.dep, H.LIM - 6), k = (H.P.coast || (H.P.coast = [])).length; Coaster.draw(H, F, C, RNG((H.s.seed ^ Math.imul(F.r.x0, 73856093) ^ Math.imul(F.r.z0, 19349663)) >>> 0), tr); H.P.coast.push(Coaster.rec(F, H, tr, k)); }
    F.label('fair');
  },
};

// ---- interiors of the new venues: K — the kit of Venue.inner (civic & retail recipes in 79_bldg_civic.js) ----
Bldg.inner = function (id, K) {
  const f = Bldg.IN[id];
  if (f) return f(K, K.C, K.I);
  K.spot('staff', K.mid, Math.min(K.e - 2, 8), 0);
  return Bldg.IN.done(K);
};
Bldg.IN = {
  rows(K, w0, w1, col, gap) {
    const { a, b, mid, F, spot } = K, g = gap || 2;
    for (let w = w0 + 1; w <= w1; w += SPR.row) for (let u = a + 2; u <= b - 3; u += SPR.seat) {
      if (Math.abs(u - mid) <= g + 1 || Math.abs(u + 1 - mid) <= g + 1) continue;
      F(u, 0, w - 1, u + 1, 1, w, col); F(u, 2, w + 1, u + 1, 4, w + 1, col);
      spot('sit', u, w, 2, [[mid, 3], [mid, w - 2], [u, w - 2]]);
    }
  },
  part(K, w, gaps, id) {
    const { a, b, F, H } = K; let s = a;
    for (const g of [...gaps, 1e9]) { const t = Math.min(b, g - 3); if (t >= s) F(s, 0, w, t, H, w, id); if (g < 1e9) F(g - 2, 11, w, g + 2, H, w, id); s = g + 3; }
  },
  done(K, n) { K.lamps(n || 8); return { x: K.out, spots: K.spots, door: K.P2(K.mid, 1) }; },
  ring(K, u, w, r, rim, water) { const { F } = K; for (let d = -r; d <= r; d++) { const h = Math.floor(Math.sqrt(r * r - d * d)); F(u - h, 0, w + d, u + h, 1, w + d, rim); if (h > 1) F(u - h + 1, 1, w + d, u + h - 1, 1, w + d, water); } F(u, 2, w, u, 5, w, rim); F(u, 6, w, u, 7, w, water); },
};
const R0 = K => K.R;
Bldg._c = K => ({ black: K.C.belt, glass: K.I.glass, glow: K.I.lit });

if (typeof VENUES !== 'undefined') Bldg.reg();
