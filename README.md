# 🏡 Home Sweet Home

[![Играть онлайн](https://img.shields.io/badge/%E2%96%B6%20%D0%98%D0%B3%D1%80%D0%B0%D1%82%D1%8C-%D0%BE%D0%BD%D0%BB%D0%B0%D0%B9%D0%BD-63c74d?style=for-the-badge)](https://k06a.github.io/home-sweet-home/)
[![Play online](https://img.shields.io/badge/%E2%96%B6%20Play-online-3e8948?style=for-the-badge)](https://k06a.github.io/home-sweet-home/)

[![GitHub Pages](https://img.shields.io/github/deployments/k06a/home-sweet-home/github-pages?label=GitHub%20Pages)](https://k06a.github.io/home-sweet-home/)
[![build](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fk06a.github.io%2Fhome-sweet-home%2Fversion.json&query=%24.n&prefix=v&label=build&color=feae34)](https://k06a.github.io/home-sweet-home/version.json)
[![bundle](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fk06a.github.io%2Fhome-sweet-home%2Fversion.json&query=%24.kb&suffix=%20KB&label=bundle%20(gzip)&color=2ce8f5)](https://k06a.github.io/home-sweet-home/index.html)
[![catalog](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fk06a.github.io%2Fhome-sweet-home%2Fversion.json&query=%24.items&label=catalog%20items&color=f77bba)](build/items)
[![last commit](https://img.shields.io/github/last-commit/k06a/home-sweet-home)](https://github.com/k06a/home-sweet-home/commits/main)
[![commit activity](https://img.shields.io/github/commit-activity/w/k06a/home-sweet-home)](https://github.com/k06a/home-sweet-home/commits/main)
[![repo size](https://img.shields.io/github/repo-size/k06a/home-sweet-home)](https://github.com/k06a/home-sweet-home)
[![code size](https://img.shields.io/github/languages/code-size/k06a/home-sweet-home)](https://github.com/k06a/home-sweet-home)
[![top language](https://img.shields.io/github/languages/top/k06a/home-sweet-home)](https://github.com/k06a/home-sweet-home)
[![issues](https://img.shields.io/github/issues/k06a/home-sweet-home)](https://github.com/k06a/home-sweet-home/issues)
[![stars](https://img.shields.io/github/stars/k06a/home-sweet-home?style=social)](https://github.com/k06a/home-sweet-home/stargazers)
[![forks](https://img.shields.io/github/forks/k06a/home-sweet-home?style=social)](https://github.com/k06a/home-sweet-home/forks)

![WebGL2](https://img.shields.io/badge/WebGL2-GPU%20rendering-990000)
![single file](https://img.shields.io/badge/bundle-one%20HTML%20file-1a1c2c)
![dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![Zopfli](https://img.shields.io/badge/resources-Zopfli-blue)
![touch](https://img.shields.io/badge/iPad%20%7C%20iPhone%20%7C%20desktop-touch%20%2B%20keyboard-8b9bb4)
![languages](https://img.shields.io/badge/UI-RU%20%7C%20EN-feae34)

**Воксельный конструктор дома в стиле пиксель-арт — прямо в браузере, одним HTML-файлом.**
Задай число этажей и комнат, выбери один из сгенерированных домов, ходи по нему от первого лица, перестраивай из кубиков по 20 см, расставляй мебель из каталога и гуляй по бесконечному миру вокруг.

### ▶️ Играть: **https://k06a.github.io/home-sweet-home/**

![Home Sweet Home](preview.png)

## 📸 Скриншоты

### iPad (2360×1640)

| | |
|---|---|
| ![Настройки дома и живое превью](docs/screens/ipad-1-start.png) | ![Выбор из четырёх домов](docs/screens/ipad-2-picker.png) |
| Настройки с эмодзи и живое 3D-превью | Четыре варианта дома: крути, зумь, смотри срез этажей |
| ![Гостиная от первого лица](docs/screens/ipad-3-living.png) | ![Каталог и редактор цветов](docs/screens/ipad-4-catalog.png) |
| Прогулка по дому от первого лица | Каталог: цвета и материалы каждой части предмета |
| ![Установка предмета по сетке](docs/screens/ipad-5-place.png) | ![Бесконечный мир](docs/screens/ipad-6-world.png) |
| Неустановленный предмет полупрозрачный, сетка — на полу и стенах | Улица, соседи, магазины, лес, озёра и горы |
| ![Ночь](docs/screens/ipad-7-night.png) | ![Водопад](docs/screens/ipad-8-waterfall.png) |
| Ночью лампы и фонари действительно светят | Водопад на склоне горы за домом |

### iPhone (2556×1179)

| | |
|---|---|
| ![Старт](docs/screens/iphone-1-start.png) | ![Гостиная](docs/screens/iphone-3-living.png) |
| ![Мир](docs/screens/iphone-6-world.png) | ![Ночь](docs/screens/iphone-7-night.png) |

## ✨ Что умеет

- **Генератор домов.** Этажи, спальни, ванные, гараж, крыша, стиль фасада, сад, бассейн, деревья, клумбы, терраса, забор, мебель — всё выбирается на старте. Строится несколько планировок на выбор; каждую можно покрутить, приблизить и разрезать по этажам.
- **Всё из кубиков 20 см.** Дом и участок состоят из блоков, которые можно ставить, убирать и перекрашивать (материал + цвет): по одному, заливкой поверхности или областью по двум углам. Есть отмена.
- **Каталог из 177 предметов**, 42 из них движутся: часы показывают настоящее время, вращаются вентиляторы, горит камин, открываются двери. Предметы ставятся по сетке на пол, стены и потолок, поворачиваются на 45° и садятся на столы и тумбы без зазора. Цвета и материалы меняются до и после установки; любимые варианты сохраняются в списки избранного.
- **Бесконечный мир.** Улица с соседскими домами и магазинами, лес с огромными деревьями, горы, озёра и водопад. Ландшафт детерминированно генерируется вокруг игрока; вдали — «туман войны» (днём белый, ночью чёрный), радиус которого меняется прямо в игре.
- **Свет.** Дневной свет попадает внутрь через окна и проёмы, лампы из каталога освещают комнаты; день и ночь переключаются кнопкой.
- **Сохранения.** Несколько миров хранятся в браузере; перезагрузка страницы возвращает в то же место. Мир можно экспортировать в файл и импортировать обратно.
- **Два языка интерфейса:** русский и английский.

## 🎮 Управление

| | Сенсорный экран | Клавиатура и мышь |
|---|---|---|
| Ходить | джойстик в левой нижней части экрана | `W` `A` `S` `D` |
| Смотреть | вести пальцем по остальному экрану | вести мышью с зажатой кнопкой |
| Угол обзора | щипок двумя пальцами рядом | колесо мыши |
| Выбрать предмет / действие | короткий тап | клик |
| Каталог | 🛋️ | `E` |
| Поставить / повернуть / 45° | ✅ / 🔄 / ↗️ | `Enter` / `R` / `T` |
| Блоки: поставить, убрать, покрасить | 🧱 ⛏️ 🎨 | `2` `3` `4` |
| Полёт, прыжок | 🪽, ⤴️ | `F`, `Space` |
| Скрыть интерфейс | 👁️ | `H` |
| Отмена | ↩️ | `Z` |

## 🧩 Как устроено

- **Один файл.** `index.html` содержит код игры в начале и ресурсы каталога после него. Ресурсы сжаты Zopfli и подключаются потоком по мере скачивания файла, поэтому игра стартует сразу, а каталог показывает ход загрузки.
- **Рендер на GPU (WebGL2), без библиотек.** Блоки объединяются жадным мешером с ambient occlusion и рисуются крупными батчами; статичная мебель запекается в общие буферы. Сцена считается в низком разрешении и увеличивается без сглаживания — отсюда пиксель-арт с контурами и дизерингом.
- **Мир.** Рядом с игроком — настоящие блоки в разреженных чанках, дальше — упрощённые тайлы двух уровней детализации из той же функции ландшафта, ещё дальше — туман.
- **Свет** считается по сетке вокруг игрока порциями и хранится в 3D-текстуре.

## 🛠️ Разработка

```bash
node build/build.mjs          # собрать index.html (нужен zopfli в PATH)
./tools/publish.sh "message"  # сборка + коммит + пуш (GitHub Pages раздаёт main)
node tools/shot.mjs ...       # прогон в headless Chrome: шаги, тач-жесты, скриншоты
./tools/screens.sh            # обновить скриншоты для README и preview.png
node tools/icons.mjs          # перегенерировать иконки
```

- Исходники игры — `src/game/*.js` (склеиваются по порядку имён), стили — `src/style.css`.
- Предметы каталога описываются воксельным DSL: `build/dsl.mjs` (справка в заголовке файла), сами предметы — `build/items/*.mjs`, английские названия — `build/i18n.mjs`. Проверка с ASCII-превью: `node build/check.mjs --show <id>`.
- Строки интерфейса пишутся как `tr('по-русски', 'in English')`.

---

## English

**A voxel, pixel-art house builder that runs in the browser as a single HTML file.**
Pick the number of floors and rooms, choose one of the generated houses, walk through it in first person, rebuild it from 20 cm blocks, furnish it from a catalog of 177 items (42 of them animated — clocks show the real time) and explore an endless, deterministically generated world with a street, neighbours, shops, a giant-tree forest, mountains, lakes and a waterfall.

Play: **https://k06a.github.io/home-sweet-home/** — made for iPad touch controls, also works on iPhone and desktop. The interface is available in English and Russian.
