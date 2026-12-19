// ===================== Генераторы заданий =====================
// Тема — тип задания одного уровня. Генератор возвращает задание:
//   { q: формулировка (по-английски), x: выражение (html), x2: строка под выражением,
//     opts: [6 вариантов {h, ok}], chk: { t: вид ответа } — для независимой проверки в tests/gen.js }
// Вид ответа: 'val' — число (целое или несократимая дробь), 'idx' — одна степень (3⁹, 7⁻⁴),
// 'mono' — одночлен (12x⁷), 'sf' — стандартный вид (3.4 × 10⁴), 'ord' — обычное число (0.0052).
// Решения владельца (19.12.2026): 6–9 класс, Cambridge Lower Secondary / IGCSE, отстающие; степени чисел, свойства,
// нулевая и отрицательная, дробные показатели, стандартный вид; свойства — и на числах, и на буквах;
// отрицательные основания — только на старших уровнях; в свойствах ответ — степенью («Give your answer in index form»),
// где число небольшое — просим посчитать. Неверные варианты — типичные ошибки, потом правдоподобные соседние.

// ---------- случайные числа ----------
let RND = Math.random;
function seedRnd(seed) { // mulberry32 — для тестов и для примеров в списке тем
  let a = seed >>> 0;
  RND = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ri = (a, b) => a + Math.floor(RND() * (b - a + 1));
const pick = (arr) => arr[Math.floor(RND() * arr.length)];
const chance = (p) => RND() < p;
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(RND() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const fail = (why) => { throw new Error(why); };
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
// целый корень степени k или null
function iroot(v, k) {
  if (v < 0) return k % 2 ? (iroot(-v, k) === null ? null : -iroot(-v, k)) : null;
  const r = Math.round(v ** (1 / k));
  for (const c of [r - 1, r, r + 1]) if (c >= 0 && c ** k === v) return c;
  return null;
}

const IDX = 'Give your answer in index form.';
const SFX = 'Give your answer in standard form.';
const LETTERS = ['x', 'x', 'x', 'y', 'a', 'n'];

// ---------- варианты ответа ----------
// Вариант — {h: запись, v: значение}; alt — то же значение, но не в нужном виде (34 × 10³ вместо 3.4 × 10⁴; не больше одного).
const opt = (h, v, alt) => (h && v ? { h, v, alt: !!alt } : null);
const oQ = (r) => (r ? opt(ratH(r), M(r)) : null);
const oI = (n) => (Number.isFinite(n) && Number.isInteger(n) && Math.abs(n) <= 1e7 ? oQ(R(n)) : null);
// одна степень: b — целое от 2 (или 1 — как ошибка «1⁵») или буква; показатель — целый, не 0 и не 1
function oP(b, e) {
  if (!Number.isInteger(e) || e === 0 || e === 1 || Math.abs(e) > 99) return null;
  if (typeof b === 'number') { if (!Number.isInteger(b) || b < 1 || b > 99) return null; return opt(powH(String(b), e), M(rPow(R(b), e))); }
  return opt(powH(letH(b), e), M(1, { [b]: e }));
}
// одночлен с буквами: целый коэффициент (не 0), показатели — целые, не больше 60 по модулю
function oM(m) {
  if (!m || !rInt(m.c) || m.c.n === 0n || bAbs(m.c.n) > 10000n || isNum(m)) return null;
  if (Object.values(m.e).some((e) => Math.abs(e) > 60)) return null;
  return opt(monoH(m), m);
}
// стандартный вид; без alt — только 1 ≤ мантисса < 10
function oSF(mant, n, alt) {
  if (!mant || mant.n <= 0n || !rDecimal(mant) || !Number.isInteger(n) || n === 0 || Math.abs(n) > 30) return null;
  if (!alt && (rNum(mant) < 1 || rNum(mant) >= 10)) return null;
  if (decH(mant).replace(/\D/g, '').replace(/^0+/, '').length > 4) return null;
  return opt(sfH(mant, n), M(rMul(mant, rPow(R(10), n))), alt);
}
// обычное число (десятичная запись)
function oD(r) {
  if (!r || r.n <= 0n || !rDecimal(r)) return null;
  const h = decH(r);
  if (h.replace(/\D/g, '').length > 12) return null;
  return opt(h, M(r));
}

function six(right, cands, fill) {
  if (!right) fail('нет верного ответа');
  const rk = mKey(right.v);
  const opts = [right], keys = new Set([plain(right.h)]), vals = new Set([rk]);
  let alts = 0;
  const add = (c) => {
    if (opts.length >= 6 || !c) return;
    const k = plain(c.h);
    if (keys.has(k) || /NaN|undefined|Infinity|null/.test(k)) return;
    const vk = mKey(c.v);
    if (vk === rk) { if (!c.alt || alts) return; alts++; } else if (vals.has(vk)) return; else vals.add(vk);
    keys.add(k); opts.push(c);
  };
  shuffle(cands).forEach(add);
  for (let i = 0; opts.length < 6 && i < 600; i++) add(fill());
  if (opts.length < 6) fail('не набралось шести вариантов');
  return shuffle(opts).map((x) => ({ h: x.h, ok: x === right }));
}

// ---------- правдоподобные соседи ----------
function fillInt(v, pos) {
  const a = Math.abs(v);
  const step = a >= 1000 ? 10 ** (String(a).length - 2) : a >= 100 ? 10 : a > 30 ? 5 : 1;
  return () => { const w = v + pick([-1, 1]) * ri(1, 4) * step; return pos && w <= 0 ? null : oI(w); };
}
function fillQ(r) {
  if (rInt(r)) return fillInt(Number(r.n), r.n > 0n);
  const n = Number(r.n), d = Number(r.d);
  return () => {
    const k = pick([-2, -1, 1, 2]);
    const f = pick([0, 0, 1, 2]);
    if (f === 0) return d + k >= 2 ? oQ(R(n, d + k)) : null;
    if (f === 1) return n + k !== 0 && Math.sign(n + k) === Math.sign(n) ? oQ(R(n + k, d)) : null;
    return oQ(R(-n, d));
  };
}
function fillP(b, e, minE) { // minE — наименьший показатель (на уровнях 1–2 без отрицательных)
  return () => {
    const nb = typeof b === 'number' && chance(0.15) ? pick([b + 1, b - 1, b * 2]) : b;
    const ne = e + pick([-3, -2, -1, 1, 2, 3]);
    return minE !== undefined && ne < minE ? null : oP(nb, ne);
  };
}
function fillM(m, minE) {
  return () => {
    const e = Object.assign({}, m.e);
    const k = pick(Object.keys(e));
    let c = Number(m.c.n);
    if (chance(0.6)) e[k] += pick([-2, -1, 1, 2]);
    else c += pick([-2, -1, 1, 2]) * (Math.abs(c) > 20 ? 5 : 1);
    if (chance(0.3)) e[k] += pick([-1, 1]);
    if (c < 1 || (minE !== undefined && Object.values(e).some((x) => x && x < minE))) return null;
    return oM(M(c, e));
  };
}
function fillSF(mant, n) {
  return () => {
    if (chance(0.6)) return oSF(mant, n + pick([-2, -1, 1, 2]));
    const D = Number(mant.n), d = Number(mant.d);
    return oSF(R(D + pick([-1, 1]) * ri(1, 3), d), n + pick([0, 0, -1, 1]));
  };
}

// ---------- выражения с числами (порядок действий, корни, отрицательные основания) ----------
const Nn = (v) => ({ k: 'n', v });
const Pw = (a, e) => ({ k: 'p', a, e });
const Rt = (i, v) => ({ k: 'r', i, v });
const Bn = (op, a, b) => ({ k: 'b', op, a, b });
const Pa = (a) => ({ k: 'par', a });
const Ng = (a) => ({ k: 'neg', a }); // унарный минус: −3²
const OPH = { '+': '+', '-': MINUS, '*': '×', '/': '÷' };
function tH(n) {
  switch (n.k) {
    case 'n': return intH(n.v);
    case 'p': return powH(tH(n.a), n.e);
    case 'r': return rtH(n.i, intH(n.v));
    case 'b': return tH(n.a) + ' ' + OPH[n.op] + ' ' + tH(n.b);
    case 'par': return '(' + tH(n.a) + ')';
    case 'neg': return MINUS + tH(n.a);
  }
  throw new Error('неизвестный узел');
}
function op2(op, a, b) {
  if (op === '+') return rAdd(a, b);
  if (op === '-') return rSub(a, b);
  if (op === '*') return rMul(a, b);
  return rDiv(a, b);
}
// значение; mode — ошибка ученика:
//   'lr' — слева направо, степень относится ко всему, что слева (2 + 3² → 5²); 'mul' — степень как умножение (3² → 6);
//   'dist' — (a + b)² → a² + b²; 'half' — √64 → 32, ∛27 → 9; 'sq' — −3² → (−3)²; 'sign' — (−2)³ → 8; 'neg1' — (−2)² → −4
function tv(n, mode) {
  switch (n.k) {
    case 'n': return R(n.v);
    case 'r': {
      if (mode === 'half') return R(n.v, n.i);
      const r = iroot(n.v, n.i);
      if (r === null) fail('корень не извлекается');
      return R(r);
    }
    case 'par': return tv(n.a, mode);
    case 'neg':
      if (mode === 'sq' && n.a.k === 'p') return rPow(rMul(R(-1), tv(n.a.a, mode)), n.a.e);
      return rMul(R(-1), tv(n.a, mode));
    case 'p': {
      if (mode === 'mul') return rMul(tv(n.a, mode), R(n.e));
      if (mode === 'dist' && n.a.k === 'par' && n.a.a.k === 'b' && '+-'.includes(n.a.a.op)) return op2(n.a.a.op, rPow(tv(n.a.a.a, mode), n.e), rPow(tv(n.a.a.b, mode), n.e));
      const b = tv(n.a, mode);
      if (mode === 'sign' && b.n < 0n) return rPow(R(-b.n, b.d), n.e);
      if (mode === 'neg1' && b.n < 0n) return rMul(R(-1), rPow(R(-b.n, b.d), n.e));
      return rPow(b, n.e);
    }
    case 'b': {
      if (mode === 'lr') {
        const flat = [];
        const walk = (x) => {
          if (x.k === 'b') { walk(x.a); flat.push(x.op); walk(x.b); } else if (x.k === 'p' && x.a.k === 'n') { flat.push(x.a); flat.push('^'); flat.push(Nn(x.e)); } else flat.push(x);
        };
        walk(n);
        let acc = tv(flat[0], '');
        for (let i = 1; i < flat.length; i += 2) acc = flat[i] === '^' ? rPow(acc, flat[i + 1].v) : op2(flat[i], acc, tv(flat[i + 1], ''));
        return acc;
      }
      return op2(n.op, tv(n.a, mode), tv(n.b, mode));
    }
  }
  throw new Error('неизвестный узел');
}
// значения с типичными ошибками: только целые, не равные верному
function wrongsOf(node, modes, v, pos) {
  const out = [];
  for (const m of modes) {
    let w = null;
    try { w = tv(node, m); } catch (e) { w = null; }
    if (w && rInt(w) && !rEq(w, v) && (!pos || w.n > 0n) && bAbs(w.n) <= 1000000n) out.push(w);
  }
  return out;
}

// =============== Уровень 1 · Степени чисел ===============

// ---------- 1. Значение степени: 2⁵, 3⁴, 10³ ----------
const T1_MAX = { 2: 10, 3: 6, 4: 5, 5: 4, 6: 3, 7: 3, 8: 3, 9: 3, 10: 6, 11: 2, 12: 2 };
function genValue() {
  let b, e;
  const r = RND();
  if (r < 0.05) { b = 1; e = ri(3, 9); } else if (r < 0.1) { b = ri(2, 12); e = 1; } else { b = pick([2, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 12]); e = ri(2, T1_MAX[b]); }
  const v = b ** e;
  const cands = [b * e, b + e, e > 1 && e ** b <= 10000 ? e ** b : 0, b ** (e - 1), b ** (e + 1), b === 10 ? 10 * e : 0, b === 1 ? e : 0, b === 1 ? 0 : b * (e + 1)];
  return { q: 'Work out', x: powH(String(b), e), opts: six(oI(v), cands.filter((c) => c > 0).map(oI), fillInt(v, true)), chk: { t: 'val' } };
}

// ---------- 2. Корни: √64, ∛27, √49 + ∛8 ----------
function genRoot() {
  for (let t = 0; t < 300; t++) {
    const sq = (mx) => Rt(2, ri(2, mx || 12) ** 2), cb = (mx) => Rt(3, ri(2, mx || 6) ** 3);
    const rt = (mx) => (chance(0.7) ? sq(mx) : cb(mx));
    const form = pick(['1', '1', '1', 'r+r', 'r-r', 'r*r', 'r+p', 'p-r', 'k*r']);
    let node;
    switch (form) {
      case '1': node = chance(0.65) ? sq(15) : cb(10); break;
      case 'r+r': node = Bn('+', rt(), rt()); break;
      case 'r-r': node = Bn('-', rt(), rt()); break;
      case 'r*r': node = Bn('*', rt(6), rt(6)); break;
      case 'r+p': node = Bn('+', rt(), Pw(Nn(ri(2, 5)), pick([2, 3]))); break;
      case 'p-r': node = Bn('-', Pw(Nn(ri(2, 6)), pick([2, 3])), rt()); break;
      default: node = Bn('*', Nn(ri(2, 5)), rt());
    }
    const v = tv(node);
    if (!rInt(v) || v.n <= 0n || v.n > 1000n) continue;
    const cands = wrongsOf(node, ['half', 'mul'], v, true).map(oQ);
    if (node.k === 'r') {
      const k = Number(v.n), n = node.v;
      cands.push(oI(k * k), oI(2 * k), oI(3 * k), oI(k + 1), oI(k - 1));
      if (node.i === 3) { cands.push(oI(iroot(n, 2)), oI(n / 2)); }
    }
    return { q: 'Work out', x: tH(node), opts: six(oQ(v), cands, fillInt(Number(v.n), true)), chk: { t: 'val' } };
  }
  fail('не подобралось');
}

// ---------- 3. Запись степенью: 5 × 5 × 5 × 5 = 5⁴; 32 = 2⁵ ----------
const POWER_OF = { 2: [3, 10], 3: [2, 6], 4: [2, 5], 5: [2, 4], 10: [2, 6] };
function genIndexForm() {
  if (chance(0.55)) { // произведение одинаковых множителей
    const letter = chance(0.3);
    const b = letter ? pick(['x', 'y', 'a', 'm', 'n']) : pick([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const n = ri(3, 6);
    const x = Array(n).fill(letter ? letH(b) : String(b)).join(' × ');
    const cands = letter
      ? [oM(M(n, { [b]: 1 })), oP(b, n - 1), oP(b, n + 1), oM(M(n, { [b]: n })), oP(b, 2 * n)]
      : [oP(n, b), oP(b, n - 1), oP(b, n + 1), oI(b * n), oP(b * n, n), oP(b, 2 * n)];
    const right = oP(b, n);
    return { q: 'Write in index form', x, opts: six(right, cands, fillP(b, n, 2)), chk: { t: 'idx' } };
  }
  const N = pick([2, 2, 3, 3, 4, 5, 10]);
  const e = ri(POWER_OF[N][0], POWER_OF[N][1]), v = N ** e;
  const cands = [oP(N, e + 1), oP(N, e - 1), v / N <= 20 ? oP(N, v / N) : null, oP(e, N), oP(N, e * 2), N === 10 ? oP(N, String(v).length) : null];
  return { q: 'Write as a power of ' + N, x: intH(v), opts: six(oP(N, e), cands, fillP(N, e, 2)), chk: { t: 'idx', base: N } };
}

// ---------- 4. Порядок действий: 2 + 3² × 4, (2 + 3)², 5 × 2³ − 10 ----------
function genOrder() {
  for (let t = 0; t < 400; t++) {
    const b = () => ri(2, 5), e = () => pick([2, 2, 3]), k = () => ri(2, 9), s = () => ri(1, 20);
    const P = (x, y) => Pw(Nn(x), y);
    let node;
    switch (pick(['a+b^e', 'k*b^e', 'k*b^e', '(a+b)^2', '(a-b)^e', 'a^2+b^2', 'a^2-b^2', 'k*b^e-s', 'a+k*b^2', 'b^e/k', 'a^2+b*c', 'a^3-b^2', 's-b^2'])) {
      case 'a+b^e': node = Bn('+', Nn(s()), P(b(), e())); break;
      case 'k*b^e': node = Bn('*', Nn(k()), P(b(), e())); break;
      case '(a+b)^2': node = Pw(Pa(Bn('+', Nn(ri(1, 6)), Nn(ri(1, 6)))), 2); break;
      case '(a-b)^e': { const x = ri(4, 12), y = ri(1, x - 2); node = Pw(Pa(Bn('-', Nn(x), Nn(y))), e()); break; }
      case 'a^2+b^2': node = Bn('+', P(ri(2, 9), 2), P(ri(2, 9), 2)); break;
      case 'a^2-b^2': { const x = ri(4, 12), y = ri(2, x - 1); node = Bn('-', P(x, 2), P(y, 2)); break; }
      case 'k*b^e-s': node = Bn('-', Bn('*', Nn(k()), P(b(), e())), Nn(s())); break;
      case 'a+k*b^2': node = Bn('+', Nn(s()), Bn('*', Nn(k()), P(b(), 2))); break;
      case 'b^e/k': node = Bn('/', P(b(), e()), Nn(pick([2, 4, 8, 3, 9]))); break;
      case 'a^2+b*c': node = Bn('+', P(ri(2, 9), 2), Bn('*', Nn(k()), Nn(k()))); break;
      case 'a^3-b^2': node = Bn('-', P(ri(2, 5), 3), P(ri(2, 9), 2)); break;
      default: node = Bn('-', Nn(ri(30, 99)), P(ri(2, 9), 2));
    }
    const v = tv(node);
    if (!rInt(v) || v.n <= 0n || v.n > 2000n) continue;
    const wr = wrongsOf(node, ['lr', 'mul', 'dist'], v, true).filter((w) => w.n <= 2000n);
    if (!wr.length) continue;
    return { q: 'Work out', x: tH(node), opts: six(oQ(v), wr.map(oQ), fillInt(Number(v.n), true)), chk: { t: 'val' } };
  }
  fail('не подобралось');
}

// =============== Уровень 2 · Свойства степеней ===============
const BASES = [2, 2, 3, 3, 4, 5, 5, 6, 7, 8, 9, 10, 11, 12];
const pw = (a, e) => (e === 1 ? String(a) : powH(String(a), e)); // степень числа в условии; a¹ пишется как a

// ---------- 5. Умножение: 3⁴ × 3⁵ = 3⁹ ----------
function genMulLaw() {
  for (let t = 0; t < 300; t++) {
    const a = pick(BASES);
    const form = pick(['2', '2', '2', '3', 'one']);
    let es = form === '2' ? [ri(2, 9), ri(2, 9)] : form === '3' ? [ri(2, 6), ri(2, 6), ri(2, 6)] : shuffle([1, ri(2, 9)]);
    const s = es.reduce((x, y) => x + y, 0), prod = es.reduce((x, y) => x * y, 1);
    if (s > 30) continue;
    const x = es.map((e) => pw(a, e)).join(' × ');
    const cands = [oP(a, prod), oP(a ** es.length, s), oP(a * es.length, s), oP(a ** es.length, prod), form === 'one' ? oP(a, s - 1) : null, oP(a, s + 1)];
    return { q: 'Simplify', x, x2: IDX, opts: six(oP(a, s), cands, fillP(a, s, 2)), chk: { t: 'idx' } };
  }
  fail('не подобралось');
}

// ---------- 6. Деление: 7⁸ ÷ 7³ = 7⁵ ----------
function genDivLaw() {
  for (let t = 0; t < 300; t++) {
    const a = pick(BASES), m = ri(3, 15), n = chance(0.15) ? 1 : ri(2, m - 2);
    const e = m - n;
    if (e < 2) continue;
    const x = chance(0.35) ? frH(pw(a, m), pw(a, n)) : pw(a, m) + ' ÷ ' + pw(a, n);
    const cands = [oP(a, m + n), m % n === 0 ? oP(a, m / n) : null, chance(0.5) ? opt(powH('1', e), num(1)) : null, oP(a, e - 1), oP(a, e + 1), n === 1 ? oP(a, m) : null, oP(a, m * n)];
    return { q: 'Simplify', x, x2: IDX, opts: six(oP(a, e), cands, fillP(a, e, 2)), chk: { t: 'idx' } };
  }
  fail('не подобралось');
}

// ---------- 7. Степень степени: (2³)⁴ = 2¹² ----------
function genPowLaw() {
  for (let t = 0; t < 300; t++) {
    const a = pick(BASES), m = ri(2, 7), n = ri(2, 5);
    if (m * n > 30) continue;
    const x = '(' + powH(String(a), m) + ')' + supH(String(n));
    const cands = [oP(a, m + n), m ** n <= 99 ? oP(a, m ** n) : null, oP(a * n, m), oP(a * n, m * n), oP(a, m * n + 1), oP(a, m * n - 1)];
    return { q: 'Simplify', x, x2: IDX, opts: six(oP(a, m * n), cands, fillP(a, m * n, 2)), chk: { t: 'idx' } };
  }
  fail('не подобралось');
}

// ---------- 8. Свойства вместе: 2⁵ × 2³ ÷ 2⁶, (3²)⁴ ÷ 3⁵ ----------
function genLawsMix() {
  for (let t = 0; t < 400; t++) {
    const a = pick([2, 2, 3, 3, 4, 5, 6, 7, 10]);
    const m = ri(2, 8), n = ri(2, 6), p = ri(2, 12);
    const form = pick(['m*n/p', 'm*n/p', '(m)^n/p', 'frac', '(m)^n*p']);
    let x, e, wr;
    switch (form) {
      case 'm*n/p': x = pw(a, m) + ' × ' + pw(a, n) + ' ÷ ' + pw(a, p); e = m + n - p; wr = [m * n - p, m + n + p, p - m - n, m * n / p]; break;
      case 'frac': x = frH(pw(a, m) + ' × ' + pw(a, n), pw(a, p)); e = m + n - p; wr = [m * n - p, m + n + p, (m + n) / p, m * n / p]; break;
      case '(m)^n/p': x = '(' + powH(String(a), m) + ')' + supH(String(n)) + ' ÷ ' + pw(a, p); e = m * n - p; wr = [m + n - p, m * n + p, m ** n - p, m * n / p]; break;
      default: x = '(' + powH(String(a), m) + ')' + supH(String(n)) + ' × ' + pw(a, p); e = m * n + p; wr = [m + n + p, m * n * p, m ** n + p];
    }
    if (e < 0 || e > 30) continue;
    wr = wr.filter((w) => Number.isInteger(w) && w !== e && w >= 0);
    const val = a ** e;
    if (e <= 1 || (val <= 200 && chance(0.6))) { // число небольшое — посчитать
      const cands = wr.filter((w) => a ** w <= 10000).map((w) => oI(a ** w)).concat([oI(a * e), e === 0 ? oI(0) : null, e === 0 ? oI(a) : null]);
      return { q: 'Work out', x, opts: six(oI(val), cands, fillInt(val, true)), chk: { t: 'val' } };
    }
    return { q: 'Simplify', x, x2: IDX, opts: six(oP(a, e), wr.map((w) => oP(a, w)), fillP(a, e, 2)), chk: { t: 'idx' } };
  }
  fail('не подобралось');
}

// =============== Уровень 3 · Буквы, ноль и минус ===============

// ---------- 9. Буквы: умножение и деление: 3x² × 4x⁵ = 12x⁷, 12x⁸ ÷ 4x² = 3x⁶ ----------
function genAlgMulDiv() {
  for (let t = 0; t < 400; t++) {
    const v = pick(LETTERS), w = v === 'y' ? 'x' : 'y';
    const form = pick(['xx', 'cxx', 'cxx', 'x/x', 'cx/x', 'cx/x', 'xy']);
    let A, Bm, op = '*';
    if (form === 'xx') { A = M(1, { [v]: ri(1, 9) }); Bm = M(1, { [v]: ri(2, 9) }); if (chance(0.5)) [A, Bm] = [Bm, A]; }
    else if (form === 'cxx') { A = M(ri(2, 9), { [v]: ri(1, 8) }); Bm = M(ri(2, 9), { [v]: ri(1, 8) }); }
    else if (form === 'xy') { A = M(ri(2, 6), { [v]: ri(1, 5), [w]: ri(1, 5) }); Bm = M(ri(2, 6), { [v]: ri(1, 5), [w]: ri(1, 5) }); }
    else {
      op = '/';
      const m = ri(3, 12), n = ri(1, m - 1);
      if (form === 'x/x') { A = M(1, { [v]: m }); Bm = M(1, { [v]: n }); } else { const b = ri(2, 6), k = ri(2, 9); A = M(b * k, { [v]: m }); Bm = M(b, { [v]: n }); }
    }
    const res = op === '*' ? mMul(A, Bm) : mDiv(A, Bm);
    if (isNum(res) || Object.values(res.e).some((e) => e < 1)) continue;
    const ca = Number(A.c.n), cb = Number(Bm.c.n);
    const ex = (f) => { const e = {}; for (const k of Object.keys(res.e)) { const r = f(A.e[k] || 0, Bm.e[k] || 0); if (!Number.isInteger(r)) return null; e[k] = r; } return e; };
    let cands;
    if (op === '*') {
      const sum = ex((a, b) => a + b), prod = ex((a, b) => a * b);
      cands = [M(ca * cb, prod), M(ca + cb, sum), M(ca + cb, prod), form === 'xx' ? M(2, sum) : M(ca * cb, ex((a, b) => a + b + 1))];
    } else {
      const k = ca / cb;
      cands = [M(k, ex((a, b) => a / b)), M(k, ex((a, b) => a + b)), M(ca - cb, ex((a, b) => a - b)), ca > 1 ? M(ca, ex((a, b) => a - b)) : null, M(k, ex((a, b) => a - b - 1))];
    }
    const x = op === '*' ? monoH(A) + ' × ' + monoH(Bm) : chance(0.4) ? frH(monoH(A), monoH(Bm)) : monoH(A) + ' ÷ ' + monoH(Bm);
    return { q: 'Simplify', x, opts: six(oM(res), cands.map((c) => (c && Object.values(c.e).every((e) => e !== null && e > 0) ? oM(c) : null)), fillM(res, 1)), chk: { t: 'mono' } };
  }
  fail('не подобралось');
}

// ---------- 10. Степень одночлена: (x³)⁴ = x¹², (2x³)² = 4x⁶ ----------
function genAlgPow() {
  for (let t = 0; t < 300; t++) {
    const v = pick(LETTERS), w = v === 'y' ? 'x' : 'y';
    const form = pick(['x', 'cx', 'cx', 'cx', 'cxy', 'xy']);
    const n = form === 'x' || form === 'xy' ? ri(2, 5) : pick([2, 2, 3]);
    let base;
    if (form === 'x') base = M(1, { [v]: ri(2, 8) });
    else if (form === 'cx') base = M(n === 2 ? ri(2, 9) : ri(2, 5), { [v]: ri(1, 6) });
    else if (form === 'cxy') base = M(ri(2, 4), { [v]: ri(1, 4), [w]: ri(1, 4) });
    else base = M(1, { [v]: ri(1, 5), [w]: ri(1, 5) });
    const res = mPow(base, n);
    if (Object.values(res.e).some((e) => e > 30)) continue;
    const c = Number(base.c.n);
    const ex = (f) => { const e = {}; for (const k of Object.keys(base.e)) e[k] = f(base.e[k]); return e; };
    const cands = [M(c, ex((e) => e * n)), M(c ** n, ex((e) => e + n)), M(c * n, ex((e) => e * n)), M(c, ex((e) => e + n)), M(c ** n, ex((e) => (e ** n <= 60 ? e ** n : e * n + 1)))];
    const x = '(' + monoH(base) + ')' + supH(String(n));
    return { q: 'Simplify', x, opts: six(oM(res), cands.map(oM), fillM(res, 1)), chk: { t: 'mono' } };
  }
  fail('не подобралось');
}

// ---------- 11. Нулевая и отрицательная степень: 5⁰ = 1, 2⁻³ = 1/8, (2/3)⁻² = 9/4 ----------
const NEG_MAX = { 2: 6, 3: 4, 4: 3, 5: 3, 6: 2, 7: 2, 8: 2, 9: 2, 10: 3 };
function genZeroNeg() {
  for (let t = 0; t < 300; t++) {
    const form = pick(['zero', 'zero2', 'neg', 'neg', 'neg', 'neg', 'fneg', 'fneg']);
    let x, val, cands = [];
    if (form === 'zero') {
      const a = ri(2, 50);
      x = powH(intH(a), 0); val = R(1); cands = [R(0), R(a), R(-1), R(a - 1)];
    } else if (form === 'zero2') {
      const a = ri(2, 20), b = ri(2, 12);
      if (chance(0.5)) { x = powH(intH(a), 0) + ' × ' + b; val = R(b); cands = [R(0), R(a * b), R(b + 1)]; }
      else { x = powH(intH(a), 0) + ' + ' + powH(intH(b), 0); val = R(2); cands = [R(0), R(a + b), R(1)]; }
    } else if (form === 'neg') {
      const a = pick([2, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10]), n = ri(1, NEG_MAX[a]), p = a ** n;
      x = powH(intH(a), -n); val = R(1, p);
      cands = [R(-p), R(-a * n), R(1, a * n), R(p), R(-1, p), n > 1 ? R(1, a ** (n - 1)) : R(1, a + 1)];
    } else {
      const q = ri(2, 10), p = ri(1, q - 1), n = ri(1, 3);
      if (gcd(p, q) !== 1 || q ** n > 1000) continue;
      x = '(' + frH(p, q) + ')' + supH(expH(-n));
      val = R(q ** n, p ** n);
      cands = [R(p ** n, q ** n), R(-(q ** n), p ** n), R(-(p ** n), q ** n), R(q * n, p * n), n > 1 ? R(q, p) : R(q + 1, p)];
    }
    return { q: 'Work out', x, opts: six(oQ(val), cands.map(oQ), fillQ(val)), chk: { t: 'val' } };
  }
  fail('не подобралось');
}

// ---------- 12. Отрицательное основание: (−2)³ = −8, −3² = −9, (−1)¹⁵ ----------
function genNegBase() {
  for (let t = 0; t < 400; t++) {
    const NB = () => { const a = pick([1, 2, 2, 3, 3, 4, 5, 6, 10]); return Pa(Nn(-a)); };
    const ePow = (b) => { const a = Math.abs(b.a.v); return a === 1 ? ri(2, 25) : ri(2, a === 2 ? 6 : a <= 4 ? 4 : 3); };
    const form = pick(['(-a)^n', '(-a)^n', '-a^n', '-a^n', '(-1)^n', 'c1', 'c2', 'c3', 'c4']);
    let node;
    switch (form) {
      case '(-a)^n': { const b = NB(); node = Pw(b, ePow(b)); break; }
      case '-a^n': node = Ng(Pw(Nn(ri(2, 9)), pick([2, 2, 3, 4]))); break;
      case '(-1)^n': node = Pw(Pa(Nn(-1)), ri(2, 25)); break;
      case 'c1': node = Bn('+', Pw(Pa(Nn(-ri(2, 6))), 2), Nn(ri(1, 20))); break;
      case 'c2': node = Bn(pick(['+', '-']), Pw(Pa(Nn(-ri(2, 4))), 3), Pw(Nn(ri(2, 5)), 2)); break;
      case 'c3': node = Bn('+', Ng(Pw(Nn(ri(2, 6)), 2)), Pw(Pa(Nn(-ri(2, 6))), 2)); break;
      default: node = Bn('-', Nn(ri(2, 20)), Pw(Pa(Nn(-ri(2, 5))), pick([2, 3])));
    }
    const v = tv(node);
    if (v.n === 0n || bAbs(v.n) > 1000n) continue;
    const cands = wrongsOf(node, ['sign', 'neg1', 'sq', 'mul'], v, false).map(oQ);
    cands.push(oQ(R(-v.n)));
    if (node.k === 'p' && Math.abs(node.a.a.v) === 1) cands.push(oI(-node.e), oI(node.e));
    // одна степень: ошиблись в показателе на единицу (−9³ → −81) — со своим знаком и с противоположным
    const pw = node.k === 'p' ? node : node.k === 'neg' && node.a.k === 'p' ? node.a : null;
    if (pw && Math.abs(pw.a.k === 'par' ? pw.a.a.v : pw.a.v) > 1) {
      for (const d of [-1, 1]) {
        const k = pw.e + d;
        if (k < 1) continue;
        const w = tv(node.k === 'neg' ? Ng(Pw(pw.a, k)) : Pw(pw.a, k));
        if (bAbs(w.n) <= 2000n) cands.push(oQ(w), oQ(R(-w.n)));
      }
    }
    if (!cands.some((c) => c && !mEq(c.v, M(v)))) continue;
    return { q: 'Work out', x: tH(node), opts: six(oQ(v), cands, fillInt(Number(v.n), false)), chk: { t: 'val' } };
  }
  fail('не подобралось');
}

// =============== Уровень 4 · Показатели и стандартный вид ===============

// ---------- 13. Отрицательные показатели в свойствах: 2⁻³ × 2⁵, x³ ÷ x⁷, (x⁻²)³ ----------
function genNegLaws() {
  for (let t = 0; t < 400; t++) {
    const letter = chance(0.45);
    const a = letter ? pick(LETTERS) : pick([2, 2, 3, 3, 4, 5, 10]);
    const m = ri(1, 7), n = ri(1, 7);
    const B = letter ? letH(a) : String(a);
    const form = pick(['m*-n', '-m*-n', '-m*n', 'm/n', '-m/n', 'm/-n', '(-m)^n', '(m)^-n']);
    const cf = letter && form.includes('*') && chance(0.35) ? [ri(2, 6), ri(2, 6)] : null;
    const p = (k, c) => (c ? String(c) : '') + (k === 1 ? B : powH(B, k));
    let x, e, wr;
    switch (form) {
      case 'm*-n': x = p(m, cf && cf[0]) + ' × ' + p(-n, cf && cf[1]); e = m - n; wr = [m + n, -m - n, -m * n, n - m]; break;
      case '-m*-n': x = p(-m, cf && cf[0]) + ' × ' + p(-n, cf && cf[1]); e = -m - n; wr = [m + n, m * n, m - n, n - m]; break;
      case '-m*n': x = p(-m, cf && cf[0]) + ' × ' + p(n, cf && cf[1]); e = n - m; wr = [m + n, -m - n, m - n, -m * n]; break;
      case 'm/n': if (m >= n) continue; x = p(m) + ' ÷ ' + p(n); e = m - n; wr = [n - m, m + n, -m - n]; break;
      case '-m/n': x = p(-m) + ' ÷ ' + p(n); e = -m - n; wr = [n - m, m - n, m + n, -m * n]; break;
      case 'm/-n': x = p(m) + ' ÷ ' + p(-n); e = m + n; wr = [m - n, -m - n, n - m, -m * n]; break;
      case '(-m)^n': if (n < 2) continue; x = '(' + powH(B, -m) + ')' + supH(String(n)); e = -m * n; wr = [m * n, n - m, -m - n, -m + n + 1]; break;
      default: if (m < 2 || n < 1) continue; x = '(' + powH(B, m) + ')' + supH(expH(-n)); e = -m * n; wr = [m * n, m - n, -m - n, n - m];
    }
    if (e === 0 || Math.abs(e) > 30) continue;
    wr = wr.filter((w) => w !== e && w !== 0);
    if (letter) {
      const c = cf ? cf[0] * cf[1] : 1;
      const cands = wr.map((w) => oM(M(c, { [a]: w }))).concat(cf ? [oM(M(cf[0] + cf[1], { [a]: e }))] : []);
      return { q: 'Simplify', x, opts: six(oM(M(c, { [a]: e })), cands, fillM(M(c, { [a]: e }))), chk: { t: 'mono' } };
    }
    const small = a ** Math.abs(e) <= 1000;
    if (e === 1 || (small && Math.abs(e) <= 3 && chance(0.5))) {
      const val = rPow(R(a), e);
      const cands = wr.filter((w) => a ** Math.abs(w) <= 1e5).map((w) => oQ(rPow(R(a), w))).concat([oQ(R(-(a ** Math.abs(e)))), e < 0 ? oQ(R(a ** -e)) : null]);
      return { q: 'Work out', x, opts: six(oQ(val), cands, fillQ(val)), chk: { t: 'val' } };
    }
    return { q: 'Simplify', x, x2: IDX, opts: six(oP(a, e), wr.map((w) => oP(a, w)), fillP(a, e)), chk: { t: 'idx' } };
  }
  fail('не подобралось');
}

// ---------- 14. Дробные показатели: 8^(1/3) = 2, 27^(2/3) = 9, 25^(−1/2) = 1/5 ----------
const ROOT_MAX = { 2: 15, 3: 10, 4: 5, 5: 3 };
function genFracIdx() {
  for (let t = 0; t < 400; t++) {
    const q = pick([2, 2, 2, 3, 3, 4, 5]);
    let p = chance(0.5) ? 1 : pick([2, 3]);
    if (gcd(p, q) !== 1) p = 1;
    const neg = chance(0.35);
    const fb = chance(0.15) && q <= 3;
    let x, val, cands = [];
    if (fb) { // дробь в основании: (4/9)^(1/2) = 2/3
      const r1 = ri(1, q === 2 ? 9 : 5), r2 = ri(2, q === 2 ? 10 : 5);
      if (r1 >= r2 || gcd(r1, r2) !== 1 || r2 ** p > 1000) continue;
      x = '(' + frH(r1 ** q, r2 ** q) + ')' + supH(fexpH(p, q, neg));
      val = neg ? R(r2 ** p, r1 ** p) : R(r1 ** p, r2 ** p);
      cands = [neg ? R(r1 ** p, r2 ** p) : R(r2 ** p, r1 ** p), R(r1 ** q * p, r2 ** q * q), R(-Number(val.n), Number(val.d)), p > 1 ? (neg ? R(r2, r1) : R(r1, r2)) : R(r1 ** q, r2 ** q * q)];
    } else {
      const r = ri(2, ROOT_MAX[q]), base = r ** q;
      if (r ** p > 1000) continue;
      x = powH(intH(base), fexpH(p, q, neg));
      val = neg ? R(1, r ** p) : R(r ** p);
      cands = [(base * p) % q ? null : R(base * p, q), base % q ? null : R(base, q), p > 1 ? R(r) : R(r * r), R(r ** (p + 1)), R(base * q)].filter(Boolean);
      if (neg) cands.push(R(r ** p), R(-(r ** p)), R(-1, r ** p), R(1, r));
      cands = cands.map((c) => (neg && rInt(c) && c.n > 0n && !rEq(c, R(r ** p)) && chance(0.5) ? R(1n, c.n) : c));
    }
    const ok = (c) => c && (rInt(c) || bAbs(c.n) <= 1000n) && c.d <= 1000n;
    return { q: 'Work out', x, opts: six(oQ(val), cands.filter(ok).map(oQ), fillQ(val)), chk: { t: 'val' } };
  }
  fail('не подобралось');
}

// ---------- 15. Стандартный вид: 34 000 = 3.4 × 10⁴, 0.0052 = 5.2 × 10⁻³ и обратно ----------
function sfMant() { // мантисса с 1–3 значащими цифрами: 3, 3.4, 5.07
  const k = pick([1, 2, 2, 2, 3]);
  let D;
  do { D = ri(10 ** (k - 1), 10 ** k - 1); } while (k > 1 && D % 10 === 0);
  return { D, k, mant: R(D, 10 ** (k - 1)) };
}
function genSF() {
  const form = pick(['big', 'big', 'small', 'small', 'ord', 'ord']);
  const { D, k, mant } = sfMant();
  if (form === 'ord') {
    const n = chance(0.5) ? -ri(1, 4) : ri(2, 7);
    const v = rMul(mant, rPow(R(10), n));
    const cands = [oD(rMul(v, R(10))), oD(rDiv(v, R(10))), oD(rMul(mant, rPow(R(10), -n))), oD(rMul(v, R(100))), oD(rDiv(v, R(100)))];
    return { q: 'Write as an ordinary number', x: sfH(mant, n), opts: six(oD(v), cands, () => oD(rMul(v, rPow(R(10), pick([-3, 3]))))), chk: { t: 'ord' } };
  }
  const n = form === 'big' ? ri(Math.max(2, k - 1), 8) : -ri(1, 6);
  const v = rMul(mant, rPow(R(10), n));
  const cands = [oSF(mant, n + 1), oSF(mant, n - 1), oSF(mant, -n), k > 1 ? oSF(R(D), n - (k - 1), true) : oSF(R(D * 10), n - 1, true), oSF(rDiv(mant, R(10)), n + 1, true), oSF(mant, n + (n > 0 ? 2 : -2))];
  return { q: 'Write in standard form', x: form === 'big' ? intH(v.n) : decH(v), opts: six(oSF(mant, n), cands, fillSF(mant, n)), chk: { t: 'sf' } };
}

// ---------- 16. Действия в стандартном виде: (3 × 10⁴) × (2 × 10³), (8 × 10⁶) ÷ (2 × 10²) ----------
// нормализовать: значение → мантисса от 1 до 10 и показатель
function norm(r, n) { while (rNum(r) >= 10) { r = rDiv(r, R(10)); n++; } while (rNum(r) < 1) { r = rMul(r, R(10)); n--; } return [r, n]; }
const DIV_OK = [[8, 2], [6, 3], [9, 3], [8, 4], [6, 2], [4, 2], [9, 9], [7, 7], [3, 6], [2, 8], [3, 5], [2, 5], [4, 5], [6, 8], [3, 4], [7, 2], [9, 2], [9, 6], [5, 2], [5, 4]];
function genSFOps() {
  for (let t = 0; t < 400; t++) {
    const form = pick(['mul', 'mul', 'div', 'div', 'add']);
    const ex = () => (chance(0.2) ? -ri(1, 5) : ri(2, 9));
    const m = ex(), n = ex();
    let a, b, opS, P, E;
    if (form === 'mul') {
      const mt = () => (chance(0.75) ? R(ri(2, 9)) : pick([R(15, 10), R(25, 10), R(12, 10), R(35, 10)]));
      a = mt(); b = mt();
      if (rEq(a, R(1)) && rEq(b, R(1))) continue;
      opS = '×'; P = rMul(a, b); E = m + n;
    } else if (form === 'div') {
      const [x, y] = pick(DIV_OK); a = R(x); b = R(y); opS = '÷'; P = rDiv(a, b); E = m - n;
    } else {
      const same = chance(0.5); a = R(ri(2, 9)); b = R(ri(1, 9));
      opS = '+';
      if (same) { P = rAdd(a, b); E = m; } else { P = rAdd(rMul(a, R(10)), b); E = m - 1; }
    }
    const [mant, e] = norm(P, E);
    if (Math.abs(e) > 20) continue;
    const nb = form === 'add' ? (E === m ? m : m - 1) : n;
    const x = '(' + sfH(a, m) + ') ' + opS + ' (' + sfH(b, nb) + ')';
    const cands = [oSF(mant, e + 1), oSF(mant, e - 1)];
    if (!rEq(P, mant)) cands.push(oSF(P, E, true), oSF(mant, E));
    if (form === 'mul') cands.push(oSF(norm(rAdd(a, b), 0)[0], e), Math.abs(m * n) <= 30 ? oSF(mant, m * n) : null);
    if (form === 'div') cands.push(oSF(mant, m + n), oSF(norm(rDiv(b, a), 0)[0], e), oSF(mant, n - m));
    if (form === 'add') cands.push(oSF(norm(rAdd(a, b), 0)[0], m), oSF(mant, m + nb), oSF(norm(rAdd(a, b), 0)[0], m + nb));
    return { q: 'Work out', x, x2: SFX, opts: six(oSF(mant, e), cands, fillSF(mant, e)), chk: { t: 'sf' } };
  }
  fail('не подобралось');
}

// ---------- темы ----------
// id — постоянный номер (по нему в коде прогресса узнаётся тема): только дописывать, не менять.
const LEVELS = [
  { lv: 1, name: 'Уровень 1 · Степени чисел', sub: 'Значение степени, корни, запись степенью, порядок действий', en: 'Powers and roots' },
  { lv: 2, name: 'Уровень 2 · Свойства степеней', sub: 'Умножение, деление, степень степени — на числах', en: 'Laws of indices' },
  { lv: 3, name: 'Уровень 3 · Буквы, ноль и минус', sub: 'Свойства с буквами, нулевая и отрицательная степень, отрицательное основание', en: 'Algebra, zero and negatives' },
  { lv: 4, name: 'Уровень 4 · Показатели и стандартный вид', sub: 'Отрицательные показатели в свойствах, дробные показатели, стандартный вид', en: 'Indices and standard form' },
];
const LV_IDS = LEVELS.map((L) => L.lv);
const TOPICS = [
  { id: 1, lv: 1, t: 'Значение степени', d: 'Посчитать 2⁵, 3⁴, 10³', g: genValue },
  { id: 2, lv: 1, t: 'Корни', d: 'Квадратный и кубический корень', g: genRoot },
  { id: 3, lv: 1, t: 'Запись степенью', d: '5 × 5 × 5 = 5³, 32 = 2⁵', g: genIndexForm },
  { id: 4, lv: 1, t: 'Порядок действий', d: 'Сначала скобки, потом степени, потом × и ÷, потом + и −', g: genOrder },
  { id: 5, lv: 2, t: 'Умножение степеней', d: 'Основания одинаковые — показатели складываем', g: genMulLaw },
  { id: 6, lv: 2, t: 'Деление степеней', d: 'Основания одинаковые — показатели вычитаем', g: genDivLaw },
  { id: 7, lv: 2, t: 'Степень степени', d: 'Показатели перемножаем', g: genPowLaw },
  { id: 8, lv: 2, t: 'Свойства вместе', d: 'Умножение, деление и степень степени в одном примере', g: genLawsMix },
  { id: 9, lv: 3, t: 'Буквы: × и ÷', d: 'Коэффициенты отдельно, показатели отдельно', g: genAlgMulDiv },
  { id: 10, lv: 3, t: 'Буквы: степень', d: 'В степень — и число, и каждая буква', g: genAlgPow },
  { id: 11, lv: 3, t: 'Нулевая и отрицательная степень', d: '5⁰ = 1, 2⁻³ — это 1 на 2³', g: genZeroNeg },
  { id: 12, lv: 3, t: 'Отрицательное основание', d: '(−2)³ и −3²: где минус, а где нет', g: genNegBase },
  { id: 13, lv: 4, t: 'Свойства с минусом', d: '2⁻³ × 2⁵, x³ ÷ x⁷: те же правила, показатели со знаком', g: genNegLaws },
  { id: 14, lv: 4, t: 'Дробные показатели', d: 'Знаменатель — корень, числитель — степень', g: genFracIdx },
  { id: 15, lv: 4, t: 'Стандартный вид', d: 'Записать в стандартном виде и обратно', g: genSF },
  { id: 16, lv: 4, t: 'Действия в стандартном виде', d: 'Умножение, деление и сложение', g: genSFOps },
];
const TOPIC = {}; TOPICS.forEach((t) => { TOPIC[t.id] = t; });

// одно задание по теме; recent — ключи последних заданий, чтобы не повторяться
function genTask(topicId, recent) {
  const topic = TOPIC[topicId];
  let task = null;
  for (let i = 0; i < 40; i++) {
    try { task = topic.g(); } catch (e) { if (i === 39) throw e; continue; }
    task.key = task.q + '|' + task.x;
    if (!recent || !recent.includes(task.key)) break;
  }
  task.topic = topicId;
  task.wide = task.opts.some((x) => vlen(x.h) > 15); // длиннее — в один столбец; если вариант всё же не влез, 40-ui.js перестроит сам
  return task;
}
