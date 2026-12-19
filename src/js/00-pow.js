'use strict';
// ===================== Степени: точный счёт и запись =====================
// Значение — одночлен {c, e}: коэффициент c — несократимая дробь {n, d} на BigInt (d > 0), e — показатели букв {x: 3, y: -2}.
// Число — одночлен без букв. Плавающей запятой нет: 3⁹, 2⁻⁵, 3,4 × 10⁴ и 8^(2/3) считаются точно.
// Запись — html: степень — <sup>, дробь «столбиком», буквы курсивом, корень — знак и черта над подкоренным числом.
// Запись как в британских учебниках: «−», «×», «÷», десятичная точка (3.4 × 10⁴), большие числа — с узким пробелом (34 000).

const MINUS = '−';
const NNBSP = '\u202F'; // узкий неразрывный пробел между тысячами

// ---------- точные дроби ----------
const bAbs = (a) => (a < 0n ? -a : a);
const bgcd = (a, b) => { a = bAbs(a); b = bAbs(b); while (b) [a, b] = [b, a % b]; return a; };
function R(n, d) {
  n = BigInt(n); d = d === undefined ? 1n : BigInt(d);
  if (d === 0n) throw new Error('деление на ноль');
  if (d < 0n) { n = -n; d = -d; }
  const g = bgcd(n, d) || 1n;
  return { n: n / g, d: d / g };
}
const rMul = (a, b) => R(a.n * b.n, a.d * b.d);
const rDiv = (a, b) => R(a.n * b.d, a.d * b.n);
const rAdd = (a, b) => R(a.n * b.d + b.n * a.d, a.d * b.d);
const rSub = (a, b) => R(a.n * b.d - b.n * a.d, a.d * b.d);
const rEq = (a, b) => a.n === b.n && a.d === b.d;
const rInt = (a) => a.d === 1n;
const rNum = (a) => Number(a.n) / Number(a.d);
function rPow(a, k) {
  if (!Number.isInteger(k)) throw new Error('показатель не целый');
  if (k < 0) return rPow(R(a.d, a.n), -k);
  return R(a.n ** BigInt(k), a.d ** BigInt(k));
}
// десятичная запись есть, если в знаменателе только 2 и 5
function rDecimal(a) { let d = a.d; while (d % 2n === 0n) d /= 2n; while (d % 5n === 0n) d /= 5n; return d === 1n; }

// ---------- одночлены ----------
function M(c, e) {
  const o = {};
  for (const k of Object.keys(e || {}).sort()) if (e[k]) o[k] = e[k];
  return { c: typeof c === 'object' ? c : R(c), e: o };
}
const num = (n, d) => M(R(n, d));
function mMul(a, b) { const e = Object.assign({}, a.e); for (const k in b.e) e[k] = (e[k] || 0) + b.e[k]; return M(rMul(a.c, b.c), e); }
function mDiv(a, b) { const e = Object.assign({}, a.e); for (const k in b.e) e[k] = (e[k] || 0) - b.e[k]; return M(rDiv(a.c, b.c), e); }
function mPow(a, k) { const e = {}; for (const x in a.e) e[x] = a.e[x] * k; return M(rPow(a.c, k), e); }
const mKey = (a) => a.c.n + '/' + a.c.d + '|' + Object.keys(a.e).map((k) => k + a.e[k]).join(',');
const mEq = (a, b) => mKey(a) === mKey(b);
const isNum = (a) => Object.keys(a.e).length === 0;

// ---------- запись ----------
// целое: минус «−», от 10 000 — тысячи через узкий пробел
function intH(n) {
  n = BigInt(n);
  const s = bAbs(n).toString();
  const g = s.length > 4 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP) : s;
  return (n < 0n ? MINUS : '') + g;
}
// десятичная запись дроби со знаменателем из 2 и 5: 17/5 → 3.4, 13/2500 → 0.0052
function decH(r) {
  if (!rDecimal(r)) throw new Error('не десятичная дробь');
  let k = 0, p = 1n;
  while ((r.n * p) % r.d !== 0n) { k++; p *= 10n; }
  const v = bAbs((r.n * p) / r.d);
  const ip = v / p, fp = v % p;
  return (r.n < 0n ? MINUS : '') + intH(ip) + (k ? '.' + fp.toString().padStart(k, '0') : '');
}
const frH = (n, d, s) => '<span class="fr' + (s ? ' s' : '') + '"><span class="nu">' + n + '</span><span class="de">' + d + '</span></span>';
// число: целое или дробь «столбиком», знак — впереди
const ratH = (r) => (rInt(r) ? intH(r.n) : (r.n < 0n ? MINUS : '') + frH(intH(bAbs(r.n)), intH(r.d)));
const supH = (x) => '<sup>' + x + '</sup>';
const expH = (e) => (e < 0 ? MINUS + -e : String(e));
const powH = (base, e) => base + supH(typeof e === 'string' ? e : expH(e));
const letH = (v) => '<i>' + v + '</i>';
// одночлен: 12x⁷, x⁻⁴, 9x²y³; без букв — просто число
function monoH(m) {
  const ks = Object.keys(m.e);
  if (!ks.length) return ratH(m.c);
  let h = '';
  if (m.c.n === -1n && m.c.d === 1n) h = MINUS;
  else if (!(m.c.n === 1n && m.c.d === 1n)) h = ratH(m.c);
  return h + ks.map((k) => letH(k) + (m.e[k] === 1 ? '' : supH(expH(m.e[k])))).join('');
}
// стандартный вид: 3.4 × 10⁴
const sfH = (mant, n) => decH(mant) + ' × ' + powH('10', n);
// корень: √ или ∛ и черта над подкоренным числом
const rtH = (k, inner) => '<span class="rt"><span class="rs">' + (k === 3 ? '∛' : '√') + '</span><span class="rd">' + inner + '</span></span>';
// показатель-дробь: маленькая дробь «столбиком», минус — перед ней
const fexpH = (p, q, neg) => (neg ? MINUS : '') + frH(p, q, true);

// текст записи для проверок: степень → ^(…), дробь → a/b или (…)/(…), корень → √(…), тысячи без пробела
function plain(html) {
  let s = String(html).replace(/<\/?i>/g, '').replace(/<span class="rt"><span class="rs">([√∛])<\/span><span class="rd">([^<]*)<\/span><\/span>/g, '$1($2)');
  for (let k = 0; k < 12; k++) {
    const t = s.replace(/<span class="fr(?: s)?"><span class="nu">([^<]*)<\/span><span class="de">([^<]*)<\/span><\/span>/g,
      (m, a, b) => (/^[\d\u202F]+$/.test(a) && /^[\d\u202F]+$/.test(b) ? a + '/' + b : '(' + a + ')/(' + b + ')'))
      .replace(/<sup>([^<]*)<\/sup>/g, '^($1)');
    if (t === s) break;
    s = t;
  }
  return s.replace(/<[^>]*>/g, '').split(NNBSP).join('').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}
// сколько знаков видно на экране (для раскладки вариантов)
const vlen = (html) => String(html).replace(/<[^>]*>/g, '').length;
