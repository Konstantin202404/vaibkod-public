'use strict';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = n => Math.random() * n;

function lsGet(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

const KEY = 'yaitsa_v1';
const K_SOUND = 'yaitsa_sound';
const W = 320, H = 240;
const FALL_G = 220;

const CH = [
  { sx: 26, sy: 66, ex: 150, ey: 84 },
  { sx: 70, sy: 66, ex: 204, ey: 84 },
  { sx: 26, sy: 166, ex: 150, ey: 174 },
  { sx: 70, sy: 166, ex: 204, ey: 174 }
];
const POS = [
  { x: 155, fy: 134, top: 118 },
  { x: 209, fy: 134, top: 118 },
  { x: 155, fy: 212, top: 196 },
  { x: 209, fy: 212, top: 196 }
];
const SPLAT_Y = [137, 215];
const SLOT_NAMES = ['верхний левый', 'верхний правый', 'нижний левый', 'нижний правый'];

let S = { v: 1, best: 0, games: 0, eggs: 0 };
try { const d = JSON.parse(lsGet(KEY, 'null')); if (d && d.v === 1) S = d; } catch (e) {}

let soundOn = lsGet(K_SOUND, '1') === '1';
let state = 'menu';
let score = 0, lives = 3, streak = 0, mult = 1, eggsCaught = 0;
let elapsed = 0, overDelay = 0, shakeT = 0, flashT = 0, multPopT = 0, catchDip = 0;
let slot = 2;
let pos = { x: POS[2].x, y: POS[2].fy };

let chutes = CH.map((c, i) => ({ ...c, i, timer: .6 + i * .7 + rand(.9) }));
let eggs = [], parts = [], feathers = [], floats = [], puddles = [];
let dust = [];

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
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .7;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t0);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  } catch (e) {}
}

const SND = {
  lay() { osc('triangle', 540, .06, .05, 0, 720); },
  drop() { osc('square', 300, .04, .04); },
  catch() { osc('square', 660, .05, .1); osc('square', 880, .07, .1, .05); },
  golden() { [784, 988, 1175, 1568].forEach((f, i) => osc('square', f, .09, .1, i * .07)); },
  splat() { osc('sawtooth', 220, .26, .12, 0, 60); noiseHit(.14, .11, 700, .02); },
  over() { [659, 622, 587, 494, 392].forEach((f, i) => osc('square', f, .16, .1, i * .14)); },
  start() { [523, 659, 784, 1046].forEach((f, i) => osc('square', f, .1, .1, i * .08)); },
  move() { osc('triangle', 340, .04, .04, 0, 420); }
};

let bgmTimer = null, bgmStep = 0;
const BASS = [131, 131, 165, 196, 131, 131, 110, 165];

function bgmStart() {
  bgmStop();
  bgmTimer = setInterval(() => {
    if (!soundOn || state !== 'play') return;
    const f = BASS[bgmStep % 8];
    osc('square', f, .14, .04);
    if (bgmStep % 2 === 1) noiseHit(.02, .012, 6000);
    if (bgmStep % 8 === 5) osc('triangle', f * 2, .09, .026);
    bgmStep++;
  }, 200);
}
function bgmStop() { if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; } }

function saveNow() { lsSet(KEY, JSON.stringify(S)); }

function interval() { return Math.max(1.1, 2.6 - elapsed * .022); }
function rollSpeed() { return Math.min(96, 52 + elapsed * .55); }
function chuteActive(i) { return state !== 'play' || elapsed > i * 7; }

function spawnEgg(ci, opts) {
  const c = CH[ci];
  const o = opts || {};
  const gold = !!o.gold;
  const t = o.rollT || 0;
  const e = {
    ci, gold, x: c.sx + (c.ex - c.sx) * t, y: c.sy + (c.ey - c.sy) * t,
    t, rot: t * 5, state: t >= 1 ? 'fall' : 'roll', vy: 14, vx: t >= 1 ? 5 : 0
  };
  eggs.push(e);
  if (state === 'play' && !o.silent) SND.lay();
  for (let i = 0; i < 2; i++) feathers.push({ x: c.sx + 6 + rand(8), y: c.sy - 4, vx: rand(14) - 7, vy: 8 + rand(8), ph: rand(6.28), life: 2.4 });
  return e;
}

function goldenInFlight() { return eggs.some(e => e.gold); }

function burst(x, y, n, kind) {
  for (let i = 0; i < n; i++) {
    if (kind === 'shard') parts.push({ kind, x, y, vx: rand(120) - 60, vy: -rand(80) - 30, rot: rand(6.28), vr: rand(8) - 4, life: .8 });
    else if (kind === 'spark') parts.push({ kind, x, y, vx: rand(50) - 25, vy: -rand(40) - 10, life: .6 });
    else parts.push({ kind, x, y, vx: rand(36) - 18, vy: -rand(16), life: .4 });
  }
}

function catchEgg(e) {
  e.state = 'caught';
  eggs = eggs.filter(x => x !== e);
  catchDip = .16;
  eggsCaught++; S.eggs++;
  streak++;
  const newMult = Math.min(3, 1 + Math.floor(streak / 12));
  if (newMult !== mult) { mult = newMult; multPopT = .7; }
  if (e.gold) {
    score += 50;
    floats.push({ x: e.x, y: e.y - 6, txt: '+50', col: '#f8cc50', life: 1 });
    if (lives < 3) {
      lives++;
      floats.push({ x: e.x, y: e.y + 6, txt: '+1 ЖИЗНЬ', col: '#f8f8ff', life: 1.1 });
    }
    SND.golden();
    burst(e.x, e.y, 8, 'spark');
  } else {
    const pts = 10 * mult;
    score += pts;
    floats.push({ x: e.x, y: e.y - 6, txt: '+' + pts, col: mult > 1 ? '#f0b020' : '#f8f8ff', life: .9 });
    SND.catch();
    burst(e.x, e.y, 4, 'spark');
  }
}

function splatEgg(e) {
  e.state = 'dead';
  eggs = eggs.filter(x => x !== e);
  const fy = SPLAT_Y[e.ci < 2 ? 0 : 1];
  puddles.push({ x: e.x, y: fy, life: 2.4, gold: e.gold });
  burst(e.x, fy - 2, e.gold ? 9 : 7, 'shard');
  shakeT = .25;
  if (state === 'play') {
    lives--;
    streak = 0; mult = 1;
    SND.splat();
    if (lives <= 0) {
      lives = 0;
      if (overDelay <= 0) overDelay = .75;
    }
  }
}

function move(i) {
  if (i === slot) return;
  burstDust(pos.x, pos.y - 2);
  slot = i;
  SND.move();
}

function burstDust(x, y) {
  for (let i = 0; i < 3; i++) parts.push({ kind: 'dust', x: x + rand(10) - 5, y, vx: rand(30) - 15, vy: -rand(12), life: .35 });
}

function updatePlayer(dt) {
  const tp = POS[slot];
  const k = Math.min(1, dt * 16);
  pos.x += (tp.x - pos.x) * k;
  pos.y += (tp.fy - pos.y) * k;
  if (catchDip > 0) catchDip -= dt;
}

function startRound() {
  eggs = []; parts = []; feathers = []; floats = []; puddles = [];
  score = 0; lives = 3; streak = 0; mult = 1; eggsCaught = 0; elapsed = 0;
  overDelay = 0; shakeT = 0; flashT = 0; multPopT = 0;
  slot = 2; pos = { x: POS[2].x, y: POS[2].fy };
  chutes = CH.map((c, i) => ({ ...c, i, timer: 1.2 + i * 2 + rand(1.4) }));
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
  document.getElementById('ovScore').textContent = String(score).padStart(6, '0');
  document.getElementById('ovEggs').textContent = eggsCaught;
  document.getElementById('ovBest').textContent = S.best;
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
  eggs = []; parts = []; puddles = []; feathers = []; floats = [];
  slot = 2; pos = { x: POS[2].x, y: POS[2].fy };
  chutes = CH.map((c, i) => ({ ...c, i, timer: .8 + i * .9 + rand(1.2) }));
  document.getElementById('led').classList.remove('on');
  document.getElementById('bestStart').textContent = S.best;
  showOverlay('ovStart');
}

function showOverlay(id) {
  ['ovStart', 'ovOver', 'ovPause'].forEach(x => document.getElementById(x).hidden = x !== id);
}
function hideOverlays() {
  ['ovStart', 'ovOver', 'ovPause'].forEach(x => document.getElementById(x).hidden = true);
}

function updateEggs(dt) {
  const v = rollSpeed();
  for (let i = eggs.length - 1; i >= 0; i--) {
    const e = eggs[i];
    const c = CH[e.ci];
    if (e.state === 'roll') {
      const len = Math.hypot(c.ex - c.sx, c.ey - c.sy);
      e.t += v * dt / len;
      e.x = c.sx + (c.ex - c.sx) * e.t;
      e.y = c.sy + (c.ey - c.sy) * e.t;
      e.rot += v * dt / 4.5;
      if (e.gold && Math.random() < dt * 8) parts.push({ kind: 'spark', x: e.x, y: e.y, vx: rand(20) - 10, vy: -rand(14), life: .4 });
      if (e.t >= 1) {
        e.state = 'fall';
        e.vy = 16; e.vx = 5;
        if (state === 'play') SND.drop();
      }
    } else if (e.state === 'fall') {
      e.vy += FALL_G * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.rot += dt * 3;
      const bx = pos.x - 5;
      const top = pos.y - 16;
      if (state === 'play' && Math.abs(e.x - bx) < 15 && e.y >= top - 6 && e.y <= top + 12) {
        catchEgg(e);
        continue;
      }
      const fy = SPLAT_Y[e.ci < 2 ? 0 : 1];
      if (e.y >= fy) { splatEgg(e); continue; }
    }
  }
}

function update(dt) {
  if (shakeT > 0) shakeT -= dt;
  if (flashT > 0) flashT -= dt;
  if (catchDip > 0) catchDip -= dt;
  if (multPopT > 0) multPopT -= dt;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    if (p.kind === 'shard') { p.vy += 300 * dt; p.rot += p.vr * dt; }
    if (p.kind === 'dust') p.vy += 30 * dt;
    p.life -= dt;
    if (p.life <= 0) parts.splice(i, 1);
  }
  for (let i = feathers.length - 1; i >= 0; i--) {
    const f = feathers[i];
    f.ph += dt * 2.4;
    f.x += (f.vx + Math.sin(f.ph) * 9) * dt;
    f.y += f.vy * dt;
    f.life -= dt;
    if (f.life <= 0 || f.y > H + 6) feathers.splice(i, 1);
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.y -= 14 * dt; f.life -= dt;
    if (f.life <= 0) floats.splice(i, 1);
  }
  for (let i = puddles.length - 1; i >= 0; i--) {
    puddles[i].life -= dt;
    if (puddles[i].life <= 0) puddles.splice(i, 1);
  }
  if (state === 'menu') {
    chutes.forEach(c => {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.timer = 1.4 + rand(1.6);
        spawnEgg(c.i, { silent: true });
      }
    });
    updateEggs(dt);
    return;
  }
  if (state !== 'play') return;
  elapsed += dt;
  updatePlayer(dt);
  chutes.forEach((c, i) => {
    if (!chuteActive(i)) return;
    c.timer -= dt;
    if (c.timer <= 0) {
      c.timer = interval() * (.85 + rand(.3));
      const gold = elapsed > 12 && !goldenInFlight() && Math.random() < .07;
      spawnEgg(i, { gold });
    }
  });
  updateEggs(dt);
  if (overDelay > 0) {
    overDelay -= dt;
    if (overDelay <= 0) endRound();
  }
}

function px(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }

const sn = v => Math.round(v * 2) / 2;

function circle(x, y, r, col) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}

function drawScene(t) {
  px(0, 0, W, H, '#714728');
  for (let y = 0; y < H; y += 14) {
    px(0, y, W, 1, '#5e3c22');
    for (let x = (y / 14) % 2 ? 20 : 0; x < W; x += 48) px(x, y + 1, 1, 13, '#63411f');
  }
  px(0, 0, W, 36, '#5e3c22');
  px(0, 34, W, 3, '#4a2e18');
  px(258, 44, 38, 42, '#5a3a20');
  px(261, 47, 32, 36, '#f7e6b0');
  px(261, 47, 32, 2, 'rgba(255,250,220,.9)');
  px(276, 47, 2, 36, '#5a3a20');
  px(261, 63, 32, 2, '#5a3a20');
  ctx.fillStyle = 'rgba(247,230,176,.14)';
  ctx.beginPath();
  ctx.moveTo(261, 83); ctx.lineTo(293, 83); ctx.lineTo(320, 128); ctx.lineTo(258, 128);
  ctx.closePath(); ctx.fill();
  px(246, 196, 4, 16, '#6a4526');
  px(296, 196, 4, 16, '#6a4526');
  px(242, 182, 62, 16, '#d8a840');
  px(242, 182, 62, 3, '#f0cc68');
  for (let i = 0; i < 5; i++) px(246 + i * 12, 186, 8, 1, '#b8882e');
  px(250, 168, 52, 14, '#e0bc58');
  px(250, 168, 52, 3, '#f4d476');
  for (let i = 0; i < 4; i++) px(254 + i * 13, 172, 9, 1, '#bc9034');
  px(0, 210, W, 30, '#a87848');
  px(0, 210, W, 2, '#c09058');
  for (let x = 6; x < W; x += 34) px(x, 212, 1, 28, '#8a5a34');
  px(0, 36, 108, 178, '#5e3c22');
  for (let x = 4; x < 108; x += 20) px(x, 38, 2, 172, '#4e3220');
  px(0, 62, 108, 3, '#4a2e18');
  px(0, 162, 108, 3, '#4a2e18');
  px(104, 62, 4, 152, '#4e3220');
  px(0, 30, 112, 6, '#8a2a2a');
  px(0, 30, 112, 2, '#a83a3a');
  px(6, 36, 100, 8, '#e0bc58');
  for (let i = 0; i < 9; i++) px(8 + i * 11, 38, 8, 1, '#c89c3c');
  px(6, 166, 100, 8, '#e0bc58');
  for (let i = 0; i < 9; i++) px(8 + i * 11, 168, 8, 1, '#c89c3c');
  px(96, 128, 224, 6, '#96683c');
  px(96, 128, 224, 2, '#b8845a');
  px(96, 132, 224, 2, '#7a5230');
  for (let x = 120; x < 320; x += 36) px(x, 130, 1, 4, '#6e4526');
  px(112, 134, 5, 78, '#6e4526');
  px(208, 134, 5, 78, '#6e4526');
  px(300, 134, 5, 78, '#6e4526');
  chutes.forEach(c => {
    ctx.strokeStyle = '#b08050';
    ctx.lineWidth = 6;
    ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(c.sx, c.sy + 2); ctx.lineTo(c.ex, c.ey + 2); ctx.stroke();
    ctx.strokeStyle = '#d0a070';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(c.sx, c.sy); ctx.lineTo(c.ex, c.ey); ctx.stroke();
    const mx = (c.sx + c.ex) / 2, my = (c.sy + c.ey) / 2;
    const legBottom = c.i < 2 ? 128 : 212;
    px(mx - 2, my + 3, 4, legBottom - my - 3, '#8a5a34');
    px(mx - 2, my + 3, 4, 2, '#a06a40');
    px(c.ex - 2, c.ey + 4, 4, legBottom - c.ey - 4, '#8a5a34');
    px(c.ex + 1, c.ey, 3, 5, '#6e4526');
  });
  chutes.forEach((c, i) => drawHen(c.sx + 10, c.sy - 12, i, t, c.timer));
  puddles.forEach(p => {
    const a = clamp(p.life / 2.4, 0, 1);
    ctx.fillStyle = p.gold ? 'rgba(240,190,60,' + (a * .8).toFixed(2) + ')' : 'rgba(240,176,32,' + (a * .8).toFixed(2) + ')';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 10 * a + 3, 3 * a + 1, 0, 0, 7);
    ctx.fill();
  });
}

function drawHen(x, y, seed, t, timer) {
  const bob = sn(Math.sin(t * .003 + seed * 2.1));
  const lean = timer < .55 && state === 'play' ? 2 : 0;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = '#f09030';
  ctx.fillRect(-2, 9, 1, 4);
  ctx.fillRect(3, 9, 1, 4);
  ctx.fillStyle = '#f8f8f8';
  ctx.beginPath();
  ctx.ellipse(0, 3, 9, 6.5, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(206,214,230,.6)';
  ctx.beginPath();
  ctx.ellipse(1, 5, 6.5, 4, 0, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#e4e8f0';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-6, -1); ctx.quadraticCurveTo(-11, -5, -13, -2);
  ctx.moveTo(-6, 1); ctx.quadraticCurveTo(-12, 0, -14, 3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(210,216,228,.7)';
  ctx.beginPath();
  ctx.arc(2, 4, 3.4, -.6, 1.9);
  ctx.stroke();
  ctx.save();
  ctx.translate(sn(lean), sn(lean * .5));
  circle(7, -6, 3.6, '#f8f8f8');
  ctx.fillStyle = '#d84a3a';
  ctx.beginPath();
  ctx.moveTo(5, -9); ctx.lineTo(6.5, -11.5); ctx.lineTo(8, -9.6); ctx.lineTo(9.5, -11.2); ctx.lineTo(10, -8.6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f09030';
  ctx.beginPath();
  ctx.moveTo(10, -6.5); ctx.lineTo(13.5, -5.6); ctx.lineTo(10, -4.6);
  ctx.closePath(); ctx.fill();
  circle(9.4, -3.6, 1.2, '#d84a3a');
  px(7.6, -7, 1.2, 1.2, '#20242e');
  ctx.restore();
  ctx.restore();
}

function drawEgg(e) {
  ctx.save();
  ctx.translate(sn(e.x), sn(e.y));
  ctx.rotate(e.state === 'roll' ? Math.sin(e.rot) * .35 : e.rot);
  ctx.fillStyle = 'rgba(40,26,12,.3)';
  ctx.beginPath(); ctx.ellipse(1, 1.5, 4.2, 5.2, 0, 0, 7); ctx.fill();
  if (e.gold) {
    ctx.fillStyle = '#f0b020';
    ctx.beginPath(); ctx.ellipse(0, 0, 4, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f8d060';
    ctx.beginPath(); ctx.ellipse(-1, -1.4, 2.6, 3, 0, 0, 7); ctx.fill();
    circle(-1.2, -2, .9, '#fff8d8');
  } else {
    ctx.fillStyle = '#fdfaf2';
    ctx.beginPath(); ctx.ellipse(0, 0, 4, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(206,192,170,.75)';
    ctx.beginPath();
    ctx.ellipse(.8, 1.2, 2.6, 3.2, 0, 0, 7);
    ctx.fill();
    circle(-1.3, -1.8, .9, '#ffffff');
  }
  ctx.restore();
}

function drawBasket(x, y, dip) {
  ctx.fillStyle = '#6e4526';
  ctx.beginPath();
  ctx.moveTo(x - 9, y);
  ctx.quadraticCurveTo(x, y + 10 + dip, x + 9, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a5a34';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 2 + dip); ctx.lineTo(x + 6, y + 2 + dip);
  ctx.moveTo(x - 4.5, y + 4.5 + dip); ctx.lineTo(x + 4.5, y + 4.5 + dip);
  ctx.moveTo(x - 2.5, y + 7 + dip); ctx.lineTo(x + 2.5, y + 7 + dip);
  ctx.stroke();
  ctx.strokeStyle = '#a06a40';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 9.5, y);
  ctx.quadraticCurveTo(x, y + 2, x + 9.5, y);
  ctx.stroke();
}

function drawPlayer(t) {
  const dip = catchDip > 0 ? 2 : 0;
  const x = sn(pos.x), y = sn(pos.y);
  ctx.fillStyle = 'rgba(40,22,10,.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 12, 3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a6ad8';
  ctx.fillRect(x - 6, y - 9, 5, 9);
  ctx.fillRect(x + 1, y - 9, 5, 9);
  px(x - 6, y - 2, 5, 2, '#3a55b8');
  px(x + 1, y - 2, 5, 2, '#3a55b8');
  px(x - 7, y, 6, 3, '#3a3026');
  px(x + 1, y, 6, 3, '#3a3026');
  px(x - 5, y - 16, 10, 8, '#e8f0f8');
  px(x - 5, y - 16, 10, 2, '#f8fbff');
  px(x - 5, y - 12, 10, 5, '#4a6ad8');
  px(x - 5, y - 12, 10, 1, '#5a7ae0');
  px(x - 4, y - 14, 2, 4, '#3a55b8');
  px(x + 2, y - 14, 2, 4, '#3a55b8');
  ctx.strokeStyle = '#e8f0f8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 13);
  ctx.lineTo(x - 9, y - 9.5 + dip);
  ctx.stroke();
  circle(x - 9.5, y - 9 + dip, 1.6, '#f0c8a0');
  drawBasket(x - 5, y - 15 + dip, dip);
  circle(x - 1, y - 22, 4.2, '#f0c8a0');
  px(x - 4, y - 23, 2, 1, '#20242e');
  px(x - 1, y - 23, 1.4, 1, '#20242e');
  ctx.fillStyle = 'rgba(224,120,96,.5)';
  ctx.fillRect(x - 3, y - 20, 1, 1);
  ctx.fillStyle = '#e8c860';
  ctx.beginPath();
  ctx.ellipse(x - 1, y - 26.5, 7.5, 2, 0, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - 1, y - 27.5, 4.5, 2.6, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#d0a840';
  ctx.fillRect(x - 8.4, y - 27.2, 14.8, 1);
  ctx.fillStyle = '#f4d476';
  ctx.beginPath();
  ctx.ellipse(x - 2.6, y - 28.6, 2.4, 1.2, 0, 0, 7);
  ctx.fill();
}

function drawHUD() {
  ctx.font = 'bold 8px "Courier New",monospace';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(30,18,8,.55)';
  ctx.fillRect(2, 2, 74, 24);
  ctx.fillRect(244, 2, 74, 24);
  ctx.fillStyle = '#f8f2e8';
  ctx.textAlign = 'left';
  ctx.fillText('СЧЁТ', 5, 4);
  ctx.fillStyle = '#f0b020';
  ctx.fillText(String(score).padStart(6, '0'), 5, 12);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8f2e8';
  ctx.fillText('ЖИЗНИ', 315, 4);
  for (let i = 0; i < 3; i++) {
    const x = 288 + i * 11, y = 16;
    if (i < lives) {
      ctx.fillStyle = '#fdfaf2';
      ctx.beginPath(); ctx.ellipse(x, y, 3.2, 4, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#20242e';
      ctx.lineWidth = .8;
      ctx.beginPath(); ctx.ellipse(x, y, 3.6, 4.4, 0, 0, 7); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(253,250,242,.3)';
      ctx.lineWidth = .8;
      ctx.beginPath(); ctx.ellipse(x, y, 3.2, 4, 0, 0, 7); ctx.stroke();
    }
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(248,242,232,.7)';
  ctx.fillText('РЕКОРД ' + S.best, 160, 3);
  if (mult > 1) {
    const blink = multPopT > 0 ? (Math.floor(multPopT * 8) % 2 === 0) : Math.floor(performance.now() / 400) % 2 === 0;
    const pop = multPopT > 0 ? 1 + multPopT * .5 : 1;
    ctx.save();
    ctx.translate(160, 30);
    ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(30,18,8,.55)';
    ctx.fillRect(-30, -6, 60, 12);
    ctx.fillStyle = blink ? '#f0b020' : 'rgba(240,176,32,.65)';
    ctx.fillText('СЕРИЯ x' + mult, 0, -4);
    ctx.restore();
  }
}

let lastFrame = 0;
function frame(ts) {
  const dt = Math.min(.05, (ts - lastFrame) / 1000 || .016);
  lastFrame = ts;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

function render() {
  const t = performance.now();
  ctx.save();
  if (shakeT > 0) ctx.translate((Math.random() * 3 - 1.5) | 0, (Math.random() * 3 - 1.5) | 0);
  drawScene(t);
  eggs.forEach(drawEgg);
  drawPlayer(t);
  parts.forEach(p => {
    if (p.kind === 'shard') {
      ctx.save();
      ctx.translate(sn(p.x), sn(p.y));
      ctx.rotate(p.rot);
      ctx.fillStyle = p.life > .3 ? '#fdfaf2' : 'rgba(253,250,242,.6)';
      ctx.fillRect(-2, -1.4, 4, 2.8);
      ctx.restore();
    } else if (p.kind === 'spark') {
      ctx.strokeStyle = 'rgba(255,236,170,' + clamp(p.life * 1.8, 0, 1).toFixed(2) + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x - 3, p.y); ctx.lineTo(p.x + 3, p.y);
      ctx.moveTo(p.x, p.y - 3); ctx.lineTo(p.x, p.y + 3);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(222,204,180,' + clamp(p.life * 2.4, 0, 1).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 7); ctx.fill();
    }
  });
  feathers.forEach(f => {
    ctx.save();
    ctx.translate(sn(f.x), sn(f.y));
    ctx.rotate(Math.sin(f.ph) * .7);
    ctx.fillStyle = 'rgba(248,248,252,' + clamp(f.life, 0, .85).toFixed(2) + ')';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.5, 1.6, .5, 0, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(210,214,226,.8)';
    ctx.lineWidth = .7;
    ctx.beginPath(); ctx.moveTo(-4, .8); ctx.lineTo(4, -.8); ctx.stroke();
    ctx.restore();
  });
  floats.forEach(f => {
    ctx.font = 'bold 8px "Courier New",monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(30,18,8,.7)';
    ctx.fillText(f.txt, (f.x | 0) + 1, (f.y | 0) + 1);
    ctx.fillStyle = f.col;
    ctx.globalAlpha = clamp(f.life * 1.6, 0, 1);
    ctx.fillText(f.txt, f.x | 0, f.y | 0);
    ctx.globalAlpha = 1;
  });
  if (state === 'play' || state === 'pause') drawHUD();
  ctx.restore();
  if (flashT > 0) {
    ctx.fillStyle = 'rgba(200,80,60,' + (flashT * 2).toFixed(2) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

function slotFromPoint(x, y) {
  const floor = y < 173 ? 0 : 2;
  const side = x < 182 ? 0 : 1;
  return floor + side;
}

cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  audio();
  if (state !== 'play') return;
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W;
  const y = (e.clientY - r.top) / r.height * H;
  move(slotFromPoint(x, y));
});

window.addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P' || e.key === 'з' || e.key === 'З') {
    if (state === 'play') pauseGame();
    else if (state === 'pause') resumeGame();
    return;
  }
  if (state !== 'play') return;
  const upFloor = slot < 2;
  switch (e.code) {
    case 'ArrowLeft': case 'KeyA': move(upFloor ? 0 : 2); break;
    case 'ArrowRight': case 'KeyD': move(upFloor ? 1 : 3); break;
    case 'ArrowUp': case 'KeyW': move(slot % 2); break;
    case 'ArrowDown': case 'KeyS': move(2 + slot % 2); break;
    case 'Digit1': move(0); break;
    case 'Digit2': move(1); break;
    case 'Digit3': move(2); break;
    case 'Digit4': move(3); break;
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
    if (soundOn) { audio(); SND.catch(); }
    document.getElementById('knobSound').classList.toggle('turn', !soundOn);
  };
  document.getElementById('knobSound').classList.toggle('turn', !soundOn);
}

window.YZ = {
  get state() { return state; },
  get score() { return score; },
  get lives() { return lives; },
  get best() { return S.best; },
  get eggs() { return eggsCaught; },
  get slot() { return slot; },
  eggsList: () => eggs.map(e => ({ ci: e.ci, x: e.x, y: e.y, state: e.state, gold: e.gold })),
  move,
  spawn: (ci, opts) => spawnEgg(ci, Object.assign({}, opts)),
  start: startRound,
  setLives: n => { lives = clamp(n, 0, 3); },
  save: saveNow
};

initUI();
document.getElementById('bestStart').textContent = S.best;
requestAnimationFrame(frame);
