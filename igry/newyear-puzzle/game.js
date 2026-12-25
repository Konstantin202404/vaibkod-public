'use strict';

const SIZE = 8;
const KEY_BEST = 'nyblocks_best';
const KEY_SOUND = 'nyblocks_sound';

const COLORS = [
  { main: '#e8455a', dark: '#b52c44', icon: 'ball' },
  { main: '#3fae5c', dark: '#2b7f42', icon: 'tree' },
  { main: '#f7b32b', dark: '#c98a12', icon: 'star' },
  { main: '#5bd1f7', dark: '#2fa3c9', icon: 'flake' },
  { main: '#f18fb2', dark: '#c86a92', icon: 'candy' },
  { main: '#9b8cf5', dark: '#6f5fd0', icon: 'bell' }
];

const ICONS = {
  ball: '<svg viewBox="0 0 24 24"><circle cx="12" cy="14" r="7.2" fill="currentColor"/><rect x="10.4" y="3.4" width="3.2" height="4" rx="0.9" fill="currentColor"/><path d="M12 7.4v2.2" stroke="rgba(255,255,255,.55)" stroke-width="1.4" fill="none"/></svg>',
  tree: '<svg viewBox="0 0 24 24"><polygon points="12,2.5 17.6,10.4 6.4,10.4" fill="currentColor"/><polygon points="12,7.4 19.4,17 4.6,17" fill="currentColor"/><rect x="10.6" y="17" width="2.8" height="4.4" rx="0.7" fill="currentColor"/></svg>',
  star: '<svg viewBox="0 0 24 24"><polygon points="12,2.6 14.9,8.7 21.5,9.5 16.6,14.1 17.9,20.7 12,17.4 6.1,20.7 7.4,14.1 2.5,9.5 9.1,8.7" fill="currentColor"/></svg>',
  flake: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><line x1="12" y1="2.5" x2="12" y2="21.5"/><line x1="3.8" y1="7.2" x2="20.2" y2="16.8"/><line x1="20.2" y1="7.2" x2="3.8" y2="16.8"/><line x1="12" y1="2.5" x2="9.4" y2="5"/><line x1="12" y1="2.5" x2="14.6" y2="5"/><line x1="12" y1="21.5" x2="9.4" y2="19"/><line x1="12" y1="21.5" x2="14.6" y2="19"/></svg>',
  candy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M7 21.5V9.5a5 5 0 0 1 10 0v3.5"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M12 3a6.2 6.2 0 0 1 6.2 6.2v4.2l2.1 3.1H3.7l2.1-3.1V9.2A6.2 6.2 0 0 1 12 3Z" fill="currentColor"/><circle cx="12" cy="19.2" r="1.8" fill="currentColor"/></svg>'
};

const PIECES = [
  { m: [[1]], w: 6 },
  { m: [[1, 1]], w: 6 },
  { m: [[1], [1]], w: 6 },
  { m: [[1, 1, 1]], w: 5 },
  { m: [[1], [1], [1]], w: 5 },
  { m: [[1, 1], [1, 1]], w: 4 },
  { m: [[1, 1, 1, 1]], w: 3 },
  { m: [[1], [1], [1], [1]], w: 3 },
  { m: [[1, 0], [1, 1]], w: 4 },
  { m: [[1, 1], [1, 0]], w: 4 },
  { m: [[0, 1], [1, 1]], w: 4 },
  { m: [[1, 1], [0, 1]], w: 4 },
  { m: [[1, 1, 1], [0, 1, 0]], w: 3 },
  { m: [[0, 1, 0], [1, 1, 1]], w: 2 },
  { m: [[1, 0], [1, 1], [1, 0]], w: 2 },
  { m: [[0, 1], [1, 1], [0, 1]], w: 2 },
  { m: [[1, 1], [0, 1], [0, 1]], w: 2 },
  { m: [[1, 1], [1, 0], [1, 0]], w: 2 },
  { m: [[0, 1], [0, 1], [1, 1]], w: 2 },
  { m: [[1, 0], [1, 0], [1, 1]], w: 2 },
  { m: [[1, 1, 1], [1, 0, 0]], w: 2 },
  { m: [[1, 1, 1], [0, 0, 1]], w: 2 },
  { m: [[1, 0, 0], [1, 1, 1]], w: 2 },
  { m: [[0, 0, 1], [1, 1, 1]], w: 2 },
  { m: [[1, 1, 1, 1], [1, 0, 0, 0]], w: 1 },
  { m: [[1, 1, 1, 1], [0, 0, 0, 1]], w: 1 },
  { m: [[1, 0, 0], [1, 0, 0], [1, 1, 1]], w: 1 },
  { m: [[0, 0, 1], [0, 0, 1], [1, 1, 1]], w: 1 },
  { m: [[1, 1, 1], [1, 0, 0], [1, 0, 0]], w: 1 },
  { m: [[1, 1, 1], [0, 0, 1], [0, 0, 1]], w: 1 },
  { m: [[1, 1, 1, 1, 1]], w: 1 },
  { m: [[1], [1], [1], [1], [1]], w: 1 },
  { m: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], w: 1 }
];

const boardEl = document.getElementById('board');
const trayEl = document.getElementById('tray');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const overlayEl = document.getElementById('overlay');
const ovTitle = document.getElementById('ovTitle');
const ovSub = document.getElementById('ovSub');
const playBtn = document.getElementById('playBtn');
const soundBtn = document.getElementById('soundBtn');
const restartBtn = document.getElementById('restartBtn');
const rulesBtn = document.getElementById('rulesBtn');
const reviveBtn = document.getElementById('reviveBtn');

let grid = [];
let cellEls = [];
let tray = [];
let score = 0;
let best = parseInt(lsGet(KEY_BEST, '0'), 10) || 0;
let roundBest = 0;
let combo = 0;
let playing = false;
let soundOn = lsGet(KEY_SOUND, '1') === '1';
let drag = null;
let actx = null;
let ysdk = null;
let player = null;
let adActive = false;
let lastAdAt = 0;
let revivedThisGame = false;
let roundFinished = false;
let overlayMode = 'start';
const AD_COOLDOWN = 180000;
const RULES_HTML =
  'Перетаскивайте фигуры на поле 8×8 — их нельзя вращать.<br>' +
  'Полностью заполненный ряд или столбец сгорает в салюте и приносит очки.<br>' +
  'Сборки подряд дают комбо-множитель: чем он выше, тем больше очков.<br>' +
  'Игра заканчивается, когда ни одна из оставшихся фигур не помещается на поле.<br>' +
  'Если не повезло — «Продолжить за рекламу» очистит три самых заполненных ряда и даст второй шанс. Рекорд сохраняется автоматически.';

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

function pickWeighted() {
  const total = PIECES.reduce((s, p) => s + p.w, 0);
  let r = Math.random() * total;
  for (const p of PIECES) {
    r -= p.w;
    if (r <= 0) return p;
  }
  return PIECES[0];
}

function makePiece() {
  const def = pickWeighted();
  return { m: def.m.map(row => row.slice()), color: rand(COLORS.length) };
}

function initAudio() {
  if (!actx) {
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {}
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

function tone(freq, dur = 0.12, type = 'sine', vol = 0.2, delay = 0) {
  if (!soundOn || adActive || !actx) return;
  const t = actx.currentTime + delay;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(actx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const sfx = {
  place() {
    tone(300, 0.07, 'triangle', 0.25);
    tone(430, 0.06, 'triangle', 0.18, 0.04);
  },
  clear(mult) {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f * (1 + (mult - 1) * 0.06), 0.14, 'sine', 0.22, i * 0.06));
    if (mult > 1) tone(1318.5, 0.18, 'sine', 0.15, 0.26);
  },
  over() {
    [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, 0.22, 'triangle', 0.2, i * 0.14));
  },
  start() {
    [523.25, 783.99].forEach((f, i) => tone(f, 0.12, 'sine', 0.2, i * 0.08));
  }
};

const YA = {
  init() {
    return new Promise(resolve => {
      if (location.protocol === 'file:') return resolve(null);
      const s = document.createElement('script');
      s.src = './sdk.js';
      s.onload = () => {
        if (typeof YaGames === 'undefined') return resolve(null);
        YaGames.init().then(sdk => {
          ysdk = sdk;
          try {
            sdk.features.LoadingAPI.ready();
          } catch (e) {}
          sdk.getPlayer().then(p => {
            player = p;
            return p.getData(['best']);
          }).then(data => {
            if (data && data.best && data.best > best) {
              best = data.best;
              lsSet(KEY_BEST, String(best));
              updateHUD();
            }
            resolve(sdk);
          }).catch(() => resolve(sdk));
        }).catch(() => resolve(null));
      };
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
  },
  gameplayStart() {
    try {
      ysdk && ysdk.features.GameplayAPI.start();
    } catch (e) {}
  },
  gameplayStop() {
    try {
      ysdk && ysdk.features.GameplayAPI.stop();
    } catch (e) {}
  },
  saveBest(v) {
    try {
      player && player.setData({ best: v });
    } catch (e) {}
    try {
      if (ysdk) ysdk.getLeaderboards().then(lb => lb.setLeaderboardScore('best', v)).catch(() => {});
    } catch (e) {}
  },
  showInterstitial(done) {
    const now = Date.now();
    if (!ysdk || adActive || now - lastAdAt < AD_COOLDOWN) {
      done();
      return;
    }
    lastAdAt = now;
    adActive = true;
    YA.gameplayStop();
    try {
      ysdk.adv.showFullscreenAdv({
        callbacks: {
          onClose: () => { adActive = false; done(); },
          onError: () => { adActive = false; done(); }
        }
      });
    } catch (e) {
      adActive = false;
      done();
    }
  },
  showRewarded(onReward, done) {
    if (!ysdk || adActive) {
      done && done();
      return;
    }
    adActive = true;
    YA.gameplayStop();
    let rewarded = false;
    try {
      ysdk.adv.showRewardedVideo({
        callbacks: {
          onRewarded: () => { rewarded = true; },
          onClose: () => {
            adActive = false;
            if (rewarded) onReward();
            done && done();
          },
          onError: () => { adActive = false; done && done(); }
        }
      });
    } catch (e) {
      adActive = false;
      done && done();
    }
  },
  sticky() {
    try {
      if (!ysdk || !ysdk.adv || !ysdk.adv.showBannerAdv) return;
      const d = ysdk.deviceInfo;
      const desktop = d ? (typeof d.isDesktop === 'function' ? d.isDesktop() : false) : false;
      if (desktop) ysdk.adv.showBannerAdv().catch(() => {});
    } catch (e) {}
  }
};

function buildBoard() {
  boardEl.innerHTML = '';
  cellEls = [];
  for (let r = 0; r < SIZE; r++) {
    const row = [];
    for (let c = 0; c < SIZE; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.r = r;
      cell.dataset.c = c;
      boardEl.appendChild(cell);
      row.push(cell);
    }
    cellEls.push(row);
  }
}

function addTile(r, c, colorIdx, pop) {
  const cell = cellEls[r][c];
  while (cell.firstChild) cell.firstChild.remove();
  const tile = document.createElement('div');
  tile.className = 'tile' + (pop ? ' pop' : '');
  tile.style.background = 'linear-gradient(160deg, ' + COLORS[colorIdx].main + ', ' + COLORS[colorIdx].dark + ')';
  tile.innerHTML = ICONS[COLORS[colorIdx].icon];
  cell.appendChild(tile);
}

function fits(p, r0, c0) {
  for (let i = 0; i < p.m.length; i++) {
    for (let j = 0; j < p.m[i].length; j++) {
      if (!p.m[i][j]) continue;
      const r = r0 + i;
      const c = c0 + j;
      if (r < 0 || c < 0 || r >= SIZE || c >= SIZE || grid[r][c]) return false;
    }
  }
  return true;
}

function canPlaceAnywhere(p) {
  const h = p.m.length;
  const w = p.m[0].length;
  for (let r = 0; r <= SIZE - h; r++) {
    for (let c = 0; c <= SIZE - w; c++) {
      if (fits(p, r, c)) return true;
    }
  }
  return false;
}

function makePieceEl(p, small) {
  const el = document.createElement('div');
  el.className = 'piece' + (small ? ' small' : '');
  el.style.gridTemplateColumns = 'repeat(' + p.m[0].length + ', var(--pc))';
  for (let i = 0; i < p.m.length; i++) {
    for (let j = 0; j < p.m[i].length; j++) {
      const d = document.createElement('div');
      if (p.m[i][j]) {
        d.className = 'ptile';
        d.style.background = 'linear-gradient(160deg, ' + COLORS[p.color].main + ', ' + COLORS[p.color].dark + ')';
        d.innerHTML = ICONS[COLORS[p.color].icon];
      } else {
        d.className = 'phole';
      }
      el.appendChild(d);
    }
  }
  return el;
}

function renderTray() {
  trayEl.innerHTML = '';
  tray.forEach((p, i) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    if (p) {
      const el = makePieceEl(p, true);
      el.addEventListener('pointerdown', e => onPointerDown(e, i));
      slot.appendChild(el);
    }
    trayEl.appendChild(slot);
  });
}

function refill() {
  for (let t = 0; t < 12; t++) {
    const cand = [makePiece(), makePiece(), makePiece()];
    if (cand.some(canPlaceAnywhere)) {
      tray = cand;
      return;
    }
  }
  tray = [makePiece(), makePiece(), makePiece()];
}

function updateHUD() {
  scoreEl.textContent = score;
  bestEl.textContent = best;
}

function findLines() {
  const rows = [];
  const cols = [];
  for (let r = 0; r < SIZE; r++) {
    if (grid[r].every(v => v)) rows.push(r);
  }
  for (let c = 0; c < SIZE; c++) {
    let full = true;
    for (let r = 0; r < SIZE; r++) {
      if (!grid[r][c]) { full = false; break; }
    }
    if (full) cols.push(c);
  }
  return { rows, cols };
}

function clearLines(rows, cols) {
  const keys = new Set();
  rows.forEach(r => { for (let c = 0; c < SIZE; c++) keys.add(r + ',' + c); });
  cols.forEach(c => { for (let r = 0; r < SIZE; r++) keys.add(r + ',' + c); });
  keys.forEach(key => {
    const parts = key.split(',');
    const r = +parts[0];
    const c = +parts[1];
    const val = grid[r][c];
    grid[r][c] = null;
    const tile = cellEls[r][c].firstElementChild;
    if (tile) {
      tile.classList.add('clearing');
      const rect = tile.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const color = COLORS[val.color].main;
      setTimeout(() => sparks(x, y, color, 5), 60 + rand(90));
      setTimeout(() => { if (tile.parentNode === cellEls[r][c]) tile.remove(); }, 340);
    }
  });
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
    const d = 28 + Math.random() * 55;
    const dx = Math.cos(a) * d;
    const dy = Math.sin(a) * d;
    s.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.2)', opacity: 0 }
      ],
      { duration: 520 + rand(280), easing: 'cubic-bezier(.1,.7,.3,1)' }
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
    { duration: 1000 }
  ).onfinish = () => f.remove();
}

function boardCenter() {
  const r = boardEl.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function placePiece(p, r0, c0, idx) {
  const placed = [];
  p.m.forEach((row, i) => row.forEach((v, j) => {
    if (v) {
      grid[r0 + i][c0 + j] = { color: p.color };
      addTile(r0 + i, c0 + j, p.color, true);
      placed.push([r0 + i, c0 + j]);
    }
  }));
  sfx.place();
  tray[idx] = null;

  const { rows, cols } = findLines();
  const lineCount = rows.length + cols.length;
  let gain = placed.length;

  if (lineCount) {
    combo += 1;
    gain += lineCount * 10 * combo;
    clearLines(rows, cols);
    const mid = boardCenter();
    floatText('+' + gain, mid.x, mid.y - 20, 'big');
    if (combo > 1) floatText('Комбо ×' + combo, mid.x, mid.y - 66, 'combo');
    sfx.clear(combo);
  } else {
    combo = 0;
    const last = placed[placed.length - 1];
    const rect = cellEls[last[0]][last[1]].getBoundingClientRect();
    floatText('+' + gain, rect.left + rect.width / 2, rect.top);
  }

  score += gain;
  if (score > best) {
    best = score;
    lsSet(KEY_BEST, String(best));
  }
  updateHUD();

  if (tray.every(x => !x)) refill();
  renderTray();
  checkGameOver();
}

function checkGameOver() {
  const remaining = tray.filter(Boolean);
  if (remaining.length && !remaining.some(canPlaceAnywhere)) gameOver();
}

function countRow(r) {
  let n = 0;
  for (let c = 0; c < SIZE; c++) if (grid[r][c]) n++;
  return n;
}

function reviveClear() {
  const rows = Array.from({ length: SIZE }, (_, i) => i).sort((a, b) => countRow(b) - countRow(a)).slice(0, 3);
  clearLines(rows, []);
  combo = 0;
  if (!tray.filter(Boolean).some(canPlaceAnywhere)) refill();
  renderTray();
}

function gameOver() {
  playing = false;
  roundFinished = true;
  YA.gameplayStop();
  sfx.over();
  YA.saveBest(best);
  const canRevive = !revivedThisGame && !!ysdk;
  setTimeout(() => {
    showOverlay(
      'gameover',
      score > roundBest && score > 0 ? 'Новый рекорд!' : 'Игра окончена',
      'Вы набрали ' + score + ' очков.<br>Рекорд: ' + best + '.',
      'Играть ещё',
      canRevive
    );
  }, 650);
}

function showOverlay(mode, title, sub, btnText, revive) {
  overlayMode = mode;
  ovTitle.textContent = title;
  ovSub.innerHTML = sub;
  playBtn.textContent = btnText;
  reviveBtn.hidden = !revive;
  overlayEl.classList.add('show');
}

function hideOverlay() {
  overlayEl.classList.remove('show');
}

function reset() {
  grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  score = 0;
  combo = 0;
  roundBest = best;
  drag = null;
  revivedThisGame = false;
  roundFinished = false;
  refill();
  buildBoard();
  renderTray();
  updateHUD();
}

function startRound() {
  hideOverlay();
  reset();
  playing = true;
  YA.gameplayStart();
  sfx.start();
}

function onPointerDown(e, idx) {
  if (drag || !playing || !tray[idx]) return;
  e.preventDefault();
  initAudio();

  const pieceEl = e.currentTarget;
  const p = tray[idx];
  const ghost = makePieceEl(p, false);
  ghost.classList.add('ghost');
  document.body.appendChild(ghost);
  const gRect = ghost.getBoundingClientRect();
  const pRect = pieceEl.getBoundingClientRect();
  const cell0 = cellEls[0][0].getBoundingClientRect();
  const cell1 = cellEls[0][1].getBoundingClientRect();
  const cell01Y = cellEls[1][0].getBoundingClientRect();
  const ratio = cell0.width / Math.max(1, pRect.width / p.m[0].length);

  drag = {
    idx,
    p,
    ghost,
    pieceEl,
    ghostW: gRect.width,
    ghostH: gRect.height,
    ratio,
    grabX: (e.clientX - (pRect.left + pRect.width / 2)) * ratio,
    grabY: (e.clientY - (pRect.top + pRect.height / 2)) * ratio,
    touch: e.pointerType === 'touch',
    originX: cell0.left,
    originY: cell0.top,
    step: cell1.left - cell0.left,
    stepY: cell01Y.top - cell0.top,
    valid: false,
    r: 0,
    c: 0,
    hints: [],
    pointerId: e.pointerId
  };

  pieceEl.classList.add('lifted');
  moveGhost(e.clientX, e.clientY);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
}

function moveGhost(x, y) {
  const d = drag;
  if (!d) return;
  const lift = d.touch ? 40 : 0;
  d.ghost.style.left = (x - d.grabX - d.ghostW / 2) + 'px';
  d.ghost.style.top = (y - d.grabY - d.ghostH / 2 - lift) + 'px';
  updateHint();
}

function updateHint() {
  const d = drag;
  if (!d) return;
  const left = parseFloat(d.ghost.style.left);
  const top = parseFloat(d.ghost.style.top);
  const c = Math.round((left - d.originX) / d.step);
  const r = Math.round((top - d.originY) / d.stepY);
  clearHints();
  if (fits(d.p, r, c)) {
    d.valid = true;
    d.r = r;
    d.c = c;
    d.p.m.forEach((row, i) => row.forEach((v, j) => {
      if (v) {
        const cell = cellEls[r + i][c + j];
        cell.classList.add('hint');
        d.hints.push(cell);
      }
    }));
  } else {
    d.valid = false;
  }
}

function clearHints() {
  if (drag) {
    drag.hints.forEach(el => el.classList.remove('hint'));
    drag.hints = [];
  } else {
    document.querySelectorAll('.cell.hint').forEach(el => el.classList.remove('hint'));
  }
}

function onPointerMove(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  e.preventDefault();
  moveGhost(e.clientX, e.clientY);
}

function onPointerUp(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  e.preventDefault();
  updateHint();
  const d = drag;
  clearHints();
  removeDragListeners();
  if (d.valid) {
    d.ghost.remove();
    d.pieceEl.classList.remove('lifted');
    drag = null;
    placePiece(d.p, d.r, d.c, d.idx);
  } else {
    returnGhost(d);
    drag = null;
  }
}

function onPointerCancel() {
  if (!drag) return;
  const d = drag;
  clearHints();
  removeDragListeners();
  returnGhost(d);
  drag = null;
}

function removeDragListeners() {
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  window.removeEventListener('pointercancel', onPointerCancel);
}

function returnGhost(d) {
  const slotRect = d.pieceEl.getBoundingClientRect();
  const g = d.ghost;
  g.style.transition = 'left .18s ease, top .18s ease, transform .18s ease';
  g.style.left = slotRect.left + 'px';
  g.style.top = slotRect.top + 'px';
  g.style.transform = 'scale(' + (slotRect.width / d.ghostW) + ')';
  setTimeout(() => {
    g.remove();
    d.pieceEl.classList.remove('lifted');
  }, 190);
}

const ICON_RESTART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>';
const ICON_HELP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
const ICON_SOUND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const ICON_SOUND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

function renderSoundIcon() {
  soundBtn.innerHTML = soundOn ? ICON_SOUND_ON : ICON_SOUND_OFF;
}

restartBtn.innerHTML = ICON_RESTART;
rulesBtn.innerHTML = ICON_HELP;

soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  lsSet(KEY_SOUND, soundOn ? '1' : '0');
  renderSoundIcon();
  initAudio();
  if (soundOn) tone(660, 0.08, 'sine', 0.2);
});

restartBtn.addEventListener('click', () => {
  initAudio();
  startRound();
});

playBtn.addEventListener('click', () => {
  initAudio();
  if (overlayMode === 'rules') {
    hideOverlay();
    if (!playing) {
      showOverlay(
        'start',
        'Новогодние блоки',
        'Перетаскивайте фигуры на поле. Полностью заполненные ряды и столбцы сгорают в салюте и приносят очки. Собирайте подряд — включится комбо!',
        'Играть',
        false
      );
    }
    return;
  }
  if (roundFinished) {
    YA.showInterstitial(startRound);
  } else {
    startRound();
  }
});

reviveBtn.addEventListener('click', () => {
  if (!ysdk) return;
  initAudio();
  YA.showRewarded(() => {
    revivedThisGame = true;
    hideOverlay();
    reviveClear();
    playing = true;
    YA.gameplayStart();
    sfx.start();
  }, () => {});
});

rulesBtn.addEventListener('click', () => {
  showOverlay('rules', 'Как играть', RULES_HTML, playing ? 'Продолжить' : 'Понятно', false);
});

function buildSnow() {
  const snow = document.getElementById('snow');
  for (let i = 0; i < 42; i++) {
    const f = document.createElement('i');
    f.style.setProperty('--x', (Math.random() * 100) + 'vw');
    f.style.setProperty('--d', (7 + Math.random() * 8) + 's');
    f.style.setProperty('--delay', (-Math.random() * 14) + 's');
    f.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px');
    f.style.setProperty('--s', (3 + Math.random() * 5) + 'px');
    f.style.opacity = (0.35 + Math.random() * 0.5).toFixed(2);
    snow.appendChild(f);
  }
}

function buildGarland() {
  const garland = document.getElementById('garland');
  for (let i = 0; i < 26; i++) {
    const d = document.createElement('i');
    d.style.setProperty('--i', i);
    d.style.background = COLORS[i % COLORS.length].main;
    garland.appendChild(d);
  }
}

buildSnow();
buildGarland();
renderSoundIcon();
reset();
showOverlay(
  'start',
  'Новогодние блоки',
  'Перетаскивайте фигуры на поле. Полностью заполненные ряды и столбцы сгорают в салюте и приносят очки. Собирайте подряд — включится комбо!',
  'Играть',
  false
);

YA.init().then(() => YA.sticky());

window.NY = {
  grid: () => grid,
  tray: () => tray,
  score: () => score,
  fill(r, c) {
    if (grid[r][c]) return false;
    grid[r][c] = { color: rand(COLORS.length) };
    addTile(r, c, grid[r][c].color, false);
    return true;
  },
  placeBlock(r, c) {
    const idx = tray.findIndex(x => x);
    if (idx < 0 || !fits({ m: [[1]], color: 0 }, r, c)) return false;
    placePiece({ m: [[1]], color: rand(COLORS.length) }, r, c, idx);
    return true;
  },
  over: () => gameOver()
};
