// ---------- regional cultures of the towns ----------
// The 18 town characters of 36_arch.js used to be drawn town by town at random, so a fjord harbour could stand next to a medina and
// every town of one character looked the same. Now the world is cut into culture regions, and a town is built in three levels:
//   region  — a coarse jittered lattice of RG×RG settlement cells; every region has its own taste: a ranking of the cultures that fit
//             each biome, so the towns of one region and one climate share a culture, and a town near a border may take the neighbour's;
//   culture — one of CULT (about 45): a family (the 9 styles of 34_settle.js that the rest of the game knows), a base character of
//             Arch.G and what it changes: palettes, roofs, facade programs, building types, landmark, street surfaces, street furniture,
//             names, and hints for squares and parks (sq, park, fur, pal: read by 38_plaza.js);
//   town    — genes drawn from the town's seed: its own tint of the palette, which walls and roofs it takes, one storey more or less,
//             the mix of building types, roof pitch, shutters, flower boxes, balconies, garden walls, boulevards and arcades.
// Everything is a pure function of the seed and the cell; a culture is a few lines of data, a town is a few dozen numbers.
const CULT = (() => {
  const P = (m, ...h) => h.map(c => [m, c]);
  // bio: weights per biome in the order of BIOMES (meadow, snow, desert, tropic, autumn, sakura, savanna, swamp, mushroom)
  // f: family (ST_STYLES key), b: the base character (index in Arch.G[f]); any other field replaces the one of the base character,
  // fa programs are merged key by key, st is merged into the traits of the family, to is merged into every building type's options
  // neon: how electric the streets are when the street furniture (fur) does not say it (19_neon.js Neon.town): the signs of Kowloon, of Art Deco
  return [
    // ---- Europe ----
    { id: 'fachwerk', e: '🏰', f: 'euro', b: 0, bio: [3, 0, 0, 0, 3, 0, 0, 1, 2], sq: 'market', park: 'formal', fur: 'iron', pal: { stone: '#b8ae9c', accent: '#7a2a2a', water: '#4a90c0' } },
    { id: 'hanse', e: '⚓', f: 'euro', b: 1, bio: [2, 1, 0, 0, 2, 0, 0, 1, 0], sq: 'market', park: 'english', fur: 'iron', pal: { stone: '#a08672', accent: '#2f5a3a', water: '#4a80b0' } },
    { id: 'paris', e: '🥐', f: 'euro', b: 1, bio: [2, 0, 0, 0, 2, 0, 0, 0, 1], sq: 'civic', park: 'formal', fur: 'iron', pal: { stone: '#d8ccb4', accent: '#2a3a4a', water: '#5a98c8' }, blvd: 1, arcT: .2, hmax: 0,
      st: { roofs: P(7, '#6a7480', '#5a6470', '#7a8490'), w2: [7, '#5a6878'], road: [5, '#7a7a78'], walk: [5, '#c8c0b0'], plaza: [5, '#d0c8b8'], k: .9, lm: 'palace' },
      walls: P(5, '#e8dcc4', '#ddd0b4', '#efe6d2', '#e4d6bc'), tr: P(5, '#d4c6aa', '#f1ece0'), ac: P(7, '#2a2a30', '#3a3a40'), gm: P(5, '#cfc2a6', '#d8ccb4'), nw: 3,
      fa: { hm: { wp: 7, ww: 3, ws: 3, wh: 8, nh: 9, fr: 2, bd: 2, bk: 1, bc: 1, ck: 2, cn: 1, at: 2, pl: 2 }, hs: { wp: 7, ww: 3, ws: 3, wh: 8, fr: 2, bd: 1, bk: 1, bp: .5, ck: 1, at: 2, pl: 2 }, arc: { pr: 1, ap: 9, ar: 1 } },
      ty: [
        [['block', 4, { n: [5, 6], fa: 'hm', roof: 'man', court: .7, shop: .8, aw: 1, chim: 1 }], ['row', 2, { n: [5, 5], uw: [30, 40], fa: 'hm', roof: 'man', shop: .7, aw: 1, chim: 1, even: 1 }]],
        [['block', 2, { n: [4, 5], fa: 'hm', roof: 'man', court: .6, shop: .4, aw: 1 }], ['row', 3, { n: [4, 5], uw: [28, 36], fa: 'hs', roof: 'man', shop: .3, aw: 1, chim: 1, even: 1 }]],
        [['row', 2, { n: [3, 4], uw: [24, 32], fa: 'hs', roof: 'man', shop: .1, even: 1 }], ['house', 2, { n: [2, 3], fa: 'hs', roof: 'hip', k: [.8, 1], fg: [5, 9], hw: [26, 36], hd: [22, 30], gard: 2, chim: 1, dorm: .5 }]],
      ], names: [['Haut-', 'Beau', 'Mont', 'Belle', 'Château', 'Ville'], ['mont', 'lieu', 'val', 'court', 'fort', 'roche', 'pré']] },
    { id: 'dutch', e: '🌷', f: 'euro', b: 1, bio: [2, 0, 0, 0, 1, 0, 0, 3, 0], sq: 'harbour', park: 'english', fur: 'iron', pal: { stone: '#9a7a68', accent: '#1f4a2a', water: '#3f78a8' },
      walls: P(1, '#5a3a30', '#6a4038', '#7a3a2e', '#4a3028', '#8a4a36').concat(P(0, '#f1ece0')), tr: P(0, '#ffffff', '#f4f1e8'), ac: P(2, '#1f4a2a', '#2a2a2a', '#6a2a22'), nw: 5,
      st: { roofs: P(11, '#4a3a34', '#3a3a40', '#6a3a2e'), road: [1, '#6a5a50'], walk: [1, '#8a6a58'], plaza: [1, '#9a7a68'] },
      fa: { du: { wp: 6, ww: 4, ws: 3, wh: 9, nh: 10, fr: 3, mu: 4, pl: 2, ln: 1, cm: 1 } },
      ty: [
        [['row', 1, { n: [3, 5], uw: [13, 17], fa: 'du', roof: 'gf', ge: [2, 2, 1], k: [1.5, 1.9], shop: .5, aw: 1, stoop: 1, pwE: 1, back: 6 }]],
        [['row', 3, { n: [3, 4], uw: [13, 18], fa: 'du', roof: 'gf', ge: [2, 1, 2, 0], k: [1.4, 1.8], shop: .2, stoop: 1, pwE: 1 }]],
        [['row', 2, { n: [2, 3], uw: [14, 18], fa: 'du', roof: 'gf', ge: [2, 1], k: [1.3, 1.7], stoop: 1 }], ['house', 1, { n: [1, 2], fa: 'lo', roof: ['ef', 'gf'], k: [1.2, 1.5], fg: [4, 8], hw: [22, 30], hd: [20, 28], gard: 1, chim: 1 }]],
      ], names: [['Zand', 'Haar', 'Delf', 'Leeu', 'Gou', 'Amers', 'Bree'], ['dam', 'wijk', 'voort', 'hoven', 'drecht', 'sluis', 'huizen']] },
    { id: 'baroque', e: '🎻', f: 'euro', b: 0, bio: [2, 1, 0, 0, 3, 0, 0, 0, 1], sq: 'market', park: 'formal', fur: 'iron', pal: { stone: '#c8bca4', accent: '#d8b040', water: '#4a90c0' },
      walls: P(0, '#f2d27a', '#e8b8a8', '#c8d8b0', '#f0e0c0', '#e8c8d8', '#b8d0d8', '#f4ecd8'), tr: P(0, '#f4f1e8', '#efe6d2'), ac: P(2, '#2f5a3a', '#6a3a22'), gm: P(5, '#c8bca4', '#b8ae9c'), nw: 5,
      st: { roofs: P(11, '#a8452f', '#8c3b2a', '#9a4a34'), lm: 'tower', k: 1 },
      fa: { bq: { wp: 7, ww: 3, ws: 4, wh: 7, fr: 3, bd: 2, cn: 2, ck: 1, pi: 2, fb: .15, pl: 2, ln: 1 } },
      ty: [
        [['row', 4, { n: [3, 5], uw: [22, 30], fa: 'bq', roof: 'ef', k: [.9, 1.2], shop: .7, aw: 1, arc: 6, arcP: 1, dorm: .6, chim: 1 }], ['row', 2, { n: [3, 4], uw: [20, 26], fa: 'bq', roof: 'gf', ge: [1, 0], k: [1, 1.3], shop: .6, aw: 1 }], ['block', 1, { n: [3, 4], fa: 'bq', roof: 'hip', k: [.8, 1], court: .8, shop: .6, aw: 1 }]],
        [['row', 3, { n: [2, 3], uw: [22, 30], fa: 'bq', roof: 'ef', k: [.9, 1.2], shop: .25, dorm: .5, chim: 1 }], ['house', 1, { n: [2, 2], fa: 'bq', roof: 'hip', k: [.8, 1.1], fg: [5, 9], hw: [26, 36], hd: [22, 30], gard: 3, chim: 1 }]],
        [['house', 1, { n: [1, 2], fa: 'bq', roof: ['hip', 'ef'], k: [.8, 1.1], fg: [5, 9], hw: [24, 34], hd: [22, 28], gard: 3, chim: 1, dorm: .4 }]],
      ], names: [['Kras', 'Zlat', 'Bel', 'Star', 'Nov', 'Hrad', 'Lip'], ['ov', 'ice', 'any', 'ín', 'ec', 'ava', 'nik']] },
    { id: 'georgian', e: '🫖', f: 'brick', b: 0, bio: [2, 0, 0, 0, 2, 0, 0, 1, 1], sq: 'green', park: 'english', fur: 'iron', pal: { stone: '#c8c0b0', accent: '#1a1a1a', water: '#4a80b0' },
      walls: P(1, '#9a4a36', '#a8583e', '#8c4434', '#b0603e', '#7a3a2e'), tr: P(0, '#f4f1e8'), ac: P(7, '#1a1a1a', '#2a2a30'), nw: 4,
      st: { roofs: P(11, '#4a4f58', '#3a3f48'), lm: 'tower', road: [6, '#55575c'], walk: [5, '#b0aca4'] },
      fa: { gg: { wp: 7, ww: 3, ws: 3, wh: 9, ts: 3, th: 5, fr: 2, mu: 4, bd: 2, ck: 1, cn: 1, pl: 2, ln: 1 } },
      ty: [
        [['row', 3, { n: [3, 4], uw: [18, 24], fa: 'gg', roof: 'ef', k: [.5, .7], shop: .6, aw: 1, chim: 1, stoop: 1 }], ['block', 1, { n: [3, 4], fa: 'gg', roof: 'flat', par: 2, shop: .7, aw: 1 }]],
        [['row', 1, { n: [3, 4], uw: [18, 22], fa: 'gg', roof: 'ef', k: [.5, .7], stoop: 1, chim: 1, lw: [60, 90] }]],
        [['row', 2, { n: [2, 3], uw: [18, 22], fa: 'gg', roof: 'ef', k: [.5, .7], stoop: 1, chim: 1 }], ['house', 1, { n: [2, 2], fa: 'gg', roof: 'hip', k: [.5, .7], fg: [5, 9], hw: [26, 34], hd: [22, 28], gard: 1, chim: 1 }]],
      ], names: [['Kings', 'Queens', 'Bath', 'Rich', 'Brigh', 'Wey', 'Chel'], ['ton', 'mond', 'bury', 'worth', 'mouth', 'field', 'sea']] },
    { id: 'cotswold', e: '🐑', f: 'rustic', b: 0, bio: [3, 0, 0, 0, 2, 0, 0, 0, 2], sq: 'green', park: 'english', fur: 'wood', pal: { stone: '#cfa968', accent: '#4a5a3a', water: '#5a90b0' },
      walls: P(5, '#d8b878', '#cfa968', '#e0c48c', '#c89a5a'), tr: P(5, '#b89860'), ac: P(2, '#4a5a3a', '#5a4a3a', '#3a4a5a'),
      st: { roofs: P(13, '#c8a850', '#b8963f').concat(P(5, '#7a7468', '#8a8478')), road: [5, '#a89a80'], walk: [5, '#c0ac88'], plaza: [5, '#c8b490'], lm: 'tower' },
      fa: { cot: { wp: 9, ww: 3, ws: 5, wh: 5, mu: 4, fb: .4, ln: 1, fr: 2 } }, to: { gard: 3 },
      names: [['Chipping ', 'Lower ', 'Upper ', 'Little ', 'Great ', 'Long '], ['Ashby', 'Burford', 'Combe', 'Stow', 'Hampton', 'Wold', 'Slaughter']] },
    { id: 'croft', e: '🏴', f: 'rustic', b: 0, bio: [1, 2, 0, 0, 1, 0, 0, 2, 1], sq: 'green', park: 'wood', fur: 'wood', pal: { stone: '#8a8680', accent: '#2f4a3a', water: '#4a7090' },
      walls: P(5, '#8a8680', '#a09a90', '#7a7670').concat(P(0, '#f1ece0', '#e8e4dc')), tr: P(5, '#6a6660'), ac: P(2, '#2f4a3a', '#5a2a22', '#1f3a4a'),
      st: { roofs: P(5, '#5a5a60', '#4a4a50').concat(P(13, '#b8963f')), road: [5, '#7a7670'], walk: [5, '#8f8b85'], plaza: [5, '#9a968f'], lm: 'tower' },
      fa: { cot: { wp: 9, ww: 3, ws: 5, wh: 5, mu: 2, fr: 2, ln: 1 } }, to: { gard: 3 },
      names: [['Glen', 'Kil', 'Inver', 'Bal', 'Dun', 'Ach', 'Strath'], ['more', 'coe', 'ness', 'loch', 'rannoch', 'ard', 'burn']] },
    // ---- the Mediterranean ----
    { id: 'tuscan', e: '🍷', f: 'medit', b: 0, bio: [2, 0, 2, 1, 0, 0, 2, 0, 0], sq: 'piazza', park: 'formal', fur: 'iron', pal: { stone: '#c8bca4', accent: '#3f6a4a', water: '#4a98c0' } },
    { id: 'cycladic', e: '🇬🇷', f: 'medit', b: 1, bio: [1, 0, 3, 1, 0, 0, 1, 0, 0], sq: 'plain', park: 'oasis', fur: 'stone', pal: { stone: '#f4f1e8', accent: '#2f6fb0', water: '#3fa0d0' } },
    { id: 'andalus', e: '💃', f: 'medit', b: 0, bio: [1, 0, 3, 0, 0, 0, 2, 0, 0], sq: 'piazza', park: 'formal', fur: 'iron', pal: { stone: '#e8dcc4', accent: '#2f6fb0', water: '#3fa0c0' },
      walls: P(0, '#fbf6ee', '#f7f0e0', '#f4ecd8', '#fffaf0', '#f0d080'), tr: P(0, '#e0b050', '#c8803a', '#f4ecd8'), ac: P(7, '#2a2a2a').concat(P(2, '#3f6a4a', '#6a3a22')), gm: P(0, '#f0d080', '#e8e0d0'), nw: 3,
      st: { k: .4, roofs: P(11, '#c06a40', '#b85a34', '#cc7a4a'), road: [5, '#b8ae98'], walk: [5, '#e8e0cc'], plaza: [5, '#e8dcc4'], lm: 'tower' },
      fa: { it: { wp: 8, ww: 3, ws: 3, wh: 7, fr: 2, bk: 1, bp: .5, bd2: 1, fb: .45, pl: 2, ck: 1, sh: 0, ln: 1 }, pz: { bk: 1, bc: 0, bp: .4, fb: .3 } },
      names: [['Val ', 'Villa', 'Alcal', 'Puerto ', 'Mont', 'Sierra '], ['ada', 'ena', 'illa', 'ejo', 'ira', 'ona', 'oro']] },
    { id: 'lusitan', e: '🐟', f: 'medit', b: 0, bio: [1, 0, 1, 2, 0, 0, 1, 0, 0], sq: 'piazza', park: 'formal', fur: 'iron', pal: { stone: '#e8e4d8', accent: '#2f6fb0', water: '#3f90c0' },
      walls: P(3, '#3a7ab8', '#8ab8d8', '#2f8a9a').concat(P(0, '#f4e8c8', '#f6d0a0', '#e8a8a0', '#f8f0e0')), tr: P(5, '#f0ece0'), ac: P(2, '#3f6a4a', '#6a3a22').concat(P(0, '#2f6fb0')), nw: 5,
      st: { roofs: P(11, '#c0583a', '#b04a30'), road: [5, '#c8c4b8'], walk: [5, '#e8e4d8'], plaza: [5, '#ece8dc'], lm: 'tower' },
      fa: { it: { bk: 1, bp: .6, sh: 0, fr: 3, fb: .2 } },
      names: [['Vila ', 'Porto ', 'Serra ', 'Praia ', 'Monte ', 'Ponte '], ['Nova', 'Real', 'Verde', 'Alegre', 'do Mar', 'Branca', 'Velha']] },
    { id: 'provence', e: '💜', f: 'medit', b: 0, bio: [2, 0, 1, 0, 1, 0, 1, 0, 0], sq: 'market', park: 'formal', fur: 'iron', pal: { stone: '#d8c8a8', accent: '#8a9ac8', water: '#4a98c0' },
      walls: P(5, '#d8c8a8', '#c8b490', '#e0d0b0').concat(P(0, '#e8d8b8', '#f0dcc0')), tr: P(5, '#c8b490'), ac: P(0, '#8a9ac8', '#7ab0b0', '#a8c8a0', '#9ab0c8'),
      st: { k: .45, roofs: P(11, '#d08a5a', '#c87a4a', '#d89a6a'), road: [5, '#b8ae98'], walk: [5, '#d8ccb0'], plaza: [5, '#ddd0b4'] },
      fa: { it: { sh: 1, fb: .35, bk: 0, fr: 1 } },
      ty: [
        [['row', 3, { n: [2, 3], uw: [20, 28], fa: 'it', roof: 'ef', k: [.4, .5], shop: .6, aw: 1, arc: 6, arcP: 1 }], ['house', 2, { n: [2, 2], fa: 'it', roof: 'hip', k: [.4, .5], fg: [4, 7], hw: [24, 32], hd: [20, 28], gard: 3, shop: .3 }]],
        [['house', 3, { n: [1, 2], fa: 'it', roof: ['hip', 'ef'], k: [.4, .5], fg: [5, 9], hw: [24, 34], hd: [20, 28], gard: 3, porch: .3, porchF: 'post', wing: .5, treeP: .9 }], ['row', 1, { n: [2, 2], uw: [20, 28], fa: 'it', roof: 'ef', k: [.4, .5] }]],
        [['house', 1, { n: [1, 1], fa: 'it', roof: ['hip', 'ef'], k: [.4, .5], fg: [5, 9], hw: [24, 34], hd: [20, 28], gard: 3, wing: .5, treeP: .9 }]],
      ],
      names: [['Clair-', 'Roque', 'Bonn', 'Mont', 'Lour', 'Gord'], ['ieux', 'marin', 'ane', 'es', 'ac', 'eau', 'elle']] },
    { id: 'adriatic', e: '⛵', f: 'medit', b: 0, bio: [1, 0, 1, 1, 0, 0, 0, 0, 0], sq: 'harbour', park: 'formal', fur: 'stone', pal: { stone: '#ece8e0', accent: '#3f6a4a', water: '#2f90c0' },
      walls: P(5, '#e8e4d8', '#dcd6c6', '#d0c8b4', '#f0ece0'), tr: P(5, '#f4f0e8'), ac: P(2, '#3f6a4a', '#2f5a3a', '#4a6a7a'), gm: P(5, '#d8d2c2'),
      st: { k: .5, roofs: P(11, '#c0583a', '#b0503a', '#c86a44'), road: [5, '#d8d4c8'], walk: [16, '#e8e4dc'], plaza: [16, '#ece8e0'], lm: 'tower' },
      names: [['Split', 'Kor', 'Hvar', 'Bra', 'Trog', 'Zad', 'Rov'], ['ula', 'ir', 'ar', 'ina', 'ac', 'ovo', 'inj']] },
    // ---- the North ----
    { id: 'fjord', e: '🛶', f: 'nordic', b: 0, bio: [0, 4, 0, 0, 1, 0, 0, 1, 0], sq: 'harbour', park: 'wood', fur: 'wood', pal: { stone: '#9c9890', accent: '#a8382c', water: '#3a70a0' } },
    { id: 'alpine', e: '🏔️', f: 'nordic', b: 1, bio: [1, 3, 0, 0, 1, 0, 0, 0, 0], sq: 'market', park: 'wood', fur: 'wood', pal: { stone: '#a39c8f', accent: '#7a2a2a', water: '#5aa0c8' } },
    { id: 'slavic', e: '🪆', f: 'nordic', b: 0, bio: [1, 3, 0, 0, 2, 0, 0, 2, 1], sq: 'market', park: 'wood', fur: 'wood', pal: { stone: '#a8a49c', accent: '#3a7ac0', water: '#4a80a8' },
      walls: P(2, '#8a5a34', '#7a4e2e', '#9a6a40', '#6a4428').concat(P(19, '#c8a070')), tr: P(0, '#f4f1e8', '#7ab0d8'), ac: P(0, '#3a7ac0', '#2f8a5a', '#c84a3a', '#f4f1e8'), nw: 4,
      st: { roofs: P(7, '#4a8a5a', '#a84a3a', '#7a8088', '#3a6a9a'), lm: 'palace', road: [12, '#7a6a58'], path: [12, '#7a6a58'] },
      fa: { no: { wp: 8, ww: 3, ws: 4, wh: 6, fr: 3, sh: 1, mu: 2, pl: 3, fb: .25, ln: 0 } }, to: { gard: 2 },
      names: [['Bel', 'Zelen', 'Sosn', 'Ber', 'Krasn', 'Ozer', 'Gor'], ['ovka', 'oye', 'ino', 'ovo', 'sk', 'gorod', 'ets']] },
    { id: 'iceland', e: '🌋', f: 'nordic', b: 0, bio: [0, 3, 0, 0, 0, 0, 0, 0, 0], sq: 'harbour', park: 'wood', fur: 'modern', pal: { stone: '#6a6a70', accent: '#c8402f', water: '#3a6a90' },
      walls: P(7, '#c8402f', '#f2c14e', '#3a7ab8', '#f4f1e8', '#2f8a7a', '#5a5a60'), tr: P(0, '#f4f1e8'), ac: P(0, '#f4f1e8'), nw: 5,
      st: { roofs: P(7, '#b8372c', '#3a6a4a', '#2a2a30', '#c8402f'), lm: 'longhouse', road: [6, '#55575c'], walk: [6, '#8a8a8a'], plaza: [6, '#8f8f8f'] }, to: { k: [.9, 1.2] },
      names: [['Reykja', 'Hafnar', 'Akur', 'Ísa', 'Grinda', 'Sel', 'Hvera'], ['vík', 'fjörður', 'eyri', 'foss', 'nes', 'holt', 'gerði']] },
    { id: 'svea', e: '🫐', f: 'nordic', b: 0, bio: [1, 3, 0, 0, 1, 0, 0, 1, 0], sq: 'market', park: 'english', fur: 'wood', pal: { stone: '#a8a49c', accent: '#8a2f2a', water: '#4a80b0' },
      walls: P(19, '#e8c86a', '#d8e0c0', '#b8d0d8', '#f0e0c0', '#c8a878', '#8a2f2a', '#e8b8a0'), tr: P(0, '#f4f1e8'), ac: P(0, '#f4f1e8'), nw: 5,
      st: { roofs: P(11, '#a84a3a', '#4a4a50').concat(P(7, '#3a3d44')), lm: 'tower' },
      names: [['Lin', 'Sjö', 'Ek', 'Borg', 'Häll', 'Sund', 'Rätt'], ['köping', 'holm', 'berg', 'vall', 'ö', 'sala', 'vik']] },
    // ---- East Asia ----
    { id: 'machiya', e: '🏯', f: 'asian', b: 0, bio: [0, 0, 0, 0, 0, 4, 0, 0, 1], sq: 'zen', park: 'zen', fur: 'stone', pal: { stone: '#c9c4b8', accent: '#a8302a', water: '#4a8aa0' } },
    { id: 'huizhou', e: '🏮', f: 'asian', b: 1, bio: [0, 0, 0, 0, 1, 3, 0, 1, 0], sq: 'zen', park: 'zen', fur: 'stone', pal: { stone: '#b8b6b0', accent: '#33363c', water: '#5a8a98' } },
    { id: 'chinese', e: '🐉', f: 'asian', b: 0, bio: [0, 0, 0, 1, 1, 3, 0, 1, 0], sq: 'zen', park: 'zen', fur: 'stone', pal: { stone: '#a8a49c', accent: '#a8302a', water: '#3a8a7a' },
      walls: P(0, '#a8302a', '#b8402f').concat(P(1, '#7a7a7a', '#8a8680', '#6a6a6a')), tr: P(2, '#5a1a14', '#3a2a20'), ac: P(0, '#d8a030', '#a8302a'), gm: P(0, '#a8302a', '#8a2a22'),
      st: { k: .65, o: 3, roofs: P(11, '#3a7a5a', '#d8a030', '#3a4048', '#2f6a8a'), lm: 'drum', road: [5, '#a8a49c'], walk: [5, '#b8b4ac'], plaza: [5, '#c0bcb4'] },
      names: [['Long', 'Feng', 'Jin', 'Bai', 'Hua', 'Shan', 'Yun'], ['zhou', 'cheng', 'an', 'ning', 'yang', 'shan', 'men']] },
    { id: 'hanok', e: '🥢', f: 'asian', b: 0, bio: [0, 1, 0, 0, 1, 3, 0, 0, 0], sq: 'zen', park: 'zen', fur: 'stone', pal: { stone: '#b8b4ac', accent: '#5a3a28', water: '#4a8aa8' },
      walls: P(0, '#f4f1e8', '#ece6d6').concat(P(2, '#6a4630')), tr: P(2, '#5a3a28', '#4a3324'), ac: P(2, '#5a3a28'), gm: P(5, '#a8a49c'),
      st: { k: .5, o: 3, roofs: P(11, '#4a4f58', '#3a3f48', '#555a60'), lm: 'drum' },
      ty: [
        [['row', 2, { n: [1, 2], uw: [22, 30], fa: 'ma', roof: 'hip', k: [.45, .6], ov: 3, shop: .6 }], ['house', 2, { n: [1, 1], fa: 'te', roof: 'hip', k: [.45, .6], ov: 3, fg: [6, 10], hw: [26, 36], hd: [22, 30], gard: 4, treeP: .9, beds: 0, shop: .3 }]],
        [['house', 1, { n: [1, 1], fa: 'te', roof: 'hip', k: [.45, .6], ov: 3, fg: [6, 10], hw: [26, 36], hd: [22, 30], gard: 4, porch: .4, porchF: 'post', treeP: .9, beds: 0 }]],
        [['house', 1, { n: [1, 1], fa: 'te', roof: 'hip', k: [.45, .6], ov: 3, fg: [6, 10], hw: [24, 32], hd: [20, 28], gard: 4, treeP: .9, beds: 0 }]],
      ], names: [['Hae', 'Seo', 'Dong', 'Nam', 'Buk', 'Cheong', 'Gyeong'], ['dong', 'san', 'won', 'ju', 'po', 'cheon', 'do']] },
    { id: 'siam', e: '🐘', f: 'asian', b: 0, bio: [0, 0, 0, 3, 0, 1, 0, 2, 0], sq: 'market', park: 'tropic', fur: 'wood', pal: { stone: '#c8c0b0', accent: '#d8a030', water: '#4a9a8a' },
      walls: P(2, '#8a5a34', '#a06a3a').concat(P(0, '#f4f1e8', '#f2e0b0')), tr: P(2, '#5a3a22').concat(P(0, '#d8a030')), ac: P(0, '#d8a030'), gm: P(2, '#6a4428'),
      st: { k: 1.1, o: 3, roofs: P(11, '#d8702a', '#2f7a4a', '#c84a2a', '#1f5a8a'), lm: 'drum' },
      ty: [
        [['row', 2, { n: [2, 2], uw: [20, 26], fa: 'ma', roof: 'ef', k: [1, 1.3], ov: 2, shop: .7, aw: 1 }], ['house', 1, { n: [1, 2], fa: 'te', roof: 'hip', k: [1.1, 1.5], ov: 3, st: 5, fg: [9, 12], hw: [24, 32], hd: [20, 28], beds: 0, treeP: .9, shop: .3 }]],
        [['house', 1, { n: [1, 1], fa: 'te', roof: ['hip', 'gf'], k: [1.1, 1.5], ov: 3, st: 5, fg: [9, 12], hw: [22, 30], hd: [18, 26], beds: 0, treeP: .9 }]],
        [['house', 1, { n: [1, 1], fa: 'te', roof: ['hip', 'gf'], k: [1.1, 1.5], ov: 3, st: 6, fg: [9, 12], hw: [22, 30], hd: [18, 26], beds: 0, treeP: .9 }]],
      ], names: [['Chiang', 'Ban', 'Nakhon', 'Sukho', 'Lam', 'Phra'], [' Mai', ' Rai', 'thai', 'pang', 'phun', ' Nan', ' Sak']] },
    { id: 'kowloon', e: '🌃', f: 'modern', neon: 1.6, b: 0, bio: [0, 0, 0, 2, 0, 2, 0, 0, 0], sq: 'civic', park: 'zen', fur: 'modern', pal: { stone: '#c8c8c0', accent: '#d83a3a', water: '#3a8ab0' },
      walls: P(3, '#e8d8c0', '#c8d8e0', '#f0e0d0', '#d8e8d0', '#e0d0d8').concat(P(6, '#c8c8c0')), tr: P(6, '#a8a8a0'), ac: P(0, '#d83a3a', '#3a8ab0'), gm: P(6, '#8d8f92'), nw: 5,
      st: { lm: 'tower' },
      fa: { hk: { wp: 5, ww: 3, ws: 3, wh: 6, bd: 1, cm: 1, bk: 2, bp: .3, bd2: 1 } },
      ty: [
        [['tower', 5, { n: [14, 30], fa: 'hk', pod: 2, shop: .9, step: .2 }], ['block', 2, { n: [6, 10], fa: 'hk', roof: 'flat', par: 1, shop: .9, aw: 1, rooft: 1 }]],
        [['tower', 3, { n: [12, 22], fa: 'hk', pod: 1, shop: .7 }], ['block', 2, { n: [5, 8], fa: 'hk', roof: 'flat', par: 1, shop: .6, aw: 1, rooft: 1 }]],
        [['block', 2, { n: [4, 6], fa: 'hk', roof: 'flat', par: 1, shop: .3, rooft: 1 }], ['tower', 1, { n: [10, 16], fa: 'hk', pod: 1, shop: .4 }]],
      ], names: [['Kow', 'Wan', 'Tsim', 'Sha', 'Mong', 'Tai', 'Lam'], ['loon', 'chai', ' Kok', ' Tin', 'po', 'wai', ' Tau']] },
    // ---- deserts and the Middle East ----
    { id: 'medina', e: '🪔', f: 'adobe', b: 0, bio: [0, 0, 4, 0, 0, 0, 2, 0, 0], sq: 'medina', park: 'oasis', fur: 'stone', pal: { stone: '#c9b27a', accent: '#2f6a6a', water: '#3a9ab0' } },
    { id: 'yemen', e: '🏜️', f: 'adobe', b: 1, bio: [0, 0, 3, 0, 0, 0, 1, 0, 0], sq: 'medina', park: 'oasis', fur: 'stone', pal: { stone: '#b0825a', accent: '#f4f1e8', water: '#3a9ab0' } },
    { id: 'pueblo', e: '🌵', f: 'adobe', b: 0, bio: [0, 0, 3, 0, 0, 0, 2, 0, 0], sq: 'plain', park: 'oasis', fur: 'wood', pal: { stone: '#c09870', accent: '#3aa8a8', water: '#3a9ab0' },
      walls: P(0, '#c8946a', '#b8845a', '#d4a478', '#c08860'), tr: P(2, '#6a4a30'), ac: P(0, '#3aa8a8', '#3a8ab8'), arcT: .3,
      st: { lm: 'tower', roofs: P(12, '#8a6a48', '#7a5a3c'), road: [12, '#b08860'], walk: [12, '#c09870'], plaza: [12, '#c8a078'], path: [12, '#b08860'] },
      fa: { pb: { wp: 9, ww: 2, ws: 5, wh: 5, vg: 1, cm: 3, fr: 3 } },
      ty: [
        [['stack', 4, { n: [2, 4], fa: 'pb', shop: .5, aw: 1, wr: 1 }], ['block', 1, { n: [2, 2], fa: 'pb', roof: 'flat', par: 2, court: 1, shop: .5, wr: 1, lw: [50, 58], ld: [54, 62] }]],
        [['stack', 1, { n: [1, 3], fa: 'pb', shop: .2, wr: 1 }]],
        [['stack', 1, { n: [1, 2], fa: 'pb', wr: 1 }]],
      ], names: [['Mesa ', 'Valle ', 'Las ', 'El ', 'Agua ', 'Los '], ['Alta', 'Clara', 'Lomas', 'Paso', 'Rosa', 'Luz', 'Alamos']] },
    { id: 'persian', e: '🧿', f: 'adobe', b: 0, bio: [0, 0, 3, 0, 0, 0, 1, 0, 0], sq: 'medina', park: 'formal', fur: 'stone', pal: { stone: '#d8c8a0', accent: '#2f7ab0', water: '#3aa0b0' },
      walls: P(1, '#c8a878', '#b89868', '#d8b888', '#c0a070'), tr: P(3, '#2f7ab0', '#3aa0a0'), ac: P(3, '#2f7ab0', '#3aa0a0'), arcT: 1,
      st: { lm: 'palace', road: [1, '#b8a080'], walk: [1, '#c8b090'], plaza: [1, '#d0b898'] },
      fa: { ri: { fr: 3 }, arc: { pr: 1, ap: 8, ar: 2, pw: 1 } },
      names: [['Is', 'Shir', 'Ya', 'Kash', 'Tab', 'Ham', 'Ker'], ['fahan', 'az', 'zd', 'an', 'riz', 'adan', 'man']] },
    { id: 'rajput', e: '🐪', f: 'adobe', b: 0, bio: [0, 0, 2, 1, 0, 0, 3, 0, 0], sq: 'medina', park: 'formal', fur: 'stone', pal: { stone: '#e0c8a8', accent: '#d8a030', water: '#3aa0b0' },
      pals: [P(5, '#e0907a', '#d88068', '#e8a090', '#d8987a'), P(0, '#5a8ac8', '#7aa0d8', '#4a7ab8', '#8ab0e0', '#f4f1e8'), P(5, '#d8b060', '#c8a050', '#e0c070')],
      tr: P(0, '#f4f1e8'), ac: P(0, '#2f6a6a', '#d8a030'), to: { orm: .9 }, st: { lm: 'palace', roofs: P(5, '#e8d0a8', '#d8b888') },
      names: [['Jai', 'Udai', 'Jodh', 'Bika', 'Pushk', 'Ajm', 'Chit'], ['pur', 'garh', 'nagar', 'abad', 'mer', 'sar', 'kot']] },
    // ---- modern cities ----
    { id: 'downtown', e: '🏙️', f: 'modern', b: 0, bio: [2, 1, 1, 2, 1, 1, 1, 0, 0], sq: 'civic', park: 'english', fur: 'modern', pal: { stone: '#d8d4cc', accent: '#3d4450', water: '#3a90c0' } },
    { id: 'panel', e: '🏢', f: 'modern', b: 1, bio: [1, 2, 0, 0, 1, 0, 0, 1, 0], sq: 'civic', park: 'english', fur: 'modern', pal: { stone: '#c8c4bc', accent: '#c8a04a', water: '#4a88b0' } },
    { id: 'brutal', e: '🧱', f: 'modern', b: 1, bio: [1, 1, 0, 0, 1, 0, 0, 1, 0], sq: 'civic', park: 'english', fur: 'modern', pal: { stone: '#a8a6a0', accent: '#c8402f', water: '#4a80a8' },
      walls: P(6, '#a8a6a0', '#8f8d88', '#b8b4ac', '#9c9a94'), tr: P(6, '#7a7874'), ac: P(6, '#6a6864'), gm: P(6, '#7a7874'),
      fa: { pn: { wp: 8, ww: 4, ws: 4, wh: 5, bd: 1, ck: 2, cn: 2, cm: 2, pi: 2, bk: 2, bp: .3, bd2: 2, bc: 0 }, pt: { wp: 6, ww: 3, ws: 4, wh: 5, bd: 1, ck: 2, cn: 2, cm: 2 } },
      names: [['Novo', 'Kon', 'Neu', 'Zen', 'Ost', 'Plat', 'Beton'], ['grad', 'burg', 'polis', 'stadt', ' Centre', 'ville', 'ia']] },
    { id: 'deco', e: '🦩', f: 'modern', neon: 1.3, b: 0, bio: [0, 0, 1, 3, 0, 0, 1, 0, 0], sq: 'plain', park: 'tropic', fur: 'modern', pal: { stone: '#f0e8d8', accent: '#3ab0a0', water: '#3ab0c8' },
      walls: P(0, '#f6c8d0', '#bfe8e0', '#f6e8b0', '#f4f4ee', '#c8e0f4', '#e8d0f0'), tr: P(0, '#ffffff'), ac: P(0, '#3ab0a0', '#e87aa0', '#f2b830'), gm: P(0, '#f4f4ee'), nw: 4,
      st: { lm: 'palace', walk: [5, '#e8e0d0'], plaza: [5, '#ece4d4'] },
      fa: { dc: { wp: 6, ww: 4, ws: 3, wh: 6, bd: 2, cn: 2, ck: 1, pi: 2, bk: 3, bp: .25, cm: 3 } },
      ty: [
        [['block', 3, { n: [3, 6], fa: 'dc', roof: 'flat', par: 2, shop: .8, aw: 1 }], ['row', 2, { n: [2, 4], uw: [24, 32], fa: 'dc', roof: 'flat', par: 2, shop: .6, aw: 1 }], ['tower', 1, { n: [8, 14], fa: 'dc', pod: 1, shop: .6, step: .9 }]],
        [['row', 3, { n: [2, 3], uw: [24, 32], fa: 'dc', roof: 'flat', par: 2, shop: .3, aw: 1 }], ['block', 1, { n: [3, 4], fa: 'dc', roof: 'flat', par: 2, shop: .4, aw: 1 }]],
        [['house', 2, { n: [1, 2], fa: 'dc', roof: 'flat', par: 2, fg: [6, 9], hw: [26, 34], hd: [22, 28], gard: 4, treeP: .9 }], ['row', 1, { n: [2, 2], uw: [24, 32], fa: 'dc', roof: 'flat', par: 2 }]],
      ], names: [['Palm', 'Coral', 'Ocean', 'Sun', 'Bay', 'Flamingo'], [' Beach', ' Shores', ' Key', 'side', ' Grove', ' Park', ' Sands']] },
    { id: 'nordmod', e: '🪵', f: 'modern', b: 0, bio: [1, 2, 0, 0, 1, 0, 0, 0, 0], sq: 'civic', park: 'english', fur: 'modern', pal: { stone: '#c8c4bc', accent: '#2a2a2a', water: '#3a80b0' },
      walls: P(0, '#f4f4f0', '#eeeeea').concat(P(2, '#b8946a', '#a07a50'), P(19, '#2a2a2a', '#4a4a48')), tr: P(7, '#3a3a3a').concat(P(2, '#a07a50')), ac: P(7, '#3a3a3a'), gm: P(0, '#f4f4f0'),
      st: { roofs: P(7, '#3a3d44', '#5a5e66'), lm: 'tower' },
      fa: { sm: { wp: 8, ww: 5, ws: 2, wh: 9, cm: 2, bk: 3, bp: .3, bd2: 2 } },
      ty: [
        [['block', 3, { n: [4, 6], fa: 'sm', roof: 'flat', par: 1, shop: .7, rooft: 2, court: .5 }], ['row', 2, { n: [3, 4], uw: [24, 32], fa: 'sm', roof: 'flat', par: 1, shop: .4 }]],
        [['row', 2, { n: [2, 3], uw: [22, 30], fa: 'sm', roof: ['flat', 'ef'], k: [.5, .8], shop: .2 }], ['house', 2, { n: [1, 2], fa: 'sm', roof: ['flat', 'gf'], k: [.6, .9], par: 1, fg: [6, 10], hw: [26, 36], hd: [22, 30] }]],
        [['house', 1, { n: [1, 2], fa: 'sm', roof: ['flat', 'gf'], k: [.6, .9], par: 1, fg: [6, 10], hw: [26, 36], hd: [22, 30] }]],
      ], names: [['Nya', 'Öster', 'Väst', 'Sol', 'Hav', 'Ljus', 'Norr'], ['stad', 'hamn', 'vik', 'dal', 'berg', 'torp', 'sund']] },
    // ---- brick and iron ----
    { id: 'mill', e: '🏭', f: 'brick', b: 0, bio: [2, 0, 0, 0, 3, 0, 0, 1, 0], sq: 'market', park: 'english', fur: 'iron', pal: { stone: '#a8a39a', accent: '#2f4a3a', water: '#4a7898' } },
    { id: 'brownstone', e: '🗽', f: 'brick', b: 1, bio: [2, 0, 0, 0, 2, 0, 0, 0, 0], sq: 'civic', park: 'english', fur: 'iron', pal: { stone: '#8a7a6a', accent: '#3a3a40', water: '#4a80a8' } },
    { id: 'loft', e: '🚂', f: 'brick', b: 0, bio: [1, 1, 0, 0, 2, 0, 0, 0, 0], sq: 'market', park: 'english', fur: 'iron', pal: { stone: '#b0a890', accent: '#2a2a2a', water: '#4a7898' },
      walls: P(1, '#d8c08a', '#c8a870', '#e0c890', '#b89860'), tr: P(7, '#2a2a2a'), ac: P(7, '#2a2a2a'), pl: [5, '#6a6660'],
      st: { lm: 'factory' }, fa: { wh: { mu: 4, pi: 1 }, tr: { mu: 4 } },
      names: [['Rail', 'Steel', 'Union', 'Canal', 'Forge', 'Kiln'], ['town', 'port', 'side', 'ville', 'yards', 'haven']] },
    // ---- the countryside ----
    { id: 'farm', e: '🌾', f: 'rustic', b: 0, bio: [3, 0, 0, 0, 2, 0, 0, 2, 2], sq: 'green', park: 'english', fur: 'rustic', pal: { stone: '#96805f', accent: '#7a2a2a', water: '#5a90b0' } },
    { id: 'frontier', e: '🤠', f: 'rustic', b: 1, bio: [1, 0, 2, 0, 0, 0, 3, 0, 0], sq: 'plain', park: 'oasis', fur: 'rustic', pal: { stone: '#a88c60', accent: '#8a3a2c', water: '#5a90b0' } },
    { id: 'kraal', e: '🦒', f: 'tropic', b: 0, bio: [0, 0, 1, 0, 0, 0, 4, 0, 0], sq: 'market', park: 'oasis', fur: 'rustic', pal: { stone: '#b87048', accent: '#e8d8b8', water: '#4a90a0' },
      walls: P(12, '#a8603a', '#b87048').concat(P(0, '#c8784a', '#e8d8b8')), tr: P(2, '#5a3a22'), ac: P(0, '#e8d8b8', '#2f2a28'),
      st: { roofs: P(13, '#b0a060', '#c8a850'), lm: 'palace', road: [12, '#b87850'], walk: [12, '#c08458'], plaza: [12, '#c8905e'], path: [12, '#b87850'] },
      fa: { tp: { wp: 9, ww: 2, ws: 5, wh: 4, cm: 3, bd: 2 } }, to: { st: 0, gard: 2 },
      names: [['Ka', 'Mba', 'Nya', 'Ki', 'Ndo', 'Lu', 'Tem'], ['ndo', 'ra', 'mba', 'tuli', 'wezi', 'ngo', 'bé']] },
    // ---- the tropics ----
    { id: 'stilts', e: '🛖', f: 'tropic', b: 0, bio: [0, 0, 0, 3, 0, 0, 0, 3, 0], sq: 'plain', park: 'tropic', fur: 'rustic', pal: { stone: '#d8c898', accent: '#6e4a2e', water: '#3aa0a8' } },
    { id: 'colonial', e: '🌴', f: 'tropic', b: 1, bio: [0, 0, 0, 3, 0, 0, 1, 1, 0], sq: 'piazza', park: 'tropic', fur: 'iron', pal: { stone: '#c8c0b0', accent: '#2f6a6a', water: '#3aa0c0' } },
    { id: 'latin', e: '🌶️', f: 'tropic', b: 1, bio: [0, 0, 1, 3, 0, 0, 2, 0, 0], sq: 'piazza', park: 'tropic', fur: 'iron', pal: { stone: '#c8c0b0', accent: '#e8603a', water: '#3aa0c0' },
      walls: P(0, '#f2b830', '#e8603a', '#3ab0a0', '#e87aa0', '#7ac0e8', '#f4f1e8', '#a8d070'), tr: P(0, '#ffffff'), ac: P(2, '#6a3a22', '#4a3324'), nw: 6,
      st: { roofs: P(11, '#c0583a', '#b04a30'), road: [5, '#9a968f'], walk: [5, '#c8c0b0'], plaza: [5, '#c8c0b0'], lm: 'tower', k: .5 },
      names: [['San ', 'Puerto ', 'Villa ', 'Ciudad ', 'Nueva ', 'Costa '], ['Bolívar', 'Antigua', 'Real', 'Lucía', 'Marta', 'Esperanza', 'Paz']] },
    { id: 'antilles', e: '🦜', f: 'tropic', b: 1, bio: [0, 0, 0, 4, 0, 0, 0, 1, 0], sq: 'harbour', park: 'tropic', fur: 'wood', pal: { stone: '#e8e0d0', accent: '#3a8a7a', water: '#2fb0c8' },
      walls: P(19, '#f6c8d0', '#bfe8e0', '#f6e8b0', '#c8e0f4', '#f0b890', '#a8e0a0'), tr: P(0, '#ffffff'), ac: P(0, '#3a8a7a', '#e8603a', '#4a7ab8', '#ffffff'),
      st: { roofs: P(7, '#d84a3a', '#3a8a7a', '#e8e0d0', '#4a7ab8') },
      names: [['Port ', 'Belle ', 'Grand ', 'Bay ', 'Cap ', 'Anse '], ['Royal', 'Lucie', 'Marie', 'Rouge', 'Soleil', 'Corail', 'Palmiste']] },
    { id: 'pacific', e: '🌺', f: 'tropic', b: 0, bio: [0, 0, 0, 3, 0, 0, 0, 1, 0], sq: 'plain', park: 'tropic', fur: 'rustic', pal: { stone: '#d8c898', accent: '#c84a3a', water: '#2fb0c0' },
      walls: P(2, '#c8a870', '#b89860', '#d8b880', '#a88850'), tr: P(2, '#6e4a2e'), ac: P(0, '#c84a3a', '#f2b830'),
      st: { roofs: P(13, '#a8a058', '#9c9a52', '#b8a868') }, to: { st: 5 } },
    // ---- the steppe (villages alone: camps of felt tents, 36_vern.js) ----
    { id: 'steppe', e: '🐎', f: 'rustic', b: 0, nv: 147, kd: [1, 0, 0], bio: [1, 1, 2, 0, 1, 0, 2, 0, 0], sq: 'plain', park: 'oasis', fur: 'rustic', pal: { stone: '#a89878', accent: '#3a6ab0', water: '#4a90b0' },
      names: [['Altan', 'Khar', 'Tsagaan', 'Bayan', 'Ulaan', 'Khongor'], [' Tal', ' Nuur', ' Uul', ' Gol', 'bulag', ' Khad']] },
  ];
})();
const CULT_BY = {}; CULT.forEach((c, i) => { c.i = i; CULT_BY[c.id] = c; });

const Cult = {
  RG: 4,          // the side of a culture region in settlement cells (ST_G each)
  force: null,    // a test may fix the culture of every town (an id)
  // the cultures that fit biome b and size kind (0 village, 1 town, 2 city)
  // (nv: the generator version a culture came with; an older world has none of it)
  fit(c, b, kind) { const k = c.kd || ST_STYLES[c.f].kinds; return c.bio[b] > 0 && !!k[kind]; },
  // the taste of region (rx, rz): how much it likes culture c in biome b (weight × a hash cubed, so one or two cultures win clearly)
  like(T, rx, rz, c, b) { const u = hash2(rx * 64 + c.i, rz, T.s + 813); return c.bio[b] * u * u * u; },
  rank(T, rx, rz, b, kind) { const a = []; for (const c of CULT) if (this.fit(c, b, kind) && !((T.gw | 0) < c.nv)) a.push([this.like(T, rx, rz, c, b), c]); a.sort((p, q) => q[0] - p[0] || p[1].i - q[1].i); return a.map(p => p[1]); },
  // the culture of the settlement in cell (gx, gz); h — the cell's own hash stream (Settle.site)
  pick(T, gx, gz, b, kind, h) {
    if (this.force) return CULT_BY[this.force] || null;
    const RG = this.RG, cx = gx + .5, cz = gz + .5, rx0 = Math.floor(gx / RG), rz0 = Math.floor(gz / RG);
    let d1 = 1e9, d2 = 1e9, a1 = null, a2 = null;
    for (let rz = rz0 - 1; rz <= rz0 + 1; rz++) for (let rx = rx0 - 1; rx <= rx0 + 1; rx++) {   // the jittered centre of every region around
      const px = (rx + .15 + .7 * hash2(rx, rz, T.s + 811)) * RG, pz = (rz + .15 + .7 * hash2(rx, rz, T.s + 812)) * RG, d = (cx - px) * (cx - px) + (cz - pz) * (cz - pz);
      if (d < d1) { d2 = d1; a2 = a1; d1 = d; a1 = [rx, rz]; } else if (d < d2) { d2 = d; a2 = [rx, rz]; }
    }
    // near a border a town may belong to the neighbour; now and then a town is a minority of its region (a second culture)
    const border = Math.sqrt(d2) - Math.sqrt(d1) < .9 && h(90) < .35, reg = border ? a2 : a1; if (!reg) return null;   // (a cell that is not a number: no region)
    const list = this.rank(T, reg[0], reg[1], b, kind);
    if (!list.length) return null;
    return list[list.length > 1 && h(91) < .14 ? 1 : 0];
  },
  // colours: a small shift of hue, saturation and lightness, quantised so that a world does not grow endless block colours
  tint(hex, dh, ds, dl) {
    const c = hex2rgb(hex), r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let H = 0, S = 0; if (d > 1e-6) { S = d / (1 - Math.abs(2 * l - 1)); H = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; H *= 60; }
    if (S < .08) dh = 0;   // a white or a grey stays neutral
    const h2 = (H + dh + 360) % 360, s2 = clamp(S * (1 + ds), 0, 1), l2 = clamp(l + dl * (l > .88 ? .35 : 1), .04, .97);
    const C = (1 - Math.abs(2 * l2 - 1)) * s2, X = C * (1 - Math.abs((h2 / 60) % 2 - 1)), m = l2 - C / 2, k = (h2 / 60) | 0;
    const [R, G, B] = k === 0 ? [C, X, 0] : k === 1 ? [X, C, 0] : k === 2 ? [0, C, X] : k === 3 ? [0, X, C] : k === 4 ? [X, 0, C] : [C, 0, X];
    const q = v => Math.round(clamp(v + m, 0, 1) * 255).toString(16).padStart(2, '0');
    return '#' + q(R) + q(G) + q(B);
  },
  // the character of one town: its culture's grammar with the town's genes (memoised on the settlement)
  make(s) {
    if (s._ga) return s._ga;
    const C = Vern.over(CULT_BY[s.cu] || CULT[0], s.ve), base = Arch.G[C.f][Math.min(C.b, Arch.G[C.f].length - 1)], r = RNG((s.seed ^ 0x2c1b3c6d) | 0), A = {};
    for (const k in base) A[k] = base[k];
    for (const k of ['walls', 'tr', 'ac', 'gm', 'pl', 'nw', 'nr', 'arcT', 'blvd']) if (C[k] != null) A[k] = C[k]; else if (s.ve && (k === 'gm' || k === 'pl')) A[k] = null;
    A.st = Object.assign({}, base.st, C.st);
    A.fa = {}; for (const k in base.fa) A.fa[k] = Object.assign({}, base.fa[k]); for (const k in C.fa || {}) A.fa[k] = Object.assign({}, A.fa[k] || Arch.FA0[k], C.fa[k]);
    // genes of the facades: shutters, flower boxes, balconies and glazing bars of this town
    for (const k in A.fa) { const F = A.fa[k]; if (F.pr) continue;
      if (F.sh != null && r() < .25) F.sh = F.sh ? 0 : 1;
      if (F.fb) F.fb = +(F.fb * r.range(.2, 1.7)).toFixed(2);
      if (F.bp) F.bp = +(F.bp * r.range(.5, 1.7)).toFixed(2);
      if (F.mu && r() < .3) F.mu = r.pick([1, 2, 4]);
    }
    // the walls: one palette of the culture (some have several: a pink and a blue city), the town's own tint of it
    const W = C.pals ? C.pals[r.int(0, C.pals.length - 1)] : A.walls || ST_STYLES[C.f].walls, dh = r.int(-3, 3) * 4, ds = r.int(-2, 2) * .06, dl = r.int(-2, 2) * .025;
    A.walls = W.map(w => [w[0], this.tint(w[1], dh, ds, dl)]);
    A.nw = clamp((A.nw || 4) + r.int(-1, 1), 2, A.walls.length);
    A.nr = clamp((A.nr || 2) + (r() < .3 ? 1 : 0), 1, 3);
    // the town's build: a storey more or less, its mix of building types, its roof pitch, shops, gardens
    const hs = Math.min(C.hmax != null ? C.hmax : 1, r() < .25 ? -1 : r() < .67 ? 0 : 1), ks = r.range(.88, 1.14), ps = r.range(.8, 1.2), gd = r() < .3 ? r.pick([1, 2, 3, 4]) : 0, tp = r.range(.7, 1.3);
    A.ty = (C.ty || base.ty).map(zone => zone.map(t => {
      const o = Object.assign({}, t[2], C.to);
      if (o.n && (o.n[1] >= 3 || hs > 0)) o.n = [Math.max(1, o.n[0] + (o.n[0] >= 3 || hs < 0 ? hs : 0)), Math.max(1, o.n[1] + hs)];   // low villages only grow
      if (o.k) o.k = [+(o.k[0] * ks).toFixed(2), +(o.k[1] * ks).toFixed(2)];
      if (o.shop) o.shop = Math.min(.95, o.shop * ps);
      if (o.gard && gd) o.gard = gd;
      if (o.treeP != null) o.treeP = Math.min(1, o.treeP * tp);
      return [t[0], +(t[1] * r.range(.55, 1.5)).toFixed(2), o];
    }));
    A.blvd = clamp((C.blvd != null ? C.blvd : base.blvd != null ? base.blvd : .6) + r.range(-.25, .25), 0, 1);
    A.arcT = clamp((A.arcT != null ? A.arcT : .5) + r.range(-.2, .2), 0, 1);
    A.cu = C.id; A.e = C.e; A.sq = C.sq; A.park = C.park; A.fur = C.fur; A.pal = C.pal; A.neon = C.neon; if (s.ve) A.mid = VERN_BY[s.ve].mid;
    return (s._ga = A);
  },
};
