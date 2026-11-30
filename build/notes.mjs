// Short release notes: build number → { ru: [...], en: [...] }.
// The last few go into the bundle and into version.json; the game shows them on the update card (with an RU/EN switch)
// and once after an update ("What's new"). Before publishing a new version add an entry with its number here.
export const NOTES = {
<<<<<<< HEAD
  120: {
    ru: ['Главный экран стал одним списком. Первым пунктом идёт «Новый мир»: по нажатию его настройки раскрываются прямо в списке. Ниже сохранённые миры с картинками', 'Выбранный сохранённый мир виден справа ещё до входа: тот же мир с вашими правками и мебелью, его можно вращать и приближать. Открывает его отдельная кнопка «Открыть»', 'Для нового мира справа сразу вся пачка вариантов дома картинками и срезы по этажам: нажмите на картинку, чтобы выбрать вариант или этаж', 'Картинка мира в списке обновляется при выходе из мира'],
    en: ['The start screen is one list now. “New world” comes first: tap it and its options open right in the list. The saved worlds with their pictures follow', 'The chosen saved world shows on the right before you enter: the same world with your edits and furniture, free to turn and zoom. A separate “Open” button enters it', 'For a new world the right side shows the whole pack of house variants as pictures and the cuts floor by floor: tap a picture to pick a variant or a floor', 'The picture of a world in the list is refreshed when you leave the world'],
=======
  124: {
    ru: ['Музыка стала тише и ритмичнее: появилась мягкая перкуссия (шейкер, глухой удар, деревянный щелчок), а бас и переборы играют в общем ритме',
      'Ритм меняется каждые две-три минуты: ровные шестнадцатые, «три-три-два», покачивание триолями, отскок на слабые доли, перебор «низ-верх». Между ритмами музыка делает короткую передышку, а два одинаковых ритма подряд не идут, так что она не приедается'],
    en: ['The music is quieter and more rhythmic: there is soft percussion now (a shaker, a low thump, a wooden click), and the bass and the ripple play in one rhythm',
      'The rhythm changes every two or three minutes: running sixteenths, “three-three-two”, a lilt in triplets, a bounce on the off-beats, a low-high figure. Between rhythms the music takes a short breath, and the same rhythm never comes twice in a row, so it does not get tiresome'],
  },
  123: {
    ru: ['Усадьба стала одним широким объёмом с фронтоном над колоннами, скандинавский дом одним длинным низким объёмом: их больше не спутать с коттеджем и фахверком'],
    en: ['The manor is one wide block with a pediment over the columns, the Nordic house one long low block: they can no longer be taken for the cottage or the half-timbered house'],
  },
  122: {
    ru: ['Конструктор домов переделан: виды теперь отличаются формой, а не цветом, и узнаются по одному силуэту', 'Изба: сруб цвета дерева с рядами брёвен и выпусками по углам, щипец на улицу, причелины, охлупень с коньком, крыльцо под своей крышей, резные наличники; дом квадратный, без пристроек. Стены «Бревно» теперь рубленые в любом доме', 'Голландский дом узкий и глубокий, со ступенчатым щипцом на улицу, балкой с крюком и чердачным окном. Мансардный дом: мансарда со слуховыми окнами на все четыре стороны, угловые камни, кованые балкончики', 'Фахверк и викторианский дом получили поперечные щипцы, минка получила вальмовую крышу со щипцом, шале и фермерский дом повёрнуты широким щипцом к улице', 'Риад и китайский дом строятся вокруг двора с фонтаном, у риада угловая башня. У пуэбло на крыше отступающий второй объём с лестницей, у кикладского дома наружная лестница на крышу, у средиземноморского дома смотровая башенка', 'Бунгало и барнхаус строятся одним объёмом, пристройки пуэбло и кикладского дома одноэтажные: получаются ступенчатые кубы'],
    en: ['The house constructor is rebuilt: types now differ in shape rather than in colour and can be told apart by the silhouette alone', 'Izba: a wood-coloured log frame with courses of logs and their ends sticking out at the corners, a gable to the street, bargeboards, a ridge log with a carved head, a porch under its own roof, carved window surrounds; the house is square, with no wings. The “Logs” walls are a real log frame on any house now', 'The Dutch house is narrow and deep, with a stepped gable to the street, a hoist beam with a hook and an attic window. Mansard house: a mansard with dormers on all four sides, corner stones, wrought-iron balconettes', 'The half-timbered and the Victorian house got cross gables, the minka a hip-and-gable roof, the chalet and the farmhouse turn a broad gable to the street', 'The riad and the Chinese house are built around a courtyard with a fountain, the riad has a corner tower. The adobe house carries a smaller storey set back on the roof with a ladder, the Cycladic house an outside stair to the roof, the Mediterranean house a lookout tower', 'The bungalow and the barnhouse are one plain block, the wings of the adobe and the Cycladic house are one storey high: stepped cubes'],
  },
  121: {
    ru: ['Композитор сцены: одни и те же переключатели «Рядом» теперь дают разные топологии от сида к сиду. Река идёт либо вдоль сада сзади, либо под мостом улицы и вдоль бокового забора; у моря дом стоит на прямом берегу, в бухте или на мысу с заливом до самой улицы', 'Новый переключатель 🏔️ «У горы»: гора поднимается стеной прямо у забора: сбоку, за садом, с двух сторон долиной, углом или амфитеатром. Сочетается с остальным: гора уходит в море, река прорезает в ней ущелье, с утёсом дом стоит на уступе между стеной и обрывом', 'Река и море вместе: устье теперь либо сбоку за соседями, либо прямо у угла сада', 'Под превью дома написано, какая композиция получилась; 🎲 у сида перебирает их'],
    en: ['The scene composer: the same “Nearby” switches now give different topologies from seed to seed. The river runs either along the back of the garden or under a street bridge and past the side fence; by the sea the house stands on a straight shore, in a cove or on a cape with an inlet up to the street', 'A new switch 🏔️ “By a mountain”: a mountain rises as a wall right at the fence: at one side, behind the garden, as a valley between two, a corner or an amphitheatre. It combines with the rest: the mountain drops into the sea, the river cuts a gorge through it, with a cliff the house stands on a ledge between the wall and the drop', 'A river and the sea together: the mouth is now either at the side behind the neighbours or right at the corner of the garden', 'The line under the house preview says which composition came out; 🎲 at the seed browses them'],
  },
  120: {
    ru: ['Музыка стала живее и увереннее: теперь она переливается, как арфа. Ноты аккорда бегут вверх и вниз, бас держит ровный мягкий пульс, темп быстрее, аккорды сменяются каждый такт и ведут вперёд, а мелодия почти не замолкает'],
    en: ['The music is livelier and more confident: it ripples like a harp now. The notes of the chord run up and down, the bass keeps a steady gentle pulse, the tempo is faster, the chords change every bar and lead forward, and the melody hardly ever falls silent'],
>>>>>>> origin/main
  },
  119: {
    ru: ['Живые существа больше не ходят сквозь стены, заборы и мебель. Животные, собаки и соседи сами ищут дорогу: упёрлись в препятствие, нашли обход через калитку, дверь или вокруг пруда и пошли по нему. Если пути нет совсем, существо выбирает себе другую цель',
      'Никто не проходит друг сквозь друга: люди, собаки и животные расходятся на тротуаре, держась правой стороны, обходят тех, кто стоит или сидит, вас и припаркованные машины',
      'Машины пропускают живых: тормозят перед человеком, собакой или животным на дороге и перед тем, кто только шагает на неё. Сосед подошёл к краю тротуара, и машины, которые успевают плавно остановиться, пропускают его',
      'Если животное встало на дороге, водитель ждёт, потом сигналит, и оно убегает на обочину. Животные сами пережидают проезжающую машину. Ваша собственная машина по-прежнему может расталкивать всех'],
    en: ['Living creatures no longer walk through walls, fences and furniture. Animals, dogs and neighbours find the way themselves: when something is in the way they look for a way round it, through a gate, a door or round a pond, and take it. When there is no way at all, the creature picks another goal',
      'Nobody walks through anybody: people, dogs and animals pass each other on the sidewalk keeping to the right, and walk round those who stand or sit, round you and round parked cars',
      'Vehicles give way to the living: they brake for a person, a dog or an animal on the road and for somebody who is just stepping onto it. A neighbour comes to the kerb, and the cars that can still stop gently let them cross first',
      'When an animal stands on the road, the driver waits, then sounds the horn and it runs off to the side. Animals let a passing vehicle go by on their own. Your own vehicle can still push everybody aside'],
  },
  118: {
    ru: ['Главный экран открывается списком сохранённых миров: картинка с ▶️ продолжает игру, ✏️ переименовывает, 📤 сохраняет в файл, 🗑️ удаляет. Кнопка «Новый мир» ведёт к настройкам дома и мира', 'Сид мира теперь одна hex-строка, в которой упакованы все настройки мира и дома: вставьте её в поле сида, и получите тот же мир. Сид копируется кнопкой 🌱 в списке миров, 📋 рядом с полем и в меню ☰', 'В сиде есть контрольная сумма: опечатка будет замечена. Формат рассчитан на будущие обновления: новые настройки дописываются в конец, старые сиды продолжают читаться', 'Числовые сиды и слова по-прежнему работают как случайная часть. Файл мира из более новой версии игры не импортируется наполовину, а просит обновить игру'],
    en: ['The start screen opens with the list of saved worlds: the picture with ▶️ continues the game, ✏️ renames, 📤 saves to a file, 🗑️ deletes. The “New world” button leads to the house and world options', 'The world seed is now one hex string that packs every setting of the world and the house: paste it into the seed field and you get the same world. Copy it with 🌱 in the list of worlds, 📋 next to the field or in the ☰ menu', 'The seed carries a checksum, so a typo is noticed. The format is made for future updates: new settings are appended at the end and old seeds keep working', 'Number seeds and words still work as the random part. A world file from a newer version of the game is not imported half way: it asks to update the game'],
  },
  117: {
    ru: ['В превью дома на разрезе по этажам больше нет эмодзи поверх комнат: видна настоящая мебель, та же, что будет в игре', 'Мебель в превью появляется сразу, а не после загрузки всей библиотеки: модели, нужные этому дому, рисуются вне очереди', 'Соседние дома на улице стоят в превью настоящими: в точных вокселях, с окнами, верандами и мебелью внутри, а не грубыми кубами. Разрез по этажам проходит и через них', 'Сосед между камерой и участком больше не срезается целиком: убирается только то, что действительно заслоняет участок'],
    en: ['The floor cut of the house preview no longer has emoji lying on the rooms: you see the real furniture, the same that will be in the game', 'Furniture shows in the preview right away instead of after the whole library has loaded: the models this house needs are drawn out of turn', 'The neighbours’ houses on the street are real in the preview: exact voxels with windows, verandas and furniture inside instead of coarse cubes. The floor cut goes through them too', 'A neighbour between the camera and the lot is no longer sliced away whole: only what really hides the lot is removed'],
  },
  116: {
    ru: ['Видов домов стало 22 вместо 5, и они собраны в пять традиций: Западная Европа (коттедж, фахверк, мансардный дом, голландский дом, замок, усадьба), Север и горы (шале, скандинавский дом, изба, терем), Юг и пустыни (средиземноморский дом, кикладский дом, риад, пуэбло), Азия (минка, китайский дом, бунгало, румах-гаданг) и Новое время (вилла, барнхаус, фермерский дом, викторианский дом)', 'У каждого вида свои детали: каркас с раскосами, ступенчатые щипцы, портик с колоннами, резные наличники и торцы брёвен, луковичная глава, аркада, синий купол, изразцовый портал с фонарями, балки пуэбло, красные столбы и загнутые углы крыши, тростниковая кровля, угловая башенка, веранда с перилами, стеклянные фронтоны', 'Три новые формы крыши: мансардная, ломаная и седловидная с рогами; стен стало девять: добавились цветная штукатурка, крашеная доска, бревно, тёмное дерево и глина', 'В меню тип выбирается в два шага: традиция, а внутри неё дом. Можно остановиться на традиции, тогда дом из неё выберет сид. Под стенами и крышей теперь подписано, что выбрано', 'Соседи на улице в основном строят в одной традиции, которая зависит от сида и природы вокруг: улица выглядит как одно место, а не случайный набор', 'В старых мирах дома соседей перестроятся по новым правилам; ваш дом и участок остаются как были'],
    en: ['There are 22 house types instead of 5, gathered in five traditions: Western Europe (cottage, half-timbered house, mansard house, Dutch gable house, castle, manor), North and mountains (chalet, Nordic house, izba, terem), South and deserts (Mediterranean house, Cycladic house, riad, adobe house), Asia (minka, Chinese house, bungalow, rumah gadang) and Modern times (villa, barnhouse, farmhouse, Victorian house)', 'Every type has details of its own: a frame with braces, stepped gables, a portico with columns, carved window surrounds and log ends, an onion dome, an arcade, a blue dome, a tiled portal with lanterns, adobe roof beams, red posts and upturned roof corners, a thatched roof, a corner turret, a veranda with a railing, glazed gables', 'Three new roof forms: mansard, gambrel and a saddleback roof with horns; there are nine wall finishes now: coloured plaster, painted boards, logs, dark wood and clay are new', 'The menu picks the type in two steps: a tradition, then a house inside it. You can stop at the tradition and let the seed pick the house. Walls and roof now show the name of what is chosen', 'Neighbours of a street mostly build in one tradition that follows the seed and the nature around: a street reads as one place rather than a random mix', 'In old worlds the neighbours’ houses are rebuilt by the new rules; your own house and lot stay as they were'],
  },
  115: {
    ru: ['В игре появилась музыка: спокойная, домашняя и бесконечная. Игра сочиняет её сама на ходу, поэтому она не повторяется, а у каждого мира своя мелодия',
      'Музыка следует за тобой: дома звучит колыбельная, на улице она раскрывается и чаще зовёт в дорогу, в полёте становится невесомой, а ночью затихает',
      'В меню ☰ теперь два отдельных переключателя: 🎵 музыка и 🔊 звуки'],
    en: ['The game has music now: calm, homely and endless. The game composes it as it goes, so it never repeats, and every world has a melody of its own',
      'The music follows you: a lullaby at home, more open and calling to the road outdoors, weightless in flight and hushed at night',
      'The ☰ menu now has two separate switches: 🎵 music and 🔊 sounds'],
  },
  114: {
    ru: ['Два режима освещения, переключатель «☀️ Реалистичный свет» в меню ☰. Включён: солнце идёт по небу, всё отбрасывает тени, в лесу полумрак с пятнами и лучами света. Выключен: классическая картинка, как раньше, с ровным светом без теней', 'Классический режим легче для устройства: тени и лучи в нём не считаются совсем. Выбор запоминается'],
    en: ['Two lighting modes, the “☀️ Realistic light” switch in the ☰ menu. On: the sun crosses the sky, everything casts shadows, the forest is dim with patches and shafts of light. Off: the classic picture as it was before, with even light and no shadows', 'The classic mode is lighter for the device: shadows and shafts are not computed at all. The choice is remembered'],
  },
  113: {
    ru: ['Исправлено мерцание пола, травы и дальних кубов: пока мир догружался, грубая плитка рисовалась целиком поверх точных кубов, и две поверхности в одном месте спорили. Теперь у каждого места один владелец: точные воксели, кубы 0,4 м и каждый следующий уровень никогда не рисуют одну и ту же точку, в том числе во время загрузки', 'Чёткость считается от размера окна, а не как фиксированное число: на большом мониторе игровые пиксели больше не огромные', 'Качество набирается в разы быстрее и растёт также на ходу, а не только когда вы стоите', 'Кубы 0,8 м начинаются не ближе 50 м, на больших экранах дальние уровни отодвинуты ещё сильнее'],
    en: ['Fixed the flicker of floors, grass and far cubes: while the world was loading, a coarse tile was drawn whole over the exact cubes and two surfaces in one place fought. Every place has one owner now: exact voxels, 0.4 m cubes and each coarser level never draw the same spot, also during loading', 'Sharpness is counted from the size of the window instead of a fixed number: game pixels are no longer huge on a big monitor', 'Quality rises several times faster and also grows while you walk, not only when you stand still', 'The 0.8 m cubes start no nearer than 50 m, and on big screens the far levels are pushed further away'],
  },
  112: {
    ru: ['Река и море вместе: теперь река впадает в море прямо рядом с домом. Она идёт за участками соседей и выходит к морю через воронку устья в пляже', 'Перед устьем под водой лежит песчаный бар: волны ломаются на нём, а за ним, в самом устье, стоит тихая речная вода с камышами'],
    en: ['A river and the sea together: the river now falls into the sea right beside the home. It runs behind the neighbours’ lots and reaches the sea through a funnel-shaped mouth in the beach', 'A sand bar lies under the water in front of the mouth: the swell breaks on it, and behind it, in the mouth itself, the calm river water stands with its reeds'],
  },
  111: {
    ru: ['Исправлено мигание теней на компьютерах и планшетах: когда автоматическое качество колебалось возле порога, карты теней пересоздавались, и освещение всей сцены на мгновение переключалось на упрощённое и обратно'],
    en: ['Fixed blinking shadows on computers and tablets: when the automatic quality hovered around a threshold the shadow maps were created anew, and the lighting of the whole scene switched to the plain one and back for a moment'],
  },
  110: {
    ru: ['На качелях, в кресле-качалке и в гамаке вид от первого лица теперь качается вместе с сиденьем: взгляд уходит вниз на заднем махе и вверх на переднем. Если смотреть поперёк качания, горизонт остаётся ровным'],
    en: ['On the swing, in the rocking chair and in the hammock the first-person view now swings with the seat: the look goes down on the back swing and up on the front one. Looking across the swing keeps the horizon level'],
  },
  109: {
    ru: ['Даль переделана: кубы грубеют постепенно, каждый следующий уровень вдвое крупнее и начинается вдвое дальше (0,4 м, 0,8 м, 1,6 м … 51 м), поэтому на экране куб всегда примерно одного размера',
      'Границы между уровнями больше не видны: соседние уровни растворяются друг в друге через пиксельный дизеринг',
      'Все радиусы считаются одной формулой из угла обзора и разрешения, в том числе для каждого глаза в шлеме',
      'Качество теперь одно плавное число без потолка: пока держится FPS, растут дальность вида (до 12 км), дальность точных вокселей и чёткость',
      'Дальних плиток стало в 2,5 раза меньше при той же картинке, вид на километр доступен уже на средних устройствах'],
    en: ['The distance is rebuilt: cubes get coarser gradually, every next level is twice as big and starts twice as far (0.4 m, 0.8 m, 1.6 m … 51 m), so a cube always looks about the same size on screen',
      'The borders between levels are no longer visible: neighbouring levels dissolve into each other through a pixel dither',
      'All radii come from one formula of the field of view and the resolution, per eye in a headset too',
      'Quality is one smooth number with no ceiling now: while the FPS holds, the view distance (up to 12 km), the reach of exact voxels and the sharpness keep growing',
      'There are 2.5 times fewer far tiles for the same picture, and a one kilometre view is within reach of mid-range devices'],
  },
  108: {
    ru: ['Солнце и луна теперь идут по небу по дуге: утром солнце встаёт на востоке, в полдень стоит высоко, вечером садится. Свет меняется вместе с ним: тёплый и низкий на рассвете и закате, белый днём; небо у горизонта розовеет и желтеет, облака подсвечиваются', 'Настоящие тени: дома, деревья, заборы, мебель, люди, звери и машины отбрасывают тени по направлению солнца. У основания предмета тень чёткая, чем дальше от него, тем мягче; за день тени поворачиваются и удлиняются к вечеру. Ночью тени даёт луна', 'В густом лесу под кронами теперь темно: свет пробивается пятнами сквозь листву, пятна дрожат на ветру, а в воздухе видны лучи солнца, особенно утром и вечером, если смотреть против света', 'Качество теней подстраивается само вместе с остальной графикой, новых настроек нет'],
    en: ['The sun and the moon now cross the sky along an arc: the sun rises in the east, stands high at noon and sets in the evening. The light follows it: warm and low at dawn and dusk, white by day; the sky turns pink and yellow at the horizon and the clouds catch the colour', 'Real shadows: houses, trees, fences, furniture, people, animals and cars cast shadows away from the sun. A shadow is crisp at the foot of a thing and softer further away; shadows turn through the day and grow long by the evening. At night the moon casts them', 'A dense forest is dark under the crowns now: light breaks through the leaves in patches that tremble in the wind, and shafts of sunlight hang in the air, best seen in the morning and evening when you look towards the sun', 'Shadow quality adapts by itself together with the rest of the graphics; there are no new settings'],
  },
  107: {
    ru: ['Игра стала легче на 37%: код теперь сжимается при сборке, а мебель, машины, животные и люди из каталога больше не хранятся как готовые модели. Игра хранит их описания и рисует модели сама при запуске',
      'Все 27 языков теперь внутри игры: язык переключается без интернета. Вместе с языками игра весит примерно столько же, сколько раньше весила без них'],
    en: ['The game is 37% lighter: the code is now minified by the build, and the furniture, cars, animals and people of the catalog are no longer stored as finished models. The game keeps their descriptions and draws the models itself on start',
      'All 27 languages are now inside the game: the language switches without the internet. With the languages the game weighs about what it used to weigh without them'],
  },
  106: {
    ru: ['Прыжками теперь можно карабкаться: игрок сам находит, за что зацепиться, по форме препятствия. Верх забора или живой изгороди, перила, ветка, уступ куста, подоконник: всё, где над твёрдым кубиком есть свободное место',
      'Низкий заборчик, перила или куст берутся одним прыжком. Если зацеп выше, руки держатся за него, падение превращается в медленное сползание, и следующий прыжок начинается уже с этой высоты: два-три прыжка подряд, и вы наверху или на той стороне. Можно просто держать прыжок и идти на препятствие',
      'Гладкая стена остаётся стеной: если в пределах рук зацепиться не за что, залезть нельзя. От третьего лица видно, как персонаж повисает, подняв руки'],
    en: ['Jumps now let you climb: the player finds what to hold on to by the shape of the obstacle. The top of a fence or a hedge, a railing, a branch, a step of a bush, a window sill: anything where there is free space above a solid block',
      'A low fence, a railing or a bush takes one jump. When the hold is higher, the hands grab it, the fall turns into a slow slide and the next jump starts from that height: two or three jumps in a row and you are on top or on the other side. You can also just keep jump pressed and walk into the obstacle',
      'A smooth wall stays a wall: with nothing to hold within the reach of the hands there is no way up. In the third person you can see the character hang with the hands up'],
  },
  105: {
    ru: ['Полёт в VR управляется головой: посмотрите в сторону, и мир плавно поворачивается туда, пока вы не вернёте голову в центр. Чем сильнее поворот головы, тем быстрее разворот', 'Центр задаётся сам: это направление, куда вы смотрели, когда начали движение', 'Взгляд вверх или вниз в полёте набирает высоту или снижает вдоль взгляда', 'Толчок левой рукой вперёд теперь меряется расстоянием от головы до руки, так что повороты головы в полёте не сбивают тягу'],
    en: ['Flying in VR is steered with the head: look aside and the world turns smoothly that way until the head is back at the centre. The further the head is turned, the faster the turn', 'The centre sets itself: it is where you were looking when you started to move', 'Looking up or down in flight climbs or sinks along the gaze', 'The forward push of the left hand is now measured as the distance from the head to the hand, so turning the head in flight does not break the thrust'],
  },
  104: {
    ru: ['VR, голые руки: поворот головы или всего корпуса при сжатых пальцах больше не считается движением руки. Раньше он включал поворот или ходьбу, и это вращение складывалось с поворотом головы', 'Поворот правой рукой начинается после 2 см хода, случайное дрожание руки его не запускает'],
    en: ['VR, bare hands: turning the head or the whole body with the fingers pinched no longer counts as a move of the hand. It used to start turning or walking, and that spin added itself to the turn of the head', 'Turning with the right hand starts after 2 cm of travel, a small tremble of the hand does not trigger it'],
  },
  103: {
    ru: ['В море теперь настоящие волны: крупная крутая зыбь из воксельных ступеней, с острыми гребнями и длинными пологими впадинами. Волны приходят сериями: несколько высоких, потом затишье. Высота и направление зыби свои в каждом мире, а ветер добавляет короткую рябь',
      'У берега волна растёт, заваливается вперёд и рушится пеной. В проливах, бухтах и у парома море спокойное; озёра и реки остаются тихими',
      'Сёрферы ловят настоящий гребень и едут по нему к пляжу, вёсельная лодка поднимается на волну и качается на её склоне, утки и чайки плавают по ней',
      'Вся вода стала живее: под пологим углом она отражает небо и скрывает дно, а у ног остаётся прозрачной; напротив солнца по воде бежит дорожка из бликов'],
    en: ['The sea has real waves now: a big steep swell made of voxel steps, with sharp crests and long flat troughs. Waves come in sets: a few tall ones, then a lull. Every world has its own swell height and direction, and the wind adds short chop on top',
      'Near the shore a wave grows, leans forward and breaks into foam. Straits, bays and the ferry crossing stay calm; lakes and rivers are as quiet as before',
      'Surfers catch a real crest and ride it to the beach, the rowing boat climbs the wave and pitches on its slope, ducks and gulls float over it',
      'All water looks more alive: at a low angle it mirrors the sky and hides the bottom, at your feet it stays clear; a path of sun sparks runs across it towards the sun'],
  },
  102: {
    ru: ['Ночью мир светится: появились биолюминесцентные растения. В лесу это гнилушки и подушки мха, на лугу лунные цветы, в тропиках орхидеи и соцветия в кронах, в осеннем лесу янтарные опята, под сакурой розовые ночные цветы, в саванне янтарные колоски, в снегах ледяные колокольчики, в пустыне ночные цветы кактусов',
      'У воды светятся камыши и кувшинки, на болоте блуждающие огоньки и кончики свисающих лиан, в море верхушки водорослей. В грибном лесу светятся пластинки и пятна гигантских грибов',
      'Днём эти растения бледные и неприметные, а в темноте каждое мерцает в своём ритме и мягко подсвечивает землю и стволы вокруг. Растут они полянами, гуще всего в глухом лесу'],
    en: ['The world glows at night: bioluminescent plants have appeared. Foxfire mushrooms and moss cushions in the forest, moon flowers in the meadow, orchids and blossoms in the crowns of the tropics, amber honey fungus in the autumn forest, pink night blossoms under the sakura, amber grass ears in the savanna, frost bells in the snow, night flowers on desert cacti',
      'By the water the reeds and water lilies glow, in the swamp will-o’-the-wisps and the tips of hanging strands, in the sea the tops of the kelp. In the mushroom forest the gills and spots of the giant mushrooms shine',
      'By day these plants are pale and plain; in the dark each one pulses in a rhythm of its own and softly lights the ground and the trunks around it. They grow in glades, thickest in the deep forest'],
  },
  101: {
    ru: ['Свежие скриншоты игры на странице проекта: дом на утёсе над морем, остров с мостом и паромом, пляж с прибоем, город, жители со своей жизнью, поездка за рулём, полёт на драконе, лесной пожар с пожарной машиной',
      'Игра теперь под лицензией MIT'],
    en: ['Fresh screenshots of the game on the project page: a house on a cliff above the sea, an island with a bridge and a ferry, a beach with surf, a city, residents with lives of their own, driving, a dragon flight, a forest fire with the fire engine',
      'The game is now under the MIT license'],
  },
  100: {
    ru: ['Теперь можно сидеть: на диванах, креслах, стульях, пуфах, кроватях, шезлонгах, садовых скамейках, за столом для пикника, на скамье парома. Подойдите, и появится кнопка «🪑 Сесть» (клавиша G, в VR двойной жест), встать можно кнопкой, шагом или прыжком',
      'Качели, кресло-качалка и гамак качаются вместе с вами, и сильнее, чем пустые. От третьего лица видно, как персонаж сидит',
      'Сидеть можно и там, где мебель сложена из кубиков: скамейки в посёлках и на автобусных остановках, барные стулья в кафе, любой построенный вами уступ высотой с сиденье, если на него посмотреть'],
    en: ['You can sit down now: on sofas, armchairs, chairs, poufs, beds, loungers, garden benches, at the picnic table, on the ferry bench. Walk up and the “🪑 Sit down” button appears (key G, the double gesture in VR); stand up with the button, a step or a jump',
      'The swing, the rocking chair and the hammock swing together with you, and wider than when empty. In the third person you can see your character seated',
      'You can also sit where furniture is made of blocks: benches in settlements and at bus stops, bar stools in cafés, any ledge of seat height you have built, once you look at it'],
  },
  99: {
    ru: ['Игра теперь на 27 языках: английский, китайский, хинди, испанский, арабский, французский, бенгальский, португальский, русский, украинский, белорусский, индонезийский, урду, немецкий, японский, маратхи, телугу, турецкий, тамильский, вьетнамский, корейский, персидский, итальянский, суахили, панджаби, тайский и филиппинский',
      'Язык меняется в любой момент прямо в игре: список «Язык» в меню ☰ и на экране создания дома. Всё переводится сразу, без перезагрузки, мир при этом остаётся тем же',
      'Переведено всё: меню, подсказки, каталог мебели, карточки жителей с их занятиями и планами на день, вывески, расписание парома, сообщения о событиях. При первом запуске язык берётся из настроек браузера'],
    en: ['The game now speaks 27 languages: English, Chinese, Hindi, Spanish, Arabic, French, Bengali, Portuguese, Russian, Ukrainian, Belarusian, Indonesian, Urdu, German, Japanese, Marathi, Telugu, Turkish, Tamil, Vietnamese, Korean, Persian, Italian, Swahili, Punjabi, Thai and Filipino',
      'The language can be changed at any moment right in the game: the “Language” list in the ☰ menu and on the house creation screen. Everything is translated at once, with no reload, and the world stays the same',
      'Everything is translated: menus, hints, the furniture catalog, the cards of the residents with what they are doing and their plans for the day, shop signs, the ferry timetable, event messages. On the first start the language comes from the browser settings'],
  },
  98: {
    ru: ['На телефоне кнопка прыжка больше не закрывает нижний ряд: она сама поднимается над ним. Вместе с ней поднимаются кнопка действия, «За руль» и панель расстановки мебели',
      'Нижний ряд на узком экране переносится на вторую строку и больше не уходит за края',
      'Кнопки полёта 🔼 🔽 сами уступают место соседним кнопкам, а подсказка у ☰ не заезжает под кнопки справа'],
    en: ['On a phone the jump button no longer covers the bottom row: it rises above it by itself. The action button, Drive and the furniture placing pad rise with it',
      'On a narrow screen the bottom row wraps to a second line and no longer runs off the edges',
      'The fly buttons 🔼 🔽 make way for their neighbours, and the hint next to ☰ no longer slips under the buttons on the right'],
  },
  97: {
    ru: ['У причала за садом теперь стоит настоящая вёсельная лодка: подойдите к борту, сядьте на вёсла и гребите джойстиком куда хватит воды', 'Лодка остаётся там, где вы её оставили, и после перезагрузки тоже; камыши ей не мешают, а берег, сваи, камни и паром останавливают', 'Лодка есть везде, где мостки выходят на воду: на острове, у озера, реки и моря. С острова с паромом на ней можно уплыть и ночью'],
    en: ['A real rowing boat is now moored at the jetty behind the garden: step up to its side, take the oars and row with the joystick wherever the water reaches', 'The boat stays where you leave it, after a reload too; reeds do not stop it, the shore, piles, rocks and the ferry do', 'There is a boat wherever the boardwalk reaches the water: on an island, by a lake, a river and the sea. From a ferry island it takes you across at night as well'],
  },
  96: {
    ru: ['Маршрут домой на миникарте: яркая линия ведёт по дорогам от вас до калитки: по своей улице, переулкам, дороге в город и городским улицам. Под картой теперь расстояние по дороге',
      'Вдали от дорог остаётся стрелка на дом, а как только рядом появится дорога, маршрут строится снова',
      'Карту можно увеличить: кнопки − и + под ней или касание самой карты. Круг растёт быстрее, чем картинка в нём, поэтому с каждым шагом видно больше (радиус 42, 56 и 74 м); ещё два шага раздвигают обзор до 147 и 294 м, там видны улицы города и дорога к нему'],
    en: ['A route home on the minimap: a bright line leads along the roads from you to your gate, over the home street, side streets, the road to town and the town streets. The distance under the map is now the distance by road',
      'Away from any road the arrow to the house is all that is left; as soon as a road is near, the route comes back',
      'The map can be enlarged with the − and + buttons under it or by a tap on the map. The circle grows faster than the picture inside it, so every step shows more (a radius of 42, 56 and 74 m); two more steps widen the view to 147 and 294 m, with the streets of the town and the road to it'],
  },
  95: {
    ru: ['Посадка в транспорт и выход теперь без рывка: дверь открывается, вы залезаете внутрь с того места, где стояли, и дверь закрывается. Вид плавно переходит от ходьбы к вождению, а всё вокруг остаётся на своих местах',
      'У легковой, малолитражки, минивэна, пикапа и пожарной машины открываются двери: своя у каждого места',
      'Водитель, который уступает вам руль, пересаживается на соседнее сиденье на ваших глазах, а из полной машины выходит и ждёт рядом',
      'Если нажать «Выйти» на ходу, машина сначала затормозит, а потом откроется дверь'],
    en: ['Getting into a vehicle and out of it is seamless now: the door swings open, you climb in from where you stood, and the door shuts. The view glides from walking to driving and everything around stays where it was',
      'The car, the mini, the van, the pickup and the fire engine have doors that open, one for every seat',
      'The driver who lets you take the wheel slides over to the next seat in front of you, and from a full car steps out and waits beside it',
      'Press “Get out” while rolling and the vehicle brakes first, then the door opens'],
  },
  94: {
    ru: ['На части островов вместо моста теперь ходит паром: у острова и на берегу каменные причалы, палуба вровень с ними, так что на паром просто заходят пешком и едут стоя', 'Паром ходит по расписанию с 6:00 до 21:00: с берега в 6:45, 9:45, 12:45, 15:45 и 18:45, с острова в 8:15, 11:15, 14:15, 17:15 и 20:15; ночью стоит у берега. У причала подсказка говорит, когда ближайший рейс, а тап по парому показывает всё расписание', 'Паромщиков двое, они работают посменно и живут в доме у причала: один стоит у штурвала, другой дома, перед сменой и после неё каждый идёт пешком между домом и паромом', 'Улица на берегу кончается у причала разворотной площадкой: автобус из города делает на ней круг и уезжает обратно, машины разворачиваются'],
    en: ['On some islands a ferry now sails instead of the bridge: stone quays at the island and on the shore, the deck level with them, so you simply walk aboard and ride standing', 'The ferry runs on a timetable from 6:00 to 21:00: from the shore at 6:45, 9:45, 12:45, 15:45 and 18:45, from the island at 8:15, 11:15, 14:15, 17:15 and 20:15; at night it is moored at the shore. A hint at the quay tells when the next one leaves, and a tap on the ferry shows the whole timetable', 'There are two ferrymen, they work in shifts and live in the house by the quay: one stands at the wheel, the other is at home, and before and after a shift each walks between the house and the ferry', 'The street on the shore ends at the quay in a turning place: the bus from town makes a loop there and drives back, cars turn around'],
  },
  93: {
    ru: ['Соседи по вашей улице тоже пугаются: увидев чудовище, пожар или аварию, дети и осторожные бросают дела, бегут домой и пережидают там, а потом возвращаются к тому, чем занимались. Остальные останавливаются посмотреть, ближайший звонит в службу'],
    en: ['The neighbours of your street get frightened too: seeing a monster, a fire or a crash, children and the careful drop what they are doing, run home and wait there, then go back to what they were busy with. The others stop to look, the nearest one phones the service'],
  },
  92: {
    ru: ['Меню ☰ стало ещё короче: убраны ползунки ветра и скорости ходьбы. У каждого мира теперь свой ветер от сида: где-то тише, где-то ветренее, а порывы и затишья меняются сами',
      'Экран создания мира: убрана «Дальность», окрестности в предпросмотре подстраиваются под автоматическое качество'],
    en: ['The ☰ menu got shorter again: the wind and walking speed sliders are gone. Every world has its own wind from the seed now: calmer here, windier there, with gusts and lulls changing by themselves',
      'World creation screen: "View distance" is gone, the surroundings in the preview follow the automatic quality'],
  },
  91: {
    ru: ['Водить стало проще: ваш транспорт больше не встаёт как вкопанный. Другие машины, автобусы и повозки он сдвигает вбок со своего пути, и их водители потом сами возвращаются на полосу',
      'Пешеходы, собаки и животные тоже не останавливают машину: они отскакивают в сторону и говорят, что о вас думают',
      'У домов, заборов и деревьев машина скользит вдоль препятствия и сама доворачивает нос, столбы и углы объезжает, а в лоб упирается мягко: можно сдать назад и ехать дальше',
      'Если в машине нет свободных мест, водитель всё равно уступит вам руль и вернётся за него, когда вы выйдете'],
    en: ['Driving got easier: your vehicle no longer stops dead. It shoves other cars, buses and wagons sideways out of its way, and their drivers find the way back to their lane afterwards',
      'People, dogs and animals do not stop it either: they jump aside and tell you what they think',
      'At houses, fences and trees the vehicle slides along the obstacle and turns its nose that way, steps around posts and corners, and meets a wall head-on softly: back up and drive on',
      'When every seat is taken the driver still lets you take the wheel and gets back behind it when you leave'],
  },
  90: {
    ru: ['Машина у тротуара на проспекте больше не пустеет сама собой: люди выходят, идут по тротуару до двери магазина или конторы, проводят там время и возвращаются к отъезду', 'Кто ездил за покупками, несёт сумку цвета магазина и кладёт её в багажник; в пикапе сумка едет в кузове. Собака ждёт хозяев в машине', 'У каждой машины своя цель поездки: покупки, работа или прогулка', 'Семья с вашей улицы, у которой рядом нет магазина, теперь ходит в магазин подальше'],
    en: ['A car at the kerb of the avenue no longer just empties: its people get out, walk along the sidewalk to the door of a shop or an office, spend some time there and come back in time to leave', 'Whoever went shopping carries a bag in the colour of the shop and puts it in the boot; in a pickup the bag rides in the bed. The dog waits for its people in the car', 'Every car has its own reason for the trip: shopping, work or a walk', 'A family of your street with no shop next door now walks to one further away'],
  },
  89: {
    ru: ['Транспорт можно остановить касанием: коснитесь проезжающей машины, автобуса, трактора, велосипедиста, всадника или повозки, и они затормозят и подождут вас. Достаёт издалека, не нужно бежать наперерез',
      'Подойдите к водительской двери и нажмите «За руль»: водитель пересядет рядом, а вы поведёте джойстиком. У пассажирской двери кнопка «Сесть», и вас просто подвезут',
      'Если вы не подошли, через несколько секунд транспорт уедет дальше. При первой встрече с машиной игра один раз подсказывает, как это работает'],
    en: ['Traffic can be stopped with a tap: tap a passing car, bus, tractor, cyclist, rider or wagon and it brakes and waits for you. It works from a distance, no need to run into its way',
      'Walk up to the driver’s door and press Drive: the driver moves over and you steer with the joystick. At the passenger door the button says Get in and you simply get a lift',
      'If you do not come, the vehicle drives on after a few seconds. The first time traffic passes you the game explains this once'],
  },
  88: {
    ru: ['Если графика не запустилась, вместо пустого экрана игра показывает сообщение и кнопку перезагрузки', 'Перед перезагрузкой при обновлении игра освобождает графическую память вкладки'],
    en: ['If the graphics fail to start, the game shows a message and a reload button instead of an empty screen', 'Before the reload on update the game frees the graphics memory of the tab'],
  },
  87: {
    ru: ['Соседи по вашей улице тоже открываются по нажатию: в карточке видно, чем человек занят, что он сделает дальше и чем сейчас занята вся его семья. По именам родных можно перейти к ним, 👁 ведёт камеру следом', 'Сосед несёт покупки из магазина домой в сумке цвета магазина', 'Собаки катаются в машинах на заднем сиденье, а в кузове пикапа ездят сумки с покупками', 'Соседи, которые на улице, останавливаются и оборачиваются на происшествие'],
    en: ['The neighbours of your street open on a tap too: the card shows what the person is doing, what comes next and what the whole family is busy with now. The names of relatives lead to them, 👁 makes the camera follow', 'A neighbour carries the shopping home in a bag of the colour of the shop', 'Dogs ride in cars on the back seat, and shopping bags travel in the bed of a pickup', 'Neighbours who are outdoors stop and turn to look when something happens'],
  },
  86: {
    ru: ['На пожар теперь выезжает настоящая пожарная машина: красная, с лестницей, синими маячками и сиреной. Она выезжает из пожарной части ближайшего города, приезжает к горящим деревьям к обещанному времени, стоит рядом, пока расчёт тушит огонь, и возвращается обратно',
      'Пожарная машина твёрдая, как остальной транспорт: в неё можно сесть и на ней можно прокатиться. Она появилась и в каталоге сада',
      'Пока машина едет к пожару напрямик, через поля и воду: дорог вне улиц ещё нет'],
    en: ['A real fire engine answers a fire call now: red, with a ladder, blue beacons and a siren. It leaves the fire station of the nearest town, reaches the burning trees by the promised time, stands by while the crew fights the fire and drives back',
      'The fire engine is solid like the rest of the traffic: you can get in and take it for a ride. It is in the garden catalog too',
      'For now the engine goes straight to the fire across fields and water: there are no roads off the streets yet'],
  },
  85: {
    ru: ['У моря с пляжем появились серферы: лежат на досках за линией прибоя носом к горизонту, ловят высокую волну, встают и едут на её гребне наискосок к берегу, а на мели ложатся и гребут обратно', 'Волны теперь приходят сериями: две высокие из пяти, с длинным белым гребнем и пеной позади', 'У серферов разные доски, гидрокостюмы и причёски; ночью они не катаются, а выключатель «Люди» убирает и их'],
    en: ['Surfers came to the sea with a beach: they lie on their boards beyond the surf line facing the horizon, catch a tall wave, stand up and ride its crest across towards the shore, then lie down in the shallows and paddle back', 'Waves now come in sets: two tall ones out of five, with a long white crest and foam behind', 'Surfers have different boards, wetsuits and haircuts; they do not ride at night, and the People switch hides them too'],
  },
  84: {
    ru: ['Качество теперь подстраивается само под частоту кадров на любом устройстве: в настройках одна ручка «Держать FPS», ползунки дальности и чёткости убраны',
      'Пока fps держится, игра сама увеличивает дальность точных вокселей (до 45 м вместо 13–25), дальность вида (до 1 км) и чёткость; если кадры проседают, отступает на шаг и какое-то время не пробует снова',
      'Детали догружаются вглубь плитка за плиткой, сначала туда, куда вы смотрите',
      'Вдали деревья сложены из нескольких кубов, а не из одного, у маленьких деревьев есть стволы',
      'Пропали светлые щели под ступенями рельефа на среднем расстоянии'],
    en: ['Quality now adapts to the frame rate by itself on any device: one setting, "Hold FPS", replaces the view distance and sharpness sliders',
      'While the frame rate holds, the game extends exact voxels (up to 45 m instead of 13–25), the view distance (up to 1 km) and the sharpness; when frames drop it steps back and does not try again for a while',
      'Detail loads outwards tile by tile, first where you look',
      'Far trees are made of several cubes instead of one, small trees have trunks',
      'The light slits under terrain steps at medium distance are gone'],
  },
  83: {
    ru: ['Новое место «На острове»: участок стоит на острове, вокруг вода, а улица приходит по мосту на сваях с перилами', 'Остров сочетается с остальным: в море, посреди озера, на реке, лесистый; с утёсом это скала с отвесными берегами и высоким мостом', 'За садом причал с вёсельной лодкой; рыбачий домик на острове тоже стоит в воде', 'На острове нет соседей, автобус и машины ездят через мост'],
    en: ['A new location, On an island: the lot stands on an island with water all around, and the street arrives over a bridge on piles with railings', 'The island combines with the rest: in the sea, in the middle of a lake, on a river, wooded; with a cliff it is a rock with sheer shores and a high bridge', 'Behind the garden there is a jetty with a rowing boat; the fishing hut stands in the water on an island too', 'There are no neighbours on the island, the bus and the cars cross the bridge'],
  },
  82: {
    ru: ['Жители реагируют на происшествия: заметив пожар, аварию или кражу, одни убегают, другие останавливаются посмотреть с безопасного расстояния, а ближайший взрослый достаёт телефон и вызывает пожарных, полицию или скорую', 'Реакция зависит от человека: дети и осторожные убегают, любопытные подходят ближе, пожарные, полицейские и врачи спешат на помощь. Один и тот же человек всегда ведёт себя одинаково', 'Лесной пожар виден издалека: его замечают и жители городка, и соседи по вашей улице, и кто-то из них вызывает пожарную бригаду', 'На диковины (пришельца, НЛО, единорога) собираются поглазеть, от медведя, волка и дракона на улице разбегаются и зовут полицию; на гудок машины оборачиваются', 'Когда всё закончилось, каждый возвращается к своему дню; в карточке жителя видно, чем он занят прямо сейчас'],
    en: ['Residents react to trouble: seeing a fire, a crash or a theft, some run away, others stop to watch from a safe distance, and the nearest grown-up takes out a phone and calls the fire brigade, the police or an ambulance', 'The reaction depends on the person: children and the careful run, the curious come closer, firefighters, police officers and doctors hurry to help. The same person always behaves the same way', 'A forest fire is seen from afar: both the townsfolk and the neighbours of your street notice it, and one of them calls the fire brigade', 'People gather to stare at wonders (an alien, a UFO, a unicorn), scatter from a bear, a wolf or a dragon in the street and call the police; they turn their heads at a car horn', 'When it is over, everybody goes back to their day; the card of a resident shows what they are busy with right now'],
  },
  81: {
    ru: ['Настройки причёсаны. Смена дня и ночи теперь идёт всегда, выключателя в меню больше нет: кнопка 🌙 перематывает время к ближайшему вечеру, 🌞 к утру',
      'Меню ☰ стало короче: подсказка по управлению сложена под кнопку ❓ Справка',
      'Экран создания мира: разделы «🌍 Мир» и «👀 Вид» называются и устроены так же, как в меню игры, существа переехали в «Мир»',
      'Убрана кнопка 🔄 под домом: новые варианты даёт 🎲 рядом с сидом'],
    en: ['The settings are tidied. Day and night always cycle now and the switch is gone from the menu: the 🌙 button skips to the next nightfall, 🌞 to the morning',
      'The ☰ menu got shorter: the controls reminder is folded under the ❓ Help button',
      'World creation screen: the "🌍 World" and "👀 View" sections are named and built like the ones in the game menu, creatures moved to "World"',
      'The 🔄 button under the house is gone: 🎲 next to the seed gives new variants'],
  },
  80: {
    ru: ['Улица, которая кончается тупиком или кольцом, больше не обрывает движение: машины, велосипедисты, всадники и повозки сбавляют скорость у конца улицы, разворачиваются и едут обратно по встречной полосе'],
    en: ['A street that ends in a turning circle or a ring no longer cuts the traffic off: cars, cyclists, riders and wagons slow down at the end of the street, turn around and drive back in the other lane'],
  },
  79: {
    ru: ['Обновление больше не уводит на адрес с номером версии: страница просто перезагружается на том же адресе', 'Перед перезагрузкой игра проверяет, что новая версия уже выложена; если ещё нет, она скажет об этом и ничего не перезагрузит'],
    en: ['Updating no longer goes to an address with the version number: the page simply reloads at the same address', 'Before reloading the game checks that the new version is already published; if it is not, it says so and reloads nothing'],
  },
  78: {
    ru: ['Рыбачий домик теперь стоит в настоящей воде у границы участка: на сваях рядом с пирсом или мостиком, с крыльцом над водой и удочками', 'На утёсе от смотровой площадки вниз идёт деревянная лестница к мосткам у подножия, и домик стоит там, где они доходят до воды', 'Если рядом с участком нет моря, озера или реки, домик остаётся у садового пруда'],
    en: ['The fishing hut now stands in real water at the edge of the lot: on stilts beside the pier or the footbridge, with a porch over the water and fishing rods', 'On a cliff a wooden stair runs from the lookout deck down to a walkway at the foot, and the hut stands where it reaches the water', 'With no sea, lake or river next to the lot the hut stays at the garden pond'],
  },
  77: {
    ru: ['Меню ☰ стало короче: убраны выключатели миникарты и вида со стороны. Миникарта видна всегда, вид со стороны переключает кнопка 🎥, а 🎲 для смены персонажа осталась в меню'],
    en: ['The ☰ menu got shorter: the minimap and third person switches are gone. The minimap is always there, the 🎥 button switches the third person view, and 🎲 for another character stays in the menu'],
  },
  76: {
    ru: ['Лес можно поджечь: новый инструмент 🔥 «зажигалка», тап по дереву в лесу', 'Огонь перекидывается на соседние деревья, но в пределах небольшого участка; дом, посёлки и деревья-великаны не горят', 'Если кто-то из соседей или жителей рядом заметит пожар, он позвонит пожарным: расчёт из ближайшего города приедет, остановит огонь и потушит деревья одно за другим', 'Не заметил никто: огонь выгорит сам. Передумали: тап зажигалкой по горящему дереву тушит пожар', 'Обгоревшие стволы стоят несколько игровых дней, потом лес отрастает таким же, как был', 'Пожар переживает перезагрузку страницы: всё продолжится с того же места'],
    en: ['The forest can be set on fire: a new tool, the 🔥 lighter, tap a tree in the forest', 'The fire spreads to the trees around, but only within a small patch; the house, the settlements and the giant trees do not burn', 'If a neighbour or a resident nearby notices the fire, they phone the fire brigade: the crew from the nearest town arrives, stops the fire and puts the trees out one by one', 'Nobody noticed: the fire burns out by itself. Changed your mind: a tap with the lighter on a burning tree puts the fire out', 'The charred trunks stand for a few game days, then the forest grows back just as it was', 'A fire survives a page reload: everything goes on from the same moment'],
  },
  75: {
    ru: ['VR: потолок чёткости поднят. Пока шлем держит частоту кадров, пиксели мельчают дальше прежнего предела и быстрее, по шагу в две секунды', 'Строка отчёта после выхода из VR показывает разрешение, до которого дошла картинка, а не стартовое'],
    en: ['VR: the sharpness ceiling is higher. While the headset holds its frame rate the pixels keep getting finer beyond the old limit, and faster, a step every two seconds', 'The report line after leaving VR shows the resolution the picture reached, not the one it started with'],
  },
  74: {
    ru: ['У каждого жителя города, городка и деревни теперь своя жизнь: имя, возраст, семья, дом с номером, работа или школа в настоящем здании, друзья и увлечения', 'Нажмите на жителя: карточка покажет, кто это, чем он занят сейчас и план всего его дня. По именам родных и друзей можно перейти к их карточкам', '👁 Следовать: камера летит за человеком, можно осматриваться; ⏩ ускоряет время в восемь раз, чтобы увидеть целый день за минуту', 'День складывается из правил разных сторон жизни: работа по сменам с обедом, уроки и детский сад, покупки для дома, врач и парикмахер, кафе и паб, встречи с друзьями и походы в гости, семейные прогулки, пробежки и хобби. Будни и выходные различаются', 'Покупки несут домой в сумке цвета магазина, собак выгуливают на поводке, на работу и по делам ездят на велосипеде', 'Люди ходят по тротуарам и дорожкам, обходят лавочки, фонари и деревья и переходят улицу по зебре: на улицах появились пешеходные переходы', 'Почтальон обходит дома, дворник метёт площадь, садовник ухаживает за парком, фермеры работают в полях, продавцы в форме стоят за прилавком в свою смену', 'Всё вычисляется из сида и времени: одни и те же люди живут в тех же домах в любой игре с этим сидом, и ничего не хранится'],
    en: ['Everybody in a city, a town or a village has a life of their own now: a name, an age, a family, a house with a number, a job or a school in a real building, friends and hobbies', 'Tap a resident: the card tells who they are, what they are doing now and the plan of their whole day. The names of relatives and friends open their cards', '👁 Follow: the camera flies behind the person and you can look around; ⏩ runs the clock eight times faster to watch a whole day in a minute', 'A day is put together from the rules of different sides of life: shifts with a lunch break, lessons and nursery, shopping for the household, the doctor and the barber, cafes and the pub, meeting friends and paying visits, family walks, jogging and hobbies. Weekdays and weekends differ', 'Shopping is carried home in a bag of the colour of the shop, dogs are walked on a leash, people cycle to work and on errands', 'People keep to sidewalks and paths, walk around benches, lamps and trees and cross the street at a zebra: streets got pedestrian crossings', 'The postman does the round of the houses, the sweeper cleans the square, the gardener looks after the park, farmers work in the fields, shop staff in uniform stand at the counter during their shift', 'Everything is computed from the seed and the time: the same people live in the same houses in every game with this seed, and nothing is stored'],
  },
  73: {
    ru: ['Дракона можно приручить: встретьте дикого дракона и коснитесь его. Он скажет, что теперь он ваш, и станет регулярно прилетать в гости: садится рядом с вами, ждёт и улетает по своим делам',
      'На приручённом драконе можно летать верхом, как на коне или велосипеде: подойдите к нему сбоку и нажмите 🐉 Верхом. Джойстик ведёт и поворачивает, кнопки 🔼 и 🔽 набирают и сбрасывают высоту, на земле дракон идёт пешком',
      'Если слезть в воздухе, вы полетите сами, а дракон останется рядом и сядет, когда вы приземлитесь. Он садится на траву, тротуар или крышу, но не на проезжую часть',
      'Дракон запоминается вместе с миром: после перезагрузки он там же, где был, а если вы летели на нём, вы снова в седле'],
    en: ['A dragon can be tamed: meet a wild dragon and touch it. It says it is yours now and comes to visit regularly: it lands next to you, waits and flies off on its own business',
      'The tamed dragon can be ridden like a horse or a bicycle: walk up to its side and press 🐉 Mount. The joystick flies and turns it, the 🔼 and 🔽 buttons climb and descend, on the ground the dragon walks',
      'Get off in the air and you fly on your own while the dragon stays near and lands when you do. It lands on grass, a sidewalk or a roof, never on the roadway',
      'The dragon is saved with the world: after a reload it is where it was, and if you were flying it you are back in the saddle'],
  },
  72: {
    ru: ['Скалы стали похожи на скалы: в обрыве видны слои породы, край неровный, местами на полпути вниз идёт уступ', 'Вода больше не висит стеной на краю утёса: последние метры перед обрывом всегда сухие', 'Слои видны и на скальных уступах водопадов'],
    en: ['Cliffs look like cliffs: the face shows layers of rock, its edge is ragged, and in places a ledge runs part of the way down', 'Water no longer hangs as a wall at the edge of a cliff: the last metres before the drop are always dry', 'The layers show on the rock ledges of waterfalls too'],
  },
  71: {
    ru: ['Миникарта со стрелкой к дому переехала в левый верхний угол: кнопка ☰ и подпись места теперь справа от неё, а на вертикальном экране карта стоит под ☰, подпись рядом с ней'],
    en: ['The minimap with the home arrow moved to the top-left corner: the ☰ button and the place label now sit to the right of it, and on a portrait screen the map is under ☰ with the label next to it'],
  },
  70: {
    ru: ['В городах и городках появились школы, детские сады, больницы, полиция, пожарные части, ратуши и библиотеки: у каждого здания свой облик, вывеска и часы работы', 'Внутри всё настоящее: классы с партами и доской, игровая с кроватками для тихого часа, регистратура, палаты и кабинеты врачей, дежурная часть с камерой, гараж пожарных с воротами и комнатой расчёта', 'Перед школой двор с флагом, перед садиком огороженная площадка с песочницей, качелями и горкой, перед больницей и полицией стоянка, перед пожарной частью выезд', 'Детские площадки появились и в парках; в деревнях встречаются маленькая школа и пожарный сарай', 'Учителя, врачи, полицейские и пожарные стоят на своих местах в рабочие часы; больница, полиция и пожарные работают круглосуточно'],
    en: ['Cities and towns got schools, kindergartens, hospitals, police stations, fire stations, town halls and libraries: every building has its own look, sign and opening hours', 'The insides are real: classrooms with desks and a blackboard, a play room with cots for the nap, a reception, wards and doctors\' rooms, a duty desk with a holding cell, a fire garage with gates and a crew room', 'A yard with a flag in front of the school, a fenced playground with a sandbox, a swing and a slide in front of the kindergarten, parking in front of the hospital and the police, a drive in front of the fire station', 'Parks got playgrounds too; villages sometimes have a small school and a fire shed', 'Teachers, doctors, police officers and firefighters are at their places during working hours; the hospital, the police and the fire brigade are open around the clock'],
  },
  69: {
    ru: ['VR: настройка «Пиксели в VR» убрана, качество подстраивается само. Пиксели становятся мельче, пока шлем держит свою частоту кадров, и крупнее, как только она проседает'],
    en: ['VR: the "Pixels in VR" setting is gone, the quality adapts by itself. The pixels get finer while the headset holds its frame rate and coarser as soon as it drops'],
  },
  68: {
    ru: ['VR: пиксели мельче. В меню ☰ появился выбор «Пиксели в VR»: крупные, средние (по умолчанию) или мелкие', 'Частота кадров важнее чёткости: если шлем не держит свою частоту на выбранном качестве, пиксели сами становятся на шаг крупнее', 'Картинка в шлеме увеличивается без размытия, пиксель в пиксель', 'Жесты рук в VR переписаны как распознаватели жестов: двойной щипок во время ходьбы больше не сбивает шаг и не меняет размер мира, масштаб двумя руками останавливает ходьбу и поворот'],
    en: ['VR: finer pixels. The ☰ menu has a new choice, "Pixels in VR": coarse, medium (the default) or fine', 'Frame rate comes before sharpness: when the headset cannot hold its rate at the chosen quality, the pixels become one step coarser by themselves', 'The picture in the headset is scaled up without any blur, pixel for pixel', 'Hand gestures in VR are rebuilt as gesture recognizers: two quick pinches while walking no longer break the step or change the size of the world, scaling with two hands stops walking and turning'],
  },
  67: {
    ru: ['Туман войны стал облаками: белые кучевые клубы на границе видимого медленно шевелятся и перетекают, ночью они тёмные', 'Косой сглаженный рельеф вдали убран совсем: всё, что видно до тумана, сложено из кубиков, просто вдали кубики крупнее', 'Туман больше не обводит контуром горы, которые он прячет'],
    en: ['The fog of war became clouds: white cumulus puffs at the edge of the view slowly churn and flow, at night they are dark', 'The slanted smoothed terrain in the distance is gone for good: everything you see before the fog is made of cubes, the cubes just get bigger far away', 'The fog no longer traces an outline around the mountains it hides'],
  },
  66: {
    ru: ['Улица у дома теперь разная от сида к сиду: проходит мимо, кончается тупиком с разворотным кругом, кончается кольцом вокруг зелёного островка, делится на кварталы поперечными улицами и улицей за садами или идёт лесной колеёй среди деревьев', 'Тупик и кольцо лежат сразу за перекрёстком с дорогой в город, когда он недалеко от дома: дальше улицы и соседей нет, там начинается природа', 'На колее нет тротуаров и фонарей, лес подходит к самой дороге'],
    en: ['The street by the house differs from seed to seed now: it passes by, ends at a turning circle, ends in a ring road around a green, is cut into blocks by cross streets and a street behind the gardens, or is a dirt track among the trees', 'A dead end or a ring lies right after the junction with the road to town when that is not far from home: beyond it there is no street and no neighbours, nature starts there', 'A track has no sidewalks and no lamps, the forest comes right up to the road'],
  },
  65: {
    ru: ['От домашней улицы до ближайшего города теперь идёт настоящая дорога: перекрёсток, шоссе через поля и холмы, широкий проспект и кольцо вокруг центральной площади',
      'Автобус ходит по маршруту: остановка у дома (павильон через дорогу и столбик у тротуара), городские ворота, центральная площадь и обратно. Подойдите к борту автобуса на остановке и нажмите 🚌 Сесть: если не выходить, он привезёт вас обратно к дому',
      'В автобусе объявляют остановки, на них входят и выходят пассажиры; автобус подождёт, если вы идёте к нему',
      'На перекрёстке работает светофор: машины, автобусы, велосипедисты и всадники ждут зелёного у стоп-линии',
      'Машины ездят в город по делам: паркуются у тротуара на проспекте, хозяева уходят в магазин, на работу или в парк, а потом возвращаются и едут обратно мимо вашего дома',
      'Автобусы и машины на маршруте держат дистанцию, пропускают пешеходов и притормаживают в поворотах; если сесть за руль автобуса и бросить его, водитель сам вернётся на маршрут',
      'В каталоге сада появился светофор'],
    en: ['A real road now leads from the home street to the nearest town: a junction, a highway across fields and hills, a wide avenue and a roundabout around the central square',
      'The bus runs on a route: the stop by your house (a shelter across the road and a post at the kerb), the town gate, the central square and back. Walk up to the side of the bus at a stop and press 🚌 Get in: stay on board and it brings you back home',
      'Stops are announced on the bus, passengers get on and off; the bus waits if you are walking up to it',
      'A traffic light works at the junction: cars, buses, cyclists and riders wait for green at the stop line',
      'Cars go to town on errands: they park at the kerb of the avenue, the owners go shopping, to work or to the park, then come back and drive home past your house',
      'Buses and cars on a route keep their distance, let people cross and slow down in the bends; take the wheel of a bus and leave it anywhere, and the driver finds the way back to the route',
      'A traffic light is in the garden catalog'],
  },
  64: {
    ru: ['VR на Vision Pro и Quest без контроллеров: вместо настоящих рук видны пиксельные, они повторяют пальцы и носят цвета вашего персонажа', 'Голыми руками: левая (щипок и тянуть) идёт, правая (щипок и тянуть в сторону) поворачивает, два быстрых щипка делают одно предложенное действие: сесть в машину, на велосипед или коня, выйти, а если рядом ничего нет, прыгнуть. Значок действия висит перед вами', 'Щипок обеими руками и развести или свести: мир растёт или уменьшается, вы от ребёнка до великана вдвое выше взрослого', 'Рост в VR настоящий: глаза на вашей высоте над полом; сидя вы смотрите с высоты стоящего взрослого', 'С контроллерами функций больше: левый стик идёт или рулит, правый поворачивает; правый курок действует туда, куда показывает контроллер, левый курок: предложенное действие; правый хват меняет инструмент (руки, 🧱, ⛏️, 🎨), левый хват: размер кирки; A прыжок, B полёт, X отмена, Y день и ночь; оба хвата и развести руки: размер мира'],
    en: ['VR on Vision Pro and Quest without controllers: pixel hands replace your real ones, follow your fingers and wear the colours of your character', 'Bare hands: the left one (pinch and drag) walks, the right one (pinch and drag sideways) turns, two quick pinches do the one suggested action: get into a car, onto a bicycle or a horse, get out, or jump when nothing is near. The sign of the action floats in front of you', 'Pinch with both hands and move them apart or together: the world grows or shrinks, you go from a child to a giant twice as tall as an adult', 'Your height in VR is real: the eyes are at your own height above the floor; seated you look from the height of a standing adult', 'Controllers do more: the left stick walks or steers, the right one turns; the right trigger acts where the controller points, the left trigger does the suggested action; the right grip changes the tool (hands, 🧱, ⛏️, 🎨), the left grip the pickaxe size; A jump, B fly, X undo, Y day and night; both grips and move the hands apart: the size of the world'],
  },
  63: {
    ru: ['После перезагрузки страницы животные продолжают идти, плыть и лететь туда же, куда направлялись, а птицы, феи и драконы держат прежнюю высоту: вокруг вас ничего не дёргается и не меняет курс'],
    en: ['After a page reload the animals keep walking, swimming and flying to where they were heading, and birds, fairies and dragons keep their height: nothing around you twitches or changes course'],
  },
  62: {
    ru: ['Утёс стал местным: обрыв за домом это своя котловина со своей водой внизу, а уровень моря и рельеф остального мира остаются такими, какими их задал сид', 'Холм больше не нависает стеной прямо за забором дома на утёсе'],
    en: ['The cliff is local now: the drop behind the house is a basin of its own with its own water below, while the sea level and the land of the rest of the world stay as the seed made them', 'A hill no longer towers like a wall right behind the fence of a house on a cliff'],
  },
  61: {
    ru: ['Мир больше не начинается заново после перезагрузки страницы: соседи, их собаки, животные и машины остаются там, где были, и продолжают то, чем занимались', 'Сосед, который пил чай в саду, допивает его на том же стуле; семья на прогулке идёт дальше; автобус едет с теми же пассажирами', 'Если вы сидели в машине или за рулём, вы окажетесь на том же месте', 'Сохраняются и часы мира: время суток не сбрасывается на утро', 'Старые сохранения открываются как раньше, экспорт и импорт мира переносят всё это вместе с миром'],
    en: ['The world no longer starts over after a page reload: the neighbours, their dogs, the animals and the vehicles stay where they were and carry on with what they were doing', 'A neighbour who was having tea in the garden finishes it on the same chair; a family on a walk walks on; the bus drives on with the same passengers', 'If you were sitting in a vehicle or driving it, you are back in the same seat', 'The world clock is kept too: the time of the day does not reset to the morning', 'Old saves open as before, world export and import carry all of this along with the world'],
  },
  60: {
    ru: ['Мир на стартовом экране рисуется так же, как в игре: тот же пиксельный туман войны вокруг участка и те же два уровня детализации'],
    en: ['The world on the start screen is drawn the same way as in the game: the same pixel fog of war around the lot and the same two levels of detail'],
  },
  59: {
    ru: ['Пиксельный туман войны закрывает даль: белый днём, чёрный ночью, ступенчатый с дизерингом; небо у горизонта растворяется в нём же', 'Третий, самый дальний уровень отрисовки убран: мир кончается на радиусе ползунка дальности, треугольников меньше'],
    en: ['A pixel fog of war hides the distance: white by day, black at night, banded and dithered; the sky near the horizon dissolves into it too', 'The third, farthest rendering level is gone: the world ends at the view distance radius, fewer triangles'],
  },
  58: {
    ru: ['В городах, городках и деревнях появились жители: выходят из своих домов, идут по улицам в магазин, на лавочку или на остановку и возвращаются домой',
      'В магазинах работают продавцы, кассиры, пекари, аптекари и бариста: стоят на своих местах в часы работы и здороваются, когда вы входите',
      'Покупатели выбирают товары у полок, стоят в очереди к кассе, сидят за столиками в кафе и пиццериях',
      'Ночью магазины закрыты, а трактир работает до полуночи',
      '👋 тап по жителю: кто это, куда идёт и чем занят',
      'Где сейчас каждый житель, зависит только от сида мира и времени: после перезагрузки все на своих местах'],
    en: ['Cities, towns and villages got residents: they leave their homes, walk the streets to a shop, a bench or a bus stop and come back home',
      'Shops have staff: shopkeepers, cashiers, bakers, pharmacists and baristas stand at their places during opening hours and say hello when you come in',
      'Customers look at the shelves, queue at the till, sit at the tables of cafés and pizzerias',
      'At night the shops are closed, and the tavern is open until midnight',
      '👋 tap a resident: who it is, where they are going and what they are doing',
      'Where every resident is now depends only on the world seed and the time: after a reload everybody is where they were'],
  },
  57: {
    ru: ['Места теперь складываются в одну сцену, в которой стоит дом: только море это дом на пляже, на песке', 'Утёс: дом стоит на краю обрыва над морем, озером, речным ущельем или долиной, со смотровой площадкой над обрывом', 'Лес: поляна, деревья подходят вплотную к каждому свободному забору', 'Озеро и река: участок всегда прямо на берегу', 'Подпись под превью называет сцену словами'],
    en: ['Locations now make one scene the house stands in: the sea alone is a house on the beach, on sand', 'Cliff: the house stands at the edge of a cliff above the sea, a lake, a river gorge or a valley, with a lookout deck over the edge', 'Forest: a clearing, the trees come right up to every free fence', 'Lake and river: the lot always stands right on the shore', 'The caption under the preview names the scene in words'],
  },
  56: {
    ru: ['Значки комнат в разрезе дома на стартовом экране стали частью сцены: лежат в плоскости разреза над своей комнатой, уменьшаются с расстоянием, поворачиваются вместе с домом и закрываются тем, что стоит перед ними, а не висят плоско поверх стен'],
    en: ['Room icons in the cut view of the house on the start screen are part of the scene now: they lie in the plane of the cut above their room, shrink with distance, turn with the house and are hidden by whatever stands in front of them instead of floating flat over the walls'],
  },
  55: {
    ru: ['VR в шлеме: на Apple Vision Pro глаза больше не видят разные увеличенные куски картинки, каждый глаз получает свой кадр целиком'],
    en: ['VR in a headset: on Apple Vision Pro the eyes no longer see different magnified pieces of the picture, each eye gets its whole frame'],
  },
  54: {
    ru: ['В городах, городках и деревнях открылись магазины: 23 вида, у каждого своя вывеска с картинкой над улицей',
      'Супермаркеты: ряды полок с товарами, холодильники вдоль стен, морозильные лари, ящики с овощами и фруктами, кассы с лентами; перед входом стоянка с разметкой',
      'Пекарня с печью, аптека, мясная и рыбная лавки, овощи и фрукты, одежда с манекенами, хозтовары, книжный, игрушки, электроника, цветы, кафе, пиццерия, мороженое, парикмахерская, банк с банкоматом, почта, прачечная, зоомагазин',
      'В деревнях: лавка, пекарня и трактир',
      'Внутри прилавки, витрины, полки вдоль стен, столики, стойки с одеждой; над местом показывается название магазина и часы работы',
      'В городах появились общественные стоянки с синим знаком'],
    en: ['Shops have opened in cities, towns and villages: 23 kinds, each with its own picture sign hanging over the street',
      'Supermarkets: aisles of shelves with goods, chillers along the walls, freezer chests, crates of fruit and vegetables, checkouts with belts; a marked car park in front',
      'A bakery with an oven, a pharmacy, a butcher and a fishmonger, a greengrocer, clothes with mannequins, hardware, books, toys, electronics, flowers, a café, a pizzeria, ice cream, a barbershop, a bank with a cash machine, a post office, a laundromat, a pet shop',
      'In villages: a general store, a bakery and a tavern',
      'Inside there are counters, displays, shelves along the walls, tables, clothes racks; the name of the shop and its opening hours are shown when you are there',
      'Cities got public car parks with a blue sign'],
  },
  53: {
    ru: ['Инструмент можно убрать из рук: тапните по выбранному 🧱 ⛏️ 🎨 ещё раз (на нём теперь крестик), нажмите 👆 или Esc, и дальше просто бегайте', 'Со свободными руками тапы по миру ничего не строят и не ломают: только выбор мебели и общение с жителями и животными', 'Размер кирки от 1 до 8 кубиков: кнопки ➖ ➕ рядом с ⛏️ (клавиши [ и ]); красный контур показывает, что будет выкопано за один удар', 'Размер кирки запоминается, а ↩️ возвращает весь выкопанный куб целиком'],
    en: ['Put a tool away: tap the selected 🧱 ⛏️ 🎨 again (it carries a small cross now), press 👆 or Esc, and just run around', 'With free hands taps in the world build and break nothing: they only select furniture and talk to people and animals', 'Pickaxe size from 1 to 8 cubes: the ➖ ➕ buttons next to ⛏️ (the [ and ] keys); a red outline shows what one hit will dig out', 'The pickaxe size is remembered, and ↩️ brings the whole cube back at once'],
  },
  52: {
    ru: ['Соседские дома видны издалека и в превью настоящими: со скатами крыш, крыльями, заборами и деревьями вместо серых коробок', 'У дома теперь в основном соседи, магазины попадаются редко'],
    en: ['Neighbours\' houses look real from afar and in the preview: roof slopes, wings, fences and trees instead of grey boxes', 'Near home there are mostly neighbours now, shops are rare'],
  },
  51: {
    ru: ['Кнопка 🚗 рядом с любым транспортом (клавиша G): подойдите к двери водителя, чтобы сесть за руль, или к другой двери, чтобы ехать пассажиром', 'Тот, кто сидел на вашем месте, пересаживается на ближайшее свободное; если пересесть некуда, сесть не получится. Когда вы выходите, все возвращаются на свои места, а водитель сам выруливает обратно на дорогу и едет по своим делам', 'Водитель автобуса уступает руль и садится к пассажирам; велосипедист и всадник пересаживаются назад', 'За рулём джойстик работает как газ, тормоз и руль. Ехать можно куда угодно: машина сама тормозит перед стенами, заборами, водой, людьми и животными, не переворачивается и не попадает в аварии', 'Можно ездить на своей машине из гаража и на велосипеде со двора: где выйдете, там они и останутся', 'Пассажиры вскрикивают и поднимают руки на резких поворотах, торможении и кочках, а прохожие возмущаются, если ехать прямо на них'],
    en: ['A 🚗 button next to any vehicle (key G): walk up to the driver’s door to take the wheel, or to another door to ride as a passenger', 'Whoever sat in your seat moves over to the nearest free one; with no free seat there is no way in. When you get out everybody takes their seat again, and the driver steers back to the road and carries on', 'A bus driver gives up the wheel and joins the passengers; a cyclist and a horse rider move to the back', 'At the wheel the joystick is the throttle, the brake and the steering. Drive anywhere: the vehicle brakes by itself in front of walls, fences, water, people and animals, never rolls over and never crashes', 'Drive your own car out of the garage and ride the bicycle from the yard: they stay where you leave them', 'Passengers yelp and throw their hands up on sharp turns, hard braking and bumps, and passers-by complain if you drive straight at them'],
  },
  50: {
    ru: ['VR в шлеме: исправлен чёрный экран на Apple Vision Pro (картинка теперь уходит в шлем вместе с глубиной сцены)', 'После выхода из VR появляется короткая техническая строка (она же в конце меню ☰): по ней видно, что происходило в шлеме'],
    en: ['VR in a headset: fixed the black screen on Apple Vision Pro (the picture now goes to the headset together with the scene depth)', 'After leaving VR a short technical line appears (also at the end of the ☰ menu): it shows what happened inside the headset'],
  },
  49: {
    ru: ['🎥 Вид со стороны: новая кнопка справа вверху (клавиша V) ставит камеру за спину персонажа; ходить, строить и выбирать мебель можно как раньше', 'В доме камера не проходит сквозь стены, потолок и мебель: в тесноте она сама подъезжает к голове', 'У вас появился персонаж: он поворачивается туда, куда вы идёте, шагает и наклоняется в полёте; в меню ☰ рядом с переключателем вида можно выбрать другого (🎲)', 'Соседи видят вашего персонажа на своих экранах', 'В VR-очках вид остаётся из глаз'],
    en: ['🎥 Third person view: a new button in the top-right corner (the V key) puts the camera behind your character; walking, building and picking furniture work as before', 'Indoors the camera never goes through walls, ceilings or furniture: in a tight spot it slides up to the head', 'You have a character now: it turns the way you walk, steps along and leans forward when flying; pick another one in the ☰ menu (🎲)', 'The neighbours see your character on their screens', 'In a VR headset the view stays first person'],
  },
  47: {
    ru: ['Звук больше не пропадает после сворачивания игры: аудио само просыпается при возврате, а если система его не отдаёт, пересоздаётся при первом касании'],
    en: ['Sound no longer disappears after the game was in the background: audio wakes up on return, and if the system does not give it back, it is recreated on the first touch'],
  },
  46: {
    ru: ['Машины стали твёрдыми: сквозь них больше не пройти, а если встать на дороге, бампер мягко подвинет', 'На машину можно запрыгнуть (прыжок рядом с ней: сначала на капот или в кузов, потом на крышу) и кататься: всё, на чём стоишь, везёт тебя с собой', 'Новый транспорт: пикап с открытым кузовом (иногда в нём едет собака), автобус с пассажирами у окон, трактор, телега с сеном, коневозка с одной или двумя лошадьми', 'По дороге скачут всадники и едут повозки с лошадью, вдоль обочины катят велосипедисты', 'От сида зависит, какая у вас улица: городская (больше автобусов и малолитражек) или деревенская (тракторы, лошади, пикапы)', 'Тап по лошади или велосипедисту: иго-го и звонок; новый транспорт есть и в каталоге сада'],
    en: ['Cars are solid now: you cannot walk through them, and a bumper gently pushes you along if you stand in the way', 'Jump onto a car (jump next to it: first onto the bonnet or into the bed, then onto the roof) and ride: whatever you stand on carries you along', 'New vehicles: a pickup truck with an open bed (sometimes a dog rides in it), a bus with passengers at the windows, a tractor, a hay cart, a horse trailer with one or two horses', 'Riders trot down the road, horses pull wagons, cyclists roll along the kerb', 'The seed decides what kind of street you get: a city one (more buses and small cars) or a country one (tractors, horses, pickups)', 'Tap a horse or a cyclist for a neigh and a bell; the new vehicles are in the garden catalog too'],
  },
  45: {
    ru: ['Генератор мира стал иерархическим по масштабу: дальние уровни рельефа считают только те октавы шума, которые видны на их масштабе, поэтому даль строится быстрее и без ряби; вблизи мир прежний'],
    en: ['The world generator is hierarchical in scale: far terrain levels compute only the noise octaves visible at their scale, so the distance builds faster and without shimmer; up close the world is unchanged'],
  },
  44: {
    ru: ['Три кольца детализации: ползунок дальности задаёт средний радиус, дальнее кольцо тянется в полтора раза дальше, а ближнее само подстраивается под размер пикселя (угол обзора, чёткость, экран)', 'Даль стала гладкой: дальний рельеф рисуется плавными склонами вместо ступенек, без полос и ряби', 'Почти ровные дальние участки сливаются в крупные полигоны', 'Всё, что ушло за закруглённый горизонт, не рисуется вовсе', 'Дальний мир появляется в несколько раз быстрее: плитки строятся по бюджету времени кадра, а не по три штуки'],
    en: ['Three rings of detail: the view distance slider sets the middle radius, the far ring reaches one and a half times further, and the near ring adapts to the pixel size (field of view, sharpness, screen)', 'The distance is smooth now: far terrain is drawn as gentle slopes instead of steps, without stripes and shimmer', 'Nearly flat far areas merge into large polygons', 'Everything beyond the curved horizon is not drawn at all', 'The far world appears several times faster: tiles are built within a per-frame time budget instead of three at a time'],
  },
  43: {
    ru: ['В городах и городках появились лавочки вдоль улиц и на площадях', 'Парки с дорожками, фонтаном или прудом, клумбами и лавочками теперь есть и в городках; фонтаны чаще стоят на площадях', 'Автобусные остановки со стеклянным павильоном на проспектах'],
    en: ['Benches along the streets and on the squares of towns and cities', 'Parks with paths, a fountain or a pond, flower beds and benches now grow in towns too; squares get fountains more often', 'Bus stops with a glass shelter on the avenues'],
  },
  42: {
    ru: ['В мире появились города, городки и деревни: где и какие, решает сид мира', 'Девять архитектурных стилей по природным зонам: фахверк, средиземноморский, скандинавский, восточный, глинобитный, современный с небоскрёбами, кирпичный, деревенский и хижины на сваях', 'Улицы разной формы: сетка, лучи с кольцами, кривые старые улочки, старый центр внутри сетки, деревня вдоль дороги, вокруг зелёной поляны или на перекрёстке', 'Достопримечательности у главной площади: церковь, пагода, мечеть с минаретами, мельница, фабрика с трубой, самый высокий небоскрёб; фонтаны, колодцы, рынок, городские стены, поля и парки', 'Над местом показывается название города или деревни'],
    en: ['Cities, towns and villages appear in the world: the world seed decides where and which', 'Nine architectural styles by biome: half-timbered, Mediterranean, Nordic, East Asian, adobe, modern with skyscrapers, brick, rustic and stilt huts', 'Street layouts of different shapes: a grid, rays with rings, winding old lanes, an old core inside a grid, a village along a road, around a green or at a crossroads', 'Landmarks by the main square: a church, a pagoda, a mosque with minarets, a windmill, a factory with a chimney, the tallest skyscraper; fountains, wells, a market, town walls, fields and parks', 'The name of the town or village is shown when you are there'],
  },
  41: {
    ru: ['VR режим 🥽: кнопка справа вверху. В шлеме (Quest, Vision Pro, Android Chrome) открывается настоящий VR: левый стик ходит, правый поворачивает, курок действует, A / X включает полёт', 'На iPhone 🥽 сначала включает обзор гироскопом, а второе нажатие делит экран на два глаза для очков типа Cardboard: тап действует, палец на экране идёт вперёд, двойной тап включает полёт', 'На iPad 🥽 включает обзор гироскопом: планшет становится окном в мир, а палец по-прежнему доворачивает взгляд', 'В VR режимах работает и геймпад, подключённый к телефону или планшету'],
    en: ['VR mode 🥽: a button in the top-right corner. In a headset (Quest, Vision Pro, Android Chrome) it opens real VR: the left stick walks, the right one turns, the trigger acts, A / X toggles flying', 'On an iPhone 🥽 first turns on gyro look, and a second tap splits the screen into two eyes for a Cardboard-style viewer: tap to act, hold a finger to walk forward, double tap to fly', 'On an iPad 🥽 turns on gyro look: the tablet becomes a window into the world, and a finger still adjusts the view', 'A gamepad paired with the phone or tablet works in the VR modes too'],
  },
  40: {
    ru: ['Дальность видимости от 100 м до 1 км', 'Чем дальше, тем грубее детализация: новый дальний уровень рельефа с шагом 6,4 м, ровные участки и вода сливаются в большие плитки', 'Горизонт всегда закругляется, как на маленькой планете: переключатель убран', 'Далёкие объекты больше не пропадают у края экрана: отсечение учитывает кривизну мира'],
    en: ['View distance from 100 m to 1 km', 'The farther away, the coarser the detail: a new far terrain level with 6.4 m steps, flat ground and water merge into large tiles', 'The horizon always curves like on a little planet: the toggle is gone', 'Far objects no longer vanish near the screen edge: culling follows the curve of the world'],
  },
  39: {
    ru: ['У соседей началась жизнь: в каждом доме семья (взрослые, дети, бабушки и дедушки, собака) со своим распорядком дня', 'Около 50 дел: завтрак, обед и ужин всей семьёй за столом, готовка и уборка, телевизор, книги, игрушки, качели и батут, пикник на клетчатом пледе, чай в гостях, семейные прогулки, выгул собаки на поводке', 'В доме и во дворе соседи ходят сами: через двери и вокруг мебели, садятся на диваны и стулья, ложатся спать', 'Все экраны (телевизоры, компьютеры, автоматы) показывают то, что прямо сейчас видит один из ближайших соседей', 'В машинах едут водители и пассажиры; люди разного возраста и в разной одежде: появились девочка, подросток, бабушка, сосед в кепке и соседка в берете', '👋 тап по соседу: кто это, чем занят и который час'],
    en: ['The neighbours have come to life: every house has a family (adults, kids, grandparents, a dog) with its own daily routine', 'About 50 things to do: family breakfast, lunch and dinner at the table, cooking and cleaning, TV, books, toys, swings and trampolines, a picnic on a checked blanket, tea at the neighbours, family walks, walking the dog on a leash', 'In the house and in the yard neighbours find their own way: through doors and around furniture, they sit on sofas and chairs and go to bed', 'Every screen (TVs, computers, arcade machines) shows what one of the nearest neighbours is seeing right now', 'Cars have drivers and passengers; people of different ages and clothes: a girl, a teenager, a grandma, a neighbour in a cap and one in a beret are new', '👋 tap a neighbour: who it is, what they are doing and what time it is'],
  },
  38: {
    ru: ['Круглая миникарта 🗺️ (вид сверху): поворачивается вместе с вами, показывает дом, участок, улицу, воду и всё, что вы построили; тап по карте меняет масштаб (21 / 42 / 83 м)', 'Стрелка на краю карты всегда показывает на дом, под картой расстояние до него, а сам дом отмечен значком 🏠', 'На вертикальном экране карта стоит под кнопками; отключается в меню ☰'],
    en: ['A round minimap 🗺️ (top-down view): it turns with you and shows the house, the lot, the street, water and everything you have built; tap the map to change its scale (21 / 42 / 83 m)', 'An arrow on the rim always points home, the distance is shown under the map, and the house itself is marked with 🏠', 'On a portrait screen the map sits under the buttons; it can be turned off in the ☰ menu'],
  },
  37: {
    ru: ['Садовый домик 🛖 — кнопка справа от числа этажей: маленький одноэтажный дом', 'Место — набор независимых переключателей: улица, река, озеро, море, скала, лес можно сочетать (🎲 — пусть решит сид)', 'Живые существа включаются по категориям: питомцы, дикие, люди, инопланетяне 👽 и волшебные 🐉 — и на старте, и в меню ☰', 'Новые существа: инопланетянин, летающая тарелка, дракон, единорог и фея (их можно поселить из каталога 🐾)', 'Площадь дома и размер участка — ползунки с экспоненциальной шкалой', 'Дома разной формы: пристройки и крылья делают их Г-, Т- и П-образными, особенно большие; у соседей тоже', 'От сида зависят участок, горы, лес, озеро и холмы вокруг, плотность застройки и оживлённость улицы', 'Стартовый экран: ползунок дальности вида от 100 до 1000 м, мир вокруг участка загибается за горизонт как маленькая планета'],
    en: ['Garden house 🛖 — a button next to the number of floors: a small single-storey home', 'Location is a set of independent switches: street, river, lake, sea, cliff and forest combine (🎲 lets the seed decide)', 'Living creatures are switched by category: pets, wildlife, people, aliens 👽 and magical 🐉 — on the start screen and in the ☰ menu', 'New creatures: an alien, a flying saucer, a dragon, a unicorn and a fairy (adopt them from the 🐾 catalog)', 'House floor area and lot size are sliders on an exponential scale', 'Houses come in different shapes: wings make them L-, T- and U-shaped, big ones especially; the neighbours’ houses too', 'The seed shapes the lot, the mountains, forest, lake and hills around, how built-up the street is and how lively', 'Start screen: a view distance slider from 100 to 1000 m, the world around the lot curves away like a little planet'],
  },
  36: {
    ru: ['Деревья растут по-настоящему: у каждого свои ветви, сучья, кроны из отдельных шапок листвы и корни, которые змеятся по земле (алгоритм space colonization)', 'У диких зверей появились дома: норы, лисьи логова, пещеры медведей и волков, гнёзда на сухих стволах и скалах, ульи, навесы с сеном, курятники; звери прячутся в них от вас и на ночь, а у пса есть будка у крыльца', 'Все звери живут своей жизнью только рядом с игроком (около 34 м): остальные замирают и продолжают с того же места, когда вы вернётесь', 'Море: пиксельный прибой с пеной, вода темнеет с глубиной, водоросли и камни в воде, ракушки на пляже', 'Озёра: камыши с рогозом и кувшинки; по биомам: поваленные брёвна, пни, валуны, ягодные кусты, тыквы, каменные фонари, термитники, ледяные шипы, светящиеся грибы'],
    en: ['Trees really grow: each has its own limbs, twigs, a crown of separate leaf clumps and roots snaking over the ground (space colonization algorithm)', 'Wild animals have homes: burrows, fox dens, bear and wolf caves, nests on snags and cliffs, beehives, hay sheds, chicken coops; they hide there from you and for the night, and the dog has a kennel by the porch', 'Animals live their lives only near the player (about 34 m): the rest freeze and carry on from the same spot when you return', 'Sea: pixel surf with foam, water darkens with depth, kelp and rocks in the water, shells on the beach', 'Lakes: reeds with cattails and water lilies; across the biomes: fallen logs, stumps, boulders, berry bushes, pumpkins, stone lanterns, termite mounds, ice spikes, glowing mushrooms'],
  },
  35: {
    ru: ['Полоса загрузки библиотеки теперь идёт плавно, а не стоит на нуле; она переехала на верхний край экрана и исчезает после загрузки'],
    en: ['The library loading bar now advances smoothly instead of sitting at zero; it moved to the top edge of the screen and disappears once loading is done'],
  },
  34: {
    ru: ['Игра теперь называется Homy', 'Соседи: милые жители ходят по делам — в магазин, в кафе, в гости (и к вам тоже), гуляют через дорогу по зебре; тапни, чтобы поздороваться', 'Машины ездят по улице и ждут, пока дорога освободится: пропускают пешеходов, держат дистанцию и сигналят, если вы стоите на проезжей части', 'У каждого мира есть сид 🌱: его можно ввести на стартовом экране, он задаёт и дом (с учётом настроек), и весь мир вокруг; сид мира виден в меню ☰', 'Через два участка от дома всегда есть продуктовый магазин; новые машины для сада: малолитражка и минивэн', 'Стартовый экран: вокруг участка виден мир из того же сида, кнопка «Создать», 🔄 — новые варианты, вертикальная шкала среза по этажам', 'Меню ☰ по разделам и с ползунками: дальность видимости до 640 м, угол обзора, скорость полёта до ×16; 🌎 «Маленькая планета» загибает горизонт', 'На вертикальном экране нет зума щипком'],
    en: ['The game is now called Homy', 'Neighbours: cute townsfolk run errands to the shops and the café, visit each other (and you), stroll across the road at zebra crossings; tap one to say hi', 'Cars drive along the street and wait until the road is clear: they let people cross, keep their distance and beep if you stand in the road', 'Every world has a seed 🌱: type it on the start screen, it shapes the house (with your options) and the whole world around it; the world seed is in the ☰ menu', 'There is always a grocery store two lots down the street; new cars for the garden: a city car and a minivan', 'Start screen: the world from the same seed grows around the lot, a “Create” button, 🔄 regenerates the variants, a vertical floor cut bar', '☰ menu in sections with sliders: view distance up to 640 m, field of view, flying speed up to ×16; 🌎 “Little planet” curves the horizon', 'No pinch zoom on a portrait screen'],
  },
  33: {
    ru: ['Ветер: переменный, с порывами и затишьями — качает кроны, траву и цветы, по лугам бегут волны, быстрее плывут облака, слышен шум', 'Меню ☰: сила ветра', 'Больше высокой травы на лугах; грани снова освещаются солнцем с нужной стороны'],
    en: ['Wind: variable, with gusts and lulls — it sways tree crowns, grass and flowers, sends waves across meadows, drives the clouds and can be heard', '☰ menu: wind strength', 'More tall grass in meadows; faces are lit by the sun from the right side again'],
  },
  32: {
    ru: ['Стартовый экран: ползунок перебирает 12 вариантов дома и участка, 🎲 перемешивает настройки, «Заселиться» ведёт прямо в дом (экран с четырьмя домами убран)', 'Кнопка обновления с кратким списком изменений (RU/EN) и «Что нового» после обновления', 'Меню ☰: скорость ходьбы, авто-смена дня и ночи, дикие животные вкл/выкл'],
    en: ['Start screen: a slider browses 12 variants of the house and lot, 🎲 shuffles the options, “Move in” goes straight into the house (the four-house screen is gone)', 'Update button with short release notes (RU/EN) and a “What’s new” card after updating', '☰ menu: walking speed, automatic day/night cycle, wildlife on/off'],
  },
  31: {
    ru: ['Продуманные планировки: кухня рядом со столовой и гостиной, арки, ванная при спальне', 'Мебель учитывает окна и двери: шкафы не закрывают окна, стол и мойка — у окна, диван смотрит на ТВ, кресла под 45°', 'Единая цветовая гамма мебели на весь дом, дорожки и бра в коридорах'],
    en: ['Smarter layouts: kitchen next to dining and living rooms, open-plan arches, ensuite bathrooms', 'Furniture respects windows and doors: wardrobes off windows, desk and sink at windows, sofa faces the TV, armchairs at 45°', 'One colour scheme per house, runners and sconces in hallways'],
  },
  30: {
    ru: ['Живые животные — 28 видов: питомцы, домашние, дикие, птицы и рыбы; ходят, прыгают, летают и плавают', 'Кошка и собака живут дома, дикие звери появляются по природным зонам', 'Зверя можно поселить из каталога 🐾, погладить тапом, отпустить в режиме ⛏️'],
    en: ['Living animals — 28 species: pets, farm and wild animals, birds and fish that walk, hop, fly and swim', 'A cat and a dog live at home, wildlife depends on the biome', 'Adopt animals from the 🐾 catalog tab, tap to pet, release in ⛏️ mode'],
  },
  29: {
    ru: ['Место дома: улица, у реки с мостиком, у озера или моря с пирсом, у скалы с водопадом, в лесу', '9 природных зон: луга, снега, пустыня, тропики, осень, сакура, саванна, болото, грибной лес', 'Новые настройки: размер комнат, соседи, природа; задняя калитка'],
    en: ['House location: street, river with a bridge, lake or sea with a pier, cliff with a waterfall, forest', '9 biomes: meadows, snow, desert, tropics, autumn, sakura, savanna, swamp, mushroom forest', 'New options: room size, neighbours, nature; a back gate'],
  },
  28: {
    ru: ['5 типов домов: коттедж, вилла, шале, замок, минка — со своими окнами, крышами и деталями', 'Величественные деревья на участке'],
    en: ['5 house types: cottage, villa, chalet, castle, minka — each with its own windows, roofs and details', 'Majestic trees on the lot'],
  },
  27: {
    ru: ['Прыжок работает на бегу: кнопки панели реагируют на второй палец'],
    en: ['Jumping works while running: toolbar buttons respond to a second finger'],
  },
  48: {
    ru: ['Любые места сочетаются у дома: море за садом, сбоку небольшое озеро и река, впадающая в море, скала, лес и улица, всё сразу', 'Участок бывает прямо на берегу и вплотную к лесу с одной стороны: решает сид', 'Постройки на участке: садовый домик, рыболовный домик, баня, теплица и беседка, каждая включается отдельно', 'Пруд с кувшинками и камышом; рыболовный домик встаёт у пруда с мостками', 'Настройки генератора и меню собраны заново: дом, участок, окрестности, обитатели; выключатели, выбор и ползунки выглядят одинаково везде', 'Случайное место теперь выбирает сочетание, а не одно место'],
    en: ['Any locations combine around the house: the sea behind the garden, a small lake and a river flowing into the sea at the side, a cliff, a forest and a street, all at once', 'The lot may stand right on the shore and right at the forest edge on one side: the seed decides', 'Outbuildings on the lot: a garden house, a fishing hut, a bathhouse, a greenhouse and a gazebo, each switched on its own', 'A pond with water lilies and reeds; the fishing hut stands by the pond with a jetty', 'The generator options and the menu are regrouped: house, lot, surroundings, inhabitants; switches, choices and sliders look the same everywhere', 'The random location now picks a combination rather than a single place'],
  },
};
