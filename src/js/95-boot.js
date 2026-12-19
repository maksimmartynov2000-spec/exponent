// ===================== Запуск, тема, самообновление, офлайн =====================
function applyTheme(t) {
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

// ---------- самообновление ----------
// В начале index.html лежит метка сборки <meta name="app-build">, её ставит tools/stamp.py.
// При открытии, при возврате в приложение и раз в 10 минут скачиваем начало свежего index.html и сравниваем метки.
// Новая сборка: ученик ничем не занят — перезагружаемся сразу; занят (см. isBusy) — плашка «Обновить».
const BUILD = (document.querySelector('meta[name="app-build"]') || {}).content || '';
const UPD_ON = !!BUILD && BUILD !== 'dev' && /^https?:$/.test(location.protocol);
const UPD_KEY = APP.key + 'upd';
let updNew = null, updAt = 0, updBusy = false, updGoing = false;

// «Занят»: курсор в поле ввода, открыто окно или ученик решает задание (ещё не ответил)
window.appBusy = () => !!UI.sheet || ((UI.view === 'topic' || UI.view === 'mixrun') && !!UI.task && !UI.answered && Date.now() - UI.shownAt < 15 * 60000);
function isBusy() {
  const a = document.activeElement;
  if (a && (a.matches('input, textarea, select') || a.isContentEditable)) return true;
  try { return !!window.appBusy(); } catch (e) { return false; }
}
const updGet = () => { try { return JSON.parse(sessionStorage.getItem(UPD_KEY) || 'null'); } catch (e) { return null; } };
const updPut = (v) => { try { if (v) sessionStorage.setItem(UPD_KEY, JSON.stringify(v)); else sessionStorage.removeItem(UPD_KEY); } catch (e) { /* нет хранилища */ } };

async function updCheck(force) {
  if (!UPD_ON || updBusy || updGoing || (!force && Date.now() - updAt < 60000) || navigator.onLine === false) return null;
  updBusy = true; updAt = Date.now();
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const tm = setTimeout(() => ctl && ctl.abort(), 9000);
  let found = null;
  try {
    const r = await fetch(location.pathname + '?upd=' + Date.now(), { cache: 'no-store', headers: { Range: 'bytes=0-4095' }, signal: ctl ? ctl.signal : undefined });
    let txt = '';
    if (r.body && r.body.getReader && typeof TextDecoder === 'function') {
      const rd = r.body.getReader(), dec = new TextDecoder();
      while (txt.length < 16384) {
        const x = await rd.read();
        if (x.done) break;
        txt += dec.decode(x.value, { stream: true });
        if (/name="app-build" content="[^"]*"/.test(txt)) break;
      }
      try { rd.cancel(); } catch (e) { /* уже закрыт */ }
    } else txt = (await r.text()).slice(0, 16384);
    const m = (r.ok || r.status === 206) && txt.match(/name="app-build" content="([^"]+)"/);
    if (m && m[1] !== BUILD && m[1] !== 'dev') { found = updNew = m[1]; updTick(); }
  } catch (e) { /* нет связи — проверим в следующий раз */ }
  clearTimeout(tm); updBusy = false;
  return found;
}
function updTick() {
  if (!updNew || updGoing) return;
  const tried = updGet();
  const looping = tried && tried.to === updNew && tried.n >= 2 && Date.now() - tried.at < 600000;
  if (isBusy() || looping) updBar(true); else updGo();
}
function updGo() {
  if (!updNew || updGoing) return;
  updGoing = true;
  const tried = updGet();
  updPut({ to: updNew, at: Date.now(), n: tried && tried.to === updNew ? (tried.n || 0) + 1 : 1 });
  toast('Обновляю приложение…', 2000);
  setTimeout(() => location.replace(location.pathname + '?v=' + encodeURIComponent(updNew) + location.hash), 600);
}
function updBar(on) {
  let el = document.getElementById('updbar');
  if (!on) { if (el) el.remove(); return; }
  if (el) return;
  el = document.createElement('div');
  el.id = 'updbar';
  el.setAttribute('role', 'status');
  el.innerHTML = '<span><b>Вышла новая версия</b><small>Прогресс сохранится</small></span>'
    + '<button type="button" class="btn primary" data-upd="go">Обновить</button>'
    + '<button type="button" class="x" data-upd="x" aria-label="Позже">✕</button>';
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-upd]');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.upd === 'go') updGo(); else { el.remove(); updNew = null; }
  });
  document.body.appendChild(el);
}

// ---------- заставка ----------
// Показывается при каждом запуске (она есть в разметке, ещё до скрипта). Держится не меньше 10 секунд от начала загрузки
// страницы и до тех пор, пока не загрузилось всё: шрифты, значки, первый экран. Потом плавно исчезает.
const SPLASH_MS = 10000;
// Сцены расписаны в секундах для 6-секундной заставки; при 10 секундах всё идёт медленнее в том же порядке (TS = 10/6).
const SPLASH_TS = SPLASH_MS / 6000;
const SPLASH_TAP_MS = 5000; // с какого момента заставку можно пропустить касанием

// Сцены заставки: при каждом запуске — одна из шести, случайная, но не та же, что в прошлый раз (номер — в exp:splash).
// Сцена — короткое решение, как в тетради (три-четыре строки, «=» в одну колонку), и стрелки, которые «рисует рука».
// Строка — знаки через пробел. Внутри знака части соединяются «|» (вплотную) или «_» (через пробел); часть с «^» впереди —
// показатель степени (выше и мельче): «2|^3» — 2³, «(3|^2|)|^4» — (3²)⁴, «34_000» — 34 000. Знак, который начинается с «^», —
// отдельный показатель: он стоит вплотную к предыдущему знаку и появляется сам по себе («2 ^3 ^+ ^4» — 2³⁺⁴ по частям).
// Дробь — «числитель/знаменатель» («1/2|^3»). У части может быть цвет через «@»: c1 — янтарный, c2 — синий (цвет стрелки).
// Цвет показывает происхождение: стрелка и то, что из неё получилось, — одного цвета.
// Стрелка: [откуда, куда, высота изгиба, цвет, начало (с), длительность (с)]; точка — [строка, номер знака, 't' сверху | 'b' снизу, сдвиг по x].
// steps — когда появляются знаки: [строка, с какого знака, по какой, время (с)]. Название и подпись — всегда в 4,9 и 5,2 с.
const SCENES = [
  { name: 'multiply', // 2³ × 2⁴ = 2³⁺⁴ = 2⁷: при умножении показатели складываются
    rows: ['2|^3@c1 × 2|^4@c2', '= 2 ^3@c1 ^+ ^4@c2', '= 2 ^7'],
    arrows: [[[0, 0, 'b', 4], [1, 2, 't'], 22, 'c1', 0.9, 1.0], [[0, 2, 'b', 4], [1, 4, 't'], 22, 'c2', 2.0, 0.9]],
    steps: [[0, 0, 2, 0], [1, 0, 1, 0.6], [1, 2, 2, 1.9], [1, 3, 3, 2.3], [1, 4, 4, 2.9], [2, 0, 2, 3.8]] },
  { name: 'divide', // 5⁶ ÷ 5² = 5⁶⁻² = 5⁴: при делении показатели вычитаются
    rows: ['5|^6@c1 ÷ 5|^2@c2', '= 5 ^6@c1 ^− ^2@c2', '= 5 ^4'],
    arrows: [[[0, 0, 'b', 4], [1, 2, 't'], 22, 'c1', 0.9, 1.0], [[0, 2, 'b', 4], [1, 4, 't'], 22, 'c2', 2.0, 0.9]],
    steps: [[0, 0, 2, 0], [1, 0, 1, 0.6], [1, 2, 2, 1.9], [1, 3, 3, 2.3], [1, 4, 4, 2.9], [2, 0, 2, 3.8]] },
  { name: 'power', // (3²)⁴ = 3²ˣ⁴ = 3⁸: степень степени — показатели перемножаются
    rows: ['(3|^2@c1|)|^4@c2', '= 3 ^2@c1 ^× ^4@c2', '= 3 ^8'],
    arrows: [[[0, 0, 'b', -6], [1, 2, 't'], 22, 'c1', 0.9, 1.0], [[0, 0, 'b', 30], [1, 4, 't'], 22, 'c2', 2.0, 0.9]],
    steps: [[0, 0, 0, 0], [1, 0, 1, 0.6], [1, 2, 2, 1.9], [1, 3, 3, 2.3], [1, 4, 4, 2.9], [2, 0, 2, 3.8]] },
  { name: 'zero', // 7⁵ ÷ 7⁵ = 7⁵⁻⁵ = 7⁰ = 1: число, делённое на себя, — единица
    rows: ['7|^5 ÷@c2 7|^5', '= 7 ^5 ^−@c2 ^5', '= 7|^0@c1', '= 1@c1'],
    arrows: [[[0, 1, 'b'], [1, 3, 't'], 22, 'c2', 0.9, 1.0], [[2, 1, 'b', 10], [3, 1, 't'], 22, 'c1', 3.0, 0.9]],
    steps: [[0, 0, 2, 0], [1, 0, 4, 1.9], [2, 0, 1, 2.6], [3, 0, 1, 3.9]] },
  { name: 'negative', // 2⁻³ = 1/2³ = 1/8: минус в показателе — «один делить на»
    rows: ['2|^−3@c1', '= 1/2|^3@c1', '= 1/8@c2'],
    arrows: [[[0, 0, 'b', 10], [1, 1, 't'], 22, 'c1', 0.9, 1.0], [[1, 1, 'b'], [2, 1, 't'], 22, 'c2', 2.6, 0.9]],
    steps: [[0, 0, 0, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.9], [2, 0, 0, 2.9], [2, 1, 1, 3.5]] },
  { name: 'standard', // 34 000 = 3.4 × 10 000 = 3.4 × 10⁴: стандартный вид
    rows: ['34_000', '= 3.4@c1 × 10@c2_000@c2', '= 3.4@c1 × 10|^4@c2'],
    arrows: [[[0, 0, 'b'], [1, 1, 't'], 22, 'c1', 0.9, 1.0], [[1, 3, 'b'], [2, 3, 't'], 22, 'c2', 2.6, 0.9]],
    steps: [[0, 0, 0, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.9], [1, 2, 3, 2.2], [2, 0, 2, 3.0], [2, 3, 3, 3.5]] },
];
function splashPick() {
  const forced = +(new URLSearchParams(location.search).get('scene') || 0); // для проверок: ?scene=1…6
  if (forced >= 1 && forced <= SCENES.length) return forced - 1;
  const last = store.get('splash', -1);
  let i = Math.floor(Math.random() * (SCENES.length - 1));
  if (i >= last && last >= 0) i++;
  store.set('splash', i);
  return i;
}

// Раскладка по настоящим ширинам знаков и анимация по шагам (Web Animations). При «уменьшении движения» — сразу последний кадр.
// У строки есть «средняя линия» m: на ней черта дроби и середина знаков действий; числа стоят так, чтобы их середина была на ней же.
function splashRun() {
  const svg = document.getElementById('spEx');
  if (!svg || svg.childNodes.length) return;
  const sc = SCENES[splashPick()];
  svg.dataset.scene = sc.name;
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const root = document.createElementNS(NS, 'g'); svg.appendChild(root);
  const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || root).appendChild(e); return e; };
  const colorOf = (s) => { const [t, c] = s.split('@'); return { t, c: c || '' }; };
  // текст из частей: «2|^3@c1» → 2³ (показатель янтарный), «12_000» → 12 000; up — на сколько поднять показатель
  const textEl = (src, cls, parent, up) => {
    const el = mk('text', { class: cls, 'text-anchor': 'middle' }, parent);
    let raised = false, sup = false;
    src.split(/(?=[_|])/).forEach((raw, i) => {
      let sep = '';
      if (raw[0] === '_') { sep = i ? ' ' : ''; raw = raw.slice(1); } else if (raw[0] === '|') raw = raw.slice(1);
      sup = raw[0] === '^';
      if (sup) raw = raw.slice(1);
      const { t, c } = colorOf(raw);
      const at = {};
      const cl = [c, sup ? 'sx' : ''].filter(Boolean).join(' ');
      if (cl) at.class = cl;
      if (sup && !raised) at.dy = -up; else if (!sup && raised) at.dy = up;
      raised = sup;
      mk('tspan', at, el).textContent = sep + t;
    });
    return { el, hasSup: /\|\^/.test(src) };
  };
  const isOp = (t) => /^[+−×÷=]$/.test(colorOf(t).t);
  const YS = [100];
  const linked = (ri) => sc.arrows.some(([a, b]) => a[0] === ri && b[0] === ri + 1);
  for (let ri = 1; ri < sc.rows.length; ri++) YS.push(YS[ri - 1] + (linked(ri - 1) ? 140 : 108));
  const rows = sc.rows.map((src, ri) => {
    const m = YS[ri];
    const toks = src.split(' ').map((s) => {
      const g = mk('g', {});
      const o = { g, m };
      if (s[0] === '^') { // отдельный показатель: вплотную к предыдущему знаку
        const { t, c } = colorOf(s.slice(1));
        o.k = 'sx'; o.el = mk('text', { class: 'sx ' + c, 'text-anchor': 'middle', y: m - 4 }, g); o.el.textContent = t;
        o.w = o.el.getComputedTextLength();
      } else if (isOp(s)) {
        const { t, c } = colorOf(s);
        o.k = 'op'; o.el = mk('text', { class: 'op ' + c, 'text-anchor': 'middle', y: m + (t === '×' ? 12 : 15) }, g); o.el.textContent = t;
        o.w = o.el.getComputedTextLength();
      } else if (s.includes('/')) {
        const [nu, de] = s.split('/');
        o.k = 'fr';
        o.nu = textEl(nu, 'f', g, 16).el; o.de = textEl(de, 'f', g, 16).el;
        o.nu.setAttribute('y', m - 9); o.de.setAttribute('y', m + 37);
        const cn = colorOf(nu).c, cd = colorOf(de).c, plainPart = (x) => !/[_|]/.test(x);
        o.bar = mk('line', { class: 'bar ' + (plainPart(nu) && plainPart(de) && cn === cd ? cn : ''), y1: m, y2: m }, g);
        o.w = Math.max(o.nu.getComputedTextLength(), o.de.getComputedTextLength()) + 12;
      } else {
        const r = textEl(s, 'd', g, 21);
        o.k = 'n'; o.el = r.el; o.sup = r.hasSup; o.el.setAttribute('y', m + 18);
        o.w = o.el.getComputedTextLength();
      }
      return o;
    });
    const gap = (a, b) => (b.k === 'sx' ? (a.k === 'sx' ? 1 : 2) : a.k === 'op' || b.k === 'op' ? 14 : 10);
    let w = 0; toks.forEach((o, i) => { w += (i ? gap(toks[i - 1], o) : 0) + o.w; });
    return { toks, w, m, gap };
  });
  const place = (r, x0) => {
    let x = x0;
    r.toks.forEach((o, i) => {
      if (i) x += r.gap(r.toks[i - 1], o);
      o.x = x; o.c2 = x + o.w / 2;
      for (const el of [o.el, o.nu, o.de]) if (el) el.setAttribute('x', o.c2.toFixed(1));
      if (o.bar) { o.bar.setAttribute('x1', (x + 2).toFixed(1)); o.bar.setAttribute('x2', (x + o.w - 2).toFixed(1)); }
      x += o.w;
    });
  };
  // первая строка — после колонки «=», как в тетради; все «=» — в одну колонку
  const eqw = rows[1].toks[0].w + 14;
  const wmax = Math.max(rows[0].w + eqw, ...rows.slice(1).map((r) => r.w));
  const x0 = 170 - wmax / 2;
  rows.forEach((r, i) => place(r, i ? x0 : x0 + eqw));
  // стрелки: плавная кривая и наконечник по касательной в конце
  const pt = ([ri, ti, side, dx]) => {
    const o = rows[ri].toks[ti], m = rows[ri].m;
    const top = o.k === 'fr' ? 48 : o.k === 'op' ? 22 : o.k === 'sx' ? 32 : o.sup ? 46 : 30, bot = o.k === 'fr' ? 50 : o.k === 'op' ? 20 : 30;
    return { x: o.c2 + (dx || 0), y: side === 't' ? m - top : m + bot, side };
  };
  const arrows = sc.arrows.map(([a, b, h, cls, at, dur]) => {
    const p = pt(a), q = pt(b);
    const dy1 = p.side === 't' ? -h : h, dy2 = q.side === 't' ? -h : h;
    const c1 = { x: p.x + (q.x - p.x) * 0.12, y: p.y + dy1 }, c2 = { x: q.x - (q.x - p.x) * 0.12, y: q.y + dy2 };
    const line = mk('path', { class: cls, d: `M${p.x.toFixed(1)} ${p.y.toFixed(1)} C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}` });
    const ang = Math.atan2(q.y - c2.y, q.x - c2.x), L = 11, sp = 0.5;
    const e = (k) => `${(q.x - L * Math.cos(ang + k)).toFixed(1)} ${(q.y - L * Math.sin(ang + k)).toFixed(1)}`;
    const head = mk('path', { class: cls, d: `M${e(-sp)} L${q.x.toFixed(1)} ${q.y.toFixed(1)} L${e(sp)}` });
    return { line, head, at, dur };
  });
  // поле — по нарисованному: без пустых полос сверху и снизу; ширина не меньше 290 — короткие сцены не раздуваются, длинные чуть мельче
  const bb = root.getBBox(), pad = 8;
  const vw = Math.max(290, bb.width + 2 * pad), vh = bb.height + 2 * pad;
  svg.setAttribute('viewBox', `${(bb.x + bb.width / 2 - vw / 2).toFixed(1)} ${(bb.y - pad).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
  const title = document.getElementById('spTitle'), sub = document.getElementById('spSub');
  if (reduce || typeof svg.animate !== 'function') return;
  const T = (sec) => sec * SPLASH_TS * 1000;
  const fade = (els, at, dy) => els.forEach((el, k) => el.animate([{ opacity: 0, transform: `translateY(${dy === undefined ? 8 : dy}px)` }, { opacity: 1, transform: 'none' }],
    { duration: 600, delay: T(at + k * 0.07), easing: 'ease-out', fill: 'both' }));
  for (const a of arrows) {
    const L = a.line.getTotalLength(), H = a.head.getTotalLength();
    // промежуток длиннее линии: иначе следующий штрих нулевой длины с круглым концом виден точкой в конце стрелки (Safari)
    a.line.style.strokeDasharray = L + ' ' + (L + 20); a.head.style.strokeDasharray = H + ' ' + (H + 20);
    // и до своего начала стрелка совсем скрыта
    a.line.style.opacity = a.head.style.opacity = '0';
    a.line.animate([{ strokeDashoffset: L, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: T(a.dur), delay: T(a.at), easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
    a.head.animate([{ strokeDashoffset: H, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: 300, delay: T(a.at + a.dur), easing: 'ease-out', fill: 'forwards' });
  }
  for (const [ri, i, j, at] of sc.steps) fade(rows[ri].toks.slice(i, j + 1).map((o) => o.g), at, ri ? 8 : 6);
  fade([title], 4.9); fade([sub], 5.2);
}
function splashStart() {
  const go = () => { try { splashRun(); } catch (e) { /* без примера заставка всё равно работает */ } };
  // ширины знаков меряются после загрузки шрифта (он встроен — это доли секунды); не дольше 800 мс
  if (document.fonts && document.fonts.load) {
    Promise.race([document.fonts.load('600 50px "Lora B"'), new Promise((r) => setTimeout(r, 800))]).then(go, go);
  } else go();
}
let splashGone = false;
const splashWaiters = [];
const afterSplash = (fn) => { if (splashGone) fn(); else splashWaiters.push(fn); };
function splashHide() {
  const el = document.getElementById('splash');
  const loaded = new Promise((r) => (document.readyState === 'complete' ? r() : window.addEventListener('load', r, { once: true })));
  const fonts = document.fonts && document.fonts.ready ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  const icon = new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = 'icon-192.png'; }); // значок — в кэш браузера
  const minTime = new Promise((r) => setTimeout(r, Math.max(0, SPLASH_MS - performance.now())));
  const finish = () => {
    if (splashGone) return;
    splashGone = true;
    if (el) {
      el.classList.add('loaded');
      const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(() => { el.classList.add('done'); setTimeout(() => el.remove(), reduce ? 0 : 500); }, reduce ? 0 : 200);
    }
    splashWaiters.splice(0).forEach((fn) => fn());
  };
  Promise.all([loaded, fonts, icon, minTime]).then(finish, finish);
  // пропуск: после загрузки и не раньше 5-й секунды внизу появляется «Коснитесь, чтобы начать», касание сразу открывает приложение
  const tapTime = new Promise((r) => setTimeout(r, Math.max(0, SPLASH_TAP_MS - performance.now())));
  Promise.all([loaded, fonts, icon, tapTime]).then(() => {
    if (splashGone || !el) return;
    el.classList.add('tap');
    el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); finish(); });
  }, () => {});
  setTimeout(finish, 15000); // что бы ни случилось, заставка не останется навсегда
}

// ---------- запуск ----------
function boot() {
  splashStart();
  splashHide();
  applyTheme(store.get('theme', 'auto'));
  loadDb();
  dailyBackup();
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  $('#veil').addEventListener('click', closeSheet);
  window.addEventListener('scroll', () => $('#appbar').classList.toggle('sc', window.scrollY > 4), { passive: true });
  // незаконченный микс: открываем раздел «Микс», там кнопка «Продолжить»
  const p = me();
  if (p && p.run) UI.tab = 'mix';
  show();
  if (UPD_ON) {
    const was = updGet();
    if (was && was.to === BUILD) { updPut(null); afterSplash(() => setTimeout(() => toast('Приложение обновлено'), 300)); }
    if (/[?&]v=/.test(location.search) && history.replaceState) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* не страшно */ } }
    setTimeout(() => updCheck(true), 1500);
    setInterval(() => { if (document.visibilityState === 'visible') updCheck(); }, 600000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') updCheck(true); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) updCheck(true); });
    window.addEventListener('online', () => updCheck(true));
  }
  if ('serviceWorker' in navigator && /^https:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* без офлайна */ }); });
  }
  if (saveFail) afterSplash(() => toast('Не получается сохранять прогресс: возможно, включён частный режим браузера', 6000));
}
// для проверок (tools/check.js)
window.__app = { get build() { return BUILD; }, get on() { return UPD_ON; }, get found() { return updNew; }, check: () => updCheck(true), busy: isBusy, splashGone: () => splashGone, ui: UI, me, db: () => DB, seed: (n) => seedRnd(n) };
window.__upd = window.__app;
boot();
