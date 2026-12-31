// ---------- Worker bundle boundary definitions (build/build.mjs, tools/gen/load.mjs) ----------
// Marks client-only modules (rendering, shaders, audio, UI, catalog items, multiplayer, driving, entity simulation)
// with statement sentinels `for(;self._w0;); ... for(;self._w1;);` that survive Terser minification intact and are
// stripped by `wkSrc(SELF_SRC)` in 00_util.js before spawning LodPool Worker threads.

export const WK_KEEP = new Set([
  '00_util.js', '01_guard.js', '05_unpack.js', '08_mats.js', '09_core.js', '09_rphys.js',
  '10_shape.js', '10_vox.js', '19_field.js', '19_glow.js', '19_gust.js', '19_neon.js', '19_wx.js',
  '22_wind.js', '23_sea.js', '25_wx.js', '29_jobs.js',
  '31_terrcrag.js', '30_genstore.js', '30_lv.js', '30_outline.js', '30_world.js', '31_ecotone.js', '31_terrain.js', '31_terrforms.js', '31_terrgeo.js', '31_terrkarst.js', '31_terrkarst_deep.js', '31_terrlife.js',
  '32_cold.js', '32_lodmesh.js', '32_land.js', '32_land_gen.js', '32_land_hall.js', '32_land_lod.js', '32_land_pool.js', '32_land_stream.js', '32_own.js', '32_vox.js',
  '33_flora.js', '33_meet.js', '33_odds.js', '33_ray.js', '33_species.js',
  '34_epoch.js', '34_settle.js', '34_settle_plan.js', '34_settle_work.js', '34_vill.js', '34_weave.js',
  '35_marks.js', '35_mill.js', '35_rent.js', '35_roads.js', '35_ski.js', '35_span.js', '35_stair.js',
  '35_track.js', '35_track_net.js', '35_track_prof.js', '35_track_route.js', '35_track_trunk.js', '35_tunnel.js', '35_under.js', '35_xing.js',
  '36_arch.js', '36_cult.js', '36_detail.js', '36_vern.js', '37_estate.js', '37_garage.js', '37_urban.js',
  '38_air.js', '38_airslot.js', '38_dock.js', '38_plaza.js', '38_port.js', '38_seaway.js', '39_edge.js',
  '40_house.js', '40_house_build.js', '41_villa.js', '42_plan.js', '43_parti.js', '45_furnish.js', '46_shop.js', '47_venue.js', '47_vplan.js', '48_stock.js', '49_dwell.js',
  '59_dsl.js', '60_lib.js', '62_items.js',
  '71_ent.js', '71_ground.js', '72_herd.js', '73_hnav.js', '75_seed.js',
  '77_citizen.js', '77_fall.js', '77_folk.js', '77_folk_cars.js', '77_folk_fam.js', '77_folk_ways.js', '77_folk_work.js', '77_mill.js', '77_ship.js',
  '79_bldg.js', '79_bldg_civic.js', '79_bloom.js', '79_circus.js', '79_coaster.js', '79_farm.js', '79_farm_folk.js', '79_lava.js', '79_pen.js', '79_sport.js', '79_volc.js',
  '97_mem.js', '99_worker.js',
]);

// Identifiers declared in stripped client-only modules that appear inside page-only methods of WK_KEEP modules.
// Reserved from Terser mangling and bound to `hole` on globalThis when `self._wk` is set in a stripped worker.
export const WK_EXT = [
  'gl', 'canvas', 'Blade', 'compile', 'Stats', 'FS_MAIN', 'FOG_GLSL', 'PM', 'M_BLOCK', 'Mesh', 'QMesh', 'Camera', 'Render',
  'Horizon', 'Sky', 'Shadow', 'Splash', 'Smoke', 'SMOKE', 'Shade', 'SHADE', 'Vis', 'VIS', 'SimState', 'Sfx', 'SFX_FURN', 'Music', 'Babble', 'LightVol', 'LIGHT_GAP',
  'Quality', 'Mouse', 'Walk', 'PW', 'Build', 'Drop', 'Lock', 'Dm', 'Nav', 'Occ', 'Sim', 'Spawn',
  'Aqua', 'Etho', 'Fauna', 'FAUNA_SAY', 'Flock', 'FLOCK_DT', 'FLOCK_DOG', '_turnF', 'Legend', 'Nest', 'Night', 'Cavern',
  'Aim', 'Kin', 'Minimap', 'BigMap', 'Navi', 'Pilot', 'PILOT_TR', 'Plan', 'RS', 'Vcls', 'VCLS', 'Veh', 'Movers',
  'Town', 'TOWN_EMO', 'TOWN_COL', 'TOWN_NAMES', 'TOWN_VEH', 'RdFar', 'Save', 'GEN', 'VR',
  'Life', 'Ppl', 'Feed', 'posed', 'Legs', 'Grip', 'Side',
  'Airway', 'Ferry', 'Boat', 'Flood', 'Wet', 'Hull', 'Helm', 'Lift', 'Plane', 'Rent',
  'Ball', 'BALL', 'Bear', 'Crash', 'Dent', 'Drive', 'Glide', 'Kick', 'Hitch', 'Hover', 'Jam', 'Radio', 'Horn', 'Roll', 'Rotor', 'Sit', 'Susp', 'Use',
  'Arm', 'Art', 'Bascule', 'Shut', 'Boom', 'BoomCore', 'Camp', 'Caravan', 'Evt', 'Fair', 'Fest', 'Finds', 'Fire', 'Fix', 'Fp',
  'Grass', 'GRASS', 'Ice', 'IceVan', 'Jet', 'Lamps', 'Law', 'LAW', 'Leash', 'Me', 'Mind', 'PlazaLife', 'Post', 'Quake', 'Relax', 'Slip', 'Taxi', 'Till', 'Train', 'Ufo', 'Who',
  'Catalog', 'Favs', 'Net', 'Voice', 'Pal', 'UIStart', 'P', 'Perf', 'Game', 'News', 'setLang',
  'OWN_U', 'CRASH_DUST', 'DRIVE_STEP', 'LIFE_DOGS', 'FEST_AT', '_turn', 'LIFE_FUR', 'SIM', 'BALL_G',
  'FarLayer', 'LIGHT_REACH', 'PH', 'EYE', 'Cars', 'ROUND', 'SKY', 'CRASH', 'SUSP', 'YARD', 'WATER', 'NB', 'multi', 'timed', 'frame', 'bench', 'lastT', 'Bg',
];

export const WK_OPEN = '\ntry{self._w0&&self._w0()}catch(e){}\n';
export const WK_CLOSE = '\ntry{self._w1&&self._w1()}catch(e){}\n';
export const stripWorkerSrc = s => 'self._wk=1;' + s.replace(/try\{self\._w0&&self\._w0\(\)\}catch\([^)]*\)\{\}[\s\S]*?try\{self\._w1&&self\._w1\(\)\}catch\([^)]*\)\{\}/g, '');
