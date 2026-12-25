'use strict';

const KEY_SAVE_LEVEL = 'poryadok_v1';
const KEY_SOUND = 'sb_sound';

const ITEMS = {
  things: [
    'кружка', 'зарядка', 'ключи', 'шарф', 'книга', 'наушники', 'ножницы', 'свитер',
    'зонт', 'рюкзак', 'тапочки', 'ручка', 'расчёска', 'фонарик', 'батарейки',
    'скотч', 'перчатки', 'тетрадь', 'линейка', 'флешка', 'крем для рук', 'зеркальце',
    'термос', 'полотенце', 'чайник', 'лампочка', 'носки', 'зубная щётка', 'иголка',
    'косметичка', 'дождевик', 'термометр'
  ],
  papers: [
    'паспорт', 'счёт за свет', 'договор', 'полис', 'квитанция', 'справка',
    'инструкция', 'анкета', 'гарантийный талон', 'чек из магазина', 'отчёт',
    'заявление', 'диплом', 'билет на поезд', 'страховка', 'расписание',
    'сертификат', 'счёт за интернет', 'медицинская карта', 'водительские права',
    'декларация', 'выписка', 'накладная', 'доверенность', 'пропуск', 'абонемент',
    'рецепт от врача', 'приглашение'
  ],
  thoughts: [
    'а если опоздаю?', 'забыл ответить', 'надо позвонить маме', 'а вдруг не получится?',
    'вспомнить про зубного', 'что-то важное забыл...', 'а хватит ли денег?',
    'надо начать бегать', 'слишком много дел', 'а что они подумали?',
    'надо было сказать иначе', 'неотправленное письмо', 'бесконечные уведомления',
    'всё успеть', 'а вдруг заболею?', 'который час?', 'надо записаться к врачу',
    'починить кран', 'купить подарок', 'а вдруг замечание?', 'вернуть книгу другу',
    'полить цветы', 'а стоит ли вообще?', 'а вдруг забуду это?',
    'непонятно, кто звонил', 'найти время для себя', 'доделать сегодня',
    'вспомнить пароль', 'отписаться от рассылок', 'сравнить себя с другими'
  ]
};

const CAT_LABELS = { things: 'Вещи', papers: 'Документы', thoughts: 'Мысли' };
const CAT_ORDER = ['things', 'papers', 'thoughts'];

const chaosZone = document.getElementById('chaosZone');
const pLevel = document.getElementById('pLevel');
const pSorted = document.getElementById('pSorted');
const pTime = document.getElementById('pTime');
const menuSub = document.getElementById('menuSub');
const menuBtn = document.getElementById('menuBtn');
const rulesBtn = document.getElementById('rulesBtn');
const themeBtn = document.getElementById('themeBtn');
const soundBtn = document.getElementById('soundBtn');
const toastEl = document.getElementById('toast');
const overlayEl = document.getElementById('overlay');
const cardMenu = document.getElementById('cardMenu');
const cardInfo = document.getElementById('cardInfo');
const ciTitle = document.getElementById('ciTitle');
const ciSub = document.getElementById('ciSub');
const ciActions = document.getElementById('ciActions');
const boxes = [...document.querySelectorAll('.box')];
const counterEls = {
  things: document.getElementById('cnt-things'),
  papers: document.getElementById('cnt-papers'),
  thoughts: document.getElementById('cnt-thoughts')
};

let level = 1;
let chips = [];
let attempts = 0;
let firstTry = 0;
let levelStart = 0;
let timerId = null;
let completing = false;
let soundOn = lsGet(KEY_SOUND, '1') === '1';
let theme = lsGet('poryadok_theme', 'light');
let actx = null;
let noiseBuf = null;
let meta = lsGetJSON(KEY_SAVE_LEVEL, { level: 1, sortedTotal: 0, firstTry: 0, attempts: 0 });

function lsGet(k, d) {
  try {
    const v = localStorage.getItem(k);
    return v === null ? d : v;
  } catch (e) {
    return d;
  }
}

function lsSet(k, v) {
  try {
    localStorage.setItem(k, v);
  } catch (e) {}
}

function lsGetJSON(k, d) {
  try {
    return JSON.parse(lsGet(k, 'null')) || d;
  } catch (e) {
    return d;
  }
}

function rand(n) {
  return Math.floor(Math.random() * n);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

function itemsForLevel(lvl) {
  return Math.min(9 + (lvl - 1) * 3, 18);
}

function remainingFor(cat) {
  return chips.filter(c => !c.sorted && c.cat === cat).length;
}

function initAudio() {
  if (!actx) {
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {}
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

function tone(freq, dur, type, vol, delay, detune) {
  if (!soundOn || !actx) return;
  const t = actx.currentTime + delay;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.value = freq * detune;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(actx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur, freq, vol, delay, type) {
  if (!soundOn || !actx) return;
  if (!noiseBuf) {
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = actx.currentTime + delay;
  const src = actx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = actx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = actx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(actx.destination);
  src.start(t);
  src.stop(t + dur + 0.05);
}

function organicClick() {
  const d = 0.86 + Math.random() * 0.28;
  tone(172, 0.06, 'sine', 0.2, 0, d);
  noise(0.022, 1900, 0.14);
  tone(172 * d * 0.5, 0.04, 'sine', 0.08, 0.012);
}

function thud() {
  tone(92, 0.13, 'sine', 0.12);
  noise(0.05, 320, 0.07, 0, 'lowpass');
}

function pickup() {
  tone(430, 0.03, 'sine', 0.07);
}

function boxChime() {
  tone(392, 0.18, 'sine', 0.14);
  tone(494, 0.22, 'sine', 0.14, 0.12);
}

function chord() {
  [392, 494, 587, 784].forEach((f, i) => tone(f, 0.4, 'sine', 0.14, i * 0.14));
}

const ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M19.4 4.6l-1.8 1.8M6.4 17.6l-1.8 1.8"/></svg>';
const ICON_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>';

const ICON_MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>';
const ICON_HELP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
const ICON_SOUND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const ICON_SOUND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

function renderSoundIcon() {
  soundBtn.innerHTML = soundOn ? ICON_SOUND_ON : ICON_SOUND_OFF;
}

soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  lsSet(KEY_SOUND, soundOn ? '1' : '0');
  renderSoundIcon();
  initAudio();
  if (soundOn) tone(660, 0.08, 'sine', 0.2);
});

menuBtn.innerHTML = ICON_MENU;
rulesBtn.innerHTML = ICON_HELP;

menuBtn.addEventListener('click', () => {
  showMenu();
});

rulesBtn.addEventListener('click', () => {
  showInfo(
    'Как наводить порядок',
    'Раскладывайте карточки по трём коробкам: <b>Вещи</b> — предметы, <b>Документы</b> — паспорт, квитанции, договоры, <b>Мысли</b> — мелкие тревоги и незакрытые задачки.<br>' +
    'Перетаскивайте карточку мышью или пальцем и отпускайте над нужной коробкой.<br>' +
    'Спокойный «клик» подтверждает место. Ошибка — карточка просто вернётся: никаких штрафов.<br>' +
    'Уровень пройден, когда в зоне хаоса пусто. Каждый следующий уровень — чуть больше карточек.<br>' +
    'Дышите ровно. Порядок снаружи — порядок внутри.',
    [{ text: 'Понятно', cls: 'primary', fn: hideOverlay }]
  );
});

const RULES_HTML =
  'Раскладывайте карточки по трём коробкам: <b>Вещи</b> — предметы, <b>Документы</b> — паспорт, квитанции, договоры, <b>Мысли</b> — мелкие тревоги и незакрытые задачки.<br>' +
  'Перетаскивайте карточку мышью или пальцем и отпускайте над нужной коробкой.<br>' +
  'Спокойный «клик» подтверждает место. Ошибка — карточка просто вернётся: никаких штрафов.<br>' +
  'Уровень пройден, когда в зоне хаоса пусто. Каждый следующий уровень — чуть больше карточек.<br>' +
  'Дышите ровно. Порядок снаружи — порядок внутри.';

function buildLevel(lvl) {
  lvl = parseInt(lvl, 10);
  if (!isFinite(lvl) || lvl < 1) lvl = 1;
  level = lvl;
  pLevel.textContent = level;
  chaosZone.innerHTML = '';
  chips = [];
  attempts = 0;
  firstTry = 0;

  const total = itemsForLevel(lvl);
  const perCat = total / 3;
  const items = [];
  CAT_ORDER.forEach(cat => {
    const pool = shuffle(ITEMS[cat].slice());
    for (let k = 0; k < perCat; k++) items.push({ text: pool[k], cat });
  });
  shuffle(items);

  const cols = 4;
  const rows = Math.ceil(items.length / cols);
  const zoneW = chaosZone.clientWidth || 520;
  const zoneH = chaosZone.clientHeight || 380;
  const cellW = zoneW / cols;
  const cellH = zoneH / rows;
  const order = shuffle(items.map((_, i) => i));

  items.forEach((item, i) => {
    const cell = order[i];
    const cx = cell % cols;
    const cy = Math.floor(cell / cols);
    const x = cx * cellW + cellW / 2 - 60 + rand(Math.max(1, Math.floor(cellW - 124))) - 20;
    const y = cy * cellH + cellH / 2 - 22 + rand(Math.max(1, Math.floor(cellH - 62))) - 14;
    const rot = rand(21) - 10;
    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.textContent = item.text;
    chip.style.left = clamp(x, 4, Math.max(4, zoneW - 136)) + 'px';
    chip.style.top = clamp(y, 4, Math.max(4, zoneH - 72)) + 'px';
    chip.style.transform = 'rotate(' + rot + 'deg)';
    chip.dataset.rot = rot;
    chip.dataset.cat = item.cat;
    chaosZone.appendChild(chip);
    chips.push({ el: chip, cat: item.cat, attempts: 0, sorted: false, rot });
    attachDrag(chip);
  });

  renderBoxes();
  levelStart = Date.now();
  if (timerId) clearInterval(timerId);
  timerId = setInterval(() => {
    const sec = Math.floor((Date.now() - levelStart) / 1000);
    pTime.textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    if (chips.length && chips.every(c => c.sorted) && !overlayEl.classList.contains('show')) {
      levelComplete();
    }
  }, 1000);
  pTime.textContent = '0:00';
  updateHUD();
  chaosZone.classList.remove('settled');
}

function attachDrag(chip) {
  let sx = 0;
  let sy = 0;
  chip.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    chip.setPointerCapture(e.pointerId);
    chip.classList.add('dragging', 'chip-shadow');
    chip.dataset.sx = e.clientX;
    chip.dataset.sy = e.clientY;
    pickup();
  });
  chip.addEventListener('pointermove', e => {
    if (!chip.classList.contains('dragging')) return;
    const dx = e.clientX - +chip.dataset.sx;
    const dy = e.clientY - +chip.dataset.sy;
    chip.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + chip.dataset.rot + 'deg) scale(1.08)';
    highlightBox(e.clientX, e.clientY);
  });
  chip.addEventListener('pointerup', e => {
    if (!chip.classList.contains('dragging')) return;
    chip.classList.remove('dragging', 'chip-shadow');
    dropChip(chip, e.clientX, e.clientY);
  });
  chip.addEventListener('pointercancel', () => {
    chip.classList.remove('dragging', 'chip-shadow');
    returnChip(chip);
  });
}

function highlightBox(cx, cy) {
  boxes.forEach(box => {
    const r = box.getBoundingClientRect();
    box.classList.toggle('hover', cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom);
  });
}

function dropChip(chip, cx, cy) {
  let target = null;
  boxes.forEach(box => {
    const r = box.getBoundingClientRect();
    if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) target = box;
  });
  const data = chips.find(c => c.el === chip);
  boxes.forEach(box => box.classList.remove('hover'));
  if (target) {
    data.attempts++;
    attempts++;
    if (target.dataset.cat === data.cat) {
      data.sorted = true;
      if (data.attempts === 1) firstTry++;
      chip.classList.add('sorted');
      chip.style.transform = 'rotate(' + chip.dataset.rot + 'deg) scale(.35)';
      setTimeout(() => chip.remove(), 320);
      organicClick();
      target.classList.add('pulse');
      setTimeout(() => target.classList.remove('pulse'), 420);
      renderBoxes();
      updateHUD();
      if (chips.every(c => c.sorted)) {
        setTimeout(levelComplete, 700);
      }
      return;
    }
  }
  returnChip(chip);
  thud();
}

function findFreeSpot(w, h, skip) {
  const zoneW = chaosZone.clientWidth;
  const zoneH = chaosZone.clientHeight;
  for (let a = 0; a < 80; a++) {
    const x = 6 + rand(Math.max(1, zoneW - w - 12));
    const y = 6 + rand(Math.max(1, zoneH - h - 12));
    let ok = true;
    for (const c of chips) {
      if (c.sorted || c.el === skip) continue;
      const l = c.el.offsetLeft;
      const t = c.el.offsetTop;
      if (x < l + c.el.offsetWidth + 6 && x + w > l - 6 && y < t + c.el.offsetHeight + 6 && y + h > t - 6) {
        ok = false;
        break;
      }
    }
    if (ok) return { x, y };
  }
  return null;
}

function returnChip(chip) {
  const spot = findFreeSpot(chip.offsetWidth, chip.offsetHeight, chip);
  if (spot) {
    chip.style.left = spot.x + 'px';
    chip.style.top = spot.y + 'px';
  }
  chip.classList.add('settle');
  chip.style.transform = 'rotate(' + chip.dataset.rot + 'deg) scale(1)';
  setTimeout(() => {
    chip.classList.remove('settle');
  }, 280);
  thud();
}


function updateHUD() {
  const remaining = chips.filter(c => !c.sorted).length;
  pSorted.textContent = (chips.length - remaining) + '/' + chips.length;
}

function renderBoxes() {
  CAT_ORDER.forEach(cat => {
    const left = remainingFor(cat);
    counterEls[cat].textContent = left === 0 ? 'готово' : 'осталось ' + left;
    const box = boxes.find(b => b.dataset.cat === cat);
    box.classList.toggle('done', left === 0 && chips.length > 0);
  });
}

function levelComplete() {
  if (completing) return;
  completing = true;
  meta.level = level + 1;
  meta.sortedTotal += chips.length;
  meta.firstTry += firstTry;
  meta.attempts += attempts;
  lsSet(KEY_SAVE_LEVEL, JSON.stringify(meta));
  clearInterval(timerId);
  chord();
  showInfo(
    'Порядок восстановлен',
    '<span class="breath"></span>' +
    'Уровень ' + level + ' · ' + chips.length + ' предметов<br>Точность с первой попытки: ' +
    (attempts ? Math.round((firstTry / attempts) * 100) : 100) + '%<br>Время: ' + pTime.textContent,
    [
      { text: 'Следующий уровень', cls: 'primary', fn: () => {
        hideOverlay();
        buildLevel(meta.level);
        toast('Уровень ' + meta.level);
      } },
      { text: 'В меню', cls: '', fn: showMenu }
    ]
  );
  pLevel.textContent = meta.level;
}

function showMenu() {
  menuActions.innerHTML = '';
  if (meta.level > 1) {
    menuSub.innerHTML = 'Вы остановились на уровне <b>' + meta.level + '</b>.<br>Продолжайте раскладывать хаос по коробкам.';
    addMenuBtn('Продолжить (уровень ' + meta.level + ')', 'primary', () => {
      hideOverlay();
      buildLevel(meta.level);
    });
    addMenuBtn('Начать с первого', '', () => {
      meta.level = 1;
      lsSet(KEY_SAVE_LEVEL, JSON.stringify(meta));
      hideOverlay();
      buildLevel(1);
    });
  } else {
    menuSub.innerHTML = 'Раскладывайте хаос по коробкам: вещи, документы и «мысли» — мелкие тревоги, наконец, по полочкам. Спокойная сортировка без таймеров и штрафов.';
    addMenuBtn('Начать', 'primary', () => {
      hideOverlay();
      buildLevel(1);
    });
  }
  addMenuBtn('Правила', '', () => {
    showInfo('Как наводить порядок', RULES_HTML, [{ text: 'Понятно', cls: 'primary', fn: hideOverlay }]);
  });
  cardMenu.hidden = false;
  cardInfo.hidden = true;
  overlayEl.classList.add('show');
}

function addMenuBtn(text, cls, fn) {
  const b = document.createElement('button');
  b.className = 'btn small ' + cls;
  b.textContent = text;
  b.addEventListener('click', fn);
  menuActions.appendChild(b);
}

function showInfo(title, sub, buttons) {
  ciTitle.textContent = title;
  ciSub.innerHTML = sub;
  ciActions.innerHTML = '';
  buttons.forEach(b => {
    const el = document.createElement('button');
    el.className = 'btn small ' + b.cls;
    el.textContent = b.text;
    el.addEventListener('click', b.fn);
    ciActions.appendChild(el);
  });
  cardMenu.hidden = true;
  cardInfo.hidden = false;
  overlayEl.classList.add('show');
}

function hideOverlay() {
  overlayEl.classList.remove('show');
}

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.remove('show'), 2600);
}



function applyTheme() {
  document.body.classList.toggle('theme-dark', theme === 'dark');
  document.body.classList.toggle('theme-light', theme === 'light');
  renderThemeIcon();
}

function renderThemeIcon() {
  themeBtn.innerHTML = theme === 'light' ? ICON_MOON : ICON_SUN;
}

themeBtn.addEventListener('click', () => {
  theme = theme === 'light' ? 'dark' : 'light';
  lsSet('poryadok_theme', theme);
  applyTheme();
});
function buildDust() {
  const wrap = document.getElementById('dust');
  for (let i = 0; i < 16; i++) {
    const d = document.createElement('i');
    d.style.setProperty('--x', (Math.random() * 100) + 'vw');
    d.style.setProperty('--d', (10 + Math.random() * 12) + 's');
    d.style.setProperty('--delay', (-Math.random() * 20) + 's');
    d.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px');
    d.style.setProperty('--s', (2.5 + Math.random() * 5) + 'px');
    d.style.opacity = (0.2 + Math.random() * 0.35).toFixed(2);
    wrap.appendChild(d);
  }
}

buildDust();
applyTheme();
renderSoundIcon();
menuBtn.innerHTML = ICON_MENU;
rulesBtn.innerHTML = ICON_HELP;
showMenu();

window.NP = {
  state: () => ({
    level,
    chips: chips.map(c => ({ cat: c.cat, sorted: c.sorted, attempts: c.attempts })),
    remaining: chips.filter(c => !c.sorted).length,
    firstTry,
    attempts,
    meta: { ...meta }
  }),
  buildLevel: lvl => buildLevel(lvl)
};
