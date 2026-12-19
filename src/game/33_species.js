// ---------- species of trees: rule sets instead of stored shapes ----------
// A species is one row: f — the form it grows by, H — its range of heights in cells (a cell is 20 cm), g — the measures of the
// form as fractions of the height, the colours of bark and leaves, and a few traits. A tree is { x, y, z, H, sp, seed, b, th }
// (b — biome, th — how deep in a thicket it stands, 0..1); Sp.draw writes it into a column cell by cell, the same on every device.
// Forms:
//   'b' a branching tree, Flora.grow fills its crown volume: g = [bare trunk, crown centre, crown radius, crown half height,
//       lobes around the main crown, trunk radius, upward pull of the branches]
//   'c' a conifer, tiers of drooping boughs: g = [bare trunk, radius of the lowest tier, tier spacing, droop, trunk radius]
//   'g' a grove of culms (bamboo): g = [radius of the grove, culms per cell of height]
//   'r' a rosette on a stem (a tree fern, a banana, a cycad, a yucca): g = [trunk radius, length of a frond, fronds, how steeply
//       they leave the top, how much they bow (both per cell of length), half width of a frond in cells]; fr — a bunch under the
//       crown, sp — the colour of a flower spike that stands in its middle
// Traits: al — leaves in the autumn biome · st [chance, shortest, longest (of H), colour, wood] hanging strands (weeping twigs,
//   lianas, beard lichen, aerial roots) · fr [colour, share] fruit or blossom among the leaves · mk — colour of the bark marks ·
//   b2 — colour of the upper trunk · gap — share of leaf blocks left out (an airy crown) · dead — no leaves · vine — a climber
//   winds up the trunk · lean · rt — roots [how many, length, radius] in place of the usual ones
// the glowing moss of trunks (MAT.gmoss; its own shades: these blocks are a tree's, 79_fix.js)
const SP_GMOSS = ['#52e6a8', '#86f08a', '#62c0f0', '#b498f0'];
const SP = {
  // temperate
  oak: { f: 'b', H: [30, 112], g: [.24, .66, .4, .25, 4, .034, .03], bark: '#5a3d28', lf: ['#3f8a3a', '#4f9a3c', '#357a36'], al: ['#c98a2e', '#a8702a', '#d9a23a'] },
  maple: { f: 'b', H: [26, 92], g: [.32, .68, .33, .29, 2, .026, .08], bark: '#5e4630', lf: ['#4f9a3c', '#6bb04a', '#479040'], al: ['#d9772b', '#c8502c', '#e2a33a'] },
  linden: { f: 'b', H: [30, 100], g: [.28, .64, .27, .34, 1, .026, .12], bark: '#54402e', lf: ['#5aa844', '#6bb04a', '#4c9a3e'], al: ['#e2c23a', '#d9a833', '#c9c04a'] },
  birch: { f: 'b', H: [24, 92], g: [.36, .68, .19, .31, 0, .017, .25], bark: '#e6e2d6', mk: '#3a3530', lf: ['#8fc75a', '#a4d468', '#7ab650'], al: ['#ecc83a', '#f0d75a', '#d9a833'], st: [.3, .03, .1, '#8fc75a'] },
  aspen: { f: 'b', H: [30, 110], g: [.2, .6, .12, .4, 0, .018, .4], bark: '#b9b8a4', lf: ['#6fae4a', '#84bd58', '#5f9e40'], al: ['#e8b83a', '#f0cf4e', '#d99a2e'] },
  elm: { f: 'b', H: [36, 104], g: [.5, .8, .38, .17, 3, .028, .16], bark: '#5a4632', lf: ['#3f8a3a', '#4f9a3c', '#5aa844'], al: ['#d9b23a', '#c99a34', '#b8862e'] },
  willow: { f: 'b', H: [20, 70], g: [.3, .66, .4, .26, 3, .035, -.04], bark: '#5e4a2e', lf: ['#7fae4a', '#93bd58', '#6f9e40'], al: ['#c9c04a', '#d9c95a', '#a8b044'], st: [.95, .25, .6, '#8dbb52'] },
  apple: { f: 'b', H: [9, 24], g: [.3, .68, .44, .3, 0, .04, 0], bark: '#6b4a2e', lf: ['#4f9a3c', '#5aa844', '#3f8a3a'], fr: ['#e43b44', .05] },
  pine: { f: 'b', H: [34, 118], g: [.6, .86, .27, .1, 3, .022, .06], bark: '#5b3d27', b2: '#b56a3a', lf: ['#2f6b3a', '#3a7a44', '#2a5f3f'], gap: .12 },
  spruce: { f: 'c', H: [14, 128], g: [.1, .21, .085, .3, .02], bark: '#4e3524', lf: ['#2a5f3f', '#2f6b3a', '#24523a'] },
  fir: { f: 'c', H: [14, 112], g: [.06, .15, .07, .16, .018], bark: '#57483a', lf: ['#2f6b4a', '#377a52', '#285a40'] },
  larch: { f: 'c', H: [20, 100], g: [.18, .2, .1, .1, .018], bark: '#6a4a34', lf: ['#6fa844', '#84b852', '#5c983c'], al: ['#e2b23a', '#eac24e', '#d09a2e'], gap: .3 },
  snag: { f: 'b', H: [14, 70], g: [.3, .62, .26, .26, 1, .03, .05], bark: '#8c8274', lf: ['#8c8274'], dead: 1 },
  // tropics
  kapok: { f: 'b', H: [56, 140], g: [.6, .85, .32, .13, 3, .03, .05], bark: '#6a5a48', lf: ['#2f8a3a', '#48a040', '#2a7a34'], st: [.3, .15, .6, '#2e6e34'], vine: '#2e6e34', rt: [7, .3, .9] },
  jtree: { f: 'b', H: [22, 72], g: [.4, .72, .34, .26, 2, .026, .08], bark: '#5a3d28', lf: ['#2f8a3a', '#48a040', '#3a9440'], st: [.22, .1, .5, '#2e6e34'], fr: ['#ff7ad0', .012] },
  fig: { f: 'b', H: [30, 84], g: [.24, .62, .46, .2, 5, .04, 0], bark: '#6b5236', lf: ['#2f8a3a', '#3a9440', '#48a040'], st: [.13, .9, 1, '#6b5236', 1] },
  bamboo: { f: 'g', H: [20, 66], g: [.07, .34], bark: '#7fa83c', mk: '#5c8430', lf: ['#8fc75a', '#a4d468', '#7ab650'] },
  // sakura gardens
  sakura: { f: 'b', H: [14, 62], g: [.28, .66, .48, .2, 3, .03, -.06], bark: '#5a3a30', lf: ['#f4a6c8', '#f7b9d2', '#ee8fb8'], fr: ['#ffffff', .06] },
  jmaple: { f: 'b', H: [10, 32], g: [.3, .66, .5, .2, 2, .032, -.02], bark: '#4f3524', lf: ['#c8372d', '#e0563a', '#a82e2a'] },
  bpine: { f: 'b', H: [14, 46], g: [.4, .8, .44, .09, 4, .032, 0], bark: '#3f3028', lf: ['#2a5f3f', '#2f6b3a', '#24523a'], gap: .1, lean: .22 },
  ginkgo: { f: 'b', H: [24, 86], g: [.26, .62, .22, .34, 1, .022, .2], bark: '#6a5a48', lf: ['#e8c93a', '#f0d75a', '#d9b233'] },
  // savanna and swamp
  acacia: { f: 'b', H: [16, 48], g: [.55, .88, .5, .07, 2, .026, -.05], bark: '#5a3d28', lf: ['#7f9a3c', '#a8a04a', '#6f8a34'], gap: .1 },
  baobab: { f: 'b', H: [30, 72], g: [.6, .84, .34, .1, 4, .1, 0], bark: '#8a7460', lf: ['#7f9a3c', '#6f8a34', '#8fa844'], gap: .3 },
  cypress: { f: 'b', H: [26, 96], g: [.42, .7, .28, .26, 1, .04, -.04], bark: '#6a5644', lf: ['#4a7a3a', '#6a8f44', '#3f6e34'], st: [.5, .08, .3, '#9aa88a'], rt: [7, .16, 1.1] },
  // ---- the species of FLORA_GW: more of every land, each a row of the same forms ----
  // temperate woods, parks and waters
  beech: { f: 'b', H: [36, 120], g: [.3, .66, .34, .3, 3, .03, .06], bark: '#8f8d86', lf: ['#3f8f3c', '#55a444', '#37803a'], al: ['#c8762a', '#b5622a', '#d99a3a'] },
  chestnut: { f: 'b', H: [30, 100], g: [.26, .62, .36, .32, 2, .032, .04], bark: '#5c4a3a', lf: ['#357a36', '#44903c', '#2f6e34'], al: ['#d9a23a', '#b8782e', '#c98a2e'], fr: ['#f6efe0', .05] },
  ash: { f: 'b', H: [34, 116], g: [.36, .7, .28, .28, 2, .024, .14], bark: '#7a7468', lf: ['#5a9a44', '#6bac50', '#4c8a3e'], al: ['#d9c23a', '#c9aa34', '#e2cf4e'], gap: .1 },
  alder: { f: 'b', H: [24, 84], g: [.24, .6, .2, .36, 0, .02, .2], bark: '#4a3e34', lf: ['#3a7a3a', '#458a40', '#326c36'], al: ['#6a8a3a', '#8a8a3a', '#5a7a34'] },
  poplar: { f: 'b', H: [50, 130], g: [.12, .56, .09, .42, 0, .02, .5], bark: '#6a6456', lf: ['#4f9a3c', '#62aa48', '#448a38'], al: ['#e8c43a', '#f0d44e', '#d9aa2e'] },
  rowan: { f: 'b', H: [14, 44], g: [.34, .68, .32, .26, 1, .024, .1], bark: '#6a5e54', lf: ['#4f9a3c', '#5aa844', '#448a38'], al: ['#d9562b', '#c8372d', '#e28a3a'], fr: ['#e2452a', .09] },
  hawthorn: { f: 'b', H: [12, 36], g: [.3, .66, .42, .26, 2, .03, 0], bark: '#5a4a3c', lf: ['#3f8a3a', '#4f9a3c', '#357a36'], al: ['#c8502c', '#d9772b', '#a8702a'], fr: ['#f6f1e6', .1] },
  cherry: { f: 'b', H: [20, 70], g: [.3, .66, .36, .28, 2, .026, .06], bark: '#6b3a30', mk: '#3a2a26', lf: ['#4a943c', '#5aa844', '#3f8438'], al: ['#e0763a', '#c8502c', '#e8a03a'], fr: ['#c81e3a', .04] },
  pear: { f: 'b', H: [14, 44], g: [.3, .64, .26, .34, 0, .03, .14], bark: '#5e4a38', lf: ['#4a943c', '#58a444', '#3f8438'], al: ['#c8502c', '#a8342a', '#d9772b'], fr: ['#d9c84a', .04] },
  plum: { f: 'b', H: [10, 28], g: [.3, .68, .42, .28, 1, .036, 0], bark: '#4f3a30', lf: ['#4a8f3c', '#589e44', '#3f7f38'], fr: ['#6a3a8a', .05] },
  walnut: { f: 'b', H: [30, 96], g: [.28, .64, .42, .26, 4, .034, .02], bark: '#7a7468', lf: ['#5a9a3c', '#6aaa48', '#4c8a38'], al: ['#c9b03a', '#b8962e', '#d9c04a'] },
  hornbeam: { f: 'b', H: [28, 90], g: [.2, .6, .3, .36, 1, .026, .1], bark: '#6e6a62', lf: ['#3f8a3a', '#4a9a40', '#357a36'], al: ['#d9b23a', '#c9922e', '#e2c24a'] },
  cedar: { f: 'b', H: [40, 120], g: [.3, .72, .46, .12, 5, .034, -.02], bark: '#5a4a3c', lf: ['#2f6b52', '#3a7a5c', '#285a48'], gap: .12 },
  yew: { f: 'b', H: [16, 56], g: [.14, .56, .36, .38, 2, .04, 0], bark: '#6a4638', lf: ['#1f4f30', '#285a36', '#1a442a'], fr: ['#e43b44', .02] },
  juniper: { f: 'c', H: [10, 40], g: [.04, .1, .06, .1, .02], bark: '#6a5444', lf: ['#3a6a52', '#467a5c', '#305a46'] },
  hemlock: { f: 'c', H: [20, 110], g: [.12, .24, .07, .42, .02], bark: '#5a4234', lf: ['#2f6b4a', '#3a7a54', '#285a40'], gap: .15 },
  stonepine: { f: 'c', H: [20, 96], g: [.16, .18, .09, .12, .022], bark: '#5e4a3a', lf: ['#2a6644', '#34744e', '#24583c'] },
  sequoia: { f: 'c', H: [70, 150], g: [.3, .13, .07, .25, .028], bark: '#8a4a30', lf: ['#2a5f3f', '#33704a', '#245238'] },
  // tropics
  mahogany: { f: 'b', H: [50, 130], g: [.5, .8, .34, .16, 3, .03, .04], bark: '#6a4a3a', lf: ['#2a7a34', '#3a8f3e', '#246c30'], rt: [5, .2, .9] },
  teak: { f: 'b', H: [40, 110], g: [.4, .72, .3, .24, 2, .026, .1], bark: '#8a7a64', lf: ['#58b04a', '#6cc058', '#4a9e40'], fr: ['#f6f1e6', .03] },
  mango: { f: 'b', H: [24, 72], g: [.24, .62, .44, .3, 3, .036, 0], bark: '#5a4636', lf: ['#2a7a34', '#34883a', '#246c30'], fr: ['#ffb23a', .03] },
  flame: { f: 'b', H: [20, 56], g: [.4, .8, .56, .1, 3, .032, -.04], bark: '#7a6a58', lf: ['#3a9440', '#4aa648', '#328638'], fr: ['#ff4a2a', .4] },
  jacaranda: { f: 'b', H: [20, 60], g: [.34, .7, .42, .24, 2, .028, .02], bark: '#6a5a4a', lf: ['#4a9a48', '#5aaa52', '#3f8a40'], fr: ['#8a6ae0', .5] },
  rubber: { f: 'b', H: [36, 100], g: [.36, .7, .36, .24, 2, .03, .06], bark: '#9a8a78', mk: '#e8e2d2', lf: ['#2f8a3a', '#3f9c44', '#287a34'] },
  cecropia: { f: 'b', H: [24, 70], g: [.6, .86, .3, .08, 2, .016, .2], bark: '#a8a090', mk: '#6a6258', lf: ['#6bb04a', '#7fc058', '#5aa040'], gap: .35 },
  tfern: { f: 'r', H: [10, 30], g: [.035, .5, 9, .9, 1.5, 1], bark: '#4a3626', lf: ['#3f9a3e', '#55b04a', '#358a38'] },
  banana: { f: 'r', H: [9, 22], g: [.05, .6, 7, 1.2, 1.7, 1], bark: '#7a9a4a', lf: ['#58b04a', '#74c45a', '#4aa040'], fr: ['#f0d23a', 1] },
  // sakura gardens
  ume: { f: 'b', H: [10, 30], g: [.26, .64, .46, .22, 2, .034, -.04], bark: '#3f302a', lf: ['#f7eef2', '#fbf5f7', '#f0dfe8'], fr: ['#ff8ab8', .1] },
  magnolia: { f: 'b', H: [14, 50], g: [.2, .6, .38, .34, 1, .03, .06], bark: '#7a7268', lf: ['#3f8a3a', '#4a9a40', '#357a36'], fr: ['#f9d3e6', .24] },
  camphor: { f: 'b', H: [36, 110], g: [.22, .62, .48, .3, 5, .04, 0], bark: '#5a4a3a', lf: ['#4a9a4a', '#6bb85a', '#3f8a42'], fr: ['#c86a4a', .03] },
  sugi: { f: 'c', H: [40, 140], g: [.2, .14, .06, .2, .022], bark: '#7a4a34', lf: ['#2f6b3a', '#3a7a44', '#285a34'] },
  zelkova: { f: 'b', H: [30, 90], g: [.3, .7, .36, .3, 2, .026, .3], bark: '#7a6e60', lf: ['#4a9440', '#5aa64a', '#3f8438'], al: ['#d9772b', '#c8502c', '#e2a33a'] },
  paulownia: { f: 'b', H: [24, 70], g: [.32, .68, .38, .26, 2, .03, .04], bark: '#6a6054', lf: ['#5aa844', '#6ab850', '#4c983c'], fr: ['#b48ae0', .3] },
  cycad: { f: 'r', H: [6, 12], g: [.14, 1, 11, .7, 1, 0], bark: '#5a4a3a', lf: ['#2f7a3a', '#3a8a44', '#286a34'] },
  // savanna and swamp
  marula: { f: 'b', H: [20, 56], g: [.36, .7, .44, .22, 3, .036, 0], bark: '#8a7a68', lf: ['#6f9a3c', '#82aa48', '#5f8a34'], fr: ['#e8d44a', .02] },
  dragon: { f: 'b', H: [16, 40], g: [.5, .86, .46, .1, 5, .07, .1], bark: '#8a7a6a', lf: ['#4a7a4a', '#5a8a54', '#3f6c42'] },
  gum: { f: 'b', H: [40, 120], g: [.5, .78, .26, .22, 2, .022, .1], bark: '#d8d2c2', mk: '#a89a84', lf: ['#7a9a7a', '#8aaa86', '#6a8a6c'], gap: .25 },
  olive: { f: 'b', H: [12, 36], g: [.26, .64, .44, .26, 2, .05, 0], bark: '#6a6052', lf: ['#8a9a72', '#a0ae86', '#74865e'], fr: ['#3a3a4a', .02] },
  yucca: { f: 'r', H: [8, 22], g: [.05, .4, 14, 1, .5, 0], bark: '#7a6a54', lf: ['#6a9a5a', '#7eaa68', '#5a8a4e'], sp: '#f6f1e6' },
  tupelo: { f: 'b', H: [30, 90], g: [.4, .7, .26, .26, 1, .045, 0], bark: '#5e5246', lf: ['#4a8a3a', '#5a9a44', '#3f7a34'], st: [.4, .06, .25, '#9aa88a'], rt: [6, .14, 1.2] },
  mangrove: { f: 'b', H: [14, 40], g: [.34, .7, .5, .2, 3, .022, 0], bark: '#6a5a4a', lf: ['#3f8a3a', '#4f9a44', '#357a36'], rt: [9, .5, .6] },
  redmaple: { f: 'b', H: [26, 86], g: [.32, .68, .32, .3, 2, .026, .08], bark: '#5e4a3a', lf: ['#b8472d', '#c8602c', '#6a8f44'] },
};
// who grows where: t — the trees of the biome (a slow noise picks the one that rules a stand, the rest mix in), w — at the water,
// a — in the mountains, d — in a thicket
const SP_BIOME = {
  0: { t: ['oak', 'birch', 'pine', 'maple', 'spruce', 'linden', 'aspen', 'oak', 'elm'], w: 'willow', a: 'spruce', d: 'spruce' },
  1: { t: ['spruce', 'fir', 'pine', 'spruce', 'larch', 'birch'], a: 'fir', d: 'spruce' },
  3: { t: ['kapok', 'jtree', 'jtree', 'bamboo', 'jtree', 'fig'], d: 'kapok' },
  4: { t: ['maple', 'oak', 'birch', 'larch', 'maple', 'linden', 'spruce'], w: 'willow', a: 'larch', d: 'spruce' },
  5: { t: ['sakura', 'bamboo', 'sakura', 'jmaple', 'bpine', 'ginkgo'], w: 'willow' },
  6: { t: ['acacia', 'acacia', 'baobab', 'acacia', 'snag'] },
  7: { t: ['cypress', 'willow', 'cypress', 'snag', 'cypress'], d: 'cypress' },
};
// The flora of worlds since FLORA_GW: three times the species. t — the trees that can rule a stand (the roof of a wood), s — the
// small trees that mix in (more of them in open land and at the edge, never a stand of their own), w, a, d — lists now
const FLORA_GW = 127;
const SP_BIOME2 = {
  0: { t: ['oak', 'beech', 'birch', 'pine', 'maple', 'spruce', 'linden', 'aspen', 'ash', 'elm', 'hornbeam', 'chestnut', 'walnut'], s: ['rowan', 'hawthorn', 'cherry', 'pear', 'plum', 'apple', 'yew', 'juniper', 'poplar'],
    w: ['willow', 'alder', 'willow', 'poplar'], a: ['spruce', 'fir', 'stonepine', 'cedar'], d: ['spruce', 'hemlock', 'sequoia'] },
  1: { t: ['spruce', 'fir', 'pine', 'stonepine', 'larch', 'birch', 'hemlock'], s: ['rowan', 'juniper', 'aspen'], a: ['fir', 'stonepine'], d: ['spruce', 'hemlock'] },
  3: { t: ['kapok', 'jtree', 'mahogany', 'jtree', 'teak', 'fig', 'rubber', 'bamboo'], s: ['tfern', 'banana', 'mango', 'flame', 'jacaranda', 'cecropia', 'tfern'], w: ['fig', 'banana'], d: ['kapok', 'mahogany'] },
  4: { t: ['maple', 'oak', 'beech', 'birch', 'larch', 'maple', 'linden', 'ash', 'chestnut', 'spruce'], s: ['rowan', 'cherry', 'hawthorn', 'pear', 'yew', 'poplar'], w: ['willow', 'alder'], a: ['larch', 'fir'],
    d: ['spruce', 'hemlock', 'sequoia'] },
  5: { t: ['sakura', 'bamboo', 'sakura', 'zelkova', 'bpine', 'ginkgo', 'camphor', 'sugi'], s: ['jmaple', 'ume', 'magnolia', 'paulownia', 'cycad', 'jmaple'], w: ['willow'], a: ['sugi', 'bpine'] },
  6: { t: ['acacia', 'acacia', 'baobab', 'gum', 'acacia', 'marula', 'snag'], s: ['olive', 'dragon', 'yucca', 'flame'] },
  7: { t: ['cypress', 'tupelo', 'cypress', 'redmaple', 'willow', 'snag'], s: ['alder', 'tfern'], w: ['mangrove', 'cypress', 'mangrove'], d: ['cypress', 'tupelo'] },
};
// bushes per biome: [form (0 a dome, 1 a spray of arching stems, 2 a low mat), radius from, to, height / radius, two leaf colours,
// colour of flowers or berries (0 — none), their share]
const BUSH = {
  0: [[0, 2.5, 4.5, 1.1, '#3f8a3a', '#4f9a3c', 0, 0], [0, 2, 3.5, 1, '#4a9440', '#5aa844', '#e43b6a', .1], [2, 3, 5, .35, '#2f6b4a', '#377a52', '#3b4f9a', .05], [1, 3, 4.5, 1.5, '#5aa844', '#6bb04a', '#f6f1e6', .14]],
  1: [[2, 3, 5, .35, '#2f6b4a', '#377a52', '#3b4f9a', .05], [0, 2, 3, .9, '#6a8f44', '#7fa04a', 0, 0]],
  3: [[0, 3, 5, 1, '#2f8a3a', '#48a040', '#ff4a6a', .1], [1, 3, 5, 1.4, '#3a9440', '#58b04a', 0, 0], [0, 2.5, 4, 1, '#2f8a3a', '#3a9440', '#ffc24a', .08]],
  4: [[0, 2.5, 4.5, 1.1, '#d9772b', '#e2a33a', 0, 0], [0, 2, 3.5, 1, '#a8702a', '#c98a2e', '#c8372d', .12], [2, 3, 5, .35, '#2f6b4a', '#377a52', '#3b4f9a', .05]],
  5: [[0, 2.5, 4, .85, '#3f8a3a', '#4f9a3c', '#f77bba', .32], [0, 2, 3, 1, '#2f6b3a', '#3a7a44', 0, 0], [0, 2.5, 4, .85, '#3f8a3a', '#4f9a3c', '#ffffff', .3], [0, 2.5, 4, .85, '#3a7a44', '#4f9a3c', '#e43b44', .28]],
  6: [[1, 2.5, 4, 1.2, '#8a6a3a', '#a8a04a', 0, 0], [0, 2, 3, .8, '#7f9a3c', '#a8a04a', '#feae34', .06]],
  7: [[0, 2.5, 4, .9, '#4a7a3a', '#6a8f44', 0, 0], [2, 3, 5, .3, '#4f7a3c', '#3f6e34', 0, 0]],
};
// The bushes of worlds since FLORA_GW: the rows above and more forms: 3 a column (a juniper), 4 a vase (bare stems below, leaves and
// panicles above: a lilac, a hazel), 5 a rosette of blades (an agave; its share is the chance of a flower spike), 6 canes that arch
// out and root again (a bramble, a dog rose)
const BUSH2 = {
  0: BUSH[0].concat([[0, 3, 5, 1, '#2f7a3a', '#3a8a44', '#e86aa8', .3], [0, 2.5, 4, 1, '#3f8a3a', '#4f9a3c', '#6a9ae8', .4], [4, 3, 4.5, 1.6, '#4a9440', '#5aa844', '#b48ae0', .35], [4, 3, 5, 1.5, '#3f8a3a', '#4f9a3c', '#f6f1e6', .3],
    [4, 2.5, 4, 1.5, '#5aa844', '#6bb04a', 0, 0], [0, 2, 3.5, 1, '#6aa844', '#7ab850', '#f2d23a', .55], [6, 3, 5, .6, '#3a7a3a', '#2f6b34', '#3a2a4a', .12], [6, 3, 4.5, .7, '#4a9440', '#3f8a3a', '#f77bba', .14],
    [3, 1.3, 2.2, 4, '#3a6a52', '#467a5c', 0, 0], [0, 1.5, 2.5, 1.1, '#2a6a34', '#357a3a', 0, 0], [0, 2, 3.5, 1, '#a8342a', '#c8502c', '#e43b44', .08], [2, 3, 5, .3, '#4f7a4a', '#5a8a54', '#b86ac8', .4]]),
  1: BUSH[1].concat([[0, 2, 3, .8, '#7ab650', '#8fc75a', 0, 0], [2, 3, 5, .35, '#3a6a52', '#467a5c', '#4a5a8a', .04], [2, 2.5, 4, .3, '#2f6b3a', '#3a7a44', '#e43b44', .1], [3, 1.3, 2, 3.5, '#3a6a52', '#467a5c', 0, 0],
    [0, 2, 3, .8, '#3f7a4a', '#4a8a54', '#f6f1e6', .25], [1, 2.5, 4, 1.3, '#7a9a5a', '#8aaa68', 0, 0]]),
  3: BUSH[3].concat([[4, 3, 4.5, 1.5, '#2f8a3a', '#48a040', '#ff3a4a', .2], [5, 2.5, 4, .9, '#3a9440', '#58b04a', '#ff8a2a', 1], [6, 3, 5, .9, '#3a9440', '#2f8a3a', '#e0409a', .5], [0, 2, 3.5, 1, '#d9a23a', '#c8502c', 0, 0],
    [5, 2, 3.5, 1, '#3a9440', '#48a84a', '#ff4a6a', 1], [5, 3, 5, .8, '#3a9440', '#48a040', 0, 0], [1, 3, 5, 1.2, '#2f8a3a', '#3fa048', 0, 0], [0, 2, 3, 1, '#2a7a34', '#3a8a3e', '#ff6a2a', .3]]),
  4: BUSH[4].concat([[6, 3, 5, .6, '#a8502a', '#c8762a', '#3a2a4a', .12], [6, 3, 4.5, .7, '#c98a2e', '#a8702a', '#e43b2a', .16], [0, 2.5, 4, 1, '#c81e3a', '#e0463a', 0, 0], [4, 2.5, 4, 1.5, '#e2c23a', '#d9a833', 0, 0],
    [4, 3, 5, 1.5, '#b8862e', '#c99a34', '#3a2a4a', .2], [3, 1.3, 2.2, 4, '#3a6a52', '#467a5c', 0, 0], [2, 3, 5, .3, '#8a6a4a', '#7a7a4a', '#b86ac8', .3], [4, 3, 4.5, 1.5, '#8a3a4a', '#a84a5a', '#e8a0b8', .3]]),
  5: BUSH[5].concat([[0, 2.5, 4, 1.1, '#2a6a34', '#357a3a', '#e43b5a', .14], [0, 2.5, 4, 1.1, '#2a6a34', '#357a3a', '#ffffff', .14], [0, 2, 3.5, .8, '#3f8a3a', '#4f9a3c', '#e8409a', .55], [4, 2.5, 3.5, 1.6, '#4f9a3c', '#c8502c', '#e43b44', .2],
    [0, 1.5, 2.5, 1.1, '#2a6a34', '#357a3a', 0, 0], [6, 3, 4.5, .8, '#5aa844', '#6ab850', '#b89af0', .35], [0, 2.5, 4, 1, '#3f8a3a', '#4f9a3c', '#6a9ae8', .45], [5, 2.5, 4, .8, '#2f7a3a', '#3a8a44', 0, 0],
    [2, 3, 5, .4, '#7ab650', '#8fc75a', 0, 0], [1, 3, 4.5, 1.4, '#4f9a3c', '#5aa844', '#f2c23a', .2]]),
  6: BUSH[6].concat([[5, 2, 3.5, .9, '#6a9a6a', '#7aaa78', '#ff7a2a', 1], [0, 2, 3.5, .8, '#9aa88a', '#a8b498', 0, 0], [0, 2.5, 4, 1, '#6f8a34', '#7f9a3c', '#f08aa8', .1], [3, 1.3, 2.2, 3.5, '#5a8a4a', '#6a9a54', 0, 0],
    [5, 3, 5, .7, '#7a9a8a', '#8aaa98', 0, 0], [6, 3, 5, .9, '#7f9a3c', '#6f8a34', '#e0409a', .5], [4, 3, 4.5, 1.5, '#8a9a6a', '#9aaa78', '#f0a8c0', .3]]),
  7: BUSH[7].concat([[0, 2.5, 4, 1, '#4a7a3a', '#5a8a44', '#f6f1e6', .12], [5, 3, 5, .8, '#4a7a3a', '#5a8a44', 0, 0], [6, 3, 4.5, .7, '#4a7a3a', '#3f6e34', '#f77bba', .12], [1, 2.5, 4, 1.2, '#6a8f44', '#7a9f50', 0, 0],
    [2, 3, 5, .3, '#4f7a3c', '#3f6e34', '#c81e3a', .1], [4, 3, 4.5, 1.5, '#7fae4a', '#93bd58', 0, 0], [0, 2, 3.5, 1, '#4a7a3a', '#6a8f44', '#ffb0d0', .3]]),
};
// a strand (a liana, a weeping twig, beard lichen) hangs right under a leaf of its clump: it was put under the smooth outline of
// the clump, and where the ragged rim had no leaf there it hung in the air (tools/gen land: a liana of a kapok, seed 144965597)
const Sp = {
  // ---- the undergrowth: bushes, ferns, tussocks, stumps, fallen trunks, young trees (Terr.under gives p) ----
  uids(L, b, g2) {   // g2: the bushes of FLORA_GW (BUSH2)
    const M = L._ub || (L._ub = new Map()), mk = g2 ? b + 16 : b; let I = M.get(mk);
    if (!I) { const lv = c => L.bid(MAT.leaves, c), BT = g2 ? BUSH2 : BUSH;
      I = { bush: (BT[b] || BT[0]).map(r => [lv(r[4]), lv(r[5]), r[6] ? L.bid(MAT.petal, r[6]) : 0]), fern: [lv(b === 4 ? '#a8963a' : '#3f8f3a'), lv(b === 4 ? '#c9a83e' : '#57a03e')],
        tuss: [lv(b === 6 ? '#a8a04a' : b === 4 ? '#b8a84a' : '#6fae4a'), lv(b === 6 ? '#c9bb5a' : '#8fc75a'), L.bid(MAT.petal, '#e9dcc0')], moss: treeId(L, L.bid(MAT.grass, '#4a7a34')), snow: lv('#eef3f7'),
        bark: treeId(L, L.bid(MAT.wood, '#5a3d28')), dead: treeId(L, L.bid(MAT.wood, '#8c8274')), cap: L.bid(MAT.plain, '#d8a23a'), twig: treeId(L, L.bid(MAT.wood, '#7a5a34')) };
      M.set(mk, I); }
    return I;
  },
  under(L, p, X0, Z0, X1, Z1, put, gh) {
    const k = p.kind; if (k === 'sap') return this.draw(L, p, X0, Z0, X1, Z1, put);
    const I = this.uids(L, p.b, p.g2), sd = p.seed, v = p.v, BT = p.g2 ? BUSH2 : BUSH;
    if (k === 'log') {   // a fallen trunk: it lies along the slope, moss on its back, the plate of its roots stands at one end, a few stubs of branches
      if (!p.sk) {
        const ca = Math.cos(p.a), sa = Math.sin(p.a), n = p.len, r = p.rad, ax = p.x + .5 - ca * n, az = p.z + .5 - sa * n, bx = p.x + .5 + ca * n, bz = p.z + .5 + sa * n, ay = p.y0 + r * .7, by = p.y1 + r * .6, S = [ax, ay, az, bx, by, bz, r, r * .75];
        for (let i = 0; i < 5; i++) { const q = i / 5 * TAU + v * 6, c = Math.cos(q) * r * 2.3, u = Math.sin(q) * r * 2.3; S.push(ax, ay, az, ax - sa * c - ca * .8, ay + u, az + ca * c - sa * .8, r * .55, .5); }
        for (let i = 0; i < 3; i++) { const t = .35 + i * .22, q = hash2(i, 5, sd) * 2 - 1, m = 2 + r * 1.5; S.push(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t, ax + (bx - ax) * t - sa * q * m + ca, ay + (by - ay) * t + m * (1 - Math.abs(q) * .6), az + (bz - az) * t + ca * q * m + sa, .55, .45); }
        const e = n + r * 3 + 2; p.sk = { seg: new Float32Array(S), leaf: new Float32Array(0), box: [p.x - e, 0, p.z - e, p.x + e + 1, 999, p.z + e + 1] }; p.cy = (ay + by) / 2 + r * .15;
      }
      const wood = p.th > .5 || (sd & 4) ? I.dead : I.bark, ms = .3 + p.th * .5;
      return Flora.draw(p.sk, X0, Z0, X1, Z1, put, (x, y, z) => y >= p.cy && hash2(x, z + y * 3, sd) < ms ? I.moss : wood, null, 1, true);   // trees hang together (Flora.draw tie)
    }
    const B = k === 'bush' ? BT[p.b] || BT[0] : null, bi = B ? Math.floor(v * B.length) % B.length : 0, row = B ? B[bi] : null, ids = B ? I.bush[bi] : null, q2 = hash2(sd & 1023, 7, 3);
    const r = B ? row[1] + (row[2] - row[1]) * q2 : k === 'fern' ? 2.6 + q2 * 2 + p.th * 2 : k === 'tuss' ? 1.4 + q2 * 1.4 : 1.5 + q2 * 1.3, R = Math.ceil(r) + 1, snow = p.b === 1;
    for (let z = Math.max(Z0, p.z - R); z <= Math.min(Z1, p.z + R); z++) for (let x = Math.max(X0, p.x - R); x <= Math.min(X1, p.x + R); x++) {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > r) continue;
      const g = gh(x, z), n = hash2(x, z, sd); if (g > p.y + 3 || g < p.y - 4) continue;
      if (k === 'bush') {
        const f = row[0], qq = 1 - d * d / (r * r);
        if (f > 2) this.bush2(p, row, ids, I, r, x, z, dx, dz, d, g, n, put);
        else if (f === 1) {   // a spray: stems arch out of one root
          const an = (Math.atan2(dz, dx) + Math.PI) / TAU * 7, c = Math.abs(an - Math.floor(an) - .5) * d; if (c > .75 && d > 1) continue;
          const y = g + Math.round(r * row[3] * (1 - (1 - d / r) * (1 - d / r))); if (d < r * .45) put(x, y - 1, z, I.twig, true);
          put(x, y, z, ids[2] && n < row[7] * 2 ? ids[2] : ids[0], true); put(x, y + 1, z, ids[2] && n > 1 - row[7] ? ids[2] : ids[1], true);
        } else {
          if (f === 2 && qq < n * .4) continue;
          const hh = Math.max(1, Math.round(r * row[3] * Math.sqrt(qq) * (.8 + .4 * n)));
          for (let Y = g; Y < g + hh; Y++) { const h2 = hash2(x + Y * 7, z, sd); put(x, Y, z, ids[2] && Y >= g + hh - 2 && h2 < row[7] ? ids[2] : snow && Y === g + hh - 1 ? I.snow : h2 > .7 ? ids[1] : ids[0], true); }
        }
      } else if (k === 'fern') {   // fronds rise from the middle and bow down at the tips
        const an = (Math.atan2(dz, dx) + Math.PI) / TAU * 6 + (sd & 3) * .2, c = Math.abs(an - Math.floor(an) - .5) * d; if (c > .6 && d > 1) continue;
        put(x, g + Math.round(r * .55 * Math.sin(Math.min(1, d / r) * 2.6)), z, I.fern[n < .4 ? 1 : 0], true); if (d < 1) put(x, g, z, I.fern[0], true);
      } else if (k === 'tuss') {   // a tussock of tall grass, some blades carry a plume
        const hh = 2 + Math.floor(n * 3.4 * (1 - d / (r + 1))); for (let Y = g; Y < g + hh; Y++) put(x, Y, z, I.tuss[Y === g + hh - 1 ? 1 : 0], true); if (n > .8 && hh > 3) put(x, g + hh, z, I.tuss[2], true);
      } else {   // a stump: a mossy top, a bracket fungus on its side
        const hh = 2 + Math.floor(n * 2 + q2 * 2); for (let Y = Math.min(g, p.y - 2); Y < p.y + hh; Y++) put(x, Y, z, Y === p.y + hh - 1 && n < .6 ? I.moss : I.bark); if (d > r - 1 && n < .14) put(x + Math.sign(dx), p.y + 1, z + Math.sign(dz), I.cap, true);
      }
    }
  },
  // one column (x, z) of a bush of the forms 3..6 (BUSH2): d — its distance from the root, g — the ground under it, n — its hash
  bush2(p, row, ids, I, r, x, z, dx, dz, d, g, n, put) {
    const f = row[0], sd = p.seed, an = (Math.atan2(dz, dx) + Math.PI) / TAU, fl = (Y, top) => ids[2] && Y >= top - 2 && hash2(x + Y * 7, z, sd) < row[7] ? ids[2] : hash2(x + Y * 7, z, sd + 1) > .7 ? ids[1] : ids[0];
    if (f === 3) {   // a column: it tapers to a point
      const hh = Math.max(2, Math.round(r * row[3] * (1 - d * d / (r * r) * .7))); for (let Y = g; Y < g + hh; Y++) put(x, Y, z, p.b === 1 && Y === g + hh - 1 ? I.snow : fl(Y, 0), true);
    } else if (f === 4) {   // a vase: stems leave the root outwards, the leaves begin at half the height, the flowers stand on top
      const H0 = Math.max(4, Math.round(r * row[3])), sk = Math.abs(an * 5 - Math.floor(an * 5) - .5) * d < .5;
      for (let y = 0; y < H0; y++) {
        const k = y / H0, rad = r * (.25 + .75 * k) * (k > .8 ? 1 - (k - .8) * (k - .8) * 12 : 1); if (d > rad) continue;
        if (k >= .45) { if (hash2(x + y * 5, z - y, sd) < .84) put(x, g + y, z, fl(g + y, g + H0), true); } else if (d < 1 || (sk && d > rad - 1.2)) put(x, g + y, z, I.twig, true);
      }
    } else if (f === 5) {   // a rosette of stiff blades; some carry a flower spike in the middle
      const a8 = an * 8 + (sd & 3) * .25, c = Math.abs(a8 - Math.floor(a8) - .5) * d;
      if (d < 1) { const hs = ids[2] && hash2(sd & 1023, 9, 3) < row[7] ? Math.round(r * 1.6) : 1; for (let y = 0; y <= hs; y++) put(x, g + y, z, hs > 1 && y > hs * .55 ? ids[2] : hs > 1 && y > 1 ? I.twig : ids[0], true); }
      else if (c <= .6) { const y = g + Math.round(d * row[3]); put(x, y, z, ids[(Math.floor(a8) & 1)], true); if (y > g) put(x, y - 1, z, ids[0], true); }
    } else {   // canes: each arches out of the root and comes down to the ground again
      const a6 = an * 6 + (sd & 3) * .25, c = Math.abs(a6 - Math.floor(a6) - .5) * d; if (c > .7 && d > 1) return;
      const k = d / r, y = g + Math.round(r * row[3] * 4 * k * (1 - k)), lo = Math.max(g, y - Math.ceil(Math.abs(row[3] * 4 * (1 - 2 * k))));   // (a steep leg of the arch is a run of cells, not steps apart)
      put(x, y, z, ids[2] && n < row[7] ? ids[2] : ids[0], true); for (let Y = y - 1; Y >= lo; Y--) put(x, Y, z, ids[1], true);
      if (d < 1) put(x, g + 1, z, ids[1], true);
    }
  },
  // (a rosette lifted over a way, t.he: the fronds of a plant of the height he on a stem of the height H)
  // a rosette on a stem ('r'): a bare trunk, fronds that leave its top all round, rise and bow down; a broad frond (g[5] = 2) is
  // three cells wide, a feathered one (1) carries a leaflet on either side of every other cell
  rosette(t, S, I, X0, Z0, X1, Z1, put) {
    const H = t.H, g = S.g, sd = t.seed, len = Math.max(3, (t.he || H) * g[1]), R = len + 2; if (t.x + R < X0 || t.x - R > X1 || t.z + R < Z0 || t.z - R > Z1) return;
    const P = (x, y, z, id, soft) => { if (x >= X0 && x <= X1 && z >= Z0 && z <= Z1) put(x, y, z, id, soft); };
    const rt = Math.max(.5, H * g[0]), cx = t.x + .5, cz = t.z + .5, top = t.y + H, n = g[2], w = g[5], far = this.far, e = Math.floor(rt);
    for (let dz = -e; dz <= e; dz++) for (let dx = -e; dx <= e; dx++) if (dx * dx + dz * dz <= rt * rt) for (let y = -3; y <= H; y++) P(t.x + dx, t.y + y, t.z + dz, I.bark);
    P(t.x, top + 1, t.z, I.lf[0], true);
    for (let i = 0; i < n; i++) {
      const a = (i + hash2(i, 1, sd) * .6) / n * TAU, ca = Math.cos(a), sa = Math.sin(a), L = len * (.75 + .25 * hash2(i, 2, sd)), up = g[3] * (.8 + .4 * hash2(i, 3, sd)), id = far ? I.lf[0] : I.lf[i % 3];
      for (let s = 0; s <= L; s += .5) {
        const y = Math.round(top + up * s - g[4] * s * s / L), fx = cx + ca * s, fz = cz + sa * s; P(Math.floor(fx), y, Math.floor(fz), id, true);
        if (w && s > L * .12 && s < L * .92 && (w > 1 || (s | 0) & 1)) { P(Math.floor(fx - sa), y, Math.floor(fz + ca), id, true); P(Math.floor(fx + sa), y, Math.floor(fz - ca), id, true); }
      }
    }
    if (far) return;
    if (I.fr) { const q = (sd >>> 3) & 3, ox = [1, -1, 0, 0][q], oz = [0, 0, 1, -1][q]; for (let k = 0; k < 3; k++) P(t.x + ox * (e + 1), top - 1 - k, t.z + oz * (e + 1), I.fr, true); }   // a bunch hangs by the stem
    if (I.sp && (sd >>> 5) % 3) for (let k = 2, m = Math.max(4, Math.round(H * .3)); k <= m; k++) P(t.x, top + k, t.z, k > m * .4 ? I.sp : I.lf[1], true);   // a flower spike
  },
  // block ids of a species in a land (made on first use: the palette of an old world keeps its order)
  ids(L, t) {
    const S = SP[t.sp], au = t.b === 4 && S.al, key = t.sp + (au ? 'a' : t.b === 1 ? 's' : ''), M = L._sp || (L._sp = new Map()); let I = M.get(key);
    if (!I) {
      const tb = (m, c) => treeId(L, L.bid(m, c));   // (marked as a tree's: 79_fix.js; not t, which is the tree)
      I = { bark: tb(MAT.wood, S.bark), lf: (au ? S.al : S.lf).map(c => tb(S.dead ? MAT.wood : MAT.leaves, c)), b2: S.b2 ? tb(MAT.wood, S.b2) : 0, mk: S.mk ? tb(MAT.wood, S.mk) : 0,
        fr: S.fr ? tb(MAT.petal, S.fr[0]) : 0, sp: S.sp ? tb(MAT.petal, S.sp) : 0, st: S.st ? tb(S.st[4] ? MAT.wood : MAT.leaves, au && !S.st[4] ? S.al[0] : S.st[3]) : 0, vine: S.vine ? tb(MAT.leaves, S.vine) : 0,
        moss: tb(MAT.grass, '#4a7a34'), lich: tb(MAT.leaves, '#9aa88a'), snow: tb(MAT.leaves, '#eef3f7') };
      if (L.gfx) { I.gmo = SP_GMOSS.map(c => tb(MAT.gmoss, c)); I.bead = L.gfx().bead.map(id => treeId(L, id)); I.lia = tb(MAT.leaves, '#2e6e34'); }   // what glows on a tree at night: moss on the trunk, beads of light on its strands, the liana they hang on
      if (t.b === 1 && S.f === 'b' && !S.dead) I.lf[1] = I.snow;   // snow dusts the crowns in the snowy land
      M.set(key, I);
    }
    return I;
  },
  // Does the tree glow at night? 0 — no, else 1 + the colour of its beads (the moss takes it modulo its own colours). Every
  // tree of a night garden (Terr.glow) does, and some elsewhere: two in five in the jungle, one in three in the swamp, one in eight in a
  // thicket; the colour belongs to the place (128 cells), so a wood glows in one colour and the next one in another.
  glows(L, t) {
    const T = L.T; if (t.lot || !T.glow) return 0;
    const u = hash2(t.seed, 5, 792), p = t.b === 3 ? .4 : t.b === 7 ? .33 : (t.th || 0) > .3 ? .125 : 0;
    if (u >= p && T.glow(t.x, t.z) < .15) return 0;
    return 1 + ((hash2(t.x >> 7, t.z >> 7, T.s + 793) * 5) | 0);
  },
  // radius of the crown (for the woods seen from afar) and how far from the trunk the tree may reach (crown, roots)
  cr(t) { const S = SP[t.sp], H = t.st ? t.he || this.he(t.sp, t.H, t.seed) : t.H; return S.dead ? 0 : this.crown(t.sp, H); },
  // the radius of the crown a species makes by the height C: the one formula of every reader (Sp.cr, the meeting of a tree and a place)
  crown(sp, C) { const S = SP[sp], g = S.g; return S.f === 'b' ? C * g[2] * (g[4] ? 1.12 : 1) : S.f === 'c' ? C * g[1] * .7 : S.f === 'r' ? C * g[1] * .8 : 2 + C * .08; },
  // he: (a tree of a stand, Wood) the height its crown is made by, see Sp.he
  reach(sp, H, he) {
    const S = SP[sp], g = S.g, C = he || H;
    return S.f === 'b' ? Math.max(C * g[2] * 1.5 + 8, (he ? he * (S.rt ? S.rt[1] : .22) + H * g[5] * 2 : H * (S.rt ? S.rt[1] : .22)) + 4) : S.f === 'c' ? C * g[1] + 3 : S.f === 'r' ? Math.max(3, C * g[1]) + 3 : H * (g[0] + .22) + 5;
  },
  // A tree of a closed stand (t.st) carries the crown of an open-grown tree of height he on a bare trunk: he is
  // the height at which the species' crown is as wide as the roof of the wood leaves it (WOOD.cr, by the tree's seed)
  he(sp, H, seed) {
    const S = SP[sp], g = S.g, rc = WOOD.cr[0] + (WOOD.cr[1] - WOOD.cr[0]) * hash2(seed & 1023, 3, 11);
    return Math.min(H * .8, S.f === 'c' ? rc / g[1] : rc / (g[2] * (g[4] ? 1.12 : 1)));
  },
  // the ground under the crown of a tree at (x, z): the highest of the four samples round it on a lattice of 6 cells (kept with the skeleton)
  gnd(T, sk, x, z) {
    let G = sk._gy;
    if (!G) { const b = sk.box, x0 = Math.floor(b[0]) - 1, z0 = Math.floor(b[2]) - 1, nx = Math.ceil((b[3] - x0) / 6) + 2, nz = Math.ceil((b[5] - z0) / 6) + 2, a = new Int16Array(nx * nz);
      Wood.ask(T, () => { for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) a[k * nx + i] = Math.floor(T.at(x0 + i * 6, z0 + k * 6)); }); G = sk._gy = { x0, z0, nx, nz, a }; }
    const i = clamp(Math.floor((x - G.x0) / 6), 0, G.nx - 2), k = clamp(Math.floor((z - G.z0) / 6), 0, G.nz - 2), q = k * G.nx + i;
    return Math.max(G.a[q], G.a[q + 1], G.a[q + G.nx], G.a[q + G.nx + 1]);
  },
  // the skeleton of a branching tree (memoised)
  skel(T, t) {
    return Flora.get('s' + Flora.wid(T) + ':' + t.seed + t.sp + ':' + t.H + ':' + t.x + ',' + t.y + ',' + t.z + (t.lot ? 'l' : '') + (t.he ? 'h' + t.he : '') + (t.st ? 'w' : ''), () => {
      if (t.st) return this.skelW(T, t);
      const S = SP[t.sp], g = S.g, H = t.H, x = t.x + .5, z = t.z + .5, y = t.y, R = RNG(t.seed + 5), big = clamp((H - 30) / 80, 0, 1);
      const rx = Math.max(3, H * g[2]), ry = Math.max(2.5, H * g[3]), cy = y + H * g[1], n = g[4], env = [[x, cy, z, rx * (n ? .72 : 1), ry]];
      for (let i = 0; i < n; i++) { const a = (i + R() * .7) / n * TAU, d = rx * (.5 + R() * .2); env.push([x + Math.cos(a) * d, cy + (R() - .6) * ry * .8, z + Math.sin(a) * d, rx * (.48 + R() * .14), ry * (.6 + R() * .3)]); }
      const r0 = Math.max(.6, H * g[5]), rt = S.rt || [H > 15 ? 3 + (t.seed >>> 7) % 3 : 0, .22, .75], D = 2 + 2 * big;
      const nk = T && T.hole ? .38 : 1;
      return Wood.ask(T, () => Flora.grow({ x: t.x, y, z: t.z, seed: t.seed, top: H * g[0], env, n: Math.round((70 + H * 3 + 340 * big) * nk), D, di: Math.max(7, H * (.3 - .1 * big)), dk: 2.4 + 4.6 * big, r0, lean: S.lean || .05,
        tropism: [0, g[6], 0], leaf: 2.6 + H * .035 + (S.dead ? -1 : 0), roots: t.lot ? 0 : rt[0], rootL: H * rt[1], rootR: r0 * rt[2], ground: (x, z) => Math.floor(T.at(x, z)) }));
    });
  },
  // the skeleton of a tree of a closed stand: the measures of the crown come from he (Sp.he), lifted H - he; the trunk is as thick as
  // a tree of H is, its roots short and low (a walker steps over them)
  skelW(T, t) {
    const S = SP[t.sp], g = S.g, H = t.H, C = t.he || this.he(t.sp, H, t.seed), up = H - C, x = t.x + .5, z = t.z + .5, y = t.y, R = RNG(t.seed + 5), big = clamp((C - 30) / 80, 0, 1);
    const rx = Math.max(3, C * g[2]), ry = Math.max(2.5, C * g[3]), cy = y + up + C * g[1], n = g[4], env = [[x, cy, z, rx * (n ? .72 : 1), ry]];
    for (let i = 0; i < n; i++) { const a = (i + R() * .7) / n * TAU, d = rx * (.5 + R() * .2); env.push([x + Math.cos(a) * d, cy + (R() - .6) * ry * .8, z + Math.sin(a) * d, rx * (.48 + R() * .14), ry * (.6 + R() * .3)]); }
    const r0 = Math.max(.6, H * g[5]), rt = S.rt || [3 + (t.seed >>> 7) % 3, .22, .75], D = 2 + 2 * big, nk = T && T.hole ? .38 : 1;
    return Wood.ask(T, () => Flora.grow({ x: t.x, y, z: t.z, seed: t.seed, top: up + C * g[0], env, n: Math.round((70 + C * 3 + 340 * big) * nk), D, di: Math.max(7, C * (.3 - .1 * big)), dk: 2.4 + 4.6 * big, r0, lean: (S.lean || .05) * C / H,
      tropism: [0, g[6], 0], leaf: 2.6 + C * .035, roots: rt[0], rootL: C * rt[1] + r0 * 2, rootR: Math.min(r0 * rt[2], S.rt ? 3 : 1.6), ground: (x, z) => Math.floor(T.at(x, z)) }));
  },
  // write the part of a tree that falls into the columns X0..X1 × Z0..Z1 (inclusive) through put(x, y, z, id, soft)
  draw(L, t, X0, Z0, X1, Z1, put) {
    const lmg = typeof LodMesh !== 'undefined' && LodMesh.on;
    const S = SP[t.sp], I = this.ids(L, t), H = t.H, sd = t.seed, far = this.far = (L._lt | 0) >= (lmg ? 2 : 4);   // far tiles: one leaf colour per tree, so that their faces merge into 2D quads
    if (S.f === 'c') { this.conic(t, S, I, X0, Z0, X1, Z1, put, true); if (!far) Vine.wrap(L, t, null, X0, Z0, X1, Z1, put); return; }
    if (S.f === 'g') return this.grove(t, S, I, X0, Z0, X1, Z1, put);
    if (S.f === 'r') return this.rosette(t, S, I, X0, Z0, X1, Z1, put);
    if ((L.T.hole || L.T._fastHz) && (L._lt | 0) >= 2 && !S.dead) {
      const g = S.g, y0 = t.y, rx = Math.max(3, H * g[2]), ry = Math.max(2.5, H * g[3]), cy = y0 + H * g[1];
      if (t.x + rx + 2 < X0 || t.x - rx - 2 > X1 || t.z + rx + 2 < Z0 || t.z - rx - 2 > Z1) return;
      const thk = H > 26 ? 2 : 1;
      for (let y = y0; y < cy; y++) for (let dz = 0; dz < thk; dz++) for (let dx = 0; dx < thk; dx++) {
        if (t.x + dx >= X0 && t.x + dx <= X1 && t.z + dz >= Z0 && t.z + dz <= Z1) put(t.x + dx, y, t.z + dz, I.bark);
      }
      const x0e = Math.max(X0, Math.floor(t.x - rx)), x1e = Math.min(X1, Math.ceil(t.x + rx));
      const z0e = Math.max(Z0, Math.floor(t.z - rx)), z1e = Math.min(Z1, Math.ceil(t.z + rx));
      const y0e = Math.max(0, Math.floor(cy - ry)), y1e = Math.min(LSY - 1, Math.ceil(cy + ry));
      const invRx2 = 1 / (rx * rx), invRy2 = 1 / (ry * ry), lf0 = I.lf[0];
      for (let z = z0e; z <= z1e; z++) {
        const dz2 = (z - t.z) * (z - t.z) * invRx2;
        if (dz2 >= 1) continue;
        for (let x = x0e; x <= x1e; x++) {
          const d2 = dz2 + (x - t.x) * (x - t.x) * invRx2;
          if (d2 >= 1) continue;
          for (let y = y0e; y <= y1e; y++) {
            if (d2 + (y - cy) * (y - cy) * invRy2 < .95) put(x, y, z, lf0, true);
          }
        }
      }
      return;
    }
    const sk = this.skel(L.T, t), b = sk.box; if (b[3] < X0 || b[0] > X1 + 1 || b[5] < Z0 || b[2] > Z1 + 1) return;
    // bark: marks of a birch, the orange upper trunk of a pine, a climber that winds up a jungle trunk, moss on the foot of the
    // trunk and on the roots (thick in a thicket, in the swamp and in the jungle; on some trees elsewhere)
    // (the moss of a tree that glows (Sp.glows) glows: all round only at the very foot and on the roots (gf), in cushions of
    // two cells; above that it glows on the north side of the trunk alone, up to two fifths of its height: at night it shows where north is.
    // The moss of a thicket that covers a trunk to half its height stays the ordinary one on the other sides)
    const gv = this.glows(L, t), gmo = gv ? I.gmo[(gv - 1) % I.gmo.length] : 0;
    const th = t.th || 0, ms = t.lot ? 0 : H * Math.max(gv ? .14 : 0, th > 0 || t.b === 7 || t.b === 3 ? .16 + th * .3 : (sd >>> 9) % 4 === 0 ? .1 : 0), y0 = t.y, cxv = t.x + .5, czv = t.z + .5, gf = Math.min(ms, Math.max(3, H * .06));
    const bark = far && lmg ? () => I.bark : (x, y, z, qx, qz, up) => {
      const dy = y - y0;
      if (gmo && dy > 1 && dy < H * .4 && up > .8 && qz < -.5 && -qz > Math.abs(qx) * .7 && hash2(x + y * 31, z, sd + 9) < .8 * (1 - dy / (H * .4)) + .12) return gmo;   // (north of the axis of a limb that stands upright, the cell south of it is wood: a leaning trunk keeps its moss on the north, a buttress or a bough that slants carries none: its north is its underside or its top)
      if (ms && dy < ms && hash2(x + y * 3, z * 5 + y, sd) < (1 - dy / ms) * .85) return gmo && dy < gf && hash2((x >> 1) + (y >> 1) * 31, z >> 1, sd + 7) < .55 ? gmo : I.moss;   // (it glows all round only at the very foot and on the roots)
      if (I.vine && dy > 1 && dy < H * .62 && ((Math.atan2(z + .5 - czv, x + .5 - cxv) + Math.PI + dy * .32) % TAU) < .7) return I.vine;
      if (I.mk && hash2(x * 5 + y, z + y * 3, sd) < .13) return I.mk;
      return I.b2 && dy > H * .45 + hash2(x, z, sd) * 6 ? I.b2 : I.bark;
    };
    const gap = S.dead ? 2 : S.gap || 0, fr = S.fr;
    const lf = far ? (lmg && !S.dead ? () => I.lf[0] : (x, y, z) => hash2(x, y * 3 + z * 5, sd) < gap ? 0 : I.lf[0]) : (x, y, z) => { const q = hash2(x, y * 3 + z * 5, sd); return q < gap ? 0 : fr && q > 1 - fr[1] ? I.fr : q < gap + .26 ? I.lf[1] : q > .93 ? I.lf[2] : I.lf[0]; };
    const mac = H >= 36 ? 2 : 1;
    Flora.draw(sk, X0, Z0, X1, Z1, put, bark, lf, mac, true);
    // a trunk too thin to have a north side of its own cells carries the moss as cushions that sit on it from the north
    if (gmo) for (let i = 0, Sg = sk.seg, top = y0 + H * .4; i < Sg.length; i += 8) {
      const ax = Sg[i], ay = Sg[i + 1], az = Sg[i + 2], dx = Sg[i + 3] - ax, dy = Sg[i + 4] - ay, dz = Sg[i + 5] - az, ra = Sg[i + 6], rb = Sg[i + 7];
      if (dy < .2 || ay > top || dx * dx + dz * dz > dy * dy * .25) continue;   // (what stands upright below two fifths of the height: the trunk)
      for (let y = Math.max(y0 + 2, Math.ceil(ay - .5)); y + .5 <= ay + dy && y < top; y++) {
        const u = (y + .5 - ay) / dy, cx = ax + dx * u, cz = az + dz * u, rr = ra + (rb - ra) * u, x = Math.floor(cx), z = Math.floor(cz) - 1;
        if (x < X0 || x > X1 || z < Z0 || z > Z1) continue;
        const ex = x + .5 - cx, ez = z + .5 - cz; if (ex * ex + ez * ez <= rr * rr) continue;   // (wood: a thick trunk, its own north cells carry the moss)
        if (hash2(x + y * 31, z, sd + 9) < .8 * (1 - (y - y0) / (H * .4)) + .12) put(x, y, z, gmo, true);
      }
    }
    // a climber of the tree (Vine): up the trunk and the upright limbs; one that hangs (VINE.hang) drops its curtains from the leaf
    // clumps of a tree that has no strands of its own: the strands below are its shoots, a raceme of flowers at the end of each
    const vn = far ? null : Vine.wrap(L, t, sk, X0, Z0, X1, Z1, put), vh = vn && vn.V.hang && !S.st && !S.dead ? vn.V.hang : null;
    // strands hang from the leaf clumps: weeping twigs, lianas, aerial roots; in a thicket beard lichen hangs from everything
    // (the strands of a tree that glows carry beads of light: at the tip and every sixth cell; a tree of a night garden that has
    // no strands of its own grows lianas for them)
    const st = S.st || (vh ? [vh[0], vh[1] / H, vh[2] / H, 0] : th > .3 && !S.dead ? [.3, .02, .07, 0] : gv && !S.dead && L.T.glow(t.x, t.z) >= .15 ? [.28, .06, .2, 0] : null); if (!st || (far && L._lt >= (lmg && !S.st ? 4 : 8))) return;
    const g2 = L.T.gw >= FLORA_GW;
    const F = sk.leaf, sid = S.st ? I.st : vh ? vn.I.lf[0] : th > .3 ? I.lich : I.lia, vf = vh ? vn.I.fl : 0, m = H >= 48 ? 3 : 2, bd = gv && !st[4] ? I.bead[(gv - 1) % I.bead.length] : 0;
    for (let i = 0; i < F.length; i += 4) {
      const r = F[i + 3]; if (F[i] + r < X0 || F[i] - r > X1 + 1 || F[i + 2] + r < Z0 || F[i + 2] - r > Z1 + 1) continue;
      for (let j = 0; j < m; j++) {
        if (hash2(i, j, sd) > st[0]) continue;
        const a = hash2(i, j + 7, sd) * TAU, q = .35 + .6 * hash2(i, j + 13, sd), x = Math.floor(F[i] + Math.cos(a) * r * q), z = Math.floor(F[i + 2] + Math.sin(a) * r * q);
        if (x < X0 || x > X1 || z < Z0 || z > Z1) continue;
        const yg = g2 ? Math.max(y0, this.gnd(L.T, sk, x, z)) : y0;   // (FLORA_GW: a strand ends over the ground it hangs above, not over the foot of the tree: on a slope they differ)
        let yb = Math.floor(F[i + 1] - r * .75 * Math.sqrt(1 - q * q)), len = Math.min(yb - yg - 3, Math.round(H * (st[1] + (st[2] - st[1]) * hash2(i, j + 19, sd))));
        if (len > 0) {   // the strand starts right under the lowest leaf of its clump in its column (the rim is ragged), none where the column has no leaf
          const lo = Flora.bottom(sk, i, x, z, lf, mac, true); if (lo == null) continue;
          const bot = yb - len + 1; yb = lo - 1; len = Math.min(Math.max(yb - bot + 1, 1), yb - yg - 3);
        }
        for (let k = 0; k < len; k++) put(x, yb - k, z, bd && (k === len - 1 || (k + i) % 6 === 1) ? bd : vf && (vh[3] ? k >= len * .4 : hash2(x + k, z, sd + 3) < vn.V.fl[1] * 2) ? vf : sid, true);
        if (S.st && st[4] && len > 4) for (let k = len; k < len + 6; k++) put(x, yb - k, z, sid, true);   // an aerial root goes down into the ground
      }
    }
  },
  // (in a thicket the lower boughs have died off in the shade: the trunks stand bare to a third of their height, one can walk and see between them)
  // a conifer: a tapering trunk and tiers of boughs that droop outwards; every tier is cut into boughs, snow lies on them in the snowy land
  // tie: a green leader runs on from the top of the trunk to the tip, so the top tier does not hang above a gap
  conic(t, S, I, X0, Z0, X1, Z1, put, tie) {
    // (a tree of a closed stand, t.st: bare to nearly half its height, no wider than the roof of the wood leaves it, Sp.he)
    const H = t.H, g = S.g, cx = t.x + .5, cz = t.z + .5, R0 = Math.max(2.2, (t.st ? t.he || this.he(t.sp, H, t.seed) : H) * g[1]), rt = Math.max(.55, H * g[4]), sp = clamp(Math.round(H * g[2]), 3, 7), dr = g[3];
    const y0 = t.he ? Math.max(2, Math.round(H - t.he + t.he * g[0])) : Math.max(2, Math.round(H * (t.st ? .45 : g[0] + ((t.th || 0) > 0 && !t.lot ? .2 + t.th * .15 : 0))));
    const x0 = Math.max(X0, Math.floor(cx - R0 - 1)), x1 = Math.min(X1, Math.ceil(cx + R0)), z0 = Math.max(Z0, Math.floor(cz - R0 - 1)), z1 = Math.min(Z1, Math.ceil(cz + R0)); if (x0 > x1 || z0 > z1) return;
    const sd = t.seed, snow = t.b === 1, gap = S.gap || 0, span = H + 1 - y0, ns = H > 40 ? 9 : 7, th = t.th || 0, ms = t.lot ? 0 : H * (th > 0 ? .12 + th * .2 : 0);
    const far = this.far, mb = H >= 56 ? 1 : 0;   // a tall conifer is made of 2-cell blocks (like the crowns of big broadleaf trees): four times fewer faces
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const dx = x + .5 - cx, dz = z + .5 - cz, d = Math.hypot(dx, dz);
      if (tie && d <= .55) for (let y = Math.ceil(H * .94); y <= H + 1; y++) put(x, t.y + y, z, I.lf[0], true);
      if (d <= rt * 1.8 + 1) for (let y = -3; y < H * .94; y++) { if (d <= Math.max(.55, rt * (1 - y / H * .8) + (y < 3 ? (3 - y) * rt * .25 : 0))) put(x, t.y + y, z, ms && y < ms && hash2(x + y * 3, z * 5 + y, sd) < (1 - y / ms) * .85 ? I.moss : I.bark); }
      const ex = mb ? (x | 1) - cx : dx, ez = mb ? (z | 1) - cz : dz, e = mb ? Math.hypot(ex, ez) : d;
      if (e > R0 + 1) continue;
      const an = (Math.atan2(ez, ex) + Math.PI) / TAU * ns;
      for (let y = y0; y <= H + 1; y++) {
        const yy = (mb ? (y | 1) : y) + e * dr - y0, k = yy / span; if (k >= 1) break;
        const tier = Math.floor(yy / sp), p = yy / sp - tier; if (p > .58) continue;   // the gap between two tiers
        const sec = Math.floor(an + tier * .37) % ns, r = R0 * Math.pow(1 - k, .85) * (1 - p * .5) * (.72 + .4 * hash2(sec, tier, sd)) + .8;
        if (e > r || (gap && hash2((x >> mb) + (y >> mb) * 7, z >> mb, sd) < gap)) continue;
        put(x, t.y + y, z, snow && p + 1 / sp > .58 ? I.snow : far ? I.lf[0] : hash2(sec, tier + 9, sd) < .3 ? I.lf[1] : th > .3 && e > r - 1.2 && p < .2 && hash2(x >> mb, (z >> mb) + (y >> mb), sd) < .12 ? I.lich : I.lf[0], true);
      }
    }
  },
  // a grove of bamboo: thin culms with darker joints that arch outwards at the top, tufts of leaves on their upper half
  grove(t, S, I, X0, Z0, X1, Z1, put) {
    const H = t.H, rg = 1.5 + H * S.g[0], rr = rg + H * .22 + 3; if (t.x + rr < X0 || t.x - rr > X1 || t.z + rr < Z0 || t.z - rr > Z1) return;
    const R = RNG(t.seed + 9), n = Math.round(4 + H * S.g[1]), P = (x, y, z, id, soft) => { if (x >= X0 && x <= X1 && z >= Z0 && z <= Z1) put(x, y, z, id, soft); };
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * rg, bx = t.x + .5 + Math.cos(a) * d, bz = t.z + .5 + Math.sin(a) * d, h = Math.round(H * (.5 + R() * .5)), la = a + (R() - .5) * 1.2, ln = (.08 + R() * .22) * h, ph = (R() * 6) | 0;
      let x = 0, z = 0;
      for (let y = -3; y <= h; y++) {
        const k = Math.max(0, y / h), o = ln * k * k * k; x = Math.floor(bx + Math.cos(la) * o); z = Math.floor(bz + Math.sin(la) * o);
        P(x, t.y + y, z, !this.far && (y + ph) % 6 === 5 ? I.mk : I.bark);
        if (k > .42 && hash2(i * 31 + y, 3, t.seed) < .42) { const q = (hash2(i * 31 + y, 4, t.seed) * 4) | 0, ox = [1, -1, 0, 0][q], oz = [0, 0, 1, -1][q], id = this.far ? I.lf[0] : I.lf[(i + y) % 3]; P(x + ox, t.y + y, z + oz, id, true); if (k > .6) P(x + ox * 2, t.y + y - 1, z + oz * 2, id, true); }
      }
      for (let j = 1; j <= 3; j++) P(Math.floor(bx + Math.cos(la) * (ln + j)), t.y + h + 1 - j, Math.floor(bz + Math.sin(la) * (ln + j)), this.far ? I.lf[0] : I.lf[j % 3], true);   // the nodding tip
    }
  },
};

// ---------- climbers: plants that need a support ----------
// A climber has no trunk of its own: it is drawn on its host, cell by cell beside the wood that carries it, and never anywhere else.
// The habits are the classes of Darwin ("On the Movements and Habits of Climbing Plants", 1875): 'c' a root climber clings to the
// bark in patches that thin out upwards (ivy, a creeper), 't' a twiner winds round the support in a helix (hops, wisteria, a
// liana); hang — some also drop shoots from the crown [chance per leaf clump, shortest, longest in cells, 1 — the lower part of a
// shoot is a raceme of flowers]. As in the ivy generator of T. Luft (2006: growth up the support, adhesion to the nearest
// surface, gravity for the free ends) a climber follows the surface of its support; here the support is the skeleton of the
// tree, so the growth has a closed form and every column draws the same plant. up — how far up the host it gets (of its
// height), cov — how much of the bark a root climber covers at the foot, al — its leaves in the autumn land, fl — [colour, share].
const VINE = {
  ivy: { h: 'c', lf: ['#2a6a34', '#357a3a'], up: .7, cov: .62 },
  creeper: { h: 'c', lf: ['#3f8a3a', '#4f9a3c'], al: ['#c8372d', '#e0563a'], up: .8, cov: .58 },
  chydr: { h: 'c', lf: ['#3f8a3a', '#4a9a44'], fl: ['#f6f1e6', .14], up: .5, cov: .5 },
  monstera: { h: 'c', lf: ['#3a9a48', '#58b85a'], up: .5, cov: .72 },
  trumpet: { h: 'c', lf: ['#4a8a3a', '#5a9a44'], fl: ['#ff7a2a', .14], up: .6, cov: .45 },
  hops: { h: 't', lf: ['#6aa844', '#7ab850'], fl: ['#c9d46a', .14], up: .6 },
  honeysuckle: { h: 't', lf: ['#4a9440', '#5aa448'], fl: ['#f6e6a0', .16], up: .55 },
  clematis: { h: 't', lf: ['#3f8a3a', '#4f9a3c'], fl: ['#8a6ae0', .22], up: .5 },
  wisteria: { h: 't', lf: ['#5aa844', '#6ab850'], fl: ['#b89af0', .1], up: .8, hang: [.5, 3, 7, 1] },
  jasmine: { h: 't', lf: ['#3a8a3e', '#4a9a48'], fl: ['#ffffff', .2], up: .5 },
  liana: { h: 't', lf: ['#2c6c36', '#3a7e3e'], up: .9, hang: [.3, 8, 30, 0] },
  passion: { h: 't', lf: ['#2f8a3a', '#48a040'], fl: ['#ff5aa0', .12], up: .7 },
  glory: { h: 't', lf: ['#4a9a48', '#5aaa52'], fl: ['#4a8af0', .2], up: .5 },
  grape: { h: 't', lf: ['#4a9440', '#5aa448'], al: ['#d9a23a', '#c8502c'], fl: ['#5a3a7a', .06], up: .6, hang: [.45, 4, 12, 0] },
  bougain: { h: 't', lf: ['#3a9440', '#4aa448'], fl: ['#e0409a', .3], up: .5, hang: [.4, 3, 8, 1] },
  kudzu: { h: 't', lf: ['#4a8a3a', '#5a9a44'], up: .6, hang: [.6, 5, 14, 0] },
};
const VINE_BIOME = { 0: ['ivy', 'ivy', 'hops', 'honeysuckle', 'clematis', 'grape', 'creeper'], 1: ['ivy'], 3: ['liana', 'monstera', 'passion', 'liana', 'jasmine', 'bougain', 'glory'], 4: ['creeper', 'creeper', 'grape', 'ivy', 'hops'],
  5: ['wisteria', 'wisteria', 'ivy', 'jasmine', 'clematis', 'chydr'], 6: ['bougain', 'glory', 'trumpet'], 7: ['kudzu', 'trumpet', 'ivy', 'glory', 'grape'] };
const VINE_P = [.1, .03, 0, .4, .14, .16, .05, .3];   // per biome: the share of the trees that carry a climber (a dead tree three times as often, more in a thicket)
const Vine = {
  // the climber of a tree: its name in VINE or null. A pure function of the tree; a tree of a lot, a young one, a grove and a rosette carry none
  of(T, t) {
    if (!T || !(T.gw >= FLORA_GW)) return null; if (t.vn) return t.vn;   // (vn: a planted tree names its climber)
    if (t.lot || t.H < 20) return null;
    const S = SP[t.sp], B = VINE_BIOME[t.b]; if (!B || (S.f !== 'b' && S.f !== 'c')) return null;
    const a = t.seed & 4095, b = t.seed >>> 12 & 4095; if (hash2(a, b, 801) >= VINE_P[t.b] * (S.dead ? 3 : 1) + (t.th || 0) * .15) return null;
    return B[Math.floor(hash2(a, b, 802) * B.length)];
  },
  ids(L, name, b) {
    const V = VINE[name], au = b === 4 && V.al, key = name + (au ? 'a' : ''), M = L._vn || (L._vn = new Map()); let I = M.get(key);
    if (!I) { const tb = (m, c) => treeId(L, L.bid(m, c)); I = { lf: (au ? V.al : V.lf).map(c => tb(MAT.leaves, c)), fl: V.fl ? tb(MAT.petal, V.fl[0]) : 0 }; M.set(key, I); }
    return I;
  },
  // the supports of a tree: what stands upright of its skeleton (the trunk, the big limbs), as segments [ax, ay, az, bx, by, bz, ra, rb]
  poles(sk) {
    const S = sk.seg, P = [];
    for (let i = 0; i < S.length; i += 8) {
      const dx = S[i + 3] - S[i], dy = S[i + 4] - S[i + 1], dz = S[i + 5] - S[i + 2];
      if (dy > .2 && dy * dy > .7 * (dx * dx + dy * dy + dz * dz) && Math.max(S[i + 6], S[i + 7]) >= .55) for (let k = 0; k < 8; k++) P.push(S[i + k]);
    }
    return new Float32Array(P);
  },
  // draw the climber of tree t (if it has one) into the columns X0..X1 × Z0..Z1; sk — the skeleton of a branching tree, null for a
  // conifer (its trunk is one tapering pole). Every cell lies beside a cell of the support, one step from it towards its axis: the
  // climber never hangs in the air. Returns { V, I } for the shoots that hang from the crown (Sp.draw), or null
  wrap(L, t, sk, X0, Z0, X1, Z1, put) {
    const name = this.of(L.T, t); if (!name) return null;
    const V = VINE[name], I = this.ids(L, name, t.b), S = SP[t.sp], H = t.H, y0 = t.y, sd = t.seed, hv = H * V.up, top = y0 + hv, r0 = Math.max(.6, H * (S.f === 'c' ? S.g[4] : S.g[5]));
    const P = sk ? sk._vp || (sk._vp = this.poles(sk)) : [t.x + .5, y0, t.z + .5, t.x + .5, y0 + H * .94, t.z + .5, r0, r0 * .25];
    const ph = hash2(sd & 4095, 3, 803) * TAU, pitch = .8 / (r0 + 1), tw = V.h === 't';
    for (let i = 0; i < P.length; i += 8) {
      const ax = P[i], ay = P[i + 1], az = P[i + 2], dx = P[i + 3] - ax, dy = P[i + 4] - ay, dz = P[i + 5] - az, ra = P[i + 6], rb = P[i + 7], rm = Math.max(ra, rb) + 2.5;
      if (Math.max(ax, ax + dx) + rm < X0 || Math.min(ax, ax + dx) - rm > X1 + 1 || Math.max(az, az + dz) + rm < Z0 || Math.min(az, az + dz) - rm > Z1 + 1) continue;
      for (let y = Math.max(y0, Math.ceil(ay - .5)); y + .5 <= ay + dy && y < top; y++) {
        const u = (y + .5 - ay) / dy, cx = ax + dx * u, cz = az + dz * u, rr = Math.max(.5, ra + (rb - ra) * u), ro = rr + 1.3, hy = y - y0, fade = 1 - hy / hv, wid = Math.max(.5, 1.6 / (rr + .9));
        const ix = Math.floor(cx), iz = Math.floor(cz);
        for (let z = Math.max(Z0, Math.floor(cz - ro)); z <= Math.min(Z1, Math.floor(cz + ro)); z++) for (let x = Math.max(X0, Math.floor(cx - ro)); x <= Math.min(X1, Math.floor(cx + ro)); x++) {
          const ex = x + .5 - cx, ez = z + .5 - cz, e = Math.hypot(ex, ez); if (e <= rr || e > ro) continue;
          const nx = x - Math.round(ex / e), nz = z - Math.round(ez / e); if (!(nx === ix && nz === iz) && Math.hypot(nx + .5 - cx, nz + .5 - cz) > rr) continue;   // (the cell one step inwards is wood)
          if (tw) { let w = (Math.atan2(ez, ex) + Math.PI - hy * pitch - ph) % TAU; if (w < 0) w += TAU; if (w > wid && !(rr > 1.5 && w > Math.PI && w < Math.PI + wid)) continue; }
          else if (hash2((x >> 1) + (y >> 1) * 57, z >> 1, sd + 4) >= V.cov * (.3 + .7 * fade) && hy > 1) continue;
          const q = hash2(x * 7 + y, z * 13 - y, sd + 5);
          put(x, y, z, I.fl && hy > 2 && q < V.fl[1] ? I.fl : q > .6 ? I.lf[1] : I.lf[0], true);
        }
      }
    }
    return { V, I };
  },
};

// ---------- the wood as a stand: old woods with a closed roof, open land between them, trodden trails ----------
// Before, a "wood" was scattered trees 8 m tall whose crowns covered a fifth of the ground (tools/woods.test.mjs measures a stand).
// Now the land with trees is a mosaic of two states with a narrow edge between them:
//   a wood — every cell of the tree grid (6 m) holds a candidate, thinned to a hard-core pattern (Matérn 1960, type II: of two
//     candidates nearer than WOOD.D the one with the lower hash goes), so no two trunks stand closer than a walker with room to
//     spare (WOOD.walk between the barks). The trees are the old ones of their species: nine tenths to one and a third of the
//     greatest height, the crown of an open-grown tree of the same crown width carried up on a bare trunk (the lower boughs die
//     in the shade: crown ratio a third, as in an old stand), crowns 4–5.5 m in radius that close the roof to about 85%;
//   gaps — where an old tree fell (a noise of WOOD.gap cells): no tall tree, a fallen trunk, young trees, ferns, and the sun
//     reaches the floor through the hole in the roof (5–10% of an old wood is gaps: Runkle 1982);
//   open land — meadows with a tree here and there, grown wide.
// Under the closed roof the floor is clear: ferns, moss and a stump now and then, no bushes (they grow at the edge and in gaps).
// Trails: nodes on a jittered grid of WOOD.G cells, joined to the next node east and south where the hash says so and where the way
// is dry and no steeper than WOOD.slope between samples (points of interest, a proximity graph and a walker's price of the slope, as
// in the footpaths of 35_roads.js); the line is a gently bent curve. A trail is bare trodden earth a few cells wide; no tree,
// bush or fallen trunk stands on it (Terr.clear) and nothing wild grows over it lower than a walker.
const WOOD = { D: 16, walk: 6, cr: [23, 29], gap: [58, .7, .74], lone: .035, G: 256, N: 16, tw: 1.5, pad: 5, slope: .5, pass: .68 };
const WOOD_LO = [0, .42, 0, 0, .44, 0, 0, .4, 0];   // per biome: the level of the slow noise above which the land is a wood (0: the biome has its own rule)
const Wood = {
  w: 0,   // (after stand) how much of a wood the place is before its gaps: 0 open land … 1 inside a wood
  // how closed the roof is wanted at (x, z): 0 — no tall tree (open land or a gap), 1 — an old stand. b, f, m — the biome, the
  // forest and the mountain measure of the point (Terr.at)
  stand(T, x, z, b, f, m) {
    const s = T.s, lo = WOOD_LO[b]; let w = b === 0 ? sstep(.4, .5, f) : lo ? sstep(lo, lo + .07, vnoise(x / 330, z / 330, s + 135)) : 0;
    if (w > 0) w *= 1 - sstep(.3, .46, m);
    this.w = w; if (w <= 0) return 0;
    const G = WOOD.gap; return w * (1 - sstep(G[1], G[2], vnoise(x / G[0], z / G[0], s + 136)));
  },
  // does the candidate of cell (gx, gz) of the tree grid stay (a hard-core thinning): no candidate of a higher hash within WOOD.D
  keep(T, gx, gz) {
    const s = T.s, G = 30, p = hash2(gx, gz, s + 119), x = (gx + .1 + hash2(gx, gz, s + 112) * .8) * G, z = (gz + .1 + hash2(gx, gz, s + 113) * .8) * G;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz || hash2(gx + dx, gz + dz, s + 119) <= p) continue;
      const ox = (gx + dx + .1 + hash2(gx + dx, gz + dz, s + 112) * .8) * G, oz = (gz + dz + .1 + hash2(gx + dx, gz + dz, s + 113) * .8) * G;
      if (Math.hypot(ox - x, oz - z) < WOOD.D) return false;
    }
    return true;
  },
  // ---- trails ----
  // the land as the coarse levels see it at a few points, the sample Terr was asked for before left as it was (as Terr.tillable)
  ask(T, fn) {
    const sv = [T.crk, T.ed, T.f, T.lf, T.lq, T.m, T.sand, T.sea, T.wl, T.b], wl0 = WL, q0 = T.q;
    T.q = 0;
    const r = fn();
    [T.crk, T.ed, T.f, T.lf, T.lq, T.m, T.sand, T.sea, T.wl, T.b] = sv; WL = wl0; T.q = q0; return r;
  },
  mem(T) { return T._wd || (T._wd = { n: new Map(), e: new Map() }); },
  // the node of cell (i, j): { x, z, h, ok — dry walkable land }
  node(T, i, j) {
    const M = this.mem(T).n, key = i * 100003 + j; let n = M.get(key); if (n) return n;
    const G = WOOD.G, x = Math.floor((i + .2 + .6 * hash2(i, j, T.s + 150)) * G), z = Math.floor((j + .2 + .6 * hash2(i, j, T.s + 151)) * G);
    n = this.ask(T, () => { const h = T.natC(x, z); return { x, z, h, ok: h > T.wl + 2 && T.m < .46 }; });
    if (M.size > 4096) M.clear(); M.set(key, n); return n;
  },
  // the trail from the node of (i, j) to the next one east (d = 0) or south (d = 1): null or { P: [x, z, …], x0, z0, x1, z1 }
  edge(T, i, j, d) {
    const M = this.mem(T).e, key = (i * 100003 + j) * 2 + d; let e = M.get(key); if (e !== undefined) return e;
    const a = this.node(T, i, j), b = this.node(T, i + 1 - d, j + d), N = WOOD.N; e = null;
    if (a.ok && b.ok && hash2(i, j, T.s + 152 + d) < WOOD.pass) {
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), k = (hash2(i, j, T.s + 154 + d) - .5) * .7, cx = (a.x + b.x) / 2 - dz * k, cz = (a.z + b.z) / 2 + dx * k;
      const P = new Float32Array(N * 2 + 2); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
      for (let q = 0; q <= N; q++) {
        const t = q / N, u = 1 - t, x = u * u * a.x + 2 * u * t * cx + t * t * b.x, z = u * u * a.z + 2 * u * t * cz + t * t * b.z;
        P[q * 2] = x; P[q * 2 + 1] = z; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      const ok = this.ask(T, () => {   // dry all the way and never steeper than a walker takes
        let h0 = a.h; for (let q = 2; q <= N; q += 2) { const h = q === N ? b.h : T.natC(P[q * 2], P[q * 2 + 1]), st = l / N * 2; if (h < T.wl + 2 || Math.abs(h - h0) > st * WOOD.slope) return false; h0 = h; }
        return true;
      });
      if (ok) e = { P, x0, z0, x1, z1 };
    }
    if (M.size > 4096) M.clear(); M.set(key, e); return e;
  },
  // the trails that pass within pad cells of the rectangle → out
  near(T, x0, z0, x1, z1, pad, out) {
    const G = WOOD.G, R = G * .8;   // (a line bends at most .175 of its length off the chord, its ends lie within their cells)
    for (let j = Math.floor((z0 - pad - R) / G); j <= Math.floor((z1 + pad + R) / G); j++) for (let i = Math.floor((x0 - pad - R) / G); i <= Math.floor((x1 + pad + R) / G); i++) for (let d = 0; d < 2; d++) {
      const e = this.edge(T, i, j, d); if (e && e.x0 - pad <= x1 && e.x1 + pad >= x0 && e.z0 - pad <= z1 && e.z1 + pad >= z0) out.push(e);
    }
    return out;
  },
  // the distance from (x, z) to the nearest of the trails E
  dist(E, x, z) {
    let best = 1e9;
    for (const e of E) {
      if (x < e.x0 - best || x > e.x1 + best || z < e.z0 - best || z > e.z1 + best) continue;
      const P = e.P;
      for (let q = 0; q + 3 < P.length; q += 2) {
        const ax = P[q], az = P[q + 1], dx = P[q + 2] - ax, dz = P[q + 3] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d < best) best = d;
      }
    }
    return best;
  },
  // is a trail within pad cells of (x, z)
  on(T, x, z, pad) { const E = this.near(T, x, z, x, z, pad, _wdE); const r = E.length > 0 && this.dist(E, x, z) < pad; E.length = 0; return r; },
};
const _wdE = [];
