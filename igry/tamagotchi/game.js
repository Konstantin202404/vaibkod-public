'use strict';

const KEY = 'tama_save_v1';
const KEY_SOUND = 'sb_sound';
const HATCH_MS = 30000;
const STAGE_NAMES = ['Яйцо', 'Малыш', 'Подросток', 'Взрослый'];
const MOOD_NAMES = { happy: 'Счастлив', good: 'Доволен', ok: 'Нормально', sad: 'Грустит', sick: 'Болеет', sleep: 'Спит' };
const BODY_COLORS = { happy: '#7fd8e8', good: '#7fd8e8', ok: '#8fc3d8', sad: '#7ba7ba', sick: '#a9b8c6', sleep: '#9fc6d8' };
const MOUTHS = {
  happy: 'M94 132 Q110 146 126 132',
  good: 'M94 132 Q110 144 126 132',
  ok: 'M94 135 L126 135',
  sad: 'M94 142 Q110 132 126 142',
  sick: 'M94 140 Q106 134 110 140 Q114 146 126 138',
  sleep: 'M98 134 Q110 140 122 134',
  open: 'M100 134 Q110 150 120 134 Q110 156 100 134'
};

const petName = document.getElementById('petName');
const pillAge = document.getElementById('pillAge');
const pillMood = document.getElementById('pillMood');
const pillStage = document.getElementById('pillStage');
const bubble = document.getElementById('bubble');
const petWrap = document.getElementById('petWrap');
const petG = document.getElementById('petG');
const eggG = document.getElementById('eggG');
const bodyEl = document.getElementById('body');
const ears = document.querySelectorAll('.ear');
const eyesOpen = document.getElementById('eyesOpen');
const eyesClosed = document.getElementById('eyesClosed');
const mouthEl = document.getElementById('mouth');
const crest = document.getElementById('crest');
const zzz = document.getElementById('zzz');
const poopLayer = document.getElementById('poopLayer');
const fHunger = document.getElementById('fHunger');
const fEnergy = document.getElementById('fEnergy');
const fFun = document.getElementById('fFun');
const fHyg = document.getElementById('fHyg');
const feedBtn = document.getElementById('feedBtn');
const playBtn = document.getElementById('playBtn');
const washBtn = document.getElementById('washBtn');
const sleepBtn = document.getElementById('sleepBtn');
const cleanBtn = document.getElementById('cleanBtn');
const healBtn = document.getElementById('healBtn');
const saveFileBtn = document.getElementById('saveFileBtn');
const loadFileBtn = document.getElementById('loadFileBtn');
const fileInput = document.getElementById('fileInput');
const savedAt = document.getElementById('savedAt');
const overlayEl = document.getElementById('overlay');
const cardMenu = document.getElementById('cardMenu');
const cardInfo = document.getElementById('cardInfo');
const menuSub = document.getElementById('menuSub');
const menuActions = document.getElementById('menuActions');
const ciTitle = document.getElementById('ciTitle');
const ciSub = document.getElementById('ciSub');
const ciActions = document.getElementById('ciActions');
const soundBtn = document.getElementById('soundBtn');
const menuBtn = document.getElementById('menuBtn');
const rulesBtn = document.getElementById('rulesBtn');
const toastEl = document.getElementById('toast');

let S = null;
let soundOn = lsGet(KEY_SOUND, '1') === '1';
let actx = null;
let bubbleTimer = null;
let tempMouth = null;
let tempMouthTimer = null;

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

function rand(n) {
  return Math.floor(Math.random() * n);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function initAudio() {
  if (!actx) {
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {}
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

function tone(freq, dur = 0.12, type = 'sine', vol = 0.2, delay = 0, slideTo = 0) {
  if (!soundOn || !actx) return;
  const t = actx.currentTime + delay;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(actx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const sfx = {
  chirp() {
    tone(660, 0.09, 'sine', 0.2);
    tone(880, 0.1, 'sine', 0.2, 0.09);
  },
  yum() {
    tone(330, 0.07, 'square', 0.16);
    tone(392, 0.07, 'square', 0.16, 0.09);
    tone(523, 0.09, 'square', 0.16, 0.18);
  },
  squeak() {
    tone(980, 0.06, 'triangle', 0.2, 0, 1400);
    tone(1200, 0.06, 'triangle', 0.16, 0.08, 900);
  },
  sleep() {
    tone(392, 0.25, 'sine', 0.15, 0, 330);
    tone(330, 0.3, 'sine', 0.13, 0.26, 262);
  },
  wake() {
    tone(523, 0.1, 'sine', 0.2);
    tone(659, 0.1, 'sine', 0.2, 0.1);
    tone(784, 0.14, 'sine', 0.2, 0.2);
  },
  sad() {
    tone(330, 0.18, 'sine', 0.2, 0, 262);
    tone(262, 0.24, 'sine', 0.18, 0.18, 196);
  },
  evolve() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.16, 'sine', 0.2, i * 0.1));
  },
  hatch() {
    tone(700, 0.08, 'square', 0.18, 0, 500);
    tone(880, 0.1, 'square', 0.18, 0.1);
    tone(1174, 0.14, 'square', 0.16, 0.2);
  }
};

function defaultState(name) {
  const now = Date.now();
  return {
    v: 1,
    name,
    birthTs: now,
    hatchAt: now + HATCH_MS,
    hatched: false,
    lastTick: now,
    lastPoop: now,
    poopEvery: 45 + rand(40),
    lastPlay: 0,
    stats: { hunger: 82, energy: 92, fun: 85, hyg: 88 },
    sleeping: false,
    sick: false,
    sickGrace: 0,
    poops: []
  };
}

function load() {
  const raw = lsGet(KEY, 'null');
  try {
    const d = JSON.parse(raw);
    if (d && d.v === 1 && d.stats && d.birthTs) return d;
  } catch (e) {}
  return null;
}

function save(showLabel) {
  if (!S) return;
  S.lastTick = Date.now();
  lsSet(KEY, JSON.stringify(S));
  if (showLabel) {
    const t = new Date();
    savedAt.textContent = 'Сохранено: ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
  }
}

function stage() {
  if (!S.hatched) return 0;
  const age = Date.now() - S.birthTs;
  if (age < 3 * 3600e3) return 1;
  if (age < 12 * 3600e3) return 2;
  return 3;
}

function mood() {
  if (S.sick) return 'sick';
  if (S.sleeping) return 'sleep';
  const s = S.stats;
  const avg = (s.hunger + s.energy + s.fun + s.hyg) / 4;
  if (avg >= 75) return 'happy';
  if (avg >= 55) return 'good';
  if (avg >= 35) return 'ok';
  return 'sad';
}

function applyDecay(ms) {
  if (!S || !S.hatched) return;
  const h = ms / 3600e3;
  if (h <= 0) return;
  const s = S.stats;
  const poopN = S.poops.length;
  if (S.sleeping) {
    s.hunger = clamp(s.hunger - 4 * h, 4, 100);
    s.energy = clamp(s.energy + 38 * h, 0, 100);
    s.fun = clamp(s.fun - 3 * h, 4, 100);
    s.hyg = clamp(s.hyg - (4 + 5 * poopN) * h, 4, 100);
  } else {
    s.hunger = clamp(s.hunger - 10 * h, 4, 100);
    s.energy = clamp(s.energy - 7 * h, 0, 100);
    s.fun = clamp(s.fun - 8 * h, 4, 100);
    s.hyg = clamp(s.hyg - (5 + 8 * poopN) * h, 4, 100);
  }
  if (!S.sleeping && s.energy <= 4) {
    S.sleeping = true;
    bubbleShow('Хочу спать...', 3000);
    sfx.sleep();
    render();
  }
}

function tick() {
  if (!S) return;
  const now = Date.now();
  applyDecay(now - S.lastTick);
  S.lastTick = now;
  if (S.hatched) {
    poopCheck(now);
    sickCheck();
    evolveCheck(now);
  } else if (now >= S.hatchAt) {
    hatch();
  }
  render();
}

function poopCheck(now) {
  if (S.sleeping || S.poops.length >= 3) return;
  if (now - S.lastPoop > S.poopEvery * 60000) addPoop();
}

function addPoop() {
  if (!S || !S.hatched) return;
  S.poops.push(Date.now());
  S.lastPoop = Date.now();
  S.poopEvery = 45 + rand(40);
  sfx.squeak();
  bubbleShow('Оп-па!', 2400);
  jumpOnce();
  render();
  save();
}

function sickCheck() {
  if (S.sick) return;
  if (S.sickGrace && Date.now() < S.sickGrace) return;
  const s = S.stats;
  const avg = (s.hunger + s.energy + s.fun + s.hyg) / 4;
  const oldestPoop = S.poops.length ? Math.min(...S.poops) : 0;
  const poopStink = S.poops.length >= 3 && Date.now() - oldestPoop > 30 * 60000;
  if (avg < 18 || poopStink) {
    S.sick = true;
    sfx.sad();
    bubbleShow('Мне плохо...', 3200);
    render();
  }
}

function evolveCheck(now) {
  const st = stage();
  petWrap.classList.toggle('s1', st === 1);
  petWrap.classList.toggle('s2', st === 2);
  petWrap.classList.toggle('s3', st === 3);
  crest.style.display = st >= 2 ? '' : 'none';
}

function hatch() {
  S.hatched = true;
  eggG.style.display = 'none';
  petG.style.display = '';
  sfx.hatch();
  bubbleShow('Пи-пи-пи!', 3000);
  sparks(110, 120, 9, '#ffd76a', true);
  render();
  save(true);
}

function fmtAge() {
  const ms = Date.now() - S.birthTs;
  const min = Math.floor(ms / 60000);
  if (min < 60) return min + ' мин';
  const hh = Math.floor(min / 60);
  if (hh < 48) return hh + ' ч ' + (min % 60) + ' мин';
  return Math.floor(hh / 24) + ' д ' + (hh % 24) + ' ч';
}

function render() {
  if (!S) return;
  const m = mood();
  const st = stage();
  petName.textContent = S.name;
  pillAge.textContent = fmtAge();
  pillMood.textContent = MOOD_NAMES[m];
  pillStage.textContent = STAGE_NAMES[st];
  eggG.style.display = S.hatched ? 'none' : '';
  petG.style.display = S.hatched ? '' : 'none';
  petWrap.classList.toggle('sick-anim', S.sick);
  zzz.hidden = !S.sleeping;
  bodyEl.setAttribute('fill', BODY_COLORS[m]);
  ears.forEach(e => e.setAttribute('fill', BODY_COLORS[m]));
  eyesOpen.style.display = S.sleeping ? 'none' : '';
  eyesClosed.style.display = S.sleeping ? '' : 'none';
  mouthEl.setAttribute('d', tempMouth || MOUTHS[m]);
  setBar(fHunger, S.stats.hunger);
  setBar(fEnergy, S.stats.energy);
  setBar(fFun, S.stats.fun);
  setBar(fHyg, S.stats.hyg);
  sleepBtn.textContent = S.sleeping ? 'Разбудить' : 'Спать';
  [feedBtn, playBtn, washBtn].forEach(b => {
    b.disabled = S.sleeping || !S.hatched;
  });
  cleanBtn.hidden = S.poops.length === 0;
  healBtn.hidden = !S.sick;
  renderPoops();
}

function setBar(el, v) {
  el.style.width = clamp(v, 0, 100) + '%';
  el.classList.toggle('low', v < 25);
}

function renderPoops() {
  poopLayer.innerHTML = '';
  S.poops.forEach(() => {
    const d = document.createElement('div');
    d.className = 'poop';
    d.innerHTML = '<svg viewBox="0 0 26 26"><ellipse cx="13" cy="20" rx="9" ry="4.5" fill="#8a5a33"/><ellipse cx="13" cy="14" rx="6.5" ry="4" fill="#9c6b40"/><ellipse cx="13" cy="8.5" rx="4.4" ry="3.4" fill="#ab7a4d"/></svg>';
    poopLayer.appendChild(d);
  });
}

function bubbleShow(text, ms) {
  bubble.textContent = text;
  bubble.hidden = false;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => {
    bubble.hidden = true;
  }, ms || 2600);
}

function jumpOnce() {
  petWrap.classList.remove('jump');
  void petWrap.offsetWidth;
  petWrap.classList.add('jump');
  setTimeout(() => petWrap.classList.remove('jump'), 650);
}

function tempMouthSet(shape, ms) {
  tempMouth = shape;
  render();
  clearTimeout(tempMouthTimer);
  tempMouthTimer = setTimeout(() => {
    tempMouth = null;
    render();
  }, ms || 900);
}

function sparks(x, y, n, color, logical) {
  const scene = document.getElementById('petScene').getBoundingClientRect();
  const svg = document.getElementById('petSvg').getBoundingClientRect();
  const scale = svg.width / 220;
  const px = svg.left - scene.left + x * scale + scene.left * 0;
  const py = svg.top - scene.top + y * scale;
  const rect = document.getElementById('petScene').getBoundingClientRect();
  const sx = rect.left + (svg.left - rect.left) + x * scale;
  const sy = rect.top + (svg.top - rect.top) + y * scale;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div');
    s.className = 'spark';
    s.style.background = color;
    s.style.left = sx + 'px';
    s.style.top = sy + 'px';
    document.body.appendChild(s);
    const a = Math.random() * Math.PI * 2;
    const dd = 30 + Math.random() * 50;
    s.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + (Math.cos(a) * dd) + 'px), calc(-50% + ' + (Math.sin(a) * dd) + 'px)) scale(.2)', opacity: 0 }
      ],
      { duration: 500 + rand(300), easing: 'cubic-bezier(.1,.7,.3,1)' }
    ).onfinish = () => s.remove();
  }
  void logical;
}

const PHRASES = {
  happy: ['Я happiest! Ла-ла-ла!', 'Лучший день!', 'Обнимаю тебя!', 'Ещё поиграем?'],
  good: ['Всё отлично!', 'Скушно немножко...', 'Погладь меня!', 'Как дела у тебя?'],
  ok: ['Поесть бы...', 'Скучновато...', 'Чем займёмся?', 'Тут пыльно...'],
  sad: ['Мне грустно...', 'Я почти голодный...', 'Поболей меня вниманием...', 'Убери это...'],
  sick: ['Мне плохо...', 'Вызови доктора!', 'Чувствую себя ужасно...']
};

const RANDOM_LINES = {
  happy: ['Ты лучший друг!', 'Прыг-скок!', 'Ещё, ещё!'],
  good: ['Расскажи что-нибудь!', 'Хочу приключений!', 'Тут уютно.'],
  ok: ['Пора перекусить?', 'Что-то в глаз попало...', 'Может, помоемся?'],
  sad: ['Всё падает из лап...', 'Мне нужен уход...', 'Эй, я тут!'],
  sick: ['Позови доктора...', 'Мне нужно лекарство...']
};

function randomPhrase() {
  if (!S || !S.hatched || S.sleeping) return;
  if (Math.random() < 0.55) {
    const m = mood();
    const pool = S.sick ? PHRASES.sick : (PHRASES[m] || RANDOM_LINES[m]);
    bubbleShow(pool[rand(pool.length)], 2600);
  }
}

function feed() {
  if (!S || !S.hatched || S.sleeping) return;
  if (S.stats.hunger >= 92) {
    bubbleShow('Я сыт!', 2200);
    return;
  }
  S.stats.hunger = clamp(S.stats.hunger + 30, 0, 100);
  S.stats.hyg = clamp(S.stats.hyg - 5, 0, 100);
  tempMouthSet(MOUTHS.open, 900);
  jumpOnce();
  sfx.yum();
  bubbleShow(['Ням-ням!', 'Вкуснятина!', 'Спасибо!'][rand(3)], 2400);
  save(true);
  render();
}

function play() {
  if (!S || !S.hatched || S.sleeping) return;
  const now = Date.now();
  if (S.stats.energy < 15) {
    bubbleShow('Я слишком устал...', 2400);
    sfx.sad();
    return;
  }
  if (now - S.lastPlay < 12000) {
    bubbleShow('Ещё не отдышался!', 2200);
    return;
  }
  S.lastPlay = now;
  S.stats.fun = clamp(S.stats.fun + 25, 0, 100);
  S.stats.energy = clamp(S.stats.energy - 12, 0, 100);
  S.stats.hunger = clamp(S.stats.hunger - 3, 0, 100);
  jumpOnce();
  setTimeout(jumpOnce, 300);
  sfx.chirp();
  sparks(110, 90, 7, '#c9a9ff', true);
  bubbleShow(['Ура!', 'Весело!', 'Ещё! Ещё!'][rand(3)], 2400);
  save(true);
  render();
}

function wash() {
  if (!S || !S.hatched || S.sleeping) return;
  S.stats.hyg = 100;
  S.stats.fun = clamp(S.stats.fun - 8, 0, 100);
  sfx.squeak();
  sparks(110, 150, 8, '#8ee8a3', true);
  bubbleShow(['Чистенький!', 'Блестюка!', 'Как свежо!'][rand(3)], 2400);
  save(true);
  render();
}

function clean() {
  if (!S || !S.poops.length) return;
  S.poops = [];
  S.lastPoop = Date.now();
  S.stats.hyg = clamp(S.stats.hyg + 6, 0, 100);
  sfx.squeak();
  bubbleShow('Спасибо, что убрал!', 2400);
  save(true);
  render();
}

function sleepToggle() {
  if (!S || !S.hatched) return;
  S.sleeping = !S.sleeping;
  if (S.sleeping) {
    sfx.sleep();
    bubbleShow('Спокойной ночи...', 2600);
  } else {
    sfx.wake();
    bubbleShow('Доброе утро!', 2600);
    jumpOnce();
  }
  save(true);
  render();
}

function heal() {
  if (!S || !S.sick) return;
  S.sick = false;
  S.sickGrace = Date.now() + 60 * 60000;
  ['hunger', 'energy', 'fun', 'hyg'].forEach(k => {
    S.stats[k] = clamp(S.stats[k] + 12, 0, 100);
  });
  sfx.chirp();
  sparks(110, 110, 8, '#8ee8a3', true);
  bubbleShow('Спасибо, доктор!', 2800);
  save(true);
  render();
}

function createPet(name) {
  const n = (name || 'Пухли').trim().slice(0, 12) || 'Пухли';
  S = defaultState(n);
  save(true);
  hideOverlay();
  render();
  sfx.hatch();
  bubbleShow('Яйцо появилось!', 3000);
}

function showMenu() {
  if (S) {
    menuSub.innerHTML = 'Питомец: <b>' + S.name + '</b> · ' + STAGE_NAMES[stage()] + ' · ' + fmtAge() +
      '<br>Маленький друг ждёт тебя!';
    menuActions.innerHTML = '';
    addMenuBtn('Продолжить', 'primary', () => {
      hideOverlay();
      render();
      bubbleShow('С возвращением!', 2600);
    });
    addMenuBtn('Сохранить в файл', '', exportSave);
    addMenuBtn('Начать заново', '', askReset);
  } else {
    menuSub.innerHTML = 'Заведи себе цифрового питомца!<br>Он растёт, ест, играет, спит и живёт своей жизнью, даже когда игра закрыта.';
    menuActions.innerHTML = '';
    const input = document.createElement('input');
    input.className = 'name-input';
    input.maxLength = 12;
    input.placeholder = 'Как назовём?';
    input.value = 'Пухли';
    menuActions.appendChild(input);
    addMenuBtn('Создать питомца', 'primary', () => createPet(input.value));
  }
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

function hideOverlay() {
  overlayEl.classList.remove('show');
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

function askReset() {
  showInfo(
    'Начать заново?',
    'Питомец <b>' + S.name + '</b> исчезнет навсегда. Сначала можно сохранить его в файл!',
    [
      { text: 'Остаться', cls: 'primary', fn: hideOverlay },
      { text: 'Сохранить в файл', cls: '', fn: exportSave },
      { text: 'Точно заново', cls: '', fn: reset }
    ]
  );
}

function reset() {
  try {
    localStorage.removeItem(KEY);
  } catch (e) {}
  S = null;
  showMenu();
}

function exportSave() {
  if (!S) return;
  const data = JSON.stringify(S, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tamagotchi-save.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Сохранение записано в файл tamagotchi-save.json');
}

function validSave(d) {
  return d && d.v === 1 && d.name && d.birthTs && d.stats &&
    typeof d.stats.hunger === 'number' && typeof d.stats.energy === 'number' &&
    typeof d.stats.fun === 'number' && typeof d.stats.hyg === 'number';
}

function importData(d) {
  S = d;
  S.lastTick = Date.now();
  applyDecay(0);
  save(true);
  render();
  toast('Питомец «' + S.name + '» загружен из файла');
  hideOverlay();
}

loadFileBtn.addEventListener('click', () => {
  initAudio();
  fileInput.value = '';
  fileInput.click();
});

fileInput.addEventListener('change', () => {
  const f = fileInput.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const d = JSON.parse(String(reader.result));
      if (validSave(d)) {
        importData(d);
        sfx.chirp();
      } else {
        toast('Файл не похож на сохранение питомца');
      }
    } catch (e) {
      toast('Не удалось прочитать файл');
    }
  };
  reader.readAsText(f);
});

saveFileBtn.addEventListener('click', () => {
  initAudio();
  if (!S) {
    toast('Сначала создайте питомца');
    return;
  }
  exportSave();
});

feedBtn.addEventListener('click', () => {
  initAudio();
  feed();
});
playBtn.addEventListener('click', () => {
  initAudio();
  play();
});
washBtn.addEventListener('click', () => {
  initAudio();
  wash();
});
sleepBtn.addEventListener('click', () => {
  initAudio();
  sleepToggle();
});
cleanBtn.addEventListener('click', () => {
  initAudio();
  clean();
});
healBtn.addEventListener('click', () => {
  initAudio();
  heal();
});

petWrap.addEventListener('click', () => {
  if (!S || !S.hatched || S.sleeping) return;
  initAudio();
  sfx.chirp();
  jumpOnce();
  bubbleShow(['Пи!', 'Хи-хи!', 'Ты тут?', 'Ла-ла-ла!'][rand(4)], 1800);
});

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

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
  initAudio();
  showMenu();
});

rulesBtn.addEventListener('click', () => {
  initAudio();
  showInfo(
    'Как ухаживать',
    'У питомца 4 показателя: сытость, энергия, веселье и чистота — они падают со временем, даже когда игра закрыта.<br>' +
    '<b>Кормить</b> — сытость, <b>Играть</b> — веселье (тратит энергию), <b>Мыть</b> — чистота, <b>Спать</b> — восстановить энергию.<br>' +
    'Иногда питомец делает свои дела — жмите <b>Убрать</b>. Плохой уход или брошенные «дела» — и он <b>заболеет</b>, тогда жмите <b>Лечить</b>.<br>' +
    'Он вырастает: Малыш → Подросток → Взрослый.<br>' +
    'Прогресс сохраняется автоматически, а кнопка <b>Сохранить в файл</b> записывает питомца в JSON-файл — его можно перенести на другое устройство кнопкой <b>Загрузить из файла</b>.',
    [{ text: 'Понятно', cls: 'primary', fn: hideOverlay }]
  );
});

function buildBubbles() {
  const wrap = document.getElementById('bubbles');
  for (let i = 0; i < 16; i++) {
    const b = document.createElement('i');
    b.style.setProperty('--x', (Math.random() * 100) + 'vw');
    b.style.setProperty('--d', (9 + Math.random() * 10) + 's');
    b.style.setProperty('--delay', (-Math.random() * 18) + 's');
    b.style.setProperty('--dx', (Math.random() * 50 - 25) + 'px');
    b.style.setProperty('--s', (3 + Math.random() * 6) + 'px');
    b.style.opacity = (0.25 + Math.random() * 0.4).toFixed(2);
    wrap.appendChild(b);
  }
}

setInterval(tick, 1000);
setInterval(save, 20000);
setInterval(randomPhrase, 30000);
setInterval(() => {
  if (!S || !S.hatched || S.sleeping || S.sick) return;
  if (eyesOpen.style.display !== 'none') {
    eyesOpen.style.display = 'none';
    eyesClosed.style.display = '';
    setTimeout(() => {
      if (S && !S.sleeping) {
        eyesOpen.style.display = '';
        eyesClosed.style.display = 'none';
      }
      render();
    }, 170);
  }
}, 3600);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) save();
});
window.addEventListener('beforeunload', () => save());

buildBubbles();
renderSoundIcon();
S = load();
if (S) {
  applyDecay(Math.min(48 * 3600e3, Date.now() - S.lastTick));
  S.lastTick = Date.now();
  render();
}
showMenu();
tick();

window.TG = {
  state: () => (S ? JSON.parse(JSON.stringify(S)) : null),
  apply: h => {
    if (!S) return;
    applyDecay(h * 3600e3);
    S.lastTick = Date.now();
    render();
  },
  poopNow: addPoop,
  hatch: hatch,
  sleepSet: b => {
    if (S) {
      S.sleeping = b;
      render();
    }
  },
  exportText: () => (S ? JSON.stringify(S) : ''),
  importText: t => {
    try {
      const d = JSON.parse(t);
      if (validSave(d)) {
        importData(d);
        return true;
      }
    } catch (e) {}
    return false;
  },
  reset: () => {
    reset();
  }
};