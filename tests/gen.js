// Проверка заданий: каждая тема, тысячи случайных заданий. Ответ пересчитывается независимо от генератора:
// запись условия (как её видит ученик: «3^(4) × 3^(5)», «(2x^(3))^(2)», «8^(2/3)», «√(64)», «(3 × 10^(4)) × (2 × 10^(3))»)
// разбирается заново своим разборщиком (скобки, степени, унарный минус, × и ÷, + и −, умножение без знака: 12x)
// и считается точно (BigInt, без плавающей запятой). Проверяется:
//   ровно один верный вариант, его значение равно пересчитанному и записано в нужном виде:
//   число — целое или несократимая дробь; «index form» — одна степень (основание из условия, показатель не 0 и не 1);
//   «Simplify» с буквами — одночлен (коэффициент, каждая буква один раз); стандартный вид — 1 ≤ a < 10;
//   «ordinary number» — обычная десятичная запись;
//   остальные варианты — другие значения (исключение — один «тот же ответ не в стандартном виде», 34 × 10³);
//   записи не повторяются; формулировки как на экзамене; числа в условии небольшие.
// Запуск: node tests/gen.js [число заданий на тему, по умолчанию 3000]   --show — показать примеры
const { load } = require('./load');
const G = load();
const N = +(process.argv.filter((a) => /^\d+$/.test(a))[0] || 3000);
let fails = 0, total = 0;
const bad = (msg) => { fails++; if (fails <= 40) console.log('  ✗ ' + msg); };

// ---------- своя точная арифметика: дроби на BigInt и одночлены ----------
const ab = (a) => (a < 0n ? -a : a);
const gcd = (a, b) => { a = ab(a); b = ab(b); while (b) { const t = a % b; a = b; b = t; } return a; };
const fr = (n, d) => { n = BigInt(n); d = BigInt(d === undefined ? 1 : d); if (d === 0n) throw new Error('деление на ноль'); if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d) || 1n; return [n / g, d / g]; };
const fmul = (a, b) => fr(a[0] * b[0], a[1] * b[1]);
const fdiv = (a, b) => fr(a[0] * b[1], a[1] * b[0]);
const fadd = (a, b) => fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const fpowInt = (a, k) => (k >= 0 ? fr(a[0] ** BigInt(k), a[1] ** BigInt(k)) : fr(a[1] ** BigInt(-k), a[0] ** BigInt(-k)));
// целый корень степени k из BigInt (или null)
function broot(x, k) {
  if (x < 0n) { if (k % 2 === 0) return null; const r = broot(-x, k); return r === null ? null : -r; }
  let lo = 0n, hi = 1n;
  while (hi ** BigInt(k) < x) hi *= 2n;
  while (lo < hi) { const mid = (lo + hi) / 2n; if (mid ** BigInt(k) < x) lo = mid + 1n; else hi = mid; }
  return lo ** BigInt(k) === x ? lo : null;
}
// одночлен: {c: дробь, e: {буква: показатель}}
const mono = (c, e) => { const o = {}; for (const k of Object.keys(e || {}).sort()) if (e[k]) o[k] = e[k]; return { c, e: o }; };
const key = (m) => m.c[0] + '/' + m.c[1] + '|' + Object.keys(m.e).map((k) => k + m.e[k]).join(',');
const isNumber = (m) => !Object.keys(m.e).length;
function mmul(a, b, sgn) { const e = Object.assign({}, a.e); for (const k in b.e) e[k] = (e[k] || 0) + sgn * b.e[k]; return mono(sgn > 0 ? fmul(a.c, b.c) : fdiv(a.c, b.c), e); }
function madd(a, b, sgn) {
  if (key(mono([1n, 1n], a.e)) !== key(mono([1n, 1n], b.e))) throw new Error('складываются разные одночлены');
  return mono(fadd(a.c, sgn > 0 ? b.c : [-b.c[0], b.c[1]]), a.e);
}
function mpow(a, p) { // p — число (дробь)
  if (!isNumber(p)) throw new Error('показатель с буквой');
  const [pn, pd] = p.c;
  if (pd === 1n) { const k = Number(pn); const e = {}; for (const x in a.e) e[x] = a.e[x] * k; if (k < 0 && a.c[0] === 0n) throw new Error('0 в отрицательной степени'); return mono(fpowInt(a.c, k), e); }
  if (!isNumber(a)) throw new Error('дробная степень буквы');
  const rn = broot(a.c[0], Number(pd)), rd = broot(a.c[1], Number(pd));
  if (rn === null || rd === null) throw new Error('корень не извлекается: ' + a.c.join('/') + '^(' + pn + '/' + pd + ')');
  return mono(fpowInt([rn, rd], Number(pn)), {});
}

// ---------- разбор записи ----------
// знаки: числа (34000, 3.4), дроби-числа 3/4, буквы, ^( … ), √( … ), ∛( … ), + − × ÷ / ( )
function tokens(text) {
  const re = /\s*(?:(\d+\.\d+|\d+)|([a-z])|(\^\()|([√∛])\(|([+−×÷/()]))/y;
  const out = [];
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < text.length) {
    const at = re.lastIndex;
    m = re.exec(text);
    if (!m) { if (/^\s*$/.test(text.slice(at))) break; throw new Error('непонятная запись «' + text + '» с ' + at); }
    if (m[1]) out.push({ num: m[1] });
    else if (m[2]) out.push({ v: m[2] });
    else if (m[3]) out.push({ op: '^(' });
    else if (m[4]) out.push({ op: m[4] });
    else out.push({ op: m[5] });
  }
  return out;
}
function numVal(s) { if (!s.includes('.')) return fr(BigInt(s)); const [a, b] = s.split('.'); return fr(BigInt(a + b), 10n ** BigInt(b.length)); }
function calc(text) {
  const ts = tokens(text);
  let i = 0;
  const err = (m) => { throw new Error(m + ' в «' + text + '»'); };
  const isOp = (t, o) => t && t.op === o;
  const startsAtom = (t) => t && (t.num || t.v || t.op === '(' || t.op === '√' || t.op === '∛');
  function expr() {
    let v = term();
    while (ts[i] && (ts[i].op === '+' || ts[i].op === '−')) { const o = ts[i++].op; v = madd(v, term(), o === '+' ? 1 : -1); }
    return v;
  }
  // ×, ÷ и черта дроби — слева направо; умножение без знака (12x, 3x^(2)y) связывает сильнее: 8x^(11) ÷ 4x = 8x¹¹ ÷ (4x)
  function term() {
    let v = group();
    while (ts[i] && (ts[i].op === '×' || ts[i].op === '÷' || ts[i].op === '/')) { const o = ts[i++].op; v = mmul(v, group(), o === '×' ? 1 : -1); }
    return v;
  }
  function group() {
    let v = unary();
    while (startsAtom(ts[i])) v = mmul(v, power(), 1);
    return v;
  }
  function unary() {
    if (isOp(ts[i], '−')) { i++; return mmul(mono([-1n, 1n], {}), unary(), 1); }
    return power();
  }
  function power() {
    let v = atom();
    while (isOp(ts[i], '^(')) { i++; const p = expr(); if (!isOp(ts[i++], ')')) err('нет «)» после степени'); v = mpow(v, p); }
    return v;
  }
  function atom() {
    const t = ts[i++];
    if (!t) err('оборвано');
    if (t.num) {
      // дробь-число «3/4» (знак / между двумя целыми, без скобок) — одно число
      if (isOp(ts[i], '/') && ts[i + 1] && ts[i + 1].num && !t.num.includes('.') && !isOp(ts[i + 2], '^(')) { i += 2; return mono(fr(BigInt(t.num), BigInt(ts[i - 1].num)), {}); }
      return mono(numVal(t.num), {});
    }
    if (t.v) return mono([1n, 1n], { [t.v]: 1 });
    if (t.op === '(') { const v = expr(); if (!isOp(ts[i++], ')')) err('нет «)»'); return v; }
    if (t.op === '√' || t.op === '∛') { const v = expr(); if (!isOp(ts[i++], ')')) err('нет «)» у корня'); return mpow(v, mono(fr(1n, t.op === '√' ? 2n : 3n), {})); }
    return err('непонятный знак');
  }
  const v = expr();
  if (i !== ts.length) err('лишнее');
  return v;
}

// ---------- вид ответа ----------
const RE_INT = /^−?\d+$/;
const RE_FRAC = /^−?\d+\/\d+$/;
const RE_POW = /^(\d+|[a-z])\^\((−?\d+)\)$/;
const RE_MONO = /^(−?\d*)((?:[a-z](?:\^\(−?\d+\))?)+)$/;
const RE_SF = /^(\d+(?:\.\d+)?) × 10\^\((−?\d+)\)$/;
const RE_DEC = /^\d+(?:\.\d+)?$/;
function formOk(t, kind, base) {
  switch (kind) {
    case 'val':
      if (RE_INT.test(t)) return t !== '−0';
      if (RE_FRAC.test(t)) { const [n, d] = t.replace('−', '').split('/').map(BigInt); return d > 1n && gcd(n, d) === 1n; }
      return false;
    case 'idx': { const m = t.match(RE_POW); return !!m && !['0', '1'].includes(m[2]) && m[1] !== '1' && (base === undefined || m[1] === String(base)); }
    case 'mono': {
      const m = t.match(RE_MONO);
      if (!m || m[1] === '1' || m[1] === '−1' || m[1] === '0') return false;
      const letters = m[2].match(/[a-z]/g);
      if (new Set(letters).size !== letters.length) return false;
      return !/\^\((?:0|1|−0)\)/.test(m[2]);
    }
    case 'sf': { const m = t.match(RE_SF); if (!m) return false; const a = parseFloat(m[1]); return a >= 1 && a < 10 && !/\.\d*0$/.test(m[1]) && m[2] !== '0'; }
    case 'ord': return RE_DEC.test(t) && !/\.\d*0$/.test(t) && !/^0\d/.test(t);
  }
  return false;
}

function checkText(t, where) {
  if (/undefined|NaN|null|object|Infinity/.test(t)) return where + ': мусор в записи «' + t + '»';
  if (/[+−×÷]\s*[+×÷]/.test(t)) return where + ': два знака подряд «' + t + '»';
  if (/-/.test(t)) return where + ': дефис вместо минуса «' + t + '»';
  if (/\(\s*\)/.test(t)) return where + ': пустые скобки';
  if (/\d,\d/.test(t)) return where + ': запятая в числе «' + t + '»';
  return null;
}
// формулировки по темам
const QTEXT = {
  1: ['Work out'], 2: ['Work out'], 3: ['Write in index form', /^Write as a power of (2|3|4|5|10)$/], 4: ['Work out'],
  5: ['Simplify'], 6: ['Simplify'], 7: ['Simplify'], 8: ['Simplify', 'Work out'], 9: ['Simplify'], 10: ['Simplify'],
  11: ['Work out'], 12: ['Work out'], 13: ['Simplify', 'Work out'], 14: ['Work out'],
  15: ['Write in standard form', 'Write as an ordinary number'], 16: ['Work out'],
};
const LETTER_TOPICS = [3, 9, 10, 13];
const NEG_OK = [11, 12, 13, 14, 15, 16]; // где в условии бывает минус в показателе или у основания

function verify(task, label, id) {
  const o = task.opts;
  if (!o || o.length !== 6) return bad(label + ': вариантов ' + (o && o.length));
  if (o.filter((x) => x.ok).length !== 1) return bad(label + ': верных вариантов ' + o.filter((x) => x.ok).length);
  const texts = o.map((x) => G.plain(x.h));
  if (new Set(texts).size !== 6) return bad(label + ': одинаковая запись вариантов');
  const xt = G.plain(task.x || '');
  const show = () => task.q + ' ' + xt + (task.x2 ? ' [' + task.x2 + ']' : '') + ' → ' + o.map((x, k) => (x.ok ? '[' : '') + texts[k] + (x.ok ? ']' : '')).join(' ; ');
  for (const h of [xt].concat(texts)) { const e = checkText(h, label); if (e) return bad(e + ' | ' + show()); }
  if (!QTEXT[id].some((q) => (q instanceof RegExp ? q.test(task.q) : q === task.q))) return bad(label + ': формулировка «' + task.q + '»');
  const kind = task.chk.t;
  // что спрошено — такой и вид ответа
  const want = task.q === 'Write in standard form' || task.x2 === 'Give your answer in standard form.' ? 'sf'
    : task.q === 'Write as an ordinary number' ? 'ord'
      : task.x2 === 'Give your answer in index form.' || /^Write (in index form|as a power of)/.test(task.q) ? 'idx'
        : task.q === 'Simplify' ? 'mono' : 'val';
  if (kind !== want) return bad(label + ': вид ответа ' + kind + ', а спрошено ' + want + ': ' + show());
  if (task.x2 && !['Give your answer in index form.', 'Give your answer in standard form.'].includes(task.x2)) return bad(label + ': строка под условием «' + task.x2 + '»');
  try {
    if (/[a-z]/.test(xt) && !LETTER_TOPICS.includes(id)) return bad(label + ': буква в условии: ' + show());
    if (/(^|\(|[+−×÷] )−/.test(xt) && !NEG_OK.includes(id)) return bad(label + ': отрицательное число в условии: ' + show());
    if (id <= 10 && /\^\(−/.test(xt)) return bad(label + ': отрицательный показатель раньше уровня 3: ' + show());
    if (id !== 14 && /\^\(−?\d+\/\d+\)/.test(xt)) return bad(label + ': дробный показатель не в своей теме: ' + show());
    // числа в условии небольшие
    for (const m of xt.matchAll(/\d+(?:\.\d+)?/g)) if (parseFloat(m[0]) > 1e9) return bad(label + ': большое число ' + m[0] + ': ' + show());
    for (const m of xt.matchAll(/\^\((−?\d+)\)/g)) if (Math.abs(+m[1]) > 25 && id !== 12) return bad(label + ': большой показатель ' + m[1] + ': ' + show());
    const right = calc(xt);
    const rk = key(right);
    const base = /^Write as a power of (\d+)$/.test(task.q) ? task.q.match(/(\d+)$/)[1] : undefined;
    const vals = texts.map((t) => key(calc(t)));
    let alts = 0;
    for (let k = 0; k < 6; k++) {
      const eq = vals[k] === rk;
      if (o[k].ok) {
        if (!eq) return bad(label + ': верный вариант не равен ответу (' + rk + '): ' + show());
        if (!formOk(texts[k], kind, base)) return bad(label + ': верный ответ записан не в нужном виде: ' + show());
      } else if (eq) {
        if (kind !== 'sf' || formOk(texts[k], 'sf')) return bad(label + ': верный ответ среди неверных: ' + show());
        alts++;
      }
    }
    if (alts > 1) return bad(label + ': «тот же ответ не в стандартном виде» — ' + alts + ' раза: ' + show());
    if (new Set(vals).size < 6 - alts) return bad(label + ': два неверных варианта равны: ' + show());
    // ответ не громоздкий
    if (isNumber(right)) {
      const [n, d] = right.c;
      if (kind === 'val' && (ab(n) > 1000000n || d > 1000n)) return bad(label + ': громоздкий ответ: ' + show());
    }
    for (const t of texts) if (/\^\((?:0|1)\)/.test(t) && !['val', 'sf', 'ord'].includes(kind)) return bad(label + ': показатель 0 или 1 в варианте: ' + show());
    for (const t of texts) if (/10\^\(0\)/.test(t)) return bad(label + ': 10⁰ в варианте: ' + show());
    if (id <= 10 && texts.some((t) => /\^\(−/.test(t))) return bad(label + ': отрицательный показатель в вариантах раньше темы 11: ' + show());
  } catch (e) { return bad(label + ': ' + e.message + ' | ' + show()); }
  total++;
}

let seed = 1;
const examples = [];
for (const t of G.TOPICS) {
  const n0 = total;
  for (let i = 0; i < N; i++) {
    G.seedRnd(seed++);
    let task;
    try { task = G.genTask(t.id, null); } catch (e) { bad(`тема ${t.id}: ${e.message}`); continue; }
    verify(task, `тема ${t.id}`, t.id);
    if (i < 5) examples.push(`${t.id}. ${task.q}: ${G.plain(task.x || '')}${task.x2 ? ' [' + task.x2 + ']' : ''} → ${task.opts.map((x) => (x.ok ? '[' : '') + G.plain(x.h) + (x.ok ? ']' : '')).join(' ; ')}`);
  }
  console.log(`  тема ${String(t.id).padStart(2)} ${G.L10N.dict.ru['t' + t.id]}: ${total - n0} заданий`);
}
// разнообразие: в каждой теме мало повторов
for (const t of G.TOPICS) {
  const keys = new Set();
  G.seedRnd(777 + t.id);
  for (let i = 0; i < 200; i++) keys.add(G.genTask(t.id, null).key);
  // в темах 1, 3, 11, 14 самих заданий немного (2⁵, 3⁴…, 8^(1/3)…) — там порог ниже; подряд они всё равно не повторяются (UI.recent)
  const need = { 1: 35, 3: 60, 11: 80, 14: 70 }[t.id] || 100;
  if (keys.size < need) bad(`тема ${t.id}: мало разных заданий (${keys.size} из 200, нужно ${need})`);
}
// сам разборщик
const selfTest = [
  ['2 + 3^(2) × 4', '38/1|'], ['(2 + 3)^(2)', '25/1|'], ['−3^(2)', '-9/1|'], ['(−3)^(2)', '9/1|'], ['2^(−3)', '1/8|'],
  ['8^(2/3)', '4/1|'], ['25^(−1/2)', '1/5|'], ['(4/9)^(1/2)', '2/3|'], ['(2/3)^(−2)', '9/4|'], ['√(64) + ∛(27)', '11/1|'],
  ['3x^(2) × 4x^(5)', '12/1|x7'], ['(12x^(8))/(4x^(2))', '3/1|x6'], ['(2x^(3)y)^(2)', '4/1|x6,y2'], ['x^(−2)', '1/1|x-2'],
  ['3.4 × 10^(4)', '34000/1|'], ['(3 × 10^(4)) × (2 × 10^(3))', '60000000/1|'], ['0.0052', '13/2500|'], ['5^(0)', '1/1|'],
  ['(5^(3) × 5^(4))/(5^(2))', '3125/1|'], ['8x^(11) ÷ 4x', '2/1|x10'], ['12 ÷ 4 × 3', '9/1|'], ['1/8', '1/8|'], ['−1/8', '-1/8|'],
];
for (const [e, v] of selfTest) { let k; try { k = key(calc(e)); } catch (err) { k = err.message; } if (k !== v) bad(`разборщик: ${e} = ${k}, а не ${v}`); }
// запись на экране: степень, дробь, корень, тысячи
if (G.plain(G.powH('3', -4)) !== '3^(−4)') bad('запись степени: ' + G.plain(G.powH('3', -4)));
if (G.plain(G.powH(G.intH(27), G.fexpH(2, 3, true))) !== '27^(−2/3)') bad('запись дробного показателя');
if (G.plain(G.intH(34000)) !== '34000' || G.intH(1234) !== '1234') bad('запись тысяч');
// темы: номера не повторяются, у каждой — уровень
const ids = G.TOPICS.map((t) => t.id);
if (new Set(ids).size !== ids.length) bad('номера тем повторяются');
for (const t of G.TOPICS) if (!G.LV_IDS.includes(t.lv)) bad(`тема ${t.id}: уровень`);
if (process.argv.includes('--show')) console.log(examples.join('\n'));
console.log(fails ? `\nНе прошло: ${fails} (проверено ${total})` : `\nВсё прошло: проверено ${total} заданий`);
process.exit(fails ? 1 : 0);
