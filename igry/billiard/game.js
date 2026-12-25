'use strict';

const LW = 940;
const LH = 520;
const RAIL = 36;
const MINX = RAIL;
const MINY = RAIL;
const MAXX = LW - RAIL;
const MAXY = LH - RAIL;
const MIDX = (MINX + MAXX) / 2;
const MIDY = (MINY + MAXY) / 2;
const R = 13;
const CAP_CORNER = 26;
const CAP_SIDE = 23;
const POCKET_R = 25;
const MAX_PULL = 260;
const POWER_K = 5.8;
const BALL_REST = 0.94;
const CUSHION_REST = 0.75;
const JAW_REST = 0.55;
const KEY_BEST = 'bill_best';
const KEY_SOUND = 'sb_sound';

const POCKETS = [
  { x: MINX, y: MINY, cap: CAP_CORNER },
  { x: MIDX, y: MINY - 4, cap: CAP_SIDE },
  { x: MAXX, y: MINY, cap: CAP_CORNER },
  { x: MINX, y: MAXY, cap: CAP_CORNER },
  { x: MIDX, y: MAXY + 4, cap: CAP_SIDE },
  { x: MAXX, y: MAXY, cap: CAP_CORNER }
];

const BALL_COLORS = {
  1: '#f2c14e',
  2: '#3b6fd4',
  3: '#d84a3b',
  4: '#8a4fd3',
  5: '#ef8f2e',
  6: '#2e9e57',
  7: '#a33b4e',
  8: '#26262b'
};

const canvas = document.getElementById('table');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const stScore = document.getElementById('stScore');
const stShots = document.getElementById('stShots');
const stLeft = document.getElementById('stLeft');
const overlayEl = document.getElementById('overlay');
const cardMenu = document.getElementById('cardMenu');
const cardInfo = document.getElementById('cardInfo');
const ciTitle = document.getElementById('ciTitle');
const ciSub = document.getElementById('ciSub');
const ciActions = document.getElementById('ciActions');
const playBtn = document.getElementById('playBtn');
const bestLine = document.getElementById('bestLine');
const soundBtn = document.getElementById('soundBtn');
const menuBtn = document.getElementById('menuBtn');
const rulesBtn = document.getElementById('rulesBtn');

let balls = [];
let phase = 'menu';
let score = 0;
let shots = 0;
let scratches = 0;
let comboIdx = 0;
let startTime = 0;
let moving = false;
let winPending = false;
let aiming = false;
let pointer = { x: 0, y: 0 };
let best = parseInt(lsGet(KEY_BEST, '0'), 10) || 0;
let soundOn = lsGet(KEY_SOUND, '1') === '1';
let actx = null;
let noiseBuf = null;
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

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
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
  clack(v) {
    const now = performance.now();
    if (now - lastClack < 30) return;
    lastClack = now;
    noise(0.03, 3200, Math.min(0.5, v), 0, 'highpass');
    tone(900, 0.03, 'triangle', Math.min(0.35, v * 0.7));
  },
  cushion() {
    tone(150, 0.08, 'sine', 0.13, 0, 90);
  },
  pocket() {
    tone(520, 0.18, 'sine', 0.25, 0, 140);
    noise(0.22, 900, 0.3, 0.06);
  },
  scratch() {
    tone(190, 0.3, 'sawtooth', 0.22, 0, 70);
    noise(0.3, 500, 0.3, 0.05);
  },
  strike() {
    tone(1150, 0.035, 'square', 0.18);
    noise(0.04, 2500, 0.15, 0, 'highpass');
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, 'sine', 0.22, i * 0.11));
    noise(0.4, 3000, 0.12, 0.44, 'highpass');
  }
};

const ICON_MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>';
const ICON_HELP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
const ICON_SOUND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const ICON_SOUND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function buildTable() {
  const bg = document.createElement('canvas');
  bg.width = LW * 2;
  bg.height = LH * 2;
  const c = bg.getContext('2d');
  c.scale(2, 2);

  const wood = c.createLinearGradient(0, 0, 0, LH);
  wood.addColorStop(0, '#7a4c22');
  wood.addColorStop(0.5, '#5d3717');
  wood.addColorStop(1, '#43250e');
  rr(c, 0, 0, LW, LH, 24);
  c.fillStyle = wood;
  c.fill();
  c.strokeStyle = 'rgba(255,220,160,.14)';
  c.lineWidth = 2;
  rr(c, 2, 2, LW - 4, LH - 4, 22);
  c.stroke();

  const felt = c.createRadialGradient(MIDX, MIDY, 60, MIDX, MIDY, 620);
  felt.addColorStop(0, '#1e7c46');
  felt.addColorStop(0.7, '#166038');
  felt.addColorStop(1, '#0e4a2a');
  rr(c, 26, 26, LW - 52, LH - 52, 14);
  c.fillStyle = felt;
  c.fill();

  c.strokeStyle = 'rgba(0,0,0,.35)';
  c.lineWidth = 10;
  rr(c, MINX, MINY, MAXX - MINX, MAXY - MINY, 4);
  c.stroke();

  c.fillStyle = 'rgba(255,214,106,.5)';
  for (let i = 1; i <= 7; i++) {
    if (i === 4) continue;
    const fx = MINX + (MAXX - MINX) * i / 8;
    c.beginPath();
    c.arc(fx, 13, 2.6, 0, 7);
    c.arc(fx, LH - 13, 2.6, 0, 7);
    c.fill();
  }
  for (const fy of [MINY + (MAXY - MINY) * 0.25, MINY + (MAXY - MINY) * 0.75]) {
    c.beginPath();
    c.arc(13, fy, 2.6, 0, 7);
    c.arc(LW - 13, fy, 2.6, 0, 7);
    c.fill();
  }

  for (const p of POCKETS) {
    const g = c.createRadialGradient(p.x, p.y, 4, p.x, p.y, POCKET_R + 4);
    g.addColorStop(0, '#000');
    g.addColorStop(0.75, '#0b1116');
    g.addColorStop(1, '#182028');
    c.beginPath();
    c.arc(p.x, p.y, POCKET_R + 2, 0, 7);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,.55)';
    c.lineWidth = 3;
    c.stroke();
  }

  c.fillStyle = 'rgba(255,255,255,.07)';
  c.font = '700 12px Segoe UI, sans-serif';
  c.textAlign = 'center';
  c.fillText('OPEN CODE CLUB', MIDX, MAXY - 14);

  return bg;
}

let tableBg = null;

function headSpot() {
  return { x: MINX + (MAXX - MINX) * 0.25, y: MIDY };
}

function rackBalls() {
  balls = [];
  balls.push({ num: 0, x: headSpot().x, y: MIDY, vx: 0, vy: 0, active: true, pot: null });
  const order = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].sort(() => Math.random() - 0.5);
  const ax = MINX + (MAXX - MINX) * 0.72;
  const dx = R * 2 * Math.sin(Math.PI / 3) + 0.4;
  const dy = R * 2 + 0.6;
  let k = 0;
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i <= row; i++) {
      const num = order[k++];
      balls.push({
        num,
        x: ax + row * dx,
        y: MIDY + (i - row / 2) * dy,
        vx: 0,
        vy: 0,
        active: true,
        pot: null
      });
    }
  }
}

function activeBalls() {
  return balls.filter(b => b.active);
}

function cueBall() {
  return balls[0];
}

function updateHUD() {
  stScore.textContent = score;
  stShots.textContent = shots;
  stLeft.textContent = activeBalls().length - 1;
}

function setStatus(text) {
  statusEl.textContent = text;
}

function pagePos(x, y) {
  const rect = canvas.getBoundingClientRect();
  return { x: rect.left + (x / LW) * rect.width, y: rect.top + (y / LH) * rect.height };
}

function toLogical(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * LW / rect.width, y: (e.clientY - rect.top) * LH / rect.height };
}

function sparks(x, y, color, n, logical) {
  const p = logical ? pagePos(x, y) : { x, y };
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div');
    s.className = 'spark';
    s.style.background = color;
    s.style.left = p.x + 'px';
    s.style.top = p.y + 'px';
    document.body.appendChild(s);
    const a = Math.random() * Math.PI * 2;
    const dd = 26 + Math.random() * 55;
    s.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + (Math.cos(a) * dd) + 'px), calc(-50% + ' + (Math.sin(a) * dd) + 'px)) scale(.2)', opacity: 0 }
      ],
      { duration: 500 + rand(300), easing: 'cubic-bezier(.1,.7,.3,1)' }
    ).onfinish = () => s.remove();
  }
}

function floatText(text, x, y, cls) {
  const p = pagePos(x, y);
  const f = document.createElement('div');
  f.className = 'float' + (cls ? ' ' + cls : '');
  f.textContent = text;
  f.style.left = p.x + 'px';
  f.style.top = p.y + 'px';
  document.body.appendChild(f);
  f.animate(
    [
      { transform: 'translate(-50%,-50%) scale(.7)', opacity: 0 },
      { transform: 'translate(-50%,-90%) scale(1)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%,-170%) scale(1)', opacity: 0 }
    ],
    { duration: 1000 }
  ).onfinish = () => f.remove();
}

function nearestPocket(x, y) {
  let bp = null;
  let bd = Infinity;
  for (const p of POCKETS) {
    const d = dist(x, y, p.x, p.y);
    if (d < bd) {
      bd = d;
      bp = p;
    }
  }
  return { p: bp, d: bd };
}

function potBall(b) {
  const { p } = nearestPocket(b.x, b.y);
  b.active = false;
  b.pot = { x: p.x, y: p.y, t: 0 };
  sfx.pocket();
  sparks(p.x, p.y, '#ffd76a', 9, true);
  if (b.num === 0) {
    scratches++;
    score = Math.max(0, score - 50);
    floatText('Кий в лузе! −50', MIDX, MIDY, 'bad');
    setTimeout(respawnCue, 450);
  } else {
    comboIdx++;
    const pts = 100 + (comboIdx - 1) * 50;
    score += pts;
    floatText('+' + pts + (comboIdx > 1 ? ' · комбо ×' + comboIdx : ''), p.x, p.y, '');
    if (activeBalls().filter(b => b.num !== 0).length === 0 && !winPending) {
      winPending = true;
      const bonus = 300 + (scratches === 0 ? 200 : 0);
      score += bonus;
      setTimeout(() => floatText('Финальный бонус +' + bonus, MIDX, MIDY, 'big'), 500);
      setTimeout(showResult, 1400);
    }
  }
  updateHUD();
}

function respawnCue() {
  const cue = cueBall();
  let x = headSpot().x;
  const y = headSpot().y;
  let guard = 0;
  while (guard++ < 200 && balls.some(b => b !== cue && b.active && dist(b.x, b.y, x, y) < 2 * R + 2)) {
    x += 9;
    if (x > MAXX - R) x = MINX + R;
  }
  cue.x = x;
  cue.y = y;
  cue.vx = 0;
  cue.vy = 0;
  cue.active = true;
  cue.pot = null;
  sparks(x, y, '#ffffff', 6, true);
}

function beginShot() {
  shots++;
  comboIdx = 0;
  updateHUD();
}

function physics(dt) {
  const act = activeBalls();
  let maxV = 0;
  for (const b of act) maxV = Math.max(maxV, Math.hypot(b.vx, b.vy));
  const steps = Math.min(10, Math.max(1, Math.ceil((maxV * dt) / (R * 0.5))));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (const b of act) {
      if (!b.active) continue;
      b.x += b.vx * h;
      b.y += b.vy * h;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0) {
        const dec = (110 + sp * 0.55) * h;
        const ns = Math.max(0, sp - dec);
        if (ns < 5) {
          b.vx = 0;
          b.vy = 0;
        } else {
          b.vx = b.vx / sp * ns;
          b.vy = b.vy / sp * ns;
        }
      }
      for (const p of POCKETS) {
        if (dist(b.x, b.y, p.x, p.y) < p.cap) {
          potBall(b);
          break;
        }
      }
      if (!b.active) continue;
      const { d } = nearestPocket(b.x, b.y);
      const nearMouth = d < POCKET_R + R;
      if (!nearMouth) {
        if (b.x - R < MINX) {
          b.x = MINX + R;
          b.vx = -b.vx * CUSHION_REST;
          sfx.cushion();
        } else if (b.x + R > MAXX) {
          b.x = MAXX - R;
          b.vx = -b.vx * CUSHION_REST;
          sfx.cushion();
        }
        if (b.y - R < MINY) {
          b.y = MINY + R;
          b.vy = -b.vy * CUSHION_REST;
          sfx.cushion();
        } else if (b.y + R > MAXY) {
          b.y = MAXY - R;
          b.vy = -b.vy * CUSHION_REST;
          sfx.cushion();
        }
      } else {
        if (b.x < MINX - 2 || b.x > MAXX + 2 || b.y < MINY - 2 || b.y > MAXY + 2) {
          const { d: dc } = nearestPocket(b.x, b.y);
          if (dc > POCKET_R * 0.9) {
            if (b.x < MINX + R) {
              b.x = MINX + R;
              b.vx = Math.abs(b.vx) * JAW_REST;
            } else if (b.x > MAXX - R) {
              b.x = MAXX - R;
              b.vx = -Math.abs(b.vx) * JAW_REST;
            }
            if (b.y < MINY + R) {
              b.y = MINY + R;
              b.vy = Math.abs(b.vy) * JAW_REST;
            } else if (b.y > MAXY - R) {
              b.y = MAXY - R;
              b.vy = -Math.abs(b.vy) * JAW_REST;
            }
            sfx.cushion();
          }
        }
      }
    }
    for (let i = 0; i < act.length; i++) {
      const a = act[i];
      if (!a.active) continue;
      for (let j = i + 1; j < act.length; j++) {
        const b = act[j];
        if (!b.active) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dd = Math.hypot(dx, dy);
        if (dd === 0 || dd >= 2 * R) continue;
        const nx = dx / dd;
        const ny = dy / dd;
        const overlap = 2 * R - dd;
        a.x -= nx * overlap / 2;
        a.y -= ny * overlap / 2;
        b.x += nx * overlap / 2;
        b.y += ny * overlap / 2;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel > 0) {
          const imp = -(1 + BALL_REST) / 2 * rel;
          a.vx += imp * nx;
          a.vy += imp * ny;
          b.vx -= imp * nx;
          b.vy -= imp * ny;
          sfx.clack(Math.abs(rel) / 1800);
        }
      }
    }
  }
  moving = act.some(b => b.active && (b.vx !== 0 || b.vy !== 0));
}

function castRay(ox, oy, dx, dy) {
  let bestT = Infinity;
  let hitBall = null;
  for (const b of activeBalls()) {
    if (b === cueBall()) continue;
    const fx = b.x - ox;
    const fy = b.y - oy;
    const proj = fx * dx + fy * dy;
    if (proj <= 0) continue;
    const per2 = fx * fx + fy * fy - proj * proj;
    const RR = 4 * R * R;
    if (per2 > RR) continue;
    const t = proj - Math.sqrt(RR - per2);
    if (t > 0.01 && t < bestT) {
      bestT = t;
      hitBall = b;
    }
  }
  let wallT = Infinity;
  if (dx > 0) wallT = Math.min(wallT, (MAXX - R - ox) / dx);
  if (dx < 0) wallT = Math.min(wallT, (MINX + R - ox) / dx);
  if (dy > 0) wallT = Math.min(wallT, (MAXY - R - oy) / dy);
  if (dy < 0) wallT = Math.min(wallT, (MINY + R - oy) / dy);
  if (hitBall && bestT < wallT) return { t: bestT, ball: hitBall };
  return { t: wallT, ball: null };
}

function drawBall(c, b) {
  const { x, y } = b;
  c.fillStyle = 'rgba(0,0,0,.35)';
  c.beginPath();
  c.ellipse(x + 3, y + 5, R * 0.95, R * 0.8, 0, 0, 7);
  c.fill();

  const g = c.createRadialGradient(x - R * 0.35, y - R * 0.42, R * 0.15, x, y, R);
  if (b.num === 0) {
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.7, '#f2efe6');
    g.addColorStop(1, '#c9c4b6');
    c.beginPath();
    c.arc(x, y, R, 0, 7);
    c.fillStyle = g;
    c.fill();
  } else {
    const base = BALL_COLORS[((b.num - 1) % 8) + 1];
    if (b.num > 8) {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.75, '#f1ede2');
      g.addColorStop(1, '#cfc9ba');
      c.beginPath();
      c.arc(x, y, R, 0, 7);
      c.fillStyle = g;
      c.fill();
      c.save();
      c.beginPath();
      c.arc(x, y, R, 0, 7);
      c.clip();
      c.fillStyle = base;
      c.fillRect(x - R, y - R * 0.45, 2 * R, R * 0.9);
      c.restore();
    } else {
      g.addColorStop(0, lighten(base, 0.45));
      g.addColorStop(0.55, base);
      g.addColorStop(1, darken(base, 0.35));
      c.beginPath();
      c.arc(x, y, R, 0, 7);
      c.fillStyle = g;
      c.fill();
    }
    c.beginPath();
    c.arc(x, y, R * 0.44, 0, 7);
    c.fillStyle = '#f6f2e8';
    c.fill();
    c.fillStyle = '#2a2a30';
    c.font = '900 ' + Math.round(R * 0.62) + 'px Segoe UI, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(b.num), x, y + 0.5);
    c.textBaseline = 'alphabetic';
  }
  const hl = c.createRadialGradient(x - R * 0.4, y - R * 0.45, 1, x - R * 0.4, y - R * 0.45, R * 0.7);
  hl.addColorStop(0, 'rgba(255,255,255,.75)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  c.beginPath();
  c.arc(x, y, R, 0, 7);
  c.fillStyle = hl;
  c.fill();
}

function lighten(hex, k) {
  return mix(hex, 255, k);
}

function darken(hex, k) {
  return mix(hex, 0, k);
}

function mix(hex, target, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const f = v => Math.round(v + (target - v) * k);
  return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
}

function draw(ts) {
  if (!tableBg) tableBg = buildTable();
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, LW, LH);
  ctx.drawImage(tableBg, 0, 0, LW, LH);

  for (const b of balls) {
    if (b.pot) {
      const t = Math.min(1, b.pot.t / 0.3);
      if (t < 1) {
        ctx.globalAlpha = 1 - t;
        const rr2 = R * (1 - t * 0.7);
        ctx.beginPath();
        ctx.arc(b.pot.x, b.pot.y, rr2, 0, 7);
        ctx.fillStyle = b.num === 0 ? '#f2efe6' : BALL_COLORS[((b.num - 1) % 8) + 1];
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  for (const b of balls) {
    if (b.active) drawBall(ctx, b);
  }

  const cue = cueBall();
  if (phase === 'play' && !moving && !aiming) {
    const pulse = 0.5 + 0.5 * Math.sin(ts / 400);
    ctx.beginPath();
    ctx.arc(cue.x, cue.y, R + 5 + pulse * 3, 0, 7);
    ctx.strokeStyle = 'rgba(255,215,106,' + (0.35 + pulse * 0.3) + ')';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  if (aiming && phase === 'play' && !moving) {
    const dx0 = cue.x - pointer.x;
    const dy0 = cue.y - pointer.y;
    const pull = Math.hypot(dx0, dy0);
    if (pull > 4) {
      const dxx = dx0 / pull;
      const dyy = dy0 / pull;
      const ray = castRay(cue.x, cue.y, dxx, dyy);
      const cx2 = cue.x + dxx * ray.t;
      const cy2 = cue.y + dyy * ray.t;

      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cue.x + dxx * R, cue.y + dyy * R);
      ctx.lineTo(cx2, cy2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(cx2, cy2, R, 0, 7);
      ctx.strokeStyle = 'rgba(255,255,255,.4)';
      ctx.stroke();

      if (ray.ball) {
        const gx = cx2 - ray.ball.x;
        const gy = cy2 - ray.ball.y;
        const gd = Math.hypot(gx, gy) || 1;
        const ox = gx / gd;
        const oy = gy / gd;
        ctx.strokeStyle = 'rgba(255,215,106,.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ray.ball.x, ray.ball.y);
        ctx.lineTo(ray.ball.x + ox * 80, ray.ball.y + oy * 80);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx2, cy2);
        const tx = dxx - (dxx * ox + dyy * oy) * ox;
        const ty = dyy - (dxx * ox + dyy * oy) * oy;
        const tl = Math.hypot(tx, ty) || 1;
        ctx.lineTo(cx2 + tx / tl * 48, cy2 + ty / tl * 48);
        ctx.stroke();
      }

      const pullC = Math.min(pull, MAX_PULL);
      const stickLen = 210;
      const sx = cue.x - dxx * (R + 6 + pullC * 0.55);
      const sy = cue.y - dyy * (R + 6 + pullC * 0.55);
      const bx = sx - dxx * stickLen;
      const by = sy - dyy * stickLen;
      const cg = ctx.createLinearGradient(sx, sy, bx, by);
      cg.addColorStop(0, '#e8d3ae');
      cg.addColorStop(0.08, '#f4ead6');
      cg.addColorStop(0.15, '#caa26a');
      cg.addColorStop(1, '#5d3a1a');
      ctx.strokeStyle = cg;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.lineCap = 'butt';

      ctx.strokeStyle = 'rgba(255,120,90,' + (0.25 + 0.55 * (pullC / MAX_PULL)) + ')';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(cue.x, cue.y);
      ctx.lineTo(pointer.x, pointer.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.033, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  const wasMoving = moving;
  if (phase === 'play') {
    moving = activeBalls().some(b => b.vx !== 0 || b.vy !== 0);
    if (moving) physics(dt);
  } else {
    moving = false;
  }
  for (const b of balls) {
    if (b.pot) b.pot.t += dt;
  }
  if (phase === 'play') {
    if (moving) setStatus('Шары катятся...');
    else if (!aiming) setStatus('Оттяните кий от белого шара и отпустите');
  }
  void wasMoving;
  draw(ts);
  requestAnimationFrame(frame);
}

function fire() {
  const cue = cueBall();
  const dx0 = cue.x - pointer.x;
  const dy0 = cue.y - pointer.y;
  const pull = Math.hypot(dx0, dy0);
  if (pull < 26) return;
  const power = Math.min(pull, MAX_PULL) * POWER_K;
  cue.vx = dx0 / pull * power;
  cue.vy = dy0 / pull * power;
  beginShot();
  sfx.strike();
}

canvas.addEventListener('pointerdown', e => {
  if (phase !== 'play' || moving || winPending || !cueBall().active) return;
  initAudio();
  aiming = true;
  pointer = toLogical(e);
  canvas.setPointerCapture(e.pointerId);
  e.preventDefault();
});

canvas.addEventListener('pointermove', e => {
  if (!aiming) return;
  pointer = toLogical(e);
  e.preventDefault();
});

canvas.addEventListener('pointerup', e => {
  if (!aiming) return;
  pointer = toLogical(e);
  aiming = false;
  fire();
  e.preventDefault();
});

canvas.addEventListener('pointercancel', () => {
  aiming = false;
});

function newGame() {
  score = 0;
  shots = 0;
  scratches = 0;
  comboIdx = 0;
  winPending = false;
  aiming = false;
  moving = false;
  startTime = Date.now();
  rackBalls();
  phase = 'play';
  updateHUD();
  hideOverlay();
  setStatus('Оттяните кий от белого шара и отпустите');
  sfx.strike();
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m + ':' + String(s).padStart(2, '0');
}

function showResult() {
  phase = 'over';
  moving = false;
  const time = Math.floor((Date.now() - startTime) / 1000);
  const speedBonus = Math.max(0, 300 - time * 2);
  const perfect = scratches === 0 ? 200 : 0;
  score += speedBonus + perfect;
  const isRecord = score > best;
  if (isRecord) {
    best = score;
    lsSet(KEY_BEST, String(best));
  }
  sfx.win();
  sparks(MIDX, MIDY, '#ffd76a', 16, true);
  showInfo(
    isRecord ? 'Новый рекорд!' : 'Все шары забиты!',
    'Счёт: <b>' + score + '</b>' + (isRecord ? ' — лучший результат!' : '<br>Рекорд: ' + best) +
    '<br><small>Ударов: ' + shots + ' · Время: ' + fmtTime(time) + ' · Кий в лузе: ' + scratches +
    ' · Бонус: +' + (speedBonus + perfect) + '</small>',
    [
      { text: 'Ещё раз', cls: 'primary', fn: newGame },
      { text: 'В меню', cls: '', fn: showMenu }
    ]
  );
}

function showMenu() {
  phase = 'menu';
  bestLine.textContent = best > 0 ? 'Ваш рекорд: ' + best + ' очков' : 'Сыграйте первую партию!';
  cardMenu.hidden = false;
  cardInfo.hidden = true;
  overlayEl.classList.add('show');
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
  'Оттяните кий от белого шара в любую сторону и отпустите — чем дальше оттяжка, тем сильнее удар.<br>' +
  'Прицел показывает линию удара, точку контакта, куда покатится прицельный шар и куда уйдёт кий.<br>' +
  'Забейте все 15 шаров в шесть луз. Несколько шаров одним ударом — комбо, каждый следующий шар дороже.<br>' +
  'Кий в лузе — штраф −50 очков, белый шар возвращается на стол.<br>' +
  'Финальный бонус: +300 за победу, +200, если кий ни разу не упал, и до +300 за скорость.';

playBtn.addEventListener('click', () => {
  initAudio();
  newGame();
});

menuBtn.innerHTML = ICON_MENU;
rulesBtn.innerHTML = ICON_HELP;

menuBtn.addEventListener('click', () => {
  initAudio();
  if (phase === 'play') {
    showInfo(
      'Начать заново?',
      'Текущая партия будет сброшена.',
      [
        { text: 'Продолжить', cls: 'primary', fn: hideOverlay },
        { text: 'Заново', cls: '', fn: newGame }
      ]
    );
  } else {
    newGame();
  }
});

rulesBtn.addEventListener('click', () => {
  initAudio();
  showInfo('Правила', RULES_HTML, [{ text: 'Понятно', cls: 'primary', fn: hideOverlay }]);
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

buildBubbles();
renderSoundIcon();
rackBalls();
updateHUD();
showMenu();
requestAnimationFrame(frame);

window.BL = {
  state: () => ({
    phase,
    moving,
    score,
    shots,
    scratches,
    active: activeBalls().length,
    cue: { x: Math.round(cueBall().x), y: Math.round(cueBall().y) },
    best
  }),
  shoot: (deg, power) => {
    if (phase !== 'play' || moving || !cueBall().active) return false;
    const a = deg * Math.PI / 180;
    const cue = cueBall();
    cue.vx = Math.cos(a) * power;
    cue.vy = Math.sin(a) * power;
    beginShot();
    return true;
  },
  pot: i => {
    const b = balls[i];
    if (!b || !b.active) return false;
    const p = POCKETS[0];
    const d = dist(b.x, b.y, p.x, p.y) || 1;
    b.x = p.x + (b.x - p.x) / d * (p.cap - 6);
    b.y = p.y + (b.y - p.y) / d * (p.cap - 6);
    const dd = dist(b.x, b.y, p.x, p.y) || 1;
    b.vx = (p.x - b.x) / dd * 420;
    b.vy = (p.y - b.y) / dd * 420;
    return true;
  },
  finish: () => {
    for (const b of balls) {
      if (b.active && b.num !== 0) {
        b.active = false;
        comboIdx++;
        score += 100 + (comboIdx - 1) * 50;
      }
    }
    updateHUD();
    if (!winPending) {
      winPending = true;
      const bonus = 300 + (scratches === 0 ? 200 : 0);
      score += bonus;
      setTimeout(showResult, 400);
    }
  },
  stopAll: () => {
    for (const b of balls) {
      b.vx = 0;
      b.vy = 0;
    }
  }
};