'use strict';

const SIZE = 10;
const FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];
const KEY_SOUND = 'sb_sound';
const REC = { junior: 'sb_rec_junior', sailor: 'sb_rec_sailor', admiral: 'sb_rec_admiral' };
const DIFFS = {
  junior: { name: 'Юнга' },
  sailor: { name: 'Матрос' },
  admiral: { name: 'Адмирал' }
};

const boardEEl = document.getElementById('boardE');
const boardPEl = document.getElementById('boardP');
const fleetEEl = document.getElementById('fleetE');
const fleetPEl = document.getElementById('fleetP');
const dockShipsEl = document.getElementById('dockShips');
const fightBtn = document.getElementById('fightBtn');
const rotateBtn = document.getElementById('rotateBtn');
const autoBtn = document.getElementById('autoBtn');
const clearBtn = document.getElementById('clearBtn');
const statusEl = document.getElementById('status');
const stShots = document.getElementById('stShots');
const stAcc = document.getElementById('stAcc');
const overlayEl = document.getElementById('overlay');
const cardMenu = document.getElementById('cardMenu');
const cardInfo = document.getElementById('cardInfo');
const ciTitle = document.getElementById('ciTitle');
const ciSub = document.getElementById('ciSub');
const ciActions = document.getElementById('ciActions');
const soundBtn = document.getElementById('soundBtn');
const menuBtn = document.getElementById('menuBtn');
const rulesBtn = document.getElementById('rulesBtn');
const tabE = document.getElementById('tabE');
const tabP = document.getElementById('tabP');

let phase = 'menu';
let difficulty = 'sailor';
let pB = null;
let eB = null;
let cellE = [];
let cellP = [];
let turn = 'player';
let busy = false;
let pending = null;
let orient = 'h';
let selectedLen = 0;
let stats = { shots: 0, hits: 0 };
let aiState = null;
let soundOn = lsGet(KEY_SOUND, '1') === '1';
let actx = null;
let noiseBuf = null;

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

function mk2D(v) {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(v));
}

function freshGrid() {
  return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => ({ ship: -1, shot: false, auto: false })));
}

function makeBoard() {
  return { grid: freshGrid(), ships: [] };
}

function shipCells(len, r, c, o) {
  const cells = [];
  for (let i = 0; i < len; i++) {
    const rr = o === 'v' ? r + i : r;
    const cc = o === 'h' ? c + i : c;
    if (rr < 0 || cc < 0 || rr >= SIZE || cc >= SIZE) return null;
    cells.push([rr, cc]);
  }
  return cells;
}

function neighbors8(r, c) {
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nc >= 0 && nr < SIZE && nc < SIZE) out.push([nr, nc]);
    }
  }
  return out;
}

function canPlaceCells(grid, cells) {
  for (const [r, c] of cells) {
    if (grid[r][c].ship >= 0) return false;
    for (const [nr, nc] of neighbors8(r, c)) {
      if (grid[nr][nc].ship >= 0) return false;
    }
  }
  return true;
}

function placeShipCells(B, len, cells) {
  const idx = B.ships.length;
  B.ships.push({ len, cells, hits: 0, sunk: false });
  for (const [r, c] of cells) B.grid[r][c].ship = idx;
  return idx;
}

function autoArrange(B) {
  for (let attempt = 0; attempt < 80; attempt++) {
    B.grid = freshGrid();
    B.ships = [];
    let ok = true;
    for (const len of FLEET) {
      let done = false;
      for (let t = 0; t < 500 && !done; t++) {
        const o = Math.random() < 0.5 ? 'h' : 'v';
        const r = o === 'h' ? rand(SIZE) : rand(SIZE - len + 1);
        const c = o === 'h' ? rand(SIZE - len + 1) : rand(SIZE);
        const cells = shipCells(len, r, c, o);
        if (canPlaceCells(B.grid, cells)) {
          placeShipCells(B, len, cells);
          done = true;
        }
      }
      if (!done) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

function shoot(B, r, c) {
  const cell = B.grid[r][c];
  if (cell.shot) return null;
  cell.shot = true;
  cell.auto = false;
  const idx = cell.ship;
  if (idx < 0) return { hit: false, ship: null, sunk: false, r, c };
  const ship = B.ships[idx];
  ship.hits++;
  const sunk = ship.hits >= ship.len;
  if (sunk) {
    ship.sunk = true;
    for (const [sr, sc] of ship.cells) {
      for (const [nr, nc] of neighbors8(sr, sc)) {
        const n = B.grid[nr][nc];
        if (!n.shot) {
          n.shot = true;
          n.auto = true;
        }
      }
    }
  }
  return { hit: true, sunk, ship, r, c };
}

function allSunk(B) {
  return B.ships.every(s => s.sunk);
}

function buildBoardDOM(el, store, side) {
  el.innerHTML = '';
  store.length = 0;
  for (let r = 0; r < SIZE; r++) {
    const row = [];
    for (let c = 0; c < SIZE; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.r = r;
      cell.dataset.c = c;
      cell.addEventListener('click', () => onCell(side, r, c));
      if (side === 'p') {
        cell.addEventListener('pointermove', e => {
          if (e.pointerType === 'mouse') previewGhost(r, c);
        });
      }
      el.appendChild(cell);
      row.push(cell);
    }
    store.push(row);
  }
}

function classFor(side, r, c) {
  const B = side === 'e' ? eB : pB;
  const cell = B.grid[r][c];
  const cls = ['cell'];
  const shipIdx = cell.ship;
  const ship = shipIdx >= 0 && side === 'e' ? B.ships[shipIdx] : null;
  if (side === 'p' && shipIdx >= 0) cls.push('ship');
  if (side === 'e' && shipIdx >= 0 && B.ships[shipIdx].sunk) cls.push('ship');
  if (cell.shot) {
    if (shipIdx >= 0) {
      const s = B.ships[shipIdx];
      cls.push(s.sunk ? 'sunk' : 'hit');
    } else {
      cls.push('miss');
    }
  }
  return cls.join(' ');
}

function renderAll() {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      cellE[r][c].className = classFor('e', r, c);
      cellP[r][c].className = classFor('p', r, c);
    }
  }
  renderFleet(fleetEEl, eB, true);
  renderFleet(fleetPEl, pB, false);
  renderDock();
  renderStats();
  fightBtn.disabled = !(phase === 'place' && pendingTotal() === 0);
}

function renderFleet(el, B, onlySunk) {
  el.innerHTML = '';
  const groups = {};
  B.ships.forEach(s => {
    if (s.removed) return;
    (groups[s.len] = groups[s.len] || []).push(s);
  });
  [4, 3, 2, 1].forEach(len => {
    (groups[len] || []).forEach(s => {
      const d = document.createElement('div');
      d.className = 'mini' + (s.sunk ? ' done' : '');
      for (let i = 0; i < len; i++) d.appendChild(document.createElement('i'));
      el.appendChild(d);
    });
  });
}

function pendingTotal() {
  return Object.values(pending).reduce((a, b) => a + b, 0);
}

function renderDock() {
  dockShipsEl.innerHTML = '';
  if (phase !== 'place') {
    dockShipsEl.parentElement.style.display = phase === 'place' ? '' : 'none';
    return;
  }
  dockShipsEl.parentElement.style.display = '';
  [4, 3, 2, 1].forEach(len => {
    const n = pending[len];
    const item = document.createElement('div');
    item.className = 'dock-ship' + (selectedLen === len ? ' sel' : '') + (n === 0 ? ' off' : '');
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.gap = '2px';
    for (let i = 0; i < len; i++) row.appendChild(Object.assign(document.createElement('i'), { className: 'dsq' }));
    item.appendChild(row);
    const b = document.createElement('b');
    b.textContent = len + ' × ' + n;
    item.appendChild(b);
    item.addEventListener('click', () => {
      if (n === 0) return;
      selectedLen = len;
      sfx.click();
      renderAll();
    });
    dockShipsEl.appendChild(item);
  });
}

function renderStats() {
  stShots.textContent = stats.shots;
  stAcc.textContent = stats.shots ? Math.round((stats.hits / stats.shots) * 100) + '%' : '—';
}

function setStatus(text, enemy) {
  statusEl.textContent = text;
  statusEl.classList.toggle('enemy-turn', !!enemy);
}

function previewGhost(r, c) {
  clearGhost();
  if (phase !== 'place' || !selectedLen) return;
  const cells = shipCells(selectedLen, r, c, orient);
  if (!cells) return;
  const ok = canPlaceCells(pB.grid, cells);
  for (const [rr, cc] of cells) cellP[rr][cc].classList.add(ok ? 'ghost-ok' : 'ghost-bad');
}

function clearGhost() {
  document.querySelectorAll('.cell.ghost-ok,.cell.ghost-bad').forEach(el => el.classList.remove('ghost-ok', 'ghost-bad'));
}

function onCell(side, r, c) {
  clearGhost();
  if (side === 'e') {
    if (phase === 'battle' && turn === 'player' && !busy) playerShoot(r, c);
    return;
  }
  if (phase !== 'place') return;
  const idx = pB.grid[r][c].ship;
  if (idx >= 0 && !selectedLen) {
    removePlaced(idx);
    return;
  }
  if (idx >= 0 && selectedLen) {
    removePlaced(idx);
    return;
  }
  if (selectedLen) tryPlace(r, c);
}

function tryPlace(r, c) {
  const cells = shipCells(selectedLen, r, c, orient);
  if (!cells || !canPlaceCells(pB.grid, cells)) {
    sfx.deny();
    boardPEl.classList.remove('shake');
    void boardPEl.offsetWidth;
    boardPEl.classList.add('shake');
    return;
  }
  const idx = placeShipCells(pB, selectedLen, cells);
  void idx;
  pending[selectedLen]--;
  selectedLen = pending[selectedLen] > 0 ? selectedLen : 0;
  sfx.place();
  clearGhost();
  renderAll();
}

function removePlaced(idx) {
  const ship = pB.ships[idx];
  if (!ship || ship.removed) return;
  ship.removed = true;
  ship.cells.forEach(([r, c]) => {
    pB.grid[r][c].ship = -1;
  });
  pending[ship.len]++;
  selectedLen = ship.len;
  sfx.click();
  renderAll();
}

function startPlacement() {
  phase = 'place';
  turn = 'player';
  busy = false;
  pB = makeBoard();
  eB = makeBoard();
  pending = { 4: 1, 3: 2, 2: 3, 1: 4 };
  selectedLen = 0;
  orient = 'h';
  stats = { shots: 0, hits: 0 };
  autoArrange(pB);
  pending = { 4: 1, 3: 2, 2: 3, 1: 4 };
  const counts = { 4: 0, 3: 0, 2: 0, 1: 0 };
  pB.ships.forEach(s => counts[s.len]++);
  pending = { 4: 1 - counts[4], 3: 2 - counts[3], 2: 3 - counts[2], 1: 4 - counts[1] };
  renderAll();
  setStatus('Расставьте флот', false);
  setView('p');
}

function clearPlacement() {
  pB = makeBoard();
  pending = { 4: 1, 3: 2, 2: 3, 1: 4 };
  selectedLen = 0;
  sfx.click();
  renderAll();
}

function startBattle() {
  const kept = pB.ships.filter(s => !s.removed);
  pB = makeBoard();
  kept.forEach(s => placeShipCells(pB, s.len, s.cells));
  eB = makeBoard();
  autoArrange(eB);
  phase = 'battle';
  turn = 'player';
  busy = false;
  stats = { shots: 0, hits: 0 };
  aiState = { g: mk2D('u'), wounded: [], lengths: FLEET.slice() };
  clearGhost();
  renderAll();
  setStatus('Ваш ход — стреляйте!', false);
  setView('e');
  sfx.start();
}

function playerShoot(r, c) {
  const res = shoot(eB, r, c);
  if (!res) return;
  busy = true;
  stats.shots++;
  const rect = cellE[r][c].getBoundingClientRect();
  if (res.hit) {
    stats.hits++;
    if (res.sunk) {
      sfx.sink();
      floatText('Потоплен!', rect.left + rect.width / 2, rect.top, 'big');
      shake(boardEEl);
    } else {
      sfx.boom();
      floatText('Попадание!', rect.left + rect.width / 2, rect.top, '');
    }
    boomFx(rect, true);
  } else {
    sfx.splash();
    floatText('Мимо', rect.left + rect.width / 2, rect.top, 'bad');
    splashFx(rect);
  }
  renderAll();
  if (allSunk(eB)) {
    endBattle(true);
    return;
  }
  if (res.hit) {
    busy = false;
    setStatus('Есть попадание! Стреляйте ещё', false);
    return;
  }
  setStatus('Мимо... Ход противника', true);
  setTimeout(aiTurn, 750);
}

function aiTurn() {
  turn = 'ai';
  busy = true;
  setStatus('Ход противника', true);
  (function step() {
    const out = aiShootOnce();
    if (out.over) {
      busy = false;
      return;
    }
    if (out.hit) {
      setTimeout(step, 620 + rand(420));
    } else {
      setTimeout(() => {
        turn = 'player';
        busy = false;
        setStatus('Ваш ход — стреляйте!', false);
      }, 520);
    }
  })();
}

function aiShootOnce() {
  const mv = aiChooseMove();
  const res = shoot(pB, mv.r, mv.c);
  const rect = cellP[mv.r][mv.c].getBoundingClientRect();
  if (res.hit) {
    aiState.g[mv.r][mv.c] = 'h';
    aiState.wounded.push([mv.r, mv.c]);
    if (res.sunk) {
      res.ship.cells.forEach(([sr, sc]) => {
        aiState.g[sr][sc] = 's';
      });
      aiState.wounded = aiState.wounded.filter(([wr, wc]) => !res.ship.cells.some(([sr, sc]) => sr === wr && sc === wc));
      const li = aiState.lengths.indexOf(res.ship.len);
      if (li >= 0) aiState.lengths.splice(li, 1);
      for (const [sr, sc] of res.ship.cells) {
        for (const [nr, nc] of neighbors8(sr, sc)) {
          if (aiState.g[nr][nc] === 'u') aiState.g[nr][nc] = 'm';
        }
      }
      sfx.sink();
      floatText('Наш флот потерь несёт!', rect.left + rect.width / 2, rect.top, 'bad');
      shake(boardPEl);
    } else {
      sfx.boom();
      floatText('В нас попали!', rect.left + rect.width / 2, rect.top, 'bad');
    }
    boomFx(rect, false);
  } else {
    aiState.g[mv.r][mv.c] = 'm';
    sfx.splash();
    floatText('Промах', rect.left + rect.width / 2, rect.top, '');
    splashFx(rect);
  }
  renderAll();
  if (allSunk(pB)) {
    endBattle(false);
    return { hit: res.hit, over: true };
  }
  return { hit: res.hit, over: false };
}

function unknownCells() {
  const out = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (aiState.g[r][c] === 'u') out.push([r, c]);
    }
  }
  return out;
}

function groupsOf(cells) {
  const key = p => p[0] + ',' + p[1];
  const set = new Set(cells.map(key));
  const seen = new Set();
  const groups = [];
  for (const p of cells) {
    const k = key(p);
    if (seen.has(k)) continue;
    const comp = [];
    const stack = [p];
    seen.add(k);
    while (stack.length) {
      const [r, c] = stack.pop();
      comp.push([r, c]);
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nk = (r + dr) + ',' + (c + dc);
        if (set.has(nk) && !seen.has(nk)) {
          seen.add(nk);
          stack.push([r + dr, c + dc]);
        }
      }
    }
    groups.push(comp);
  }
  return groups;
}

function sailorTargets() {
  const groups = groupsOf(aiState.wounded);
  const cands = [];
  for (const g of groups) {
    if (g.length === 1) {
      const [r, c] = g[0];
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nc >= 0 && nr < SIZE && nc < SIZE && aiState.g[nr][nc] === 'u') cands.push([nr, nc]);
      }
    } else {
      const rs = g.map(p => p[0]);
      const cs = g.map(p => p[1]);
      const sameR = rs.every(v => v === rs[0]);
      const sameC = cs.every(v => v === cs[0]);
      if (sameR) {
        const cMin = Math.min(...cs);
        const cMax = Math.max(...cs);
        if (cMin - 1 >= 0 && aiState.g[rs[0]][cMin - 1] === 'u') cands.push([rs[0], cMin - 1]);
        if (cMax + 1 < SIZE && aiState.g[rs[0]][cMax + 1] === 'u') cands.push([rs[0], cMax + 1]);
      } else if (sameC) {
        const rMin = Math.min(...rs);
        const rMax = Math.max(...rs);
        if (rMin - 1 >= 0 && aiState.g[rMin - 1][cs[0]] === 'u') cands.push([rMin - 1, cs[0]]);
        if (rMax + 1 < SIZE && aiState.g[rMax + 1][cs[0]] === 'u') cands.push([rMax + 1, cs[0]]);
      }
    }
  }
  return cands;
}

function computeDensity() {
  const d = mk2D(0);
  const groups = groupsOf(aiState.wounded).map(g => new Set(g.map(p => p[0] + ',' + p[1])));
  const cnt = {};
  aiState.lengths.forEach(l => {
    cnt[l] = (cnt[l] || 0) + 1;
  });
  const hasWounded = aiState.wounded.length > 0;
  for (const lenStr of Object.keys(cnt)) {
    const len = +lenStr;
    const intactMult = Math.max(0, cnt[len] - (hasWounded ? 1 : 0));
    for (const o of ['h', 'v']) {
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const cells = shipCells(len, r, c, o);
          if (!cells) continue;
          let ok = true;
          for (const [rr, cc] of cells) {
            const v = aiState.g[rr][cc];
            if (v === 'm' || v === 's') {
              ok = false;
              break;
            }
          }
          if (!ok) continue;
          const hitCells = cells.filter(([rr, cc]) => aiState.g[rr][cc] === 'h');
          if (!hasWounded) {
            for (const [rr, cc] of cells) {
              if (aiState.g[rr][cc] === 'u') d[rr][cc] += cnt[len];
            }
            continue;
          }
          if (hitCells.length === 0) {
            for (const [rr, cc] of cells) {
              if (aiState.g[rr][cc] === 'u') d[rr][cc] += intactMult;
            }
            continue;
          }
          for (const g of groups) {
            let foreign = false;
            for (const [rr, cc] of cells) {
              if (aiState.g[rr][cc] === 'h' && !g.has(rr + ',' + cc)) {
                foreign = true;
                break;
              }
            }
            if (foreign) continue;
            let covers = true;
            for (const k of g) {
              const [gr, gc] = k.split(',').map(Number);
              if (!cells.some(([rr, cc]) => rr === gr && cc === gc)) {
                covers = false;
                break;
              }
            }
            if (!covers) continue;
            for (const [rr, cc] of cells) {
              if (aiState.g[rr][cc] === 'u') d[rr][cc] += 1;
            }
          }
        }
      }
    }
  }
  return d;
}

function aiChooseMove() {
  const unknown = unknownCells();
  if (!unknown.length) return { r: 0, c: 0 };
  if (difficulty === 'junior') return toMove(pick(unknown));
  if (difficulty === 'sailor') {
    if (aiState.wounded.length) {
      const cands = sailorTargets();
      if (cands.length) return toMove(pick(cands));
    }
    return toMove(pick(unknown));
  }
  const d = computeDensity();
  let maxV = 0;
  for (const [r, c] of unknown) maxV = Math.max(maxV, d[r][c]);
  if (maxV <= 0) {
    if (aiState.wounded.length) {
      const cands = sailorTargets();
      if (cands.length) return toMove(pick(cands));
    }
    return toMove(pick(unknown));
  }
  const best = unknown.filter(([r, c]) => d[r][c] === maxV);
  return toMove(pick(best));
}

function toMove(pair) {
  return { r: pair[0], c: pair[1] };
}

function pick(arr) {
  return arr[rand(arr.length)];
}

function endBattle(win) {
  phase = 'over';
  turn = 'none';
  busy = false;
  const rec = lsGetJSON(REC[difficulty], { w: 0, l: 0 });
  if (win) rec.w++;
  else rec.l++;
  lsSet(REC[difficulty], JSON.stringify(rec));
  const acc = stats.shots ? Math.round((stats.hits / stats.shots) * 100) : 0;
  if (win) {
    sfx.win();
    showInfo(
      'Победа!',
      'Флот противника уничтожен.<br>Выстрелов: ' + stats.shots + ' · Точность: ' + acc + '%' +
      '<br><small>Счёт против ' + DIFFS[difficulty].name + ': ' + rec.w + ' побед · ' + rec.l + ' поражений</small>',
      [
        { text: 'Реванш', cls: 'primary', fn: () => { hideOverlay(); startPlacement(); } },
        { text: 'Сменить сложность', cls: '', fn: () => { hideOverlay(); showMenu(); } }
      ]
    );
  } else {
    sfx.lose();
    showInfo(
      'Поражение',
      'Наш флот погиб.<br>Выстрелов: ' + stats.shots + ' · Точность: ' + acc + '%' +
      '<br><small>Счёт против ' + DIFFS[difficulty].name + ': ' + rec.w + ' побед · ' + rec.l + ' поражений</small>',
      [
        { text: 'Реванш', cls: 'primary', fn: () => { hideOverlay(); startPlacement(); } },
        { text: 'Сменить сложность', cls: '', fn: () => { hideOverlay(); showMenu(); } }
      ]
    );
  }
}

function showMenu() {
  phase = 'menu';
  ['junior', 'sailor', 'admiral'].forEach(d => {
    const rec = lsGetJSON(REC[d], { w: 0, l: 0 });
    document.getElementById('rec' + d[0].toUpperCase() + d.slice(1)).textContent =
      rec.w + rec.l ? 'Побед: ' + rec.w + ' · Поражений: ' + rec.l : 'Ещё не сыграно';
  });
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

const RULES_HTML =
  'Цель — потопить все 10 кораблей противника: 1 четырёхпалубный, 2 трёхпалубных, 3 двухпалубных и 4 однопалубных.<br>' +
  '1. Расставьте свой флот или нажмите «Случайно». Корабли не соприкасаются даже углами.<br>' +
  '2. Стреляйте по полю противника. Попал — стреляете ещё раз, промах — ход переходит компьютеру.<br>' +
  '3. Вокруг потопленного корабля вода отмечается автоматически.<br>' +
  'Сложности: <b>Юнга</b> стреляет наугад, <b>Матрос</b> добивает раненые корабли, <b>Адмирал</b> просчитывает вероятности.';

function shake(el) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 450);
}

function boomFx(rect, big) {
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  sparks(x, y, '#ff9b5e', big ? 10 : 7);
  sparks(x, y, '#ff5e4e', big ? 8 : 5);
  sparks(x, y, '#8a8a8a', 4);
}

function splashFx(rect) {
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  sparks(x, y, '#9fd8ff', 7);
  sparks(x, y, '#5fb9e8', 5);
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
    const dd = 26 + Math.random() * 52;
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
  click() {
    tone(520, 0.05, 'triangle', 0.15);
  },
  place() {
    tone(200, 0.08, 'square', 0.18);
    noise(0.06, 900, 0.12);
  },
  deny() {
    tone(160, 0.1, 'square', 0.18, 0, 110);
  },
  splash() {
    noise(0.35, 1200, 0.35, 0, 'highpass');
    tone(340, 0.12, 'sine', 0.1, 0, 200);
  },
  boom() {
    noise(0.25, 500, 0.55);
    tone(75, 0.25, 'sine', 0.5, 0, 32);
  },
  sink() {
    noise(0.5, 400, 0.5);
    tone(160, 0.45, 'sawtooth', 0.32, 0, 42);
    tone(96, 0.5, 'triangle', 0.25, 0.12, 30);
  },
  start() {
    [392, 523.25, 659.25].forEach((f, i) => tone(f, 0.13, 'sine', 0.2, i * 0.09));
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, 'sine', 0.22, i * 0.11));
    noise(0.4, 3000, 0.12, 0.44, 'highpass');
  },
  lose() {
    [220, 196, 165, 110].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.2, i * 0.18));
  }
};

const ICON_MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>';
const ICON_HELP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
const ICON_SOUND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const ICON_SOUND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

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
  initAudio();
  sfx.click();
  if (phase === 'battle' || phase === 'place') {
    showInfo(
      'Выйти в меню?',
      'Текущая партия будет прервана.',
      [
        { text: 'Остаться', cls: 'primary', fn: hideOverlay },
        { text: 'Выйти', cls: '', fn: () => { hideOverlay(); showMenu(); } }
      ]
    );
  } else {
    showMenu();
  }
});

rulesBtn.addEventListener('click', () => {
  initAudio();
  sfx.click();
  showInfo('Правила боя', RULES_HTML, [{ text: 'Понятно', cls: 'primary', fn: hideOverlay }]);
});

rotateBtn.addEventListener('click', () => {
  orient = orient === 'h' ? 'v' : 'h';
  sfx.click();
});

autoBtn.addEventListener('click', () => {
  if (phase !== 'place') return;
  autoArrange(pB);
  pending = { 4: 0, 3: 0, 2: 0, 1: 0 };
  selectedLen = 0;
  clearGhost();
  sfx.place();
  renderAll();
});

clearBtn.addEventListener('click', clearPlacement);

fightBtn.addEventListener('click', () => {
  if (phase !== 'place' || pendingTotal() > 0) return;
  startBattle();
});

tabE.addEventListener('click', () => setView('e'));
tabP.addEventListener('click', () => setView('p'));

function setView(which) {
  document.body.classList.toggle('show-e', which === 'e');
  document.body.classList.toggle('show-p', which === 'p');
  tabE.classList.toggle('active', which === 'e');
  tabP.classList.toggle('active', which === 'p');
}

document.querySelectorAll('.diff').forEach(btn => {
  btn.addEventListener('click', () => {
    initAudio();
    difficulty = btn.dataset.d;
    hideOverlay();
    startPlacement();
    sfx.start();
  });
});

function hideOverlay() {
  overlayEl.classList.remove('show');
}

function buildBubbles() {
  const wrap = document.getElementById('bubbles');
  for (let i = 0; i < 16; i++) {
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
buildBoardDOM(boardEEl, cellE, 'e');
buildBoardDOM(boardPEl, cellP, 'p');
renderSoundIcon();
pB = makeBoard();
eB = makeBoard();
pending = { 4: 1, 3: 2, 2: 3, 1: 4 };
renderAll();
setView('e');
showMenu();

window.SB = {
  phase: () => phase,
  turn: () => turn,
  state: () => ({ phase, turn, busy, pending: { ...pending }, stats: { ...stats } }),
  pB: () => pB,
  eB: () => eB,
  ai: () => aiShootOnce(),
  start: d => {
    difficulty = d;
    startPlacement();
    autoArrange(pB);
    pending = { 4: 0, 3: 0, 2: 0, 1: 0 };
    startBattle();
  },
  shootE: (r, c) => playerShoot(r, c)
};