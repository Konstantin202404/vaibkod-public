'use strict';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = n => Math.random() * n;

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function lsGet(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

const KEY = 'sklad_v1';
const K_SOUND = 'sklad_sound';

let S = { v: 1, level: 1, bestEndless: 0 };
try { const d = JSON.parse(lsGet(KEY, 'null')); if (d && d.v === 1) S = Object.assign(S, d); } catch (e) {}

let soundOn = lsGet(K_SOUND, '1') === '1';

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

function osc(type, freq, dur, vol, delay, slideTo) {
  if (!soundOn) return;
  try {
    const ac = audio();
    const t0 = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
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
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = freq;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t0);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  } catch (e) {}
}

const SND = {
  click() {
    osc('square', 660, .05, .13);
    osc('square', 990, .04, .08, .02);
    noiseHit(.03, .05, 3000, 0);
  },
  err() { osc('sawtooth', 150, .18, .11, 0, 90); },
  whoosh() { noiseHit(.1, .06, 800); },
  stars() { [523, 659, 784].forEach((f, i) => osc('square', f, .09, .09, i * .07)); },
  key() { osc('sine', 1250, .07, .1); osc('sine', 1875, .05, .06, .04); },
  unlock() { osc('square', 880, .07, .1); osc('square', 1318, .1, .1, .06); },
  banner() { [392, 523, 659].forEach((f, i) => osc('square', f, .1, .08, i * .08)); },
  buzz() { osc('sawtooth', 110, .2, .1, 0, 70); },
  start() { [523, 659, 784, 1046].forEach((f, i) => osc('square', f, .1, .1, i * .08)); }
};

const CATS = ['dish', 'tool', 'toy'];
const CAT_NAMES = { dish: 'Посуда', tool: 'Инструменты', toy: 'Игрушки' };
const COLORS = [
  { id: 'red', name: 'Красное', col: '#e05a5a' },
  { id: 'blue', name: 'Синее', col: '#4a8ad8' },
  { id: 'green', name: 'Зелёное', col: '#5ab86a' },
  { id: 'yellow', name: 'Жёлтое', col: '#e8b84a' }
];

const ITEMS = [
  { id: 'cup', cat: 'dish', name: 'Кружка', col: '#e05a5a' },
  { id: 'plate', cat: 'dish', name: 'Тарелка', col: '#dfe4f0' },
  { id: 'teapot', cat: 'dish', name: 'Чайник', col: '#7ac8b8' },
  { id: 'spoon', cat: 'dish', name: 'Ложка', col: '#aebfd8' },
  { id: 'pot', cat: 'dish', name: 'Кастрюля', col: '#4a6a9a' },
  { id: 'glass', cat: 'dish', name: 'Стакан', col: '#e8b84a' },
  { id: 'hammer', cat: 'tool', name: 'Молоток', col: '#b08050' },
  { id: 'wrench', cat: 'tool', name: 'Ключ', col: '#8a94a8' },
  { id: 'screwdriver', cat: 'tool', name: 'Отвёртка', col: '#e8c84a' },
  { id: 'saw', cat: 'tool', name: 'Пила', col: '#9aa8b8' },
  { id: 'axe', cat: 'tool', name: 'Топор', col: '#b08050' },
  { id: 'pliers', cat: 'tool', name: 'Плоскогубцы', col: '#d87a6a' },
  { id: 'ball', cat: 'toy', name: 'Мяч', col: '#e05a5a' },
  { id: 'teddy', cat: 'toy', name: 'Мишка', col: '#b08858' },
  { id: 'duck', cat: 'toy', name: 'Утёнок', col: '#f0d048' },
  { id: 'block', cat: 'toy', name: 'Кубик', col: '#5a8ad8' },
  { id: 'yula', cat: 'toy', name: 'Юла', col: '#c86ad8' },
  { id: 'robot', cat: 'toy', name: 'Робот', col: '#9aa8b8' },
  { id: 'apple', cat: 'dish', name: 'Яблоко', col: '#e05a5a' },
  { id: 'carrot', cat: 'dish', name: 'Морковь', col: '#e89040' },
  { id: 'cheese', cat: 'dish', name: 'Сыр', col: '#f0c840' },
  { id: 'broccoli', cat: 'dish', name: 'Брокколи', col: '#5ab86a' },
  { id: 'milk', cat: 'dish', name: 'Молоко', col: '#f0f0f0' },
  { id: 'donut', cat: 'dish', name: 'Пончик', col: '#f0a8c0' },
  { id: 'shirt', cat: 'toy', name: 'Футболка', col: '#5a8ad8' },
  { id: 'sock', cat: 'toy', name: 'Носок', col: '#e8b84a' },
  { id: 'cap', cat: 'toy', name: 'Кепка', col: '#5ab86a' },
  { id: 'mitten', cat: 'toy', name: 'Варежка', col: '#e05a5a' },
  { id: 'scarf', cat: 'toy', name: 'Шарф', col: '#e89040' },
  { id: 'boot', cat: 'toy', name: 'Ботинок', col: '#8a6a4a' },
  { id: 'toy-hammer', cat: 'toy', name: 'Игрушечный молоток', col: '#f0d048', decoy: true },
  { id: 'toy-iron', cat: 'toy', name: 'Игрушечный утюг', col: '#6ee87a', decoy: true },
  { id: 'toy-saw', cat: 'toy', name: 'Игрушечная пила', col: '#f0d048', decoy: true }
];

let W = 390, H = 620, dpr = 1;

let state = 'menu';
let level = S.level;
let rule = 'category';
let ruleLabel = '';
let passes = 1, pass = 1;
let stack = [];
let stackSource = [];
let boxes = [];
let attempts = 0, mistakes = 0;
let bannerT = 0, bannerText = '';
let endless = false;
let endlessScore = 0;
let particles = [];
let shakeT = 0;
let levelStart = 0;
let flyingItems = [];

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');

function saveNow() { lsSet(KEY, JSON.stringify(S)); }

function rr(x, y, w, h, r, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function rrStroke(x, y, w, h, r, col, lw) {
  ctx.strokeStyle = col;
  ctx.lineWidth = lw || 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.stroke();
}

function ell(x, y, rx, ry, col) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
}

function circ(x, y, r, col) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}

function ln(x1, y1, x2, y2, col, w) {
  ctx.strokeStyle = col;
  ctx.lineWidth = w || 2;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function poly(pts, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  pts.forEach((p, i) => { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
  ctx.closePath(); ctx.fill();
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + k, 0, 255), g = clamp(((n >> 8) & 255) + k, 0, 255), b = clamp((n & 255) + k, 0, 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}

function vgrad(y0, y1, base, k1, k2) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, shade(base, k1));
  g.addColorStop(1, shade(base, k2));
  return g;
}

function hgrad(x0, x1, base, k1, k2) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, shade(base, k2));
  g.addColorStop(.45, shade(base, k1));
  g.addColorStop(1, shade(base, k2));
  return g;
}

function star(x, y, R, r, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr2 = i % 2 ? r : R;
    if (i) ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
    else ctx.moveTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
  }
  ctx.closePath();
  ctx.fill();
}

function drawItem(id, x, y, s, tint) {
  const def = ITEMS.find(i => i.id === id);
  const base = tint || (def ? def.col : '#e8c98a');
  const dark = shade(base, -46), light = shade(base, 62), mid = shade(base, -20);
  ctx.save();
  ctx.translate(x, y);
  const k = s / 40;
  ctx.scale(k, k);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (id === 'key') {
    ctx.strokeStyle = '#f0d090';
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.arc(-5, 0, 4.8, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-.2, 4.8); ctx.lineTo(-.2, 13.5); ctx.moveTo(-.2, 8); ctx.lineTo(4, 8); ctx.moveTo(-.2, 12); ctx.lineTo(4, 12); ctx.stroke();
    circ(-5, 0, 1.7, '#14171f');
    ctx.restore();
    return;
  }
  switch (id) {
    case 'cup': {
      const bg = ctx.createLinearGradient(-10, 0, 10, 0);
      bg.addColorStop(0, dark); bg.addColorStop(.35, light); bg.addColorStop(.72, base); bg.addColorStop(1, dark);
      ctx.beginPath();
      ctx.moveTo(-10, -9);
      ctx.bezierCurveTo(-10.8, 3, -9, 9.4, -6.6, 10.4);
      ctx.lineTo(6.6, 10.4);
      ctx.bezierCurveTo(9, 9.4, 10.8, 3, 10, -9);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(10.6, -1, 5.8, -.9, .95);
      ctx.arc(10.6, -1, 2.3, .95, -.9, true);
      ctx.closePath();
      ctx.fillStyle = mid;
      ctx.fill();
      ell(0, -8.8, 10, 3.1, dark);
      ell(0, -8.5, 8.6, 2.3, '#6a4a30');
      ell(-2.2, -9, 3.2, .9, '#8a6242');
      rr(-7.8, -4.6, 2.4, 9.6, 1.2, 'rgba(255,255,255,.35)');
      break;
    }
    case 'plate': {
      const pg = ctx.createRadialGradient(-3, -3, 2, 0, 0, 17.5);
      pg.addColorStop(0, light);
      pg.addColorStop(.6, base);
      pg.addColorStop(1, dark);
      ell(0, 0, 17.4, 10, pg);
      ell(0, -.8, 12, 6.8, light);
      ell(0, -1.2, 10.4, 5.6, shade(base, 14));
      ctx.strokeStyle = 'rgba(0,0,0,.12)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(0, -1, 10.4, 5.6, 0, Math.PI * .08, Math.PI * .92); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(0, 0, 15.4, 8.7, 0, Math.PI * 1.08, Math.PI * 1.68); ctx.stroke();
      break;
    }
    case 'teapot': {
      const bg = ctx.createRadialGradient(-4, -2, 2, 2, 4, 16);
      bg.addColorStop(0, light);
      bg.addColorStop(.55, base);
      bg.addColorStop(1, dark);
      ctx.beginPath();
      ctx.moveTo(-11, -2);
      ctx.bezierCurveTo(-17, -4, -18.6, -9, -17.6, -10.6);
      ctx.bezierCurveTo(-15, -10, -12, -7, -10, -5.4);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 1.4, 13, 10.6, 0, 0, 7);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(12.6, -3, 6.4, -1.15, 1.05); ctx.stroke();
      ell(0, -7.8, 8.6, 3, dark);
      ctx.beginPath();
      ctx.ellipse(0, -9.4, 5.4, 2.6, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = mid;
      ctx.fill();
      circ(0, -13.2, 2.2, dark);
      circ(-.7, -13.8, .7, light);
      ell(-4.8, -1, 3.8, 2.6, 'rgba(255,255,255,.45)');
      break;
    }
    case 'spoon': {
      const sg = ctx.createRadialGradient(-2, -13, 1, 0, -9, 9);
      sg.addColorStop(0, light);
      sg.addColorStop(.6, base);
      sg.addColorStop(1, dark);
      ell(0, -10.4, 6.6, 9, sg);
      ell(-1.6, -12.4, 2, 1.1, 'rgba(255,255,255,.55)');
      const hg = ctx.createLinearGradient(-3, 0, 3, 0);
      hg.addColorStop(0, dark); hg.addColorStop(.5, light); hg.addColorStop(1, dark);
      ctx.beginPath();
      ctx.moveTo(-2, -3.6);
      ctx.quadraticCurveTo(-3, 5, -1.7, 13.8);
      ctx.lineTo(1.7, 13.8);
      ctx.quadraticCurveTo(3, 5, 2, -3.6);
      ctx.closePath();
      ctx.fillStyle = hg;
      ctx.fill();
      break;
    }
    case 'pot': {
      const bg = ctx.createLinearGradient(-12, 0, 12, 0);
      bg.addColorStop(0, dark); bg.addColorStop(.3, light); bg.addColorStop(.75, base); bg.addColorStop(1, dark);
      rr(-12, -6, 24, 15.4, 3, '___');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-12, -5.6);
      ctx.lineTo(12, -5.6);
      ctx.lineTo(11, 9.4);
      ctx.quadraticCurveTo(0, 10.8, -11, 9.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = bg;
      rr(-13.4, -10.6, 26.8, 4.8, 2.3, dark);
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(-13.4, -1, 4, 1.2, 2.3); ctx.strokeStyle = dark; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.beginPath(); ctx.arc(13.4, -1, 4, -.9, .2); ctx.stroke();
      ell(0, -5.8, 11.6, 2.2, dark);
      ell(0, -6, 10.4, 1.7, shade(base, 30));
      rr(-2.4, -14.4, 4.8, 4.6, 2, dark);
      ell(0, -15, 2.4, 1.6, light);
      break;
    }
    case 'glass': {
      poly([[-10, -12], [10, -12], [6.8, 12], [-6.8, 12]], hexA(base, .3));
      poly([[-9.2, -3.6], [9.2, -3.6], [6.8, 11.2], [-6.8, 11.2]], hexA(base, .75));
      ell(0, -3.6, 9.2, 1.9, hexA(light, .8));
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(10, -12); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.moveTo(10, -12); ctx.lineTo(6.8, 12); ctx.stroke();
      rr(-5.2, -1, 2.2, 8.6, 1.1, 'rgba(255,255,255,.5)');
      ell(0, 12.4, 6.8, 1.5, dark);
      break;
    }
    case 'hammer': {
      ctx.save();
      ctx.rotate(-.62);
      const hg = ctx.createLinearGradient(-2.4, 0, 2.4, 0);
      hg.addColorStop(0, '#a07840'); hg.addColorStop(.4, '#e0b878'); hg.addColorStop(1, '#8a6238');
      rr(-2.3, -5, 4.6, 22.4, 2.2, '___');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(-2.3, -5);
      ctx.lineTo(2.3, -5);
      ctx.lineTo(2.3, 17.4);
      ctx.quadraticCurveTo(0, 18.6, -2.3, 17.4);
      ctx.closePath();
      ctx.fill();
      ln(-1, -1, 1, -1, '#a07840', 1);
      ln(-1, 2, 1, 2, '#a07840', 1);
      const mg = ctx.createLinearGradient(0, -10, 0, -3);
      mg.addColorStop(0, '#d8e0ec'); mg.addColorStop(.5, '#9aa8b8'); mg.addColorStop(1, '#6a788c');
      rr(-12, -10, 21, 6.8, 2, '___');
      ctx.fillStyle = mg;
      rr(-12, -10, 21, 6.8, 2, '___');
      ctx.fillStyle = mg;
      poly([[-12, -9.4], [-17.6, -11.4], [-14.6, -6]], '#9aa8b8');
      poly([[-12, -3.8], [-16.4, -1.4], [-13.2, 2.4]], '#9aa8b8');
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-11, -8.6); ctx.lineTo(8, -8.6); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'wrench': {
      ctx.save();
      ctx.rotate(-.62);
      const mg = ctx.createLinearGradient(-8, 0, 8, 0);
      mg.addColorStop(0, '#6a788c'); mg.addColorStop(.45, '#c8d4e4'); mg.addColorStop(1, '#5a6478');
      poly([[-4.6, -17], [4.6, -17], [4.6, -8], [7.6, -4.6], [7.6, .5], [-7.6, .5], [-7.6, -4.6], [-4.6, -8]], '___');
      ctx.fillStyle = mg;
      poly([[-4.6, -17], [4.6, -17], [4.6, -8], [7.6, -4.6], [7.6, .5], [-7.6, .5], [-7.6, -4.6], [-4.6, -8]], '___');
      ctx.fillStyle = mg;
      poly([[-2.7, -13.8], [2.7, -13.8], [2.7, -8], [4.9, -5.4], [4.9, -4], [-4.9, -4], [-4.9, -5.4], [-2.7, -8]], '#3a4150');
      rr(-3.4, .5, 6.8, 13, 3.2, '___');
      ctx.fillStyle = mg;
      rr(-3.4, .5, 6.8, 13, 3.2, '___');
      circ(0, 13.6, 5, mg);
      circ(0, 13.6, 2.7, '#3a4150');
      ctx.strokeStyle = 'rgba(255,255,255,.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-1.2, 3); ctx.lineTo(-1.2, 9.4); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'screwdriver': {
      const hg = ctx.createLinearGradient(-4.6, 0, 4.6, 0);
      hg.addColorStop(0, dark); hg.addColorStop(.4, light); hg.addColorStop(1, mid);
      rr(-4.6, -15.4, 9.2, 11.4, 4.6, '___');
      ctx.fillStyle = hg;
      rr(-4.6, -15.4, 9.2, 11.4, 4.6, '___');
      ln(-2.4, -12.8, 2.4, -12.8, dark, 1.2);
      ln(-2.6, -9.6, 2.6, -9.6, dark, 1.2);
      poly([[-4.6, -6], [4.6, -6], [2.4, -2.4], [-2.4, -2.4]], shade(base, -35));
      const sg = ctx.createLinearGradient(-1.5, 0, 1.5, 0);
      sg.addColorStop(0, '#6a788c'); sg.addColorStop(.5, '#c8d4e4'); sg.addColorStop(1, '#7a8698');
      rr(-1.5, -2.4, 3, 15.4, 1, '___');
      ctx.fillStyle = sg;
      rr(-1.5, -2.4, 3, 15.4, 1, '___');
      poly([[-1.5, 13], [1.5, 13], [0, 16.4]], '#c8d0dc');
      break;
    }
    case 'saw': {
      ctx.save();
      ctx.rotate(-.32);
      const mg = ctx.createLinearGradient(0, -8, 0, 10);
      mg.addColorStop(0, '#d8e0ec'); mg.addColorStop(.55, '#9aa8b8'); mg.addColorStop(1, '#5a6478');
      poly([[-16.4, -8], [10, -8], [10, 6], [-16.4, 6]], '___');
      ctx.fillStyle = mg;
      poly([[-16.4, -8], [10, -8], [10, 6], [-16.4, 6]], '___');
      ctx.fillStyle = mg;
      for (let i = 0; i < 6; i++) poly([[-16.4 + i * 4.5, 6], [-14.5 + i * 4.5, 10.8], [-12.6 + i * 4.5, 6]], '#7a8698');
      const wgd = ctx.createLinearGradient(9, 0, 20, 0);
      wgd.addColorStop(0, '#e0b878'); wgd.addColorStop(1, '#a07840');
      rr(9.4, -7.6, 11, 11, 3.4, '___');
      ctx.fillStyle = wgd;
      rr(9.4, -7.6, 11, 11, 3.4, '___');
      circ(14.8, -2.2, 2.1, '#6a4a30');
      circ(11.4, 1, 1.4, '#6a4a30');
      ctx.restore();
      break;
    }
    case 'axe': {
      ctx.save();
      ctx.rotate(.34);
      const hg = ctx.createLinearGradient(-2.2, 0, 2.2, 0);
      hg.addColorStop(0, '#e0b878'); hg.addColorStop(1, '#8a6238');
      rr(-2.2, -11, 4.4, 25.4, 2.2, '___');
      ctx.fillStyle = hg;
      rr(-2.2, -11, 4.4, 25.4, 2.2, '___');
      ctx.beginPath();
      ctx.moveTo(2.2, -15.4);
      ctx.quadraticCurveTo(15.4, -13, 14, -1.4);
      ctx.quadraticCurveTo(13, 4.4, 2.2, -1.4);
      ctx.closePath();
      const ag = ctx.createLinearGradient(2, -8, 14, -2);
      ag.addColorStop(0, '#c8d4e4'); ag.addColorStop(.6, '#8a96a8'); ag.addColorStop(1, '#5a6478');
      ctx.fillStyle = ag;
      ctx.fill();
      ctx.strokeStyle = '#e8eef8';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(12.6, -11); ctx.quadraticCurveTo(13.6, -6.4, 12.2, -2.6); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'pliers': {
      ctx.save();
      ctx.rotate(.14);
      poly([[-8.6, -15.4], [-3.4, -15.4], [-1.4, -5.4], [-4.4, -5.4]], '#9aa8b8');
      poly([[8.6, -15.4], [3.4, -15.4], [1.4, -5.4], [4.4, -5.4]], '#7a8698');
      circ(0, -4.4, 2.5, '#5a6478');
      circ(-.6, -4.8, .8, '#c8d4e4');
      const gg = ctx.createLinearGradient(-11, 4, -4, 12);
      gg.addColorStop(0, dark); gg.addColorStop(1, light);
      ctx.strokeStyle = base;
      ctx.lineWidth = 4.8;
      ctx.beginPath(); ctx.moveTo(-3.4, -2.4); ctx.quadraticCurveTo(-8, 4, -11.6, 12.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3.4, -2.4); ctx.quadraticCurveTo(8, 4, 11.6, 12.4); ctx.stroke();
      ctx.strokeStyle = shade(base, -35);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-9.4, 9.4); ctx.lineTo(-5, 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9.4, 9.4); ctx.lineTo(5, 5); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'ball': {
      const bg = ctx.createRadialGradient(-4.6, -5.4, 2, 0, 0, 14);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(.25, light);
      bg.addColorStop(1, dark);
      circ(0, 0, 13.4, '___');
      ctx.fillStyle = bg;
      circ(0, 0, 13.4, '___');
      ctx.fillStyle = bg;
      const bp = [];
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
        bp.push([Math.cos(a) * 5, Math.sin(a) * 5]);
      }
      poly(bp, base);
      ctx.strokeStyle = shade(base, -35);
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
        ctx.beginPath();
        ctx.moveTo(bp[i][0], bp[i][1]);
        ctx.quadraticCurveTo(Math.cos(a) * 13.8, Math.sin(a) * 13.8, bp[(i + 1) % 5][0], bp[(i + 1) % 5][1]);
        ctx.stroke();
      }
      ell(-4.6, -6, 3.4, 2.2, 'rgba(255,255,255,.55)');
      break;
    }
    case 'teddy': {
      circ(-6.8, -13.4, 3.9, base);
      circ(6.8, -13.4, 3.9, base);
      circ(-6.8, -13.4, 2.1, '#e8d0a8');
      circ(6.8, -13.4, 2.1, '#e8d0a8');
      const hg = ctx.createRadialGradient(-2, -11, 2, 0, -8, 10);
      hg.addColorStop(0, shade(base, 40)); hg.addColorStop(1, shade(base, -14));
      circ(0, -8.6, 8.6, '___');
      ctx.fillStyle = hg;
      circ(0, -8.6, 8.6, '___');
      ctx.fillStyle = hg;
      const bgr = ctx.createRadialGradient(-3, 3, 2, 0, 6, 12);
      bgr.addColorStop(0, shade(base, 34)); bgr.addColorStop(1, shade(base, -18));
      ell(0, 6.4, 10.6, 9, '___');
      ctx.fillStyle = bgr;
      ell(0, 6.4, 10.6, 9, '___');
      ctx.fillStyle = bgr;
      ell(-9.6, 2.4, 3.4, 5.8, base);
      ell(9.6, 2.4, 3.4, 5.8, base);
      ell(0, 7, 5.8, 4.6, '#e8d0a8');
      ell(0, -5, 5, 3.6, '#e8d0a8');
      circ(0, -6, 1.6, '#3a2c1e');
      ctx.strokeStyle = '#3a2c1e';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, -4.6); ctx.lineTo(0, -3.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -2.4, 2, .4, Math.PI - .4); ctx.stroke();
      circ(-3.6, -10.4, 1.3, '#2a2430');
      circ(3.6, -10.4, 1.3, '#2a2430');
      circ(-2.6, -11, .4, '#ffffff');
      circ(4.4, -11, .4, '#ffffff');
      break;
    }
    case 'duck': {
      const bg = ctx.createRadialGradient(-2, 0, 2, 0, 4, 15);
      bg.addColorStop(0, shade(base, 40)); bg.addColorStop(1, shade(base, -22));
      ell(0, 5, 13.4, 9.4, '___');
      ctx.fillStyle = bg;
      ell(0, 5, 13.4, 9.4, '___');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-11, 2);
      ctx.quadraticCurveTo(-17.4, -1.4, -13, -5.4);
      ctx.quadraticCurveTo(-9, -3, -7, 0);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      const hdg = ctx.createRadialGradient(5.4, -10, 1.4, 7.4, -7.4, 8.4);
      hdg.addColorStop(0, shade(base, 44)); hdg.addColorStop(1, shade(base, -16));
      circ(7.4, -7.4, 7.6, '___');
      ctx.fillStyle = hdg;
      circ(7.4, -7.4, 7.6, '___');
      ctx.fillStyle = hdg;
      ctx.save();
      ctx.translate(15.6, -5.6);
      ctx.rotate(.24);
      ell(0, -.4, 4.4, 2.5, '#e88a3a');
      ell(0, 2, 3.9, 1.7, '#d87a2a');
      ctx.restore();
      circ(9.2, -9.4, 1.5, '#2a2430');
      circ(8.7, -9.9, .5, '#ffffff');
      ctx.strokeStyle = shade(base, -40);
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(-1.4, 4.4, 5.4, -.4, 1.6); ctx.stroke();
      break;
    }
    case 'block': {
      poly([[-11, -6], [-5.4, -13.4], [14.6, -13.4], [9, -6]], shade(base, 45));
      poly([[9, -6], [14.6, -13.4], [14.6, 5.4], [9, 11.4]], shade(base, -38));
      const fg = ctx.createLinearGradient(-11, 0, 9, 0);
      fg.addColorStop(0, shade(base, 18)); fg.addColorStop(1, shade(base, -18));
      rr(-11, -6, 20, 17.4, 2, '___');
      ctx.fillStyle = fg;
      rr(-11, -6, 20, 17.4, 2, '___');
      ctx.fillStyle = fg;
      ctx.strokeStyle = 'rgba(0,0,0,.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-11, -6); ctx.lineTo(-5.4, -13.4); ctx.lineTo(14.6, -13.4); ctx.lineTo(14.6, 5.4); ctx.lineTo(9, 11.4);
      ctx.moveTo(9, -6); ctx.lineTo(14.6, -13.4);
      ctx.moveTo(-11, -6); ctx.lineTo(9, -6); ctx.lineTo(9, 11.4);
      ctx.stroke();
      ctx.fillStyle = '#f8f4ec';
      ctx.font = 'bold 12px "Segoe UI",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('А', -1, 3.4);
      break;
    }
    case 'yula': {
      ctx.beginPath();
      ctx.arc(0, -7, 5.4, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = light;
      ctx.fill();
      poly([[-8.4, -6], [8.4, -6], [3.4, 7.4], [-3.4, 7.4]], base);
      poly([[-8.4, -6], [8.4, -6], [6.6, -1.4], [-6.4, -1.4]], light);
      poly([[-3.4, 7.4], [3.4, 7.4], [1.4, 11.4], [-1.4, 11.4]], mid);
      circ(1.4, 12.4, 1.4, dark);
      circ(0, -12.4, 2.4, dark);
      circ(-.8, -13.2, .8, light);
      ln(-6.4, -1.4, 6.4, -1.4, dark, 1.4);
      break;
    }
    case 'robot': {
      ln(0, -13, 0, -16, '#8a94a8', 1.6);
      circ(0, -17.6, 2.1, '#f0b020');
      const hdg = ctx.createLinearGradient(-8, 0, 8, 0);
      hdg.addColorStop(0, shade(base, -18)); hdg.addColorStop(.45, light); hdg.addColorStop(1, shade(base, -30));
      rr(-8.4, -13.4, 16.8, 10.4, 3, '___');
      ctx.fillStyle = hdg;
      rr(-8.4, -13.4, 16.8, 10.4, 3, '___');
      ctx.fillStyle = hdg;
      rr(-6.4, -11.4, 12.8, 5.6, 2, '#2a2430');
      circ(-2.9, -8.6, 1.7, '#7ad8e8');
      circ(2.9, -8.6, 1.7, '#7ad8e8');
      circ(-2.4, -9.2, .5, '#ffffff');
      const bdg = ctx.createLinearGradient(-10, 0, 10, 0);
      bdg.addColorStop(0, shade(base, -26)); bdg.addColorStop(.4, light); bdg.addColorStop(1, shade(base, -34));
      rr(-10.4, -.4, 20.8, 12.4, 3, '___');
      ctx.fillStyle = bdg;
      rr(-10.4, -.4, 20.8, 12.4, 3, '___');
      ctx.fillStyle = bdg;
      rr(-6.2, 2.2, 12.4, 7.4, 1.8, '#2a2430');
      circ(-3, 5.9, 1.7, '#f0b020');
      circ(0, 5.9, 1.7, '#7ad8e8');
      circ(3, 5.9, 1.7, '#e05a5a');
      rr(-14.4, .6, 4.4, 9.4, 2.2, mid);
      rr(10, .6, 4.4, 9.4, 2.2, mid);
      rr(-7.2, 12.4, 5.8, 7, 2.2, dark);
      rr(1.4, 12.4, 5.8, 7, 2.2, dark);
      break;
    }
    case 'apple': {
      const ag = ctx.createRadialGradient(-4, -2, 2, 0, 2, 13);
      ag.addColorStop(0, shade(base, 55));
      ag.addColorStop(.55, base);
      ag.addColorStop(1, shade(base, -42));
      ctx.beginPath();
      ctx.moveTo(0, -5.4);
      ctx.bezierCurveTo(-8.4, -11.4, -14.4, -3.4, -11, 4.4);
      ctx.bezierCurveTo(-9, 9.4, -4.4, 12, 0, 10.4);
      ctx.bezierCurveTo(4.4, 12, 9, 9.4, 11, 4.4);
      ctx.bezierCurveTo(14.4, -3.4, 8.4, -11.4, 0, -5.4);
      ctx.closePath();
      ctx.fillStyle = ag;
      ctx.fill();
      ctx.strokeStyle = '#6a4a30';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(0, -6.4); ctx.quadraticCurveTo(.6, -10.4, 2.6, -12.4); ctx.stroke();
      ctx.save();
      ctx.translate(5.4, -11.4);
      ctx.rotate(-.5);
      const lg2 = ctx.createLinearGradient(-4, 0, 4, 0);
      lg2.addColorStop(0, '#7ad88e'); lg2.addColorStop(1, '#4a9a44');
      ell(0, 0, 4.6, 2.2, '___');
      ctx.fillStyle = lg2;
      ell(0, 0, 4.6, 2.2, '___');
      ctx.fillStyle = lg2;
      ctx.restore();
      ell(-4.4, -2, 2.6, 4.4, 'rgba(255,255,255,.4)');
      break;
    }
    case 'carrot': {
      ctx.save();
      ctx.rotate(.42);
      const cg = ctx.createLinearGradient(-5.4, 0, 5.4, 0);
      cg.addColorStop(0, shade(base, 34)); cg.addColorStop(.55, base); cg.addColorStop(1, shade(base, -36));
      poly([[0, -14], [5.4, 12], [-5.4, 12]], '___');
      ctx.fillStyle = cg;
      poly([[0, -14], [5.4, 12], [-5.4, 12]], '___');
      ctx.fillStyle = cg;
      ln(-2, -3, 2.6, -1.8, light, 1.3);
      ln(-1.4, 2.6, 3.4, 3.6, light, 1.3);
      ln(-.8, 7.4, 3, 8.4, light, 1.3);
      ctx.strokeStyle = '#4a9a44';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-1.4, -14.4); ctx.quadraticCurveTo(-4.4, -17.4, -5.4, -20.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1.4, -14.4); ctx.lineTo(1.4, -19.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3.4, -13.4); ctx.quadraticCurveTo(6.4, -16.4, 7.4, -18.4); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'cheese': {
      poly([[1.4, -11.4], [14, 3], [14, 10.4], [1.4, 10.4]], shade(base, -34));
      poly([[-14, 3], [1.4, -11.4], [1.4, 10.4], [-14, 10.4]], base);
      poly([[-14, 3], [1.4, -11.4], [14, 3]], shade(base, 26));
      circ(-5.4, 6.4, 2.2, '#b8902a');
      circ(-5.4, 6.4, 1.2, '#8a6a1a');
      circ(3.4, 7.4, 1.7, '#b8902a');
      circ(3.4, 7.4, .9, '#8a6a1a');
      circ(8.4, 5.4, 1.4, '#b8902a');
      circ(6.4, -2.4, 1.9, '#c89a2a');
      break;
    }
    case 'broccoli': {
      const stg = ctx.createLinearGradient(-3, 0, 3, 0);
      stg.addColorStop(0, '#8ac07a'); stg.addColorStop(1, '#5a9a4a');
      rr(-2.8, 1.4, 5.6, 10.4, 2.6, '___');
      ctx.fillStyle = stg;
      rr(-2.8, 1.4, 5.6, 10.4, 2.6, '___');
      ctx.fillStyle = stg;
      circ(-6.4, -3.4, 5.4, '#4a9a44');
      circ(6.4, -3.4, 5.4, '#4a9a44');
      circ(0, -6.4, 6.6, '#4a9a44');
      const fg2 = ctx.createRadialGradient(-1.4, -8.4, 1.4, 0, -6, 7.4);
      fg2.addColorStop(0, '#8ad894'); fg2.addColorStop(1, '#5ab86a');
      circ(-4.4, -6.4, 4.6, '___');
      ctx.fillStyle = fg2;
      circ(-4.4, -6.4, 4.6, '___');
      ctx.fillStyle = fg2;
      circ(4.4, -6.4, 4.6, '___');
      ctx.fillStyle = fg2;
      circ(0, -8.4, 5, '___');
      ctx.fillStyle = fg2;
      circ(0, -8.4, 5, '___');
      ctx.fillStyle = fg2;
      circ(-3.4, -1.4, 3.4, '#5ab86a');
      circ(3.4, -.4, 3, '#5ab86a');
      circ(1.4, -4.4, 2.6, '#7ad88e');
      ctx.fillStyle = 'rgba(30,80,30,.3)';
      for (let i = 0; i < 8; i++) {
        const a = i * .78;
        circ(Math.cos(a) * 4.4, -4.4 + Math.sin(a) * 3, 1.1, 'rgba(30,80,30,.3)');
      }
      break;
    }
    case 'milk': {
      poly([[9.4, -6], [9.4, 12], [1.4, 12], [1.4, -13.4]], shade(base, -34));
      poly([[-9.4, 12], [-9.4, -6], [0, -13.4], [1.4, -13.4], [1.4, 12]], base);
      poly([[-9.4, -6], [0, -13.4], [0, -6]], light);
      poly([[0, -13.4], [9.4, -6], [0, -6]], shade(base, -12));
      rr(-7.4, -.4, 14.8, 7, 1, '#5a7ac8');
      ctx.fillStyle = '#f8f4ec';
      ctx.font = 'bold 6.4px "Segoe UI",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('МОЛОКО', 0, 3.2);
      ctx.strokeStyle = 'rgba(0,0,0,.12)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-9.4, 12); ctx.lineTo(-9.4, -6); ctx.lineTo(0, -13.4); ctx.lineTo(9.4, -6); ctx.lineTo(9.4, 12); ctx.closePath(); ctx.stroke();
      break;
    }
    case 'donut': {
      const dg = ctx.createRadialGradient(-3, -3, 2, 0, 0, 13);
      dg.addColorStop(0, '#f0c890'); dg.addColorStop(.7, '#d89458'); dg.addColorStop(1, '#b07840');
      circ(0, 0, 12.4, '___');
      ctx.fillStyle = dg;
      circ(0, 0, 12.4, '___');
      ctx.fillStyle = dg;
      const ig = ctx.createLinearGradient(0, -11, 0, 6);
      ig.addColorStop(0, shade(base, 36)); ig.addColorStop(1, shade(base, -24));
      ctx.beginPath();
      ctx.arc(0, 0, 11.4, Math.PI * .93, Math.PI * .07);
      ctx.quadraticCurveTo(10.4, 5.4, 6.6, 3.4);
      ctx.quadraticCurveTo(3.4, 7.4, 0, 3.8);
      ctx.quadraticCurveTo(-3.4, 7.4, -6.6, 3);
      ctx.quadraticCurveTo(-10.4, 5.4, -11.4, 2.4);
      ctx.closePath();
      ctx.fillStyle = ig;
      ctx.fill();
      circ(0, 0, 5, '#3a2418');
      circ(-1.4, -1.4, 1.4, shade(base, 40));
      const sc = ['#7ad8a8', '#f8e8a0', '#7ab8f0', '#f8907a', '#c8f0f8'];
      for (let i = 0; i < 7; i++) {
        const a = i * .9 + .5;
        const rr2 = 6.9 + (i % 2) * 1.9;
        ctx.save();
        ctx.translate(Math.cos(a) * rr2, Math.sin(a) * rr2 * .8 - 1);
        ctx.rotate(a + .7);
        ctx.fillStyle = sc[i % 5];
        ctx.fillRect(-1.5, -.7, 3, 1.4);
        ctx.restore();
      }
      break;
    }
    case 'shirt': {
      poly([[-8.4, -13.4], [-14.4, -9.4], [-12.4, -1.4], [-8.4, -3.4], [-8.4, 12], [8.4, 12], [8.4, -3.4], [12.4, -1.4], [14.4, -9.4], [8.4, -13.4], [4.4, -10.4], [0, -7.4], [-4.4, -10.4]], base);
      poly([[-8.4, -13.4], [-4.4, -10.4], [0, -7.4], [4.4, -10.4], [8.4, -13.4], [4.4, -12.4], [0, -9.4], [-4.4, -12.4]], dark);
      ln(-8.4, -3.4, -8.4, 12, dark, 1.2);
      ln(8.4, -3.4, 8.4, 12, dark, 1.2);
      poly([[-14.4, -9.4], [-12.4, -1.4], [-10.4, -2.4], [-11.4, -8.4]], shade(base, -25));
      poly([[14.4, -9.4], [12.4, -1.4], [10.4, -2.4], [11.4, -8.4]], shade(base, -25));
      circ(0, 4.4, 3.4, light);
      break;
    }
    case 'sock': {
      poly([[-6.4, -12.4], [6.4, -12.4], [6.4, .6], [12.4, 5], [12.4, 10.4], [-6.4, 10.4]], base);
      ell(12.4, 7.9, 4.4, 3.4, dark);
      ell(7.4, 10, 4.6, 2.6, dark);
      rr(-7.4, -14.6, 14.8, 4.4, 2.2, light);
      ln(-5.4, -6.4, 5.4, -6.4, shade(base, -45), 1.5);
      ln(-5.4, -2.4, 5.4, -2.4, shade(base, -45), 1.5);
      break;
    }
    case 'cap': {
      ctx.beginPath();
      ctx.arc(0, -2.4, 10.6, Math.PI, 0);
      ctx.closePath();
      const cg = ctx.createLinearGradient(0, -13, 0, -2);
      cg.addColorStop(0, light); cg.addColorStop(1, shade(base, -22));
      ctx.fillStyle = cg;
      ctx.fill();
      ln(0, -12.4, 0, -2.6, dark, 1.2);
      ctx.beginPath(); ctx.arc(-5.4, -2.4, 10.6, Math.PI * 1.16, Math.PI * 1.5); ctx.stroke();
      const brg = ctx.createLinearGradient(0, -3, 0, 0);
      brg.addColorStop(0, shade(base, -12)); brg.addColorStop(1, shade(base, -45));
      rr(-13.4, -3.4, 28.4, 3.8, 1.9, '___');
      ctx.fillStyle = brg;
      rr(-13.4, -3.4, 28.4, 3.8, 1.9, '___');
      ctx.fillStyle = brg;
      ell(3, -1.4, 7.4, 2, shade(base, -30));
      circ(0, -12.6, 1.9, light);
      break;
    }
    case 'mitten': {
      const mg = ctx.createLinearGradient(-10, -12, 9, 8);
      mg.addColorStop(0, light); mg.addColorStop(.55, base); mg.addColorStop(1, dark);
      ctx.beginPath();
      ctx.arc(-1.4, -2.4, 10, Math.PI * .88, Math.PI * .12);
      ctx.lineTo(8.6, 8.6);
      ctx.lineTo(-11.4, 8.6);
      ctx.closePath();
      ctx.fillStyle = mg;
      ctx.fill();
      ctx.save();
      ctx.translate(-10.4, -1.4);
      ctx.rotate(.5);
      ell(0, 0, 3.4, 5.6, base);
      ctx.restore();
      rr(-12.4, 8.6, 23.4, 5.4, 2.2, light);
      ln(-10.4, 11.4, 9.4, 11.4, dark, 1.4);
      ln(-10.4, 9.8, 9.4, 9.8, dark, 1);
      break;
    }
    case 'scarf': {
      const sg = ctx.createLinearGradient(0, -12.4, 0, -3);
      sg.addColorStop(0, light); sg.addColorStop(1, shade(base, -22));
      rr(-13.4, -12.4, 26.4, 9.4, 3, '___');
      ctx.fillStyle = sg;
      rr(-13.4, -12.4, 26.4, 9.4, 3, '___');
      ctx.fillStyle = sg;
      rr(-13.4, -5.6, 26.4, 3.6, 1.8, dark);
      const tg = ctx.createLinearGradient(5.4, 0, 13.4, 0);
      tg.addColorStop(0, base); tg.addColorStop(1, shade(base, -26));
      rr(5.4, -3.4, 8.4, 16.4, 2.4, '___');
      ctx.fillStyle = tg;
      rr(5.4, -3.4, 8.4, 16.4, 2.4, '___');
      ctx.fillStyle = tg;
      ln(6.4, -2.4, 12.4, -2.4, dark, 1.4);
      ln(6.4, 10.4, 12.4, 10.4, dark, 1.4);
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(6.4 + i * 2, 13.4);
        ctx.lineTo(6.4 + i * 2, 16.4);
        ctx.stroke();
      }
      break;
    }
    case 'boot': {
      const bg = ctx.createLinearGradient(-8.4, 0, 6, 0);
      bg.addColorStop(0, light); bg.addColorStop(1, shade(base, -24));
      poly([[-8.4, -13.4], [-.4, -13.4], [-.4, 1.4], [9.4, 4.4], [13.4, 10.4], [13.4, 11.4], [-8.4, 11.4]], '___');
      ctx.fillStyle = bg;
      poly([[-8.4, -13.4], [-.4, -13.4], [-.4, 1.4], [9.4, 4.4], [13.4, 10.4], [13.4, 11.4], [-8.4, 11.4]], '___');
      ctx.fillStyle = bg;
      poly([[-8.4, -13.4], [-.4, -13.4], [-.4, -9.4], [-8.4, -9.4]], light);
      const sole = ctx.createLinearGradient(0, 10.9, 0, 14.7);
      sole.addColorStop(0, '#4a3a2c'); sole.addColorStop(1, '#2a2018');
      rr(-9.4, 10.9, 23.4, 3.8, 1.9, '___');
      ctx.fillStyle = sole;
      rr(-9.4, 10.9, 23.4, 3.8, 1.9, '___');
      ctx.fillStyle = sole;
      ctx.strokeStyle = light;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-6.4, -10.4); ctx.lineTo(1.4, -10.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6.4, -6.4); ctx.lineTo(-1.4, -6.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1.4, -6.4); ctx.lineTo(-6.4, -10.4); ctx.stroke();
      circ(-5.4, -10.4, .9, '#3a3226');
      circ(-1.4, -6.4, .9, '#3a3226');
      break;
    }
    case 'toy-hammer':
      ctx.save();
      ctx.rotate(-.42);
      const thg = ctx.createLinearGradient(-2, 0, 2, 0);
      thg.addColorStop(0, '#d8b838'); thg.addColorStop(.5, '#f8e878'); thg.addColorStop(1, '#c89828');
      rr(-2, -5.4, 4, 19.4, 2, '___');
      ctx.fillStyle = thg;
      rr(-2, -5.4, 4, 19.4, 2, '___');
      ctx.fillStyle = thg;
      rr(-9.4, -10.4, 18.8, 7, 3.4, '#6ee87a');
      rr(-9.4, -10.4, 18.8, 2.6, 1.5, '#b8f8c8');
      ctx.restore();
      star(10.4, -9.4, 4.4, 1.8, '#f8f4ec');
      break;
    case 'toy-iron':
      poly([[-12.4, -1.4], [-2.4, -10.4], [4.4, -10.4], [13.4, -1.4], [13.4, 7.4], [-12.4, 7.4]], '#6ee87a');
      const tig = ctx.createLinearGradient(0, -9, 0, 6);
      tig.addColorStop(0, '#a8f8b8'); tig.addColorStop(1, '#4ac88a');
      poly([[-12.4, -1.4], [-2.4, -10.4], [4.4, -10.4], [13.4, -1.4], [13.4, 7.4], [-12.4, 7.4]], '___');
      ctx.fillStyle = tig;
      poly([[-12.4, -1.4], [-2.4, -10.4], [4.4, -10.4], [13.4, -1.4], [13.4, 7.4], [-12.4, 7.4]], '___');
      ctx.fillStyle = tig;
      rr(-14.4, 5.4, 28.4, 4.4, 2.2, '#4ac88a');
      ctx.strokeStyle = '#2a8a5a';
      ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(-6.4, -4.4); ctx.quadraticCurveTo(0, -8.4, 6.4, -4.4); ctx.stroke();
      circ(9.4, -4.4, 1.9, '#f8f4ec');
      star(-11.4, -10.4, 3.9, 1.6, '#f0d090');
      break;
    case 'toy-saw':
      ctx.save();
      ctx.rotate(.36);
      poly([[-11.4, -5.4], [9.4, -5.4], [9.4, 8], [-11.4, 8]], '#f0d048');
      for (let i = 0; i < 5; i++) poly([[-11.4 + i * 4.2, 8], [-9.6 + i * 4.2, 11.9], [-7.8 + i * 4.2, 8]], '#f0b020');
      rr(8.4, -7.9, 8.4, 9.4, 2.2, '#6ee87a');
      ctx.restore();
      star(-12.4, -9.4, 3.9, 1.6, '#f0d090');
      break;
  }
  ctx.restore();
}

function boxRect() {}

function shelfGeom(i) {
  const uw = Math.min(W - 28, 400);
  const ux = (W - uw) / 2;
  const top = H * .21;
  const pitch = H * .335 / 3;
  return { x: ux, y: top + i * pitch, w: uw, plank: Math.max(11, H * .016), pitch };
}

function slotX(b, idx) {
  const gi = boxes.indexOf(b);
  const g = shelfGeom(gi);
  if (b.need <= 1) return g.x + g.w / 2;
  const spacing = Math.min(62, (g.w - 76) / (b.need - 1));
  const total = spacing * (b.need - 1);
  return g.x + g.w / 2 - total / 2 + idx * spacing;
}


function drawShelves(t) {
  if (!boxes.length) return;
  const g0 = shelfGeom(0);
  const gLast = shelfGeom(boxes.length - 1);
  const unitBottom = gLast.y + gLast.plank;
  rr(g0.x - 9, g0.y - 12, g0.w + 18, unitBottom - g0.y + 18, 8, 'rgba(58,42,30,.55)');
  rr(g0.x - 9, g0.y - 12, 7, unitBottom - g0.y + 18, 3, '#7a5a3c');
  rr(g0.x + g0.w + 2, g0.y - 12, 7, unitBottom - g0.y + 18, 3, '#7a5a3c');
  boxes.forEach((b, i) => {
    const g = shelfGeom(i);
    const wg = ctx.createLinearGradient(0, g.y, 0, g.y + g.plank);
    wg.addColorStop(0, '#c89868');
    wg.addColorStop(.55, '#a07848');
    wg.addColorStop(1, '#7a5a3c');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(g.x - 4, g.y + g.plank);
    ctx.lineTo(g.x - 2, g.y);
    ctx.lineTo(g.x + g.w + 2, g.y);
    ctx.lineTo(g.x + g.w + 4, g.y + g.plank);
    ctx.quadraticCurveTo(g.x + g.w / 2, g.y + g.plank + 4, g.x - 4, g.y + g.plank);
    ctx.closePath();
    ctx.fill();
    ln(g.x - 2, g.y + .8, g.x + g.w + 2, g.y + .8, 'rgba(255,230,190,.55)', 1.4);
    ln(g.x, g.y + g.plank * .55, g.x + g.w, g.y + g.plank * .55, 'rgba(90,60,35,.4)', 1);
    if (b.placed) {
      b.placed.forEach((p, pi) => {
        ctx.fillStyle = 'rgba(0,0,0,.22)';
        ctx.beginPath(); ctx.ellipse(p.x, g.y + 2.4, 17, 3.4, 0, 0, 7); ctx.fill();
      });
    }
    ctx.fillStyle = '#f2ead9';
    ctx.font = 'bold 12.5px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, g.x + g.w / 2, g.y + g.plank + 12);
    if (b.locked) {
      const lcx = g.x + g.w / 2, lcy = g.y - g.pitch * .38;
      rr(lcx - 10, lcy - 9, 20, 15.4, 3.4, '#e8c98a');
      ctx.strokeStyle = '#e8c98a';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(lcx, lcy - 9, 6.2, Math.PI, 0); ctx.stroke();
      circ(lcx, lcy - 2.4, 2.2, '#14171f');
      ctx.strokeStyle = 'rgba(232,201,138,.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(g.x + 4, g.y - g.pitch * .62);
      ctx.lineTo(g.x + g.w - 4, g.y - g.pitch * .1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(g.x + 4, g.y - g.pitch * .1);
      ctx.lineTo(g.x + g.w - 4, g.y - g.pitch * .62);
      ctx.stroke();
    }
  });
}

function resize() {
  const wrap = document.getElementById('sceneWrap');
  const r = wrap.getBoundingClientRect();
  W = Math.max(280, Math.round(r.width));
  H = Math.max(280, Math.round(r.height));
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawScene(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#262b3a');
  g.addColorStop(1, '#181c28');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const fl = ctx.createRadialGradient(W / 2, -30, 10, W / 2, -30, H * .5);
  fl.addColorStop(0, 'rgba(255,236,190,.15)');
  fl.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = fl;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.04)';
  ctx.fillRect(0, H * .64, W, H * .36);
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(0, H * .64, W, 2);

  drawShelves(t);

  boxes.forEach((b, i) => {
    const g = shelfGeom(i);
    if (!b.placed) return;
    b.placed.forEach((p, pi) => {
      drawItem(p.id, p.x, p.y, 138 * .37, p.col);
      const def = ITEMS.find(d => d.id === p.id);
      if (def && def.decoy) star(p.x + 18, p.y - 18, 3, 1.3, '#f0d090');
    });
  });

  flyingItems.forEach(fi => {
    ctx.save();
    ctx.translate(fi.x, fi.y);
    ctx.globalAlpha = 1;
    drawItem(fi.id, 0, 0, 138 * fi.scale, fi.col);
    if (fi.decoy) star(52 * fi.scale, -52 * fi.scale, 7 * fi.scale, 3 * fi.scale, '#f0d090');
    ctx.restore();
    ctx.globalAlpha = 1;
  });

  const dragged = drag ? drag.it : null;
  stack.forEach(it => {
    if (it === dragged || it.hidden) return;
    const isTop = it === stack[stack.length - 1];
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.globalAlpha = isTop ? 1 : .72;
    drawItem(it.id, 0, 0, 138 * it.scale * (isTop ? 1 : .62), it.col);
    if (it.decoy) star(52 * it.scale, -52 * it.scale, 7 * it.scale, 3 * it.scale, '#f0d090');
    ctx.restore();
    ctx.globalAlpha = 1;
  });
  if (dragged) {
    ctx.save();
    ctx.translate(dragged.x, dragged.y);
    drawItem(dragged.id, 0, 0, 138 * dragged.scale, dragged.col);
    if (dragged.decoy) star(52 * dragged.scale, -52 * dragged.scale, 7 * dragged.scale, 3 * dragged.scale, '#f0d090');
    ctx.restore();
  }

  particles.forEach(p => {
    ctx.fillStyle = p.col;
    ctx.globalAlpha = clamp(p.life * 2, 0, 1);
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    ctx.globalAlpha = 1;
  });

  if (bannerT > 0) {
    ctx.fillStyle = 'rgba(20,23,31,' + Math.min(.75, bannerT).toFixed(2) + ')';
    ctx.fillRect(0, H * .4, W, 44);
    ctx.fillStyle = '#f8f4ec';
    ctx.font = 'bold 15px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bannerText, W / 2, H * .4 + 22);
  }

  ctx.fillStyle = 'rgba(240,232,220,.75)';
  ctx.font = 'bold 11px "Segoe UI",sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(progressText(), 10, 8);
  ctx.textAlign = 'right';
  ctx.fillText(endless ? 'Счёт: ' + endlessScore : 'Ур. ' + level, W - 10, 8);
}

function progressText() {
  let done = 0;
  const need = boxes.reduce((a, b) => a + b.need, 0);
  const got = boxes.reduce((a, b) => a + Math.min(b.count, b.need), 0);
  return endless ? 'Счёт: ' + endlessScore : got + '/' + need;
}

let lastFrame = 0;
function frame(ts) {
  const dt = Math.min(.05, (ts - lastFrame) / 1000 || .016);
  lastFrame = ts;
  update(dt);
  render(ts);
  requestAnimationFrame(frame);
}

function update(dt) {
  if (shakeT > 0) shakeT -= dt;
  if (bannerT > 0) bannerT -= dt;
  boxes.forEach(b => { if (b.bounce > 0) b.bounce -= dt; });
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = flyingItems.length - 1; i >= 0; i--) {
    const fi = flyingItems[i];
    fi.fly.t += dt / .38;
    const k = fi.fly.t;
    const easeK = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    fi.x = fi.fly.sx + (fi.fly.tx - fi.fly.sx) * easeK;
    fi.y = fi.fly.sy + (fi.fly.ty - fi.fly.sy) * easeK - Math.sin(easeK * Math.PI) * 46;
    if (k >= 1) {
      flyingItems.splice(i, 1);
      if (fi.back) {
        fi.hidden = false;
        fi.x = W / 2; fi.y = H - 90;
      } else if (fi.key) {
        SND.unlock();
        burst(fi.fly.tx, fi.fly.ty, '#f0d090');
        const b = boxes.find(bb => bb.locked);
        if (b) b.locked = false;
      } else {
        const b = fi.box;
        b.placed.push({ id: fi.id, col: fi.col, x: fi.fly.tx, y: fi.fly.ty });
        SND.click();
        b.bounce = .3;
      }
    }
  }
  if (state !== 'play') return;
  if (passes > 1 && pass === 1 && stack.length === 0 && boxes.every(b => b.count >= b.need)) {
    pass = 2;
    stack = stackSource.slice().reverse();
    stack.forEach(it => { it.x = W / 2; it.y = H - 90; it.dim = .8; it.pop = .3; });
    boxes.forEach(b => { b.count = 0; b.placed = []; });
    setRuleText();
    bannerText = 'Снова! Теперь: ' + ruleLabel;
    bannerT = 1.6;
    SND.banner();
  }
  if (stack.length === 0 && flyingItems.length === 0 && boxes.every(b => b.count >= b.need)) {
    if (endless) {
      endlessScore += boxes.reduce((a, b) => a + b.need, 0);
      if (endlessScore > S.bestEndless) { S.bestEndless = endlessScore; saveNow(); }
      buildLevel(Math.min(14, 3 + Math.floor(endlessScore / 6)));
      bannerText = 'Ещё!';
      bannerT = 1.2;
      SND.banner();
    } else {
      finishLevel();
    }
  }
}

function render(ts) {
  const t = ts;
  ctx.save();
  if (shakeT > 0) ctx.translate((Math.random() * 5 - 2.5) | 0, 0);
  drawScene(t);
  ctx.restore();
}

function pickN(rng, arr, n) {
  const pool = arr.slice();
  const out = [];
  for (let i = 0; i < n && pool.length; i++) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

function buildLevel(lvl) {
  const rng = mulberry32(lvl * 2654435761 + 12345);
  rule = lvl <= 5 ? 'category' : lvl <= 10 ? 'color' : (lvl % 3 === 0 ? 'pairs' : (rng() < .5 ? 'category' : 'color'));
  passes = 1;
  pass = 1;
  attempts = 0; mistakes = 0;
  const count = Math.min(14, 6 + Math.floor(lvl / 3));
  stack = [];
  boxes = [];

  let colors = [];
  if (rule === 'category') {
    const cats = pickN(rng, CATS, 3);
    boxes = cats.map((c, i) => ({ label: CAT_NAMES[c], cat: c, count: 0, need: 1, locked: false, placed: [] }));
    const items = [];
    cats.forEach((cat, ci) => {
      const pool = ITEMS.filter(it => it.cat === cat && !it.decoy);
      const it = pool[Math.floor(rng() * pool.length)];
      items.push(it);
    });
    let rest = count - cats.length;
    while (rest-- > 0) {
      const bi = Math.floor(rng() * 3);
      const pool = ITEMS.filter(it => it.cat === cats[bi] && !it.decoy);
      const it = pool[Math.floor(rng() * pool.length)];
      items.push(it);
      boxes[bi].need++;
    }
    items.forEach(it => {
      stack.push({ id: it.id, col: it.col, x: W / 2 + (rng() - .5) * 56, y: H - 90 + (rng() - .5) * 32, scale: 1, dim: 1, rot: 0, pop: 0 });
    });
  } else if (rule === 'color') {
    const cols = pickN(rng, COLORS, 3);
    boxes = cols.map(c => ({ label: c.name, cat: c.id, col: c.col, count: 0, need: 1, locked: false, placed: [] }));
    cols.forEach(c => {
      const pool = ITEMS.filter(it => !it.decoy);
      const it = pool[Math.floor(rng() * pool.length)];
      stack.push({ id: it.id, col: c.col, x: W / 2 + (rng() - .5) * 56, y: H - 90 + (rng() - .5) * 32, scale: 1, dim: 1, rot: 0, pop: 0 });
    });
    let rest = count - cols.length;
    while (rest-- > 0) {
      const c = cols[Math.floor(rng() * 3)];
      const pool = ITEMS.filter(it => !it.decoy);
      const it = pool[Math.floor(rng() * pool.length)];
      stack.push({ id: it.id, col: c.col, x: W / 2 + (rng() - .5) * 56, y: H - 90 + (rng() - .5) * 32, scale: 1, dim: 1, rot: 0, pop: 0 });
      boxes.find(b => b.col === c.col).need++;
    }
  } else {
    const pairs = 2 + Math.floor(rng() * 2);
    const pool = ITEMS.filter(it => !it.decoy);
    const chosen = pickN(rng, pool, pairs);
    boxes = chosen.map(it => ({ label: it.name, cat: it.id, col: it.col, count: 0, need: 2, locked: false, placed: [] }));
    chosen.forEach(it => {
      for (let n = 0; n < 2; n++) stack.push({ id: it.id, col: it.col, x: W / 2 + (rng() - .5) * 56, y: H - 90 + (rng() - .5) * 32, scale: 1, dim: 1, rot: 0, pop: 0 });
    });
  }

  boxes.forEach(b => { b.slots = []; for (let n = 0; n < b.need; n++) b.slots.push(slotX(b, n)); });

  if (lvl >= 20) {
    const li = Math.floor(rng() * boxes.length);
    boxes[li].locked = true;
    stack.push({ id: 'key', col: '#f0d090', x: W / 2, y: H - 90, scale: 1, dim: 1, rot: 0, pop: 0, key: true });
  }
  if (lvl >= 40) passes = 2;
  if (lvl >= 60) {
    const decoyCount = 1 + Math.floor(rng() * 2);
    for (let d = 0; d < decoyCount; d++) {
      const pool = ITEMS.filter(it => it.cat === 'tool' && !it.decoy);
      const src = pool[Math.floor(rng() * pool.length)];
      const tid = src.id === 'hammer' ? 'toy-hammer' : src.id === 'saw' ? 'toy-saw' : 'toy-iron';
      const pos = Math.floor(rng() * (stack.length + 1));
      stack.splice(pos, 0, { id: tid, col: src.col, x: W / 2 + (rng() - .5) * 40, y: H - 90 + (rng() - .5) * 24, scale: .82, dim: 1, rot: 0, pop: 0, decoy: true });
    }
  }

  stackSource = stack.slice();
  stack[stack.length - 1].x = W / 2;
  stack[stack.length - 1].y = H - 90;
  setRuleText();
  bannerText = ruleLabel + (boxes.some(b => b.locked) ? ' · есть замок!' : '');
  bannerT = 1.8;
  SND.banner();
}


function setRuleText() {
  const labels = [];
  boxes.forEach(b => labels.push(b.label));
  if (rule === 'category') ruleLabel = 'Разложи по категориям: ' + labels.join(', ');
  else if (rule === 'color') ruleLabel = 'Разложи по цветам: ' + labels.join(', ');
  else ruleLabel = 'Собери пары: ' + labels.join(', ');
  if (passes > 1 && pass === 2) ruleLabel = 'Двойная сортировка! Теперь: ' + ruleLabel;
}

function startLevel(lvl) {
  level = lvl;
  state = 'play';
  endless = false;
  endlessScore = 0;
  particles = [];
  flyingItems = [];
  attempts = 0; mistakes = 0;
  levelStart = Date.now();
  buildLevel(lvl);
  hideCard();
}

function finishLevel() {
  state = 'done';
  const time = (Date.now() - levelStart) / 1000;
  const acc = attempts ? 1 - mistakes / attempts : 1;
  let stars = acc >= 1 && time <= stackSource.length * 2.6 ? 3 : acc >= .75 ? 2 : 1;
  S.level++;
  saveNow();
  SND.stars();
  let starHtml = '<div class="card-stars">';
  for (let i = 0; i < 3; i++) {
    starHtml += '<svg viewBox="0 0 24 24" fill="currentColor" class="' + (i < stars ? 'on' : '') + '"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/></svg>';
  }
  starHtml += '</div>';
  showCard(
    'Уровень ' + (S.level - 1) + ' пройден!',
    'Точность: <b>' + Math.round(acc * 100) + '%</b> · Время: <b>' + time.toFixed(1) + ' с</b>',
    [
      { text: 'Дальше · Ур. ' + S.level, cls: 'primary', fn: () => startLevel(S.level) },
      { text: 'В меню', fn: toMenu }
    ]
  );
  document.getElementById('cmStars').innerHTML = starHtml;
}


function showManual() {
  showCard(
    'Как играть',
    '<div class="rule-list">' +
    '<b>Управление.</b> Перетащи предмет со стопки на полку — или просто нажми на полку, и предмет полетит сам. На клавиатуре: клавиши 1, 2, 3.' +
    '<b>Правило уровня.</b> Показывается в баннере: разложи по категориям (посуда, инструменты, игрушки), по цветам или собери пары одинаковых предметов.' +
    '<b>Звёзды.</b> Три звезды — ни одной ошибки и быстро. Две — до двух промахов. Одна — за прохождение.' +
    '<b>С 20-го уровня.</b> Попадаются закрытые полки: найди в стопке золотой ключ и перетащи его на полку с замком.' +
    '<b>С 40-го уровня.</b> Двойная сортировка: те же предметы нужно разложить дважды — сначала по одному правилу, потом по другому.' +
    '<b>С 60-го уровня.</b> Обманки: предметы со звёздочкой — игрушечные, они идут на полку «Игрушки», даже если похожи на инструменты.' +
    '<b>Бесконечный режим.</b> Сортируй без конца, счёт и рекорд сохраняются.' +
    '</div>',
    [
      { text: 'Назад', cls: 'primary', fn: showMenu }
    ]
  );
}

function resetProgress() {
  S.level = 1;
  S.bestEndless = 0;
  saveNow();
  showToast('Прогресс сброшен');
  showMenu();
}

function toMenu() {
  state = 'menu';
  showMenu();
}

function showMenu() {
  showCard(
    'Сортировочный склад',
    'Сваливай предметы со стопки на полки — по правилу уровня.<br><br>Текущий уровень: <b>' + S.level + '</b><br>Рекорд бесконечного: <b>' + S.bestEndless + '</b>',
    [
      { text: 'Играть · Ур. ' + S.level, cls: 'primary', fn: () => { hideCard(); startLevel(S.level); audio(); } },
      { text: 'Бесконечный', fn: () => { hideCard(); startEndless(); } },
      { text: 'Мануал', fn: showManual },
      { text: 'Сброс', fn: resetProgress }
    ]
  );
}

function startEndless() {
  state = 'play';
  endless = true;
  endlessScore = 0;
  particles = [];
  flyingItems = [];
  attempts = 0; mistakes = 0;
  levelStart = Date.now();
  buildLevel(3);
  hideCard();
}

function hideCard() { document.getElementById('overlay').classList.remove('show'); }

function showCard(title, subHtml, actions) {
  document.getElementById('cmTitle').textContent = title;
  document.getElementById('cmSub').innerHTML = subHtml;
  document.getElementById('cmStars').innerHTML = '';
  const box = document.getElementById('cmActions');
  box.innerHTML = '';
  actions.forEach(a => {
    const b = document.createElement('button');
    b.className = 'btn ' + (a.cls || 'small');
    b.textContent = a.text;
    b.onclick = a.fn;
    box.appendChild(b);
  });
  document.getElementById('overlay').classList.add('show');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => el.classList.remove('show'), 2600);
}

function hitTestItem(x, y) {
  for (let i = stack.length - 1; i >= 0; i--) {
    const it = stack[i];
    if (it.hidden) continue;
    const dx = it.x - x, dy = it.y - y;
    if (dx * dx + dy * dy < 3600) return it;
  }
  return null;
}

function shelfAt(x, y) {
  for (let i = 0; i < boxes.length; i++) {
    const g = shelfGeom(i);
    if (x > g.x - 14 && x < g.x + g.w + 14 && y > g.y - 66 && y < g.y + g.plank + 26) return boxes[i];
  }
  return null;
}

let drag = null;

cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  audio();
  if (state !== 'play') return;
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W;
  const y = (e.clientY - r.top) / r.height * H;
  const it = hitTestItem(x, y);
  if (it) {
    drag = { it, dx: it.x - x, dy: it.y - y, t0: performance.now(), x0: e.clientX, y0: e.clientY };
    SND.whoosh();
  }
});

cv.addEventListener('pointermove', e => {
  if (!drag) return;
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W;
  const y = (e.clientY - r.top) / r.height * H;
  drag.it.x = clamp(x + drag.dx, 20, W - 20);
  drag.it.y = clamp(y + drag.dy, 20, H - 30);
});

cv.addEventListener('pointerup', e => {
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W;
  const y = (e.clientY - r.top) / r.height * H;
  if (!drag) {
    const shelf = shelfAt(x, y);
    if (shelf && state === 'play' && stack.length) attemptSort(stack[stack.length - 1], shelf, shelfGeom(boxes.indexOf(shelf)));
    return;
  }
  const it = drag.it;
  drag = null;
  const shelf = shelfAt(x, y);
  if (shelf) {
    attemptSort(it, shelf, shelfGeom(boxes.indexOf(shelf)));
  } else {
    it.x = W / 2; it.y = H - 90;
  }
});

function attemptSort(it, b, geom) {
  if (state !== 'play') return;
  attempts++;
  it.pop = .35;
  const dropX = it.x, dropY = it.y;
  it.x = W / 2; it.y = H - 90;
  const slotIdx = b.count;
  const tx = b.slots && b.slots[slotIdx] ? b.slots[slotIdx] : geom.x + geom.w / 2;
  const itemH = 138 * .37;
  const ty = geom.y - itemH / 2 + 3;
  if (b.locked) {
    if (it.key) {
      it.hidden = true;
      flyingItems.push({ id: it.id, col: it.col, key: true, scale: 1, x: dropX, y: dropY, fly: { sx: dropX, sy: dropY, tx: geom.x + geom.w / 2, ty: geom.y - 6, t: 0 } });
      stack = stack.filter(x => x !== it);
      SND.key();
    } else {
      mistakes++;
      SND.buzz();
      shakeT = .25;
      b.bounce = .3;
      SND.buzz();
    }
    return;
  }
  const def = ITEMS.find(d => d.id === it.id);
  const itCat = def ? def.cat : 'toy';
  const ok = b.cat === itCat || (rule === 'color' && b.col === it.col) || (rule === 'pairs' && b.cat === it.id);
  if (ok) {
    b.count++;
    SND.whoosh();
    it.hidden = true;
    stack = stack.filter(x => x !== it);
    flyingItems.push({ id: it.id, col: it.col, decoy: it.decoy, scale: .37, box: b, x: dropX, y: dropY, fly: { sx: dropX, sy: dropY, tx, ty, t: 0 } });
  } else {
    mistakes++;
    SND.err();
    shakeT = .22;
  }
}

function burst(x, y, col) {
  for (let i = 0; i < 8; i++) {
    particles.push({ x, y, vx: rand(160) - 80, vy: -rand(120) - 30, col, life: .5 });
  }
}

const ICON_SND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const ICON_SND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

function initUI() {
  document.getElementById('soundBtn').innerHTML = soundOn ? ICON_SND_ON : ICON_SND_OFF;
  document.getElementById('soundBtn').onclick = () => {
    soundOn = !soundOn;
    lsSet(K_SOUND, soundOn ? '1' : '0');
    document.getElementById('soundBtn').innerHTML = soundOn ? ICON_SND_ON : ICON_SND_OFF;
    if (soundOn) { audio(); SND.click(); }
  };
  document.getElementById('btnMenu').onclick = () => {
    if (state === 'play' || state === 'done') { state = 'menu'; }
    showMenu();
  };
}

window.addEventListener('keydown', e => {
  if (e.code === 'Digit1') flyTo(0);
  if (e.code === 'Digit2') flyTo(1);
  if (e.code === 'Digit3') flyTo(2);
});

function flyTo(i) {
  if (state !== 'play' || !stack.length) return;
  attemptSort(stack[stack.length - 1], boxes[i], shelfGeom(i));
}

window.PU = {
  get S() { return S; },
  scene: () => state,
  stats: () => ({
    level, stack: stack.length,
    sorted: boxes.reduce((a, b) => a + Math.min(b.count, b.need), 0),
    need: boxes.reduce((a, b) => a + b.need, 0),
    attempts, mistakes, rule, passes, pass, endlessScore
  }),
  start: () => startLevel(S.level),
  endless: () => startEndless(),
  fly: flyTo,
  solveTop() {
    const it = stack[stack.length - 1];
    if (!it) return -1;
    if (it.key) return boxes.findIndex(b => b.locked);
    const def = ITEMS.find(d => d.id === it.id);
    const cat = def ? def.cat : 'toy';
    return boxes.findIndex(b => b.cat === cat || (rule === 'color' && b.col === it.col));
  },
  save: saveNow
};

if (window.ResizeObserver) new ResizeObserver(resize).observe(document.getElementById('sceneWrap'));
window.addEventListener('resize', resize);

function init() {
  initUI();
  resize();
  document.getElementById('soundBtn').innerHTML = soundOn ? ICON_SND_ON : ICON_SND_OFF;
  document.getElementById('btnMenu').hidden = false;
  showMenu();
  requestAnimationFrame(frame);
}

init();
