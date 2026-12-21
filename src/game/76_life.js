// ---------- neighbours' lives: families, a daily routine, chores, visits, dog walks, picnics ----------
// Every neighbour house on the street has a family that follows from the world seed: who lives there, their names, looks and the dog.
// Each member lives by the clock: sleeps at night, eats with the family at the dining table, cooks, washes up, watches TV, reads,
// plays, works in the garden, runs errands, walks the dog on a leash, visits neighbours for tea or a film, goes on a family walk…
// In the house and in the yard they walk on a grid of free cells (breadth-first search): through the doors and around the furniture.
// Only the people near the player live; the rest are frozen where they are and carry on when the player comes back.
// Between sessions everybody is kept by Ent (see the kinds at the end of Life): the clock, and for every person the place, the plan and how far it got.
// Feed (at the end of the file) renders what one of the nearest neighbours sees and shows it on every screen in the world.
const LIFE_SUR = [tr('Ивановы', 'Smith'), tr('Петровы', 'Brown'), tr('Смирновы', 'Miller'), tr('Кузнецовы', 'Wilson'), tr('Соколовы', 'Taylor'), tr('Поповы', 'Clark'), tr('Лебедевы', 'Walker'), tr('Козловы', 'Young'),
  tr('Новиковы', 'Hill'), tr('Морозовы', 'Greene'), tr('Волковы', 'Barker'), tr('Зайцевы', 'Cooper'), tr('Павловы', 'Reed'), tr('Беловы', 'Bell'), tr('Орловы', 'Gray'), tr('Громовы', 'Stanton')];
const LIFE_GRAN = [tr('Бабушка Галя', 'Grandma Rose'), tr('Бабушка Зина', 'Grandma May'), tr('Бабушка Тоня', 'Grandma Ann')];
const LIFE_DOGS = [tr('Шарик', 'Buddy'), tr('Бобик', 'Max'), tr('Рекс', 'Rex'), tr('Тузик', 'Charlie'), tr('Жучка', 'Bella'), tr('Бим', 'Daisy'), tr('Дружок', 'Rocky'), tr('Найда', 'Molly')];
const LIFE_FUR = [['#c9a26e', '#8a6238'], ['#f1ece2', '#c9a26e'], ['#3a2a22', '#1b1b1f'], ['#8a5a36', '#f1ece2'], ['#9a9aa2', '#4a4a52'], ['#e6c48a', '#f1ece2']];
// what a piece of furniture is good for: [kind, how it is used (s — sit, t — stand in front, l — lie, f — sit on the floor next to it, o — stand on it), seats]
const LIFE_SPOT = {
  sofa3: ['sofa', 's', 3], sofa2: ['sofa', 's', 2], sofa_corner: ['sofa', 's', 3], armchair: ['arm', 's'], rocking_chair: ['arm', 's'], bean_bag: ['arm', 's'], pouf: ['arm', 's'],
  chair: ['chair', 's'], bench_seat: ['chair', 's', 2], bar_stool: ['chair', 's'], office_chair: ['desk', 's'],
  stove: ['stove', 't'], counter_sink: ['sink', 't'], fridge: ['fridge', 't'], bookshelf: ['books', 't'], bookcase_low: ['books', 't'], piano: ['piano', 't'], washing_machine: ['wash', 't'],
  plant: ['plant', 't'], arcade_machine: ['arcade', 't'], aquarium: ['fish', 't'], chess_table: ['chess', 't'], fireplace: ['fire', 't'], mirror_floor: ['mirror', 't'],
  toy_box: ['toys', 'f'], rocking_horse: ['toys', 'f'], toy_train: ['toys', 'f'], teddy_bear: ['toys', 'f'], treadmill: ['run', 'o'], exercise_bike: ['bike', 's'],
  bed_double: ['bed', 'l', 2], bed_single: ['bed', 'l'], bunk_bed: ['bed', 'l'],
  flower_pot_big: ['flowers', 't'], planter_box: ['flowers', 't'], bbq_grill: ['bbq', 't'], garden_chair: ['gseat', 's'], picnic_table: ['gseat', 's', 4], bench: ['gseat', 's', 2],
  swing_set: ['swing', 's', 2], trampoline: ['tramp', 'o'], sandbox: ['sand', 'f', 2], lounger: ['lounge', 'l'], mailbox: ['mail', 't'], dog_house: ['kennel', 't'],
};
// The things to do. at — the kind of furniture (or a special plan, see Life.plan), who — a: adults, k: kids, o: grandparents; h — the hours when it is done,
// w — how much they like it, d — how long it takes (game hours), arms/legs — the pose (see posed() below), jump — bouncing
const LIFE_ACTS = [];
(() => {
  const A = (id, e, say, o) => LIFE_ACTS.push(Object.assign({ id, say: e + ' ' + say, who: 'ako', h: [[8, 22]], w: 3, d: [.4, .9] }, o));
  // the family table
  A('breakfast', '🥣', tr('завтракает', 'is having breakfast'), { at: ['chair'], arms: 2, h: [[7, 9.2]], w: 60, d: [.4, .6] });
  A('lunch', '🍲', tr('обедает', 'is having lunch'), { at: ['chair'], arms: 2, h: [[12.5, 14]], w: 60, d: [.4, .6] });
  A('dinner', '🍝', tr('ужинает', 'is having dinner'), { at: ['chair'], arms: 2, h: [[18.5, 20]], w: 60, d: [.5, .7] });
  A('tea', '🫖', tr('пьёт чай на кухне', 'is having tea in the kitchen'), { at: ['chair'], arms: 2, who: 'ao', w: 3 });
  // the kitchen and the chores
  A('cook', '🍳', tr('готовит еду', 'is cooking'), { at: ['stove'], arms: 1, who: 'ao', h: [[6.8, 8], [11.6, 12.6], [17.6, 18.6]], w: 45, d: [.4, .6] });
  A('dishes', '🧽', tr('моет посуду', 'is washing the dishes'), { at: ['sink'], arms: 1, h: [[8.6, 10], [13.6, 15], [19.6, 21]], w: 14, d: [.25, .4] });
  A('fridge', '🧊', tr('ищет вкусненькое в холодильнике', 'is looking for a snack in the fridge'), { at: ['fridge'], arms: 4, w: 2, d: [.1, .15] });
  A('laundry', '👕', tr('загружает стирку', 'is doing the laundry'), { at: ['wash'], arms: 1, who: 'ao', w: 3, d: [.2, .3] });
  A('plants', '🪴', tr('поливает цветы в горшках', 'is watering the house plants'), { at: ['plant'], arms: 4, w: 3, d: [.12, .25] });
  A('sweep', '🧹', tr('подметает пол', 'is sweeping the floor'), { at: 'roam', arms: 1, who: 'ao', w: 3, d: [.4, .7] });
  A('vacuum', '🌀', tr('пылесосит', 'is vacuuming'), { at: 'roam', arms: 4, who: 'a', w: 2, d: [.4, .6] });
  A('dust', '🪶', tr('вытирает пыль', 'is dusting'), { at: 'roam', arms: 3, who: 'ao', w: 2, d: [.3, .5] });
  // rest
  A('tv', '📺', tr('смотрит телевизор', 'is watching TV'), { at: ['sofa', 'arm'], h: [[9, 23.5]], w: 6, eve: 12, d: [.7, 1.5] });
  A('cartoons', '📺', tr('смотрит мультики', 'is watching cartoons'), { at: ['sofa', 'arm'], who: 'k', h: [[8, 12], [15, 21]], w: 8, d: [.5, 1] });
  A('read', '📖', tr('читает книжку', 'is reading a book'), { at: ['arm', 'sofa'], arms: 4, w: 4 });
  A('paper', '📰', tr('читает газету', 'is reading the paper'), { at: ['arm', 'sofa'], arms: 4, who: 'o', w: 7 });
  A('books', '📚', tr('выбирает книгу на полке', 'is choosing a book'), { at: ['books'], arms: 3, w: 2, d: [.1, .2] });
  A('piano', '🎹', tr('играет на пианино', 'is playing the piano'), { at: ['piano'], arms: 1, w: 4, d: [.3, .6] });
  A('pc', '💻', tr('сидит за компьютером', 'is at the computer'), { at: ['desk'], arms: 1, who: 'ak', w: 4 });
  A('homework', '✏️', tr('делает уроки', 'is doing homework'), { at: ['desk'], arms: 1, who: 'k', h: [[15, 19]], w: 9, d: [.4, .7] });
  A('arcade', '🕹️', tr('играет на игровом автомате', 'is playing the arcade machine'), { at: ['arcade'], arms: 1, who: 'ak', w: 5, d: [.3, .6] });
  A('treadmill', '🏃', tr('бегает на дорожке', 'is running on the treadmill'), { at: ['run'], who: 'a', w: 3, d: [.3, .5] });
  A('bike', '🚴', tr('крутит велотренажёр', 'is on the exercise bike'), { at: ['bike'], legs: 2, arms: 4, who: 'ao', w: 3, d: [.3, .5] });
  A('toys', '🧸', tr('играет с игрушками', 'is playing with toys'), { at: ['toys'], arms: 1, who: 'k', w: 9 });
  A('fish', '🐠', tr('любуется рыбками', 'is watching the fish'), { at: ['fish'], w: 3, d: [.15, .3] });
  A('chess', '♟️', tr('играет в шахматы', 'is playing chess'), { at: ['chess'], arms: 4, who: 'ao', w: 3 });
  A('fire', '🔥', tr('греется у камина', 'is warming up by the fire'), { at: ['fire'], who: 'ao', h: [[17, 23]], w: 3, d: [.2, .4] });
  A('mirror', '🪞', tr('крутится перед зеркалом', 'is checking the mirror'), { at: ['mirror'], arms: 3, who: 'ak', w: 1, d: [.1, .2] });
  A('nap', '😴', tr('дремлет после обеда', 'is taking a nap'), { at: ['bed'], who: 'ko', h: [[13.5, 16]], w: 6, d: [.6, 1.2] });
  // the yard
  A('garden', '🌷', tr('поливает клумбу', 'is watering the flower bed'), { at: ['flowers'], arms: 4, who: 'ao', h: [[8, 20]], w: 5, d: [.2, .4] });
  A('weeds', '🌱', tr('возится в саду', 'is pottering in the garden'), { at: 'yard', arms: 1, who: 'ao', h: [[8, 20]], w: 4, d: [.4, .7] });
  A('bbq', '🍖', tr('жарит шашлыки', 'is grilling'), { at: ['bbq'], arms: 1, who: 'a', h: [[12, 20]], w: 6, d: [.4, .7] });
  A('gtea', '☕', tr('пьёт чай в саду', 'is having tea in the garden'), { at: ['gseat'], arms: 2, h: [[9, 20]], w: 5 });
  A('swing', '🎠', tr('качается на качелях', 'is on the swing'), { at: ['swing'], who: 'k', h: [[8, 20.5]], w: 9, jump: .5, d: [.3, .6] });
  A('tramp', '🤸', tr('прыгает на батуте', 'is jumping on the trampoline'), { at: ['tramp'], arms: 5, who: 'k', h: [[8, 20.5]], w: 9, jump: 2.4, d: [.3, .5] });
  A('sand', '🏖️', tr('лепит куличики', 'is making sand pies'), { at: ['sand'], arms: 1, who: 'k', h: [[8, 20.5]], w: 7 });
  A('sun', '😎', tr('загорает', 'is sunbathing'), { at: ['lounge'], who: 'ao', h: [[11, 17]], w: 4 });
  A('mail', '📬', tr('проверяет почту', 'is checking the mail'), { at: ['mail'], arms: 3, who: 'ao', h: [[8, 12]], w: 3, d: [.08, .12] });
  A('tag', '🏃', tr('играет в догонялки', 'is playing tag'), { at: 'yard', who: 'k', h: [[8, 20.5]], w: 6, sp: 9, d: [.3, .5] });
  A('dogplay', '🎾', tr('играет с собакой', 'is playing with the dog'), { at: 'yard', arms: 3, who: 'ak', h: [[8, 21]], w: 5, dog: 1, sp: 6, d: [.3, .5] });
  A('picnic', '🧺', tr('устраивает пикник', 'is having a picnic'), { at: 'picnic', arms: 2, who: 'a', h: [[11, 17.5]], w: 5, d: [.8, 1.3] });
  // the street
  A('shop', '🛒', tr('идёт в магазин', 'is going shopping'), { at: 'shop', who: 'ao', h: [[9, 20]], w: 5, d: [.3, .5] });
  A('visit', '🫖', tr('пьёт чай в гостях', 'is having tea at the neighbours'), { at: 'visit', seat: ['chair', 'sofa'], arms: 2, who: 'ao', h: [[10, 20.5]], w: 5, d: [.8, 1.3] });
  A('visittv', '📺', tr('смотрит телевизор в гостях', 'is watching TV at the neighbours'), { at: 'visit', seat: ['sofa', 'arm'], h: [[15, 21.5]], w: 4, d: [.8, 1.4] });
  A('you', '🏡', tr('идёт к вам в гости', 'is coming to visit you'), { at: 'you', h: [[10, 20]], w: 1.5 });
  A('dogwalk', '🐕', tr('выгуливает собаку', 'is walking the dog'), { at: 'walk', arms: 6, who: 'ak', h: [[7, 22.5]], w: 9, dog: 1 });
  A('famwalk', '👨‍👩‍👧', tr('гуляет всей семьёй', 'is out for a family walk'), { at: 'walk', who: 'a', h: [[10, 20.5]], w: 5, fam: 1 });
  A('jog', '🏃', tr('бегает трусцой', 'is out jogging'), { at: 'walk', who: 'a', h: [[7, 10], [17, 21], [21.3, 22.3]], w: 3, sp: 9, far: 1 });   // after dark with a head torch (79_lamps.js)
  A('stroll', '🌳', tr('гуляет, погода чудесная', 'is out for a stroll'), { at: 'walk', h: [[8, 21]], w: 3 });
  // toys and occupations in the yard (79_mind.js puts the toy in the hand)
  A('net', '🦋', tr('ловит бабочек сачком', 'is catching butterflies with a net'), { at: 'yard', who: 'k', h: [[9, 19.5]], w: 5, sp: 7, d: [.3, .5] });
  A('squirt', '💦', tr('играет в водные пистолетики', 'is having a water pistol fight'), { at: 'yard', who: 'k', h: [[10, 19]], w: 5, sp: 8, d: [.25, .4] });
  A('bubbles', '🫧', tr('пускает мыльные пузыри', 'is blowing soap bubbles'), { at: 'yard', who: 'k', h: [[9, 20]], w: 4, d: [.2, .35] });
  A('ball', '⚽', tr('гоняет мяч', 'is kicking a ball around'), { at: 'yard', who: 'ak', h: [[10, 20]], w: 4, sp: 7, d: [.3, .5] });
  A('phone', '📱', tr('болтает по телефону', 'is chatting on the phone'), { at: 'yard', arms: 4, who: 'a', h: [[9, 21]], w: 2, d: [.1, .2] });
  A('knit', '🧶', tr('вяжет', 'is knitting'), { at: ['arm', 'sofa'], arms: 1, who: 'o', w: 4 });
  // the things of the world (79_art.js): a telescope in the yard on a clear night, binoculars for the birds, a spade to dig for treasure
  A('stars', '🔭', tr('смотрит на звёзды в телескоп', 'is looking at the stars through a telescope'), { at: 'yard', who: 'ak', h: [[21, 23.8]], w: 3, d: [.3, .5] });
  A('birds', '🐦', tr('смотрит на птиц в бинокль', 'is watching birds through binoculars'), { at: 'yard', who: 'ao', h: [[7, 11]], w: 2, d: [.2, .35] });
  A('dig', '⛏️', tr('копает клад', 'is digging for treasure'), { at: 'yard', who: 'k', h: [[10, 19]], w: 3, d: [.2, .35] });
})();
const LIFE_BY = {}; for (const a of LIFE_ACTS) LIFE_BY[a.id] = a;
// the pose of a neighbour's arms and legs (they are swinging parts of the model, see partState)
function posed(a, inst, ang, t) {
  // (the legs are posed by 63_legs.js: Legs.mode)
  // which arm this is: the one that leads or the other, by the side of the body (63_side.js: inst.sdh; the model's +x is the left)
  const m = inst.it && inst.it.model, lead = (a.p[0] > (m ? m.size[0] / 2 : 0)) === !!inst.sdh;
  switch (inst.arms) {
    case 1: return -.8 + .35 * Math.sin(TAU * t * 2.1 + (a.ph || 0) * 1.3);                                // busy hands
    case 2: { const s = Math.max(0, Math.sin(TAU * t * .28)); return lead ? -.7 - 1.45 * s * s : -.6; }    // a cup or a spoon goes up to the mouth
    case 3: return lead ? -2.8 + .35 * Math.sin(TAU * t * 2.6) : 0;                                        // waving / reaching up
    case 4: return -.95;                                                                                    // holding something in front
    case 5: return inst.flat ? -3.05 : -2.7 + .3 * Math.sin(TAU * t * 2);                                   // hands up (flat: flying stretched out, the arms lie along the body, still)
    case 7: return lead ? 0 : ang;                                                                          // a bag in the hand
    case 6: return lead ? ang : -.55;                                                                       // the leash hand: the other one, the leading hand stays free
    case 8: return .62;                                                                                     // handcuffed: both hands behind the back (79_law.js)
    case 9: return lead ? -1.7 + .75 * Math.sin(TAU * t * 3.4) : -.9;                                      // hammering (a builder, 79_fix.js)
    // the street (79_fest.js)
    case 10: return -1.3 + .22 * Math.sin(TAU * t * 4.2);                                                     // clapping
    case 11: return -1.05 + .3 * Math.sin(TAU * t / .62 + (lead ? 0 : Math.PI));                           // juggling: the hands toss in turn
    case 12: return -1.6 + .25 * Math.sin(TAU * t * .45 + (lead ? 0 : Math.PI));                          // a mime feels an invisible wall
    case 13: return lead ? -1.25 + .32 * Math.sin(TAU * t * .9) : -2.05;                                   // a violin: the bow arm saws, the other holds the neck
    case 14: return -1.0 + .28 * Math.sin(TAU * t * .5) * (lead ? 1 : -1);                                // an accordion: the bellows open and close
    case 21: return lead ? -2.35 + .4 * Math.sin(TAU * t * 4.5) : -.3;                                     // a fist shaken at a car that honked (79_mind.js)
    case 15: return lead ? -2.65 : -.35;                                                                    // a living statue: one hand raised, still
    // games (79_sport.js); sw: the swing of a hit, 1 at the strike and down to 0
    case 16: return lead ? -.45 - 1.5 * (inst.sw || 0) : -.5;                                              // a racket, a bat, a stick: back, then through
    case 17: return -2.55 + .12 * Math.sin(TAU * t * 1.7);                                                  // both hands up to the ball
    case 18: return -3.1;                                                                                   // hanging from a bar
    case 19: return -1.25;                                                                                  // pulling a rope
    case 22: return lead ? -1 - .9 * (inst.sw || 0) : inst.lsh ? -.55 : ang;                                // a tool in the hand that leads, swung at a tap (79_fp.js); lsh: a leash in the other
    case 20: return -2.2;                                                                                   // holding the chains of a swing
  }
  return ang;
}

// ---- people are put together from parts (PPL in build/items/96_town.mjs), like the player's own character (79_me.js) ----
// Eight kinds of people (kid, teenager, adult, grandparent; he and she), PPL_N shapes of each: a shape follows from its number
// alone, so it is the same in every world, and its model is drawn the first time somebody wears it (about a millisecond).
const PPL_N = 40, PPL_GREY = ['#e6e2d6', '#c8c4bc', '#9a968e'];
const PPL_KIND = [   // build, hair, face, glasses (chance), hat, top, bottom, extra
  [[0], [1, 1, 5, 9, 1, 5], [0], .1, [0, 0, 1, 1, 6, 4], [0, 1, 1], [0, 1, 1], [0, 0, 2, 1]],
  [[0], [4, 4, 2, 3, 8, 9, 6], [0], .1, [0, 0, 5, 5, 6, 1], [0, 1], [2, 2, 1, 0], [0, 0, 2, 1]],
  [[1], [1, 5, 5, 9, 8, 10], [0], .2, [0, 0, 4, 4, 1, 6], [0, 1], [0, 0, 1], [0, 2, 2, 1]],
  [[1], [2, 3, 8, 9, 4, 5, 6], [0], .2, [0, 0, 4, 5, 6, 3], [0, 1], [0, 2, 1], [0, 2, 2, 1]],
  [[2, 2, 2, 3], [1, 1, 5, 9, 0, 7, 8, 1], [0, 0, 0, 1, 2, 3, 4], .25, [0, 0, 0, 1, 1, 2, 6], [0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 1, 2, 3]],
  [[2, 2, 2, 3], [2, 2, 3, 3, 8, 6, 9, 4], [0], .25, [0, 0, 0, 3, 3, 2, 6, 1], [0, 1], [2, 2, 0, 0, 1], [0, 0, 0, 1, 2]],
  [[2], [7, 7, 0, 1], [3, 3, 1, 2, 0], .5, [0, 2, 2, 1, 6], [0], [0], [0, 0, 3, 1]],
  [[2], [6, 6, 3, 9, 2], [0], .6, [0, 0, 3, 6, 2], [0], [2, 2, 0], [1, 1, 0]],
];
const Ppl = {
  m: new Map(), show: [],   // show: a line-up for the screenshots (tools/shots)
  // the shape number n of a kind
  look(k, n) {
    const K = PPL_KIND[k], R = RNG((k * 7919 + n * 104729 + 77) >>> 0), g = R.chance(K[3]) ? (k > 5 || R.chance(.8) ? 1 : 2) : 0;
    return { b: R.pick(K[0]), h: R.pick(K[1]), f: R.pick(K[2]), g, t: R.pick(K[4]), s: R.pick(K[5]), o: R.pick(K[6]), x: R.pick(K[7]) };
  },
  // draws the model of a look into a catalog-like item (it: an item to redraw, as the character editor does)
  bake(q, it) {
    it = it || { i: -1, id: 'npc', name: '', cat: 'town', top: 'town', cul: '', emoji: '🧍', def: null, state: 2, meta: null, model: null, thumb: null };
    if (it._model || !('_model' in it) && it.model) (it._model || it.model).free();
    const d = Bake.kinds.ppl(q), b = bakeItem(d.def);
    decodeItem(it, b.meta, b.chunks); it.hip = d.x.hip; it.model.own();   // a person is never placed as furniture: no copy of the vertices is kept
    return it;
  },
  // The model of a look is drawn when a person first wears it and, like a model of the catalog, may be freed when nobody
  // has been seen in it for a while (Lib.trim); it is drawn again the next time it is needed (`redo`, see ItemProto).
  // NO MODEL IS DRAWN IN A FRAME THAT CAN WAIT FOR IT: for a maker that comes again (Bake.soft) a look that is not there is asked of a
  // worker and any look that is there stands in (the very first is drawn here: there is nothing to stand in).
  it(k, n) {
    const key = k * 1000 + n; let it = this.m.get(key);
    if (it && (it._model || !Bake.on)) return it;
    if (Bake.on && this.ask(key, k, n)) { Bake.miss++; for (const s of this.m.values()) if (s._model) return s; }
    if (!it) { it = this.blank(k, n); it.redo(); this.m.set(key, it); }
    return it;
  },
  blank(k, n) {
    const it = Object.assign(Object.create(ItemProto), { i: -1, id: 'npc', name: '', cat: 'town', top: 'town', cul: '', emoji: '🧍', def: null, state: 2, _meta: null, _model: null, thumb: null });
    it.redo = () => { this.bake(this.look(k, n), it); Lib.live.push(it); }; return it;
  },
  // a worker is asked for the look (once; true while one is at it): its model comes into the item by itself
  A: new Map(),
  ask(key, k, n) {
    const A = this.A; let a = A.get(key);
    if (a === undefined) { a = Bake.ask('ppl', this.look(k, n), r => { if (!r) return A.set(key, 0); A.delete(key); this.fill(key, k, n, r); }) ? now() : 0; if (!a) return false; A.set(key, a); }
    else if (a && Bake.late(a)) A.set(key, a = 0);   // (the worker never answered: the look is drawn here)
    return a > 0;
  },
  fill(key, k, n, r) {
    let it = this.m.get(key); if (it && it._model) return;
    if (!it) { it = this.blank(k, n); this.m.set(key, it); }
    it.meta = r.meta; it.model = Bake.model('npc', r); it.hip = r.x.hip; it.model.own(); Lib.live.push(it);
  },
};
const Life = {
  w: null, fams: new Map(), vis: [], dogs: [], bags: [], props: [], h: 9, T: 0, scanT: 0, cam: null, camT: 0,
  reset(w) { this.w = w; this.saved = new Map(); this.re = false; this.near = null; this.fams = new Map(); this.vis = []; this.dogs = []; this.bags = []; this.props = []; this.T = 0; this.h = Walk.night ? 22 : 9; this.scanT = 0; this.cam = null; },
  live(x, z) { return Sim.live(x, z, 140); },   // houses stand 176 cells apart: the family next door keeps living
  // the clock follows the day and night cycle: 18 minutes are 7:00 → 21:00 and 6 minutes are the night
  hourOf(d) { return d < DAY_S ? 7 + d / DAY_S * 14 : (21 + (d - DAY_S) / NIGHT_S * 10) % 24; },
  clock(dt) { const d = Walk.dayT || 0; this.h = this.hourOf(d); this.T += dt * (d > DAY_S ? 10 / NIGHT_S : 14 / DAY_S); },
  time() { const m = Math.floor(this.h * 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); },
  // ---- a person: age (a — adult, k — kid or teenager, o — grandparent), a look put together from parts, and clothes of random colours ----
  // The random draws are the ones the nine ready-made models used to take (the rest of a family follows from the same stream),
  // the look itself is chosen by what they gave: no further draws.
  person(R, role, sex, skin, x, z) {
    const C = TOWN_COL, alt = role === 'k' ? R.chance(.3) : role === 'o' ? false : R.chance(.4), old = role === 'o', seven = old || role === 'k' || alt;
    const c = [R.chance(.75) ? skin : R.pick(C.skin), old ? '' : R.pick(C.hair), R.pick(C.top), R.pick(C.legs), role === 'k' ? '#f4f4f0' : '#3a2a22', '#1b1b1f', '', '#1b1b1f', ''];
    if (R.chance(.5)) c[4] = R.pick(C.shoes);
    if (seven) c[6] = R.pick(old ? C.legs : C.top);
    let h = 2166136261; for (const ch of role + sex + (alt ? 1 : 0) + c.join('')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    if (old) c[1] = PPL_GREY[h % 3]; if (!c[6]) c[6] = C.top[(h >>> 8) % C.top.length]; c[8] = C.top[(h >>> 14) % C.top.length];
    const k = (role === 'k' ? (alt ? 2 : 0) : old ? 6 : 4) + (sex === 'f' ? 1 : 0), o = this.wear([k, (h >>> 3) % PPL_N, c], x, z); o.role = role; o.sex = sex;
    return o;
  },
  // a person from their looks [kind, shape, colours] (o.lk): the same body on every screen (81_net.js sends the crew of a ridden vehicle)
  wear(lk, x, z) {
    const it = Ppl.it(lk[0], lk[1]), o = Town.make(it, lk[2].map((v, i) => [v, MAT[PPL.slots[i][2]]]), x, LG, z, 0);
    o.lk = lk; o.inst.hip = it.hip; o.inst.legs = 0; o.inst.arms = 0; return o;
  },
  // ---- a family: follows from the world seed and the number of the lot ----
  makeFam(s) {
    const w = this.w, R = RNG((hash2(s.i, 77, w.seed + 900) * 4294967296) >>> 0), C = TOWN_COL, b = s.box, sur = R.pick(LIFE_SUR);
    const f = { i: s.i, s, R, sur, at: tr('у {0}х', 'at the {0}s’', sur), door: s.door, gate: [s.door.x, TOWN_SW], entry: [s.door.x, b.z0 + 4.5], box: b,
      gx: s.x0, gz: -6, gw: s.sx, gd: b.z1 + 26 + 6, hh: null, ok: null, row: 0, ready: false, spots: [], mem: [], dog: null, pic: null, y0: 0 };
    const adults = R.chance(.82) ? 2 : 1, kids = adults === 2 ? R.pick([0, 1, 1, 2, 2, 3]) : R.pick([0, 0, 1]), old = R.chance(.3) ? 1 : 0, used = {};
    const name = list => { let n; for (let t = 0; t < 9 && (!n || used[n]); t++) n = R.pick(list); used[n] = 1; return n; };
    const add = (role, sex) => {
      const c = this.person(R, role, sex, f.skin || (f.skin = R.pick(C.skin)), f.entry[0], f.entry[1]); if (!c) return;
      Object.assign(c, { fam: f, name: name(role === 'k' ? TOWN_NAMES.k.filter((n, i) => (i & 1) === (c.sex === 'f' ? 1 : 0)) : role === 'o' ? (sex === 'f' ? LIFE_GRAN : TOWN_NAMES.o) : sex === 'f' ? TOWN_NAMES.f : TOWN_NAMES.m),
        rng: RNG((R() * 4294967296) >>> 0), sp: role === 'o' ? 3.2 : role === 'k' ? 6 : 4.6 + R() * 1.2, off: (R() - .5) * 2.4, steps: [], say: '', hide: false, seat: null, tilt: 0, jy: 0, jump: 0, pause: 0, chatT: 20, last: null, n: f.mem.length });
      f.mem.push(c);
    };
    const s1 = R.chance(.5) ? 'm' : 'f'; add('a', s1); if (adults > 1) add('a', R.chance(.9) ? (s1 === 'm' ? 'f' : 'm') : s1);
    for (let k = 0; k < kids; k++) add('k', R.chance(.5) ? 'm' : 'f'); if (old) add('o', R.chance(.5) ? 'm' : 'f');
    const dit = Town.it('pet_dog');
    if (dit && hash2(s.i, 78, w.seed + 900) < .65) {
      const fur = R.pick(LIFE_FUR), sl = defSlots(dit); sl[0][0] = fur[0]; sl[1][0] = fur[1]; sl[2][0] = R.pick(C.top);
      const d = f.dog = Town.make(dit, sl, f.door.x + 4, LG, f.door.z - 6, 0);
      Object.assign(d, { fam: f, dog: true, name: R.pick(LIFE_DOGS), owner: null, leash: false, wait: 1, tx: d.x, tz: d.z, hx: d.x, hz: d.z });
    }
    if (typeof Citizen !== 'undefined') Citizen.bindStreetFam(f, w.seed);
    return f;
  },
  // ---- the walking grid of a lot: the height of the floor under the feet in every cell (−1: no way), built a few rows per frame ----
  // (the step of everybody on foot, Nav.feet, with the profile of a lot: a pond deeper than a cell is no way for a resident either)
  buildGrid(f, ms) {
    const w = this.w, t0 = now();
    if (!w.hasBox(f.gx, f.gz, f.gx + f.gw - 1, f.gz + f.gd - 1)) return;   // its land is not all loaded yet: a grid is read from the blocks, never a reason to make them (32_land.js col)
    if (!f.hh) { const y = Ground.at(f.door.x, f.door.z, LG + 2); if (y == null) return; f.y0 = y; f.hh = new Int16Array(f.gw * f.gd); f.ok = new Uint8Array(f.gw * f.gd); f.prev = new Int32Array(f.gw * f.gd); }
    for (const n = f.gw * f.gd; f.row < n; f.row++) {
      if (!(f.row & 15) && now() - t0 > ms) return;
      f.hh[f.row] = Nav.feet(f.gx + f.row % f.gw, f.gz + Math.floor(f.row / f.gw), f.y0, Nav.LOT);
    }
    // a person needs some room: a free cell with free neighbours on the same level (a step up or down is fine)
    const W = f.gw, D = f.gd, H = f.hh;
    for (let k = 1; k < D - 1; k++) for (let i = 1; i < W - 1; i++) {
      const q = k * W + i, h = H[q]; if (h < 0) continue; let ok = 1;
      for (let b = -1; b <= 1 && ok; b++) for (let a = -1; a <= 1; a++) { const n = H[q + b * W + a]; if (n < 0 || Math.abs(n - h) > 1) { ok = 0; break; } }
      f.ok[q] = ok;
    }
    this.findSpots(f); f.ready = true;
    // everybody starts where the last session left them (see resume), a family seen for the first time — in the middle of its day
    for (const a of f.mem) { const r = this.saved.get(f.i * 16 + a.n); if (!r) { this.settle(a); continue; } this.saved.delete(f.i * 16 + a.n); a.x = r.x; a.y = r.y; a.z = r.z; a.yaw = r.yaw; a.hide = !!(r.fl & 1); a.re = r; a.reT = 0; }
    if (f.dog) {
      const c = this.freeCell(f, f.door.x - 8, 6, f.door.x + 8, f.box.z0 - 4, f.R) || [f.door.x, f.door.z - 6], d = f.dog, r = this.saved.get(f.i * 16 + 15); d.hx = c[0]; d.hz = c[1];
      if (r) { this.saved.delete(f.i * 16 + 15); d.x = d.tx = r.x; d.z = d.tz = r.z; d.y = r.y; d.yaw = r.yaw; d.own0 = r.fl & 4 ? f.mem[r.ld] || null : null; } else { d.x = d.tx = c[0]; d.z = d.tz = c[1]; d.y = Ground.at(d.x, d.z, f.y0 + 1) || f.y0; }
      this.dogs.push(d);
    }
  },
  // a block of the lot was built, dug, blown up or furnished: the grid around it is measured again, so the ways planned from now on
  // know about it (and the floor under the feet is the real one)
  touch(x, z) {
    const X = Math.floor(x), Z = Math.floor(z), s0 = Math.floor(x / SLOT);
    for (let s = s0 - 1; s <= s0 + 1; s++) {
      const f = this.fams.get(s); if (!f || !f.ready || !f.hh) continue;
      const W = f.gw, D = f.gd, i0 = X - f.gx, k0 = Z - f.gz, H = f.hh; if (i0 < -2 || k0 < -2 || i0 > W + 1 || k0 > D + 1) continue;
      for (let k = Math.max(0, k0 - 1); k <= Math.min(D - 1, k0 + 1); k++) for (let i = Math.max(0, i0 - 1); i <= Math.min(W - 1, i0 + 1); i++) H[k * W + i] = Nav.feet(f.gx + i, f.gz + k, f.y0, Nav.LOT);
      for (let k = Math.max(1, k0 - 2); k <= Math.min(D - 2, k0 + 2); k++) for (let i = Math.max(1, i0 - 2); i <= Math.min(W - 2, i0 + 2); i++) {
        const q = k * W + i, h = H[q]; let ok = h >= 0 ? 1 : 0;
        for (let b = -1; b <= 1 && ok; b++) for (let a = -1; a <= 1; a++) { const n = H[q + b * W + a]; if (n < 0 || Math.abs(n - h) > 1) { ok = 0; break; } }
        f.ok[q] = ok;
      }
    }
  },
  cell(f, x, z) { const i = Math.floor(x) - f.gx, k = Math.floor(z) - f.gz; return i < 0 || k < 0 || i >= f.gw || k >= f.gd ? -1 : k * f.gw + i; },
  // the nearest walkable cell to a point
  snap(f, x, z) {
    const q = this.cell(f, x, z); if (q >= 0 && f.ok[q]) return q;
    const ci = Math.floor(x) - f.gx, ck = Math.floor(z) - f.gz; let best = -1, bd = 1e9;
    for (let r = 1; r <= 7 && best < 0; r++) for (let k = ck - r; k <= ck + r; k++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || k < 0 || i >= f.gw || k >= f.gd || !f.ok[k * f.gw + i]) continue;
      const d = (i + .5 + f.gx - x) ** 2 + (k + .5 + f.gz - z) ** 2; if (d < bd) { bd = d; best = k * f.gw + i; }
    }
    return best;
  },
  // straight walk between two cells?
  los(f, a, b) {
    const W = f.gw, ax = a % W + .5, az = Math.floor(a / W) + .5, bx = b % W + .5, bz = Math.floor(b / W) + .5, n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    for (let i = 1; i < n; i++) { const t = i / n; if (!f.ok[Math.floor(az + (bz - az) * t) * W + Math.floor(ax + (bx - ax) * t)]) return false; }
    return true;
  },
  // the way inside a lot: breadth-first search over the free cells, then the corners are cut where the walk is straight
  bfs(f, x0, z0, x1, z1) {
    const a = this.snap(f, x0, z0), b = this.snap(f, x1, z1); if (a < 0 || b < 0) return null;
    const W = f.gw, P = f.prev, ok = f.ok, H = f.hh, Q = this._q && this._q.length >= ok.length ? this._q : (this._q = new Int32Array(ok.length));
    P.fill(-1); P[a] = a; let qh = 0, qt = 0; Q[qt++] = a;
    const D = [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1];
    while (qh < qt && P[b] < 0) {
      const c = Q[qh++];
      for (let d = 0; d < 8; d++) {
        const n = c + D[d]; if (!ok[n] || P[n] >= 0 || Math.abs(H[n] - H[c]) > 1) continue;
        if (d > 3 && (!ok[c + (d === 4 || d === 6 ? 1 : -1)] || !ok[c + (d < 6 ? W : -W)])) continue;   // no cutting of corners
        P[n] = c; Q[qt++] = n;
      }
    }
    if (P[b] < 0) return null;
    const cells = []; for (let c = b; c !== a; c = P[c]) cells.push(c); cells.push(a); cells.reverse();
    const out = []; let i = 0;
    while (i < cells.length - 1) { let j = cells.length - 1; while (j > i + 1 && !this.los(f, cells[i], cells[j])) j--; out.push([cells[j] % W + .5 + f.gx, Math.floor(cells[j] / W) + .5 + f.gz, 0]); i = j; }
    return out;
  },
  inHouse(f, x, z) { const b = f.box; return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1; },
  // a random free cell in a rectangle
  freeCell(f, x0, z0, x1, z1, R, inside) {
    for (let t = 0; t < 40; t++) { const x = R.range(x0, x1), z = R.range(z0, z1), q = this.cell(f, x, z); if (q >= 0 && f.ok[q] && (inside == null || this.inHouse(f, x, z) === inside)) return [Math.floor(x) + .5, Math.floor(z) + .5]; }
    return null;
  },
  // ---- what the furniture of the lot offers: seats, places to stand, beds ----
  findSpots(f) {
    const w = this.w;
    for (const inst of w.insts) {
      if (!inst) continue; const sp = LIFE_SPOT[inst.id]; if (!sp || inst.y < f.y0 - 3 || inst.y > f.y0 + 3) continue;
      const m = inst.it.model.size, M = inst.M, hx = m[0] / 2, hz = m[2] / 2, cx = M[0] * hx + M[8] * hz + M[12], cz = M[2] * hx + M[10] * hz + M[14];
      if (this.cell(f, cx, cz) < 0) continue;
      const fx = M[8] * 4, fz = M[10] * 4, rx = M[0] * 4, rz = M[2] * 4, use = sp[1], n = sp[2] || 1, dep = m[2] / 4, wid = m[0] / 4, Y = inst.y, seats = [];
      const top = (x, z) => { const t = topVoxel(inst, Math.floor(x), Math.floor(z)); return t < 0 ? Y : Math.min(t / 4, Y + 4.5); };
      // the seat is the lowest part of a chair or a sofa that is still above the legs (backs and armrests are higher)
      let low = 99; for (const v of inst.it.model.hmap) if (v >= 6 && v < low) low = v; const seatY = Y + (inst.vo + (low < 99 ? Math.min(low, 12) : 8)) / 4;
      for (let k = 0; k < n; k++) {
        let o = ((k + .5) / n - .5) * wid, fw = 0, yaw = Math.atan2(fx, fz), y = Y, far = dep / 2 + 2.6;
        if (inst.id === 'picnic_table') { o = ((k >> 1) + .5) / 2 * wid - wid / 2; fw = (k & 1 ? 1 : -1) * dep * .36; yaw = Math.atan2(-fx * (k & 1 ? 1 : -1), -fz * (k & 1 ? 1 : -1)); }
        else if (inst.id === 'sofa_corner') { o = ((k + .5) / 3 - .5) * wid * .8; fw = dep * .18; }
        else if (use === 's') fw = sp[0] === 'sofa' || sp[0] === 'arm' ? dep * .12 : 0;
        else if (use === 't') { fw = dep / 2 + 1.9; yaw += Math.PI; o = 0; far = fw + .6; }
        else if (use === 'f') { fw = dep / 2 + 2.2 + (k ? 0 : 0); o = (k - (n - 1) / 2) * 3; yaw += Math.PI; far = fw; }
        else if (use === 'l') { fw = 3.6; far = dep / 2 + 2.2; }
        const x = cx + fx * fw + rx * o, z = cz + fz * fw + rz * o;
        if (use === 's') y = sp[0] === 'swing' ? Y + 2.2 : seatY; else if (use === 'o') y = top(cx, cz); else if (use === 'l') y = top(cx + rx * o, cz + rz * o);
        seats.push({ x, z, y, yaw, ax: cx + fx * far + rx * o, az: cz + fz * far + rz * o, by: null });
      }
      f.spots.push({ kind: sp[0], use, inst, seats, in: this.inHouse(f, cx, cz) });
    }
  },
  // a free seat of one of the kinds (indoors first for the house kinds)
  seat(f, kinds, R) {
    const free = []; for (const s of f.spots) if (kinds.indexOf(s.kind) >= 0) for (const q of s.seats) if (!q.by) free.push([s, q]);
    if (!free.length) return null;
    // replaying a saved plan: the seat where the person was (one number is still drawn, so the rest of the plan comes out the same)
    const nr = this.near; if (nr) { R(); let b = free[0], bd = 1e9; for (const q of free) { const d = (q[1].x - nr[0]) ** 2 + (q[1].z - nr[1]) ** 2; if (d < bd) { bd = d; b = q; } } return b; }
    return R.pick(free);
  },
  take(a, sq) { this.drop(a); sq[1].by = a; a.seat = sq[1]; },
  drop(a) { if (a.seat) { if (a.seat.by === a) a.seat.by = null; a.seat = null; } },
  // ---- the way from where the person is to a point of a lot (or to a point on the street, L = null) ----
  lotAt(x, z) { const f = this.fams.get(Math.floor(x / SLOT)); return f && f.ready && x >= f.gx && x < f.gx + f.gw && z >= f.gz + 3.5 && z < f.gz + f.gd ? f : null; },
  route(a, L, x, z) {
    const cur = this.lotAt(a.x, a.z), sw = TOWN_SW + a.off, far = a.z < ROAD.z0; let pts = [];
    if (cur && cur === L) return this.bfs(cur, a.x, a.z, x, z) || [[x, z, 0]];
    if (cur) pts = this.bfs(cur, a.x, a.z, cur.gate[0], cur.gate[1]) || [[cur.door.x, cur.door.z, 0], [cur.gate[0], cur.gate[1], 0]];
    else if (far) { const c = Math.round(a.x / SLOT) * SLOT + a.off; pts.push([c, ROAD.fw, 1], [c, sw, 0]); }   // on the far sidewalk: back over the nearest crossing
    else if (Math.abs(a.z - sw) > 1) pts.push([a.x, sw, 0]);
    if (L) { pts.push([L.gate[0], sw, 0]); const p = this.bfs(L, L.gate[0], L.gate[1], x, z) || [[L.door.x, L.door.z, 0], [x, z, 0]]; for (const q of p) pts.push(q); }
    else { pts.push([x, sw, 0]); if (Math.abs(z - sw) > 1) pts.push([x, z, 0]); }
    return pts;
  },
  // something frightening happened (79_evt.js): drop what you are doing, run home and wait there; then the plan goes on from the step it was at
  // ev: the event; a home inside its danger zone (ev.must: a blast) is no shelter: then away along the street, out of the zone
  flee(a, say, ws, wsay, ev) {   // ws, wsay: how long to stay in and what for (the rain: 25_wx.js)
    const f = a.fam, s = a.steps[0]; if (a.re || a.hide || this.asleep(a)) return;
    if (s && s.on) { if (s.t === 'do') this.end(a, s); s.on = false; s.sub = null; }
    this.drop(a);   // up from the bench, the swing, the lounger
    if (ev && ev.must && Math.hypot(f.entry[0] - ev.x, f.entry[1] - ev.z) < ev.must) {
      const X = ev.x + (a.x >= ev.x ? 1 : -1) * (ev.must + 12);
      a.steps.unshift({ t: 'go', L: null, x: X, z: TOWN_SW + a.off, say, ex: 1, arms: 5, sp: a.sp * 1.9 }, { t: 'wait', s: ws || 8, say: '😨 ' + tr('ждёт, пока всё уляжется', 'is waiting for things to settle'), ex: 1 });
      a.cur = null; a.pause = 0; return;
    }
    a.steps.unshift({ t: 'go', L: f, x: f.entry[0], z: f.entry[1], say, ex: 1, arms: 5, sp: a.sp * 1.9 }, { t: 'wait', s: ws || 8, say: wsay || '😨 ' + tr('пережидает дома', 'is waiting it out at home'), ex: 1 });
    a.cur = null; a.pause = 0;
  },
  // ---- choosing what to do ----
  asleep(a) { const h = this.h; return h < (a.role === 'k' ? 7.6 : a.role === 'o' ? 6.6 : 7) || h >= (a.role === 'k' ? 21 : a.role === 'o' ? 21.8 : 22.6); },
  home(a) { return this.lotAt(a.x, a.z) === a.fam; },
  idle(m) { return !m.hide && (!m.steps.length || m.steps.every(s => s.soft)); },
  // the shops within two lots; a family with none that close walks as far as four lots
  shops(x) { const out = [], w = this.w, c = Math.floor(x / SLOT); for (const r of [2, 4]) { for (let i = c - r; i <= c + r; i++) if (w.T.built(i)) { const s = w.slot(i); if (s.shop) out.push(s); } if (out.length) break; } return out; },
  hosts(a, kinds) { const out = []; for (const f of this.fams.values()) if (f !== a.fam && f.ready && Math.abs(f.i - a.fam.i) <= 2 && f.mem.some(m => this.home(m) && !m.hide && !this.asleep(m)) && this.seat(f, kinds, a.rng)) out.push(f); return out; },
  can(a, x, anyHour) {
    const f = a.fam, h = this.h;
    if (x.who.indexOf(a.role) < 0 || (!anyHour && !x.h.some(r => h >= r[0] && h < r[1]))) return false;
    if (x.dog && (!f.dog || f.dog.owner)) return false;
    if (Array.isArray(x.at)) return !!this.seat(f, x.at, a.rng);
    if (x.at === 'shop') return this.shops(f.door.x).length > 0;
    if (x.at === 'visit') return this.hosts(a, x.seat).length > 0;
    if (x.at === 'you') return !!this.w.lot && Math.abs(f.i) <= 2;
    if (x.at === 'picnic') return !f.pic && f.mem.length > 1 && (anyHour || f.mem.filter(m => m !== a && this.home(m) && this.idle(m) && !this.asleep(m)).length > 0);
    if (x.fam) return f.mem.length > 1 && (anyHour || f.mem.filter(m => m !== a && this.home(m) && this.idle(m) && !this.asleep(m)).length > 0);
    return true;
  },
  choose(a) {
    const c = [], h = this.h; let sum = 0;
    for (const x of LIFE_ACTS) if (this.can(a, x)) { const wt = (x.w + (x.eve && h >= 19 ? x.eve : 0)) * (x === a.last ? .25 : 1); c.push(x, wt); sum += wt; }
    let r = a.rng() * sum; for (let i = 0; i < c.length; i += 2) if ((r -= c[i + 1]) <= 0) return c[i];
    return null;
  },
  // ---- plans: a list of steps (go → do → …); every step has a label for the 👋 tap ----
  // step kinds: go (walk to a point of a lot or along given points), do (stay in a pose until the time), hide (inside, not seen), roam (walk around an area),
  // wait (seconds), fn (a callback)
  go(a, L, x, z, say, o) { return Object.assign({ t: 'go', L, x, z, say }, o); },
  doAt(x, sq, say, d, o) { return Object.assign({ t: 'do', x, sq, say, d, soft: true }, o); },
  // want — a given thing to do (for tests, screenshots and for replaying a saved plan), otherwise by the clock and by taste.
  // Every plan draws its random numbers from its own seed a.ps: the same seed gives the same plan again (the same shop, host, walk and durations),
  // so a saved person needs only the seed, the thing to do (a.act) and how many steps of the plan are behind (a.pi). a.ld — who leads (the person's own number, or 15 — nobody)
  plan(a, want, ps) {
    const f = a.fam, st = a.steps; this.drop(a);
    const zz = want ? want === 'sleep' : this.asleep(a), x = zz ? null : want ? LIFE_BY[want] : this.choose(a);
    a.ps = ps != null ? ps : (a.rng() * 4294967296) >>> 0; a.rng = RNG(a.ps); a.pi = 0; a.ld = a.n; a.act = zz ? 'sleep' : x ? x.id : '';
    const R = a.rng;
    if (zz) { this.sleep(a); return; }
    if (!x) { st.push({ t: 'roam', area: 'in', say: '🚶 ' + tr('ходит по дому', 'is walking around the house'), d: .3, soft: true }); return; }
    a.last = x; const d = R.range(x.d[0], x.d[1]);
    if (Array.isArray(x.at)) { const sq = this.seat(f, x.at, R); this.take(a, sq); st.push(this.go(a, f, sq[1].ax, sq[1].az, x.say, { soft: true }), this.doAt(x, sq, x.say, d)); }
    else if (x.at === 'roam' || x.at === 'yard') { st.push({ t: 'roam', area: x.at === 'yard' ? 'yard' : 'in', say: x.say, d, x, soft: true }); if (x.dog) { f.dog.owner = a; st.push({ t: 'fn', fn: () => { f.dog.owner = null; } }); } if (x.id === 'tag') this.invite(a, m => m.role === 'k', m => [{ t: 'roam', area: 'yard', say: x.say, d, x, soft: true }]); }
    else if (x.at === 'shop') this.planShop(a, x, d);
    else if (x.at === 'visit') this.planVisit(a, x, d);
    else if (x.at === 'you') this.planYou(a, x);
    else if (x.at === 'picnic') this.planPicnic(a, x, d);
    else if (x.at === 'walk') this.planWalk(a, x);
  },
  // other members of the family who are at home and free join in
  // (replaying a saved plan: exactly those who were led by this person, each from the step they had reached)
  invite(a, who, steps) {
    let n = 0;
    for (const m of a.fam.mem) if (m !== a && (this.re ? m.re && m.re.ld === a.n : this.home(m) && this.idle(m) && !this.asleep(m) && (!who || who(m)))) { const s = steps(m, ++n), r = m.re; if (s) { this.set(m, s); m.ld = a.n; if (r) this.skip(m, r); } }
    return n;
  },
  set(m, steps) { this.finish(m); m.steps = steps; m.act = ''; m.pi = 0; m.ld = 15; m.re = null; },
  next(a) { const s = a.steps.shift(); if (s && !s.ex) a.pi++; },   // a step of the plan is over (ex — an extra step that is not a part of the plan: a chat)
  // going to bed: a bed on the ground floor if there is one, otherwise upstairs (not seen)
  sleep(a) {
    const f = a.fam, say = '😴 ' + tr('спит', 'is asleep'), wake = (a.role === 'k' ? 7.6 : a.role === 'o' ? 6.6 : 7) + a.rng() * .5, d = ((wake - this.h + 24) % 24) || .2;
    const sq = this.seat(f, ['bed'], a.rng), bed = '🥱 ' + tr('идёт спать', 'is going to bed');
    if (sq) { this.take(a, sq); a.steps.push(this.go(a, f, sq[1].ax, sq[1].az, bed), { t: 'do', x: LIFE_BY.nap, sq, say, d }); }
    else a.steps.push(this.go(a, f, f.entry[0], f.entry[1] + 3, bed), { t: 'hide', say, d });
  },
  planShop(a, x, d) {
    const f = a.fam, s = a.rng.pick(this.shops(f.door.x)), say = TOWN_SAY[s.shop] || x.say, fr = this.seat(f, ['fridge'], a.rng);
    a.steps.push({ t: 'go', pts: () => { const p = this.route(a, null, s.door.x, TOWN_SW + a.off); p.push([s.door.x, s.door.z, 0]); return p; }, say }, { t: 'hide', say: SHOPS[s.shop].e + ' ' + tr('в магазине', 'is in the shop'), d },
      this.go(a, f, fr ? fr[1].ax : f.entry[0], fr ? fr[1].az : f.entry[1], TOWN_SAY.home, { arms: 7, bag: SHOPS[s.shop].acc }));   // home with a bag in the colour of the shop
    if (fr && s.shop === 'grocery') a.steps.push({ t: 'do', x: LIFE_BY.fridge, sq: fr, take: true, say: '🧺 ' + tr('раскладывает покупки', 'is putting the shopping away'), d: .15 });
  },
  // a visit: the guest sits down at the neighbours' table (or on their sofa), the hosts who are free join
  planVisit(a, x, d) {
    const R = a.rng, hs = this.hosts(a, x.seat), nr = this.near && this.lotAt(this.near[0], this.near[1]), h0 = R.pick(hs), host = nr && hs.indexOf(nr) >= 0 ? nr : h0, sq = this.seat(host, x.seat, R), tv = x.id === 'visittv', kinds = x.seat;
    const here = (tv ? '📺 ' + tr('смотрит телевизор {0}', 'is watching TV {0}', host.at) : '🫖 ' + tr('пьёт чай {0}', 'is having tea {0}', host.at)), with_ = (tv ? '📺 ' + tr('смотрит телевизор с гостями', 'is watching TV with the guests') : '🫖 ' + tr('пьёт чай с гостями', 'is having tea with the guests'));
    this.take(a, sq);
    const arrive = () => { for (const m of host.mem) if (this.home(m) && this.idle(m) && !this.asleep(m) && m.rng.chance(.8)) { const q = this.seat(host, kinds, m.rng); if (!q) break; this.set(m, []); this.take(m, q); m.steps = [this.go(m, host, q[1].ax, q[1].az, with_, { soft: true }), { t: 'do', x, sq: q, say: with_, until: this.T + d }]; } };
    a.steps.push(this.go(a, host, sq[1].ax, sq[1].az, tv ? '📺 ' + tr('идёт смотреть телевизор к {0}м', 'is off to watch TV at the {0}s’', host.sur) : '🫖 ' + tr('идёт на чай к {0}м', 'is off for tea at the {0}s’', host.sur)), { t: 'fn', fn: arrive }, { t: 'do', x, sq, say: here, d },
      this.go(a, a.fam, a.fam.entry[0], a.fam.entry[1], '🏡 ' + tr('возвращается из гостей', 'is coming back from the visit')));
  },
  planYou(a, x) {
    const m = this.w.meta, dx = m.spawn.x, dz = m.oz - 1.5;
    a.steps.push({ t: 'go', pts: () => { const p = this.route(a, null, dx, TOWN_SW + a.off); p.push([dx, dz, 0]); return p; }, say: x.say },
      { t: 'fn', fn: () => { a.yaw = 0; if (Math.hypot(Walk.p.x - a.x, Walk.p.z - a.z) < 70) { Sfx.play('hi', a); toast('🔔 ' + tr('Динь-дон! К вам в гости: {0}', 'Ding-dong! A visitor: {0}', a.name + ' (' + a.fam.sur + ')'), 3200); } } },
      { t: 'wait', s: 7, arms: 3, say: '🔔 ' + tr('звонит в вашу дверь', 'is ringing your doorbell') }, this.go(a, a.fam, a.fam.entry[0], a.fam.entry[1], '🏡 ' + tr('идёт домой', 'is going home')));
  },
  // a picnic in the yard: a checked blanket with a kettle and fruit, the family sits around it
  planPicnic(a, x, d) {
    const f = a.fam, R = a.rng, H = f.hh; let at = null;
    for (let t = 0; t < 60 && !at; t++) {
      const c = this.freeCell(f, f.gx + 4, 3, f.gx + f.gw - 16, f.gz + f.gd - 12, R, false); if (!c) break;
      const q0 = this.cell(f, c[0], c[1]); let ok = true;
      for (let k = -1; k < 10 && ok; k++) for (let i = -1; i < 14; i++) { const q = q0 + k * f.gw + i; if (!f.ok[q] || H[q] !== H[q0] || this.w.occAt(f.gx + q % f.gw, H[q0], f.gz + Math.floor(q / f.gw))) { ok = false; break; } }
      if (ok) at = [Math.floor(c[0]), H[q0], Math.floor(c[1])];
    }
    const rug = Town.it('rug');
    if (!at || !rug) { a.steps.push({ t: 'roam', area: 'yard', say: '🌳 ' + tr('гуляет в саду', 'is walking in the garden'), d: .3, soft: true }); return; }
    const sl = defSlots(rug); sl[0] = ['#d8443c', MAT.checker]; if (sl[1]) sl[1] = ['#f4f1ea', MAT.fabric];
    const pic = f.pic = { until: this.T + d + .25, props: [makeInst(rug, at[0], at[1], at[2], 0, sl)], seats: [] };
    for (const [id, px, pz] of [['kettle', 5, 3], ['fruit_bowl', 7, 4], ['books_stack', 3, 4]]) { const it = Town.it(id); if (it) pic.props.push(makeInst(it, at[0] + px, at[1], at[2] + pz, 0, null, 1)); }
    for (const p of pic.props) this.props.push(p);
    const P = [[3, 1, 0], [9, 7, Math.PI], [9, 1, 0], [3, 7, Math.PI], [.8, 4, Math.PI / 2], [11.2, 4, -Math.PI / 2], [6, 7.2, Math.PI]];
    const steps = (m, n) => { const q = P[n % P.length], sq = [null, { x: at[0] + q[0], z: at[2] + q[1], y: at[1], yaw: q[2], ax: at[0] + q[0], az: at[2] + q[1], by: null }]; return [this.go(m, f, sq[1].x, sq[1].z, x.say), { t: 'do', x, sq, floor: true, say: m === a ? x.say : '🧺 ' + tr('на семейном пикнике', 'is at the family picnic'), until: pic.until - .1 - .02 * n }]; };
    this.invite(a, null, steps); a.steps = steps(a, 0);
  },
  // walks along the street: the dog on a leash, the whole family, a jog, a stroll over the zebra crossing
  planWalk(a, x) {
    const f = a.fam, R = a.rng, g = f.gate, dir = R.chance(.5) ? 1 : -1, cross = !x.far && R.chance(.55), sw = TOWN_SW, pts = [];
    if (cross) { const c1 = Math.round(g[0] / SLOT) * SLOT + R.range(-2.5, 2.5), c2 = c1 + dir * SLOT + R.range(-2.5, 2.5); pts.push([c1, sw, 1], [c1, ROAD.fw, 0], [c2, ROAD.fw, 1], [c2, sw, 0]); }
    else { const far = g[0] + dir * R.range(x.far ? 150 : 70, x.far ? 230 : 150); pts.push([far, sw, 0], [far - dir * 3, sw + 1.2, 0]); }
    const walk = (m, n, sp) => [this.go(m, f, g[0], g[1] + 1.5 + n * .1, x.say, { sp }), { t: 'wait', s: n ? .2 : 1.2, say: x.say }, { t: 'go', fix: 1, pts: () => pts.map(q => [q[0], q[1] === sw || q[1] === ROAD.fw ? q[1] + m.off : q[1], q[2]]), say: x.say, sp, arms: m === a ? x.arms : 0, lag: n * .9 },
      this.go(m, f, f.entry[0], f.entry[1], x.say, { sp })];
    let sp = x.sp || a.sp;
    if (x.fam) { for (const m of f.mem) if (m !== a && this.home(m) && this.idle(m) && !this.asleep(m)) sp = Math.min(sp, m.sp); this.invite(a, null, (m, n) => walk(m, n, sp)); }
    a.steps = walk(a, 0, sp);
    if (x.id === 'jog') { a.jog = 1; a.steps.push({ t: 'fn', fn: () => { a.jog = 0; } }); }   // a runner: a head torch where it is dark (79_lamps.js)
    const d = f.dog; if (d && !d.owner && (x.dog || (x.fam && R.chance(.7)))) { d.owner = a; d.leash = true; a.steps.push({ t: 'fn', fn: () => { d.owner = null; d.leash = false; } }); if (!x.dog) a.steps[2].arms = 6; }
  },
  // ---- living: one step of a person ----
  // a new family member starts right in the middle of the day: at the place of the first thing to do
  settle(a) {
    const f = a.fam, y = Spawn.life(null, f.entry[0], f.entry[1], { y: f.y0, body: 0 }); a.x = f.entry[0]; a.z = f.entry[1]; a.y = y == null ? f.y0 : y;   // (the floor at the door of their home: 71_spawn.js)
    this.plan(a); const s = a.steps[0];
    if (s && s.t === 'go' && s.L === f && a.steps[1] && a.steps[1].t !== 'wait') { a.x = s.x; a.z = s.z; const g = Spawn.life(null, a.x, a.z, { y: f.y0, body: 0 }); if (g != null) a.y = g; a.say = s.say; this.next(a); }
  },
  finish(a) { a.jog = 0; const s = a.steps[0]; if (s && s.on) this.end(a, s); this.drop(a); a.steps = []; },
  end(a, s) { const i = a.inst; i.legs = 0; i.arms = 0; a.tilt = 0; a.jump = 0; a.jy = 0; a.hide = false; if (s.t === 'do') { this.drop(a); if (s.back) { a.x = s.back[0]; a.z = s.back[1]; a.y = s.back[2]; } } },
  // ---- carrying on after a reload: the saved row r of a person → the same plan from the same step ----
  // false — not yet: the lot the person stands on is still being scanned, or the one who leads has not resumed yet
  resume(a, dt) {
    const r = a.re, f = a.fam;
    if ((a.reT += dt) < 4) {
      const i = Math.floor(r.x / SLOT), o = this.fams.get(i); if (r.z > -2 && i !== f.i && (o ? !o.ready : a.reT < 1.5)) return false;
      if (r.ld !== a.n && r.ld < 15 && f.mem[r.ld] && f.mem[r.ld].re) return false;
    }
    a.re = null; a.hide = false;
    const x = LIFE_BY[r.act];
    if (r.ld !== a.n || !r.act || (r.act !== 'sleep' && (!x || !this.can(a, x, true)))) return true;   // nothing to replay: a fresh plan from where they stand
    this.re = true; this.near = [r.x, r.z];
    try { this.plan(a, r.act, r.ps); this.skip(a, r); } catch (e) { console.error(e); this.finish(a); } finally { this.re = false; this.near = null; }
    return true;
  },
  skip(a, r) {
    for (let i = 0; i < r.pi && a.steps.length > 1; i++) { if (a.steps[0].t === 'do') this.drop(a); this.next(a); }
    const s = a.steps[0]; if (!s) return;
    if (s.t === 'go' && s.fix && r.wi) { s.on = true; s.p = s.pts(); s.i = Math.min(r.wi, s.p.length - 1); s.cross = !!(r.fl & 2); s.lag = 0; }   // a walk along given points: from the same point
    else if (s.d != null && r.rem > 0 && s.t !== 'go') s.d = r.rem;                                                                          // the rest of the time
    if (s.t === 'do' && s.sq[0] && Math.hypot(s.sq[1].x - a.x, s.sq[1].z - a.z) < .5) s.back = [s.sq[1].ax, s.sq[1].az, a.fam.y0];             // already in the seat: this is where to get up to
  },
  // what Ent keeps of a person (the row is described at the 'people' kind)
  row(a) {
    if (a.re) return a.re;
    const s = a.steps[0];
    return { f: a.fam.i, n: a.n, x: a.x, y: a.y, z: a.z, yaw: _ang(a.yaw), fl: (a.hide ? 1 : 0) | (s && s.cross ? 2 : 0), act: a.act || '', ps: a.ps >>> 0, pi: a.pi | 0, ld: a.ld == null ? 15 : a.ld,
      wi: s && s.on && s.fix ? s.i : 0, rem: s && s.on && s.until != null && s.t !== 'go' ? Math.max(0, s.until - this.T) : 0 };
  },
  step(a, dt, p) {
    if (a.re && !this.resume(a, dt)) return;
    if (typeof Citizen !== 'undefined') Citizen.spiralStep(null, a, dt);
    a.chatT -= dt;
    if (a.pause > 0) { a.pause -= dt; a.gait += (0 - a.gait) * Math.min(1, dt * 9); return; }
    let s = a.steps[0]; if (!s) { if (Net.puppet(a)) { a.gait += (0 - a.gait) * Math.min(1, dt * 9); return; } this.plan(a); s = a.steps[0]; if (!s) return; }   // playing together: another device decides for this person (81_net.js)
    if (a.cur !== s) { a.cur = s; if (s.say) a.say = s.say; if (s.t !== 'do') a.inst.arms = s.arms || 0; }   // a new step, or back to the one that was interrupted by a chat
    if (!s.on) {
      s.on = true;
      if (s.t === 'go') { s.p = s.pts ? s.pts() : this.route(a, s.L, s.x, s.z); s.i = 0; s.cross = false; }
      else if (s.t === 'fn') { s.fn(); this.next(a); return; }
      else { if (s.until == null && s.d != null) s.until = this.T + s.d; if (s.t === 'hide') a.hide = true; if (s.t === 'do' && s.take && s.sq[1].by !== a) { if (s.sq[1].by) { this.next(a); return; } this.take(a, s.sq); } }
    }
    let done = false;
    if (s.t === 'go') { if (s.lag > 0) { s.lag -= dt; a.gait *= .8; } else done = !this.walk(a, s, dt, s.sp || a.sp); }
    else if (s.t === 'wait') { s.s -= dt; a.gait += (0 - a.gait) * Math.min(1, dt * 9); done = s.s <= 0; }
    else if (s.t === 'hide') done = this.T >= s.until;
    else if (s.t === 'roam') {
      if (!s.sub || !this.walk(a, s.sub, dt, s.x && s.x.sp || a.sp * .55)) {
        const f = a.fam, b = f.box, c = s.area === 'in' ? this.freeCell(f, b.x0 + 2, b.z0 + 2, b.x1 - 2, b.z1 - 2, a.rng, true) : this.freeCell(f, f.gx + 3, 2, f.gx + f.gw - 3, f.gz + f.gd - 3, a.rng, false);
        s.sub = c ? { p: this.route(a, f, c[0], c[1]), i: 0 } : null; if (!c) a.gait *= .8;
      }
      done = this.T >= s.until;
    }
    else if (s.t === 'do') done = this.pose(a, s, dt) && this.T >= s.until;
    if (done) { this.end(a, s); this.next(a); }
  },
  // taking the seat: the last steps go straight to the place, then the pose
  pose(a, s, dt) {
    const q = s.sq[1], x = s.x, i = a.inst, use = s.floor ? 'f' : s.sq[0] ? s.sq[0].use : 't';
    if (!s.in) {
      const dx = q.x - a.x, dz = q.z - a.z, d = Math.hypot(dx, dz);
      if (d > .25 && use !== 't' && use !== 'f') { if (!s.back) s.back = [a.x, a.z, a.y]; const k = Math.min(d, 4 * dt); a.x += dx / d * k; a.z += dz / d * k; a.yaw = _turn(a.yaw, Math.atan2(dx, dz), dt * 8); a.gait += (1 - a.gait) * Math.min(1, dt * 9); return false; }
      s.in = true; a.gait = 0; a.yaw = q.yaw; i.arms = x.arms || 0; i.legs = x.legs || 0; a.jump = x.jump || 0;
      if (use === 's') { i.legs = x.legs || 6; a.y = q.y - i.hip / 4 + .1; }
      else if (use === 'f') { const y0 = s.floor ? q.y : a.y; i.legs = 1; a.y = y0 + .35 - i.hip / 4; s.back = [a.x, a.z, y0]; }
      else if (use === 'l') { a.tilt = -Math.PI / 2; a.y = q.y + a.it.model.size[2] / 8; i.arms = 0; }
      else if (use === 'o') { a.x = q.x; a.z = q.z; a.y = q.y; }
    }
    if (use === 'o' && !a.jump) a.gait = 1;   // the treadmill: walking on the spot
    a.jy = a.jump ? (a.jump > 1 ? Math.abs(Math.sin(Anim.t * 4.2 + a.ph)) * a.jump : Math.sin(Anim.t * 2.4 + a.ph) * a.jump) : 0;
    return true;
  },
  // walking along the points; false when the way is over
  walk(a, s, dt, sp) {
    const q = s.p[s.i]; if (!q) return false;
    const dx = q[0] - a.x, dz = q[1] - a.z, d = Math.hypot(dx, dz);
    // waiting at the curb for a gap in the traffic
    if (q[2] && !s.cross && d < .6) { Town.cross.push(a.x); if (!Town.safe(a.x)) { a.gait += (0 - a.gait) * Math.min(1, dt * 9); a.yaw = _turn(a.yaw, q[1] < a.z ? Math.PI : 0, dt * 6); return true; } s.cross = true; s.i++; return true; }
    if (d < .45 || a.jam > .6 && d < 2.4) { s.i++; s.cross = false; a.nv = null; return s.i < s.p.length; }   // (somebody stands on the very point: near enough)
    const k = Math.min(d, sp * dt);
    // inside a lot the points come from its walking grid; on the street the way is checked against the world itself, and whatever
    // stands there (a lamp, a bench, something the player has built) is walked around
    // (on a lot the grid is kept up to date with every edit, see touch; what the player has put right in the way is walked round too)
    const L = this.lotAt(a.x, a.z), nx = a.x + dx / d * k, nz = a.z + dz / d * k;
    if (!Town.loaded(a.x, a.z) || L && !a.nv && (L.ok[this.cell(L, nx, nz)] || !L.ok[this.cell(L, a.x, a.z)]) && Nav.free(nx, nz, a.y, Nav.MAN)) { a.x = nx; a.z = nz; a.nv = null; a.block = 0; a.yaw = _turn(a.yaw, Math.atan2(dx, dz), dt * 8); a.vx = dx / d * sp; a.vz = dz / d * sp; a.v = sp; }
    else {
      const r = Sim.walk(a, q[0], q[1], sp, dt, Nav.MAN);
      if (r > 0) a.block = 0;
      else if (r < 0 && (a.block = (a.block || 0) + dt) > 8 && d < 3) { s.i++; a.nv = null; return s.i < s.p.length; }
      else { a.gait += (0 - a.gait) * Math.min(1, dt * 9); return true; }
    }
    const g = this.floor(a); if (g != null) Nav.lift(a, g, dt);
    a.gait += (1 - a.gait) * Math.min(1, dt * 9);
    return true;
  },
  // the floor under the feet: from the lot's grid, on the street from the world (only where it is loaded in detail)
  floor(a) { const L = this.lotAt(a.x, a.z); if (L) { const h = L.hh[this.cell(L, a.x, a.z)]; if (h >= 0) return h; } return Town.loaded(a.x, a.z) ? Ground.at(a.x, a.z, a.y) : null; },
  // the dog: trots after its owner (on the leash or playing), otherwise potters around the yard
  stepDog(d, dt) {
    if (d.own0) { if (d.own0.re) return; d.own0 = null; }   // after a reload: waits for the one who held the leash to carry on
    const o = d.owner, f = d.fam; let sp = 3, near = .5;
    if (o && o.hide) { d.owner = null; d.leash = false; }
    if (!o || !d.leash) { d.tilt = 0; d.T = null; }
    if (o && d.leash) { Leash.follow(d, o, dt, o.gait > .3); sp = 11; near = .8; if (d.tilt) { d.gait += (0 - d.gait) * Math.min(1, dt * 9); return; } }   // on the leash: along the owner's trail, stopping to sniff (79_leash.js)
    else if (o) { const k = 4.5, sd = 2.5; d.tx = o.x - Math.sin(o.yaw) * k + Math.cos(o.yaw) * sd; d.tz = o.z - Math.cos(o.yaw) * k - Math.sin(o.yaw) * sd; sp = 11; near = 1.6; }
    else if (d.wait > 0) d.wait -= dt;
    else if (Math.hypot(d.tx - d.x, d.tz - d.z) < .6) { const c = this.freeCell(f, d.hx - 12, Math.max(1, d.hz - 10), d.hx + 12, d.hz + 10, f.R, false); if (c) { d.tx = c[0]; d.tz = c[1]; } d.wait = 1 + Sim.rnd(this.w ? this.w.seed : 1, 'dog:' + f.i, Math.floor(this.T * 60), 0) * 6; }
    const dx = d.tx - d.x, dz = d.tz - d.z, dist = Math.hypot(dx, dz);
    if (dist > near && (o || d.wait <= 0 || dist > 3)) {
      // the dog finds its own way round fences and walls (Nav.go); where the world is not loaded in detail it simply trots
      const k = Math.min(dist - near * .5, Math.min(sp, 2 + dist * 2.2) * dt), r = Town.loaded(d.x, d.z) ? Nav.go(d, d.tx, d.tz, k, Nav.DOG) : (d.x += dx / dist * k, d.z += dz / dist * k, d.nx = dx / dist, d.nz = dz / dist, 1);
      if (r < 0 && !o) { d.tx = d.x; d.tz = d.z; d.wait = 1; }   // no way to that spot: another one
      if (d.nx != null) d.yaw = _turn(d.yaw, Math.atan2(d.nx, d.nz), dt * 9);
      const g = this.floor(d); if (g != null) Drop.feet(d, g, dt);
      d.gait += ((r > 0 ? 1 : 0) - d.gait) * Math.min(1, dt * 9);
    } else { d.gait += (0 - d.gait) * Math.min(1, dt * 9); if (o) d.yaw = _turn(d.yaw, o.yaw, dt * 3); }
  },
  // two neighbours who meet on the sidewalk stop for a chat
  chats() {
    const v = this.vis;
    for (let i = 0; i < v.length; i++) { const a = v[i], s = a.steps[0]; if (a.chatT > 0 || !s || s.t !== 'go' || !s.on || Math.abs(a.z - TOWN_SW) > 3) continue;
      for (let j = i + 1; j < v.length; j++) { const b = v[j], t = b.steps[0]; if (b.chatT > 0 || b.fam === a.fam || !t || t.t !== 'go' || !t.on || Math.abs(b.z - TOWN_SW) > 3 || Math.hypot(a.x - b.x, a.z - b.z) > 3.2) continue;
        a.chatT = b.chatT = 50; if (!a.rng.chance(.5)) continue;
        for (const [m, o] of [[a, b], [b, a]]) { m.yaw = Math.atan2(o.x - m.x, o.z - m.z); m.steps.unshift({ t: 'wait', ex: 1, s: 5, arms: 3, say: '💬 ' + tr('болтает на улице: {0}', 'is having a chat with {0}', o.name + ' (' + o.fam.sur + ')') }); }
        break; }
    }
  },
  update(dt, p) {
    const w = this.w; if (!w || !w.inf) return;
    this.clock(dt * Walk.tk);   // the pace of the clock (menu ☰ → World); the residents themselves still walk at their own pace
    this.scanT -= dt;
    const e = Sim.eye(p), lr = Sim.r(Sim.visR(8.5, 1.9)), lifeSimR = [Sim.R + 140, Sim.visR(8.5, 1.9)];
    if (this.scanT <= 0) { this.scanT = 1; if (Math.abs(e.z) < 500) for (let i = Math.floor((e.x - lr) / SLOT); i <= Math.floor((e.x + lr) / SLOT); i++) if (!this.fams.has(i) && w.T.built(i)) { const s = w.slot(i); if (!s.shop && s.pop) this.fams.set(i, this.makeFam(s)); } }
    { let g = null, gd = lr + 40; for (const f of this.fams.values()) { const d = Math.abs(f.door.x - e.x); if (!f.ready && d < gd) { g = f; gd = d; } } if (g) this.buildGrid(g, 3); }
    const v = this.vis, bags = this.bags; v.length = 0; bags.length = 0;
    for (const f of this.fams.values()) {
      if (!f.ready) continue;
      for (const a of f.mem) {
        a.id = a.id || ('st:' + f.i + ':' + a.n);
        if (!a.ufo) {
          const kit = { plan: () => {}, exact: (o, _t, sdt) => this.step(o, sdt, p) };
          Sim.step(a, lifeSimR, kit, this.T, dt);
        }
        if (a.hide || a.lv === SIM.PLAN) continue;
        v.push(a);
        const col = a.cur === a.steps[0] && a.cur && a.cur.bag;
        if (col) { const b = a.bagO || (a.bagO = Folk.prop('bag', a, col)); if (b) { if (b.col !== col) { b.col = b.inst.slots[0][0] = col; instColors(b.inst); } const hs = 1.45 * Side.hand(a), cs = Math.cos(a.yaw) * hs, sn = Math.sin(a.yaw) * hs; b.x = a.x + cs; b.z = a.z - sn; b.y = a.y + Math.max(0, a.inst.hip - 7) / 4; b.yaw = a.yaw; bags.push(b); } }
      }
      if (f.dog && Sim.level(f.dog.x, f.dog.z, lifeSimR, f.dog.lv || SIM.COARSE) >= SIM.EXACT) { f.dog.lv = SIM.EXACT; this.stepDog(f.dog, dt); }
      if (f.pic && this.T > f.pic.until) { this.props = this.props.filter(q => f.pic.props.indexOf(q) < 0); f.pic = null; }
    }
    this.chats();
  },
  // ---- the neighbour whose eyes are on the screens: one of the nearest, kept for a while ----
  camAgent(p) {
    const c = this.cam, ok = a => a && !a.hide && !a.tilt && Math.hypot(a.x - p.x, a.z - p.z) < 190;
    this.camT -= 1 / 60;
    if (ok(c) && this.camT > 0) return c;
    let best = null, bd = 1e9; for (const a of this.vis) { if (!ok(a)) continue; const d = Math.hypot(a.x - p.x, a.z - p.z) * (a === c ? 1.6 : 1) * (a.steps[0] && a.steps[0].t === 'do' ? 1 : .75); if (d < bd) { bd = d; best = a; } }
    this.cam = best; this.camT = 14; return best;
  },
  tap(c) {
    if (c.dog) { Sfx.play('hi', c); toast(`🐕 ${c.name} (${c.fam.sur}): ${tr('гав!', 'woof!')}`, 2000); return; }
    Sfx.play('hi', c); Mind.say(c, 'hi'); const s = c.steps[0];
    if (s && (s.t === 'go' || s.t === 'roam' || s.t === 'wait')) { c.pause = 2; c.yaw = Math.atan2(Walk.p.x - c.x, Walk.p.z - c.z); }
    Who.open(null, c);   // the card: who it is, the family, what everybody is doing (79_who.js)
  },
};

// ---- between sessions (see Ent) ----
// 'clock': the time of the day h, the running time T (game hours; all "until" moments of the plans are measured by it), the phase of the automatic day
// and the weather chosen in ☰ (wx, Wx.mode: it belongs to the world, not to the device; saves from before kept it on the device, store 'wx')
Ent.reg('clock', { v: 2, q: { h: 1000, T: 1000, day: 10 },
  save: () => [{ h: Life.h, T: Life.T, day: Walk.dayT || 0, wx: Wx.mode }],
  // v1 kept the phase on the old scale (a day of 360 s and a night of 180 s): the same hour of the same day is restored
  load(rows, v) { const r = rows[0]; if (r) { Life.h = r.h; Life.T = r.T; Walk.dayT = v < 2 ? (r.day < 360 ? r.day / 360 * DAY_S : DAY_S + (r.day - 360) / 180 * NIGHT_S) : r.day; Wx.take(r.wx != null ? r.wx : store.get('wx', 0)); } },
});
// 'people': the neighbours (and their dogs: n = 15). Who they are follows from the seed and the number of the lot f; kept is only what happened since:
// the place, the thing they do (act), the seed of its plan (ps), how many steps of the plan are done (pi), the point of a walk (wi), the game hours left
// of the current step (rem), who leads (ld). fl: 1 — inside and not seen (a shop, upstairs), 2 — in the middle of a zebra crossing, 4 — the dog is on the leash.
// Families that were met but are not around now stay in Life.saved exactly as they were written.
Ent.reg('people', { v: 1, q: { x: 8, y: 8, z: 8, yaw: 40, rem: 200 },
  save() {
    const out = [...Life.saved.values()];
    for (const f of Life.fams.values()) if (f.ready) { for (const a of f.mem) out.push(Life.row(a)); const d = f.dog; if (d) out.push({ f: f.i, n: 15, x: d.x, y: d.y, z: d.z, yaw: _ang(d.yaw), fl: d.leash || d.own0 ? 4 : 0, ld: d.own0 ? d.own0.n : d.owner ? d.owner.n : 15 }); }
    return out;
  },
  load(rows) { for (const r of rows) Life.saved.set(r.f * 16 + r.n, r); },
});

// ---------- the broadcast: what a neighbour sees, on every TV, computer and other screen ----------
// A small separate render of the world from the neighbour's eyes, a few times a second and only while a screen is in view.
// Two textures take turns, so a TV inside the picture shows the previous frame (a picture in the picture).
const Feed = {
  W: 128, H: 88, tex: null, fbo: null, front: 0, has: false, on: false, t: 0, cam: new Camera(), vis: [], scr: [], scrT: 0, skip: null, who: null, ro: { light: null, fog: .0035 },
  init() {
    this.tex = []; this.fbo = [];
    const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, this.W, this.H);
    for (let i = 0; i < 2; i++) {
      const t = this.tex[i] = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.W, this.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const f = this.fbo[i] = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    }
    gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  },
  frame(dt, w, p, cam) {
    if (typeof Wgpu !== 'undefined' && (Wgpu.rec || Wgpu.active)) { this.on = false; return; }
    this.scrT -= dt;
    if (this.scrT <= 0) { this.scrT = .5; this.scr.length = 0; for (const i of w.insts) if (i && Math.abs(i.x - p.x) < 90 && Math.abs(i.z - p.z) < 90 && Math.abs(i.y - p.y) < 40 && i.mats.indexOf(MAT.screen) >= 0) this.scr.push(i); }
    const a = w.inf ? Life.camAgent(p) : null; this.on = !!a; this.who = a; this.t -= dt;
    if (!a || !cam.pl || this.t > 0) return;
    let see = false; for (const i of this.scr) { const d = i.d; if (cam.boxVisible(i.x, i.y, i.z, i.x + d[0], i.y + d[1], i.z + d[2])) { see = true; break; } }
    if (!see) return;
    this.t = 1 / 12; this.render(w, a);
  },
  render(w, a) {
    if (!this.fbo) this.init();
    const back = this.front ^ 1, cam = this.cam, W = this.W, H = this.H, rc = Render.cur, sv = [rc[0], rc[1], rc[2], rc[3]], pt = a.inst.legs === 1 || a.inst.legs === 6 ? -.04 : -.12, cp = Math.cos(pt);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[back]); gl.viewport(0, 0, W, H); gl.disable(gl.SCISSOR_TEST);
    gl.depthMask(true); gl.clearColor(.1, .11, .17, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    cam.fov = 1.2; cam.far = 320; cam.eye[0] = a.x + Math.sin(a.yaw) * .6; cam.eye[1] = a.y + a.jy + a.ht * .84; cam.eye[2] = a.z + Math.cos(a.yaw) * .6; cam.f[0] = Math.sin(a.yaw) * cp; cam.f[1] = Math.sin(pt); cam.f[2] = Math.cos(a.yaw) * cp; cam.update(W / H);
    rc[0] = 0; rc[1] = 0; rc[2] = W; rc[3] = H; Render.sky(cam);
    this.ro.light = w; this.ro.sh = true; this.skip = a; Walk.scene(cam, this.ro, this.vis); this.skip = null; Render.blend(false);
    rc[0] = sv[0]; rc[1] = sv[1]; rc[2] = sv[2]; rc[3] = sv[3];
    gl.bindFramebuffer(gl.FRAMEBUFFER, Render.rt.fbo); this.front = back; this.has = true;
  },
  // the main shader samples the finished texture (never the one being drawn)
  bind(u) {
    const on = this.has && this.on; gl.uniform1f(u.uFeedOn, on ? 1 : 0);
    if (on) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.tex[this.front]); gl.activeTexture(gl.TEXTURE0); }
  },
};
