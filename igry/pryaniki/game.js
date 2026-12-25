'use strict';

const KEY_SAVE = 'pryaniki_save_v1';
const KEY_SOUND = 'sb_sound';
const LEGEND_GOAL = 1e9;

const GENS = [
  { name: 'Тесто-месилка', base: 0.5, cost: 15, icon: 'bowl' },
  { name: 'Пекарь-ученик', base: 2, cost: 120, icon: 'chef' },
  { name: 'Печь-каменка', base: 8, cost: 1300, icon: 'oven' },
  { name: 'Глазировочная линия', base: 45, cost: 14000, icon: 'brush', glaze: 0.05 },
  { name: 'Конвейер', base: 260, cost: 180000, icon: 'belt' },
  { name: 'Цех пряников-гигантов', base: 1400, cost: 2200000, icon: 'big' },
  { name: 'Шоколадный фонтан', base: 7800, cost: 28000000, icon: 'fountain' },
  { name: 'Автоматическая фабрика', base: 44000, cost: 360000000, icon: 'factory' },
  { name: 'Пряничный город', base: 260000, cost: 4600000000, icon: 'city' },
  { name: 'Портал на Пряничную Луну', base: 1600000, cost: 62000000000, icon: 'moon' }
];

const BAG_POWER = [1, 2, 3, 5, 8, 13, 25, 50, 120, 300, 500];
const BAG_COST = [50, 500, 5000, 25000, 100000, 500000, 2000000, 8000000, 30000000, 120000000];
const SYN_COST = [1000, 5000, 20000, 80000, 300000, 1000000, 4000000, 15000000, 50000000, 150000000, 500000000, 1500000000, 5000000000, 15000000000, 50000000000, 150000000000, 500000000000, 1500000000000, 5000000000000, 15000000000000];
const CRITC_COST = [10000, 30000, 90000, 270000, 800000, 2400000, 7000000, 20000000, 60000000, 180000000];
const CRITM_COST = [50000, 250000, 1200000, 6000000, 30000000];
const MAGIC = [
  { id: 'oven', name: 'Тёплая печь', desc: '+25% ко всем машинам', base: 20, max: 10, growth: 2.2 },
  { id: 'dream', name: 'Дух праздника', desc: 'Оффлайн-доход до 12 часов', base: 40, max: 1, growth: 1 },
  { id: 'roller', name: 'Счастливая скалка', desc: '+3% к шансу крита', base: 30, max: 2, growth: 2.5 },
  { id: 'book', name: 'Секретная книга', desc: '+1 звезда славы за следующую смену', base: 60, max: 1, growth: 1 }
];

const ACH = [
  { id: 'first', name: 'Первый пряник', check: s => s.earnedAll >= 1 },
  { id: 'k1', name: '1 000 пряников', check: s => s.earnedAll >= 1000 },
  { id: 'k100', name: '100 000 пряников', check: s => s.earnedAll >= 100000 },
  { id: 'm1', name: 'Миллионер', check: s => s.earnedAll >= 1e6 },
  { id: 'b1', name: 'Миллиардер смены', check: s => s.earned >= 1e9 },
  { id: 'each10', name: 'Полный комплект', check: s => s.gen.every(c => c >= 10) },
  { id: 'bakers50', name: 'Пекарня людей', check: s => s.gen[1] >= 50 },
  { id: 'clicks100', name: 'Сто быстрых тапов', check: s => s.clicksAll >= 100 },
  { id: 'crits25', name: 'Крит-мастер', check: s => s.critsAll >= 25 },
  { id: 'combo20', name: 'Горячие руки', check: s => s.combosAll >= 20 },
  { id: 'shift1', name: 'Первая смена закрыта', check: s => s.shifts >= 1 },
  { id: 'shift3', name: 'Ветеран смен', check: s => s.shifts >= 3 },
  { id: 'glaze200', name: 'Глазировщик', check: s => s.glazeAll >= 200 },
  { id: 'night', name: 'Ночь в пекарне', check: s => s.nightFlag },
  { id: 'legend', name: 'Легенда испечена', check: s => s.legendDone }
];

const ICONS = {
  bowl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 12h16a8 8 0 0 1-16 0z" fill="currentColor" opacity=".25"/><path d="M4 12h16"/><path d="M14 4l4 6"/></svg>',
  chef: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="6.5" r="3.4" fill="currentColor" opacity=".25"/><path d="M7 20v-4a5 5 0 0 1 10 0v4"/><path d="M9 6.5a2.6 2.6 0 1 1 6 0"/></svg>',
  oven: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="2.5" fill="currentColor" opacity=".25"/><circle cx="12" cy="13" r="3.6"/><path d="M4 8.5h16"/></svg>',
  brush: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v7"/><rect x="7.5" y="10" width="9" height="6" rx="2" fill="currentColor" opacity=".25"/><path d="M8 16v3M12 16v3M16 16v3"/></svg>',
  belt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="8" width="5" height="5" rx="1" fill="currentColor" opacity=".3"/><rect x="10" y="8" width="5" height="5" rx="1" fill="currentColor" opacity=".3"/><rect x="17" y="8" width="4" height="5" rx="1" fill="currentColor" opacity=".3"/><path d="M3 17h18"/><circle cx="7" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/></svg>',
  big: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="7.5" fill="currentColor" opacity=".25"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="10" r="1.3" fill="currentColor"/><circle cx="11" cy="15" r="1.3" fill="currentColor"/></svg>',
  fountain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 4v5"/><path d="M8 6c0 4 8 4 8 0" /><path d="M6 13c2-3 10-3 12 0"/><path d="M5 18h14"/><path d="M7 21h10"/></svg>',
  factory: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20V9l5 3V9l5 3V9l6 4v7z" fill="currentColor" opacity=".25"/><path d="M4 20V9l5 3V9l5 3V9l6 4v7"/><path d="M6 6V3h2v3"/></svg>',
  city: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="10" width="4.5" height="10" fill="currentColor" opacity=".3"/><rect x="10" y="6" width="4.5" height="14" fill="currentColor" opacity=".3"/><rect x="16" y="12" width="4" height="8" fill="currentColor" opacity=".3"/><path d="M6 13h.01M12 9h.01M12 13h.01M18 15h.01"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2.4" fill="currentColor" opacity=".5"/><path d="M19 5l1.2-1.2M4 19l1.2-1.2M19.5 19.5 18 18"/></svg>'
};

const cookieZone = document.getElementById('cookieZone');
const pGinger = document.getElementById('pGinger');
const pGps = document.getElementById('pGps');
const pShift = document.getElementById('pShift');
const pStars = document.getElementById('pStars');
const shiftInfo = document.getElementById('shiftInfo');
const legendFill = document.getElementById('legendFill');
const prestigeBtn = document.getElementById('prestigeBtn');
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
let tab = 'gens';
let buyAmount = 1;
let paused = false;
let soundOn = lsGet(KEY_SOUND, '1') === '1';
let actx = null;
let noiseBuf = null;
let buffUntil = 0;
let clickTimes = [];
let comboActive = false;
let lastClack = 0;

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
    tone(520, 0.05, 'triangle', 0.14, 0, 380);
    noise(0.04, 1600, 0.1, 0, 'highpass');
  },
  crit() {
    tone(180, 0.18, 'sawtooth', 0.25, 0, 60);
    noise(0.15, 900, 0.3);
    tone(660, 0.1, 'sine', 0.2, 0.05);
  },
  buy() {
    tone(392, 0.08, 'square', 0.14);
    tone(523, 0.1, 'square', 0.14, 0.08);
  },
  deny() {
    tone(150, 0.1, 'square', 0.14, 0, 100);
  },
  combo() {
    tone(523, 0.08, 'sine', 0.2);
    tone(659, 0.08, 'sine', 0.2, 0.07);
    tone(784, 0.12, 'sine', 0.2, 0.14);
  },
  ach() {
    tone(784, 0.1, 'sine', 0.2);
    tone(1046.5, 0.16, 'sine', 0.2, 0.1);
  },
  prestige() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, 'sine', 0.2, i * 0.09));
  },
  legend() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1046.5, 1318.5, 1568].forEach((f, i) => tone(f, 0.2, 'sine', 0.2, i * 0.12));
  }
};

function defaultState() {
  const now = Date.now();
  return {
    v: 1,
    ginger: 0,
    earned: 0,
    earnedAll: 0,
    glaze: 0,
    glazeAll: 0,
    stars: 0,
    shifts: 1,
    gen: GENS.map(() => 0),
    bag: 0,
    syn: 0,
    critC: 0,
    critM: 0,
    magic: { oven: 0, dream: 0, roller: 0, book: 0 },
    ach: {},
    clicksAll: 0,
    critsAll: 0,
    combosAll: 0,
    legendDone: false,
    nightFlag: false,
    lastTick: now
  };
}

function load() {
  try {
    const d = JSON.parse(lsGet(KEY_SAVE, 'null'));
    if (d && d.v === 1 && Array.isArray(d.gen) && d.gen.length === GENS.length) {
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

function genMult(count) {
  return (count >= 10 ? 2 : 1) * (count >= 25 ? 2 : 1);
}

function gps() {
  let total = 0;
  GENS.forEach((g, i) => {
    total += g.base * S.gen[i] * genMult(S.gen[i]);
  });
  return total * globalMult();
}

function glazeRate() {
  return GENS[3].glaze * S.gen[3] * genMult(S.gen[3]) * globalMult();
}

function globalMult() {
  return (1 + 0.02 * S.stars) * (1 + 0.01 * achCount()) * (1 + 0.25 * S.magic.oven);
}

function critChance() {
  return 0.05 + 0.01 * S.critC + (S.magic.roller ? 0.03 * S.magic.roller : 0);
}

function critMult() {
  return 7 + S.critM;
}

function clickPower() {
  const bagP = S.bag > 0 ? BAG_POWER[Math.min(S.bag, BAG_POWER.length - 1)] : 1;
  return bagP + (S.syn ? S.syn * 0.01 * gps() : 0);
}

function genCost(i, n) {
  const g = GENS[i];
  const c = S.gen[i];
  const base = g.cost * Math.pow(1.15, c);
  return base * (Math.pow(1.15, n) - 1) / 0.15;
}

function milestoneHint(i) {
  const c = S.gen[i];
  const next = c < 10 ? 10 : c < 25 ? 25 : null;
  if (!next) return null;
  return 'ещё ' + (next - c) + ' до ×2';
}

function doClick(e) {
  if (!S || !S.started) return;
  initAudio();
  const now = Date.now();
  S.clicksAll++;
  let power = clickPower();
  const buff = now < buffUntil ? 2 : 1;
  power *= buff;
  let crit = false;
  if (Math.random() < critChance()) {
    crit = true;
    power *= critMult();
    S.critsAll++;
    sfx.crit();
  } else {
    sfx.tap();
  }
  S.ginger += power;
  S.earned += power;
  S.earnedAll += power;

  clickTimes.push(now);
  clickTimes = clickTimes.filter(t => now - t < 2000);
  if (clickTimes.length >= 5 && now >= buffUntil) {
    buffUntil = now + 10000;
    S.combosAll++;
    sfx.combo();
    toast('Горячие руки! Клик ×2 на 10 секунд');
    cookieZone.classList.add('buffed');
    setTimeout(() => {
      if (Date.now() >= buffUntil) cookieZone.classList.remove('buffed');
    }, 10200);
  }

  const rect = cookieZone.getBoundingClientRect();
  const x = e && e.clientX ? e.clientX : rect.left + rect.width / 2;
  const y = e && e.clientY ? e.clientY : rect.top + rect.height / 2;
  floatText('+' + fmt(power), x, y - 12, crit ? 'crit' : '');
  if (crit) {
    floatText('КРИТ ×' + critMult() + '!', x, y - 44, 'crit');
    sparks(x, y, '#ff9b5e', 10);
    shakeCookie();
  } else {
    sparks(x, y, '#a76a33', 4);
  }
  updateHUD();
}

function shakeCookie() {
  cookieZone.classList.remove('shake');
  void cookieZone.offsetWidth;
  cookieZone.classList.add('shake');
  setTimeout(() => cookieZone.classList.remove('shake'), 400);
}

function buyGen(i) {
  if (!S || !S.started) return;
  const n = buyAmount;
  const cost = genCost(i, n);
  if (S.ginger < cost) {
    sfx.deny();
    return;
  }
  S.ginger -= cost;
  S.gen[i] += n;
  sfx.buy();
  save(true);
  renderTab();
  updateHUD();
}

function buyUpgrade(kind) {
  if (!S || !S.started) return;
  let cost = 0;
  if (kind === 'bag') {
    if (S.bag >= BAG_COST.length) return;
    cost = BAG_COST[S.bag];
  } else if (kind === 'syn') {
    if (S.syn >= SYN_COST.length) return;
    cost = SYN_COST[S.syn];
  } else if (kind === 'critC') {
    if (S.critC >= CRITC_COST.length) return;
    cost = CRITC_COST[S.critC];
  } else if (kind === 'critM') {
    if (S.critM >= CRITM_COST.length) return;
    cost = CRITM_COST[S.critM];
  }
  if (S.ginger < cost) {
    sfx.deny();
    return;
  }
  S.ginger -= cost;
  if (kind === 'bag') S.bag++;
  else if (kind === 'syn') S.syn++;
  else if (kind === 'critC') S.critC++;
  else if (kind === 'critM') S.critM++;
  sfx.buy();
  save(true);
  renderTab();
  updateHUD();
}

function buyMagic(id) {
  if (!S || !S.started) return;
  const m = MAGIC.find(x => x.id === id);
  if (!m) return;
  const lvl = S.magic[id];
  if (lvl >= m.max) {
    sfx.deny();
    return;
  }
  const cost = Math.round(m.base * Math.pow(m.growth, lvl));
  if (S.glaze < cost) {
    sfx.deny();
    return;
  }
  S.glaze -= cost;
  S.magic[id]++;
  sfx.buy();
  toast(m.name + ' — работает!');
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
    'Закрыть смену №' + S.shifts + '?',
    'Пряники, машины и улучшения обнулятся.<br>Вы получите <b>+' + (gain + (S.magic.book ? 1 : 0)) + ' звёзд славы</b>' +
    (S.magic.book ? ' (включая +1 от Секретной книги)' : '') + '.<br>Сейчас: ' + S.stars + ' звёзд (+' + (S.stars * 2) + '% ко всему).',
    [
      { text: 'Закрыть смену', cls: 'primary', fn: () => {
        const bonus = S.magic.book ? 1 : 0;
        S.stars += gain + bonus;
        S.shifts++;
        S.ginger = 0;
        S.earned = 0;
        S.glaze = 0;
        S.gen = GENS.map(() => 0);
        S.bag = 0;
        S.syn = 0;
        S.critC = 0;
        S.critM = 0;
        S.magic = { oven: 0, dream: 0, roller: 0, book: 0 };
        buffUntil = 0;
        clickTimes = [];
        sfx.prestige();
        sparksCenter('#ffd76a', 22);
        toast('Смена закрыта! +' + (gain + bonus) + ' звёзд славы');
        save(true);
        hideOverlay();
        renderTab();
        renderTab();
        updateHUD();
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
      'Пряник вечного праздника!',
      'Легенда испечена: <b>1 000 000 000</b> пряников за смену №' + S.shifts + '.<br>Из печи вынут пряник, который никогда не черствеет.<br>На стене пекарни появилась бронзовая табличка.<br><small>Свободный режим открыт — рекорды ждут!</small>',
      [{ text: 'Продолжить славу', cls: 'primary', fn: hideOverlay }]
    );
    save(true);
  }
}

function sparksCenter(color, n) {
  const rect = cookieZone.getBoundingClientRect();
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
  pGinger.textContent = fmt(S.ginger);
  pGps.textContent = fmt(gps());
  pShift.textContent = S.shifts;
  pStars.textContent = S.stars + (S.stars * 2 ? ' (+' + S.stars * 2 + '%)' : '');
  const pct = clamp((S.earned / LEGEND_GOAL) * 100, 0, 100);
  legendFill.style.width = pct + '%';
  shiftInfo.textContent = 'Смена №' + S.shifts + ' · до Легенды: ' + (pct < 1 ? pct.toFixed(2) : Math.round(pct)) + '%';
  const gain = starsGain();
  prestigeBtn.disabled = gain < 1;
  prestigeBtn.textContent = gain >= 1 ? 'Новая смена (+' + (gain + (S.magic.book ? 1 : 0)) + ' звёзд)' : 'Новая смена';
  prestigeBtn.classList.toggle('ok', gain >= 1);
  if (S.legendDone) shiftInfo.textContent = 'Смена №' + S.shifts + ' · Легенда испечена — рекорды ждут!';
}

function renderTab() {
  [...tabsEl.children].forEach(b => b.classList.toggle('active', b.dataset.t === tab));
  shopTools.hidden = tab !== 'gens';
  if (tab === 'gens') renderGens();
  else if (tab === 'upg') renderUpg();
  else if (tab === 'magic') renderMagic();
  else renderAch();
}

function renderGens() {
  buy1Btn.classList.toggle('tab-cls', buyAmount === 1);
  buy10Btn.classList.toggle('tab-cls', buyAmount === 10);
  shopList.innerHTML = '';
  GENS.forEach((g, i) => {
    const c = S.gen[i];
    const unlocked = c > 0 || S.earnedAll >= g.cost * 0.4;
    const row = document.createElement('div');
    row.className = 'srow' + (unlocked ? '' : ' locked');
    const ic = document.createElement('div');
    ic.className = 'sicon';
    ic.innerHTML = ICONS[g.icon];
    row.appendChild(ic);
    const info = document.createElement('div');
    info.className = 'sinfo';
    const name = document.createElement('div');
    name.className = 'sname';
    name.textContent = unlocked ? g.name : '?????';
    info.appendChild(name);
    const det = document.createElement('div');
    det.className = 'sdetail';
    if (unlocked) {
      const per = g.base * genMult(c) * globalMult();
      det.innerHTML = 'Уровень ' + c + ' · даёт <b>' + fmt(per) + '/с</b>' + (g.glaze ? ' + глазурь' : '') + (milestoneHint(i) ? ' · ' + milestoneHint(i) : '');
    } else {
      det.textContent = 'Откроется, когда накопите ' + fmt(g.cost * 0.4) + ' пряников';
    }
    info.appendChild(det);
    row.appendChild(info);
    const btn = document.createElement('button');
    btn.className = 'btn small buy';
    const cost = genCost(i, buyAmount);
    btn.innerHTML = 'Купить ×' + buyAmount + ' <span class="cost">' + fmt(cost) + '</span>';
    btn.classList.toggle('ok', S.ginger >= cost);
    btn.disabled = !unlocked;
    btn.addEventListener('click', () => buyGen(i));
    row.appendChild(btn);
    shopList.appendChild(row);
  });
}

function renderUpg() {
  shopList.innerHTML = '';
  const rows = [
    {
      name: 'Кондитерский мешок (ур. ' + S.bag + ')',
      detail: S.bag < BAG_POWER.length
        ? 'Клик: +' + BAG_POWER[Math.min(S.bag + 1, BAG_POWER.length - 1)] + ' за тап'
        : 'Максимум прокачан',
      cost: S.bag < BAG_COST.length ? BAG_COST[S.bag] : null,
      fn: () => buyUpgrade('bag')
    },
    {
      name: 'Синергия рук (ур. ' + S.syn + ')',
      detail: 'Клик получает +' + (S.syn * 1) + '% от производства в секунду',
      cost: S.syn < SYN_COST.length ? SYN_COST[S.syn] : null,
      fn: () => buyUpgrade('syn')
    },
    {
      name: 'Счастливый шанс (' + (critChance() * 100).toFixed(0) + '%)',
      detail: '+1% к шансу критического удара',
      cost: S.critC < CRITC_COST.length ? CRITC_COST[S.critC] : null,
      fn: () => buyUpgrade('critC')
    },
    {
      name: 'Тайный рецепт (×' + critMult() + ')',
      detail: '+1 к множителю крита',
      cost: S.critM < CRITM_COST.length ? CRITM_COST[S.critM] : null,
      fn: () => buyUpgrade('critM')
    }
  ];
  rows.forEach(r => {
    const row = document.createElement('div');
    row.className = 'srow';
    const info = document.createElement('div');
    info.className = 'sinfo';
    info.innerHTML = '<div class="sname">' + r.name + '</div><div class="sdetail">' + r.detail + '</div>';
    row.appendChild(info);
    const btn = document.createElement('button');
    btn.className = 'btn small buy';
    if (r.cost === null) {
      btn.textContent = 'MAX';
      btn.disabled = true;
    } else {
      btn.innerHTML = 'Купить <span class="cost">' + fmt(r.cost) + '</span>';
      btn.classList.toggle('ok', S.ginger >= r.cost);
      btn.addEventListener('click', r.fn);
    }
    row.appendChild(btn);
    shopList.appendChild(row);
  });
}

function renderMagic() {
  shopList.innerHTML = '';
  MAGIC.forEach(m => {
    const lvl = S.magic[m.id];
    const row = document.createElement('div');
    row.className = 'srow';
    const info = document.createElement('div');
    info.className = 'sinfo';
    info.innerHTML = '<div class="sname">' + m.name + ' <span style="font-weight:400;color:rgba(232,217,200,.6)">' + (m.max > 1 ? 'ур. ' + lvl + '/' + m.max : '') + '</span></div><div class="sdetail">' + m.desc + '</div>';
    row.appendChild(info);
    const btn = document.createElement('button');
    btn.className = 'btn small buy';
    if (lvl >= m.max) {
      btn.textContent = 'Готово';
      btn.disabled = true;
    } else {
      const cost = Math.round(m.base * Math.pow(m.growth, lvl));
      btn.innerHTML = 'Купить <span class="cost">' + cost + ' глазури</span>';
      btn.classList.toggle('ok', S.glaze >= cost);
      btn.addEventListener('click', () => buyMagic(m.id));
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
    st.className = 'sdetail ' + (S.ach[a.id] ? 'ach-done' : 'no');
    st.textContent = S.ach[a.id] ? '+1% ко всему' : 'не выполнено';
    st.style.flex = 'none';
    row.appendChild(st);
    shopList.appendChild(row);
  });
}

function renderTabWrap() {
  renderTab();
}

function showMenu() {
  if (S && S.started) {
    menuSub.innerHTML = 'Пекарня работает: смена №' + S.shifts + ' · ' + fmt(S.ginger) + ' пряников<br>Звёзды славы: <b>' + S.stars + '</b> (+' + S.stars * 2 + '%) · Достижений: ' + achCount() + '/15' + (S.legendDone ? '<br><b>Легенда испечена!</b>' : '');
    menuActions.innerHTML = '';
    addMenuBtn('Продолжить', 'primary', () => {
      hideOverlay();
      initAudio();
    });
    addMenuBtn('Сохранить', '', () => {
      save(true);
      toast('Сохранено');
    });
    addMenuBtn('Новая пекарня', '', askReset);
  } else {
    menuSub.innerHTML = 'Пролог.<br>Письмо от бабушки: «Старая пекарня теперь твоя, если поднимешь дело. Печь уже прогрета. Начни с одного пряника — а там и до сказки дойдёт».';
    menuActions.innerHTML = '';
    addMenuBtn('Начать смену', 'primary', () => {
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
    'Новая пекарня?',
    'Весь прогресс (включая звёзды славы и достижения) исчезнет навсегда.',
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
  '<b>Тапай большой пряник</b> — печёшь вручную. Пряники — валюта для магазина машин и улучшений.<br>' +
  'Каждая машина производит пряники сама, <b>даже когда игра закрыта</b> (оффлайн до 8 часов, окно при входе).<br>' +
  'Каждый 10-й и 25-й экземпляр машины <b>удваивает</b> её выработку.<br>' +
  '<b>Криты</b>: 5% кликов ×7. <b>Комбо «Горячие руки»</b>: 5 быстрых кликов → клик ×2 на 10 секунд.<br>' +
  '<b>Глазурь</b> капает с глазировочной линии — трать её на Магию бабушки.<br>' +
  '<b>Достижения</b>: каждое даёт +1% ко всему производству.<br>' +
  '<b>Новая смена</b> (престиж): сброс прогресса смены, но звёзды славы остаются навсегда: +2% за каждую.<br>' +
  '<b>Цель смены</b>: испечь 1 000 000 000 пряников и получить Легенду — «Пряник вечного праздника».';

cookieZone.addEventListener('pointerdown', e => {
  doClick(e);
});

tabsEl.addEventListener('click', e => {
  const b = e.target.closest('.tab');
  if (!b) return;
  initAudio();
  tab = b.dataset.t;
  renderTab();
});

buy1Btn.addEventListener('click', () => {
  buyAmount = 1;
  renderGens();
});
buy10Btn.addEventListener('click', () => {
  buyAmount = 10;
  renderGens();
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
  showInfo('Как печь', RULES_HTML, [{ text: 'Понятно', cls: 'primary', fn: hideOverlay }]);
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
  if (S && S.started && !paused) {
    const rate = gps();
    const gain = rate * dt;
    S.ginger += gain;
    S.earned += gain;
    S.earnedAll += gain;
    S.lastTick = Date.now();
    const gz = glazeRate() * dt;
    S.glaze += gz;
    S.glazeAll += gz;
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
  if (S && S.started) updateHUD();
  requestAnimationFrame(frame);
}

function renderAll() {
  updateHUD();
  renderTab();
}

function startFromSave() {
  S = load();
  let offlineShown = false;
  if (S && S.started) {
    const away = Date.now() - S.lastTick;
    const capHours = S.magic.dream ? 12 : 8;
    const capped = Math.min(away, capHours * 3600e3);
    if (away > 60000 && gps() > 0) {
      const hours = capped / 3600e3;
      const gain = gps() * hours * 1800;
      const gz = glazeRate() * hours * 1800;
      S.ginger += gain;
      S.earned += gain;
      S.earnedAll += gain;
      S.glaze += gz;
      S.glazeAll += gz;
      offlineShown = true;
      showInfo(
        'Пока вас не было...',
        'Пекари не спали: <b>+' + fmt(gain) + '</b> пряников' + (gz > 0 ? '<br>и +' + fmt(gz) + ' глазури' : '') + '.<br><small>' + Math.min(48, Math.round(away / 60000)) + ' мин отсутствия' + (away > capped ? ' (учтено ' + capHours + ' ч)' : '') + '</small>',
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

window.PF = {
  state: () => (S ? JSON.parse(JSON.stringify(S)) : null),
  gps: () => (S ? gps() : 0),
  click: () => doClick(null),
  buy: (i, n) => {
    const old = buyAmount;
    buyAmount = n || 1;
    buyGen(i);
    buyAmount = old;
  },
  grant: n => {
    if (S) {
      S.ginger += n;
      S.earned += n;
      S.earnedAll += n;
      updateHUD();
    }
  },
  grantGlaze: n => {
    if (S) {
      S.glaze += n;
      S.glazeAll += n;
      updateHUD();
    }
  },
  apply: h => {
    if (!S) return;
    const gain = gps() * h * 3600;
    S.ginger += gain;
    S.earned += gain;
    S.earnedAll += gain;
    const gz = glazeRate() * h * 3600;
    S.glaze += gz;
    S.glazeAll += gz;
    checkAchievements();
    checkLegend();
    updateHUD();
    return gain;
  },
  prestige: () => {
    const gain = starsGain();
    if (gain >= 1) {
      S.stars += gain;
      S.shifts++;
      S.ginger = 0;
      S.earned = 0;
      S.glaze = 0;
      S.gen = GENS.map(() => 0);
      S.bag = 0;
      S.syn = 0;
      S.critC = 0;
      S.critM = 0;
      S.magic = { oven: 0, dream: 0, roller: 0, book: 0 };
      updateHUD();
      renderTab();
      save(true);
    }
    return gain;
  },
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