// The whole game without a page, in a Node vm: the same path the far-tile workers take (IN_WORKER in src/game/00_util.js).
// The code is put together from src/ the way build/build.mjs does it (the catalog items and the WebAssembly kernels as base64 included),
// so the tests check the sources and need no build.
//   const W = await game();   → W.Land, W.Terr, W.genPlan, W.buildHouse, W.UIStart, W.P … (see EXPOSE), W.G is the object the page calls G
// Every call makes a fresh copy of the game with its own generators and caches: this is what a worker thread gets.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { VM_FAST } from '../vmfast.mjs';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const EXPOSE = ['Cavern', 'CAVERN_KIND', 'DEEP_GW', 'CAVERN_HALL', 'CAVERN_WAY', 'PERF_HOOK', 'CRAG_GW', 'CRAG_UI', 'Street', 'Joints', 'vnoise', 'clamp', 'ckey', 'Vox', 'PADB', 'PADY', 'PADN', 'LNCY', 'WAVE', 'RL_FIT_GW', 'RL_CLR', 'RL_U', 'RL_BG', 'RL_W', 'RL_PW', 'Field', 'FIELD', 'FIELD_GW', 'FIELD_GLSL', 'MAT_CROP', 'RL_WHOLE_GW', 'RD_TURN_GW', 'FARM_GATE_GW', 'GATE_BACK_GW', 'DOOR_OWN_GW', 'WV_RING_GW', 'RL_LANE_GW', 'CLIM_HAND_GW', 'RL_SIDE_GW', 'SP_EVEN_GW', 'MILL_TW', 'MILL_POST', 'Shares', 'NET_ZOO', 'FOLK_ONCE', 'FOLK_WARM', 'ODD', 'LAIR_B', 'PERF_AGAIN', 'HOIST', 'HOIST_GW', 'Hoist', 'HOIST_BODY', 'HOIST_RUN', 'HOIST_PH', 'RailPhys', 'WX', 'MemoShare', 'MillGen', 'Vine', 'VINE', 'FLORA_GW', 'Eco', 'ECO', 'ECO_GW', 'WAY_SNOW_GW', 'Meet', 'MEET', 'MEET_GW', 'MEET2_GW', 'MEET3_GW', 'MEET4_GW', 'MEET5_GW', 'MEET6_GW', 'Epoch', 'FolkWork', 'Citizen', 'SettlePlan', 'TrackProf', 'LotGen', 'GenStore', 'VoxEditTree', 'HNav', 'HNAV_MODE', 'HNAV_TIER', 'HNAV_FLAG', 'SimState', 'SIM_KIND', 'FALL_MIN', 'FALL_D', 'MELT_H', 'FLOW_HOLD', 'Outline', 'AIR_K', 'AIR_RL', 'AIR_RW', 'AIR_GAP', 'AIR_P0', 'AIR_HOLD', 'AIR_RWB', 'AIR_RWA', 'AIR_PU', 'AIR_PV', 'AIR_GATE', 'BALC', 'Cover', 'COVER', 'Wind', 'MILL_KIND', 'MILL_BODY', 'MILL_YAW', 'MILL', 'Vplan', 'FOUND_EP', 'Lava', 'WindFarm', 'Mill', 'RD_RING', 'LVL_FAR', 'Wood', 'WOOD', 'Guard', 'SP_WAY', 'SP_WALK', 'SP_FOOT', 'RL_BORE', 'TN_SLAB', 'TN_HS', 'TN_WK', 'RD_CL_TOL', 'KIN_R', 'Tunnel', 'XS_RAIL', 'Seaway', 'SEAWAY', 'Shut', 'Bascule', 'PORT_PW', 'Rail', 'RD_STEP', 'Runs', 'buildShop', 'furnishShop', 'Haunt', 'HAUNT', 'HAUNT_ELSE', 'HAUNT_BIG', 'instMatrix', 'Detail', 'DW_ST', 'DETAIL_ST', 'Dwell', 'Finds', 'FINDS', 'FINDS_PLACES', 'PLACE_UI', 'CAT_TREE', 'Ent', 'Legend', 'LEGENDS', 'makeInst', 'Save', 'Venue', 'RELIEF_UI', 'BIOME_UI', 'VENUES', 'BLDG_LBL', 'SHOPS', 'ST_KIND_UI', 'Jobs', 'JobQ', 'JOB', 'JOB_WHO', 'GLOW', 'Sea', 'SP', 'PORT_SM', 'PORT_TOUR', 'PORT_BM', 'PORT_LM', 'PORT_LINE', 'PORT_HOME', 'PORT_PL', 'SHIP_DWELL', 'HANG_BLK', 'GENW', 'siteSet', 'LODW', 'Lv', 'Edge', 'lvHash', 'lvRnd', 'LV_S', 'LV_G', 'LV_ORDER', 'StShare', 'Under', 'RARE_LAIR', 'RARE_GX', 'RARE_GW', 'SLOT', 'Port', 'Air', 'SHIP', 'Ships', 'Hull', 'Helm', 'Boat', 'bakeItem', 'decodeItem', 'Perf', 'PERF_SCEN', 'PERF_BUDGET', 'Quality', 'Mem', 'VR', 'Game', 'Render', 'RayFar', 'Log', 'Land', 'Terr', 'LIFT', 'Lift', 'liftCable', 'SkiGen', 'World', 'LodPool', 'Core', 'genPlan', 'buildHouse', 'Grade', 'furnishWorld', 'UIStart', 'P', 'GENV', 'GFLOOR', 'Settle', 'Roads', 'RD_CLS', 'Span', 'Xing', 'Xplan', 'BRT_NAME', 'XG_NAME', 'XG', 'BRT', 'Flora', 'Sp', 'Odds', 'ODD_KIND', 'Fauna', 'Aqua', 'Night', 'Nest', 'NEST', 'Farm', 'FARM', 'Bloom', 'BLOOM', 'Quake', 'QUAKE', 'Wx', 'Life', 'Walk', 'Sky', 'Urban', 'Arch',
  'Legs', 'Grip', 'Side', 'posed', 'Leash', 'Mind', 'Folk', 'Fp', 'Walk', 'Kick', 'Glide', 'GLIDE', 'KICK_VEH', 'KICK_TC', 'GLIDE_SOFT', 'TOWN_VEH', 'Vcls', 'partState', '_PM', 'Anim', 'Aim', 'AIM', 'Kin', 'Drive', 'VCLS', 'BOAT_ROW', 'maskCells', 'instDims', 'greedyQuads', 'quadsToVerts', 'QuadBuf', 'packQuads', '_AOI', 'LodMesh', 'LOD_MAX_EXT', 'InstBatch', 'Mesh', 'drawInst', 'wkSrc', 'SELF_WK_SRC', 'Facts', 'FarmFolk', 'Fall', 'MAT', 'HTYPES', 'BIOMES', 'SITES', 'ST_STYLES', 'ST_LAYOUTS', 'SM', 'LG', 'ROAD', 'GY', 'LSY', 'WL0', 'CH', 'TILE', 'LODT', 'hash2', 'Seed', 'Lib', 'ITEM_DEFS', 'BIO', 'FH', 'OUT_SIZE', 'LIFE', 'ST_G', 'ISL', 'RD_SEA', 'rentSlot'];
let SRC = null;
export async function source() {
  if (SRC) return SRC;
  const { WK_KEEP, WK_OPEN, WK_CLOSE } = await import(pathToFileURL(path.join(ROOT, 'build/worker.mjs')));
  const dsl = await import(pathToFileURL(path.join(ROOT, 'build/dsl.mjs')));
  const itemDir = path.join(ROOT, 'build/items'), itemFiles = fs.readdirSync(itemDir).filter(f => f.endsWith('.mjs')).sort();
  const itemMods = {};
  for (const f of itemFiles) Object.assign(itemMods, await import(pathToFileURL(path.join(itemDir, f))));
  dsl.finalize();
  const { ITEM_EN, SLOT_EN } = dsl.tables, shared = [];
  const shipBlocks = [], blocks = [];
  for (const f of itemFiles) {
    const blk = `{\n${fs.readFileSync(path.join(itemDir, f), 'utf8').replace(/^import [^\n]*\n/gm, '').replace(/^export const (\w+) =/gm, (m, n) => { shared.push(n); return n + ' ='; })}}\n`;
    (f === '72_ships.mjs' ? shipBlocks : blocks).push(blk);
  }
  const wkData = ['AIRC', 'PLANE', 'TRAIN', 'BUS', 'TRUCK', 'TRACTOR_TOOL', 'FOODS', 'CAR', 'PPL']
    .filter(k => itemMods[k] !== undefined && typeof itemMods[k] === 'object')
    .map(k => `${k}=${JSON.stringify(itemMods[k])};`).join('');
  const itemsPre = `${shared.length ? 'let ' + shared.join(',') + ';\n' : ''}${wkData}\n${shipBlocks.join('')}`;
  const items = `ITEM_EN=${JSON.stringify(ITEM_EN)};\nSLOT_EN=${JSON.stringify(SLOT_EN)};\nITEM_DEFS=[];\nconst ITEM_WK=[];\nconst item=(id,meta,fn)=>{ITEM_DEFS.push({id,meta,fn});};\n${blocks.join('')}`;
  const dir = path.join(ROOT, 'src/game'), b64 = f => { f = path.join(ROOT, 'wasm', f); return JSON.stringify(fs.existsSync(f) ? fs.readFileSync(f).toString('base64') : ''); };
  let body = '', inSkip = false;
  const setSkip = want => { if (want === inSkip) return; body += want ? WK_OPEN : WK_CLOSE; inSkip = want; };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort()) {
    setSkip(!WK_KEEP.has(f));
    body += `\n// ---- ${f} ----\n` + fs.readFileSync(path.join(dir, f), 'utf8') + '\n';
    if (f === '59_dsl.js') { setSkip(false); body += itemsPre; setSkip(true); body += items; }
  }
  setSkip(false);
  const expose = EXPOSE.map(n => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join(', ');
  SRC = `(()=>{'use strict';\n${VM_FAST}const BUILD={"n":0,"t":0};\nconst NOTES=[];\nconst CORE_B64=${b64('homy_core.wasm')};\nconst FLOW_B64=${b64('homy_flow.wasm')};\n${body}\n;globalThis.__W = { ${expose}, getWL: () => WL };\n})();`;
  return SRC;
}
// A worker gets MessageChannel (the job queue of 99_main.js); here a stub that fires only when a test calls W.pump() (a real port would keep
// Node from exiting). W.post(m) hands a message to the worker's own onmessage, as LodPool does; W.out holds what the worker posted back.
// opt.quiet (default true): the game's own console output is dropped; opt.patch(src) → src: a changed copy of the game (A/B tests)
export async function game(opt = {}) {
  const src = opt.patch ? opt.patch(await source()) : await source(), con = opt.quiet === false ? console : { log() {}, warn() {}, info() {}, debug() {}, error: (...a) => opt.errors && opt.errors.push(a.join(' ')) };
  const ticks = [], out = [], win = {}, ctx = vm.createContext({ console: con, window: win, performance, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, MessageChannel: class { constructor() { const c = this; this.port1 = {}; this.port2 = { postMessage() { ticks.push(c); } }; } }, atob, btoa, WebAssembly, navigator: { language: 'en', languages: ['en'], hardwareConcurrency: 4, userAgent: 'node' }, TextEncoder, TextDecoder, URL, Blob, queueMicrotask, structuredClone });
  ctx.self = ctx; ctx.postMessage = r => out.push(r);
  vm.runInContext(src, ctx, { filename: 'homy-game.js' });
  const W = ctx.__W; W.G = win.G; W.ctx = ctx; W.out = out;
  W.post = m => ctx.onmessage({ data: structuredClone(m) });
  W.pump = () => { for (let n = 0; ticks.length && n < 1e6; n++) { const c = ticks.shift(); c.port1.onmessage && c.port1.onmessage({ data: 0 }); } return out; };
  return W;
}
