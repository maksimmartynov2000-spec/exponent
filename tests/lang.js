// Проверка языков без браузера: словари полны, чужих букв нет, общий файл ничего не знает про степени,
// все задания на каждом языке показаны верно (запись читается обратно в ту же самую). Запуск: node tests/lang.js
const fs = require('fs');
const path = require('path');
const { load } = require('./load');
const G = load(['taskQ', 'taskX', 'taskX2', 'topicName', 'topicSub', 'LANG', 'U', 'T', 'RU', 'IDX', 'SFX'], true);
const L = G.L10N, IDS = L.ids;
let fails = 0;
const ok = (cond, what) => { if (!cond) fails++; console.log((cond ? '  ✓ ' : '  ✗ ') + what); };
const list = (a) => (a.length ? ' — ' + a.slice(0, 8).join('; ') : '');
const SRC = path.join(__dirname, '..', 'src', 'js');
const read = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');
const forms = (v) => (typeof v === 'string' ? [v] : Object.values(v));
const holes = (v) => [...new Set(forms(v).join(' ').match(/\{\w+\}|\[(?:share|plus|dotsv?)\]/g) || [])].sort().join(' ');

// ---------- словари ----------
const ru = L.dict.ru, keys = Object.keys(ru), bad = { miss: [], holes: [], forms: [], alien: [], marks: [] };
for (const id of IDS) {
  const d = L.dict[id];
  for (const k of keys) {
    if (d[k] === undefined) { bad.miss.push(id + ' ' + k); continue; }
    if (holes(d[k]) !== holes(ru[k])) bad.holes.push(`${id} ${k}: ${holes(d[k])} вместо ${holes(ru[k])}`);
    if (typeof d[k] !== 'string') for (const n of [0, 1, 2, 5, 11, 21, 22, 100]) if (d[k][L.rules[id].plural(n)] === undefined) bad.forms.push(`${id} ${k} (${n})`);
    if (typeof d[k] !== typeof ru[k]) bad.forms.push(id + ' ' + k);
    const text = forms(d[k]).join(' ');
    if ((id !== 'ru' && /[а-яё]/i.test(text)) || (id !== 'zh' && /[\u3400-\u9fff]/.test(text)) || (id === 'zh' && !/[\u3400-\u9fff]/.test(text) && !/^[{}\w%/：\s]*$/.test(text))) bad.alien.push(id + ' ' + k);
    if (/'|"/.test(text.replace(/<[^>]*>/g, '')) || (id === 'fr' && / [:;?!»]/.test(text)) || /\s\s|^\s|\s$/.test(text)) bad.marks.push(id + ' ' + k);
  }
  for (const k of Object.keys(d)) if (ru[k] === undefined) bad.miss.push('ru ' + k);
}
ok(keys.length > 200 && !bad.miss.length, `все фразы (${keys.length}) есть на всех ${IDS.length} языках` + list(bad.miss));
ok(!bad.holes.length, 'подстановки и значки те же, что в русском' + list(bad.holes));
ok(!bad.forms.length, 'формы слова по числу есть для любого числа' + list(bad.forms));
ok(!bad.alien.length, 'кириллица только в русском, иероглифы только в китайском' + list(bad.alien));
ok(!bad.marks.length, 'кавычки и апострофы типографские, во французском пробелы перед знаками неразрывные' + list(bad.marks));

// среди вариантов бывает то же число не в стандартном виде (34 × 10³): условие обязано назвать стандартный вид — термином страны
const STD = { ru: /стандартном виде/, 'en-GB': /standard form/, 'en-US': /scientific notation/, de: /wissenschaftlicher Schreibweise/, fr: /notation scientifique/, es: /notación científica/, zh: /科学记数法/ };
const half = [];
for (const id of IDS) for (const k of ['qStandard', 'xStandard']) if (!STD[id].test(L.dict[id][k])) half.push(`${id} ${k}: ${L.dict[id][k]}`);
ok(!half.length, 'в условии назван стандартный вид — термином страны' + list(half));

// каждый ключ из кода есть в словаре, каждая фраза где-то нужна
const code = fs.readdirSync(SRC).filter((f) => !/^0[2-5]/.test(f)).map(read).join('\n');
const used = [...code.matchAll(/\b(?:U|T|RU|accSay)\('(\w+)'/g)].map((m) => m[1]).filter((k) => !/^(ls|lv|t|d|acc)$/.test(k));
ok(!used.filter((k) => ru[k] === undefined).length, 'все ключи из кода есть в словаре' + list(used.filter((k) => ru[k] === undefined)));
// общий файл 04-words-shared.js не меняем: его фразы нужны и тренажёрам, где окна ещё прежние
const keysOf = (f) => { const x = { ids: IDS, dict: {}, add: (id, d) => { x.dict[id] = Object.assign(x.dict[id] || {}, d); } }; new Function('window', read(f))({ L10N: x }); return Object.keys(x.dict.ru); };
const K = { shared: keysOf('04-words-shared.js'), acc: keysOf('04-words-accounts.js'), own: keysOf('05-words.js') };
const dead = K.acc.concat(K.own).filter((k) => !/^(ls|lv|t|d|acc)\d+w?$/.test(k) && !code.includes("'" + k + "'"));
ok(!dead.length, 'лишних фраз в словаре нет' + list(dead));
const twice = K.acc.filter((k) => K.shared.includes(k) || K.own.includes(k)).concat(K.own.filter((k) => K.shared.includes(k)));
ok(!twice.length && K.acc.every((k) => /^(acc|en|me|set|whyMove)/.test(k)), 'ни один ключ не записан в двух файлах, у фраз аккаунтов и окон свои приставки' + list(twice));

// общие файлы тренажёров
const shared = read('04-words-accounts.js').split('(function (L) {')[1] + read('04-words-shared.js').split('(function (L) {')[1] + read('02-l10n.js').split('window.L10N =')[1];
ok(!/exponent|fraction|decimal|степен|дроб|potenz|puissance|potencia|指数|分数|EXP1|FRC1|averages/i.test(shared), 'в общих файлах нет ни слова про степени и нет названия приложения');

// ---------- язык устройства ----------
const det = [[['ru-RU'], 'ru'], [['en-AU'], 'en-GB'], [['en-US'], 'en-US'], [['de-CH'], 'de'], [['fr-CA'], 'fr'], [['es-419'], 'es'], [['zh-TW'], 'zh'], [['id-ID', 'en-US'], 'en-US'], [['id-ID'], 'en-GB'], [[], 'en-GB']];
ok(det.every(([a, b]) => L.detect(a) === b), 'язык устройства определяется, незнакомый — English (UK)');

// ---------- задания: запись на языке заданий читается обратно в ту же самую ----------
// показанную запись — обратно: знаки, разряды и десятичный знак страны → «×», «÷», «34000», «3.4»
const back = (id, s) => {
  const r = L.rules[id], esc = (c) => c.replace(/[.\u00a0\u202f]/g, '\\$&'), gr = id === 'en-GB' || id === 'zh' ? '\u202f' : r.group;
  return s.replace(new RegExp('(\\d)' + esc(gr) + '(?=\\d{3}(?!\\d))', 'g'), '$1').replace(new RegExp('(\\d)' + esc(r.dec) + '(?=\\d)', 'g'), '$1.').split(' ').map((x) => (x === r.mul ? '×' : x === r.div ? '÷' : x)).join(' ');
};
const text = (h) => String(h).replace(/<sup>/g, '^(').replace(/<\/sup>/g, ')').replace(/<span class="de">/g, '/').replace(/<[^>]*>/g, ''); // видимый текст с разрядами
const wrong = [], N = +(process.argv[2] || 200), seen = {};
let n = 0;
for (const id of IDS) {
  G.LANG.task = id;
  const r = L.rules[id], enSet = new Set(IDS.filter((x) => /^en/.test(x)));
  for (const t of G.TOPICS) {
    for (let i = 0; i < N; i++) {
      G.seedRnd(1000 * t.id + i);
      const task = G.genTask(t.id, null), show = text(G.taskX(task.x));
      const shown = task.opts.map((o) => G.taskX(o.h));
      if (new Set(shown).size !== 6) wrong.push(`${id} тема ${t.id}: одинаковые варианты ${shown.map(text)}`);
      for (const h of [task.x, ...task.opts.map((o) => o.h)]) {
        const x = text(G.taskX(h));
        if (back(id, x) !== text(h).replace(/\u202f/g, '')) wrong.push(`${id} тема ${t.id}: ${x} ← ${text(h)}`);
        if (G.taskX(h).replace(/[^<>]*(<[^>]*>)?/g, '$1') !== h.replace(/[^<>]*(<[^>]*>)?/g, '$1')) wrong.push(`${id} тема ${t.id}: разметка ${x}`);
        if ((r.mul !== '×' && /[×÷]/.test(x)) || (r.dec === ',' && /\d\.(?!\d{3})/.test(x))) wrong.push(`${id}: чужая запись ${x}`);
        n++;
      }
      const q = G.taskQ(task.q, task.x), q2 = task.x2 ? G.taskX2(task.x2) : '';
      (seen[id] = seen[id] || new Set()).add(q);
      if (!enSet.has(id) && (q === task.q || (q2 && q2 === task.x2))) wrong.push(`${id}: не переведено «${q}»`);
      if (id === 'en-GB' && (q !== task.q || q2 !== (task.x2 || '') || G.taskX(task.x) !== task.x || task.opts.some((o) => G.taskX(o.h) !== o.h))) wrong.push(`en-GB: ${q} ${show} — не как в версии 3`);
      if (/\[/.test(q + q2 + show)) wrong.push(`${id}: ${q} ${q2} ${show}`);
    }
  }
}
ok(!wrong.length, `задания на всех языках: ${n} записей читаются обратно в ту же самую` + list(wrong));
// примеры записи по странам — глазами, а не обратным разбором
const see = (id, h) => { G.LANG.task = id; return text(G.taskX(h)); }, sf = '3.4 × 10<sup>−5</sup>', big = '34\u202f000 ÷ 1000';
const WANT = { ru: ['3,4 · 10^(−5)', '34\u00a0000 : 1\u00a0000'], 'en-GB': ['3.4 × 10^(−5)', '34\u202f000 ÷ 1000'], 'en-US': ['3.4 × 10^(−5)', '34,000 ÷ 1,000'], de: ['3,4 · 10^(−5)', '34.000 : 1.000'], fr: ['3,4 × 10^(−5)', '34\u202f000 ÷ 1\u202f000'], es: ['3,4 · 10^(−5)', '34\u00a0000 : 1000'], zh: ['3.4 × 10^(−5)', '34\u202f000 ÷ 1000'] };
const odd = IDS.filter((id) => see(id, sf) !== WANT[id][0] || see(id, big) !== WANT[id][1]).map((id) => id + ': ' + see(id, sf) + ' ' + see(id, big));
ok(!odd.length, 'запись чисел и знаков — как в стране' + list(odd));
ok(IDS.every((id) => seen[id].size >= 5), 'формулировок на каждом языке не меньше пяти');

// ---------- темы: 49 пар ----------
const tb = [];
for (const ui of IDS) for (const task of IDS) {
  G.LANG.ui = ui; G.LANG.task = task;
  const dot = L.rules[task].mul !== '×';
  for (const t of G.TOPICS) for (const s of [G.topicName(t.id), G.topicSub(t.id)]) if (!s || /[[\]{}]/.test(s) || (dot && /[×÷]/.test(s))) tb.push(`${ui}/${task} ${t.id}: ${s}`);
}
ok(!tb.length, 'названия тем во всех 49 парах: без дыр, знаки — как в заданиях' + list(tb));
ok(!L.missing.length, 'ни одна фраза не потерялась' + list([...L.missing]));

// ---------- таблица фраз ----------
const P = require('../tools/phrases');
ok(fs.existsSync(P.FILE) && fs.readFileSync(P.FILE, 'utf8') === P.table(), 'docs/phrases.md свежая (обновить: node tools/phrases.js)');

console.log(fails ? `\nНе прошло: ${fails}` : '\nВсё прошло');
process.exit(fails ? 1 : 0);
