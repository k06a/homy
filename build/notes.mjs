// Short release notes: build number → { ru: [...], en: [...] }.
// The last few go into the bundle and into version.json; the game shows them on the update card (with an RU/EN switch)
// and once after an update ("What's new"). Before publishing a new version add an entry with its number here.
export const NOTES = {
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
};
