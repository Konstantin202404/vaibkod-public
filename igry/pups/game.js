'use strict';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = n => Math.random() * n;

function lsGet(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

const KEY = 'pups_v1';
const K_SOUND = 'pups_sound';

const ITEMS = {
  film: [
    { id: 'film-classic', name: 'Классика', rare: false, col: '#cfe3ee', pop: 'sharp' },
    { id: 'film-mint', name: 'Мята', rare: false, col: '#bfe8d8', pop: 'soft' },
    { id: 'film-gold', name: 'Золото', rare: false, col: '#f0cf8a', pop: 'deep' },
    { id: 'film-ny', name: 'Новогодняя', rare: false, season: 'Зима', col: '#f2b8c6', pop: 'sharp' },
    { id: 'film-ocean', name: 'Океан', rare: false, col: '#7ab8d0', pop: 'glass' },
    { id: 'film-galaxy', name: 'Галактика', rare: true, col: '#8ea2e8', pop: 'glass' }
  ],
  slime: [
    { id: 'slime-mint', name: 'Мятный', rare: false, col: '#8fd8b8', tex: 'soft' },
    { id: 'slime-rose', name: 'Розовый', rare: false, col: '#f0a8c0', tex: 'soft' },
    { id: 'slime-lilac', name: 'Сиреневый', rare: false, col: '#c0a8e8', tex: 'glossy' },
    { id: 'slime-ice', name: 'Ледяной', rare: false, col: '#a8d8f0', tex: 'crisp' },
    { id: 'slime-gold', name: 'Золотой', rare: true, col: '#f0c878', tex: 'glossy' },
    { id: 'slime-night', name: 'Ночной', rare: true, col: '#5a6ac8', tex: 'crisp' }
  ]
};

let S = {
  v: 1, unlocked: [], scene: 'film', intro: false,
  sel: { film: 'film-classic', slime: 'slime-mint' }
};
try { const d = JSON.parse(lsGet(KEY, 'null')); if (d && d.v === 1) S = Object.assign(S, d); } catch (e) {}
Object.keys(ITEMS).forEach(k => ITEMS[k].forEach(i => { if (!S.unlocked.includes(i.id)) S.unlocked.push(i.id); }));
if (S.sel.paper) delete S.sel.paper;
delete S.lastDay;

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

function osc(type, freq, dur, vol, delay, slideTo, pan) {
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
    o.connect(g);
    let out = g;
    if (pan !== undefined && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = clamp(pan, -0.85, 0.85);
      g.connect(p); out = p;
    }
    out.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  } catch (e) {}
}

function noiseHit(dur, vol, freq, delay, pan, type) {
  if (!soundOn) return;
  try {
    const ac = audio();
    const t0 = ac.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = .8;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g);
    let out = g;
    if (pan !== undefined && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = clamp(pan, -0.85, 0.85);
      g.connect(p); out = p;
    }
    out.connect(master);
    src.start(t0);
  } catch (e) {}
}

const POP = {
  sharp(x) { const p = panOf(x); noiseHit(.055, .16, 2800 + rand(900), 0, p, 'highpass'); osc('square', 820 + rand(260), .07, .14, 0, 300, p); },
  soft(x) { const p = panOf(x); osc('sine', 270 + rand(60), .13, .2, 0, 170, p); noiseHit(.08, .07, 500, 0, p, 'lowpass'); },
  deep(x) { const p = panOf(x); osc('sine', 150 + rand(30), .18, .22, 0, 88, p); noiseHit(.1, .08, 380, 0, p, 'lowpass'); },
  glass(x) { const p = panOf(x); osc('sine', 1650 + rand(240), .05, .11, 0, 2400, p); noiseHit(.04, .09, 6000, 0, p, 'highpass'); }
};

function panOf(x) { return W ? (x / W) * 1.7 - 0.85 : 0; }

const SND = {
  squish(x, k) { const p = panOf(x); osc('sine', 210 + k * 90, .16, .17, 0, 120, p); noiseHit(.12, .1, 320 + k * 260, 0, p, 'lowpass'); },
  plop(x) { const p = panOf(x); osc('sine', 330, .09, .13, 0, 150, p); osc('sine', 260, .09, .1, .07, 130, p); },
  crackle(x, n, k) {
    const p = panOf(x);
    for (let i = 0; i < n; i++) noiseHit(.035 + rand(.03), .05 + .07 * k, 1800 + rand(2200), i * .045 + rand(.02), p + rand(.1) - .05, 'highpass');
  },
  rip(x, k) { const p = panOf(x); noiseHit(.16 + rand(.1), .1 + .06 * k, 1300 + rand(500), 0, p); noiseHit(.08, .06, 2600, .04, p, 'highpass'); },
  slide(x) { const p = panOf(x); noiseHit(.22, .07, 700, 0, p, 'lowpass'); osc('sine', 180, .18, .05, 0, 120, p); },
  chime() { [880, 1175, 1568].forEach((f, i) => osc('sine', f, .3, .1, i * .09)); },
  stretch() { noiseHit(.4, .06, 620, 0, 0, 'lowpass'); },
  smooth() { noiseHit(.3, .05, 900, 0, 0, 'lowpass'); osc('sine', 300, .2, .04, 0, 160); },
  tap() { osc('sine', 500, .05, .06, 0, 380); }
};

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
let W = 320, H = 240, dpr = 1;

let sceneName = S.scene;
let pointers = new Map();
let mascot = { blinkT: 0, blink: 0, squish: 0 };
let confetti = [];

function saveNow() { lsSet(KEY, JSON.stringify(S)); }

function mascotSquish() { mascot.squish = .2; }

function burstConfetti(x, y, n, cols) {
  for (let i = 0; i < n; i++) {
    confetti.push({ x, y, vx: rand(140) - 70, vy: -rand(140) - 40, rot: rand(6.28), vr: rand(10) - 5, col: cols[Math.floor(rand(cols.length))], life: 1.4 + rand(.6) });
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
function lighten(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + k, 0, 255), g = clamp(((n >> 8) & 255) + k, 0, 255), b = clamp((n & 255) + k, 0, 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function darken(hex, k) {
  return lighten(hex, -k);
}
function ease(k) { return k * (2 - k); }

function item(kind) {
  return ITEMS[kind].find(i => i.id === S.sel[kind]) || ITEMS[kind][0];
}

const film = {
  bubbles: [], cols: 0, cell: 0, rows: 0, popped: 0, total: 0, starDots: [],
  init() {
    const it = item('film');
    this.bubbles = [];
    const m = 16, top = 58;
    this.cols = Math.max(5, Math.floor((W - m * 2) / 34));
    this.cell = (W - m * 2) / this.cols;
    this.rows = Math.max(4, Math.floor((H - top - 16) / this.cell));
    const offX = (W - this.cols * this.cell) / 2;
    const offY = top + (H - top - 16 - this.rows * this.cell) / 2;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.bubbles.push({
          x: offX + c * this.cell + this.cell / 2 + (r % 2) * this.cell * .12,
          y: offY + r * this.cell + this.cell / 2,
          r: this.cell * .42, state: 0, t: 0
        });
      }
    }
    this.total = this.bubbles.length;
    this.popped = 0;
    this.starDots = [];
    if (it.id === 'film-galaxy') {
      for (let i = 0; i < 26; i++) this.starDots.push({ a: rand(6.28), d: rand(.8), s: rand(1.2) + .4 });
    }
  },
  popAt(x, y) {
    for (const b of this.bubbles) {
      if (b.state !== 0) continue;
      const dx = b.x - x, dy = b.y - y;
      if (dx * dx + dy * dy < (b.r + 5) * (b.r + 5)) {
        b.state = 1; b.t = 0;
        this.popped++;
        POP[item('film').pop](b.x);
        mascotSquish();
        if (item('film').id === 'film-ny' && this.popped % 12 === 0) burstConfetti(b.x, b.y, 10, ['#f2b8c6', '#f0cf8a', '#8fd8b8', '#f8f8ff']);
        return;
      }
    }
  },
  pdown(x, y) { this.popAt(x, y); },
  pmove(x, y) { this.popAt(x, y); },
  pup() {},
  update(dt) {
    for (const b of this.bubbles) {
      if (b.state === 1) { b.t += dt; if (b.t > .2) b.state = 2; }
      if (b.state === 3) { b.t += dt; if (b.t >= .35) b.state = 0; }
    }
    if (this.popped > this.total * .82) {
      this.stretch();
      let i = 0;
      for (const b of this.bubbles) { if (b.state === 2) { b.state = 3; b.t = -(i * .014); i++; } }
      this.popped = 0;
    }
  },
  stretch() { SND.stretch(); },
  draw(t) {
    const it = item('film');
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#242b3a');
    g.addColorStop(1, '#171c28');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const sheet = this.bubbles.length ? {
      x: this.bubbles[0].x - this.cell, y: this.bubbles[0].y - this.cell,
      w: this.cols * this.cell + this.cell, h: this.rows * this.cell + this.cell
    } : null;
    if (sheet) {
      ctx.fillStyle = 'rgba(255,255,255,.045)';
      roundRect(sheet.x, sheet.y, sheet.w, sheet.h, 14);
      ctx.fill();
    }
    for (const b of this.bubbles) {
      if (b.state === 0 || b.state === 3) {
        const grow = b.state === 3 ? (b.t < 0 ? 0 : clamp(1 - b.t / .35, 0, 1)) : 1;
        const r = b.r * (.6 + .4 * ease(grow));
        const gr = ctx.createRadialGradient(b.x - r * .35, b.y - r * .35, r * .12, b.x, b.y, r);
        gr.addColorStop(0, hexA(it.col, .95));
        gr.addColorStop(.55, hexA(it.col, .55));
        gr.addColorStop(1, hexA(it.col, .28));
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.35)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.beginPath(); ctx.arc(b.x - r * .34, b.y - r * .36, r * .16, 0, 7); ctx.fill();
        if (it.id === 'film-galaxy') {
          ctx.fillStyle = 'rgba(255,255,255,.8)';
          this.starDots.forEach(s => {
            ctx.fillRect(b.x + Math.cos(s.a) * s.d * r - s.s / 2, b.y + Math.sin(s.a) * s.d * r - s.s / 2, s.s, s.s);
          });
        }
      } else if (b.state === 1) {
        const k = b.t / .2;
        ctx.strokeStyle = 'rgba(255,255,255,' + (.7 * (1 - k)).toFixed(2) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (1 + k * .8), 0, 7); ctx.stroke();
        ctx.fillStyle = hexA(it.col, .5 * (1 - k));
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (1 - k * .5), 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = hexA(it.col, .16);
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * .8, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(b.x - b.r * .5, b.y); ctx.lineTo(b.x + b.r * .5, b.y);
        ctx.moveTo(b.x, b.y - b.r * .45); ctx.lineTo(b.x, b.y + b.r * .45);
        ctx.stroke();
      }
    }
  }
};

const slime = {
  pts: [], cx: 0, cy: 0, R: 60, grabbed: false, grabP: null, lastMove: null, sndT: 0, deform: 0, speckles: [], flash: 0,
  look: { x: 0, y: 0 }, lookTarget: { x: 0, y: 0 }, wanderT: 1.5, blinkT: 2.2, blink: 0, pointerP: null,
  init() {
    this.cx = W / 2; this.cy = H * .6;
    this.R = Math.min(W * .42, H * .4, 142);
    this.pts = [];
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      this.pts.push({ a, x: this.cx + Math.cos(a) * this.R, y: this.cy + Math.sin(a) * this.R, vx: 0, vy: 0 });
    }
    this.grabbed = false; this.grabP = null; this.lastMove = null;
    this.speckles = [];
    for (let i = 0; i < 42; i++) this.speckles.push({ i: Math.floor(rand(26)), d: .25 + rand(.6), s: 1 + rand(1.6), tw: rand(6.28) });
  },
  pdown(x, y) {
    this.pointerP = { x, y };
    const dx = x - this.cx, dy = y - this.cy;
    const d = Math.hypot(dx, dy);
    if (d < this.R * .8) {
      this.grabbed = true;
      this.grabP = { x, y };
    } else if (d < this.R * 1.5) {
      let best = 0, bd = 1e9;
      this.pts.forEach((p, i) => {
        const dd = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (dd < bd) { bd = dd; best = i; }
      });
      const p = this.pts[best];
      const push = clamp(this.R * .34, 12, 40);
      p.vx += (this.cx - p.x) / (Math.hypot(p.x - this.cx, p.y - this.cy) || 1) * push * 6;
      p.vy += (this.cy - p.y) / (Math.hypot(p.x - this.cx, p.y - this.cy) || 1) * push * 6;
      this.flash = 1;
      SND.squish(x, clamp(d / this.R - .5, 0, 1));
      mascotSquish();
    }
  },
  pmove(x, y) {
    this.pointerP = { x, y };
    if (this.grabbed) { this.grabP = { x, y }; return; }
    if (this.lastMove) {
      const d = Math.hypot(x - this.lastMove.x, y - this.lastMove.y);
      if (d > 2) {
        this.sndT -= d;
        if (this.sndT <= 0) {
          this.sndT = 34;
          const tex = item('slime').tex;
          if (tex === 'crisp') SND.crackle(x, 2, .8);
          else if (tex === 'glossy') SND.plop(x);
          else SND.squish(x, .3);
        }
        this.pts.forEach(p => {
          const pd = Math.hypot(p.x - x, p.y - y);
          if (pd < this.R * .7) {
            p.vx += (p.x - x) / (pd || 1) * d * 9;
            p.vy += (p.y - y) / (pd || 1) * d * 9;
          }
        });
        mascotSquish();
      }
    }
    this.lastMove = { x, y };
  },
  pup() {
    if (this.grabbed) { SND.squish(this.grabP.x, .5); this.grabbed = false; this.grabP = null; this.flash = Math.max(this.flash, .5); }
    this.lastMove = null;
    this.pointerP = null;
  },
  path() {
    ctx.beginPath();
    const p0 = this.pts[0];
    ctx.moveTo((p0.x + this.pts[25].x) / 2, (p0.y + this.pts[25].y) / 2);
    for (let i = 0; i < 26; i++) {
      const p = this.pts[i], n = this.pts[(i + 1) % 26];
      ctx.quadraticCurveTo(p.x, p.y, (p.x + n.x) / 2, (p.y + n.y) / 2);
    }
    ctx.closePath();
  },
  update(dt) {
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.1);
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = .13; this.blinkT = 2.6 + rand(3); }
    if (this.blink > 0) this.blink -= dt;
    this.wanderT -= dt;
    if (this.wanderT <= 0) { this.lookTarget = { x: rand(.9) - .45, y: rand(.7) - .35 }; this.wanderT = 1.8 + rand(2.6); }
    if (this.pointerP) {
      const dx = this.pointerP.x - this.cx, dy = this.pointerP.y - this.cy;
      const d = Math.hypot(dx, dy) || 1;
      this.lookTarget = { x: clamp(dx / d, -1, 1) * Math.min(1, d / (this.R * 1.4)), y: clamp(dy / d, -1, 1) * Math.min(1, d / (this.R * 1.4)) };
    }
    const lk = Math.min(1, dt * 7);
    this.look.x += (this.lookTarget.x - this.look.x) * lk;
    this.look.y += (this.lookTarget.y - this.look.y) * lk;
    const k = clamp(dt * 60, 0, 2);
    for (let i = 0; i < 26; i++) {
      const p = this.pts[i];
      const rx = this.cx + Math.cos(p.a) * this.R;
      const ry = this.cy + Math.sin(p.a) * this.R * .92;
      p.vx += (rx - p.x) * 18 * k;
      p.vy += (ry - p.y) * 18 * k;
      const n = this.pts[(i + 1) % 26], pr = this.pts[(i + 25) % 26];
      p.vx += ((n.x + pr.x) / 2 - p.x) * 9 * k;
      p.vy += ((n.y + pr.y) / 2 - p.y) * 9 * k;
      p.vx *= Math.pow(.8, k);
      p.vy *= Math.pow(.8, k);
      p.vx = clamp(p.vx, -500, 500);
      p.vy = clamp(p.vy, -500, 500);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    if (this.grabbed && this.grabP) {
      this.pts.forEach(p => {
        const d = Math.hypot(p.x - this.grabP.x, p.y - this.grabP.y);
        if (d < this.R) {
          const f = (1 - d / this.R) * .28 * k;
          p.x += (this.grabP.x - p.x) * f;
          p.y += (this.grabP.y - p.y) * f;
        }
      });
    }
    let sum = 0;
    this.pts.forEach(p => { sum += Math.hypot(p.x - this.cx, p.y - this.cy); });
    this.deform = sum / 26 / this.R;
  },
  draw(t) {
    const it = item('slime');
    const col = lighten(it.col, Math.round(this.flash * 90));
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2a2436');
    g.addColorStop(1, '#1a1622');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.ellipse(this.cx, this.cy + this.R * 1.06, this.R * 1.05, this.R * .22, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.08)';
    ctx.lineWidth = 2;
    roundRect(this.cx - this.R * 1.35, this.cy + this.R * .88, this.R * 2.7, this.R * .5, 16);
    ctx.stroke();
    this.path();
    const gr = ctx.createRadialGradient(this.cx - this.R * .3, this.cy - this.R * .4, this.R * .1, this.cx, this.cy, this.R * 1.3);
    gr.addColorStop(0, hexA(lighten(col, 34), .96));
    gr.addColorStop(.6, hexA(col, .94));
    gr.addColorStop(1, hexA(darken(col, 26), .96));
    ctx.fillStyle = gr;
    ctx.fill();
    if (it.tex === 'glossy') {
      ctx.strokeStyle = 'rgba(255,255,255,.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    this.speckles.forEach(s => {
      const p = this.pts[s.i % 26];
      const x = this.cx + (p.x - this.cx) * s.d;
      const y = this.cy + (p.y - this.cy) * s.d;
      ctx.fillStyle = it.tex === 'crisp' ? 'rgba(255,255,255,' + (.35 + .3 * Math.sin(t * .004 + s.tw)).toFixed(2) + ')' : 'rgba(255,255,255,.3)';
      ctx.beginPath(); ctx.arc(x, y, s.s, 0, 7); ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,255,255,.3)';
    ctx.beginPath();
    ctx.ellipse(this.cx - this.R * .34, this.cy - this.R * .46, this.R * .3, this.R * .16, -.5, 0, 7);
    ctx.fill();
    if (this.flash > .02) {
      ctx.save();
      this.path();
      ctx.clip();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = clamp(this.flash, 0, 1) * .6;
      const hue0 = t * .14;
      const lg = ctx.createLinearGradient(this.cx - this.R, this.cy - this.R, this.cx + this.R, this.cy + this.R);
      for (let i = 0; i <= 6; i++) lg.addColorStop(i / 6, 'hsl(' + Math.round((hue0 + i * 60) % 360) + ',85%,62%)');
      ctx.fillStyle = lg;
      ctx.fillRect(this.cx - this.R * 1.5, this.cy - this.R * 1.5, this.R * 3, this.R * 3);
      ctx.restore();
    }
    const squint = this.grabbed || this.deform > 1.12;
    const ey = this.cy - this.R * .12;
    const exL = this.cx - this.R * .24, exR = this.cx + this.R * .24;
    const ox = this.look.x * this.R * .05, oy = this.look.y * this.R * .04;
    if (squint) {
      ctx.strokeStyle = '#2a2438';
      ctx.lineWidth = this.R * .055;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(exL + ox, ey + oy, this.R * .08, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.beginPath(); ctx.arc(exR + ox, ey + oy, this.R * .08, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(this.cx, this.cy + this.R * .1, this.R * .07, this.R * .09, 0, 0, 7);
      ctx.fillStyle = '#2a2438';
      ctx.fill();
    } else if (this.blink > 0) {
      ctx.strokeStyle = '#2a2438';
      ctx.lineWidth = this.R * .04;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(exL - this.R * .06, ey); ctx.lineTo(exL + this.R * .06, ey); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(exR - this.R * .06, ey); ctx.lineTo(exR + this.R * .06, ey); ctx.stroke();
      ctx.strokeStyle = '#2a2438';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.cx, this.cy + this.R * .06, this.R * .16, .25, Math.PI - .25);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#2a2438';
      ctx.beginPath(); ctx.arc(exL + ox, ey + oy, this.R * .058, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(exR + ox, ey + oy, this.R * .058, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.arc(exL + ox - this.R * .018, ey + oy - this.R * .02, this.R * .02, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(exR + ox - this.R * .018, ey + oy - this.R * .02, this.R * .02, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2a2438';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.cx, this.cy + this.R * .06, this.R * .16, .25, Math.PI - .25);
      ctx.stroke();
    }
  }
};

const scenes = { film, slime };

function rebuildChips() {
  const box = document.getElementById('chips');
  box.innerHTML = '';
  ITEMS[sceneName].forEach(it => {
    const b = document.createElement('button');
    b.className = 'chip' + (S.sel[sceneName] === it.id ? ' sel' : '');
    b.innerHTML = '<span class="sw" style="background:' + it.col + '"></span>' + it.name;
    b.onclick = () => {
      S.sel[sceneName] = it.id;
      saveNow();
      rebuildChips();
      scenes[sceneName].init();
      SND.tap();
    };
    box.appendChild(b);
  });
}

function setScene(name) {
  sceneName = name;
  S.scene = name;
  saveNow();
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.scene === name));
  scenes[name].init();
  rebuildChips();
}

function resize() {
  const wrap = document.getElementById('sceneWrap');
  const r = wrap.getBoundingClientRect();
  W = Math.max(280, Math.round(r.width));
  H = Math.max(260, Math.round(r.height));
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scenes[sceneName].init();
}

function showCard(title, subHtml, actions, gridHtml) {
  document.getElementById('cmTitle').textContent = title;
  document.getElementById('cmSub').innerHTML = subHtml;
  document.getElementById('cmGrid').innerHTML = gridHtml || '';
  document.getElementById('cmGrid').style.display = gridHtml ? 'grid' : 'none';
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
function hideCard() { document.getElementById('overlay').classList.remove('show'); }

const ICON_SND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const ICON_SND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

function initUI() {
  document.getElementById('soundBtn').innerHTML = soundOn ? ICON_SND_ON : ICON_SND_OFF;
  document.getElementById('soundBtn').onclick = () => {
    soundOn = !soundOn;
    lsSet(K_SOUND, soundOn ? '1' : '0');
    document.getElementById('soundBtn').innerHTML = soundOn ? ICON_SND_ON : ICON_SND_OFF;
    if (soundOn) { audio(); SND.tap(); }
  };
  document.querySelectorAll('.tab').forEach(b => {
    b.onclick = () => { audio(); setScene(b.dataset.scene); SND.tap(); };
  });
}

cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  audio();
  const r = cv.getBoundingClientRect();
  const p = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  pointers.set(e.pointerId, p);
  mascotSquish();
  if (sceneName === 'film' || sceneName === 'box') scenes[sceneName].pdown(p.x, p.y);
  else if (sceneName === 'slime' && pointers.size === 1) scenes.slime.pdown(p.x, p.y);
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
});
cv.addEventListener('pointermove', e => {
  const rPre = cv.getBoundingClientRect();
  const pPre = { x: (e.clientX - rPre.left) / rPre.width * W, y: (e.clientY - rPre.top) / rPre.height * H };
  if (sceneName === 'slime') slime.pointerP = pPre;
  if (!pointers.has(e.pointerId)) return;
  const r = cv.getBoundingClientRect();
  const p = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  pointers.set(e.pointerId, p);
  if (sceneName === 'film') scenes.film.pmove(p.x, p.y);
  else if (sceneName === 'slime') scenes.slime.pmove(p.x, p.y);
  else if (sceneName === 'box') scenes.box.pmove(p.x, p.y);
});
function pup(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  scenes[sceneName].pup();
}
cv.addEventListener('pointerup', pup);
cv.addEventListener('pointercancel', pup);
cv.addEventListener('pointerleave', e => { if (sceneName === 'slime' && e.pointerType !== 'touch') slime.pointerP = null; });

let lastFrame = 0;
function frame(ts) {
  const dt = Math.min(.05, (ts - lastFrame) / 1000 || .016);
  lastFrame = ts;
  scenes[sceneName].update(dt);
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 240 * dt; c.rot += c.vr * dt;
    c.life -= dt;
    if (c.life <= 0 || c.y > H + 12) confetti.splice(i, 1);
  }
  if (mascot.squish > 0) mascot.squish -= dt;
  mascot.blinkT -= dt;
  if (mascot.blinkT <= 0) { mascot.blink = .13; mascot.blinkT = 2.6 + rand(2.6); }
  if (mascot.blink > 0) mascot.blink -= dt;
  render(ts);
  requestAnimationFrame(frame);
}

function render(t) {
  scenes[sceneName].draw(t);
  confetti.forEach(c => {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.col;
    ctx.globalAlpha = clamp(c.life, 0, 1);
    ctx.fillRect(-3, -1.6, 6, 3.2);
    ctx.restore();
    ctx.globalAlpha = 1;
  });
  drawMascot(t);
}

function drawMascot(t) {
  const x = W - 40, y = 52;
  const sq = mascot.squish > 0 ? 1 - mascot.squish * 1.1 : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + (1 - sq) * .5, sq);
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.beginPath(); ctx.ellipse(0, 17, 14, 4, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(-5, -6, 3, 0, 0, 18);
  g.addColorStop(0, '#f6ead4');
  g.addColorStop(1, '#dcc4a4');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 12, 10, 7, 0, 0, 7);
  ctx.fill();
  const bl = mascot.blink > 0 ? .15 : 1;
  ctx.fillStyle = '#3a3230';
  ctx.save();
  ctx.scale(1, bl);
  ctx.beginPath(); ctx.arc(-5, -2, 1.7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(5, -2, 1.7, 0, 7); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#3a3230';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 3, 3.6, .3, Math.PI - .3); ctx.stroke();
  ctx.fillStyle = 'rgba(232,140,140,.5)';
  ctx.beginPath(); ctx.arc(-8.5, 2, 2.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(8.5, 2, 2.4, 0, 7); ctx.fill();
  ctx.restore();
}

window.PU = {
  get S() { return S; },
  scene: () => sceneName,
  stats: () => ({
    popped: film.popped,
    total: film.total,
    deform: +slime.deform.toFixed(3),
    slimeR: Math.round(slime.R),
    slimeFlash: +slime.flash.toFixed(2),
    slimeColor: item('slime').col,
    slimeMax: (() => { let m = 0, mv = 0; slime.pts.forEach(p => { const d = Math.hypot(p.x - slime.cx, p.y - slime.cy); if (d > m) m = d; m = Math.max(m, Math.hypot(p.vx, p.vy) > 500 ? d : 0); }); return Math.round(m); })(),
    slimeVelMax: (() => { let m = 0; slime.pts.forEach(p => { m = Math.max(m, Math.hypot(p.vx, p.vy)); }); return Math.round(m); })(),
    slimeLook: { x: +slime.look.x.toFixed(2), y: +slime.look.y.toFixed(2) },
  }),
  pop: (x, y) => scenes[sceneName].pdown(x, y),
  setScene,
  save: saveNow
};

function init() {
  initUI();
  if (!scenes[S.scene]) S.scene = 'film';
  sceneName = S.scene;
  resize();
  if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(document.getElementById('sceneWrap'));
  window.addEventListener('resize', resize);
  setScene(scenes[S.scene] ? S.scene : 'film');
  if (!S.intro) {
    showCard('Пупс-антистресс',
      'Место без целей и очков: лопайте пузырьки и тяните слайм.<br><br>Просто нажмите — и слушайте. Ничего не нужно успевать.<br><br>Все текстуры открыты — переключайте их полосками сверху.',
      [{ text: 'Потрогать', cls: 'primary', fn: () => { hideCard(); S.intro = true; saveNow(); audio(); } }]);
    S.intro = true;
    saveNow();
  }
  requestAnimationFrame(frame);
}

init();
