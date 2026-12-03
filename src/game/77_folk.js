// ---------- townsfolk: the people of cities, towns and villages (kit K2) ----------
// Nobody here is stored or stepped. A life is a stack of small generators, each a pure function of the world seed and the clock:
//   1. census (Folk.pop)   — the households behind the doors of a settlement: who lives there, names, ages, the dog; a job at a venue
//                            that stands in the world (or a trade without one), a school for the kids, friends, hobbies;
//   2. aspects (FOLK_DO, Folk.work, Folk.meet, the family outing) — independent rule sets of the sides of life: work or school, food,
//                            shopping, pets, hobbies, friends, the rhythm of the week. Each one only makes wishes ("bread, before noon,
//                            at my bakery") from its own random stream of (person or household or pair, rule, day);
//   3. the arbiter (Folk.day) — lays the wishes of one person into one day: fixed things first, then by priority, each into the first
//                            gap where it fits together with the walk there. A meeting comes from the pair and a family walk from
//                            the household, so both sides arrive at the same place on their own;
//   4. the way (Folk.route) — A* over the plan mask on a 2-cell grid: sidewalks, squares and paths are cheap, a road is expensive
//                            except at a zebra crossing, benches, lamps, fences and trees are walls. Computed only for people near the player;
//   5. the moment (Folk.state) — where the person is at hour h: a point of the way, or a spot inside the venue;
//   6. things and companions (Folk.place) — the shopping bag in the hand, the dog on the leash, the bicycle: read off the same plan.
// So the same people are in the same places after a reload and on every device, and those far from the player cost nothing.
// Only the ones near the player get a body (the same models as the neighbours of the home street).
const FOLK_R = 230;       // bodies appear within this many cells of the player
const FOLK_CAR_R = [300, 335];   // the cars of the residents: made within this many cells, kept until beyond the second (and their drivers with them: Folk.far)
const FOLK_SP = 6.4 * HOUR_S;   // walking speed, cells per game hour (6.4 cells a second by day)
// Every storey people can live on holds flats, and every flat a household (Anton, 2026-12-02: someone lives in every house and is somewhere by their own plan of life). Until build 443 a building was one household whatever its height, the storeys of a tower
// over its podium and the flats over a shop had nobody, and a city had some 60 households and 15 to 20 cars (tools/folk.audit.mjs).
// Residents are never stored, so this holds in every world at once (the generator versions of GENV are for what is built).
const FLAT_A = 1500;           // floor cells (60 m²) a flat takes: a storey holds as many flats as fit, at least one
const FLAT_DESK = 260;         // floor cells (10 m²) of an office or a workshop for each one who works there
const FOLK_CAP = [600, 1800, 4000];   // people a village, a town, a city may have at the most (a guard for the cost, not a quota)
const FOLK_DAYS = [tr('понедельник', 'Monday'), tr('вторник', 'Tuesday'), tr('среда', 'Wednesday'), tr('четверг', 'Thursday'), tr('пятница', 'Friday'), tr('суббота', 'Saturday'), tr('воскресенье', 'Sunday')];
// names (a settlement has up to 260 people, so the pools are wider than the ones of the home street); grandparents are called Grandpa / Grandma + a name
const FOLK_NM = {
  m: [tr('Миша', 'Mike'), tr('Петя', 'Pete'), tr('Ваня', 'John'), tr('Саша', 'Alex'), tr('Дима', 'Dan'), tr('Костя', 'Ken'), tr('Гоша', 'George'), tr('Лёва', 'Leo'), tr('Андрей', 'Andrew'), tr('Серёжа', 'Sam'), tr('Паша', 'Paul'), tr('Юра', 'Yuri'), tr('Олег', 'Oliver'), tr('Игорь', 'Greg'), tr('Витя', 'Victor'), tr('Женя', 'Gene'), tr('Рома', 'Roman'), tr('Антон', 'Anton'), tr('Никита', 'Nick'), tr('Глеб', 'Glen'), tr('Тимур', 'Tim'), tr('Артём', 'Arthur'), tr('Боря', 'Boris'), tr('Кирилл', 'Cyril')],
  f: [tr('Аня', 'Anna'), tr('Маша', 'Mary'), tr('Катя', 'Kate'), tr('Оля', 'Olivia'), tr('Лена', 'Helen'), tr('Соня', 'Sophie'), tr('Нина', 'Nina'), tr('Вера', 'Vera'), tr('Таня', 'Tanya'), tr('Ира', 'Irene'), tr('Света', 'Lana'), tr('Наташа', 'Natalie'), tr('Юля', 'Julia'), tr('Даша', 'Daria'), tr('Настя', 'Stacy'), tr('Ксюша', 'Xenia'), tr('Полина', 'Pauline'), tr('Алёна', 'Alina'), tr('Рита', 'Rita'), tr('Варя', 'Barbara'), tr('Женя', 'Jane'), tr('Люба', 'Luba'), tr('Зоя', 'Zoe'), tr('Майя', 'Maya')],
  km: [tr('Тёма', 'Tommy'), tr('Федя', 'Freddy'), tr('Гриша', 'Gus'), tr('Ваня', 'Johnny'), tr('Сева', 'Seb'), tr('Марк', 'Mark'), tr('Лёша', 'Alex'), tr('Тима', 'Timmy'), tr('Стёпа', 'Steve'), tr('Даня', 'Danny'), tr('Матвей', 'Matt'), tr('Яша', 'Jake')],
  kf: [tr('Лиза', 'Lizzy'), tr('Ася', 'Amy'), tr('Мила', 'Milly'), tr('Варя', 'Betty'), tr('Уля', 'Julie'), tr('Тася', 'Tessa'), tr('Соня', 'Sophie'), tr('Ника', 'Nikki'), tr('Ева', 'Eve'), tr('Алиса', 'Alice'), tr('Маруся', 'Molly'), tr('Кира', 'Kira')],
  om: [tr('Ваня', 'Joe'), tr('Коля', 'Nick'), tr('Петя', 'Pete'), tr('Боря', 'Bob'), tr('Гена', 'Gene'), tr('Лёня', 'Leo'), tr('Фёдор', 'Ted'), tr('Миша', 'Mike'), tr('Семён', 'Sam'), tr('Толя', 'Tony')], of: [tr('Галя', 'Rose'), tr('Зина', 'May'), tr('Тоня', 'Ann'), tr('Люба', 'Liz'), tr('Валя', 'Val'), tr('Нюра', 'Nora'), tr('Клава', 'Clara'), tr('Шура', 'Sue'), tr('Рая', 'Ruth'), tr('Тамара', 'Tamara')],
  sur: [tr('Ивановы', 'Smith'), tr('Петровы', 'Brown'), tr('Смирновы', 'Miller'), tr('Кузнецовы', 'Wilson'), tr('Соколовы', 'Taylor'), tr('Поповы', 'Clark'), tr('Лебедевы', 'Walker'), tr('Козловы', 'Young'), tr('Новиковы', 'Hill'), tr('Морозовы', 'Greene'), tr('Волковы', 'Barker'), tr('Зайцевы', 'Cooper'), tr('Павловы', 'Reed'), tr('Беловы', 'Bell'), tr('Орловы', 'Gray'), tr('Громовы', 'Stanton'), tr('Фёдоровы', 'Ford'), tr('Егоровы', 'Adams'), tr('Никитины', 'Nelson'), tr('Макаровы', 'Mason'), tr('Захаровы', 'Shaw'), tr('Борисовы', 'Burns'), tr('Яковлевы', 'Lane'), tr('Романовы', 'Ross'), tr('Воробьёвы', 'Sparks'), tr('Жуковы', 'Beetle'), tr('Медведевы', 'Barnes'), tr('Тихоновы', 'Quill'), tr('Крыловы', 'Wing'), tr('Назаровы', 'Nash'), tr('Виноградовы', 'Vine'), tr('Комаровы', 'Marsh')] };
// households: [how common, who lives there (a — adult, k — kid, o — grandparent)]
const FOLK_HH = [[2, 'a'], [3, 'aa'], [3, 'aak'], [3, 'aakk'], [.7, 'aakkk'], [1, 'ak'], [2, 'oo'], [1.5, 'o'], [1, 'aako']];
const FOLK_KID = { toys: 1, ice: 1, bakery: 1, pets: 1, books: 1, pizza: 1, library: 1 };
// jobs at venues: the title (a venue row may bring its own: VENUES[kind].j), how many work there at a time, the colour of the uniform
const FOLK_JOB = {
  market: tr('Кассир', 'Cashier'), bakery: tr('Пекарь', 'Baker'), butcher: tr('Мясник', 'Butcher'), fish: tr('Продавец рыбы', 'Fishmonger'), pharmacy: tr('Аптекарь', 'Pharmacist'), cafe: tr('Бариста', 'Barista'),
  pizza: tr('Пиццайоло', 'Pizza chef'), tavern: tr('Трактирщик', 'Innkeeper'), barber: tr('Парикмахер', 'Barber'), bank: tr('Кассир банка', 'Bank teller'), post: tr('Оператор почты', 'Postal clerk'), flowers: tr('Флорист', 'Florist'),
  school: tr('Учитель', 'Teacher'), kinder: tr('Воспитатель', 'Nursery teacher'), hospital: tr('Врач', 'Doctor'), police: tr('Полицейский', 'Police officer'), fire: tr('Пожарный', 'Firefighter'), townhall: tr('Служащий ратуши', 'Town clerk'), library: tr('Библиотекарь', 'Librarian'),
};
// The posts of a venue, the first post first: [the title, how many work there at a time (one number, or one per kind of settlement:
// village, town, city), what the post is: 'g' — leads a group out (a class, a nursery group), 'r' — walks a round of the streets in the
// middle of the shift (a patrol)]. The first post is the one a venue cannot be open without (the desk a visitor comes to); when
// somebody of a shift has a day off, the last post of the shift stands in there (Folk.post). A kind without a row here has the one
// job of its venue row (VENUES[kind].j, FOLK_JOB), FOLK_ST times. The spots of the interior follow the same order (47_venue.js: the
// first staff spot of a hospital is its reception, the next ones are the doctors' rooms; of a school: one per classroom)
const FOLK_POST = {
  hospital: [[tr('Регистратор', 'Receptionist'), 1], [tr('Врач', 'Doctor'), 2], [tr('Фельдшер скорой', 'Paramedic'), 1], [tr('Водитель скорой', 'Ambulance driver'), 1], [tr('{g:Медбрат|Медсестра}', 'Nurse'), 1]],
  police: [[tr('Дежурный', 'Duty officer'), 1], [tr('Патрульный', 'Patrol officer'), 2, 'r'], [tr('Следователь', 'Detective'), 1]],
  fire: [[tr('Диспетчер', 'Dispatcher'), 1], [tr('Пожарный', 'Firefighter'), 3]],
  school: [[tr('Учитель', 'Teacher'), [1, 3, 4], 'g'], [tr('Директор школы', 'Head teacher'), 1], [tr('Повар столовой', 'School cook'), [0, 1, 1]]],
  kinder: [[tr('Воспитатель', 'Nursery teacher'), 2, 'g'], [tr('Няня', 'Nursery assistant'), 1]],
  market: [[tr('Кассир', 'Cashier'), 2], [tr('Работник зала', 'Shop assistant'), 1]],
};
const FOLK_ESC = 10;        // a child younger than this is taken to the nursery or the school and fetched by one of the household who is free at that hour (Folk.escorts)
const FOLK_PAIR = [.22, .45];   // the share of working days, of days off, on which two of a household go for the groceries together (Folk.pair)
const FOLK_PICNIC = .35;    // the share of the family outings that are a picnic: a blanket on the grass, everybody round it
const FOLK_OUT = { school: .2, kinder: .45, home: .2 };   // how often a group goes out with its teacher: the share of weekdays (home: the class of a village teacher)
const FOLK_ST = { market: 3, hospital: 3, bank: 2, school: 2, police: 2, fire: 3, office: 4, works: 3 };
const FOLK_UNI = { bakery: '#f4f1ea', butcher: '#f4f1ea', fish: '#f4f1ea', pharmacy: '#f4f1ea', hospital: '#f4f1ea', market: '#d8443c', cafe: '#2a2a30', pizza: '#f4f1ea', police: '#2f3f6a', fire: '#b8372c', post: '#3a5fa8', works: '#3a5fa8', bar: '#2a2a30' };
const FOLK_ALWAYS = { market: 1, hospital: 1, police: 1, fire: 1, tavern: 1, cafe: 1, bar: 1 };          // open seven days a week
const FOLK_WEEK = { school: 1, kinder: 1, bank: 1, post: 1, townhall: 1, library: 1, office: 1, works: 1 };          // closed on Saturday and Sunday
// trades that need no venue
const FOLK_TRADE = {
  farm: ['🌾', tr('Фермер', 'Farmer')], home: ['💻', tr('Работает из дома', 'Works from home')], park: ['🌳', tr('Садовник парка', 'Park gardener')], sweep: ['🧹', tr('Дворник', 'Street sweeper')],
  mail: ['📮', tr('Почтальон', 'Postman')], teach: ['📚', tr('Сельский учитель', 'Village teacher')], mind: ['🧸', tr('Сидит с детьми соседей', 'Childminder')], none: ['🏡', tr('Ведёт хозяйство', 'Homemaker')], pupil: ['🎒', tr('Школьник', 'Pupil')], kinder: ['🧸', tr('Ходит в детский сад', 'Goes to nursery')], old: ['🧓', tr('На пенсии', 'Retired')],
};
// The things people do besides work, one row per thing: e, n — how it reads; who — a: adults, k: kids, o: grandparents; per — once in so many days
// (0: every day); h — the hours when it may start; d — how long (game hours); at — where: venue kinds, or 'seat', 'park', 'yard', 'centre', 'walk' (there and back);
// pri — who wins a busy day; hh — an errand of the household: one of its members goes; bag — brings a bag home; sit — takes a seat there; dog — with the dog;
// run — how much faster than a walk; we — how much likelier at a weekend; t — the trait that makes it likelier (soc — sociable, go — restless);
// old, kid — how much likelier for grandparents and kids; hob — a hobby: only for those who have it (everybody has two)
const FOLK_DO = {};
(() => {
  const A = (id, e, n, o) => FOLK_DO[id] = Object.assign({ id, e, n, who: 'ako', per: 3, h: [9, 19], d: [.3, .5], pri: 3 }, o);
  A('dog1', '🐕', tr('выгуливает собаку', 'is walking the dog'), { at: 'walk', who: 'ak', per: 0, h: [7.1, 8.2], d: [.08, .15], hh: 1, dog: 1, pri: 8 });
  A('dog2', '🐕', tr('выгуливает собаку', 'is walking the dog'), { at: 'walk', who: 'ak', per: 0, h: [17.4, 19.6], d: [.1, .25], hh: 1, dog: 1, pri: 8 });
  A('bread', '🥖', tr('покупает хлеб', 'is buying bread'), { at: ['bakery'], who: 'ao', per: 1.5, h: [7.2, 12], d: [.12, .2], hh: 1, bag: 1, pri: 6 });
  A('food', '🛒', tr('покупает продукты', 'is buying groceries'), { at: ['market', 'grocery', 'general'], who: 'ao', per: 2, d: [.35, .6], hh: 1, bag: 1, pri: 7 });
  A('fresh', '🥩', tr('покупает свежее к ужину', 'is buying something fresh for dinner'), { at: ['butcher', 'fish', 'green'], who: 'ao', per: 3, d: [.15, .25], hh: 1, bag: 1, pri: 5 });
  A('meds', '💊', tr('покупает лекарства', 'is buying medicine'), { at: ['pharmacy'], who: 'ao', per: 8, d: [.12, .2], bag: 1, old: 3 });
  A('things', '🛍️', tr('выбирает покупки', 'is shopping'), { at: ['clothes', 'books', 'tech', 'hardware', 'flowers', 'pets', 'toys'], per: 5, d: [.3, .6], bag: 1, we: 2, kid: .6 });
  A('errand', '🧾', tr('оформляет дела', 'is running an errand'), { at: ['bank', 'post', 'laundry', 'townhall'], who: 'ao', per: 8, d: [.25, .5], sit: 1 });
  A('barber', '💈', tr('стрижётся', 'is getting a haircut'), { at: ['barber'], per: 16, d: [.5, .8], sit: 1 });
  A('doctor', '🩺', tr('на приёме у врача', 'is seeing the doctor'), { at: ['hospital'], per: 20, d: [.5, .9], sit: 1, old: 3 });
  A('coffee', '☕', tr('пьёт кофе', 'is having a coffee'), { at: ['cafe', 'bakery'], who: 'ao', per: 3, h: [7.3, 11], d: [.25, .45], sit: 1, t: 'soc' });
  A('lunch', '🍕', tr('обедает', 'is having lunch'), { at: ['pizza', 'cafe', 'tavern'], per: 5, h: [12, 14], d: [.4, .6], sit: 1 });
  A('ice', '🍦', tr('ест мороженое', 'is having an ice cream'), { at: ['ice'], per: 5, h: [12, 18.5], d: [.2, .35], sit: 1, we: 2, kid: 2.5 });
  A('pub', '🍺', tr('сидит в трактире', 'is at the tavern'), { at: ['tavern', 'pizza'], who: 'ao', per: 4, h: [17.3, 19], d: [.7, 1.1], sit: 1, t: 'soc' });
  A('bar', '🍸', tr('сидит в баре', 'is at the bar'), { at: ['bar'], who: 'a', per: 4, h: [17.2, 19.2], d: [.6, 1], sit: 1, t: 'soc' });
  A('play', '⚽', tr('играет на улице', 'is playing outside'), { at: 'park', who: 'k', per: 1.3, h: [13.8, 18], d: [.7, 1.4], pri: 4 });
  // hobbies
  A('jog', '🏃', tr('бегает трусцой', 'is out jogging'), { at: 'walk', who: 'a', per: 1.5, h: [7.1, 7.9], d: [.03, .06], run: 1.9, hob: 1, pri: 4 });
  A('jogN', '🏃', tr('бегает трусцой', 'is out jogging'), { at: 'walk', who: 'a', per: 2, h: [21.3, 22.4], d: [.03, .06], run: 1.9, of: 'jog', late: 1, pri: 4 });   // the same runners after dark, with a head torch (79_lamps.js); late: the day ends later
  A('read', '📖', tr('читает на лавочке', 'is reading on a bench'), { at: 'seat', per: 2, d: [.6, 1.2], hob: 1 });
  A('birds', '🐦', tr('кормит голубей', 'is feeding the pigeons'), { at: 'sqseat', who: 'ok', per: 2, d: [.4, .7], hob: 1 });
  A('park', '🌳', tr('гуляет', 'is out for a walk'), { at: 'park', per: 2, d: [.4, .9], hob: 1 });
  A('garden', '🌷', tr('возится в саду у дома', 'is pottering in the garden'), { at: 'yard', who: 'ao', per: 1.5, d: [.5, 1], hob: 1, pose: 3 });
  A('stroll', '🚶', tr('гуляет по центру', 'is strolling in the centre'), { at: 'centre', per: 2.5, d: [.2, .5], hob: 1 });
  A('books', '📚', tr('сидит в библиотеке', 'is at the library'), { at: ['library', 'books'], per: 2.5, d: [.5, 1], sit: 1, hob: 1 });
  A('rest', '⛲', tr('отдыхает у фонтана', 'is resting by the fountain'), { at: 'sqrest', who: 'ao', per: 3, h: [10, 19], d: [.3, .6], we: 1.6, t: 'soc' });
  // The occupations of characters (79_mind.js puts the toys in their hands). v — the step of the map of values it speaks to most (i: the "I" axis, w: the "We" axis,
  // 0..3; the hobbies are drawn with weights by how close a person's own steps are, Mind.like), lr — on a walk round a park they run, this many times
  // the strolling pace; st — they stay at one point of it. New rules go after the older ones: the dice of a rule follow from its place in the list.
  A('net', '🦋', tr('ловит бабочек сачком', 'is catching butterflies with a net'), { at: 'park', who: 'k', per: 2, h: [10, 18.5], d: [.3, .6], hob: 1, v: 'i1', lr: 2.2 });
  A('squirt', '💦', tr('играет в водные пистолетики', 'is having a water pistol fight'), { at: 'park', who: 'k', per: 2, h: [11, 18.5], d: [.3, .5], hob: 1, v: 'i1', lr: 2.4 });
  A('kite', '🪁', tr('запускает воздушного змея', 'is flying a kite'), { at: 'park', who: 'ka', per: 3, h: [10, 18], d: [.4, .7], hob: 1, v: 'i2', st: 1 });
  A('bubbles', '🫧', tr('пускает мыльные пузыри', 'is blowing soap bubbles'), { at: 'centre', who: 'k', per: 2.5, h: [10, 19], d: [.2, .4], hob: 1, v: 'w2', st: 1 });
  A('balloon', '🎈', tr('гуляет с воздушным шариком', 'is out with a balloon'), { at: 'centre', who: 'k', per: 3, h: [10, 19], d: [.3, .5], hob: 1, v: 'w0' });
  A('ball', '⚽', tr('гоняет мяч', 'is kicking a ball around'), { at: 'park', who: 'ka', per: 2, h: [13, 19.5], d: [.4, .8], hob: 1, v: 'i1', lr: 2.4 });
  A('hide', '🙈', tr('играет в прятки', 'is playing hide and seek'), { at: 'park', who: 'k', per: 2.5, h: [12, 19], d: [.3, .6], hob: 1, v: 'w0', lr: 2.6 });
  A('chalk', '🖍️', tr('рисует мелками на асфальте', 'is drawing with chalk on the pavement'), { at: 'centre', who: 'k', per: 3, h: [10, 18], d: [.3, .5], hob: 1, v: 'i2', st: 1 });
  A('skip', '🪢', tr('прыгает через скакалку', 'is skipping rope'), { at: 'yard', who: 'k', per: 2, h: [9, 19], d: [.2, .4], hob: 1, v: 'i1' });
  A('photo', '📷', tr('фотографирует город', 'is taking photos of the town'), { at: 'centre', who: 'ao', per: 3, h: [9, 19], d: [.3, .6], hob: 1, v: 'i3' });
  A('sketch', '🎨', tr('рисует в блокноте на лавочке', 'is sketching on a bench'), { at: 'seat', per: 3, d: [.5, 1], hob: 1, v: 'i3' });
  A('yoga', '🧘', tr('занимается йогой в парке', 'is doing yoga in the park'), { at: 'park', who: 'a', per: 2.5, h: [7.5, 10.5], d: [.3, .5], hob: 1, v: 'w3', st: 1 });
  A('guitar', '🎸', tr('играет на гитаре для прохожих', 'is playing guitar for passers-by'), { at: 'sqseat', who: 'ak', per: 3, h: [11, 20], d: [.5, 1], hob: 1, v: 'w2' });
  A('phone', '📱', tr('болтает по телефону', 'is chatting on the phone'), { at: 'walk', who: 'ak', per: 2, d: [.1, .25], hob: 1, v: 'w0' });
  A('litter', '🧤', tr('собирает мусор в парке', 'is picking up litter in the park'), { at: 'park', who: 'ao', per: 4, h: [8, 17], d: [.3, .6], hob: 1, v: 'w3' });
  A('chess', '♟️', tr('играет в шахматы на лавочке', 'is playing chess on a bench'), { at: 'sqseat', who: 'oa', per: 2, h: [10, 18.5], d: [.6, 1.1], hob: 1, v: 'i3' });
  A('knit', '🧶', tr('вяжет на лавочке', 'is knitting on a bench'), { at: 'seat', who: 'o', per: 2, h: [9, 18], d: [.5, 1], hob: 1, v: 'w2' });
  A('paper', '📰', tr('читает газету на лавочке', 'is reading the paper on a bench'), { at: 'seat', who: 'oa', per: 2, h: [8, 13], d: [.3, .6], hob: 1, v: 'w1' });
  A('taichi', '🌅', tr('делает утреннюю гимнастику в парке', 'is doing morning exercises in the park'), { at: 'park', who: 'o', per: 2, h: [7.3, 10], d: [.2, .4], hob: 1, v: 'w3', st: 1 });
  A('watch', '👀', tr('смотрит, как играют дети', 'is watching the children play'), { at: 'sqrest', who: 'o', per: 3, h: [11, 18], d: [.3, .6], hob: 1, v: 'w2' });
  A('drill', '📋', tr('проверяет, всё ли в порядке на улице', 'is checking that all is in order on the street'), { at: 'walk', who: 'ao', per: 4, d: [.15, .3], hob: 1, v: 'w1' });
  A('race', '🏁', tr('бегает наперегонки с друзьями', 'is racing friends'), { at: 'park', who: 'k', per: 2.5, h: [13, 19], d: [.2, .4], hob: 1, v: 'i2', lr: 2.8 });
  // the things of the world in the hands of townsfolk (79_art.js): binoculars for the birds in the morning, a telescope at night, a beach spade
  A('birds', '🐦', tr('смотрит на птиц в бинокль', 'is watching birds through binoculars'), { at: 'park', who: 'ao', per: 4, h: [7, 11], d: [.2, .4], hob: 1, v: 'i2', st: 1 });
  A('stars', '🔭', tr('смотрит на звёзды в телескоп', 'is looking at the stars through a telescope'), { at: 'park', who: 'ao', per: 5, h: [21, 23.6], d: [.3, .6], hob: 1, v: 'i3', st: 1 });
  A('dig', '⛏️', tr('копает клад в песочнице', 'is digging for treasure in the sandpit'), { at: 'park', who: 'k', per: 2.5, h: [10, 18.5], d: [.2, .4], hob: 1, v: 'i1', st: 1 });
})();

const Folk = {
  list: [], dogs: [], act: new Map(), rc: new Map(), s: null, P: null, at: 0, budget: 0, shop: null, D: 0, _o: {},
  reset() { this.list = []; this.dogs = []; this.act = new Map(); this.rc = new Map(); this.s = this.P = null; this.at = 0; this.shop = null; if (this.carsOff) this.carsOff(); },
  // a random stream of its own for (somebody, a rule, a day): no rule ever shifts the dice of another one
  R(a, b, c) { return RNG((Math.imul(a ^ Math.imul(b + 1, 0x9e3779b1), 0x85ebca6b) ^ Math.imul(c + 11, 0xc2b2ae35)) >>> 0); },
  wp(R, rows) { let sum = 0; for (const r of rows) sum += r[0]; let t = R() * sum; for (const r of rows) { t -= r[0]; if (t < 0) return r; } return rows[0]; },
  // the number of the day: a new one starts at night, when everybody is at home (with the manual day switch the day repeats 7:00 → 21:00, and every round is a new day)
  dayN() { return Math.round((Life.T - Life.h) / 24); },
  hm(t) { const m = Math.round(t * 60); return Math.floor(m / 60) % 24 + ':' + String(m % 60).padStart(2, '0'); },
  // is the venue open on this day of the week (0 — Monday)? Small shops have a day off of their own
  openOn(sh, wd) { const k = sh.kind; return FOLK_ALWAYS[k] && !sh.rest ? true : FOLK_WEEK[k] ? wd < 5 : wd !== (sh.v.seed & 1 ? 6 : (sh.v.seed >>> 1) % 7); },   // (rest: a keeper alone, see pop)
  // the posts of a venue in a settlement of kind sk (0 a village, 1 a town, 2 a city), one row of FOLK_POST per person at a time; null — the kind has no table
  posts(kind, sk) { const T = FOLK_POST[kind]; if (!T) return null; const L = []; for (const r of T) for (let i = 0, n = Array.isArray(r[1]) ? r[1][sk] : r[1]; i < n; i++) L.push(r); return L; },
  // The post somebody stands at on this day of the week: their own, or — for the last one of the shift who is in — the post of whoever
  // has the day off, when that post comes before their own (so the first posts of a shift are manned every day the venue is open)
  post(ag, wd) {
    const J = ag.job, C = J.sh.crew && J.sh.crew[J.q]; if (!C || J.off == null) return J.n;
    const o = C.find(a => a.job.off === wd); if (!o || o === ag) return J.n;
    let l = C.length - 1; if (C[l] === o) l--; return C[l] === ag && o.job.n < J.n ? o.job.n : J.n;
  },
  // A class or a nursery group goes out with its teacher: on some weekdays (the share J.gc of them, by the seed of the group and the
  // day, so everybody of the group draws the same) for about an hour before noon, to the park nearest to their place — a round of its
  // walk in a file behind the teacher — else to the square or the middle of the settlement. Returns { p: the place of this person
  // there, s, e: the hours, gap: the way there in hours at the pace of the file, w: that pace and the place in the file } or null
  outing(P, J, pl, D) {
    if (J.gs == null) return null; const R = this.R(J.gs, 61, D); if (R() >= J.gc) return null;
    const s = R.range(9.6, 10.6), d = R.range(.6, 1), u = R(), sq = P.loops && P.loops.find(l => l.sq), st = P.s; let b = null, bd = 220;
    for (const q of P.parks) { const dd = Math.hypot(q.x - pl.x, q.z - pl.z); if (dd < bd) { bd = dd; b = q; } }
    const k = J.rk, ox = (k % 5 - 2) * 1.6, oz = ((k / 5 | 0) % 5 - 2) * 1.6, nm = '🌳 ' + tr('парк', 'the park');
    const p = b ? b.lp ? this.onLoop(b.lp, u * b.lp.len - k * 1.5, nm) : { x: b.x + ox, z: b.z + oz, snap: 1, nm }
      : sq && Math.hypot(sq.p[0] - pl.x, sq.p[1] - pl.z) < 220 ? this.onLoop(sq, u * sq.len - k * 1.5, '⛲ ' + tr('площадь', 'the square'))
      : Math.hypot(st.x - pl.x, st.z - pl.z) < 220 ? { x: st.x + ox, z: st.z + oz, snap: 1, nm: '⛲ ' + tr('центр', 'the centre') } : null;
    if (!p) return null; const sp = FOLK_SP * .8;
    return { p, s, e: s + d, gap: Math.hypot(p.x - pl.x, p.z - pl.z) * 1.4 / sp + .06, w: { sp, lag: k * 2.2 } };
  },
  shopPl(sh) { return sh.pl || (sh.pl = { x: sh.x + .5, z: sh.z + .5, sh }); },
  plName(pl) { return pl.sh ? Venue.name(pl.sh.kind) : pl.home ? (pl.home.fl ? '🏢 ' + tr('дом {0}, кв. {1}', 'house {0}, flat {1}', pl.home.no, pl.home.fl) : '🏡 ' + tr('дом {0}', 'house {0}', pl.home.no)) : pl.nm || ''; },

  // ---- 1. the census: who lives in the settlement ----
  // ---- 0. the dwellings: where people can live, and how many flats each way in leads to ----
  // A building of the plan with a door (P.homes: b.hm; a venue: b.shop) is one way in. The storeys above it may be built as buildings of
  // their own without a door (the flats over a row of shops, the shaft of a tower over its podium): each such one belongs to the building
  // under it it overlaps most. A storey of a house holds as many flats as fit (FLAT_A), at least one; a small house of up to three storeys
  // is one family's; the ground floor of a venue is the venue, and over an office, a school or a hospital nobody lives (as in 49_dwell.js).
  // → [{ x, z, b, n }]: the way in (the door of the house, or of the venue the stairs are behind) and the number of flats.
  dwells(P) {
    if (P.dws) return P.dws;
    const ok = v => v.slab && v.fh >= 11 && v.h >= v.fh && v.gl !== 0, door = P.bld.filter(b => (b.hm || b.shop) && !b.lmk), up = new Map(), out = [];
    const ov = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0));
    for (const o of P.bld) { if (o.hm || o.shop || o.lmk) continue; let best = null, ba = 0; for (const b of door) { const a = ov(o, b); if (a > ba) { ba = a; best = b; } } if (best) { if (!up.has(best)) up.set(best, []); up.get(best).push(o); } }
    for (const b of door) {
      const sh = b.shop, T = sh && VENUES[sh.kind], vs = b.vols.filter(ok), above = up.get(b) || []; for (const o of above) for (const v of o.vols) if (ok(v)) vs.push(v);
      if (!b.hm && (sh.kind === 'office' || sh.kind === 'works')) { let a = 0; for (const v of vs) a += (v.x1 - v.x0 + 1) * (v.z1 - v.z0 + 1) * Math.max(1, Math.round(v.h / v.fh)); sh.wa = a; continue; }   // the floors of desks: how many work there (Folk.pop)
      if (!b.hm && T && T.civ || !vs.length) continue;
      let y0 = 1e9; for (const v of b.vols) if (ok(v)) y0 = Math.min(y0, v.y0); if (y0 === 1e9) y0 = Math.min(...vs.map(v => v.y0));
      let n = 0, top = 0, A0 = 0; for (const v of vs) { const f = Math.max(1, Math.round(v.h / v.fh)) - (sh && v.y0 === y0 ? 1 : 0); top = Math.max(top, Math.round((v.y0 + v.h - y0) / v.fh)); if (v.y0 === y0) A0 = Math.max(A0, (v.x1 - v.x0 + 1) * (v.z1 - v.z0 + 1)); for (let k = 0; k < f; k++) n += Math.max(1, Math.round((v.x1 - v.x0 + 1) * (v.z1 - v.z0 + 1) / FLAT_A)); }
      if (!sh && !above.length && (top <= 3 && A0 <= 1100 || b.hm && b.hm.one)) n = 1;   // one family's house (an estate's townhouse or house is one family's whatever its size: 37_estate.js)
      if (n > 0) out.push({ x: b.hm ? b.hm.x : sh.x + .5, z: b.hm ? b.hm.z : sh.z + .5, b, n, hm: b.hm || null });
    }
    return P.dws = out;
  },
  // The family of a home from the seed of the home alone: the surname, the dog, and every member with what is theirs by birth (the
  // seed, sex, name, age, pace, habits). Who lives in which home, and their trades, need the plan of the settlement (pop); who somebody
  // is does not, so a person can be named from afar by the seed of the home and the place in the family (79_farm_folk.js)
  kin(hs) {
    const r = RNG(hs), sur = r.pick(FOLK_NM.sur), roles = this.wp(r, FOLK_HH)[1], used = {}, dog = r.chance(.3) ? { name: r.pick(LIFE_DOGS) } : null, s1 = r.chance(.5) ? 'm' : 'f', mem = [];
    for (let j = 0; j < roles.length; j++) {
      const role = roles[j], seed = (hs ^ Math.imul(j + 1, 0x85ebca6b)) >>> 0, q = RNG(seed), sex = role === 'a' && j < 2 ? (j ? (s1 === 'm' ? 'f' : 'm') : s1) : q.chance(.5) ? 'f' : 'm';
      let name; for (let t = 0; t < 9 && (!name || used[name]); t++) name = q.pick(FOLK_NM[(role === 'a' ? '' : role) + sex]); used[name] = 1;
      if (role === 'o') name = sex === 'f' ? tr('Бабушка {0}', 'Grandma {0}', name) : tr('Дедушка {0}', 'Grandpa {0}', name);
      const ag = { seed, role, sex, name, age: role === 'k' ? q.int(4, 16) : role === 'o' ? q.int(63, 86) : q.int(21, 58), sp: FOLK_SP * (role === 'o' ? .7 : role === 'k' ? 1.08 : q.range(.92, 1.1)),
        soc: q(), go: q(), wake: 7.05 + q() * (role === 'a' ? .5 : .9), ox: q.range(-.45, .45), oz: q.range(-.45, .45), bike: role !== 'o' && q.chance(.25) };
      ag.full = sexed(sex, tr('{0} {1|-1|}{g:|а}', '{0} {1}', name, sur));
      mem.push(ag);
    }
    return { sur, dog, mem };
  },
  pop(P, s) {
    if (P.folk) return P.folk;
    const DW = this.dwells(P), homes = [];
    DW.forEach((d, i) => { for (let k = 0; k < d.n; k++) homes.push({ x: d.x, z: d.z, zn: d.hm ? d.hm.zn : d.b.shop.zn, d, fl: d.n > 1 ? k + 1 : 0, di: i }); });   // a flat: the way in of its building, and its number
    const R = RNG((s.seed ^ 0x51f01c) >>> 0), order = R.shuffle(homes.map((h, i) => i)), A = [], HH = [], cap = FOLK_CAP[s.kind], urb = !!P.zones; P.s = s;   // urb: a planned town (37_urban.js)
    for (let n = 0; n < order.length && A.length < cap; n++) {
      const home = homes[order[n]], hs = (s.seed ^ Math.imul(home.di * 256 + home.fl + 1, 0x9e3779b1)) >>> 0, K = this.kin(hs);
      const hh = { i: HH.length, no: home.di + 1, fl: home.fl, home, seed: hs, sur: K.sur, mem: [], dog: K.dog, sp: 1e9 };
      hh.pl = { x: home.x, z: home.z, home: hh };
      for (const m of K.mem) { const ag = Object.assign(m, { i: A.length, hh, hob: [], job: null, fr: [], day: null }); hh.mem.push(ag); A.push(ag); hh.sp = Math.min(hh.sp, ag.sp); }
      HH.push(hh);
    }
    // jobs: the staff places of the venues go to the adults who live nearest (two shifts where the venue is open long); the rest take a trade that needs no venue
    const ad = A.filter(a => a.role === 'a'), slots = [];
    for (const sh of P.shops) {
      if (sh.v.y0) continue; const T = VENUES[sh.kind], o = Math.max(7.3, T.h[0]), c = Math.min(19.9, T.h[1]), two = c - o > 9;
      const desk = urb && (sh.kind === 'office' || sh.kind === 'works'), o2 = desk ? o - .5 + (sh.v.seed % 3) * .5 : o, c2 = desk ? o2 + 8.6 : c;   // offices start at different hours: the rush is spread over an hour and a half
      const L = this.posts(sh.kind, s.kind); sh.crew = two ? [[], []] : [[]]; sh.ce = c2;
      for (let k = 0, n = L ? L.length : Math.max(FOLK_ST[sh.kind] || 1, sh.wa ? Math.round(sh.wa / FLAT_DESK) : 0); k < n; k++) for (let q = 0; q < (two ? 2 : 1); q++) slots.push({ sh, k, q, s: q ? (o + c) / 2 : o2, e: two && !q ? (o + c) / 2 : c2, far: desk, r: L && L[k] });
    }
    slots.sort((a, b) => a.k - b.k || a.q - b.q); slots.length = Math.min(slots.length, Math.round(ad.length * (urb ? .8 : .65)));
    let sn = 0;
    for (const sl of slots) {
      // a shop is kept by somebody who lives near it; an office or a workshop takes people from all over the town (so they commute)
      let best = null, bd = 1e9; sn++; for (const a of ad) { if (a.job) continue; const d = sl.far ? hash2(a.i, sn, 91) : Math.hypot(a.hh.home.x - sl.sh.x, a.hh.home.z - sl.sh.z) * (.8 + .4 * (a.seed % 97) / 97); if (d < bd) { bd = d; best = a; } }
      if (best) { best.job = { k: 'staff', sh: sl.sh, n: sl.k, q: sl.q, s: sl.s - .12, e: sl.e + .05, t: sl.r ? sl.r[0] : VENUES[sl.sh.kind].j || FOLK_JOB[sl.sh.kind] || tr('Продавец', 'Shopkeeper'), e0: VENUES[sl.sh.kind].e, w: sl.r && sl.r[2] || '' }; sl.sh.crew[sl.q].push(best); }
    }
    // a venue of two shifts with nobody for the second one (a town of more counters than grown-ups): its keeper keeps it the whole day
    for (const sh of P.shops) { const C = sh.crew; if (C && C.length > 1 && !C[1].length && C[0].length) { for (const a of C[0]) a.job.e = sh.ce + .05; C.length = 1; } }
    // the week of a venue that is open seven days: where every shift has two people or more they rest in turn (and the last post of
    // the shift stands in for whoever is away, Folk.post); a keeper alone rests one day a week, and the venue with them (openOn)
    for (const sh of P.shops) { const C = sh.crew; if (!C || !FOLK_ALWAYS[sh.kind]) continue; if (C.some(c => c.length < 2)) sh.rest = 1; else C.forEach((c, q) => c.forEach((a, i) => { a.job.off = (sh.v.seed + q * 2 + i * 3) % 7; })); }
    const fields = s.kind < 2 ? this.fields(P) : [], post = P.shops.find(q => q.kind === 'post' && !q.v.y0);
    const X = [[fields.length ? [6, 1.2][s.kind] : 0, 'farm'], [1.5, 'home'], [P.parks.length ? .6 : 0, 'park', 0], [s.kind ? .5 : 0, 'sweep', 0], [post ? .5 : 0, 'mail', 0], [1.2, 'none']];   // [how common, trade, how many have it already]
    const trade = (a, k, o) => { const t = FOLK_TRADE[k]; a.job = Object.assign({ k, t: t[1], e0: t[0] }, o); };
    const near = (a, kind) => { let b = null, bd = 1e9; for (const sh of P.shops) if (sh.kind === kind && !sh.v.y0) { const d = Math.hypot(sh.x - a.hh.home.x, sh.z - a.hh.home.z); if (d < bd) { bd = d; b = sh; } } return b; };
    for (const a of A) {
      if (a.role === 'a') { if (!a.job) { const q = RNG(a.seed + 3), row = this.wp(q, X), k = row[1], f = k === 'farm' ? q.pick(fields) : null; trade(a, k, { sh: k === 'mail' ? post : null, pl: f ? { x: f[0], z: f[1], snap: 1, nm: '🌾 ' + tr('поле', 'the field') } : null }); if (k !== 'farm' && k !== 'home' && k !== 'none' && ++row[2] >= 1 + s.kind) row[0] = 0; } }
      else if (a.role === 'o') trade(a, 'old');
      else if (a.age < 7) trade(a, 'kinder', { sh: near(a, 'kinder'), s: 8, e: 15.5 }); else trade(a, 'pupil', { sh: near(a, 'school'), s: 8.4, e: 13.4 });
    }
    // A place to learn for every child. Where the settlement has no school (no nursery), one of its grown-ups teaches the children (minds
    // the little ones) at home: the one with no job outside the house who lives nearest to them all, else a grandparent; a child with
    // nobody to go to learns at home. Then the groups: a class of a school by age, a group of a nursery, each with the teacher who leads
    // it out (Folk.outing): the same seed for everybody of a group, and a place in the file behind the teacher
    for (const [kk, tk] of [['pupil', 'teach'], ['kinder', 'mind']]) {
      const K = A.filter(a => a.job.k === kk && !a.job.sh); if (!K.length) continue;
      let cx = 0, cz = 0, T = null, bd = 1e9; for (const a of K) { cx += a.hh.home.x; cz += a.hh.home.z; } cx /= K.length; cz /= K.length;
      for (const a of A) { const k = a.job.k; if (k !== 'home' && k !== 'none' && k !== 'old') continue; const d = Math.hypot(a.hh.home.x - cx, a.hh.home.z - cz) + (k === 'old' ? 1e6 : 0); if (d < bd) { bd = d; T = a; } }
      if (T) { trade(T, tk, { pl: T.hh.pl, s: K[0].job.s - .1, e: K[0].job.e + .1, gs: (T.hh.seed ^ (tk === 'teach' ? 0x5bd1e995 : 0x1b873593)) >>> 0, rk: 0, gc: FOLK_OUT.home }); K.forEach((a, i) => Object.assign(a.job, { pl: T.hh.pl, gs: T.job.gs, rk: i + 1, gc: FOLK_OUT.home })); }
      else for (const a of K) a.job.pl = a.hh.pl;
    }
    for (const sh of P.shops) {
      const gc = FOLK_OUT[sh.kind], G = gc && sh.crew && sh.crew[0].filter(a => a.job.w === 'g'); if (!G || !G.length) continue;
      const n = G.length, cnt = G.map(() => 1); G.forEach((a, g) => Object.assign(a.job, { gs: (sh.v.seed ^ Math.imul(g + 1, 0x5bd1e995)) >>> 0, rk: 0, gc }));
      for (const a of A) { const J = a.job; if (J.sh !== sh || J.k === 'staff') continue; const g = J.k === 'pupil' ? clamp(Math.floor((a.age - 7) * n / 10), 0, n - 1) : a.i % n; Object.assign(J, { gs: G[g].job.gs, rk: cnt[g]++, gc }); }
    }
    // friends: everybody of an age stands in one ring around the centre of the settlement, the two neighbours in it are the friends
    // (so friendship is mutual, friends live in the same part of town and nobody has to search for them; the second ones of every household make a round of their own)
    for (const g of 'ako') { const L = A.filter(a => a.role === g).map(a => [a.hh.mem.filter(m => m.role === g).indexOf(a) * 9 + Math.atan2(a.hh.home.z - s.z, a.hh.home.x - s.x) + hash2(a.i, 3, s.seed) * .7, a]).sort((a, b) => a[0] - b[0]).map(a => a[1]), n = L.length; if (n > 1) L.forEach((a, i) => { a.fr = n > 2 ? [L[(i + 1) % n], L[(i + n - 1) % n]] : [L[1 - i]]; }); }
    const hobs = Object.values(FOLK_DO).filter(r => r.hob);
    // two hobbies, drawn with weights: what a person holds dear (their steps on the map of values, 79_mind.js) makes some occupations likelier
    const wpk = (q, L, w) => { let t = q() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) if ((t -= w[i]) < 0) return L[i]; return L[L.length - 1]; };
    for (const a of A) { const q = RNG(a.seed + 9), L = hobs.filter(r => r.who.includes(a.role) && (typeof r.at === 'string' || P.shops.some(sh => r.at.includes(sh.kind)))), w = L.map(r => Mind.like(a, r.v)); if (L.length) a.hob = [wpk(q, L, w).id, wpk(q, L, w).id]; }
    P.hh = HH; P.folk = A; if (urb) this.carPop(P, s, A, HH);   // who has a car and where it sleeps (77_folk_cars.js)
    return A;
  },
  // A place for a blanket: open grass of the park nearest to the house (a park with lawns, not a pitch or a skate park), else of
  // the meadow a short walk from it; neither: the family goes for its walk.
  // grass: a blanket's length and a step around the point is the plain ground v of the plan with nothing of the plan on it: no
  // path, water, bed, bush, bench or trunk (the mask alone says "park" under a bush too: the first blanket lay under one).
  // lawns: the clear places of a park, a blanket apart from each other, found once
  grass(P, x, z, v, pad) {
    const m = P.m, S = P.S, sd = this.stood(P), cx = Math.round(x) - P.ox, cz = Math.round(z) - P.oz, u = 7 + (pad || 0), w = 5 + (pad || 0);
    for (let j = -w; j <= w; j++) for (let i = -u; i <= u; i++) { const a = cx + i, b = cz + j, q = b * S + a; if (a < 0 || b < 0 || a >= S || b >= S || m[q] !== v || sd[q]) return false; }
    return true;
  },
  // the cells of the plan something stands on or is laid over: a box of it (a bush, a hedge, a bed, a bench, a lamp post, a kerb), a tree
  stood(P) {
    if (P.sd) return P.sd; const S = P.S, o = P.sd = new Uint8Array(S * S), fill = (x0, z0, x1, z1) => { x0 = Math.max(0, Math.round(x0) - P.ox); x1 = Math.min(S - 1, Math.round(x1) - P.ox); z0 = Math.max(0, Math.round(z0) - P.oz); z1 = Math.min(S - 1, Math.round(z1) - P.oz); for (let z = z0; z <= z1; z++) if (x1 >= x0) o.fill(1, z * S + x0, z * S + x1 + 1); };
    for (const b of P.boxes) fill(b[0], b[2], b[3], b[5]);
    for (const t of P.trees || []) fill(t.x - 2, t.z - 2, t.x + 2, t.z + 2);
    for (const q of P.seats || []) fill(q.x - 2, q.z - 2, q.x + 2, q.z + 2);
    for (const l of P.lamps || []) fill(l[0] - 1, l[1] - 1, l[0] + 1, l[1] + 1);
    return o;
  },
  lawns(P, q) {
    if (q.lw) return q.lw; const o = q.lw = [];
    for (let z = q.z - q.d * .45; z <= q.z + q.d * .45; z += 2) for (let x = q.x - q.w * .45; x <= q.x + q.w * .45; x += 2) if (!o.some(p => Math.abs(p[0] - x) < 15 && Math.abs(p[1] - z) < 11) && this.grass(P, x, z, SM.PARK)) o.push([x, z]);
    return o;
  },
  // the places a family would spread its blanket at, the first it likes best: the lawns of the nearest park that has some, from a
  // lawn of its choice on; no such park near (a village, a small town, a quarter far from the parks): a few points of open ground a
  // short walk from the house, a few steps clear of walls, fences and streets. [] — none (a house deep among streets, a land of snow)
  lawnC(P, ag, R) {
    const h = ag.hh.home, far = q => Math.hypot(q.x - h.x, q.z - h.z), nm = '🧺 ' + tr('лужайка в парке', 'the lawn of the park'), o = []; if (P.s.b === 1) return o;   // (nobody sits down in the snow)
    for (const q of P.parks.filter(q => !q.sp && far(q) < 230).sort((a, b) => far(a) - far(b))) { const L = this.lawns(P, q), k = R.int(0, Math.max(0, L.length - 1)); if (L.length) return L.map((p, i) => { const c = L[(i + k) % L.length]; return { x: c[0], z: c[1], nm }; }); }
    for (let i = 0; i < 16; i++) { const a = R() * TAU, r = R.range(30, 70), x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r; if (this.grass(P, x, z, 0, 6)) o.push({ x, z, nm: '🧺 ' + tr('луг за домом', 'the meadow behind the house') }); }
    return o;
  },
  // Who has which lawn on a day: the families of the settlement that want a picnic, in the order of their houses, each the first of
  // its places that no blanket spread at those hours lies on (a Map household → place; none left: not in it, the family walks)
  rugs(P, D, wd) {
    if (P.rg && P.rg.D === D) return P.rg.M; const M = new Map(), T = []; P.rg = { D, M };
    for (const hh of P.hh) { const f = this.fam0(P, hh, D, wd), c = f && f.pic && f.pic.C.find(c => !T.some(t => f.pic.s < t[3] && t[2] < f.pic.e && Math.abs(t[0] - c.x) < 15 && Math.abs(t[1] - c.z) < 11)); if (c) { M.set(hh, c); T.push([c.x, c.z, f.pic.s, f.pic.e]); } }
    return M;
  },
  // Who of a household takes its small children to the nursery or the school in the morning and fetches them (a function of the
  // household and the day of the week alone): the youngest first, each child gets the one who is free at that hour — nothing to do
  // then, or a shift that starts after the way from there to work (ends before the way back) — a grown-up without a shift before a
  // grandparent before one who works before a big sister or brother; one grown-up takes all who go to one place at one hour.
  // Returns a Map child → { am, pm } (somebody of the household or null: the child walks alone), pace: the pace they walk at together
  escorts(hh, wd) {
    const E = hh.esc || (hh.esc = []); if (E[wd]) return E[wd];
    const M = E[wd] = new Map(), at = a => a.job.pl || (a.job.sh ? this.shopPl(a.job.sh) : hh.pl), busy = [];
    const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) * 1.4 / FOLK_SP + .1;
    for (const k of hh.mem.filter(m => m.role === 'k' && m.age < FOLK_ESC && this.works(m, wd) && at(m) !== hh.pl).sort((a, b) => a.age - b.age)) {
      const pl = at(k), J = k.job, r = { am: null, pm: null, sp: k.sp };
      for (const [key, t] of [['am', J.s], ['pm', J.e]]) {
        let best = null, bs = 1e9;
        for (const c of hh.mem) {
          if (c === k || c.role === 'k' && c.age < 11) continue; const sh = this.shift(c, wd), g = sh ? gap(pl, at(c)) : 0;
          if (sh && sh[0] < t + g && sh[1] > t - g) continue;   // at work then, or on the way there
          if (busy.some(b => b.c === c && Math.abs(b.t - t) < .6 && b.pl !== pl)) continue;   // with another child elsewhere
          const sc = (c.role === 'k' ? 3 : sh ? 2 : c.role === 'o' ? 1 : 0) + hh.mem.indexOf(c) * .01; if (sc < bs) { bs = sc; best = c; }
        }
        r[key] = best; if (best) { busy.push({ c: best, t, pl }); r.sp = Math.min(r.sp, best.sp); }
      }
      M.set(k, r);
    }
    return M;
  },
  // The outing of the whole family at a weekend, decided by the household: a walk in the park at the pace of the slowest and maybe a
  // treat after it, or a picnic (FOLK_PICNIC): a blanket on the grass, everybody round it for an hour or two.
  // fam0: what the household would like, { walk: { pl, s, d, p2, s2, d2, e }, pic: { C (its places for a blanket, Folk.lawnC), s, d, e } }
  // (either may be missing), at an hour when nobody of the family is at work (one who works at a weekend: before the shift or after
  // it), else not that day. fam: what it gets: the picnic where the settlement leaves it a lawn (Folk.rugs), else the walk.
  // Returns { s, e (the hours), d, and q (the place of the blanket) or pl (the park), p2 (the treat), s2, d2 } or null
  fam0(P, hh, D, wd) {
    if (hh.f0 && hh.f0.D === D) return hh.f0.v;
    const set = v => (hh.f0 = { D, v }).v, R = this.R(hh.seed, 61, D); if (wd < 5 || hh.mem.length < 2 || R() >= .55) return set(null);
    const lead = hh.mem[0], pl = this.spot(P, lead, 'park', R, wd), s = R.range(10.3, 15.3), d = R.range(.5, .9), p2 = R() < .6 ? this.spot(P, lead, ['ice', 'cafe', 'pizza'], R, wd) : null;
    const C = R() < FOLK_PICNIC ? this.lawnC(P, lead, R) : [], d1 = R.range(1.3, 2.1), d2 = R.range(.35, .55);
    const h = hh.pl, way = (a, b, v) => Math.hypot(a.x - b.x, a.z - b.z) * 1.4 / v, Wk = [];
    for (const m of hh.mem) { const sh = this.shift(m, wd), J = m.job; if (sh) { const g = way(J.pl || (J.sh ? this.shopPl(J.sh) : h), h, m.sp) + .15; Wk.push([sh[0] - g, sh[1] + g]); } }
    const at = (p, s0, len, hi) => { const w = way(h, p, hh.sp) * 1.1 + .1, t = this.slot(Wk, s0 - w, len + w * 2, 9.4, hi - w); return t == null ? null : Wk.length ? t + w : s0; }, o = {};
    if (C.length) { const t = at(C[0], Math.min(s, 13.4), d1, 13.4); if (t != null) o.pic = { C, s: t, d: d1, e: t + d1 }; }
    if (pl) { const g2 = p2 ? way(pl, p2, hh.sp) + .09 : 0, len = d + g2 + (p2 ? d2 : 0), t = at(pl, s, len, 15.3); if (t != null) o.walk = { pl, s: t, d, p2, s2: p2 ? t + d + g2 : 0, d2, e: t + len }; }
    return set(o.pic || o.walk ? o : null);
  },
  fam(P, hh, D, wd) {
    const f = this.fam0(P, hh, D, wd); if (!f) return null;
    const q = f.pic && this.rugs(P, D, wd).get(hh); return q ? { q, s: f.pic.s, d: f.pic.d, e: f.pic.e } : f.walk || null;
  },
  // The hours somebody is not free for a thing fewer people decide, from the door of the house and back to it: the children they take
  // and fetch and the outing of the family; lv 2: the groceries for two as well. (Work is the caller's: it knows its own margins.)
  // What the many decided comes first: the family before two of it, two of a household before two friends
  bound(P, m, D, wd, lv) {
    const hh = m.hh, h = hh.pl, way = (p, v) => Math.hypot(p.x - h.x, p.z - h.z) * 1.4 / v * 1.1 + .15, B = [];
    for (const [k, E] of this.escorts(hh, wd)) { const J = k.job, w = way(J.pl || this.shopPl(J.sh), E.sp); if (E.am === m) B.push([J.s - w, J.s + .05 + w]); if (E.pm === m) B.push([J.e - .05 - w, J.e + w]); }
    const f = this.fam(P, hh, D, wd); if (f) B.push([f.s - way(f.q || f.pl, hh.sp), f.e + way(f.p2 || f.q || f.pl, hh.sp)]);
    if (lv > 1) { const pr = this.pair(P, hh, D, wd); if (pr && (pr.a === m || pr.b === m)) { const w = way(pr.w.p, pr.sp); B.push([pr.w.s - w, pr.w.s + pr.w.d + w]); } }
    return B;
  },
  // the hour nearest after s, else before it, from which d hours are free of the spans B, between lo and hi (null: there is none)
  slot(B, s, d, lo, hi) {
    const hit = t => B.find(b => t < b[1] && t + d > b[0]); let t = s, b;
    for (let i = 0; i < 6 && (b = hit(t)); i++) t = b[1]; if (!hit(t) && t <= hi) return t;
    t = s; for (let i = 0; i < 6 && (b = hit(t)); i++) t = b[0] - d; return !hit(t) && t >= lo ? t : null;
  },
  // Two of a household go for the groceries together: on some days (FOLK_PAIR, by the seed of the household and the day) two of its
  // grown members, to one shop at one hour after the work of both, side by side at the pace of the slower one. Decided by the
  // household, so both get the same answer: { a, b, sp, w: the visit } or null
  pair(P, hh, D, wd) {
    if (hh.pr && hh.pr.D === D) return hh.pr.v;
    const L = hh.mem.filter(m => m.role !== 'k' || m.age > 11), R = this.R(hh.seed, 62, D), set = v => (hh.pr = { D, v }).v;
    if (L.length < 2 || R() >= FOLK_PAIR[wd > 4 ? 1 : 0]) return set(null);
    const a = L[R.int(0, L.length - 1)], b = L.filter(m => m !== a)[R.int(0, L.length - 2)], pl = this.spot(P, a, FOLK_DO.food.at, R, wd, D); if (!pl || !pl.sh) return set(null);
    // they leave from the door of the house together: after the work of both and the way home from it
    const sp = Math.min(a.sp, b.sp), h = hh.pl, way = (p, q, v) => Math.hypot(p.x - q.x, p.z - q.z) * 1.4 / v + .04, go = way(h, pl, sp) * 1.1 + .15;
    let lo = wd > 4 ? 10 : 9.5; for (const m of [a, b]) { const sh = this.shift(m, wd), J = m.job; if (sh) lo = Math.max(lo, sh[1] + way(J.pl || (J.sh ? this.shopPl(J.sh) : h), h, m.sp) + go); }
    const T = VENUES[pl.sh.kind].h, d = R.range(.4, .7), hi = Math.min(T[1] - d - .2, 18.6); if (lo > hi) return set(null);
    // not while one of them is with the children or the family is out (Folk.bound)
    const t = this.slot([...this.bound(P, a, D, wd, 1), ...this.bound(P, b, D, wd, 1)], R.range(lo, hi) - go, go + d + go, lo - go, hi - go); if (t == null) return set(null);
    return set({ a, b, sp, w: { fx: 1, p: pl, s: t + go, d, e: '🛒', tx: '🛒 ' + tr('за покупками вдвоём', 'is shopping together'), bag: 1, hb: 1, two: 1 } });
  },
  // some points in the fields around a village
  fields(P) { const o = [], S = P.S, m = P.m; for (let z = 6; z < S - 6; z += 9) for (let x = 6; x < S - 6; x += 9) { const v = m[z * S + x]; if ((v === SM.FIELD || v === SM.FIELD2) && hash2(x, z, 5) < .5) o.push([P.ox + x + .5, P.oz + z + .5]); } return o; },

  // ---- 2. the aspects of a life ----
  // does this person work (or go to school) on this day of the week?
  works(ag, wd) {
    const J = ag.job;
    switch (J.k) {
      case 'staff': return this.openOn(J.sh, wd) && wd !== J.off;
      case 'pupil': case 'kinder': return !!(J.sh || J.pl) && wd < 5;
      case 'teach': case 'mind': return wd < 5;
      case 'farm': return wd !== 6;
      case 'mail': return wd < 6;
      case 'park': case 'sweep': return wd < 5;
    }
    return false;
  },
  // the hours a person is busy with it (for those who plan a meeting with them)
  shift(ag, wd) { const J = ag.job; return !this.works(ag, wd) ? null : J.s ? [J.s, J.e] : J.k === 'farm' ? [7.6, 17.2] : J.k === 'park' ? [8, 16] : [7.4, 13.6]; },
  // where a rule takes a person: a venue of one of the kinds (the favourite one: near the house, and the same most of the time), a bench, a park…
  spot(P, ag, at, R, wd, D) {
    if (typeof FEST_AT !== 'undefined' && FEST_AT[at]) return Fest.spot(P, ag, at, R, wd, D);   // a cart, a show, the ice-cream van, a fair, the circus (79_fest.js)
    const h = ag.hh.home, s = P.s, pt = (x, z, nm) => ({ x, z, snap: 1, nm });
    if (at === 'yard') return Object.assign(pt(h.x + R.range(-5, 5), h.z + R.range(-5, 5), '🌷 ' + tr('сад у дома', 'the garden')), { yard: 1 });
    if (at === 'centre') {
      const lp = P.loops && P.loops.find(l => l.sq);   // the main square (38_plaza.js): a round of it, from a point of the ring round the fountain
      if (lp) return Math.hypot(h.x - s.x, h.z - s.z) > 260 ? null : this.onLoop(lp, R() * lp.len, '⛲ ' + tr('площадь', 'the square'));
      return Math.hypot(h.x - s.x, h.z - s.z) > 170 ? null : pt(s.x + R.range(-22, 22), s.z + R.range(-22, 22), '⛲ ' + tr('центр', 'the centre'));
    }
    if (at === 'sqseat' || at === 'sqrest') {   // a bench of a square or a park: the nearest few to the house (sqrest: there or nowhere)
      let L = ag.sqs; if (!L) { L = ag.sqs = []; P.seats.forEach((q, j) => { if (!q.sq) return; const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < 280) L.push([d + 50 * hash2(j, ag.i, 5), j]); }); L.sort((a, b) => a[0] - b[0]); L.length = Math.min(L.length, 4); }
      return L.length ? this.seatPl(P, R.pick(L)[1]) : at === 'sqseat' ? this.spot(P, ag, 'seat', R, wd) : null;
    }
    if (at === 'seat') {
      let L = ag.seats; if (!L) { L = ag.seats = []; P.seats.forEach((q, j) => { const d = Math.hypot(q.x - h.x, q.z - h.z); if (d > 14 && d < 150) L.push([d + 60 * hash2(j, ag.i, 3), j]); }); L.sort((a, b) => a[0] - b[0]); L.length = Math.min(L.length, 5); }
      return L.length ? this.seatPl(P, R.pick(L)[1]) : null;
    }
    if (at === 'park' || at === 'walk') {
      let b = null, bd = 1e9; for (const q of P.parks) { const d = Math.hypot(q.x - h.x, q.z - h.z) * (.7 + .6 * hash2(q.x, ag.i, 4)); if (d < bd && d < 190) { bd = d; b = q; } }
      if (b && b.lp && at === 'park') return this.onLoop(b.lp, R() * b.lp.len, '🌳 ' + tr('парк', 'the park'));   // a round of the park's walk (38_plaza.js)
      if (b) return pt(b.x + R.range(-.35, .35) * b.w, b.z + R.range(-.35, .35) * b.d, '🌳 ' + tr('парк', 'the park'));
      if (at === 'park') return ag.role === 'k' ? this.spot(P, ag, 'yard', R, wd) : this.spot(P, ag, 'seat', R, wd) || this.spot(P, ag, 'centre', R, wd);
      // a round of the streets turns at a point of open ground: in towns of wide streets the blocks are big, and a point inside one would send
      // the way round to its far side, far longer than the plan's guess (4 times the straight line) — a few tries for a point that is on a way already
      const nm = '🚶 ' + tr('круг по улицам', 'a round of the streets'), nv = this.nav(P); let x = 0, z = 0;
      for (let i = 0; i < (nv ? 6 : 1); i++) {
        const a = R() * TAU, r = R.range(60, 110); x = clamp(h.x + Math.cos(a) * r, s.x - s.R + 30, s.x + s.R - 30); z = clamp(h.z + Math.sin(a) * r, s.z - s.R + 30, s.z + s.R - 30);
        if (!nv) break; const n = this.snap(P, nv, x, z); if (n >= 0 && Math.hypot((n % nv.W) * 2 + 1 + P.ox - x, ((n / nv.W) | 0) * 2 + 1 + P.oz - z) < 4) break;
      }
      return pt(x, z, nm);
    }
    let best = null, b2 = null, bv = 0, v2 = 0;
    for (let j = 0; j < P.shops.length; j++) {
      const sh = P.shops[j]; if (!at.includes(sh.kind) || !this.openOn(sh, wd) || (ag.role === 'k' && at.length > 3 && !FOLK_KID[sh.kind])) continue;
      const d = Math.hypot(sh.x - h.x, sh.z - h.z); if (d > (ag.role === 'a' ? 210 : 150)) continue;
      const v = (.4 + hash2(j, ag.i, 7)) / ((25 + d) * (25 + d)); if (v > bv) { b2 = best; v2 = bv; best = sh; bv = v; } else if (v > v2) { b2 = sh; v2 = v; }
    }
    const sh = b2 && R.chance(.25) ? b2 : best; return sh ? this.shopPl(sh) : null;
  },
  // a place on a closed walk: whoever comes there walks round it for the stay and is back at the same point when it is time to go on
  onLoop(lp, u, nm) { const o = {}; Plaza.lpt(lp, u, o); return { x: o.x, z: o.z, lp, u, nm }; },
  seatPl(P, j) { const q = P.seats[j]; return q.pl || (q.pl = { x: q.x, z: q.z, seat: q, nm: '🪑 ' + tr('лавочка', 'a bench') }); },
  // work and school: fixed hours at the place the census gave; a long shift has a lunch break
  work(P, ag, D, wd, W, tt) {
    const J = ag.job, tx = J.e0 + ' ' + J.t, fix = (p, s, t, o) => W.push(Object.assign({ fx: 1, p, s, d: t - s, e: J.e0, tx, job: 1, pose: 3 }, o));
    if (J.k === 'staff' || J.k === 'pupil' || J.k === 'kinder' || J.k === 'teach' || J.k === 'mind') {
      const pl = J.pl || this.shopPl(J.sh), kid = J.k === 'pupil' || J.k === 'kinder'; let o = kid ? { tx: J.e0 + ' ' + (J.k === 'pupil' ? tr('на уроках', 'is at school') : tr('в детском саду', 'is at nursery')) } : J.k === 'staff' ? { pn: this.post(ag, wd) } : null;
      // out with the class or the group: there in a file behind the teacher, and back to the lessons
      // taken there and fetched: from the door of the house and back to it, at the pace of the two (o: the first visit of the day, oz: the last)
      let oz = o; if (kid) { const E = this.escorts(ag.hh, wd).get(ag), w = E && { sp: E.sp, lag: 3.6 }; if (w && E.am) o = Object.assign({}, o, { w, hb: 1 }); oz = w && E.pm ? Object.assign({}, o, { w2: w, hm1: 1 }) : o; }
      const out = this.outing(P, J, pl, D);
      if (out) { fix(pl, J.s, out.s - out.gap, o); oz = Object.assign({}, oz, { hb: 0 }); fix(out.p, out.s, out.e, { e: '🚸', tx: '🚸 ' + (J.k === 'pupil' || J.k === 'staff' && J.sh.kind === 'school' || J.k === 'teach' ? tr('на прогулке с классом', 'is out with the class') : tr('на прогулке с группой', 'is out with the group')), pose: 0, w: out.w }); return fix(pl, out.e + out.gap, J.e, Object.assign({}, oz, { w: out.w })); }
      if (J.w === 'r') {   // a patrol: a round of doors near the station in the middle of the shift
        const R = this.R(ag.seed, 53, D), L = []; let t = J.s + R.range(1.2, 2), pr = pl;
        for (const hh of P.hh) { const d = Math.hypot(hh.home.x - pl.x, hh.home.z - pl.z); if (d > 40 && d < 190 && R.chance(.15)) L.push(hh); }
        L.sort((a, b) => Math.atan2(a.home.z - pl.z, a.home.x - pl.x) - Math.atan2(b.home.z - pl.z, b.home.x - pl.x)); L.length = Math.min(L.length, 5);
        if (L.length) { fix(pl, J.s, t, o); for (const hh of L) { const p = { x: hh.home.x, z: hh.home.z, nm: '🏡 ' + tr('дом {0}', 'house {0}', hh.no) }; t += tt(pr, p); fix(p, t, t + .1, { e: '🚓', tx: '🚓 ' + tr('обходит улицы', 'is on patrol'), pose: 0 }); t += .1; pr = p; } return fix(pl, t + tt(pr, pl), J.e, o); }
      }
      if (kid || J.e - J.s < 6.4) return fix(pl, J.s, J.e, oz);
      // lunch: at home if it is next door, else the favourite place near work, else a sandwich on a bench
      const m = (J.s + J.e) / 2 - .2, R = this.R(ag.seed, 50, D), lp = Math.hypot(pl.x - ag.hh.home.x, pl.z - ag.hh.home.z) < 55 ? ag.hh.pl : this.near(P, pl, ['cafe', 'pizza', 'bakery', 'tavern'], 80, wd, J.sh) || this.nearSeat(P, pl, 90, R) || pl, t1 = m + tt(pl, lp);
      fix(pl, J.s, m, o); if (lp !== pl) W.push({ fx: 1, p: lp, s: t1, d: .42, e: '🥪', tx: '🥪 ' + tr('обедает', 'is having lunch'), sit: 1 }); fix(pl, lp === pl ? m : t1 + .42 + tt(lp, pl), J.e, o);
    } else if (J.k === 'farm') { fix(J.pl, 7.6, 11.8); fix(J.pl, 13.6, 17.2); }
    else if (J.k === 'park' || J.k === 'sweep') {
      // rounds: a few places in turn
      const R = this.R(ag.seed, 51, D), n = J.k === 'park' ? 3 : 4, t0 = J.k === 'park' ? 8 : 7.4, len = J.k === 'park' ? 2.4 : 1.4;
      for (let i = 0; i < n; i++) { const p = (J.k === 'park' ? this.spot(P, ag, 'park', R, wd) : this.spot(P, ag, 'seat', R, wd) || this.spot(P, ag, 'centre', R, wd)) || this.spot(P, ag, 'walk', R, wd); if (p) fix({ x: p.x + 2.5, z: p.z + 1.5, snap: 1, nm: p.nm }, t0 + i * (len + .25), t0 + i * (len + .25) + len); }
    } else if (J.k === 'mail') {
      // the postman: sorts the mail at the post office, then walks a round of doors
      const R = this.R(ag.seed, 52, D), po = this.shopPl(J.sh), L = []; fix(po, 9, 9.45, { n: 1 });
      for (const hh of P.hh) { const d = Math.hypot(hh.home.x - po.x, hh.home.z - po.z); if (d < 150 && R.chance(.4)) L.push(hh); }
      L.sort((a, b) => Math.atan2(a.home.z - po.z, a.home.x - po.x) - Math.atan2(b.home.z - po.z, b.home.x - po.x)); L.length = Math.min(L.length, 9);
      let t = 9.45, pr = po; for (const hh of L) { const p = { x: hh.home.x, z: hh.home.z, nm: '🏡 ' + tr('дом {0}', 'house {0}', hh.no) }; t += tt(pr, p); fix(p, t, t + .08, { tx: '📮 ' + tr('разносит почту', 'is delivering the mail'), pose: 1, cb: '#8a5a36' }); t += .08; pr = p; }
      // then the round of the post boxes (79_post.js), and the letters back to the post office
      const B = typeof Post !== 'undefined' ? Post.round(P, ag) : [];
      for (const b of B) { const p = Post.at(b); t += tt(pr, p); fix(p, t, t + .05, { tx: '📮 ' + tr('вынимает письма из почтового ящика', 'is emptying a post box'), pose: 1, cb: '#8a5a36' }); t += .05; pr = p; }
      if (B.length) { t += tt(pr, po); fix(po, t, t + .35, { n: 1 }); }
    }
  },
  // the venue of one of the kinds nearest to a point
  near(P, pt, kinds, R0, wd, not) { let b = null, bd = R0; for (const sh of P.shops) if (sh !== not && kinds.includes(sh.kind) && this.openOn(sh, wd)) { const d = Math.hypot(sh.x - pt.x, sh.z - pt.z); if (d < bd) { bd = d; b = sh; } } return b ? this.shopPl(b) : null; },
  nearSeat(P, pt, R0, R) { let b = -1, bd = R0; P.seats.forEach((q, j) => { const d = Math.hypot(q.x - pt.x, q.z - pt.z) * (.6 + .8 * R()); if (d < bd) { bd = d; b = j; } }); return b < 0 ? null : this.seatPl(P, b); },
  // a meeting of two friends: decided by the pair, so both get the same place and hour. Returns the wish of person a (or null)
  meet(P, a, b, D, wd) {
    const lo = a.i < b.i ? a : b, hi = lo === a ? b : a, we = wd > 4, R = this.R(lo.seed ^ (hi.seed >>> 3), 60, D), kid = lo.role === 'k';
    if (lo.hh === hi.hh || R() > (.16 + .2 * (lo.soc + hi.soc) / 2) * (we ? 1.6 : 1)) return null;
    const mid = { x: (lo.hh.home.x + hi.hh.home.x) / 2, z: (lo.hh.home.z + hi.hh.home.z) / 2 }, k = R(), d = R.range(.6, 1.1);
    let s = we ? R.range(10, 16.5) : kid ? R.range(14.2, 16.8) : R.range(17.2, 18.1), pl = null, e = '🫖', n = tr('в гостях', 'is visiting'), bench = -1;
    if (k < .5) { pl = this.near(P, mid, kid ? ['ice', 'pizza'] : lo.role === 'o' ? ['cafe', 'bakery'] : ['cafe', 'pizza', 'tavern', 'ice'], 130, wd); if (pl && !Venue.open(pl.sh.kind, s + d)) pl = null; if (pl) { e = VENUES[pl.sh.kind].e; n = tr('встреча', 'is meeting'); } }
    if (!pl && k < .8) { P.seats.forEach((q, j) => { if (!(j & 1) && bench < 0 && Math.hypot(q.x - mid.x, q.z - mid.z) < 50 + 90 * hash2(j, lo.i, D)) bench = j; }); if (bench >= 0) { pl = this.seatPl(P, bench + (a === lo || bench + 1 >= P.seats.length ? 0 : 1)); e = '💬'; n = tr('болтает на лавочке', 'is chatting on a bench'); } }
    if (!pl) pl = lo.hh.pl;   // at the home of the first of the two
    for (const g of [lo, hi]) { const f = this.shift(g, wd); if (f && s < f[1] + .5 && s + d > f[0] - .5) s = f[1] + Math.hypot(pl.x - g.hh.home.x, pl.z - g.hh.home.z) * 1.4 / g.sp + .3; }
    // not while one of the two is with the children, out with the family or shopping with somebody of the house (Folk.bound)
    const B = [...this.bound(P, lo, D, wd, 2), ...this.bound(P, hi, D, wd, 2)];
    if (B.length) { const g = Math.max(...[lo, hi].map(m => Math.hypot(pl.x - m.hh.home.x, pl.z - m.hh.home.z) * 1.4 / m.sp)) + .12, t = this.slot(B, s - g, d + g * 2, 9, 19), s0 = s; if (t == null) return null;
      if (Math.abs(t + g - s0) > .001) { s = t + g; if (pl.sh && !Venue.open(pl.sh.kind, s) || pl.sh && !Venue.open(pl.sh.kind, s + d)) return null; for (const m of [lo, hi]) { const f = this.shift(m, wd); if (f && s < f[1] + .5 && s + d > f[0] - .5) return null; } } }
    if (s > (kid ? 17.6 : 19)) return null;
    const host = pl.home && a === lo;
    return { fx: 1, p: pl, s, d, e, tx: e + ' ' + (host ? tr('принимает гостей', 'has a guest') : n) + ': ' + b.full, sit: 1, si: (R() * 64 | 0) + (a === lo ? 0 : 1) };
  },

  // ---- 3. the arbiter: one person's day out of everybody's wishes ----
  // the hour a person is home by: the end of the day the arbiter plans (a late wish, a jog after dark, moves it for that one day)
  eve(role) { return role === 'k' ? 19.6 : role === 'o' ? 19.4 : 20.6; },
  // The appointments of a person's day that are settled before the games of the town: work, the meetings with friends, a day out by train,
  // the family walk; each a function of the seed and the day. The arbiter (day) places them first. F: those of them that find their place
  // in the day, by the arbiter's own rule for a fixed thing (it starts when the one before it has ended, and ends by the next one)
  appts(P, ag, D) {
    if (ag.ap && ag.ap.D === D) return ag.ap;
    const wd = ((D % 7) + 7) % 7, we = wd > 4, hh = ag.hh, home = hh.pl, W = [], kid = ag.role === 'k';
    const js = ag.job.sh, far = js && Math.hypot(js.x - home.x, js.z - home.z) > 190 && this.works(ag, wd);   // a long way to work or school: by bicycle, whoever it is
    const drv = hh.car && hh.car.drv === ag, bk = !(drv && ag.job.st) && (far || ag.bike && !we && this.R(ag.seed, 90, D)() < .6), sp = ag.sp * (bk ? 2.1 : 1), tt = (a, b, v) => a === b ? 0 : Math.hypot(a.x - b.x, a.z - b.z) * 1.4 / (v || sp) + .04;
    if (this.works(ag, wd)) this.work(P, ag, D, wd, W, tt);
    // the small children of the household: whoever takes them is at their door at their hour, and leaves with them
    if (!kid || ag.age > 10) for (const [k, E] of this.escorts(hh, wd)) for (const key of ['am', 'pm']) if (E[key] === ag) {
      const J = k.job, pl = J.pl || this.shopPl(J.sh), am = key === 'am', nur = J.k === 'kinder';
      W.push({ fx: 1, p: pl, s: am ? J.s : J.e - .05, d: .05, e: '🧒', tx: '🧒 ' + (am ? nur ? tr('отводит ребёнка в сад', 'is taking the child to nursery') : tr('отводит ребёнка в школу', 'is taking the child to school') : nur ? tr('забирает ребёнка из сада', 'is fetching the child from nursery') : tr('забирает ребёнка из школы', 'is fetching the child from school')), pose: 0, w: { sp: E.sp, lag: 0 }, hb: am, hm1: !am, esc: 1 });
    }
    // the outing of the family at a weekend (Folk.fam): everybody of the household, at the pace of the slowest; at a picnic they sit round the blanket
    const fm = this.fam(P, hh, D, wd);
    if (fm) { const n = hh.mem.length, i = hh.mem.indexOf(ag), a = i / n * TAU, w = { sp: hh.sp, lag: i * 2.4 };
      if (fm.q) W.push({ fx: 1, p: { x: fm.q.x, z: fm.q.z, snap: 1, nm: fm.q.nm, ring: [Math.sin(a) * 4.8, Math.cos(a) * 3.3], fy: a + Math.PI, rug: !i }, s: fm.s, d: fm.d, e: '🧺', tx: '🧺 ' + tr('на пикнике с семьёй', 'is having a picnic with the family'), w, hb: 1, pose: 4 });
      else { W.push({ fx: 1, p: fm.pl, s: fm.s, d: fm.d, e: '👨‍👩‍👧', tx: '👨‍👩‍👧 ' + tr('гуляет всей семьёй', 'is out with the family'), w, hb: 1 }); if (fm.p2) W.push({ fx: 1, p: fm.p2, s: fm.s2, d: fm.d2, e: VENUES[fm.p2.sh.kind].e, tx: VENUES[fm.p2.sh.kind].e + ' ' + tr('с семьёй', 'with the family'), sit: 1, w }); } }
    const pr = !kid || ag.age > 11 ? this.pair(P, hh, D, wd) : null; if (pr && (pr.a === ag || pr.b === ag)) W.push(Object.assign({ w: { sp: pr.sp, lag: pr.b === ag ? 3.6 : 0 } }, pr.w));   // for the groceries together
    const tot = kid && ag.age < 8;   // a small kid does not walk the town alone: the family walk, and playing by the house
    if (!tot) for (const f of ag.fr) { const m = this.meet(P, ag, f, D, wd); if (m && !(f.role === 'k' && f.age < 8)) W.push(m); }
    if (typeof Train !== 'undefined') { const t = Train.plan(P, ag, D, wd); if (t) W.push(t); }   // a day in the next town by train (79_train.js)
    const eve = this.eve(ag.role), F = []; for (const w of W) if (w.s + w.d <= eve + .01 && !F.some(f => f.s + f.d > w.s + .01 && w.s + w.d > f.s + .01)) F.push(w);
    return ag.ap = { D, wd, we, kid, tot, drv, bk, sp, tt, W, F };
  },
  // is the person free from hour s to hour t of day D for one more fixed thing (a game of the town, 79_sport.js)? The answer the arbiter
  // gives such a wish: whoever is invited to a game comes to it
  free(P, ag, D, s, t) { if (t > this.eve(ag.role) + .01) return false; for (const f of this.appts(P, ag, D).F) if (f.s + f.d > s + .01 && t > f.s + .01) return false; return true; },
  day(P, ag, D) {
    if (ag.day && ag.day.D === D) return ag.day;
    const ap = this.appts(P, ag, D), { wd, we, kid, tot, drv, bk, sp, tt } = ap, hh = ag.hh, home = hh.pl, W = ap.W.slice();
    if (!tot && typeof Sport !== 'undefined') Sport.wish(P, ag, D, W);   // the games of the day: football in the yard, badminton in the meadow… (79_sport.js)
    let n = 0;
    for (const id in FOLK_DO) {
      const r = FOLK_DO[id]; n++;
      if ((r.hob || r.of) && !ag.hob.includes(r.of || id) || (r.dog && !hh.dog) || !r.who.includes(ag.role) || (tot && id !== 'play')) continue;
      if (id === 'food' && this.pair(P, hh, D, wd)) continue;   // two of the household go for the groceries together today
      const R = this.R((r.hh ? hh : ag).seed, 100 + n, D); let p = r.per ? 1 / r.per : 1; if (we && r.we) p *= r.we;
      if (!r.hh) { if (r.t) p *= .5 + ag[r.t]; if (r.old && ag.role === 'o') p *= r.old; if (r.kid && kid) p *= r.kid; }
      if (R() >= p) continue;
      if (r.hh) { const L = hh.mem.filter(m => r.who.includes(m.role) && (m.role !== 'k' || m.age > 9)); if (L[R.int(0, L.length - 1)] !== ag) continue; }   // an errand of the household: one of them goes
      const pl = this.spot(P, ag, tot ? 'yard' : r.at, this.R(ag.seed, 200 + n, D), wd, D); if (!pl) continue;
      const T0 = pl.sh ? VENUES[pl.sh.kind].h : pl.hr || [0, 99], T = pl.sh && pl.hr ? [Math.max(T0[0], pl.hr[0]), Math.min(T0[1], pl.hr[1])] : T0, d = R.range(r.d[0], r.d[1]);
      W.push({ id, p: pl, h0: Math.max(r.h[0], T[0] + .05), h1: Math.min(r.h[1], T[1] - d - .1), d, pri: r.pri + R() * .9, e: r.e, tx: r.e + ' ' + r.n, sit: r.sit, bag: r.bag, pose: r.pose,
        w: r.dog || r.run ? { dog: r.dog, sp: r.run ? ag.sp * r.run : 0 } : null, hb: r.dog || r.run });
    }
    // fixed things first, then by priority; a wish takes the first gap of the day where it fits with the walk there and the walk on
    let up = ag.wake; for (const w of W) if (w.fx) up = Math.min(up, Math.max(7.02, w.s - tt(home, w.p, w.w && w.w.sp) * 1.1 - .05));   // an early shift gets one out of bed earlier
    const B = [{ t: up, p: home }, { s: W.some(w => w.id && (FOLK_DO[w.id] || 0).late) ? 22.9 : this.eve(ag.role), p: home }]; let extra = 2 + (ag.go * 4 | 0);   // (a run after dark: home later)
    W.forEach((w, i) => w.o = i); W.sort((a, b) => (b.fx | 0) - (a.fx | 0) || (b.pri || 0) - (a.pri || 0) || a.o - b.o);
    for (const w of W) {
      if (!w.fx && w.pri < 5 && extra <= 0) continue;
      for (let i = 0; i + 1 < B.length; i++) {
        const a = B[i], b = B[i + 1];
        if (w.fx) { if (a.t > w.s + .01) break; if (w.s + w.d > b.s + .01) continue; w.t = w.s + w.d; }
        else { const v = w.w && w.w.sp, bv = b.w && b.w.sp, s = Math.max(w.h0, a.t + ((w.hb || a.hm1) && a.p !== home ? tt(a.p, home, a.hm1 && (a.w2 || a.w || 0).sp) + .1 + tt(home, w.p, v) : tt(a.p, w.p, v))); if (s > w.h1) break; if (s + w.d + (b.hb && b.fx && b.p !== home ? tt(w.p, home, v) + .12 + tt(home, b.p, bv) * 1.1 : w.hb && b.p !== home ? tt(w.p, home, v) + .1 + tt(home, b.p) : tt(w.p, b.p)) > b.s) continue; w.s = s; w.t = s + w.d; if (w.pri < 5) extra--; }
        B.splice(i + 1, 0, w); break;
      }
    }
    // the visits in order; between two of them the person goes home if there is time to stay there (always before and after a walk with the dog or a run,
    // sooner with a bag in the hand), and leaves every place just in time for the next one
    const V = []; let c = 0;
    for (let i = 1; i < B.length; i++) {
      const a = B[i - 1], b = B[i], last = i === B.length - 1;
      if (i > 1 && !last && a.p !== home && b.p !== home) { const aw = a.w2 || a.w, t1 = a.t + tt(a.p, home, aw && aw.sp), t2 = Math.max(t1 + .08, b.s - tt(home, b.p, b.w && b.w.sp) * 1.1 - .02); if (a.hb && !a.fx || b.hb || a.hm1 || t2 - t1 > (c ? .2 : .6)) V.push({ p: home, s: t1, t: t2, dep: a.t, hm: 1, e: '🏡', tx: '🏡 ' + tr('дома', 'at home'), c, w: aw }); }
      const pr = V.length ? V[V.length - 1] : B[0], v = last ? { p: home, t: 99, hm: 1, e: '🏡', tx: '🏡 ' + tr('дома', 'at home'), w: pr.w2 || pr.w } : b, from = b.hb && b.fx && pr.p.yard ? home : pr.p;   // (from: whoever leaves with somebody leaves from the door, not from the yard)
      if (pr.p === home || pr.p.yard) c = 0; v.c = c;   // c: the colour of the bag carried on the way there (bought earlier, not yet brought home)
      v.dep = last ? pr.t : Math.max(pr.t, b.s - tt(from, b.p, b.w && b.w.sp) * 1.1 - .02); if (last) v.s = v.dep + tt(pr.p, home);
      v.e0 = pr.hm ? Math.min(pr.t, pr.s + .08) : i === 1 && b.fx ? Math.min(pr.t, 7.02) : pr.t;   // the earliest one could leave for it (somebody who drives may have to: Folk.carDay)
      if (v.cb) v.c = v.cb; if (v.bag && v.p.sh) c = VENUES[v.p.sh.kind].c;
      V.push(v);
    }
    if (kid && !bk && ag.age > 5) for (let i = 0; i < V.length; i++) if (!V[i].w && hash2(ag.seed % 65521, D * 31 + i, 83) < .35) V[i].w = { sp: sp * 1.7 };   // kids run some of their ways (the plan counts the quicker pace)
    if (drv) this.carDay(P, ag, V, tt);   // which legs of the day are driven (77_folk_cars.js)
    ag.day = { D, wd, V, sp, bk, k: 0 };
    // (and where each car stands: the stalls of the town are given out for the whole day at once, before anybody looks at a leg, so a
    // round that finds no stall is walked from its first step; a day made anew gets its stalls anew)
    if (drv) this.pooled(P, ag, D);
    return ag.day;
  },

  // ---- 4. the way along the streets ----
  // The walking grid of a settlement: one node is 2×2 cells. cost × 10 of stepping on it (0 — no way): sidewalks, squares and paths 10, a zebra crossing 11,
  // grass 13, a yard 22, a road 90 where there are sidewalks. Anything that stands on the ground (benches, lamps, fences, fountains, trees) is a wall.
  // the working memory of a search (cost so far, where from, the stamp of the search that wrote the cell): one for every town, as large
  // as the largest grid searched. It was 12 bytes a cell kept with every plan (7-9 MB on the page after a flight over a few towns),
  // though one search runs at a time and a stamp tells its cells from the ones left by any other
  sc: { n: 0, g: null, from: null, st: null, stamp: 0 },
  scr(n) { const s = this.sc; if (n > s.n) { s.n = n; s.g = new Float32Array(n); s.from = new Int32Array(n); s.st = new Uint32Array(n); s.stamp = 0; } s.stamp++; return s; },
  nav(P) {
    if (P.nav) return P.nav;
    const S = P.S, W = (S + 1) >> 1, m = P.m, c = new Uint8Array(W * W), ob = new Uint8Array(W * W), rd = P.sw ? 90 : 12, CO = [24, rd, 10, 10, rd, 10, 40, 40, 13, 0, 22, 0, 13];
    const block = (x, z) => { x -= P.ox; z -= P.oz; if (x >= 0 && z >= 0 && x < S && z < S) ob[(z >> 1) * W + (x >> 1)] = 1; };
    for (const b of P.boxes) if (b[4] >= 1 && b[1] <= 7 && b[3] - b[0] < 40 && b[5] - b[2] < 40) for (let z = b[2]; z <= b[5]; z++) for (let x = b[0]; x <= b[3]; x++) block(x, z);
    for (const t of P.trees) block(t.x, t.z);
    // the inside of every building that stands on the ground is a wall, whatever its lot is painted (a gas station stands on asphalt);
    // open volumes on posts (arcades, porches) and the far block of a car park are walked through
    const inb = new Uint8Array(S * S);
    for (const b of P.bld) for (const v of b.vols) { if (v.y0 >= 9 || v.lo || (v.F && v.F.pr)) continue; for (let z = Math.max(0, v.z0 + 1 - P.oz); z < Math.min(S, v.z1 - P.oz); z++) inb.fill(1, z * S + Math.max(0, v.x0 + 1 - P.ox), z * S + Math.max(0, Math.min(S, v.x1 - P.ox))); }
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
      const q = z * W + x; if (ob[q]) continue; let v = 255, free = 0;
      for (let k = 0; k < 4; k++) { const i = Math.min(S - 1, 2 * z + (k >> 1)) * S + Math.min(S - 1, 2 * x + (k & 1)), t = inb[i] ? 0 : CO[m[i]] || 0; if (t) { free++; if (t < v) v = t; } }
      c[q] = free > 1 ? v : 0;
    }
    { // room to pass: a node next to a wall, a fence, a bench or a tree costs more, and one two nodes away a little more, so the ways keep
      // a step or two off them instead of scraping along (where there is no other room, a sidewalk along a house, they still go there)
      const near = new Uint8Array(W * W);
      for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) if (!c[z * W + x]) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= W) continue; const k = Math.max(Math.abs(dx), Math.abs(dz)), q = Z * W + X; if (c[q] && (!near[q] || k < near[q])) near[q] = k;
      }
      for (let q = 0; q < W * W; q++) if (near[q] && c[q] < 90) c[q] = Math.min(89, c[q] + (near[q] === 1 ? 12 : 4));
    }
    for (const zb of P.zeb || []) for (let d = -zb[4]; d <= zb[4]; d++) for (let a = -2; a <= 2; a++) { const x = Math.round(zb[0] + zb[2] * a - zb[3] * d - P.ox) >> 1, z = Math.round(zb[1] + zb[3] * a + zb[2] * d - P.oz) >> 1, q = z * W + x; if (x >= 0 && z >= 0 && x < W && z < W && c[q] === 90) c[q] = 11; }
    const open = (x, z) => { const q = (Math.floor(z - P.oz) >> 1) * W + (Math.floor(x - P.ox) >> 1); if (q >= 0 && q < c.length && !c[q] && m[Math.floor(z - P.oz) * S + Math.floor(x - P.ox)] !== SM.BLD) c[q] = 22; };
    for (const h of P.homes) open(h.x, h.z); for (const sh of P.shops) open(sh.x, sh.z);
    if (typeof Fest !== 'undefined') Fest.onNav(P, { W, c });   // street-food carts are walls from the first route on (79_fest.js)
    { // a pocket of a few cells shut in by things (the inside of a well's rim) is no place to walk to: the nearest node of a walk must not land there
      const dr = new Uint8Array(W * W), at = (x, z) => { const q = (Math.floor(z - P.oz) >> 1) * W + (Math.floor(x - P.ox) >> 1); if (q >= 0 && q < dr.length) dr[q] = 1; };
      for (const h of P.homes) at(h.x, h.z); for (const sh of P.shops) at(sh.x, sh.z);
      const seen = new Uint8Array(W * W), st = [], cells = [];
      for (let q0 = 0; q0 < W * W; q0++) {
        if (!c[q0] || seen[q0]) continue; seen[q0] = 1; st.push(q0); cells.length = 0; let door = 0;
        while (st.length) { const q = st.pop(); if (cells.length < 9) cells.push(q); door |= dr[q]; const x = q % W, z = (q / W) | 0;
          for (let k = 0; k < 4; k++) { const X = x + (k === 0) - (k === 1), Z = z + (k === 2) - (k === 3); if (X < 0 || Z < 0 || X >= W || Z >= W) continue; const r = Z * W + X; if (c[r] && !seen[r]) { seen[r] = 1; st.push(r); } } }
        if (!door && cells.length < 9) for (const q of cells) c[q] = 0;
      }
    }
    return P.nav = { W, c };
  },
  // the walkable node nearest to a point (a point of a walk may fall deep inside a big building, a church or a barn: the ring grows
  // up to 48 cells, so the way ends at its wall instead of running straight through it)
  snap(P, nv, x, z) {
    const W = nv.W, c = nv.c, cx = Math.floor(x - P.ox) >> 1, cz = Math.floor(z - P.oz) >> 1; let best = -1, bd = 1e9;
    for (let r = 0; r <= 24 && best < 0; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;   // the ring only: the inner ones were looked at already
      const ix = cx + dx, iz = cz + dz; if (ix < 0 || iz < 0 || ix >= W || iz >= W || !c[iz * W + ix]) continue;
      const d = (ix * 2 + 1 + P.ox - x) ** 2 + (iz * 2 + 1 + P.oz - z) ** 2; if (d < bd) { bd = d; best = iz * W + ix; }
    }
    return best;
  },
  // the point of a node to walk through: the middle of its cheapest cells (so a narrow sidewalk is walked along its own middle, not along the kerb)
  rep(P, nv, n) {
    const W = nv.W, S = P.S, m = P.m, x = n % W, z = (n / W) | 0, rd = P.sw ? 90 : 12, CO = [24, rd, 10, 10, rd, 10, 40, 40, 13, 0, 22, 0, 13]; let sx = 0, sz = 0, k = 0, v = 255;
    for (let i = 0; i < 4; i++) { const X = Math.min(S - 1, 2 * x + (i & 1)), Z = Math.min(S - 1, 2 * z + (i >> 1)), t = CO[m[Z * S + X]] || 0; if (!t || t > v) continue; if (t < v) { v = t; sx = sz = k = 0; } sx += X + .5; sz += Z + .5; k++; }
    return k ? [sx / k + P.ox, sz / k + P.oz] : [2 * x + 1 + P.ox, 2 * z + 1 + P.oz];
  },
  // the way from place A to place B: { p: [x, z, …], L: the length walked at every point, len } (null — no way, undefined — not computed yet: a few are found per frame)
  route(P, A, B) {
    const key = A.x + ',' + A.z + ',' + B.x + ',' + B.z; let r = this.rc.get(key); if (r !== undefined) return r;
    if (this.budget <= 0) return undefined; this.budget--;
    const nv = this.nav(P), W = nv.W, c = nv.c, sc = this.scr(W * W), g = sc.g, from = sc.from, st = sc.st, a = this.snap(P, nv, A.x, A.z), b = this.snap(P, nv, B.x, B.z), stamp = sc.stamp;
    r = null;
    if (a >= 0 && b >= 0) {
      const bx = b % W, bz = (b / W) | 0, heap = [a], hk = [0]; g[a] = 0; from[a] = -1; st[a] = stamp;
      const push = (n, k) => { let i = heap.length; heap.push(n); hk.push(k); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = n; hk[i] = k; };
      const pop = () => { const top = heap[0], n = heap.pop(), k = hk.pop(), len = heap.length; if (len) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= len) break; if (q + 1 < len && hk[q + 1] < hk[q]) q++; if (hk[q] >= k) break; heap[i] = heap[q]; hk[i] = hk[q]; i = q; } heap[i] = n; hk[i] = k; } return top; };
      let found = false;
      for (let it = 0; heap.length && it < 250000; it++) {   // a big school or a station is a wall: the way round it may search most of a city
        const n = pop(); if (n === b) { found = true; break; }
        const nx = n % W, nz = (n / W) | 0, gn = g[n];
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue; const x = nx + dx, z = nz + dz; if (x < 0 || z < 0 || x >= W || z >= W) continue;
          const q = z * W + x, cq = c[q]; if (!cq || (dx && dz && (!c[nz * W + x] || !c[z * W + nx]))) continue;   // no cutting of corners
          const ng = Math.fround(gn + cq * (dx && dz ? 1.414 : 1));
          if (st[q] === stamp && g[q] <= ng) continue; st[q] = stamp; g[q] = ng; from[q] = n;
          const hx = Math.abs(x - bx), hz = Math.abs(z - bz); push(q, ng + 13 * (Math.max(hx, hz) + .414 * Math.min(hx, hz)));   // a greedy estimate: the way may be a little longer, the search is much shorter
        }
      }
      if (found) {
        const N = []; for (let n = b; n >= 0; n = from[n]) N.push(n); N.reverse();
        // straighten: a point is dropped while the straight line past it stays on ground that is no worse than the way itself
        const pts = N.map(n => this.rep(P, nv, n)), los = (i, j) => {
          const p = pts[i], q = pts[j], lim = Math.max(c[N[i]], c[N[j]], 13), k = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]));
          for (let t = 1; t < k; t++) { const v = c[(Math.floor(p[1] + (q[1] - p[1]) * t / k - P.oz) >> 1) * W + (Math.floor(p[0] + (q[0] - p[0]) * t / k - P.ox) >> 1)]; if (!v || v > lim) return false; }
          return true;
        };
        const o = A.snap ? [pts[0][0], pts[0][1]] : [A.x, A.z]; for (let i = 0; i < N.length - 1;) { let j = i + 1; while (j + 1 < N.length && j - i < 40 && los(i, j + 1)) j++; o.push(pts[j][0], pts[j][1]); i = j; }
        if (!B.snap) o.push(B.x, B.z); else if (o.length < 4) o.push(pts[N.length - 1][0], pts[N.length - 1][1]);
        const L = new Float32Array(o.length >> 1); for (let i = 2; i < o.length; i += 2) L[i >> 1] = L[(i >> 1) - 1] + Math.hypot(o[i] - o[i - 2], o[i + 1] - o[i - 1]);
        r = { p: o, L, len: L[L.length - 1] };
      }
    }
    if (!r) {   // no way found: straight there, between the same end points a found way would have (a place that snaps to the grid is left from where the way to it ended)
      const pa = A.snap && a >= 0 ? this.rep(P, nv, a) : [A.x, A.z], pb = B.snap && b >= 0 ? this.rep(P, nv, b) : [B.x, B.z], len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
      r = { p: [pa[0], pa[1], pb[0], pb[1]], L: new Float32Array([0, len]), len, bad: 1 };
    }
    if (this.rc.size > 600) this.rc.delete(this.rc.keys().next().value);
    this.rc.set(key, r); return r;
  },
  // the point of a way after d cells of it
  along(r, d, o, ox, oz) {
    const L = r.L, p = r.p; let lo = 1, hi = L.length - 1; d = clamp(d, 0, r.len);
    while (lo < hi) { const m = (lo + hi) >> 1; if (L[m] < d) lo = m + 1; else hi = m; }
    const a = lo - 1, f = (d - L[a]) / Math.max(1e-6, L[lo] - L[a]), e = Math.min(1, d / 3, (r.len - d) / 3);   // the personal side step fades out at both ends
    o.x = p[a * 2] + (p[lo * 2] - p[a * 2]) * f + ox * e; o.z = p[a * 2 + 1] + (p[lo * 2 + 1] - p[a * 2 + 1]) * f + oz * e; o.yaw = Math.atan2(p[lo * 2] - p[a * 2], p[lo * 2 + 1] - p[a * 2 + 1]);
  },

  // ---- 5. the moment: where a resident is at hour h of day D ----
  // null — at home or indoors out of sight, or far from the point `near`; undefined — the way is not computed yet
  state(P, ag, D, h, near) {
    const day = this.day(P, ag, D), V = day.V; let k = day.k;
    if (h < V[0].dep) return null;
    if (k >= V.length || V[k].dep > h) k = 0; while (k + 1 < V.length && V[k + 1].dep <= h) k++;
    if (near) { const A = k ? V[k - 1].p : ag.hh.pl, B = V[k].p, d = Math.hypot((A.x + B.x) / 2 - near.x, (A.z + B.z) / 2 - near.z); if (d > this.Rv + 120 + Math.hypot(A.x - B.x, A.z - B.z) * .75) return null; }
    let ed; for (;; k--) { ed = this.left(P, ag, day, k); if (ed === undefined) return undefined; if (ed <= h || !k) break; }   // running late: still on the way to the place before
    day.k = k;
    const v = V[k], A = k ? V[k - 1].p : ag.hh.pl, B = v.p, o = this._o;
    const tp = this.trip(P, ag, day, k); if (!tp) return undefined;
    const r = tp.r, w = v.w || null, sp = tp.sp, lag = tp.lag, dist = (h - ed) * sp - lag;
    o.v = v; o.k = k; o.r = r; o.dist = dist; o.w = w; o.pose = 0; o.rx = null; o.seat = o.seats = null; o.go = 0; o.lr = 0; o.bike = day.bk && !w && !tp.car; o.carry = v.c; o.dog = w && w.dog; o.drv = 0;
    if (tp.car) {   // a driven leg: on foot to the car, the drive, on foot from the stall
      const t = h - ed;
      if (t < tp.t1) { o.r = tp.r1; o.dist = t * sp; this.along(tp.r1, o.dist, o, ag.ox, ag.oz); o.move = t > 0 ? 1 : 0; o.go = 1; return o; }
      if (t < tp.t1 + tp.t2) { o.drv = 1; o.r = null; o.bt = (t - tp.t1) * HOUR_S; o.bd = tp.r2.dur; Urban.at2(tp.r2, o.bt, o); o.move = 0; o.go = 1; o.carry = 0; return o; }
      if (t < tp.dur) { o.r = tp.r3; o.dist = (t - tp.t1 - tp.t2) * sp; this.along(tp.r3, o.dist, o, ag.ox, ag.oz); o.move = 1; o.go = 1; return o; }
      o.r = tp.r3;
    } else if (dist < r.len) { this.along(r, dist, o, ag.ox, ag.oz); o.move = dist > 0 ? 1 : 0; o.go = 1; return o; }
    if (B.home || B.rl) return null;   // at home; in the station hall or away by train (Train gives the body there)
    o.move = 0; const t0 = ed + tp.dur, t1 = k + 1 < V.length ? this.left(P, ag, day, k + 1) : 99, sh = B.sh;
    if (sh) { if (sh.v.y0) return null; this.inside(P, ag, v, t0, t1, h, o); }   // a house on stilts: gone inside
    else if (B.game) return Sport.at(B.game, B.slot, ag, D, t0, t1, h, o, B);   // in a game: where its simulation has this player (79_sport.js)
    else if (B.seat) { o.x = B.x; o.z = B.z; o.yaw = B.seat.yaw; o.pose = 2; }
    else if (B.lp && v.id && FOLK_DO[v.id] && FOLK_DO[v.id].st) { o.x = B.x; o.z = B.z; o.yaw = (ag.seed % 628) / 100; }   // a kite, chalk, exercises: at one point of the walk
    else if (B.lp) {   // round and round the walk at a strolling pace (running games: faster), whole rounds that fit the stay; a short stay: halfway out and back
      const lp = B.lp, stay = Math.max(.01, t1 - t0), u = clamp(h - t0, 0, stay), v0 = ag.sp * .6 * ((v.id && FOLK_DO[v.id] && FOLK_DO[v.id].lr) || 1), n = Math.round(stay * v0 / lp.len), half = u > stay / 2;
      const d = n >= 1 ? u / stay * n * lp.len : (half ? stay - u : u) * v0;
      Plaza.lpt(lp, B.u + d, o); if (n < 1 && half) o.yaw += Math.PI;
      o.move = u > 0 && u < stay ? 1 : 0; o.go = 1; o.bike = 0; o.r = null; o.lr = (v.id && FOLK_DO[v.id] && FOLK_DO[v.id].lr) || 0; return o;
    }
    else { const rr = o.r, e = rr.p.length - 2; o.x = rr.p[e]; o.z = rr.p[e + 1]; o.yaw = B.fy != null ? B.fy : (ag.seed % 628) / 100; o.pose = v.pose | 0; if (B.ring) { o.rx = o.x; o.rz = o.z; o.x += B.ring[0]; o.z += B.ring[1]; } }   // (a picnic: round the blanket, facing it)
    return o;
  },
  // when the person really leaves for visit k: as planned, or later if the way to the place before took longer than the plan thought
  // (the plan measures distances as the crow flies; the real way is looked at only where it could matter). undefined — a way is not computed yet
  left(P, ag, day, k) {
    const V = day.V, v = V[k]; if (v.ed != null) return v.ed; if (!k) return v.ed = v.dep;
    const pd = this.left(P, ag, day, k - 1); if (pd === undefined) return undefined;
    const a = V[k - 1], A = k > 1 ? V[k - 2].p : ag.hh.pl, w = a.w, sp = (w && w.sp) || day.sp, lag = (w && w.lag) || 0;
    const stay = Math.min(a.t - a.s, a.p.sh ? .16 : .08);   // however late, one stays at least this long
    // a guess without the way: a way in town is rarely over 4 times the straight line (round a block whose front faces a narrow gap), but
    // it can be (a bench behind a block: 5 times, build 443), so the guess is never kept: once the way is known the answer is exact
    if (!a.tp && pd + (a.car ? this.carMax(ag, a, A) : (Math.hypot(A.x - a.p.x, A.z - a.p.z) * 4.2 + lag + 8) / sp) + stay <= v.dep) return v.dep;
    const tp = this.trip(P, ag, day, k - 1); if (!tp) return undefined;
    return v.ed = Math.max(v.dep, pd + tp.dur + stay);
  },
  // the way of visit k as a whole: on foot { r, sp, lag, dur }, or by car (Folk.carTrip). undefined — a way is not computed yet
  trip(P, ag, day, k) {
    const V = day.V, v = V[k]; if (v.tp) return v.tp;
    if (v.car) return this.carTrip(P, ag, day, k);
    const A = k ? V[k - 1].p : ag.hh.pl, r = v.r || (v.r = this.route(P, A, v.p)); if (!r) return undefined;
    const w = v.w, sp = (w && w.sp) || day.sp, lag = (w && w.lag) || 0; return v.tp = { r, sp, lag, dur: (r.len + lag) / sp };
  },
  // inside a venue: from the door to the spots and back, squeezed exactly into the stay [t0, t1] (so the person leaves on time whatever the room looks like)
  inside(P, ag, v, t0, t1, h, o) {
    const sh = v.p.sh; let N = v.N;
    if (!N) {
      const inn = sh.inn || (sh.inn = Venue.inner(P, sh)), sp = inn.spots, R = RNG((ag.seed ^ Math.imul((v.s * 1000) | 0, 0x9e3779b1)) >>> 0), J = ag.job; N = v.N = [];
      const add = (x, z, w, yaw, pose, q, ls) => { const p = N[N.length - 1]; N.push({ x, z, w, yaw, pose, q, ls, l: p ? Math.hypot(x - p.x, z - p.z) : 0 }); };
      const go = (q, w, pose, ls) => { for (const c of q.via) add(c[0], c[1], 0, 0, 0); add(q.x, q.z, w, q.yaw, pose, pose === 2 ? q : null, ls); for (let i = q.via.length - 1; i >= 0; i--) add(q.via[i][0], q.via[i][1], 0, 0, 0); };
      const pick = (L, i) => L && L.length ? L[i % L.length] : null;
      // a guest of a café with a terrace sits outside on about half of the daytime visits (the choice is the person's and the hour's, never the weather's:
      // the day must be the same on every device). The order is taken at the counter first, then the way goes back out through the door
      const ter = v.sit && !v.job && sp.out.length && t0 > 8 && t0 < 21 && hash2(ag.seed, (v.s * 1000) | 0, 77) < .55;
      add(v.p.x, v.p.z, 0, 0, 0);
      if (ter) { if (sp.queue.length && v.id) { add(inn.door[0], inn.door[1], 0, 0, 0); go(sp.queue[0], .15, 0); add(inn.door[0], inn.door[1], 0, 0, 0); add(v.p.x, v.p.z, 0, 0, 0); } go(pick(sp.out, v.si != null ? v.si : R.int(0, 99)), 1, 2, sp.out); add(v.p.x, v.p.z, 0, 0, 0); }
      else add(inn.door[0], inn.door[1], .001, 0, 0);
      if (ter) ;
      else if (v.job && J.k === 'staff' && J.n > 0 && sh.kind === 'office' && sp.sit.length) go(pick(sp.sit, J.n - 1), 1, 2);   // at a desk
      else if (v.job && J.k === 'staff' && J.n > 0 && sh.kind === 'works' && sp.browse.length) go(pick(sp.browse, J.n - 1), 1, 3);   // at the bench
      else if (v.job && J.k === 'staff') { const n = v.pn != null ? v.pn : J.n, q = (n < sp.staff.length ? sp.staff[n] : pick(sp.browse, n)) || pick(sp.staff, n) || pick(sp.queue, 0); if (q) go(q, 1, 3); }   // at the post of the day; a post beyond the staff spots walks the hall
      else if (v.job && J.k === 'mail') { const q = pick(sp.staff, 1) || pick(sp.queue, 0); if (q) go(q, 1, 3); }
      else if (v.job) { const q = pick(J.k === 'kinder' && sp.lie ? sp.lie : sp.sit, ag.i) || pick(sp.browse, ag.i); if (q) go(q, 1, q === pick(sp.browse, ag.i) ? 1 : 2); }
      else if (v.sit && sp.sit.length) { if (sp.queue.length && v.id) go(sp.queue[0], .15, 0); go(pick(sp.sit, v.si != null ? v.si : R.int(0, 99)), 1, 2, sp.sit); }
      else { for (let k = 0, n = sp.browse.length ? R.int(1, sh.kind === 'market' ? 3 : 2) : 0; k < n; k++) go(R.pick(sp.browse), 1, 1); if (sp.queue.length) go(sp.queue[R.int(0, Math.min(2, sp.queue.length - 1))], .7, 0); }
      if (!ter) { add(inn.door[0], inn.door[1], 0, 0, 0); add(v.p.x, v.p.z, 0, 0, 0); }
      N.L = 0; N.Wt = 0; for (const n of N) { N.L += n.l; N.Wt += n.w; }
      if (N.L / ag.sp > (t1 - t0) * .7) { N.length = 2; N[1].w = 1; add(v.p.x, v.p.z, 0, 0, 0); N.L = 2 * N[1].l; N.Wt = 1; }   // came too late to go round the place: a look from the door
    }
    const stay = Math.max(.01, t1 - t0), wk = Math.min(N.L / ag.sp, stay * .7), wt = stay - wk, u = clamp(h - t0, 0, stay); let t = 0;
    for (let i = 0; i < N.length; i++) {
      const n = N[i], ta = t + n.l / N.L * wk, td = ta + n.w / N.Wt * wt;
      if (u < ta) { const p = N[i - 1], f = (u - t) / Math.max(1e-6, ta - t); o.x = p.x + (n.x - p.x) * f; o.z = p.z + (n.z - p.z) * f; o.yaw = Math.atan2(n.x - p.x, n.z - p.z); o.move = 1; return; }
      if (u <= td || i === N.length - 1) { o.x = n.x; o.z = n.z; o.yaw = n.w > .01 ? n.yaw : o.yaw || 0; o.pose = n.pose; o.seat = n.q; o.seats = n.ls; return; }
      t = td;
    }
  },
  // where to look for a person who has no body now (at home, or far away): the place they are at or are heading to
  where(P, ag) { const fk = FarmFolk.busy(P, ag), fa = fk && FarmFolk.at(fk); if (fa) return [fa[0], fa[1], 0]; const st = this.state(P, ag, this.dayN(), Life.h); if (st) return [st.x, st.z, 0]; const day = ag.day, p = st === undefined ? day.V[day.k].p : Life.h < day.V[0].dep ? ag.hh.pl : day.V[day.k].p; return [p.x, p.z, 1]; },
  // what a person is doing now, in words
  say(P, ag) {
    const b = this.act.get(ag.i); if (b && b.re && b.re.tx) return b.re.tx;   // busy with something that happened (79_evt.js)
    const fk = FarmFolk.busy(P, ag); if (fk) return FarmFolk.say(fk) + ' · ' + this.plName(ag.job.pl || ag.hh.pl);   // at the wheel of a machine of the fields (79_farm_folk.js)
    const D = this.dayN(), h = Life.h, day = this.day(P, ag, D), V = day.V; if (h < V[0].dep) return (h < 6.5 || h > 21 ? '😴 ' + tr('спит', 'is asleep') : '🏡 ' + tr('дома', 'is at home')) + ' · ' + this.plName(ag.hh.pl);
    let k = 0; while (k + 1 < V.length && V[k + 1].dep <= h) k++; const v = V[k], r = v.r, w = v.w, A = k ? V[k - 1].p : ag.hh.pl; if (v.car) { const q = this.carSay(ag, v, h); if (q) return q; } const there = v.car || (h - v.dep) * ((w && w.sp) || day.sp) - ((w && w.lag) || 0) >= (r ? r.len : Math.hypot(A.x - v.p.x, A.z - v.p.z) * 1.3), nm = this.plName(v.p);
    if (there) return v.hm ? (h > 21 ? '😴 ' + tr('спит', 'is asleep') : v.tx) + ' · ' + nm : v.tx + (nm ? ' · ' + nm : '');
    return (v.hm ? (v.c ? '🛍️ ' + tr('несёт покупки домой', 'is carrying the shopping home') : '🏡 ' + tr('идёт домой', 'is going home')) : (day.bk && !w ? '🚲 ' + tr('едет: ', 'is cycling: ') : w && w.dog ? '🐕 ' + tr('идёт с собакой: ', 'is walking the dog: ') : '➡️ ' + tr('идёт: ', 'is on the way: ')) + (nm || v.tx)) + (v.hm ? '' : ' · ' + tr('к {0}', 'by {0}', this.hm(v.s)));
  },

  // ---- 6. bodies, things and companions ----
  body(ag, x, z, D) {
    const R = RNG(ag.seed), c = Life.person(R, ag.role, ag.sex, R.pick(TOWN_COL.skin), x, z); if (!c) return null;
    c.folk = 1; c.ag = ag; c.name = ag.full;
    const J = ag.job, uni = J.k === 'staff' && FOLK_UNI[J.sh.kind]; if (uni && this.works(ag, ((D % 7) + 7) % 7)) { c.inst.slots[2][0] = uni; instColors(c.inst); }   // the work clothes
    return c;
  },
  prop(id, c, col) { const it = Town.it(id); if (!it) return null; const sl = defSlots(it); if (col) sl[0][0] = col; const o = Town.make(it, sl, c.x, c.y, c.z, c.yaw); o.of = c; o.folk = 1; o.veh = it.veh || TOWN_VEH[id] || {}; return o; },
  place(c, st, y, dt) {
    const ag = c.ag, ride = st.bike && st.go, hip = c.inst.hip; c.hide = 0; c.gu = null;
    if (st.drv) return this.seatIn(c, st, y, dt);
    // where the day puts the person, plus the step aside they took to let somebody pass (Nav.crowd); the step fades when the way is clear again
    const fade = dt < 0 ? 0 : Math.max(0, 1 - dt * 1.6); c.px = (c.px || 0) * fade; c.pz = (c.pz || 0) * fade; c.mob = st.go && st.move ? 1 : 0;
    c.x = st.x + c.px; c.z = st.z + c.pz; c.yaw = dt < 0 ? st.yaw : _turn(c.yaw, st.yaw, dt * 9); c.gait += ((st.move && !ride ? 1 : 0) - c.gait) * Math.min(1, dt < 0 ? 1 : dt * 9);
    c.inst.legs = ride ? 2 : st.pose === 2 || st.pose === 4 ? 6 : 0; c.inst.arms = ride ? 4 : st.pose === 1 ? 3 : st.pose === 2 || st.pose === 4 ? 2 : st.pose === 3 ? 1 : st.dog ? 6 : st.carry ? 7 : 0;
    c.y = Boom.sink(c, c.x, c.z, y, dt) + (ride ? (TOWN_VEH.bicycle.hip - hip) / 4 : st.pose === 2 ? (8 - hip) / 4 : st.pose === 4 ? (2 - hip) / 4 : 0); c.say = st.v.tx; c.act = st.go ? '' : st.v.id || ''; c.aid = st.v.id || ''; c.away = st.go && !!st.r; c.run = st.move && (st.lr > 1 || !!(st.r && st.w && st.w.sp > ag.sp * 1.3)) ? 1 : 0;   // a crater under them: down into it, and out again (Boom.sink); c.act: what the person is busy with there (pigeons come to 'birds', 79_plaza_life.js)
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
    // the shopping bag hangs in the hand that leads (63_side.js), in the colours of the shop
    if (st.carry && !ride) { const b = c.bag || (c.bag = this.prop('bag', c, st.carry)); if (b) { if (b.col !== st.carry) { b.col = b.inst.slots[0][0] = st.carry; instColors(b.inst); } { const hs = 1.45 * Side.hand(c); b.x = c.x + cs * hs; b.z = c.z - sn * hs; } b.y = c.y + Math.max(0, hip - 7) / 4; b.yaw = c.yaw; b.on = 1; } } else if (c.bag) c.bag.on = 0;
    // the blanket of a picnic lies in the middle of the family (whoever is first of the household brings it)
    if (st.rx != null && st.v.p.rug) { const b = c.rug || (c.rug = this.prop('rug', c, '#d8443c')); if (b) { if (!b.chk) { b.chk = 1; b.inst.slots[0] = ['#d8443c', MAT.checker]; instColors(b.inst); } b.x = st.rx; b.z = st.rz; b.y = c.y - (2 - hip) / 4; b.yaw = 0; b.on = 1; } } else if (c.rug) c.rug.on = 0;
    // the bicycle: ridden on the way, left at the door while its owner is inside
    if (st.bike) { const b = c.bike || (c.bike = this.prop('bicycle', c, TOWN_COL.car[ag.seed % TOWN_COL.car.length])); if (b) { b.on = 1; b.y = y; if (ride) {
      // the saddle under the rider (the seat of the bicycle, as in Town.seat), the wheels and the pedals turn with the way made (Legs.roll),
      // and the rider holds the bars and pedals by the rule of every rider (Grip.hold in Town.draw, 63_legs.js)
      const S = b.veh.seats ? b.veh.seats[0] : [0, b.it.model.size[2] / 2], sz = (S[1] - b.it.model.size[2] / 2) / 4, d = b.rx == null || dt <= 0 ? 0 : Math.hypot(c.x - b.rx, c.z - b.rz);
      b.x = c.x - sn * sz; b.z = c.z - cs * sz; b.yaw = c.yaw; b.rx = c.x; b.rz = c.z; if (d < 4) { b.rd = (b.rd || 0) + d; b.v = dt > 0 ? d / dt : 0; if (b.veh.wr) Legs.roll(b, b.rd, b.v, dt); }
      c.gu = b; c.gn = 0;
    } else { const p = st.v.p, k = p.bk; if (k) { const o = ((ag.seed >>> 3) % 11 - 5) * 1.5; b.x = k.x + Math.cos(k.yaw) * o; b.z = k.z - Math.sin(k.yaw) * o; b.yaw = k.yaw; } else { b.x = p.x + 1.8; b.z = p.z + .8; b.yaw = 1; } } } } else if (c.bike) c.bike.on = 0;   // a place may say where the bikes are left (bk: a row by the way in)
    // the dog trots ahead on the leash and sits down next to its owner
    if (st.dog) {
      let d = c.pet; if (!d) { const R = RNG(ag.hh.seed + 5), fur = R.pick(LIFE_FUR); d = c.pet = this.prop('pet_dog', c, fur[0]); if (d) { d.inst.slots[1][0] = fur[1]; instColors(d.inst); d.dog = true; d.owner = c; d.leash = true; d.name = ag.hh.dog.name; } }
      if (d) { d.on = 1; d.y = y; if (dt < 0) d.T = null; Leash.follow(d, c, dt, !!(st.go && st.move), true); }   // along the trail of its owner, a few steps behind (79_leash.js)
    } else if (c.pet) c.pet.on = 0;
  },
  // One person per place on a bench. Every day is planned on its own, so two people may head for the same place: whoever sits down
  // first keeps it. The next one takes the nearest free place within a few steps (the other half of the bench, the bench next to it)
  // and, when there is none, stands in front of the bench, facing it. A place is held by anybody who sits within a person's width of it
  // (two benches may meet in a corner), the player included. c.on — the place a body has.
  held(s, c) {
    for (const b of this.act.values()) { const t = b.on; if (t && b !== c && Math.abs(t.x - s.x) < 2.8 && Math.abs(t.z - s.z) < 2.8) return true; }
    const p = this.pp; return !!(Sit.on && p && Math.abs(p.x - s.x) < 2.8 && Math.abs(p.z - s.z) < 2.8);
  },
  claim(P, c, st) {
    // a chair of a café or a desk counts like a bench: the next guest who finds it taken sits on the nearest free chair of the same room or terrace
    const q = !st.go && st.pose === 2 && (st.v.p.seat || st.seat) || null, ls = st.v.p.seat ? P.seats : st.seats || []; let s = q;
    if (q && this.held(q, c)) {
      s = c.on && c.on !== q && c.for === q && !this.held(c.on, c) ? c.on : null;
      if (!s) { let bd = st.seat ? 40 : 14; for (const t of ls) { const d = Math.hypot(t.x - q.x, t.z - q.z); if (d < bd && !this.held(t, c)) { bd = d; s = t; } } }
    }
    if (c.for !== q || s) c.sk = null; c.for = q; c.on = s;
    if (s) { st.x = s.x; st.z = s.z; st.yaw = s.yaw; }
    else if (q && st.seat) { const a = q.via[q.via.length - 1] || [q.x, q.z]; st.x = a[0]; st.z = a[1]; st.yaw = q.yaw; st.pose = 0; }   // every chair taken: waits in the aisle
    else if (q) {   // nowhere to sit: a free spot in the row of those who stand in front of this bench (c.sk: 0 in the middle, then right, left…)
      if (c.sk == null) { let m = 0; for (const b of this.act.values()) if (b !== c && b.for === q && b.sk != null) m |= 1 << b.sk; c.sk = 0; while (m >> c.sk & 1) c.sk++; }
      const k = (c.sk + 1 >> 1) * (c.sk & 1 ? 3 : -3), sn = Math.sin(q.yaw), cs = Math.cos(q.yaw); st.x = q.x + sn * 4 + cs * k; st.z = q.z + cs * 4 - sn * k; st.yaw = q.yaw + Math.PI; st.pose = 0;
    }
  },
  // ---- every frame: give bodies to those near the player (or under the big map, Sim.E), put them where they are now, drop the far ones ----
  Rv: FOLK_R,
  update(dt, pl, w, on) {
    if (!on || !Town.ready()) { if (this.list.length) this.reset(); return; }
    let p = Sim.eye(pl); const R = this.Rv = Sim.r(FOLK_R), s = Settle.at(w.T, p.x, p.z), h = Life.h;
    if (!s || Math.hypot(p.x - s.x, p.z - s.z) > s.R + R) { if (this.list.length || this.s) this.reset(); return; }
    if (s !== this.s) { this.reset(); this.s = s; }
    const P = this.P = Settle.plan(w, s), pop = this.pop(P, s), act = this.act, y = s.y, D = this.D = this.dayN(); this.budget = P.own ? 2 : 1;
    if (P.own) this.carsTick(dt, p, P, D, h, y, pl);   // the cars of the residents: parked where their owners left them, or on the way (77_folk_cars.js)
    this.pp = pl;
    const born = ag => { if (FarmFolk.busy(P, ag) !== null) return;   // (at the wheel of a machine of the fields, or not known yet: 79_farm_folk.js)
      const st = this.state(P, ag, D, h - (ag.lag || 0), p); if (!st || this.far(st, p, 0)) return; const c = this.body(ag, st.x, st.z, D); if (c) { act.set(ag.i, c); this.claim(P, c, st); this.place(c, st, y, -1); } };
    if (typeof Who !== 'undefined' && Who.ag && Who.P === P && !act.has(Who.ag.i)) born(Who.ag);   // the one the player follows comes first
    if (P.own) for (const [i, c] of this.cb) if (c.resMv && !act.has(i)) born(c.res);   // a car that drives has its driver at the wheel at once, never a moment without
    for (let k = 0, n = Math.min(pop.length, Math.max(Sim.E ? 48 : 24, pop.length >> 5)); k < n; k++) { const ag = pop[this.at = (this.at + 1) % pop.length]; if (!act.has(ag.i)) born(ag); }   // (a big town is looked through within some 30 frames)
    const list = this.list = [], dogs = this.dogs = [];
    for (const [key, c] of act) {
      if (c.ufo) { if (!c.hide) list.push(c); continue; }   // in the hands of a flying saucer, or walking home after it (79_ufo.js)
      const st = this.state(P, c.ag, D, h - (c.ag.lag || 0), p);
      if (st !== undefined) { if (!st || this.far(st, p, 1)) { act.delete(key); continue; } this.claim(P, c, st); this.place(c, st, y, dt); if (st && (c.re || c.ev || Evt.list.length)) Evt.body(c, st, dt, P, y); }
      if (!c.hide) list.push(c); for (const o of [c.bag, c.bike, c.pet, c.rug]) if (o && o.on) { list.push(o); if (o.dog) dogs.push(o); }
    }
    // the shopkeeper greets the player at the door
    p = pl; const sh = Venue.at(P, p.x, p.z);
    if (sh !== this.shop) {
      this.shop = sh;
      if (sh) {
        const wd = ((D % 7) + 7) % 7, open = Venue.open(sh.kind, h) && this.openOn(sh, wd), L = this.posts(sh.kind, s.kind), j = L ? L[0][0] : VENUES[sh.kind].j || FOLK_JOB[sh.kind];
        toast(open ? Venue.name(sh.kind) + ' · ' + (j || tr('Продавец', 'Shopkeeper')) + tr(': «Здравствуйте!»', ': “Hello!”') : Venue.name(sh.kind) + (this.openOn(sh, wd) ? tr(' · 🔒 закрыто, часы работы ', ' · 🔒 closed, open ') + Venue.hours(sh.kind) : tr(' · 🔒 сегодня выходной', ' · 🔒 closed today')), 2600);
        if (open) Sfx.play('hi');
      }
    }
    // the staff turn to a customer who comes in
    if (sh) for (const c of list) if (c.ag && c.ag.job.sh === sh && c.inst.arms === 1 && Math.hypot(p.x - c.x, p.z - c.z) < 16) c.yaw = _turn(c.yaw, Math.atan2(p.x - c.x, p.z - c.z), dt * 14);
  },
  // Is the body of somebody at this moment of their day too far from p to have one (keep: it has one already, a margin against flicker)?
  // A driver is as far as the car: the bodies of cars reach further (FOLK_CAR_R) than those of people on foot (FOLK_R), and a car seen
  // driving with nobody at the wheel was the "towns without drivers" of 2026-12-02 (tools/folk.test.mjs).
  far(st, p, keep) { return Math.hypot(st.x - p.x, st.z - p.z) > (st.drv ? Sim.r(FOLK_CAR_R[keep]) : this.Rv + (keep ? 30 : 0)); },
  // may a resident stand at this point? (the walking grid of the settlement)
  open(P, x, z) { const nv = this.nav(P), ix = Math.floor(x - P.ox) >> 1, iz = Math.floor(z - P.oz) >> 1; return ix < 0 || iz < 0 || ix >= nv.W || iz >= nv.W || nv.c[iz * nv.W + ix] > 0; },
  // giving way: the step aside is kept as an offset from the place the day gives (the day itself is a pure function of the clock)
  aside(c, dx, dz) { const x = c.px + dx, z = c.pz + dz; if (x * x + z * z < 12 && Folk.open(Folk.P, c.x + dx, c.z + dz)) { c.px = x; c.pz = z; c.x += dx; c.z += dz; } },
  tap(c) { if (c.of) c = c.of; Sfx.play('hi', c); Mind.say(c, 'hi'); if (c.fv) return FarmFolk.tap(c); const P = this.P; if (typeof Who !== 'undefined') Who.open(P, c.ag); else toast(`👋 ${c.name} · ${this.say(P, c.ag)} · 🕗 ${Life.time()}`, 3200); },   // (c.fv: the driver of a machine of the fields, a resident of the village of those fields)
};
