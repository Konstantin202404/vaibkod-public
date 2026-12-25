'use strict';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = n => Math.random() * n;

function lsGet(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

const KEY = 'kosmos_v1';
const K_SOUND = 'kosmos_sound';
const W = 320, H = 240;

const PTS = { asteroid: 10, drone: 15, saucer: 25, boss: 200 };
const ER = { asteroid: 10, drone: 8, saucer: 10, boss: 21 };

let S = { v: 1, best: 0, games: 0, waves: 0 };
try { const d = JSON.parse(lsGet(KEY, 'null')); if (d && d.v === 1) S = d; } catch (e) {}

let soundOn = lsGet(K_SOUND, '1') === '1';
let state = 'menu';
let score = 0, wave = 0, lives = 3;
let queue = 0, spawnT = 0, waveRest = 0, introT = 0, bossAlive = false;
let shakeT = 0, flashT = 0, warpT = 0;

const ship = { x: 160, y: 205, cd: 0, inv: 0, dbl: 0, shield: 0 };
let bullets = [], ebullets = [], enemies = [], pups = [], parts = [], floats = [];
let stars = [];
let touchUI = false;

const stick = { id: null, base: { x: 46, y: 205 }, vec: { x: 0, y: 0 }, knob: { x: 46, y: 205 } };
const fireBtn = { id: null, x: 276, y: 204, r: 15, held: false };
let dragId = null, dragFrom = null, shipFrom = null, dragHeld = false;
const keys = new Set();

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
ctx.scale(2, 2);
const sn = v => Math.round(v * 2) / 2;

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
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t0);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  } catch (e) {}
}

const SND = {
  shoot() { osc('square', 840, .05, .06, 0, 460); },
  hit() { noiseHit(.05, .05, 1400); },
  boom() { noiseHit(.3, .14, 900); osc('sawtooth', 180, .24, .1, 0, 50); },
  shipBoom() { noiseHit(.45, .17, 700); osc('sawtooth', 140, .4, .13, 0, 40); },
  pup() { [660, 880, 1175].forEach((f, i) => osc('square', f, .08, .09, i * .06)); },
  wave() { [392, 523, 659, 784].forEach((f, i) => osc('square', f, .1, .09, i * .09)); },
  boss() { [220, 233, 220, 196].forEach((f, i) => osc('sawtooth', f, .16, .1, i * .16)); },
  over() { [523, 466, 415, 349, 262].forEach((f, i) => osc('square', f, .18, .1, i * .15)); },
  start() { [523, 659, 784, 1046].forEach((f, i) => osc('square', f, .1, .1, i * .08)); }
};

let bgmTimer = null, bgmStep = 0;
const BASS = [110, 110, 131, 110, 87, 87, 98, 131];

function bgmStart() {
  bgmStop();
  bgmTimer = setInterval(() => {
    if (!soundOn || state !== 'play') return;
    const f = BASS[bgmStep % 8];
    osc('square', f, .15, .038);
    if (bgmStep % 2 === 1) noiseHit(.02, .012, 5000);
    if (bgmStep % 16 === 10) osc('triangle', f * 3, .12, .026, 0, f * 2);
    bgmStep++;
  }, 190);
}
function bgmStop() { if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; } }

function saveNow() { lsSet(KEY, JSON.stringify(S)); }

function initDecor() {
  stars = [];
  for (let i = 0; i < 78; i++) stars.push({ x: rand(W), y: rand(H), v: [12, 26, 44][Math.floor(rand(3))], s: Math.random() < .3 ? 2 : 1 });
}

function makeEnemy(type, x) {
  const e = { type, x: x === undefined ? 24 + rand(W - 48) : x, y: -16, t: rand(6.28), hp: 1, dead: false };
  if (type === 'asteroid') {
    e.hp = 1;
    e.vy = 26 + wave * 1.2 + rand(6);
    e.r = 9 + rand(3.5);
    e.shape = [];
    for (let i = 0; i < 8; i++) e.shape.push(e.r * (.75 + rand(.35)));
    e.rot = rand(6.28); e.vr = (rand(1.6) - .8);
    e.cr = [{ a: rand(6.28), d: e.r * .5, r: 1.5 + rand(1.4) }, { a: rand(6.28), d: e.r * .45, r: 1.2 + rand(1.2) }];
  } else if (type === 'drone') {
    e.vy = 38 + wave * 1.4 + rand(5);
    e.amp = 26 + rand(26);
    e.freq = 1.6 + rand(1.2);
    e.x0 = e.x;
    e.r = 8;
  } else if (type === 'saucer') {
    e.hp = 2;
    e.vy = 17 + wave * 1.1 + rand(4);
    e.vx = (Math.random() < .5 ? -1 : 1) * (22 + rand(8));
    e.fireT = 1.6 + rand(1.8);
    e.r = 10;
  } else {
    e.hp = 12 + wave * 3;
    e.hpMax = e.hp;
    e.vy = 30;
    e.t = 0;
    e.fireT = 1.2;
    e.r = 21;
    bossAlive = true;
  }
  return e;
}

function startWave() {
  wave++;
  if (wave > S.waves && state === 'play') S.waves = wave;
  introT = 1.3;
  warpT = 1.3;
  SND.wave();
  if (wave % 5 === 0) {
    SND.boss();
    enemies.push(makeEnemy('boss', 160));
    queue = 4 + Math.floor(wave / 5);
  } else {
    queue = Math.min(24, 7 + wave * 2);
  }
  spawnT = .5;
  waveRest = 0;
}

function spawnFromQueue() {
  if (wave % 5 === 0 && queue > 0) {
    enemies.push(makeEnemy('drone'));
    queue--;
    return;
  }
  const r = Math.random();
  const type = wave <= 2 ? (r < .6 ? 'asteroid' : 'drone') : (r < .38 ? 'asteroid' : r < .72 ? 'drone' : 'saucer');
  enemies.push(makeEnemy(type));
  queue--;
}

function fire() {
  if (ship.cd > 0) return;
  ship.cd = .16;
  SND.shoot();
  if (ship.dbl > 0) {
    bullets.push({ x: ship.x - 5, y: ship.y - 9 });
    bullets.push({ x: ship.x + 5, y: ship.y - 9 });
  } else {
    bullets.push({ x: ship.x, y: ship.y - 10 });
  }
}

function burst(x, y, n, cols) {
  for (let i = 0; i < n; i++) {
    parts.push({
      x, y, vx: rand(100) - 50, vy: rand(100) - 50,
      life: .4 + rand(.4), col: cols[Math.floor(rand(cols.length))], s: Math.random() < .3 ? 3 : 2
    });
  }
}

function killEnemy(e, byPlayer) {
  e.dead = true;
  if (e.type === 'boss') {
    bossAlive = false;
    burst(e.x, e.y, 26, ['#f0b020', '#e86a3a', '#f8f8f8', '#aebfd8']);
    score += PTS.boss;
    floats.push({ x: e.x, y: e.y, txt: '+200', col: '#f0b020', life: 1.2 });
    pups.push({ x: e.x - 8, y: e.y, kind: Math.random() < .5 ? 'D' : 'S' });
    pups.push({ x: e.x + 8, y: e.y, kind: Math.random() < .5 ? 'D' : 'S' });
    SND.boom(); SND.boss();
    shakeT = .3;
  } else if (byPlayer) {
    score += PTS[e.type];
    floats.push({ x: e.x, y: e.y, txt: '+' + PTS[e.type], col: '#f8f8ff', life: .8 });
    burst(e.x, e.y, e.type === 'asteroid' ? 10 : 12, e.type === 'asteroid' ? ['#aebfd8', '#8a94a8', '#d0d8e8'] : ['#6ee87a', '#f0b020', '#f8f8ff']);
    if (Math.random() < .13) pups.push({ x: e.x, y: e.y, kind: Math.random() < .55 ? 'D' : 'S' });
    SND.boom();
    shakeT = Math.max(shakeT, .1);
  } else {
    burst(e.x, e.y, 10, ['#aebfd8', '#6ee87a', '#f8f8ff']);
  }
  if (e.type === 'boss' && Math.random() < 1) SND.boom();
}

function shipHit() {
  if (ship.inv > 0) return;
  if (ship.shield > 0) {
    ship.shield = 0;
    burst(ship.x, ship.y, 12, ['#4ab8d8', '#7ad8e8', '#f8f8ff']);
    ship.inv = 1;
    SND.hit();
    return;
  }
  lives--;
  burst(ship.x, ship.y, 22, ['#f8f8f8', '#4ab8d8', '#e86a3a', '#f0b020']);
  flashT = .2;
  shakeT = .35;
  ship.inv = 2.2;
  SND.shipBoom();
  if (lives <= 0) endRound();
}

function startRound() {
  bullets = []; ebullets = []; enemies = []; pups = []; parts = []; floats = [];
  score = 0; wave = 0; lives = 3;
  ship.x = 160; ship.y = 205; ship.cd = 0; ship.inv = 1.5; ship.dbl = 0; ship.shield = 0;
  shakeT = 0; flashT = 0; bossAlive = false; waveRest = 0;
  stick.vec = { x: 0, y: 0 };
  state = 'play';
  hideOverlays();
  document.getElementById('led').classList.add('on');
  SND.start();
  bgmStart();
  startWave();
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
  document.getElementById('ovWave').textContent = wave;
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
  enemies = []; bullets = []; ebullets = []; pups = []; parts = []; floats = [];
  document.getElementById('led').classList.remove('on');
  document.getElementById('bestStart').textContent = S.best;
  seedMenu();
  showOverlay('ovStart');
}

function seedMenu() {
  for (let i = 0; i < 3; i++) {
    const e = makeEnemy(Math.random() < .5 ? 'asteroid' : 'drone', 50 + i * 90);
    e.y = 40 + rand(60);
    enemies.push(e);
  }
}

function showOverlay(id) {
  ['ovStart', 'ovOver', 'ovPause'].forEach(x => document.getElementById(x).hidden = x !== id);
}
function hideOverlays() {
  ['ovStart', 'ovOver', 'ovPause'].forEach(x => document.getElementById(x).hidden = true);
}

function updateStars(dt) {
  const k = warpT > 0 ? 5 : 1;
  stars.forEach(s => {
    s.y += s.v * k * dt;
    if (s.y > H + 2) { s.y = -2; s.x = rand(W); }
  });
}

function updatePlayer(dt) {
  let vx = 0, vy = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) vx -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) vx += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) vy -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) vy += 1;
  if (!vx && !vy && (stick.vec.x || stick.vec.y)) { vx = stick.vec.x; vy = stick.vec.y; }
  if (dragTarget) {
    ship.x += clamp(dragTarget.x - ship.x, -140 * dt, 140 * dt);
    ship.y += clamp(dragTarget.y - ship.y, -140 * dt, 140 * dt);
  } else {
    const len = Math.hypot(vx, vy);
    if (len > 1) { vx /= len; vy /= len; }
    ship.x += vx * 125 * dt;
    ship.y += vy * 125 * dt;
  }
  ship.x = clamp(ship.x, 10, W - 10);
  ship.y = clamp(ship.y, 150, H - 24);
  if (ship.cd > 0) ship.cd -= dt;
  if (ship.inv > 0) ship.inv -= dt;
  if (ship.dbl > 0) ship.dbl -= dt;
  const firing = keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW') || fireBtn.held || dragHeld;
  if (firing) fire();
}

let dragTarget = null;

function updateEnemies(dt) {
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.t += dt;
    e.y += e.vy * dt;
    if (e.type === 'asteroid') e.rot += e.vr * dt;
    if (e.type === 'drone') e.x = e.x0 + Math.sin(e.t * e.freq) * e.amp;
    if (e.type === 'saucer') {
      e.x += e.vx * dt;
      if (e.x < 16 || e.x > W - 16) e.vx *= -1;
      e.fireT -= dt;
      if (e.fireT <= 0 && e.y > 20 && e.y < 190) {
        e.fireT = 2 + rand(1.6);
        ebullets.push({ x: e.x, y: e.y + 8, vx: clamp((ship.x - e.x) * .3, -34, 34), vy: 118 + Math.min(wave * 2, 60) });
      }
    }
    if (e.type === 'boss') {
      e.x = 160 + Math.sin(e.t * .8) * 96;
      e.y = 52 + Math.sin(e.t * 1.7) * 8;
      e.fireT -= dt;
      if (e.fireT <= 0) {
        e.fireT = 1.3 + rand(.8);
        const ang = Math.atan2(ship.y - e.y, ship.x - e.x);
        for (let k = -1; k <= 1; k++) {
          const a = ang + k * .3;
          ebullets.push({ x: e.x, y: e.y + 12, vx: Math.cos(a) * 96, vy: Math.sin(a) * 96 });
        }
      }
    }
    if (e.y > H + 24 || e.x < -30 || e.x > W + 30) { enemies.splice(i, 1); if (e.type === 'boss') bossAlive = false; continue; }
    if (state === 'play' && ship.inv <= 0) {
      const dx = e.x - ship.x, dy = e.y - ship.y;
      if (dx * dx + dy * dy < (e.r + 7) * (e.r + 7)) {
        killEnemy(e, false);
        enemies.splice(i, 1);
        shipHit();
        continue;
      }
    }
  }
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.y -= 270 * dt;
    if (b.y < -8) { bullets.splice(i, 1); continue; }
    for (let j = enemies.length - 1; j >= 0; j--) {
      const e = enemies[j];
      const dx = e.x - b.x, dy = e.y - b.y;
      if (dx * dx + dy * dy < (e.r + 3) * (e.r + 3)) {
        bullets.splice(i, 1);
        e.hp--;
        SND.hit();
        burst(b.x, b.y - 2, 3, ['#f8f8ff', '#f0b020']);
        if (e.hp <= 0) { killEnemy(e, true); enemies.splice(j, 1); }
        break;
      }
    }
  }
  for (let i = ebullets.length - 1; i >= 0; i--) {
    const b = ebullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y > H + 8 || b.x < -8 || b.x > W + 8) { ebullets.splice(i, 1); continue; }
    if (state === 'play' && ship.inv <= 0) {
      const dx = b.x - ship.x, dy = b.y - ship.y;
      if (dx * dx + dy * dy < 81) { ebullets.splice(i, 1); shipHit(); }
    }
  }
  for (let i = pups.length - 1; i >= 0; i--) {
    const p = pups[i];
    p.y += 26 * dt;
    p.t = (p.t || 0) + dt;
    if (p.y > H + 10) { pups.splice(i, 1); continue; }
    const dx = p.x - ship.x, dy = p.y - ship.y;
    if (state === 'play' && dx * dx + dy * dy < 220) {
      pups.splice(i, 1);
      if (p.kind === 'D') {
        ship.dbl = 10;
        floats.push({ x: ship.x, y: ship.y - 14, txt: 'ДВОЙНОЙ', col: '#f0b020', life: 1 });
      } else {
        ship.shield = 1;
        floats.push({ x: ship.x, y: ship.y - 14, txt: 'ЩИТ', col: '#4ab8d8', life: 1 });
      }
      SND.pup();
      burst(p.x, p.y, 5, ['#f0b020', '#4ab8d8', '#f8f8ff']);
    }
  }
}

function update(dt) {
  if (shakeT > 0) shakeT -= dt;
  if (flashT > 0) flashT -= dt;
  if (warpT > 0) warpT -= dt;
  if (introT > 0) introT -= dt;
  updateStars(dt);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= (1 - dt * 2); p.vy *= (1 - dt * 2);
    p.life -= dt;
    if (p.life <= 0) parts.splice(i, 1);
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    floats[i].y -= 14 * dt; floats[i].life -= dt;
    if (floats[i].life <= 0) floats.splice(i, 1);
  }
  if (state === 'menu') {
    enemies.forEach(e => {
      e.t += dt;
      if (e.type === 'drone') e.y += e.vy * dt, e.x = e.x0 + Math.sin(e.t * e.freq) * e.amp;
      else e.y += e.vy * .35 * dt, e.rot = (e.rot || 0) + (e.vr || .3) * dt;
      if (e.y > H + 20) { e.y = -16; e.x0 = 24 + rand(W - 48); }
    });
    return;
  }
  if (state !== 'play') return;
  updatePlayer(dt);
  updateEnemies(dt);
  if (queue > 0) {
    spawnT -= dt;
    if (spawnT <= 0) {
      spawnT = bossAlive ? 1.2 + rand(.8) : Math.max(.45, .95 - wave * .04) + rand(.4);
      spawnFromQueue();
    }
  } else if (enemies.length === 0 && waveRest === 0 && introT <= 0) {
    waveRest = 1.4;
  }
  if (waveRest > 0) {
    waveRest -= dt;
    if (waveRest <= 0) startWave();
  }
}

function px(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }

function drawStars() {
  stars.forEach(s => {
    ctx.fillStyle = s.s === 2 ? 'rgba(230,238,255,.95)' : 'rgba(170,186,224,.75)';
    const sy = s.y | 0;
    ctx.fillRect(s.x | 0, sy, s.s, warpT > 0 ? s.s + 4 : s.s);
  });
  ctx.fillStyle = '#5a3040';
  ctx.beginPath(); ctx.arc(38, 66, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#6e4054';
  ctx.beginPath(); ctx.arc(34, 61, 4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(44, 71, 2.6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(41, 57, 2, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(200,214,240,.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(38, 66, 25, 6, .5, 0, 7); ctx.stroke();
}

function drawShip(t) {
  if (ship.inv > 0 && Math.floor(t / 70) % 2) return;
  const x = sn(ship.x), y = sn(ship.y);
  const fl = 4 + Math.floor(Math.random() * 3);
  px(x - 1, y + 3, 2, fl, '#f0b020');
  px(x - 1, y + 3 + fl - 2, 2, 2, '#e86a3a');
  px(x - 2, y - 10, 4, 13, '#e8f0f8');
  px(x - 1, y - 13, 2, 3, '#d0d8e8');
  px(x - 1, y - 7, 2, 4, '#7ad8e8');
  px(x - 2, y - 4, 4, 1, '#4ab8d8');
  px(x - 2, y - 1, 4, 1, '#4ab8d8');
  px(x - 9, y - 2, 7, 7, '#aebfd8');
  px(x + 2, y - 2, 7, 7, '#aebfd8');
  px(x - 9, y - 2, 7, 2, '#c8d4e8');
  px(x + 2, y - 2, 7, 2, '#c8d4e8');
  px(x - 10, y + 3, 2, 3, '#4ab8d8');
  px(x + 8, y + 3, 2, 3, '#4ab8d8');
  if (ship.dbl > 0) {
    ctx.fillStyle = 'rgba(240,176,32,' + (.5 + .5 * Math.sin(t * .01)).toFixed(2) + ')';
    ctx.fillRect(x - 6, y - 15, 3, 2);
    ctx.fillRect(x + 3, y - 15, 3, 2);
  }
  if (ship.shield > 0) {
    ctx.strokeStyle = 'rgba(74,184,216,' + (.55 + .35 * Math.sin(t * .008)).toFixed(2) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.stroke();
  }
}

function drawEnemy(e, t) {
  ctx.save();
  ctx.translate(sn(e.x), sn(e.y));
  if (e.type === 'asteroid') {
    ctx.rotate(e.rot);
    ctx.fillStyle = '#8a94a8';
    ctx.beginPath();
    e.shape.forEach((r, i) => {
      const a = i / e.shape.length * 6.28;
      if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    });
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e788c';
    e.cr.forEach(c => {
      ctx.beginPath(); ctx.arc(Math.cos(c.a) * c.d, Math.sin(c.a) * c.d, c.r, 0, 7); ctx.fill();
    });
    ctx.fillStyle = 'rgba(220,228,244,.4)';
    ctx.beginPath(); ctx.arc(-e.r * .3, -e.r * .35, e.r * .3, 0, 7); ctx.fill();
  } else if (e.type === 'drone') {
    const wob = Math.sin(e.t * 9) * 1.2;
    px(-7, -3 + wob, 14, 5, '#3a9a4a');
    px(-7, -3 + wob, 14, 2, '#5ac86a');
    px(-3, -6 + wob, 6, 4, '#2c7a3a');
    px(-2, -5 + wob, 2, 2, '#c8f8d8');
    px(-9, 1 + wob, 4, 2, '#2c7a3a');
    px(5, 1 + wob, 4, 2, '#2c7a3a');
    px(-1, 2 + wob, 2, 2, '#f0b020');
    px(-9, 3 + wob, 3, 2, 'rgba(110,232,122,' + (.4 + .4 * Math.sin(e.t * 7)).toFixed(2) + ')');
    px(6, 3 + wob, 3, 2, 'rgba(110,232,122,' + (.4 + .4 * Math.sin(e.t * 7 + 2)).toFixed(2) + ')');
  } else if (e.type === 'saucer') {
    px(-11, 0, 22, 4, '#aebfd8');
    px(-11, 0, 22, 1, '#d8e0f0');
    px(-7, -5, 14, 5, '#8a94b8');
    px(-5, -7, 10, 3, 'rgba(122,216,232,.85)');
    for (let i = 0; i < 4; i++) {
      const on = Math.floor(e.t * 5 + i) % 4 === 0;
      px(-8 + i * 5, 4.5, 2, 2, on ? '#f0b020' : '#6e4526');
    }
    ctx.strokeStyle = 'rgba(16,20,42,.6)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 2, 11.5, 4.5, 0, 0, 7); ctx.stroke();
  } else {
    const t2 = e.t;
    px(-22, 4, 44, 9, '#8a94b8');
    px(-22, 4, 44, 2, '#c8d4e8');
    px(-14, -6, 28, 10, '#aebfd8');
    px(-10, -10, 20, 6, 'rgba(122,216,232,.8)');
    px(-22, 13, 44, 4, '#6e789c');
    for (let i = 0; i < 6; i++) {
      const on = Math.floor(t2 * 6 + i) % 6 === 0;
      px(-18 + i * 7, 14.5, 3, 2, on ? '#e83a3a' : '#5a1c1c');
    }
    ctx.strokeStyle = 'rgba(16,20,42,.7)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 8, 23, 10, 0, 0, 7); ctx.stroke();
  }
  ctx.restore();
}

function drawBullets() {
  bullets.forEach(b => {
    px(b.x - 1, b.y - 3, 2, 5, '#f8f8ff');
    px(b.x - 1, b.y - 5, 2, 2, '#f0e8a0');
  });
  ebullets.forEach(b => {
    px(b.x - 1.5, b.y - 2.5, 3, 6, '#e83a3a');
    px(b.x - 1.5, b.y - 4.5, 3, 2, '#f8907a');
  });
}

function drawPups() {
  pups.forEach(p => {
    const bob = Math.sin((p.t || 0) * 4) * 1.4;
    const col = p.kind === 'D' ? '#f0b020' : '#4ab8d8';
    ctx.fillStyle = 'rgba(16,20,42,.65)';
    ctx.fillRect(p.x - 7, p.y - 7 + bob, 14, 14);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(p.x - 7, p.y - 7 + bob, 14, 14);
    ctx.fillStyle = col;
    ctx.font = 'bold 9px "Courier New",monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.kind, p.x, p.y + bob + .5);
    ctx.strokeStyle = 'rgba(248,248,255,.5)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p.x, p.y + 8 + bob); ctx.lineTo(p.x, p.y + 12 + bob); ctx.stroke();
  });
}

function drawControls() {
  if (!touchUI || state !== 'play') return;
  ctx.save();
  ctx.globalAlpha = .8;
  ctx.strokeStyle = 'rgba(122,216,232,.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(stick.base.x, stick.base.y, 19, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(122,216,232,.25)';
  ctx.beginPath(); ctx.arc(stick.base.x, stick.base.y, 12, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(stick.base.x - 22, stick.base.y); ctx.lineTo(stick.base.x - 17, stick.base.y);
  ctx.moveTo(stick.base.x + 17, stick.base.y); ctx.lineTo(stick.base.x + 22, stick.base.y);
  ctx.moveTo(stick.base.x, stick.base.y - 22); ctx.lineTo(stick.base.x, stick.base.y - 17);
  ctx.moveTo(stick.base.x, stick.base.y + 17); ctx.lineTo(stick.base.x, stick.base.y + 22);
  ctx.stroke();
  const kx = stick.base.x + stick.vec.x * 11, ky = stick.base.y + stick.vec.y * 11;
  ctx.fillStyle = stick.id !== null ? 'rgba(110,232,122,.9)' : 'rgba(200,214,240,.55)';
  ctx.beginPath(); ctx.arc(kx, ky, 6.5, 0, 7); ctx.fill();
  ctx.strokeStyle = fireBtn.held ? '#6ee87a' : 'rgba(232,58,58,.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(fireBtn.x, fireBtn.y, fireBtn.r, 0, 7); ctx.stroke();
  ctx.fillStyle = fireBtn.held ? 'rgba(110,232,122,.35)' : 'rgba(232,58,58,.25)';
  ctx.beginPath(); ctx.arc(fireBtn.x, fireBtn.y, fireBtn.r, 0, 7); ctx.fill();
  ctx.fillStyle = '#f8f8ff';
  ctx.font = 'bold 6px "Courier New",monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ОГОНЬ', fireBtn.x, fireBtn.y + .5);
  ctx.restore();
}

function drawHUD() {
  ctx.font = 'bold 8px "Courier New",monospace';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(10,14,34,.6)';
  ctx.fillRect(2, 2, 74, 12);
  ctx.fillRect(244, 2, 74, 12);
  ctx.fillStyle = '#f8f8ff';
  ctx.textAlign = 'left';
  ctx.fillText('СЧЁТ', 5, 4);
  ctx.fillStyle = '#f0b020';
  ctx.fillText(String(score).padStart(6, '0'), 5, 11);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8f8ff';
  ctx.fillText('ВОЛНА', 315, 4);
  ctx.fillText(String(wave).padStart(2, '0'), 315, 11);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(200,210,240,.7)';
  ctx.fillText('РЕКОРД ' + S.best, 160, 3);
  for (let i = 0; i < lives; i++) {
    const x = 150 - (lives - 1) * 5 + i * 10 - 0;
    px(x, 12, 6, 3, '#4ab8d8');
    px(x + 2, 10, 2, 2, '#4ab8d8');
  }
  const boss = enemies.find(e => e.type === 'boss');
  if (boss) {
    ctx.fillStyle = 'rgba(10,14,34,.6)';
    ctx.fillRect(80, 28, 160, 8);
    ctx.fillStyle = '#e83a3a';
    ctx.fillRect(81, 29, Math.max(0, 158 * boss.hp / boss.hpMax), 6);
    ctx.fillStyle = '#f8f8ff';
    ctx.font = 'bold 7px "Courier New",monospace';
    ctx.fillText('БОСС', 160, 29);
  }
  if (introT > 0) {
    ctx.fillStyle = 'rgba(10,14,34,' + Math.min(.55, introT).toFixed(2) + ')';
    ctx.fillRect(0, 96, W, 30);
    ctx.fillStyle = '#f8f8ff';
    ctx.font = 'bold 13px "Courier New",monospace';
    ctx.textAlign = 'center';
    ctx.fillText(wave % 5 === 0 ? 'БОСС! ВОЛНА ' + wave : 'ВОЛНА ' + wave, 160, 106);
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
  if (shakeT > 0) ctx.translate((Math.random() * 4 - 2) | 0, (Math.random() * 4 - 2) | 0);
  ctx.fillStyle = '#070a18';
  ctx.fillRect(0, 0, W, H);
  drawStars();
  drawPups();
  enemies.forEach(e => drawEnemy(e, t));
  drawBullets();
  if (state === 'play' || state === 'pause') drawShip(t);
  parts.forEach(p => {
    ctx.fillStyle = p.col;
    ctx.globalAlpha = clamp(p.life * 2, 0, 1);
    ctx.fillRect(p.x | 0, p.y | 0, p.s, p.s);
    ctx.globalAlpha = 1;
  });
  floats.forEach(f => {
    ctx.font = 'bold 8px "Courier New",monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(7,10,24,.7)';
    ctx.fillText(f.txt, (f.x | 0) + 1, (f.y | 0) + 1);
    ctx.fillStyle = f.col;
    ctx.globalAlpha = clamp(f.life * 1.6, 0, 1);
    ctx.fillText(f.txt, f.x | 0, f.y | 0);
    ctx.globalAlpha = 1;
  });
  if (state === 'play' || state === 'pause') drawHUD();
  drawControls();
  ctx.restore();
  if (flashT > 0) {
    ctx.fillStyle = 'rgba(255,240,220,' + (flashT * 2.4).toFixed(2) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

function toLogical(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}

cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  audio();
  if (e.pointerType === 'touch') touchUI = true;
  if (state !== 'play') return;
  const p = toLogical(e);
  if (e.pointerType === 'touch') {
    if (p.x < 130 && p.y > 168) {
      stick.id = e.pointerId;
      stick.vec = { x: 0, y: 0 };
      stick.knob = p;
    } else if (p.x > 240 && p.y > 168) {
      fireBtn.id = e.pointerId;
      fireBtn.held = true;
    } else {
      dragId = e.pointerId;
      dragFrom = p;
      shipFrom = { x: ship.x, y: ship.y };
      dragHeld = true;
    }
  } else {
    dragId = e.pointerId;
    dragFrom = p;
    shipFrom = { x: ship.x, y: ship.y };
    dragHeld = true;
  }
});

cv.addEventListener('pointermove', e => {
  const p = toLogical(e);
  if (e.pointerId === stick.id) {
    let dx = p.x - stick.base.x, dy = p.y - stick.base.y;
    const len = Math.hypot(dx, dy);
    const k = len > 15 ? 15 / len : 1;
    dx *= k / 15; dy *= k / 15;
    stick.vec = { x: dx, y: dy };
    stick.knob = p;
  } else if (e.pointerId === dragId && dragFrom) {
    dragTarget = { x: shipFrom.x + (p.x - dragFrom.x), y: shipFrom.y + (p.y - dragFrom.y) };
  }
});

function releasePointer(e) {
  if (e.pointerId === stick.id) { stick.id = null; stick.vec = { x: 0, y: 0 }; }
  if (e.pointerId === fireBtn.id) { fireBtn.id = null; fireBtn.held = false; }
  if (e.pointerId === dragId) { dragId = null; dragFrom = null; dragTarget = null; dragHeld = false; }
}
cv.addEventListener('pointerup', releasePointer);
cv.addEventListener('pointercancel', releasePointer);
cv.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') releasePointer(e); });

window.addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P' || e.key === 'з' || e.key === 'З') {
    if (state === 'play') pauseGame();
    else if (state === 'pause') resumeGame();
    return;
  }
  if (e.code === 'Space') e.preventDefault();
  keys.add(e.code);
});
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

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
    if (soundOn) { audio(); SND.pup(); }
    document.getElementById('knobSound').classList.toggle('turn', !soundOn);
  };
  document.getElementById('knobSound').classList.toggle('turn', !soundOn);
}

window.KS = {
  get state() { return state; },
  get score() { return score; },
  get wave() { return wave; },
  get lives() { return lives; },
  get best() { return S.best; },
  get touchUI() { return touchUI; },
  get ship() { return { x: ship.x, y: ship.y, inv: ship.inv, dbl: ship.dbl, shield: ship.shield }; },
  bullets: () => bullets.length,
  ebullets: () => ebullets.length,
  enemies: () => enemies.map(e => ({ type: e.type, x: e.x, y: e.y, hp: e.hp })),
  pups: () => pups.map(p => ({ kind: p.kind, x: p.x, y: p.y })),
  start: startRound,
  nextWave: startWave,
  addEnemy: (type, x, y) => { const e = makeEnemy(type, x); if (y !== undefined) e.y = y; enemies.push(e); return e; },
  fire: () => { ship.cd = 0; fire(); },
  hurtBoss: n => {
    const b = enemies.find(e => e.type === 'boss');
    if (b) {
      b.hp -= n;
      if (b.hp <= 0) { killEnemy(b, true); enemies = enemies.filter(x => x !== b); }
    }
  },
  setLives: n => { lives = clamp(n, 0, 3); },
  hurt: force => { if (force) ship.inv = 0; shipHit(); },
  givePup: kind => { if (kind === 'D') ship.dbl = 10; else ship.shield = 1; },
  save: saveNow
};

initUI();
document.getElementById('bestStart').textContent = S.best;
initDecor();
seedMenu();
requestAnimationFrame(frame);
