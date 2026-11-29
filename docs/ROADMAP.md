# 🗺️ Homy world roadmap

A backlog of **740 concrete additions** to the living world, grouped into **47 batches**. One batch is one pull request and one build number. Baseline: build v42 (families with ~50 activities, cars with crews, five street shops, 28 animal species with homes, aliens and magical creatures, grown trees, sea surf, nine biomes, settlements in nine styles).

How to read a batch header:

- **Delight** ★ to ★★★★★: how much a player notices and enjoys it.
- **Effort** S (an evening), M (a solid PR), L (a new system plus content).
- **Lane**: the source file that takes most of the edits. Two batches in the same lane should not run in parallel.
- **Needs**: shared kits from the next section. A batch whose kit does not exist yet builds the kit first (and gets one size bigger).

Batches are ordered by delight per effort inside each wave, and waves are ordered so that every kit is built by the first batch that needs it.

## 🧰 Shared kits

Most of the backlog is content, and content is cheap once it is a table row instead of new code. These kits turn "add a bus" or "add an owl" into a row.

| Kit | Lives in | What it gives | Status |
|---|---|---|---|
| **K1 Vehicle kit** | `74_town.js` | Table-driven vehicles: size, seats, speed, hitch for trailers, route type, siren, solid body, a seat for the player | in progress (solid rideable cars) |
| **K2 Settlement population** | `34_settle.js`, `76_life.js`, `74_town.js` | Walkers and cars inside cities and villages, spawned from the plan mask (`SM.WALK`, `PLAZA`, `ROAD`) under `Sim.live` | to build (batch 11) |
| **K3 Road graph** | `31_terrain.js`, `34_settle.js` | Seed-driven roads between settlements and the home street; vehicles route along it | to build (batch 24) |
| **K4 Venue kit** | `46_shop.js` | A building template with interior spots, staff roles and opening hours, used both on the home street and inside settlements | to build (batch 13) |
| **K5 Public activities** | `76_life.js` | `LIFE_ACTS` at public spots (bench, park, venue), jobs, schedules by day of week | to build (batch 5) |
| **K6 Weather** | new `23_weather.js` | Clear, cloudy, rain, storm, fog, snow from seed and time; shader uniforms; hooks for people and animals | to build (batch 12) |
| **K7 Calendar** | new `77_calendar.js` | Day of week, season, holidays; an event scheduler that batches register into | to build (batch 27) |
| **K8 Particles** | new `21_fx.js` | Cheap GPU particles: smoke, spray, sparks, leaves, rain, snow, fireflies. Drawn from `Walk.scene`, so they work in VR | to build (batch 2) |
| **K9 Prop registry** | `31_terrain.js`, `32_land.js` | `Terr.props` kinds as rows by biome and zone, so a batch adds rows and a draw function | extend (batch 1) |
| **K10 Fauna behaviours** | `72_fauna.js` | Herds, follow, flee, chase, perch, daily schedules; species as rows | extend (batch 8) |
| **K11 Ambient sound** | `15_sfx.js` | Looped layers mixed by place, time and weather, plus positional one-shots | to build (batch 4) |
| **K12 Player actions** | `70_walk.js` | "Use" on things: sit, ride, hold, carry, feed, pick; small pockets | to build (batch 19) |
| **K13 Water craft** | `32_land.js`, `74_town.js` | Floating bodies on lake, sea and river paths; moorings | to build (batch 17) |
| **K14 Rail** | new `36_rail.js` | A track graph on the terrain and trains that follow it (wagons reuse K1) | to build (batch 30) |
| **K15 Flyers** | new `78_sky.js` | Sky paths for aircraft and balloons, visible on the far LOD | to build (batch 31) |

## 🚦 Rules for running batches in parallel

- Every batch touches `index.html`, `version.json` and `build/notes.mjs`. The second one to merge merges main, rebuilds with the next `BUILD_N` and adds its own notes entry.
- A batch that changes world generation bumps `GEN` in `75_save.js`; two such batches in parallel conflict there the same way.
- New catalog models go into a **new file** in `build/items/` per batch (for example `98_street.mjs`), never into an existing one.
- New systems go into a **new source file** with a free number prefix; existing files get only a hook line.
- Safe to run together: batches from different lanes. Not safe: two batches in the same lane, or a batch and the batch that builds its kit.
- Everything that moves asks `Sim.live(x, z)` before stepping. Everything drawn in the player's view goes through `Walk.scene`, otherwise it is missing in VR.
- Multi-cell things in the landscape come from a seed grid (like `Terr.props` or `Terr.lairs`), otherwise they are cut at column borders.

Lanes: **Town** (`74_town.js`), **Life** (`76_life.js`), **Settle** (`34_settle.js`), **Land** (`31_terrain.js`, `32_land.js`), **Flora** (`33_flora.js`), **Fauna** (`72_fauna.js`), **Shop** (`46_shop.js`), **Walk** (`70_walk.js`), **Render** (`20_gl.js`), **Sfx** (`15_sfx.js`), **Items** (`build/items/`), **New** (a new file only).

---

## 🌊 Wave 1: quick wins on what already exists

### 1. Street furniture / Уличная мебель
`Delight ★★★★★ · Effort S · Lane: Land + Items · Needs: K9`

1. Street benches along the sidewalk (three designs: wooden, cast iron, concrete)
2. Neighbours sit down on benches to rest, read the paper or feed pigeons
3. Litter bins next to benches and shop doors
4. Bus stop shelter with a bench and a route sign
5. Fire hydrants on street corners
6. Red post box that the postman empties
7. Phone booth
8. Bike racks with parked bicycles by the shops
9. Newspaper stand
10. Street clock on a pole showing the real time
11. Flower planters and hanging baskets on lamp posts
12. Bollards and low chain fences at crossings
13. Traffic lights at the zebra crossings (cars and walkers obey them)
14. Road signs: speed limit, crossing, school, dead end
15. Manhole covers and storm drains
16. Drinking fountain
17. Street name signs generated from the seed
18. Parking meters and painted parking bays

### 2. Tiny life / Мелкая жизнь
`Delight ★★★★★ · Effort M · Lane: New + Render · Needs: K8 (builds it)`

19. Smoke from chimneys, bent by the wind
20. Dust clouds behind cars on dirt roads
21. Splashes and ripples where something enters the water
22. Footprints in snow and wet sand that fade with time
23. Falling leaves in the autumn forest
24. Sakura petals drifting in the sakura biome
25. Dandelion fluff flying over meadows in the wind
26. Breath steam from people and animals in the snow biome
27. Sparks over fire pits, barbecues and fireplaces
28. Steam over kettles, pots and hot food
29. Spray and mist at the foot of waterfalls
30. Pollen and sun motes in forest light shafts
31. Flags and laundry flapping with the wind strength
32. Weather vanes on roofs that follow the wind direction
33. Birds sitting in a row on wires and roof ridges
34. Cats sleeping on window sills, fences and warm car bonnets

### 3. Night lights / Ночные огни
`Delight ★★★★★ · Effort S · Lane: Render + Land · Needs: K8`

35. House windows light up one by one at dusk, room by room where the family is
36. Street lamps switch on at dusk and off at dawn
37. Car headlights and tail lights at night
38. Fireflies over meadows and by the water
39. A starry sky with constellations fixed by the world seed
40. Moon phases that change day by day
41. Shooting stars now and then
42. Northern lights in the snow biome
43. City skyline with lit windows on the far LOD
44. Neon shop signs that glow and flicker at night
45. Lanterns along park paths
46. Campfire glow that lights faces around it
47. Glowing mushrooms in the mushroom forest at night
48. Moths circling street lamps

### 4. Ambient sound / Звуки мира
`Delight ★★★★ · Effort S · Lane: Sfx · Needs: K11 (builds it)`

49. Birdsong at dawn, different per biome
50. Crickets and cicadas on warm evenings
51. Surf by the sea, louder closer to the shore
52. Brook and waterfall sounds by distance
53. City hum inside settlements
54. Church bells and clock tower chimes on the hour
55. A rooster at sunrise in villages
56. Dogs barking at passers-by behind fences
57. Footsteps that depend on the surface: grass, gravel, wood, snow, tile
58. Car engines, each vehicle type with its own pitch
59. Frogs by ponds at night
60. An owl hooting in the night forest
61. Leaves rustling with the wind strength
62. Kitchen sounds and muffled TV from open neighbour windows
63. Children's laughter from playgrounds

### 5. Neighbour activities II / Ещё 50 дел для соседей
`Delight ★★★★★ · Effort M · Lane: Life · Needs: K5 (builds it)`

64. Washing the car in the driveway with a bucket and a hose
65. Mowing the lawn with a mower that leaves stripes
66. Painting the fence
67. Repairing the roof on a ladder
68. Hanging laundry on a line and taking it down before the rain
69. Raking leaves into piles (kids jump into them)
70. Shovelling snow from the path
71. Building a snowman
72. Taking the trash bin out to the kerb
73. Watering the lawn with a sprinkler (kids run through it)
74. Feeding birds at a bird feeder
75. Morning yoga on the lawn
76. Playing guitar on the porch
77. Chalk drawings on the pavement
78. Hide and seek in the yard
79. Kicking a football between two kids
80. Badminton over the hedge
81. Flying a kite on windy days
82. Riding a bicycle or a scooter along the sidewalk
83. Skipping rope and hopscotch
84. A lemonade stand run by kids
85. A garage sale on the lawn
86. Baking a pie and carrying it to a neighbour
87. Borrowing sugar from next door
88. Chatting over the fence
89. Talking on the phone while pacing the room
90. Dancing in the living room
91. Taking a bath, brushing teeth before bed
92. Bedtime story: a parent reads to a kid in bed
93. A sleepover: kids from another house stay overnight
94. A birthday party with balloons, a cake and guests
95. Board games at the dining table
96. Knitting in the rocking chair
97. Fixing the car with the bonnet open
98. Photographing flowers and birds
99. Sunset watching from the porch bench
100. Stargazing with a telescope at night
101. Planting a tree in the yard that stays there
102. Decorating the house for a holiday
103. Carrying groceries from the car boot to the kitchen
104. Waving to the player and to passing neighbours
105. Walking the kids to the school bus stop
106. Grandpa fishing off the pier
107. Grandma feeding stray cats
108. A teenager practising skateboard tricks
109. Dad napping in the hammock
110. Picking apples from the garden tree
111. Building a tree house
112. Washing the dog in a tub
113. Evening tea on the roof terrace

### 6. Nature details / Детали природы
`Delight ★★★★ · Effort S · Lane: Land · Needs: K9`

114. Mushrooms of several kinds under trees
115. Berry bushes: raspberries, blueberries, with visible berries
116. Fallen logs and stumps with moss
117. Anthills with a visible ant trail
118. Bird nests with eggs in tree forks
119. Vines climbing old trunks
120. Boulders with lichen, some split by a tree root
121. Many wildflower species per biome instead of one mix
122. Lily pads with flowers on ponds
123. Spider webs with dew in the morning
124. Tall ferns in forest shade
125. Clover patches and four-leaf clovers
126. Thorn thickets and bramble
127. Driftwood on beaches
128. Tide pools with starfish
129. Dry riverbeds and cracked earth in the desert
130. Hot springs with steam
131. Small caves and rock arches in cliffs
132. Rock stacks piled by hikers
133. Hollow logs where small animals hide

### 7. Village details / Детали деревень
`Delight ★★★★ · Effort S · Lane: Settle · Needs: none`

134. A well with a bucket on a chain
135. Haystacks and round hay bales in the fields
136. Woodpiles under the eaves
137. Fences with clay pots drying on the posts
138. A village pond with geese
139. A roadside chapel or shrine
140. A notice board on the green
141. A bench by every gate
142. Vegetable patches with rows of cabbages, carrots and pumpkins
143. Laundry lines between houses
144. A dovecote
145. Sunflowers along the fences
146. A scarecrow in every other field
147. Orchards with rows of fruit trees
148. Carts and old wagon wheels by the barns
149. Stone walls and wooden stiles between fields
150. A smithy with a glowing forge
151. A watermill on the stream with a turning wheel

### 8. Animals II: new species / Новые животные
`Delight ★★★★★ · Effort M · Lane: Fauna + Items · Needs: K10`

152. Owl (night only, perches on branches)
153. Bats flying out of caves at dusk
154. Stork with a nest on a chimney or a pole
155. Crows and pigeon flocks in settlements
156. Woodpecker tapping on trunks
157. Peacock that fans its tail
158. Flamingos in shallow water
159. Pelican on the pier
160. Parrots in the tropics
161. Monkeys swinging in tropical trees
162. Elephants, giraffes and zebras in the savanna
163. Lion pride resting under an acacia
164. Crocodile and hippo in swamp water
165. Kangaroo, koala and panda in their biomes
166. Moose and wild boar in the forest
167. Beaver with a dam on the river
168. Otter playing in the water
169. Seal, walrus and polar bear in the snow
170. Snake, lizard and scorpion in the desert
171. Snail, ladybug, dragonfly and grasshopper as tiny fauna
172. Dolphins and a whale at sea
173. Jellyfish and an octopus in deep water
174. Mole with molehills on lawns
175. Raccoon that rummages in trash bins at night

### 9. City details / Детали городов
`Delight ★★★★ · Effort S · Lane: Settle · Needs: none`

176. Rooftop water tanks, antennas, air conditioners and chimneys
177. Roof gardens and terraces with parasols
178. Balconies with flower boxes and drying laundry
179. Awnings over shop windows
180. Billboards and painted wall adverts
181. Street art and murals on blank walls
182. Statues and monuments on small squares
183. Canals with arched bridges in some cities
184. Back alleys with bins, crates and cats
185. A construction site with a tower crane and scaffolding
186. Arcades and covered passages
187. Outdoor café terraces with tables and parasols
188. A city gate and towers on walled towns
189. Stairs and terraces on hilly streets
190. Fire escapes on brick buildings
191. Tram wires and poles along main streets
192. Shop signs hanging over the street, one per trade
193. A clock on the town hall showing the real time

### 10. Catalog pack: outdoors and hobbies / Новые предметы каталога
`Delight ★★★ · Effort S · Lane: Items · Needs: none`

194. Greenhouse and cold frame
195. Gazebo and pergola with vines
196. Garden pond with a small bridge
197. Tree house and rope ladder
198. Outdoor pool with a diving board
199. Hot tub and sauna cabin
200. Tent, sleeping bag and camping stove
201. Telescope and easel
202. Drum kit, guitar, violin and harp
203. Pool table, table tennis and darts
204. Sewing machine and loom
205. Workbench with tools and a lawn mower
206. Bird feeder and bird bath
207. Beehive and compost bin
208. Skateboard ramp and basketball hoop
209. Football goal and a ball that can be kicked
210. Motorbike, scooter, kayak and rowing boat
211. Snowman and sledge
212. Doll house, train table and rocking boat
213. Bookshelf door to a secret room

---

## 🌊 Wave 2: one new system each, the biggest visible change

### 11. People in settlements / Жители городов и деревень
`Delight ★★★★★ · Effort L · Lane: Settle + Life · Needs: K2 (builds it)`

214. Walkers on the sidewalks of every settlement, density by its size
215. Cars driving the settlement streets and stopping at crossings
216. Clothes that follow the architectural style and the climate
217. Market sellers behind the stalls on the market square
218. People sitting on the rims of fountains and on plaza benches
219. Lights in windows at night according to who lives there
220. Residents that enter and leave real doors
221. Children playing in courtyards and on village greens
222. Old men playing chess or dominoes on the square
223. A crowd that gathers on the main square at noon
224. Farmers working the fields around villages
225. Named residents: tap one to learn the name, the home and the plan
226. Stray cats and dogs that belong to the settlement
227. Queues at popular stalls

### 12. Weather / Погода
`Delight ★★★★★ · Effort L · Lane: New + Render · Needs: K6 (builds it), K8`

228. Rain with drops, streaks on the camera and wet dark ground
229. Puddles that fill, reflect the sky and dry up
230. Thunderstorms with lightning flashes and delayed thunder
231. A rainbow after the rain, opposite the sun
232. Morning fog in valleys and over water
233. Snowfall that piles up on roofs, cars and branches
234. Overcast days with a grey flat light
235. Several cloud types: fluffy, high streaks, storm towers
236. People open umbrellas or run for cover
237. Animals hide in their homes in bad weather
238. Neighbours switch to indoor activities when it rains
239. Wipers and headlights on cars in rain
240. Drops running down window glass from the inside
241. Sandstorms in the desert
242. Heat haze over hot roads
243. A weather forecast on TV screens and in the ☰ menu

### 13. Shops and venues / Магазины и заведения
`Delight ★★★★ · Effort M · Lane: Shop · Needs: K4 (builds it)`

244. Bakery with bread on the shelves and a baker
245. Pharmacy with a green cross
246. Toy shop with a window full of toys
247. Pet shop where animals can be adopted
248. Barbershop with a striped pole
249. Pizzeria with an oven
250. Ice cream parlour
251. Bank with a cash machine
252. Post office where parcels arrive
253. Cinema with posters and a ticket booth
254. Laundromat with a row of spinning machines
255. Hardware and garden shop
256. Clothes shop with mannequins
257. Butcher, greengrocer and fishmonger
258. Shopkeepers behind every counter who greet the customer
259. Opening hours: shutters down at night, an "open" sign by day
260. Customers that browse shelves, queue and leave with bags
261. Delivery vans unloading crates in the morning

### 14. Vehicle fleet / Автопарк
`Delight ★★★★★ · Effort M · Lane: Town + Items · Needs: K1`

262. Pickup truck with cargo in the bed (hay, crates, a dog)
263. Horse trailer behind a pickup, with a horse looking out
264. City bus with many passengers at the windows
265. Taxi with a roof light
266. Police car with flashing lights
267. Ambulance with a siren
268. Fire engine with a ladder
269. Garbage truck that empties the bins on its round
270. Ice cream van that plays a tune and stops for kids
271. Mail van and delivery truck
272. Tractor with a trailer
273. Motorbike and scooter with a rider in a helmet
274. Cyclists on the roadside
275. Camper van and a car with a roof box
276. Tow truck carrying a broken car
277. Convertible with the roof down in good weather
278. Cement mixer, dump truck and excavator near construction sites
279. Sports car and a vintage car as rare sights
280. Caravan trailer and a boat trailer

### 15. Bus line / Автобусная линия
`Delight ★★★★★ · Effort M · Lane: Town · Needs: K1, batch 1 (stops)`

281. Buses run a route with stops on the home street
282. Passengers wait at the stop, board and get off
283. Doors open and close, the bus kneels at the kerb
284. The player can board, sit by a window and ride
285. A timetable on the stop sign that the bus really follows
286. A yellow school bus in the morning and the afternoon
287. A double-decker in brick-style towns
288. A tourist coach with sightseers taking photos
289. A night bus with a lit interior
290. A bus depot at the end of the line
291. The driver waits for someone running to the stop
292. Route numbers and destination names on the front display

### 16. Horses and riding / Лошади и верховая езда
`Delight ★★★★★ · Effort M · Lane: Fauna + Walk · Needs: K10, K12`

293. Paddocks with fences and several horses of different coats
294. Stables with stalls and hay
295. The player can mount a horse and ride: walk, trot, gallop
296. Jumping over fences and logs
297. Neighbours and villagers ride horses too
298. A horse-drawn cart on village roads
299. A carriage in old-style towns
300. Foals that follow their mothers
301. Feeding a horse an apple or a carrot
302. Horses loaded into and out of the trailer
303. A riding school with a round pen
304. Ponies for kids
305. Hoof sounds that depend on the surface
306. A hitching post and a water trough by shops in rustic towns

### 17. Sea and harbour / Море и гавань
`Delight ★★★★★ · Effort L · Lane: Land + New · Needs: K13 (builds it)`

307. Fishing boats that leave at dawn and return with gulls behind
308. Sailboats tacking with the wind direction
309. A lighthouse with a rotating beam at night
310. A harbour with quays, cranes and moored boats in coastal settlements
311. A ferry between two harbours
312. Buoys and channel markers
313. A rowing boat at the home pier that the player can use
314. Beach umbrellas, towels and sunbathers
315. Swimmers, kids with floats and a lifeguard tower
316. Surfers on windy days
317. Sandcastles on the beach
318. A cargo ship on the horizon
319. Tides that move the waterline twice a day
320. Fishing nets and lobster pots drying on the quay
321. A beach bar with a straw roof
322. Rocks with seals and cormorants

### 18. Parks and squares / Парки и скверы
`Delight ★★★★ · Effort M · Lane: Settle + Land · Needs: K9, K8`

323. Fountains with real water jets and several designs
324. A playground: slide, swings, seesaw, climbing frame, carousel
325. A bandstand
326. A pond with ducks and a small island
327. Flower beds laid out in patterns
328. Winding gravel paths with lamps and benches
329. Picnic lawns with families on blankets
330. A dog park with a fence
331. Joggers and people doing tai chi in the morning
332. Chess tables under the trees
333. A kiosk selling ice cream and balloons
334. A statue or a monument in the middle
335. A small park on the home street, within walking distance
336. A rose garden and a hedge maze
337. An old giant tree with a bench around the trunk

### 19. Player actions / Действия игрока
`Delight ★★★★★ · Effort M · Lane: Walk · Needs: K12 (builds it)`

338. Sit on any bench, chair, sofa or swing
339. Lie down in a bed or a hammock and sleep until morning
340. Ride a bicycle
341. Feed animals from the hand
342. Pick flowers, berries, mushrooms and fruit
343. Throw a ball for the dog to fetch
344. Ring a neighbour's doorbell and get invited in
345. Carry small things in the hands and put them down elsewhere
346. Swim and dive
347. Kick a football
348. A photo mode with a hidden HUD and a saved picture
349. Use the swings, the slide and the trampoline
350. Light and put out fire pits and candles
351. Switch lamps and TVs on and off
352. Open and close curtains and windows
353. Play the piano: keys make notes
354. Walk the own dog on a leash

### 20. Farm life / Жизнь на ферме
`Delight ★★★★ · Effort M · Lane: Land + Fauna · Needs: K9, K10`

355. Barns, silos and farmhouses outside villages
356. Tractors that plough, sow and harvest the fields
357. Crops that grow in stages and change the colour of the field
358. A farmer with a straw hat doing the rounds
359. Cows that walk to the barn for milking in the evening
360. Hens that lay eggs in the coop
361. A sheepdog herding the flock
362. Sheep shearing in spring
363. Beekeepers at the hives
364. A vineyard with rows of grapes
365. A pumpkin patch
366. A windmill with turning sails
367. A farm stand selling vegetables by the road
368. A duck pond and a pigsty with mud
369. Geese that chase passers-by

### 21. Kids' world / Детский мир
`Delight ★★★★ · Effort M · Lane: Life + Shop · Needs: K4, K5`

370. A school building with a yard and a bell
371. Kids walk or ride to school in the morning and come home in the afternoon
372. A kindergarten with a sandbox and tiny chairs
373. Break time: the school yard fills with running kids
374. Ball games in the yard: football, dodgeball
375. Kids on scooters, bikes and roller skates
376. Snowball fights and sledging in the snow
377. Kids fly paper planes and blow soap bubbles
378. A group of kids follows the ice cream van
379. Trick-or-treating on the autumn holiday
380. A school trip: a line of kids in pairs with a teacher
381. Tree climbing
382. A secret den in the bushes

### 22. Magical creatures / Волшебные существа
`Delight ★★★★★ · Effort M · Lane: Fauna + Land · Needs: K10, K9, K8`

383. A dragon's nest on a peak with eggs and a hoard
384. Dragons that circle mountains and breathe fire now and then
385. A rainbow trail behind a galloping unicorn
386. Fairy rings of mushrooms where fairies dance at night
387. A gnome village under tree roots with tiny doors and lamps
388. A witch's hut on chicken legs that turns around
389. A wizard's tower with a glowing window
390. A phoenix that leaves a trail of sparks
391. A griffin on the cliffs
392. Mermaids on sea rocks
393. A troll under the bridge
394. A friendly giant asleep against a hill
395. A ghost in the castle at night
396. Will-o'-the-wisps over the swamp
397. A walking, talking tree
398. A magic portal ring that teleports between two places
399. A treasure chest at the foot of the rainbow
400. A baby dragon as a pet that follows the player
401. A flying carpet the player can ride
402. A sea serpent that shows its humps in the lake

### 23. Aliens / Инопланетяне
`Delight ★★★★ · Effort M · Lane: Fauna + Land · Needs: K10, K9`

403. A crashed saucer in a crater with smoke
404. Crop circles in the fields
405. A saucer that lifts a cow in a beam and puts it back
406. An alien camp: domes, antennas and glowing plants
407. Alien families with kids and a pet
408. A mothership crossing the night sky
409. Aliens that study things: they scan flowers, mailboxes and cats
410. Aliens disguised badly in a hat and a coat among townsfolk
411. A rover that drives around and takes samples
412. The player can board a landed saucer and fly it
413. Aliens that wave back and copy the player's jumps
414. Strange lights over the hills at night
415. A robot companion left by the aliens
416. A tiny alien garden with moving plants

---

## 🌊 Wave 3: the world gets connected

### 24. Roads between places / Дороги между поселениями
`Delight ★★★★ · Effort L · Lane: Land + Settle · Needs: K3 (builds it)`

417. Roads that link every settlement with its neighbours and with the home street
418. Bridges over rivers: stone arch, wooden, suspension
419. Tunnels through ridges
420. Signposts with names and distances at junctions
421. Gas stations with a shop on long stretches
422. Roadside diners and motels
423. Milestones and painted road markings
424. Roundabouts and junctions with traffic lights
425. Dirt tracks to farms and lairs of the forest
426. Roadside trees in rows and wind-break hedges
427. Rest areas with picnic tables
428. Roads shown on the minimap
429. Long-distance traffic: trucks and coaches between settlements
430. Road works with cones, a digger and a flagman

### 25. Jobs and commute / Работа и поездки
`Delight ★★★★ · Effort M · Lane: Life · Needs: K5, K4, K1`

431. Every adult gets a profession from the seed
432. In the morning they leave for work by car, by bus or on foot
433. They work at real venues: the baker in the bakery, the teacher at school
434. They come back in the evening and the family eats together
435. Weekends are different: no work, more yard and park time
436. Retired neighbours keep a slow daily routine
437. A work uniform for each profession
438. People working from home at the computer
439. Night shift workers who sleep by day
440. Lunch break: workers eat on a bench or in the café
441. The profession shows when a neighbour is tapped

### 26. Street professions / Профессии на улице
`Delight ★★★★ · Effort M · Lane: Town + Life · Needs: K5`

442. A postman who walks from mailbox to mailbox
443. A street sweeper with a broom and a cart
444. A police officer on patrol who directs traffic
445. A gardener trimming hedges and trees
446. An ice cream seller with a cart
447. A newspaper seller calling the headlines
448. A window cleaner on a ladder
449. A bike courier with a square backpack
450. A busker with a guitar and a hat for coins
451. A painter with an easel in a pretty spot
452. A lamp lighter in old-style towns
453. A milkman leaving bottles on porches at dawn
454. A balloon seller in the park
455. A chimney sweep on the roofs
456. A road worker painting the zebra
457. A photographer taking pictures of tourists
458. A shepherd with a staff and a dog

### 27. Seasons / Времена года
`Delight ★★★★★ · Effort L · Lane: New + Render + Flora · Needs: K7 (builds it), K6`

459. A calendar with four seasons that slowly turn (speed in the ☰ menu)
460. Leaves go green, yellow, red, then fall
461. Snow cover in winter everywhere except warm biomes
462. Lakes and ponds freeze, and people skate on them
463. Spring: blossom on trees, snowdrops, streams of melt water
464. Summer: tall grass, ripe fields, long days
465. Day length changes with the season
466. Clothes by season: coats and hats, shorts and sundresses
467. Migrating birds leave in autumn and return in spring
468. Bears sleep through winter in their caves
469. Icicles on roofs
470. Winter activities: sledging, skiing, snowball fights
471. Autumn activities: mushroom picking, leaf piles, harvest
472. Animals grow a white winter coat (hares, foxes in the snow)

### 28. Holidays and events / Праздники и события
`Delight ★★★★★ · Effort M · Lane: New + Life · Needs: K7`

473. New Year: a tree on the square, garlands on houses, fireworks at midnight
474. Birthdays: every neighbour has one, with a party and guests
475. A wedding with a decorated car and a crowd throwing petals
476. A fair with a carousel, a Ferris wheel and stalls
477. A weekly market day on the square
478. An open-air concert in the park
479. A street parade with a marching band
480. An autumn pumpkin night with lanterns and costumes
481. An egg hunt in spring
482. A football match with a crowd at the pitch
483. Open-air cinema on a summer night
484. A hot-air balloon festival
485. A lantern festival on the water in East Asian towns
486. A harvest festival in villages
487. A night of shooting stars when everybody comes out to watch
488. New neighbours move in: a moving truck and boxes on the lawn
489. Fireworks that the player can launch

### 29. Car life / Жизнь машин
`Delight ★★★★ · Effort M · Lane: Town · Needs: K1`

490. Cars park in driveways and pull out again
491. Garage doors that open for the owner
492. A car wash with brushes and foam
493. Filling up at the gas station
494. A breakdown with a raised bonnet, and a tow truck that comes
495. Short traffic jams behind a slow tractor
496. Turn signals and brake lights
497. Parallel parking by the shops
498. Hailing a taxi from the sidewalk
499. A learner car that drives slowly and stalls
500. A dog with its head out of the window
501. Roof racks with bikes, skis or a Christmas tree
502. Car radio heard as a car passes
503. Drivers that give way and wave a thank you

### 30. Railway / Железная дорога
`Delight ★★★★★ · Effort L · Lane: New · Needs: K14 (builds it), K3`

504. Tracks that link the bigger settlements, with embankments and cuttings
505. A steam train with smoke and a whistle
506. A modern passenger train on other lines
507. Freight trains with mixed wagons: logs, coal, tanks, containers
508. Stations with a platform, a clock and waiting passengers
509. Level crossings with barriers, lights and a bell; cars wait
510. Railway bridges and viaducts
511. The player can board and ride between stations
512. Trams in the cities
513. A narrow-gauge mountain or mine railway
514. A handcar the player can pump
515. Signals and a signal box
516. A turntable and an engine shed
517. A miniature railway in the park for kids

### 31. In the air / В небе
`Delight ★★★★ · Effort M · Lane: New · Needs: K15 (builds it)`

518. Hot-air balloons drifting with the wind
519. The player can ride a balloon from a launch field
520. Airliners high up with contrails
521. A small propeller plane and a crop duster over the fields
522. A helicopter that lands on the hospital and on skyscraper pads
523. Gliders circling in thermals near mountains
524. A blimp over the city
525. Parachutists and paragliders from the cliffs
526. A small airfield with a windsock and a hangar
527. Birds flying in a V in the migration seasons
528. A seaplane on the lake
529. A drone that follows its owner in the park

### 32. Public buildings / Общественные здания
`Delight ★★★★ · Effort L · Lane: Settle + Shop · Needs: K4`

530. Hospital with an ambulance bay
531. Fire station with engines behind big doors
532. Police station
533. Library with reading rooms
534. Museum with exhibits (dinosaur skeleton, paintings)
535. Theatre and concert hall
536. Stadium with stands
537. Town hall with a balcony and flags
538. Hotel with a doorman
539. Covered market hall
540. Zoo with enclosures for the existing species
541. Amusement park with rides
542. Observatory on a hill
543. Swimming pool and sports hall
544. University campus
545. Power station, water tower and wind turbines on the outskirts
546. A cemetery with old trees
547. Furnished interiors in ordinary settlement houses

### 33. Style packs / Детали по стилям
`Delight ★★★★ · Effort M · Lane: Settle · Needs: none`

548. East Asian: torii gates, stone lanterns, koi ponds, tea houses, rickshaws, bamboo fences
549. Mediterranean: olive groves, vineyards, pergolas, tiled fountains, scooters, bell towers
550. Nordic: saunas by the water, boat sheds, turf roofs, a stave church, fish drying racks
551. Adobe: a bazaar under awnings, camel caravans, an oasis with palms, wind towers
552. Tropic: hammocks, canoes, rope bridges, fruit stalls, tiki torches
553. Modern: glass lobbies, helipads, metro entrances, bike share racks, a monorail
554. Half-timbered: a maypole, a beer garden, a town crier, painted shop signs
555. Brick: a factory with a whistle, pubs, red phone boxes, terraced rows, canal locks
556. Rustic: a saloon, barns, a water tower, a general store with a porch
557. Castle towns: a keep on the hill, banners, a drawbridge and guards
558. A local dish on café tables and a local costume for each style
559. A local festival for each style in the calendar

### 34. Emergency services / Экстренные службы
`Delight ★★★★ · Effort M · Lane: Town + Life · Needs: K1, K8, batch 32`

560. A chimney or a barbecue fire with smoke, and a fire engine that arrives with a siren
561. Firefighters unroll a hose and spray water
562. A cat stuck in a tree, rescued with a ladder
563. An ambulance that picks up someone with a sprained ankle
564. A police car that stops a speeding driver
565. A lifeguard that helps a swimmer
566. A mountain rescue helicopter
567. Cars pull over to let sirens pass
568. A vet that visits a sick farm animal
569. A lost child brought home by a police officer

### 35. Sports and leisure / Спорт и отдых
`Delight ★★★ · Effort M · Lane: Settle + Life · Needs: K5`

570. Football pitch with two teams and a referee
571. Basketball court
572. Tennis courts
573. Skate park
574. Outdoor swimming pool with lanes and a slide
575. Golf course with carts
576. Running track
577. Outdoor gym in the park
578. Boules and bowling on the green
579. Mini golf
580. Climbing wall
581. Cycling lanes with groups of riders
582. Rowing teams on the river
583. Kite surfers at the beach
584. A marathon that runs through the streets on some days

### 36. Rivers and lakes / Реки и озёра
`Delight ★★★★ · Effort M · Lane: Land · Needs: K13, K9`

585. Canoes and kayaks going down the river
586. A raft the player can pole along
587. Fishermen on the banks and in boats
588. A river ferry on a cable
589. Stepping stones and fords
590. Islands in the lakes with a single tree or a hut
591. Swans' and ducks' nests in the reeds
592. A rainbow in the waterfall spray on sunny days
593. A cave behind the waterfall
594. Rapids with white water
595. A dam with a reservoir
596. Boathouses and jetties
597. Ice fishing huts in winter
598. Rope swings over the water
599. Water lilies and dragonflies in quiet bays
600. Otter slides and beaver lodges

### 37. Mountains and caves / Горы и пещеры
`Delight ★★★★ · Effort M · Lane: Land · Needs: K9`

601. Snow caps and glaciers on high peaks
602. Mountain huts with smoke
603. A ski slope with a chairlift and skiers
604. A cable car to a summit
605. Climbers on rock walls with ropes
606. Viewpoints with a coin telescope and a bench
607. Summit crosses and flags
608. Caves with stalactites, crystals and underground lakes
609. An old mine with tracks and a cart
610. Mountain goats on impossible ledges
611. Eagle eyries
612. Rope bridges over gorges
613. Alpine meadows with bells on the cows
614. Rockfalls that leave scree fans
615. A hermit's hut far from everything

### 38. Biome packs / Наборы по природным зонам
`Delight ★★★★ · Effort M · Lane: Land + Flora · Needs: K9`

616. Desert: an oasis, dunes that shift, tumbleweed, cactus flowers, a mirage
617. Desert: pyramids and half-buried ruins
618. Tropics: jungle ruins, hanging vines, a volcano with a glow, coconut palms
619. Snow: igloos, ice floes, a penguin colony, dog sleds
620. Savanna: termite mounds, water holes, acacias with weaver nests
621. Swamp: stilt walkways, hanging moss, bubbles, a hermit on a boat
622. Autumn forest: mushroom rings, piles of leaves, hunters' towers
623. Sakura: stone bridges, a red pagoda, petals on the water
624. Mushroom forest: mushroom houses with doors and windows, glowing spores
625. Meadows: beehive rows, poppy and lavender fields, larks singing overhead
626. Giant forest: rope walkways and platforms between the giant trees
627. New biomes: bamboo forest, lavender hills, red canyon, salt flats, coral lagoon

### 39. Trees and plants II / Деревья и растения
`Delight ★★★ · Effort M · Lane: Flora · Needs: none`

628. Fruit trees with visible apples, pears, oranges and cherries
629. Birches with white bark
630. Weeping willows over the water
631. Baobabs and umbrella acacias
632. Bamboo groves that sway
633. Spruce with snow on the branches
634. Cactus varieties, some in bloom
635. Dead trees and lightning-struck trunks
636. Hedges trimmed into shapes
637. Climbing roses and ivy on house walls
638. Reeds and cattails of several heights
639. Sunflower and corn fields the player can walk through
640. Mangroves with roots in the water
641. Bonsai and potted trees on porches
642. Trees that grow from a sapling the player plants

---

## 🌊 Wave 4: depth and long play

### 40. Animal behaviour / Поведение животных
`Delight ★★★★ · Effort M · Lane: Fauna · Needs: K10`

643. Herds that move, graze and rest together
644. Predators stalk and chase, prey runs to its home
645. Eggs in nests hatch into chicks that follow the mother
646. Squirrels carry nuts to their hollows
647. Bees fly from the hive to flowers and back
648. Dogs chase cats, cats climb trees
649. Animals come to drink at the water at dawn and dusk
650. Birds bathe in puddles and bird baths
651. Sleeping poses: curled up, standing, head under a wing
652. Ducklings swimming in a line
653. Wolves howl at the full moon
654. Cows lie down before the rain
655. Birds take off together when the player runs at them
656. Foxes hunt mice in the snow with a jump
657. Butterflies land on flowers and on the player's hand

### 41. Pets II / Питомцы
`Delight ★★★★ · Effort M · Lane: Fauna + Walk · Needs: K10, K12`

658. Pets have moods: hungry, playful, sleepy
659. A food bowl the player fills
660. Tricks: sit, give a paw, roll over
661. A cat that brings "presents" and sleeps on the bed
662. A parrot that repeats neighbours' phrases
663. A hamster in a wheel, a rabbit in a hutch
664. A fish tank that needs feeding
665. A vet clinic in town
666. Pets that greet the player at the door
667. Puppies and kittens that grow up
668. A pet show on the square
669. Names for pets, shown when tapped

### 42. Food and markets / Еда и рынки
`Delight ★★★ · Effort M · Lane: Shop + Settle · Needs: K4, K2`

670. Market stalls with visible produce by biome and season
671. Food trucks that park by the park at lunch
672. Restaurants with waiters carrying plates
673. Street food carts: hot dogs, noodles, roasted chestnuts
674. A fish market on the quay
675. Dishes on neighbours' tables that match the meal
676. A wood-fired bakery whose smoke starts before dawn
677. A tea house and a coffee cart
678. A village fête with pie tables
679. Picnic baskets with real food items

### 43. Music and culture / Музыка и культура
`Delight ★★★ · Effort M · Lane: Sfx + Life · Needs: K11, K5`

680. A brass band in the bandstand on Sundays
681. A piano at the station that anyone plays
682. Street dancers and a small crowd around them
683. A choir heard from the church
684. An open-air theatre with a puppet show
685. A carillon that plays a tune from the seed
686. A street organ with a monkey
687. Neighbours practise instruments at home, heard from the street
688. Every settlement has its own short melody
689. A drum circle on the beach at sunset

### 44. Ruins and mysteries / Руины и тайны
`Delight ★★★★ · Effort M · Lane: Land · Needs: K9`

690. Castle ruins on hills
691. Stone circles and standing stones
692. Shipwrecks on beaches and under water
693. An abandoned house with boarded windows
694. A message in a bottle on the shore
695. Treasure maps that lead to a buried chest
696. Dinosaur bones in a cliff
697. A meteor crater with a glowing rock
698. An old lighthouse with a keeper's diary
699. Statues half sunk in the swamp
700. A hidden garden behind a wall of ivy
701. Runes on boulders that form a seed-wide riddle
702. A sunken village in a reservoir with a steeple above the water
703. A hermit who tells where the nearest wonder is

### 45. Camping and tourism / Туризм и походы
`Delight ★★★ · Effort M · Lane: Land + Life · Needs: K5, K9`

704. Tents and campfires in scenic spots
705. Hikers with backpacks on marked trails
706. Trail markers and wooden signposts
707. Camper vans at lakeside sites
708. Tourist groups following a guide with a flag
709. Souvenir stalls at landmarks
710. People taking selfies at viewpoints
711. A mountain shelter with a guest book
712. A camp of scouts with a flagpole
713. Fishing camps with drying fish
714. The player can pitch a tent and sleep in it
715. Postcards of visited places collected in an album

### 46. Sky and space / Небо и космос
`Delight ★★★ · Effort S · Lane: Render · Needs: none`

716. Sunrise and sunset colours that differ day to day
717. A big harvest moon low on the horizon
718. A comet that stays for a few nights
719. A solar and a lunar eclipse on rare days
720. Satellites crossing the night sky
721. A rocket launch from a far pad with a column of smoke
722. The Milky Way on clear nights away from city lights
723. A halo around the sun and sun dogs in the snow
724. Cloud shadows moving over the land
725. Light shafts through cloud gaps
726. Planets as bright coloured dots that can be told apart

### 47. Goals and friendship / Цели и дружба
`Delight ★★★★ · Effort L · Lane: Walk + Life · Needs: K12, K5, K7`

727. Neighbours remember the player: greetings change with familiarity
728. Small errands: bring a pie, find a lost cat, water the flowers
729. Gifts from neighbours left at the door
730. A journal of discoveries: animals seen, places visited, people met
731. A photo album of pictures taken in photo mode
732. Collections: shells, mushrooms, butterflies, postcards
733. Letters in the mailbox from neighbours and from far settlements
734. Invitations to parties and holidays
735. Neighbours visit and comment on new furniture
736. A parcel delivery with an ordered catalog item
737. Achievements for exploring every biome and style
738. A map of the world that fills in as the player travels
739. Pen friends in other settlements who send their local postcards
740. A house-warming party after moving in
