// The world has no religion (docs/ARCHITECTURE.md "The world has no religion"): node tools/secular.test.mjs [words | towns | saves]
//  1. words   no name, text, sign or catalog item of the game speaks of a faith, its houses, its rites or its feasts: the sources of the game,
//             the items of the catalog, their English names and every text a language file translates
//  2. towns   every village style and every culture is built, small towns too: each landmark and middle is one of the known tables, and
//             nowhere stands a cross: a pole with an arm to both sides below its top, free in the air
//  3. saves   a kind that left the game leads to the one that took its place: it exists, on the same shelf, with as many slots
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), parts = process.argv.slice(2), on = p => !parts.length || parts.includes(p);
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c && ++bad <= 60) console.log('✗ ' + m); };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), src = read('src/game/60_lib.js'), at = src.indexOf('const OLD_ID = '), end = src.indexOf('};', at) + 2;
ok(at > 0, 'src/game/60_lib.js has no OLD_ID: tools/secular.test.mjs reads it there');
const OLD_ID = new Function(src.slice(at, end) + ' return OLD_ID;')();

if (on('words')) {
  // stems in both languages of the sources, and the signs. (The end of a word is left open where forms follow, closed where another word begins so.)
  const EN = ['church', 'chapel', 'temples?\\b', 'mosque', 'minaret', 'cathedral', 'monaster', 'abbey', 'convent\\b', 'monks?\\b', 'nuns?\\b', 'priest', 'clergy', 'bishop', 'pray', 'worship', 'shrine', 'altars?\\b', 'crucifix', 'saints?\\b',
    'christ(?!aller|ianson)', 'xmas', 'easter\\b', 'easter_', 'ramadan', 'diwali', 'hanuk', 'halloween', 'menorah', 'torii', 'pagoda', 'stupa', 'chedi\\b', 'daruma', 'buddh', 'angels?\\b', 'sacred', 'holy\\b', 'blessing', 'onion dome', 'spirit house', 'spirit_house'];
  const RU = ['церк', 'храм', 'часовн', 'мечет', 'минарет', 'собор(?!н)', 'монаст', 'монах', 'священ', 'молит', 'богослуж', 'богин', 'свят(?!о[чш])', 'алтар', 'икон(?!к)', 'распяти', 'рождеств', 'пасх', 'рамадан', 'дивали', 'ханук', 'хэллоуин', 'ангел', 'ступа(?![а-я])', 'пагод', 'тории(?![а-я])', 'будд'];
  const SIGN = ['⛩', '🕌', '⛪', '🛕', '🕍', '🕋', '🕎', '✝', '☦', '☪', '☸', '🕉', '✡', '🔯', '📿', '🛐', '👼', '😇', '🎅', '🤶', '🧑‍🎄'];
  const W = new RegExp(`(?<![a-z])(?:${EN.join('|')})|(?<![а-яё])(?:${RU.join('|')})|${SIGN.join('|')}`, 'giu');
  const say = (f, text) => text.split('\n').forEach((l, i) => { for (const m of l.matchAll(W)) ok(false, `${f}:${i + 1}: "${m[0]}" in …${l.slice(Math.max(0, m.index - 30), m.index + 40)}…`); });
  const files = [...fs.readdirSync(path.join(ROOT, 'src/game')).map(f => 'src/game/' + f), ...fs.readdirSync(path.join(ROOT, 'build/items')).map(f => 'build/items/' + f), 'build/i18n.mjs'].filter(f => /\.m?js$/.test(f));
  for (const f of files) { n++; say(f, f === 'src/game/60_lib.js' ? src.slice(0, at) + src.slice(end) : read(f)); }   // (the table of the old names may name them)
  for (const f of fs.readdirSync(path.join(ROOT, 'i18n'))) { n++; say('i18n/' + f, Object.keys(JSON.parse(read('i18n/' + f))).join('\n')); }
  // the words catch what they are for, and let pass what only looks like it
  for (const t of ['a wooden church', 'chapel: {', "'Torii gate'", 'Храм', 'у часовни', 'Пасхальные яйца', "e: '🕌'", 'Christmas tree', 'spirit_house']) ok(!!t.match(W), 'the words miss: ' + t);
  for (const t of ['Christaller 1933', 'Christianson et al.', 'a template', 'собирает урожай', 'точка доступа', 'crosshair', 'crossing', 'Onion', 'a panel', 'monkey', 'northeaster', 'иконка']) ok(!t.match(W), 'the words catch: ' + t);
}

if (on('towns')) {
  const { load, fakeLand, town } = await import('./city.mjs');
  const X = load([], { NAVI_CARW: 3 }, ';Object.assign(globalThis.X, { BIOMES })'); X.Settle.tree = () => {};
  const { VERN, Vern, CULT, ST_LAYOUTS, ST_STYLES, Settle } = X, seen = {}, LMK = ['tower', 'factory', 'windmill', 'longhouse'];
  // free-standing crosses among the blocks of a box: a pole one block thick that goes on above its arm and two blocks below it, an arm that
  // reaches as far to one side as to the other, nothing else about them
  const crosses = (V, S, H, Q) => {   // Q: the places in V that hold a block
    const out = [], id = (x, y, z) => x < 0 || z < 0 || x >= S || z >= S || y < 0 || y >= H ? 0 : V[(z * S + x) * H + y];
    for (const j of Q) {
      const y = j % H, c = (j - y) / H, x = c % S, z = (c - x) / S; if (y < 3 || !V[j]) continue;
      for (const [a, b] of [[1, 0], [0, 1]]) {
        if (!id(x + a, y, z + b) || !id(x - a, y, z - b) || id(x + b, y, z + a) || id(x - b, y, z - a)) continue;
        let up = 0, dn = 0, l = 0, r = 0; const bare = Y => id(x, Y, z) && !id(x + 1, Y, z) && !id(x - 1, Y, z) && !id(x, Y, z + 1) && !id(x, Y, z - 1);
        while (up < 9 && bare(y + up + 1)) up++; while (dn < 2 && bare(y - dn - 1)) dn++;
        while (l < 9 && id(x + a * (l + 1), y, z + b * (l + 1))) l++; while (r < 9 && id(x - a * (r + 1), y, z - b * (r + 1))) r++;
        if (up && up < 9 && !id(x, y + up + 1, z) && dn > 1 && l === r && l < 9) out.push([x, y, z]);
      }
    }
    return out;
  };
  { const S = 9, H = 12, V = new Uint16Array(S * S * H), Q = new Set(), set = (x, y) => { const j = (4 * S + x) * H + y; V[j] = 1; Q.add(j); };   // a cross is found, a weather vane is none
    for (let y = 0; y < 10; y++) set(4, y); set(3, 7); set(5, 7); ok(crosses(V, S, H, Q).length === 1, 'a cross is not found'); set(6, 7); ok(!crosses(V, S, H, Q).length, 'a vane is taken for a cross'); }
  const build = (id, o) => {
    const L = fakeLand(X), s = town(X, L, o); let lm = ''; const was = Vern.lmBuild; Vern.lmBuild = function (k, ...a) { lm = k; return was.call(this, k, ...a); };
    let P; try { P = Settle.plan(L, s); } finally { Vern.lmBuild = was; }
    if (lm) seen[lm] = 1;
    const S = P.S, H = 200, V = new Uint16Array(S * S * H), Q = [];
    for (let Z = Math.floor(P.oz / 16) * 16; Z < P.oz + S; Z += 16) for (let U = Math.floor(P.ox / 16) * 16; U < P.ox + S; U += 16) Settle.draw(L, U, Z, (x, y, z, b, soft) => {
      const a = x - P.ox, c = z - P.oz, q = y - s.y + 2; if (a < 0 || c < 0 || a >= S || c >= S || q < 0 || q >= H) return; const j = (c * S + a) * H + q; if (!V[j]) Q.push(j); if (!(soft && V[j])) V[j] = b; });
    const C = crosses(V, S, H, Q); ok(!C.length, `${id}: ${C.length} crosses, the first ${C.length ? C[0][1] - 2 : 0} blocks over the ground at ${C.length ? [C[0][0] + P.ox, C[0][2] + P.oz] : ''}`);
  };
  for (const v of VERN) { ok(Vern.LM[v.st.lm] || LMK.includes(v.st.lm), `${v.id}: landmark ${v.st.lm}`);
    const C = CULT.find(c => c.id === Object.keys(v.cu)[0]), b = v.bio ? v.bio.findIndex(q => q) : Math.max(0, C.bio.findIndex(q => q >= 2)); for (const seed of [3, 7]) build(v.id + ' ' + seed, { kind: 0, style: C.f, cu: C.id, seed, b, ve: v.id, layout: ST_LAYOUTS[0][seed % ST_LAYOUTS[0].length] }); }
  for (const C of CULT) for (const kind of [0, 1]) if ((C.kd || ST_STYLES[C.f].kinds)[kind]) build(`${C.id} ${kind}`, { style: C.f, cu: C.id, kind, seed: 3, layout: ST_LAYOUTS[kind][C.i % ST_LAYOUTS[kind].length] });
  const none = Object.keys(Vern.LM).filter(k => !seen[k] && k !== 'hall' && k !== 'chambers'); ok(!none.length, 'landmarks nobody built: ' + none.join(', '));
}

if (on('saves')) {
  const { allDefs, itemDef } = await import('../build/dsl.mjs'); for (const f of fs.readdirSync(path.join(ROOT, 'build/items')).sort()) await import(pathToFileURL(path.join(ROOT, 'build/items', f)));
  const SLOTS = { angel: ['statue', 2], tulsi: ['pot', 4], easter_eggs: ['holiday', 4], menorah: ['holiday', 3], xmas_pyramid: ['holiday', 4], ofrenda: ['holiday', 5], christmas_tree: ['holiday', 6], torii: ['pavil', 2], daruma: ['statue', 4], pagoda: ['pavil', 3], spirit_house: ['yard', 3], chedi: ['statue', 2] };
  for (const k in SLOTS) ok(OLD_ID[k], `${k} left the game and has no heir in OLD_ID`);
  for (const k in OLD_ID) { if (k.includes('.')) continue; const d = itemDef(OLD_ID[k]), q = SLOTS[k]; ok(d, `${k} leads to ${OLD_ID[k]}, which is no item`); ok(!itemDef(k), `${k} is an item and an old name`); if (d && q) ok(d.meta.cat === q[0] && d.meta.slots.length === q[1], `${OLD_ID[k]}: shelf ${d.meta.cat}, ${d.meta.slots.length} slots; ${k} had ${q}`); }
  const odds = read('src/game/33_odds.js'), venues = read('src/game/79_bldg.js');
  ok(odds.includes(`\n  ${OLD_ID['odd.torii'].slice(4)}: [`), 'the heir of the find odd.torii is no curiosity'); ok(venues.includes(`\n  ${OLD_ID['venue.chapel'].slice(6)}: {`), 'the heir of the find venue.chapel is no venue');
  ok(/OLD_ID\[r\.k\]/.test(read('src/game/79_finds.js')), 'the book of finds does not read old names'); ok(allDefs().length > 700, 'the catalog is not read');
}
console.log(bad ? `secular: ${bad} of ${n} checks failed` : `secular: ok, ${n} checks`); process.exit(bad ? 1 : 0);
