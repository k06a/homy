// ---------- characters: what a person holds dear, how they feel now, what they say ----------
// The map of values of the essay "Diagonal Dynamics" (Anton Bukov, CC BY 4.0) gives every resident a character. Two axes: the "I" axis
// (survival, strength, achievement, clarity) and the "We" axis (tribe, order, warmth, wholeness). Each person has a ceiling on both, a pure
// function of their seed and age: children stand low and are full of mischief, most grown-ups stand near the diagonal, some lean to one side
// (the tilt), and some of the old are wise (clarity and wholeness). What they do in their free time leans towards what they hold dear (Mind.like).
// The cloud breathes: rest lifts a person towards the ceiling; the day's fatigue, waiting, being blocked, anger and fear lower the whole cloud,
// and a person speaks and acts from an earlier step (the strong one, frightened, looks for their own; the dutiful one splits the world in two).
// What a person says is a line of the step they stand on now, on the axis that leads in them, so one horn gets eight different answers.
// Everything is deterministic: the character follows from the seed, the fatigue from the clock, the words from the seed and the moment.
// What the players cause (a horn, a car rushing at people, standing in somebody's way) is an event stamped with the world clock (Life.T):
// it is applied here and sent to every other device as one small message ('md', 81_net.js), so everybody sees the same people react the same way.
const MIND = { far: 60, bubs: 3, show: 70, tauA: .25, tauF: .4, cool: 7 };   // cells, bubbles at once, cells a word is seen from, game hours anger and fear take to fade by e, seconds between two words of one person
// How a person gets out of the way of a car that honks or rushes at them: a manner per character, not one jump for all.
// sp — pace of the step aside (×), d — seconds they first stand facing the car, g — gait while stepping, a — arms while stepping,
// hop — a startled leap, af — seconds they then stand facing the car, aa — arms meanwhile (3 a wave, 5 hands up, 21 a shaken fist), e — the face over the words
const MIND_DODGE = {
  run:   { sp: 1.7, d: 0, g: 1.7, a: 0, hop: 0, af: 1.2, aa: 3, e: '😜' },     // a child: off at a run, then a cheeky wave
  jump:  { sp: 1.9, d: 0, g: 1.6, a: 5, hop: 1, af: .7, aa: 5, e: '😱' },     // nervous or frightened: a leap aside, hands up
  shuffle: { sp: .45, d: .5, g: .5, a: 0, hop: 0, af: .8, aa: 0, e: '🧓' },   // the old: a slow shuffle (the stick goes first)
  grump: { sp: .6, d: .7, g: .7, a: 21, hop: 0, af: 1.8, aa: 21, e: '😤' },  // strength: takes their time, glares, shakes a fist
  stall: { sp: .85, d: 1.4, g: .9, a: 0, hop: 0, af: .6, aa: 0, e: '🤨' },    // order: stands their ground a moment ("I'm in the right here"), then steps aside
  brisk: { sp: 1.25, d: 0, g: 1.2, a: 0, hop: 0, af: 0, aa: 0, e: '👍' },     // achievement: a quick efficient step, no fuss
  polite: { sp: .95, d: .15, g: 1, a: 0, hop: 0, af: 1.2, aa: 3, e: '🙏' },   // warmth, clarity, wholeness: steps aside and waves the car on
};
const MIND_I = [tr('выживание', 'survival'), tr('сила', 'strength'), tr('достижение', 'achievement'), tr('ясность', 'clarity')];
const MIND_W = [tr('племя', 'tribe'), tr('порядок', 'order'), tr('тепло', 'warmth'), tr('целостность', 'wholeness')];
// the moods: what the face says over the words
const MIND_MOOD = { h: ['😊', tr('бодрость', 'cheerful')], c: ['🙂', tr('спокойствие', 'calm')], r: ['😌', tr('отдых', 'resting')], t: ['😩', tr('усталость', 'tired')], a: ['😠', tr('злость', 'angry')], f: ['😨', tr('страх', 'scared')] };
// What each step says about a situation: i — the "I" axis, w — the "We" axis (index = the step), k — a child's mischief, o — an old person's wisdom.
// Like the eight answers about one debt in the essay: none of them is foolish, each guards what its own step holds dear.
const MIND_SAY = {
  hi: {
    i: [tr('Главное, чтобы было тепло и сытно.', 'What matters is being warm and fed.'), tr('Я тут быстрее всех на улице! Спорим?', 'I’m the fastest on this street! Want to bet?'),
      tr('У меня сегодня план: три дела, и все успею!', 'I have a plan today: three things, and I’ll get them all done!'), tr('Интересно, как всё в этом городе устроено. Каждый тут по-своему прав.', 'Interesting how this town works. Everybody here is right in their own way.')],
    w: [tr('Привет! Ты с нашей улицы? Значит, свой!', 'Hi! Are you from our street? Then you’re one of us!'), tr('Добрый день. Дорогу переходим только по зебре.', 'Good day. We cross the road only at the zebra.'),
      tr('Привет! Как ты сегодня? Хорошо, что ты здесь.', 'Hi! How are you today? Glad you’re here.'), tr('Мы все тут связаны: люди, деревья, птицы. Хорошего дня, друг.', 'We’re all connected here: people, trees, birds. Have a good day, friend.')],
    k: [tr('Догони меня!', 'Catch me!'), tr('А у меня есть секрет, но я не скажу!', 'I have a secret, but I won’t tell!'), tr('Смотри, что я умею!', 'Look what I can do!')],
    o: [tr('Не спеши. Лучшее замечает тот, кто смотрит вокруг.', 'Don’t hurry. The best is noticed by those who look around.'), tr('Каждый прав по-своему. Главное — услышать друг друга.', 'Everyone is right in their own way. What matters is hearing each other.')],
  },
  horn: {
    i: [tr('Ай! Как страшно!', 'Eek! That’s scary!'), tr('Не бибикай на меня! Я тут стою!', 'Don’t honk at me! I’m standing here!'),
      tr('Зачем сигналить? Объезжай справа, так быстрее.', 'Why honk? Go round on the right, it’s quicker.'), tr('Гудок — значит, кто-то спешит. Отойду, так всем будет лучше.', 'A horn means somebody is in a hurry. I’ll step aside, it works for everybody.')],
    w: [tr('Эй! Наших не трогай!', 'Hey! Leave our folks alone!'), tr('Сигналить без причины не положено!', 'No honking without a reason, that’s the rule!'),
      tr('Ой, я мешаю? Простите, уже отхожу.', 'Oh, am I in the way? Sorry, moving now.'), tr('Места на улице хватит всем. Проезжай спокойно.', 'There’s room on this street for everybody. Drive on calmly.')],
    k: [tr('Би-бип! Ха-ха, я тоже так умею!', 'Beep-beep! Ha-ha, I can do that too!'), tr('Ещё! Побибикай ещё!', 'Again! Honk again!')],
    o: [tr('Шумом дорогу не расчистишь. Терпение быстрее.', 'Noise doesn’t clear a road. Patience is faster.')],
  },
  rush: {
    i: [tr('Спасайся!', 'Run for it!'), tr('Эй! Смотри, куда едешь!', 'Hey! Watch where you’re going!'),
      tr('Так никуда не доедешь! Тротуар не для машин.', 'That gets you nowhere! The pavement isn’t for cars.'), tr('Опасно. Отойду и посмотрю, чем всё кончится.', 'Dangerous. I’ll step back and see how this ends.')],
    w: [tr('Ой, мама! Держимся вместе!', 'Oh, mum! Stay together!'), tr('Это против правил! Номер записан!', 'That’s against the rules! Number noted!'),
      tr('Осторожно! Все целы? Никто не ушибся?', 'Careful! Is everybody all right? Nobody hurt?'), tr('Тише, тише. Все живы, это главное. Едь бережно.', 'Easy, easy. Everybody’s alive, that’s what matters. Drive gently.')],
    k: [tr('Ух ты, чуть не задавили! Вот это прыжок!', 'Whoa, nearly got squashed! What a jump!')],
    o: [tr('Ох, мои старые кости! Спешка до добра не доводит.', 'Oh, my old bones! Haste never ends well.')],
  },
  wait: {
    i: [tr('Пропусти, пожалуйста, мне домой надо.', 'Let me through please, I need to get home.'), tr('А ну, подвинься! Я тут иду!', 'Move over! I’m walking here!'),
      tr('Я из-за тебя опаздываю. Давай быстрее разойдёмся.', 'You’re making me late. Let’s get past each other quickly.'), tr('Мы оба стоим. Я обойду слева, а ты иди прямо.', 'We’re both stuck. I’ll go round on the left, you go straight.')],
    w: [tr('Ты чей? Не наш вроде. Дай пройти.', 'Whose are you? Not one of ours, I think. Let me pass.'), tr('По правилам держатся правой стороны.', 'The rule is: keep to the right.'),
      tr('Давай я подожду. Ты тоже куда-то спешишь?', 'I’ll wait. Are you in a hurry too?'), tr('Улица общая. Разойдёмся так, чтобы обоим было хорошо.', 'The street is shared. Let’s pass so it works for both of us.')],
    k: [tr('Не пущу! Сначала скажи пароль!', 'You shall not pass! Say the password first!')],
    o: [tr('Постою. Ожидание — тоже часть дороги.', 'I’ll stand a while. Waiting is part of the road too.')],
  },
  boom: {
    i: [tr('Бежим! Прячься!', 'Run! Take cover!'), tr('Кто это сделал?! Сейчас я разберусь!', 'Who did that?! I’ll sort this out!'),
      tr('Надо скорее звонить и всё чинить!', 'We need to call for help and fix everything, fast!'), tr('Сначала все в безопасное место, потом разберёмся почему.', 'First everybody somewhere safe, then we find out why.')],
    w: [tr('Где мои? Где моя семья?!', 'Where are mine? Where’s my family?!'), tr('Без паники! Все отходим по порядку!', 'No panic! Everybody step back in order!'),
      tr('Все целы? Держимся вместе и помогаем.', 'Is everybody all right? Let’s stick together and help.'), tr('Дышим. Помогаем тем, кто рядом. Вместе справимся.', 'Breathe. Help those next to you. Together we will manage.')],
    k: [tr('Ба-бах! Вот это да! Только страшно…', 'Ka-boom! Wow! A bit scary though…')],
    o: [tr('Спокойно. Отойдём подальше и переждём. Всё проходит.', 'Calm now. Let’s step back and wait it out. Everything passes.')],
  },
  // water from a pistol, a garden hose or a mist bottle; soap bubbles popping on them (79_jet.js)
  wet: {
    i: [tr('Эй! Ну всё, держись, сейчас я тебя!', 'Hey! Right, that’s it, you’re in for it now!'), tr('Ха! Мимо! Почти мимо…', 'Ha! Missed! Almost missed…'),
      tr('Мокро, но освежает. Ладно, засчитано.', 'Wet, but refreshing. All right, that one counts.'), tr('Брызги — это тоже игра. Я в деле, но не в костюме.', 'Splashing is a game too. I’m in, just not in this suit.')],
    w: [tr('Ой! Мокро же! Зачем?..', 'Ow! That’s wet! Why?..'), tr('Так нельзя, люди же идут!', 'You can’t do that, people are walking here!'),
      tr('Ничего, высохну. Лишь бы детям весело.', 'Never mind, I’ll dry. As long as the kids have fun.'), tr('Жарко сегодня, спасибо за прохладу. Только аккуратнее.', 'It’s hot today, thanks for the cool. Just mind the others.')],
    k: [tr('А-а-а, мокро! Ещё! Ещё!', 'A-a-ah, wet! More! More!')],
    o: [tr('Эх, молодость. Я тоже так в детстве из колонки брызгался.', 'Ah, youth. I splashed from the water pump just like that as a kid.')],
  },
  bub: {
    i: [tr('Пузыри! Сейчас все полопаю!', 'Bubbles! I’ll pop them all!'), tr('Ого, какой огромный! Мой бы был больше.', 'Wow, a huge one! Mine would be bigger.'),
      tr('Красиво. Интересно, сколько он пролетит.', 'Pretty. I wonder how far it flies.'), tr('Плёнка тоньше волоса, а держит форму. Красота физики.', 'A film thinner than a hair, and it keeps its shape. The beauty of physics.')],
    w: [tr('Ой, лопнул прямо на мне!', 'Oh, it popped right on me!'), tr('Пузыри в городе! Как на празднике.', 'Bubbles in town! Like a holiday.'),
      tr('Как мило. Сразу улыбаешься.', 'How sweet. You can’t help smiling.'), tr('Пузыри у всех одинаковые: летят и лопаются. Как наши заботы.', 'Bubbles are the same for everybody: they fly and pop. Like our worries.')],
    k: [tr('Пузыри! Лови, лови его!', 'Bubbles! Catch it, catch it!')],
    o: [tr('Пусть летят. Чем выше, тем лучше примета.', 'Let them fly. The higher, the better the omen.')],
  },
  rest: {
    i: [tr('Наконец-то посидеть. Ноги гудят.', 'Finally a sit-down. My feet are buzzing.'), tr('Отдохну — и снова в бой!', 'A little rest, then back into battle!'),
      tr('Короткий отдых — и сделаю вдвое больше.', 'A short rest and I’ll get twice as much done.'), tr('Тишина помогает увидеть главное.', 'Quiet helps you see what matters.')],
    w: [tr('Хорошо, когда свои рядом.', 'It’s good when your own people are near.'), tr('Всему своё время: работе и отдыху.', 'A time for everything: for work and for rest.'),
      tr('Какой чудесный день! Хочется всех обнять.', 'What a lovely day! I want to hug everybody.'), tr('Слышишь? Птицы, ветер, люди. Всё живое дышит вместе.', 'Hear that? Birds, wind, people. Everything alive breathes together.')],
    k: [tr('Ещё пять минуточек поиграть!', 'Five more minutes of play!')],
    o: [tr('Посиди со мной. Мудрость любит тишину.', 'Sit with me. Wisdom likes quiet.')],
  },
  tired: {
    i: [tr('Сил нет… Хочу есть и спать.', 'No strength left… I want food and bed.'), tr('Не трогайте меня, я сегодня не в духе!', 'Leave me alone, I’m in a bad mood today!'),
      tr('Опять ничего не успеваю!', 'I’m behind on everything again!'), tr('Сил мало — значит, пора отдохнуть, а не спорить.', 'Low on strength? Then it’s time to rest, not to argue.')],
    w: [tr('Скорее бы домой, к своим.', 'I can’t wait to get home to my folks.'), tr('Порядок есть порядок, но я уже еле на ногах.', 'Rules are rules, but I can barely stand.'),
      tr('Простите, если я сегодня ворчу.', 'Sorry if I’m a bit grumpy today.'), tr('Даже реке нужен отдых. Завтра будет новый день.', 'Even a river needs rest. Tomorrow is a new day.')],
    k: [tr('Не хочу домой! …Ну ладно, хочу.', 'I don’t want to go home! …Okay, maybe I do.')],
    o: [tr('Годы просят отдыха. Это не слабость, это мудрость.', 'The years ask for rest. That’s not weakness, it’s wisdom.')],
  },
};
// The things in the hands of an occupation: id — the model (build/items/98_carry.mjs), at — where it is: h the hand that leads (63_side.js; side, forward, up: cells
// for a grown-up, scaled to the body), lap — on the knees, up — held high (a balloon, a net), sky — flying on a string (a kite), feet — on the ground in
// front (a ball), bench — next to the person; arms — the pose of the arms (76_life.js posed()), run — they run round while at it
const MIND_TOY = {
  net: { id: 'toy_net', at: 'up', arms: 3, run: 1 }, squirt: { id: 'art_sq_small', at: 'h', f: 1.6, u: 3.4, arms: 4, run: 1 }, kite: { id: 'toy_kite', at: 'sky', arms: 3 },
  bubbles: { id: 'art_bub_ring', at: 'h', f: 1.5, u: 3.3, arms: 4 }, birds: { id: 'art_bino_field', at: 'eye', arms: 4 }, stars: { id: 'art_tele_tri', at: 'tele', arms: 4 }, dig: { id: 'art_spade_beach', at: 'h', f: 1.4, u: 1.4, arms: 4 }, balloon: { id: 'toy_balloon', at: 'up', arms: 3 }, ball: { id: 'toy_ball', at: 'feet', run: 1 },
  hide: { run: 1 }, race: { run: 1 }, play: { id: 'toy_ball', at: 'feet', run: 1 }, tag: { run: 1 }, skip: { jump: 1, arms: 1 }, chalk: { arms: 1, legs: 3 },
  photo: { id: 'prop_camera', at: 'h', f: 1.3, u: 5.6, arms: 4 }, sketch: { id: 'prop_sketch', at: 'lap', arms: 1 }, guitar: { id: 'prop_guitar', at: 'lap', g: 1, arms: 1 },
  phone: { id: 'prop_phone', at: 'h', f: 1.2, u: 4.6, arms: 4 }, litter: { id: 'prop_litter', at: 'h', f: .3, u: 1.1, arms: 7 }, chess: { id: 'prop_chess', at: 'bench', arms: 4 },
  knit: { id: 'prop_knit', at: 'lap', arms: 1 }, paper: { id: 'prop_paper', at: 'h', f: 1.5, u: 4.1, arms: 4 }, yoga: { arms: 5 }, taichi: { arms: 3 },
  watch: {}, drill: { arms: 3 },
  snack: { id: 'prop_snack', at: 'h', f: 1.3, u: 4.3, arms: 4 }, van: { id: 'prop_icecone', at: 'h', f: 1.2, u: 4.6, arms: 4 }, fair: { id: 'prop_floss', at: 'h', f: 1.2, u: 3.6, arms: 4 }, show: {},
};
const Mind = {
  st: new Map(), bubs: [], props: [], strings: [], said: new Map(), n: 0, slot: -1, rushT: 0, blk: new Map(), hooked: false, box: null,
  reset() { this.st.clear(); this.bubs.length = 0; this.props.length = 0; this.strings.length = 0; this.said.clear(); this.blk.clear(); this.slot = -1; if (this.box) this.box.textContent = ''; },
  // ---- the character ----
  // ceilings on both axes (0..4: survival/tribe 0, strength/order 1, achievement/warmth 2, clarity/wholeness 3), the tilt, the seed of the words
  char(seed, role, age, soc) {
    const R = RNG((seed ^ 0x6d1d3c5) >>> 0), g = () => (R() + R() + R()) / 3 - .5;   // a bell curve round 0, in ±0.5
    let base = role === 'k' ? .25 + age * .075 : role === 'o' ? 1.75 : 1.4, tilt = g() * 2.4;
    base += g() * (role === 'k' ? .8 : 1.7);
    let i = base + tilt / 2, w = base - tilt / 2 + (soc != null ? (soc - .5) * .6 : 0);
    const wise = role === 'o' && R() < .4; if (wise) { i += .9; w += 1; }   // some of the old have seen the whole map
    const cap = role === 'k' ? (age < 9 ? 1.6 : 2.3) : 3.95;
    i = clamp(i, 0, cap); w = clamp(w, 0, cap);
    return { k: seed >>> 0, i, w, role, age, wise: wise || (role === 'o' && i > 2.6 && w > 2.6), cane: role === 'o' && R() < .6, ph: R() * TAU };
  },
  // the character of a body (a resident of a settlement: kept on their record; a neighbour of the home street: on the body)
  of(c) {
    const ag = c.ag; if (ag) return ag.mc || (ag.mc = this.char(ag.seed, ag.role, ag.age, ag.soc));
    if (c.mc) return c.mc;
    const f = c.fam, ws = (Life.w && Life.w.seed) | 0, s = (Math.imul((f ? f.i : 0) + 1, 0x9e3779b1) ^ Math.imul((c.n | 0) + 1, 0x85ebca6b) ^ Math.imul(ws, 0x27d4eb2f)) >>> 0;
    const age = c.role === 'k' ? 5 + s % 11 : c.role === 'o' ? 64 + s % 22 : 22 + s % 40;
    return c.mc = this.char(s, c.role || 'a', age, null);
  },
  // how much an activity of step v ('i2', 'w0', …) appeals to a person: highest where the person stands now on that axis
  like(ag, v) {
    if (!v) return 1; const m = ag.mc || (ag.mc = this.char(ag.seed, ag.role, ag.age, ag.soc)), s = +v[1] + .5, d = (v[0] === 'i' ? m.i : m.w) - s;
    return .25 + Math.exp(-d * d / .7);
  },
  // ---- the state of now ----
  // r — the reserve (1 rested … 0 spent), a — anger, f — fear, li / lw — the steps they act from now, mood — one of MIND_MOOD
  now(c) {
    const m = this.of(c), T = Life.T, h = Life.h, s = this.st.get(m.k), o = this._n || (this._n = {});
    let a = 0, f = 0; if (s) { a = s.a * Math.exp(-(T - s.t) / MIND.tauA); f = s.f * Math.exp(-(T - s.t) / MIND.tauF); }
    const rest = this.resting(c), late = h > 21 || h < 6.5;
    let tire = clamp((h - 7) / 14, 0, 1) * (m.role === 'o' ? .6 : m.role === 'k' ? .4 : .5);
    const J = c.ag && c.ag.job; if (J && J.e && J.k !== 'old' && h > J.e && Folk.works(c.ag, ((Folk.dayN() % 7) + 7) % 7)) tire += .12;   // after a working day
    const r = clamp(1 - tire + (rest ? .3 : 0) - (late ? .15 : 0), 0, 1), drop = (1 - r) * 1.1 + a * 1.3 + f * 2.2;
    o.r = r; o.a = a; o.f = f; o.rest = rest; o.li = Math.max(0, m.i - drop); o.lw = Math.max(0, m.w - drop);
    o.mood = f > .3 ? 'f' : a > .3 ? 'a' : rest ? 'r' : r < .5 ? 't' : r > .8 ? 'h' : 'c';
    return o;
  },
  resting(c) {
    if (c.inst && (c.inst.legs === 1 || c.inst.legs === 6 || c.tilt)) return true;   // sitting or lying
    const s = c.steps && c.steps[0], x = s && s.x; return !!(x && (x.id === 'tv' || x.id === 'sun' || x.id === 'nap' || x.id === 'gtea' || x.id === 'tea'));
  },
  // anger and fear go up; both fade with the world clock
  hit(c, a, f) {
    const m = this.of(c), T = Life.T, s = this.st.get(m.k);
    let a0 = 0, f0 = 0; if (s) { a0 = s.a * Math.exp(-(T - s.t) / MIND.tauA); f0 = s.f * Math.exp(-(T - s.t) / MIND.tauF); }
    this.st.set(m.k, { a: Math.min(1.5, a0 + a), f: Math.min(1.5, f0 + f), t: T });
    if (this.st.size > 600) { for (const [k, v] of this.st) if (T - v.t > 2) this.st.delete(k); }
  },
  // ---- words ----
  // the line a person says about a topic; n — the moment (the same on every device: from the world clock or the event)
  line(c, topic, n, alt) {
    const m = this.of(c), q = this.now(c), S = MIND_SAY[topic]; if (!S) return '';
    const R = hash2(m.k % 1000003, n | 0, 77);
    if (!alt && m.role === 'k' && S.k && R < .45) return S.k[(n >>> 0) % S.k.length];
    if (!alt && m.wise && S.o && R < .55 && q.f < .6) return S.o[(n >>> 0) % S.o.length];
    const L = this.lead(c, n, alt); return (L.i ? S.i : S.w)[L.st];
  },
  // the axis a person answers from at moment n (I or We, by their tilt) and the step on it they stand on now: the words and the manner agree
  lead(c, n, alt) {
    const m = this.of(c), q = this.now(c), R2 = hash2(m.k % 999983, n | 0, 78), pI = clamp(.5 + (m.i - m.w) * .35, .15, .85), i = (R2 < pI) !== !!alt;
    return { i, st: clamp(Math.floor(i ? q.li : q.lw), 0, 3) };
  },
  // the manner of getting out of a car's way (MIND_DODGE): a child runs, the old shuffle, fear leaps, anger glares; else the step they answer from
  manner(c, n, rush) {
    const m = this.of(c), q = this.now(c);
    if (m.role === 'k') return q.f > .45 ? 'jump' : 'run';
    if (m.role === 'o' && (m.cane || m.age > 72)) return 'shuffle';
    if (q.f > .45) return 'jump'; if (q.a > .5) return 'grump';
    const L = this.lead(c, n); return L.st === 0 ? 'jump' : L.st === 1 ? (L.i ? 'grump' : rush ? 'jump' : 'stall') : L.st === 2 && L.i ? 'brisk' : 'polite';
  },
  say(c, topic, n, force, face) {
    if (!c) return; if (c.of) c = c.of; if (!c.inst || !c.inst.hip) return;
    const m = this.of(c), t = now(), last = this.said.get(m.k) || 0; if (!force && t - last < MIND.cool * 1000) return false;
    // the same words twice on the screen sound like a chorus: then the other axis speaks, or nobody
    const n0 = n == null ? Math.floor(Life.T * 3600) : n, dup = t => this.bubs.some(b => b.c !== c && b.t > 0 && b.raw === t);
    let txt = this.line(c, topic, n0); if (txt && dup(txt) && !face) txt = this.line(c, topic, n0, 1); if (!txt || dup(txt)) return false;   // (with a manner the words stay those of its step: a second one alike keeps quiet)
    this.said.set(m.k, t); const q = this.now(c);
    const b = this.bubs.find(b => b.c === c) || (this.bubs.length >= MIND.bubs ? this.bubs.shift() : null) || {}; if (this.bubs.indexOf(b) < 0) this.bubs.push(b);
    b.c = c; b.raw = txt; b.s = (face || MIND_MOOD[q.mood][0]) + ' ' + sexed(c.sex, txt); b.t = 4.2;
    // and it is heard: a chibi babble in the sound of the language on the screen, from the person's place (17_babble.js)
    if (typeof Babble !== 'undefined') {
      const ag = c.ag, rSp = c.spiral ?? c.vMeme ?? (ag && (ag.vMeme ?? (ag.spiral && ag.spiral.vMeme) ?? ag.spiral));
      const sp = typeof rSp === 'number' ? rSp : clamp(Math.round(1 + (q.li + q.lw) * .875), 1, 8);
      const st = c.stress ?? (ag && ag.stress) ?? clamp(q.f * .7 + q.a * .45, 0, 1);
      const cm = c.calm ?? (ag && ag.calm) ?? clamp((q.rest ? .55 : 0) + Math.max(0, q.r - .6) * .8 - q.f - q.a, 0, 1);
      Babble.say(c, sexed(c.sex, txt), { k: m.k, sex: c.sex, age: m.age, role: m.role, mood: q.mood, spiral: sp, stress: st, calm: cm }, txt);
    }
    return true;
  },
  // ---- what the players cause: events stamped with the world clock, sent to the other devices ----
  // k: 'h' a horn, 'r' a vehicle rushing at people, 'b' somebody stands in a walker's way; x, z, yaw — where and which way; v — the speed
  horn(x, z, yaw) { this.emit('h', x, z, yaw || 0, 0); },
  emit(k, x, z, yaw, v) {
    const e = [k, Life.T, +x.toFixed(2), +z.toFixed(2), +(+yaw).toFixed(3), +(+v).toFixed(1)]; this.apply(e);
    if (typeof Net !== 'undefined' && Net.mind) Net.mind(e);
  },
  netIn(e) {
    if (!Array.isArray(e) || e.length < 6 || typeof e[0] !== 'string' || !'hrb'.includes(e[0]) || !e.slice(1, 6).every(Number.isFinite)) return null;
    this.apply(e); return e.slice(0, 6);
  },
  bodies() {
    const L = this._b || (this._b = []); L.length = 0;
    for (const a of Town.ppl) if (!a.hide && a.inst && a.inst.hip) L.push(a);
    for (const c of Folk.list) if (c.ag && !c.of && !c.hide) L.push(c);
    return L;
  },
  apply(e) {
    const [k, T, x, z, yaw, v] = e, fx = Math.sin(yaw), fz = Math.cos(yaw), n = Math.floor(T * 3600) + (k === 'h' ? 1 : k === 'r' ? 2 : 3), hit = [];
    for (const c of this.bodies()) {
      const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz), a = dx * fx + dz * fz, b = dx * fz - dz * fx;
      if (k === 'h') {
        if (d > 55) continue; const path = a > -3 && a < 40 && Math.abs(b) < 8;
        hit.push([d - (path ? 20 : 0), c, path ? b : null]);
      } else if (k === 'r') {
        if (a < -4 || a > 10 + v * 1.6 || Math.abs(b) > 9) continue;
        hit.push([a, c, b]);
      } else if (k === 'b') {
        if (d > 4.5) continue; this.hit(c, .3, 0); hit.push([d, c]);
      }
    }
    hit.sort((p, q) => p[0] - q[0]);
    // those in the way step aside, each in their own manner, nearest first
    // (the manner and the words are those of the moment before: then the horn makes them cross, the rush frightens them)
    for (let i = 0, said = 0; i < hit.length; i++) {
      const [, c, b] = hit[i]; if (k === 'b') continue; const mk = b != null ? this.manner(c, n + i, k === 'r') : null, m = this.of(c);
      if (said < 2 && i < 5 && this.say(c, k === 'h' ? 'horn' : 'rush', n + i, said === 0, mk && MIND_DODGE[mk].e)) said++;   // the two nearest with something different to say say why, from the same step as the manner
      if (k === 'h') this.hit(c, (b != null ? .35 : .15) * (m.i > m.w ? 1.3 : .8), m.role === 'k' ? 0 : b != null ? .1 : 0); else this.hit(c, .12, .5);
      if (mk) this.dodge(c, b, yaw, (k === 'r' ? 10 : 9) - Math.abs(b), k === 'r' ? 2.6 : 2.2, mk, k === 'r');
    }
    if (k === 'b') for (let i = 0; i < Math.min(2, hit.length); i++) this.say(hit[i][1], 'wait', n + i, i === 0);
  },
  // somebody else's trouble that every device sees anyway (79_evt.js): fear for those near it
  evt(ev) {
    const F = { boom: .9, fire: .5, crash: .4, monster: .7, ufo: .35, erupt: .7, arson: .5, vandal: .3, theft: .2, hurt: .2 }[ev.k]; if (!F) return;
    const r = Math.min(ev.r || 60, 120), hit = [];
    for (const c of this.bodies()) { const d = Math.hypot(c.x - ev.x, c.z - ev.z); if (d > r) continue; const k = 1 - d / r * .6; this.hit(c, ev.k === 'vandal' || ev.k === 'theft' ? .4 * k : .05, F * k); hit.push([d, c]); }
    hit.sort((p, q) => p[0] - q[0]); const n = Math.floor((ev.t || Life.T) * 3600) + 7;
    for (let i = 0; i < Math.min(2, hit.length); i++) this.say(hit[i][1], 'boom', n + i, true);
  },
  // a step aside out of the way of a vehicle: b — the side the person is on (lateral offset), yaw — the way the vehicle goes, D — how far, t — seconds
  // mk — the manner (MIND_DODGE; from the character and the moment, so every device sees the same), rush — a car rushing, not a horn: nobody stalls.
  // Returns the manner (MIND_DODGE)
  dodge(c, b, yaw, D, t, mk, rush) {
    mk = MIND_DODGE[mk] ? mk : this.manner(c, Math.floor(Life.T * 3600), rush); const M = MIND_DODGE[mk], sp = rush ? Math.max(M.sp, mk === 'shuffle' ? .8 : 1.3) : M.sp, d0 = rush ? 0 : M.d;
    const sd = b >= 0 ? 1 : -1, ox = Math.cos(yaw) * sd, oz = -Math.sin(yaw) * sd, L = clamp(D, 2.5, 10), a0 = c.dg && c.dg.a0 != null ? c.dg.a0 : c.inst ? c.inst.arms : 0;
    const o = { m: mk, d: d0, fy: yaw + Math.PI, a0, af: M.af };   // fy: facing the car (it comes along yaw, from behind them)
    if (c.ag) {   // a resident of a settlement: an offset from where the day puts them, kept off walls
      let s = sd; if (Folk.P && !Folk.open(Folk.P, c.x + ox * L, c.z + oz * L) && Folk.open(Folk.P, c.x - ox * L, c.z - oz * L)) s = -1;
      c.dg = Object.assign(o, { x: ox * L * s, z: oz * L * s, t: t + .55 / sp, k: c.dg ? c.dg.k : 0, sp });
    } else { const T = .55 / sp; c.dg = Object.assign(o, { vx: ox * L / T, vz: oz * L / T, t: T, T, k: 0, w: Math.max(t, M.af + .3) }); }   // a neighbour of the home street walks on from wherever the step took them
    return mk;
  },
  // ---- every frame ----
  update(dt, p) {
    if (!this.hooked) this.hook();
    const L = this.bodies(), T = Life.T, props = this.props, strings = this.strings, cam = Walk.cam; props.length = 0; strings.length = 0;
    // the local player's vehicle: people ahead of it jump out of its way
    const u = Walk.ride, car = u && (u.car || u), v = car && car.v || 0;
    if ((this.rushT -= dt) <= 0 && u && Math.abs(v) > 12 && !Veh.plane(car)) {
      const yaw = v < 0 ? u.yaw + Math.PI : u.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), reach = 10 + Math.abs(v) * 1.6;
      for (const c of L) { const dx = c.x - u.x, dz = c.z - u.z, a = dx * fx + dz * fz, b = dx * fz - dz * fx; if (a > -2 && a < reach && Math.abs(b) < 7 && !(c.dg && c.dg.t > .3)) { this.rushT = .45; this.emit('r', u.x, u.z, yaw, Math.abs(v)); break; } }
    }
    // standing in somebody's way on foot: they wait, then say so and get cross
    if (!u && p) for (const c of L) {
      const m = this.of(c), d = Math.hypot(c.x - p.x, c.z - p.z), want = c.ag ? c.mob : c.steps && c.steps[0] && c.steps[0].t === 'go';
      let w = this.blk.get(m.k) || 0; if (d < 3.2 && want && c.gait < .4) w += dt; else w = Math.max(0, w - dt * 2); this.blk.set(m.k, w);
      if (w > 2.4) { this.blk.set(m.k, -6); this.emit('b', p.x, p.z, 0, 0); }
    }
    if (this.blk.size > 300) this.blk.clear();
    // a word now and then from those around the player: who speaks follows from the world clock, so every device hears the same
    const slot = Math.floor(T * 120);
    if (slot !== this.slot && p) {
      this.slot = slot;
      for (const c of L) {
        const d = Math.hypot(c.x - p.x, c.z - p.z); if (d > 22) continue; const m = this.of(c); if (hash2(m.k % 1000003, slot, 91) > (d < 9 ? .05 : .02)) continue;
        const q = this.now(c); this.say(c, q.f > .3 ? 'boom' : q.a > .3 || q.mood === 't' ? 'tired' : q.rest ? 'rest' : d < 12 ? 'hi' : 'rest', slot);
      }
    }
    // poses, toys and the way they move
    for (const c of L) this.pose(c, dt, p, props, strings);
    this.tags(dt, cam);
  },
  pose(c, dt, p, props, strings) {
    const m = this.of(c), I = c.inst, k = c.ht ? c.ht / 8.3 : 1, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), t = Anim.t + m.ph;
    // the jump aside
    const g = c.dg; if (g) {
      const M = MIND_DODGE[g.m] || MIND_DODGE.jump, look = () => { g.yw = _turn(g.yw == null ? c.yaw : g.yw, g.fy, dt * 7); c.yaw = g.yw; }, hold = () => { if (c.pause != null) c.pause = Math.max(c.pause, .2); };
      const end = () => { if (I.arms === M.a || I.arms === M.aa) I.arms = g.a0 || 0; c.jy = 0; c.dg = null; };
      if (g.d > 0) { g.d -= dt; hold(); look(); if (g.vx == null && g.k) { c.x += g.x * g.k; c.z += g.z * g.k; } if (!c.mob) c.gait = 0; if (M.aa === 21) I.arms = 21; }   // first they stand and look at the car (the stubborn, the cross)
      else if (g.vx != null) {   // a neighbour of the home street: steps aside, then stands facing the car, then walks on
        if (g.t > 0) { g.t -= dt; c.x += g.vx * dt; c.z += g.vz * dt; c.gait = M.g; g.yw = null; c.yaw = _turn(c.yaw, g.m === 'grump' || M.hop ? g.fy + (Math.atan2(g.vx, g.vz) - g.fy) * .5 : Math.atan2(g.vx, g.vz), dt * 12); hold(); if (M.a) I.arms = M.a; c.jy = M.hop ? Math.sin(Math.PI * clamp(1 - g.t / g.T, 0, 1)) * 2.2 : 0; }
        else if ((g.w -= dt) > 0) { hold(); c.gait = 0; c.jy = 0; look(); if (M.aa && (g.af -= dt) > 0) I.arms = M.aa; else if (I.arms === M.aa || I.arms === M.a) I.arms = g.a0 || 0; }
        else end();
      } else {   // a resident of a settlement: an offset from where the day puts them, eased in and out
        g.t -= dt; g.k += ((g.t > 0 ? 1 : 0) - g.k) * Math.min(1, dt * (g.t > 0 ? 7 * g.sp : 1.6)); c.x += g.x * g.k; c.z += g.z * g.k;
        if (g.t > 0 && g.k < .85) { c.gait = Math.max(c.gait, M.g); if (M.a) I.arms = M.a; c.jy = M.hop ? Math.sin(Math.PI * g.k) * 2.2 : 0; }
        else if (g.t > -2.5) { c.jy = 0; if ((g.af -= dt) > 0) { look(); if (M.aa) I.arms = M.aa; if (!c.mob) c.gait = 0; } }
        if (g.t < -3) end();
      }
    }
    // what they are busy with: Folk — the id of the visit (c.aid, there unless on the way), the home street — the act of the current step
    const s = c.steps && c.steps[0], aid = c.ag ? (c.away ? '' : c.aid) : s && s.x && (s.t === 'roam' || s.t === 'do') && s.on ? s.x.id : '', T = MIND_TOY[aid];
    let run = c.ag ? c.run && c.ag.role !== 'o' : s && s.on && ((s.t === 'roam' && s.x && s.x.sp >= 7) || (s.t === 'go' && (s.sp || c.sp) > 7.5));
    if (T && T.run && c.gait > .3) run = 1;
    if (run && c.gait > .3 && !(g && g.t > 0)) { c.gait = Math.max(c.gait, 1.5); c.ph = (c.ph || 0) + dt * .3; }
    if (T && !(c.dg && (c.dg.t > 0 || c.dg.d > 0 || c.dg.af > 0)) && !c.ufo) {
      if (T.arms != null && (I.legs !== 1 && I.legs !== 6 || T.at === 'lap' || T.at === 'bench' || T.at === 'h')) I.arms = T.arms;
      if (T.legs != null && !c.gait) I.legs = T.legs;
      if (T.jump && !c.gait) c.jy = Math.abs(Math.sin(t * 5.2)) * .9; else if (T.jump) c.jy = 0;
      if (T.id) {
        const o = c.toy && c.toy.it.id === T.id ? c.toy : (c.toy = Folk.prop(T.id, c)); if (o) {
          o.yaw = c.yaw; o.tilt = 0; o.on = 1; const sit = I.legs === 1 || I.legs === 6, hy = c.y + (c.jy || 0);
          if (T.at === 'h') { const hs = 1.35 * k * Side.hand(c); o.x = c.x + cs * hs + sn * T.f * k; o.z = c.z - sn * hs + cs * T.f * k; o.y = hy + T.u * k - (sit ? 1.6 * k : 0); }
          else if (T.at === 'up') { const hs = 1.5 * k * Side.hand(c); o.x = c.x + cs * hs + sn * .8 * k; o.z = c.z - sn * hs + cs * .8 * k; o.y = hy + 5.2 * k; o.yaw = c.yaw + Math.sin(t * 2.3) * .5; }
          else if (T.at === 'lap') { o.x = c.x + sn * 1.6 * k; o.z = c.z + cs * 1.6 * k; o.y = hy + 2.3 * k; if (T.g) { const off = Side.off(c); o.yaw = c.yaw + off * Math.PI / 2; o.tilt = -1.05; o.x += cs * 1.4 * k * off; o.z -= sn * 1.4 * k * off; o.y -= .6 * k; } }
          else if (T.at === 'eye') { o.x = c.x + sn * .9 * k; o.z = c.z + cs * .9 * k; o.y = hy + 6.4 * k - (sit ? 1.6 * k : 0); o.tilt = -.35 - .15 * Math.sin(t * .4); o.yaw = c.yaw + Math.sin(t * .3) * .4; }   // binoculars to the eyes, following a bird
          else if (T.at === 'tele') { o.x = c.x + sn * 2.4 * k; o.z = c.z + cs * 2.4 * k; o.y = c.y; o.yaw = c.yaw + Math.PI; }   // a telescope on its legs in front of them
          else if (T.at === 'bench') { o.x = c.x + cs * 3.2 * k; o.z = c.z - sn * 3.2 * k; o.y = hy + 2 * k; }
          else if (T.at === 'feet') { const ph = t * (c.gait > .3 ? 4 : 1.3); o.x = c.x + sn * (2.2 + Math.sin(ph) * .6) * k; o.z = c.z + cs * (2.2 + Math.sin(ph) * .6) * k; o.y = c.y + Math.abs(Math.sin(ph * 1.5)) * (c.gait > .3 ? 1.2 : .5); o.yaw = t * 3; }
          else if (T.at === 'sky') {   // the kite: high up downwind, swaying; the string from the hand
            // downwind of the hand, as high and as far as the wind carries it (22_wind.js): in a calm it hangs low and the kid keeps trying
            const Wo = Wind.at(c.x, c.z), ws = Wo.s, lift = sstep(.18, .7, ws), wy = Math.atan2(Wo.x, Wo.z) + Math.sin(t * .4) * (.15 + .25 * lift), R = 6 + 22 * lift + 3 * lift * Math.sin(t * .7);
            if (!c.gait) c.yaw = _turn(c.yaw, wy, dt * 1.5);   // facing the kite
            o.x = c.x + Math.sin(wy) * R; o.z = c.z + Math.cos(wy) * R; o.y = c.y + 3 + 21 * lift + (1 + 2 * lift) * Math.sin(t * (1.1 + ws)); o.yaw = wy; o.tilt = .25 + .15 * Math.sin(t * (1.7 + ws * 2));
            strings.push([c.x + cs * 1.4 * k, c.y + 6.4 * k, c.z - sn * 1.4 * k, o.x, o.y + 1, o.z]);
          }
          props.push(o);
          // bubbles float up from the wand; the water pistol squirts (at the player, if a mischievous kid is near)
          // the bubbles are real ones near the player (they drift with the wind and pop on whoever they touch: 79_jet.js), a trail of tiny ones further away
          const mr = s => Sim.rnd(Walk.w ? Walk.w.seed | 0 : 1, c.name || 'm', this._rn = (this._rn | 0) + 1, s);
          if (aid === 'bubbles' && mr(0) < dt * 3) { if (p && Math.hypot(p.x - c.x, p.z - c.z) < 50 && Art.A('bub_ring')) ArtFx.blow(o.x + sn * .8, o.y + 1.6, o.z + cs * .8, sn, .2, cs, Art.A('bub_ring'), 1); else if (typeof Splash !== 'undefined') Splash.bubbles(o.x + sn * .5, o.y + 2.2, o.z + cs * .5, o.y + 9 + mr(1) * 6, 2, .9); }
          if (aid === 'dig' && mr(2) < dt * 2 && Walk.w && typeof Crash !== 'undefined') { const id = Walk.w.get(Math.floor(o.x + sn), Math.floor(c.y - 1), Math.floor(o.z + cs)); if (id) Crash.dust(o.x + sn * 1.5 - .5, c.y + .2, o.z + cs * 1.5 - .5, id, sn * 2, 4 + mr(3) * 2, cs * 2, .3, .25); }
          if (aid === 'squirt') {
            if (p && Math.hypot(p.x - c.x, p.z - c.z) < 12 && !c.gait) c.yaw = _turn(c.yaw, Math.atan2(p.x - c.x, p.z - c.z), dt * 6);
            if (mr(4) < dt * 4 && Walk.w && typeof Crash !== 'undefined') { const ids = Splash.ids(Walk.w); for (let j = 0; j < 3; j++) Crash.dust(o.x + sn * 1.8 - .5, o.y + .6 - .5, o.z + cs * 1.8 - .5, ids[j % 3], sn * (11 + mr(5) * 4), 2.5 + mr(6) * 2, cs * (11 + mr(7) * 4), .3, .22 + .1 * mr(8)); }
          }
        }
      }
    }
    // an old person with a walking stick: in the hand that does not lead (the pose of a leash, 63_side.js), its tip on the ground a little ahead (not while sitting or busy with a toy)
    if (m.cane && !(T && T.id) && I.legs !== 1 && I.legs !== 6 && !c.tilt && !c.ufo) {
      const o = c.cane || (c.cane = Folk.prop('prop_cane', c)); if (o) { const f = .9 + (c.gait > .2 ? Math.sin(t * TAU / .55 / .72) * .35 : 0); const hs = 1.45 * k * Side.off(c); o.x = c.x + cs * hs + sn * f * k; o.z = c.z - sn * hs + cs * f * k; o.y = c.y; o.yaw = c.yaw; o.tilt = 0; if (!I.arms) I.arms = 6; props.push(o); }
    }
  },
  // ---- the words above the heads: plain page elements where the heads are on the screen ----
  tags(dt, cam) {
    const hud = Walk.hud; if (!hud || typeof document === 'undefined') return;
    let box = this.box; if (!box || !box.isConnected) { box = this.box = el('<div id="mindt"></div>'); hud.insertBefore(box, hud.firstChild); }
    const hide = !cam || !cam.vp || (typeof VR !== 'undefined' && VR.two) || (typeof BigMap !== 'undefined' && BigMap.scr && BigMap.scr());
    const m = cam && cam.vp, W = hud.clientWidth, H = hud.clientHeight, e = cam && cam.eye; let i = 0;
    for (let j = this.bubs.length - 1; j >= 0; j--) { const b = this.bubs[j]; if ((b.t -= dt) <= 0 || b.c.hide) this.bubs.splice(j, 1); }
    if (!hide) for (const b of this.bubs) {
      const c = b.c, x = c.x, y = c.y + (c.jy || 0) + c.ht + 1, z = c.z; if (Math.hypot(x - e[0], z - e[2]) > MIND.show) continue;
      const cw = m[3] * x + m[7] * y + m[11] * z + m[15]; if (cw < .5) continue;
      const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / cw * .5 + .5) * W, sy = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw * .5) * H; if (sx < -120 || sy < -40 || sx > W + 120 || sy > H + 40) continue;
      let t = box.children[i++]; if (!t) { t = el('<div class="ntag say mind"></div>'); box.appendChild(t); }
      if (t._s !== b.s) { t._s = b.s; t.textContent = b.s; }
      t.style.opacity = Math.min(1, b.t * 2); t.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(-50%,-100%)`; t.style.display = '';
    }
    for (; i < box.children.length; i++) box.children[i].style.display = 'none';
  },
  // ---- the card of a person (79_who.js): where they stand on the map and how they are now ----
  card(c) {
    const body = c.fam ? c : (Folk.act.get(c.i) || { ag: c, inst: null }), m = this.of(body), q = this.now(body), mo = MIND_MOOD[q.mood];
    const si0 = clamp(Math.floor(m.i), 0, 3), sw0 = clamp(Math.floor(m.w), 0, 3), tilt = si0 === sw0 ? tr('на диагонали', 'on the diagonal') : si0 > sw0 ? tr('«Я» впереди', '“I” ahead') : tr('«Мы» впереди', '“We” ahead');
    const tag = m.role === 'k' ? ' · 😜 ' + tr('озорство', 'mischief') : m.wise ? ' · 🦉 ' + tr('мудрость', 'wisdom') : '';
    const si = clamp(Math.floor(m.i), 0, 3), sw = clamp(Math.floor(m.w), 0, 3), ni = clamp(Math.floor(q.li), 0, 3), nw = clamp(Math.floor(q.lw), 0, 3);
    return `<div class="wj">🧭 ${tr('«Я»: {0} · «Мы»: {1} · {2}', '“I”: {0} · “We”: {1} · {2}', MIND_I[si], MIND_W[sw], tilt)}${tag}</div>`
      + `<div class="wj">${mo[0]} ${tr('Сейчас: {0}, силы {1}%', 'Now: {0}, energy {1}%', mo[1], Math.round(q.r * 100))}${ni !== si || nw !== sw ? ' · ' + tr('говорит из: {0} и {1}', 'speaks from: {0} and {1}', MIND_I[ni], MIND_W[nw]) : ''}</div>`;
  },
  // ---- the hooks: horns of the townsfolk's cars, the events of the world ----
  hook() {
    this.hooked = true;
    if (typeof Sfx !== 'undefined' && Sfx.play && !Sfx._mind) { const sp = Sfx.play; Sfx._mind = 1; Sfx.play = function (k, at, ...r) { if (k === 'honk' && at && at.x != null && at !== Walk.ride) Mind.heard(at); return sp.call(this, k, at, ...r); }; }
    if (typeof Horn !== 'undefined' && Horn.toot && !Horn._mind) { const ht = Horn.toot; Horn._mind = 1; Horn.toot = function (c, ...r) { if (c && c.x != null && c !== Walk.ride && !(Walk.ride && c === (Walk.ride.car || Walk.ride))) Mind.heard(c); return ht.call(this, c, ...r); }; }
  },
  // a horn of a car of the town (every device runs its own traffic): those in front of it hear it and step aside, nothing travels
  heard(c) { const n = Math.floor(Life.T * 3600); if (this._hn === n) return; this._hn = n; this.apply(['h', Life.T, c.x, c.z, (c.v || 0) < 0 ? c.yaw + Math.PI : c.yaw || 0, 0]); },
};
// the events of 79_evt.js frighten those who are near
{ const prev = Evt.on.emit; Evt.on.emit = o => { if (prev) prev(o); Mind.evt(o); }; }
