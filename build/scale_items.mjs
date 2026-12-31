// The real size of every catalog item (build/items/*.mjs): tools/scale.test.mjs checks each model against it, and an item without a line
// here (or a class rule below) fails the test, so a new item cannot come in at a size nobody looked at.
//
// A line is `id lo-hi` (or `id v`): the real size of the item's LARGEST dimension (its box in the catalog: width, height or depth, whichever
// is longest), in metres, from real things of that kind. The model passes when its largest dimension is in [lo × 0.9, max(hi × 1.15, hi + 0.1)]:
// a tenth smaller, or 15 % (and at least two voxels) bigger — our people are a little stocky (build/scale.mjs: widths × 1.15).
// `id x reason` exempts an item: a miniature of a landmark (a garden pyramid), a giant on purpose, a creature that has no real size.
//
// Class rules (CLASS) cover the small things that come in families: food packs on shop shelves, things carried in a hand, dishes on a
// table. They give a range for every item of the class at once; a line of its own overrides the class.
export const CLASS = [
  { what: 'food packs on shop shelves', test: d => /^f(veg|fruit|can|sweet|meat|drink|dry|froz|dairy|bake)$/.test(d.meta.cat), lo: 0.04, hi: 0.6 },
  { what: 'things carried in a hand (the explorer\'s kit, props, toys)', test: d => d.meta.cat === 'art' || /^(prop|toy)_/.test(d.id), lo: 0.04, hi: 1.5 },
  { what: 'dishes and sets on a table', test: d => d.meta.cat === 'dish', lo: 0.1, hi: 0.8 },
];

export const REAL_TEXT = `
# ---- gym, sport ----
weight_bench 1.5-2.0
pullup_bar 2.2-2.5
ping_pong 2.74
billiards 2.5-2.9
goal 2.0-3.7
hoop 3.4-4.0
dartboard 0.45-0.7
skis 1.6-2.0
surfboard 1.8-2.8
yoga_ball 0.55-0.75
archery 1.2-1.6
treadmill 1.8-2.1
exercise_bike 1.0-1.4
dumbbell_rack 1.0-1.4
punching_bag 1.4-2.0
yoga_mat 1.73-1.83
# ---- mirrors, shelves, media ----
mirror_round 0.5-0.9
vanity 1.2-1.6
mirror_floor 1.6-1.9
mirror_arch 1.0-1.8
mirror_sun 0.6-1.0
bookshelf 1.8-2.2
bookcase_low 1.0-1.6
display_cabinet 1.8-2.1
aquarium 1.0-1.5
wall_shelf_decor 0.8-1.2
wall_shelf 0.6-1.2
sideboard 1.6-2.0
china_cabinet 1.8-2.1
shelf_loft 1.8-2.1
ladder_shelf 1.7-2.0
cube_shelf 1.4-1.8
corner_shelf 1.6-1.9
shop_shelf 1.4-2.0
tv_stand 1.6-2.0
tv_console 1.6-2.2
record_player 0.7-1.0
tv_wall 1.2-1.9
computer 0.5-0.7
speakers 0.9-1.2
game_console 0.3-0.5
projector 0.3-0.5
radio 0.3-0.6
telephone 0.2-0.3
arcade_machine 1.7-1.9
# ---- town: vehicles and things of the street, people ----
camp_set 2.0-3.0
kayak 3.0-5.0
coaster_car 1.8-2.6
lift_chair 1.5-2.5
lift_cab 2.0-2.3
lift_door 2.0-2.1
fest_crate 0.4-0.6
circus_tent 15-40
circus_wagon 4-6
post_box 1.2-1.6
npc_short 1.6-2.0
npc_long 1.6-2.0
npc_old 1.6-2.0
npc_gran 1.6-2.0
npc_beard 1.6-2.0
npc_beret 1.6-2.0
npc_kid 1.1-1.4
npc_girl 1.1-1.4
npc_teen 1.5-1.8
surfer 1.8-2.8
surfer_lie 1.8-2.8
ferry 10-20
rowboat 3.0-4.5
plane 26-34
plane_prop 22.7-27.2
plane_sea 15.8-20
train_car 11-13.2
train_loco 11-13.2
rail_gate 3.0-6.0
rail_signal 3.5-6.0
bag 0.3-0.45
shelf_board 0.2-0.3
prop_plank 2.5-3.0
# ---- rugs ----
rug 2.0-3.0
rug_round 1.5-2.5
rug_runner 2.0-3.0
rug_stripe 1.6-2.4
rug_persian 2.0-3.0
rug_kilim 1.6-2.4
rug_serape 1.6-2.4
rug_berber 1.8-2.6
rug_dhurrie 1.6-2.4
tatami 1.76-1.91
rug_hide 1.6-2.2
rug_checker 1.4-2.0
rangoli 0.8-1.5
rug_batik 1.5-2.2
doormat 0.6-0.9
# ---- wild and exotic animals (the largest dimension: height to the top of the head, or length with the tail) ----
elephant 5.0-6.5
giraffe 4.5-5.5
zebra 2.2-2.6
lion 2.5-3.0
tiger 2.6-3.3
panda 1.5-1.9
llama 1.9-2.1
reindeer 1.9-2.3
antelope 1.8-2.6
hippo 3.5-4.5
carabao 2.5-3.0
kangaroo 1.6-2.4
bison 3.0-3.5
peacock 1.2-2.2
flamingo_bird 1.2-1.5
macaw 0.8-1.0
deer 1.9-2.3
fox 1.0-1.3
wolf 1.4-1.8
bear 1.8-2.5
rabbit 0.35-0.5
squirrel 0.35-0.45
hedgehog 0.2-0.3
camel 3.0-3.5
cow 2.4-2.6
horse 2.2-2.6
sheep 1.2-1.6
goat 1.0-1.4
pig 1.4-1.8
chicken 0.4-0.5
pet_cat 0.6-0.75
pet_dog 0.9-1.2
# ---- birds (flying ones: the wingspan) ----
duck 0.5-0.65
swan 1.4-1.7
sparrow 0.21-0.25
pigeon 0.3-0.4
eagle 1.8-2.3
owl 0.5-0.75
bat 0.25-0.4
seagull 1.2-1.5
butterfly x the smallest flyers are drawn at the size of a few voxels (5 cm each), larger than life
bee x the smallest flyers are drawn at the size of a few voxels (5 cm each), larger than life
dragonfly x the smallest flyers are drawn at the size of a few voxels (5 cm each), larger than life
penguin 0.6-1.0
heron 0.9-1.1
duckling 0.15-0.2
cormorant 0.7-1.0
# ---- water life ----
frog 0.08-0.15
fish 0.3-0.5
crab 0.2-0.4
turtle 0.3-0.5
minnow 0.05-0.12
perch 0.3-0.5
carp 0.6-0.9
pike 0.8-1.3
trout 0.5-0.7
otter 1.0-1.3
herring 0.3-0.45
reef_fish 0.2-0.4
jellyfish 0.3-0.6
stingray 1.0-1.8
octopus 0.6-1.2
starfish 0.2-0.35
roach 0.25-0.4
grayling 0.35-0.55
mackerel 0.3-0.5
sardine 0.2-0.27
tetra x a fish of 3-4 cm is under one voxel of 5 cm: drawn at the smallest size that still reads as a fish
sea_turtle 0.9-1.2
seal 1.5-1.9
dolphin 2.4-3.0
shark 2.5-4.0
whale 8-15
art_shovel_giant x giant on purpose (a joke of the explorer's kit)
# ---- dining, garden furniture, tables, beds, storage ----
dining_table 1.4-1.8
chair 0.85-1.0
round_table 1.0-1.3
bench_seat 1.2-1.6
bar_stool 0.7-1.0
dining_long 2.6-3.6
dining_pedestal 1.2-1.5
table_trestle 1.8-2.4
bar_table 1.0-1.15
chair_pad 0.85-1.05
chair_ladder 0.9-1.1
stepladder 1.8-2.4
chair_round 0.85-1.05
chair_cross 0.85-1.05
bench_corner 1.6-2.0
chair_ming 1.0-1.15
soban 0.5-0.8
diner_booth 1.6-2.2
bench 1.2-1.8
lounger 1.8-2.1
garden_table 1.0-1.4
garden_chair 0.8-1.0
picnic_table 1.5-2.0
parasol 2.0-3.0
stump 0.4-0.7
wicker_chair 0.8-1.0
adirondack 0.9-1.0
porch_swing 1.8-2.4
bistro_set 0.6-0.8
bistro_chair 0.8-0.95
stone_bench 1.2-1.8
log_bench 1.5-2.0
daybed_garden 1.9-2.1
jhula 1.5-2.2
beer_set 2.0-2.2
hammock 2.5-3.5
coffee_table 1.0-1.3
side_table 0.45-0.6
console_table 1.0-1.4
coffee_round 0.8-1.1
coffee_glass 1.2-1.4
coffee_loft 1.1-1.3
nest_tables 0.9-1.2
serving_cart 0.7-0.9
chest 0.9-1.1
kotatsu 0.8-1.2
table_mosaic 0.6-0.8
bed_double 2.0-2.2
bed_single 2.0-2.2
bunk_bed 2.0-2.2
bed_canopy 2.0-2.3
bed_platform 2.0-2.3
bed_loft 2.0-2.2
bed_round 2.0-2.4
futon 2.0-2.1
charpai 1.8-2.0
nightstand 0.45-0.6
wardrobe 2.0-2.2
dresser 1.2-1.5
wardrobe_wide 2.0-2.2
trunk_bed 1.2-1.5
chest_tall 1.2-1.5
wardrobe_mirror 2.0-2.3
clothes_rail 1.4-1.7
# ---- water, pavilions, books, desks, lamps ----
fountain 1.2-1.6
pool_float 0.6-1.0
koi_pond 1.6-2.5
bird_bath 0.6-0.9
hand_pump 0.8-1.2
rain_barrel 0.8-1.0
wall_fountain 1.0-1.5
hot_tub 1.6-2.3
ofuro 1.0-1.4
sauna_barrel 2.4-3.6
howz 1.5-3.0
well 1.5-2.0
gazebo 3.0-4.0
pergola 2.4-3.5
bridge_wood 2.4-4.0
windmill x a garden miniature of a windmill
lighthouse x a garden miniature of a lighthouse
garden_gate 2.5-6.0
tea_pavilion x a garden miniature of a pavilion
bahay_kubo 3.0-4.5
tent_bedouin 4.0-8.0
badgir x a garden miniature of a wind tower
rondavel 4.0-6.0
tholos x a garden folly
fale 5.0-8.0
books_stack 0.25-0.4
globe 0.4-0.7
whiteboard 1.2-2.0
cork_board 0.6-1.2
bookends 0.6-0.9
safe 0.5-0.8
hourglass 0.2-0.5
desk 1.2-1.6
office_chair 1.0-1.2
desk_corner 1.6-2.2
desk_standing 1.4-1.8
bureau 1.0-1.3
chair_exec 1.1-1.3
filing_cabinet 1.0-1.4
ceiling_fan 1.0-1.4
ceiling_lamp 0.4-0.6
pendant_lamp 0.6-1.0
spot_track 1.0-1.5
chandelier 0.8-1.25
disco_ball 0.4-0.7
lamp_ring 0.8-1.4
lamp_wicker 0.6-1.0
lamp_tiffany 0.5-0.8
star_lamp 0.6-1.1
lantern_vn 0.5-0.8
# ---- trees in the catalog (garden size), birds and their houses ----
garden_tree 2.0-3.0
bush 0.6-1.0
hedge 0.8-1.2
palm 3.5-5.0
cypress 3.0-4.5
sakura 3.0-4.0
birch 3.5-5.0
spruce 3.5-5.0
apple_tree 2.5-4.0
topiary 1.5-2.2
bamboo 3.5-5.0
saguaro 2.5-4.0
baobab 3.0-4.0
maple 3.0-4.0
willow 3.0-4.0
pine_jp 2.2-3.0
# ---- heat, music ----
fireplace 1.2-1.6
table_fan 0.4-0.75
wood_stove 2.0-2.4
heater 0.6-0.9
floor_fan 1.2-1.5
firewood 0.8-1.2
pechka 2.0-2.4
radiator 0.8-1.2
air_conditioner 0.8-1.0
piano_stool 0.5-0.7
piano 1.4-1.6
guitar_stand 1.0-1.2
guitar 0.95-1.05
balalaika 0.65-0.75
sitar 1.1-1.25
ukulele 0.53-0.65
bouzouki 0.9-1.0
oud 0.75-0.85
erhu 0.8-0.85
kora 1.1-1.4
mandolin 0.6-0.7
baglama 0.9-1.1
tar 0.85-0.95
cello 1.2-1.3
djembe 0.6-0.65
darbuka 0.4-0.5
taiko 0.6-0.9
tabla 0.25-0.4
conga 0.75-1.15
janggu 0.4-0.6
drum_kit 1.4-2.0
grand_piano 1.5-2.3
harp 1.6-1.9
synth 1.2-1.6
dj_deck 1.0-1.8
mic_stand 1.5-1.8
amp 0.5-0.7
violin 0.6
accordion 0.45-0.55
bagpipes 0.9-1.2
pan_flute 0.3-0.6
didgeridoo 1.2-1.5
gong 1.4-1.8
alphorn 3.4-3.6
koto 1.8-1.9
angklung 0.9-1.4
lyre 0.5-0.8
maracas 0.25-0.3
# ---- kitchen, dining things, plants ----
counter 0.85-0.92
counter_drawers 0.85-0.92
counter_sink 0.85-1.1
kitchen_island 1.2-1.8
wall_cabinet 0.6-0.75
wall_cabinet_glass 0.6-0.75
tile_panel 0.5-0.6
trash_bin 0.5-0.7
pantry 2.0-2.2
counter_corner 0.85-0.92
open_shelf_k 0.8-1.2
wine_rack 0.8-1.2
fridge 1.8-2.0
stove 0.85-1.0
dishwasher 0.82-0.9
range_hood 0.6-0.9
microwave 0.45-0.55
kettle 0.25-0.3
toaster 0.3-0.35
coffee_machine 0.35-0.45
oven_range 0.9-1.0
fridge_retro 1.6-1.8
mixer 0.35-0.4
blender 0.4-0.5
samovar_el 0.25-0.4
moka 0.2-0.3
plant 1.2-1.6
cactus 0.5-0.8
hanging_plant 0.8-1.2
herb_pot 0.4-0.6
monstera 1.2-1.6
ficus 1.8-2.2
palm_pot 1.8-2.4
snake_plant 0.9-1.2
fern 0.8-1.2
succulents 0.3-0.8
orchid 0.5-1.0
bonsai 0.5-1.0
lucky_bamboo 0.6-1.2
terrarium 0.4-0.6
ivy 0.6-1.4
lemon_tree 1.5-2.0
olive_pot 1.6-2.2
basil 0.8-1.2
# ---- play, legends, statues, curtains, castle, holidays, games, barbecue ----
swing_set 2.2-3.5
slide 2.2-3.0
sandbox 1.5-2.0
trampoline 1.8-3.0
kiddie_pool 1.5-2.0
seesaw 2.4-3.0
carousel 1.5-2.0
climbing_frame 1.8-2.2
spring_rider 0.8-1.0
yeti x a creature of legends: no real size
bigfoot x a creature of legends: no real size
forest_spirit x a creature of legends: no real size
spirit_fox x a creature of legends: no real size
mushroom_folk x a creature of legends: no real size
wisp x a creature of legends: no real size
frost_stag x a creature of legends: no real size
wizard x a creature of legends: no real size
tortoise_sage x a creature of legends: no real size
jackalope x a creature of legends: no real size
ghost x a creature of legends: no real size
witch x a creature of legends: no real size
stone_troll x a creature of legends: no real size
thunderbird x a creature of legends: no real size
firebird x a creature of legends: no real size
djinn x a creature of legends: no real size
lake_monster x a creature of legends: no real size
lantern_snail x a dweller of the endless caves that nobody has seen: no real size
ember_moth x a dweller of the endless caves that nobody has seen: no real size
crystal_beetle x a dweller of the endless caves that nobody has seen: no real size
glow_train x a dweller of the endless caves that nobody has seen: no real size
moss_hare x a dweller of the endless caves that nobody has seen: no real size
air_jelly x a dweller of the endless caves that nobody has seen: no real size
lamp_strider x a dweller of the endless caves that nobody has seen: no real size
star_olm x a dweller of the endless caves that nobody has seen: no real size
cave_ray x a dweller of the endless caves that nobody has seen: no real size
pebbling x a dweller of the endless caves that nobody has seen: no real size
sea_serpent x a creature of legends: no real size
kraken x a creature of legends: no real size
mermaid x a creature of legends: no real size
alien x a creature of legends: no real size
ufo x a creature of legends: no real size
dragon x a creature of legends: no real size
fairy x a creature of legends: no real size
unicorn 2.2-2.6
trophy 0.3-0.6
cat 0.4-0.6
dog 0.6-0.9
garden_gnome 0.3-0.7
bust 0.6-0.9
statue_venus 2.0-2.2
flamingo 0.8-1.1
stone_owl 0.8-1.2
maneki_neko 0.3-0.8
kokeshi 0.3-0.6
guardian_lion 0.8-1.5
jangseung 1.5-3.0
statue_elephant 0.5-1.0
stone_pineapple x a garden finial on a stand
wayang 0.6-1.3
sphinx x a garden miniature of the sphinx
obelisk x a garden miniature of an obelisk
sarcophagus 1.8-2.2
pyramid x a garden miniature of a pyramid
cat_bastet 0.5-0.9
dala_horse 0.2-0.7
eiffel x a garden miniature of the tower
totem 2.0-6.0
moai x a garden miniature of a moai
tiki 1.0-2.0
curtains 2.2-2.6
folding_screen 1.6-2.0
blinds 1.0-1.6
curtains_long 2.4-2.8
noren 0.9-1.5
door_round 1.8-2.2
throne 1.6-2.4
armor 1.8-2.1
banner 1.5-2.5
treasure 0.8-1.2
catapult x a garden miniature of a siege engine
cannon 1.5-3.0
sword_stone 1.0-1.5
castle_tower x a garden folly
portcullis 3.0-4.0
gift_boxes 0.4-0.8
new_year_tree 1.8-2.4
snowman 1.2-1.8
pumpkin 0.5-0.8
balloons 1.5-2.2
painted_eggs 0.4-0.6
wreath 0.5-0.8
bunting 2.5-4.0
pinata 0.8-1.4
sparklers 0.5-1.0
diya 0.4-0.8
kadomatsu 1.0-1.5
red_lantern 0.6-1.2
fanous 0.6-1.2
parol 0.8-1.5
maypole 6.0-12.0
candle_carousel 0.6-1.5
flower_tiers 1.2-2.0
haft_sin 1.0-1.4
fireworks 0.6-1.2
nutcracker 0.4-1.2
papel_picado 1.5-3.0
chess_table 0.7-0.9
easel 1.6-2.2
sewing_machine 0.4-0.9
loom 1.5-2.0
pottery_wheel 0.6-0.9
telescope 1.5-2.0
go_board 0.45-1.0
mahjong 1.0-1.4
backgammon 0.5-0.8
mancala 0.5-1.2
sungka 0.8-1.8
carrom 0.75-1.0
spinning_wheel 1.0-1.5
workbench 1.5-2.0
jukebox 1.5-1.8
pinball 1.3-1.9
bbq_grill 0.8-1.2
fire_pit 0.8-1.2
tandoor 0.7-1.0
pizza_oven 1.2-1.8
mangal 0.8-1.2
chiminea 1.2-1.7
campfire_pot 1.0-1.4
smoker 1.2-1.6
# ---- vehicles of the catalog ----
car 4.0-4.7
car_estate 4.5-4.9
car_cabrio 4.0-4.6
car_sport 4.2-4.6
car_suv 4.4-4.9
car_police 4.4-4.9
car_works 5.0-6.0
car_taxi 4.4-4.9
car_tow 6.5-8.0
car_icecream 5.0-6.0
car_ambulance 5.0-6.0
heli_police 11.5-13
boat_police 6.0-8.0
motorboat 4.5-6.5
trailer_boat 6.5-8.5
car_mini 2.5-3.9
car_van 4.7-5.4
car_pickup 5.0-5.9
car_xl 4.8-5.3
car_limo 7.0-8.5
car_tuktuk 2.6-3.0
car_cargo3 2.8-3.4
car_trike 3.0-3.5
car_monster 5.0-6.0
motorcycle 2.0-2.3
quad 1.9-2.2
golf_cart 2.4-2.8
jeepney 6.0-7.0
bus_double 10.5-11.5
car_fire 8.0-10.0
car_crane 10.0-13.0
car_bus 11.5-12.5
tractor 4.0-5.0
tractor_plow 5.5-7.0
tractor_mower 5.0-6.5
truck_dump 7.0-9.0
truck_plow 8.0-10.0
bicycle 1.6-1.8
caravan 6.0-7.5
camper 3.5-4.0
kick_scooter 1.0-1.3
escooter 1.1-1.3
scooter 1.7-2.0
tuk_tuk 2.6-3.0
rickshaw 2.4-3.0
gondola 10.5-11.0
stroller 0.9-1.2
shopping_cart 0.95-1.1
sled 0.9-1.3
canoe 4.5-5.3
longtail 7.0-10.0
basket_boat 1.5-2.5
kicksled 1.5-1.8
totora 3.0-5.0
outrigger 4.0-6.0
skateboard 0.78-0.84
longboard 0.95-1.25
roller_skates x worn on the feet: sized to the shoes of our people (semi-chibi feet)
ski_pair 1.6-1.9
snowboard 1.4-1.65
trailer_horse 4.0-5.0
combine 8.0-9.5
cart_hay 3.0-4.5
# ---- fences, yard ----
fence 1.0-2.5
gate 1.0-1.2
fence_stone 2.0-2.5
fence_iron 2.0-2.5
fence_bamboo 2.0-2.5
fence_ranch 2.0-2.5
fence_wattle 2.0-2.5
fence_brick 2.0-2.5
trellis 1.8-2.4
gate_arch 2.2-2.8
pen_gate 2.4-3.6
moon_gate 2.2-2.8
candi_bentar 2.5-6.0
mailbox 1.1-1.3
dog_house 1.0-1.3
wheelbarrow 1.3-1.6
pinwheel 0.8-1.2
flag_pole 5.0-8.0
stepping_stone 0.4-0.6
scarecrow 1.6-2.2
beehive 0.9-1.2
compost 0.8-1.2
greenhouse 2.4-3.0
clothesline 2.5-3.5
wind_chime 0.6-1.2
weather_vane 0.8-1.5
chicken_coop 1.2-2.0
rabbit_hutch 1.2-1.6
watering_can 0.5-0.7
lawn_mower 1.4-1.7
tool_rack 1.5-2.0
tent 2.0-2.3
trash_cans 1.0-1.3
satellite_dish 0.6-1.0
mailbox_us 1.1-1.3
bird_table 1.5-2.0
bird_house 1.5-2.2
# ---- bathroom, baby, windows, clocks, plumbing, doors, stairs, flowers, wall lights, tech, hall ----
towel_rail 0.5-0.8
mirror_cabinet 0.6-0.9
tp_holder 0.15-0.3
bath_mat 0.8-1.0
bath_shelf 0.5-0.8
bath_scale 0.3-0.35
towel_ladder 1.5-1.8
high_chair 0.9-1.1
crib 1.2-1.7
cradle 0.9-1.1
playpen 1.0-1.3
changing_table 0.9-1.0
window 1.2-1.5
window_wide 1.8-2.4
window_shutters 1.2-1.5
win_round 0.6-1.2
win_arch 1.5-2.0
win_stained 1.5-2.0
win_mashrabiya 1.4-2.0
win_jali 1.2-2.0
porthole 0.4-0.7
win_capiz 1.0-1.5
win_nalichnik 1.4-1.8
wall_clock 0.3-0.5
led_clock 0.4-1.2
grandfather_clock 1.9-2.3
cuckoo_clock 0.5-1.3
alarm_clock 0.1-0.4
mantel_clock 0.3-0.5
sundial 0.6-1.0
pendulum_clock 0.8-1.3
toilet 0.65-0.8
bathtub 1.6-1.8
sink_vanity 0.8-1.0
shower_cabin 2.0-2.3
bath_claw 1.5-1.8
bidet 0.5-0.6
sink_pedestal 0.85-0.9
shower_open 2.0-2.3
door 2.0-2.2
door_glass 2.0-2.2
door_w 2.1-2.4
door_glass_w 2.1-2.4
door_double 2.0-2.4
door_arch 2.1-2.4
door_barn 2.0-2.4
door_garage 3.0-4.2
door_shoji 1.8-2.2
door_saloon 2.0-2.2
door_moroccan 2.1-2.5
steps 0.6-1.2
stairs 3.0-4.5
ladder 2.5-3.5
column 2.5-3.4
railing 0.9-1.1
stairs_spiral 2.6-3.4
steps_stone 1.0-1.5
column_doric 2.6-3.4
beam_arch 2.2-2.8
balcony_rail 1.8-2.4
flower_pot_big 0.8-1.2
planter_box 1.0-1.6
tulips 0.4-1.2
sunflowers 1.5-2.2
rose_bush 0.6-1.2
lavender 0.6-1.0
flower_bed 1.0-1.6
hanging_basket 0.8-1.2
window_box 0.8-1.2
lotus_pond 1.0-1.6
wall_sconce 0.3-0.45
neon_sign 0.6-1.0
garland 2.0-3.0
light_switch 0.08-0.15
sconce_torch 0.4-0.7
sconce_candle 0.3-0.6
led_strip 1.0-2.0
string_bulbs 2.0-3.0
laptop 0.3-0.4
printer 0.4-0.6
monitor2 1.0-1.2
server_rack 2.0-2.2
umbrella_stand 0.6-1.0
hall_bench 1.0-1.4
key_holder 0.3-0.6
hat_vn 0.4-0.5
valenki 0.4-0.5
clogs 0.3-0.35
sombrero 0.6-0.9
coat_rack 1.7-1.9
coat_hooks 0.6-1.0
shoe_rack 0.6-0.9
# ---- toys, vases, outdoor lights, street furniture, laundry, seats, sofas, bathroom things ----
teddy_bear 0.3-0.6
toy_box 0.6-0.9
rocking_horse 0.8-1.1
rubber_duck 0.08-0.12
play_mat 1.2-2.0
dollhouse 0.8-1.2
blocks 0.3-0.6
ball 0.2-0.3
toy_car 0.3-0.5
kite 0.8-1.5
teepee_play 1.5-1.8
matryoshka 0.15-0.7
toy_train 0.8-1.2
vase_flowers 0.4-0.8
vase_ming 0.4-0.8
vase_amphora 0.6-0.9
vase_talavera 0.3-0.6
vase_floor 0.8-1.1
vase_round 0.3-0.5
vase_copper 0.3-0.6
vase_zulu 0.3-0.5
urn 0.6-0.9
jars 0.4-0.9
plates_wall 0.6-1.2
onggi 0.5-0.9
vase_canopic 0.3-0.5
vase_delft 0.3-0.6
garden_lantern 0.6-1.0
street_lamp 2.4-3.2
tiki_torch 1.5-1.8
bollard_light 0.5-0.9
lamp_post_old 3.0-4.5
flood_light 0.3-0.5
toro 1.2-2.0
hydrant 0.6-0.9
phone_booth 2.3-2.6
pillar_box 1.5-1.7
bus_sign 2.4-3.0
vending 1.8-1.95
kiosk 2.5-3.2
street_clock 3.0-4.5
road_cone 0.45-0.75
barrier 1.5-2.0
bike_rack 1.5-2.5
billboard 3.0-4.0
market_stall 2.0-3.0
park_bench 1.5-2.0
statue_plinth 2.5-4.0
morris_column 3.5-4.0
fest_cart 2.0-2.8
traffic_light 3.5-4.5
washing_machine 0.82-0.9
laundry_basket 0.5-0.65
dryer 0.82-1.4
ironing_board 1.2-1.5
vacuum 1.0-1.2
mop_bucket 1.2-1.4
hamper 0.6-0.7
armchair 0.8-1.0
pouf 0.4-0.6
floor_cushion 0.5-0.7
rocking_chair 1.0-1.2
bean_bag 0.7-1.0
wing_chair 1.1-1.25
egg_chair 1.0-1.3
recliner 1.0-1.6
stool 0.4-0.5
hanging_chair 1.8-2.4
zabuton 0.5-0.6
cushion_th 1.0-1.4
peacock_chair 1.4-1.6
pouf_ar 0.4-0.55
stool_af 0.4-0.6
equipal 0.7-0.9
sofa3 2.0-2.3
sofa2 1.4-1.7
sofa_corner 2.2-2.8
sofa_chester 2.0-2.3
majlis_sofa 2.0-2.6
sofa_modern 2.2-2.6
sofa_long 2.6-3.2
sofa_loft 1.8-2.2
daybed 1.9-2.1
sofa_majlis 2.4-3.0
sedir 2.0-2.6
# ---- lamps on the floor and tables, magic things, wall art ----
floor_lamp 1.5-1.8
table_lamp 0.45-0.7
desk_lamp 0.4-0.6
arc_lamp 1.8-2.1
lava_lamp 0.35-0.45
candle 0.2-0.5
lamp_tripod 1.5-1.8
lamp_globe 1.5-1.9
lamp_paper 0.8-1.2
lamp_bedside 0.5-0.7
lamp_banker 0.35-0.5
candelabra 0.5-0.8
lamp_salt 0.2-0.4
lantern_kr 0.5-0.8
lamp_mosaic 0.5-1.2
cauldron 0.6-0.9
crystal_ball 0.3-0.7
crystals 0.6-1.0
portal x a magic thing: no real size
spell_book 1.0-1.5
fairy_house x a garden miniature of a fairy house
giant_mushrooms x giant on purpose
wizard_hat 0.5-0.8
broom 1.5-2.0
dragon_egg x a magic thing: no real size
magic_lamp x a magic thing: no real size
gingerbread x a garden miniature of a gingerbread house
rune_stone 1.2-2.0
pumpkin_coach x a fairy-tale carriage: no real size
painting 0.6-1.0
picture_set 1.0-1.5
pic_landscape 1.0-1.5
pic_sea 1.2-1.8
pic_abstract 1.0-1.5
pic_portrait 0.7-1.2
pic_wave 1.0-1.5
pic_sunflowers 0.7-1.2
world_map 1.4-2.0
poster 0.7-1.0
tapestry 1.2-2.0
wall_mask 0.4-0.8
antlers 0.8-1.2
scroll 1.2-1.8
tiles_ir 0.6-1.2
nazar 0.2-0.5
pic_papyrus 0.8-1.3
mask_venice 0.3-0.6
boomerang 0.4-0.7
`;
// id → { lo, hi } or { x: reason }
export const REAL = {};
for (const l of REAL_TEXT.split('\n')) {
  const s = l.trim(); if (!s || s[0] === '#') continue;
  const m = s.match(/^(\w+)\s+(?:x\s+(.+)|([\d.]+)(?:-([\d.]+))?)$/); if (!m) throw new Error('build/scale_items.mjs: cannot read the line ' + s);
  if (REAL[m[1]]) throw new Error('build/scale_items.mjs: two lines for ' + m[1]);
  REAL[m[1]] = m[2] ? { x: m[2] } : { lo: +m[3], hi: +(m[4] || m[3]) };
}
// the band a model of a real size [lo, hi] may take (see the top of the file)
export const band = r => [r.lo * 0.9, Math.max(r.hi * 1.15, r.hi + 0.1)];
