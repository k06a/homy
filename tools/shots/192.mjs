// v192: the update is downloaded and checked before the button shows (sw.js); the card and the button themselves look as before
export default {
  start: ['wait:8000', 'lang:en', 'wait:20000'],
  shots: [
    { name: 'update-ready', title: 'The button and the notes appear once the whole new build is kept on the device', steps: ["G.News.found({ n: 193, notes: [[193, ['Обновление скачано и проверено: кнопка сработает и без интернета'], ['The update is downloaded and checked: the button works with no internet too']]] }); 1", 'wait:2000'] },
    { name: 'update-ready-phone', title: 'The same on a phone', steps: ['size:393,852', 'wait:3000'] },
  ],
};
