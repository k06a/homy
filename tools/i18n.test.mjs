// Languages: node tools/i18n.test.mjs
// 1. every text of the game has a translation in all 27 languages (the same check the build runs);
// 2. the reader that finds tr('…', '…') calls tells code from strings, templates, comments and regular expressions;
// 3. marked strings (src/game/00_util.js) turn into text: arguments, nested messages, plural and gender forms, Russian surname endings.
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, report, scanTr, LANG_IDS } from '../build/lang.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

{ // 2
  const src = "const a = tr('раз', 'one'); // tr('нет', 'no')\n/* tr('x','y') */ const s = 'tr(\\'q\\', \\'w\\')', r = /tr\\('/.test(a), d = 4 / 2 / tr('два', \"two's\", n);\n" +
    "const t = `a ${tr('три', 'three', `${x}`)} b ${ { k: tr(`че\nтыре`, 'four') }.k } tr('пять','five')`; o.tr('six', 'six'); x = a ? tr('семь', 'seven {0}', b / c) : 0;";
  assert.deepEqual(scanTr(src).map(t => t.en), ['one', "two's", 'three', 'four', 'seven {0}']);
  assert.deepEqual(scanTr(src).map(t => t.line), [1, 2, 3, 3, 4]);
  assert.throws(() => scanTr('tr(a, b)'), /two plain string literals/);
  assert.throws(() => scanTr('tr(`a ${b}`, `c`)'), /must not hold/);
}

{ // 3
  const mem = {}, elem = () => ({ classList: { toggle() {} }, lang: '' });
  const env = {
    document: { documentElement: elem(), body: { nodeType: 1, attributes: [] }, createTreeWalker: () => ({ nextNode: () => null }), addEventListener() {} },
    localStorage: { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; } },
    navigator: { languages: ['tl-PH', 'en'] }, MutationObserver: class { observe() {} }, addEventListener() {}, performance, BUILD: { n: 1 }, fetch: () => Promise.reject(),
  };
  const src = fs.readFileSync(path.join(ROOT, 'src/game/00_util.js'), 'utf8');
  const { I18N, loc, tr, trI, sexed } = new Function(...Object.keys(env), src + '; return { I18N, loc, tr, trI, sexed };')(...Object.values(env));
  assert.equal(I18N.lang, 'fil');            // the browser language picks the default (tl → fil)
  const use = (l, pack) => { I18N.lang = l; I18N.pack = pack || null; I18N.pr = null; };
  const far = tr('{0} м от дома', '{0} m from home', 5), sur = tr('Ивановы', 'Smith'), nm = tr('Аня', 'Anna');
  const full = sex => sexed(sex, tr('{0} {1|-1|}{g:|а}', '{0} {1}', sex === 'f' ? nm : tr('Миша', 'Mike'), sur));
  const tea = '🫖 ' + tr('идёт на чай к {0}м', 'is off for tea at the {0}s’', sur), lot = tr('участок {0} сот.', 'lot {1} m²', '8.0', 799);
  use('en'); assert.equal(loc(far), '5 m from home'); assert.equal(loc(full('f')), 'Anna Smith'); assert.equal(loc(tea), '🫖 is off for tea at the Smiths’'); assert.equal(loc(lot), 'lot 799 m²');
  use('ru'); assert.equal(loc(far), '5 м от дома'); assert.equal(loc(full('f')), 'Аня Иванова'); assert.equal(loc(full('m')), 'Миша Иванов');
  assert.equal(loc(tea), '🫖 идёт на чай к Ивановым'); assert.equal(loc(tr('у {0}х', 'at the {0}s’', sur)), 'у Ивановых'); assert.equal(loc(lot), 'участок 8.0 сот.');
  // a pack: plural forms in the order of the language's own categories, gender forms, a missing key falls back to English
  use('uk', { '{0} m from home': '{0#метр|# метри|# метрів|# метра} від дому', 'Smith': 'Сміт', 'is asleep': '{g:заснув|заснула}', 'Anna': 'Анна' });
  assert.equal(loc(tr('{0} м от дома', '{0} m from home', 1)), 'метр від дому'); assert.equal(loc(far), '5 метрів від дому'); assert.equal(loc(tr('{0} м от дома', '{0} m from home', 3)), '3 метри від дому');
  const zz = tr('спит', 'is asleep'); assert.equal(loc(sexed('f', zz)), 'заснула'); assert.equal(loc(sexed('m', '😴 ' + zz)), '😴 заснув'); assert.equal(loc(zz), 'заснув');
  assert.equal(loc(full('f')), 'Анна Сміт'); assert.equal(loc(tr('Кот', 'Cat')), 'Cat');
  assert.equal(loc('plain'), 'plain'); assert.equal(loc(tr('a', 'b') + ' · ' + tr('c', 'd')), 'b · d');
  // the code never reads a text to know what a thing is, but where data names a part (the lamps of a vehicle are the slots called
  // 'Headlights') it asks for the English key of the mark: the same in every language and in both forms of a mark (the built
  // game carries a number in place of the two texts)
  for (const l of ['ru', 'en', 'uk']) { use(l); I18N._ln.k = ['Body', 'Headlights']; assert.equal(I18N.en(tr('Фары', 'Headlights')), 'Headlights'); assert.equal(I18N.en(trI(1)), 'Headlights'); assert.equal(I18N.en(trI(1)) === 'Headlights', true); assert.equal(I18N.en('plain'), 'plain'); }
  I18N._ln = {};
  assert.equal(new Set(LANG_IDS).size, 27);
}

{ // 1
  const r = await check(), lines = report(r);
  if (lines.length) { console.error(lines.join('\n')); process.exit(1); }
  console.log(`i18n ok: ${r.keys.size} texts × ${LANG_IDS.length} languages`);
  process.exit(0);   // the game code leaves timers running
}
