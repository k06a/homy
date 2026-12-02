import { I, K } from './82_kit.mjs';

// The things of games (src/game/79_sport.js, 78_ball.js): balls of every kind, what is held in the hands (rackets, bats, sticks), what
// is put on the ground to play with (cones, pins, a wicket, a board for bags). cat 'town': not in the catalog, the engine places them.
// Conventions of the town models: stands on y = 0, centred on x and z; a thing held in the hand stands upright, its grip at the bottom.
// Sizes are true ones (a voxel is 5 cm): a football is 22 cm, a tennis ball 7, a ping-pong ball 4 (one voxel), a racket 65 cm long.

// ---- balls (BALL in 78_ball.js names them) ----
const ball = (n, f) => m => { const r = n / 2; for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) { const d = Math.hypot(x + .5 - r, y + .5 - r, z + .5 - r); if (d <= r + .05) { const q = f ? f(x, y, z) : null; m.set(x, y, z, q ? q[0] : 0, q ? q[1] : 4); } } };
I('prop_volleyball', 'Волейбольный мяч', 'Volleyball', 'town', '🏐', [4, 4, 4], [K.A('#f4f1ea'), K.D('#f2c83a'), K.U('#2f6fd8')], ball(4, (x, y, z) => [(x + y) % 3, 4]));
I('prop_basketball', 'Баскетбольный мяч', 'Basketball', 'town', '🏀', [5, 5, 5], [K.A('#e0702c', 'leather'), K.D('#2a2a30')], ball(5, (x, y, z) => x === 2 || y === 2 ? [1, 4] : [0, 4]));
I('prop_tennisball', 'Теннисный мяч', 'Tennis ball', 'town', '🎾', [2, 2, 2], [K.A('#d8e84a', 'fabric')], ball(2));
I('prop_pongball', 'Мячик для пинг-понга', 'Ping-pong ball', 'town', '🏓', [1, 1, 1], [K.A('#f8f6f0')], m => m.set(0, 0, 0, 0, 5));
I('prop_hockeyball', 'Мячик для хоккея', 'Street hockey ball', 'town', '🟠', [2, 2, 2], [K.A('#f08a2a')], ball(2));
I('prop_baseball', 'Бейсбольный мяч', 'Baseball', 'town', '⚾', [2, 2, 2], [K.A('#f4f1ea', 'leather'), K.D('#c8372c')], ball(2, (x, y, z) => x === y ? [1, 4] : [0, 4]));
I('prop_boule', 'Шар для петанка', 'Pétanque boule', 'town', '⚪', [2, 2, 2], [K.M('#a8acb4')], ball(2));
I('prop_bowlball', 'Деревянный шар', 'Wooden ball', 'town', '🔴', [3, 3, 3], [K.W('#b84a32'), K.D('#f2c83a')], ball(3, (x, y) => y === 1 ? [1, 4] : [0, 4]));
I('prop_footbag', 'Сокс', 'Footbag', 'town', '🧶', [2, 2, 2], [K.F('#3aa0a0'), K.D('#e86ad8', 'fabric')], ball(2, (x, y, z) => (x + z) & 1 ? [1, 4] : [0, 4]));
I('prop_rugbyball', 'Мяч для регби', 'Rugby ball', 'town', '🏉', [3, 3, 6], [K.Le('#8a4a2a'), K.D('#f4f1ea')], m => { m.ell(1.5, 1.5, 3, 1.6, 1.6, 3.05, 0, 4); m.box(1, 2, 2, 1, 1, 2, 1, 5); });
I('prop_frisbee', 'Фрисби', 'Frisbee', 'town', '🥏', [5, 1, 5], [K.A('#e43b44')], m => { for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) if (Math.hypot(x - 2, z - 2) < 2.6) m.set(x, 0, z, 0, Math.hypot(x - 2, z - 2) > 1.6 ? 3 : 5); });
I('prop_shuttle', 'Воланчик', 'Shuttlecock', 'town', '🏸', [2, 3, 2], [K.A('#f8f6f0', 'fabric'), K.D('#d8c8a0', 'wood')], m => { m.box(0, 0, 0, 2, 1, 2, 1, 4); m.box(0, 1, 0, 2, 2, 2, 0, 5); });
I('prop_beanbag', 'Мешочек', 'Beanbag', 'town', '🟥', [3, 1, 3], [K.F('#c8372c')], m => { m.box(0, 0, 0, 3, 1, 3, 0, 4); m.set(1, 0, 1, 0, 3); });

// ---- in the hands: the grip at the bottom, upright (79_sport.js turns and tilts it with the arm) ----
const racket = (w, hl, hh, t) => m => {   // an oval head on a handle; t: strings shade
  const cx = (w - 1) / 2, cy = hl + hh / 2 - .5;
  m.box(Math.floor(cx), 0, 0, 1, hl, 1, 1, 3);
  for (let x = 0; x < w; x++) for (let y = hl; y < hl + hh; y++) { const d = Math.hypot((x - cx) / (w / 2), (y - cy) / (hh / 2)); if (d < 1.05) m.set(x, y, 0, d > .72 ? 0 : 2, d > .72 ? 4 : t); }
};
I('prop_racket_b', 'Ракетка для бадминтона', 'Badminton racket', 'town', '🏸', [5, 14, 1], [K.M('#2f6fd8'), K.F('#2a2a30'), K.Ro('#f4f1ea')], racket(5, 7, 7, 5));
I('prop_racket_t', 'Теннисная ракетка', 'Tennis racket', 'town', '🎾', [6, 14, 1], [K.M('#2a2a30'), K.Le('#f4f1ea'), K.Ro('#f2c83a')], racket(6, 6, 8, 5));
I('prop_paddle', 'Ракетка для настольного тенниса', 'Ping-pong paddle', 'town', '🏓', [3, 5, 1], [K.U('#c8372c', 'leather'), K.W('#d8b078')], m => { m.box(1, 0, 0, 1, 2, 1, 1, 4); m.box(0, 2, 0, 3, 3, 1, 0, 4); });
I('prop_bat', 'Бейсбольная бита', 'Baseball bat', 'town', '⚾', [2, 17, 2], [K.W('#d8b078'), K.F('#2a2a30')], m => { m.box(0, 0, 0, 1, 4, 1, 1, 4); m.box(0, 4, 0, 1, 6, 1, 0, 4); m.box(0, 10, 0, 2, 7, 2, 0, 5); });
I('prop_cricketbat', 'Бита для крикета', 'Cricket bat', 'town', '🏏', [3, 17, 1], [K.W('#e8d0a0'), K.F('#2a2a30')], m => { m.box(1, 11, 0, 1, 6, 1, 1, 4); m.box(0, 0, 0, 3, 11, 1, 0, 5); });
I('prop_lapta', 'Лапта', 'Lapta bat', 'town', '🏏', [2, 16, 1], [K.W('#c89a62')], m => { m.box(0, 0, 0, 1, 7, 1, 0, 3); m.box(0, 7, 0, 2, 9, 1, 0, 5); });
I('prop_gorodki', 'Бита для городков', 'Gorodki bat', 'town', '🪵', [2, 16, 2], [K.W('#b0844e')], m => { m.box(0, 0, 0, 2, 16, 2, 0, 4); m.box(0, 0, 0, 2, 2, 2, 0, 2); });
I('prop_hockeystick', 'Клюшка', 'Hockey stick', 'town', '🏑', [2, 20, 6], [K.W('#2a2a30', 'plain'), K.A('#e8b830')], m => { m.box(0, 1, 0, 1, 19, 1, 0, 4); m.box(0, 0, 0, 1, 2, 6, 1, 4); });
I('prop_putter', 'Клюшка для гольфа', 'Putter', 'town', '⛳', [1, 18, 3], [K.M('#b8bcc2'), K.F('#2a2a30')], m => { m.box(0, 1, 0, 1, 13, 1, 0, 4); m.box(0, 14, 0, 1, 4, 1, 1, 4); m.box(0, 0, 0, 1, 1, 3, 0, 3); });
I('prop_mallet', 'Молоток для крокета', 'Croquet mallet', 'town', '🔨', [2, 18, 5], [K.W('#c89a62'), K.A('#2f6fd8')], m => { m.box(0, 2, 2, 1, 16, 1, 0, 4); m.box(0, 0, 0, 2, 2, 5, 1, 4); });

// ---- on the ground ----
I('prop_cone', 'Фишка', 'Training cone', 'town', '🔶', [4, 5, 4], [K.A('#f08a2a'), K.D('#f4f1ea')], m => { m.box(0, 0, 0, 4, 1, 4, 0, 3); m.box(1, 1, 1, 2, 2, 2, 0, 4); m.box(1, 3, 1, 2, 1, 2, 1, 5); m.set(1, 4, 1, 0, 5); });
I('prop_backpack', 'Рюкзак', 'Backpack', 'town', '🎒', [5, 6, 3], [K.F('#2f6fd8'), K.D('#2a2a30', 'fabric')], m => { m.box(0, 0, 0, 5, 5, 3, 0, 4); m.box(1, 5, 1, 3, 1, 1, 0, 3); m.box(1, 1, 3 - 1, 3, 2, 1, 1, 4); });
I('prop_wicket', 'Калитка', 'Wicket', 'town', '🏏', [5, 14, 1], [K.W('#e8d0a0')], m => { for (const x of [0, 2, 4]) m.box(x, 0, 0, 1, 14, 1, 0, 4); m.box(0, 14 - 1, 0, 5, 1, 1, 0, 5); });
I('prop_base', 'База', 'Base', 'town', '⬜', [8, 1, 8], [K.A('#f4f1ea', 'fabric')], m => m.box(0, 0, 0, 8, 1, 8, 0, 5));
I('prop_jack', 'Кошонет', 'Jack', 'town', '🟡', [1, 1, 1], [K.A('#f2c83a', 'wood')], m => m.set(0, 0, 0, 0, 5));
I('prop_gpins', 'Фигура из городков', 'Gorodki figure', 'town', '🪵', [8, 2, 8], [K.W('#d8b078')], m => { for (const [x, z] of [[0, 3], [3, 0], [3, 6], [6, 3], [3, 3]]) m.box(x, 0, z, x === 3 && z === 3 ? 2 : 2, 2, 2, 0, z === 3 ? 5 : 4); });
I('prop_skittle', 'Кегля', 'Skittle', 'town', '🎳', [2, 8, 2], [K.W('#f4f1ea', 'plain'), K.A('#c8372c')], m => { m.box(0, 0, 0, 2, 5, 2, 0, 4); m.box(0, 4, 0, 2, 1, 2, 1, 4); m.box(0, 6, 0, 2, 2, 2, 0, 5); });
I('prop_hoopwire', 'Воротца для крокета', 'Croquet hoop', 'town', '⛩️', [5, 5, 1], [K.M('#f4f1ea')], m => { m.box(0, 0, 0, 1, 5, 1, 0, 4); m.box(4, 0, 0, 1, 5, 1, 0, 4); m.box(0, 4, 0, 5, 1, 1, 0, 5); });
I('prop_flag', 'Флажок у лунки', 'Hole flag', 'town', '⛳', [5, 26, 1], [K.M('#f4f1ea'), K.F('#c8372c'), K.D('#2a2a30')], m => { m.box(0, 0, 0, 1, 26, 1, 0, 4); m.box(1, 20, 0, 4, 5, 1, 1, 4); m.set(0, 0, 0, 2, 2); });
I('prop_cornboard', 'Доска для корнхола', 'Cornhole board', 'town', '🎯', [12, 6, 24], [K.W('#d8b078'), K.A('#2f6fd8', 'plain'), K.D('#2a2a30')], m => {
  for (let z = 0; z < 24; z++) { const y = Math.round(z / 23 * 5); m.box(0, y, z, 12, 1, 1, z > 8 && z < 14 ? 1 : 0, 4); m.box(0, 0, z, 1, y, 1, 0, 3); m.box(11, 0, z, 1, y, 1, 0, 3); }
  m.del(5, 4, 17, 3, 2, 3); m.box(5, 3, 17, 3, 1, 3, 2, 2);   // the hole near the high end
});
I('prop_sack', 'Мешок для бега', 'Race sack', 'town', '🛍️', [7, 12, 7], [K.F('#c8a878')], m => { for (let y = 0; y < 12; y++) for (let x = 0; x < 7; x++) for (let z = 0; z < 7; z++) { const d = Math.hypot(x - 3, z - 3); if (d < 3.5 && (d > 2.3 || y === 0)) m.set(x, y, z, 0, y > 9 ? 5 : 4); } });
// the plank of a seesaw that tips (the yard has a steel pivot; 79_sport.js tilts the plank with the two on it)
I('prop_plank', 'Доска качелей', 'Seesaw plank', 'town', '⚖️', [6, 6, 56], [K.W('#e43b44', 'plain'), K.M('#3a3a40'), K.A('#feae34')], m => {
  m.box(1, 0, 25, 4, 2, 6, 1); m.box(1, 2, 1, 4, 1, 54, 0); for (const z of [3, 50]) { m.box(0, 3, z, 6, 1, 4, 2); m.box(2, 3, z < 20 ? z + 5 : z - 2, 2, 3, 1, 1); m.box(0, 5, z < 20 ? z + 5 : z - 2, 6, 1, 1, 1); }
});
