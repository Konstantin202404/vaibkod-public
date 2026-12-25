'use strict';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = n => Math.random() * n;

function lsGet(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

const KEY = 'akvarium_v1';
const K_THEME = 'akvarium_theme';
const K_SOUND = 'akvarium_sound';

const SPECIES = {
  guppy: { name: 'Гуппи', price: 6, size: 17, speed: 36, band: [.14, .6], body: ['#f4c268', '#e8935c'], fin: '#ffd9a0', belly: '#ffe9c8', desc: 'Живая непоседа, любит компанию и тёплый свет.', pearl: .07 },
  neon: { name: 'Неон', price: 8, size: 12.5, speed: 48, band: [.18, .62], body: ['#7fd6ea', '#4f9fc4'], fin: '#bfeaf4', belly: '#eaf9fd', desc: 'Искристая стайная рыбка с алой нитью вдоль тела.', pearl: .07 },
  gold: { name: 'Золотая рыбка', price: 15, size: 23, speed: 26, tail: 1.7, band: [.12, .55], body: ['#f6b04b', '#e0812f'], fin: '#ffd9a0', belly: '#ffe4b0', desc: 'Медлительное золото с вуалевым хвостом.', pearl: .06 },
  scalar: { name: 'Скалярия', price: 22, size: 26, speed: 19, tall: true, band: [.1, .5], body: ['#dfe8f2', '#93a8c8'], fin: '#cfe0f0', belly: '#eef3fa', desc: 'Грациозный серебряный парус, спокойствие в чистом виде.', pearl: .05 },
  shrimp: { name: 'Креветка вишня', price: 10, size: 11, speed: 9, bottom: true, body: ['#ef7a6a', '#c94f43'], fin: '#f7a497', belly: '#f7b3a6', desc: 'Копошится на дне и подбирает упавший корм.', pearl: .04 },
  snail: { name: 'Улитка', price: 10, size: 13, speed: 4.5, bottom: true, body: ['#c9a06b', '#8a6a44'], fin: '#a8845c', belly: '#d9bd94', desc: 'Медленно ползает по дну и потихоньку чистит его.', pearl: .04 }
};

const FLORA = {
  elodea: { name: 'Элодея', price: 4, color: '#5fae72', desc: 'Пузырьки кислорода на листьях — аквариум дышит.', maxH: .52 },
  moss: { name: 'Мох на камне', price: 5, color: '#4f8a5f', desc: 'Мягкий зелёный островок на сером камне.', maxH: .16 },
  crypto: { name: 'Криптокорина', price: 6, color: '#6fa87a', desc: 'Раскидистый куст, нижние листья с медным отливом.', maxH: .4 },
  vallis: { name: 'Валлиснерия', price: 7, color: '#79b98a', desc: 'Высокие ленты тянутся к свету.', maxH: .66 },
  anubias: { name: 'Анубиас на коряге', price: 9, color: '#4e7d5c', desc: 'Тёмная листва на коряге — рядом с ним спокойно.', maxH: .3 }
};

const RULES_HTML =
  '<div class="rule-line"><b>Кормление.</b> Включите режим кормления и щёлкайте по воде: хлопья медленно тонут, рыбки подплывают и едят их. Недоеденные хлопья оседают на дно и мутят воду.</div>' +
  '<div class="rule-line"><b>Чистка.</b> В режиме скребка проводите по стеклу — загрязнения стираются. За основательную чистку аквариум благодарит жемчужиной.</div>' +
  '<div class="rule-line"><b>Жемчуг.</b> Сытые и спокойные обитатели роняют жемчужины на дно — собирайте их касанием. Жемчуг открывает новых рыбок и растения.</div>' +
  '<div class="rule-line"><b>Рост.</b> Рыбки и растения подрастают день за днём, а вместимость аквариума растёт вместе с вашими визитами.</div>' +
  '<div class="rule-line"><b>Возвращение.</b> Каждый новый день приносит жемчужины. Пропустили день — ничего страшного: здесь никто не болеет и никто не умирает.</div>' +
  '<div class="rule-line"><b>Наблюдение.</b> Дзен-режим прячет интерфейс и включает подсказку дыхания: вдох четыре секунды, выдох шесть. Три минуты тишины в день приносят жемчужину.</div>';

let S = null;
let fish = [];
let plants = [];
let dirt = [];
let ground = [];
let flakes = [];
let bubbles = [];
let sparkles = [];
let ripples = [];
let mode = 'idle';
let wiping = false;
let pointerInTank = false;
let px = 0, py = 0;
let wipeSession = 0;
let cleanBonusAt = 0;
let zenStart = 0;
let soundOn = lsGet(K_SOUND, '1') === '1';
let started = false;

const cv = $('cv');
const tank = $('tank');
const ctx = cv.getContext('2d');
let W = 600, H = 400, dpr = 1;
let sandTop = 350;
const water = { left: 0, right: 0, top: 26, bottom: 0 };
let pebbles = [];

const T = { now: 0 };

function dayStamp(t) { const d = new Date(t); return d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate(); }

function mkFishData(sp, fx, fy) {
  return { sp, fx, fy, x: 0, y: 0, sat: 70 + rand(14), ph: rand(6.28), bornAt: Date.now() - rand(6 * 3600e3), m: 0, restUntil: 0, eatCd: 0 }
}

function defaultState() {
  return {
    v: 1, pearls: 6, day: 1, streak: 1, lastDay: dayStamp(Date.now()), nextId: 1,
    fish: [mkFishData('guppy', .28, .4), mkFishData('guppy', .55, .5)],
    plants: [{ id: 0, type: 'elodea', x: 130, ph: rand(6), plantedAt: Date.now() - 40 * 3600e3, st: 1 }],
    dirt: [], ground: [], stats: { feeds: 0, pearlsTotal: 0, zenSec: 0, wipes: 0 }, zenDay: ''
  };
}

function load() {
  const raw = lsGet(KEY, 'null');
  try {
    const d = JSON.parse(raw);
    if (d && d.v === 1) { S = d; return false; }
  } catch (e) {}
  S = defaultState();
  return true;
}

function saveNow() {
  if (!S) return;
  S.fish = fish.map(f => ({ sp: f.sp, x: Math.round(f.x), y: Math.round(f.y), sat: Math.round(f.sat), ph: f.ph, bornAt: Math.round(f.bornAt), m: f.m }));
  S.plants = plants.map(p => ({ id: p.id, type: p.type, x: Math.round(p.x), ph: p.ph, plantedAt: Math.round(p.plantedAt), st: plantStage(p) }));
  S.ground = ground.map(g => ({ x: Math.round(g.x), y: Math.round(g.y) }));
  lsSet(KEY, JSON.stringify(S));
}

function plantStage(p) {
  const ageH = (Date.now() - p.plantedAt) / 3600e3;
  return clamp(Math.floor(ageH / 16), 0, 3);
}

function fishMilestone(f) {
  const days = (Date.now() - f.bornAt) / 86400e3;
  return clamp(Math.floor(days / 0.9), 0, 2);
}

function fishSize(f) {
  const sp = SPECIES[f.sp];
  return sp.size * (0.6 + 0.2 * fishMilestone(f));
}

function capacityFish() { return Math.min(16, 6 + Math.floor(S.day / 3)); }
function capacityPlants() { return Math.min(16, 4 + Math.floor(S.day / 2)); }

let dailyToasts = [];

function dailyProceed() {
  const ds = dayStamp(Date.now());
  if (S.lastDay === ds) return;
  const gap = S.lastDay ? ds - S.lastDay : 1;
  if (gap === 1) S.streak++; else S.streak = 1;
  S.day++;
  if (gap >= 2) dailyToasts.push('Рыбки ждали вас. Все в порядке — здесь никто не держит обид');
  const gift = 3 + Math.min(S.streak, 7);
  S.pearls += gift;
  dailyToasts.push('Новый день в аквариуме · жемчуг +' + gift + (S.streak > 1 ? ' · серия ' + S.streak : ''));
  const grew = [];
  plants.forEach(p => {
    const st = plantStage(p);
    if (st > p.st) { p.st = st; grew.push(FLORA[p.type].name.toLowerCase() + ' подросла'); }
  });
  fish.forEach(f => {
    const m = fishMilestone(f);
    if (m > f.m) { f.m = m; grew.push(SPECIES[f.sp].name.toLowerCase() + ' стала взрослее'); }
    const hours = Math.min(12, gap * 24);
    f.sat = Math.max(15, f.sat - hours * 2.2);
  });
  if (grew.length) dailyToasts.push('За ночь: ' + grew.slice(0, 3).join(', '));
  if (dirt.length > 8) dirt = dirt.slice(Math.floor(dirt.length * 0.45));
  S.lastDay = ds;
}

let AC = null, master = null;

function audio() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain();
    master.gain.value = soundOn ? 0.5 : 0;
    master.connect(AC.destination);
  }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}

function tone(freq, dur, type, vol, delay, glideTo) {
  if (!soundOn) return;
  try {
    const ac = audio();
    const t0 = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  } catch (e) {}
}

function noiseHit(dur, vol, freq, delay) {
  if (!soundOn) return;
  try {
    const ac = audio();
    const t0 = ac.currentTime + (delay || 0);
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t0);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  } catch (e) {}
}

const SND = {
  plip() { tone(560, .1, 'sine', .15, 0, 250); },
  eat() { tone(920, .05, 'sine', .09); tone(620, .07, 'sine', .07, .04); },
  pearl() { tone(880, .26, 'sine', .13); tone(1318, .3, 'sine', .09, .08); },
  wipe() { noiseHit(.14, .1, 850); },
  buy() { [523, 659, 784].forEach((f, i) => tone(f, .15, 'sine', .12, i * .09)); },
  day() { [392, 523, 659, 784].forEach((f, i) => tone(f, .17, 'sine', .11, i * .12)); },
  ripple() { tone(190, .22, 'sine', .09, 0, 85); },
  cap() { tone(340, .18, 'sine', .12, 0, 260); }
};

function applyTheme() {
  const t = lsGet(K_THEME, 'dark');
  document.body.classList.toggle('theme-light', t === 'light');
  $('themeBtn').innerHTML = t === 'light' ? ICON_MOON : ICON_SUN;
}

const ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const ICON_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z"/></svg>';
const ICON_SND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const ICON_SND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
const ICON_INFO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5h.01"/></svg>';

function renderSoundIcon() {
  $('soundBtn').innerHTML = soundOn ? ICON_SND_ON : ICON_SND_OFF;
}

let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3400);
}

function showToast(msg, delay) {
  setTimeout(() => toast(msg), delay || 0);
}

function showInfo(title, subHtml, actions) {
  $('cmTitle').textContent = title;
  $('cmSub').innerHTML = subHtml;
  const box = $('cmActions');
  box.innerHTML = '';
  (actions || []).forEach(a => {
    const b = document.createElement('button');
    b.className = 'btn ' + (a.cls || 'small');
    b.textContent = a.text;
    b.onclick = a.fn;
    box.appendChild(b);
  });
  $('overlay').classList.add('show');
}

function hideOverlay() {
  $('overlay').classList.remove('show');
}

function playStart() {
  audio();
  started = true;
}

function setMode(m) {
  mode = m;
  ['btnFeed', 'btnClean', 'btnZen'].forEach(id => $(id).classList.remove('active'));
  tank.classList.remove('feed', 'clean');
  const hint = $('modeHint');
  if (m === 'feed') { $('btnFeed').classList.add('active'); tank.classList.add('feed'); hint.textContent = 'Кормление: щёлкайте по воде'; hint.classList.add('show'); }
  else if (m === 'clean') { $('btnClean').classList.add('active'); tank.classList.add('clean'); hint.textContent = 'Чистка: проводите по стеклу и дну'; hint.classList.add('show'); }
  else { hint.classList.remove('show'); wipeSession = 0; }
}

function enterZen() {
  if (document.body.classList.contains('zen')) return;
  zenStart = Date.now();
  document.body.classList.add('zen');
  setMode('idle');
  SND.ripple();
}

function exitZen() {
  if (!document.body.classList.contains('zen')) return;
  const dur = Math.floor((Date.now() - zenStart) / 1000);
  document.body.classList.remove('zen');
  if (dur >= 180 && S.zenDay !== String(dayStamp(Date.now()))) {
    S.zenDay = String(dayStamp(Date.now()));
    S.pearls += 2;
    SND.pearl();
    toast('Три минуты тишины. Аквариум дарит жемчуг +2');
  } else {
    toast('Наблюдение: ' + Math.floor(dur / 60) + ' мин ' + (dur % 60) + ' с. Дыхание чуть замедлилось');
  }
}

function sprinkle(x, y) {
  const n = 4 + Math.floor(rand(3));
  for (let i = 0; i < n; i++) {
    flakes.push({ x: x + rand(26) - 13, y: y + rand(14) - 7, settled: false, born: Date.now(), sway: rand(6.28) });
  }
  S.stats.feeds++;
  SND.plip();
}

function addDirtAt(x, y, n) {
  for (let i = 0; i < (n || 1); i++) {
    const r = Math.random();
    const yy = water.top + 6 + (1 - r * r) * (sandTop + 26 - water.top - 6);
    dirt.push({
      x: clamp(x + rand(16) - 8, water.left + 4, water.right - 4),
      y: y !== undefined ? clamp(y + rand(10) - 5, water.top + 6, sandTop + 26) : yy,
      r: 4 + rand(5), a: .3 + rand(.35)
    });
  }
}

function spawnPearlAt(x, y) {
  ground.push({ x, y: y === undefined ? sandTop + 6 + rand(16) : y, born: Date.now() });
  $('calmLine').textContent = 'На дне поблёскивает жемчуг';
}

function collectPearl(g) {
  ground = ground.filter(p => p !== g);
  if (!ground.length) $('calmLine').textContent = calmText();
  S.pearls++;
  S.stats.pearlsTotal++;
  SND.pearl();
  for (let i = 0; i < 5; i++) sparkles.push({ x: g.x, y: g.y, vx: rand(40) - 20, vy: -rand(46) - 12, life: .8 });
  updateHUD();
}

function buyFish(sp) {
  const def = SPECIES[sp];
  if (fish.length >= capacityFish()) { SND.cap(); toast('Аквариуму нужно подрасти, прежде чем принять новых жильцов'); return; }
  if (S.pearls < def.price) { SND.cap(); toast('Не хватает жемчуга: нужно ' + def.price); return; }
  S.pearls -= def.price;
  const f = { sp, fx: 0, x: W * (.3 + rand(.4)), y: water.top + (water.bottom - water.top) * (.25 + rand(.2)), sat: 80, ph: rand(6.28), bornAt: Date.now(), m: 0, restUntil: 0, eatCd: 0 };
  fish.push(f);
  SND.buy();
  ripples.push({ x: f.x, y: f.y, r: 6, a: .5 });
  toast(def.name + ' поселилась в аквариуме');
  updateHUD();
  saveNow();
}

function buyPlant(type) {
  const def = FLORA[type];
  if (plants.length >= capacityPlants()) { SND.cap(); toast('Растениям уже тесно — дайте аквариуму подрасти'); return; }
  if (S.pearls < def.price) { SND.cap(); toast('Не хватает жемчуга: нужно ' + def.price); return; }
  S.pearls -= def.price;
  let x = 40 + rand(W - 80), tries = 0;
  while (plants.some(p => Math.abs(p.x - x) < 58) && tries++ < 24) x = 40 + rand(W - 80);
  plants.push({ id: S.nextId++, type, x, ph: rand(6.28), plantedAt: Date.now(), st: 0 });
  SND.buy();
  toast(def.name + ' посажена — росток со временем окрепнет');
  updateHUD();
  saveNow();
}

function shopFish() {
  let html = '<div class="shop-list">';
  html += '<div class="card-sub" style="margin-bottom:2px">Обитателей в аквариуме: ' + fish.length + ' из ' + capacityFish() + '</div>';
  Object.keys(SPECIES).forEach(k => {
    const d = SPECIES[k];
    const have = fish.filter(f => f.sp === k).length;
    html += '<div class="shop-row"><div class="s-ic" style="color:' + d.body[0] + '">' + fishIconSvg(k) + '</div>' +
      '<div class="s-info"><div class="s-name">' + d.name + (have ? ' <span style="font-weight:600;color:var(--ink-soft);font-size:12px">у вас: ' + have + '</span>' : '') + '</div><div class="s-desc">' + d.desc + '</div></div>' +
      '<div class="s-buy"><span class="s-price">' + d.price + '</span><button data-fish="' + k + '" ' + (S.pearls < d.price ? 'disabled' : '') + '>Поселить</button></div></div>';
  });
  html += '</div>';
  showInfo('Новые жильцы', html, [{ text: 'Позже', fn: hideOverlay }]);
  document.querySelectorAll('[data-fish]').forEach(b => b.onclick = () => { buyFish(b.dataset.fish); if (S.pearls >= 0) shopFish(); });
}

function shopPlant() {
  let html = '<div class="shop-list">';
  html += '<div class="card-sub" style="margin-bottom:2px">Растений: ' + plants.length + ' из ' + capacityPlants() + '</div>';
  Object.keys(FLORA).forEach(k => {
    const d = FLORA[k];
    const have = plants.filter(p => p.type === k).length;
    html += '<div class="shop-row"><div class="s-ic" style="color:' + d.color + '">' + plantIconSvg() + '</div>' +
      '<div class="s-info"><div class="s-name">' + d.name + (have ? ' <span style="font-weight:600;color:var(--ink-soft);font-size:12px">у вас: ' + have + '</span>' : '') + '</div><div class="s-desc">' + d.desc + '</div></div>' +
      '<div class="s-buy"><span class="s-price">' + d.price + '</span><button data-plant="' + k + '" ' + (S.pearls < d.price ? 'disabled' : '') + '>Посадить</button></div></div>';
  });
  html += '</div>';
  showInfo('Растения', html, [{ text: 'Позже', fn: hideOverlay }]);
  document.querySelectorAll('[data-plant]').forEach(b => b.onclick = () => { buyPlant(b.dataset.plant); shopPlant(); });
}

function fishIconSvg(sp) {
  if (sp === 'shrimp') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15c0-4 3-7 7-7 4 0 7 2 8 5l-2 1 2 2c-2 3-5 4-8 4"/><path d="M11 8l6-4M13 10l7-2M13 13l8 0"/></svg>';
  if (sp === 'snail') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17c2-8 8-12 13-10 4 1.5 5 6 2 9-2.4 2.4-6 2-7.6-.4-1.2-1.9-.4-4.4 1.6-5.3 1.6-.7 3.4 0 4 1.6"/><path d="M2 18c5 2.5 12 2.5 17 0"/></svg>';
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12c0-3.3 3-6 6.5-6H20v12H9.5C6 18 3 15.3 3 12z"/><path d="M20 9.5c1.3 0 2.4 1.1 2.4 2.5S21.3 14.5 20 14.5"/><path d="M8.5 10.5h.01"/></svg>';
}

function plantIconSvg() {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21v-7"/><path d="M12 14c0-4-2.5-6.5-6-7 .3 4 2.5 6.7 6 7z"/><path d="M12 14c0-4 2.5-6.5 6-7-.3 4-2.5 6.7-6 7z"/></svg>';
}

function resize() {
  const r = tank.getBoundingClientRect();
  W = Math.max(320, Math.round(r.width));
  H = Math.max(280, Math.round(r.height));
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sandTop = H - 52;
  water.left = 0; water.right = W; water.bottom = sandTop - 8;
  pebbles = [];
  for (let i = 0; i < Math.floor(W / 9); i++) pebbles.push({ x: rand(W), y: sandTop + 8 + rand(34), r: 1 + rand(2.4), a: .12 + rand(.2) });
  fish.forEach(f => { f.x = clamp(f.x, 24, W - 24); f.y = clamp(f.y, water.top + 12, water.bottom - 6); });
  plants.forEach(p => { p.x = clamp(p.x, 30, W - 30); });
  ground.forEach(g => { g.x = clamp(g.x, 14, W - 14); g.y = clamp(g.y, sandTop - 10, sandTop + 26); });
}

function nearestFlake(f) {
  let best = null, bd = 1e9;
  const head = { x: f.x, y: f.y };
  flakes.forEach(fl => {
    const d = (fl.x - head.x) * (fl.x - head.x) + (fl.y - head.y) * (fl.y - head.y);
    if (d < bd) { bd = d; best = fl; }
  });
  return best;
}

function retarget(f, sp) {
  if (sp.bottom) {
    f.tx = clamp(f.x + rand(220) - 110, 26, W - 26);
    f.ty = sandTop - 6;
  } else {
    const top = water.top + (water.bottom - water.top) * sp.band[0];
    const bot = water.top + (water.bottom - water.top) * sp.band[1];
    f.tx = clamp(f.x + rand(300) - 150, 26, W - 26);
    f.ty = clamp(f.y + rand(160) - 80, top, bot);
  }
}

function updateFish(f, dt, now) {
  const sp = SPECIES[f.sp];
  let seeking = false;
  let target = null;
  if (now < (f.curUntil || 0)) target = { x: f.curX, y: f.curY };
  else {
    let fl = null;
    if (flakes.length) fl = nearestFlake(f);
    if (fl && (f.sat < 93 || fl.settled)) {
      target = { x: fl.x, y: fl.y };
      seeking = !fl.settled && !sp.bottom;
      if (sp.bottom && fl.settled) seeking = false;
    }
  }
  if (!target) {
    if (f.tx === undefined || (now > (f.restUntil || 0) && Math.abs(f.tx - f.x) < 18 && Math.abs(f.ty - f.y) < 18)) retarget(f, sp);
    target = { x: f.tx, y: f.ty };
  }
  const dx = target.x - f.x, dy = target.y - f.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  if (d < 14 && now > (f.restUntil || 0)) { f.restUntil = now + 900 + rand(2200); retarget(f, sp); return; }
  let speed = sp.speed * (0.55 + 0.45 * f.sat / 100) * (seeking ? 1.7 : 1);
  f.x += dx / d * speed * dt;
  f.y += dy / d * speed * dt;
  f.x = clamp(f.x, 20, W - 20);
  f.y = clamp(f.y, water.top + 10, water.bottom - 2);
  if (Math.abs(dx) > 6) f.face = dx > 0 ? 1 : -1;
  f.ph += dt * (2.4 + speed / 15);
  let hx = f.x + (f.face || 1) * fishSize(f) * .38, hy = f.y;
  if (now > (f.eatCd || 0)) {
    for (let i = flakes.length - 1; i >= 0; i--) {
      const fl = flakes[i];
      const canEat = sp.bottom ? fl.settled : true;
      if (!canEat) continue;
      const dd = Math.hypot(fl.x - hx, fl.y - hy);
      if (dd < 10 + fishSize(f) * .3 && f.sat < 97) {
        flakes.splice(i, 1);
        f.sat = Math.min(100, f.sat + 7);
        f.eatCd = now + 420;
        SND.eat();
        sparkles.push({ x: fl.x, y: fl.y, vx: rand(30) - 15, vy: -rand(30), life: .5 });
        break;
      }
    }
  }
}

function drawFish(f) {
  const sp = SPECIES[f.sp];
  const L = fishSize(f);
  let y = f.y;
  if (sp.bottom && f.sp === 'shrimp') y = sandTop - 5 - Math.abs(Math.sin(f.ph * .6)) * 7;
  if (sp.bottom && f.sp === 'snail') y = sandTop - 4;
  ctx.save();
  ctx.translate(f.x, y);
  ctx.scale((f.face || 1), 1);
  ctx.globalAlpha = f.sat > 30 ? .96 : .78;
  const wag = Math.sin(f.ph) * (0.3 + Math.min(.35, sp.speed / 160));
  const grad = ctx.createLinearGradient(-L * .5, 0, L * .55, 0);
  grad.addColorStop(0, sp.body[1]);
  grad.addColorStop(.7, sp.body[0]);
  grad.addColorStop(1, sp.belly);
  if (f.sp === 'shrimp') {
    ctx.strokeStyle = sp.body[0];
    ctx.lineWidth = L * .22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-L * .45, -L * .1);
    ctx.quadraticCurveTo(0, -L * .38, L * .38, 0);
    ctx.quadraticCurveTo(0, L * .3, -L * .45, -L * .1);
    ctx.stroke();
    ctx.strokeStyle = sp.fin;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L * .34, -L * .05); ctx.lineTo(L * .68, -L * .4);
    ctx.moveTo(L * .3, 0); ctx.lineTo(L * .55, L * .3);
    ctx.stroke();
    ctx.fillStyle = '#2b1d1a';
    ctx.beginPath(); ctx.arc(L * .36, -L * .08, L * .07, 0, 7); ctx.fill();
  } else if (f.sp === 'snail') {
    ctx.fillStyle = sp.belly;
    ctx.beginPath();
    ctx.ellipse(L * .25, L * .22, L * .42, L * .18, 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#c8b090';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(L * .55, L * .24); ctx.lineTo(L * .62, L * .02); ctx.stroke();
    ctx.fillStyle = sp.body[1];
    ctx.beginPath(); ctx.arc(0, 0, L * .42, 0, 7); ctx.fill();
    ctx.strokeStyle = sp.body[0];
    ctx.lineWidth = L * .1;
    ctx.beginPath(); ctx.arc(0, 0, L * .3, 0, 5); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, L * .17, 0, 5); ctx.stroke();
  } else {
    const tailK = sp.tail || 1;
    ctx.fillStyle = sp.fin;
    ctx.globalAlpha *= .8;
    ctx.beginPath();
    ctx.moveTo(-L * .34, 0);
    ctx.quadraticCurveTo(-L * .8, -L * .34 * tailK + wag * L * .22, -L * 1.02 * tailK, wag * L * .3);
    ctx.quadraticCurveTo(-L * .8, L * .34 * tailK + wag * L * .22, -L * .34, 0);
    ctx.fill();
    ctx.globalAlpha = f.sat > 30 ? .96 : .78;
    const bh = sp.tall ? L * .62 : L * .3;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(L * .58, 0);
    ctx.quadraticCurveTo(L * .45, -bh, 0, -bh * .92);
    ctx.quadraticCurveTo(-L * .42, -bh * .6, -L * .42, 0);
    ctx.quadraticCurveTo(-L * .42, bh * .6, 0, bh * .92);
    ctx.quadraticCurveTo(L * .45, bh, L * .58, 0);
    ctx.fill();
    ctx.globalAlpha *= .65;
    ctx.fillStyle = sp.fin;
    ctx.beginPath();
    ctx.moveTo(-L * .05, -bh * .8);
    ctx.quadraticCurveTo(L * .08, -bh * (sp.tall ? 2.1 : 1.5), -L * .12, -bh * .72);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(L * .18, bh * .2);
    ctx.quadraticCurveTo(L * .05 + Math.sin(f.ph * 1.4) * L * .08, bh * .8, L * .3, bh * .18);
    ctx.fill();
    ctx.globalAlpha = f.sat > 30 ? .96 : .78;
    if (f.sp === 'neon') {
      ctx.strokeStyle = '#e86a8a';
      ctx.lineWidth = L * .1;
      ctx.beginPath(); ctx.moveTo(-L * .3, -bh * .05); ctx.lineTo(L * .35, -bh * .05); ctx.stroke();
      ctx.strokeStyle = '#bfeaf4';
      ctx.lineWidth = L * .07;
      ctx.beginPath(); ctx.moveTo(-L * .3, bh * .18); ctx.lineTo(L * .35, bh * .18); ctx.stroke();
    }
    if (f.sp === 'gold') {
      ctx.globalAlpha *= .5;
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.ellipse(L * .1, -bh * .15, L * .22, L * .07, -.2, 0, 7); ctx.fill();
      ctx.globalAlpha = f.sat > 30 ? .96 : .78;
    }
    ctx.fillStyle = '#f4fbff';
    ctx.beginPath(); ctx.arc(L * .36, -bh * .18, L * .1, 0, 7); ctx.fill();
    ctx.fillStyle = '#20303a';
    ctx.beginPath(); ctx.arc(L * .39, -bh * .18, L * .05, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (f.sat > 72 && Math.random() < .006) sparkles.push({ x: f.x + rand(20) - 10, y: f.y + rand(14) - 7, vx: 0, vy: -8, life: .9 });
}

function drawPlant(p) {
  const def = FLORA[p.type];
  const st = plantStage(p);
  const scale = .38 + .22 * st;
  const sw = Math.sin(T.now * .001 + p.ph);
  const sway = (5 + st * 2.5) * (0.4 + 0.6 * Math.abs(Math.sin(T.now * .0007 + p.ph)));
  ctx.save();
  ctx.translate(p.x, sandTop + 6);
  if (p.type === 'moss') {
    ctx.fillStyle = '#7a7f88';
    ctx.beginPath(); ctx.ellipse(0, -4, 26 + st * 6, 12 + st * 3, 0, 0, 7); ctx.fill();
    ctx.fillStyle = def.color;
    for (let i = 0; i < 10 + st * 6; i++) {
      const a = -Math.PI / 2 + (i - 5) * .3 + sw * .15;
      const l = (12 + st * 7) * (0.6 + ((i * 37) % 10) / 14);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * l * .5, -6 - Math.sin(a) * l * .6, 6, 3.4, a, 0, 7);
      ctx.globalAlpha = .55 + (i % 3) * .15;
      ctx.fill();
    }
  } else if (p.type === 'anubias') {
    ctx.strokeStyle = '#6a4b33';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16, 2); ctx.quadraticCurveTo(2 + sw * 2, -14, 20 + sw * 3, -4); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-4, -6); ctx.quadraticCurveTo(-10 + sw * 2, -18, -18 + sw * 3, -12); ctx.stroke();
    const n = 4 + st * 2;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - n / 2) * .42 + sw * .06;
      const l = (26 + st * 12) * (.7 + ((i * 29) % 10) / 22);
      ctx.fillStyle = i % 3 === 0 ? '#6a9b6d' : def.color;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * l * .4 + 4, Math.sin(a) * l * .55 - 6, l * .3, l * .13, a, 0, 7);
      ctx.fill();
    }
  } else if (p.type === 'vallis') {
    const n = 3 + st * 2;
    for (let i = 0; i < n; i++) {
      const h = H * def.maxH * scale * (.75 + ((i * 31) % 10) / 26);
      const x0 = (i - n / 2) * 5;
      ctx.strokeStyle = i % 2 ? def.color : '#8ecb9c';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.quadraticCurveTo(x0 + sw * sway * .5, -h * .55, x0 + sw * sway, -h);
      ctx.stroke();
    }
  } else if (p.type === 'crypto') {
    const n = 5 + st * 3;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - n / 2) * .34 + sw * .1;
      const l = (30 + st * 16) * (.65 + ((i * 23) % 10) / 20);
      ctx.fillStyle = i % 4 === 0 ? '#8a5f57' : def.color;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * l * .34, Math.sin(a) * l * .62, l * .3, l * .12, a - Math.PI / 2, 0, 7);
      ctx.fill();
    }
  } else {
    const n = 3 + st * 2;
    for (let i = 0; i < n; i++) {
      const h = H * def.maxH * scale * (.7 + ((i * 27) % 10) / 24);
      const x0 = (i - n / 2) * 4;
      ctx.strokeStyle = i % 2 ? def.color : '#74c287';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.quadraticCurveTo(x0 + sw * sway * .4, -h * .6, x0 + sw * sway, -h);
      ctx.stroke();
      for (let j = 1; j < 4 + st; j++) {
        const ly = -h * j / (4 + st);
        const lx = x0 * (1 - j / (4 + st)) + sw * sway * (j / (4 + st));
        ctx.fillStyle = j % 2 ? '#6fbd80' : '#529a63';
        ctx.beginPath(); ctx.ellipse(lx, ly, 4.4, 2, .6 * (i % 2 ? 1 : -1), 0, 7); ctx.fill();
      }
    }
    if (st >= 1 && Math.random() < .0035) bubbles.push({ x: p.x + rand(10) - 5, y: sandTop - H * def.maxH * scale * rand(.8), r: 1 + rand(1.4), v: 14 + rand(10) });
  }
  ctx.restore();
}

function render() {
  const zen = document.body.classList.contains('zen');
  const dark = !document.body.classList.contains('theme-light');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (dark) { g.addColorStop(0, '#28536a'); g.addColorStop(.5, '#16374a'); g.addColorStop(1, '#0a1c26'); }
  else { g.addColorStop(0, '#5d8ba3'); g.addColorStop(.5, '#39637a'); g.addColorStop(1, '#1c3846'); }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const a = .028 + .014 * Math.sin(T.now * .00022 + i * 2.1);
    ctx.fillStyle = 'rgba(220,240,250,' + a.toFixed(3) + ')';
    const cx = W * (.25 + i * .25) + Math.sin(T.now * .00018 + i) * W * .08;
    ctx.beginPath();
    ctx.moveTo(cx - 26, 0); ctx.lineTo(cx + 26, 0);
    ctx.lineTo(cx + 120 + Math.sin(T.now * .0002 + i) * 30, H);
    ctx.lineTo(cx - 120, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  const surfA = .1 + .05 * Math.sin(T.now * .0016);
  ctx.fillStyle = 'rgba(230,246,252,' + surfA.toFixed(3) + ')';
  ctx.fillRect(0, water.top - 4, W, 5);
  ctx.fillStyle = '#5d4d38';
  ctx.beginPath();
  ctx.moveTo(0, sandTop + 2);
  ctx.quadraticCurveTo(W * .3, sandTop - 6 + Math.sin(T.now * .0002) * 2, W * .55, sandTop);
  ctx.quadraticCurveTo(W * .8, sandTop + 6, W, sandTop - 2);
  ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  const sg = ctx.createLinearGradient(0, sandTop, 0, H);
  sg.addColorStop(0, dark ? '#6b5a41' : '#8a7656');
  sg.addColorStop(.12, dark ? '#4e4030' : '#7c6a4e');
  sg.addColorStop(1, dark ? '#312820' : '#5d4f3a');
  ctx.fillStyle = sg;
  ctx.fillRect(0, sandTop + 4, W, H - sandTop - 4);
  pebbles.forEach(p => {
    ctx.fillStyle = 'rgba(220,205,175,' + p.a.toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  });
  plants.forEach(drawPlant);
  ground.forEach(pr => {
    const pulse = .6 + .4 * Math.sin(T.now * .003 + pr.x);
    ctx.save();
    ctx.globalAlpha = .25 * pulse;
    ctx.fillStyle = '#fff4dd';
    ctx.beginPath(); ctx.arc(pr.x, pr.y, 11, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    const pg = ctx.createRadialGradient(pr.x - 2, pr.y - 2, 1, pr.x, pr.y, 6);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(.5, '#f5e7cd');
    pg.addColorStop(1, '#cdb896');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, 5.5, 0, 7); ctx.fill();
    ctx.restore();
  });
  fish.forEach(f => {
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath();
    ctx.ellipse(f.x, sandTop + 16, fishSize(f) * .5, fishSize(f) * .12, 0, 0, 7);
    ctx.fill();
  });
  fish.forEach(drawFish);
  flakes.forEach(fl => {
    ctx.fillStyle = '#e8b25c';
    ctx.globalAlpha = .9;
    ctx.save();
    ctx.translate(fl.x + Math.sin(T.now * .003 + fl.sway) * 3, fl.y);
    ctx.rotate(Math.sin(T.now * .002 + fl.sway) * .6);
    ctx.fillRect(-2.6, -1.6, 5.2, 3.2);
    ctx.restore();
    ctx.globalAlpha = 1;
  });
  bubbles.forEach(b => {
    ctx.strokeStyle = 'rgba(210,235,245,.4)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.stroke();
  });
  if (dirt.length) {
    const murk = Math.min(1, dirt.length / 55);
    ctx.fillStyle = 'rgba(90,110,50,' + (murk * .16).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
    dirt.forEach(d => {
      ctx.fillStyle = 'rgba(70,88,44,' + d.a.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(96,116,58,' + (d.a * .5).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(d.x + d.r * .4, d.y - d.r * .3, d.r * .8, 0, 7); ctx.fill();
    });
  }
  ripples.forEach(r => {
    ctx.strokeStyle = 'rgba(220,240,250,' + r.a.toFixed(2) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * .45, 0, 0, 7); ctx.stroke();
  });
  sparkles.forEach(s => {
    ctx.strokeStyle = 'rgba(255,244,220,' + (s.life * .9).toFixed(2) + ')';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(s.x - 3, s.y); ctx.lineTo(s.x + 3, s.y);
    ctx.moveTo(s.x, s.y - 3); ctx.lineTo(s.x, s.y + 3);
    ctx.stroke();
  });
  const sheen = ctx.createLinearGradient(0, 0, W, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,.05)');
  sheen.addColorStop(.12, 'rgba(255,255,255,0)');
  sheen.addColorStop(.86, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(255,255,255,.04)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  if (mode === 'clean' && pointerInTank) {
    ctx.strokeStyle = 'rgba(240,250,255,.75)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(px, py, 24, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,250,255,.3)';
    ctx.beginPath(); ctx.arc(px, py, 34, 0, 7); ctx.stroke();
  }
  if (zen) {
    const t = (Date.now() - zenStart) / 1000;
    const cyc = t % 10;
    let k, label;
    if (cyc < 4) { k = cyc / 4; label = 'вдох'; } else { k = 1 - (cyc - 4) / 6; label = 'выдох'; }
    const ease = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const base = Math.min(W, H) * .16;
    const r = base * (.6 + .45 * ease);
    const cx = W / 2, cy = H * .44;
    ctx.fillStyle = 'rgba(235,246,252,.06)';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(235,246,252,.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(235,246,252,.8)';
    ctx.font = '600 15px "Segoe UI",system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + 5);
    ctx.fillStyle = 'rgba(235,246,252,.55)';
    ctx.font = '600 13px "Segoe UI",system-ui,sans-serif';
    const mm = Math.floor(t / 60), ss = Math.floor(t % 60);
    ctx.fillText('наблюдение ' + mm + ':' + String(ss).padStart(2, '0'), W / 2, H - 34);
  }
}

let lastFrame = 0;
function frame(ts) {
  const dt = Math.min(.05, (ts - lastFrame) / 1000 || .016);
  lastFrame = ts;
  T.now = ts;
  const now = Date.now();
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.y -= b.v * dt;
    b.x += Math.sin(T.now * .004 + b.y * .05) * .3;
    if (b.y < water.top + 4) {
      if (Math.random() < .4) ripples.push({ x: b.x, y: water.top + 3, r: 2, a: .35 });
      bubbles.splice(i, 1);
    }
  }
  if (Math.random() < dt * 1.6) bubbles.push({ x: 34 + rand(14), y: sandTop - rand(20), r: 1 + rand(2), v: 16 + rand(14) });
  for (let i = flakes.length - 1; i >= 0; i--) {
    const fl = flakes[i];
    if (!fl.settled) {
      fl.y += 21 * dt;
      if (fl.y >= sandTop - 3) { fl.y = sandTop - 3; fl.settled = true; }
    }
    if (now - fl.born > 22000) {
      flakes.splice(i, 1);
      addDirtAt(fl.x, sandTop + 10, 2);
    }
  }
  for (let i = sparkles.length - 1; i >= 0; i--) {
    const s = sparkles[i];
    s.x += (s.vx || 0) * dt; s.y += (s.vy || 0) * dt; s.life -= dt;
    if (s.life <= 0) sparkles.splice(i, 1);
  }
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.r += 40 * dt; r.a -= .5 * dt;
    if (r.a <= 0) ripples.splice(i, 1);
  }
  fish.forEach(f => updateFish(f, dt, now));
  render();
  requestAnimationFrame(frame);
}

let dirtTimer = 0, pearlTimer = 0, saveTimer = 0, calmTimer = 0;

const CALM_BASE = [
  'Наблюдение за аквариумом замедляет дыхание',
  'Рыбки чувствуют регулярность — возвращайтесь завтра',
  'Всё спокойно',
  'Мягкий свет, тихая вода',
  'Здесь спешить некуда'
];

function calmText() {
  const avgSat = fish.length ? fish.reduce((a, f) => a + f.sat, 0) / fish.length : 100;
  if (avgSat < 34) return 'Рыбки слегка проголодались — пара хлопьев не помешает';
  if (dirt.length > 34) return 'Вода помутнела — скребок вернёт ей ясность';
  if (ground.length) return 'На дне поблёскивает жемчуг';
  if (S.streak > 2) return 'Серия визитов: ' + S.streak + ' дней. Аквариум это ценит';
  return CALM_BASE[Math.floor(rand(CALM_BASE.length))];
}

function sysTick() {
  const now = Date.now();
  fish.forEach(f => { f.sat = Math.max(8, f.sat - .013); });
  dirtTimer += 1;
  if (dirtTimer >= 78 && dirt.length < 80) { dirtTimer = 0; addDirtAt(rand(W), undefined, 1); }
  pearlTimer += 1;
  if (pearlTimer >= 15) {
    pearlTimer = 0;
    if (ground.length < 8) {
      fish.forEach(f => {
        const sp = SPECIES[f.sp];
        if (f.sat > 65 && Math.random() < sp.pearl) spawnPearlAt(f.x);
      });
    }
  }
  if (document.body.classList.contains('zen')) S.stats.zenSec += 1;
  saveTimer += 1;
  if (saveTimer >= 10) { saveTimer = 0; saveNow(); }
  calmTimer += 1;
  if (calmTimer >= 6) {
    calmTimer = 0;
    $('calmLine').textContent = calmText();
  }
  updateMeter();
}

function cleanliness() { return clamp(1 - dirt.length / 55, 0, 1); }

function updateMeter() {
  $('mClean').style.width = Math.round(cleanliness() * 100) + '%';
}

function updateHUD() {
  $('pPearls').textContent = S.pearls;
  $('pDay').textContent = S.day;
  updateMeter();
}

function tankPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  audio();
  if (!started) return;
  if (document.body.classList.contains('zen')) { exitZen(); return; }
  const p = tankPos(e);
  px = p.x; py = p.y;
  for (let i = ground.length - 1; i >= 0; i--) {
    const g = ground[i];
    if (Math.hypot(g.x - p.x, g.y - p.y) < 17) { collectPearl(g); return; }
  }
  if (mode === 'feed' && p.y < sandTop - 8) {
    sprinkle(p.x, p.y);
    ripples.push({ x: p.x, y: p.y, r: 3, a: .4 });
  } else if (mode === 'clean') {
    wiping = true;
    doWipe(p.x, p.y);
  } else {
    ripples.push({ x: p.x, y: p.y, r: 3, a: .45 });
    SND.ripple();
    const now = Date.now();
    fish.forEach(f => {
      if (!SPECIES[f.sp].bottom && Math.hypot(f.x - p.x, f.y - p.y) < 150) {
        f.curX = p.x + rand(60) - 30; f.curY = p.y + rand(50) - 25;
        f.curUntil = now + 2400;
      }
    });
  }
});

cv.addEventListener('pointermove', e => {
  const p = tankPos(e);
  px = p.x; py = p.y;
  pointerInTank = p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H;
  if (wiping && mode === 'clean') doWipe(p.x, p.y);
});

cv.addEventListener('pointerleave', () => { pointerInTank = false; });

window.addEventListener('pointerup', () => {
  if (wiping && mode === 'clean') {
    wiping = false;
    checkCleanBonus();
  }
});

function doWipe(x, y) {
  let removed = 0;
  for (let i = dirt.length - 1; i >= 0; i--) {
    const d = dirt[i];
    if (Math.hypot(d.x - x, d.y - y) < 36) { dirt.splice(i, 1); removed++; }
  }
  if (removed) {
    wipeSession += removed;
    S.stats.wipes += removed;
    if (Math.random() < .3) SND.wipe();
  }
}

function checkCleanBonus() {
  const now = Date.now();
  if ((dirt.length === 0 || wipeSession >= 14) && wipeSession >= 12 && now - cleanBonusAt > 45 * 60e3 && started) {
    cleanBonusAt = now;
    S.pearls += 1;
    SND.pearl();
    toast('Кристально чистая вода. Жемчужина за старание +1');
    updateHUD();
    saveNow();
  }
}

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (document.body.classList.contains('zen')) exitZen();
    else setMode('idle');
  }
});

function initUI() {
  $('themeBtn').onclick = () => {
    lsSet(K_THEME, lsGet(K_THEME, 'dark') === 'dark' ? 'light' : 'dark');
    applyTheme();
  };
  $('soundBtn').onclick = () => {
    soundOn = !soundOn;
    lsSet(K_SOUND, soundOn ? '1' : '0');
    renderSoundIcon();
    if (soundOn) { audio(); SND.plip(); }
  };
  $('rulesBtn').onclick = () => {
    showInfo('Как заботиться', RULES_HTML, [{ text: 'Понятно', fn: hideOverlay }]);
  };
  $('btnFeed').onclick = () => { if (!started) return; setMode(mode === 'feed' ? 'idle' : 'feed'); };
  $('btnClean').onclick = () => { if (!started) return; setMode(mode === 'clean' ? 'idle' : 'clean'); };
  $('btnFish').onclick = () => { if (!started) return; shopFish(); };
  $('btnPlant').onclick = () => { if (!started) return; shopPlant(); };
  $('btnZen').onclick = () => { if (!started) return; document.body.classList.contains('zen') ? exitZen() : enterZen(); };
  $('zenExit').onclick = () => { if (document.body.classList.contains('zen')) exitZen(); };
  $('overlay').addEventListener('pointerdown', e => {
    if (e.target === $('overlay')) hideOverlay();
  });
}

function hydrate() {
  fish = S.fish.map(fd => {
    const f = Object.assign({}, fd);
    if (f.fx !== undefined) { f.x = W * f.fx; f.y = water.top + (water.bottom - water.top) * f.fy; delete f.fx; delete f.fy; }
    f.x = clamp(f.x || W * .5, 24, W - 24);
    f.y = clamp(f.y || water.top + 60, water.top + 12, water.bottom - 4);
    f.ph = f.ph || rand(6.28);
    f.face = 1;
    return f;
  });
  plants = S.plants.map(pd => Object.assign({ st: plantStage(pd) }, pd));
  dirt = S.dirt || [];
  ground = S.ground || [];
}

function init() {
  initUI();
  $('rulesBtn').innerHTML = ICON_INFO;
  applyTheme();
  renderSoundIcon();
  resize();
  const fresh = load();
  hydrate();
  dailyProceed();
  updateHUD();
  $('calmLine').textContent = calmText();
  if (fresh) {
    showInfo('Ваш аквариум', 'Тёплая вода, мягкий свет и маленькая жизнь, о которой можно заботиться.<br><br>' +
      'Кормите рыбок, сажайте растения, наблюдайте — и аквариум будет расти день за днём.<br><br>' +
      'Здесь никто не болеет и не умирает: это тихое место, куда приятно возвращаться.', [
      { text: 'Погрузиться', cls: 'primary', fn: () => { playStart(); hideOverlay(); showToast('Две юные гуппи уже осваиваются', 600); } }
    ]);
  } else {
    playStart();
    started = true;
    if (dailyToasts.length) {
      SND.day();
      dailyToasts.forEach((t, i) => showToast(t, i * 700));
    }
  }
  window.addEventListener('beforeunload', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(tank);
  window.addEventListener('resize', resize);
  setInterval(sysTick, 1000);
  requestAnimationFrame(frame);
}

window.AK = {
  get S() { return S; },
  get mode() { return mode; },
  get counts() { return { fish: fish.length, plants: plants.length, dirt: dirt.length, ground: ground.length, flakes: flakes.length }; },
  addDirt(n) { for (let i = 0; i < n; i++) addDirtAt(rand(W), undefined, 1); updateMeter(); },
  spawnPearl(x, y) { spawnPearlAt(x === undefined ? W / 2 : x, y); },
  pearls() { return S.pearls; },
  avgSat() { return fish.length ? Math.round(fish.reduce((a, f) => a + f.sat, 0) / fish.length) : 0; },
  simulateNewDay() { S.lastDay -= 1; dailyToasts = []; dailyProceed(); updateHUD(); },
  forceSave: saveNow,
  setMode
};

init();
