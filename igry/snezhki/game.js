'use strict';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = n => Math.random() * n;

function lsGet(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

const KEY = 'snezhki_v1';
const K_SOUND = 'snezhki_sound';
const W = 320, H = 240;
const ROUND_TIME = 60;
const GRAV = 150;
const BALL_SPEED = 300;

const TYPES = {
  bullseye: { r: 11, pts: 10, spd: 18, w: .3 },
  snowman: { r: 12, pts: 20, spd: 26, w: .22 },
  balloon: { r: 8, pts: 15, spd: 24, w: .2 },
  gift: { r: 9, pts: 50, spd: 58, w: .09 },
  trap: { r: 10, pts: -30, spd: 14, w: .12 }
};
const NAMES = { bullseye: 'Мишень', snowman: 'Снеговик', balloon: 'Шарик', gift: 'Подарок', trap: 'Ледышка' };

let S = { v: 1, best: 0, games: 0, throws: 0, hits: 0 };
try { const d = JSON.parse(lsGet(KEY, 'null')); if (d && d.v === 1) S = d; } catch (e) {}

let soundOn = lsGet(K_SOUND, '1') === '1';
let state = 'menu';
let score = 0, timeLeft = ROUND_TIME, combo = 0, comboT = 0, mult = 1;
let ammo = 3, ammoT = 0, throwCd = 0, throwAnim = 0;
let spawnT = .5, freeze = 0, shakeT = 0, flashT = 0, flashCol = '255,255,255';
let goodHits = 0, roundThrows = 0, lastTickSec = 99, comboPopT = 0;
let aimX = W / 2, aimY = 120, pointerIn = false;

let targets = [], balls = [], parts = [], floats = [];
let flakes = [], stars = [];

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
ctx.scale(2, 2);

let AC = null, master = null;

function audio() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain();
    master.gain.value = soundOn ? 0.55 : 0;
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
    o.start(t0); o.stop(t0 + dur + 0.02);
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
  throw() { noiseHit(.09, .12, 2200); osc('triangle', 240, .07, .05, 0, 140); },
  hit(c) { const b = 523 * Math.pow(1.06, Math.min(c, 9)); osc('square', b, .06, .11); osc('square', b * 1.26, .06, .1, .06); osc('square', b * 1.5, .1, .1, .12); },
  gift() { [784, 988, 1175, 1568].forEach((f, i) => osc('square', f, .09, .1, i * .07)); },
  trap() { osc('sawtooth', 300, .32, .13, 0, 70); noiseHit(.2, .08, 500, .02); },
  miss() { osc('triangle', 170, .07, .05, 0, 120); },
  tick() { osc('square', 880, .07, .08); },
  start() { [523, 659, 784, 1046].forEach((f, i) => osc('square', f, .1, .1, i * .08)); },
  over() { [784, 740, 659, 587, 523].forEach((f, i) => osc('square', f, .16, .1, i * .14)); }
};

let bgmTimer = null, bgmStep = 0;
const BASS = [131, 131, 165, 131, 98, 98, 131, 165];

function bgmStart() {
  bgmStop();
  bgmTimer = setInterval(() => {
    if (!soundOn || state !== 'play') return;
    const f = BASS[bgmStep % 8];
    osc('square', f, .15, .04);
    if (bgmStep % 2 === 1) noiseHit(.025, .014, 6000);
    if (bgmStep % 8 === 6) osc('triangle', f * 2, .1, .028);
    bgmStep++;
  }, 205);
}
function bgmStop() { if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; } }

function saveNow() { lsSet(KEY, JSON.stringify(S)); }

function initDecor() {
  stars = [];
  for (let i = 0; i < 56; i++) stars.push({ x: rand(W), y: rand(120), ph: rand(6.28), s: Math.random() < .25 ? 2 : 1 });
  flakes = [];
  for (let i = 0; i < 72; i++) flakes.push({ x: rand(W), y: rand(H), v: 9 + rand(16), ph: rand(6.28), big: Math.random() < .3 });
  snowSparks = [];
  for (let i = 0; i < 16; i++) snowSparks.push({ x: rand(W), y: 222 + rand(14), ph: rand(6.28) });
}

let snowSparks = [];

function drawFir(x, y, s) {
  ctx.fillStyle = '#0f1832';
  for (let i = 0; i < 3; i++) {
    const w = (10 - i * 2.6) * s, yy = y - i * 7 * s;
    ctx.beginPath();
    ctx.moveTo(x, yy - 9 * s);
    ctx.lineTo(x + w, yy);
    ctx.lineTo(x - w, yy);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(220,230,244,.85)';
  ctx.beginPath();
  ctx.moveTo(x, y - 9 * s);
  ctx.lineTo(x + 2.2 * s, y - 6.6 * s);
  ctx.lineTo(x - 2.2 * s, y - 6.6 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0c1428';
  ctx.fillRect(x - s, y - 1, 2 * s, 5 * s);
}

function spawnTarget(type, atX, atY, still) {
  const def = TYPES[type];
  const t = { type, r: def.r, pts: def.pts, ph: rand(6.28), dead: false };
  if (type === 'balloon') {
    t.x = atX !== undefined ? atX : 26 + rand(W - 52);
    t.y = atY !== undefined ? atY : H + 14;
    t.vy = still ? 0 : -(18 + rand(12));
    t.vx = 0;
  } else {
    const dir = Math.random() < .5 ? 1 : -1;
    t.x = atX !== undefined ? atX : (dir > 0 ? -16 : W + 16);
    t.y = atY !== undefined ? atY : 42 + rand(108);
    t.vx = still ? 0 : dir * (def.spd + rand(8));
    t.vy = 0;
  }
  targets.push(t);
  return t;
}

function pickType() {
  let r = rand(TYPES.bullseye.w + TYPES.snowman.w + TYPES.balloon.w + TYPES.gift.w + TYPES.trap.w);
  if ((r -= TYPES.bullseye.w) < 0) return 'bullseye';
  if ((r -= TYPES.snowman.w) < 0) return 'snowman';
  if ((r -= TYPES.balloon.w) < 0) return 'balloon';
  if ((r -= TYPES.gift.w) < 0) return 'gift';
  return 'trap';
}

function throwBall(tx, ty, force) {
  if (state !== 'play') return false;
  if (!force && (ammo < 1 || throwCd > 0)) return false;
  if (!force) { ammo--; throwCd = .22; S.throws++; roundThrows++; }
  throwAnim = .18;
  const hx = 160 + (tx > 160 ? 10 : -10);
  const hy = 188;
  const dx = tx - hx, dy = ty - hy;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  const T = Math.max(.18, d / BALL_SPEED);
  balls.push({ x: hx, y: hy, vx: dx / T, vy: dy / T - .5 * GRAV * T, px: hx, py: hy });
  SND.throw();
  for (let i = 0; i < 4; i++) parts.push({ x: hx, y: hy, vx: rand(40) - 20, vy: -rand(30), life: .3, col: '#e8f0f8' });
  return true;
}

function burst(x, y, col, n) {
  for (let i = 0; i < (n || 10); i++) parts.push({ x, y, vx: rand(90) - 45, vy: -rand(70), life: .5 + rand(.3), col });
}

function hitTarget(t, ball) {
  t.dead = true;
  ball.dead = true;
  if (t.type === 'trap') {
    score = Math.max(0, score - 30);
    combo = 0; mult = 1;
    floats.push({ x: t.x, y: t.y, txt: '-30', col: '#8ea2ff', life: 1 });
    flashT = .16; flashCol = '90,120,255';
    shakeT = .3;
    SND.trap();
    burst(t.x, t.y, '#4a6ad8', 12);
    return;
  }
  goodHits++; S.hits++;
  combo++; comboT = 2.5; comboPopT = .5;
  mult = Math.min(5, 1 + Math.floor(combo / 3));
  const pts = t.pts * mult;
  score += pts;
  floats.push({ x: t.x, y: t.y, txt: '+' + pts, col: '#f8f8ff', life: .9 });
  if (t.type === 'gift') {
    timeLeft = Math.min(99, timeLeft + 3);
    floats.push({ x: t.x, y: t.y + 10, txt: '+3 СЕК', col: '#f0b020', life: 1.1 });
    SND.gift();
  } else {
    SND.hit(combo);
  }
  freeze = .05;
  shakeT = .12;
  if (t.type === 'snowman') burst(t.x, t.y, '#f8f8ff', 14);
  else if (t.type === 'balloon') burst(t.x, t.y, t.col || '#3ab85a', 10);
  else burst(t.x, t.y, '#f8f8ff', 10);
}

function updateBall(b, dt) {
  b.px = b.x; b.py = b.y;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.vy += GRAV * dt;
  if (b.y > H + 12 || b.x < -14 || b.x > W + 14) { b.dead = true; SND.miss(); return; }
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    if (t.dead) continue;
    const dx = b.x - t.x, dy = b.y - t.y;
    if (dx * dx + dy * dy < t.r * t.r) { hitTarget(t, b); return; }
  }
}

function updateTargets(dt, k) {
  for (let i = targets.length - 1; i >= 0; i--) {
    const t = targets[i];
    t.ph += dt;
    t.x += t.vx * k * dt;
    t.y += (t.vy || 0) * k * dt;
    if (t.type === 'bullseye') t.y += Math.sin(t.ph * 2) * 6 * dt;
    if (t.type === 'balloon') t.x += Math.sin(t.ph * 1.6) * 10 * dt;
    if (t.type === 'snowman') t.y += Math.abs(Math.sin(t.ph * 6)) * -3 * dt;
    if (t.x < -30 || t.x > W + 30 || t.y < -30) targets.splice(i, 1);
  }
}

function startRound() {
  targets = []; balls = []; parts = []; floats = [];
  score = 0; timeLeft = ROUND_TIME; combo = 0; comboT = 0; mult = 1;
  ammo = 3; ammoT = 0; throwCd = 0;
  goodHits = 0; roundThrows = 0; spawnT = .4; lastTickSec = 99;
  freeze = 0; shakeT = 0; flashT = 0;
  state = 'play';
  hideOverlays();
  document.getElementById('led').classList.add('on');
  SND.start();
  bgmStart();
}

function endRound() {
  state = 'over';
  bgmStop();
  document.getElementById('led').classList.remove('on');
  S.games++;
  const isBest = score > S.best;
  if (isBest) S.best = score;
  saveNow();
  const acc = roundThrows ? Math.round(goodHits / roundThrows * 100) : 0;
  const rank = score >= 1500 ? 'S' : score >= 900 ? 'A' : score >= 500 ? 'B' : 'C';
  document.getElementById('ovScore').textContent = String(score).padStart(6, '0');
  document.getElementById('ovBest').textContent = S.best;
  document.getElementById('ovAcc').textContent = acc + '%';
  document.getElementById('ovRank').textContent = rank;
  document.getElementById('ovNewBest').hidden = !isBest || score === 0;
  showOverlay('ovOver');
  SND.over();
}

function pauseGame() {
  if (state !== 'play') return;
  state = 'pause';
  bgmStop();
  showOverlay('ovPause');
}

function resumeGame() {
  if (state !== 'pause') return;
  state = 'play';
  hideOverlays();
  bgmStart();
}

function toMenu() {
  state = 'menu';
  bgmStop();
  targets = []; balls = [];
  document.getElementById('led').classList.remove('on');
  document.getElementById('bestStart').textContent = S.best;
  seedMenuTargets();
  showOverlay('ovStart');
}

function showOverlay(id) {
  ['ovStart', 'ovOver', 'ovPause'].forEach(x => document.getElementById(x).hidden = x !== id);
}
function hideOverlays() {
  ['ovStart', 'ovOver', 'ovPause'].forEach(x => document.getElementById(x).hidden = true);
}

function seedMenuTargets() {
  spawnTarget('bullseye', 70).y = 80;
  spawnTarget('bullseye', 240).y = 120;
  spawnTarget('balloon', 160);
  spawnTarget('snowman', 300).y = 90;
}

let lastFrame = 0;
function frame(ts) {
  const dt = Math.min(.05, (ts - lastFrame) / 1000 || .016);
  lastFrame = ts;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

function update(dt) {
  flakes.forEach(f => {
    f.y += f.v * dt;
    f.x += Math.sin(f.y * .04 + f.ph) * 8 * dt;
    if (f.y > H + 4) { f.y = -4; f.x = rand(W); }
  });
  if (shakeT > 0) shakeT -= dt;
  if (flashT > 0) flashT -= dt;
  if (freeze > 0) { freeze -= dt; return; }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.life -= dt;
    if (p.life <= 0) parts.splice(i, 1);
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.y -= 14 * dt; f.life -= dt;
    if (f.life <= 0) floats.splice(i, 1);
  }
  if (state === 'menu') {
    if (targets.length < 4 && Math.random() < dt * .5) spawnTarget(pickType());
    updateTargets(dt, .6);
    return;
  }
  if (state !== 'play') return;
  timeLeft -= dt;
  const sec = Math.ceil(timeLeft);
  if (sec !== lastTickSec && sec <= 5 && sec > 0) { lastTickSec = sec; SND.tick(); }
  if (timeLeft <= 0) { timeLeft = 0; endRound(); return; }
  const k = 1 + (ROUND_TIME - timeLeft) / ROUND_TIME * .8;
  spawnT -= dt;
  if (spawnT <= 0) {
    spawnT = Math.max(.62, 1.35 - (ROUND_TIME - timeLeft) / ROUND_TIME * .7);
    spawnTarget(pickType());
  }
  if (throwCd > 0) throwCd -= dt;
  if (throwAnim > 0) throwAnim -= dt;
  if (comboT > 0) { comboT -= dt; if (comboT <= 0) { combo = 0; mult = 1; } }
  if (comboPopT > 0) comboPopT -= dt;
  if (ammo < 3) {
    ammoT += dt;
    if (ammoT >= .9) { ammoT = 0; ammo++; }
  } else ammoT = 0;
  updateTargets(dt, k);
  for (let i = balls.length - 1; i >= 0; i--) {
    updateBall(balls[i], dt);
    if (balls[i].dead) balls.splice(i, 1);
  }
  for (let i = targets.length - 1; i >= 0; i--) if (targets[i].dead) targets.splice(i, 1);
}

function px(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x | 0, y | 0, w, h); }

function drawBackground(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a0e2a');
  g.addColorStop(.45, '#1c2c58');
  g.addColorStop(.8, '#2c4474');
  g.addColorStop(1, '#33507e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  stars.forEach(s => {
    const tw = .35 + .65 * Math.abs(Math.sin(t * .0012 + s.ph));
    ctx.fillStyle = 'rgba(220,228,255,' + (tw * .85).toFixed(2) + ')';
    ctx.fillRect(s.x | 0, s.y | 0, s.s, s.s);
    if (s.s === 2) {
      ctx.fillStyle = 'rgba(220,228,255,' + (tw * .28).toFixed(2) + ')';
      ctx.fillRect((s.x | 0) - 1, s.y | 0, 4, 1);
      ctx.fillRect(s.x | 0, (s.y | 0) - 1, 1, 4);
    }
  });
  ctx.fillStyle = 'rgba(244,240,216,.07)';
  ctx.beginPath(); ctx.arc(272, 38, 24, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(244,240,216,.12)';
  ctx.beginPath(); ctx.arc(272, 38, 18, 0, 7); ctx.fill();
  ctx.fillStyle = '#f4f0d8';
  ctx.beginPath(); ctx.arc(272, 38, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#e4dec0';
  ctx.beginPath(); ctx.arc(268, 36, 3.5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(276, 43, 2.5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(271, 45, 1.6, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(210,204,176,.55)';
  ctx.beginPath(); ctx.arc(276, 33, 2, 0, 7); ctx.fill();
  ctx.fillStyle = '#141d40';
  ctx.beginPath();
  ctx.moveTo(0, 154);
  ctx.quadraticCurveTo(60, 126, 130, 146);
  ctx.quadraticCurveTo(200, 164, 250, 140);
  ctx.quadraticCurveTo(292, 122, 320, 142);
  ctx.lineTo(320, 218); ctx.lineTo(0, 218);
  ctx.closePath(); ctx.fill();
  drawFir(24, 152, .9);
  drawFir(84, 140, 1.15);
  drawFir(118, 150, .7);
  drawFir(206, 152, .85);
  drawFir(238, 146, .65);
  drawFir(302, 142, 1.05);
  ctx.fillStyle = '#141b38';
  ctx.fillRect(18, 128, 44, 42);
  ctx.beginPath(); ctx.moveTo(14, 130); ctx.lineTo(40, 106); ctx.lineTo(66, 130); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#10152c';
  ctx.fillRect(50, 112, 8, 14);
  ctx.fillStyle = '#e8f0f8';
  ctx.fillRect(50, 112, 8, 3);
  ctx.strokeStyle = '#e8f0f8';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(15, 129); ctx.lineTo(40, 107); ctx.lineTo(65, 129);
  ctx.stroke();
  ctx.fillStyle = 'rgba(247,217,140,.22)';
  ctx.fillRect(24, 138, 8, 8); ctx.fillRect(42, 138, 8, 8); ctx.fillRect(24, 154, 8, 8);
  ctx.fillStyle = '#f7d98c';
  ctx.fillRect(26, 140, 6, 6); ctx.fillRect(44, 140, 6, 6); ctx.fillRect(26, 156, 6, 6);
  ctx.fillStyle = '#10152c';
  ctx.fillRect(27, 142, 2, 6); ctx.fillRect(45, 142, 2, 6); ctx.fillRect(27, 158, 2, 6);
  ctx.fillStyle = '#0d1226';
  ctx.fillRect(37, 158, 9, 12);
  ctx.fillStyle = '#f7d98c';
  ctx.fillRect(43, 163, 2, 2);
  for (let i = 0; i < 3; i++) {
    const sy = 108 - ((t * .014 + i * 13) % 40);
    ctx.fillStyle = 'rgba(220,228,240,' + (.2 - i * .05).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(54 + Math.sin(t * .001 + i * 2.1) * 4, sy, 3 - i * .6, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#101730';
  ctx.fillRect(252, 140, 52, 30);
  ctx.beginPath(); ctx.moveTo(248, 142); ctx.lineTo(278, 118); ctx.lineTo(308, 142); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#dfe8f4';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(249, 141); ctx.lineTo(278, 119); ctx.lineTo(307, 141);
  ctx.stroke();
  ctx.fillStyle = 'rgba(247,217,140,.22)';
  ctx.fillRect(260, 148, 8, 8); ctx.fillRect(282, 148, 8, 8);
  ctx.fillStyle = '#f7d98c';
  ctx.fillRect(262, 150, 6, 6); ctx.fillRect(284, 150, 6, 6);
  ctx.fillStyle = '#10152c';
  ctx.fillRect(263, 152, 2, 6); ctx.fillRect(285, 152, 2, 6);
  ctx.fillStyle = '#0d1226';
  ctx.fillRect(274, 158, 9, 12);
  ctx.fillStyle = '#eef4fb';
  ctx.fillRect(0, 218, W, H - 218);
  ctx.fillStyle = '#dfeaf6';
  ctx.beginPath(); ctx.ellipse(60, 222, 46, 5, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(230, 224, 60, 6, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(300, 221, 40, 4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c8d8ec';
  ctx.fillRect(0, 218, W, 2);
  snowSparks.forEach(s => {
    const a = .3 + .7 * Math.abs(Math.sin(t * .002 + s.ph));
    ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
    ctx.fillRect(s.x | 0, s.y | 0, 1, 1);
  });
  flakes.forEach(f => {
    ctx.fillStyle = f.big ? 'rgba(246,250,255,.95)' : 'rgba(220,232,248,.7)';
    ctx.fillRect(f.x | 0, f.y | 0, f.big ? 2 : 1, f.big ? 2 : 1);
  });
}

function drawFort() {
  ctx.fillStyle = 'rgba(16,24,44,.3)';
  ctx.beginPath(); ctx.ellipse(160, 230, 72, 5, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 8; i++) {
    const x = 98 + i * 16;
    px(x, 206, 12, 6, i % 2 ? '#eaf2fa' : '#d6e4f2');
    px(x, 206, 12, 2, '#f8fbff');
    px(x, 210, 12, 2, '#b6cae0');
  }
  px(96, 212, 128, 8, '#e2ecf6');
  px(96, 212, 128, 2, '#f8fbff');
  px(96, 218, 128, 2, '#b6cae0');
  px(96, 220, 128, 10, '#d2e2f0');
  px(96, 220, 128, 2, '#e8f2fc');
  px(96, 228, 128, 2, '#aac0d6');
}

function drawPlayer(t) {
  const bob = Math.sin(t * .003) * .8;
  const y = 186 + bob;
  ctx.fillStyle = 'rgba(16,24,44,.35)';
  ctx.beginPath(); ctx.ellipse(160, y + 25, 13, 3, 0, 0, 7); ctx.fill();
  px(154, y + 12, 12, 8, '#d84a3a');
  px(154, y + 12, 12, 2, '#ea6a56');
  px(154, y + 18, 12, 2, '#a83226');
  px(159, y + 15, 1, 2, '#5a1810');
  px(159, y + 18, 1, 2, '#5a1810');
  px(152, y + 20, 5, 4, '#2a2a38');
  px(163, y + 20, 5, 4, '#2a2a38');
  px(152, y + 23, 5, 1, '#15151f');
  px(163, y + 23, 5, 1, '#15151f');
  px(155, y + 4, 10, 9, '#d84a3a');
  px(155, y + 4, 10, 2, '#ea6a56');
  px(154, y + 3, 12, 3, '#f0b020');
  px(154, y + 3, 12, 1, '#f8cc50');
  const flap = Math.sin(t * .006) * 1.5;
  px(150, y + 5, 3, 6 + flap, '#f0b020');
  px(157, y - 2, 7, 7, '#f0c8a0');
  px(156, y - 3, 9, 3, '#3a4368');
  px(156, y - 3, 9, 1, '#4a5478');
  circle(160, y - 4.5, 2, '#f8f8ff');
  px(155, y - 1, 2, 5, '#3a4368');
  px(164, y - 1, 2, 5, '#3a4368');
  px(159, y + 1, 1, 1, '#20242e');
  px(162, y + 1, 1, 1, '#20242e');
  ctx.fillStyle = 'rgba(224,120,96,.5)';
  ctx.fillRect(158, y + 3, 1, 1);
  ctx.fillRect(162, y + 3, 1, 1);
  const ang = Math.atan2(aimY - (y + 6), aimX - 160);
  const ax = 160 + Math.cos(ang) * 9, ay = y + 6 + Math.sin(ang) * 9;
  ctx.strokeStyle = '#d84a3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(162, y + 8);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  circle(ax, ay, 1.8, '#a83226');
  if (throwAnim > 0) {
    circle(ax + Math.cos(ang) * 3, ay + Math.sin(ang) * 3, 3, '#f8f8ff');
    ctx.strokeStyle = '#20242e';
    ctx.lineWidth = .8;
    ctx.beginPath(); ctx.arc(ax + Math.cos(ang) * 3, ay + Math.sin(ang) * 3, 3.4, 0, 7); ctx.stroke();
  }
}

function drawTarget(t, tms) {
  ctx.save();
  ctx.translate(t.x | 0, t.y | 0);
  if (t.type === 'bullseye') {
    ctx.fillStyle = 'rgba(10,16,34,.35)';
    ctx.beginPath(); ctx.arc(1.5, 1.5, 11, 0, 7); ctx.fill();
    circle(0, 0, 11, '#f8f8f8');
    circle(0, 0, 8, '#e83a3a');
    circle(0, 0, 5, '#f8f8f8');
    circle(0, 0, 2, '#e83a3a');
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 9.6, Math.PI * .95, Math.PI * 1.55); ctx.stroke();
    ctx.strokeStyle = 'rgba(160,60,50,.55)';
    ctx.beginPath(); ctx.arc(0, 0, 6.6, Math.PI * -.05, Math.PI * .55); ctx.stroke();
    ctx.strokeStyle = '#10142a';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, 7); ctx.stroke();
  } else if (t.type === 'snowman') {
    const wob = Math.sin(t.ph * 6) * 1.5;
    ctx.strokeStyle = '#6a4b33';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-9, 4); ctx.lineTo(-14, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, 3); ctx.lineTo(13, -7); ctx.stroke();
    ctx.fillStyle = '#c9a15c';
    ctx.beginPath(); ctx.moveTo(13, -7); ctx.lineTo(17, -12); ctx.lineTo(15, -5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(168,188,216,.5)';
    ctx.beginPath(); ctx.arc(0, 7, 8, -.4, 1.5); ctx.arc(0, 7, 5.2, 1.5, -.4, true); ctx.closePath(); ctx.fill();
    circle(0, 7, 8, '#f8f8ff');
    circle(0, -1, 6, '#f8f8ff');
    circle(0, -7 + wob * .3, 4, '#f8f8ff');
    ctx.fillStyle = 'rgba(168,188,216,.5)';
    ctx.beginPath(); ctx.arc(0, -1, 6, -.4, 1.4); ctx.arc(0, -1, 3.6, 1.4, -.4, true); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d84a3a';
    ctx.fillRect(-5, -5, 10, 2);
    ctx.fillRect(2, -4, 2, 5);
    ctx.fillStyle = '#f0b020';
    ctx.fillRect(2, -4, 2, 1);
    px(-3 + wob * .4, -2, 2, 2, '#20242e');
    px(1 + wob * .4, -2, 2, 2, '#20242e');
    ctx.fillStyle = '#f09030';
    ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(5, 1); ctx.lineTo(-1, 2); ctx.closePath(); ctx.fill();
    px(-1 + wob * .3, 3, 1, 1, '#20242e');
    px(0 + wob * .3, 5, 1, 1, '#20242e');
    px(-3, -12 + wob * .3, 7, 4, '#3a4368');
    px(-3, -12 + wob * .3, 7, 1, '#4a5478');
    px(-4, -9 + wob * .3, 9, 1, '#20242e');
    px(-1, 9, 1, 1, '#20242e');
    px(1, 11, 1, 1, '#20242e');
  } else if (t.type === 'balloon') {
    const col = t.x % 40 < 20 ? '#3ab85a' : '#d84a5a';
    t.col = col;
    ctx.strokeStyle = 'rgba(248,248,255,.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.quadraticCurveTo(Math.sin(t.ph * 2) * 4, 14, Math.sin(t.ph * 2.4) * 5, 21);
    ctx.stroke();
    ctx.fillStyle = 'rgba(10,16,34,.3)';
    ctx.beginPath(); ctx.arc(1, 1, 8, 0, 7); ctx.fill();
    circle(0, 0, 8, col);
    ctx.strokeStyle = 'rgba(10,16,34,.55)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, 8.4, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath();
    ctx.ellipse(-2.6, -2.6, 2.8, 1.8, -.7, 0, 7);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(-1.5, 8); ctx.lineTo(1.5, 8); ctx.lineTo(0, 10.5); ctx.closePath(); ctx.fill();
  } else if (t.type === 'gift') {
    const sp = Math.sin(tms * .01 + t.ph) > .8;
    ctx.fillStyle = 'rgba(10,16,34,.32)';
    ctx.beginPath(); ctx.arc(1.5, 1, 9.5, 0, 7); ctx.fill();
    px(-9, -6, 18, 13, '#f0b020');
    px(-9, -6, 18, 3, '#f8cc50');
    px(5, -6, 4, 13, 'rgba(140,80,10,.3)');
    px(-9, -6, 18, 1, '#fff0c0');
    px(-2, -6, 4, 13, '#d83a3a');
    px(-9, 0, 18, 2, '#d83a3a');
    px(-2, -6, 1, 13, 'rgba(122,26,26,.6)');
    ctx.strokeStyle = '#d83a3a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-2.5, -8.5, 2.4, Math.PI * .8, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(2.5, -8.5, 2.4, Math.PI * 1.1, Math.PI * 2.2); ctx.stroke();
    circle(0, -7.5, 1.6, '#f8cc50');
    if (sp) { px(-12, -9, 2, 2, '#fff8d8'); px(11, 5, 2, 2, '#fff8d8'); px(10, -10, 1, 1, '#fff8d8'); }
  } else {
    const pulse = .75 + .25 * Math.sin(tms * .008);
    ctx.fillStyle = 'rgba(74,106,216,' + (pulse * .45).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a55b8';
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(7, -4); ctx.lineTo(9, 6); ctx.lineTo(3, 10);
    ctx.lineTo(-4, 10); ctx.lineTo(-9, 5); ctx.lineTo(-7, -4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a6ad8';
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(7, -4); ctx.lineTo(1, -2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a7ae0';
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(-7, -4); ctx.lineTo(-2, -1);
    ctx.closePath(); ctx.fill();
    px(-3, -2, 2, 5, '#a8c0f8');
    px(2, 0, 2, 6, '#a8c0f8');
    px(-1, 5, 2, 3, '#a8c0f8');
    ctx.strokeStyle = 'rgba(168,192,248,.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(7, -4); ctx.lineTo(9, 6); ctx.lineTo(3, 10);
    ctx.lineTo(-4, 10); ctx.lineTo(-9, 5); ctx.lineTo(-7, -4);
    ctx.closePath(); ctx.stroke();
  }
  ctx.restore();
}

function circle(x, y, r, col) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}

function drawBall(b) {
  ctx.strokeStyle = 'rgba(232,240,248,.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b.px, b.py);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  circle(b.x, b.y, 3.4, '#f8f8ff');
  ctx.strokeStyle = 'rgba(32,36,46,.6)';
  ctx.lineWidth = .8;
  ctx.beginPath(); ctx.arc(b.x, b.y, 3.9, 0, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(196,210,230,.65)';
  ctx.beginPath(); ctx.arc(b.x, b.y + 1, 2.4, 0, Math.PI); ctx.fill();
  circle(b.x - 1, b.y - 1.2, .9, '#ffffff');
}

function drawHUD() {
  ctx.font = 'bold 8px "Courier New",monospace';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(5,7,13,.5)';
  ctx.fillRect(2, 2, 74, 12);
  ctx.fillRect(244, 2, 74, 12);
  ctx.fillRect(2, 17, 46, 12);
  ctx.fillStyle = '#f8f8ff';
  ctx.textAlign = 'left';
  ctx.fillText('СЧЁТ', 5, 4);
  ctx.fillStyle = '#f0b020';
  ctx.fillText(String(score).padStart(6, '0'), 5, 11);
  ctx.fillStyle = '#f8f8ff';
  ctx.textAlign = 'right';
  ctx.fillText('ВРЕМЯ', 315, 4);
  const sec = Math.max(0, Math.ceil(timeLeft));
  ctx.fillStyle = sec <= 5 ? (Math.floor(sec * 4) % 2 ? '#ff5a5a' : '#f8f8ff') : '#f8f8ff';
  ctx.fillText(Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'), 315, 11);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(200,210,240,.75)';
  ctx.fillText('РЕКОРД ' + S.best, 160, 3);
  for (let i = 0; i < 3; i++) {
    const x = 9 + i * 13, y = 23;
    ctx.strokeStyle = '#20242e';
    ctx.lineWidth = 1;
    if (i < ammo) {
      circle(x, y, 4, '#f8f8ff');
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.stroke();
      px(x - 2, y - 3, 2, 1, '#ffffff');
    } else {
      ctx.fillStyle = 'rgba(248,248,255,.25)';
      ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
    }
  }
  if (mult > 1 && comboT > 0) {
    const pop = comboPopT > 0 ? 1 + comboPopT * .8 : 1;
    ctx.save();
    ctx.translate(160, 26);
    ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(5,7,13,.55)';
    const txt = 'СЕРИЯ x' + mult;
    ctx.fillRect(-38, -7, 76, 13);
    ctx.fillStyle = comboT < .8 && Math.floor(comboT * 8) % 2 ? 'rgba(240,176,32,.5)' : '#f0b020';
    ctx.fillText(txt, 0, -5);
    ctx.restore();
  }
  if (state === 'play' && pointerIn) {
    ctx.strokeStyle = 'rgba(248,248,255,.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(aimX - 5, aimY); ctx.lineTo(aimX - 2, aimY);
    ctx.moveTo(aimX + 2, aimY); ctx.lineTo(aimX + 5, aimY);
    ctx.moveTo(aimX, aimY - 5); ctx.lineTo(aimX, aimY - 2);
    ctx.moveTo(aimX, aimY + 2); ctx.lineTo(aimX, aimY + 5);
    ctx.stroke();
    px(aimX - .5, aimY - .5, 1, 1, '#f8f8ff');
  }
}

function render() {
  const t = performance.now();
  ctx.save();
  if (shakeT > 0) ctx.translate((Math.random() * 4 - 2) | 0, (Math.random() * 4 - 2) | 0);
  drawBackground(t);
  targets.forEach(tg => drawTarget(tg, t));
  drawFort();
  drawPlayer(t);
  balls.forEach(drawBall);
  parts.forEach(p => {
    ctx.fillStyle = p.col;
    ctx.globalAlpha = clamp(p.life * 2, 0, 1);
    ctx.fillRect(p.x | 0, p.y | 0, 2, 2);
    ctx.globalAlpha = 1;
  });
  floats.forEach(f => {
    ctx.font = 'bold 8px "Courier New",monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(5,7,13,.7)';
    ctx.fillText(f.txt, (f.x | 0) + 1, (f.y | 0) + 1);
    ctx.fillStyle = f.col;
    ctx.globalAlpha = clamp(f.life * 1.6, 0, 1);
    ctx.fillText(f.txt, f.x | 0, f.y | 0);
    ctx.globalAlpha = 1;
  });
  if (state === 'play' || state === 'pause') drawHUD();
  ctx.restore();
  if (flashT > 0) {
    ctx.fillStyle = 'rgba(' + flashCol + ',' + (flashT * 2.2).toFixed(2) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

cv.addEventListener('pointermove', e => {
  const r = cv.getBoundingClientRect();
  aimX = (e.clientX - r.left) / r.width * W;
  aimY = (e.clientY - r.top) / r.height * H;
  pointerIn = aimX >= 0 && aimY >= 0 && aimX <= W && aimY <= H;
});
cv.addEventListener('pointerleave', () => { pointerIn = false; });
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  audio();
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W;
  const y = (e.clientY - r.top) / r.height * H;
  aimX = x; aimY = y; pointerIn = true;
  throwBall(x, y, false);
});

window.addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P' || e.key === 'з' || e.key === 'З') {
    if (state === 'play') pauseGame();
    else if (state === 'pause') resumeGame();
  }
});

document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pauseGame(); });

function initUI() {
  document.getElementById('btnPlay').onclick = () => { audio(); startRound(); };
  document.getElementById('btnAgain').onclick = () => { audio(); startRound(); };
  document.getElementById('btnOverMenu').onclick = toMenu;
  document.getElementById('btnPauseMenu').onclick = toMenu;
  document.getElementById('btnResume').onclick = resumeGame;
  document.getElementById('knobPause').onclick = () => {
    if (state === 'play') pauseGame();
    else if (state === 'pause') resumeGame();
  };
  document.getElementById('knobSound').onclick = () => {
    soundOn = !soundOn;
    lsSet(K_SOUND, soundOn ? '1' : '0');
    if (soundOn) { audio(); SND.hit(2); }
    document.getElementById('knobSound').classList.toggle('turn', !soundOn);
  };
  document.getElementById('knobSound').classList.toggle('turn', !soundOn);
}

window.SZ = {
  get state() { return state; },
  get score() { return score; },
  get ammo() { return ammo; },
  get timeLeft() { return timeLeft; },
  get best() { return S.best; },
  get throws() { return S.throws; },
  get hits() { return S.hits; },
  balls: () => balls.length,
  targets: () => targets.map(t => ({ type: t.type, x: t.x, y: t.y })),
  start: startRound,
  spawn: spawnTarget,
  throwAt: (x, y, force) => throwBall(x, y, force),
  setT: v => { timeLeft = v; },
  save: saveNow
};

initUI();
document.getElementById('bestStart').textContent = S.best;
initDecor();
seedMenuTargets();
requestAnimationFrame(frame);
