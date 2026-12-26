// ---------- the vernacular: how country people build ----------
// A town is built by its culture (36_cult.js), a village by its country: the same culture has a stone city and a hamlet of log
// houses. Until worlds of VERN_GW a village took the houses of the edge of its culture's towns, so it read as a small town. Now every village
// draws a vernacular: a row of VERN that fits its culture and its climate. A row is DATA, laid over the culture's own row before
// the town's genes are drawn (Vern.over, called by Cult.make), so a village goes through the one pipeline of every settlement:
//   cu   which cultures build so and how often; bio: the biomes it is kept to (none: all of its culture's);
//   e    its sign on the map; tw: the weights of its plan types (VIL_TW, 34_vill.js); mid: what stands in the middle (Vern.MID, else 38_plaza.js);
//   walls, tr, ac, gm, pl, st, fa, ty: as in CULT (36_cult.js) and Arch.G (36_arch.js); st.lm: its landmark (Vern.LM, else Settle.landmark).
// What a house of the type 'house' may have besides the options of 36_arch.js:
//   sh   its plan: 1 round, 2 an octagon, 3 a ring round a court (th: how thick); cv: its roof bulges: 1 a dome of felt, 2 a beehive;
//   gb   a gambrel roof (two slopes); sd: a saddle roof, its ridge rises to both ends by sd rows; bb: boards along the edge of the gable (an id of tr);
//   hs   what ends the ridge: 1 a horse, 2 crossed heads, 3 a dragon;  cone: cones on a flat roof [from, to];  swl: the other walls are of [material, colour];
//   fen  the fence of its yard (VERN_FEN);  yard: what stands in it, from the most needed: [kind, chance] (Vern.THING).
// Facade programs gain: lg (log walls: courses in two tones, their ends stand out at the corners), nl (carved window heads), bn (a painted band).
// Sources: Emilien et al., Procedural generation of villages on arbitrary terrains (2012); Mueller et al., Procedural modeling of
// buildings (2006); for the prototypes see the pull request and docs/ARCHITECTURE.md "A village is built by its country".
const VERN_GW = 147;
const VERN_EST = .15;   // the share of villages built as an estate, with houses of no one country
// a fence: the height of its top row, the pattern of its boxes (Vern.solid), material and colour
const VERN_FEN = {
  tyn: [8, 1, 2, '#8a6a48'], wattle: [5, 4, 2, '#8a6a44'], pole: [4, 2, 2, '#7a5c3e'], dry: [4, 0, 5, '#8f8b82'], thorn: [5, 5, 2, '#6a5236'],
  bamboo: [6, 3, 2, '#b8a860'], picket: [4, 3, 0, '#f4f1e8'], mud: [7, 0, 0, '#c89c6c'], white: [4, 0, 0, '#f4f1e8'], reed: [6, 4, 13, '#b8a058'],
};
// the rows, by the part of the world (each a call with the palettes they share)
const VERN_KIT = (() => {
  const P = (m, ...h) => h.map(c => [m, c]), dirt = { road: [12, '#7a6a58'], path: [12, '#7a6a58'], plaza: [12, '#84745f'], walk: [12, '#7a6a58'] };
  const sand = { road: [13, '#d2bd8c'], path: [13, '#d2bd8c'], plaza: [13, '#d8c498'], walk: [13, '#d2bd8c'] }, red = { road: [12, '#b07a52'], path: [12, '#b07a52'], plaza: [12, '#bc8860'], walk: [12, '#b07a52'] };
  const H = (w, o) => ['house', w, Object.assign({ n: [1, 1], fg: [6, 9], lw: [40, 52], ld: [56, 70], gard: 0, wing: 0, shop: 0, k: [1, 1.2] }, o)];
  const straw = P(13, '#c8a850', '#b8963f', '#a8893c'), moss = P(13, '#9a8446', '#8a7a44', '#a08c50');
  return { P, H, dirt, sand, red, straw, moss };
})();
const VERN_WEST = (({ P, H, dirt, straw, moss }) => [
  // ---- the North and the East of Europe ----
  // an Old Russian village: log houses with their gables to one long street, carved window heads, a horse on the ridge, a palisade, a watch tower under a tent roof
  { id: 'izba', e: '🪵', cu: { slavic: 3 }, tw: [8, 5, 1, 0, 1, 0, 1, 1], mid: ['crane', 'crane', 'oak'], hmax: 0,
    walls: P(2, '#a8784a', '#96683e', '#8a5a34', '#7e5232', '#b0865a'), tr: P(0, '#f4f1e8', '#8ab8d8', '#a8ccb0'), ac: P(0, '#3a7ac0', '#2f8a5a', '#c84a3a'), nw: 5,
    st: Object.assign({ roofs: P(2, '#6e6052', '#7a6a58', '#5e5246'), lm: 'watch', o: 2 }, dirt),
    fa: { iz: { wp: 8, ww: 3, ws: 5, wh: 4, cm: 3, fr: 3, sh: 1, mu: 1, nl: 1, lg: 1 } },
    ty: [[
      H(9, { fa: 'iz', roof: 'gf', k: [1.05, 1.3], ov: 2, bb: 1, hs: 1, hw: [22, 28], hd: [26, 34], porch: .6, porchF: 'post', chim: 1, fen: 'tyn', treeP: .5, yard: [['banya', .8], ['barn', .8], ['wood', .8], ['stack', .6], ['hive', .4], ['veg', .8], ['bird', .5]] }),
      H(1, { fa: 'iz', n: [2, 2], roof: 'gf', k: [1.1, 1.35], ov: 2, bb: 1, hs: 1, hw: [30, 36], hd: [28, 34], porch: 1, porchF: 'post', chim: 1, fen: 'tyn', yard: [['barn', 1], ['banya', .7], ['stack', .8], ['wood', .8], ['veg', .6]] }),
    ]] },
  // whitewashed clay under thatch, blue frames, wattle fences and sunflowers
  { id: 'hata', e: '🌻', cu: { slavic: 1.4, baroque: 2 }, bio: [1, 0, 0, 0, 1, 0, 0, 1, 1], tw: [4, 5, 3, 1, 1, 0, 1, 2], mid: ['crane', 'post', 'oak'], hmax: 0,
    walls: P(0, '#f8f6ee', '#f4f0e4', '#eef2f2'), tr: P(0, '#4a7ab8', '#3a8a9a', '#6a8a4a'), ac: P(0, '#2f5a9a', '#c84a3a', '#3a7a4a'), pl: [12, '#8a5a3c'],
    st: Object.assign({ roofs: straw, lm: 'club', o: 3 }, dirt), fa: { ha: { wp: 9, ww: 3, ws: 5, wh: 4, cm: 3, fr: 3, sh: 1, mu: 2, pl: 2, fb: .2 } },
    ty: [[H(1, { fa: 'ha', roof: 'hip', k: [1, 1.25], ov: 3, hw: [28, 36], hd: [20, 26], porch: .3, porchF: 'post', chim: 1, fen: 'wattle', treeP: .9, yard: [['sun', .9], ['barn', .8], ['stack', .7], ['veg', .9], ['hive', .5], ['well', .3], ['fruit', .8]] })]] },
  // iron-red boards with white corners round a maypole
  { id: 'falu', e: '🟥', cu: { svea: 3, fjord: 1 }, tw: [3, 3, 2, 3, 1, 0, 2, 1], mid: ['maypole', 'maypole', 'well'], hmax: 0,
    walls: P(19, '#8a2f2a', '#96352c', '#7e2a26', '#8a2f2a', '#d8b050'), tr: P(0, '#f4f1e8'), ac: P(0, '#f4f1e8', '#3a6a4a'), pl: [5, '#8f8b85'],
    st: Object.assign({ roofs: P(11, '#9a4a38', '#8a4434', '#4a4a50'), lm: 'white', o: 1 }, dirt), fa: { fl: { wp: 8, ww: 3, ws: 4, wh: 6, qn: 1, fr: 3, mu: 2, pl: 2, ln: 1 } },
    ty: [[
      H(3, { fa: 'fl', roof: 'ef', k: [.95, 1.15], ov: 1, bb: 1, hw: [28, 36], hd: [20, 26], porch: .8, porchF: 'post', chim: 1, fen: 'picket', treeP: .8, yard: [['barn', .8], ['flag', .5], ['fruit', .7], ['veg', .6], ['wood', .6]] }),
      H(1, { fa: 'fl', n: [2, 2], roof: 'ef', k: [.9, 1.1], ov: 1, bb: 1, hw: [30, 38], hd: [24, 28], porch: 1, porchF: 'post', chim: 1, fen: 'picket', yard: [['barn', 1], ['flag', .8], ['fruit', .7]] }),
    ]] },
  // the hall of a norse farm: long, low, its ridge bowed, dragons on the gables, turf or shingle; a moot hall, racks of drying fish
  { id: 'norse', e: '🐲', cu: { fjord: 3, iceland: 1 }, tw: [3, 5, 1, 1, 0, 0, 2, 1], mid: ['rune', 'rune', 'oak'], hmax: 0,
    walls: P(2, '#6a4a32', '#5e4230', '#76543a', '#523a2a'), tr: P(2, '#3e2c20', '#8a5a34'), ac: P(0, '#a8382c', '#d8a030', '#3a6a8a'), pl: [5, '#7a7670'],
    st: Object.assign({ roofs: P(4, '#5f8a48', '#6a9450').concat(P(2, '#5a4a3e')), lm: 'ting', o: 2 }, dirt), fa: { no: { wp: 10, ww: 2, ws: 6, wh: 3, cm: 4, tb: 2, fr: 1, pl: 2, qn: 0, mu: 0, ln: 1 } },
    ty: [[H(1, { fa: 'no', roof: 'ef', k: [1.25, 1.5], ov: 2, sd: 5, bb: 1, hs: 3, hw: [40, 48], hd: [20, 24], lw: [46, 54], ld: [46, 58], fen: 'pole', yard: [['fish', .8], ['barn', .7], ['wood', .8], ['stack', .5]] })]] },
  // turf: a row of small gables of painted board in thick green walls
  { id: 'torf', e: '🌱', cu: { iceland: 4 }, tw: [3, 4, 1, 1, 0, 0, 2, 1], mid: ['rune', 'well'], hmax: 0,
    walls: P(19, '#f4f1e8', '#3a3430', '#8a2f2a', '#d8c8a0'), tr: P(0, '#f4f1e8', '#c8402f'), ac: P(0, '#c8402f', '#2f6a4a'), nw: 3,
    st: Object.assign({ roofs: P(4, '#6a9a4c', '#5f8f46', '#78a458'), lm: 'turf', o: 0 }, dirt), fa: { no: { wp: 7, ww: 3, ws: 5, wh: 4, cm: 2, fr: 3, mu: 2, qn: 1, pl: 1, ln: 0, fb: 0 } },
    ty: [[['row', 3, { n: [1, 1], uw: [19, 21], fa: 'no', roof: 'gf', k: [1.1, 1.3], swl: [4, '#557a40'], ov: 0, g: 3, lw: [40, 62], ld: [34, 42] }], H(1, { fa: 'no', roof: 'gf', k: [1.1, 1.3], ov: 0, swl: [4, '#557a40'], hw: [20, 24], hd: [26, 32], fen: 'dry', yard: [['fish', .8], ['stack', .6], ['shed', .6]] })]] },
  // the mountains: logs on a white ground floor, deep eaves loaded with stones, balconies of flowers, granaries on staddle stones
  { id: 'chalet', e: '🫕', cu: { alpine: 4 }, tw: [3, 2, 4, 0, 1, 0, 2, 2], mid: ['trough', 'trough', 'post'], hmax: 0,
    walls: P(2, '#8a5a38', '#7a4e30', '#966644', '#6a4228'), gm: P(0, '#f4f1e8', '#ece4d0').concat(P(5, '#a8a298')), tr: P(2, '#4a3020', '#5a3a24'), ac: P(2, '#a8382c', '#2f5a3a'), nw: 3,
    st: { roofs: P(5, '#7a7670', '#6a6864').concat(P(11, '#6a4a3a')), lm: 'alp', o: 4, road: [5, '#8f8b82'], path: [12, '#84786a'], plaza: [5, '#9a968c'] },
    fa: { ch: { wp: 7, ww: 3, ws: 4, wh: 5, sh: 1, bk: 4, bc: 1, bd2: 3, fb: .9, lg: 1 } },
    ty: [[H(1, { fa: 'ch', n: [2, 2], roof: 'gf', k: [.45, .55], ov: 4, gm: 1, bb: 1, hw: [28, 36], hd: [26, 32], chim: 2, fen: 'pole', yard: [['gran', .8], ['wood', 1], ['veg', .5], ['stack', .5], ['shed', .4]] })]] },
  // ---- the West of Europe ----
  // hall houses of the plain: house and byre under one great thatch, brick in a timber frame, crossed horse heads
  { id: 'halle', e: '🐴', cu: { fachwerk: 3, hanse: 3, baroque: .7 }, tw: [3, 2, 5, 4, 1, 0, 2, 1], mid: ['oak', 'oak', 'well'], hmax: 0,
    walls: P(1, '#a4543c', '#96483a', '#b0603e').concat(P(0, '#efe8d8')), tr: P(2, '#3e2c22', '#4a3428'), ac: P(2, '#2f5a3a', '#34506b'), gm: [], pl: [5, '#8f8b85'],
    st: { roofs: straw.concat(P(13, '#94803c')), lm: 'alp', o: 2, road: [5, '#8b867e'], path: [12, '#84745f'], plaza: [5, '#968f84'] }, fa: { hl: { wp: 8, ww: 3, ws: 5, wh: 4, cm: 2, tb: 3, fr: 3, pl: 2, mu: 2 } },
    ty: [[H(1, { fa: 'hl', roof: 'gf', k: [1.15, 1.35], ov: 2, hs: 2, dw: 3, bb: 1, hw: [28, 34], hd: [36, 44], lw: [44, 56], ld: [66, 80], fen: 'pole', treeP: .9, yard: [['barn', .8], ['stack', .6], ['fruit', .9], ['hive', .4], ['veg', .7], ['wood', .5]] })]] },
  // the polder: square farms under one pyramid of thatch, rows of tulips, a windmill
  { id: 'polder', e: '🌷', cu: { dutch: 4 }, tw: [6, 5, 0, 1, 1, 0, 2, 0], mid: ['well', 'oak'], hmax: 0,
    walls: P(1, '#8a4a3a', '#7a3a2e', '#96503e'), tr: P(0, '#ffffff'), ac: P(2, '#1f4a2a', '#2a5a3a'), pl: [5, '#5a5650'],
    st: { roofs: P(13, '#a8904c', '#988444'), lm: 'molen', o: 1, road: [1, '#8a5a48'], path: [1, '#8a5a48'], plaza: [1, '#96665a'] }, fa: { st: { wp: 8, ww: 3, ws: 4, wh: 6, fr: 3, mu: 4, sh: 1, pl: 2 } },
    ty: [[H(1, { fa: 'st', roof: 'hip', k: [1.3, 1.5], ov: 1, hw: [30, 34], hd: [30, 34], fen: 'picket', treeP: .7, chim: 1, yard: [['tulip', 1], ['barn', .6], ['veg', .6], ['fruit', .5]] })]] },
  // close-set studs and cream clay under thatch in apple orchards
  { id: 'norman', e: '🍎', cu: { paris: 4 }, tw: [3, 3, 2, 3, 1, 0, 2, 1], mid: ['post', 'well', 'oak'], hmax: 0,
    walls: P(0, '#f2ead6', '#ece0c4', '#f0e4d0'), tr: P(2, '#5a4030', '#6a4c38', '#4e382a'), ac: P(0, '#8a9ac8', '#6a8a7a', '#a8483a'), gm: [], pl: [5, '#a8a090'],
    st: { roofs: straw, lm: 'alp', o: 2, k: 1.3, road: [12, '#84745f'], path: [12, '#84745f'], plaza: [5, '#a89e8c'], walk: [5, '#a89e8c'] }, fa: { nm: { wp: 8, ww: 3, ws: 5, wh: 4, tb: 2, pl: 2, sh: 1, mu: 2, fb: .4 } },
    ty: [[H(1, { fa: 'nm', roof: ['ef', 'ef', 'hip'], k: [1.25, 1.45], ov: 2, dorm: .6, chim: 1, hw: [30, 40], hd: [20, 26], gard: 1, treeP: 1, yard: [['fruit', 1], ['fruit', .9], ['shed', .7], ['veg', .7], ['well', .3]] })]] },
  // honey stone, thatch and roses behind dry walls
  { id: 'thatch', e: '🌹', cu: { cotswold: 4, farm: .6 }, tw: [3, 2, 3, 4, 1, 0, 1, 1], mid: ['post', 'oak', 'well'], hmax: 0,
    walls: P(5, '#d8b878', '#cfa968', '#e0c48c'), tr: P(5, '#ece0c0'), ac: P(2, '#4a6a5a', '#5a7a8a', '#8a4a3a'),
    st: { roofs: P(13, '#b09650', '#a08a48', '#bca25a'), lm: 'market', o: 2, road: [5, '#a89a80'], path: [5, '#b0a288'], plaza: [5, '#b8a98c'] }, fa: { cot: { wp: 9, ww: 3, ws: 5, wh: 4, mu: 4, fb: .5, ln: 1, fr: 2 } },
    ty: [[H(1, { fa: 'cot', roof: ['ef', 'ef', 'hip'], k: [1.15, 1.35], ov: 2, dorm: .8, chim: 2, hw: [28, 38], hd: [20, 26], fen: 'dry', treeP: .9, yard: [['rose', 1], ['veg', .8], ['shed', .6], ['fruit', .7], ['hive', .4]] })]] },
  // the isles: low thick walls of field stone with rounded thatch, stacks of peat
  { id: 'black', e: '🐏', cu: { croft: 4 }, tw: [4, 3, 0, 1, 0, 0, 2, 1], mid: ['rune', 'post'], hmax: 0,
    walls: P(5, '#7e7a74', '#8a867e', '#726e68'), tr: P(5, '#5e5a56'), ac: P(0, '#a8382c', '#2f5a7a', '#3a6a4a'), st: Object.assign({ roofs: moss, lm: 'turf', o: 1 }, dirt),
    fa: { cot: { wp: 12, ww: 2, ws: 6, wh: 3, cm: 5, fr: 0, mu: 0, ln: 0, fb: 0 } },
    ty: [[H(1, { fa: 'cot', roof: 'hip', k: [.85, 1], ov: 1, hw: [40, 48], hd: [18, 21], lw: [50, 60], ld: [44, 56], fen: 'dry', treeP: .2, beds: 0, yard: [['peat', 1], ['fold', .8], ['stack', .5], ['shed', .4]] })]] },
  // ---- the Mediterranean ----
  // white rooms, each under its own cone of grey stone
  { id: 'trullo', e: '🗿', cu: { tuscan: 1, adriatic: 2 }, tw: [1, 0, 6, 0, 1, 0, 3, 2], mid: ['well', 'oak'], hmax: 0,
    walls: P(0, '#f8f5ec', '#f4f0e6', '#fbf9f2'), tr: P(5, '#c8c0b0'), ac: P(2, '#3f6a4a', '#6a4a30'), gm: [], pl: [5, '#c8c0b0'],
    st: { roofs: P(5, '#8f8b84', '#827e78', '#9a968e'), lm: 'commune', o: 0, road: [5, '#cfc6b2'], path: [5, '#cfc6b2'], plaza: [5, '#d8d0be'], walk: [5, '#d8d0be'] }, fa: { it: { wp: 10, ww: 2, ws: 5, wh: 5, cm: 3, ar: 1, bk: 0, sh: 0, fb: .3, bd: 0, ck: 0, pl: 1, ln: 0 } },
    ty: [[H(1, { fa: 'it', roof: 'flat', par: 1, cone: [2, 4], hw: [28, 38], hd: [22, 28], fen: 'dry', treeP: .8, yard: [['olive', 1], ['oven', .6], ['trullo', .7], ['veg', .5]] })]] },
  // a hamlet of rough stone and old tiles, vines on a pergola, a clock tower
  { id: 'borgo', e: '🍇', cu: { tuscan: 2, provence: 3, lusitan: 2, adriatic: 1 }, tw: [2, 1, 6, 0, 2, 0, 1, 3], mid: ['trough', 'well', 'oak'], hmax: 0,
    walls: P(5, '#c8b490', '#b8a480', '#d4c4a4', '#bcac90'), tr: P(5, '#ddd2ba'), ac: P(2, '#5a7a8a', '#4a6a4a', '#7a5a40', '#8a9ac8'), gm: [],
    st: { roofs: P(11, '#b8704a', '#a8623e', '#c47e56'), lm: 'commune', o: 1, k: .42, road: [5, '#b8ae98'], path: [5, '#b8ae98'], plaza: [5, '#c8bea6'], walk: [5, '#c8bea6'] }, fa: { it: { wp: 9, ww: 3, ws: 4, wh: 5, sh: 1, fr: 2, bk: 0, bd: 0, ck: 0, fb: .4, pl: 0, ln: 1 }, arc: { pr: 1, ap: 9, ar: 1 } },
    ty: [[['row', 2, { n: [2, 3], uw: [20, 26], fa: 'it', roof: ['ef', 'gf'], k: [.38, .48], chim: 1, g: 1, lw: [40, 60] }], H(3, { fa: 'it', n: [2, 2], roof: ['ef', 'hip'], k: [.38, .48], hw: [28, 34], hd: [24, 28], fen: 'dry', chim: 1, treeP: .8, porch: .3, porchF: 'arc', yard: [['vine', 1], ['olive', .9], ['oven', .5], ['veg', .5]] })]] },
  // white cubes stepping over each other, blue doors, a dovecote and a round mill
  { id: 'aegean', e: '🐙', cu: { cycladic: 4 }, tw: [1, 1, 7, 0, 1, 0, 1, 2], mid: ['oak', 'well'], hmax: 0,
    st: { lm: 'cubes', road: [5, '#e4e0d4'], path: [5, '#e4e0d4'], plaza: [5, '#ece8dc'], walk: [5, '#e4e0d4'] },
    ty: [[['stack', 3, { n: [2, 3], fa: 'cy', wr: 1, dome: .15 }], H(2, { fa: 'cy', roof: 'flat', par: 2, wr: 1, hw: [24, 30], hd: [20, 26], fen: 'white', porch: .6, porchF: 'post', yard: [['vine', .8], ['jars', .7], ['oven', .5], ['olive', .6]] })]] },
  // white walls hung with pots, low tiled roofs, one long whitewashed street
  { id: 'blanco', e: '🪴', cu: { andalus: 4, lusitan: 1 }, tw: [3, 1, 5, 0, 2, 0, 1, 2], mid: ['fount', 'oak', 'trough'], hmax: 0,
    walls: P(0, '#fbf8f0', '#f8f4ea', '#fffdf6'), tr: P(0, '#e0b050', '#4a7ab8', '#f4ecd8'), ac: P(2, '#3f6a4a', '#2f5a8a', '#6a3a22'), gm: [], pl: [0, '#e0b050'],
    st: { roofs: P(11, '#c06a40', '#b06038', '#cc7a4a'), lm: 'commune', o: 1, k: .4, road: [5, '#ddd4bc'], path: [5, '#ddd4bc'], plaza: [5, '#e8dfc8'], walk: [5, '#e8dfc8'] }, fa: { it: { wp: 8, ww: 3, ws: 4, wh: 6, fr: 2, bk: 1, bp: .3, fb: .9, pl: 2, sh: 0, ln: 1, ck: 0, bd: 0 } },
    ty: [[['row', 3, { n: [1, 2], uw: [22, 28], fa: 'it', roof: 'ef', k: [.38, .46], lw: [44, 64], g: 1 }], H(2, { fa: 'it', roof: 'hip', k: [.38, .46], hw: [28, 34], hd: [22, 28], fen: 'white', porch: .4, porchF: 'arc', treeP: .9, yard: [['jars', .8], ['olive', .9], ['vine', .6], ['oven', .4]] })]] },
])(VERN_KIT);
const VERN_EAST = (({ P, H, sand }) => [
  // ---- Asia ----
  // great steep thatch (gassho-zukuri) against the snow, a gate on the square
  { id: 'gassho', e: '⛄', cu: { machiya: 4 }, tw: [3, 4, 3, 0, 1, 0, 3, 1], mid: ['gate', 'gate', 'oak'], hmax: 0,
    walls: P(2, '#5e4432', '#6a4c38', '#523a2c').concat(P(0, '#efe8d6')), tr: P(2, '#3a2a20', '#46342a'), ac: P(2, '#3a2a20'), gm: [], pl: [5, '#8f8b85'],
    st: { roofs: P(13, '#8e7c50', '#9c8856', '#80704a'), lm: 'drum', o: 2, road: [13, '#c4baa0'], path: [13, '#c4baa0'], plaza: [13, '#ccc2a8'] }, fa: { gs: { wp: 8, ww: 5, ws: 3, wh: 7, mu: 3, tb: 3, cm: 2, pl: 1 } },
    ty: [[H(1, { fa: 'gs', roof: 'gf', k: [1.6, 1.8], ov: 2, hw: [24, 28], hd: [32, 40], lw: [36, 46], ld: [50, 60], treeP: .8, beds: 0, fen: 0, yard: [['shed', .8], ['veg', 1], ['wood', .8], ['jars', .4], ['fruit', .5]] })]] },
  // clay walls under round straw, black jars on a terrace, walls of stone and earth
  { id: 'choga', e: '🫙', cu: { hanok: 4 }, tw: [2, 3, 6, 0, 0, 0, 2, 2], mid: ['oak', 'well'], hmax: 0,
    walls: P(12, '#c8a478', '#bc986c', '#d4b48a').concat(P(0, '#f0e8d4')), tr: P(2, '#5a4030', '#6a4c38'), ac: P(2, '#5a3a28'), gm: [], nw: 3,
    st: { roofs: P(13, '#c4aa5c', '#b49a50', '#ccb468'), lm: 'drum', o: 3, lift: 0, road: [13, '#cbb98e'], path: [13, '#cbb98e'], plaza: [13, '#d2c298'] }, fa: { te: { wp: 9, ww: 4, ws: 3, wh: 7, mu: 4, tb: 3, cm: 3, pl: 1 } },
    ty: [[H(1, { fa: 'te', roof: 'hip', k: [.65, .8], ov: 3, hw: [30, 38], hd: [20, 24], fen: 'dry', treeP: .8, beds: 0, yard: [['jars', 1], ['shed', .8], ['veg', .8], ['stack', .5], ['fruit', .6]] })]] },
  // earth walls and black tiles round the ring house of a whole clan
  { id: 'tulou', e: '⭕', cu: { huizhou: 3, chinese: 4 }, tw: [1, 5, 3, 0, 1, 0, 2, 1], mid: ['oak', 'well'], hmax: 0,
    walls: P(12, '#cfa878', '#c49c6c', '#d8b488'), tr: P(2, '#5a3a28', '#6a4630'), ac: P(0, '#a8302a', '#d8a030'), gm: P(5, '#a09a8e'), pl: [5, '#8f8b85'],
    st: { roofs: P(11, '#3d4046', '#33363c', '#484b50'), lm: 'tulou', o: 3, k: .6, lift: 1, road: [5, '#a8a49a'], path: [5, '#a8a49a'], plaza: [5, '#b4b0a6'] }, fa: { tl: { wp: 9, ww: 2, ws: 5, wh: 5, cm: 3, fr: 3, pl: 3 } },
    ty: [[H(1, { fa: 'tl', n: [1, 2], roof: ['ef', 'hip'], k: [.55, .7], ov: 3, hw: [28, 36], hd: [22, 28], fen: 'mud', treeP: .7, beds: 0, yard: [['jars', .7], ['shed', .8], ['veg', .9], ['fruit', .6]] })]] },
  // houses like boats: a saddle roof over a narrow house on posts, rice barns of the same shape
  { id: 'rumah', e: '🛶', cu: { stilts: 3, siam: 2 }, tw: [5, 3, 0, 2, 0, 0, 2, 0], mid: ['oak', 'well'], hmax: 0,
    walls: P(2, '#8a3a28', '#6a3226', '#7a4a30', '#5a3a28'), tr: P(2, '#3a2820', '#d8a848'), ac: P(0, '#d8a030', '#f4f1e8'), gm: [],
    st: Object.assign({ roofs: P(2, '#6a5644', '#5a4a3c').concat(P(13, '#8a7a4a')), lm: 'longhouse', o: 3 }, sand), fa: { ru: { wp: 7, ww: 3, ws: 5, wh: 5, bn: 1, tb: 3, cm: 2, mu: 3 } },
    ty: [[H(1, { fa: 'ru', roof: 'gf', k: [1.4, 1.7], ov: 4, sd: 13, bb: 1, st: 7, fg: [10, 12], hw: [20, 24], hd: [30, 38], ld: [60, 74], beds: 0, treeP: .9, yard: [['rice', .9], ['palm', .9], ['veg', .7], ['jars', .4]] })]] },
  // open houses of the islands under high round thatch, canoes, palms
  { id: 'fale', e: '🌺', cu: { pacific: 4, stilts: 1 }, tw: [3, 4, 1, 4, 0, 0, 3, 0], mid: ['oak', 'fire'], hmax: 0,
    walls: P(2, '#c8a870', '#b89860', '#d8b880'), tr: P(2, '#6e4a2e', '#7a5436'), ac: P(0, '#c84a3a', '#f2b830'), pl: [5, '#7a7670'],
    st: Object.assign({ roofs: P(13, '#a8984e', '#988a48', '#b4a45a'), lm: 'meet', o: 3 }, sand), fa: { fa: { wp: 8, ww: 5, ws: 3, wh: 7, mu: 3, pl: 2, cm: 3 } },
    ty: [[H(3, { fa: 'fa', sh: 2, cv: 1, roof: 'hip', k: [.95, 1.15], ov: 3, hw: [27, 33], hd: [27, 33], beds: 0, treeP: 1, yard: [['palm', 1], ['canoe', .7], ['veg', .5], ['oven', .5]] }), H(2, { fa: 'fa', roof: 'hip', k: [1.2, 1.4], ov: 3, hw: [32, 40], hd: [22, 26], beds: 0, treeP: 1, yard: [['palm', 1], ['canoe', .6], ['shed', .4]] })]] },
])(VERN_KIT);
const VERN_SOUTH = (({ P, H, dirt, sand, red }) => [
  // ---- the steppe, the deserts, Africa ----
  // a camp of felt tents with painted doors round a cairn
  { id: 'ger', e: '⛺', cu: { steppe: 1 }, tw: [1, 2, 0, 5, 0, 0, 2, 0], mid: ['ribbons'], hmax: 0,
    walls: P(10, '#f2eee2', '#ece6d6', '#f6f3ea'), tr: P(0, '#d8702a', '#c85a2a', '#3a7ab8'), ac: P(0, '#3a6ab0', '#d8a030'), nw: 3,
    st: Object.assign({ roofs: P(10, '#e8e2d2', '#f0ebdd'), lm: 'camp', o: 1 }, dirt), fa: { gr: { wp: 9, ww: 0, ws: 99, wh: 0, bn: 2 } },
    ty: [[H(1, { fa: 'gr', sh: 1, cv: 1, crown: 1, roof: 'hip', k: [.4, .46], ov: 1, hw: [27, 33], hd: [27, 33], beds: 0, treeP: 0, yard: [['ger', .5], ['cart', .8], ['hitch', .8], ['peat', .6], ['fold', .4]] })]] },
  // round huts with painted bands inside a ring of thorns, granaries on legs
  { id: 'rondo', e: '🛖', cu: { kraal: 4 }, tw: [1, 1, 2, 6, 0, 0, 4, 0], mid: ['oak', 'fire'], hmax: 0,
    walls: P(12, '#b87048', '#c4825a', '#a8603a').concat(P(0, '#e8d4b0')), tr: P(0, '#f4ecd8', '#4a3020'), ac: P(0, '#8a3a28', '#2f2a28', '#e8d8b8'), nw: 4,
    st: Object.assign({ roofs: P(13, '#b8a058', '#a89250', '#c4ac60'), lm: 'kraal', o: 3 }, red), fa: { rn: { wp: 11, ww: 2, ws: 6, wh: 3, bn: 1, fr: 1 } },
    ty: [[H(1, { fa: 'rn', sh: 1, roof: 'hip', k: [.75, .95], ov: 3, hw: [27, 31], hd: [27, 31], fen: 'thorn', beds: 0, treeP: .6, yard: [['hut', 1], ['hut', .8], ['grain', .9], ['fold', .5], ['jars', .5], ['fire', .6]] })]] },
  // a village of earth castles: towers at the corners, toothed tops, palms over the walls
  { id: 'ksar', e: '🌴', cu: { medina: 4, yemen: 3 }, tw: [1, 3, 6, 0, 1, 0, 1, 1], mid: ['well', 'oak'], hmax: 0,
    walls: P(12, '#c08a5c', '#b47e52', '#cc986a', '#b8845a'), tr: P(2, '#6a4a30').concat(P(0, '#e8d4b0')), ac: P(2, '#2f6a6a', '#6a4a30'), arcT: 0,
    st: Object.assign({ lm: 'granary' }, red), fa: { ad: { wp: 9, ww: 2, ws: 6, wh: 4, vg: 1, cm: 4, ar: 0, fr: 1 } },
    ty: [[H(3, { fa: 'ad', roof: 'flat', par: 2, wr: 1, keep: 1, n: [1, 2], hw: [32, 38], hd: [26, 30], fen: 'mud', beds: 0, treeP: 0, yard: [['palm', 1], ['oven', .8], ['jars', .7], ['shed', .5]] }), ['stack', 2, { n: [1, 3], fa: 'ad', wr: 1, g: 1 }]]] },
  // houses of earth heaped in steps, every roof the terrace of the one over it, turquoise doors, round ovens before them
  { id: 'pueblo', e: '🌶️', cu: { pueblo: 4 }, tw: [1, 2, 5, 3, 0, 0, 1, 0], mid: ['fire', 'well'], hmax: 0,
    walls: P(12, '#c88a5e', '#d09a6c', '#bc7e54', '#d8a67a'), tr: P(2, '#6a4a30', '#5a3e28'), ac: P(2, '#3aa8a8', '#2f8a9a'), arcT: 0,
    st: Object.assign({ lm: 'commune' }, sand), fa: { ad: { wp: 10, ww: 2, ws: 5, wh: 3, vg: 1, cm: 4, ar: 0, fr: 1 } },
    ty: [[['stack', 4, { n: [2, 4], fa: 'ad', wr: 1, g: 1 }], H(2, { fa: 'ad', roof: 'flat', par: 2, wr: 1, hw: [26, 34], hd: [22, 28], beds: 0, treeP: .2, porch: .5, porchF: 'post', fen: 'pole', yard: [['oven', 1], ['wood', .7], ['jars', .8], ['hitch', .4], ['veg', .5]] })]] },
  // beehives of mud brick
  { id: 'hive', e: '🐝', cu: { persian: 4 }, tw: [1, 1, 6, 0, 1, 0, 2, 1], mid: ['well'], hmax: 0,
    walls: P(12, '#d0b084', '#c4a478', '#dabc92'), tr: P(12, '#b08c60'), ac: P(0, '#2f7ab0', '#3aa0a0'), arcT: 0, gm: [],
    st: Object.assign({ roofs: P(12, '#c8a87c', '#bc9c70', '#d4b48a'), lm: 'khan' }, sand), fa: { bh: { wp: 11, ww: 2, ws: 6, wh: 3, cm: 4 } },
    ty: [[H(1, { fa: 'bh', sh: 1, cv: 2, wr: 1, roof: 'hip', k: [1.5, 1.9], ov: 0, hw: [27, 31], hd: [27, 31], fen: 'mud', beds: 0, treeP: .3, yard: [['bee', 1], ['bee', .8], ['oven', .8], ['jars', .6], ['palm', .5]] })]] },
  // round white houses with painted walls and mirrors on a swept terrace
  { id: 'bhunga', e: '🪞', cu: { rajput: 4 }, tw: [1, 0, 4, 3, 1, 0, 3, 0], mid: ['oak', 'well'], hmax: 0,
    pals: [P(0, '#f4ecdc', '#f8f2e6', '#ecdcc0'), P(12, '#d8a070', '#cc9264', '#e4b488')], tr: P(0, '#c8502f', '#2f7a8a'), ac: P(0, '#d8a030', '#c83a5a', '#2f6a6a'), arcT: 0,
    st: Object.assign({ roofs: P(13, '#b09858', '#bca464', '#a48c50'), lm: 'palace', o: 2 }, sand), fa: { bu: { wp: 11, ww: 2, ws: 6, wh: 3, bn: 3, fr: 3 } },
    ty: [[H(1, { fa: 'bu', sh: 1, roof: 'hip', k: [.85, 1.05], ov: 2, hw: [27, 31], hd: [27, 31], fen: 'reed', beds: 0, treeP: .6, yard: [['hut', 1], ['jars', .9], ['cart', .6], ['oven', .5], ['stack', .4]] })]] },
  // ---- the New World ----
  // a white farmhouse with a porch, a red barn under a gambrel roof, a silo and a wind pump
  { id: 'prairie', e: '🚜', cu: { farm: 4 }, tw: [2, 1, 0, 0, 5, 4, 4, 1], mid: ['well', 'oak'], hmax: 0,
    walls: P(19, '#f4f2ea', '#ece8dc', '#dfe6e4', '#f0e4b8'), tr: P(0, '#ffffff'), ac: P(0, '#2f4a3a', '#34506b', '#8a2f2a'), pl: [5, '#8f8b85'],
    st: Object.assign({ roofs: P(11, '#55585e', '#6a4a40', '#4a5a52'), lm: 'boards', o: 1 }, dirt), fa: { pr: { wp: 8, ww: 3, ws: 4, wh: 7, qn: 1, fr: 3, mu: 2, sh: 1, pl: 2 } },
    ty: [[H(1, { fa: 'pr', n: [1, 2], roof: ['gf', 'ef'], k: [.9, 1.1], ov: 1, bb: 1, hw: [28, 34], hd: [24, 28], lw: [48, 62], ld: [70, 84], porch: 1, porchF: 'post', chim: 1, fen: 'picket', treeP: .9, yard: [['gbarn', 1], ['silo', .7], ['pump', .6], ['veg', .6], ['fruit', .5]] })]] },
  // log cabins with field-stone chimneys behind split rails
  { id: 'cabin', e: '🪓', cu: { frontier: 4 }, tw: [3, 3, 0, 0, 2, 1, 5, 1], mid: ['well', 'fire'], hmax: 0,
    walls: P(2, '#7a5538', '#6a4830', '#866040'), tr: P(2, '#4a3424', '#9a7a54'), ac: P(2, '#3a5a3a', '#7a3a2a'),
    st: Object.assign({ roofs: P(2, '#5a4a3c', '#66564a', '#4e4238'), lm: 'boards', o: 2 }, dirt), fa: { cb: { wp: 9, ww: 3, ws: 5, wh: 4, cm: 4, mu: 2, fr: 2, lg: 1 } },
    ty: [[H(1, { fa: 'cb', roof: 'ef', k: [.8, 1], ov: 2, hw: [28, 34], hd: [20, 26], porch: 1, porchF: 'post', chim: 2, fen: 'pole', treeP: .7, beds: 0, yard: [['wood', 1], ['shed', .7], ['hitch', .7], ['cart', .6], ['veg', .5]] })]] },
  // painted boards under palm thatch, a hammock porch, bananas
  { id: 'bohio', e: '🍌', cu: { latin: 3, antilles: 3, colonial: 3 }, tw: [4, 2, 0, 3, 2, 0, 2, 1], mid: ['oak', 'oak', 'well'], hmax: 0,
    walls: P(19, '#f2b830', '#3ab0a0', '#e87a5a', '#7ac0e8', '#f0a8b8', '#a8d070', '#f4f1e8'), tr: P(0, '#ffffff'), ac: P(0, '#2f7a8a', '#c8402f', '#3a7a4a'), nw: 6,
    st: Object.assign({ roofs: P(13, '#a89450', '#988648', '#b8a45c'), lm: 'boards', o: 3 }, red), fa: { bo: { wp: 8, ww: 3, ws: 4, wh: 6, qn: 1, fr: 3, sh: 1, mu: 3, pl: 1 } },
    ty: [[H(1, { fa: 'bo', roof: ['hip', 'gf'], k: [1, 1.25], ov: 3, hw: [26, 34], hd: [22, 26], porch: 1, porchF: 'post', fen: 'picket', treeP: .9, yard: [['palm', 1], ['banana', .9], ['veg', .6], ['shed', .5], ['jars', .3]] })]] },
])(VERN_KIT);
const VERN = [...VERN_WEST, ...VERN_EAST, ...VERN_SOUTH];
const VERN_BY = {}; VERN.forEach(v => { VERN_BY[v.id] = v; });

const Vern = {
  force: null,   // a test may fix the vernacular of every village (an id)
  // does a village of culture cu in biome b build in the manner of v
  fit(v, cu, b) { return !!v.cu[cu] && (!v.bio || !!v.bio[b]); },
  // the vernacular of a village: u, a number of 0..1 drawn by its region (its neighbours build alike) or by itself → an id, '' none
  pick(cu, b, u) {
    if (this.force) return this.force;
    let tot = 0; for (const v of VERN) if (this.fit(v, cu, b)) tot += v.cu[cu];
    let r = u * tot; for (const v of VERN) if (this.fit(v, cu, b)) { r -= v.cu[cu]; if (r < 0) return v.id; }
    return '';
  },
  // of the settlement in cell (gx, gz): one village of four has a manner of its own, the others that of their culture region;
  // a share VERN_EST has none: a dacha partnership, a cottage village and the other estates (37_estate.js)
  of(T, gx, gz, cu, b, h) {
    if ((T.gw | 0) < VERN_GW || (h(94) < VERN_EST && !this.force)) return '';
    const g = Cult.RG, u = h(92) < .25 ? h(93) : hash2(Math.floor(gx / g) * 64 + (CULT_BY[cu] || { i: 0 }).i, Math.floor(gz / g), T.s + 821);
    return this.pick(cu, b, u);
  },
  // the culture row C as a village of this vernacular reads it: its own fields over the culture's, the houses of the towns gone
  over(C, id) {
    const V = VERN_BY[id]; if (!V) return C;
    const o = Object.assign({}, C, { to: null, pals: null, gm: null, pl: null, arcT: 0 });
    for (const k of ['walls', 'tr', 'ac', 'gm', 'pl', 'nw', 'pals', 'ty', 'hmax']) if (V[k] != null) o[k] = V[k];
    if (V.walls) o.pals = null;
    o.st = Object.assign({}, C.st, V.st); o.fa = Object.assign({}, C.fa, V.fa); return o;
  },

  // ---- plans that are not a rectangle ----
  // how deep the point (x, z) lies inside the outline of volume v (cells; 0 the outline, below 0 outside)
  deep(v, x, z) {
    const cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2, r = (Math.min(v.x1 - v.x0, v.z1 - v.z0) + 1) / 2, ax = Math.abs(x - cx), az = Math.abs(z - cz);
    if (v.sh === 2) return r - Math.max(ax, az, (ax + az) * Math.SQRT1_2);
    const d = Math.hypot(ax, az); return v.sh === 3 ? Math.min(r - d, d - r + v.th) : r - d;
  },
  // the wall of the plan the point belongs to: the side it looks to from the middle
  side(v, x, z) { const dx = x - (v.x0 + v.x1) / 2, dz = z - (v.z0 + v.z1) / 2; return Math.abs(dz) >= Math.abs(dx) ? (dz < 0 ? 0 : 2) : dx > 0 ? 1 : 3; },
  // the rectangle to live in inside such a plan (its corner cells lie within the wall), with a wall cell round it: what the inside is laid out in (49_dwell.js)
  room(v) {
    if (!v.sh) return v;
    const cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2, r = (Math.min(v.x1 - v.x0, v.z1 - v.z0) + 1) / 2, h = Math.floor((r - 1.7) * Math.SQRT1_2 + 1) + (cx % 1 ? .5 : 0);
    return Object.assign({}, v, { x0: cx - h, x1: cx + h, z0: cz - h, z1: cz + h, sh: 0, of: v });
  },
  // the height of the roof t of the way from its middle (0) to its eaves (1), of a rise of 1: a cone, a dome of felt, a beehive
  bulge(cv, t) { return t >= 1 ? 0 : cv === 1 ? Math.sqrt(1 - t * t) : cv === 2 ? 1 - Math.pow(t, 1.8) : 1 - t; },
  // the column of a volume with such a plan (Settle.vol): the wall is the cells less than one cell deep, the roof follows the outline
  draw(v, gy, X0, Z0, X1, Z1, put) {
    const F = v.F, o = v.o, yb = gy + v.y0, yr = yb + v.h, lx = v.x1 - v.x0 + 1, lz = v.z1 - v.z0 + 1, r = Math.min(lx, lz) / 2, half = v.sh === 3 ? v.th / 2 + o : r + o, H = half * v.k, drop = Math.min(Math.max(0, v.h - 10), Math.round(H * this.bulge(v.cv, r / half)));   // (its eaves over whoever comes to the door)
    const top = v.cap < 999 ? v.cap : 1e9, at = q => H * this.bulge(v.cv, 1 - q / half), fl = v.rt === 'flat';
    for (let z = Math.max(Z0, v.z0 - o); z <= Math.min(Z1, v.z1 + o); z++) for (let x = Math.max(X0, v.x0 - o); x <= Math.min(X1, v.x1 + o); x++) {
      const d = this.deep(v, x, z); if (d <= -o) continue;
      if (v.nw) { if (d > 0 && d < 1) for (let yy = 0; yy < v.h; yy++) put(x, yb + yy, z, v.wl); }
      else if (d > 0 && d < 1) {
        const sd = this.side(v, x, z), len = sd & 1 ? lz : lx, u = sd & 1 ? z - v.z0 : x - v.x0;
        for (let yy = 0; yy < v.h; yy++) { const id = F ? Arch.wall(v, F, sd, u, len, yy) : Settle.wallId(v, sd, u, len, yy); if (id) put(x, yb + yy, z, id); }
        put(x, yb - 1, z, v.y0 ? v.fl || v.wl : v.wl); if (fl) for (let p = 0; p < v.par; p++) put(x, yr + p, z, v.wl);
      } else if (d > 0) {
        if (v.fl) put(x, yb - 1, z, v.fl);
        if (v.slab) for (let yy = v.fh - 1; yy < v.h; yy += v.fh) put(x, yb + yy, z, v.sl); else if (fl) put(x, yr - 1, z, v.sl);
      }
      if (fl) continue;
      const q = d + o, a = Math.floor(at(q)), b = Math.max(a, Math.floor(at(Math.min(half, q + 1))) - 1), y0 = v.cv ? Math.min(a, Math.floor(at(Math.max(0, q - 1))) + 1) : a;
      if (a >= top) { put(x, yr - drop + top, z, v.rid); continue; }
      for (let y = v.cv ? y0 : a; y <= Math.min(top, v.cv ? a : b); y++) put(x, yr - drop + y, z, v.rid);
      // the wall goes on up to a roof that starts over it
      if (d > 0 && d < 1) for (let y = yr; y < yr - drop + (v.cv ? y0 : a); y++) put(x, y, z, v.wl);
    }
  },
  // the height of a gable or a gambrel roof q cells in from its eaves (half: the way to the ridge)
  rise(v, q, half) { return v.gb ? Math.min(q * v.k * 1.8, .33 * half * v.k * 1.8 + (q - .33 * half) * v.k * .55) : q * v.k; },
  // the rows a saddle roof stands higher t of the way (0..1) from its middle to its end
  sag(v, t) { return v.sd ? Math.round(v.sd * t * t) : 0; },

  // ---- fences ----
  // is the cell (x, y, z) of a box with pattern p filled (Settle.draw): 1 stakes of two heights, 2 rails on posts, 3 pales, 4 wattle on stakes, 5 heaped thorns
  solid(p, x, y, z, b) {
    const s = x + z;
    if (p === 1) return y < b[4] - 1 || (s & 1 ? y < b[4] : hash2(x, z, 61) < .8);
    if (p === 2) return s % 5 === 0 || (x === b[0] && z === b[2]) || (x === b[3] && z === b[5]) || (y < b[4] && (y & 1) === 1);
    if (p === 3) return !(s & 1) || y === b[4] - 1 || y === b[1] + 1;
    if (p === 4) return y < b[4] || s % 4 === 0;
    return y < b[1] + 2 + hash2(x * 7, z, 63) * (b[4] - b[1]);
  },
  // the fence of a yard: along the street with a gap for the gate at `mid`, down both sides to depth w1, across the back when shut.
  // tight: the house fills its plot up to this depth, so the way to the yard goes round it: no fence beside it on the far side, a wicket at the back there
  fence(q, kind, mid, w1, shut, tight = 0) {
    const F = VERN_FEN[kind], { f, bx, L } = q; if (!F) return; const id = L.bid(F[2], F[3]), h = F[0] - 1, e = f.len - 1;
    const run = (u0, w0, u1, w1) => { if (u1 < u0 || w1 < w0) return; const b = bx(f, u0, w0, 0, u1, w1, h, id); if (F[1]) b[8] = F[1]; };
    run(0, 0, mid - 4, 0); run(mid + 4, 0, e, 0); run(0, 1, 0, w1); run(e, 1 + tight, e, w1); if (shut) { run(1, w1, tight ? e - 6 : e - 1, w1); }
    for (const u of [mid - 4, mid + 4]) bx(f, u, 0, 0, u, 0, kind === 'tyn' ? 13 : h + 1, id);   // the posts of the gate
    if (kind === 'tyn') { const t = L.bid(2, '#6e5a46'); bx(f, mid - 4, 0, 14, mid + 4, 0, 14, t); bx(f, mid - 5, -1, 15, mid + 5, 1, 15, t); }   // under a little roof
  },

  // ---- what ends a ridge, what stands on a flat roof ----
  // T: the mass under the roof (its front looks to dir); hs: 1 a horse, 2 crossed heads, 3 a dragon
  ridge(q, T, hs, id) {
    const r = Detail.roof(T), ax = r.ax, y = r.Y - r.drop + r.top + this.sag(T, 1) + (T.sd ? 0 : 1), c0 = (ax ? r.ez0 : r.ex0) + (((ax ? r.lz : r.lx) + 2 * r.o) >> 1), at = (a, y0, y1, c = 0) => ax ? q.box(a, y0, c0 + c, a, y1, c0 + c, id) : q.box(c0 + c, y0, a, c0 + c, y1, a, id);
    for (const [e, s] of [[ax ? r.ex0 : r.ez0, -1], [ax ? r.ex1 : r.ez1, 1]]) {
      if (hs === 1) { at(e, y, y + 1); at(e + s, y + 1, y + 3); at(e + 2 * s, y + 2, y + 2); }
      else if (hs === 2) { for (const c of [-1, 1]) { at(e, y, y + 1, c); at(e, y + 2, y + 3, 2 * c); } }
      else { at(e, y, y + 1); at(e + s, y + 1, y + 3); at(e + 2 * s, y + 3, y + 5); at(e + 3 * s, y + 5, y + 5); }
    }
  },
  // cones of stone on the flat roof of a white house, each over its room (o.cone [from, to])
  cones(q, m, o) {
    const T = m.T, { vol, rnd, I } = q, lx = T.x1 - T.x0 + 1, lz = T.z1 - T.z0 + 1, al = lx >= lz, L = al ? lx : lz, S = al ? lz : lx, n = clamp(rnd.int(o.cone[0], o.cone[1]), 1, Math.max(1, Math.floor(L / 13))), y = T.y0 + T.h;
    for (let i = 0; i < n; i++) {
      const D = Math.min(S - 2, Math.floor(L / n)) - (i % 2 ? 2 : 0) | 1, a = Math.round(L * (i + .5) / n - D / 2), b = rnd.int(1, Math.max(1, S - D - 1)), x0 = al ? T.x0 + a : T.x0 + b, z0 = al ? T.z0 + b : T.z0 + a;
      m.vols.push(vol(x0, z0, x0 + D - 1, z0 + D - 1, y, 2, { sh: 1, wl: T.wl, rt: 'hip', rid: o.rid, k: 1.35, o: 0, gl: 0, slab: 0, fl: T.wl, fh: 2, sl: T.wl, acc: 0, band: 0 }));
      const h = Math.round(D / 2 * 1.35), cx = x0 + (D >> 1), cz = z0 + (D >> 1); q.box(cx, y + 1 + h, cz, cx, y + 3 + h, cz, I.white); q.box(cx - 1, y + 2 + h, cz - 1, cx + 1, y + 2 + h, cz + 1, I.white);
    }
  },
  // the crown of a felt tent: the wooden ring over the hearth and the pipe of its stove
  crown(q, T) {
    const { box, I } = q, r = (T.x1 - T.x0 + 1) / 2, y = T.y0 + T.h + Math.round((r + T.o) * T.k) - Math.round((r + T.o) * T.k * this.bulge(T.cv, r / (r + T.o))), cx = (T.x0 + T.x1) >> 1, cz = (T.z0 + T.z1) >> 1;
    box(cx - 2, y, cz - 2, cx + 2, y, cz + 2, I.dark2); box(cx - 1, y + 1, cz - 1, cx + 1, y + 1, cz + 1, T.w2); box(cx + 2, y + 1, cz, cx + 2, y + 5, cz, I.dark);
  },
  // earth towers at the four corners of a house, a row of teeth on top (a castle of the oases)
  keep(q, m) {
    const T = m.T, { vol } = q, y = T.y0 + T.h, D = 7;
    for (const [x, z] of [[T.x0, T.z0], [T.x1 - D + 1, T.z0], [T.x0, T.z1 - D + 1], [T.x1 - D + 1, T.z1 - D + 1]]) m.vols.push(vol(x, z, x + D - 1, z + D - 1, y, 8, { wl: T.wl, w2: T.w2, gl: 0, fh: 8, rt: 'flat', par: 2, mer: 1, sl: T.wl, rid: T.wl, fl: T.wl, slab: 0 }));
  },

  // ---- the yard ----
  // Everything takes its own piece of the plot behind the house or beside it: what is built stands along the back with six free cells before
  // its door, the small things fill what is left. q: f (the frame of the lot, 36_arch.js), bx, box, vol, build, mass, paint, tree, rnd, I, L,
  // snow, dir; hs: the box of the house in the frame [u0, w0, u1, w1]; mid: the way in
  yard(q, list, hs, mid) {
    const { f, rnd } = q, used = [[hs[0] - 4, hs[1] - 6, hs[2] + 4, hs[3] + 3], [mid - 3, 0, mid + 3, hs[1]]], W = f.dep - 2, U = f.len - 2, left = hs[0] > U - hs[2] + 1;
    used.push(left ? [0, 0, 4, W] : [U - 3, 0, U + 1, W]);   // the way past the house goes on to the back of the yard
    const free = (a, b, c, d) => a >= 2 && c <= U - 1 && b >= 3 && d <= W && !used.some(r => r[0] <= c && r[2] >= a && r[1] <= d && r[3] >= b);
    const take = (w, d, ap) => {   // from the back forwards, from either end of the row
      const lr = rnd() < .5; for (let b = W - d + 1; b - ap >= 3; b -= 2) for (let i = 2; i + w - 1 <= U - 1; i += 2) { const a = lr ? i : U + 1 - i - w; if (free(a - 1, b - ap, a + w, b + d - 1)) { used.push([a - 1, b - ap, a + w, b + d - 1]); return [a, b, a + w - 1, b + d - 1]; } }
      return null;
    };
    for (const [k, p] of list) {
      if (rnd() >= p) continue; const t = this.THING[k]; if (!t || q.snow && t.green) continue;
      const w = t.w[0] + rnd.int(0, t.w[1]), r = take(w, t.sq ? w : t.d[0] + rnd.int(0, t.d[1]), t.ap | 0) || (t.min && take(t.min[0], t.min[1], t.ap | 0));
      if (r) t.mk(q, r, (u0, w0, y0, u1, w1, y1, id, pt) => { const b = q.bx(f, r[0] + u0, r[1] + w0, y0, r[0] + u1, r[1] + w1, y1, id); if (pt) b[8] = pt; }, r[2] - r[0], r[3] - r[1]);
    }
    return (a, b) => used.some(r => a >= r[0] - 1 && a <= r[2] + 1 && b >= r[1] - 1 && b <= r[3] + 1);   // is the cell taken by a thing or a way
  },
  // a building of the yard with its door to the house: one room of the kind k (45_furnish.js), no household (as Estate.out)
  out(q, r, k, o) {
    const { f, I } = q, R = f.rc(r[0], r[1], r[2], r[3]), m = q.mass(R, q.dir, Object.assign({ n: 1, fa: q.fa || 'dch', roof: 'gf', k: 1, wl: q.wl, w2: q.w2, ac: q.ac, rid: q.rid, dw: 1 }, o)); if (o && o.gbk) m.T.gb = 1;
    const b = q.build(m.vols); b.out = k; q.paint(R[0], R[1], R[2], R[3], SM.BLD); if (o && o.after) o.after(m, I); return m;
  },
  // kind: { w, d: the cells it wants [least, more], ap: free cells before it, min: a smaller second try, sq: square, green: not in the snow, mk(q, r, B, U, W): B(u0, w0, y0, u1, w1, y1, id, pattern) in its own frame }
  THING: {
    banya: { w: [15, 2], d: [15, 2], ap: 6, min: [14, 14], mk(q, r) { Vern.out(q, r, 'banya', { k: 1, chim: 2, bb: q.bb }); } },
    barn: { w: [18, 6], d: [16, 4], ap: 6, min: [15, 13], mk(q, r) { Vern.out(q, r, 'shed', { gl: 0, dw: 3, roof: 'ef', k: 1.05, wl: q.old || q.wl }); } },
    shed: { w: [13, 3], d: [13, 2], ap: 6, min: [12, 12], mk(q, r) { Vern.out(q, r, 'shed', { gl: 0, wl: q.old || q.wl }); } },
    gbarn: { w: [26, 6], d: [28, 4], ap: 7, min: [20, 20], mk(q, r) { const I = q.I; Vern.out(q, r, 'shed', { gbk: 1, gl: 0, dw: 4, k: 1, wl: q.L.bid(19, '#a03028'), w2: I.white, rid: q.L.bid(7, '#8a8d92'), chim: 0, fa: 'barn' }); } },
    hut: { w: [21, 2], d: [21, 2], sq: 1, ap: 6, min: [19, 19], mk(q, r) { Vern.out(q, r, 'shed', { sh: 1, gl: 0, k: .85, roof: 'hip', ov: 2 }); } },
    ger: { w: [23, 2], d: [23, 2], sq: 1, ap: 6, min: [21, 21], mk(q, r) { const m = Vern.out(q, r, 'shed', { sh: 1, cv: 1, gl: 0, k: .43, roof: 'hip', ov: 1 }); Vern.crown(q, m.T); } },
    bee: { w: [19, 2], d: [19, 2], sq: 1, ap: 6, min: [17, 17], mk(q, r) { Vern.out(q, r, 'shed', { sh: 1, cv: 2, gl: 0, k: 1.7, roof: 'hip', ov: 0, rid: q.rid }); } },
    trullo: { w: [17, 2], d: [17, 2], sq: 1, ap: 6, mk(q, r) { Vern.out(q, r, 'shed', { sh: 1, gl: 0, k: 1.35, roof: 'hip', ov: 0 }); } },
    // a granary on four staddle stones: mice do not get past the round slabs
    gran: { w: [11, 2], d: [11, 2], ap: 3, mk(q, r, B, U, W) {
      const { I, L, wl } = q; for (const u of [1, U - 1]) for (const w of [1, W - 1]) { B(u, w, 0, u, w, 3, I.dark2); B(u - 1, w - 1, 4, u + 1, w + 1, 4, I.stone); } B(0, 0, 5, U, W, 12, wl);
      for (let y = 6; y < 13; y += 2) B(0, 0, y, U, W, y, L.bid(2, '#5a3c28')); B((U >> 1) - 1, 0, 6, (U >> 1) + 1, 0, 11, I.dark2);
      for (let i = 0; i * 2 < U + 3; i++) B(i - 1, -1, 13 + i, U + 1 - i, W + 1, 13 + i, q.rid);
    } },
    grain: { w: [7, 0], d: [7, 0], mk(q, r, B) { const { I, wl, rid } = q; for (const u of [1, 5]) for (const w of [1, 5]) B(u, w, 0, u, w, 2, I.dark2); B(1, 0, 3, 5, 6, 9, wl); B(0, 1, 3, 6, 5, 9, wl); B(-1, 0, 10, 7, 6, 10, rid); B(0, -1, 10, 6, 7, 10, rid); B(0, 0, 11, 6, 6, 11, rid); B(1, 1, 12, 5, 5, 12, rid); B(2, 2, 13, 4, 4, 13, rid); B(3, 3, 14, 3, 3, 14, I.dark2); } },
    // a rice barn: the shape of the house, small, on round posts
    rice: { w: [12, 0], d: [16, 0], mk(q, r, B, U, W) {
      const { I, wl, w2, rid } = q; for (const u of [2, U - 2]) for (const w of [3, W - 3]) B(u, w, 0, u, w, 8, I.dark2); B(1, 2, 9, U - 1, W - 2, 15, wl); B(1, 2, 11, U - 1, W - 2, 11, w2);
      for (let i = 0; i <= 5; i++) for (let w = 0; w <= W; w++) { const s = Math.round(5 * Math.pow(Math.abs(w - W / 2) / (W / 2), 2)); if (!(w && w < W && (w & 1) && s === Math.round(5 * Math.pow(Math.abs(w - 1 - W / 2) / (W / 2), 2)))) B(i, w, 15 + i + s, U - i, Math.min(W, w + 1), 16 + i + s, rid); }
    } },
    silo: { w: [15, 0], d: [15, 0], ap: 4, mk(q, r) { const R = q.f.rc(...r), m = q.L.bid(7, '#a8adb2'), h = q.rnd.int(34, 44); const b = q.build([q.vol(R[0], R[1], R[2], R[3], 0, h, { sh: 1, cv: 1, wl: m, w2: q.I.dark, gl: 0, fh: h, door: q.dir, dw: 1, rt: 'hip', k: .7, rid: q.L.bid(7, '#c4c8cc'), slab: 0 })]); b.lmk = 1; q.paint(R[0], R[1], R[2], R[3], SM.BLD); } },
    pump: { w: [9, 0], d: [9, 0], mk(q, r, B) {
      const k = q.I.dark, m = q.L.bid(7, '#c4c8cc');
      for (let y = 0; y < 24; y += 6) { const i = y / 6 | 0; for (const u of [i, 8 - i]) for (const w of [i, 8 - i]) B(u, w, y, u, w, y + 5, k); B(i, i, y + 5, 8 - i, i, y + 5, k); B(i, 8 - i, y + 5, 8 - i, 8 - i, y + 5, k); }
      B(4, 3, 24, 4, 5, 30, k); B(3, 2, 25, 5, 2, 31, m); B(1, 2, 27, 7, 2, 29, m); B(4, 2, 28, 4, 2, 28, k); B(4, 6, 28, 4, 9, 30, m);
    } },
    wood: { w: [10, 4], d: [3, 0], mk(q, r, B, U) { const a = q.L.bid(2, '#a07850'), b = q.L.bid(2, '#c8a070'); B(0, 0, 0, U, 2, 5, a); for (let u = 0; u <= U; u += 2) for (const y of [0, 2, 4]) B(u + (y >> 1 & 1), 0, y, Math.min(U, u + (y >> 1 & 1)), 0, y, b); B(-1, -1, 7, U + 1, 3, 7, q.I.dark2); for (const u of [0, U]) B(u, 2, 6, u, 2, 6, q.I.dark2); } },
    peat: { w: [8, 3], d: [5, 0], mk(q, r, B, U) { const a = q.L.bid(12, '#4a382a'), b = q.L.bid(12, '#5a4636'); B(0, 0, 0, U, 4, 1, a); B(0, 1, 2, U, 3, 3, b); B(1, 2, 4, U - 1, 2, 4, a); } },
    stack: { w: [8, 0], d: [8, 0], mk(q, r, B) { const h = q.I.hay; for (const [i, a, b] of [[1, 0, 4], [0, 1, 3], [2, 5, 7], [3, 8, 9]]) { B(i, i ? 0 + (i > 1 ? i : 0) : 1, a, 7 - i, i ? 7 - (i > 1 ? i : 0) : 6, b, h); if (i < 2) B(i ? 0 : 1, i ? 1 : 0, a, i ? 7 : 6, i ? 6 : 7, b, h); } B(3, 3, 10, 3, 3, 13, q.I.dark2); } },
    well: { w: [7, 0], d: [7, 0], ap: 2, mk(q, r, B) {
      const s = q.I.stone, k = q.I.dark2; B(1, 1, 0, 5, 1, 3, s); B(1, 5, 0, 5, 5, 3, s); B(1, 2, 0, 1, 4, 3, s); B(5, 2, 0, 5, 4, 3, s); B(2, 2, 0, 4, 4, 0, q.I.water);
      for (const u of [1, 5]) B(u, 3, 4, u, 3, 11, k); B(1, 3, 8, 5, 3, 8, k); for (let i = 0; i < 3; i++) { B(0, i, 9 + i, 6, i, 9 + i, q.rid); B(0, 6 - i, 9 + i, 6, 6 - i, 9 + i, q.rid); }
      B(0, 3, 12, 6, 3, 12, q.rid);
    } },
    veg: { w: [12, 4], d: [8, 6], green: 1, min: [9, 6], mk(q, r, B, U, W) { for (let w = 0; w <= W; w += 3) { B(0, w, 0, U, w + 1, 0, q.I.soil); for (let u = 1; u < U; u += 2) B(u, w, 1, u, w, 1 + (u >> 1 & 1), (w / 3 | 0) & 1 ? q.I.leaf : q.I.veg); } } },
    tulip: { w: [18, 8], d: [14, 6], green: 1, min: [14, 9], mk(q, r, B, U, W) { const C = ['#e43b44', '#feae34', '#f77bba', '#fee761', '#b55088', '#ffffff'].map(c => q.L.bid(14, c)), g = q.I.veg, s = q.rnd.int(0, 5); for (let w = 0; w <= W; w += 2) { B(0, w, 0, U, w, 0, g); B(0, w, 1, U, w, 1, C[(s + (w >> 2)) % 6], 3); } } },
    sun: { w: [10, 5], d: [3, 0], green: 1, mk(q, r, B, U) { const st = q.L.bid(14, '#4f8a3a'), y = q.L.bid(14, '#f2b81e'), k = q.I.dark2; for (let u = 0; u <= U; u += 3) { const w = u % 2, h = 6 + (u * 7 + r[0]) % 3; B(u, w, 0, u, w, h, st); B(u - 1, w - 1, h, u + 1, w - 1, h + 2, y); B(u, w - 2, h + 1, u, w - 1, h + 1, k); } } },
    rose: { w: [10, 5], d: [3, 0], green: 1, mk(q, r, B, U) { const g = q.L.bid(14, '#3f7a3a'), C = ['#e4486a', '#f6b8c8', '#fff4f0'].map(c => q.L.bid(14, c)); B(0, 0, 0, U, 2, 2, g); for (let u = 0; u <= U; u += 2) B(u, u >> 1 & 1, 3, u, (u >> 1 & 1) + 1, 3, C[(u >> 1) % 3]); } },
    hive: { w: [11, 0], d: [4, 0], ap: 2, mk(q, r, B) { const C = ['#e8c84a', '#7ab0d8', '#f4f1e8'].map(c => q.L.bid(2, c)); for (let i = 0; i < 3; i++) { B(i * 4, 0, 1, i * 4 + 2, 2, 4, C[i]); B(i * 4 + 1, 0, 2, i * 4 + 1, 0, 2, q.I.dark2); B(i * 4 - (i ? 1 : 0), -1, 5, i * 4 + 3, 3, 5, q.I.dark2); B(i * 4 + 1, 1, 0, i * 4 + 1, 1, 0, q.I.dark2); } } },
    bird: { w: [3, 0], d: [3, 0], mk(q, r, B) { const w = q.I.dark2; B(1, 1, 0, 1, 1, 21, w); B(0, 0, 22, 2, 2, 25, q.w2); B(1, 0, 23, 1, 0, 23, q.I.dark); B(-1, -1, 26, 3, 3, 26, w); } },
    flag: { w: [3, 0], d: [3, 0], mk(q, r, B) { const L = q.L, b = L.bid(10, '#2f5fa8'), y = L.bid(10, '#f2c81e'); B(1, 1, 0, 1, 1, 34, q.I.white); B(1, 1, 35, 1, 1, 35, q.I.gold); B(2, 1, 27, 10, 1, 33, b); B(2, 1, 30, 10, 1, 30, y); B(5, 1, 27, 5, 1, 33, y); } },
    fish: { w: [14, 4], d: [9, 0], mk(q, r, B, U) { const k = q.I.dark2, a = q.L.bid(10, '#c8bca0'), b = q.L.bid(10, '#a89a80'); for (const u of [0, U]) for (const w of [0, 8]) B(u, w, 0, u, w, 12, k); for (const w of [0, 4, 8]) { B(0, w, 12, U, w, 12, k); for (let u = 1; u < U; u += 2) B(u, w, 8, u, w, 11, (u >> 1) & 1 ? a : b); } for (const u of [0, U]) B(u, 0, 12, u, 8, 12, k); } },
    fold: { w: [18, 4], d: [16, 4], min: [13, 12], mk(q, r, B, U, W) { const F = VERN_FEN[q.fen] || VERN_FEN.pole, id = q.L.bid(F[2], F[3]); for (const [a, b, c, d] of [[0, W, U, W], [0, 1, 0, W - 1], [U, 1, U, W - 1], [0, 0, (U >> 1) - 3, 0], [(U >> 1) + 3, 0, U, 0]]) B(a, b, 0, c, d, 3, id, F[1]); B(2, W - 3, 0, 7, W - 2, 1, q.I.dark2); B(3, W - 3, 1, 6, W - 2, 1, q.I.hay); } },
    jars: { w: [10, 3], d: [6, 0], mk(q, r, B, U) { const C = ['#5a3a2a', '#6e4630', '#4a3024'].map(c => q.L.bid(11, c)); B(-1, 0, 0, U + 1, 5, 0, q.I.stone); for (let u = 0; u + 2 <= U; u += 4) for (const w of [0, 3]) { const h = 3 + (u + w & 1), c = C[(u + w) % 3]; B(u, w, 1, u + 2, w + 2, h, c); B(u + 1, w + 1, h + 1, u + 1, w + 1, h + 1, c); } } },
    oven: { w: [7, 0], d: [7, 0], ap: 4, mk(q, r, B) { const c = q.L.bid(12, '#d8b48a'); B(0, 0, 0, 6, 6, 1, q.I.stone); B(1, 0, 2, 5, 6, 4, c); B(0, 1, 2, 6, 5, 4, c); B(1, 1, 5, 5, 5, 5, c); B(2, 2, 6, 4, 4, 6, c); B(2, 0, 2, 4, 2, 3, q.I.dark); B(3, 1, 2, 3, 1, 2, q.I.lit); } },
    vine: { w: [16, 5], d: [10, 0], green: 1, mk(q, r, B, U, W) { const k = q.I.dark2, g = q.L.bid(14, '#5a8a3a'), p = q.L.bid(14, '#6a3a7a'); for (let u = 0; u <= U; u += Math.max(6, U >> 1)) for (const w of [0, W]) B(u, w, 0, u, w, 12, k); B(-1, 0, 13, U + 1, W, 13, g, 3); for (let u = 1; u < U; u += 3) B(u, 2 + (u * 5) % (W - 2), 11, u, 2 + (u * 5) % (W - 2), 12, p); } },
    cart: { w: [13, 0], d: [7, 0], mk(q, r, B) { const k = q.I.dark2, a = q.wd; B(3, 1, 3, 12, 5, 3, a); B(3, 1, 4, 12, 1, 5, a); B(3, 5, 4, 12, 5, 5, a); B(0, 2, 3, 2, 2, 3, k); B(0, 4, 3, 2, 4, 3, k); for (const w of [0, 6]) { B(5, w, 1, 9, w, 5, k); B(6, w, 0, 8, w, 6, k); B(6, w, 2, 8, w, 4, a); B(7, w, 3, 7, w, 3, k); } } },
    hitch: { w: [14, 0], d: [3, 0], mk(q, r, B, U) { const k = q.I.dark2; for (const u of [0, U >> 1, U]) B(u, 1, 0, u, 1, 6, k); B(0, 1, 5, U, 1, 5, k); B(2, 2, 0, 6, 2, 1, q.I.stone); } },
    canoe: { w: [16, 0], d: [4, 0], mk(q, r, B, U) { const a = q.wd, k = q.I.dark2; B(2, 0, 1, U - 2, 0, 2, a); B(2, 2, 1, U - 2, 2, 2, a); B(1, 1, 0, U - 1, 1, 0, a); B(0, 1, 1, 1, 1, 3, a); B(U - 1, 1, 1, U, 1, 3, a); for (const u of [5, U - 5]) B(u, -2, 2, u, 2, 2, k); B(3, -2, 1, U - 3, -2, 1, k); } },
    fire: { w: [7, 0], d: [7, 0], mk(q, r, B) { const s = q.I.stone; for (const [u, w] of [[1, 0], [3, 0], [5, 0], [0, 2], [6, 2], [0, 4], [6, 4], [1, 6], [3, 6], [5, 6]]) B(u, w, 0, u, w, 0, s); B(2, 3, 0, 4, 3, 0, q.I.dark2); B(3, 2, 0, 3, 4, 0, q.I.dark2); B(3, 3, 1, 3, 3, 1, q.I.lit); } },
    fruit: { w: [7, 0], d: [7, 0], green: 1, mk(q, r) { const p = q.f.pt(r[0] + 3, r[1] + 3); q.tree(p[0], p[1], q.rnd.int(11, 15)); } },
    olive: { w: [9, 0], d: [9, 0], mk(q, r) { const p = q.f.pt(r[0] + 4, r[1] + 4); q.tree(p[0], p[1], q.rnd.int(11, 15)); } },
    palm: { w: [9, 0], d: [9, 0], mk(q, r) { const p = q.f.pt(r[0] + 4, r[1] + 4), T = q.P.trees; q.tree(p[0], p[1], q.rnd.int(16, 24)); T[T.length - 1].palm = 1; } },
    banana: { w: [11, 0], d: [6, 0], green: 1, mk(q, r, B) { const s = q.L.bid(14, '#7a9a4a'), g = q.L.bid(14, '#4a9a3a'), y = q.L.bid(14, '#f0d040'); for (const u of [2, 8]) { B(u, 2, 0, u, 2, 7, s); B(u - 2, 2, 8, u + 2, 2, 8, g); B(u, 0, 8, u, 4, 8, g); B(u - 3, 2, 6, u - 3, 2, 7, g); B(u + 3, 2, 6, u + 3, 2, 7, g); B(u, 5, 6, u, 5, 7, g); B(u, 1, 5, u, 1, 6, y); } } },
  },
  // ---------- the landmark of a place ----------
  // What stands by the main square is the common house of the people who live there, or a work of theirs: a hall with a clock, a watch
  // tower, a drum tower, an inn of the caravans, a mill. THE WORLD HAS NO RELIGION (docs/ARCHITECTURE.md): no house of any faith, no sign of one.
  // LM[k]: size [across, deep], mk(q). q: vol, box, build, mass, rnd, I, L, st, K, dir and the frame of the lot: rc(u0, w0, u1, w1) with u counted from
  // its middle, w into it; V(u0, w0, u1, w1, y0, h, o) a volume there, B(u0, w0, y0, u1, w1, y1, id) a box, F(k) a facade program.
  // Every one is reached by a door in the middle of its front.
  lmBuild(k, X, r) {
    const { vol, box, build, I, rnd, P, st, K, roofId } = X, L = P.L, dir = r.dir, W = dir & 1 ? r.z1 - r.z0 + 1 : r.x1 - r.x0 + 1, mid = W >> 1, D = dir & 1 ? r.x1 - r.x0 + 1 : r.z1 - r.z0 + 1;
    const pt = (u, w) => { u += mid; return dir === 0 ? [r.x0 + u, r.z0 + w] : dir === 1 ? [r.x1 - w, r.z0 + u] : dir === 2 ? [r.x0 + u, r.z1 - w] : [r.x0 + w, r.z0 + u]; };
    const rc = (u0, w0, u1, w1) => { const a = pt(u0, w0), b = pt(u1, w1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; };
    const vols = [], dark = (id, d) => { const p = L.pal[id]; return L.bid(p[0], Cult.tint(p[1], 0, 0, d)); };
    const q = { P, L, I, rnd, st, K, roofId, dir, box, vols, dark, D, pt, along: dir & 1 ? 1 : 0, mid,   // along: gx of a ridge that runs into the lot
      V: (u0, w0, u1, w1, y0, h, o) => { const c = rc(u0, w0, u1, w1), v = vol(c[0], c[1], c[2], c[3], y0, h, Object.assign({ w2: I.w2, acc: 0, gl: 0, fh: h, slab: 0, fl: y0 ? o.wl : I.floor, par: 0 }, o)); vols.push(v); return v; },
      B: (u0, w0, y0, u1, w1, y1, id) => { const a = pt(u0, w0), b = pt(u1, w1); return box(a[0], y0, a[1], b[0], y1, b[1], id, y1 - y0 > 3); },
      skip: n => { while (n-- > 0) rnd(); },   // the dice of the place go on by n throws: what stands round a landmark does not hang on how many parts it is drawn of
      F: k => K.fa(k), top: Math.min(LSY - 32 - P.s.y, 300) };
    this.LM[k].mk(q); build(vols, true);
  },
  // the face of a clock on a wall that looks to the front (w: the wall), its middle at (u, y)
  clock(q, u, w, y) { const { B, I } = q; for (const [a, b] of [[1, 3], [2, 2], [3, 1]]) B(u - a, w - 1, y - b, u + a, w - 1, y + b, I.white); B(u, w - 2, y, u, w - 2, y + 2, I.dark); B(u, w - 2, y, u + 2, w - 2, y, I.dark); },
  // a weather vane on the top of a roof: a pole and a pennant
  vane(q, u, w, y, h, id) { q.B(u, w, y, u, w, y + h, id); q.B(u + 1, w, y + h - 2, u + 3, w, y + h, id); q.B(u - 1, w, y + h - 1, u - 1, w, y + h - 1, id); },
  LM: {
    // the moot house of a village of log houses, behind it the watch tower of a wooden fort: a log square, a gallery that stands out over it, a tent roof
    watch: { size: [38, 62], mk(q) {
      const { V, L, rnd } = q, wl = L.bid(2, rnd.pick(['#7a5a40', '#86644a', '#6e5240'])), lg = q.dark(wl, -.07), rid = L.bid(2, '#5e5248'), F = Object.assign({}, q.F('iz'), { wp: 11, ww: 2, ws: 12, wh: 6, sh: 0, cm: 5 }), g = { wl, w2: L.bid(2, '#a88a68'), F, gl: q.I.glass, lg, le: L.bid(2, '#c09a70'), rid };
      V(-16, 2, 16, 22, 0, 14, Object.assign({}, g, { F: Object.assign({}, F, { ws: 5, wh: 4, wp: 9 }), rt: 'gable', gx: q.along ? 0 : 1, k: 1.1, o: 2, door: q.dir, dw: 2, bb: g.w2 }));
      V(-10, 28, 10, 48, 0, 32, Object.assign({}, g, { F: Object.assign({}, F, { ws: 18, wh: 4 }) }));
      V(-13, 25, 13, 51, 32, 9, Object.assign({}, g, { sh: 2, F: Object.assign({}, F, { ws: 3, wh: 4, wp: 6, cm: 8 }) }));
      const H = 34; V(-13, 25, 13, 51, 41, 2, Object.assign({}, g, { gl: 0, F: null, acc: 0, sh: 2, rt: 'hip', k: H / 15.5, o: 2 })); q.skip(5);
      Vern.vane(q, 0, 38, 41 + H, 6, q.I.dark);
      for (const u of [-6, 6]) q.B(u, 0, 0, u, 1, 9, g.w2); q.B(-7, -1, 10, 7, 1, 10, rid); q.B(-3, -1, -1, 3, 1, -1, q.I.floor);
    } },
    // the reading house of a whitewashed village: a hall under a hipped roof, a porch before it, a store behind, a nest of storks on the ridge
    club: { size: [36, 58], mk(q) {
      const { V, B, L, I } = q, wl = I.white, rid = L.bid(7, '#4a8a6a'), tr = L.bid(7, q.rnd.pick(['#3a6ab8', '#3a8a5a', '#c8a030'])), g = { wl, w2: L.bid(0, '#4a7ab8'), acc: 5, gl: I.glass, wp: 9, ww: 3, ws: 5, wh: 6, rid };
      V(-6, 2, 6, 9, 0, 12, Object.assign({}, g, { rt: 'gable', gx: q.along, k: .9, o: 1, door: q.dir, dw: 2 })); V(-15, 10, 15, 40, 0, 17, Object.assign({}, g, { rt: 'hip', k: 1, o: 2 })); V(-8, 41, 8, 54, 0, 12, Object.assign({}, g, { rt: 'hip', k: 1, o: 1 })); q.skip(6);
      B(-15, 9, 0, -7, 9, 1, tr); B(7, 9, 0, 15, 9, 1, tr); B(0, 25, 29, 0, 25, 37, I.dark2); B(-2, 23, 38, 2, 27, 38, I.dark2); B(0, 25, 39, 0, 25, 40, L.bid(0, '#c8402f')); B(-1, 25, 41, 1, 25, 42, I.white); B(2, 25, 43, 3, 25, 43, L.bid(0, '#c8402f'));
    } },
    // the common hall of a village of a grid: white walls, a square clock house under a black hood
    white: { size: [30, 62], mk(q) { Vern.moot(q, { wl: q.I.white, rid: q.L.bid(2, '#4a4440'), h: 24, k: 1.1, cw: 11, ch: 26, ck: 1.2 }); } },
    // the hall of an alpine or a lowland village: stone or plaster below a broad roof, a small clock house on its ridge
    alp: { size: [30, 60], mk(q) { const w = q.rnd() < .5; Vern.moot(q, { wl: w ? q.I.white : q.I.stone, rid: q.L.bid(11, '#7a4a3a'), h: 24, k: .9, o: 3, cw: 9, ch: 23, ck: 1.6 }); } },
    // a market hall of the colour of the houses, wide and low, a flat clock house with battlements
    market: { size: [32, 62], mk(q) { const s = q.L.pal[q.I.walls[0]]; Vern.moot(q, { wl: q.L.bid(s[0], s[1]), rid: q.L.bid(5, '#8a8272'), h: 18, k: .9, cw: 11, ch: 21, ck: 0 }); } },
    // a town hall of painted boards with a clock over the door
    boards: { size: [28, 54], mk(q) { const c = q.L.bid(19, q.rnd.pick(['#f4f1e8', '#f4f1e8', '#e8dcc0', '#f0d078'])); Vern.moot(q, { wl: c, rid: q.L.bid(11, '#5a5250'), h: 22, k: .8, cw: 9, ch: 20, ck: .9 }); } },
    // the hall of a town: two storeys of windows under a hipped roof, a clock house over its front
    hall: { size: [40, 78], mk(q) { const rid = q.roofId() || q.I.dark; Vern.moot(q, { wl: q.I.stone, rid, w: 16, d: 72, h: 28, k: .8, cw: 13, ch: 34, ck: 1.4, top: q.I.dark }); } },
    // white chambers of an old Russian town: a high house, a porch, a stair tower under a tent roof
    chambers: { size: [44, 64], mk(q) {
      const { V, L, I, rnd } = q, wl = I.white, tr = rnd.pick([I.gold, L.bid(7, '#3a6ab8'), L.bid(7, '#3a8a5a')]), rid = rnd.pick(I.roofs.length ? I.roofs : [I.dark]), g = { wl, w2: I.w2, acc: 2, gl: I.glass, fh: 13, wp: 8, ww: 3, ws: 4, wh: 6 };
      V(-13, 9, 20, 58, 0, 26, Object.assign({}, g, { rt: 'hip', rid, k: 1.1, o: 1 })); V(-1, 1, 11, 8, 0, 13, Object.assign({}, g, { rt: 'gable', gx: q.along, rid, k: 1.2, o: 1, door: q.dir, dw: 2 }));
      const h = Math.min(q.top - 40, 44); V(-20, 3, -8, 15, 0, h, Object.assign({}, g, { rt: 'hip', rid: tr, k: 3, o: 1 })); Vern.clock(q, -14, 3, h - 6); Vern.vane(q, -14, 9, h + 21, 6, I.gold);
    } },
    // the public palace of the south: a block with a parapet, columns along its front, a clock tower over the door
    palace: { size: [48, 60], mk(q) {
      const { V, B, I, rnd } = q, h = Math.min(q.top - 30, 52), rid = rnd.pick(I.roofs); V(-19, 7, 19, 55, 0, 28, { wl: I.white, acc: 8, gl: I.glass, fh: 14, wp: 9, ww: 3, ws: 4, wh: 7, rt: 'flat', par: 2, rid: I.w2, door: q.dir, dw: 3 });
      V(-6, 12, 6, 24, 28, h - 28, { wl: I.white, acc: 8, gl: 0, rt: rid ? 'hip' : 'flat', par: 2, mer: 1, rid: rid || I.white, k: .9, o: rid ? 1 : 0 }); Vern.clock(q, 0, 12, h - 7);
      for (let u = -18; u <= 18; u += 9) B(u, 3, 0, u + (u < 0 ? 1 : 0), 3, 12, I.stone); B(-20, 2, 13, 20, 6, 14, I.stone);
    } },
    // the hall of a northern moot: boards black with tar, a steep roof whose ridge is bowed, dragons on its ends
    ting: { size: [44, 44], mk(q) {
      const { V, B, I } = q, wl = I.dark2, rid = q.P.s.b === 1 ? I.park : I.dark, g = { wl, w2: wl, acc: 4, gl: I.glass, wp: 7, ww: 2, ws: 5, wh: 4, rid };
      V(-19, 10, 18, 38, 0, 15, Object.assign({}, g, { rt: 'gable', gx: q.along ? 0 : 1, k: 1.4, o: 2, sd: 4 })); V(-6, 2, 5, 9, 0, 12, Object.assign({}, g, { rt: 'gable', gx: q.along, k: 1.4, o: 1, door: q.dir, dw: 2 })); q.skip(2);
      const y = 15 + Math.floor(16.5 * 1.4) + 2; for (const s of [-1, 1]) { const u = s < 0 ? -21 : 20; B(u, 24, y - 1, u, 24, y + 4, wl); B(u, 24, y + 5, u + s * 2, 24, y + 6, wl); }
    } },
    // a drum tower: a gate house of masonry, on it a pavilion of two tiers from which the hours were beaten
    drum: { size: [48, 48], mk(q) {
      const { V, B, I, rnd } = q, n = rnd.int(3, 5), h = 11 + (n - 3) * 3, g = { wl: I.red, acc: 9, gl: I.glass, wp: 6, ww: 4, ws: 3, wh: 6, rt: 'hip', k: .6, o: 4, lift: 1 };
      const a = rnd.pick(I.roofs), b = rnd.pick(I.roofs); rnd.pick(I.roofs); V(-19, 4, 19, 42, 0, h, { wl: I.stone, w2: I.stone, rt: 'flat', par: 2, mer: 1, rid: I.stone, door: q.dir, dw: 4 });
      V(-13, 10, 13, 36, h, 12, Object.assign({}, g, { rid: a, cap: 4 })); V(-10, 13, 10, 33, h + 12, 11, Object.assign({}, g, { rid: b })); q.skip((n - 3) * 2);
      B(-6, 23, h + 27, 6, 23, h + 29, I.dark); B(-4, 3, h - 4, 4, 3, h - 2, I.red);
    } },
    // the inn of the caravans: a block round its yard with battlements, towers that catch the wind at its corners
    khan: { size: [56, 56], mk(q) {
      const { V, B, I, rnd } = q, wl = rnd.pick(I.walls), tr = rnd() < .5 ? I.gold : I.teal;
      V(-20, 8, 19, 47, 0, 22, { wl, acc: 2, w2: I.white, gl: I.glass, fh: 11, wp: 8, ww: 2, ws: 4, wh: 5, rt: 'flat', par: 3, mer: 1, rid: wl, sl: wl, door: q.dir, dw: 3 }); B(-5, 7, 15, 4, 7, 16, tr);
      for (const [u, w] of rnd() < .5 ? [[-28, 0], [20, 48]] : [[-28, 48], [20, 0], [-28, 0], [20, 48]]) {
        V(u, w, u + 7, w + 7, 0, 34, { wl, rt: 'flat', par: 1, rid: wl, sl: wl }); for (const i of [1, 3, 5]) { B(u + i, w - 1, 24, u + i, w - 1, 31, I.dark); B(u + i, w + 8, 24, u + i, w + 8, 31, I.dark); B(u - 1, w + i, 24, u - 1, w + i, 31, I.dark); B(u + 8, w + i, 24, u + 8, w + i, 31, I.dark); }
      }
    } },
    // the house of the commune in the south: two storeys, beside it a slender clock tower with battlements
    commune: { size: [38, 56], mk(q) {
      const { V, B, L, I } = q, p = L.pal[I.walls[0]], wl = L.bid(p[0], p[1]), rid = L.bid(11, '#b4683f'), g = { wl, w2: I.stone, acc: 0, rid };
      V(-14, 3, 7, 46, 0, 24, Object.assign({}, g, { gl: I.glass, fh: 12, wp: 8, ww: 2, ws: 4, wh: 5, rt: 'hip', k: .5, o: 1, door: q.dir, dw: 2 }));
      const h = 54; V(9, 6, 19, 16, 0, h, Object.assign({}, g, { rt: 'flat', par: 3, mer: 1, rid: wl, sl: wl })); for (const y of [24, h - 14, h - 1]) B(8, 5, y, 20, 17, y, I.stone); Vern.clock(q, 14, 6, h - 7);
    } },
    // white cubes one on the other, a dovecote with a pattern of holes, beside them a round mill
    cubes: { size: [48, 40], mk(q) {
      const { V, B, L, I, dir } = q, w = I.white, b = L.bid(0, '#2f6fb0'), th = L.bid(13, '#b09a5a');
      V(-20, 8, 2, 30, 0, 14, { wl: w, w2: b, gl: I.glass, wp: 10, ww: 2, ws: 5, wh: 5, par: 2, door: dir, dw: 2, sl: w, rid: w }); V(-20, 17, -7, 30, 14, 13, { wl: w, w2: b, gl: I.glass, wp: 7, ww: 2, ws: 5, wh: 4, par: 2, sl: w, rid: w });
      for (let y = 21; y < 26; y += 2) for (let u = -17 + (y >> 1 & 1); u <= -10; u += 2) B(u, 16, y, u, 16, y, b);
      V(7, 16, 21, 30, 0, 30, { sh: 1, wl: w, rt: 'hip', k: 1.05, o: 1, rid: th }); for (let i = 1; i < 12; i++) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) B(14 + a * i, 13, 27 + c * i, 14 + a * i, 13, 27 + c * i, I.dark2); B(14, 13, 27, 14, 16, 27, I.dark2);
    } },
    // a smock mill of the polders: eight sides of thatch on a brick foot, a gallery, a cap, four sails of lattice and cloth
    molen: { size: [40, 34], mk(q) {
      const { V, B, L, I } = q, br = L.bid(5, '#9a5a44'), th = L.bid(13, '#8a7444'), k = I.dark2, c = L.bid(0, '#f1ead6'), g = { sh: 2, w2: I.white, gl: I.glass, wp: 9, ww: 2, ws: 5, wh: 5 };
      V(-10, 8, 10, 28, 0, 14, Object.assign({}, g, { wl: br, door: q.dir, dw: 2 })); for (let w = -13; w <= 13; w++) { const h = Math.min(13, 19 - Math.abs(w)); B(-h, 18 + w, 14, h, 18 + w, 14, k); }
      V(-9, 9, 9, 27, 15, 11, Object.assign({}, g, { wl: th })); V(-8, 10, 8, 26, 26, 10, Object.assign({}, g, { wl: th })); V(-7, 11, 7, 25, 36, 2, { sh: 1, wl: I.white, rt: 'hip', cv: 1, k: 1, o: 1, rid: th });
      B(0, 7, 38, 0, 12, 38, k); B(-1, 7, 37, 1, 7, 39, k);
      for (const [ax, ay] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {   // an arm from the hub, on its lee side the frame of the sail
        const at = (a, b, a1, b1, id) => { const X = [ax * a + ay * b, ax * a1 + ay * b1], Y = [ay * a - ax * b, ay * a1 - ax * b1]; B(Math.min(...X), 7, 38 + Math.min(...Y), Math.max(...X), 7, 38 + Math.max(...Y), id); };
        at(2, 0, 19, 0, k); at(5, 1, 19, 4, c); for (let a = 5; a <= 19; a += 7) at(a, 1, a, 4, k);
      }
    } },
    // the moot house of a poor land: turf or field stone, a chimney that smokes, a lantern by the door
    turf: { size: [24, 38], mk(q) {
      const { V, B, L, I } = q, turf = q.st.roofs[0][0] === 4, wl = turf ? L.bid(4, '#5a8244') : L.bid(5, '#86827a'), rid = turf ? L.bid(4, '#6a9a4c') : L.bid(5, '#5e5c5a'), fr = turf ? L.bid(19, '#3a3430') : wl;
      V(-9, 4, 9, 32, 0, 14, { wl, w2: I.white, gl: I.glass, wp: 9, ww: 2, ws: 5, wh: 5, rt: 'gable', gx: q.along, k: 1.05, o: 0, door: q.dir, dw: 2, rid, gw: 0 });
      if (turf) for (let y = 0; y < 14; y++) for (const [a, b] of y < 11 ? [[-8, -3], [3, 8]] : [[-8, 8]]) B(a, 3, y, b, 3, y, fr); B(4, 24, 14, 6, 26, 27, I.stone); B(5, 25, 27, 5, 25, 27, I.dark); B(4, 3, 7, 4, 3, 8, I.gold);
    } },
    // the ring house of a clan: three storeys of rooms round one court, one gate
    tulou: { size: [72, 72], mk(q) {
      const { V, B, L, I, dir } = q, wl = L.bid(12, '#cfa878'), rid = L.bid(11, '#3d4046');
      const F = Object.assign({}, q.F('tl'), { wp: 9, cm: 24, ws: 5, wh: 4, ww: 2, fr: 3, pl: 5 });
      V(-34, 1, 34, 69, 0, 39, { sh: 3, th: 16, wl, w2: L.bid(2, '#5a3a28'), pl: I.stone, F, fh: 13, gl: I.glass, rt: 'hip', k: .55, o: 3, rid, door: dir, dw: 3, slab: 1, sl: I.floor, wr: 1 });
      V(-7, 28, 7, 42, 0, 13, { wl: I.red, w2: L.bid(2, '#5a3a28'), acc: 9, fh: 13, gl: I.glass, rt: 'hip', k: .7, o: 3, rid, door: dir, dw: 2, wp: 6, ww: 3, ws: 3, wh: 7 }); B(-3, 1, 13, 3, 1, 15, I.red); B(-2, 1, 14, 2, 1, 14, I.gold);
      for (const u of [-6, 6]) { B(u, 0, 8, u, 0, 10, I.red); }
    } },
    // a castle of earth where the village keeps its grain: battlements, towers at its front, a keep behind, beams that stand out of the walls to climb by
    granary: { size: [50, 50], mk(q) {
      const { V, B, L, I } = q, wl = L.bid(12, '#c08a5c'), g = { wl, w2: wl, sl: wl, rid: wl, par: 3, mer: 1 };
      V(-18, 8, 18, 40, 0, 22, Object.assign({}, g, { fl: I.floor, w2: I.dark2, door: q.dir, dw: 2, gl: I.glass, acc: 7, fh: 11, wp: 9, ww: 2, ws: 5, wh: 3 }));
      for (const [u, w, d, h] of [[-24, 4, 11, 32], [13, 4, 11, 32], [-7, 34, 14, 42]]) { V(u, w, u + d, w + d, 0, h, g); for (let y = 14; y < h - 3; y += 6) for (let i = 2; i < d; i += 4) B(u + i, w - 2, y, u + i, w - 1, y, I.dark2); B(u + (d >> 1), w - 1, h - 6, u + (d >> 1), w - 1, h - 4, I.dark); }
    } },
    // the great house of an island village, open on all sides
    meet: { size: [48, 48], mk(q) {
      const { V, B, L, I } = q, k = I.dark2, rid = L.bid(13, '#a8984e'); for (let a = 0; a < 16; a++) { const u = Math.round(Math.cos((a + .5) / 16 * TAU) * 19), w = Math.round(23 + Math.sin((a + .5) / 16 * TAU) * 19); B(u, w, 0, u, w, 15, k); }
      V(-20, 3, 20, 43, 14, 2, { sh: 1, nw: 1, wl: k, rt: 'hip', cv: 1, k: 1, o: 3, rid }); for (const u of [-5, 5]) B(u, 23, 0, u, 23, 34, k); B(-3, 20, 0, 3, 26, 0, L.bid(13, '#d8b878'));
    } },
    // the pen of the herd in the middle of the village: a ring of thorns with one gate, a shade tree, a trough
    kraal: { size: [60, 60], mk(q) {
      const { B, L, I } = q, id = L.bid(2, '#6a5236'); for (let i = 0, n = 150; i < n; i++) { const a = i / n * TAU, u = Math.round(Math.cos(a) * 26), w = Math.round(29 + Math.sin(a) * 26); if (w < 12 && Math.abs(u) < 6) continue; const b = B(u, w, 0, u, w, 6, id); b[7] = 0; b[8] = 5; }
      B(-14, 38, 0, -5, 40, 1, I.dark2); B(-13, 39, 1, -6, 39, 1, I.water); for (const u of [6, 16]) for (const w of [34, 44]) B(u, w, 0, u, w, 12, I.dark2); B(4, 32, 13, 18, 46, 13, L.bid(13, '#b8a058'));
      q.V(-4, 27, 4, 35, 0, 1, { sh: 1, wl: I.stone, rt: 'flat', sl: I.stone }); q.K.tree(...q.pt(0, 31), 26);
    } },
    // the tent of the elder: twice the size of the others, a carpet of flags to its door
    camp: { size: [54, 60], mk(q) {
      const { V, B, L, I } = q, wl = L.bid(10, '#f6f3ea'), F = q.F('gr'), v = V(-21, 14, 21, 56, 0, 17, { sh: 1, cv: 1, wl, w2: L.bid(0, '#d8702a'), ac: L.bid(0, '#3a6ab0'), F, rt: 'hip', k: .4, o: 1, rid: L.bid(10, '#f0ebdd'), door: q.dir, dw: 2, dh: 12, fl: I.floor });
      Vern.crown(Object.assign({}, q, { box: q.box }), v); const C = ['#c8402f', '#f2c81e', '#3a7ab8', '#4a9a5a', '#f4f1e8'].map(c => L.bid(10, c)); for (let i = 0; i < 5; i++) for (const u of [-9 - i, 9 + i]) { B(u, 2 + i * 2, 0, u, 2 + i * 2, 17, I.dark2); B(u + (u < 0 ? -3 : 1), 2 + i * 2, 12, u + (u < 0 ? -1 : 3), 2 + i * 2, 16, C[i]); }
    } },
  },
  // a moot hall: one long house with rows of windows and its door to the street, a clock house on the ridge over its front, as a market
  // hall of the towns has it (o: wl, rid; w, d how far it reaches to a side and back; h its walls, k the pitch of its roof, o its eaves; the clock house: cw wide,
  // ch high from the eaves, ck the pitch of its cap (0: battlements), top of what)
  moot(q, o) {
    const { V, B, I } = q, W = o.w || 11, t = o.cw >> 1, w0 = 4, c = w0 + 3 + t, y0 = o.h, e = o.o || 1, h = Math.min(o.ch, q.top - 30 - y0), id = o.top || o.rid, g = { wl: o.wl, w2: I.stone, acc: 5, gl: I.glass, rid: o.rid };
    V(-W, w0, W, o.d || 50, 0, o.h, Object.assign({}, g, { fh: o.h >> 1, wp: 8, ww: 2, ws: 4, wh: (o.h >> 1) - 6, rt: 'hip', k: o.k, o: e, door: q.dir, dw: 2 }));
    V(-t, c - t, t, c + t, y0, h, Object.assign({}, g, { gl: 0, acc: 0, rt: o.ck ? 'hip' : 'flat', par: 3, mer: 1, sl: o.wl, rid: o.ck ? id : o.wl, k: o.ck || 1, o: o.ck ? 1 : 0 })); this.clock(q, 0, c - t, y0 + h - 6);
    if (o.ck) this.vane(q, 0, c, y0 + h + Math.floor((t + 1.5) * o.ck) - 1, 5, I.dark);
    for (const u of [-4, 4]) B(u, w0 - 3, 0, u, w0 - 3, 11, I.dark2); B(-5, w0 - 4, 12, 5, w0 - 1, 12, o.rid);
  },

  // ---------- what stands in the middle of a village ----------
  // MID[k](K, x, z) with the tools of 38_plaza.js → the radius it stands on
  MID: {
    // a sweep: a long pole on a forked post, a bucket on one arm, a stone on the other
    crane(K, x, z) {
      const w = K.wood; for (const [a, b, c, d] of [[-2, -2, 2, -2], [-2, 2, 2, 2], [-2, -1, -2, 1], [2, -1, 2, 1]]) K.box(x + a, 0, z + b, x + c, 3, z + d, w); K.box(x - 1, 0, z - 1, x + 1, 0, z + 1, K.water);
      K.box(x + 7, 0, z, x + 7, 15, z, w, 1); for (let i = -8; i <= 9; i++) { const y = 15 - Math.round(i * .85); K.box(x + 7 + i, y, z, x + 7 + i, y + (i & 1 ? 1 : 0), z, w); } K.box(x + 14, 5, z - 1, x + 16, 7, z + 1, K.stone); K.box(x, 5, z, x, 21, z, K.dark); K.box(x, 4, z, x, 5, z, w); K.P.perch.push([x + 7, 17, z]); return 9;
    },
    // the pole of midsummer with its two wreaths
    maypole(K, x, z) {
      const g = K.P.L.bid(14, '#4f9a3c'), f = K.fl; K.box(x, 0, z, x, 34, z, g, 1); K.box(x - 6, 26, z, x + 6, 26, z, g);
      for (const d of [-5, 5]) for (const [a, y] of [[-1, 25], [1, 25], [-2, 24], [2, 24], [-2, 23], [2, 23], [-1, 22], [1, 22], [0, 21]]) K.box(x + d + a, y, z, x + d + a, y, z, f[(a + y + 40) % f.length]);
      K.box(x - 1, 35, z, x + 1, 36, z, f[0]); K.ring(x, z, 3, 1.5, 0, 0, K.stone); K.P.perch.push([x, 37, z]); return 4;
    },
    // a standing stone cut with a band of runes
    rune(K, x, z) { const s = K.stone, r = K.P.L.bid(0, '#a8382c'); K.box(x - 2, 0, z, x + 2, 9, z + 1, s, 1); K.box(x - 1, 10, z, x + 1, 11, z + 1, s); for (let y = 2; y < 9; y++) K.box(x + (y & 1 ? -1 : 1), y, z - 1, x + (y & 1 ? -1 : 1), y, z - 1, r); K.box(x - 1, 9, z - 1, x + 1, 9, z - 1, r); K.box(x - 1, 2, z - 1, x + 1, 2, z - 1, r); K.box(x - 3, 0, z - 1, x + 3, 0, z + 2, s); return 4; },
    // a trough hollowed from one trunk or stone, water running into it all year
    trough(K, x, z) { const s = K.stone; K.box(x - 6, 0, z - 1, x + 6, 2, z + 2, s); K.box(x - 5, 2, z, x + 5, 2, z + 1, K.water); K.box(x - 1, 0, z + 3, x + 1, 8, z + 4, s, 1); K.box(x, 6, z + 1, x, 6, z + 2, K.dark); K.box(x, 3, z + 1, x, 5, z + 1, K.water); K.box(x - 1, 9, z + 3, x + 1, 9, z + 4, K.fl[1]); K.P.perch.push([x, 10, z + 3]); return 6; },
    // a cairn hung with ribbons
    ribbons(K, x, z) {
      const C = ['#3a7ab8', '#f4f1e8', '#f2c81e', '#4a9a5a', '#c8402f'].map(c => K.P.L.bid(10, c)); for (let i = 0; i < 5; i++) K.disc(x, z, 6 - i * 1.2, i * 2, i * 2 + 1, K.stone, i < 3);
      K.box(x, 10, z, x, 24, z, K.wood, 1);
      for (let i = 1; i < 8; i++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) K.box(x + a * i, 21 - Math.round(i * 1.9), z + b * i, x + a * i, 22 - Math.round(i * 1.9), z + b * i, C[(i + (a ? 0 : 2)) % 5]);
      K.P.perch.push([x, 25, z]); return 8;
    },
    // the fire everybody sits round
    fire(K, x, z) {
      K.ring(x, z, 3, 2, 0, 0, K.stone); K.box(x - 1, 0, z, x + 1, 0, z, K.wood); K.box(x, 0, z - 1, x, 0, z + 1, K.wood); K.box(x, 1, z, x, 2, z, K.glow);
      for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU, bx = Math.round(x + Math.cos(a) * 7), bz = Math.round(z + Math.sin(a) * 7); K.box(bx, 0, bz, bx + 1, 1, bz + 1, K.wood); K.P.seats.push({ x: bx + 1, z: bz + 1, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), sq: 1 }); }
      return 8;
    },
  },
};
