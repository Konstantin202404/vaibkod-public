'use strict';

window.__VER = 'pw2';

const KEY_SOUND = 'sb_sound';

const PHRASES = [
  'НОВЫЙ ГОД', 'ДЕД МОРОЗ', 'СНЕГУРОЧКА', 'ЗИМНЯЯ СКАЗКА', 'ПОДАРКИ ПОД ЕЛКОЙ',
  'МАНДАРИНЫ', 'БЕЛЫЕ СНЕЖИНКИ', 'ЛЕДЯНОЙ ДВОРЕЦ', 'САНИ С ОЛЕНЯМИ', 'НОВОГОДНИЙ БАЛ',
  'ЗИМНИЙ ЛЕС', 'СНЕЖНАЯ БАБА', 'ЕЛОЧНЫЕ ИГРУШКИ', 'ХОЛОД И СНЕГ', 'ПРАЗДНИК БЛИЗКО',
  'КОНФЕТТИ И СЕРПАНТИН', 'ЗВЕЗДОПАД', 'ЧУДО ПОД ЕЛКОЙ', 'УТРЕННИЙ МОРОЗ', 'ВЬЮГА ЗА ОКНОМ',
  'СИНЯЯ ПТИЦА', 'ЗОЛОТАЯ ШИШКА', 'СНЕЖНЫЙ КОРОЛЬ', 'ТЕПЛЫЙ ШАРФ', 'ГИРЛЯНДА НА ЕЛКЕ',
  'ЧАСЫ БЬЮТ ПОЛНОЧЬ', 'ПЕРВЫЙ СНЕГ', 'САНТА КЛАУС', 'ЗИМНЯЯ РЫБАЛКА'
];

const SECTORS = [
  { label: '100', type: 'points', value: 100, color: '#4d9aad' },
  { label: '300', type: 'points', value: 300, color: '#2e9e8e' },
  { label: '500', type: 'points', value: 500, color: '#2e9e57' },
  { label: 'БАНКРОТ', type: 'bank', value: 0, color: '#8a2b2b' },
  { label: '750', type: 'points', value: 750, color: '#5b4fd3' },
  { label: '200', type: 'points', value: 200, color: '#3b6fd4' },
  { label: '1000', type: 'points', value: 1000, color: '#e8b13a' },
  { label: 'ПРИЗ', type: 'prize', value: 1000, color: '#b44fd3' },
  { label: '1500', type: 'points', value: 1500, color: '#c92b6e' },
  { label: '×2', type: 'x2', value: 0, color: '#e07b39' },
  { label: '2000', type: 'points', value: 2000, color: '#d84a3b' },
  { label: '500', type: 'points', value: 500, color: '#3fae5c' }
];

const KEY_ROWS = ['ЙЦУКЕНГШЩЗХЪ', 'ФЫВАПРОЛДЖЭ', 'ЯЧСМИТЬБЮ'];
const BOT_NAMES = ['Стёпа', 'Метель'];
const TOTAL_ROUNDS = 3;

const boardEl = document.getElementById('wordBoard');
const kbdEl = document.getElementById('kbd');
const scoreboardEl = document.getElementById('scoreboard');
const turnEl = document.getElementById('turnIndicator');
const wheelCanvas = document.getElementById('wheelCanvas');
const spinBtn = document.getElementById('spinBtn');
const nameBtn = document.getElementById('nameBtn');
const owlBubble = document.getElementById('owlBubble');
const owlWrap = document.getElementById('owlWrap');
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
const pRound = document.getElementById('pRound');
const pWins = document.getElementById('pWins');
const pGames = document.getElementById('pGames');
const toastEl = document.getElementById('toast');

const ctx = wheelCanvas.getContext('2d');
const STEP = Math.PI * 2 / SECTORS.length;

let S = null;
let phrase = '';
let revealed = [];
let used = new Set();
let cur = 0;
let phase = 'menu';
let curSector = null;
let seq = 0;
let wheelAngle = 0;
let spinning = false;
let forcedNext = null;
let soundOn = lsGet(KEY_SOUND, '1') === '1';
let actx = null;
let stats = loadStats();
let phrasePool = [];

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

function lsGetJSON(k, d) {
  try {
    return JSON.parse(lsGet(k, 'null')) || d;
  } catch (e) {
    return d;
  }
}

function rand(n) {
  return Math.floor(Math.random() * n);
}

function norm(w) {
  return w.toUpperCase().replace(/Ё/g, 'Е');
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
  if (!soundOn || !actx) return;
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

function noise(dur, freq, vol, delay = 0, type = 'lowpass') {
  if (!soundOn || !actx) return;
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

let noiseBuf = null;

function ensureNoise() {
  if (!noiseBuf && actx) {
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
}

const sfx = {
  tick() {
    tone(900 + rand(200), 0.03, 'square', 0.07);
  },
  key() {
    tone(520, 0.05, 'triangle', 0.12);
  },
  hit(n) {
    [523, 659, 784, 988].slice(0, Math.min(n, 4)).forEach((f, i) => tone(f, 0.1, 'sine', 0.18, i * 0.08));
  },
  miss() {
    tone(300, 0.16, 'sine', 0.16, 0, 200);
  },
  bank() {
    tone(220, 0.3, 'sawtooth', 0.2, 0, 80);
    noise(0.4, 400, 0.3, 0.05);
  },
  prize() {
    tone(659, 0.1, 'sine', 0.2);
    tone(880, 0.12, 'sine', 0.2, 0.1);
    tone(1174, 0.16, 'sine', 0.2, 0.2);
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.16, 'sine', 0.2, i * 0.1));
  },
  lose() {
    [330, 262, 196].forEach((f, i) => tone(f, 0.22, 'sine', 0.18, i * 0.16));
  }
};

const ICON_MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>';
const ICON_HELP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
const ICON_SOUND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const ICON_SOUND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

function loadStats() {
  const d = lsGetJSON('pole_stats', { games: 0, wins: 0, rounds: 0 });
  return { games: d.games || 0, wins: d.wins || 0, rounds: d.rounds || 0 };
}

function saveStats() {
  lsSet('pole_stats', JSON.stringify(stats));
}

function updateHUD() {
  if (!S) {
    pRound.textContent = '—';
    pWins.textContent = stats.wins;
    pGames.textContent = stats.games;
    return;
  }
  pRound.textContent = Math.min(S.round, TOTAL_ROUNDS) + '/' + TOTAL_ROUNDS;
  pWins.textContent = stats.wins;
  pGames.textContent = stats.games;
}

function owlSay(text, mood) {
  owlBubble.textContent = text;
  owlBubble.hidden = false;
  clearTimeout(owlSay.t);
  owlSay.t = setTimeout(() => {
    owlBubble.hidden = true;
  }, 3600);
  owlWrap.classList.remove('happy', 'sad');
  if (mood) {
    void owlWrap.offsetWidth;
    owlWrap.classList.add(mood);
    setTimeout(() => owlWrap.classList.remove(mood), 2400);
  }
}

function drawWheel() {
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 280, 280);
  ctx.save();
  ctx.translate(140, 140);
  ctx.rotate(wheelAngle);
  const R = 132;
  SECTORS.forEach((s, i) => {
    const a0 = i * STEP;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, R, a0, a0 + STEP);
    ctx.closePath();
    ctx.fillStyle = s.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,20,40,.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.rotate(a0 + STEP / 2);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.font = (s.label.length > 4 ? 'bold 15px' : 'bold 24px') + ' Segoe UI, sans-serif';
    ctx.fillText(s.label, R - 12, 0);
    ctx.restore();
  });
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd76a';
  ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

let spinAnim = null;
let lastTickAt = 0;

function spinWheel(cb) {
  if (spinning) return;
  spinning = true;
  ensureNoise();
  const k = forcedNext !== null ? forcedNext : rand(SECTORS.length);
  forcedNext = null;
  const targetLocal = (k + 0.5) * STEP;
  const finalMod = ((3 * Math.PI / 2 - targetLocal) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const curMod = ((wheelAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  let delta = ((finalMod - curMod) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  delta += Math.PI * 2 * (4 + rand(3));
  const start = wheelAngle;
  const dur = 2900;
  const t0 = performance.now();
  let lastIdx = -1;
  let finished = false;
  console.log('[wheel] start k=' + k + ' delta=' + delta.toFixed(2));
  const done = () => {
    if (finished) return;
    finished = true;
    console.log('[wheel] done k=' + k);
    wheelAngle = start + delta;
    drawWheel();
    spinning = false;
    cb(k);
  };
  const stepFn = ts => {
    if (finished) return;
    const t = clamp((ts - t0) / dur, 0, 1);
    const e = 1 - Math.pow(1 - t, 3);
    wheelAngle = start + delta * e;
    const local = ((3 * Math.PI / 2 - wheelAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const idx = Math.floor(local / STEP);
    if (idx !== lastIdx) {
      lastIdx = idx;
      const now = performance.now();
      if (now - lastTickAt > 60) {
        lastTickAt = now;
        sfx.tick();
      }
    }
    drawWheel();
    if (t < 1) {
      requestAnimationFrame(stepFn);
    } else {
      done();
    }
  };
  requestAnimationFrame(stepFn);
  setTimeout(done, dur + 150);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function buildBoard() {
  boardEl.innerHTML = '';
  for (const ch of phrase) {
    const d = document.createElement('div');
    if (ch === ' ') {
      d.className = 'wtile empty';
    } else {
      d.className = 'wtile';
      d.textContent = revealed[phrase.indexOf(ch)] ? ch : '';
      const idxs = [];
      for (let i = 0; i < phrase.length; i++) if (phrase[i] === ch) idxs.push(i);
      d.dataset.i = idxs[0];
    }
    boardEl.appendChild(d);
  }
  refreshBoard();
}

function refreshBoard() {
  [...boardEl.children].forEach(d => {
    if (d.classList.contains('empty')) return;
    const i = +d.dataset.i;
    const ch = phrase[i];
    d.textContent = revealed[i] ? ch : '?';
    d.classList.toggle('shown', !!revealed[i]);
  });
}

function revealLetter(ch) {
  const idxs = [];
  for (let i = 0; i < phrase.length; i++) {
    if (phrase[i] === ch && !revealed[i]) idxs.push(i);
  }
  idxs.forEach((i, j) => {
    revealed[i] = true;
    setTimeout(() => {
      refreshBoard();
      const tile = boardEl.children[i];
      if (tile) tile.classList.add('pop');
    }, j * 260);
  });
  return idxs.length;
}

function occurrences(ch) {
  let n = 0;
  for (const c of phrase) if (c === ch) n++;
  return n;
}

function buildKbd() {
  kbdEl.innerHTML = '';
  KEY_ROWS.forEach((rowKeys, ri) => {
    const kr = document.createElement('div');
    kr.className = 'krow';
    if (ri === 2) {
      kr.appendChild(makeKey('Ввод', 'wide', () => nameWordUI()));
    }
    for (const ch of rowKeys) {
      kr.appendChild(makeKey(ch, '', () => guessLetter(ch)));
    }
    if (ri === 2) {
      kr.appendChild(makeKey('⌫', 'wide', () => {}));
    }
    kbdEl.appendChild(kr);
  });
  refreshKbd();
}

function floatOnBoard(text, cls) {
  const rect = boardEl.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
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

function makeKey(label, cls, fn) {
  const b = document.createElement('button');
  b.className = 'kkey ' + cls;
  b.textContent = label;
  b.addEventListener('click', () => {
    if (label.length === 1) guessLetter(label);
    else fn();
  });
  if (label.length === 1) b.dataset.letter = label;
  return b;
}

function refreshKbd() {
  [...kbdEl.querySelectorAll('.kkey')].forEach(k => {
    const ch = k.dataset.letter;
    if (!ch) return;
    const isUsed = used.has(ch);
    const hit = isUsed && phrase.includes(ch);
    k.classList.toggle('used-hit', hit);
    k.classList.toggle('used-empty', isUsed && !hit);
    k.disabled = isUsed || !(phase === 'letter' && cur === 0);
  });
  [...kbdEl.querySelectorAll('.kkey.wide')].forEach(k => {
    k.disabled = !(phase === 'letter' && cur === 0);
  });
}

function renderScoreboard() {
  scoreboardEl.innerHTML = '';
  if (!S) return;
  players().forEach((p, i) => {
    const d = document.createElement('div');
    d.className = 'pcard' + (cur === i && (phase === 'spin' || phase === 'letter' || phase === 'bot') ? ' active' : '');
    d.innerHTML = '<div class="pname">' + p.name + '</div><div class="ppts">' + p.points + '</div><div class="pcaps">' + '★'.repeat(S.roundsWon[i]) + '</div>';
    scoreboardEl.appendChild(d);
  });
}

function players() {
  return S.players;
}

function updateTurn(text, cls) {
  turnEl.textContent = text;
  turnEl.className = 'turn-indicator ' + (cls || '');
}

function startMatch() {
  S = {
    round: 1,
    roundsWon: [0, 0, 0],
    players: [
      { name: 'Вы', points: 0, isBot: false },
      { name: BOT_NAMES[0], points: 0, isBot: true },
      { name: BOT_NAMES[1], points: 0, isBot: true }
    ]
  };
  stats.games++;
  saveStats();
  updateHUD();
  hideOverlay();
  showRoundIntro();
}

function showRoundIntro() {
  phrase = pickPhrase();
  revealed = phrase.split('').map(() => false);
  used = new Set();
  curSector = null;
  cur = 0;
  S.players.forEach(p => {
    p.points = 0;
  });
  phase = 'spin';
  setPlayerControls();
  buildBoard();
  buildKbd();
  renderScoreboard();
  updateHUD();
  updateTurn('Крутите барабан!', 'player');
  refreshKbd();
  owlSay(['Раунд ' + S.round + '! Отгадайте фразу про зимний праздник!', 'Новый раунд — новые буквы! Крутите барабан.', 'Внимание на табло! Раунд ' + S.round + '.'][rand(3)]);
}

function pickPhrase() {
  if (!phrasePool.length) {
    phrasePool = PHRASES.slice();
    phrasePool.sort(() => Math.random() - 0.5);
  }
  return phrasePool.pop();
}

function setPlayerControls() {
  const my = cur === 0 && (phase === 'spin' || phase === 'letter');
  spinBtn.disabled = !my || phase !== 'spin';
  nameBtn.disabled = !my;
}

function unusedLetters() {
  let n = 0;
  for (let c = 1040; c <= 1071; c++) {
    const ch = String.fromCharCode(c);
    if (ch === 'Ё') continue;
    if (!used.has(ch)) n++;
  }
  return n;
}

function endTurn() {
  if (phase === 'roundEnd' || phase === 'matchEnd') return;
  cur = (cur + 1) % 3;
  phase = 'spin';
  renderScoreboard();
  if (cur === 0) {
    setPlayerControls();
    updateTurn('Крутите барабан!', 'player');
    refreshKbd();
    owlSay(['Ваш ход! Крутите барабан.', 'Барабан ваш — крути смелее!'][rand(2)]);
  } else {
    setPlayerControls();
    updateTurn('Ход соперника...', 'bot');
    refreshKbd();
    botTurn(cur, seq);
  }
}

function applyReveal(pl, ch, value) {
  const occ = occurrences(ch);
  const fresh = revealLetter(ch);
  const pts = value * occ;
  pl.points += pts;
  used.add(ch);
  refreshKbd();
  renderScoreboard();
  const remaining = revealed.filter((r, i) => phrase[i] !== ' ' && !r).length;
  return { occ, pts, fresh, remaining };
}

function roundDone() {
  return revealed.every((r, i) => phrase[i] === ' ' || r);
}

function bestPlayer() {
  let best = 0;
  players().forEach((p, i) => {
    if (p.points > players()[best].points) best = i;
  });
  return best;
}

function endRound(winner, reason) {
  if (phase === 'roundEnd' || phase === 'matchEnd') return;
  phase = 'roundEnd';
  seq++;
  spinBtn.disabled = true;
  nameBtn.disabled = true;
  refreshKbd();
  S.roundsWon[winner]++;
  stats.rounds++;
  saveStats();
  renderScoreboard();
  updateHUD();
  if (winner === 0) {
    sfx.win();
    owlSay(reason === 'word' ? 'Вы назвали слово целиком! Браво, знаток!' : 'Раунд ваш! Вы истинный знаток зимы!', 'happy');
  } else {
    sfx.lose();
    owlSay(reason === 'word'
      ? players()[winner].name + ' назвал слово первым. Не расстраивайтесь — впереди ещё раунды!'
      : 'Раунд уходит к ' + players()[winner].name + '. Зато вы умеете лучше всех крутить барабан!', 'sad');
  }
  setTimeout(() => {
    if (S.round >= TOTAL_ROUNDS) {
      showMatchResult();
    } else {
      showInfo(
        'Раунд ' + S.round + ' завершён',
        'Фраза: <b>' + phrase + '</b><br>' +
        players().map(p => p.name + ': ' + p.points).join(' · ') + '<br>' +
        'Счёт по раундам: ' + S.roundsWon.map((w, i) => players()[i].name + ' ' + w).join(' · '),
        [{ text: 'Следующий раунд', cls: 'primary', fn: () => {
          S.round++;
          updateHUD();
          hideOverlay();
          showRoundIntro();
        } }]
      );
    }
  }, 1600);
}

function showMatchResult() {
  phase = 'matchEnd';
  const playerRounds = S.roundsWon[0];
  const maxRounds = Math.max(...S.roundsWon);
  const playerWon = playerRounds === maxRounds && playerRounds > 0;
  if (playerWon) {
    stats.wins++;
  }
  saveStats();
  updateHUD();
  if (playerWon) {
    sfx.win();
    owlSay('Вы — победитель праздника! Ура-а-а!', 'happy');
  } else {
    sfx.lose();
    owlSay('Поражение — тоже опыт. Загляните на праздник ещё раз!', 'sad');
  }
  showInfo(
    playerWon ? 'Победа в игре!' : 'Игра завершена',
    'Финальный счёт по раундам:<br><b>' + players().map(p => p.name + ': ' + S.roundsWon[players().indexOf(p)]).join(' · ') + '</b><br>' +
    'Побед в играх: ' + stats.wins + ' из ' + stats.games + ' · раундов выиграно: ' + stats.rounds,
    [
      { text: 'Играть ещё', cls: 'primary', fn: () => startMatch() },
      { text: 'В меню', cls: '', fn: showMenu }
    ]
  );
}

function guessLetter(ch) {
  if (phase !== 'letter' || cur !== 0 || used.has(ch)) return;
  initAudio();
  sfx.key();
  const res = applyReveal(players()[0], ch, curSector.value || 100);
  if (res.occ > 0) {
    sfx.hit(res.occ);
    floatOnBoard('+' + res.pts, '');
    owlSay(res.occ > 1 ? 'Есть такая буква! И даже не одна — ' + res.occ + ' штук! +' + res.pts + ' очков!' : 'Есть такая буква! +' + res.pts + ' очков!', 'happy');
  } else {
    sfx.miss();
    owlSay('Увы! Такой буквы нет. Ход уходит сопернику.', 'sad');
  }
  if (roundDone()) {
    endRound(bestPlayer(), 'letters');
    return;
  }
  if (res.occ > 0) {
    phase = 'spin';
    setPlayerControls();
    updateTurn('Отлично! Крутите ещё раз!', 'player');
    refreshKbd();
  } else {
    endTurn();
  }
}

function nameWordUI() {
  if (!((phase === 'spin' || phase === 'letter') && cur === 0)) return;
  showInfo(
    'Назвать фразу целиком?',
    'Если верно — <b>+3000 очков</b> и раунд ваш. Если ошибка — ход уходит сопернику.<br>' +
    '<input class="name-input" id="wordGuessInput" maxlength="' + (phrase.length + 4) + '" placeholder="Введите фразу" autocomplete="off" spellcheck="false">',
    [
      { text: 'Отмена', cls: '', fn: hideOverlay },
      { text: 'Назвать', cls: 'primary', fn: submitNamedWord }
    ]
  );
  const input = document.getElementById('wordGuessInput');
  if (input) {
    input.addEventListener('keydown', ev => {
      ev.stopPropagation();
      if (ev.key === 'Enter') {
        const btn = document.querySelector('#ciActions button.primary');
        if (btn) btn.click();
      }
    });
    setTimeout(() => input.focus(), 80);
  }
}

function submitNamedWord() {
  const input = document.getElementById('wordGuessInput');
  const val = norm(input ? input.value : '').trim();
  hideOverlay();
  if (!val.length) return;
  if (val === norm(phrase)) {
    players()[0].points += 3000;
    owlSay('Есть слово! Фраза названа — блестяще!', 'happy');
    endRound(0, 'word');
  } else {
    owlSay('Увы, это не то... Ход уходит сопернику.', 'sad');
    endTurn();
  }
}
function applySectorToPlayer(k) {
  const s = SECTORS[k];
  const p = players()[0];
  if (s.type === 'bank') {
    p.points = 0;
    sfx.bank();
    renderScoreboard();
    owlSay(['БАНКРОТ! Ой-ой... Но очки можно отыграть!', 'Банкрот! Держитесь, впереди ещё много секторов', 'Банкрот... Бывает и у великих'][rand(3)], 'sad');
    endTurn();
    return;
  }
    if (s.type === 'prize') {
      sfx.prize();
      showInfo(
        'Приз на барабане!',
        'Выберите награду — ход продолжается:',
        [
          { text: 'Взять 1500 очков', cls: 'primary', fn: () => {
            hideOverlay();
            p.points += 1500;
            renderScoreboard();
            owlSay('Отличный выбор! +1500 очков!', 'happy');
            phase = 'spin';
            setPlayerControls();
            updateTurn('Приз! Крутите ещё раз!', 'player');
          } },
          { text: 'Открыть букву бесплатно', cls: '', fn: () => {
            hideOverlay();
            phase = 'spin';
            const r = grantFreeLetter(players()[0], 'Сюрприз!');
            if (r === 'done') return;
            if (r === 'empty') {
              p.points += 1000;
              renderScoreboard();
              owlSay('Все буквы уже на виду — держите +1000 очков!', 'happy');
              if (roundDone()) { endRound(bestPlayer(), 'letters'); return; }
            }
            setPlayerControls();
            updateTurn('Приз! Крутите ещё раз!', 'player');
          } }
        ]
      );
      return;
    }
    if (s.type === 'x2') {
      p.points *= 2;
      sfx.prize();
      renderScoreboard();
      owlSay('Удвоение! Теперь у вас ' + p.points + ' очков!', 'happy');
      phase = 'spin';
      setPlayerControls();
      updateTurn('×2! Крутите ещё раз!', 'player');
      return;
    }
  curSector = s;
  phase = 'letter';
  refreshKbd();
  setPlayerControls();
  updateTurn('Сектор ' + s.label + '. Назовите букву!', 'player');
  owlSay(['Барабан показал ' + s.label + ' очков. Ваша буква?', s.label + ' очков на секторе! Буква?', 'Осторожно крутили — и ' + s.label + '! Буква?'][rand(3)]);
  if (unusedLetters() === 0) {
    revealed = phrase.split('').map(c => c !== ' ');
    refreshBoard();
    endRound(bestPlayer(), 'letters');
  }
}

spinBtn.addEventListener('click', () => {
  if (phase !== 'spin' || cur !== 0 || spinning || spinBtn.disabled) return;
  initAudio();
  updateTurn('Барабан крутится...', 'player');
  spinWheel(k => {
    applySectorToPlayer(k);
    setPlayerControls();
  });
  setPlayerControls();
});

nameBtn.addEventListener('click', () => {
  nameWordUI();
});

document.addEventListener('keydown', e => {
  if (overlayEl.classList.contains('show')) return;
  const m = e.key.toUpperCase().replace(/Ё/g, 'Е');
  if (/^[А-Я]$/.test(m) && !e.ctrlKey && !e.altKey && !e.metaKey) {
    guessLetter(m);
  }
});

function grantFreeLetter(pl, praise) {
  const cand = [];
  const seen = new Set();
  for (let i = 0; i < phrase.length; i++) {
    if (phrase[i] === ' ' || revealed[i]) continue;
    if (seen.has(phrase[i])) continue;
    seen.add(phrase[i]);
    cand.push(phrase[i]);
  }
  if (!cand.length) return 'empty';
  const ch = cand[rand(cand.length)];
  revealLetter(ch);
  used.add(ch);
  refreshKbd();
  renderScoreboard();
  sfx.prize();
  owlSay(praise + ' Дарю букву «' + ch + '»!', 'happy');
  if (roundDone()) { endRound(bestPlayer(), 'letters'); return 'done'; }
  return 'ok';
}

function botTurn(idx, my) {
  phase = 'bot';
  refreshKbd();
  const p = players()[idx];
  owlSay('Теперь крутит ' + p.name + '...', 'sad');
  updateTurn('Ход соперника: ' + p.name, 'bot');
  const step = (fn, ms) => setTimeout(() => {
    if (my !== seq || (phase !== 'bot')) return;
    fn();
  }, ms);

  step(() => {
    spinWheel(k => {
      const s = SECTORS[k];
      if (s.type === 'bank') {
        p.points = 0;
        sfx.bank();
        renderScoreboard();
        owlSay('Банкрот у ' + p.name + '! Не повезло...', 'sad');
        step(() => endTurn(), 900);
        return;
      }
      if (s.type === 'prize') {
        sfx.prize();
        if (Math.random() < 0.5) {
          const r = grantFreeLetter(p, '');
          if (r === 'done') return;
          if (r === 'empty') {
            p.points += 1000;
            owlSay(p.name + ': все буквы на виду — +1000 очков!', '');
          }
          step(() => endTurn(), 1400);
        } else {
          p.points += 1000;
          renderScoreboard();
          owlSay('Приз у ' + p.name + '! +1000 очков.', '');
          step(() => botLetter(idx, my, 1000), 1100);
        }
        return;
      }
      if (s.type === 'x2') {
        p.points *= 2;
        sfx.prize();
        renderScoreboard();
        owlSay(p.name + ' удваивает очки!', '');
        step(() => botLetter(idx, my, null), 1100);
        return;
      }
      owlSay('Барабан ' + p.name + ': ' + s.label + ' очков.', '');
      step(() => botLetter(idx, my, s.value), 1100);
    });
  }, 900);
}

function botLetter(idx, my, value) {
  if (my !== seq) return;
  const p = players()[idx];
  const ch = botPickLetter();
  if (!ch) {
    if (roundDone()) {
      endRound(bestPlayer(), 'letters');
      return;
    }
    endTurn();
    return;
  }
  used.add(ch);
  if (phrase.includes(ch)) {
    const res = applyReveal(p, ch, value || 300);
    sfx.hit(res.occ);
    owlSay(p.name + ': есть такая буква! +' + res.pts + ' очков.', 'happy');
    renderScoreboard();
    if (roundDone()) {
      step0(() => endRound(bestPlayer(), 'letters'), 1400, my);
      return;
    }
    const ratio = revealedCount() / alphaCount();
    if (ratio >= 0.75 && Math.random() < 0.3) {
      step0(() => {
        p.points += 3000;
        owlSay(p.name + ' называет слово: ' + phrase + '! Блестяще!', 'happy');
        endRound(idx, 'word');
      }, 1300, my);
      return;
    }
    step0(() => botTurn(idx, my), 1400, my);
  } else {
    sfx.miss();
    refreshKbd();
    owlSay(p.name + ': такой буквы нет! Ход уходит.', 'sad');
    step0(() => endTurn(), 1100, my);
  }
}

function step0(fn, ms, my) {
  setTimeout(() => {
    if (my !== seq) return;
    fn();
  }, ms);
}

function revealedCount() {
  let n = 0;
  for (let i = 0; i < phrase.length; i++) if (phrase[i] !== ' ' && revealed[i]) n++;
  return n;
}

function alphaCount() {
  let n = 0;
  for (const c of phrase) if (c !== ' ') n++;
  return n;
}

function botPickLetter() {
  const avail = [];
  for (let c = 1040; c <= 1071; c++) {
    const ch = String.fromCharCode(c);
    if (ch === 'Ё') continue;
    if (!used.has(ch)) avail.push(ch);
  }
  if (!avail.length) return null;
  const present = avail.filter(ch => phrase.includes(ch));
  if (present.length && Math.random() < 0.4) {
    return present[rand(present.length)];
  }
  return avail[rand(avail.length)];
}

function showMenu() {
  phase = 'menu';
  seq++;
  menuSub.innerHTML = 'Классика в новогоднем декоре: крутите барабан, открывайте буквы, называйте фразы целиком — и соперничайте с двумя снежными знатоками.<br><small>Побед в играх: ' + stats.wins + ' из ' + stats.games + ' · раундов выиграно: ' + stats.rounds + '</small>';
  menuActions.innerHTML = '';
  addMenuBtn('Начать игру', 'primary', () => {
    initAudio();
    startMatch();
  });
  addMenuBtn('Сбросить всё', '', resetAll);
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

function resetAll() {
  showInfo(
    'Обнулить всё?',
    'Статистика (победы, раунды) будет сброшена, текущая игра прервана. Действие необратимо.',
    [
      { text: 'Остаться', cls: 'primary', fn: hideOverlay },
      { text: 'Обнулить', cls: '', fn: doReset }
    ]
  );
}

function doReset() {
  stats = { games: 0, wins: 0, rounds: 0 };
  saveStats();
  seq++;
  S = null;
  updateHUD();
  renderScoreboard();
  updateTurn('', '');
  showMenu();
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
  'Три раунда. В каждом спрятана новогодняя фраза.<br>' +
  '1. Крутите барабан: сектор даёт очки за каждую открытую букву, <b>ПРИЗ</b> — выбор: +1500 очков или бесплатная буква, <b>×2</b> — удвоение, <b>БАНКРОТ</b> — обнуление.<br>' +
  '2. Называете букву: есть — очки × количество букв, и вы крутите снова; нет — ход соперника.<br>' +
  '3. Можно <b>назвать фразу целиком</b>: верно — +3000 очков и раунд ваш, ошибка — ход уходит.<br>' +
  '4. После открытия всех букв раунд забирает игрок с наибольшими очками.<br>' +
  'Три раунда — и Сова-Знаток объявит победителя праздника!';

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

menuBtn.innerHTML = ICON_MENU;
rulesBtn.innerHTML = ICON_HELP;

menuBtn.addEventListener('click', () => {
  showMenu();
});

rulesBtn.addEventListener('click', () => {
  showInfo('Правила', RULES_HTML, [{ text: 'Понятно', cls: 'primary', fn: hideOverlay }]);
});

function buildSnow() {
  const snow = document.getElementById('snow');
  for (let i = 0; i < 40; i++) {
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

setInterval(() => {
  if (Math.random() < 0.6) {
    const eyeL = document.getElementById('eyeL');
    const eyeR = document.getElementById('eyeR');
    eyeL.setAttribute('r', '0.6');
    eyeR.setAttribute('r', '0.6');
    setTimeout(() => {
      eyeL.setAttribute('r', '5.2');
      eyeR.setAttribute('r', '5.2');
    }, 170);
  }
}, 3600);

buildSnow();
renderSoundIcon();
drawWheel();
buildKbd();
showMenu();

window.PW = {
  state: () => ({
    phase, round: S ? S.round : 0, cur, phrase, revealed: revealed.slice(),
    used: [...used], curSector, spinning,
    players: S ? S.players.map(p => ({ ...p })) : null,
    roundsWon: S ? S.roundsWon.slice() : null
  }),
  stats: () => ({ ...stats }),
  forceSector: i => {
    forcedNext = i;
  },
  spinClick: () => spinBtn.click(),
  guess: ch => guessLetter(ch),
  nameWord: w => {
    if (norm(w) === norm(phrase)) {
      players()[0].points += 3000;
      endRound(0, 'word');
      return true;
    }
    endTurn();
    return false;
  },
  skipRound: winner => {
    revealed = phrase.split('').map(c => c !== ' ');
    refreshBoard();
    endRound(winner !== undefined ? winner : bestPlayer(), 'letters');
  },
  nextRound: () => {
    if (S.round < TOTAL_ROUNDS) {
      S.round++;
      updateHUD();
      hideOverlay();
      showRoundIntro();
    }
  },
  endMatch: () => showMatchResult(),
  reset: () => showMenu()
};