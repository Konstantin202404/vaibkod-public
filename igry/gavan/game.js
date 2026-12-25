'use strict';

const KEY_SAVE = 'gavan_save_v1';
const KEY_SOUND = 'sb_sound';
const LEGEND_GOAL = 1e9;
const RAID_SAIL_MS = 20000;
const RAID_CD_MS = 60000;

const SHIPS = [
  { name: 'Шхуна «Ласточка»', base: 0.6, cost: 20, masts: 1 },
  { name: 'Бриг «Весёлый Роджер»', base: 2.5, cost: 150, masts: 2 },
  { name: 'Каравелла «Заря»', base: 10, cost: 1600, masts: 2 },
  { name: 'Галеон «Золотой рассвет»', base: 50, cost: 18000, masts: 3, dub: 0.05 },
  { name: 'Фрегат-призрак «Полночь»', base: 260, cost: 240000, masts: 3 },
  { name: 'Летучий голландец', base: 1400, cost: 3200000, masts: 4 },
  { name: 'Эскадра Грома', base: 8000, cost: 45000000, masts: 5 }
];

const CAPTAINS = [
  { name: 'Весельчак Сэм', cost: 500 },
  { name: 'Рыжая Мэри', cost: 5000 },
  { name: 'Старый Пью', cost: 50000 },
  { name: 'Энн Бонни', cost: 500000 },
  { name: 'Капитан Флинт', cost: 5000000 },
  { name: 'Генри Морган', cost: 50000000 },
  { name: 'Уильям Кидд', cost: 500000000 },
  { name: 'Чёрная Борода', cost: 5000000000 }
];

const CHEST = [
  { id: 'flag', name: 'Грозовый флаг', desc: '+25% ко всему флоту', base: 20, max: 10, growth: 2.2 },
  { id: 'star', name: 'Верная звезда', desc: 'Оффлайн-доход до 12 часов', base: 40, max: 1, growth: 1 },
  { id: 'hull', name: 'Крепкий корпус', desc: 'Потери в шторме −50%', base: 30, max: 1, growth: 1 },
  { id: 'map', name: 'Карта сокровищ', desc: '+10% к шансу успеха рейда', base: 50, max: 2, growth: 2 },
  { id: 'rom', name: 'Ящик рома', desc: 'Рейды приносят +50% золота', base: 80, max: 2, growth: 2 }
];

const ACH = [
  { id: 'first', name: 'Первая монета', check: s => s.earnedAll >= 1 },
  { id: 'k1', name: '1 000 золота', check: s => s.earnedAll >= 1000 },
  { id: 'k100', name: '100 000 золота', check: s => s.earnedAll >= 100000 },
  { id: 'm1', name: 'Миллионер гавани', check: s => s.earnedAll >= 1e6 },
  { id: 'b1', name: 'Миллиард за эпоху', check: s => s.earned >= 1e9 },
  { id: 'fleet50', name: 'Флот из 50 парусов', check: s => s.ships.reduce((a, c) => a + c, 0) >= 50 },
  { id: 'galeon10', name: 'Эскадра галеонов', check: s => s.ships[3] >= 10 },
  { id: 'raids25', name: '25 штормов покорено', check: s => s.raidsWinAll >= 25 },
  { id: 'raidM1', name: 'Миллион из шторма', check: s => s.raidGoldAll >= 1e6 },
  { id: 'epoch1', name: 'Эпоха закрыта', check: s => s.epochs >= 1 },
  { id: 'epoch3', name: 'Три эпохи славы', check: s => s.epochs >= 3 },
  { id: 'dub100', name: '100 дублонов в сундуке', check: s => s.dubAll >= 100 },
  { id: 'legend', name: 'Сундук Дейви Джонса', check: s => s.legendDone },
  { id: 'night', name: 'Ночной абордаж', check: s => s.nightFlag }
];

function shipIcon(masts) {
  let sails = '';
  const xs = [1, 0.62, 0.38, 0.82, 0.24].slice(0, masts);
  const heights = [26, 20, 16, 14, 12];
  xs.forEach((k, i) => {
    const x = 6 + k * 30;
    const w = 15 - i * 0.8;
    const h = heights[i] || 12;
    sails += '<path d="M' + x + ' ' + (64 - h) + ' h' + w + ' v' + h + ' l-' + w + ' -3 z" fill="#f2ead8" stroke="#b8ad92" stroke-width=".8"/>';
    sails += '<rect x="' + (x - 1) + '" y="' + (34 - h) + '" width="1.6" height="' + (h + 34) + '" fill="#5d3a1a"/>';
  });
  return '<svg viewBox="0 0 44 44"><path d="M6 34 h32 l-4 7 h-24 z" fill="#7a4a22" stroke="#3a2210" stroke-width="1.2"/>' + sails + '<path d="M8 42 Q13 40 18 42 T28 42 T38 42" fill="none" stroke="#2e6e8e" stroke-width="1.6"/></svg>';
}

const ICONS = {
  tavern: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 8h8v6a4 4 0 0 1-8 0z" fill="currentColor" opacity=".25"/><path d="M12 9h6v4a3 3 0 0 1-6 0"/><path d="M6 21h9"/><path d="M9 5V3M12 5V3.5"/></svg>',
  chest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="9" width="16" height="10" rx="2" fill="currentColor" opacity=".25"/><path d="M4 12h16"/><path d="M4 9c0-3 3.6-5 8-5s8 2 8 5"/><rect x="10.6" y="11" width="2.8" height="3.4" rx=".8"/></svg>',
  raid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M13 2 6 13h4l-1 9 7-11h-4z" fill="currentColor" opacity=".35"/><path d="M13 2 6 13h4l-1 9 7-11h-4z"/></svg>'
};

const shipZone = document.getElementById('shipZone');
const pGold = document.getElementById('pGold');
const pGps = document.getElementById('pGps');
const pEpoch = document.getElementById('pEpoch');
const pStars = document.getElementById('pStars');
const epochInfo = document.getElementById('epochInfo');
const legendFill = document.getElementById('legendFill');
const prestigeBtn = document.getElementById('prestigeBtn');
const raidBtn = document.getElementById('raidBtn');
const raidFill = document.getElementById('raidFill');
const raidStatus = document.getElementById('raidStatus');
const tabsEl = document.getElementById('tabs');
const shopTools = document.getElementById('shopTools');
const buy1Btn = document.getElementById('buy1Btn');
const buy10Btn = document.getElementById('buy10Btn');
const shopList = document.getElementById('shopList');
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
let tab = 'ships';
let buyAmount = 1;
let paused = false;
let soundOn = lsGet(KEY_SOUND, '1') === '1';
let actx = null;
let noiseBuf = null;
let buffUntil = 0;
let clickTimes = [];
let raidSailing = false;
let raidEnd = 0;
let raidCd = 0;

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

function fmt(v) {
  if (!isFinite(v)) return '∞';
  if (v < 1000) return v % 1 === 0 ? String(Math.floor(v)) : v.toFixed(1);
  const units = ['К', 'М', 'Б', 'Т', 'Кв', 'Кн', 'Сх'];
  let i = -1;
  let x = v;
  while (x >= 1000 && i < units.length - 1) {
    x /= 1000;
    i++;
  }
  return (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)) + units[i];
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

function noise(dur, freq, vol, delay = 0, type = 'lowpass') {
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

const sfx = {
  tap() {
    tone(700, 0.05, 'triangle', 0.14, 0, 520);
    noise(0.04, 2000, 0.08, 0, 'highpass');
  },
  crit() {
    tone(140, 0.2, 'sawtooth', 0.24, 0, 55);
    noise(0.18, 800, 0.3);
    tone(740, 0.1, 'sine', 0.18, 0.05);
  },
  buy() {
    tone(392, 0.08, 'square', 0.14);
    tone(523, 0.1, 'square', 0.14, 0.08);
  },
  deny() {
    tone(150, 0.1, 'square', 0.14, 0, 100);
  },
  combo() {
    tone(440, 0.09, 'square', 0.16);
    tone(587, 0.09, 'square', 0.16, 0.07);
    tone(698, 0.12, 'square', 0.16, 0.14);
  },
  sail() {
    tone(220, 0.3, 'sine', 0.16, 0, 330);
    noise(0.5, 500, 0.2);
  },
  win() {
    [523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.14, 'sine', 0.2, i * 0.09));
    noise(0.3, 2500, 0.1, 0.2, 'highpass');
  },
  storm() {
    noise(0.8, 300, 0.5);
    tone(80, 0.5, 'sawtooth', 0.3, 0.05, 40);
  },
  ach() {
    tone(784, 0.1, 'sine', 0.2);
    tone(1046.5, 0.16, 'sine', 0.2, 0.1);
  },
  prestige() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, 'sine', 0.2, i * 0.09));
  },
  legend() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.22, 'sine', 0.2, i * 0.13));
  }
};

function defaultState() {
  const now = Date.now();
  return {
    v: 1,
    started: false,
    gold: 0,
    earned: 0,
    earnedAll: 0,
    dub: 0,
    dubAll: 0,
    stars: 0,
    epochs: 1,
    ships: SHIPS.map(() => 0),
    caps: CAPTAINS.map(() => false),
    chest: { flag: 0, star: 0, hull: 0, map: 0, rom: 0 },
    ach: {},
    clicksAll: 0,
    critsAll: 0,
    combosAll: 0,
    raidsAll: 0,
    raidsWinAll: 0,
    raidGoldAll: 0,
    legendDone: false,
    nightFlag: false,
    lastTick: now
  };
}

function load() {
  try {
    const d = JSON.parse(lsGet(KEY_SAVE, 'null'));
    if (d && d.v === 1 && Array.isArray(d.ships) && d.ships.length === SHIPS.length) {
      return Object.assign(defaultState(), d);
    }
  } catch (e) {}
  return null;
}

function save(showLabel) {
  if (!S) return;
  lsSet(KEY_SAVE, JSON.stringify(S));
  if (showLabel) {
    const t = new Date();
    savedAt.textContent = 'Сохранено: ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
  }
}

function achCount() {
  return Object.keys(S.ach).length;
}

function shipMult(count) {
  return (count >= 10 ? 2 : 1) * (count >= 25 ? 2 : 1);
}

function capsCount() {
  return S.caps.filter(Boolean).length;
}

function globalMult() {
  return (1 + 0.02 * S.stars) * (1 + 0.01 * achCount()) * (1 + 0.15 * capsCount()) * (1 + 0.25 * S.chest.flag);
}

function gps() {
  let total = 0;
  SHIPS.forEach((sh, i) => {
    total += sh.base * S.ships[i] * shipMult(S.ships[i]);
  });
  return total * globalMult();
}

function dubRate() {
  return SHIPS[3].dub * S.ships[3] * shipMult(S.ships[3]) * globalMult();
}

function successChance() {
  return 0.6 + 0.1 * S.chest.map;
}

function raidLossMult() {
  return S.chest.hull ? 0.5 : 1;
}

function raidWinMult() {
  return S.chest.rom ? 1.5 : 1;
}

function doClick(e) {
  if (!S || !S.started) return;
  initAudio();
  const now = Date.now();
  S.clicksAll++;
  let power = 1;
  const buff = now < buffUntil ? 2 : 1;
  power *= buff;
  let crit = false;
  if (Math.random() < 0.05) {
    crit = true;
    power *= 7;
    S.critsAll++;
    sfx.crit();
  } else {
    sfx.tap();
  }
  S.gold += power;
  S.earned += power;
  S.earnedAll += power;

  clickTimes.push(now);
  clickTimes = clickTimes.filter(t => now - t < 2000);
  if (clickTimes.length >= 5 && now >= buffUntil) {
    buffUntil = now + 10000;
    S.combosAll++;
    sfx.combo();
    toast('Абордаж! Клик ×2 на 10 секунд');
  }

  const rect = shipZone.getBoundingClientRect();
  const x = e && e.clientX ? e.clientX : rect.left + rect.width / 2;
  const y = e && e.clientY ? e.clientY : rect.top + rect.height / 2;
  floatText('+' + power, x, y - 12, crit ? 'crit' : '');
  if (crit) {
    floatText('Золотой шквал ×7!', x, y - 44, 'crit');
    sparks(x, y, '#ffd76a', 12);
  } else {
    sparks(x, y, '#e8b13a', 4);
  }
  updateHUD();
}

function startRaid() {
  if (!S || !S.started) return;
  const now = Date.now();
  if (raidSailing || now < raidCd) {
    sfx.deny();
    return;
  }
  initAudio();
  raidSailing = true;
  raidEnd = now + RAID_SAIL_MS;
  sfx.sail();
  updateRaidUI();
}

function resolveRaid(forcedWin) {
  raidSailing = false;
  const now = Date.now();
  raidCd = now + RAID_CD_MS;
  S.raidsAll++;
  const win = forcedWin !== undefined ? forcedWin : Math.random() < successChance();
  if (win) {
    const gain = gps() * 180 * raidWinMult();
    S.gold += gain;
    S.earned += gain;
    S.earnedAll += gain;
    S.raidsWinAll++;
    S.raidGoldAll += gain;
    const dubs = 2 + rand(3);
    S.dub += dubs;
    S.dubAll += dubs;
    sfx.win();
    const rect = shipZone.getBoundingClientRect();
    sparks(rect.left + rect.width / 2, rect.top + rect.height / 2, '#ffd76a', 16);
    floatText('+' + fmt(gain), rect.left + rect.width / 2, rect.top + rect.height / 2, 'crit');
    toast('Шторм пройден! +' + fmt(gain) + ' золота · +' + dubs + ' дублонов');
  } else {
    const loss = gps() * 60 * raidLossMult();
    S.gold = Math.max(0, S.gold - loss);
    sfx.storm();
    toast('Шторм потрепал флот: −' + fmt(loss) + ' золота');
  }
  save(true);
  updateHUD();
  updateRaidUI();
  renderTab();
}

function updateRaidUI() {
  const now = Date.now();
  if (raidSailing) {
    const left = Math.max(0, raidEnd - now);
    raidFill.style.width = (100 - left / RAID_SAIL_MS * 100) + '%';
    raidStatus.textContent = 'Флот в шторме... ' + Math.ceil(left / 1000) + ' с';
    raidBtn.disabled = true;
    raidBtn.classList.add('sailing');
    raidBtn.textContent = 'Рейд идёт';
  } else if (now < raidCd) {
    const left = Math.ceil((raidCd - now) / 1000);
    raidFill.style.width = '0%';
    raidStatus.textContent = 'Флот чинится: ' + left + ' с до нового рейда';
    raidBtn.disabled = true;
    raidBtn.classList.add('cd');
    raidBtn.textContent = 'Ремонт флота';
  } else {
    raidFill.style.width = '0%';
    raidStatus.textContent = 'Флот готов · шанс успеха ' + Math.round(successChance() * 100) + '% · выигрыш ×' + Math.round(180 * raidWinMult()) + ' с добычи';
    raidBtn.disabled = false;
    raidBtn.classList.remove('sailing', 'cd');
    raidBtn.textContent = 'Рейд в Шторм';
  }
}

function buyShip(i) {
  if (!S || !S.started) return;
  const n = buyAmount;
  const cost = shipCost(i, n);
  if (S.gold < cost) {
    sfx.deny();
    return;
  }
  S.gold -= cost;
  S.ships[i] += n;
  sfx.buy();
  save(true);
  renderTab();
  updateHUD();
}

function shipCost(i, n) {
  const sh = SHIPS[i];
  const base = sh.cost * Math.pow(1.15, S.ships[i]);
  return base * (Math.pow(1.15, n) - 1) / 0.15;
}

function hireCaptain(i) {
  if (!S || !S.started) return;
  if (S.caps[i]) {
    sfx.deny();
    return;
  }
  const c = CAPTAINS[i].cost;
  if (S.gold < c) {
    sfx.deny();
    return;
  }
  S.gold -= c;
  S.caps[i] = true;
  sfx.buy();
  toast(CAPTAINS[i].name + ' — за штурвалом! Флот +15%');
  save(true);
  renderTab();
  updateHUD();
}

function buyChest(id) {
  if (!S || !S.started) return;
  const p = CHEST.find(x => x.id === id);
  if (!p) return;
  const lvl = S.chest[id];
  if (lvl >= p.max) {
    sfx.deny();
    return;
  }
  const cost = Math.round(p.base * Math.pow(p.growth, lvl));
  if (S.dub < cost) {
    sfx.deny();
    return;
  }
  S.dub -= cost;
  S.chest[id]++;
  sfx.buy();
  toast(p.name + ' — работает!');
  save(true);
  renderTab();
  updateHUD();
}

function starsGain() {
  if (S.earned < 1e6) return 0;
  return Math.max(1, Math.floor(Math.pow(S.earned / 1e6, 0.55)));
}

function doPrestige() {
  const gain = starsGain();
  if (gain < 1) {
    sfx.deny();
    return;
  }
  showInfo(
    'Зарыть клад эпохи №' + S.epochs + '?',
    'Золото, корабли, капитаны и сундук обнулятся.<br>Вы получите <b>+' + gain + ' славы</b>.<br>Сейчас: ' + S.stars + ' (+' + S.stars * 2 + '% ко всему флоту).',
    [
      { text: 'Зарыть клад', cls: 'primary', fn: () => {
        S.stars += gain;
        S.epochs++;
        S.gold = 0;
        S.earned = 0;
        S.dub = 0;
        S.ships = SHIPS.map(() => 0);
        S.caps = CAPTAINS.map(() => false);
        S.chest = { flag: 0, star: 0, hull: 0, map: 0, rom: 0 };
        buffUntil = 0;
        clickTimes = [];
        sfx.prestige();
        sparksCenter('#ffd76a', 22);
        toast('Клад зарыт! +' + gain + ' славы');
        save(true);
        hideOverlay();
        renderAll();
      } },
      { text: 'Позже', cls: '', fn: hideOverlay }
    ]
  );
}

function checkAchievements() {
  ACH.forEach(a => {
    if (!S.ach[a.id] && a.check(S)) {
      S.ach[a.id] = true;
      sfx.ach();
      toast('Достижение: «' + a.name + '» (+1% ко всему)');
      sparksCenter('#8ee8a3', 8);
      renderTab();
    }
  });
}

function checkLegend() {
  if (!S.legendDone && S.earned >= LEGEND_GOAL) {
    S.legendDone = true;
    sfx.legend();
    sparksCenter('#ffd76a', 30);
    showInfo(
      'Сундук Дейви Джонса!',
      'Легенда сбылась: <b>1 000 000 000</b> золота за эпоху №' + S.epochs + '.<br>Со дна поднялся сундук, полный вечного золота.<br>Твой флаг теперь виден во всех морях.<br><small>Свободный режим открыт — шторма ждут!</small>',
      [{ text: 'Продолжить путь', cls: 'primary', fn: hideOverlay }]
    );
    save(true);
  }
}

function sparksCenter(color, n) {
  const rect = shipZone.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div');
    s.className = 'spark';
    s.style.background = color;
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    document.body.appendChild(s);
    const a = Math.random() * Math.PI * 2;
    const dd = 60 + Math.random() * 120;
    s.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + (Math.cos(a) * dd) + 'px), calc(-50% + ' + (Math.sin(a) * dd) + 'px)) scale(.2)', opacity: 0 }
      ],
      { duration: 700 + rand(400), easing: 'cubic-bezier(.1,.7,.3,1)' }
    ).onfinish = () => s.remove();
  }
}

function sparks(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div');
    s.className = 'spark';
    s.style.background = color;
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    document.body.appendChild(s);
    const a = Math.random() * Math.PI * 2;
    const dd = 25 + Math.random() * 45;
    s.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + (Math.cos(a) * dd) + 'px), calc(-50% + ' + (Math.sin(a) * dd) + 'px)) scale(.2)', opacity: 0 }
      ],
      { duration: 450 + rand(250), easing: 'cubic-bezier(.1,.7,.3,1)' }
    ).onfinish = () => s.remove();
  }
}

function floatText(text, x, y, cls) {
  const f = document.createElement('div');
  f.className = 'float' + (cls ? ' ' + cls : '');
  f.textContent = text;
  f.style.left = x + 'px';
  f.style.top = y + 'px';
  document.body.appendChild(f);
  f.animate(
    [
      { transform: 'translate(-50%,-50%) scale(.7)', opacity: 0 },
      { transform: 'translate(-50%,-90%) scale(1)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%,-170%) scale(1)', opacity: 0 }
    ],
    { duration: 900 }
  ).onfinish = () => f.remove();
}

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.remove('show'), 3000);
}

function updateHUD() {
  pGold.textContent = fmt(S.gold);
  pGps.textContent = fmt(gps());
  pEpoch.textContent = S.epochs;
  pStars.textContent = S.stars + (S.stars * 2 ? ' (+' + S.stars * 2 + '%)' : '');
  const pct = clamp((S.earned / LEGEND_GOAL) * 100, 0, 100);
  legendFill.style.width = pct + '%';
  epochInfo.textContent = 'Эпоха №' + S.epochs + ' · до Сундука Дейви Джонса: ' + (pct < 1 ? pct.toFixed(2) : Math.round(pct)) + '%';
  const gain = starsGain();
  prestigeBtn.disabled = gain < 1;
  prestigeBtn.textContent = gain >= 1 ? 'Зарыть клад (+' + gain + ' славы)' : 'Зарыть клад';
  prestigeBtn.classList.toggle('ok', gain >= 1);
  if (S.legendDone) epochInfo.textContent = 'Эпоха №' + S.epochs + ' · Сундук поднят — шторма ждут!';
}

function renderTab() {
  [...tabsEl.children].forEach(b => b.classList.toggle('active', b.dataset.t === tab));
  shopTools.hidden = tab !== 'ships';
  if (tab === 'ships') renderShips();
  else if (tab === 'tavern') renderTavern();
  else if (tab === 'chest') renderChest();
  else renderAch();
}

function renderShips() {
  buy1Btn.classList.toggle('tab-cls', buyAmount === 1);
  buy10Btn.classList.toggle('tab-cls', buyAmount === 10);
  shopList.innerHTML = '';
  SHIPS.forEach((sh, i) => {
    const c = S.ships[i];
    const unlocked = c > 0 || S.earnedAll >= sh.cost * 0.4;
    const row = document.createElement('div');
    row.className = 'srow' + (unlocked ? '' : ' locked');
    const ic = document.createElement('div');
    ic.className = 'sicon';
    ic.innerHTML = shipIcon(sh.masts);
    row.appendChild(ic);
    const info = document.createElement('div');
    info.className = 'sinfo';
    const name = document.createElement('div');
    name.className = 'sname';
    name.textContent = unlocked ? sh.name : '?????';
    info.appendChild(name);
    const det = document.createElement('div');
    det.className = 'sdetail';
    if (unlocked) {
      const per = sh.base * shipMult(c) * globalMult();
      const next = c < 10 ? 10 : c < 25 ? 25 : null;
      det.innerHTML = 'В порту: ' + c + ' · даёт <b>' + fmt(per) + '/с</b>' + (sh.dub ? ' + дублоны' : '') + (next ? ' · ещё ' + (next - c) + ' до ×2' : '');
    } else {
      det.textContent = 'Откроется, когда накопите ' + fmt(sh.cost * 0.4) + ' золота';
    }
    info.appendChild(det);
    row.appendChild(info);
    const btn = document.createElement('button');
    btn.className = 'btn small buy';
    const cost = shipCost(i, buyAmount);
    btn.innerHTML = 'Купить ×' + buyAmount + ' <span class="cost">' + fmt(cost) + '</span>';
    btn.classList.toggle('ok', S.gold >= cost);
    btn.disabled = !unlocked;
    btn.addEventListener('click', () => buyShip(i));
    row.appendChild(btn);
    shopList.appendChild(row);
  });
}

function renderTavern() {
  shopList.innerHTML = '';
  CAPTAINS.forEach((c, i) => {
    const hired = S.caps[i];
    const row = document.createElement('div');
    row.className = 'srow' + (hired ? '' : (i === capsCount() || S.gold >= c.cost ? '' : ' locked'));
    const ic = document.createElement('div');
    ic.className = 'sicon';
    ic.innerHTML = ICONS.tavern;
    row.appendChild(ic);
    const info = document.createElement('div');
    info.className = 'sinfo';
    info.innerHTML = '<div class="sname ' + (hired ? 'ach-done' : '') + '">' + c.name + '</div><div class="sdetail">' + (hired ? 'За штурвалом · флот +15%' : '+15% ко всему флоту навсегда') + '</div>';
    row.appendChild(info);
    const btn = document.createElement('button');
    btn.className = 'btn small buy';
    if (hired) {
      btn.textContent = 'Нанят';
      btn.disabled = true;
    } else {
      btn.innerHTML = 'Нанять <span class="cost">' + fmt(c.cost) + '</span>';
      btn.classList.toggle('ok', S.gold >= c.cost);
      btn.addEventListener('click', () => hireCaptain(i));
    }
    row.appendChild(btn);
    shopList.appendChild(row);
  });
}

function renderChest() {
  shopList.innerHTML = '';
  CHEST.forEach(p => {
    const lvl = S.chest[p.id];
    const row = document.createElement('div');
    row.className = 'srow';
    const ic = document.createElement('div');
    ic.className = 'sicon';
    ic.innerHTML = ICONS.chest;
    row.appendChild(ic);
    const info = document.createElement('div');
    info.className = 'sinfo';
    info.innerHTML = '<div class="sname">' + p.name + ' <span style="font-weight:400;color:rgba(207,224,245,.6)">' + (p.max > 1 ? 'ур. ' + lvl + '/' + p.max : '') + '</span></div><div class="sdetail">' + p.desc + '</div>';
    row.appendChild(info);
    const btn = document.createElement('button');
    btn.className = 'btn small buy';
    if (lvl >= p.max) {
      btn.textContent = 'Готово';
      btn.disabled = true;
    } else {
      const cost = Math.round(p.base * Math.pow(p.growth, lvl));
      btn.innerHTML = 'Купить <span class="cost">' + cost + ' дублонов</span>';
      btn.classList.toggle('ok', S.dub >= cost);
      btn.addEventListener('click', () => buyChest(p.id));
    }
    row.appendChild(btn);
    shopList.appendChild(row);
  });
}

function renderAch() {
  shopList.innerHTML = '';
  ACH.forEach(a => {
    const row = document.createElement('div');
    row.className = 'srow';
    const info = document.createElement('div');
    info.className = 'sinfo';
    info.innerHTML = '<div class="sname ' + (S.ach[a.id] ? 'ach-done' : '') + '">' + (S.ach[a.id] ? '★ ' : '☆ ') + a.name + '</div>';
    row.appendChild(info);
    const st = document.createElement('div');
    st.className = 'sdetail ' + (S.ach[a.id] ? 'ach-done' : '');
    st.textContent = S.ach[a.id] ? '+1% ко всему' : 'не выполнено';
    st.style.flex = 'none';
    row.appendChild(st);
    shopList.appendChild(row);
  });
}

function updateHUDWrapper() {
  updateHUD();
  updateRaidUI();
}

function showMenu() {
  if (S && S.started) {
    menuSub.innerHTML = 'Гавань живёт: эпоха №' + S.epochs + ' · ' + fmt(S.gold) + ' золота<br>Слава: <b>' + S.stars + '</b> (+' + S.stars * 2 + '%) · Капитанов: ' + capsCount() + '/8 · Достижений: ' + achCount() + '/14' + (S.legendDone ? '<br><b>Сундук Дейви Джонса поднят!</b>' : '');
    menuActions.innerHTML = '';
    addMenuBtn('Продолжить', 'primary', () => {
      hideOverlay();
      initAudio();
    });
    addMenuBtn('Сохранить', '', () => {
      save(true);
      toast('Сохранено');
    });
    addMenuBtn('Новая гавань', '', askReset);
  } else {
    menuSub.innerHTML = 'Пролог.<br>Вам досталась дырявая шхуна и причал в рыбацкой деревне. Старая карта шепчет: «Клад получит тот, кто поднимет свой флаг над всеми морями». Начни с одной монеты.';
    menuActions.innerHTML = '';
    addMenuBtn('Поднять флаг', 'primary', () => {
      if (!S) S = defaultState();
      S.started = true;
      S.lastTick = Date.now();
      save(true);
      hideOverlay();
      initAudio();
      sfx.buy();
      renderAll();
    });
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

function askReset() {
  showInfo(
    'Новая гавань?',
    'Весь прогресс (включая славу и достижения) исчезнет навсегда.',
    [
      { text: 'Остаться', cls: 'primary', fn: hideOverlay },
      { text: 'Начать с нуля', cls: '', fn: () => {
        lsSet(KEY_SAVE, 'null');
        S = null;
        showMenu();
      } }
    ]
  );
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

const RULES_HTML =
  '<b>Тапай корабль</b> — волны приносят монеты. Золото — валюта для верфей и таверны.<br>' +
  'Каждый корабль ходит за золотом сам, <b>даже когда игра закрыта</b> (оффлайн до 8 часов).<br>' +
  'Каждый 10-й и 25-й корабль типа <b>удваивает</b> его добычу.<br>' +
  '<b>Таверна</b>: 8 легендарных капитанов, каждый +15% всему флоту.<br>' +
  '<b>Рейд в Шторм</b>: 20 секунд плавания — шанс 60% (растёт с Картой сокровищ) на выигрыш ~3 минут добычи и дублонов, иначе потеря минуты добычи. Раз в минуту.<br>' +
  '<b>Дублоны</b> тратятся в Сундуке: флаг, звезда, корпус, карта, ром.<br>' +
  '<b>Достижения</b>: каждое +1% ко всему.<br>' +
  '<b>Зарыть клад</b> (престиж): сброс эпохи, но слава +2% за звезду навсегда.<br>' +
  '<b>Цель эпохи</b>: 1 000 000 000 золота — поднять Сундук Дейви Джонса.';

shipZone.addEventListener('pointerdown', e => doClick(e));

raidBtn.addEventListener('click', startRaid);

tabsEl.addEventListener('click', e => {
  const b = e.target.closest('.tab');
  if (!b) return;
  initAudio();
  tab = b.dataset.t;
  renderTab();
});

buy1Btn.addEventListener('click', () => {
  buyAmount = 1;
  renderShips();
});
buy10Btn.addEventListener('click', () => {
  buyAmount = 10;
  renderShips();
});

prestigeBtn.addEventListener('click', () => {
  initAudio();
  doPrestige();
});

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

const ICON_MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>';
const ICON_HELP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
const ICON_SOUND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const ICON_SOUND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

menuBtn.innerHTML = ICON_MENU;
rulesBtn.innerHTML = ICON_HELP;

menuBtn.addEventListener('click', () => {
  showMenu();
});

rulesBtn.addEventListener('click', () => {
  showInfo('Как грабить мори', RULES_HTML, [{ text: 'Понятно', cls: 'primary', fn: hideOverlay }]);
});

function buildBubbles() {
  const wrap = document.getElementById('bubbles');
  for (let i = 0; i < 14; i++) {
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

function checkNight() {
  const h = new Date().getHours();
  if (h >= 0 && h < 5) S.nightFlag = true;
}

let lastFrame = 0;
let saveTimer = 0;
let achTimer = 0;

function frame(ts) {
  const dt = Math.min(0.1, (ts - lastFrame) / 1000 || 0);
  lastFrame = ts;
  const now = Date.now();
  if (S && S.started && !paused) {
    const rate = gps();
    const gain = rate * dt;
    S.gold += gain;
    S.earned += gain;
    S.earnedAll += gain;
    S.lastTick = now;
    const dz = dubRate() * dt;
    S.dub += dz;
    S.dubAll += dz;
    if (raidSailing && now >= raidEnd) resolveRaid();
    achTimer += dt;
    if (achTimer > 0.5) {
      achTimer = 0;
      checkAchievements();
      checkLegend();
      checkNight();
    }
    saveTimer += dt;
    if (saveTimer > 5) {
      saveTimer = 0;
      save(true);
    }
  }
  if (S && S.started) {
    updateHUD();
    updateRaidUI();
  }
  requestAnimationFrame(frame);
}

function renderAll() {
  updateHUD();
  updateRaidUI();
  renderTab();
}

function startFromSave() {
  S = load();
  let offlineShown = false;
  if (S && S.started) {
    const away = Date.now() - S.lastTick;
    const capHours = S.chest.star ? 12 : 8;
    const capped = Math.min(away, capHours * 3600e3);
    if (away > 60000 && gps() > 0) {
      const hours = capped / 3600e3;
      const gain = gps() * hours * 1800;
      const dz = dubRate() * hours * 1800;
      S.gold += gain;
      S.earned += gain;
      S.earnedAll += gain;
      S.dub += dz;
      S.dubAll += dz;
      offlineShown = true;
      showInfo(
        'Пока вас не было...',
        'Корабли ходили в море: <b>+' + fmt(gain) + '</b> золота' + (dz > 0 ? '<br>и +' + fmt(dz) + ' дублонов' : '') + '.<br><small>' + Math.min(48, Math.round(away / 60000)) + ' мин отсутствия' + (away > capped ? ' (учтено ' + capHours + ' ч)' : '') + '</small>',
        [{ text: 'Забрать', cls: 'primary', fn: () => {
          hideOverlay();
          initAudio();
          sfx.buy();
        } }]
      );
    }
    S.lastTick = Date.now();
    renderAll();
  } else {
    S = null;
  }
  if (!offlineShown) showMenu();
}

buildBubbles();
renderSoundIcon();
startFromSave();
requestAnimationFrame(frame);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && S) save();
});

window.PG = {
  state: () => (S ? JSON.parse(JSON.stringify(S)) : null),
  gps: () => (S ? gps() : 0),
  click: () => doClick(null),
  buy: (i, n) => {
    const old = buyAmount;
    buyAmount = n || 1;
    buyShip(i);
    buyAmount = old;
  },
  grant: n => {
    if (S) {
      S.gold += n;
      S.earned += n;
      S.earnedAll += n;
      updateHUD();
    }
  },
  grantDub: n => {
    if (S) {
      S.dub += n;
      S.dubAll += n;
      updateHUD();
    }
  },
  apply: h => {
    if (!S) return 0;
    const gain = gps() * h * 3600;
    S.gold += gain;
    S.earned += gain;
    S.earnedAll += gain;
    const dz = dubRate() * h * 3600;
    S.dub += dz;
    S.dubAll += dz;
    checkAchievements();
    checkLegend();
    updateHUD();
    return gain;
  },
  prestige: () => {
    const gain = starsGain();
    if (gain >= 1) {
      S.stars += gain;
      S.epochs++;
      S.gold = 0;
      S.earned = 0;
      S.dub = 0;
      S.ships = SHIPS.map(() => 0);
      S.caps = CAPTAINS.map(() => false);
      S.chest = { flag: 0, star: 0, hull: 0, map: 0, rom: 0 };
      updateHUD();
      renderTab();
      save(true);
    }
    return gain;
  },
  raid: win => resolveRaid(win),
  reset: () => {
    lsSet(KEY_SAVE, 'null');
    S = null;
    showMenu();
  },
  setLastTick: ms => {
    if (!S) return;
    paused = true;
    S.lastTick = ms;
    saveTimer = -1000;
    lsSet(KEY_SAVE, JSON.stringify(S));
  }
};