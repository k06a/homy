// The cast of the world's makers, by interests (docs/ARCHITECTURE.md "A meeting is a search by interests").
// A maker is described by what it cares about, never by the cells it takes: each interest names the function of the game that
// already measures it (so the description cannot drift from the code: tools/meet.test.mjs PART=cast asks for every one), and each
// pattern is a move the maker can make without losing an interest. A meeting of two makers is settled in one of four ways:
//   ban    one side refuses the other by a rule of its own (a zone, a pad, "no tree within n cells"): domination
//   order  the maker made earlier stands and the later one goes round: domination by the order of making
//   forms  each side offers listed forms and a rule picks a pair (Meet.settle; the bridge kinds, the junction kinds)
//   seek   the joint variants are searched by the interests of both (Meet.seek): the third variant is found, an open meeting is counted
// The list of bans and orders is the work that is left; `node tools/meet.cast.mjs` prints it, `open` the meetings no pattern settles yet.
//   node tools/meet.cast.mjs            the table of meetings by how they are settled
//   node tools/meet.cast.mjs <maker>    one maker: its interests, its patterns, its meetings
export const MAKERS = {
  land: { files: ['31_terrcrag', '31_ecotone', '31_terrain', '31_terrforms', '31_terrgeo', '31_terrkarst', '31_terrkarst_deep'], is: 'the relief, the waters and the rock: the level everything else reads',
    wants: { 'its slopes run on unbroken': 'Terr.at', 'water finds its way down': 'Terr.river', 'a cave keeps its roof': 'Terr.cavOpen', 'the shore keeps its line': 'Terr.coast', 'no border drawn with a ruler': 'Eco.biome' },
    moves: { patches: 'two kinds of ground stand in patches in each other', scree: 'the rock gives stones to the slope under it', benches: 'a high face goes down by ledges that hold soil', terrace: 'a slope is stepped instead of levelled', culvert: 'water passes under what crosses it', 'cut and fill': 'earth moved along a line balances' } },
  trees: { files: ['31_terrlife', '33_species', '33_flora'], is: 'the trees, the giants, the undergrowth and the ground cover of the land',
    wants: { 'soil on its own patch': 'Terr.smallAt', 'the crown its species grows': 'Sp.reach', 'light among the trunks': 'Wood.keep', 'a giant its roots': 'Terr.giant1' },
    moves: { aside: 'the stem stands anywhere on its patch', kin: 'a tree of another species of the same land whose whole crown has room', lift: 'the crown is carried up on a clear stem', slim: 'a younger tree (costs the crown: a truce)', bush: 'a low plant of the same land in its stead' } },
  wood: { files: ['33_species'], is: 'the woods as stands with gaps and trails',
    wants: { 'a closed roof': 'Wood.stand', 'a way between the trunks': 'Wood.on' }, moves: { gap: 'a clearing where the stand is thin anyway', trail: 'a path bends between trunks' } },
  place: { files: ['34_settle', '34_settle_plan', '35_marks', '34_settle_work', '34_vill', '34_weave', '34_epoch', '37_urban', '37_estate', '37_garage', '38_plaza', '36_arch', '36_cult', '36_detail', '36_vern'], is: 'a village, a town, a city: its ground, ways, lots, houses and squares',
    wants: { 'ground level enough to build on': 'Settle.geoSite', 'a door its way out': 'Settle.doorRect', 'headroom over every way': 'Meet.need', 'a trunk off the ways and walls': 'Meet.need', 'a gate where a road comes in': 'Edge.gates' },
    moves: { terrace: 'the ground of a place in levels along the slope', 'lot to its street': 'a lot turns with its street', yard: 'a yard is laid round what stands there', pit: 'a paved way leaves a pit of soil' } },
  house: { files: [], is: 'a building of a place on its lot (its files are the place\'s: the lot of Settle.plan, the walls of 36_arch)',
    wants: { 'light before its windows': 'Meet.walls', 'a wall shared where a neighbour touches': 'Meet.walls', 'its door on its street': 'Settle.doorRect', 'a lot as wide as its type': 'Arch.next' },
    moves: { aside: 'the lot slides along its street', join: 'the lot takes the crack to its neighbour for a room', party: 'two walls that touch are one, blind on both sides', open: 'a blind wall with air before it has windows', slim: 'a narrower house (a truce)' } },
  road: { files: ['35_roads', '39_edge'], is: 'the road network between the places',
    wants: { 'a climb its class drives': 'Roads.climb', 'bends its class takes': 'Roads.bend', 'cheap ground under the line': 'Roads.cost', 'its corridor clear': 'Roads.on' },
    moves: { bend: 'the line bends at its midpoints', verge: 'the corridor narrows to the carriageway where nothing is driven', 'cut and fill': 'the profile cuts a bump and fills a dip' } },
  span: { files: ['35_span', '35_tunnel', '35_stair'], is: 'bridges, tunnels and stairs: a way kept at its height where the land leaves it',
    wants: { 'the gorge closed at its rims': 'Span.close', 'a pier on ground that bears it': 'Span.free', 'a ridge narrower than the bore is long': 'Tunnel.open' },
    moves: { kind: 'one of the bridge kinds by span, depth and water', pier: 'a pier moves along the span', bore: 'under the ridge instead of over it' } },
  junction: { files: ['35_xing'], is: 'where two ways cross: junctions and interchanges',
    wants: { 'each way its height': 'Xing.holds', 'room for the ramps': 'Xing.free', 'turns no sharper than a ramp drives': 'Xing.ramp' },
    moves: { kind: 'one of the junction kinds by classes, angle and relief', level: 'one way lifted or cut by the clearance' } },
  rail: { files: ['35_track', '35_track_net', '35_track_prof', '35_track_route', '35_track_trunk'], is: 'the railways: lines, stations, grade',
    wants: { 'a gentle grade': 'Rail.prof', 'wide curves': 'Rail.bend', 'a platform level with its town': 'Rail.spt', 'a road to every station': 'Rail.sroad' },
    moves: { slide: 'the line slides along the edge of a town', loop: 'a loop instead of a terminus', viaduct: 'over a way or water it cannot meet at grade' } },
  port: { files: ['38_port', '38_dock', '35_rent'], is: 'sea ports, piers, basins and the boats for hire',
    wants: { 'water under the keel': 'Port.keel', 'room to swing': 'Port.room', 'a shore near its town': 'Port.shore', 'a lane clear of ways': 'Port.clear' },
    moves: { pier: 'the pier runs out to deep water instead of dredging', berth: 'a berth on the lee side' } },
  seaway: { files: ['38_seaway'], is: 'the water the ships use where a way crosses it',
    wants: { 'the air draught of the tallest ship': 'Seaway.lift', 'no pier in the lane': 'Seaway.free' }, moves: { high: 'the deck held over the ships', open: 'a bascule span on the world clock' } },
  air: { files: ['38_air', '38_airslot'], is: 'airports and the air they need',
    wants: { 'dry even ground for the runway': 'Air.site', 'approaches clear of anything tall': 'Air.ceil', 'a road to the forecourt': 'Air.road' }, moves: { turn: 'the runway turns to the open side', low: 'what stands under an approach stays under its surface' } },
  works: { files: ['35_mill', '35_ski', '33_odds', '35_under'], is: 'mills and wind farms, lifts and pistes, rocks and odd things, what lies under a place',
    wants: { 'wind over the sweep': 'MillGen.sweep', 'a yard round the machine': 'MillGen.yard', 'a field the plough can turn on': 'Terr.onField', 'animals inside their fence': 'Terr.penNear' },
    moves: { site: 'another site of the same cell', hedge: 'a field edge takes the trees the field cannot' } },
};
// who meets whom: [a, b, how it is settled now, by what, the third variants worth a pattern]
export const MEETINGS = [
  ['trees', 'place', 'seek', 'Meet.grow2', 'the land\'s trees and the trees a place plants; open: a wall too near for any crown (a columnar form, a tree in a court). Left by bans: the trees of squares (Plaza), estate rows, deletions by later steps of the plan'],
  ['trees', 'road', 'seek', 'Meet.road', 'the tree steps aside on its patch, carries its crown over the way or gives its place to a kin (an avenue). Left by a ban: the trunk off the verge (Terr.clear); left to the road: the line bent round a giant (Roads.cost reads the giants)'],
  ['trees', 'rail', 'seek', 'Meet.road', 'the same search as beside a road (Roads.over knows the bed of a railway); open: a cutting that keeps its wood up to the fence'],
  ['trees', 'works', 'ban', 'Terr.onField', 'a hedge on the field edge, a tree in the corner a plough leaves; shade trees in a pen'],
  ['trees', 'air', 'forms', 'Air.ceil', 'already a form of the tree (kept under the surface); the low species of the land first'],
  ['trees', 'port', 'ban', 'Terr.clear', 'a row behind the quay'],
  ['wood', 'place', 'ban', 'Wood.stand', 'a wood runs into the place as a park; the trails of the wood end at its gates'],
  ['wood', 'road', 'ban', 'Wood.on', 'a road through a wood under a closed roof (crowns lifted, trunks off the verge)'],
  ['land', 'land', 'seek', 'Eco.cover', 'two biomes, rock and turf, a water and its margin: a band where both stand. Open: giants and rare trees keep the plain biome'],
  ['land', 'place', 'ban', 'Settle.pad', 'its edge is a face of the land (Eco.face); open are the terraces: the ground of a place in levels (ST_LVL) instead of one pad'],
  ['land', 'road', 'forms', 'Eco.face', 'the skirt is benched, stony or green by its height and ground (Eco.work), the line by Roads.prof; open: a culvert where a stream is crossed'],
  ['land', 'rail', 'forms', 'Eco.face', 'the same skirt and the same open as a road, with a gentler grade'],
  ['land', 'port', 'ban', 'Port.pad', 'a longer pier to deep water instead of a dredged basin'],
  ['land', 'air', 'ban', 'Air.pad', 'its edge is a face of the land (Eco.face); open: the runway turned along the contour'],
  ['land', 'works', 'order', 'MillGen.site', 'a mill on the knoll the land has'],
  ['place', 'road', 'order', 'Edge.gates', 'the gate is a meeting already (a record both read); the line of the road and the main street searched together'],
  ['place', 'rail', 'order', 'Rail.slide', 'the station square: the platform and the street to it searched together'],
  ['place', 'port', 'order', 'Port.site', 'the quay as a street of the town'],
  ['place', 'air', 'order', 'Air.site', 'kept apart on purpose (noise): the road between them is the meeting'],
  ['place', 'works', 'order', 'MillGen.site', 'a mill at the edge of its village, the field ways as its streets'],
  ['house', 'house', 'seek', 'Meet.walls', 'neighbours along a street: joined wall to wall or a yard of light apart, the wall decided by what stands before it. Open: walls short of light at the backs and corners of lots (back yards as one green, a court), a window into a window, the sun side'],
  ['place', 'place', 'order', 'Settle.earlier', 'two places grown together share a street (a town over a cell border)'],
  ['road', 'road', 'forms', 'Xing.pair', 'the kinds are scored already (Xplan): the nearest thing to a search in the code'],
  ['road', 'rail', 'forms', 'Rail.passes', 'a level crossing or a bridge by classes'],
  ['road', 'seaway', 'forms', 'Seaway.lift', 'high or open; a way that can take neither stops the voyage (an open meeting, counted by Seaway.sails)'],
  ['rail', 'seaway', 'order', 'Seaway.rail', 'a railway never opens: a high viaduct or a line round the bay'],
  ['road', 'air', 'order', 'Air.dodge', 'the road goes round the field'],
  ['road', 'works', 'ban', 'Roads.on', 'a field way is the road\'s own verge'],
  ['span', 'land', 'forms', 'Span.pick', 'a pier on rock out of the stream'],
  ['span', 'span', 'order', 'Span.sib', 'two decks over one gorge share their piers'],
];
if (import.meta.url === `file://${process.argv[1]}`) {
  const who = process.argv[2];
  if (who) { const m = MAKERS[who]; if (!m) { console.error('makers: ' + Object.keys(MAKERS).join(' ')); process.exit(2); }
    console.log(`${who}: ${m.is}\n  files: ${m.files.join(' ')}`); for (const [k, f] of Object.entries(m.wants)) console.log(`  wants ${k}  (${f})`); for (const [k, f] of Object.entries(m.moves)) console.log(`  can   ${k}: ${f}`);
    for (const [a, b, how, by, next] of MEETINGS) if (a === who || b === who) console.log(`  meets ${a === who ? b : a}: ${how} (${by}) → ${next}`);
  } else { const by = {}; for (const m of MEETINGS) (by[m[2]] || (by[m[2]] = [])).push(m);
    for (const how of ['seek', 'forms', 'order', 'ban']) { console.log(`${how} (${(by[how] || []).length})`); for (const [a, b, , f, next] of by[how] || []) console.log(`  ${a} × ${b}  ${f}\n      → ${next}`); } }
}
