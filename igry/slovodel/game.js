'use strict';

const WORDS_RAW = [
  'АЗАРТ','АЛМАЗ','АМПЕР','АНОНС','АНГЕЛ','АРАБУЗ','АРБУЗ','АТЛАС','АФИША','АКЦИЯ','АТЛЕТ','АЛИБИ','АРКАН','АЗИАТ',
  'БАГАЖ','БАНАН','БАРОН','БАСНЯ','БЕГУН','БЕРЕГ','БИЛЕТ','БЛЕСК','БОБЕР','БОМБА','БОРЕЦ','БОЧКА','БУДКА','БУКВА',
  'БУЛКА','БУРАН','БУРКА','БУКЕТ','БУРКА','БАЛКА','БАНКА','БАШНЯ','БИДОН','БЛАГО','БЛЮДО','БОТВА','БРАТЬ','БРОНЯ',
  'БУФЕТ','БАТОН','БЕРЛОГ','БЕЛКА','БЕРЕТ','БЕРЦО','БИДОН','БИТУМ','БОЛОТО','БОРЩ','БУТЫЛ','БУДНИ','БУЛАТ',
  'ВАГОН','ВЕДРО','ВЕНОК','ВЕНИК','ВИЛКА','ВИШНЯ','ВОБЛА','ВОДКА','ВОКАЛ','ВОЛАН','ВОЛНА','ВОРОН','ВРЕМЯ','ВЬЮГА',
  'ВЫВОД','ВЕРБА','ВЕСЛО','ВЕЧЕР','ВИРАЖ','ВКЛАД','ВЛАГА','ВОРОТ','ВУАЛЬ','ВЫБОР','ВЫДРА','ВЫЕЗД','ВЕЛИК','ВЕТОЧКА',
  'ГАЙКА','ГАЛКА','ГАМАК','ГАРАЖ','ГЕНИЙ','ГЕРОЙ','ГЛАВА','ГЛИНА','ГОЛОС','ГОНЕЦ','ГОНКА','ГОРОД','ГОРОХ','ГОСТЬ',
  'ГРАНЬ','ГРОЗА','ГРУДЬ','ГУБКА','ГУЛЯШ','ГУСЛИ','ГОМОН','ГОНОР','ГОРЕЦ','ГРУДА','ГУСАР','ГИМНАСТ','ГЕРБ','ГНЕДОЙ',
  'ДЕКАН','ДЕСНА','ДИВАН','ДИЕТА','ДЛИНА','ДОЖДЬ','ДОСКА','ДОСУГ','ДРОВА','ДРЕЛЬ','ДРОЖЬ','ДУДКА','ДЫМКА','ДОБРО',
  'ДОНОР','ДОСЬЕ','ДОХОД','ДОЧКА','ДРАКА','ДРОЗД','ДУЭЛЬ','ДЫШКА','ДОМЕН','ДЕРБИ','ДЕТИ','ДЕКОР',
  'ЕРЕСЬ','ЕЛЬНИК','ЕНОТ',
  'ЖАЖДА','ЖАКЕТ','ЖАТВА','ЖЕЛОБ','ЖЕРДЬ','ЖЕТОН','ЖИВОТ','ЖИЛЕТ','ЖИЛЕЦ','ЖИЛКА','ЖИРАФ','ЖЕРЛО','ЖЕСТЬ','ЖИЗНЬ',
  'ЗАБЕГ','ЗАБОР','ЗАВОД','ЗАГАР','ЗАДОР','ЗАКАЗ','ЗАКОН','ЗАКАТ','ЗАЛИВ','ЗАМОК','ЗАПАД','ЗАПАС','ЗАПАХ','ЗЕБРА',
  'ЗЕЛЕНЬ','ЗЕМЛЯ','ЗЕРНО','ЗЛОБА','ЗНАМЯ','ЗАГОН','ЗАЖИМ','ЗАПАЛ','ЗАРЯД','ЗАСОВ','ЗВЕРЬ','ЗЕЛЬЕ','ЗЛАТО','ЗАБИЯКА',
  'ЗАМОРА','ЗАСЛОН','ЗАСТАВ','ЗАТЕЯ','ЗЕЛЕНО','ЗОРИ',
  'ИДОЛ','ИКОНА','ИНЖИР','ИСКРА','ИСПУГ','ИСТОК','ИДЕАЛ','ИЗНОС','ИКОТА',
  'КАБАН','КАДКА','КАЗАК','КАЗНА','КАЛАЧ','КАНАЛ','КАНАТ','КАПЛЯ','КАРТА','КАСКА','КАССА','КАТЕР','КАТОК','КАЮТА',
  'КВОТА','КЕФИР','КИВОК','КИШКА','КЛАДЬ','КЛАСС','КЛЕТЬ','КНИГА','КНЯЗЬ','КОБРА','КОВЕР','КОЖУХ','КОЗЕЛ','КОЙКА',
  'КОКОС','КОЛБА','КОЛЕЯ','КОЛОС','КОМАР','КОМОД','КОМОК','КОНЕЦ','КОНУС','КОПНА','КОРМА','КОСЯК','КОФТА','КОЧКА',
  'КУЗОВ','КУЛАК','КУПЕЦ','КУПОЛ','КУРАЖ','КУРОК','КУСОК','КУХНЯ','КУЧЕР','КАМИН','КЕПКА','КИСЕТ','КИСТЬ','КОЙОТ',
  'КОПЬЕ','КОСТЬ','КОЧАН','КОШКА','КРЕДО','КРЕСТ','КРОНА','КРОСС','КРУПА','КУБИК','КУБОК','КУКЛА','КУЛЕК','КУЛЬТ',
  'КЕДР','КЕТЧУП','КЛЕВЕР','КЛЕЩ','КЛИПЕР','КОЗА','КОЖА','КОМЕТ','КОМПАС','КОРА','КОРМ','КОРЬ','КОСА','КОФЕ','КРАБ',
  'КРАН','КРЕМ','КРИК','КРОВ','КРУГ','КУБ','КУЗНЕЦ','КУКЛУ','КУРС','КУСТ','КЕТЧИ','КОЧЕР',
  'ЛАВКА','ЛАДЬЯ','ЛАЗЕР','ЛАЙКА','ЛАМПА','ЛАПТА','ЛАСКА','ЛЕЙКА','ЛЕПЕТ','ЛЕСТЬ','ЛИМОН','ЛИХАЧ','ЛИШАЙ','ЛОДКА',
  'ЛОЖКА','ЛОКОН','ЛОТОК','ЛУНКА','ЛЮТИК','ЛЯМКА','ЛАДОН','ЛАКЕЙ','ЛАПША','ЛАТТЕ','ЛЕНТА','ЛИЦЕЙ','СЛАВА',
  'МАЗОК','МАЙКА','МАКЕТ','МАНГО','МАНЕЖ','МАРКА','МАСЛО','МАСКА','МАССА','МАЧТА','МЕЛОК','МЕШОК','МЕСТО','МЕТАН',
  'МЕТРО','МЕЧТА','МИДИЯ','МИРАЖ','МИШКА','МОДЕМ','МОЙКА','МОЛОТ','МОНАХ','МОРОЗ','МОШКА','МУЗЕЙ','МУСОР','МУШКА',
  'МЫШКА','МАГИЯ','МАФИЯ','МЕРКА','МЕСЯЦ','МЕТЛА','МОРЯК','МУФТА','МЯТЕЖ','МАМОНТ','МАНДАТ','МАРШ','МАТРОС','МЕЛЬ',
  'МЕТОД','МИКРОБ','МНЕНИЕ','МОДА','МОРЕ','МОСТ','МУКА','МУЛАТ','МЫЛО','МЯСО','МЯТА',
  'НАВЫК','НАГАР','НАЛИМ','НАМЕК','НАПЕВ','НАПОР','НАРОД','НАСОС','НАУКА','НЕВОД','НЕДРА','НЕМЕЦ','НЕРПА','НЕФТЬ',
  'НИТКА','НОЖКА','НОЖНЫ','НОМЕР','НОРКА','НОСОК','НЮАНС','НАЛИВ','НАЛОГ','НАПАЛ','НАХАЛ','НЕДУГ','НЕТТО','НАДЕЛ',
  'НАРОН','НЕЖНОСТ','НИВА','НОТА',
  'ОБВАЛ','ОБИДА','ОБРАЗ','ОБУВЬ','ОВРАГ','ОГОНЬ','ОЗЕРО','ОКЕАН','ОЛЕНЬ','ОЛИВА','ОМЛЕТ','ОПЕРА','ОПОРА','ОРГАН',
  'ОРДЕН','ОСАДА','ОСЕНЬ','ОСИНА','ОКРУГ','ОКУНЬ','ОМЕГА','ОТВЕС','ОТВЕТ','ОТВАР','ОТДЕЛ','ОТЗЫВ','ОТЕЛЬ','ОТКАЗ',
  'ОТКОС','ОТЛИВ','ОТРЯД','ОЧЕРК','ОВЕЧКА','ОГОРОД','ОГУРЕЦ','ОДЕЖДА','ОБЛАКО','ОБВОРОТ','ОПИСАНИЕ','ОРУЖИЕ',
  'ПАКЕТ','ПАПКА','ПАРАД','ПАРИК','ПАРУС','ПАСТА','ПАУЗА','ПЕВЕЦ','ПЕНАЛ','ПЕНИЕ','ПЕПЕЛ','ПЕРЕЦ','ПЕСНЯ','ПЕСОК',
  'ПЕТЛЯ','ПЕТУХ','ПИАЛА','ПИЛКА','ПИРАТ','ПИТОН','ПЛЕТЬ','ПЛИТА','ПОЕЗД','ПОЖАР','ПОЗОР','ПОИСК','ПОКОЙ','ПОЛКА',
  'ПОЛОЗ','ПОРОГ','ПОРОК','ПОРОХ','ПОТОК','ПОТОП','ПОЧВА','ПОЧТА','ПОЭМА','ПРОСО','ПУНКТ','ПУРГА','ПЧЕЛА','ПШЕНО',
  'ПАЛЕЦ','ПАНДА','ПАРОМ','ПАРТА','ПАЧКА','ПЕЧКА','ПИРОГ','ПИЩА','ПЛАМЯ','ПЛЕЧО','ПОВАР','ПОВОД','ПОГОН','ПОКАЗ',
  'ПОКЕР','ПОЛИС','ПОЛОГ','ПОЛЮС','ПОНОС','ПОСАД','ПОСЕВ','ПОСОЛ','ПОХОД','ПРАЙС','ПРЕСС','ПРОБА','ПРОФИ','ПРЯЖА',
  'ПТИЦА','ПУДРА','ПУЛЬТ','ПУШКА','ПЯТНО','ПАКЕТА','ПАЛЬТО','ПЕПЕЛА','ПЕСОК','ПИСЬМО','ПЛАКАТ','ПЛАТЬЕ','ПЛОМБА',
  'ПОБЕДА','ПОГОДА','ПОДВАЛ','ПОДНОС','ПОМИДОР','ПОРЦИЯ','ПРАВИЛО','ПРИВЕТ','ПРИКАЗ','ПРОКАТ',
  'РАДАР','РАДУГА','РАЗУМ','РАМКА','РАНЕЦ','РЕБРО','РЕБУС','РЕДИС','РЕЖИМ','РЕНТА','РЕПКА','РИФМА','РОБОТ','РОДНЯ',
  'РОТОР','РОЯЛЬ','РУБЕЖ','РУБИН','РУБЛЬ','РУЖЬЕ','РУКАВ','РУСЛО','РЫБАК','РЫНОК','РЫБКА','РЮМКА','РАЙОН','РАЦИЯ',
  'РЕЧКА','РУЛЕТ','РУПОР','РУЧКА','РЫЖИК','РАБОТА','РАКЕТА','РАЗДЕЛ','РЕДЬКА','РЕЗЕРВ','РЕЦЕПТ','РОМАШКА','РУБАХА',
  'САЛАТ','САЛОН','САЛЮТ','САПОГ','САРАЙ','СБРУЯ','СВЕЧА','СВИСТ','СВИТА','СДАЧА','СЕАНС','СЕВЕР','СЕКТА','СЕМЬЯ',
  'СИРОП','СКЛАД','СКЛОН','СКОБА','СКРИП','СКУКА','СЛАВА','СЛАЙД','СЛЕНГ','СЛИВА','СЛОВО','СЛУГА','СМЕНА','СМЕТА',
  'СМОЛА','СМЫСЛ','СПИНА','СПИРТ','СПИЦА','СПЛАВ','СПОРТ','СПРОС','ССОРА','СТАДО','СТАРТ','СТВОЛ','СТЕНА','СТЕПЬ',
  'СТИЛЬ','СТИХИ','СТОЛБ','СТОПА','СУДНО','СУМКА','СУРОК','СУТКИ','СФЕРА','СХЕМА','СЦЕНА','СЫНОК','СЫРОК','САХАР',
  'СКАЛА','СЛЕЗА','СЛЮНА','СМЕРЧ','СИНУС','СОБОР','СОВОК','СОПКА','СОСНА','СОТНЯ','СПАЗМ','СРЕДА','СТУПА','СУШКА',
  'СЮЖЕТ','СЕКРЕТ','СЕРДЦЕ','СИГНАЛ','СИРЕНА','СКАЗКА','СКЛАДКА','СМОРОДИНА','СОЛНЦЕ','СОЛДАТ','СОСТАВ','СПИСОК',
  'ТАБАК','ТАБЛО','ТАБУН','ТАЙГА','ТАЙНА','ТАЛОН','ТАНЕЦ','ТАПКИ','ТАРИФ','ТВОРОГ','ТЕЗИС','ТЕКСТ','ТЕРЕМ','ТЕРКА',
  'ТЕСТО','ТИРАЖ','ТОЛПА','ТОМАТ','ТОННА','ТОПАЗ','ТОПКА','ТОПОР','ТОЧКА','ТРАВА','ТРЕЛЬ','ТРЕСК','ТРИКО','ТРУБА',
  'ТУМАН','ТУНЕЦ','ТУПИК','ТУРНЕ','ТУФЛЯ','ТУЧКА','ТЫКВА','ТАКСА','ТАРАН','ТАЧКА','ТЕАТР','ТЕПЛО','ТИРАН','ТИТУЛ',
  'ТКАНЬ','ТОВАР','ТОСКА','ТУЛУП','ТУФЯК','ТЕЛЕГА','ТЕЛЕФОН','ТЕРРИТОРИЯ','ТИГР','ТОРТ','ТРЕУГОЛЬНИК','ТРОСТЬ',
  'УЖАС','УЗОР','УКАЗ','УКЛОН','УКРОП','УЛИКА','УСПЕХ','УСТАВ','УХВАТ','УКСУС','УЧЕБА','УЛЫБКА','УРОЖАЙ','УСЛУГА',
  'ФАКЕЛ','ФАЗАН','ФАНАТ','ФАСАД','ФАСОН','ФАУНА','ФИЛЬМ','ФИРМА','ФИШКА','ФОРМА','ФОРУМ','ФРАЗА','ФРОНТ','ФРУКТ',
  'ФАЛЬШ','ФИНИШ','ФОКУС','ФАНЕРА','ФАРТУК','ФИГУРА','ФЛЕЙТА','ФЛЮГЕР','ФОЛЬГА','ФОНТАН','ФУТБОЛ',
  'ХАЛАТ','ХАЛВА','ХАРЧИ','ХОЛОД','ХОМЯК','ХОРЕК','ХУРМА','ХВОСТ','ХОБОТ','ХИМИЯ','ХАНЖА','ХЛЫСТ','ХОХОТ','ХРУСТ',
  'ХИЖИНА','ХЛЕБОРОБ','ХОРОХОР','ХУДОБА','ХОРОВОД',
  'ЦАПЛЯ','ЦИФРА','ЦЫГАН','ЦЕМЕНТ','ЦИКЛАДА','ЦИТАТА','ЦЕПОЧКА',
  'ЧАЙКА','ЧАЛМА','ЧАШКА','ЧЕРТА','ЧЕХОЛ','ЧИСЛО','ЧЕПЕЦ','ЧЕСТЬ','ЧТИВО','ЧУГУН','ЧУЛОК','ЧАЙНИК','ЧЕРЕДА','ЧЕЛНОК',
  'ШАЙБА','ШАЛАШ','ШАПКА','ШАРИК','ШАТЕР','ШАХТА','ШЕПОТ','ШЕРИФ','ШИРМА','ШКАЛА','ШКУРА','ШЛАНГ','ШЛЯПА','ШОССЕ',
  'ШОРТЫ','ШПАГА','ШПАЛЫ','ШПРИЦ','ШРИФТ','ШАССИ','ШКОЛА','ШЛЕЙФ','ШНАПС','ШАБЛОН','ШЕДЕВР','ШИНЕЛЬ','ШИРИНА',
  'ШТУМП','ШТАМП','ШТАНЫ','ШТРАФ','ШТУРМ','ШУТКА','ШАРМАНКА','ШКАТУЛКА',
  'ЩЕГОЛ','ЩЕНОК','ЩЕТКА','ЩИПЦЫ','ЩИТОК','ЩАВЕЛЬ','ЩЕГОЛЬ','ЩЕНЯЧЬЕ',
  'ЭКРАН','ЭКЛЕР','ЭМАЛЬ','ЭПОХА','ЭСКИЗ','ЭКИПАЖ','ЭПИЗОД','ЭТАЛОН','ЭКЗАМЕН','ЭЛЕМЕНТ','ЭНЕРГИЯ','ЭСКАЛАТ',
  'ЮМОР','ЮБИЛЕЙ','ЮНОСТЬ','ЮРИСТ','ЮГОСЛАВИЯ','ЮВЕЛИР',
  'ЯГОДА','ЯИЧКО','ЯКОРЬ','ЯРЛЫК','ЯСЕНЬ','ЯБЛОКО','ЯДРО','ЯЗЫК','ЯЙЦО','ЯЛИК','ЯРОСТЬ','ЯРУС','ЯХТА','ЯЧМЕНЬ','ЯЩЕР','ЯЩИК'
];

const WORDS = [...new Set(WORDS_RAW)].filter(w => w.length === 5).map(w => w.replace(/Ё/g, 'Е'));

const KEY_BEST_KEY = 'slovodel_stats';
const KEY_SOUND = 'sb_sound';

const boardEl = document.getElementById('board');
const kbdEl = document.getElementById('kbd');
const msgEl = document.getElementById('msg');
const pStreak = document.getElementById('pStreak');
const pWins = document.getElementById('pWins');
const pBest = document.getElementById('pBest');
const hintBtn = document.getElementById('hintBtn');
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

const ROWS = 6;
const COLS = 5;
const KEY_ROWS = ['ЙЦУКЕНГШЩЗХЪ', 'ФЫВАПРОЛДЖЭ', 'ЯЧСМИТЬБЮ'];

let answer = '';
let mode = 'infinite';
let grid = [];
let keyEls = {};
let rowEls = [];
let cur = '';
let row = 0;
let busy = false;
let done = false;
let hintUsed = false;
let hintLetter = null;
let stats = loadStats();
let soundOn = lsGet(KEY_SOUND, '1') === '1';
let actx = null;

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

function initAudio() {
  if (!actx) {
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {}
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

function tone(freq, dur = 0.1, type = 'sine', vol = 0.18, delay = 0) {
  if (!soundOn || !actx) return;
  const t = actx.currentTime + delay;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(actx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const sfx = {
  key() {
    tone(480, 0.05, 'triangle', 0.12);
  },
  del() {
    tone(300, 0.05, 'triangle', 0.1);
  },
  bad() {
    tone(180, 0.14, 'square', 0.15, 0, 120);
  },
  reveal(i) {
    tone(420 + i * 60, 0.07, 'sine', 0.15);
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
  const d = lsGetJSON(KEY_BEST_KEY, { played: 0, wins: 0, cur: 0, max: 0, dist: [0, 0, 0, 0, 0, 0] });
  if (!Array.isArray(d.dist) || d.dist.length !== 6) d.dist = [0, 0, 0, 0, 0, 0];
  return d;
}

function lsGetJSON(k, d) {
  try {
    const v = lsGet(k, 'null');
    return JSON.parse(v) || d;
  } catch (e) {
    return d;
  }
}

function saveStats() {
  lsSet(KEY_BEST_KEY, JSON.stringify(stats));
}

function updateHUD() {
  pStreak.textContent = stats.cur;
  pWins.textContent = stats.wins;
  pBest.textContent = stats.max;
}

function norm(word) {
  return word.toUpperCase().replace(/Ё/g, 'Е');
}

function todayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function dailyIndex() {
  const key = todayKey();
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return h % WORDS.length;
}

function dailyDone() {
  return lsGet('slovodel_daily_' + todayKey(), '0') === '1';
}

function buildBoard() {
  boardEl.innerHTML = '';
  grid = [];
  rowEls = [];
  for (let r = 0; r < ROWS; r++) {
    const rowEl = document.createElement('div');
    rowEl.className = 'row';
    const cells = [];
    for (let c = 0; c < COLS; c++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      rowEl.appendChild(tile);
      cells.push(tile);
    }
    boardEl.appendChild(rowEl);
    rowEls.push(rowEl);
    grid.push(cells);
  }
}

function buildKbd() {
  kbdEl.innerHTML = '';
  keyEls = {};
  KEY_ROWS.forEach((rowKeys, ri) => {
    const kr = document.createElement('div');
    kr.className = 'krow';
    if (ri === 2) {
      const enter = document.createElement('button');
      enter.className = 'kkey wide';
      enter.textContent = 'Ввод';
      enter.addEventListener('click', () => submit());
      kr.appendChild(enter);
      keyEls['Enter'] = enter;
    }
    for (const ch of rowKeys) {
      const k = document.createElement('button');
      k.className = 'kkey';
      k.textContent = ch;
      k.addEventListener('click', () => addLetter(ch));
      kr.appendChild(k);
      keyEls[ch] = k;
    }
    if (ri === 2) {
      const del = document.createElement('button');
      del.className = 'kkey wide';
      del.textContent = '⌫';
      del.addEventListener('click', () => delLetter());
      kr.appendChild(del);
      keyEls['Backspace'] = del;
    }
    kbdEl.appendChild(kr);
  });
}

function addLetter(ch) {
  if (busy || done || cur.length >= COLS) return;
  initAudio();
  cur += ch;
  sfx.key();
  renderCur();
}

function delLetter() {
  if (busy || done || !cur.length) return;
  initAudio();
  cur = cur.slice(0, -1);
  sfx.del();
  renderCur();
}

function renderCur() {
  for (let c = 0; c < COLS; c++) {
    const tile = grid[row][c];
    tile.textContent = cur[c] || '';
    tile.classList.toggle('filled', !!cur[c]);
  }
}

function evaluate(guess, target) {
  const res = Array(COLS).fill('wrong');
  const t = target.split('');
  const g = guess.split('');
  for (let i = 0; i < COLS; i++) {
    if (g[i] === t[i]) {
      res[i] = 'correct';
      t[i] = null;
      g[i] = null;
    }
  }
  for (let i = 0; i < COLS; i++) {
    if (!g[i]) continue;
    const idx = t.indexOf(g[i]);
    if (idx >= 0) {
      res[i] = 'present';
      t[idx] = null;
    }
  }
  return res;
}

function showMsg(text) {
  msgEl.textContent = text;
  msgEl.hidden = false;
  clearTimeout(showMsg.t);
  showMsg.t = setTimeout(() => {
    msgEl.hidden = true;
  }, 1800);
}

function submit() {
  if (busy || done) return;
  if (cur.length < COLS) {
    showMsg('Нужно 5 букв');
    rowEls[row].classList.remove('shake');
    void rowEls[row].offsetWidth;
    rowEls[row].classList.add('shake');
    sfx.bad();
    return;
  }
  busy = true;
  const guess = norm(cur);
  const res = evaluate(guess, answer);
  const letters = guess.split('');
  letters.forEach((ch, i) => {
    const tile = grid[row][i];
    setTimeout(() => {
      tile.classList.add('flip');
      tile.classList.add(res[i]);
      sfx.reveal(i);
    }, i * 260);
  });
  setTimeout(() => {
    updateKeyboard(letters, res);
    if (guess === answer) {
      finish(true);
    } else {
      row++;
      cur = '';
      if (row >= ROWS) finish(false);
      else {
        busy = false;
        renderCur();
      }
    }
  }, COLS * 260 + 220);
}

function updateKeyboard(letters, res) {
  letters.forEach((ch, i) => {
    const el = keyEls[ch];
    if (!el) return;
    const rank = { wrong: 0, present: 1, correct: 2 };
    if (el.dataset.rank === undefined || rank[res[i]] > +el.dataset.rank) {
      el.classList.remove('wrong', 'present', 'correct');
      el.classList.add(res[i]);
      el.dataset.rank = rank[res[i]];
    }
  });
}

function finish(won) {
  done = true;
  busy = false;
  stats.played++;
  if (won) {
    stats.wins++;
    stats.cur++;
    stats.dist[row] = (stats.dist[row] || 0) + 1;
    if (stats.cur > stats.max) stats.max = stats.cur;
    rowEls[row].classList.add('win');
    sfx.win();
    sparksRow(row);
  } else {
    stats.cur = 0;
    sfx.lose();
  }
  if (mode === 'daily') lsSet('slovodel_daily_' + todayKey(), '1');
  saveStats();
  updateHUD();
  setTimeout(() => showResult(won), won ? 1100 : 700);
}

function sparksRow(r) {
  const rect = grid[r][2].getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  for (let i = 0; i < 18; i++) {
    const s = document.createElement('div');
    s.className = 'spark';
    s.style.background = ['#3fae5c', '#e8b13a', '#ffd76a'][i % 3];
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    document.body.appendChild(s);
    const a = Math.random() * Math.PI * 2;
    const dd = 40 + Math.random() * 80;
    s.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + (Math.cos(a) * dd) + 'px), calc(-50% + ' + (Math.sin(a) * dd) + 'px)) scale(.2)', opacity: 0 }
      ],
      { duration: 600 + rand(400), easing: 'cubic-bezier(.1,.7,.3,1)' }
    ).onfinish = () => s.remove();
  }
}

function showResult(won) {
  const rowsDist = stats.dist;
  const maxD = Math.max(1, ...rowsDist);
  let bars = '';
  for (let i = 0; i < 6; i++) {
    bars += '<div class="dist-row"><b>' + (i + 1) + '</b><div class="dist-bar"><div class="dist-fill" style="width:' + Math.round((rowsDist[i] / maxD) * 100) + '%">' + rowsDist[i] + '</div></div></div>';
  }
  showInfo(
    won ? 'Отгадано!' : 'Не угадал',
    won
      ? 'Слово <b>' + answer + '</b> раскрыто за ' + (row + 1) + ' ' + plural(row + 1) + '.<br>Серия: ' + stats.cur + ' · Рекорд: ' + stats.max +
        '<div class="dist">' + bars + '</div>'
      : 'Загаданное слово: <b>' + answer + '</b>.<br>Серия прервана — новая попытка ждёт!<div class="dist">' + bars + '</div>',
    [
      { text: 'Ещё раз', cls: 'primary', fn: () => startGame('infinite') },
      { text: 'В меню', cls: '', fn: showMenu }
    ]
  );
}

function plural(n) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'попытку';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'попытки';
  return 'попыток';
}

function startGame(m) {
  mode = m;
  answer = m === 'daily' ? WORDS[dailyIndex()] : WORDS[rand(WORDS.length)];
  cur = '';
  row = 0;
  busy = false;
  done = false;
  hintUsed = false;
  hintLetter = null;
  buildBoard();
  buildKbd();
  hideOverlay();
  hintBtn.hidden = false;
  updateHUD();
}

function useHint() {
  if (busy || done || hintUsed) {
    if (hintUsed) showMsg('Подсказка уже использована');
    return;
  }
  initAudio();
  const unrevealed = [];
  for (let i = 0; i < COLS; i++) {
    if (answer[i] !== hintLetter) unrevealed.push(answer[i]);
  }
  const ch = unrevealed[rand(unrevealed.length)] || answer[0];
  hintLetter = ch;
  hintUsed = true;
  const el = keyEls[ch];
  if (el) {
    el.classList.add('correct');
    el.dataset.rank = 2;
  }
  grid.forEach(cells => cells.forEach(t => t.classList.add('hint')));
  setTimeout(() => grid.forEach(cells => cells.forEach(t => t.classList.remove('hint'))), 1600);
  showMsg('В слове есть буква «' + ch + '»');
  tone(880, 0.12, 'sine', 0.18);
  tone(1174, 0.14, 'sine', 0.16, 0.1);
}

function showMenu() {
  const dailyLeft = dailyDone() ? 'Слово дня уже отгадано — возвращайтесь завтра!' : 'Ждёт новое слово дня!';
  menuSub.innerHTML = 'Угадайте слово из 5 букв за 6 попыток.<br>' + dailyLeft +
    '<br><small>Побед: ' + stats.wins + ' · Серия: ' + stats.cur + ' · Рекорд: ' + stats.max + '</small>';
  menuActions.innerHTML = '';
  const d = document.createElement('button');
  d.className = 'btn small primary';
  d.textContent = 'Слово дня';
  d.addEventListener('click', () => startGame('daily'));
  menuActions.appendChild(d);
  const inf = document.createElement('button');
  inf.className = 'btn small';
  inf.textContent = 'Бесконечная игра';
  inf.addEventListener('click', () => startGame('infinite'));
  menuActions.appendChild(inf);
  const rst = document.createElement('button');
  rst.className = 'btn small';
  rst.textContent = 'Сбросить всё';
  rst.addEventListener('click', resetAll);
  menuActions.appendChild(rst);
  cardMenu.hidden = false;
  cardInfo.hidden = true;
  overlayEl.classList.add('show');
}

function resetAll() {
  showInfo(
    'Обнулить всё?',
    'Статистика (победы, серия, рекорд, распределение) и отметки «слово дня» будут сброшены. Действие необратимо.',
    [
      { text: 'Остаться', cls: 'primary', fn: hideOverlay },
      { text: 'Обнулить', cls: '', fn: doReset }
    ]
  );
}

function doReset() {
  stats = { played: 0, wins: 0, cur: 0, max: 0, dist: [0, 0, 0, 0, 0, 0] };
  saveStats();
  try {
    const del = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf('slovodel_daily_') === 0) del.push(k);
    }
    del.forEach(k => localStorage.removeItem(k));
  } catch (e) {}
  updateHUD();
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

document.addEventListener('keydown', e => {
  if (overlayEl.classList.contains('show')) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    submit();
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    delLetter();
  } else {
    const m = e.key.toUpperCase().replace(/Ё/g, 'Е');
    if (/^[А-Я]$/.test(m) && !e.ctrlKey && !e.altKey && !e.metaKey) {
      addLetter(m);
    }
  }
});

hintBtn.addEventListener('click', useHint);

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
  showMenu();
});

rulesBtn.addEventListener('click', () => {
  initAudio();
  showInfo(
    'Правила',
    'Угадайте слово из 5 букв за 6 попыток.<br>' +
    'После ввода буквы меняют цвет: <b>зелёный</b> — буква на своём месте, <b>жёлтый</b> — есть в слове, но на другом месте, <b>серый</b> — такой буквы в слове нет.<br>' +
    'Печатать можно с клавиатуры или по кнопкам на экране. Подсказка открывает одну букву (раз за игру).<br>' +
    '<b>Слово дня</b> одинаково для всех и загадывается по дате, <b>бесконечная игра</b> — случайные слова.<br>' +
    'Любые сочетания из 5 букв принимаются — игра про логику, а не про словарь!',
    [{ text: 'Понятно', cls: 'primary', fn: hideOverlay }]
  );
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
buildBoard();
buildKbd();
updateHUD();
showMenu();

window.WD = {
  state: () => ({ mode, row, cur, done, answer, hintUsed, hintLetter }),
  stats: () => ({ ...stats }),
  inputWord: w => {
    w = norm(w);
    if (w.length !== COLS) return false;
    for (const ch of w) addLetter(ch);
    setTimeout(() => submit(), 50);
    return true;
  },
  clickKey: ch => {
    if (ch === 'Enter') submit();
    else if (ch === 'Backspace') delLetter();
    else addLetter(ch);
  },
  newGame: m => startGame(m),
  clearStats: () => {
    stats = { played: 0, wins: 0, cur: 0, max: 0, dist: [0, 0, 0, 0, 0, 0] };
    saveStats();
    updateHUD();
  }
};