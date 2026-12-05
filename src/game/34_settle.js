// ---------- settlements: cities, towns and villages grown from the world seed ----------
// The world is cut into ST_G×ST_G cells; a cell may hold one settlement (kind, size, architectural style and street
// layout all come from integer hashes of the cell and the seed, so the same world appears on every device).
// A settlement sits on a levelled disc. Its plan (a surface mask with streets, squares and fields, a list of
// buildings made of simple "volumes", and small things made of boxes) is built once on first sight and kept in a
// small LRU; block columns near the player and the far LOD tiles are both rasterised from that plan.
// The rest of the game only calls four hooks: Settle.pad (Terr.at), Settle.draw (Land.gen),
// Settle.lodSurf / Settle.lodBox (Land.buildLod), plus Settle.label for the on-screen place name.
const ST_G = 1600, ST_SK = 96;
// (31_terrgeo.js) how much a cell wants each kind of place it has (a river bank, the sea coast, a lake shore,
// a mountain valley, open land), and how many spots of the cell are looked at
const ST_GEO = { river: 4, coast: 4, lake: 2, mount: .6, plain: 1, mouth: 7, bay: 5, island: 6, conf: 4.5 }, ST_GEO_TRY = 5, ST_CEN_TRY = 12;
// public institutions. n — how many in a village / town / city (a fraction is a chance), w, d — the lot, sb — the depth of the forecourt,
// yard — what the forecourt is (lot: parking, apron: a drive for the engines, yard: a paved school yard, play: a fenced playground),
// F — floors by settlement size, wl / w2 — own wall colours (otherwise the walls of the local style), mid — stands by the main square
const CIVIC = {
  fire: { n: [.5, 1, 1], w: [56, 66], d: [40, 48], sb: 14, yard: 'apron', F: [1, 1, 1], fh: 20, dw: 4, dh: 15, wl: ['#b8372c'], w2: '#f4f1ea', acc: 2, flat: 1, fl: ['concrete', '#a8a6a0'] },
  hospital: { n: [0, 1, 1], w: [64, 84], d: [44, 56], sb: 27, yard: 'lot', F: [1, 2, 4], wl: ['#f4f1ea'], w2: '#3aa0a0', acc: 2, flat: 1, fl: ['checker', '#e8eef2'] },
  police: { n: [0, 1, 1], w: [46, 58], d: [38, 46], sb: 27, yard: 'lot', F: [1, 2, 2], wl: ['#5a6f8a'], w2: '#f4f1ea', acc: 2 },
  school: { n: [.4, 1, 2], w: [70, 90], d: [40, 50], sb: 22, yard: 'yard', F: [1, 2, 3], acc: 2 },
  kinder: { n: [0, 1, 2], w: [50, 64], d: [36, 44], sb: 22, yard: 'play', F: [1, 1, 1], wl: ['#f2d24a', '#f7b8d0', '#a8d8f0', '#b8e0c0'], w2: '#e8862a', acc: 8 },
  townhall: { n: [0, 1, 1], w: [50, 62], d: [40, 48], sb: 2, F: [1, 2, 3], acc: 2, flat: 1, mid: 1 },
  library: { n: [0, 0, 1], w: [40, 52], d: [36, 44], sb: 2, F: [1, 2, 2], acc: 5, mid: 1 },
};
const SM = { ROAD: 1, WALK: 2, PLAZA: 3, LINE: 4, PATH: 5, FIELD: 6, FIELD2: 7, PARK: 8, WATER: 9, YARD: 10, BLD: 11, LOT: 12, KEEP: 14 };   // LOT: the asphalt of a car park · KEEP: the corridor of a road or a footpath of the network: nothing is built on it, the land shows the road's own surface (13 is SM.DIRT of 79_bldg.js)
// FACE_GW: a door opens onto its street. A lot turned its front to whatever was taken in most cells before it (Settle.plan, place): a
// street, but the yard of a school behind its fence, the wall of a hospital, a car park or water as well, and the door stood where the lot
// looked; it moved only when another building stood within two cells of it. Since FACE_GW (1) a lot that sees a way (a street, a
// pavement, a square, a footpath, a park) turns to it, and only one that sees none turns as before; (2) the door is placed last, when all
// around it is known (Settle.plan, doors): on the side where nothing stands before it for DOOR_SEE cells or a way begins sooner (the
// fence of a front garden with the way within DOOR_GATE cells behind it is no such thing), and of two such sides on the one with the
// shorter walk from the streets; the side the lot looks at stays when no side sees further; (3) a door into another volume of its own
// building is a door inside and stays (the nave of a church behind its tower was taken for shut and its door moved to the back).
// (4) a house no way comes up to gets a path from its doorstep to the streets, at most DOOR_PATH cells long.
// Villages keep the front of their slot (tools/front.test.mjs). tools/doorway.test.mjs
// RING_OFF_GW: what a city brings with it keeps off the home street. A place is chosen with the radius R and kept ST_SK off the street's
// margin; then a town grows 12 % for its wider streets (dress) and a city lays its ring RD_RING further out, a class 3 road with its bed
// and its earthwork. None of that was counted: the ring of a city beside the street ran along it, 60 cells from its axis, and its
// embankment or its cutting buried the carriageway (5 of 40 worlds, the land of the street up to 53 cells off its level; seed 880612074:
// eight destinations cut by a step where the embankment ended at a bridge). Since the gate (1) a city stands off the street by its ring
// with the earthwork, which comes no nearer than the edge of the street's level band (HS_BAND inside the margin every settlement keeps);
// (2) a city the road from the street may go to (Terr.mkLink) stands further off where its cell has the room: as far as that road needs
// to climb to the level of the ring no steeper than its class may (Settle.linkOff). tools/ringhome.test.mjs
const RING_OFF_GW = 117;
const HS_BAND = 74;   // from the edge of the home street's level band to the margin the settlements keep (130 cells before the street, 150 behind the lots)
// The road from the home street to a settlement (Terr.mkLink): LINK_FA level steps of 8 cells at the street, then the climb, then the
// settlement's level from LINK_RING steps before a city's edge (through its ring and 12 cells before the ring's bed); LINK_U: the most it
// climbs in a step, the grade of a class 2 road with the quarter the critics allow (tools/critics/roads.mjs)
const LINK_FA = 3, LINK_RING = 17, LINK_U = 1.19;
// LVL_GW: two places with a short way between them lie no further apart in height than the road between their grounds can climb:
//   |yA - yB| <= LVL_K * the slope of the road's class * (the way from centre to centre - what each holds level round itself),
// the law the roads check their own work by. A place holds level its disc and 30 cells, a city its ring with the bed (LVL_BED past
// the ring); the class is the one Roads gives the edge (two cities 4 when both are large, else 3; otherwise the lesser place's kind
// + 1). Seed 99: the cities Isby (level 160) and Norrstad (134), rings 238 cells apart, 38 cells of way for 26 cells of height: a
// roundabout between two walls. The later of two places (the cells in four colours, Settle.earlier: a cell after its neighbours of
// a lower colour, so no place waits for more than three others in a row) takes a level within the law where its own land is near
// that level (look: ST_TOL, ST_LVL); where it is not, the spot is not its spot: another spot of the cell, a smaller place (a town
// has no ring to hold level: 136 cells more of way), or none. Only where the way is short (LVL_FAR): further apart a road has the
// room to lengthen for its climb (35_roads.js). tools/ringhome.test.mjs (level)
const LVL_GW = 117;
const LVL_K = .85, LVL_FAR = 320, LVL_BED = 100, LVL_BIG = 465;
// STOP_KERB_GW: a bus stop stands at a kerb. The stops of the avenue stood at two fixed places along it and a stop of a street where
// its middle cell was pavement: where another street joins there, the glass back of the shelter stood across the mouth of that
// street (seed 1950325096, town São Real, the stop at 1020,-931 in the mouth of a street 40 cells wide: the way to two places and
// the station cut; 5 of 105 stops in 24 worlds). Since the gate a stop looks along its street for the nearest place where the
// ground under its shelter holds no carriageway (stopOk in the plan), the two stops of the avenue together; where there is none
// near, there is no stop. tools/critics/towns.mjs (town.stop), tools/busstop.test.mjs
const STOP_KERB_GW = 117;
const FACE_GW = 103;
const DOOR_SEE = 8, DOOR_GATE = 3, DOOR_PATH = 200;
const FACE = []; for (const k of [SM.ROAD, SM.WALK, SM.PLAZA, SM.LINE, SM.PATH, SM.PARK]) FACE[k] = 1;   // what the front of a lot may look at (Settle.plan, place)
// ST_CLEAR_GW: a planted tree hangs nothing lower than ST_CLEAR over a carriageway. The trees of a plan are drawn after the wild land
// (Settle.draw), so the clearance cut for the ways (Settle.keep) never reached them: the low boughs of an old oak or a spruce and the
// aerial roots of a fig hung down to the ground over the street beside them, and a car drove into them (the critics of the worlds:
// way.low and way.scrape at the middle of villages and round squares). The clear height over a carriageway is 4.5 m in the street
// standards (FGSV RASt 06: lichte Höhe 4,50 m; AASHTO: 14 to 16 ft), and street trees are pruned up to it: here every cell of a
// planted tree lower than that over a carriageway is left out (but those of its own trunk), and a tree whose trunk would stand on a
// carriageway is not planted. A carriageway is what a car drives on (Settle.drv) without the paving of squares
const ST_CLEAR_GW = 95;
// (worlds since AVE_FREE_GW) the supermarket and the car park beside the avenue of a town that grew stand where no street of its weave runs
const AVE_FREE_GW = 100;
const ST_CLEAR = 23;   // cells: 4.6 m, a bus is 3.2 m
// ST_LIMB_GW: within five cells of its trunk a tree kept its whole crown over a way (ST_CLEAR spared that circle for the trunk and its
// roots): the leaves of a tree planted three cells from a village lane hung 1.8 m over it (seed 20261129, Sakusaki: the critics' car
// scraped under them), and the boughs of the trees at the edge of a car park forked 2.6 m over its stalls. A street tree is limbed up:
// over a way nothing of it is lower than the clear height, wood or leaves, at any distance from the trunk; and a tree whose trunk would
// stand within ST_TRUNK cells of a way is not planted (the trunk itself needs its place off the carriageway)
const ST_LIMB_GW = 96;
const DOORTREE_GW = 117;   // no tree is planted in the way out of a door
const ST_TRUNK = 3;
// architectural styles. kinds: allowed for [village, town, city]; win: [pitch, width, sill, height]; F: floors [centre min, max, edge min, max] (cities)
const ST_STYLES = {
  euro: { e: '🏰', kinds: [1, 1, 1], walls: [[0, '#efe4c8'], [0, '#e8d8b0'], [0, '#f3ead8'], [0, '#e0c9a0'], [0, '#d9b98c'], [0, '#f0d9c0']], w2: [2, '#4a3324'], acc: 1, roofs: [[11, '#a8452f'], [11, '#8c3b2a'], [11, '#b5553a'], [11, '#7a4a3a']], rt: ['gable', 'gable', 'hip'], k: 1.3, o: 1,
    road: [5, '#8b867e'], walk: [5, '#a39c8f'], plaza: [3, '#b8ae9c'], path: [12, '#8a7355'], sw: 2, win: [7, 3, 4, 6], fh: 14, F: [3, 5, 2, 3], row: 1, wallP: .5, wallC: [5, '#8f8b85'], lm: 'tower', chim: 1, awn: 1,
    names: [['Alten', 'Stein', 'Rosen', 'Wald', 'Linden', 'Königs', 'Grün', 'Neu'], ['burg', 'dorf', 'heim', 'stadt', 'feld', 'bach', 'berg', 'au']] },
  medit: { e: '🏛️', kinds: [1, 1, 1], walls: [[0, '#f7f3ea'], [0, '#f4ecd8'], [0, '#f1e0c4'], [0, '#f6e7d0'], [0, '#ffffff']], w2: [0, '#2f6fb0'], acc: 8, roofs: [[11, '#c8693e'], [11, '#b85a34'], [11, '#d07a4a']], rt: ['hip', 'flat', 'flat', 'gable'], k: .5, o: 1,
    road: [5, '#cfc3a4'], walk: [3, '#e0d6bc'], plaza: [3, '#e6dcc6'], path: [13, '#d6c79c'], sw: 2, win: [8, 3, 4, 6], fh: 14, F: [2, 4, 1, 2], row: 1, wallP: .25, wallC: [5, '#d8cdb0'], lm: 'dome', awn: 1,
    names: [['San ', 'Porto ', 'Villa ', 'Monte ', 'Costa ', 'Santa '], ['Bianco', 'Sole', 'Marina', 'Olivo', 'Azzurro', 'Limone', 'Stella']] },
  nordic: { e: '🛖', kinds: [1, 1, 1], walls: [[19, '#a8382c'], [19, '#b8402f'], [19, '#d9a53a'], [19, '#3d6a8a'], [19, '#e8e2d2'], [19, '#5a7a5a'], [19, '#8a2f2a']], w2: [0, '#f4f1e8'], acc: 2, roofs: [[11, '#3a3d44'], [11, '#2f3338'], [11, '#4a4038']], rt: ['gable'], k: 1.5, o: 1,
    road: [12, '#8c8478'], walk: [5, '#a8a49c'], plaza: [5, '#9c9890'], path: [12, '#8c8478'], sw: 0, win: [8, 3, 4, 6], fh: 14, F: [2, 3, 1, 2], row: 0, wallP: 0, lm: 'longhouse', chim: 1,
    names: [['Fjell', 'Sno', 'Bjorn', 'Ulv', 'Gran', 'Is', 'Nord', 'Elg'], ['vik', 'by', 'stad', 'nes', 'dal', 'heim', 'fjord']] },
  asian: { e: '⛩️', kinds: [1, 1, 1], walls: [[0, '#f3eee0'], [0, '#efe8d6'], [2, '#6a4630'], [2, '#7a5234'], [0, '#e9e2cf']], w2: [2, '#3a2a20'], acc: 9, roofs: [[11, '#3a4048'], [11, '#2f4a4a'], [11, '#40484a'], [11, '#31506a']], rt: ['hip'], k: .7, o: 3, lift: 1,
    road: [5, '#b5b0a4'], walk: [5, '#c9c4b8'], plaza: [13, '#d8cfb8'], path: [13, '#cfc6ae'], sw: 2, win: [6, 4, 3, 8], fh: 13, F: [2, 3, 1, 2], row: 0, wallP: .35, wallC: [0, '#efe8d6'], lm: 'pagoda',
    names: [['Saku', 'Hana', 'Yama', 'Kawa', 'Take', 'Momi', 'Tsuki', 'Kiri'], ['mura', 'machi', 'shima', 'zato', 'hara', 'saki', 'no']] },
  adobe: { e: '🕌', kinds: [1, 1, 1], walls: [[0, '#d9b98a'], [0, '#cfa878'], [0, '#e0c59a'], [0, '#c79a6a'], [0, '#e6d2a8']], w2: [2, '#6a4a30'], acc: 7, roofs: [], rt: ['flat', 'flat', 'flat', 'dome'], k: 1, o: 0,
    road: [13, '#d2bd8c'], walk: [5, '#c9b27a'], plaza: [5, '#c9b27a'], path: [13, '#d2bd8c'], sw: 0, win: [9, 2, 6, 4], fh: 13, F: [2, 4, 1, 2], row: 1, wallP: .5, wallC: [0, '#cfa878'], lm: 'dome', awn: 1,
    names: [['Al ', 'Bab ', 'Dar ', 'Qasr ', 'Wadi ', 'Bir '], ['Zahra', 'Nur', 'Rimal', 'Wahat', 'Safir', 'Qamar', 'Najm']] },
  modern: { e: '🏙️', kinds: [0, 1, 1], walls: [[6, '#e9ecef'], [6, '#d2d8de'], [0, '#c9ccd2'], [0, '#f4f4f2'], [6, '#b8c0c8'], [7, '#3d4450'], [0, '#e6dfd0']], w2: [7, '#3d4450'], acc: 3, roofs: [[6, '#8d8f92'], [6, '#6f7378']], rt: ['flat'], k: 1, o: 0,
    road: [6, '#4b4d52'], walk: [3, '#c9c4b8'], plaza: [3, '#d8d4cc'], path: [6, '#6a6c70'], sw: 3, lines: 1, win: [6, 4, 3, 8], fh: 14, F: [8, 22, 2, 5], row: 0, wallP: 0, lm: 'tower',
    names: [['New ', 'Port ', 'North ', 'Lake ', 'Fort ', 'East ', 'Grand '], ['Haven', 'Vista', 'Harbor', 'Bridge', 'Field', 'Ridge', 'Plaza']] },
  brick: { e: '🏭', kinds: [0, 1, 1], walls: [[1, '#a5503a'], [1, '#8c4b3b'], [1, '#b4553d'], [1, '#96523f'], [1, '#7a4436'], [1, '#c47a52']], w2: [5, '#d8cfc0'], acc: 2, roofs: [[11, '#4a4f5c'], [11, '#3f3a38'], [11, '#5b4a47']], rt: ['flat', 'gable', 'flat', 'hip'], k: 1, o: 1,
    road: [6, '#55575c'], walk: [5, '#9a968f'], plaza: [5, '#a8a39a'], path: [12, '#7a6a58'], sw: 3, lines: 1, win: [7, 3, 4, 7], fh: 15, F: [3, 6, 2, 3], row: 1, wallP: 0, lm: 'factory', chim: 1, awn: 1,
    names: [['Iron', 'Mill', 'Coal', 'Red', 'Old', 'Smith', 'Ash', 'Black'], ['ford', 'ton', 'bury', 'wick', 'gate', 'field', 'worth']] },
  rustic: { e: '🌾', kinds: [1, 1, 0], walls: [[19, '#7a5234'], [19, '#8b5f3d'], [19, '#6a4a30'], [19, '#9a6e44']], w2: [2, '#5a3a22'], acc: 4, roofs: [[13, '#c8a850'], [13, '#b8963f'], [13, '#d2b55e']], rt: ['hip', 'gable', 'hip'], k: 1, o: 2,
    road: [12, '#8a7355'], walk: [12, '#8a7355'], plaza: [12, '#96805f'], path: [12, '#8a7355'], sw: 0, win: [9, 3, 5, 5], fh: 13, F: [1, 2, 1, 1], row: 0, wallP: 0, lm: 'windmill', chim: 1,
    names: [['Oak', 'Hay', 'Barley', 'Willow', 'Honey', 'Apple', 'Clover', 'Fox'], [' Hollow', ' Farm', 'stead', 'brook', 'meadow', ' Green', 'wood']] },
  tropic: { e: '🛖', kinds: [1, 1, 0], walls: [[2, '#b98b5b'], [2, '#a47b52'], [2, '#caa470'], [2, '#8f6a44']], w2: [2, '#6e4a2e'], acc: 4, roofs: [[13, '#9c9a52'], [13, '#b0a060'], [13, '#8a8c48']], rt: ['hip'], k: 1.3, o: 2,
    road: [13, '#d8c898'], walk: [2, '#a47b52'], plaza: [13, '#d8c898'], path: [13, '#d8c898'], sw: 0, win: [8, 3, 5, 5], fh: 13, F: [1, 2, 1, 1], row: 0, wallP: 0, lm: 'longhouse', stilt: 7,
    names: [['Kai', 'Lani', 'Moa', 'Palu', 'Tiki', 'Mana', 'Nalu'], ['hana', 'lua', ' Kai', 'nui', 'loa', 'lei', 'kea']] },
};
const ST_LAYOUTS = [['linear', 'green', 'cross', 'organic'], ['grid', 'radial', 'organic', 'cross'], ['grid', 'radial', 'organic', 'mixed']];
const ST_KIND_UI = [[tr('Деревня', 'Village'), '🏡'], [tr('Городок', 'Town'), '🏘️'], [tr('Город', 'City'), '🏙️']];

// SIZE_GW: settlements of every size, in the numbers real countries have them. The sizes of real settlements follow the rank-size rule
// (Zipf 1949; Gabaix 1999: the n-th largest place has about 1/n of the people of the largest), and their places a hierarchy of central
// places (Christaller 1933): every place of an order serves the places of the order below round it. Here the transport principle, K = 4,
// which a square lattice holds exactly: of every 2 × 2 cells one is a centre of order 1, of every 4 × 4 one of order 2, 8 × 8 order 3,
// 16 × 16 order 4, each the centre of one of its four blocks of the order below: the one on the best land (Settle.region). A cell of order 0 holds a hamlet, a village or nothing, order 1 a town, order 2
// and up a city (worlds before SIZE_GW rolled a village, a town or a city for every cell alike: 20 % of the land was cities of one size).
// The land may still make a place smaller (geoSite), never larger. Next to home the old dice stay: there is something to walk to.
const SIZE_GW = 90;
const ST_ORD = 4;    // the highest order: one centre per 16 × 16 cells (5.12 km, the region chunk of 30_lv.js)
const ST_TOL = [10, 16, 22];   // how far (blocks) the land may lie from the level of a place and still be levelled for it: a village, a town, a city (34_vill.js, 34_weave.js)
// TOWN_LAND_GW: a town takes the land its place offers. A cell of the lattice holds one place, and a city fills its cell (a disc of up to
// 712 cells and a skirt of 96 in a half cell of 800) where a town used 336 to 484 of the 600 and more the cell would give it. When the
// houses got the room people need (ROOMY_GW, 49_dwell.js: lots of 28 × 27 cells and up) the same ground held 43 % fewer residents, and
// the towns were to get more land for them. So the size of a town is tried from the largest down (TOWN_LAND: 1.35, 1.18 and 1 times the
// size its dice give) and the first the land takes stands: the flat share of its ground (ST_LVL), the water, the levels of the places
// beside it (LVL_GW) refuse a size as they refuse a spot. The last size is the one a town had before, so no town is lost to the rule;
// the first keeps the largest town under the largest city. A village reaches as far as its cell lets it already (vilR),
// a city has no more land in its cell to take. Measured on 12 worlds of 9 cells (tools/townland.test.mjs): the 19 towns of world
// version 114 had 1091 residents (1784 before the roomy houses), the 22 of this rule 2314; all places 3047 → 4245 (4677 before).
const TOWN_LAND_GW = 117;
const TOWN_LAND = [1.35, 1.18, 1], ST_ONE = [1];
const ST_LVL = .45;   // SIZE_GW: a site must have this share of its ground within ST_TOL of its level (the places on less came out with next to no houses)
const ST_JIT = 2;    // how much the hash of a cell weighs against the land when a centre is chosen (the land counts 0 to 11.5)
const ST_HAM = .5;   // of the cells of order 0 that hold anything, the share of hamlets (the rest are villages)
// The ground records of settlements (Vill s.vg, Weave s.wv): pure functions of the seed and the cell, 60-200 KB each and 30-160 ms to make.
// They were kept for every settlement a thread had ever sampled, so a long flight or the far map only added to them (tens of MB an hour on
// the page and in each worker). Above n records, one that nothing has read for age seconds and that has no built plan is let go: it is
// made again, the same, if the place is asked once more. Bounded by what is in use now, not by where the player has been.
// A thread that makes the far tiles of a long view reads every settlement of the view inside that age (a phone at quality 13.5: 1,092
// records, 31 MB in its one worker), so the records also have a weight to stay under: part of what the thread may hold for the land
// (Mem.share). Over it the records read longest ago go first, down to `low` of it, whatever their age.
const ST_KEEP = { n: 48, age: 90, part: .15, low: .7 };
const ST_REC = 2;   // the ground records of the cells this far around the player's cell are asked of a worker ahead (Settle.warm)
const Settle = {
  on: true, stamp: 0, lru: [], now: 0, pj: null, late: 0, spy: null,   // pj: the plan under way (step); late: plans brought to their end inside a frame
  // SIZE_GW: the orders of the cells of a region (2^ST_ORD cells a side: the R chunk of 30_lv.js), a record made once per world. It reads
  // only the macro field of the sea inside its own region (Terr.geoE, 9 points a cell), never the relief. The centre of a block of an order
  // is the centre of one of its four blocks of the order below (so a centre of an order is a centre of every order below it: the nesting
  // of Christaller's K = 4): the one whose ground suits it best, the hash of the cell settling the rest. A big place needs dry land under
  // all of it and does best by the water (a harbour), so what counts for the orders 3 and 4 is the land of the 2 × 2 and 4 × 4 cells round.
  // (the record 'rank' of level R, 30_lv.js: made once a world from the land of its own region alone, shared by every reader)
  region(T, rx, rz) { return Lv.get(T, 'rank', rx, rz); },
  mkRank(T, rx, rz) {
    const N = 1 << ST_ORD, sc = new Float32Array(N * N), ord = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const X0 = (rx * N + i) * ST_G, Z0 = (rz * N + j) * ST_G; let land = 0;
      for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) if (T.geoE(X0 + (a + .5) * ST_G / 3, Z0 + (b + .5) * ST_G / 3) > .004) land++;
      sc[j * N + i] = land;
    }
    // the land of the block of 2^f cells round a cell: its dry share (0-9), and 2.5 more by the water (a coast in the block, most of it dry)
    const val = (c, f) => { const n = 1 << f, i0 = (c % N >> f) << f, j0 = (Math.floor(c / N) >> f) << f; let t = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) t += sc[(j0 + j) * N + i0 + i]; t /= n * n; return t < 8.6 && t >= 5 ? t + 2.5 : t; };
    let cen = null;
    for (let L = 1; L <= ST_ORD; L++) {
      const n = N >> L, nx = new Int32Array(n * n), f = Math.max(0, L - 2);
      for (let bj = 0; bj < n; bj++) for (let bi = 0; bi < n; bi++) {
        let best = -1, bv = -1;
        for (let k = 0; k < 4; k++) { const ci = bi * 2 + (k & 1), cj = bj * 2 + (k >> 1), c = cen ? cen[cj * n * 2 + ci] : cj * N + ci, v = val(c, f) + hash2(rx * N + c % N, rz * N + Math.floor(c / N), T.s + 900 + L) * ST_JIT; if (v > bv) { bv = v; best = c; } }
        nx[bj * n + bi] = best; ord[best] = L;
      }
      cen = nx;
    }
    return { ord, sc };
  },
  // SIZE_GW: the order of a cell as a central place (0-ST_ORD): the highest level of which it is the centre of its block
  order(T, gx, gz) { const N = 1 << ST_ORD, rx = Math.floor(gx / N), rz = Math.floor(gz / N); return this.region(T, rx, rz).ord[(gz - rz * N) * N + gx - rx * N]; },
  // SIZE_GW: what a cell may hold by its hashes alone: [kind (-1 nothing, 0 a village, 1 a town, 2 a city), 1 for a hamlet, the order]
  rank(T, gx, gz) {
    const r = hash2(gx, gz, T.s + 700), near = Math.max(Math.abs(gx - Math.floor(T.lx / 2 / ST_G)), Math.abs(gz - Math.floor(T.lz / 2 / ST_G))) <= 1;
    if (near) { const k = r < .08 ? -1 : r < .4 ? 0 : r < .7 ? 1 : 2; return [k, 0, Math.max(0, k)]; }
    const o = this.order(T, gx, gz); if (o >= 2) return [2, 0, o]; if (o === 1) return [1, 0, 1];
    return r < .28 ? [-1, 0, 0] : [0, hash2(gx, gz, T.s + 713) < ST_HAM ? 1 : 0, 0];
  },
  // ---- where the settlements are: at most one per ST_G cell, entirely inside it ----
  // the cell if this thread has it, else null (nothing is made: who only looks ahead does not plan a region for it)
  known(T, gx, gz) { const M = T._stm; return M && M.get((gx + 32768) * 65536 + (gz + 32768)) || null; },
  cell(T, gx, gz) {
    const M = T._stm || (T._stm = new Map(StShare.pre || [])), k = (gx + 32768) * 65536 + (gz + 32768);   // pre: the cells the page sent with the land (32_land.js)
    let c = M.get(k);
    if (!c) { const q = T.q; T.q = 0; c = { gx, gz, s: this.on ? this.site(T, gx, gz) : null }; T.q = q; T._std = 1; M.set(k, c); c.o = this.copy(c); if (T._stOut) T._stOut.push([k, c.o]); }   // cached: always computed at full detail, whatever scale asked first
    return c;
  },
  // A cell as it was made, for another thread (StShare in 32_land.js): the site is a pure function of the seed and the cell, so a copy made
  // anywhere is the cell itself. Only its own fields: what the game hangs on it later (the plan of the town, which holds its Land) stays here.
  copy(c) { return { gx: c.gx, gz: c.gz, s: c.s ? structuredClone(Object.assign({}, c.s, { plan: null, fr: null })) : null }; },
  // a land is gone (Land.free: leaving the world, a new start screen preview): the plans of its towns hold it (P.L) with all its
  // columns and meshes, so they go too; the list is global, and without this every exit kept a whole old world alive
  trim(T, now) {
    this.now = now; const M = T && T._stm; if (!M) return 0; let n = 0, cut = 0;
    for (const c of M.values()) if (c.s && (c.s.wv || c.s.vg)) n++;
    if (n <= ST_KEEP.n) return 0;
    for (const c of M.values()) { const s = c.s; if (!s || !(s.wv || s.vg) || s.plan) continue; if (s.wt === undefined) s.wt = now; else if (now - s.wt > ST_KEEP.age) { this.shed(T, s); cut++; } }
    return cut;
  },
  // a ground record was made (Vill.make, Weave.make): its weight is taken once and kept in the sum of its terrain (T._gb)
  took(T, s, V) { if (!T) return; const n = Mem.weigh(V, 5, 4000); s.wb = (s.wb || 0) + n; T._gb = (T._gb || 0) + n; },
  shed(T, s) { T._gb = Math.max(0, (T._gb || 0) - (s.wb || 0)); s.wb = 0; s.wv = s.vg = null; s.wt = undefined; },
  // The weight rule of ST_KEEP: over `cap` bytes of records the ones read longest ago are let go, down to ST_KEEP.low of it (so the
  // list is sorted once per many records made, not for each). Never one under a built plan. Only between two pieces of work of a
  // thread: a record is read all through the making of a column or a tile. → how many went
  fit(T, cap) {
    if (!T || !T._stm || (T._gb || 0) <= cap) return 0; const A = []; let cut = 0;
    for (const c of T._stm.values()) { const s = c.s; if (s && (s.wv || s.vg) && !s.plan) A.push(s); }
    A.sort((a, b) => (a.wt || 0) - (b.wt || 0));
    for (const s of A) { if (T._gb <= cap * ST_KEEP.low) break; this.shed(T, s); cut++; }
    return cut;
  },
  // ---- the ground records come from a worker ahead of the player (Facts 'grd', below) ----
  // A record takes 30 to 350 ms to grow, and the first read of the ground inside a settlement grew it on the spot: a walk into a village
  // was a frame of that length (Vill.pad → Vill.make, 855 ms on a phone). It is a fact of the seed like the far ports (Facts, 32_land.js):
  // a worker grows the records of the cells around the player, the nearest first, and the page copies what came. rec: the record of a
  // cell, or null where nothing is levelled by one; put: a worker's answer for the page (the settlement keeps the one it has).
  rec(T, gx, gz) { const s = this.cell(T, gx, gz).s; return !s ? null : s.kind === 0 ? Vill.make(T, s) : Weave.on(T, s) ? Weave.make(T, s) : null; },
  put(T, gx, gz, r, L) {
    const c = T._stm && T._stm.get((gx + 32768) * 65536 + (gz + 32768)), s = c && c.s;
    if (!r) return; Facts.drop('grd', gx, gz, L); if (!s) return;
    if (s.kind === 0) { if (!s.vg) { s.vg = r; this.took(T, s, r); } } else if (!s.wv) { s.wv = r; this.took(T, s, r); }
    s.wt = this.now;
  },   // (the settlement holds it: not kept among the facts; a cell whose record failed stays there as nothing and is not asked again)
  // every frame of the game's land: the settlements of the cells within ST_REC of the player's that have no record are asked for (only
  // cells the page knows: StShare brings them). Beside the player a record is in use (trim keeps it, and one let go is asked for again);
  // farther out it is there before the player is, asked for once on the way and let go by its age.
  // lack: is something of the ground of a box still on its way from a worker: the settlement cell under it, or the ground record of
  // the settlement there (Land.lack: a column of the page waits for it)
  lack(L, x0, z0, x1, z1) {
    const T = L.T, M = T._stm; if (!this.on || !StShare.on) return 0; let w = 0;
    for (let gz = Math.floor(z0 / ST_G); gz <= Math.floor(z1 / ST_G); gz++) for (let gx = Math.floor(x0 / ST_G); gx <= Math.floor(x1 / ST_G); gx++) {
      const c = M && M.get((gx + 32768) * 65536 + (gz + 32768)), s = c && c.s; if (!c) { w = 1; continue; }
      if (!s || s.vg || s.wv || s.kind > 0 && !Weave.on(T, s)) continue;
      if (Facts.get('grd', gx, gz, L) === undefined) w = 1;
    }
    return w;
  },
  warm(L, px, pz) {
    const T = L.T, M = T._stm; if (!M || !this.on) return; const cx = Math.floor(px / ST_G), cz = Math.floor(pz / ST_G), W = T._wa || (T._wa = new Map());
    const wc = T._wc || (T._wc = [1e9, 1e9]); if (cx !== wc[0] || cz !== wc[1]) { wc[0] = cx; wc[1] = cz; for (const [k, c] of W) if (Math.abs(c[0] - cx) > ST_REC || Math.abs(c[1] - cz) > ST_REC) W.delete(k); }
    for (const o of this.wo || (this.wo = (() => { const a = []; for (let dz = -ST_REC; dz <= ST_REC; dz++) for (let dx = -ST_REC; dx <= ST_REC; dx++) a.push([dx, dz]); return a.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1])); })())) {
      const gx = cx + o[0], gz = cz + o[1], k = (gx + 32768) * 65536 + (gz + 32768), c = M.get(k), s = c && c.s, near = Math.abs(o[0]) <= 1 && Math.abs(o[1]) <= 1; if (!s || s.kind > 0 && !Weave.on(T, s)) continue;
      if (s.vg || s.wv) { if (near) s.wt = this.now; continue; }
      if (!near && W.has(k)) continue;
      Facts.get('grd', gx, gz, L); if (!near && Facts.ask.has(Facts.key('grd', gx, gz, L))) W.set(k, [gx, gz]);
    }
  },
  forget(L) { const j = this.pj; if (j && j.L === L && !j.run) { j.s.pj = null; this.pj = null; }   // (a plan under way of that land is dropped with it)
    this.lru = this.lru.filter(s => { if (!s.plan || s.plan.L !== L) return true; s.plan = null; return false; }); },
  at(T, x, z) { const gx = Math.floor(x / ST_G), gz = Math.floor(z / ST_G); let c = T._stl; if (!c || c.gx !== gx || c.gz !== gz) c = T._stl = this.cell(T, gx, gz); return c.s; },
  // settlements whose levelled disc touches the rectangle
  over(T, x0, z0, x1, z1, out) {
    for (let gz = Math.floor(z0 / ST_G); gz <= Math.floor(z1 / ST_G); gz++) for (let gx = Math.floor(x0 / ST_G); gx <= Math.floor(x1 / ST_G); gx++) {
      const s = this.cell(T, gx, gz).s; if (s && s.x + s.R >= x0 && s.x - s.R <= x1 && s.z + s.R >= z0 && s.z - s.R <= z1) out.push(s);
    }
    return out;
  },
  // the most a cell can hold by its hash alone (-1 nothing, 0 a village, 1 a town, 2 a city): the relief may only make it smaller. For code that
  // looks for towns or cities around (35_roads.js) and need not look at the land of the cells that cannot have one
  kmax(T, gx, gz) { if (T.gw >= SIZE_GW) return this.rank(T, gx, gz)[0]; const r = hash2(gx, gz, T.s + 700), near = Math.max(Math.abs(gx - Math.floor(T.lx / 2 / ST_G)), Math.abs(gz - Math.floor(T.lz / 2 / ST_G))) <= 1; return near ? (r < .08 ? -1 : r < .4 ? 0 : r < .7 ? 1 : 2) : (r < .2 ? -1 : r < .55 ? 0 : r < .8 ? 1 : 2); },
  site(T, gx, gz) { return this.geoSite(T, gx, gz); },
  // the radius of a village chosen with R at (x, z): it reaches further along its roads (it levels only what it covers, 34_vill.js),
  // as far as its cell, the home and the home street let it
  vilR(T, gx, gz, x, z, R, ham) { const hx = T.lx / 2, hz = T.lz / 2; return Math.round(Math.max(R, Math.min(R * (ham ? 1.4 : 2), Math.min(x - gx * ST_G, (gx + 1) * ST_G - x, z - gz * ST_G, (gz + 1) * ST_G - z, z > 0 ? z - SLOT - 150 : -130 - z, Math.hypot(x - hx, z - hz) - 260) - VIL_SK - VIL_G))); },
  // LVL_GW: the places of the cells round (gx, gz) that are there before it: the cells in four colours, a lower colour first
  earlier(T, gx, gz) {
    const c = (gx & 1) + 2 * (gz & 1), E = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (((gx + dx) & 1) + 2 * ((gz + dz) & 1) < c) { const s = this.cell(T, gx + dx, gz + dz).s; if (s) E.push(s); }
    return E;
  },
  // what a place holds level round its middle for the road that comes to it, past its radius
  grd(kind) { return kind === 2 ? RD_RING + LVL_BED : 30; },
  // the way a road has between the grounds of two places, and the slope it may take there (the class Roads gives the edge) → [cells, slope]
  lvlWay(ax, az, aR, ak, bx, bz, bR, bk) { return [Math.hypot(ax - bx, az - bz) - aR - this.grd(ak) - bR - this.grd(bk), LVL_K * RD_CLS[ak === 2 && bk === 2 ? (Math.min(aR, bR) >= LVL_BIG ? 4 : 3) : Math.min(ak, bk) + 1].sl]; },
  // the levels a place of the radius R (as dressed) and kind at (x, z) may take beside the places E → [lo, hi], null where none binds
  band(E, x, z, R, kind) {
    let lo = -1e9, hi = 1e9;
    for (const a of E) { const [run, sl] = this.lvlWay(a.x, a.z, a.R, a.kind, x, z, R, kind); if (run >= LVL_FAR) continue; const d = sl * Math.max(0, run); lo = Math.max(lo, a.y - d); hi = Math.min(hi, a.y + d); }
    return lo > -1e9 ? [Math.ceil(lo), Math.floor(hi)] : null;
  },
  // the character of a settlement that has its place: style or culture, layout, name
  dress(T, gx, gz, h, kind, x, z, R, y, geo, ham) {
    {
      const b = T.biome(x, z), C = Cult.pick(T, gx, gz, b, kind, h); if (!C) return null;   // the culture of the region (36_cult.js)
      const style = C.f, cu = C.id;
      let layout = ST_LAYOUTS[kind][Math.floor(h(5) * 4)]; if (style === 'modern' && layout === 'organic') layout = 'grid';
      const st = ST_STYLES[style], seed = (h(7) * 4294967296) | 0, N = cu && CULT_BY[cu].names || st.names;
      // a town grows 12% for its wider streets once its place is chosen; a village reaches further along its roads (it levels only what it
      // covers, 34_vill.js), as far as its cell, the home and the home street let it
      return { gx, gz, x, z, y, R: kind ? Math.round(R * 1.12) : this.vilR(T, gx, gz, x, z, R, ham), kind, b, style, cu, layout, seed, wall: kind > 0 && layout !== 'grid' && h(6) < st.wallP, geo: geo || '',
        name: N[0][Math.floor(h(8) * N[0].length)] + N[1][Math.floor(h(9) * N[1].length)], plan: null };
    }
  },
  // ---- a settlement stands where people would have put it ----
  // GEO_TRY spots of the cell are read for what they offer: a river bank (the river passes along the edge of the town), a sea coast, a lake
  // shore, a mountain valley (the land may be rougher there: the town is levelled into it) or open land. The cell rolls which of these it
  // wants by ST_GEO among the ones it has, then takes the best spot of that kind: by the water, flat, low in its valley.
  // how far north of the home street (its z) a city of the radius Rf and the level y stands at the nearest, for the road from the street
  // to reach the level of its ring within the grade of its class (Terr.mkLink: the same count of steps)
  linkOff(Rf, y) { return ROAD.side0 + 10 - Rf - 8 * (LINK_FA + LINK_RING - 1 + Math.ceil((Math.abs(y - LG) + 2) / LINK_U)); },
  geoSite(T, gx, gz) {
    const h = k => hash2(gx, gz, T.s + 700 + k), hx = T.lx / 2, hz = T.lz / 2, X0 = gx * ST_G, Z0 = gz * ST_G;
    // a cell out in the open sea holds nothing, unless an island lies in it
    const isl = T.isles(X0, Z0, X0 + ST_G, Z0 + ST_G);
    if (!isl.length) { let wet = true; for (let j = 0; j <= 2 && wet; j++) for (let i = 0; i <= 2; i++) if (T.geoE(X0 + i * ST_G / 2, Z0 + j * ST_G / 2) > -.008) { wet = false; break; } if (wet) return null; }
    const near = Math.max(Math.abs(gx - Math.floor(hx / ST_G)), Math.abs(gz - Math.floor(hz / ST_G))) <= 1, r = h(0);
    const RK = T.gw >= SIZE_GW ? this.rank(T, gx, gz) : null;
    let kind = RK ? RK[0] : near ? (r < .08 ? -1 : r < .4 ? 0 : r < .7 ? 1 : 2) : (r < .2 ? -1 : r < .55 ? 0 : r < .8 ? 1 : 2);
    const CEN = RK && RK[2] >= 2 && !near;   // SIZE_GW: a centre of order 2 and up is rare already: it looks harder for its place and no dice makes it smaller
    const E = T.gw >= LVL_GW ? this.earlier(T, gx, gz) : null;
    for (; kind >= 0; kind--) for (const grow of kind === 1 && T.gw >= TOWN_LAND_GW ? TOWN_LAND : ST_ONE) {
      const ham = RK && RK[1] && !kind ? 1 : 0;   // a hamlet: a handful of houses at a crossing or a ford
      const hs = RK && kind === 2 ? (RK[2] >= 3 ? .7 + .3 * h(1) : h(1)) : h(1);   // SIZE_GW: of the cities, the centres of a higher order are the larger ones
      let R = ham ? Math.round(110 + h(1) * 45) : Math.round(([150, 250, 400][kind] + hs * [80, 110, 130][kind]) * (kind ? 1.2 : 1) * grow);
      // a city in one of the two rows of cells the home street runs between is as large as the room between the street's margin and the far
      // side of its cell lets it be (RING_OFF_GW): pushed off the street it reached over the border of its cell, where the land does not know it
      const CR = kind === 2 && T.gw >= RING_OFF_GW; if (CR && (gz === 0 || gz === -1)) R = Math.min(R, Math.floor(((gz ? ST_G - 130 : ST_G - SLOT - 150) - ST_SK - RD_RING - RD_CLS[3].w - RD_CLS[3].sk + HS_BAND - 2) / 2.12));
      // (a town that takes the land of its cell, TOWN_LAND_GW, meets the same two walls: kept off the street by its radius and its skirt, it ends at
      // the far side of its cell. Seed 4067292587 ['town', 'sea'], Haarvoort at 5639,1001 with the radius 648: 49 cells over the border)
      if (kind === 1 && grow > 1 && (gz === 0 || gz === -1)) R = Math.min(R, Math.floor(((gz ? ST_G - 130 : ST_G - SLOT - 150) - ST_SK) / 2.12));
      const Rs = R + ST_SK, C = [], has = {}, bd = (x, z) => E && E.length ? this.band(E, x, z, kind ? Math.round(R * 1.12) : this.vilR(T, gx, gz, x, z, R, ham), kind) : null;
      // how far from its middle the place holds the land beside the home street: a city counts its ring with the earthwork (RING_OFF_GW)
      const Rf = Math.round(R * 1.12), Kh = CR ? Math.max(Rs, Rf + RD_RING + RD_CLS[3].w + RD_CLS[3].sk - HS_BAND) : Rs, lnk = CR && gz === -1 && Math.abs(gx - Math.floor(hx / ST_G)) <= 2;
      for (let tr = 0; tr < (CEN ? ST_CEN_TRY : ST_GEO_TRY); tr++) {
        const x = Math.round(gx * ST_G + Rs + h(2 + tr * 16) * (ST_G - 2 * Rs)); let z = Math.round(gz * ST_G + Rs + h(3 + tr * 16) * (ST_G - 2 * Rs));
        let off = 0; if (z + Kh > -130 && z - Kh < SLOT + 150) { z = gz >= 0 ? SLOT + 150 + Kh : -130 - Kh; off = gz >= 0 ? 64 : -64; }   // keep off the home street
        if (Math.hypot(x - hx, z - hz) < Rs + 260) continue;
        let c = this.look(T, x, z, R, kind, bd(x, z));
        if (CR && off) for (let k = 1; k <= 2 && !c && z + k * off >= gz * ST_G + Rs && z + k * off <= (gz + 1) * ST_G - Rs; k++) c = this.look(T, x, z + k * off, R, kind, bd(x, z + k * off));   // (the land refuses the nearest spot: a little further out)
        if (c && lnk) { const z2 = Math.max(this.linkOff(Rf, c.y), gz * ST_G + Rs); if (z2 < c.z) c = this.look(T, x, z2, R, kind, bd(x, z2)) || c; }   // (room for the road from the street)
        if (c) { C.push(c); has[c.t] = 1; }
        if (tr < 2) for (let k = 0; k < 2; k++) {   // the bank of the nearest river and the nearest coast, if they pass through the cell: the spot pulled there
          const p = T.geoPull(x, z, k, R + (k ? 30 : 60), 900); if (!p || p[0] < gx * ST_G + Rs || p[0] > (gx + 1) * ST_G - Rs || p[1] < gz * ST_G + Rs || p[1] > (gz + 1) * ST_G - Rs) continue;
          if (p[1] + Kh > -130 && p[1] - Kh < SLOT + 150 || Math.hypot(p[0] - hx, p[1] - hz) < Rs + 260) continue;
          const q = this.look(T, p[0], p[1], R, kind, bd(p[0], p[1])); if (q) { C.push(q); has[q.t] = 1; }
        }
        if (tr < 2) {   // a river mouth: pulled to the river's bank and to the coast in turn, the spot settles where the two meet
          let p = T.geoPull(x, z, 1, R + 10, ST_G); for (let it = 0; it < 4 && p; it++) { p = T.geoPull(p[0], p[1], 0, R + 50, ST_G); if (p) p = T.geoPull(p[0], p[1], 1, R + 10, ST_G); }
          if (p && p[0] >= X0 + Rs && p[0] <= X0 + ST_G - Rs && p[1] >= Z0 + Rs && p[1] <= Z0 + ST_G - Rs && !(p[1] + Kh > -130 && p[1] - Kh < SLOT + 150) && Math.hypot(p[0] - hx, p[1] - hz) >= Rs + 260) {
            const q = this.look(T, p[0], p[1], R, kind, bd(p[0], p[1])); if (q) { C.push(q); has[q.t] = 1; }
          }
        }
      }
      for (const I of isl) {   // an island: its middle (the biggest islet of an archipelago), kept inside the cell
        let cx = I.x, cz = I.z, rr = I.r; if (I.sub) for (const q of I.sub) if (q[2] > (rr === I.r ? 0 : rr)) { cx = q[0]; cz = q[1]; rr = q[2]; }
        if (rr < R * .8) continue; cx = Math.round(clamp(cx, X0 + Rs, X0 + ST_G - Rs)); cz = Math.round(clamp(cz, Z0 + Rs, Z0 + ST_G - Rs));
        if (cz + Kh > -130 && cz - Kh < SLOT + 150 || Math.hypot(cx - hx, cz - hz) < Rs + 260) continue;
        const q = this.look(T, cx, cz, R, kind, bd(cx, cz)); if (q) { C.push(q); has[q.t] = 1; }
      }
      if (!C.length) continue;
      let tot = 0; for (const t in ST_GEO) if (has[t]) tot += ST_GEO[t];
      let p = h(10) * tot, want = C[0].t; for (const t in ST_GEO) if (has[t]) { p -= ST_GEO[t]; if (p < 0) { want = t; break; } }
      if (!CEN && (want === 'mount' && h(11) < .4 || want === 'plain' && kind && h(11) < .3)) continue;   // the mountains and the open land away from the water hold fewer and smaller places
      let best = null; for (const c of C) if (c.t === want && (!best || c.sc > best.sc)) best = c;
      const o = this.dress(T, gx, gz, h, kind, best.x, best.z, R, best.y, want, ham); if (o) { o.sea = best.sea; o.isl = best.isl; if (RK) { o.ord = RK[2]; if (ham) o.ham = 1; } return o; }   // sea: on a sea shore (a port), isl: the island it stands on
    }
    return null;
  },
  // what the spot (x, z) offers to a settlement of radius R: { t: river | coast | lake | mount | plain, sc: how good, y: its level } or null
  look(T, x, z, R, kind, bd) {
    const v0 = T.natC(x, z); if (v0 < WL + 1.5 || T.gco < .002) return null; const gtd = T.gtd;
    const m0 = T.m, grw = T.grw, rb = T.grd < 1e8 ? T.geoDist(x, z) - grw : T.geoDist(x, z) - 25, mt = m0 > .2;   // the bank of a river a little further away too (a mouth)
    let lo = v0, hi = v0, sum = v0, n = 1, wet = 0, steep = 0, ws = 0, wl = 0, ring = 0;
    const vs = T.gw >= SIZE_GW ? [] : null;
    for (let i = 1; i < 21; i++) {   // the disc: 8 points half way out, 12 at the edge (a few wet ones are filled: a quay, a harbour)
      const a = i * 2.4, rr = i < 9 ? R * .55 : R, v = T.natC(x + Math.cos(a) * rr, z + Math.sin(a) * rr);
      if (T.m > .2) steep++;
      if (v < WL + 1.5) { wet++; if (i < 9 && wet > 2 || wet > 7) return null; continue; }
      if (v < lo) lo = v; if (v > hi) hi = v; sum += v; n++; if (vs) vs.push(v);
    }
    for (let i = 0; i < 10; i++) {   // the shore around: what lies just outside the town
      const a = i * TAU / 10 + .26, v = T.natC(x + Math.cos(a) * (R + 70), z + Math.sin(a) * (R + 70));
      if (v < WL - .5) { if (T.sea || T.gco < 0) ws++; else wl++; } else ring += v;
    }
    let t = ws >= 2 ? 'coast' : rb > R + 6 && rb < R + 110 ? 'river' : wl >= 3 ? 'lake' : mt || steep > 5 ? 'mount' : 'plain', I = null;
    {   // an island, a river mouth, the head of a bay, a confluence
      I = T.isle(x, z);
      if (I) t = 'island';
      else if (ws >= 2 && rb > R + 6 && rb < R + 160) t = 'mouth';
      else if (ws >= 2) {   // the head of a bay: further out the sea is only a narrow part of the circle around (a straight coast has half of it)
        const f = D => { let k = 0; for (let i = 0; i < 24; i++) { const a = i * TAU / 24; if (T.geoE(x + Math.cos(a) * D, z + Math.sin(a) * D) < 0) k++; } return k / 24; };
        if (Math.min(f(R + 1800), f(R + 3300)) < .3) t = 'bay';
      } else if (t === 'river' && gtd < R + 140) t = 'conf';
    }
    const rel = hi - lo, lim = [34, 44, 56][kind] * (t === 'mount' ? 2.4 : 1);
    let y = Math.max(WL + 4, Math.round(sum / n));
    const flat = y => { let lv = 0; for (const v of vs) if (Math.abs(v - y) <= ST_TOL[kind]) lv++; return lv >= ST_LVL * 20; };
    if (vs && !flat(y)) return null;   // too little ground near its level to build on (wet points count against it)
    // (LVL_GW: within the levels the places beside it leave. The law only takes spots away: a spot is judged at the level of its own land
    // first, and where the law moves that level, at the moved one too. Judged at the moved level alone, a spot the land had refused came
    // back as a village with no ground to build on: seed 1567756680 ['river', 'mount'], Isby at -3677,2454, critic town.empty)
    if (bd) { if (bd[1] < Math.max(bd[0], WL + 4)) return null; const y1 = clamp(y, Math.max(bd[0], WL + 4), bd[1]); if (y1 !== y) { y = y1; if (vs && !flat(y)) return null; } }
    if (rel > lim || t !== 'mount' && (mt || steep)) return null;   // off the mountains a town keeps to land without a mountain in it
    const val = ring && 10 - ws - wl ? ring / (10 - ws - wl) - sum / n : 0;   // how much lower it lies than the land around it (a valley floor)
    const sc = -rel / lim - wet * .06 + (t === 'river' || t === 'conf' ? 1 - Math.abs(rb - R - 40) / 80 : t === 'coast' || t === 'island' ? ws / 10 : t === 'mouth' ? 1 + ws / 10 - Math.abs(rb - R - 40) / 160 : t === 'bay' ? .8 + ws / 10 : t === 'lake' ? wl / 10 : t === 'mount' ? clamp(val / 60, -1, 1) : 0);
    return { x, z, t, sc, y, sea: ws >= 2 ? 1 : 0, isl: I ? I.id : 0 };
  },
  // Terr.at hook: inside a settlement the ground is levelled at s.y (with a smooth skirt around). Returns true when it applied.
  pad(T, x, z, h) {
    T._std = 0; const s = this.at(T, x, z);
    if (T._std) { T._std = 0; T.nat(x, z); }     // looking the cell up for the first time sampled other points: restore the fields of this one
    if (!s) return false;
    const dx = x - s.x, dz = z - s.z, Ro = s.R + ST_SK; if (dx > Ro || dx < -Ro || dz > Ro || dz < -Ro) return false;
    if (s.kind === 0) return Vill.pad(T, s, x, z, h);   // a village levels only where its plan stands (34_vill.js)
    if (s.kind > 0 && T.gw >= WEAVE_GW) return Weave.pad(T, s, x, z, h);   // a town that grew levels only where it stands (34_weave.js)
    const d = Math.sqrt(dx * dx + dz * dz); if (d >= Ro) return false;
    if (d > s.R && h < WL - .5) return false;   // the water around a town stays (its edge is a quay, not a filled shore)
    const w = d <= s.R ? 1 : 1 - sstep(s.R, Ro, d);
    T.flat = w > .5 ? w : 0; T.h = w >= 1 ? s.y : h + (s.y - h) * w; if (w > .97) T.sand = 0;
    return true;
  },
  label(T, x, z) { const s = this.at(T, x, z); if (!s || Math.hypot(x - s.x, z - s.z) >= s.R) return ''; const sh = s.plan && Venue.at(s.plan, x, z), gg = !sh && s.plan && Garage.at(s.plan, x, z); if (gg) return tr('🅿️ Многоэтажная парковка · {0## этаж|# этажа|# этажей|# этажа}', '🅿️ Multi-storey car park · {0## level|# levels}', gg.K + 1); return sh ? Venue.name(sh.kind) + ' · ' + Venue.hours(sh.kind) : ST_KIND_UI[s.kind][1] + ' ' + ST_KIND_UI[s.kind][0] + ' ' + s.name + (s.cu ? ' ' + CULT_BY[s.cu].e : '') + (s.plan && s.plan.zoneAt ? ' · ' + (q => q.e + ' ' + q.nm)(Urban.at(s.plan, x, z)) : ''); },

  // ---- the plan ----
  // the way out of a door: four cells before it, two wider than the door on each side [x0, z0, x1, z1]
  doorRect(v) {
    const s = 4, w = (v.dw || 3) + 4, cs = Math.cos(v.door), sn = Math.sin(v.door);
    const mx = (v.x0 + v.x1) / 2, mz = (v.z0 + v.z1) / 2, fx = mx + cs * (v.x1 - v.x0) / 2, fz = mz + sn * (v.z1 - v.z0) / 2;
    const ax = fx + cs * (s / 2), az = fz + sn * (s / 2), dx = Math.abs(cs) * s / 2 + Math.abs(sn) * w / 2, dz = Math.abs(sn) * s / 2 + Math.abs(cs) * w / 2;
    return [Math.floor(ax - dx), Math.floor(az - dz), Math.ceil(ax + dx), Math.ceil(az + dz)];
  },
  // RULE: the plan of a settlement is made in steps. Its one body is a generator (planG) that stops between its stages (the streets, the
  // roads that come in, every lot); `plan` runs it to its end at once (a worker, a tool, whoever cannot go on without the plan), `step`
  // runs it for a few milliseconds (the page: a job of the land's queue, Land.townAsk, asked for before the player is there), `ready`
  // gives the plan only when it is whole. One code path, so a plan made in steps is the plan made at once by construction
  // (tools/townplan.test.mjs). Up to build 569 the frame that first asked for a town made its plan whole: 0.1..0.8 s of one frame.
  //  · A plan under way is not a plan: between the steps s.plan is empty and the half-made plan waits on its job (s.pj.P), so nobody
  //    reads a town without its houses. While a step runs s.plan is the half-made plan, as the stages themselves expect.
  //  · One plan is under way at a time (Settle.pj): the stages share the tables of the modules they call, and a plan asked for at once
  //    while another waits first brings that one to its end.
  // What this is built on: a long task cut into pieces that give the thread back (web.dev "Optimize long tasks"), the pieces of one
  // function kept as a generator ("Using generators to split work", C. Bell 2022), the budget of a frame owned by the one queue (29_jobs.js).
  plan(L, s) { if (!s.plan) this.step(L, s, Infinity); return s.plan; },
  // the plan when it is whole, else null: nothing is made
  ready(s) { return s.pj ? null : s.plan; },
  // the settlement the column X0, Z0 is made from (keep, draw: the one of its cell, where its square reaches the column) while its
  // plan is not whole, else null: who makes columns inside a frame waits for that plan first (Land.jmake, Walk.arriving)
  owed(T, X0, Z0) { const s = this.at(T, X0, Z0); return s && !s.plan && s.x + s.R >= X0 && s.x - s.R <= X0 + 15 && s.z + s.R >= Z0 && s.z - s.R <= Z0 + 15 ? s : null; },
  // the settlement a far tile built here (Land.lodOne: X0, Z0, its size and step) would have its plan made for: one over the tile
  // without a whole plan and without a far record the tile can be drawn from, else null
  farOwed(L, X0, Z0, size, step) {
    const T = L.T, far = this.farOk(X0, Z0, step);
    for (const s of this.over(T, X0 - step, Z0 - step, X0 + size + step, Z0 + size + step, [])) if (!s.plan && !(far && (s.fr && s.fr.pal === L.pal || T._fr && T._fr.has(this.fkey(s))))) return s;
    return null;
  },
  // RULE: inside a frame nobody makes a plan. A system of the frame that works with the settlement round the player asks `soon`: the
  // plan when it is whole; else, inside a frame (Land.fr), the plan is asked of the land's queue, due now, and the answer is null: the
  // system has no town this frame and comes again the next. Outside a frame (a tool, a test, a worker) the plan is made at once, as
  // ever. Settle.late counts the plans that were still brought to their end inside a frame (Settle.spy names who asked): the number
  // a walk into a town keeps at 0 (tools/townwalk.test.mjs).
  soon(L, s) { if (s.plan) return s.plan; if (!this.fr() || !L.townAsk || s.pj && s.pj.run) return this.plan(L, s); L.townAsk(s, 0); return null; },
  fr() { return typeof Land !== 'undefined' && Land.fr; },   // inside a frame of the game (a tool may load the settlements without the land)
  // make the plan for ms milliseconds, at least one stage → true when it is whole
  step(L, s, ms) {
    if (s.plan) return true;   // (whole, or asked for from inside its own step: the stages read their half-made plan)
    const U = this.pj;
    if (ms === Infinity && this.fr() && !(U && U.run)) { this.late++; if (this.spy) this.spy(s); }
    if (U && U.run) ms = Infinity;   // asked for from inside a step of another plan (a stage reads its neighbour): made here, whole
    else if (U && U.s !== s) { if (ms !== Infinity) return this.step(U.L, U.s, ms), false; this.step(U.L, U.s, Infinity); }   // another plan waits half-made: the time goes to it first
    const j = s.pj || (s.pj = { s, L, g: this.planG(L, s), P: null, run: 0, n: 0, at: '' });
    if (!this.pj) this.pj = j;
    const t0 = now(), T = L.T, q0 = T.q, cut = j.n > 0; let r, ok = false;
    s.plan = j.P; j.run++; if (cut) T.q = j.q;   // (the scale of the terrain is the plan's own between its steps, and the frame's own outside them)
    try { do { r = j.g.next(); j.n++; j.at = r.value; } while (!r.done && now() - t0 < ms); ok = true; }
    finally { j.run--; if (!ok || r.done) { s.pj = null; if (this.pj === j) this.pj = null; } }   // (a stage that threw leaves what it made, as before: the fault is reported once, not every frame)
    if (r.done) { if (cut) T.q = q0; return true; }
    j.P = s.plan; s.plan = null; j.q = T.q; T.q = q0; return false;
  },
  *planG(L, s) {
    const { ROAD, WALK, PLAZA, LINE, PATH, FIELD, FIELD2, PARK, WATER, YARD, BLD } = SM;
    const R = s.R, S = 2 * R + 1, m = new Uint8Array(S * S), rnd = RNG(s.seed), st0 = ST_STYLES[s.style], c = R, kind = s.kind, B = L.B;
    // The grammar of 36_arch.js: the character of a town is its regional culture with its own genes (36_cult.js); a settlement made
    // without one (a test) draws one variant of its style (Arch.force fixes it)
    const GV = Arch.G[s.style], GA = s.cu ? Cult.make(s) : GV[Math.min(GV.length - 1, Arch.force != null ? Arch.force : (hash2(s.seed & 65535, 5, 77) * GV.length) | 0)], st = tallSt(Object.assign({}, st0, GA.st, { A: GA }));
    const WVON = kind > 0 && ((L.opt || 0).gw | 0) >= WEAVE_GW;   // a town that grew (34_weave.js): its streets from the land, the roads and its history, no round wall
    const FACED = ((L.opt || 0).gw | 0) >= FACE_GW;   // a lot faces what a person walks on, a door into a volume of its own building stays (FACE_GW)
    const URB = kind > 0;   // a planned town: districts, offices, car parks of the residents (37_urban.js)
    const Re = R - 10, Rb = s.wall && !WVON ? Re - 14 : Re - 2, ox = s.x - R, oz = s.z - R, id = p => L.bid(p[0], p[1]);
    const snow = s.b === 1, dry = s.b === 2 || s.b === 6;
    const I = {
      walls: (st.A.walls || st.walls).map(id), w2: id(st.w2), roofs: st.roofs.map(id), road: madeId(L, id(st.road)), walk: madeId(L, id(st.walk)), plaza: madeId(L, id(st.plaza)), path: madeId(L, id(st.path)), line: B.line,
      glass: L.bid(MAT.glass, '#bfe3f2'), lit: B.glow, floor: L.bid(MAT.wood, '#a47b52'), slab: L.bid(MAT.concrete, '#b9b6ae'), stone: L.bid(MAT.stone, '#9a968f'), dark: L.bid(MAT.metal, '#3a3a40'),
      soil: L.bid(MAT.dirt, '#6e5238'), flowers: B.flower, wheat: L.bid(MAT.leaves, '#d8b84a'), veg: L.bid(MAT.leaves, '#4f9a3c'), lodWheat: L.bid(MAT.plain, '#cdb04a'), lodVeg: L.bid(MAT.plain, '#6f9a3c'), lodGlass: L.bid(MAT.plain, '#5f7f9c'),
      park: snow ? B.snow : dry ? B.bg[s.b] : L.bid(MAT.grass, '#58b04a'), red: L.bid(MAT.plain, '#b8372c'), gold: L.bid(MAT.metal, '#d8b040'), white: L.bid(MAT.plain, '#f4f1e8'), hay: L.bid(MAT.sand, '#d8b84a'),
      tints: ['#7fb0d0', '#6fa8a0', '#8090a8', '#a0c4d8', '#5a7890'].map(h => L.bid(MAT.glass, h)), teal: L.bid(MAT.tile, '#2f9a9a'), water: B.water, dark2: L.bid(MAT.wood, '#4a3324'),
      awn: ['#d8443c', '#3a7fa8', '#3e8948', '#e8a030', '#f4f1ea'].map(h => L.bid(MAT.fabric, h)), wallC: st.wallC ? id(st.wallC) : 0, leaf: snow ? B.snowleaf : B.leaf[0],
    };
    const P = s.plan = { m, S, ox, oz, y: s.y, bld: [], boxes: [], trees: [], grid: new Map(), I, sf: new Uint16Array(16), lf: new Uint16Array(16), wallR: s.wall && !WVON ? Re - 4 : 0, bx: Math.floor(ox / 32) * 32, bz: Math.floor(oz / 32) * 32, L, shops: [], parking: [], grow: [], parks: [], homes: [], seats: [], play: [], sw: 0, ug: kind > 0 && typeof Under !== 'undefined' ? Math.max(1, (L.opt || 0).gw | 0) : 0 };   // ug: tunnels, manholes and basements under a town (35_under.js), the world version (its gates above the floor)   // play: things on playgrounds { x, z, k: sand / swing / slide }   // homes: doors of the houses; seats: places on benches { x, z, yaw }   // bx, bz: origin of the 32-cell index buckets, aligned with the world's columns and tiles
    P.neon = typeof Neon !== 'undefined' && Neon.on(L) ? Neon.town(GA, s.style, kind) : 0;   // how electric its streets are: the lit signs of its venues (19_neon.js)
    P.sf[ROAD] = I.road; P.sf[WALK] = I.walk; P.sf[PLAZA] = I.plaza; P.sf[LINE] = I.line; P.sf[PATH] = I.path; P.sf[FIELD] = I.soil; P.sf[FIELD2] = I.soil; P.sf[PARK] = I.park; P.sf[SM.LOT] = I.road;
    P.lf.set(P.sf); P.lf[LINE] = I.road; P.lf[FIELD] = I.lodWheat; P.lf[FIELD2] = I.lodVeg; P.lf[WATER] = B.water;
    // a village grows along its streets from the land and the roads that come in (34_vill.js), a town grows from its history (34_weave.js); "inside" is where its pad is level
    const V = kind === 0 ? Vill.make(L.T, s) : null, WV = WVON ? Weave.make(L.T, s) : null, VD = V || WV;   // VD: a plan with a distance field (the levelled ground)
    yield 'grown';
    const disc = VD ? (x, z, r) => (x - c) * (x - c) + (z - c) * (z - c) <= r * r && Vill.d(VD, ox + x, oz + z) <= -3 : (x, z, r) => (x - c) * (x - c) + (z - c) * (z - c) <= r * r;
    const onRd = VD ? (x, z) => (x - c) * (x - c) + (z - c) * (z - c) <= Re * Re && Vill.d(VD, ox + x, oz + z) <= 0 : (x, z) => disc(x, z, Re);   // a street or a path may run to the very edge of the level ground
    // every street has a profile of lanes (Street, at the end of this file); RW are the half widths of its main street, street and lane
    const SP = Street.set(kind, (L.opt || 0).gw | 0);
    const RW = SP.slice(0, 3).map(p => p.w),
      blvd = kind > 0 && rnd() < (GA.blvd == null ? .88 : GA.blvd), stTrees = [],   // blvd: the main streets of this town are lined with trees
      SW = kind === 0 ? 0 : st.sw ? (kind === 1 ? 2 : st.sw + 1) : 0, SF = kind === 0 ? PATH : ROAD, lamps = [], benches = [], stops = [], streets = [], segs = [];   // segs: every piece of street [ax, az, bx, bz, half width, sidewalk], for the lots along it
    P.sg = segs;   // kept: the navigator's streets (73_navi.js)
    P.sqp = WV ? WV.sq : 0;   // the square is the walker's: a street goes round it (a town that grew, 34_weave.js SQP_GW); the car nets keep off its paving. Kept: the square itself (Weave: x, z, t, r, w, d, a)
    // own[cell] — the street (profile id) whose asphalt the cell is, 65535 where two streets meet; cp: a profile of its own for a new street; old: the
    // side streets of the old centre are narrow lanes, one-way by the culture's share (STR_OW), both ways where a one-way lane would lead nowhere
    let sid = 0, cur = 0, oldOn = kind > 0 && s.layout !== 'grid' && s.layout !== 'radial'; const own = new Uint16Array(S * S), mkL = kind === 0 ? 0 : st.road[0] === MAT.stone || st.road[0] === MAT.concrete ? 2 : 1, cp = p => Object.assign({}, p, { id: ++sid, mk: mkL });   // mk: 2 lines, arrows and bays (asphalt, stone), 1 arrows and bays only (a dirt or sand road)
    const owS = kind > 0 ? clamp((GA.ow != null ? GA.ow : STR_OW[s.style] || 0) * (.6 + hash2(s.seed & 65535, 41, 7) * .7), 0, .95) : 0, oldR = Re * (s.layout === 'mixed' ? .44 : .46);
    const prof = (w, x, z, lvl) => {   // the profile of a new street of half width w (one of RW) starting at (x, z) local
      let k = RW.indexOf(w); if (k < 0) { k = 0; for (let i = 1; i < 3; i++) if (Math.abs(RW[i] - w) < Math.abs(RW[k] - w)) k = i; }
      if (oldOn && Math.hypot(x - c, z - c) < oldR) return cp(SP[lvl || k ? hash2(Math.round(x), Math.round(z), s.seed & 65535 ^ 0x5157) < owS ? 3 : 2 : s.layout === 'mixed' ? 2 : 1]);   // a main street that starts in the old centre is a street there
      return cp(SP[k]);
    };
    // --- streets: thick segments rasterised into the mask ---
    const piece = (ax, az, bx, bz, w, sw, sf) => {
      const e = w + sw + 1, x0 = Math.max(0, Math.floor(Math.min(ax, bx) - e)), x1 = Math.min(S - 1, Math.ceil(Math.max(ax, bx) + e)), z0 = Math.max(0, Math.floor(Math.min(az, bz) - e)), z1 = Math.min(S - 1, Math.ceil(Math.max(az, bz) + e));
      const dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz || 1, len = Math.sqrt(ll), el = (e + 1) * len, sl = Math.abs(dz) > .5;
      for (let z = z0; z <= z1; z++) {
        // a slanted piece: only the cells of the row within e (+1) of its line can be within w + sw of the piece (the bounding box is twice that)
        let xa = x0, xb = x1; if (sl) { const u = ax + (z - az) * dx / dz, h = el / Math.abs(dz); xa = Math.max(x0, Math.floor(u - h)); xb = Math.min(x1, Math.ceil(u + h)); }
        for (let x = xa; x <= xb; x++) {
        const t = clamp(((x - ax) * dx + (z - az) * dz) / ll, 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d > w + sw || !onRd(x, z)) continue;
        const q = z * S + x, v = m[q];
        if (d <= w) { if (v === LINE) m[q] = sf; else if (v !== ROAD && v !== PATH) m[q] = sf; if (own) { const o = own[q]; own[q] = !o || o === cur ? cur : 65535; } }
        else if (v === 0 || v === PARK) m[q] = WALK;
      } }
    };
    const road = (ax, az, bx, bz, w, sw, sf, pf) => {
      const len = Math.hypot(bx - ax, bz - az); if (len < .5) return;
      if (!pf) pf = prof(w, ax, az, 0); w = pf.w; sw = SW ? pf.sw : 0; cur = pf.id;
      const n = Math.abs(bx - ax) < .01 || Math.abs(bz - az) < .01 ? 1 : Math.ceil(len / 40);
      for (let i = 0; i < n; i++) piece(lerp(ax, bx, i / n), lerp(az, bz, i / n), lerp(ax, bx, (i + 1) / n), lerp(az, bz, (i + 1) / n), w, sw, sf);
      if (sw && sf === ROAD && len > 8) streets.push([ax, az, bx, bz, w, len]);
      segs.push([ax, az, bx, bz, w, sw, len, pf]);
      if (kind > 0 && sw) {   // benches at the outer edge of the sidewalk, backs to the houses; a bus stop in the middle of a long avenue
        const nx = -(bz - az) / len, nz = (bx - ax) / len, off = w + Math.max(1, sw - 1.5), hz = Math.abs(bx - ax) >= Math.abs(bz - az), at = (t, sd) => [Math.round(ax + (bx - ax) * t / len + nx * off * sd), Math.round(az + (bz - az) * t / len + nz * off * sd), hz, (hz ? nz * sd : nx * sd) < 0 ? -1 : 1];
        for (let t = 50 + rnd() * 30, i = 0; t < len - 16; t += rnd.int(70, 120), i++) benches.push(at(t, i & 1 ? -1 : 1));
        if (w >= RW[1] && len > 150 && Math.abs(Math.abs(bx - ax) - Math.abs(bz - az)) > len * .5) stops.push(at(len * rnd.range(.35, .65), rnd() < .5 ? 1 : -1));
        else if (w >= RW[0] && len < 20 && rnd() < .12) stops.push(at(len / 2, rnd() < .5 ? 1 : -1));   // winding main streets are drawn in short pieces
      }
      if (blvd && sw && sf === ROAD && w >= RW[1]) { const nx = -(bz - az) / len, nz = (bx - ax) / len, off = w + 1.2; for (let t = 10 + rnd() * 6; t < len - 6; t += 20) for (const sd of [1, -1]) stTrees.push([Math.round(ax + (bx - ax) * t / len + nx * off * sd), Math.round(az + (bz - az) * t / len + nz * off * sd)]); }
      if (kind > 0) { const nx = -(bz - az) / len, nz = (bx - ax) / len, off = w + (sw ? 1.5 : -1); for (let t = 26 + rnd() * 20, i = 0; t < len - 10; t += 62, i++) { const sd = i & 1 ? 1 : -1; lamps.push([Math.round(ax + (bx - ax) * t / len + nx * off * sd), Math.round(az + (bz - az) * t / len + nz * off * sd)]); } }
    };
    const isRoad = (x, z) => { x = Math.round(x); z = Math.round(z); if (x < 0 || z < 0 || x >= S || z >= S) return false; const v = m[z * S + x]; return v === ROAD || v === PATH || v === LINE; };
    // a meandering street: walks from (x, z) in direction a, joins a street it runs into. Returns its points [x, z, a].
    const walk = (x, z, a, len, w, sw, sf, lim, curl, pf, lvl) => {
      const pts = [[x, z, a]], stp = 14;
      if (!pf) pf = prof(w, x, z, lvl); w = pf.w; sw = SW ? pf.sw : 0;
      for (let d = 0, n = 0; d < len; d += stp, n++) {
        a += (rnd() - .5) * curl;
        const nx = x + Math.cos(a) * stp, nz = z + Math.sin(a) * stp;
        if (n >= 2) for (const da of [0, .45, -.45]) { const hx = x + Math.cos(a + da) * (stp + w + 12), hz = z + Math.sin(a + da) * (stp + w + 12); if (isRoad(hx, hz)) { road(x, z, hx, hz, w, sw, sf, pf); return pts; } }
        road(x, z, nx, nz, w, sw, sf, pf); x = nx; z = nz; pts.push([x, z, a]);
        if (!disc(x, z, lim)) break;
      }
      if (pf && pf.ow) Object.assign(pf, Street.two(pf));   // it ends nowhere: a one-way lane there could only be driven in
      return pts;
    };
    const grow = (pts, lvl, max, lim) => {
      if (lvl > max) return;
      for (let i = 2 + rnd.int(0, 3); i < pts.length - 1; i += 7 + rnd.int(0, 3)) {   // the wide streets leave big blocks between them
        const p = pts[i], sd = rnd() < .5 ? 1 : -1;
        for (const k of rnd() < .45 ? [sd, -sd] : [sd]) grow(walk(p[0], p[1], p[2] + k * (Math.PI / 2 + (rnd() - .5) * .5), rnd.range(110, 260) / (lvl * .5 + .5), RW[Math.min(2, lvl)], SW && lvl < 2 ? SW : SW ? SW - 1 : 0, SF, lim, .32, null, lvl), lvl + 1, max, lim);
      }
    };
    const organic = (lim, max) => {
      const a0 = rnd() * TAU, A = walk(c, c, a0, 2 * R, RW[0], SW, SF, lim, .3), Bk = walk(c, c, a0 + Math.PI + (rnd() - .5) * .6, 2 * R, RW[0], SW, SF, lim, .3);
      grow(A, 1, max, lim); grow(Bk, 1, max, lim);
    };
    const fillRect = (x0, z0, x1, z1, v, only) => { for (let z = Math.max(0, z0); z <= Math.min(S - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(S - 1, x1); x++) { const q = z * S + x; if ((only ? m[q] === only - 1 : m[q] === 0) && disc(x, z, Rb)) m[q] = v; } };
    const fillDisc = (cx, cz, r, v, over) => { for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (x >= 0 && z >= 0 && x < S && z < S && Math.hypot(x - cx, z - cz) <= r && (over || m[z * S + x] === 0)) m[z * S + x] = v; };
    const ring = (r, w, sw, sf) => { const n = Math.max(12, Math.round(TAU * r / 22)), pf = cp(SP[Math.max(0, RW.indexOf(w))]); for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; road(c + Math.cos(a) * r, c + Math.sin(a) * r, c + Math.cos(b) * r, c + Math.sin(b) * r, w, sw, sf, pf); } };
    // a street grid; rin > 0 leaves the middle free (for the old core of a "mixed" city)
    const owG = [0, 0];   // one-way streets of the grid so far, along x and along z
    const grid = rin => {
      const lines = () => { const a = []; let p = c - Re + rnd.int(8, 40); while (p < c + Re - 8) { const av = rnd() < .22; a.push([p, av ? RW[0] : RW[1], av ? SW : Math.max(0, SW - 1)]); p += rnd.int(112, 160) * (rnd() < .15 ? 1.5 : 1) + 2 * a[a.length - 1][1]; } return a; };
      const xs = lines(), zs = lines();
      const run = (p, w, sw, vert, others) => {
        const hc = Math.sqrt(Math.max(0, Re * Re - (p - c) * (p - c))); let a = c - hc, b = c + hc;
        if (rnd() < .2 && others.length > 2) { const o = rnd.pick(others)[0]; if (rnd() < .5) a = Math.max(a, o); else b = Math.min(b, o); }
        const segs = []; const hi = rin && Math.abs(p - c) < rin ? Math.sqrt(rin * rin - (p - c) * (p - c)) : 0;
        if (hi) { if (a < c - hi) segs.push([a, c - hi]); if (b > c + hi) segs.push([c + hi, b]); } else segs.push([a, b]);
        // a street near the middle of a grid may be one-way, the next one-way street of the same direction of the grid runs the other way (a pair)
        let pf = null, flip = false;
        pf = cp(SP[w === RW[0] ? 0 : 1]); if (kind > 0 && w !== RW[0] && Math.abs(p - c) < Re * .4 && hash2(p, vert ? 1 : 2, s.seed & 65535 ^ 0x77) < owS * .6) { pf = cp(SP[4]); flip = !!(owG[vert ? 1 : 0]++ & 1); }
        for (const g of segs) if (g[1] - g[0] > 20) { const u = flip ? g[1] : g[0], v = flip ? g[0] : g[1]; vert ? road(p, u, p, v, w, sw, SF, pf) : road(u, p, v, p, w, sw, SF, pf); }
      };
      for (const l of xs) run(l[0], l[1], l[2], true, zs); for (const l of zs) run(l[0], l[1], l[2], false, xs);   // (a run of the old centre of a grid may be one of a one-way pair, see run)
      if (!rin && rnd() < .4) { const a = rnd() * Math.PI; road(c - Math.cos(a) * Re, c - Math.sin(a) * Re, c + Math.cos(a) * Re, c + Math.sin(a) * Re, RW[0], SW, SF); }   // a diagonal avenue
      if (!rin) {   // the central block becomes a square or a park
        const br = arr => { let a = c - 60, b = c + 60; for (const l of arr) { if (l[0] <= c) a = l[0]; else { b = l[0]; break; } } return [a, b]; }, bx = br(xs), bz = br(zs);
        fillRect(Math.round(bx[0]), Math.round(bz[0]), Math.round(bx[1]), Math.round(bz[1]), s.style === 'modern' || rnd() < .4 ? PARK : PLAZA);
      }
    };
    let plaza = null;   // [x, z, r] of the main square in local coordinates
    const lay = s.layout;
    if (V) plaza = yield* Vill.layG(V, { ox, oz, road, cp, SP, RW, SF, fillDisc, m, S, PARK, WATER, snow, dry, rnd });
    else if (WV) plaza = yield* Weave.layG(WV, { ox, oz, road, cp, SP, RW, SF, m, S, PLAZA, fillDisc, oneWay: q => q.core && q.ends === 3 && hash2(Math.round(q.p[0]), Math.round(q.p[1]), s.seed & 65535 ^ 0x5157) < owS });   // a lane of the old core joined at both ends may be one-way
    else if (lay === 'grid') { grid(0); plaza = [c, c, 20]; }
    else if (lay === 'radial') {
      const rp = rnd.int(26, 40), n0 = rnd.int(5, 8), a0 = rnd() * TAU, stepR = Math.round(rnd.int(84, 110) * 1.35), rings = [];
      fillDisc(c, c, rp, PLAZA, true); plaza = [c, c, rp];
      for (let r = rp + stepR; r < Re - 30; r += stepR) rings.push(r);
      for (const r of rings) ring(r, RW[1], Math.max(0, SW - 1), SF);
      for (let lv = 0, n = n0; lv < 3; lv++, n *= 2) {
        const from = lv === 0 ? rp - 2 : rings.find(r => TAU * r / n > 150); if (from == null) break;
        for (let i = 0; i < n; i++) { if (lv > 0 && !(i & 1)) continue; const a = a0 + i / n * TAU + (rnd() - .5) * (lv ? .06 : .14); road(c + Math.cos(a) * from, c + Math.sin(a) * from, c + Math.cos(a) * Re, c + Math.sin(a) * Re, lv ? RW[1] : RW[0], lv ? Math.max(0, SW - 1) : SW, SF); }
      }
    }
    else if (lay === 'organic') { organic(Re, kind + 1); plaza = [c, c, 0]; }
    else if (lay === 'mixed') { const rin = Math.round(Re * .42); organic(rin - 6, 2); oldOn = false; ring(rin, RW[0], SW, SF); grid(rin); plaza = [c, c, 0]; }
    else if (lay === 'linear') { const a0 = rnd() * TAU, A = walk(c, c, a0, 2 * R, RW[0], 0, SF, Re, .22), Bk = walk(c, c, a0 + Math.PI, 2 * R, RW[0], 0, SF, Re, .22); for (const pts of [A, Bk]) for (let i = 3; i < pts.length - 2; i += 4 + rnd.int(0, 3)) { const p = pts[i]; walk(p[0], p[1], p[2] + (rnd() < .5 ? 1 : -1) * Math.PI / 2, rnd.range(50, 110), RW[2], 0, SF, Re, .2); } plaza = [c, c, 0]; }
    else if (lay === 'green') {
      const rg = rnd.int(26, 40), n = rnd.int(3, 5), a0 = rnd() * TAU; fillDisc(c, c, rg, PARK, true); ring(rg + RW[1] + 1, RW[1], 0, SF);
      for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + (rnd() - .5) * .4; grow(walk(c + Math.cos(a) * (rg + 4), c + Math.sin(a) * (rg + 4), a, 2 * R, RW[0], SW, SF, Re, .25), 2, kind + 1, Re); }
      if (rnd() < .6 && !snow && !dry) fillDisc(c + rnd.int(-6, 6), c + rnd.int(-6, 6), rg * .45, WATER, true);
      plaza = [c, c, -rg];
    }
    else { const a0 = rnd() * TAU; for (let i = 0; i < 4; i++) grow(walk(c, c, a0 + i * Math.PI / 2 + (rnd() - .5) * .3, 2 * R, RW[0], SW, SF, Re, .2), 2, kind + 1, Re); plaza = [c, c, 0]; }
    yield 'streets';
    if (plaza[2] === 0) { const rp = kind === 0 ? rnd.int(10, 16) : rnd.int(18, 30); fillDisc(c, c, rp, kind === 0 ? PATH : PLAZA, true); plaza[2] = rp; }

    // --- the roads of the network (35_roads.js) come in at the edge and run on as streets towards the square until they
    //     meet a street of the plan: a motorway becomes a main street, a road a side street, a track a lane ---
    if (typeof Roads !== 'undefined' && !VD) for (const e of Roads.into(L.T, s)) {   // (a village or a town that grew brought them in itself)
      const dx = s.x - e.x, dz = s.z - e.z, d = Math.hypot(dx, dz) || 1, r0 = Re - 1, w = kind === 0 ? RW[e.cls > 1 ? 0 : 1] : e.cls > 2 ? RW[0] : e.cls === 2 ? Math.max(RW[1], 6) : RW[2];
      walk(c - dx / d * r0, c - dz / d * r0, Math.atan2(dz, dx), r0 - Math.max(8, Math.abs(plaza[2]) - 2), w, e.cls > 1 ? SW : 0, SF, Re, .1, cp(SP[Math.max(0, RW.indexOf(w))]));
    }
    yield 'roads in';
    // --- a footpath of the network that ends here runs on as a path to the nearest street (straight in, no draw of the town's dice),
    //     then every cell a road, a ramp or a footpath of the network paints is kept: no lot is put over it (Roads.keepG) ---
    if (typeof Roads !== 'undefined' && Roads.ok(L.T)) {
      // (FOOT_IN_GW, 34_weave.js) a town that grew brought its footpaths in itself: the ways lie on its level ground, gate first. Each is
      // painted from its last cell off the ground or in the water (so the path is never cut off) to the first way of the plan it meets
      // (P.fp: the pieces painted, world cells: [ax, az, bx, bz, half width]; the navigator's ways of the town, Navi.tg)
      if (WV && WV.feet) for (const p of WV.feet) {
        const n = (p.length >> 1) - 1, way = (x, z) => { const v = m[Math.round(z) * S + Math.round(x)]; return v === ROAD || v === LINE || v === WALK || v === PLAZA || v === PATH; }; let i0 = 0;
        for (let i = 0; i <= n; i++) { const x = Math.round(p[i * 2] - ox), z = Math.round(p[i * 2 + 1] - oz); if (x < 0 || z < 0 || x >= S || z >= S || !onRd(x, z) || m[z * S + x] === WATER) i0 = i + 1; }
        for (let i = i0; i < n; i++) { const ax = p[i * 2] - ox, az = p[i * 2 + 1] - oz, bx = p[i * 2 + 2] - ox, bz = p[i * 2 + 3] - oz; const end = way(bx, bz); piece(ax, az, bx, bz, 1.5, 0, PATH); (P.fp || (P.fp = [])).push([p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3], 1.5]); if (end) break; }
      }
      else for (const f of Roads.feetInto(L.T, s)) {
        if (VD) {   // straight to the nearest street of the village; only the last unbroken run on its level ground is painted, so the path is never cut off
          let bx = c, bz = c, bd = 1e9; for (const q of VD.st) for (let i = 0; i < q.p.length; i += 2) { const d = Math.hypot(q.p[i] - f.x, q.p[i + 1] - f.z); if (d < bd) { bd = d; bx = q.p[i] - ox; bz = q.p[i + 1] - oz; } }
          const ax = f.x - ox, az = f.z - oz, n = Math.max(1, Math.ceil(bd / 4)); let i0 = 0;
          for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (isRoad(x, z)) break; if (!onRd(Math.round(x), Math.round(z)) || m[Math.round(z) * S + Math.round(x)] === WATER) i0 = i + 1; }
          for (let i = i0; i < n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (isRoad(x, z)) break; piece(x, z, ax + (bx - ax) * (i + 1) / n, az + (bz - az) * (i + 1) / n, 1.5, 0, PATH); }
          continue;
        }
        let x = f.x - ox, z = f.z - oz; const d = Math.hypot(c - x, c - z) || 1, ux = (c - x) / d, uz = (c - z) / d;
        for (let k = 0; k < d - Math.abs(plaza[2]) && !isRoad(x + ux * 5, z + uz * 5) && !isRoad(x + ux * 5 - uz * 3, z + uz * 5 + ux * 3) && !isRoad(x + ux * 5 + uz * 3, z + uz * 5 - ux * 3); k += 4) {
          const q = Math.round(z + uz * 4) * S + Math.round(x + ux * 4); if (m[q] === WATER) break;
          piece(x, z, x + ux * 4, z + uz * 4, 1.5, 0, PATH); x += ux * 4; z += uz * 4;
        }
        if (isRoad(x + ux * 5, z + uz * 5) || isRoad(x + ux * 5 - uz * 3, z + uz * 5 + ux * 3) || isRoad(x + ux * 5 + uz * 3, z + uz * 5 - ux * 3)) piece(x, z, x + ux * 6, z + uz * 6, 1.5, 0, PATH);
      }
yield 'footpaths';
      yield* Roads.keepG(L.T, m, S, ox, oz, SM.KEEP);
      if (typeof Rail !== 'undefined' && Rail.keep) Rail.keep(L.T, m, S, ox, oz, SM.KEEP);
    }

    yield 'roads kept';
    // --- the road from the player's home street (Terr.mkLink) comes in from the +z edge and becomes the main avenue: two lanes, in a town
    //     also a strip for parking along both kerbs. The avenue ends in a one-way roundabout around the central square. Four bus stops
    //     (at the gate and before the square, on both sides) and the parking places along the kerbs are used by the traffic (see Town) ---
    // is the ground under the shelter of a stop free of carriageway (A.stop: what stands on the ground lies 5 cells before the stop and
    // 7 after along its street, on its line and 1 behind) · the place nearest to (x, z) along the street where it is (STOP_KERB_GW)
    const stopOk = (x, z, hz, sg) => { for (let a = -5; a <= 7; a++) for (let d = 0; d <= 1; d++) { const i = hz ? x + a : x + d * sg, j = hz ? z + d * sg : z + a; if (i < 0 || j < 0 || i >= S || j >= S) return false; const v = m[j * S + i]; if (v === ROAD || v === LINE) return false; } return true; };
    const stopAt = (n, ok) => { for (let k = 0; k <= n; k++) for (const a of k ? [-4 * k, 4 * k] : [0]) if (ok(a)) return a; return null; }, KERB = L.T.gw >= STOP_KERB_GW;
    let aveStops = [];
    { const lk = L.T.link; if (lk && lk.s === s) {
      const big = kind > 0, w = big ? 31 : 20, lane = 10, sw = big ? Math.max(SW, 3) : 0, rr = Math.max(Math.abs(plaza[2]) + 9, 24), zo = c + rr, zg = c + Re, n = Math.max(16, Math.round(TAU * rr / 14)); cur = 65535;   // the avenue paints its own lines
      for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; piece(c + Math.cos(a) * rr, c + Math.sin(a) * rr, c + Math.cos(b) * rr, c + Math.sin(b) * rr, 7, sw, SF); }
      for (let z = zo; z < c + R; z += 40) piece(c, z, c, Math.min(c + R, z + 40), w, sw, SF);
      if (big) for (let z = zo + 12; z < zg; z++) { const q = z * S + c; if ((z % 20 + 20) % 20 < 10) { m[q] = LINE; m[q - 1] = LINE; } if ((z % 6 + 6) % 6 < 3) { m[q + 2 * lane - 1] = LINE; m[q - 2 * lane + 1] = LINE; } }
      const zc = zo + 70, zs = zg - 60, off = w + 2, spots = [];
      for (let z of zs - zc > 120 ? [zc, zs] : [zc]) {   // (both stops of a place at one kerb: the bus net knows a stop of the avenue by its z, Town)
        if (KERB) { const z0 = z, a = stopAt(15, a => z0 + a > zo + 30 && z0 + a < zg - 30 && stopOk(c + off, z0 + a, false, 1) && stopOk(c - off, z0 + a, false, -1) && !aveStops.some(b => Math.abs(b[1] - z0 - a) < 80)); if (a === null) continue; z += a; }
        aveStops.push([c + off, z, false, 1], [c - off, z, false, -1]); }
      if (big) for (const sd of [1, -1]) for (let z = zo + 34, last = -1e9; z < zg - 24; z += 4) {
        if (z - last < 40 || aveStops.some(b => Math.abs(b[1] - z) < 80)) continue;
        let ok = true; for (let d = -13; d <= 13 && ok; d++) { const v = m[(z + d) * S + c + sd * (w + 1)]; ok = v !== ROAD && v !== LINE && v !== PATH; }   // no side street here
        if (ok) { spots.push({ x: ox + c + sd * (w - 4.5), z: oz + z, sd }); last = z; }
      }
      P.ave = { x: ox + c, w, rr, lane, bay: big ? w - 5.2 : lane, z0: oz + zo, z1: oz + zg, stops: aveStops.filter(b => b[3] > 0).map(b => oz + b[1]), spots };
    } }

    yield 'avenue';
    // --- buildings: axis-aligned lots pushed up against the nearest street ---
    // What is taken, as the last resat() left it: rp holds the running count of taken cells along each row (rp[z * W1 + x]: cells 0..x-1 of
    // row z), a rectangle is the sum of its rows. resat(1) after a lot is marked finds the changed cells against a copy of m (four at a
    // time) and sums again only the changed rows from their first changed cell: a lot touches a few dozen rows. (Before build 445 it summed a
    // 2D table again from the first changed row and column to the far corner: up to 1700² cells a lot, 0.6 s of the ring of far tiles.)
    // satS: what a lot may face (streets, parks), a summed-area table of m as the last full resat() left it.
    const W1 = S + 1, rp = new Int32Array(S * W1), satS = new Int32Array(W1 * W1), satF = FACED ? new Int32Array(W1 * W1) : null;
    const sh = new Uint8Array(S * S), m32 = m.byteOffset % 4 ? null : new Uint32Array(m.buffer, m.byteOffset, (S * S) >> 2), sh32 = new Uint32Array(sh.buffer, 0, (S * S) >> 2);
    const rpRow = (z, xs) => { let n = rp[z * W1 + xs]; for (let x = xs, q = z * S + xs, o = z * W1 + xs + 1; x < S; x++, q++, o++) { if (m[q]) n++; rp[o] = n; } };
    // (satF, since FACE_GW: the same table of the ways alone, what a lot turns to first: the second pass of resatG)
    const resat = own => {
      if (own && m32 && resat.done) {
        let lo = S * S, hi = -1; for (let i = 0; i < m32.length; i++) if (m32[i] !== sh32[i]) { if (lo > i * 4) lo = i * 4; hi = i * 4 + 3; }
        for (let i = m32.length * 4; i < S * S; i++) if (m[i] !== sh[i]) { if (lo > i) lo = i; hi = i; }
        if (hi < 0) return; if (hi >= S * S) hi = S * S - 1;
        for (let z = Math.floor(lo / S), z1 = Math.floor(hi / S); z <= z1; z++) { const b = z * S; let xs = -1; for (let x = 0; x < S; x++) if (m[b + x] !== sh[b + x]) { xs = x; break; } if (xs >= 0) rpRow(z, xs); }
        sh.set(m.subarray(lo, hi + 1), lo); return;
      }
      runG(resatG(own));
    };
    // all the tables anew, in steps (a step of the plan ends every 256 rows of each table)
    const resatG = function* (own) {
      for (let z = 0; z < S; z++) { rpRow(z, 0); if ((z & 255) === 255) yield 'tables'; }
      sh.set(m); resat.done = 1; if (own) return;
      if (FACED) for (let z = 0; z < S; z++) { fRow(z); if ((z & 255) === 255) yield 'tables'; }
      for (let z = 0; z < S; z++) { sRow(z); if ((z & 255) === 255) yield 'tables'; }
    };
    // (a row of each table is a plain function: a loop in the body of a generator is not compiled as well)
    const fRow = z => { let n = 0; for (let x = 0, q = z * S; x < S; x++, q++) { if (FACE[m[q]]) n++; satF[(z + 1) * W1 + x + 1] = satF[z * W1 + x + 1] + n; } };
    const sRow = z => { for (let x = 0; x < S; x++) satS[(z + 1) * W1 + x + 1] = satS[z * W1 + x + 1] + rp[z * W1 + x + 1]; };
    yield* resatG();
    yield 'tables';
    const cnt = (x0, z0, x1, z1, t) => {
      if (x0 < 0) x0 = 0; if (z0 < 0) z0 = 0; if (x1 >= S) x1 = S - 1; if (z1 >= S) z1 = S - 1; if (x1 < x0 || z1 < z0) return 0;
      if (t) return t[(z1 + 1) * W1 + x1 + 1] - t[z0 * W1 + x1 + 1] - t[(z1 + 1) * W1 + x0] + t[z0 * W1 + x0];
      let n = 0; for (let z = z0; z <= z1; z++) n += rp[z * W1 + x1 + 1] - rp[z * W1 + x0]; return n;
    };
    const free = (x0, z0, x1, z1) => {   // inside the town and no other lot in the way (edges are checked fully, the inside sparsely)
      if (x0 < 0 || z0 < 0 || x1 >= S || z1 >= S || !disc(x0, z0, Rb) || !disc(x1, z0, Rb) || !disc(x0, z1, Rb) || !disc(x1, z1, Rb)) return false;
      for (let x = x0; x <= x1; x++) if (m[z0 * S + x] >= YARD || m[z1 * S + x] >= YARD) return false;
      for (let z = z0; z <= z1; z++) if (m[z * S + x0] >= YARD || m[z * S + x1] >= YARD) return false;
      for (let z = z0 + 6; z < z1; z += 6) for (let x = x0 + 6; x < x1; x += 6) if (m[z * S + x] >= YARD) return false;
      return true;
    };
    const FX = [0, 1, 0, -1], FZ = [-1, 0, 1, 0];
    let satT = satS;   // the table a lot is being placed by (place)
    const strip = (dir, x0, z0, x1, z1, a, b) => dir === 0 ? cnt(x0, z0 - b, x1, z0 - a, satT) : dir === 1 ? cnt(x1 + a, z0, x1 + b, z1, satT) : dir === 2 ? cnt(x0, z1 + a, x1, z1 + b, satT) : cnt(x0 - b, z0, x0 - a, z1, satT);
    // try to put a w×d lot (w along the street) near (px, pz): setback sb from the street, gap g to the neighbours; fr: the way to the street the
    // lot belongs to (a village slot knows it): the front turns only that way, not to whatever lies around in most cells
    const place1 = (px, pz, w, d, sb, g, fr) => {
      let dir = -1, bv = 0;
      for (let k = 0; k < 4; k++) { if (fr && FX[k] * fr[0] + FZ[k] * fr[1] < .6) continue; const sx = k & 1 ? d : w, sz = k & 1 ? w : d, x0 = px - (sx >> 1), z0 = pz - (sz >> 1); if (cnt(x0, z0, x0 + sx - 1, z0 + sz - 1)) continue; const v = strip(k, x0, z0, x0 + sx - 1, z0 + sz - 1, 1, 34); if (v > bv) { bv = v; dir = k; } }
      if (dir < 0) return null;
      const sx = dir & 1 ? d : w, sz = dir & 1 ? w : d; let x0 = px - (sx >> 1), z0 = pz - (sz >> 1);
      if (sb > 8) for (let k = 0; k < sb && strip(dir, x0, z0, x0 + sx - 1, z0 + sz - 1, 1, sb) > 0; k++) { x0 -= FX[dir]; z0 -= FZ[dir]; }   // a deep forecourt: step back from the street first
      for (let k = 0; k < 36 && strip(dir, x0, z0, x0 + sx - 1, z0 + sz - 1, 1, sb + 1) === 0; k++) { x0 += FX[dir]; z0 += FZ[dir]; }
      // the lot with its gap: g to the sides and the back, sb to the street in front
      const fits = (x0, z0) => { const x1 = x0 + sx - 1, z1 = z0 + sz - 1, ex0 = x0 - (dir === 3 ? sb : g), ez0 = z0 - (dir === 0 ? sb : g), ex1 = x1 + (dir === 1 ? sb : g), ez1 = z1 + (dir === 2 ? sb : g); return cnt(x0 - (dir === 3 ? sb : 1), z0 - (dir === 0 ? sb : 1), x1 + (dir === 1 ? sb : 1), z1 + (dir === 2 ? sb : 1)) === 0 && free(ex0, ez0, ex1, ez1); };
      if (!fits(x0, z0)) return null;
      const th = Math.max(4, w >> 1); if (strip(dir, x0, z0, x0 + sx - 1, z0 + sz - 1, sb + 1, sb + th) < .1 * w * th) return null;
      { const ax = dir & 1 ? 0 : -1, az = dir & 1 ? -1 : 0; let k = 0; while (k < 8 && fits(x0 + ax * (k + 1), z0 + az * (k + 1))) k++; if (k < 8) { x0 += ax * k; z0 += az * k; } }   // row houses close up to their neighbour
      return { x0, z0, x1: x0 + sx - 1, z1: z0 + sz - 1, dir };
    };
    // (since FACE_GW a lot is placed by the ways first, the streets, pavements, squares, footpaths and parks before it; one that sees none
    // of them from where it is asked for, a lot in the depth of a block, is placed as before by whatever is taken around it)
    const place = (px, pz, w, d, sb, g, fr) => {
      if (!FACED) return place1(px, pz, w, d, sb, g, fr);
      satT = satF; let r = place1(px, pz, w, d, sb, g, fr); satT = satS; if (r || kind === 0) return r || place1(px, pz, w, d, sb, g, fr);
      // (in the depth of a block: the lot keeps DOOR_SEE cells and two of open ground before its front, its own from now on, so its
      // door has room to come out whatever is built next)
      const ob = DOOR_SEE + 2; r = place1(px, pz, w, d, Math.max(sb, ob), g, fr); if (!r) return null;
      const fx = FX[r.dir], fz = FZ[r.dir], hz = !(r.dir & 1);
      for (let k = 1; k <= ob; k++) for (let u = hz ? r.x0 : r.z0, u1 = hz ? r.x1 : r.z1; u <= u1; u++) { const x = hz ? u : (r.dir === 1 ? r.x1 : r.x0) + fx * k, z = hz ? (r.dir === 2 ? r.z1 : r.z0) + fz * k : u; if (x >= 0 && z >= 0 && x < S && z < S && m[z * S + x] === 0) m[z * S + x] = YARD; }
      return r;
    };
    const mark = (r, yard) => {
      for (let z = r.z0 - yard; z <= r.z1 + yard; z++) for (let x = r.x0 - yard; x <= r.x1 + yard; x++) { if (x < 0 || z < 0 || x >= S || z >= S) continue; const q = z * S + x, ins = x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1; if (ins) m[q] = BLD; else if (m[q] === 0) m[q] = YARD; }
    };
    P.sw = SW;
    const A = this.arch(P, s, st, I, rnd), PX = { P, s, st, I, A, L };
    yield 'grammar';
    if (URB) Urban.zone(P, s, { c, Re, plaza });
    yield 'zones';
    // gw 72: estates (37_estate.js): townhouse communities, suburbs of detached houses, cottage villages, garden partnerships, allotments,
    // kampongs, each laid out at once behind its own gate on the land Weave.grow kept for it (WV.est), before any lot of the town; their lanes are streets of the town (lane level, `lw`: the
    // full width of one, or of an alley without sidewalks)
    if (VD && typeof Estate !== 'undefined' && Estate.on(L)) {
      const lp = al => cp(Object.assign({}, SP[2], al ? { sw: 0 } : {}));
      yield* Estate.placeG(P, s, { A, st, wv: VD, resat, sf: SF,
        lane: (ax, az, bx, bz, al) => road(ax, az, bx, bz, RW[2], al ? 0 : SW ? Math.max(0, SW - 1) : 0, ROAD, lp(al)),   // (asphalt, in a village too: the developer paves them)
        lw: al => 2 * (SP[2].w + (al || !SW ? 0 : SP[2].sw)) + 3,
        clear: (x0, z0, x1, z1) => {   // the streets on the land of an estate are taken up: their asphalt, lamps, benches, trees and pieces
          for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const q = z * S + x; m[q] = 0; if (own) own[q] = 0; }
          const In = (x, z) => x >= x0 - 1 && x <= x1 + 1 && z >= z0 - 1 && z <= z1 + 1;
          for (const list of [lamps, benches, stops, stTrees]) for (let i = list.length - 1; i >= 0; i--) if (In(list[i][0], list[i][1])) list.splice(i, 1);
          P.trees = P.trees.filter(t => !In(t.x - ox, t.z - oz));
          for (let i = segs.length - 1; i >= 0; i--) {   // a piece of street that crosses the land keeps its parts outside it (Liang–Barsky)
            const g = segs[i], dx = g[2] - g[0], dz = g[3] - g[1]; let t0 = 0, t1 = 1, ok = true;
            for (const [p, q] of [[-dx, g[0] - x0], [dx, x1 - g[0]], [-dz, g[1] - z0], [dz, z1 - g[1]]]) { if (p === 0) { if (q < 0) ok = false; continue; } const t = q / p; if (p < 0) { if (t > t1) ok = false; else if (t > t0) t0 = t; } else { if (t < t0) ok = false; else if (t < t1) t1 = t; } }
            if (!ok || t1 <= t0) continue;
            const pt = t => [g[0] + dx * t, g[1] + dz * t], parts = [];
            if (t0 * g[6] > 3) parts.push([0, t0]); if ((1 - t1) * g[6] > 3) parts.push([t1, 1]);
            segs.splice(i, 1, ...parts.map(([a, b]) => { const A = pt(a), B2 = pt(b), h = g.slice(); h[0] = A[0]; h[1] = A[1]; h[2] = B2[0]; h[3] = B2[1]; h[6] = Math.hypot(B2[0] - A[0], B2[1] - A[1]); return h; }));
          }
          for (let i = streets.length - 1; i >= 0; i--) { const g = streets[i]; if (In(g[0], g[1]) && In(g[2], g[3])) streets.splice(i, 1); }
        } });
    }
    yield 'estates';
    // car parks beside the avenue (new towns): a supermarket behind its car park on one side, a public car park on the other. The traffic from the home
    // street turns into their places nose first and leaves them backwards (Town.path), so they are places of the avenue like the ones along the kerb
    let aveM = 0;
    if (P.ave && kind > 0) {
      const a = P.ave, e = a.w + Math.max(SW, 3) + 2, zo = a.z0 - oz, zg = a.z1 - oz, used = [];
      for (const sd of rnd() < .5 ? [1, -1] : [-1, 1]) for (let t = 0; t < 80; t++) {
        const mk = !aveM && t < 50 ? 1 : 0, n = rnd.int(4, 6) + mk, len = n * 12 + 1, z0 = rnd.int(zo + 24, Math.max(zo + 24, zg - 24 - len)), z1 = z0 + len - 1, dep = mk ? 27 + rnd.int(42, 50) : 26;
        if (z1 > zg - 12 || aveStops.some(b => b[1] > z0 - 30 && b[1] < z1 + 30)) continue;
        const x0 = sd > 0 ? c + e : c - e - dep + 1, x1 = x0 + dep - 1, dir = sd > 0 ? 3 : 1; if (!disc(x0 - 2, z0 - 2, Rb) || !disc(x1 + 2, z0 - 2, Rb) || !disc(x0 - 2, z1 + 2, Rb) || !disc(x1 + 2, z1 + 2, Rb)) continue;
        // (a town that grew, since AVE_FREE_GW: no street of its weave runs here. Its streets are one net, and a piece taken out of one parts it: the corner
        // of a market stood on the middle of the street from a highway to the town, and 46 junctions behind it had no way for a car to the rest)
        if (WV && ((L.opt || 0).gw | 0) >= AVE_FREE_GW) { let hit = 0; for (let z = z0 - 3; z <= z1 + 3 && !hit; z++) for (let x = x0 - (sd > 0 ? 0 : 3); x <= x1 + (sd > 0 ? 3 : 0); x++) { const v = m[z * S + x]; if (v === ROAD || v === LINE) { hit = 1; break; } } if (hit) continue; }
        // a side street that ran here ends at the car park now
        for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - (sd > 0 ? 0 : 1); x <= x1 + (sd > 0 ? 1 : 0); x++) m[z * S + x] = 0;
        for (const list of [lamps, benches, stops]) for (let i = list.length - 1; i >= 0; i--) if (list[i][0] >= x0 - 3 && list[i][0] <= x1 + 3 && list[i][1] >= z0 - 3 && list[i][1] <= z1 + 3) list.splice(i, 1);
        if (mk) { const r = sd > 0 ? { x0: x0 + 27, z0, x1, z1, dir } : { x0, z0, x1: x1 - 27, z1, dir }; mark(r, 1); A.market(r, true); aveM = 1; } else A.carpark({ x0, z0, x1, z1, dir });
        const lot = P.parking[P.parking.length - 1]; lot.ave = sd; used.push([z0, z1]);
        a.spots = a.spots.filter(q => q.sd !== sd || q.z - oz < z0 - 18 || q.z - oz > z1 + 18);
        for (const q of lot.stalls) a.spots.push({ x: q.x + .5, z: q.z + .5, sd, dx: Math.abs(q.x + .5 - a.x), lot });
        break;
      }
      resat(1);
    }
    yield 'avenue parks';
    // supermarkets with head-in parking in front of them, and small public car parks
    if (kind > 0 && !st.stilt) for (let i = 0, nm = (kind === 2 ? 2 + (rnd() < .5 ? 1 : 0) : 1) - aveM, np = kind === 2 ? 3 : 1; i < 500 && (nm || np); i++) {
      const a = rnd() * TAU, rr = rnd.range(.22, .8) * Rb, px = Math.round(c + Math.cos(a) * rr), pz = Math.round(c + Math.sin(a) * rr); if (m[pz * S + px] || Math.hypot(px - plaza[0], pz - plaza[1]) < Math.abs(plaza[2]) + 90) continue;   // the middle is kept for the landmark
      if (nm) { const sm = i > 160, bare = i > 320, r = place(px, pz, sm ? rnd.int(58, 70) : rnd.int(72, 92), sm ? rnd.int(42, 50) : rnd.int(50, 62), bare ? 2 : 27, sm ? 1 : 3); if (r) { mark(r, bare ? 1 : 3); A.market(r, !bare); nm--; continue; } }   // no room for a forecourt: the market stands right at the street
      if (np) { const r = place(px, pz, rnd.int(4, 7) * 12 + 1, 26, 0, 1); if (r) { A.carpark(r); np--; } }
    }
    yield 'markets';
    // public institutions with their forecourts (CIVIC); the ones that belong to the main square come after the landmark
    const civic = function* (k) {
      const C = CIVIC[k]; let n = s.ham ? 0 : C.n[kind]; n = (n | 0) + (rnd() < n % 1 ? 1 : 0);   // (a hamlet has no fire house and no school: the village does)
      for (let i = 0; i < 300 && n > 0; i++) {
        const a = rnd() * TAU, rr = rnd.range(kind ? .2 : .05, .8) * Rb, px = Math.round(c + Math.cos(a) * rr), pz = Math.round(c + Math.sin(a) * rr), sm = i > 120 || kind < 2 ? 1 : 0, bare = i > 240;
        if (m[pz * S + px] || Math.hypot(px - plaza[0], pz - plaza[1]) < Math.abs(plaza[2]) + (kind ? 60 : 20)) continue;
        const r = place(px, pz, rnd.int(C.w[0], C.w[1]) - sm * 10, rnd.int(C.d[0], C.d[1]) - sm * 4, bare ? 2 : C.sb, 3); if (r) { mark(r, 3); A.civic(r, k, bare ? 0 : C.sb); n--; resat(1); yield 'civic'; }   // the next one must see this forecourt
      }
    };
    const civics = function* () { resat(1); for (const k in CIVIC) if (!CIVIC[k].mid) yield* civic(k);
      if (typeof Bldg !== 'undefined') yield* Bldg.placeG(P, s, { A, place, mark, resat, c, Re, Rb, plaza }); };   // the rest of the top 100 kinds of buildings (79_bldg.js)
    if (!V) yield* civics();   // (a village builds its houses along the streets first: these take what is left, see below)
    yield 'civic';
    // parks: paths crossing in the middle, a fountain or a pond there, benches around it
    if (kind > 0) for (let i = 0, n = 0; i < 80 && n < (kind === 2 ? 5 : 2); i++) {
      const a = rnd() * TAU, rr = rnd.range(.2, .85) * Rb, w = rnd.int(44, kind === 2 ? 90 : 70), d = rnd.int(44, kind === 2 ? 90 : 70), x0 = Math.round(c + Math.cos(a) * rr - w / 2), z0 = Math.round(c + Math.sin(a) * rr - d / 2);
      if (cnt(x0, z0, x0 + w - 1, z0 + d - 1) || !free(x0, z0, x0 + w - 1, z0 + d - 1)) continue;
      Plaza.park(PX, x0, z0, w, d, n); n++;
    }
    yield 'parks';
    if (URB) yield* Urban.lotsG(P, s, { place, carpark: r => A.carpark(r), garrow: (L.opt.gw | 0) >= GAR_GW ? r => A.garrow(r) : null, segs, m, S, resat });
    yield 'urban lots';
    if (URB) yield* Garage.planG(P, s, { place, A, m, S, segs, resat, clear: (x0, z0, x1, z1) => { for (const list of [lamps, benches, stops]) for (let i = list.length - 1; i >= 0; i--) if (list[i][0] >= x0 && list[i][0] <= x1 && list[i][1] >= z0 && list[i][1] <= z1) list.splice(i, 1); P.trees = P.trees.filter(t => t.x < ox + x0 || t.x > ox + x1 || t.z < oz + z0 || t.z > oz + z1); } });   // multistorey car parks (37_garage.js)
    yield 'garages';
    if (typeof Epoch !== 'undefined' && Epoch.on(L, s)) yield* Epoch.planG(P, s, { c, Re, Rb, plaza, segs, WV, PX, cnt, free });
    yield* resatG();   // the parks are taken: houses will face them like they face a street
    // candidates from the centre outwards, so the middle fills up first (and gets the landmark and the tall houses)
    const rings = []; for (let z = 8; z < S - 8; z += 6) for (let x = 8; x < S - 8; x += 6) { const d = Math.hypot(x - c, z - c); if (d < Rb) (rings[d >> 3] || (rings[d >> 3] = [])).push(x, z); }
    yield 'rings';
    // the landmark first: the nearest free place to the main square
    if (st.lm && !s.ham) lm: for (let ri = 0; ri < rings.length && ri * 8 < plaza[2] + 120; ri++) { const a = rings[ri]; if (a) for (let i = 0; i < a.length; i += 2) { if (m[a[i + 1] * S + a[i]]) continue; const sz = A.lmSize(), r = place(a[i], a[i + 1], sz[0], sz[1], 2, 3); if (r) { mark(r, 3); A.landmark(r); break lm; } } }
    for (const k in CIVIC) if (CIVIC[k].mid && CIVIC[k].n[kind]) cv: for (let ri = 0; ri < rings.length && ri * 8 < Math.abs(plaza[2]) + 170; ri++) { const a = rings[ri]; if (a) for (let i = 0; i < a.length; i += 2) { if (m[a[i + 1] * S + a[i]]) continue; const C = CIVIC[k], r = place(a[i], a[i + 1], C.w[0], C.d[0], C.sb, 3); if (r) { mark(r, 3); A.civic(r, k, 0); break cv; } } }
    yield 'landmark';
    {   // the grammar of the style picks a building type for the zone, the type asks for its lot (36_arch.js)
      const ZN = [[0, .5], [.3, .66], [.38, .72]][kind], lot = (px, pz, o) => {   // o (villages): { z: the zone, sb: a deep front yard, fr: the way to its street }
        if (px < 4 || pz < 4 || px >= S - 4 || pz >= S - 4 || m[pz * S + px]) return null;
        const t = Math.hypot(px - c, pz - c) / Re, zn = URB ? P.zoneAt(px, pz) : null, z0 = t < ZN[0] ? 0 : t < ZN[1] ? 1 : 2;
        const z = o ? o.z : P.ep ? Epoch.band(P, zn, ox + px, oz + pz) : zn ? Urban.band(zn, z0) : z0, q = Arch.next(A.K, st.A, z, rnd, zn && A.K.shopLot ? Urban.shopLot(zn) : undefined);
        if (o && o.sb != null) q.sb = o.sb;
        const fr = o && o.fr || null;
        const r = place(px, pz, q.w, q.d, q.sb, q.g, fr) || place(px, pz, Math.max(q.nw || 20, Math.round(q.w * .62)), Math.max(q.nd || 24, Math.round(q.d * .8)), q.sb, q.g, fr);
        if (r && zn) {   // the quarter decides what the building is for (Urban.shopP, Urban.pick)
          const h0 = P.homes.length, s0 = P.shops.length; P.zone = zn; P.znear = Math.hypot(px - zn.lx, pz - zn.lz) < 75; P.epX = ox + px; P.epZ = oz + pz;
          mark(r, q.g); A.lotB(r, q, z); P.zone = null; P.epX = P.epZ = 0;
          for (let i = h0; i < P.homes.length; i++) { P.homes[i].zn = zn.i; zn.homes++; } for (let i = s0; i < P.shops.length; i++) P.shops[i].zn = zn.i;
        } else if (r) { mark(r, q.g); A.lotB(r, q, z); }
        return r;
      };
      if (V) { Vill.lots(V, { ox, oz, lot, m, S, YARD, PATH }); yield 'village lots'; yield* civics(); } else {
      // first the lots along the streets, from the middle of the town outwards: houses stand shoulder to shoulder and make street walls
      segs.sort((a, b) => Math.hypot((a[0] + a[2]) / 2 - c, (a[1] + a[3]) / 2 - c) - Math.hypot((b[0] + b[2]) / 2 - c, (b[1] + b[3]) / 2 - c));
      for (const [ax, az, bx, bz, w, sw, len] of segs) { const ux = (bx - ax) / len, uz = (bz - az) / len; for (let t = len < 10 ? len / 2 : 4; t < len; t += 9) for (const sd of [1, -1]) { const o = w + sw + 16; lot(Math.round(ax + ux * t - uz * o * sd), Math.round(az + uz * t + ux * o * sd)); } yield 'street lots'; }
      // WVS_GW (34_weave.js): a house stands on a street; the inside of a block is gardens and yards, not houses lost in the grass with no
      // street to them (a town of WEAVE_GW filled every free spot of the levelled ground)
      const FD = WV && ((L.opt || 0).gw | 0) >= WVS_GW ? yield* Weave.frontG(m, S, [ROAD, LINE, WALK, PLAZA]) : null;
      yield 'fronts';
      for (let ri = 0; ri < rings.length; ri++) {
        const a = rings[ri]; if (!a) continue;
        for (let i = 0; i < a.length; i += 2) {
          if (FD && FD[a[i + 1] * S + a[i]] > WV_FRONT) continue;
          lot(a[i] + rnd.int(-2, 2), a[i + 1] + rnd.int(-2, 2));
        }
        yield 'ring lots';
      }
      }
    }
    yield 'lots';
    // --- fields around villages and towns, parks in cities ---
    if (V && !snow && !dry) Vill.fields(V, { ox, oz, m, S, FIELD, FIELD2, ins: (x, z) => disc(x, z, Rb), A, I, rnd });   // strips of field behind the houses
    else if (kind < 2 && !snow && !dry) for (let i = 0, n = 0; i < 90 && n < (kind ? 7 : 5); i++) {
      const a = rnd() * TAU, rr = rnd.range(.45, .92) * Rb, w = rnd.int(50, 110), d = rnd.int(40, 80), x0 = Math.round(c + Math.cos(a) * rr - w / 2), z0 = Math.round(c + Math.sin(a) * rr - d / 2);
      if (cnt(x0 - 2, z0 - 2, x0 + w + 1, z0 + d + 1) || !free(x0 - 2, z0 - 2, x0 + w + 1, z0 + d + 1)) continue;
      const v = rnd() < .6 ? FIELD : FIELD2; fillRect(x0, z0, x0 + w - 1, z0 + d - 1, v); n++;
      for (let z = z0 - 2; z <= z0 + d + 1; z++) for (let x = x0 - 2; x <= x0 + w + 1; x++) if (m[z * S + x] === 0) m[z * S + x] = YARD;
      if (v === FIELD && rnd() < .7) for (let k = 0; k < 3; k++) { const hx = ox + x0 + rnd.int(4, w - 8), hz = oz + z0 + rnd.int(4, d - 8); A.box(hx, 0, hz, hx + 4, 3, hz + 3, I.hay); }
      else if (rnd() < .5) A.fence(x0 - 1, z0 - 1, x0 + w, z0 + d, -1);
    }
    yield 'fields';
    // --- the square: a fountain, a well, a statue, an old tree, market stalls ---
    Plaza.square(PX, plaza, kind);
    yield 'square';
    // --- trees: in parks, gardens and leftover corners ---
    const near = (x, z, v, r) => m[z * S + x - r] === v || m[z * S + x + r] === v || m[(z - r) * S + x] === v || m[(z + r) * S + x] === v;
    for (let i = 0, n = Math.round(S * S / (kind === 2 ? 900 : 650)); i < n; i++) {
      const x = rnd.int(12, S - 13), z = rnd.int(12, S - 13), v = m[z * S + x]; if (!disc(x, z, Rb - 2)) continue;
      if (v === PARK ? false : v === YARD ? rnd() < .25 && !near(x, z, BLD, 5) && !near(x, z, FIELD, 3) && !near(x, z, FIELD2, 3) : v === 0 ? rnd() < .4 && !near(x, z, ROAD, 3) && !near(x, z, PATH, 3) && !near(x, z, BLD, 5) : false)
        P.trees.push({ x: ox + x, z: oz + z, y: s.y, H: v === PARK ? rnd.int(16, 30) : rnd.int(12, 22), k: rnd.int(0, 4), seed: (s.seed ^ Math.imul(i + 1, 83492791)) | 0, b: s.b, palm: s.b === 2 || (s.b === 3 && rnd() < .6) ? 1 : 0 });
    }
    yield 'trees';
    // --- zebra crossings: where a street with sidewalks runs into another one, a few steps before the junction; one more in the middle of a long block ---
    // (painted with the centre line colour over the road; P.zeb = [x, z, ux, uz, half width] is what the walkers' routes look for, see 77_folk.js)
    P.zeb = []; let bit = 0;
    for (const [ax, az, bx, bz, w, len] of streets) {
      const ux = (bx - ax) / len, uz = (bz - az) / len, at = (t, d) => { const x = Math.round(ax + ux * t - uz * d), z = Math.round(az + uz * t + ux * d); return x < 0 || z < 0 || x >= S || z >= S ? 0 : m[z * S + x]; };
      const isRd = v => v === ROAD || v === LINE, jn = t => isRd(at(t, w + 2)) || isRd(at(t, -w - 2));   // the sidewalk is cut by a road: a junction
      let last = -99, was = jn(0), free = 0;
      const put = t => {
        if (t < 6 || t > len - 6 || t - last < 26 || at(t, w + 1) !== WALK || at(t, -w - 1) !== WALK) return; last = t; free = t;
        for (let d = -w; d <= w; d += .5) for (let a = -2; a <= 2; a += .5) { const x = Math.round(ax + ux * (t + a) - uz * d), z = Math.round(az + uz * (t + a) + ux * d), q = z * S + x; if (x >= 0 && z >= 0 && x < S && z < S && isRd(m[q])) m[q] = Math.floor((d + w) / 2) & 1 ? ROAD : LINE; }
        P.zeb.push([ox + ax + ux * t, oz + az + uz * t, ux, uz, w + 1]);
      };
      if (len <= 24) { if (++bit % 6 === 3 && !jn(len / 2)) put(len / 2); continue; }   // a winding street is drawn in short pieces: a crossing on every sixth one
      for (let t = 2; t <= len; t += 2) { const j = jn(t); if (j && !was) put(t - 7); else if (!j && was) put(t + 5); else if (!j && t - free > 150) put(t - 60); if (j) free = t; was = j; }
    }
    yield 'zebras';
    // --- street lamps ---
    const fore = (x, z, pad) => P.grow.some(g => ox + x >= g.fc[0] - pad && ox + x <= g.fc[2] + pad && oz + z >= g.fc[1] - pad && oz + z <= g.fc[3] + pad);   // before the doors of a row of garages: the way of its cars
    const underRd = (x, z, pad) => typeof Roads !== 'undefined' && Roads.on && L.T && Roads.on(L.T, ox + x + .5, oz + z + .5, pad);   // a road of the world over a sidewalk (see Roads.on)
    { const got = [], near = (L, x, z, d) => L.some(q => Math.abs(q[0] - x) + Math.abs(q[1] - z) < d); for (const t of stTrees) { const x = t[0], z = t[1];
      if (x < 3 || z < 3 || x >= S - 3 || z >= S - 3 || m[z * S + x] !== WALK || underRd(x, z, 3) || fore(x, z, 2) || near(got, x, z, 18) || near(lamps, x, z, 6) || near(aveStops, x, z, 26)) continue;
      got.push(t); A.K.tree(ox + x, oz + z, rnd.int(13, 17)); } }
    for (const l of lamps) { const x = l[0], z = l[1]; if (x < 2 || z < 2 || x >= S - 2 || z >= S - 2) continue; const v = m[z * S + x]; if ((v === WALK || v === PLAZA || (!SW && v === 0)) && !underRd(x, z, 2) && !fore(x, z, 2)) A.lamp(ox + x, oz + z); }
    P.stops = [];   // bus stops: { x, z, hz (the street runs along x), sg (the side of the shelter's back: ±1 along the other axis) }
    for (const b of aveStops) { A.stop(ox + b[0], oz + b[1], b[2], b[3]); P.stops.push({ x: ox + b[0], z: oz + b[1], hz: b[2], sg: b[3], ave: 1 }); }
    for (const b of stops) { let x = b[0], z = b[1];
      if (KERB) { const here = a => { const X = b[2] ? x + a : x, Z = b[2] ? z : z + a; return X >= 8 && Z >= 8 && X < S - 8 && Z < S - 8 && m[Z * S + X] === WALK && !fore(X, Z, 5) && stopOk(X, Z, b[2], b[3]); }, a = stopAt(6, here); if (a === null) continue; if (b[2]) x += a; else z += a; }
      if (x < 8 || z < 8 || x >= S - 8 || z >= S - 8 || m[z * S + x] !== WALK || fore(x, z, 5) || P.stops.length >= (kind === 2 ? 8 : 3) || P.stops.some(q => Math.hypot(q.x - ox - x, q.z - oz - z) < 130)) continue; A.stop(ox + x, oz + z, b[2], b[3]); P.stops.push({ x: ox + x, z: oz + z, hz: b[2], sg: b[3] }); }
    for (const b of benches) { const x = b[0], z = b[1]; if (x < 4 || z < 4 || x >= S - 4 || z >= S - 4 || m[z * S + x] !== WALK || fore(x, z, 3)) continue; if (P.stops.some(q => Math.abs(q.x - ox - x) + Math.abs(q.z - oz - z) < 14)) continue; A.bench(ox + x, oz + z, b[2], b[3]); }
    yield 'lamps';
    // --- the one-way lanes that would cut a part of the town off become two-way there (Street.joinG), then the markings. After the
    // buildings: one stands now and then over a joint of two streets, and the net of the town (Urban.net) does not drive through it ---
    if (kind > 0) {
      // the joints of the car net as Urban.net makes them: not across a sidewalk, a square's paving or a building that lies between two pieces
      const sqp = P.sqp && ((L.opt || 0).gw | 0) >= SQP_GW, drv = (x, z) => { const i = Math.round(x - ox), j = Math.round(z - oz); return i >= 0 && j >= 0 && i < S && j < S && Urban.drv(m[j * S + i], sqp); };
      const G = yield* Street.joinG(Urban.ave(P, segs.map(g => [g[0] + ox, g[1] + oz, g[2] + ox, g[3] + oz, g[4], g[7]])), (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az)); for (let k = 0; k <= n; k++) if (!drv(ax + (bx - ax) * k / (n || 1), az + (bz - az) * k / (n || 1))) return false; return true; });
      segs.length = 0; for (const g of G) if (!g[5].av) { const ax = g[0] - ox, az = g[1] - oz, bx = g[2] - ox, bz = g[3] - oz; segs.push([ax, az, bx, bz, g[4], SW ? g[5].sw : 0, Math.hypot(bx - ax, bz - az), g[5]]); }
      yield 'joints';
      Street.paint({ segs, m, S, own, ROAD, LINE });
    }
    yield 'markings';
    if (kind > 0) P.kerb = Street.bays({ P, segs, m, S, own, ROAD, LINE, WALK, LOT: SM.LOT });   // kerb parking bays (Town.lots puts parked cars there)
    yield 'bays';
    if (URB) Urban.finish(P, s, { segs, c });
yield 'urban';
    const eRow = z => { for (let x = 0; x < S; x++) { const q = z * S + x; if (!m[q]) continue; const d = Vill.d(VD, ox + x, oz + z); if (d > 0 || (d > -1 && m[q] !== ROAD && m[q] !== LINE && m[q] !== PATH)) m[q] = 0; } };
    if (VD) for (let z = 0; z < S; z++) { eRow(z); if ((z & 127) === 127) yield 'edge'; }
    yield 'edge';
    yield* A.doorsG();
    if (((L.opt || 0).gw | 0) >= DOORTREE_GW) {
      const rs = [];
      for (const o of P.bld) if (!o.out) for (const v of o.vols) if (v.door >= 0 && !v.lo && v.y0 <= 3) rs.push(Settle.doorRect(v));
      if (rs.length) P.trees = P.trees.filter(t => !rs.some(r => t.x >= r[0] - 1 && t.x <= r[2] + 1 && t.z >= r[1] - 1 && t.z <= r[3] + 1));
    }
    yield 'doors';
    // --- spatial index: 32-cell buckets ---
    const add = (o, x0, z0, x1, z1) => { for (let bz = Math.max(0, z0 - P.bz) >> 5; bz <= Math.max(0, z1 - P.bz) >> 5; bz++) for (let bx = Math.max(0, x0 - P.bx) >> 5; bx <= Math.max(0, x1 - P.bx) >> 5; bx++) { const k = bz * 1024 + bx; let a = P.grid.get(k); if (!a) P.grid.set(k, a = { b: [], x: [], t: [] }); (o.vols ? a.b : o.H ? a.t : a.x).push(o); } };
    for (const b of P.bld) { const m = b.shop ? 10 : 0; add(b, b.x0 - m, b.z0 - m, b.x1 + m, b.z1 + m); }   // a shop reaches out: its terrace and sign stand on the pavement (47_venue.js)
    for (const b of P.boxes) add(b, b[0], b[2], b[3], b[5]);
    for (const t of P.trees) { const r = t.rr || 12; add(t, t.x - r, t.z - r, t.x + r, t.z + r); }
    this.lru.push(s); const keep = typeof Mem !== 'undefined' && Mem.small() ? 8 : 14; while (this.lru.length > keep) this.lru.shift().plan = null;   // a city plan is a few MB: a phone keeps fewer (travelling fast visits one city after another)
    return P;
  },

  // ---- the architect: turns lots into volumes and boxes ----
  arch(P, s, st, I, rnd) {
    const kind = s.kind, ox = P.ox, oz = P.oz, snow = s.b === 1, LIM = LSY - 12 - s.y;
    const box = (x0, y0, z0, x1, y1, z1, id, lod) => { const b = [Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), id, lod ? 1 : 0]; P.boxes.push(b); return b; };
    const vol = (x0, z0, x1, z1, y0, h, o) => Object.assign({ x0, z0, x1, z1, y0, h, fh: st.fh, wl: I.walls[0], w2: I.w2, acc: st.acc, gl: I.glass, lit: I.lit, wp: st.win[0], ww: st.win[1], ws: st.win[2], wh: st.win[3], gs: st.gs || 8, rt: 'flat', rid: I.slab, k: st.k, o: 0, cap: 999, door: -1, dw: 2, dh: 11, gt: null, slab: 1, fl: I.floor, sl: I.slab, lift: 0, gf: 0, par: 1, band: 0, seed: rnd.int(0, 1e6) }, o);
    const fin = typeof Detail !== 'undefined' && Detail.on(P.L.T) ? 2 : 1;   // room round a building for its finish (36_detail.js: a canopy and a landing two cells deep)
    const build = (vols, lmk) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const v of vols) { const o = Math.max(v.o, v.F ? v.F.dp | 0 : 0) + fin + (v.F && v.F.bl && v.F.bk ? BALC.deep : 0);   // (a deck of a balcony: Detail.balcs)
       x0 = Math.min(x0, v.x0 - o); z0 = Math.min(z0, v.z0 - o); x1 = Math.max(x1, v.x1 + o); z1 = Math.max(z1, v.z1 + o); } const b = { x0, z0, x1, z1, vols, lmk: lmk ? 1 : 0, _t: 0 }; P.bld.push(b); return b; };
    const roofId = () => snow && rnd() < .8 ? I.park : I.roofs.length ? rnd.pick(I.roofs) : 0;
    // front side helpers: a point u cells along the front and v cells out of it
    const front = (r, dir, u, v) => dir === 0 ? [r.x0 + u, r.z0 - v] : dir === 1 ? [r.x1 + v, r.z0 + u] : dir === 2 ? [r.x0 + u, r.z1 + v] : [r.x0 - v, r.z0 + u];
    const flen = (r, dir) => dir & 1 ? r.z1 - r.z0 + 1 : r.x1 - r.x0 + 1;
    const W = r => ({ x0: r.x0 + ox, z0: r.z0 + oz, x1: r.x1 + ox, z1: r.z1 + oz, dir: r.dir });   // local lot → world
    const stilts = (r, y0) => { for (const x of [r.x0, (r.x0 + r.x1) >> 1, r.x1]) for (const z of [r.z0, (r.z0 + r.z1) >> 1, r.z1]) box(x, 0, z, x, y0 - 2, z, I.w2); };
    const stairs = (r, dir, y0) => { const len = flen(r, dir), mid = len >> 1; for (let i = 0; i < y0; i++) { const a = front(r, dir, mid - 2, i + 1), b = front(r, dir, mid + 2, i + 1); box(a[0], y0 - 1 - i, a[1], b[0], y0 - 1 - i, b[1], I.floor); } };
    const A = {
      box, gar: { vol, build, front, flen, W },
      // the grammar builds on lot r0 (local cells): q — what Arch.next chose; an arcade in front of the lot becomes a sidewalk
      lotB(r0, q, z) {
        if (P.ep && typeof Epoch !== 'undefined' && Epoch.tower(P, s, this, r0, q, z, rnd)) return;
        const r = W(r0), arc = this.K[q.ty](r0, r, r.dir, z, q.o);
        if (arc) for (let k = 0; k < arc; k++) for (let u = 0; u < flen(r0, r0.dir); u++) { const p = front(r0, r0.dir, u, -k); P.m[p[1] * P.S + p[0]] = SM.WALK; }
      },
      fence(x0, z0, x1, z1, dir, d2) {   // local coordinates; dir — the side with a gate (−1: none), d2 — one more
        const f = I.w2, X0 = x0 + ox, Z0 = z0 + oz, X1 = x1 + ox, Z1 = z1 + oz, mx = (X0 + X1) >> 1, mz = (Z0 + Z1) >> 1;
        const side = (k, a0, a1, fixed, horiz) => { const seg = (a, b) => { if (b >= a) horiz ? box(a, 0, fixed, b, 2, fixed, f) : box(fixed, 0, a, fixed, 2, b, f); }; if (k === dir || k === d2) { const mid = horiz ? mx : mz; seg(a0, mid - 3); seg(mid + 3, a1); } else seg(a0, a1); };
        side(0, X0, X1, Z0, true); side(2, X0, X1, Z1, true); side(3, Z0, Z1, X0, false); side(1, Z0, Z1, X1, false);
      },
      // a bench of five cells; hz — it stands along x; sg — where its back is (±1 on the other axis)
      // (P.seats holds its places in pairs: 2k and 2k + 1 are the two halves of one bench; one person per place, see Folk.claim)
      bench(x, z, hz, sg) {
        for (const d of [-1.5, 1.5]) P.seats.push(hz ? { x: x + d + .5, z: z + .5, yaw: sg > 0 ? Math.PI : 0 } : { x: x + .5, z: z + d + .5, yaw: -sg * Math.PI / 2 });   // two places, a person's width (3 cells) apart
        const fu = st.A && st.A.fur, w = fu === 'stone' ? I.stone : fu === 'modern' ? P.L.bid(MAT.wood, '#b8946a') : I.floor, k = fu === 'stone' ? I.stone : fu === 'modern' ? I.slab : fu === 'wood' || fu === 'rustic' ? I.dark2 : I.dark;
        if (hz) { box(x - 2, 0, z, x - 2, 0, z, k); box(x + 2, 0, z, x + 2, 0, z, k); box(x - 2, 1, z - sg, x + 2, 1, z, w); box(x - 2, 2, z + sg, x + 2, 3, z + sg, w); box(x - 2, 0, z + sg, x - 2, 1, z + sg, k); box(x + 2, 0, z + sg, x + 2, 1, z + sg, k); }
        else { box(x, 0, z - 2, x, 0, z - 2, k); box(x, 0, z + 2, x, 0, z + 2, k); box(x - sg, 1, z - 2, x, 1, z + 2, w); box(x + sg, 2, z - 2, x + sg, 3, z + 2, w); box(x + sg, 0, z - 2, x + sg, 1, z - 2, k); box(x + sg, 0, z + 2, x + sg, 1, z + 2, k); }
      },
      // a bus stop: a glass shelter with a bench and a sign post
      stop(x, z, hz, sg) {
        const k = I.dark, g = I.glass, sign = I.awn[1], p = (a, y0, b, a1, y1, b1, id) => hz ? box(x + a, y0, z + b * sg, x + a1, y1, z + b1 * sg, id) : box(x + b * sg, y0, z + a, x + b1 * sg, y1, z + a1, id);
        p(-5, 0, 1, -5, 11, 1, k); p(5, 0, 1, 5, 11, 1, k); p(-4, 2, 1, 4, 10, 1, g); p(-5, 12, -2, 5, 12, 1, k);   // posts, the glass back, the roof
        p(-3, 1, 0, 3, 1, 0, I.floor); p(-3, 0, 0, -3, 0, 0, k); p(3, 0, 0, 3, 0, 0, k);                           // the bench inside
        p(7, 0, 0, 7, 13, 0, k); p(7, 11, -1, 7, 13, -1, sign);                                                    // the sign
      },
      fountain(x, z, r) {
        for (let dz = -r; dz <= r; dz++) { const h = Math.floor(Math.sqrt(r * r - dz * dz)), q = (r - 1.2) * (r - 1.2) - dz * dz, hi = q >= 0 ? Math.floor(Math.sqrt(q)) : -1; if (hi < 0) { box(x - h, 0, z + dz, x + h, 2, z + dz, I.stone); continue; } box(x - hi, 0, z + dz, x + hi, 1, z + dz, I.water); if (h > hi) { box(x - h, 0, z + dz, x - hi - 1, 2, z + dz, I.stone); box(x + hi + 1, 0, z + dz, x + h, 2, z + dz, I.stone); } }
        box(x - 1, 0, z - 1, x + 1, 5, z + 1, I.stone); box(x - 2, 6, z - 2, x + 2, 6, z + 2, I.stone); box(x, 7, z, x, 9, z, I.water);
      },
      bed(x, z) { box(x - 2, 0, z - 1, x + 2, 0, z + 1, I.soil); for (let dx = -2; dx <= 2; dx++) for (let dz = -1; dz <= 1; dz++) if ((dx + dz) & 1) box(x + dx, 1, z + dz, x + dx, 1, z + dz, I.flowers[(dx + dz * 3 + 12) % I.flowers.length]); },
      lamp(x, z) {
        (P.lamps || (P.lamps = [])).push([x, z]);   // every street lamp of the plan (world cells): tools/gen/town.mjs keeps them off the carriageway
        const fu = st.A && st.A.fur;   // the street furniture of the town's culture
        if (fu) {
          const w = I.dark2, k = I.dark;
          if (fu === 'stone') { box(x, 0, z, x, 3, z, I.stone); box(x - 1, 4, z - 1, x + 1, 4, z + 1, I.stone); box(x, 5, z, x, 6, z, I.lit); box(x - 1, 7, z - 1, x + 1, 7, z + 1, I.stone); box(x, 8, z, x, 8, z, I.stone); }
          else if (fu === 'modern') { const h = lampH(fu, kind); box(x, 0, z, x, h, z, k); box(x - 2, h + 1, z, x + 2, h + 1, z, k); box(x - 2, h, z, x - 1, h, z, I.lit); box(x + 1, h, z, x + 2, h, z, I.lit); }
          else if (fu === 'wood') { const h = lampH(fu, kind); box(x, 0, z, x, h, z, w); box(x - 1, h + 1, z, x + 1, h + 1, z, w); box(x - 1, h - 1, z, x - 1, h, z, I.lit); box(x + 1, h - 1, z, x + 1, h, z, I.lit); box(x - 1, h + 2, z - 1, x + 1, h + 2, z + 1, w); }
          else if (fu === 'rustic') { const h = lampH(fu, kind); box(x, 0, z, x, h, z, w); box(x, h + 1, z, x, h + 1, z, I.lit); box(x - 1, h + 2, z - 1, x + 1, h + 2, z + 1, w); }
          else { const h = lampH('iron', kind); box(x - 1, 0, z - 1, x + 1, 1, z + 1, k); box(x, 2, z, x, h, z, k); box(x, h + 1, z, x, h + 2, z, I.lit); box(x - 1, h + 3, z - 1, x + 1, h + 3, z + 1, k); box(x, h + 4, z, x, h + 4, z, k); if (kind === 2) { box(x - 3, h - 1, z, x + 3, h - 1, z, k); box(x - 3, h - 3, z, x - 3, h - 2, z, I.lit); box(x + 3, h - 3, z, x + 3, h - 2, z, I.lit); } }   // iron
          return;
        }
        if (s.style === 'asian') { box(x, 0, z, x, 3, z, I.stone); box(x - 1, 4, z - 1, x + 1, 4, z + 1, I.stone); box(x, 5, z, x, 6, z, I.lit); box(x - 1, 7, z - 1, x + 1, 7, z + 1, I.stone); return; }
        const tall = s.style === 'modern' || s.style === 'brick', h = tall ? 22 : 15; box(x, 0, z, x, h, z, I.dark);
        if (tall) { box(x - 1, h + 1, z - 1, x + 1, h + 1, z + 1, I.dark); box(x - 1, h, z - 1, x + 1, h, z + 1, I.lit); box(x, h, z, x, h, z, I.dark); } else { box(x, h + 1, z, x, h + 2, z, I.lit); box(x - 1, h + 3, z - 1, x + 1, h + 3, z + 1, I.dark); }
      },
      highrise(r, F, wl, shop) {
        const fh = st.fh, gl = L_glass(I, rnd), acc = rnd.pick([3, 3, 6, 2]), dir = r.dir, vols = [];
        const pod = Math.min(F, rnd.int(1, 3)), v0 = vol(r.x0, r.z0, r.x1, r.z1, 0, pod * fh, { wl, acc: 2, gl, wp: 8, ww: 6, ws: 2, wh: 9, door: dir, dw: 3, gf: 1, par: 2, band: 1 }); vols.push(v0);
        let y = pod * fh, left = F - pod, ins = rnd.int(3, 7), x0 = r.x0, z0 = r.z0, x1 = r.x1, z1 = r.z1;
        const terraces = [];
        while (left > 0 && x1 - x0 > 24 && z1 - z0 > 24) {
          const px0 = x0, pz0 = z0, px1 = x1, pz1 = z1;
          x0 += ins; z0 += ins; x1 -= ins; z1 -= ins; const n = vols.length > 1 ? Math.min(left, rnd.int(2, 6)) : Math.max(1, left - (rnd() < .5 ? rnd.int(2, 6) : 0));
          vols.push(vol(x0, z0, x1, z1, y, n * fh, { wl, acc, gl, wp: 6, ww: 5, ws: 3, wh: 8, par: 2, band: 1 }));
          terraces.push([px0, pz0, px1, pz1, x0, z0, x1, z1, y]);
          y += n * fh; left -= n; ins = rnd.int(3, 6);
        }
        const bd = build(vols), cx = (x0 + x1) >> 1, cz = (z0 + z1) >> 1; if (shop) this.shop(bd, v0, dir, Venue.pick(P, s, rnd)); { const d = front(v0, dir, (flen(v0, dir) >> 1) + (shop ? 8 : 0), 1); P.homes.push(bd.hm = { x: d[0] + .5, z: d[1] + .5, b: bd }); }
        if (rnd() < .7) box(cx, y, cz, cx, Math.min(LIM + 8, y + rnd.int(12, 34)), cz, I.dark); else box(cx - 4, y, cz - 3, cx + 4, y + 4, cz + 3, I.dark);
        box(x0, y + 1, z0, x0, y + 1, z0, I.lit); box(x1, y + 1, z1, x1, y + 1, z1, I.lit);
        // Vertical Forest / Biophilic green terraces: cascading gardens and railings
        for (const [tx0, tz0, tx1, tz1, ix0, iz0, ix1, iz1, ty] of terraces) {
          for (let z = tz0; z <= tz1; z++) for (let x = tx0; x <= tx1; x++) {
            if (x >= ix0 && x <= ix1 && z >= iz0 && z <= iz1) continue;
            const edge = x === tx0 || x === tx1 || z === tz0 || z === tz1;
            if (edge) {
              box(x, ty + 1, z, x, ty + 2, z, I.dark);
              if (hash2(x, z, ty) < .32) box(x, ty, z, x, ty - 1 - (hash2(x, z, 7) * 2 | 0), z, I.leaf);
            } else if ((x + z) % 3 === 0) {
              box(x, ty + 1, z, x, ty + 2, z, I.leaf);
            }
          }
        }
      },
      // a venue in the ground floor of building bd (see 47_venue.js); its interior is generated when the building is built near the player
      // every ground volume with a door must open onto something a person can stand on. Where the cells in front of the
      // doorway belong to another building (lots that touch at a corner, a hall put over the end of a row), the door moves to the
      // first free side: the back, then the ends. A shop takes its sign, its kerb and its door point along
      *doorsG() {   // (a generator: a step of the plan ends between its passes, every 2^17 cells of the flood and every 64 buildings)
        const S = P.S, occ = new Int32Array(S * S), bs = P.bld, m = P.m, reach = new Uint8Array(S * S), Q = new Int32Array(S * S), FACED = ((P.L.opt || 0).gw | 0) >= FACE_GW, SEE = FACED && kind > 0, far = SEE ? new Uint16Array(S * S) : null;
        bs.forEach((b, i) => { for (const v of b.vols) if (!v.lo && v.y0 <= 3 && !(v.F && v.F.pr)) for (let z = Math.max(0, v.z0 - oz); z <= Math.min(S - 1, v.z1 - oz); z++) occ.fill(i + 1, z * S + Math.max(0, v.x0 - ox), z * S + Math.min(S - 1, v.x1 - ox) + 1); });
        yield 'doors';
        // where a person gets to from the streets: around the ground floors of the buildings, the water, and fences, hedges and walls
        // (ROOMY_GW: and what hangs lower than a person is tall, the bowl of a fountain 1.2 m up: nobody walks under it)
        const low = Dwell.roomy(P.L), wall = new Uint8Array(S * S); for (const q of P.boxes) if (q[1] <= 1 && q[4] >= q[1] + 1 || low && q[1] > 1 && q[1] < 9) for (let z = Math.max(0, q[2] - oz); z <= Math.min(S - 1, q[5] - oz); z++) wall.fill(1, z * S + Math.max(0, q[0] - ox), z * S + Math.min(S - 1, q[3] - ox) + 1);
        const pass = q => !occ[q] && !wall[q] && m[q] !== SM.WATER;
yield 'doors';
        const hang = ((P.L.opt || 0).gw | 0) >= DOORTREE_GW ? new Uint8Array(S * S) : null;
        if (hang) for (const q of P.boxes) if (q[1] > 1 && q[1] < 9) for (let z = Math.max(0, q[2] - oz); z <= Math.min(S - 1, q[5] - oz); z++) hang.fill(1, z * S + Math.max(0, q[0] - ox), z * S + Math.min(S - 1, q[3] - ox) + 1);
        // a flood from the streets over a queue of cell numbers (a city is up to 1400² cells: no array per step)
        const SS = S * S, WA = SM.WATER; let qn = 0;
        for (let q = 0; q < SS; q++) { const v = m[q]; if ((v === SM.ROAD || v === SM.WALK || v === SM.PLAZA || v === SM.PATH || v === SM.LINE) && pass(q)) { reach[q] = 1; Q[qn++] = q; } }
        yield 'doors';
        let fd = 0; const go = n => { if (!reach[n] && !occ[n] && !wall[n] && m[n] !== WA) { reach[n] = 1; Q[qn++] = n; if (far) far[n] = fd; } };   // (far: steps from the streets, the queue is in their order)
        const flood = (h, h1) => { for (; h < h1 && h < qn; h++) { const q = Q[h], x = q % S; if (far) fd = Math.min(65535, far[q] + 1); if (x > 0) go(q - 1); if (x < S - 1) go(q + 1); if (q >= S) go(q - S); if (q + S < SS) go(q + S); } return h; };   // (a plain function: a loop in the body of a generator is not compiled as well)
        for (let h = 0; h < qn;) { h = flood(h, h + 131072); if (h < qn) yield 'doors'; }
        const at = (v, d, u, k) => { const q = front(v, d, u, k), lx = q[0] - ox, lz = q[1] - oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : lz * S + lx; };
        // (a door into another volume of its own building is a door inside: the nave of a church behind its tower. Before FACE_GW it was
        // taken for shut and moved to the back of the nave)
        const open = (i, v, d) => { const mid = flen(v, d) >> 1; for (let k = 1; k <= 2; k++) for (let u = mid - 1; u <= mid + 1; u++) { const q = at(v, d, u, k); if (q < 0 || (occ[q] && occ[q] !== i + 1) || m[q] === SM.WATER || hang && hang[q]) return false; } const q = at(v, d, mid, 2); return reach[q] === 1 || FACED && q >= 0 && occ[q] === i + 1; };
        // (since FACE_GW, towns and cities) what a door of side d would look at: the cells straight before it that are free, up to DOOR_SEE
        // (a way that begins sooner is the end of the look: the door has come out; so is a volume of its own building: a door inside).
        // Then the steps from the streets to it. → the worth of the side, 0: no door there
        const way = v => v === SM.ROAD || v === SM.WALK || v === SM.PLAZA || v === SM.PATH || v === SM.LINE;
        const look = (i, v, d) => {
          if (!open(i, v, d)) return 0; const mid = flen(v, d) >> 1; let n = 0;
          for (let k = 1; k <= DOOR_SEE; k++) {
            const q = at(v, d, mid, k); if (q < 0 || m[q] === WA) break;
            if (occ[q]) { if (occ[q] === i + 1) n = DOOR_SEE; break; }
            if (wall[q]) { for (let j = k + 1; j <= k + DOOR_GATE; j++) { const p = at(v, d, mid, j); if (p >= 0 && way(m[p])) n = DOOR_SEE; } break; }   // (the fence of a front garden: the street is right behind it)
            n = k; if (way(m[q])) { n = DOOR_SEE; break; }
          }
          const q2 = at(v, d, mid, 2); return n * 100000 + 65535 - (q2 >= 0 ? far[q2] : 65535);
        };
        const see = w => w / 100000 | 0;
        yield 'doors';
        for (let i = 0; i < bs.length; i++) { const b = bs[i]; if ((i & 63) === 63) yield 'doors'; for (const v of b.vols) {
          v.ent = 1;   // no flower box under the doorway (Arch.out)
          if (v.door < 0 || v.lo || v.y0 > 3 || v.gt || b.out) continue;   // (out: a building of a garden opens into its garden, 37_estate.js)
          let d = null; const d0 = v.door;
          // (ROOMY_GW: the stairs stand by the back wall, so the side of the door decides which storeys they reach: a door moves only to a side
          // that keeps them all, the terraces of a stack used to lose their stairs to a door turned towards a nearer street)
          const up = side => { v.door = side; delete b.dw; const n = (Dwell.lay(P, b) || 0).n | 0; v.door = d0; delete b.dw; return n; }, n0 = low ? up(d0) : 0, sides = [(d0 + 2) & 3, (d0 + 1) & 3, (d0 + 3) & 3].filter(k => n0 < 2 || up(k) >= n0);
          if (SEE) { const w0 = look(i, v, d0); if (w0 >= DOOR_SEE * 100000) continue; let bw = w0; for (const k of sides) { const w = look(i, v, k); if (see(w) > see(bw) || d != null && w > bw) { bw = w; d = k; } } if (d == null) continue; }   // (a side has to see a cell further at least: the steps alone move no door from the side its lot looks at)
          else { if (open(i, v, d0)) continue; d = sides.find(d => open(i, v, d)); if (d == null) continue; }
          const was = front(v, d0, flen(v, d0) >> 1, 1); v.door = d;
          const h = P.homes.find(h => h.x === was[0] + .5 && h.z === was[1] + .5); if (h) { const q = front(v, d, flen(v, d) >> 1, 1); h.x = q[0] + .5; h.z = q[1] + .5; }
          const sh = b.shop; if (sh && sh.v === v) { const n = this.shop(b, v, d, sh.kind); P.shops.pop(); Object.assign(sh, n); b.shop = sh; }   // the same shop, its door, sign and kerb on the new side
        } }
        yield 'doors';
        // (since FACE_GW, towns and cities) a house no way comes up to gets a path of its own: from its doorstep the shortest walk to the
        // streets (down the steps of the flood), trodden 3 cells wide over free ground and yards; what was planted on it is taken out.
        // Every door is then on a way: the street its lot looks at, or its path to one
        if (SEE) {
          const por = new Uint8Array(SS); for (const b of bs) for (const v of b.vols) if (!v.lo && v.y0 <= 3 && v.F && v.F.pr) for (let z = Math.max(0, v.z0 - oz); z <= Math.min(S - 1, v.z1 - oz); z++) por.fill(1, z * S + Math.max(0, v.x0 - ox), z * S + Math.min(S - 1, v.x1 - ox) + 1);   // (the floor of a porch is the house's, the path begins at its step)
          const laid = new Set(), tread = q => { if (q >= 0 && q < SS && pass(q) && !por[q] && (m[q] === 0 || m[q] === SM.YARD)) { m[q] = SM.PATH; laid.add(q); } };
          yield 'doors';
          for (let i = 0; i < bs.length; i++) { const b = bs[i]; if ((i & 63) === 63) yield 'doors'; for (const v of b.vols) {
            if (v.door < 0 || v.lo || v.y0 > 3 || v.gt || b.out) continue; const mid = flen(v, v.door) >> 1; let q = at(v, v.door, mid, 1); if (q < 0 || !reach[q]) q = at(v, v.door, mid, 2);
            if (q < 0 || !reach[q] || far[q] < 3 || far[q] > DOOR_PATH) continue;
            let pd = 0; for (let n = far[q]; n > 0; n--) {
              const hz = pd === 1 || pd === -1; tread(q); tread(hz ? q - S : q - 1); tread(hz ? q + S : q + 1);
              let nx = -1, nd = 0; for (const d of [pd, 1, -1, S, -S]) { if (!d) continue; const r = q + d; if (r < 0 || r >= SS || (d === 1 || d === -1) && (r / S | 0) !== (q / S | 0)) continue; if (reach[r] && far[r] === n - 1 && (n > 1 || way(m[r]))) { nx = r; nd = d; break; } }
              if (nx < 0) break; q = nx; pd = nd;
            }
          } }
          if (laid.size) P.dp = Int32Array.from(laid);   // (the cells of these paths, z * S + x in the plan: walks to doors, not streets of the net; tools/gen/town.mjs)
          if (laid.size) P.trees = P.trees.filter(t => { const lx = Math.floor(t.x) - ox, lz = Math.floor(t.z) - oz; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (laid.has((lz + dz) * S + lx + dx)) return false; return true; });
        }
      },
      shop(bd, v, dir, kind, far) {
        const d = front(v, dir, flen(v, dir) >> 1, 1), sh = { kind, x: d[0], z: d[1], y: s.y + v.y0, dir, v, awn: st.awn ? 1 : 0, curb: null, inn: null }; bd.shop = sh; P.shops.push(sh);
        if (dir === 0) bd.z0 -= 10; else if (dir === 1) bd.x1 += 10; else if (dir === 2) bd.z1 += 10; else bd.x0 -= 10;   // room for the sign and the things by the door
        for (let k = 2; k < 16 + (far || 0); k++) { const q = front(v, dir, flen(v, dir) >> 1, k), lx = q[0] - ox, lz = q[1] - oz; if (lx < 0 || lz < 0 || lx >= P.S || lz >= P.S) break; const mv = P.m[lz * P.S + lx]; if (mv === SM.ROAD || mv === SM.PATH || mv === SM.LINE) { const c = front(v, dir, flen(v, dir) >> 1, k + 4); sh.curb = { x: c[0], z: c[1], hz: !(dir & 1) }; break; } }   // where a car can pull over
        return sh;
      },
      // a supermarket: one tall floor, a wide entrance and a strip of head-in parking between it and the street
      market(r0, strip) {
        const r = W(r0), dir = r.dir, wl = rnd.pick(I.walls), rt = s.style === 'modern' || s.style === 'brick' || !st.roofs.length ? 'flat' : st.rt.indexOf('gable') >= 0 ? 'gable' : 'hip', len = flen(r, dir), mid = len >> 1;
        const v = vol(r.x0, r.z0, r.x1, r.z1, 0, 18, { wl, fh: 18, rt, rid: rt === 'flat' ? I.slab : roofId(), k: .35, o: rt === 'flat' ? 0 : 1, door: dir, dw: 4, gf: 1, slab: rt === 'flat' ? 1 : 0, par: 3, acc: s.style === 'modern' ? 2 : st.acc, lift: 0, fl: P.L.bid(MAT.checker, '#e6e2d6') });
        const sh = this.shop(build([v]), v, dir, 'market'), lot = { x: 0, z: 0, dir, hz: !(dir & 1), shop: sh, stalls: [] };
        const cv = this.canopy(r, dir, len); if (!strip) return cv;
        this.lot(r0, r, dir, sh, lot);
      },
      // the forecourt of lot r0, dep cells deep, painted into the mask: f(u, k) gives the surface
      yard(r0, dir, dep, f) { const len = flen(r0, dir); for (let k = 1; k <= dep; k++) for (let u = 0; u < len; u++) { const q = front(r0, dir, u, k); if (q[0] >= 0 && q[1] >= 0 && q[0] < P.S && q[1] < P.S) P.m[q[1] * P.S + q[0]] = f(u, k); } },
      // a strip of head-in parking between a building and the street, a walk to the door in the middle
      lot(r0, r, dir, sh, lot) {
        const len = flen(r, dir), mid = len >> 1; lot = lot || { x: 0, z: 0, dir, hz: !(dir & 1), shop: sh, stalls: [] };
        this.yard(r0, dir, 27, (u, k) => k <= 3 || Math.abs(u - mid) <= 4 ? SM.WALK : SM.LOT);
        const PIT = PIT_W, off = ((len - 1) % PIT) >> 1;   // PIT: the stalls
        for (let u = off; u < len; u += PIT) { if (Math.abs(u - mid) <= 5) continue; const a = front(r, dir, u, 5), b = front(r, dir, u, 27); box(a[0], -1, a[1], b[0], -1, b[1], I.line); if (u + PIT < len && Math.abs(u + PIT / 2 - mid) > 10) { const c = front(r, dir, u + PIT / 2, 16); lot.stalls.push({ x: c[0], z: c[1] }); } }
        const c = front(r, dir, mid, 16); lot.x = c[0]; lot.z = c[1]; sh.curb = { x: c[0], z: c[1], hz: lot.hz }; P.parking.push(lot); return lot;
      },
      // things of a playground: a sandbox, a swing, a slide
      play(x, z, k, hz) {
        const p = (a, y0, b, a1, y1, b1, id) => hz ? box(x + a, y0, z + b, x + a1, y1, z + b1, id) : box(x + b, y0, z + a, x + b1, y1, z + a1, id), d = I.dark, col = I.awn;
        if (k === 0) { p(-4, 0, -4, 4, 0, 4, I.w2); p(-3, 0, -3, 3, 0, 3, P.L.B.sand); p(-1, 1, 0, 0, 1, 1, P.L.B.sand); }
        else if (k === 1) { p(-5, 0, 0, -5, 10, 0, d); p(5, 0, 0, 5, 10, 0, d); p(-5, 11, 0, 5, 11, 0, d); for (const a of [-2, 2]) { p(a, 4, 0, a, 10, 0, d); p(a, 3, 0, a, 3, 0, col[0]); } }
        else { p(-5, 0, 0, -5, 7, 1, d); p(-5, 7, 0, -3, 7, 1, col[1]); p(-4, 8, 0, -4, 10, 0, d); for (let i = 0; i < 7; i++) p(-2 + i, 6 - i, 0, -2 + i, 6 - i, 1, col[3]); }
        P.play.push({ x: x + .5, z: z + .5, k: ['sand', 'swing', 'slide'][k] });
      },
      // a public institution on lot r0 (see CIVIC and the interiors in 47_venue.js); sb — the depth of its forecourt (0: none)
      civic(r0, k, sb) {
        const C = CIVIC[k], L = P.L, r = W(r0), dir = r.dir, len = flen(r, dir), mid = len >> 1, F = C.F[kind], fh = C.fh || st.fh, top = F * fh, pl = h => L.bid(MAT.plain, h);
        const wl = C.wl ? pl(C.wl[rnd.int(0, C.wl.length - 1)]) : rnd.pick(I.walls), w2 = C.w2 ? pl(C.w2) : I.w2, flat = C.flat || s.style === 'modern' || !I.roofs.length, rt = flat ? 'flat' : st.rt.indexOf('gable') >= 0 ? 'gable' : 'hip';
        const v = vol(r.x0, r.z0, r.x1, r.z1, 0, top, { wl, w2, fh, rt, rid: flat ? I.slab : roofId(), k: .4, o: flat ? 0 : 1, door: dir, dw: C.dw || 3, dh: C.dh || 11, gt: k === 'fire' ? (len >= 78 ? [-28, -14, 0, 14, 28] : len >= 46 ? [-14, 0, 14] : [0]) : null, acc: C.acc, par: 2, fl: C.fl ? L.bid(MAT[C.fl[0]], C.fl[1]) : I.floor });
        const vols = [v], fr = (u, o) => front(r, dir, u, o), bx = (u0, o0, y0, u1, o1, y1, id) => { const a = fr(u0, o0), b = fr(u1, o1); box(a[0], y0, a[1], b[0], y1, b[1], id, 1); };
        const on = (u0, o0, u1, o1, y0, h, o) => { const a = fr(u0, o0), b = fr(u1, o1); vols.push(vol(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), y0, h, o)); };
        if (k === 'hospital') { bx(mid - 4, 1, top - 10, mid + 4, 1, top - 2, I.white); bx(mid - 1, 2, top - 9, mid + 1, 2, top - 3, I.red); bx(mid - 3, 2, top - 7, mid + 3, 2, top - 5, I.red); bx(mid - 7, 1, 12, mid + 7, 5, 12, w2); for (const d of [-7, 7]) bx(mid + d, 5, 0, mid + d, 5, 11, I.dark); }
        else if (k === 'police') { const lamp = L.bid(MAT.glow, '#3a6ff0'); for (const d of [-6, 6]) { bx(mid + d, 1, 0, mid + d, 1, 8, I.dark); bx(mid + d, 1, 9, mid + d, 1, 10, lamp); } }
        else if (k === 'fire') on(0, -(flen(r, dir ^ 1) - 1), 8, -(flen(r, dir ^ 1) - 9), top, 26, { wl, w2, acc: 2, fh: 26, gl: 0, slab: 0 });   // the hose tower
        else if (k === 'townhall') {
          on(mid - 6, -2, mid + 6, -14, top, 24, { wl: v.wl, w2, acc: 2, fh: 24, gl: 0, slab: 0, rt: 'hip', rid: I.roofs.length ? roofId() : I.dark, k: 1.5, o: 1 });
          bx(mid - 2, -1, top + 12, mid + 2, -1, top + 16, I.white); bx(mid, 0, top + 14, mid, 0, top + 16, I.dark); bx(mid, 0, top + 14, mid + 1, 0, top + 14, I.dark);   // the clock
          for (const d of [-15, -9, 9, 15]) if (mid + d > 1 && mid + d < len - 2) bx(mid + d, 2, 0, mid + d, 2, top - 1, I.white); bx(Math.max(0, mid - 17), 1, top, Math.min(len - 1, mid + 17), 3, top + 1, I.white);
        } else if (k === 'school') { bx(mid - 6, 1, 12, mid + 6, 4, 12, w2); for (const d of [-6, 6]) bx(mid + d, 4, 0, mid + d, 4, 11, I.dark); }
        const sh = this.shop(build(vols), v, dir, k, sb + 8); if (!sb) return;
        const yd = C.yard, sg = dir === 0 || dir === 3 ? 1 : -1, hz = !(dir & 1);
        if (yd === 'lot') return this.lot(r0, r, dir, sh);
        if (yd === 'apron') return this.yard(r0, dir, sb, () => SM.LOT);
        if (yd === 'yard') {
          this.yard(r0, dir, sb, () => SM.PLAZA); bx(mid - 10, sb - 3, 0, mid - 10, sb - 3, 18, I.dark); bx(mid - 9, sb - 3, 15, mid - 6, sb - 3, 17, I.red);   // the flag
          for (const u of [8, len - 9]) { const b = fr(u, 3); this.bench(b[0], b[1], hz, sg); }
          for (const u of [3, len - 4]) { const t = fr(u, sb - 4); P.trees.push({ x: t[0], z: t[1], y: s.y, H: rnd.int(16, 24), k: rnd.int(0, 4), seed: (s.seed ^ Math.imul(t[0] + 7, 83492791) ^ t[1]) | 0, b: s.b, palm: s.b === 2 ? 1 : 0 }); }
          return;
        }
        this.yard(r0, dir, sb, u => Math.abs(u - mid) <= 2 ? SM.WALK : SM.PARK);
        const a = front(r0, dir, 0, 1), b = front(r0, dir, len - 1, sb); this.fence(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), dir, (dir + 2) & 3);   // a gate at the door of the building too
        for (const [u, o, i] of [[mid >> 1, 8, 0], [mid >> 1, 16, 1], [mid + (mid >> 1), 8, 2], [mid + (mid >> 1), 16, 0]]) { const q = fr(u, o); this.play(q[0], q[1], i, hz); }
      },
      canopy(r, dir, len) { const a = front(r, dir, 2, 1), b = front(r, dir, len - 3, 3); box(a[0], 13, a[1], b[0], 13, b[1], rnd.pick(I.awn), 1); },   // along the whole front of a market
      // a public car park: one row of stalls entered straight from the street
      carpark(r0) {
        const r = W(r0), dir = r.dir, len = flen(r, dir), lot = { x: (r.x0 + r.x1) >> 1, z: (r.z0 + r.z1) >> 1, dir, hz: !(dir & 1), shop: null, stalls: [] };
        for (let z = r0.z0; z <= r0.z1; z++) for (let x = r0.x0; x <= r0.x1; x++) P.m[z * P.S + x] = SM.LOT;
        const PIT = PIT_W;
        for (let u = 0; u < len; u += PIT) { const a = front(r, dir, u, 0), b = front(r, dir, u, -22); box(a[0], -1, a[1], b[0], -1, b[1], I.line); if (u + PIT < len) { const c = front(r, dir, u + PIT / 2, -12); lot.stalls.push({ x: c[0], z: c[1] }); } }
        const p = front(r, dir, 0, -25), q = front(r, dir, 2, -25); box(p[0], 0, p[1], p[0], 14, p[1], I.dark, 1); box(p[0], 11, p[1], q[0], 14, q[1], P.L.bid(MAT.plain, '#2f6fd8'), 1);   // the blue P sign
        P.parking.push(lot);
      },
      // a row of garages (GAR_GW): rooms GAR_PIT wide side by side behind an apron, each with walls, a flat roof and an opening
      // EST_GDH high and as wide as the room to the street (a car turns out of it with its nose still inside: no jamb to strike).
      // The apron is 3 cells, more where the carriageway is nearer than GAR_ROAD cells to the doors. No car park of the town (not in
      // P.parking: no visitor, no pool of the day): the stalls are the residents' (Folk.homeLots).
      // P.grow: [{ x, z, dir, fc: the ground before the doors out to the carriageway (world cells, nothing of the street stands on it),
      //   stalls: [{ x, z, gar: { L, W: the room, x0, z0, x1, z1: the opening, far: cells from the opening to the carriageway } }] }]
      garrow(r0) {
        const r = W(r0), dir = r.dir, len = flen(r, dir), dep = flen(r, dir ^ 1), n = Math.floor((len - 1) / GAR_PIT), u0 = (len - 1 - n * GAR_PIT) >> 1, wl = P.L.bid(MAT.concrete, '#a8a69f'), row = { x: (r.x0 + r.x1) >> 1, z: (r.z0 + r.z1) >> 1, dir, stalls: [] };
        const at = (u, v) => { const a = front(r, dir, u, v), x = a[0] - ox, z = a[1] - oz; return x < 0 || z < 0 || x >= P.S || z >= P.S ? SM.ROAD : P.m[z * P.S + x]; }, reach = u => { for (let v = 1; v < 40; v++) { const k = at(u, v); if (k === SM.ROAD || k === SM.LINE) return v; } return 40; };
        let near = 40, wide = 0; for (let u = u0; u <= u0 + n * GAR_PIT; u++) { const v = reach(u); near = Math.min(near, v); if (v < 40) wide = Math.max(wide, v); }
        const A = clamp(GAR_ROAD - near, 3, 5), D = Math.min(dep - A - 1, 36);
        for (let z = r0.z0; z <= r0.z1; z++) for (let x = r0.x0; x <= r0.x1; x++) P.m[z * P.S + x] = SM.LOT;
        const wall = (ua, oa, ub, ob, y0, y1) => { const a = front(r, dir, ua, -oa), b = front(r, dir, ub, -ob); box(a[0], y0, a[1], b[0], y1, b[1], wl, 1); if (!y0) for (let z = Math.min(a[1], b[1]); z <= Math.max(a[1], b[1]); z++) for (let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) P.m[(z - oz) * P.S + x - ox] = SM.BLD; };
        wall(u0, A + D - 1, u0 + n * GAR_PIT, A + D - 1, 0, 13);   // the back
        for (let k = 0; k <= n; k++) wall(u0 + k * GAR_PIT, A, u0 + k * GAR_PIT, A + D - 1, 0, 13);   // between the rooms
        for (let k = 0; k < n; k++) {
          const a0 = u0 + k * GAR_PIT, d0 = a0 + 1, d1 = a0 + GAR_PIT - 1; wall(d0, A, d1, A, EST_GDH, 13);
          const c = front(r, dir, a0 + GAR_PIT / 2, -(A + (D - 1) / 2)), p = front(r, dir, d0, -A), q = front(r, dir, d1, -A);
          row.stalls.push({ x: Math.floor(c[0]), z: Math.floor(c[1]), gar: { L: D - 2, W: GAR_PIT - 1, x0: Math.min(p[0], q[0]), z0: Math.min(p[1], q[1]), x1: Math.max(p[0], q[0]), z1: Math.max(p[1], q[1]), ax: null, az: null, far: A + reach(a0 + GAR_PIT / 2) } });
        }
        wall(u0, A, u0 + n * GAR_PIT, A + D - 1, 14, 14);   // the roof
        { const a = front(r, dir, u0, 0), b = front(r, dir, u0 + n * GAR_PIT, wide); row.fc = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; }
        P.grow.push(row);
      },
      lmSize() { return ({ onion: [44, 64], church: [40, 78], dome: [48, 60], stave: [44, 44], pagoda: [48, 48], mosque: [56, 56], tower: [64, 64], factory: [84, 60], windmill: [30, 30], longhouse: [58, 34] })[st.lm]; },
      // the landmark next to the main square
      landmark(r0) {
        const r = W(r0), dir = r.dir, fh = st.fh, lx = r.x1 - r.x0 + 1, lz = r.z1 - r.z0 + 1, cx = (r.x0 + r.x1) >> 1, cz = (r.z0 + r.z1) >> 1, vols = [];
        // a square tower of side w standing at the front (v cells behind the facade)
        const tw = (w, back, y0, h, o) => { const p = front(r, dir, (flen(r, dir) - w) >> 1, -back), q = front(r, dir, ((flen(r, dir) - w) >> 1) + w - 1, -back - w + 1); return vol(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]), y0, h, o); };
        const stone = I.stone, lm = st.lm;
        if (lm === 'church') {
          vols.push(vol(r.x0 + (dir & 1 ? 0 : 6), r.z0 + (dir & 1 ? 6 : 0), r.x1 - (dir & 1 ? 0 : 6), r.z1 - (dir & 1 ? 6 : 0), 0, 28, { wl: stone, acc: 5, w2: stone, fh: 28, wp: 9, ww: 3, ws: 7, wh: 14, rt: 'gable', rid: roofId(), k: 1.4, o: 1, slab: 0, gx: dir & 1 ? 1 : 0, fl: I.plaza }));
          vols.push(tw(16, 0, 0, Math.min(LIM - 50, 78), { wl: stone, acc: 2, w2: stone, fh: 26, wp: 8, ww: 2, ws: 12, wh: 8, rt: 'hip', rid: I.dark, k: 3.2, o: 1, slab: 0, door: dir, dw: 3, fl: I.plaza }));
        } else if (lm === 'onion') {   // an Orthodox church: a white nave, a drum with an onion dome over the crossing, a bell tower at the front
          const wh = I.white, dm = rnd.pick([I.gold, P.L.bid(MAT.metal, '#3a6ab8'), P.L.bid(MAT.metal, '#3a8a5a')]), mx = r.x0 + (dir & 1 ? 0 : 6), mz = r.z0 + (dir & 1 ? 6 : 0), Mx = r.x1 - (dir & 1 ? 0 : 6), Mz = r.z1 - (dir & 1 ? 6 : 0);
          vols.push(vol(mx, mz, Mx, Mz, 0, 24, { wl: wh, acc: 2, w2: I.w2, fh: 24, wp: 8, ww: 2, ws: 9, wh: 10, rt: 'gable', rid: rnd.pick(I.roofs.length ? I.roofs : [I.dark]), k: .9, o: 1, slab: 0, gx: dir & 1 ? 1 : 0, fl: I.plaza }));
          const ccx = (mx + Mx) >> 1, ccz = (mz + Mz) >> 1; vols.push(vol(ccx - 6, ccz - 6, ccx + 6, ccz + 6, 24, 14, { wl: wh, acc: 2, w2: I.w2, fh: 14, wp: 6, ww: 2, ws: 5, wh: 6, rt: 'dome', on: 1, rid: dm, slab: 0, par: 0 }));
          const th = Math.min(LIM - 30, 56); vols.push(tw(12, 0, 0, th, { wl: wh, acc: 2, w2: I.w2, fh: 14, wp: 6, ww: 2, ws: 5, wh: 6, rt: 'dome', on: 1, rid: dm, slab: 0, door: dir, dw: 2, fl: I.plaza, par: 0 }));
          const ty = 38 + Math.round(6.5 * 3.2); box(ccx, ty, ccz, ccx, ty + 5, ccz, I.gold);   // the spire
        } else if (lm === 'dome') {
          vols.push(vol(r.x0 + 4, r.z0 + 4, r.x1 - 4, r.z1 - 4, 0, 30, { wl: I.white, acc: 8, fh: 30, wp: 9, ww: 3, ws: 8, wh: 12, rt: 'dome', rid: I.w2, slab: 0, door: dir, dw: 3, fl: I.plaza }));
          const p = front(r, dir, 0, -11); vols.push(vol(Math.min(p[0], p[0] + (dir === 1 ? -11 : 0)), Math.min(p[1], p[1] + (dir === 2 ? -11 : 0)), Math.min(p[0], p[0] + (dir === 1 ? -11 : 0)) + 11, Math.min(p[1], p[1] + (dir === 2 ? -11 : 0)) + 11, 0, Math.min(LIM - 30, 72), { wl: I.white, acc: 8, fh: 18, wp: 6, ww: 2, ws: 8, wh: 6, rt: 'hip', rid: rnd.pick(I.roofs), k: .9, o: 1, slab: 0 }));
        } else if (lm === 'stave') {
          const wood = I.dark2;
          for (let i = 0, y = 0; i < 4; i++) { const ins = i * 5, h = i ? 12 : 18; vols.push(vol(r.x0 + ins + 2, r.z0 + ins + 2, r.x1 - ins - 2, r.z1 - ins - 2, y, h, { wl: wood, acc: 4, w2: wood, fh: h, wp: 7, ww: 2, ws: 6, wh: 5, rt: 'hip', rid: snow ? I.park : I.dark, k: i === 3 ? 3 : 1.6, o: 2, cap: i === 3 ? 999 : 7, slab: 0, door: i ? -1 : dir, fl: I.floor })); y += h + 2; }
        } else if (lm === 'pagoda') {
          const n = rnd.int(3, 5);
          for (let i = 0, y = 0; i < n; i++) { const ins = i * 4 + 3; vols.push(vol(r.x0 + ins, r.z0 + ins, r.x1 - ins, r.z1 - ins, y, 13, { wl: I.red, acc: 9, fh: 13, wp: 6, ww: 4, ws: 3, wh: 7, rt: 'hip', rid: rnd.pick(I.roofs), k: .6, o: 4, lift: 1, cap: i === n - 1 ? 999 : 4, door: i ? -1 : dir, dw: 3 })); y += 13; }
          const top = n * 13 + Math.round((lx / 2 - (n - 1) * 4 - 3 + 4) * .6); box(cx, top - 2, cz, cx, top + 10, cz, I.gold);
        } else if (lm === 'mosque') {
          const wl = rnd.pick(I.walls);
          vols.push(vol(r.x0 + 10, r.z0 + 10, r.x1 - 10, r.z1 - 10, 0, 26, { wl, acc: 2, w2: I.white, fh: 26, wp: 8, ww: 3, ws: 7, wh: 11, rt: 'dome', rid: rnd() < .5 ? I.gold : I.teal, slab: 0, door: dir, dw: 3, fl: I.plaza, par: 3 }));
          for (const [mx, mz] of rnd() < .5 ? [[r.x0, r.z0], [r.x1 - 7, r.z1 - 7]] : [[r.x0, r.z1 - 7], [r.x1 - 7, r.z0], [r.x0, r.z0], [r.x1 - 7, r.z1 - 7]]) {
            const h = Math.min(LIM - 20, 76); vols.push(vol(mx, mz, mx + 7, mz + 7, 0, h, { wl, acc: 0, gl: 0, fh: h, rt: 'dome', rid: I.gold, slab: 0, par: 0 })); box(mx - 1, h - 14, mz - 1, mx + 8, h - 13, mz + 8, I.white);
          }
        } else if (lm === 'tower') {
          const F = clamp(rnd.int(30, 46), 8, Math.floor((LIM - 40) / fh)); this.highrise(r, F, rnd.pick(I.walls)); return;
        } else if (lm === 'factory') {
          const wl = rnd.pick(I.walls);
          vols.push(vol(r.x0, r.z0 + 6, r.x1 - 22, r.z1, 0, 30, { wl, acc: 2, fh: 30, wp: 10, ww: 6, ws: 8, wh: 14, rt: 'gable', rid: I.dark, k: .45, o: 1, slab: 0, door: dir, dw: 4 }));
          const h = Math.min(LIM - 10, 96); vols.push(vol(r.x1 - 12, r.z0 + 10, r.x1 - 4, r.z0 + 18, 0, h, { wl, acc: 5, w2: I.w2, gl: 0, fh: h, slab: 0, par: 2 }));
          // a water tank on legs
          const tx = r.x1 - 15, tz = r.z1 - 14; for (const [a, b] of [[0, 0], [9, 0], [0, 9], [9, 9]]) box(tx + a, 0, tz + b, tx + a, 30, tz + b, I.dark); box(tx, 31, tz, tx + 9, 42, tz + 9, I.w2, 1);
        } else if (lm === 'windmill') {
          const v = vol(cx - 8, cz - 8, cx + 8, cz + 8, 0, 40, { wl: I.white, acc: 5, w2: I.stone, fh: 13, wp: 8, ww: 2, ws: 5, wh: 4, rt: 'hip', rid: roofId(), k: 1.5, o: 2, slab: 0, door: dir }); vols.push(v);
          // Worlds before MILL_GW: sails of blocks, a cross in the plane of the facade. Since then what turns by the wind is a body
          // (77_mill.js) and the mill of a village stands on the rise beside it (35_mill.js): the house on the square is its granary
          if (typeof MILL_GW === 'undefined' || ((P.L.opt || 0).gw | 0) < MILL_GW) {
            const a = front(v, dir, 8, 2), hz = dir & 1;   // the sails: a cross in the plane of the facade
            box(a[0] - (hz ? 0 : 22), 36, a[1] - (hz ? 22 : 0), a[0] + (hz ? 0 : 22), 37, a[1] + (hz ? 22 : 0), I.w2, 1); box(a[0], 14, a[1], a[0] + (hz ? 0 : 1), 58, a[1] + (hz ? 1 : 0), I.w2, 1);
            const b = front(v, dir, 8, 1); box(b[0], 35, b[1], b[0], 38, b[1], I.dark);
          }
        } else {   // longhouse on stilts
          const y0 = st.stilt, v = vol(r.x0, r.z0, r.x1, r.z1, y0, 16, { wl: rnd.pick(I.walls), fh: 16, wp: 9, ww: 4, ws: 5, wh: 6, rt: 'hip', rid: roofId(), k: 1.6, o: 3, slab: 0, door: dir, dw: 3 }); vols.push(v); stilts(r, y0); stairs(v, dir, y0);
        }
        build(vols, true);
      },
    };
    A.H = { vol, build, front, flen, W, roofId, st, rnd, LIM, box };   // the helpers for the buildings of 79_bldg.js
    A.K = Arch.kit({ P, s, st, I, rnd, kind, vol, box, build, front, flen, LIM, shop: (bd, v, dir, k) => A.shop(bd, v, dir, k),
      tree: (x, z, H) => P.trees.push({ x, z, y: s.y, H, k: rnd.int(0, 4), seed: (s.seed ^ Math.imul(x + 7, 83492791) ^ z) | 0, b: s.b, palm: s.b === 2 || (s.b === 3 && rnd() < .6) ? 1 : 0 }),
      paint: (x0, z0, x1, z1, v) => { for (let z = z0 - oz; z <= z1 - oz; z++) for (let x = x0 - ox; x <= x1 - ox; x++) if (x >= 0 && z >= 0 && x < P.S && z < P.S) P.m[z * P.S + x] = v; } });
    return A;
  },

  // ---- rasterising a volume into a block column ----
  wallId(v, side, u, len, yy) {
    const fh = v.fh, fy = yy % fh, f = (yy / fh) | 0, mid = len >> 1;
    let dd = 99; if (side === v.door && !f) { if (v.gt) for (const g of v.gt) dd = Math.min(dd, Math.abs(u - mid - g)); else dd = Math.abs(u - mid); }   // the distance to the nearest doorway (gt: several gates)
    if (dd < 99 && yy <= v.dh) { if (dd <= v.dw && yy < v.dh) return 0; if (dd <= v.dw + 1) return v.w2; }   // the doorway: 1 m wide or more, 2.2 m high
    const acc = v.acc;
    if (acc === 3) {   // curtain wall: glass between the floor slabs with thin mullions
      if (u === 0 || u === len - 1) return v.w2;
      if (fy >= 1 && fy < fh - 3) return u % 6 === 0 ? v.w2 : hash2(u / 6 | 0, f * 4 + side, v.seed) < .12 ? v.lit : v.gl;
      return v.wl;
    }
    if (v.gl && u >= 2 && u < len - 2) {
      let wp = v.wp, ww = v.ww, ws = v.ws, wh = v.wh; if (v.gf && !f) { wp += 3; ww = wp - 2; ws = 2; wh = v.gs || 8; }
      const n = Math.max(1, Math.floor((len - 4 + wp - ww) / wp)), m0 = 2 + ((len - 4 - (n * wp - (wp - ww))) >> 1), p = u - m0;
      if (p >= 0 && p < n * wp) {
        const pu = p % wp, door = dd <= v.dw + 2;
        if (!door && fy >= ws && fy < ws + wh) { if (pu < ww) return hash2(p / wp | 0, f * 4 + side, v.seed) < .09 ? v.lit : v.gl; if (acc === 8 && (pu === ww || pu === wp - 1)) return v.w2; }   // shutters
      }
    }
    if (acc === 1) { if (u === 0 || u === len - 1 || (yy && fy === 0) || (f && (u % 8 === 0 || ((u >> 3) & 1 && (u & 7) === (fy * 8 / fh | 0))))) return v.w2; }   // half-timber
    else if (acc === 2) { if (u === 0 || u === len - 1 || fy === fh - 1) return v.w2; }                         // quoins and floor bands
    else if (acc === 4) { if (u === 0 || u === len - 1) return v.w2; }                                           // corner posts
    else if (acc === 5) { if (yy < 3) return v.w2; }                                                             // plinth
    else if (acc === 6) { if (u % 4 === 0 && f) return v.w2; }                                                   // fins
    else if (acc === 7) { if (fy === fh - 3 && u % 4 === 1) return v.w2; }                                       // beam ends
    else if (acc === 8) { if (yy < 2) return v.w2; }                                                             // a coloured base
    else if (acc === 9) { if (u % 6 === 0 || u === len - 1 || fy === fh - 1 || yy === 0) return v.w2; }          // a timber frame
    return v.wl;
  },
  // the opening of the doorway of a volume, cleared after everything else of the column is drawn (as wallId / Arch.wall open it)
  door(v, gy, X0, Z0, X1, Z1, put) {
    const d = v.door; if (d < 0 || v.lo || (v.F && (v.F.pr || (v.f0 | 0)))) return;
    const hz = !(d & 1), len = hz ? v.x1 - v.x0 + 1 : v.z1 - v.z0 + 1, mid = len >> 1, gs = v.gt && !v.F ? v.gt : [0], yb = gy + v.y0, wx = d === 1 ? v.x1 : v.x0, wz = d === 2 ? v.z1 : v.z0;
    for (const g of gs) for (let u = mid + g - v.dw; u <= mid + g + v.dw; u++) {
      if (u < 0 || u >= len) continue; const x = hz ? v.x0 + u : wx, z = hz ? wz : v.z0 + u; if (x < X0 || x > X1 || z < Z0 || z > Z1) continue;
      for (let y = 0; y < v.dh && y < v.h; y++) put(x, yb + y, z, 0);
    }
  },
  vol(v, gy, X0, Z0, X1, Z1, put) {
    if (v.lo) return;   // stands for boxes in the far tiles only
    const F = v.F, o = v.o, dp = F ? F.dp | 0 : 0, e = o > dp ? o : dp, ex0 = v.x0 - o, ex1 = v.x1 + o, ez0 = v.z0 - o, ez1 = v.z1 + o;
    if (v.x1 + e < X0 || v.x0 - e > X1 || v.z1 + e < Z0 || v.z0 - e > Z1) return;
    const yb = gy + v.y0, yr = yb + v.h, lx = v.x1 - v.x0 + 1, lz = v.z1 - v.z0 + 1, alongX = v.gx != null ? !!v.gx : lx >= lz, rt = v.rt, k = v.k, drop = Math.floor(o * k);
    const half = ((alongX ? lz : lx) + 2 * o) / 2, ridge = Math.floor(half * k), cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2, dr = Math.min(lx, lz) / 2, ap = v.ap == null ? 15 : v.ap, ge = v.ge | 0, gl = alongX ? lz : lx;
    for (let z = Math.max(Z0, v.z0 - e); z <= Math.min(Z1, v.z1 + e); z++) for (let x = Math.max(X0, v.x0 - e); x <= Math.min(X1, v.x1 + e); x++) {
      const dx = Math.min(x - v.x0, v.x1 - x), dz = Math.min(z - v.z0, v.z1 - z), ins = dx >= 0 && dz >= 0, edge = ins && (dx === 0 || dz === 0);
      if (edge) {
        const side = z === v.z0 ? 0 : x === v.x1 ? 1 : z === v.z1 ? 2 : 3, u = side & 1 ? z - v.z0 : x - v.x0, len = side & 1 ? lz : lx;
        if (F) { for (let yy = 0; yy < v.h; yy++) { const id = Arch.wall(v, F, side, u, len, yy); if (id) put(x, yb + yy, z, id); } }
        else for (let yy = 0; yy < v.h; yy++) { const id = this.wallId(v, side, u, len, yy); if (id) put(x, yb + yy, z, id); }
        put(x, yb - 1, z, v.y0 || (F && F.pr) ? v.fl : v.wl);
      } else if (ins) {
        if (v.fl) put(x, yb - 1, z, v.fl);
        if (v.slab) for (let yy = v.fh - 1; yy < v.h; yy += v.fh) put(x, yb + yy, z, v.sl); else if (rt === 'flat') put(x, yr - 1, z, v.sl);
      } else if (dp) {   // things that stand out of the wall plane: balconies, bay windows, cornices, awnings (Arch.out)
        const side = dx >= 0 ? (z < v.z0 ? 0 : 2) : dz >= 0 ? (x > v.x1 ? 1 : 3) : -1;
        if (side >= 0 && ap >> side & 1) { const d = -(side & 1 ? dx : dz); if (d <= dp) { const u = side & 1 ? z - v.z0 : x - v.x0, len = side & 1 ? lz : lx; for (let yy = 0; yy < v.h; yy++) { const id = Arch.out(v, F, side, u, len, yy, d); if (id) put(x, yb + yy, z, id); } } }
      }
      if (x < ex0 || x > ex1 || z < ez0 || z > ez1) continue;
      if (rt === 'flat') { if (edge) { const mer = v.mer ? ((x + z) >> 1) & 1 : 1; for (let p = 0; p < v.par; p++) if (mer || p < v.par - 1) put(x, yr + p, z, v.rid === v.sl ? v.wl : v.pid || v.rid); } }
      else if (rt === 'gable') {
        const d = alongX ? Math.min(z - ez0, ez1 - z) : Math.min(x - ex0, ex1 - x), a = Math.min(ridge, Math.floor(d * k)), b = Math.min(ridge, Math.max(a, Math.floor((d + 1) * k) - 1));
        const end = ins && (alongX ? x === v.x0 || x === v.x1 : z === v.z0 || z === v.z1);
        if (!(ge && end)) for (let y = a; y <= b; y++) put(x, yr - drop + y, z, v.rid);
        if (end) {   // the gable wall: plain, half-timbered, with an attic window; ge — it stands above the roof in steps (1) or as a neck (2), or hides it behind a square front (3)
          const w = alongX ? z - v.z0 : x - v.x0, dw = Math.min(w, gl - 1 - w), top = yr - drop + a, pk = yr - drop + ridge;
          let hi = top; if (ge === 1) hi = Math.min(pk + 2, yr - drop + Math.floor((Math.floor(dw / 3) * 3 + 3 + o) * k) + 1); else if (ge === 2) hi = dw * 3.2 >= gl ? pk + 3 : Math.min(pk, yr + Math.floor((Math.floor(dw / 2) * 2 + 2) * k * .55)); else if (ge === 3) hi = pk + 2;
          for (let y = yr; y < hi; y++) put(x, y, z, F ? Arch.gable(v, F, w, gl, y - yr, hi - yr, pk - yr) : v.wl);
          if (ge) put(x, hi, z, v.w2);
        }
      } else if (rt === 'hip') {
        const d = Math.min(x - ex0, ex1 - x, z - ez0, ez1 - z); let a = Math.floor(d * k), b = Math.max(a, Math.floor((d + 1) * k) - 1);
        if (a >= v.cap) { if (a < v.cap + Math.max(1, k)) put(x, yr - drop + v.cap, z, v.rid); continue; }
        if (b > v.cap) b = v.cap;
        const up = v.lift && d < 2 && (x - ex0 < 3 || ex1 - x < 3) && (z - ez0 < 3 || ez1 - z < 3) ? 1 : 0;
        for (let y = a; y <= b; y++) put(x, yr - drop + y + up, z, v.rid);
      } else if (rt === 'dome') {
        const dd = Math.hypot(x - cx, z - cz); if (ins && !edge) put(x, yr - 1, z, v.sl);
        if (v.on) {   // an onion dome: a drum, a bulb wider than the drum and a point
          const H = Math.round(dr * 3.2); for (let y = 0; y < H; y++) { const t = y / H, r = t < .12 ? dr * .72 : t < .62 ? dr * (.72 + .5 * Math.sin((t - .12) / .5 * Math.PI)) * (1 - (t - .12) * .35) : dr * .6 * Math.pow(1 - (t - .62) / .38, 1.5); if (dd <= r && dd > r - 1.6) put(x, yr + y, z, t < .12 ? v.wl : v.rid); } if (dd < .8) for (let y = H; y < H + 5; y++) put(x, yr + y, z, v.w2);
        } else if (dd <= dr) { const a = Math.sqrt(dr * dr - dd * dd), b = dd + 1 <= dr ? Math.sqrt(dr * dr - (dd + 1) * (dd + 1)) : 0; for (let y = Math.floor(b); y <= Math.floor(a); y++) put(x, yr + y, z, v.rid); }
        else if (edge) put(x, yr, z, v.wl);
      }
    }
  },
  // Land.gen hook: paint the streets and build everything that falls into the column X0..X0+15 × Z0..Z0+15
  // Land.gen hook: streets, squares and car parks keep wild plants out (roots and low limbs of a giant tree that stands outside the town)
  keep(L, X0, Z0, kp, clr) {
    const T = L.T, s = this.at(T, X0, Z0);
    if (!s || s.x + s.R < X0 || s.x - s.R > X0 + 15 || s.z + s.R < Z0 || s.z - s.R > Z0 + 15) return;
    const P = this.plan(L, s), m = P.m, S = P.S, { ROAD, WALK, PLAZA, LINE, PATH, LOT } = SM;
    for (let k = 0; k < 16; k++) { const lz = Z0 + k - P.oz; if (lz < 0 || lz >= S) continue; for (let i = 0; i < 16; i++) {
      const lx = X0 + i - P.ox; if (lx < 0 || lx >= S) continue; const v = m[lz * S + lx];
      if (v === ROAD || v === WALK || v === PLAZA || v === LINE || v === PATH || v === LOT) kp[k << 4 | i] = s.y + clr;
    } }
    if (typeof Circus !== 'undefined') Circus.keep(P, s, X0, Z0, kp);   // the ground of the travelling circus (79_circus.js)
    if (typeof Sport !== 'undefined') Sport.keep(P, s, X0, Z0, kp);   // the meadows where games are played (79_sport.js)
  },
  draw(L, X0, Z0, put) {
    const T = L.T, X1 = X0 + 15, Z1 = Z0 + 15, s = this.at(T, X0, Z0);
    if (!s || s.x + s.R < X0 || s.x - s.R > X1 || s.z + s.R < Z0 || s.z - s.R > Z1) return;
    const P = this.plan(L, s), m = P.m, S = P.S, gy = s.y, B = L.B, I = P.I, sf = P.sf, R = P.wallR, { FIELD, FIELD2, WATER, YARD, PARK, ROAD, PATH, LINE, WALK } = SM;
    for (let z = Z0; z <= Z1; z++) { const lz = z - P.oz; if (lz < 0 || lz >= S) continue; for (let x = X0; x <= X1; x++) {
      const lx = x - P.ox; if (lx < 0 || lx >= S) continue; const v = m[lz * S + lx];
      if (R) {   // the town wall: a ring with battlements, open where a street passes
        const d = Math.hypot(x - s.x, z - s.z) - R;
        if (d > -2 && d <= 2 && v !== ROAD && v !== PATH && v !== LINE && v !== WALK && v !== SM.KEEP) { for (let y = gy - 1; y < gy + 18; y++) put(x, y, z, I.wallC); if ((d > 1 || d <= -1) && ((x >> 1) + (z >> 1)) & 1) { put(x, gy + 18, z, I.wallC); put(x, gy + 19, z, I.wallC); } continue; }
      }
      if (!v) continue;
      if (sf[v]) put(x, gy - 1, z, P.pv && P.pv.length && Plaza.pave(P, x, z, v) || sf[v]);
      if (v === WATER) { put(x, gy - 1, z, B.water); put(x, gy - 2, z, B.water); put(x, gy - 3, z, B.sand); }
      else if (v === FIELD) { if (x & 1) { const h = 2 + (hash2(x, z, 31) * 2 | 0); for (let y = 0; y < h; y++) put(x, gy + y, z, I.wheat, true); } }
      else if (v === FIELD2) { if (x % 4 === 0 && z & 1) put(x, gy, z, I.veg, true); }
      else if (v === YARD || v === PARK) { const r = hash2(x, z, s.seed + 7); if (s.b !== 1 && s.b !== 2 && r < .012) { put(x, gy, z, B.stem, true); put(x, gy + 1, z, B.flower[(r * 5000 | 0) % 6], true); } else if (s.b === 0 && r < .05) put(x, gy, z, B.tuft, true); }
    } }
    if (P.ug) Under.draw(L, P, X0, Z0, put);   // tunnels, chambers, manholes, basements and their passages (35_under.js): under what is built over them
    const g = P.grid.get((Math.max(0, Z0 - P.bz) >> 5) * 1024 + (Math.max(0, X0 - P.bx) >> 5)); if (!g) return;
    // ROOMY_GW: what a volume draws outside its own box (its roof, its eaves, what stands out of its front) never enters the inside of
    // another volume: the roof of a low wing used to hang into the storey of the house beside it, the bay of a neighbour into a stairwell
    const own = Dwell.roomy(L) ? v => (x, y, z, id, f) => {
      if (x < v.x0 || x > v.x1 || z < v.z0 || z > v.z1 || y >= gy + v.y0 + v.h) for (const o of g.b) for (const q of o.vols) if (q !== v && !q.lo && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && y >= gy + q.y0 && y < gy + q.y0 + q.h - 1) return;
      put(x, y, z, id, f);
    } : () => put;
    for (const b of g.b) if (b.x1 >= X0 && b.x0 <= X1 && b.z1 >= Z0 && b.z0 <= Z1) for (const v of b.vols) this.vol(v, gy, X0, Z0, X1, Z1, own(v));
    for (const b of g.x) { if (b[3] < X0 || b[0] > X1 || b[5] < Z0 || b[2] > Z1) continue; for (let z = Math.max(Z0, b[2]); z <= Math.min(Z1, b[5]); z++) for (let x = Math.max(X0, b[0]); x <= Math.min(X1, b[3]); x++) for (let y = b[1]; y <= b[4]; y++) put(x, gy + y, z, b[6]); }
    // no wood and no leaf of a planted tree inside the walls of a building: a limb of a tree by a house used to pass through its wall and
    // lie over the stairs (ROOMY_GW; over the roof a crown hangs as it did)
    // nor in the way out of a door: four cells before it, as high as a person and a half, unless the trunk itself stands there (a low limb
    // of a park tree shut the door of an office)
    const drs = []; if (Dwell.roomy(L)) for (const o of g.b) if (!o.out) for (const v of o.vols) if (v.door >= 0 && !v.lo && v.y0 <= 3) {
      drs.push(this.doorRect(v));
    }
    const tq = Dwell.roomy(L) && g.t.length && g.b.length ? (x, y, z, b, f) => { for (const o of g.b) if (x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1) for (const v of o.vols) if (!v.lo && x >= v.x0 && x <= v.x1 && z >= v.z0 && z <= v.z1 && y >= gy + v.y0 && y < gy + v.y0 + v.h) return; put(x, y, z, b, f); } : put;
    const tpOf = t => { const rs = drs.filter(r => !(t.x >= r[0] - 1 && t.x <= r[2] + 1 && t.z >= r[1] - 1 && t.z <= r[3] + 1)); return rs.length ? (x, y, z, b, f) => { if (y < gy + 14) for (const r of rs) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return; tq(x, y, z, b, f); } : tq; };
    if ((T.gw | 0) >= ST_CLEAR_GW) { for (const t of g.t) { const pt = this.clear(P, s, t, tpOf(t), (T.gw | 0) >= ST_LIMB_GW); if (pt) this.tree(L, t, X0, Z0, X1, Z1, pt); } } else
    for (const t of g.t) this.tree(L, t, X0, Z0, X1, Z1, put);
    if (typeof Detail !== 'undefined' && Detail.on(T)) for (const b of g.b) if (b.x1 >= X0 && b.x0 <= X1 && b.z1 >= Z0 && b.z0 <= Z1) Detail.draw(P, s, b, gy, X0, Z0, X1, Z1, put);   // gutters, pipes, what stands on the roofs, the landing and the canopy of a door (36_detail.js)
    for (const b of g.b) if (b.x1 >= X0 && b.x0 <= X1 && b.z1 >= Z0 && b.z0 <= Z1) for (const v of b.vols) this.door(v, gy, X0, Z0, X1, Z1, put);   // no wall of another volume, box or trunk stands in a doorway
    for (const b of g.b) if (b.x1 >= X0 && b.x0 <= X1 && b.z1 >= Z0 && b.z0 <= Z1) Dwell.draw(P, b, gy, X0, Z0, X1, Z1, put);   // stairs and rooms inside (49_dwell.js; what is furnished the page finds itself: Dwell.look)
    for (const b of g.b) if (b.shop && b.x1 + 10 >= X0 && b.x0 - 10 <= X1 && b.z1 + 10 >= Z0 && b.z0 - 10 <= Z1) { Venue.draw(b.shop.inn || (b.shop.inn = Venue.inner(P, b.shop)), gy, X0, Z0, X1, Z1, put); }   // shop fittings: the finest level, generated here
  },
  // what a car may drive on in a plan, the one rule of the car nets (Navi.drv, Urban.drv) and of the clearance over the ways: asphalt (a
  // street, its markings, a car park) and the dirt streets of a village (vil); not a sidewalk, a park or the paths in it (PATH in a town
  // is a path of a park or a square, 38_plaza.js). The paving of a square is the walker's: a fountain, trees and stalls stand on it, and
  // a street goes round it (ped: the plan says so, P.sqp; a town of the worlds before the towns grew has no such street, its streets
  // run across the square)
  drv(v, vil, ped) { return v === SM.ROAD || v === SM.LINE || v === SM.LOT || !ped && v === SM.PLAZA || vil && v === SM.PATH; },
  // the line of a car keeps half a body (5 cells) off the square the plan gave a street round: the mouth of a street between that
  // street and the kerb of the square is no way for a car (its sides would hang over the paving, among the stalls). Not where a way
  // crosses the square (q.thru, SQ_THRU_GW of 34_weave.js): there the mask alone tells the carriageway
  offSq(P, x, z) { const q = P.sqp; return !q || q.thru || !this.inSq(P, x, z, 5); },
  // is (x, z) on the square the plan gave a street round, or within m cells of it
  inSq(P, x, z, m) { const q = P.sqp; return !!q && (q.t === 'disc' ? Math.hypot(x - q.x, z - q.z) <= q.r + m : Weave.inSq(q, x, z, m)); },
  // is the cell a carriageway of the plan (the apron of the centrepiece of a village is dirt too, and no street: P.mid)
  way(P, vil, x, z) { const lx = x - P.ox, lz = z - P.oz, S = P.S; if (lx < 0 || lz < 0 || lx >= S || lz >= S || !this.drv(P.m[lz * S + lx], vil, true)) return false; const q = vil && P.mid; return !(q && (x - q[0]) * (x - q[0]) + (z - q[1]) * (z - q[1]) <= 169); },
  // ST_CLEAR_GW: the put of a planted tree: over a carriageway it leaves out what is lower than ST_CLEAR (but the trunk itself, 5 cells
  // round its middle); null for a tree whose trunk would stand on a carriageway. t.cw: 0 no carriageway within its reach, 1 some, 2 under the trunk
  clear(P, s, t, put, limb) {
    const vil = s.kind === 0;
    if (t.cw === undefined) { const rr = t.rr || 12, k = limb ? ST_TRUNK : 0; let c = this.way(P, vil, t.x, t.z) ? 2 : 0;
      for (let dz = -k; dz <= k && !c; dz++) for (let dx = -k; dx <= k; dx++) if (dx * dx + dz * dz <= k * k && this.way(P, vil, t.x + dx, t.z + dz)) { c = 2; break; }
      for (let dz = -rr; dz <= rr && !c; dz++) for (let dx = -rr; dx <= rr; dx++) if (this.way(P, vil, t.x + dx, t.z + dz)) { c = 1; break; } t.cw = c; }
    if (!t.cw) return put; if (t.cw === 2) return null;
    const y1 = t.y + ST_CLEAR, tx = t.x, tz = t.z;
    return (x, y, z, b, f) => { if (y < y1 && (limb || (x - tx) * (x - tx) + (z - tz) * (z - tz) > 25) && this.way(P, vil, x, z)) return; put(x, y, z, b, f); };
  },
  tree(L, t, X0, Z0, X1, Z1, put) {
    const rr = t.rr || 12; if (t.x + rr < X0 || t.x - rr > X1 || t.z + rr < Z0 || t.z - rr > Z1) return;
    if (t.sp) return Sp.draw(L, t, X0, Z0, X1, Z1, put);   // a species of a square or a park (38_plaza.js)
    const B = L.B, T = L.T, H = t.H, b = t.b, lf = L.sleaf(t);
    if (t.palm) { for (let y = 0; y <= H; y++) put(t.x, t.y + y, t.z, B.pbark); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + t.seed, n = 6 + (i & 1) * 2; for (let j = 1; j <= n; j++) put(t.x + Math.round(Math.cos(a) * j), t.y + H + 1 - Math.round(j * j * .09), t.z + Math.round(Math.sin(a) * j), B.tleaf[i & 1], true); } }
    else if (b === 1) { for (let y = 0; y < H; y++) { put(t.x, t.y + y, t.z, B.bark); if (y > 3) { const r = Math.round((H - y) * .28 + ((y & 3) < 2 ? 1 : 0)); for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dz * dz <= r * r) put(t.x + dx, t.y + y, t.z + dz, (y & 3) === 3 ? B.snowleaf : B.leaf[2], true); } } }
    else Flora.draw(T.tree(t, b === 6 ? 'acacia' : b === 3 ? 'jungle' : t.k === 2 ? 'birch' : 'leafy'), X0, Z0, X1, Z1, put, t.k === 2 && b !== 6 && b !== 3 ? B.bark2 : B.bark, () => lf, 1, true);
  },

  // ---- far tiles ----
  // Land.buildLod hook: recolour the surface samples that fall on streets, squares and fields
  lodSurf(L, X0, Z0, step, N, sf) {
    const x1 = X0 + N * step, z1 = Z0 + N * step, far = this.farOk(X0, Z0, step);
    for (const s of this.over(L.T, X0 - step, Z0 - step, x1, z1, [])) {
      if (far) { this.farSurf(this.far(L, s), X0, Z0, step, N, sf); continue; }
      const P = this.plan(L, s), S = P.S, m = P.m;
      for (let k = 0; k < N; k++) { const lz = Math.floor(Z0 + (k - 1) * step + step / 2) - P.oz; if (lz < 0 || lz >= S) continue; for (let i = 0; i < N; i++) { const lx = Math.floor(X0 + (i - 1) * step + step / 2) - P.ox; if (lx < 0 || lx >= S) continue; const id = P.lf[m[lz * S + lx]]; if (id) sf[k * N + i] = id; } }
    }
  },
  // Land.buildLod hook: buildings as stacked boxes (walls, window bands on tall ones, stepped roofs), the town wall and the trees.
  // big: 0 — first-level tiles (full detail), 1 — second level (one roof box), 2 — third level (one box per volume, in the roof colour)
  lodBox(L, X0, Z0, size, big, box, qb) {
    for (const s of this.over(L.T, X0, Z0, X0 + size - 1, Z0 + size - 1, [])) {
      if (big && this.farOn) { this.farBox(this.far(L, s), s, X0, Z0, size, big, box, qb); continue; }
      const P = this.plan(L, s), gy = s.y, st = ++this.stamp, I = P.I;
      const bx0 = Math.max(0, X0 - P.bx) >> 5, bz0 = Math.max(0, Z0 - P.bz) >> 5, bx1 = Math.max(0, X0 + size - 1 - P.bx) >> 5, bz1 = Math.max(0, Z0 + size - 1 - P.bz) >> 5;
      for (let bz = bz0; bz <= bz1; bz++) for (let bx = bx0; bx <= bx1; bx++) {
        const g = P.grid.get(bz * 1024 + bx); if (!g) continue;
        for (const b of g.b) { if (b._t === st) continue; b._t = st; if (b.x1 < X0 || b.x0 >= X0 + size || b.z1 < Z0 || b.z0 >= Z0 + size) continue; for (const v of b.vols) this.lodVol(v, gy, X0, Z0, big, box, qb, I); }
        if (!big) {
          for (const b of g.x) if (b[7] && b[7] !== st + 1) { b[7] = st + 1; box(qb, b[0] - X0, gy + b[1], b[2] - Z0, b[3] + 1 - X0, gy + b[4] + 1, b[5] + 1 - Z0, b[6]); }
          for (const t of g.t) { if (t._t === st) continue; t._t = st; const x = t.x - X0, z = t.z - Z0; if (x < 0 || z < 0 || x >= size || z >= size) continue; const r = Math.max(3, t.H * .26); box(qb, x - 1, gy, z - 1, x + 1, gy + t.H * .5, z + 1, L.B.bark); box(qb, x - r, gy + t.H * .4, z - r, x + r, gy + t.H, z + r, L.sleaf(t)); }
        }
      }
      if (P.wallR && big < 2) { const R = P.wallR, stp = big ? 16 : 6, n = Math.ceil(TAU * R / stp), h = stp / 2 + 1; for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.round(s.x + Math.cos(a) * R), z = Math.round(s.z + Math.sin(a) * R); if (x < X0 - h || z < Z0 - h || x >= X0 + size + h || z >= Z0 + size + h) continue; const v = P.m[(z - P.oz) * P.S + x - P.ox]; if (v === SM.ROAD || v === SM.PATH || v === SM.LINE) continue; box(qb, x - h - X0, gy, z - h - Z0, x + h - X0, gy + 18, z + h - Z0, I.wallC); } }
    }
  },
  // ---- the far look of a town (docs/WORLDGEN.md phase 6) ----
  // The far levels of cubes of 8 cells and more (big) read of a town only its surface on a lattice of 4 cells, its building volumes and
  // its wall: a record of plain data made once from the plan. A thread that makes one sends it to the page with its next answer, the page
  // keeps it and passes it to the other workers (FarShare in 32_land.js), so a town is planned for the far tiles by one thread, not by every
  // worker whose tiles it touches. Colours travel as [material, hex] and become ids of the land that reads them. The far tiles drawn from a
  // record are the tiles the plan drew, byte for byte (tools/gen.test.mjs golden, far tiles; tools/farrec.test.mjs).
  farOn: true,   // (tests: off draws the far tiles from the plans, as before)
  farOk(X0, Z0, step) { return this.farOn && step > 4 && !(step & 7) && !(X0 & 3) && !(Z0 & 3); },   // every sample of such a tile lies on the 4-cell lattice
  fkey(s) { return (Math.floor(s.x / ST_G) + 32768) * 65536 + (Math.floor(s.z / ST_G) + 32768); },
  far(L, s) {
    if (s.fr && s.fr.pal === L.pal) return s.fr;   // (not the land itself: a site outlives it in the list of plans)
    const T = L.T, k = this.fkey(s), got = T._fr && T._fr.get(k);
    let r = got;
    if (!r) { r = this.farRec(L, s, this.plan(L, s)); (T._fr || (T._fr = new Map())).set(k, r); if (T._frOut) T._frOut.push([k, r]); }
    // kept for the last towns seen (a record of a city is a few hundred KB): an older one is made or asked for again
    const keep = this.farKeep(); this.frl.push(s); while (this.frl.length > keep) this.frl.shift().fr = null;
    if (T._fr.size > 2 * keep) for (const q of T._fr.keys()) { if (T._fr.size <= 2 * keep) break; if (q !== k) T._fr.delete(q); }
    return s.fr = this.farUse(L, r);
  },
  frl: [],
  farKeep() { return typeof Mem !== 'undefined' && Mem.small() ? 16 : 48; },   // (a worker has its page's budget: LodPool.serve 'land')
  // the record of plan P: plain data, no ids of this land
  farRec(L, s, P) {
    const pal = [], pk = new Map(), key = id => { if (!id) return 0; let i = pk.get(id); if (i === undefined) { pal.push(L.pal[id]); pk.set(id, i = pal.length); } return i; };
    const S = P.S, ox4 = Math.ceil(P.ox / 4) * 4, oz4 = Math.ceil(P.oz / 4) * 4, W4 = Math.floor((P.ox + S - 1 - ox4) / 4) + 1, H4 = Math.floor((P.oz + S - 1 - oz4) / 4) + 1, m4 = new Uint8Array(W4 * H4);
    for (let j = 0; j < H4; j++) for (let i = 0; i < W4; i++) m4[j * W4 + i] = P.m[(oz4 + 4 * j - P.oz) * S + ox4 + 4 * i - P.ox];
    const lf = Array.from(P.lf, key), bi = new Map(), B = [], V = [];
    const vol = v => ({ lo: v.lo ? 1 : 0, y0: v.y0, h: v.h, x0: v.x0, z0: v.z0, x1: v.x1, z1: v.z1, fh: v.fh, band: v.band ? 1 : 0, gl: v.gl ? 1 : 0, acc: v.acc, ws: v.ws, wh: v.wh, wl: key(v.wl), rt: v.rt, gx: v.gx, k: v.k, cap: v.cap, o: v.o, rid: key(v.rid) });
    const grid = [];   // [bucket key, building indices...] in the order of the plan's grid
    for (const [g, c] of P.grid) { const l = [g]; for (const b of c.b) { let i = bi.get(b); if (i === undefined) { i = B.length; bi.set(b, i); B.push([b.x0, b.z0, b.x1, b.z1, V.length, b.vols.length]); for (const v of b.vols) V.push(vol(v)); } l.push(i); } if (l.length > 1) grid.push(l); }
    // the wall of the second far level (the third draws none): the points that do not stand on a street
    const w1 = []; if (P.wallR) { const R = P.wallR, stp = 16, n = Math.ceil(TAU * R / stp); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.round(s.x + Math.cos(a) * R), z = Math.round(s.z + Math.sin(a) * R), v = P.m[(z - P.oz) * S + x - P.ox]; if (v === SM.ROAD || v === SM.PATH || v === SM.LINE) continue; w1.push(x, z); } }
    return { y: s.y, ox4, oz4, W4, H4, m4, lf, bx: P.bx, bz: P.bz, grid, B, V, w1, wc: key(P.I.wallC), gl: key(P.I.lodGlass), pal };
  },
  // a record made ready for land L: its colours as L's ids
  farUse(L, r) {
    const id = [0]; for (const c of r.pal) id.push(L.bid(c[0], c[1]));
    const V = r.V.map(v => Object.assign({}, v, { wl: id[v.wl], rid: id[v.rid] })), grid = new Map(); for (const l of r.grid) grid.set(l[0], l.slice(1));
    return { pal: L.pal, r, lf: r.lf.map(i => id[i]), V, grid, I: { lodGlass: id[r.gl] }, wc: id[r.wc], seen: new Int32Array(r.B.length), st: 0 };
  },
  farSurf(F, X0, Z0, step, N, sf) {
    const r = F.r, m4 = r.m4, W4 = r.W4, H4 = r.H4, lf = F.lf;
    for (let k = 0; k < N; k++) { const j = (Z0 + (k - 1) * step + step / 2 - r.oz4) / 4; if (j < 0 || j >= H4) continue; for (let i = 0; i < N; i++) { const q = (X0 + (i - 1) * step + step / 2 - r.ox4) / 4; if (q < 0 || q >= W4) continue; const id = lf[m4[j * W4 + q]]; if (id) sf[k * N + i] = id; } }
  },
  farBox(F, s, X0, Z0, size, big, box, qb) {
    const r = F.r, gy = r.y, st = ++F.st, B = r.B, V = F.V;
    const bx0 = Math.max(0, X0 - r.bx) >> 5, bz0 = Math.max(0, Z0 - r.bz) >> 5, bx1 = Math.max(0, X0 + size - 1 - r.bx) >> 5, bz1 = Math.max(0, Z0 + size - 1 - r.bz) >> 5;
    for (let bz = bz0; bz <= bz1; bz++) for (let bx = bx0; bx <= bx1; bx++) {
      const g = F.grid.get(bz * 1024 + bx); if (!g) continue;
      for (const i of g) { if (F.seen[i] === st) continue; F.seen[i] = st; const b = B[i]; if (b[2] < X0 || b[0] >= X0 + size || b[3] < Z0 || b[1] >= Z0 + size) continue; for (let n = b[4]; n < b[4] + b[5]; n++) this.lodVol(V[n], gy, X0, Z0, big, box, qb, F.I); }
    }
    if (big < 2) { const w = r.w1, h = 16 / 2 + 1; for (let i = 0; i < w.length; i += 2) { const x = w[i], z = w[i + 1]; if (x < X0 - h || z < Z0 - h || x >= X0 + size + h || z >= Z0 + size + h) continue; box(qb, x - h - X0, gy, z - h - Z0, x + h - X0, gy + 18, z + h - Z0, F.wc); } }
  },
  lodVol(v, gy, X0, Z0, big, box, qb, I) {
    if (v.lo && !big) return;   // the first far level draws the boxes of the thing instead
    const yb = gy + v.y0, yr = yb + v.h, x0 = v.x0 - X0, z0 = v.z0 - Z0, x1 = v.x1 + 1 - X0, z1 = v.z1 + 1 - Z0, fh = v.fh;
    if (big === 2) { const pitched = v.rt === 'gable' || v.rt === 'hip' || v.rt === 'dome'; box(qb, x0, yb, z0, x1, yr + (pitched ? Math.min(v.cap, Math.min(x1 - x0, z1 - z0) * .3 * (v.rt === 'dome' ? 1 : v.k)) : 0), z1, pitched ? v.rid : v.acc === 3 ? I.lodGlass : v.wl); return; }
    if (!big && v.band && v.gl) { const a = v.acc === 3 ? 1 : v.ws, b = v.acc === 3 ? fh - 3 : v.ws + v.wh; for (let y = 0; y < v.h; y += fh) { box(qb, x0, yb + y, z0, x1, yb + y + a, z1, v.wl); box(qb, x0, yb + y + a, z0, x1, yb + y + b, z1, I.lodGlass); box(qb, x0, yb + y + b, z0, x1, yb + Math.min(v.h, y + fh), z1, v.wl); } }
    else box(qb, x0, yb, z0, x1, yr, z1, v.acc === 3 ? I.lodGlass : v.wl);
    const rt = v.rt, lx = v.x1 - v.x0 + 1, lz = v.z1 - v.z0 + 1, o = v.o;
    if (rt === 'gable' || rt === 'hip') {
      const alongX = v.gx != null ? !!v.gx : lx >= lz, half = (rt === 'hip' ? Math.min(lx, lz) : alongX ? lz : lx) / 2 + o, rise = Math.min(v.cap, half * v.k), n = big ? 1 : rise > 30 ? 4 : 3, top = rise < half * v.k ? rise / v.k : half;
      for (let i = 0; i < n; i++) { const ins = big ? top * .35 - o : top * i / n - o, ix = rt === 'hip' || !alongX ? ins : -o, iz = rt === 'hip' || alongX ? ins : -o; box(qb, x0 + ix, yr + rise * i / n - (i ? 0 : Math.min(2, o)), z0 + iz, x1 - ix, yr + (big ? rise * .6 : rise * (i + 1) / n), z1 - iz, v.rid); }
    } else if (rt === 'dome') { const r = Math.min(lx, lz) / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; box(qb, cx - r * .85, yr, cz - r * .85, cx + r * .85, yr + r * .55, cz + r * .85, v.rid); if (!big) box(qb, cx - r * .5, yr + r * .55, cz - r * .5, cx + r * .5, yr + r * .95, cz + r * .5, v.rid); }
  },
};
// the ranks of a region (Settle.mkRank) are a record of level R: no reads of other records, the land of its own 16 × 16 cells only
Lv.def('rank', { lv: 'R', make: (T, i, j) => Settle.mkRank(T, i, j) });
// small palette helpers used by the architect
const L_glass = (I, rnd) => rnd.pick(I.tints);

// ---------- the streets of towns: profiles with lanes, directions and markings ----------
// A street is no longer a width alone but a profile: how many lanes each way, how wide a lane is, whether it is one-way, a parking strip at
// each kerb, the sidewalk. A city has avenues of two lanes each way, its streets one lane each way with a parking strip at both kerbs, and
// the old centre (where the culture of the town keeps one) narrow one-way lanes. Towns are the same one size smaller, villages have plain
// two-way lanes. A profile belongs to one street (all the pieces it is drawn in share it, `id` = whose asphalt a cell is), so markings, the
// cars of the residents (37_urban.js), the navigator and the services (73_navi.js) read the same lanes.
// Directions: the right-hand side of a piece going from (ax, az) to (bx, bz) is (-uz, ux), like the lanes of 37_urban.js and 74_town.js.
// The cars are 10.5 cells (11.5 with the mirrors; build/items/71_cars.mjs CAR.grown), so a lane is 1.85 cars as in life (a car 1.8 m, a lane
// 3.3 m): 19 or 20 cells, a parking strip 12 (2.4 m), sidewalks 6 to 15 (1.2 to 3 m: two people pass on a lane, a crowd on an avenue), the gap
// between the halves of an avenue 4; every lane of a village street at least 14 cells (2.8 m for a 2.1 m car, build/scale.mjs street.lane.village).
// The street furniture is on the scale of the 1.75 m person and the 11.8 m bus (build/scale.mjs): street lamps 4 to 8 m tall, the kerb kept
// free 36 cells each way of a bus stop (a bus is 59 cells long), car parks with stalls 14 wide (37_garage.js).
// Town storeys are to the scale of the person too: 18 cells floor to floor (3.6 m; 19 in the styles of 15), so that a shop on the ground floor
// is 3.4 m clear and a flat 3.4 m too; sills, windows, shop windows (gs) and awnings grow with the storey.
// The piers of a porch, an arcade or a veranda stand open (A.doors walks through them to the door), and a village house turns its front to the
// street of its slot (place fr).
const townFh = fh => Math.max(18, fh + 4);
const tallSt = st => { const fh = townFh(st.fh), k = fh / st.fh, w = st.win; return Object.assign({}, st, { fh, gs: 10, win: [w[0], w[1], Math.round(w[2] * k), Math.round(w[3] * k)] }); };   // gs — the shop windows of a ground floor
const LAMP_TOP = { modern: 1, iron: 4, wood: 2, rustic: 2 };   // the top of a lamp over the height h of its post
const lampH = (fu, kind) => fu === 'modern' ? [26, 26, 40][kind] : fu === 'wood' ? [17, 21, 23][kind] : fu === 'rustic' ? [16, 21, 21][kind] : [18, 22, 28][kind];
const LAMP_H = () => { const t = k => Math.min(...Object.keys(LAMP_TOP).map(f => lampH(f, k) + LAMP_TOP[f])); return { village: t(0), town: t(1), city: lampH('modern', 2) + 1 }; };   // the lowest lamp top of a village and a town, the lamp of a city avenue (tools/scale.test.mjs)
const STOP_R = 36;   // no parked car this near a bus stop
const PIT_W = 14;   // the width of a stall of a car park
// how many of the side streets of the old centre are one-way, by the family of the town's culture (a town draws its own share around it)
const STR_OW = { euro: .7, medit: .75, asian: .55, adobe: .65, nordic: .45, brick: .5, modern: .3, rustic: .12, tropic: .3 };
const Street = {
  // c: class (0 avenue, 1 street, 2 narrow two-way lane, 3 one-way lane), n: lanes each way (one-way: all of them), ow: one-way (along the
  // piece), lw: lane width, cl: half the gap between the two directions, pk: the parking strip at each kerb, sw: the sidewalk, w: half the asphalt
  mk(c, n, ow, lw, cl, pk, sw) { return { c, n, ow, lw, cl, pk, sw, w: ow ? n * lw / 2 + 1.5 + pk : cl + n * lw + pk, id: 0 }; },
  // the profiles of a village, a town, a city: [main street, street, lane, old one-way lane, one-way street of a pair]
  set(kind, gw) {
    const M = (...a) => this.mk(...a);
    // WVS_GW (34_weave.js): a town's streets to the measure of a real small town: the main street two lanes with sidewalks, a street with
    // narrow sidewalks, the lanes of the old core with none (a lane 2.8 m each way, a one-way lane 3.8 m: still a car and a half)
    if (kind && gw >= WVS_GW) return (this._wvs || (this._wvs = [null,
      [M(1, 1, 0, 15, 0, 0, 8), M(1, 1, 0, 14, 0, 0, 5), M(2, 1, 0, 14, 0, 0, 0), M(3, 1, 1, 16, 0, 0, 0), M(1, 2, 1, 15, 0, 0, 5)],
      [M(1, 1, 0, 17, 0, 0, 10), M(1, 1, 0, 15, 0, 0, 6), M(2, 1, 0, 14, 0, 0, 0), M(3, 1, 1, 16, 0, 0, 0), M(1, 2, 1, 15, 0, 0, 6)],
    ]))[kind];
    if (!kind) return this._vln || (this._vln = [M(2, 1, 0, 18, 0, 0, 0), M(2, 1, 0, 16, 0, 0, 0), M(2, 1, 0, 14, 0, 0, 0), M(2, 1, 0, 14, 0, 0, 0), M(2, 1, 0, 16, 0, 0, 0)]);
    return (this._car || (this._car = [null,
      [M(1, 1, 0, 19, 0, 12, 12), M(1, 1, 0, 19, 0, 0, 10), M(2, 1, 0, 14, 0, 0, 6), M(3, 1, 1, 16, 0, 0, 6), M(1, 2, 1, 17, 0, 0, 10)],
      [M(0, 2, 0, 20, 4, 0, 15), M(1, 1, 0, 19, 0, 12, 12), M(2, 1, 0, 15, 0, 0, 6), M(3, 1, 1, 16, 0, 0, 6), M(1, 2, 1, 17, 0, 0, 10)],
    ]))[kind];
  },
  // the same street both ways (a one-way lane that turned out to be a dead end, or the piece the net cannot do without): the width stays
  two(p) { return Object.assign({}, p, { c: p.c === 3 ? 2 : p.c, ow: 0, n: 1, lw: p.w - p.pk, cl: 0 }); },
  // how far right of the middle of the piece lane k drives: two-way k = 0 the inner lane … n − 1 the kerb lane; one-way k = 0 the left … n − 1 the right
  off(p, k) { return p.ow ? (k + .5) * p.lw - p.n * p.lw / 2 : p.cl + (k + .5) * p.lw; },
  // the lane a car keeps to: the kerb lane, on two lanes each way some take the inner one (r: a number of the drive, 0..1)
  lane(p, r) { return this.off(p, p.n > 1 && r > .62 ? p.n - 2 : p.n - 1); },
  v(p) { return [28, 22, 15, 13][p.c]; },        // cells a second
  cost(p) { return [.85, 1, 1.5, 1.25][p.c]; },  // the price of a cell of it for a car
  // may a car go along edge e (of Urban.graph: a → b is the way of its piece) leaving node n
  go(e, n) { return e.cc !== Infinity && (!e.p || !e.p.ow || e.a === n); },

  // The net of the plan must stay one where every place can be reached from every other by car: a one-way piece that leads out of the part
  // that is (a dead end, a stub past the last crossing, a loop of one-way lanes) becomes two-way there. G: [x0, z0, x1, z1, w, profile] of
  // every piece, chk: may a joint join two points (Urban.graph); returns the pieces with the two-way parts cut out of their one-way streets.
  // (a generator: a step of the plan ends after the graph of every round and after the round, Settle.step)
  *joinG(G, chk) {
    if (typeof Urban === 'undefined' || !G.some(g => g[5] && g[5].ow)) return G;
    for (let it = 0; it < 8; it++) {
      const { N, E, main } = Urban.graph(G, chk, 1), n = N.length; yield 'joints'; const comp = this.scc(N, E, main);
      const sz = new Map(); for (let i = 0; i < n; i++) if (comp[i] >= 0) sz.set(comp[i], (sz.get(comp[i]) || 0) + 1);
      let big = -1, bs = 0; for (const [k, v] of sz) if (v > bs) { bs = v; big = k; }
      const cut = new Map();   // piece → [[t0, t1], …] that become two-way
      for (const e of E) if (e.p && e.p.ow && e.gi != null && N[e.a].g === main && (comp[e.a] !== big || comp[e.b] !== big || it === 7)) { let l = cut.get(e.gi); if (!l) cut.set(e.gi, l = []); l.push([e.t0, e.t1]); }
      if (!cut.size) break;
      const out = [];
      G.forEach((g, i) => {
        const l = cut.get(i); if (!l) { out.push(g); return; }
        l.sort((a, b) => a[0] - b[0]); const R = []; for (const r of l) { const q = R[R.length - 1]; if (q && r[0] <= q[1] + 1e-6) q[1] = Math.max(q[1], r[1]); else R.push(r.slice()); }
        const tw = this.two(g[5]), pt = t => [g[0] + (g[2] - g[0]) * t, g[1] + (g[3] - g[1]) * t], piece = (t0, t1, p) => { if (t1 - t0 < 1e-6) return; const a = pt(t0), b = pt(t1); out.push([a[0], a[1], b[0], b[1], g[4], p]); };
        let t = 0; for (const r of R) { piece(t, r[0], g[5]); piece(r[0], r[1], tw); t = r[1]; } piece(t, 1, g[5]);
      });
      G = out; yield 'joints';
    }
    return G;
  },
  // a net cut again later (Urban.keep: a house or a yard put over a street; the navigator's car net leaves out what a car cannot take) may leave a
  // one-way piece that leads nowhere: such edges are driven both ways, until every place of the part `main` can be reached from every other
  fix(N, E, main) {
    if (!E.some(e => e.p && e.p.ow)) return;
    for (let it = 0; it < 8; it++) {
      const comp = this.scc(N, E, main), sz = new Map(); for (let i = 0; i < N.length; i++) if (comp[i] >= 0) sz.set(comp[i], (sz.get(comp[i]) || 0) + 1);
      let big = -1, bs = 0; for (const [k, v] of sz) if (v > bs) { bs = v; big = k; }
      let n = 0;
      for (const e of E) if (e.p && e.p.ow && N[e.a].g === main && (comp[e.a] !== big || comp[e.b] !== big || it === 7)) { const tw = this.two(e.p), k = this.cost(tw) / this.cost(e.p); e.p = tw; if (e.c != null) e.c *= k; if (e.cc != null && e.cc !== Infinity) e.cc *= k; n++; }
      if (!n) break;
    }
  },
  // strongly connected parts of the part `main` of a net (Tarjan without recursion): comp[node] (−1 outside main)
  scc(N, E, main) {
    const n = N.length, idx = new Int32Array(n).fill(-1), low = new Int32Array(n), on = new Uint8Array(n), comp = new Int32Array(n).fill(-1), S = [], C = [];
    let k = 0, nc = 0;
    for (let r = 0; r < n; r++) {
      if (idx[r] >= 0 || N[r].g !== main) continue;
      C.push([r, 0]); idx[r] = low[r] = k++; S.push(r); on[r] = 1;
      while (C.length) {
        const f = C[C.length - 1], v = f[0], es = N[v].e;
        if (f[1] < es.length) {
          const e = E[es[f[1]++]]; if (!this.go(e, v)) continue; const w = e.a === v ? e.b : e.a;
          if (idx[w] < 0) { idx[w] = low[w] = k++; S.push(w); on[w] = 1; C.push([w, 0]); } else if (on[w]) low[v] = Math.min(low[v], idx[w]);
        } else {
          C.pop(); if (C.length) { const u = C[C.length - 1][0]; low[u] = Math.min(low[u], low[v]); }
          if (low[v] === idx[v]) { let w; do { w = S.pop(); on[w] = 0; comp[w] = nc; } while (w !== v); nc++; }
        }
      }
    }
    return comp;
  },

  // Markings, painted once all the streets are laid (before the lots): the line between the two directions (dashed, double and solid on an
  // avenue), the lines between lanes, the edge of the parking strip, arrows on one-way streets. Only on the asphalt of the street itself
  // (own[cell] = its id): a crossing stays clean.
  paint(o) {
    const { segs, m, S, own, ROAD, LINE } = o, len0 = new Map();
    for (const g of segs) {
      const p = g[7]; if (!p || !p.mk) continue;
      const [ax, az, bx, bz, w] = g, len = g[6], ux = (bx - ax) / len, uz = (bz - az) / len, rx = -uz, rz = ux, L0 = len0.get(p.id) || 0; len0.set(p.id, L0 + len);
      const put = (t, s) => { const x = Math.round(ax + ux * t + rx * s), z = Math.round(az + uz * t + rz * s); if (x < 0 || z < 0 || x >= S || z >= S) return; const q = z * S + x; if (m[q] === ROAD && own[q] === p.id) m[q] = LINE; };
      const line = (s, dash) => { for (let t = 0; t <= len; t += .5) if (!dash || (L0 + t) % 12 < 6) put(t, s); };
      if (p.ow) {
        if (p.mk > 1) for (let k = 1; k < p.n; k++) line(k * p.lw - p.n * p.lw / 2, true);
        // an arrow in every lane where the street passes a multiple of 70 cells (the whole arrow on this piece)
        const at = Math.ceil((L0 + 8) / 70) * 70 - L0; if (at <= len - 8) for (let k = 0; k < p.n; k++) { const s0 = this.off(p, k); for (let t = at - 7; t <= at + 1; t += .5) put(t, s0); for (let j = 0; j <= 4; j++) for (let s = -(4 - j); s <= 4 - j; s += .5) put(at + 1 + j, s0 + s); }
      } else if (p.mk < 2) continue;
      else if (p.n > 1) {
        line(-p.cl + .5, false); line(p.cl - .5, false);
        for (let k = 1; k < p.n; k++) for (const sd of [1, -1]) line(sd * (p.cl + k * p.lw), true);
      } else if (p.lw >= 9) line(0, true);
      if (p.pk && p.mk > 1) for (const sd of [1, -1]) line(sd * (w - p.pk), false);
    }
  },
  // Kerb parking: bays of 27 cells (23 where the strip is narrower) along the parking strips, where the kerb has sidewalk all along (no crossing, no car park, no zebra,
  // no bus stop). Each bay's two ends are painted. Returns [{ x, z, yaw }] (world cells; yaw the way the nose points: with the traffic of that side)
  bays(o) {
    const { P, segs, m, S, own, ROAD, LINE, WALK, LOT } = o, out = [], at = (x, z) => { x = Math.round(x); z = Math.round(z); return x < 0 || z < 0 || x >= S || z >= S ? -1 : z * S + x; };
    for (const g of segs) {
      const p = g[7]; if (!p || !p.pk || !p.mk) continue;
      const [ax, az, bx, bz, w, sw] = g, len = g[6], ux = (bx - ax) / len, uz = (bz - az) / len, rx = -uz, rz = ux, BL = p.pk >= 12 ? 27 : 23, bh = BL / 2;   // the bays hold the longer cars
      for (const sd of [1, -1]) for (let t = bh + 1.5; t <= len - bh - 1.5; t += BL) {
        let ok = true;
        for (let a = -bh; a <= bh && ok; a += 1) {
          for (let s = w - p.pk + 1; s <= w - .5 && ok; s += 1) { const q = at(ax + ux * (t + a) + rx * s * sd, az + uz * (t + a) + rz * s * sd); if (q < 0 || m[q] !== ROAD || own[q] !== p.id) ok = false; }
          const k = at(ax + ux * (t + a) + rx * (w + 1) * sd, az + uz * (t + a) + rz * (w + 1) * sd), j = at(ax + ux * (t + a) + rx * (w + sw + 1.5) * sd, az + uz * (t + a) + rz * (w + sw + 1.5) * sd);
          if (k < 0 || m[k] !== WALK || j >= 0 && m[j] === LOT) ok = false;
        }
        const s0 = sd * (w - p.pk / 2), x = ax + ux * t + rx * s0, z = az + uz * t + rz * s0;
        if (!ok || P.stops.some(q => Math.hypot(q.x - P.ox - x, q.z - P.oz - z) < STOP_R) || P.zeb.some(q => Math.hypot(q[0] - P.ox - x, q[1] - P.oz - z) < 16)) continue;
        for (const a of [-bh, bh]) for (let s = w - p.pk; s <= w - .5; s += .5) { const q = at(ax + ux * (t + a) + rx * s * sd, az + uz * (t + a) + rz * s * sd); if (q >= 0 && m[q] === ROAD && own[q] === p.id) m[q] = LINE; }
        const fwd = p.ow || sd > 0;   // the right-hand kerb faces the way of the piece; the left one of a two-way street the other way
        out.push({ x: P.ox + x, z: P.oz + z, yaw: Math.atan2(ux, uz) + (fwd ? 0 : Math.PI) });
      }
    }
    return out;
  },
};
