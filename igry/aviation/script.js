/* «Небесный бой: Кабина пилота» — локальная аркада. Фотореалистичные ассеты в папке assets. */
(function () {
  "use strict";

  const W = 960, H = 600;
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const $ = (id) => document.getElementById(id);
  const scoreEl = $("score"), shotsEl = $("shots"), hitsEl = $("hits"), bestEl = $("best");
  const ammoBox = $("ammoBox"), ammoTextEl = $("ammoText"), pipsEl = $("pips");
  const fireBtn = $("fireBtn"), pauseBtn = $("pauseBtn"), stopBtn = $("stopBtn"), soundBtn = $("soundBtn");
  const startOverlay = $("startOverlay"), pauseOverlay = $("pauseOverlay"), overOverlay = $("overOverlay");
  const startBtn = $("startBtn"), resumeBtn = $("resumeBtn"), pauseStopBtn = $("pauseStopBtn");
  const againBtn = $("againBtn"), menuBtn = $("menuBtn");
  const diffBtns = Array.from(document.querySelectorAll(".diff-btn"));
  const overEmoji = $("overEmoji"), overTitle = $("overTitle"), overStats = $("overStats"), overRecord = $("overRecord");
  const rankNameEl = $("rankName"), tokensEl = $("tokens"), rankFillEl = $("rankFill"), rankNextEl = $("rankNext");
  const rewardBlock = $("rewardBlock"), cabinOverlay = $("cabinOverlay"), cabinStats = $("cabinStats");
  const tabRanks = $("tabRanks"), tabShop = $("tabShop"), tabRecords = $("tabRecords");
  const cabinCloseBtn = $("cabinCloseBtn"), cabinDoneBtn = $("cabinDoneBtn"), resetBtn = $("resetBtn");
  const startCabinBtn = $("startCabinBtn"), cabinBtn = $("cabinBtn");
  const tabBtns = Array.from(document.querySelectorAll(".tab"));

  const BEST_KEY = "aviation_best_v1";

  const SHIP_TYPES = {
    fighter: { crop: { x: 27, y: 386, w: 396, h: 134 }, points: 120, speed: 105, hScale: 0.72 },
    airship: { crop: { x: 1095, y: 375, w: 549, h: 151 }, points: 100, speed: 55, hScale: 0.95 },
    bomber: { crop: { x: 502, y: 376, w: 530, h: 148 }, points: 180, speed: 75, hScale: 1.0 }
  };
  const LANES = [
    { y: 200, h: 32 },
    { y: 238, h: 54 },
    { y: 280, h: 78 }
  ];
  const DIFFS = {
    easy: { label: "Лёгкий", ammo: 12, spawnMin: 2.6, spawnMax: 3.8, maxTargets: 3, travel: 0.55, hitPad: 34, speedMul: 0.8, pointsMul: 1 },
    medium: { label: "Средний", ammo: 10, spawnMin: 2.0, spawnMax: 3.0, maxTargets: 4, travel: 0.7, hitPad: 26, speedMul: 1.05, pointsMul: 1.5 },
    hard: { label: "Сложный", ammo: 8, spawnMin: 1.4, spawnMax: 2.2, maxTargets: 5, travel: 0.85, hitPad: 18, speedMul: 1.35, pointsMul: 2 }
  };

  /* ================= Ассеты ================= */
  const IMG = { sky: new Image(), planes: new Image(), explosion: new Image(), panel: new Image() };
  const assets = { sky: false, planes: false, explosion: false, panel: false };
  let panelCanvas = null, panelReady = false, panelH = 280;

  function buildPanel() {
    try {
      const src = IMG.panel;
      if (!src.naturalWidth) return;
      const cropY = 40, cropH = 500;
      const ph = Math.round(W * cropH / src.naturalWidth);
      const pc = document.createElement("canvas");
      pc.width = W; pc.height = ph;
      const c = pc.getContext("2d");
      c.drawImage(src, 0, cropY, src.naturalWidth, cropH, 0, 0, W, ph);
      c.globalCompositeOperation = "destination-in";
      const fade = Math.max(18, Math.round(ph * 0.13));
      const g = c.createLinearGradient(0, 0, 0, ph);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(fade / ph, "rgba(255,255,255,1)");
      g.addColorStop(1, "rgba(255,255,255,1)");
      c.fillStyle = g; c.fillRect(0, 0, W, ph);
      c.globalCompositeOperation = "source-over";
      panelCanvas = pc; panelH = ph; panelReady = true;
    } catch (e) { panelReady = false; }
  }

  function loadAssets() {
    IMG.sky.onload = () => { assets.sky = true; };
    IMG.sky.src = "assets/sky.png";
    IMG.planes.onload = () => { assets.planes = true; };
    IMG.planes.src = "assets/planes.png";
    IMG.explosion.onload = () => { assets.explosion = true; };
    IMG.explosion.src = "assets/explosion.png";
    IMG.panel.onload = () => { assets.panel = true; buildPanel(); };
    IMG.panel.src = "assets/panel.png";
  }

  /* ================= Состояние ================= */
  const state = { mode: "idle", difficulty: "easy", score: 0, shots: 0, hits: 0, ammo: 12 };
  let targets = [], torpedoes = [], explosions = [], particles = [], smokes = [], texts = [], rings = [], splashes = [];
  let aim = { x: W / 2, y: 210 };
  let pointerAim = null;
  const keys = { left: false, right: false, up: false, down: false };
  let fireCooldown = 0, spawnTimer = 0, endDelay = -1, sonarTimer = 0;
  let shake = 0, flash = 0, time = 0;
  let last = performance.now();

  function newBattleState() {
    return {
      time: 0, streak: 0, bestStreak: 0, hitTimes: [],
      kills: { fighter: 0, airship: 0, bomber: 0 },
      sniper: false, lastTorpHit: false
    };
  }
  let battle = newBattleState();

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ================= Звук (Web Audio, без файлов) ================= */
  const Sfx = (function () {
    const STORAGE = "aviation_sound_v1";
    let ac = null, master = null, noiseBuf = null;
    let muted = false;
    try { muted = localStorage.getItem(STORAGE) === "0"; } catch (e) { muted = false; }
    let amb = null, ambGain = null, ambTarget = 0.3;

    function ready() { return !!(ac && !muted && ac.state === "running"); }

    function startAmbient() {
      if (!ac || amb) return;
      try {
        ambGain = ac.createGain();
        ambGain.gain.value = 0;
        ambGain.connect(master);
        const noise = ac.createBufferSource(); noise.buffer = noiseBuf; noise.loop = true;
        const lp = ac.createBiquadFilter(); lp.type = "bandpass"; lp.frequency.value = 460; lp.Q.value = 0.35;
        const waveGain = ac.createGain(); waveGain.gain.value = 0.5;
        noise.connect(lp); lp.connect(waveGain); waveGain.connect(ambGain);
        const lfo = ac.createOscillator(); lfo.frequency.value = 0.23;
        const lfoGain = ac.createGain(); lfoGain.gain.value = 0.32;
        lfo.connect(lfoGain); lfoGain.connect(waveGain.gain);
        const hum = ac.createOscillator(); hum.type = "sawtooth"; hum.frequency.value = 58;
        const humLp = ac.createBiquadFilter(); humLp.type = "lowpass"; humLp.frequency.value = 190;
        const humG = ac.createGain(); humG.gain.value = 0.045;
        hum.connect(humLp); humLp.connect(humG); humG.connect(ambGain);
        const hum2 = ac.createOscillator(); hum2.type = "sine"; hum2.frequency.value = 116;
        const hum2G = ac.createGain(); hum2G.gain.value = 0.018;
        hum2.connect(hum2G); hum2G.connect(ambGain);
        noise.start(); lfo.start(); hum.start(); hum2.start();
        amb = { noise, lfo, hum, hum2 };
        ambGain.gain.setTargetAtTime(ambTarget, ac.currentTime, 0.5);
      } catch (e) { amb = null; }
    }

    function ensure() {
      try {
        if (!ac) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          ac = new AC();
          master = ac.createGain();
          master.gain.value = muted ? 0 : 1;
          master.connect(ac.destination);
          const len = Math.floor(ac.sampleRate * 2);
          noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
          const ch = noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
        }
        if (ac.state === "suspended") ac.resume().catch(() => {});
        startAmbient();
        return ac;
      } catch (e) { return null; }
    }

    function setAmbient(level) {
      ambTarget = level;
      if (!ac || !ambGain) return;
      try { ambGain.gain.setTargetAtTime(level, ac.currentTime, 0.35); } catch (e) {}
    }

    function tone(o) {
      if (!ready()) return;
      try {
        const t0 = ac.currentTime + (o.delay || 0);
        const osc = ac.createOscillator();
        osc.type = o.type || "sine";
        osc.frequency.setValueAtTime(o.freq, t0);
        if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t0 + o.dur);
        const g = ac.createGain();
        const peak = o.gain || 0.2, att = o.attack || 0.01;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + att);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
        osc.connect(g); g.connect(master);
        osc.start(t0); osc.stop(t0 + o.dur + 0.05);
      } catch (e) {}
    }

    function noise(o) {
      if (!ready()) return;
      try {
        const t0 = ac.currentTime + (o.delay || 0);
        const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        const f = ac.createBiquadFilter(); f.type = o.type || "lowpass"; f.Q.value = o.q || 0.7;
        f.frequency.setValueAtTime(o.freq || 800, t0);
        if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + o.dur);
        const g = ac.createGain();
        const peak = o.gain || 0.2, att = o.attack || 0.008;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + att);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
        src.connect(f); f.connect(g); g.connect(master);
        src.start(t0, Math.random() * 1.5); src.stop(t0 + o.dur + 0.05);
      } catch (e) {}
    }

    function sonar() {
      tone({ freq: 980, dur: 0.22, gain: 0.06, attack: 0.008 });
      tone({ freq: 980, dur: 0.2, gain: 0.03, attack: 0.008, delay: 0.18 });
    }
    function click() { tone({ freq: 520, to: 380, dur: 0.07, type: "triangle", gain: 0.09 }); }
    function fire() {
      for (let i = 0; i < 5; i++) {
        noise({ dur: 0.07, gain: 0.17, type: "bandpass", freq: 1500, to: 700, q: 0.7, attack: 0.002, delay: i * 0.055 });
        tone({ freq: 190, to: 70, dur: 0.1, gain: 0.2, attack: 0.003, delay: i * 0.055 });
      }
    }
    function hit(size) {
      const v = clamp(0.65 + size / 400, 0.7, 1.15);
      tone({ freq: 110, to: 28, dur: 0.9, gain: 0.55 * v, attack: 0.004 });
      noise({ dur: 0.7, gain: 0.5 * v, type: "lowpass", freq: 1100, to: 180, q: 0.5 });
      noise({ dur: 0.22, gain: 0.22 * v, type: "highpass", freq: 2200, q: 0.6, attack: 0.003 });
      noise({ dur: 0.9, gain: 0.2 * v, type: "bandpass", freq: 1600, to: 500, q: 0.8, delay: 0.1, attack: 0.04 });
      tone({ freq: 60, to: 30, dur: 1.3, gain: 0.25, type: "triangle", delay: 0.05 });
    }
    function miss() {
      noise({ dur: 0.22, gain: 0.12, type: "bandpass", freq: 2600, to: 900, q: 1.2, attack: 0.01, delay: 0.04 });
      tone({ freq: 520, to: 240, dur: 0.12, gain: 0.05, delay: 0.04 });
    }
    function lowAmmo() {
      tone({ freq: 660, dur: 0.1, gain: 0.06, type: "square" });
      tone({ freq: 660, dur: 0.1, gain: 0.06, type: "square", delay: 0.16 });
    }
    function finish(record) {
      if (record) {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone({ freq: f, dur: 0.28, gain: 0.13, type: "triangle", delay: i * 0.13, attack: 0.015 }));
      } else {
        tone({ freq: 220, to: 110, dur: 0.7, gain: 0.15, type: "sawtooth", attack: 0.02 });
        tone({ freq: 110, to: 55, dur: 0.9, gain: 0.2, delay: 0.05 });
      }
    }
    function pauseBlip() { tone({ freq: 440, to: 330, dur: 0.12, gain: 0.08, type: "triangle" }); }
    function resumeBlip() { tone({ freq: 330, to: 480, dur: 0.12, gain: 0.08, type: "triangle" }); }

    function toggleMute() {
      muted = !muted;
      try { localStorage.setItem(STORAGE, muted ? "0" : "1"); } catch (e) {}
      try {
        if (!muted) ensure();
        if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.03);
      } catch (e) {}
      return muted;
    }
    function isMuted() { return muted; }

    return {
      ensure, setAmbient, sonar, click, fire, hit, miss, lowAmmo, finish, pauseBlip, resumeBlip, toggleMute, isMuted
    };
  })();

  window.addEventListener("pointerdown", () => { Sfx.ensure(); }, true);
  window.addEventListener("keydown", () => { Sfx.ensure(); }, true);

  /* ================= Рекорды ================= */
  function loadBest() {
    try { return JSON.parse(localStorage.getItem(BEST_KEY) || "{}") || {}; }
    catch (e) { return {}; }
  }
  function saveBest(map) {
    try { localStorage.setItem(BEST_KEY, JSON.stringify(map)); } catch (e) { /* не критично */ }
  }

  /* ================= Профиль, награды и коллекция ================= */
  const PROFILE_KEY = "aviation_profile_v1";
  const TOKEN_DAILY_CAP = 300;
  const CHEST_PRICE = 150;

  const RANKS = [
    { name: "Курсант", at: 0 },
    { name: "Лётчик", at: 400 },
    { name: "Старший лётчик", at: 1200 },
    { name: "Командир звена", at: 2500 },
    { name: "Командир эскадрильи", at: 5000 },
    { name: "Ас", at: 9000 },
    { name: "Легенда неба", at: 15000 }
  ];

  const GRIDS = [
    { id: "classic", name: "Классика", price: 0, desc: "Стандартная сетка прицела с делениями." },
    { id: "cross", name: "Перекрестие", price: 150, desc: "Жирный крест с уголками захвата." },
    { id: "range", name: "Дальномер", price: 250, desc: "Горизонтальная шкала дистанции с рисками." },
    { id: "sonar", name: "Радар", price: 400, desc: "Кольца обзора и вращающаяся развёртка." }
  ];
  const THEMES = [
    { id: "sunset", name: "Закат", price: 0, desc: "Тёплый золотой закат над облаками — исходный вид." },
    { id: "night", name: "Ночь", price: 200, desc: "Холодная синяя ночная вахта." },
    { id: "storm", name: "Гроза", price: 300, desc: "Свинцовое небо и косой дождь." },
    { id: "aurora", name: "Полярное сияние", price: 400, desc: "Зелёно-фиолетовые сполохи над облаками." },
    { id: "crimson", name: "Багровый закат", price: 500, desc: "Багровое небо и раскалённый горизонт." }
  ];
  const BADGES = [
    { id: "b_periscope", name: "Значок пилота", price: 100, desc: "На память о первых вылетах." },
    { id: "b_compass", name: "Компас штурмана", price: 120, desc: "Бронзовый компас со звездой." },
    { id: "b_anchor", name: "Крылья", price: 140, desc: "Серебряные крылья пилота." },
    { id: "b_silver", name: "Серебряный прицел", price: 150, desc: "Знак меткого стрелка." },
    { id: "b_star", name: "Звезда эскадрильи", price: 180, desc: "За упорство в бою." },
    { id: "b_gold", name: "Золотой прицел", price: 250, desc: "Высшая награда пилота." },
    { id: "b_admiral", name: "Маршальский", price: 300, desc: "Тяжёлый маршальский знак." },
    { id: "b_sergeant", name: "Орден Лётчика", price: 0, reqRank: 1, desc: "Открывается за звание «Лётчик»." },
    { id: "b_commander", name: "Орден Командира", price: 0, reqRank: 4, desc: "Открывается за звание «Командир эскадрильи»." },
    { id: "b_sniper", name: "Медаль Снайпера", price: 0, reqMedal: "sniper", desc: "Знак за медаль «Снайпер неба»." }
  ];
  const MEDALS = [
    { id: "first_hit", name: "Первый выстрел", icon: "🎯", reward: 20, desc: "Первое попадание" },
    { id: "triple", name: "Серия из трёх", icon: "🎯", reward: 40, desc: "3 попадания подряд за вылет" },
    { id: "last_torp", name: "Последняя очередь", icon: "💣", reward: 50, desc: "Попадание последней очередью" },
    { id: "clean_salvo", name: "Чистый залп", icon: "💯", reward: 100, desc: "Все очереди в цель, боекомплект израсходован" },
    { id: "destroyer_hunter", name: "Охотник на бомбардировщики", icon: "🛳️", reward: 60, desc: "Сбить 5 бомбардировщиков" },
    { id: "freighter_storm", name: "Гроза дирижаблей", icon: "🚢", reward: 50, desc: "Сбить 10 дирижаблей" },
    { id: "sniper", name: "Снайпер неба", icon: "🔭", reward: 40, desc: "Попадание в дальнюю цель" },
    { id: "calm", name: "Стальные нервы", icon: "🧊", reward: 50, desc: "Вылет без промахов (2+ попадания)" },
    { id: "record", name: "Рекордсмен", icon: "🏆", reward: 30, desc: "Побить личный рекорд" },
    { id: "fast_salvo", name: "Быстрый залп", icon: "⚡", reward: 80, desc: "4 цели за 30 секунд" },
    { id: "veteran", name: "Ветеран", icon: "⏳", reward: 60, desc: "25 вылетов" },
    { id: "hard_record", name: "Сложный маршрут", icon: "💎", reward: 60, desc: "Побить рекорд на «Сложном»" },
    { id: "sea_wolf", name: "Воздушный волк", icon: "🐺", reward: 50, desc: "3 вылета подряд с попаданиями" },
    { id: "collector", name: "Коллекционер", icon: "🗃️", reward: 80, desc: "10 предметов коллекции" }
  ];

  function defaultProfile() {
    return {
      v: 1,
      tokens: 0,
      totalScore: 0,
      battles: 0,
      streak: 0,
      kills: { fighter: 0, airship: 0, bomber: 0 },
      medals: [],
      owned: { grids: ["classic"], themes: ["sunset"], badges: [] },
      equipped: { grid: "classic", theme: "sunset" },
      chests: 0,
      tokensToday: { date: "", amount: 0 }
    };
  }

  function loadProfile() {
    const def = defaultProfile();
    try {
      const raw = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
      if (!raw || raw.v !== 1) return def;
      const p = Object.assign(def, raw);
      p.kills = Object.assign({ fighter: 0, airship: 0, bomber: 0 }, raw.kills || {});
      p.owned = Object.assign({ grids: ["classic"], themes: ["sunset"], badges: [] }, raw.owned || {});
      p.equipped = Object.assign({ grid: "classic", theme: "sunset" }, raw.equipped || {});
      p.tokensToday = Object.assign({ date: "", amount: 0 }, raw.tokensToday || {});
      if (!Array.isArray(p.medals)) p.medals = [];
      if (!p.owned.grids.includes("classic")) p.owned.grids.push("classic");
      if (!p.owned.themes.includes("sunset")) p.owned.themes.push("sunset");
      if (!GRIDS.some((g) => g.id === p.equipped.grid)) p.equipped.grid = "classic";
      if (!THEMES.some((t) => t.id === p.equipped.theme)) p.equipped.theme = "sunset";
      return p;
    } catch (e) { return def; }
  }

  function saveProfile() {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) { /* не критично */ }
  }

  let profile = loadProfile();
  let lastChestMsg = "";

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function rankInfo(total) {
    let idx = 0;
    for (let i = 0; i < RANKS.length; i++) if (total >= RANKS[i].at) idx = i;
    return idx;
  }

  function rankPct(total, idx) {
    const cur = RANKS[idx], next = RANKS[idx + 1];
    if (!next) return "100";
    return clamp(((total - cur.at) / (next.at - cur.at)) * 100, 0, 100).toFixed(1);
  }

  function ownedCount() {
    return profile.owned.grids.length + profile.owned.themes.length + profile.owned.badges.length;
  }

  function awardMedal(id) {
    if (profile.medals.includes(id)) return null;
    const md = MEDALS.find((m) => m.id === id);
    if (!md) return null;
    profile.medals.push(id);
    profile.tokens += md.reward;
    saveProfile();
    return md;
  }

  function checkCollector() {
    if (ownedCount() >= 10) return awardMedal("collector");
    return null;
  }

  function updateCareerHud() {
    const total = profile.totalScore;
    const idx = rankInfo(total);
    rankNameEl.textContent = RANKS[idx].name;
    tokensEl.textContent = profile.tokens;
    rankFillEl.style.width = rankPct(total, idx) + "%";
    const next = RANKS[idx + 1];
    rankNextEl.textContent = next
      ? "До «" + next.name + "»: " + (next.at - total) + " очков"
      : "Максимальное звание достигнуто!";
  }

  function applyBattleRewards(isRecord, isHardRecord) {
    const today = todayKey();
    if (profile.tokensToday.date !== today) profile.tokensToday = { date: today, amount: 0 };

    const beforeRank = rankInfo(profile.totalScore);
    profile.totalScore += state.score;
    profile.battles++;
    if (state.hits > 0) profile.streak++; else profile.streak = 0;
    profile.kills.fighter += battle.kills.fighter || 0;
    profile.kills.airship += battle.kills.airship || 0;
    profile.kills.bomber += battle.kills.bomber || 0;

    const base = Math.round(state.score / 100);
    const acc = state.shots > 0 ? Math.round(30 * (state.hits / state.shots)) : 0;
    const salvo = (state.shots > 0 && state.hits === state.shots && state.ammo === 0) ? 50 : 0;
    const raw = base + acc + salvo;
    const rankBonus = Math.round(raw * 0.05 * beforeRank);
    const totalRaw = raw + rankBonus;
    const remaining = Math.max(0, TOKEN_DAILY_CAP - profile.tokensToday.amount);
    const granted = Math.min(totalRaw, remaining);
    profile.tokensToday.amount += granted;
    profile.tokens += granted;

    const ids = [];
    if (state.hits >= 1) ids.push("first_hit");
    if (battle.bestStreak >= 3) ids.push("triple");
    if (battle.lastTorpHit) ids.push("last_torp");
    if (salvo > 0) ids.push("clean_salvo");
    if (profile.kills.bomber >= 5) ids.push("destroyer_hunter");
    if (profile.kills.airship >= 10) ids.push("freighter_storm");
    if (battle.sniper) ids.push("sniper");
    if (state.shots > 0 && state.hits === state.shots && state.hits >= 2) ids.push("calm");
    if (isRecord) ids.push("record");
    if (isHardRecord) ids.push("hard_record");
    const times = battle.hitTimes.slice().sort((a, b) => a - b);
    for (let i = 3; i < times.length; i++) {
      if (times[i] - times[i - 3] <= 30) { ids.push("fast_salvo"); break; }
    }
    if (profile.battles >= 25) ids.push("veteran");
    if (profile.streak >= 3) ids.push("sea_wolf");
    if (ownedCount() >= 10) ids.push("collector");

    const newMedals = [];
    for (const id of ids) {
      const md = awardMedal(id);
      if (md) newMedals.push(md);
    }

    const afterRank = rankInfo(profile.totalScore);
    saveProfile();
    return {
      base, acc, salvo, rankBonus, raw, totalRaw, granted,
      capped: totalRaw > granted,
      newMedals,
      rankUp: afterRank > beforeRank ? { from: RANKS[beforeRank], to: RANKS[afterRank] } : null
    };
  }

  function buildRewardHtml(r) {
    if (!r) return '<div class="rw-muted">Бой без выстрелов — награды не начислены.</div>';
    const cfg = DIFFS[state.difficulty];
    let html = "";
    let line = '<div>🪙 Жетоны: <b>+' + r.granted + '</b> (за очки ×' + String(cfg.pointsMul).replace(".", ",") + ' за сложность: +' + r.base + ', точность: +' + r.acc;
    if (r.salvo > 0) line += ', чистый залп: +' + r.salvo;
    if (r.rankBonus > 0) line += ', звание: +' + r.rankBonus;
    line += ')' + (r.capped ? ' — упёрлись в дневной лимит 300' : '') + '</div>';
    html += line;
    for (const md of r.newMedals) {
      html += '<div class="rw-medal">🏅 Новая медаль: ' + md.name + ' (+' + md.reward + ' 🪙)</div>';
    }
    if (r.rankUp) {
      html += '<div class="rw-rank">🎖 Новое звание: ' + r.rankUp.to.name + '!</div>';
    }
    const idx = rankInfo(profile.totalScore);
    const next = RANKS[idx + 1];
    html += '<div>' + (next ? "До «" + next.name + "»: " + (next.at - profile.totalScore) + " очков" : "Максимальное звание достигнуто!") + '</div>';
    return html;
  }

  function buyItem(kind, id) {
    const list = kind === "grid" ? GRIDS : kind === "theme" ? THEMES : BADGES;
    const item = list.find((x) => x.id === id);
    if (!item) return;
    const arr = kind === "grid" ? profile.owned.grids : kind === "theme" ? profile.owned.themes : profile.owned.badges;
    if (arr.includes(id)) return;
    if (item.reqRank !== undefined && rankInfo(profile.totalScore) < item.reqRank) return;
    if (item.reqMedal && !profile.medals.includes(item.reqMedal)) return;
    if (profile.tokens < item.price) return;
    profile.tokens -= item.price;
    arr.push(id);
    saveProfile();
    Sfx.click();
    checkCollector();
    renderCabin();
    updateHud();
  }

  function equipItem(kind, id) {
    const list = kind === "grid" ? GRIDS : THEMES;
    const arr = kind === "grid" ? profile.owned.grids : profile.owned.themes;
    if (!list.some((x) => x.id === id) || !arr.includes(id)) return;
    if (kind === "grid") profile.equipped.grid = id; else profile.equipped.theme = id;
    saveProfile();
    Sfx.click();
    renderCabin();
    updateHud();
  }

  function buyBundle(kind) {
    const list = kind === "grid" ? GRIDS : THEMES;
    const arr = kind === "grid" ? profile.owned.grids : profile.owned.themes;
    const un = list.filter((x) => x.price > 0 && !arr.includes(x.id));
    if (!un.length) return;
    const price = Math.round(un.reduce((s, x) => s + x.price, 0) * (kind === "grid" ? 0.85 : 0.8));
    if (profile.tokens < price) return;
    profile.tokens -= price;
    un.forEach((x) => arr.push(x.id));
    saveProfile();
    Sfx.click();
    checkCollector();
    renderCabin();
    updateHud();
  }

  function openChest() {
    if (profile.tokens < CHEST_PRICE) { lastChestMsg = "Не хватает жетонов"; renderCabin(); return; }
    profile.tokens -= CHEST_PRICE;
    profile.chests++;
    const pool = [];
    for (const g of GRIDS) {
      if (g.id !== "classic" && !profile.owned.grids.includes(g.id)) {
        pool.push({ kind: "grid", item: g, rarity: g.price >= 400 ? "epic" : g.price >= 250 ? "rare" : "common" });
      }
    }
    for (const t of THEMES) {
      if (t.id !== "sunset" && !profile.owned.themes.includes(t.id)) {
        pool.push({ kind: "theme", item: t, rarity: t.price >= 400 ? "epic" : t.price >= 300 ? "rare" : "common" });
      }
    }
    for (const b of BADGES) {
      if (b.price > 0 && b.reqRank === undefined && !b.reqMedal && !profile.owned.badges.includes(b.id)) {
        pool.push({ kind: "badge", item: b, rarity: b.price >= 300 ? "epic" : b.price >= 150 ? "rare" : "common" });
      }
    }
    if (!pool.length) {
      const refund = Math.floor(rand(60, 101));
      profile.tokens += refund;
      lastChestMsg = "Все предметы уже собраны — возврат " + refund + " 🪙";
    } else {
      const roll = Math.random() * 100;
      const tier = roll < 10 ? "epic" : roll < 40 ? "rare" : "common";
      let cands = pool.filter((p) => p.rarity === tier);
      if (!cands.length) cands = pool;
      const pick = cands[Math.floor(Math.random() * cands.length)];
      if (pick.kind === "grid") profile.owned.grids.push(pick.item.id);
      else if (pick.kind === "theme") profile.owned.themes.push(pick.item.id);
      else profile.owned.badges.push(pick.item.id);
      const rarityName = pick.rarity === "epic" ? " (эпический)" : pick.rarity === "rare" ? " (редкий)" : "";
      lastChestMsg = "Из сундука: " + pick.item.name + rarityName + "!";
      const col = checkCollector();
      if (col) lastChestMsg += " 🏅 Медаль: " + col.name + " (+" + col.reward + " 🪙)";
    }
    saveProfile();
    Sfx.resumeBlip();
    renderCabin();
    updateHud();
  }

  function bundleHtml(kind, list, ownedArr, discount) {
    const un = list.filter((x) => x.price > 0 && !ownedArr.includes(x.id));
    if (!un.length) return "";
    const price = Math.round(un.reduce((s, x) => s + x.price, 0) * discount);
    const label = kind === "grid" ? "Набор «Все прицелы»" : "Набор «Все темы»";
    return '<button class="mini-btn buy bundle-btn" data-action="buy-bundle-' + kind + '"' + (profile.tokens < price ? ' disabled' : '') + '>' +
      label + " (-" + Math.round((1 - discount) * 100) + "%) — " + price + " 🪙</button>";
  }

  function renderCabin() {
    const total = profile.totalScore;
    const idx = rankInfo(total);
    const next = RANKS[idx + 1];
    cabinStats.innerHTML =
      '<span>🎖 <b>' + RANKS[idx].name + '</b></span>' +
      '<span>🪙 <b>' + profile.tokens + '</b> жетонов</span>' +
      '<span>🏅 <b>' + profile.medals.length + '/' + MEDALS.length + '</b> медалей</span>' +
      '<span>✈️ <b>' + profile.battles + '</b> вылетов</span>';

    let ranksHtml = '<div class="cabin-sec"><h3>Звания <small>' +
      (next ? "До «" + next.name + "»: " + (next.at - total) + " очков" : "Максимальное звание") + '</small></h3>' +
      '<div class="rank-bar" style="margin-bottom:10px"><div class="rank-fill" style="width:' + rankPct(total, idx) + '%"></div></div>' +
      '<div class="rank-list">' + RANKS.map((r, i) =>
        '<div class="rank-row' + (i < idx ? " done" : i === idx ? " cur" : "") + '"><span>' + (i <= idx ? "🎖 " : "🔒 ") + r.name + '</span><span>' + r.at + " очк.</span></div>"
      ).join("") + "</div></div>";
    ranksHtml += '<div class="cabin-sec"><h3>Медали <small>' + profile.medals.length + " из " + MEDALS.length + '</small></h3><div class="medal-grid">' +
      MEDALS.map((md) => {
        const got = profile.medals.includes(md.id);
        return '<div class="medal' + (got ? " got" : "") + '"><div class="medal-ico">' + (got ? md.icon : "🔒") + '</div>' +
          '<div class="medal-name">' + md.name + '</div>' +
          '<div class="medal-desc">' + md.desc + (got ? "" : " · +" + md.reward + " 🪙") + "</div></div>";
      }).join("") + "</div></div>";
    tabRanks.innerHTML = ranksHtml;

    const gridsOwned = profile.owned.grids, themesOwned = profile.owned.themes, badgesOwned = profile.owned.badges;
    let shopHtml = '<div class="cabin-sec"><h3>Прицелы <small>' + gridsOwned.length + "/" + GRIDS.length + '</small></h3><div class="shop-grid">' +
      GRIDS.map((g) => {
        const owned = gridsOwned.includes(g.id), eq = profile.equipped.grid === g.id;
        return '<div class="shop-item' + (owned ? " owned" : "") + (eq ? " eq" : "") + '"><div class="si-name">' + g.name + '</div><div class="si-desc">' + g.desc + '</div><div class="si-foot">' +
          (owned
            ? (eq ? '<span class="tag">Выбрано</span>' : '<button class="mini-btn" data-action="equip-grid" data-id="' + g.id + '">Выбрать</button>')
            : '<button class="mini-btn buy" data-action="buy-grid" data-id="' + g.id + '"' + (profile.tokens < g.price ? " disabled" : "") + '>' + g.price + " 🪙</button>") +
          "</div></div>";
      }).join("") + "</div>" + bundleHtml("grid", GRIDS, gridsOwned, 0.85) + "</div>";

    shopHtml += '<div class="cabin-sec"><h3>Темы неба <small>' + themesOwned.length + "/" + THEMES.length + '</small></h3><div class="shop-grid">' +
      THEMES.map((t) => {
        const owned = themesOwned.includes(t.id), eq = profile.equipped.theme === t.id;
        return '<div class="shop-item' + (owned ? " owned" : "") + (eq ? " eq" : "") + '"><div class="si-name">' + t.name + '</div><div class="si-desc">' + t.desc + '</div><div class="si-foot">' +
          (owned
            ? (eq ? '<span class="tag">Выбрано</span>' : '<button class="mini-btn" data-action="equip-theme" data-id="' + t.id + '">Выбрать</button>')
            : '<button class="mini-btn buy" data-action="buy-theme" data-id="' + t.id + '"' + (profile.tokens < t.price ? " disabled" : "") + '>' + t.price + " 🪙</button>") +
          "</div></div>";
      }).join("") + "</div>" + bundleHtml("theme", THEMES, themesOwned, 0.8) + "</div>";

    shopHtml += '<div class="cabin-sec"><h3>Значки и витрина <small>' + badgesOwned.length + "/" + BADGES.length + "</small></h3>";
    if (badgesOwned.length) {
      shopHtml += '<div class="vitrine">' + badgesOwned.map((id) => {
        const b = BADGES.find((x) => x.id === id);
        return b ? '<span class="vit-item">' + b.name + "</span>" : "";
      }).join("") + "</div>";
    }
    shopHtml += '<div class="shop-grid" style="margin-top:8px">' + BADGES.map((b) => {
      const owned = badgesOwned.includes(b.id);
      let foot;
      if (owned) {
        foot = '<span class="tag">В витрине</span>';
      } else if (b.reqRank !== undefined) {
        const ok = rankInfo(profile.totalScore) >= b.reqRank;
        foot = ok
          ? '<button class="mini-btn buy" data-action="buy-badge" data-id="' + b.id + '">Получить</button>'
          : '<span class="si-desc">За звание «' + RANKS[b.reqRank].name + '»</span>';
      } else if (b.reqMedal) {
        const ok = profile.medals.includes(b.reqMedal);
        const md = MEDALS.find((m) => m.id === b.reqMedal);
        foot = ok
          ? '<button class="mini-btn buy" data-action="buy-badge" data-id="' + b.id + '">Получить</button>'
          : '<span class="si-desc">За медаль «' + (md ? md.name : b.reqMedal) + '»</span>';
      } else {
        foot = '<button class="mini-btn buy" data-action="buy-badge" data-id="' + b.id + '"' + (profile.tokens < b.price ? " disabled" : "") + ">" + b.price + " 🪙</button>";
      }
      return '<div class="shop-item' + (owned ? " owned" : "") + '"><div class="si-name">' + b.name + '</div><div class="si-desc">' + b.desc + '</div><div class="si-foot">' + foot + "</div></div>";
    }).join("") + "</div></div>";

    shopHtml += '<div class="cabin-sec"><h3>Сундук трофеев <small>' + CHEST_PRICE + ' 🪙</small></h3><div class="chest-box">' +
      '<div class="si-desc">Случайная косметика из коллекции. Если всё собрано — возврат жетонов (60–100).</div>' +
      '<div><button class="mini-btn buy" data-action="open-chest"' + (profile.tokens < CHEST_PRICE ? " disabled" : "") + ">Открыть сундук за " + CHEST_PRICE + ' 🪙</button></div>' +
      (lastChestMsg ? '<div class="chest-msg">' + lastChestMsg + "</div>" : "") + "</div></div>";
    tabShop.innerHTML = shopHtml;

    const bestMap = loadBest();
    let recHtml = '<div class="cabin-sec"><h3>Рекорды по сложностям</h3><div class="rank-list">' +
      Object.keys(DIFFS).map((d) => '<div class="rank-row"><span>' + DIFFS[d].label + "</span><span>" + (bestMap[d] || 0) + " очк.</span></div>").join("") + "</div></div>";
    recHtml += '<div class="cabin-sec"><h3>Послужной список</h3><div class="rank-list">' +
      '<div class="rank-row"><span>Всего очков</span><span>' + profile.totalScore + "</span></div>" +
      '<div class="rank-row"><span>Вылетов проведено</span><span>' + profile.battles + "</span></div>" +
      '<div class="rank-row"><span>Серия вылетов с попаданиями</span><span>' + profile.streak + "</span></div>" +
      '<div class="rank-row"><span>Сбито истребителей</span><span>' + profile.kills.fighter + "</span></div>" +
      '<div class="rank-row"><span>Сбито дирижаблей</span><span>' + profile.kills.airship + "</span></div>" +
      '<div class="rank-row"><span>Сбито бомбардировщиков</span><span>' + profile.kills.bomber + "</span></div>" +
      '<div class="rank-row"><span>Открыто сундуков</span><span>' + profile.chests + "</span></div>" +
      "</div></div>";
    tabRecords.innerHTML = recHtml;
  }

  function setCabinTab(tab) {
    tabBtns.forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    tabRanks.classList.toggle("hidden", tab !== "ranks");
    tabShop.classList.toggle("hidden", tab !== "shop");
    tabRecords.classList.toggle("hidden", tab !== "records");
    const bodies = { ranks: tabRanks, shop: tabShop, records: tabRecords };
    if (bodies[tab]) bodies[tab].scrollTop = 0;
  }

  function openCabin(tab) {
    Sfx.click();
    renderCabin();
    setCabinTab(tab || "ranks");
    cabinOverlay.classList.remove("hidden");
  }

  function closeCabin() {
    cabinOverlay.classList.add("hidden");
    updateHud();
  }

  function resetAllProgress() {
    if (!window.confirm("Сбросить прогресс, награды, коллекцию и рекорды?")) return;
    try {
      localStorage.removeItem(PROFILE_KEY);
      localStorage.removeItem(BEST_KEY);
    } catch (e) {}
    profile = defaultProfile();
    lastChestMsg = "";
    saveProfile();
    renderCabin();
    updateHud();
  }

  /* ================= HUD ================= */
  function buildPips() {
    const cfg = DIFFS[state.difficulty];
    pipsEl.innerHTML = "";
    for (let i = 0; i < cfg.ammo; i++) {
      const s = document.createElement("span");
      s.className = "pip" + (i < state.ammo ? " on" : "");
      pipsEl.appendChild(s);
    }
  }

  function updateHud() {
    scoreEl.textContent = state.score;
    shotsEl.textContent = state.shots;
    hitsEl.textContent = state.hits;
    bestEl.textContent = loadBest()[state.difficulty] || 0;
    const cfg = DIFFS[state.difficulty];
    ammoTextEl.textContent = state.ammo + " / " + cfg.ammo;
    ammoBox.classList.toggle("low", state.ammo <= Math.ceil(cfg.ammo * 0.25));
    buildPips();
    fireBtn.disabled = !(state.mode === "playing" && state.ammo > 0);
    pauseBtn.disabled = !(state.mode === "playing" || state.mode === "paused");
    stopBtn.disabled = !(state.mode === "playing" || state.mode === "paused");
    const muted = Sfx.isMuted();
    soundBtn.textContent = muted ? "🔇" : "🔊";
    soundBtn.title = muted ? "Включить звук" : "Выключить звук";
    soundBtn.setAttribute("aria-label", muted ? "Включить звук" : "Выключить звук");
    updateCareerHud();
  }

  function setOverlay(el) {
    startOverlay.classList.toggle("hidden", el !== startOverlay);
    pauseOverlay.classList.toggle("hidden", el !== pauseOverlay);
    overOverlay.classList.toggle("hidden", el !== overOverlay);
  }

  function blurActive() {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  /* ================= Поток игры ================= */
  function resetWorld() {
    targets = []; torpedoes = []; explosions = []; particles = []; smokes = []; texts = []; rings = []; splashes = [];
    aim = { x: W / 2, y: 210 };
    pointerAim = null;
    keys.left = keys.right = keys.up = keys.down = false;
    fireCooldown = 0; spawnTimer = 0.9; endDelay = -1; sonarTimer = 0; shake = 0; flash = 0;
    battle = newBattleState();
  }

  function showStart() {
    resetWorld();
    state.mode = "idle";
    state.score = 0; state.shots = 0; state.hits = 0;
    state.ammo = DIFFS[state.difficulty].ammo;
    diffBtns.forEach((b) => b.classList.toggle("active", b.dataset.diff === state.difficulty));
    setOverlay(startOverlay);
    Sfx.setAmbient(0.3);
    updateHud();
    blurActive();
  }

  function newGame(difficulty) {
    state.difficulty = difficulty || state.difficulty;
    resetWorld();
    const cfg = DIFFS[state.difficulty];
    state.score = 0; state.shots = 0; state.hits = 0; state.ammo = cfg.ammo;
    state.mode = "playing";
    spawnTimer = 0.9;
    sonarTimer = rand(7, 12);
    setOverlay(null);
    spawnTarget(true);
    spawnTarget(true);
    Sfx.ensure();
    Sfx.setAmbient(0.55);
    Sfx.sonar();
    updateHud();
    blurActive();
  }

  function pauseGame() {
    if (state.mode !== "playing") return;
    state.mode = "paused";
    keys.left = keys.right = keys.up = keys.down = false;
    setOverlay(pauseOverlay);
    Sfx.setAmbient(0.14);
    Sfx.pauseBlip();
    updateHud();
  }

  function resumeGame() {
    if (state.mode !== "paused") return;
    state.mode = "playing";
    last = performance.now();
    setOverlay(null);
    Sfx.setAmbient(0.55);
    Sfx.resumeBlip();
    updateHud();
    blurActive();
  }

  function togglePause() {
    if (state.mode === "playing") pauseGame();
    else if (state.mode === "paused") resumeGame();
  }

  function finish(reason) {
    if (state.mode !== "playing" && state.mode !== "paused") return;
    state.mode = "over";
    torpedoes = [];
    keys.left = keys.right = keys.up = keys.down = false;
    const bestMap = loadBest();
    const prev = bestMap[state.difficulty] || 0;
    const record = state.score > prev;
    if (record) { bestMap[state.difficulty] = state.score; saveBest(bestMap); }
    overEmoji.textContent = reason === "stop" ? "⏹️" : "🌊";
    overTitle.textContent = reason === "stop" ? "Вылет прерван" : "Боекомплект исчерпан";
    overStats.innerHTML = "Очки: <b>" + state.score + "</b> · Выстрелов: " + state.shots + " · Сбито: " + state.hits;
    overRecord.textContent = record && state.score > 0
      ? "🏆 Новый рекорд (" + DIFFS[state.difficulty].label + ")!"
      : "Рекорд (" + DIFFS[state.difficulty].label + "): " + Math.max(prev, state.score);
    const reward = state.shots > 0
      ? applyBattleRewards(record && state.score > 0, record && state.difficulty === "hard" && state.score > 0)
      : null;
    rewardBlock.innerHTML = buildRewardHtml(reward);
    setOverlay(overOverlay);
    Sfx.setAmbient(0.12);
    Sfx.finish(record && state.score > 0);
    updateHud();
    blurActive();
  }

  /* ================= Цели ================= */
  function aliveCount() {
    let n = 0;
    for (const t of targets) if (!t.dead) n++;
    return n;
  }

  function spawnTarget(initial) {
    const cfg = DIFFS[state.difficulty];
    if (aliveCount() >= cfg.maxTargets) return;
    const r = Math.random();
    const type = r < 0.4 ? "fighter" : r < 0.73 ? "airship" : "bomber";
    const laneIdx = Math.floor(Math.random() * LANES.length);
    const lane = LANES[laneIdx], td = SHIP_TYPES[type];
    const h = lane.h * td.hScale;
    const w = h * (td.crop.w / td.crop.h);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const speed = td.speed * cfg.speedMul * (0.62 + 0.38 * (w / 190));
    const x = initial ? rand(30, W - w - 30) : (dir > 0 ? -w - 20 : W + 20);
    const baseY = lane.y + rand(-6, 6);
    targets.push({
      type, w, h, x, baseY, y: baseY, lane: laneIdx,
      vx: dir * speed, dir,
      phase: rand(0, 6.28), bob: 1.2 + laneIdx * 1.2,
      dead: false, sinkT: 0, drop: 0, rot: 0, alpha: 1
    });
  }

  function updateTargetsMotion(dt) {
    for (let i = targets.length - 1; i >= 0; i--) {
      const t = targets[i];
      if (!t.dead) {
        t.x += t.vx * dt;
        t.y = t.baseY + Math.sin(time * 1.6 + t.phase) * t.bob;
        if ((t.vx < 0 && t.x + t.w < -60) || (t.vx > 0 && t.x > W + 60)) targets.splice(i, 1);
      } else {
        t.sinkT += dt;
        t.x += t.vx * 0.35 * dt;
        t.drop = Math.min(t.h * 1.1, t.sinkT * t.h * 0.85);
        t.rot = Math.min(0.16, t.sinkT * 0.12) * (t.dir > 0 ? 1 : -1);
        t.alpha = t.sinkT < 0.45 ? 1 : Math.max(0, 1 - (t.sinkT - 0.45) / 1.15);
        if (t.sinkT > 1.7) targets.splice(i, 1);
      }
    }
  }

  /* ================= Выстрел ================= */
  function fire() {
    if (state.mode !== "playing") return;
    if (state.ammo <= 0 || fireCooldown > 0) return;
    const cfg = DIFFS[state.difficulty];
    state.ammo--;
    state.shots++;
    fireCooldown = 0.22;
    torpedoes.push({ x: aim.x, y: aim.y, t: 0, T: cfg.travel, last: state.ammo === 0 });
    Sfx.fire();
    if (state.ammo > 0 && state.ammo <= Math.ceil(cfg.ammo * 0.25)) Sfx.lowAmmo();
    updateHud();
  }

  function resolveTorpedo(tp) {
    const cfg = DIFFS[state.difficulty];
    let hit = null, bestDist = Infinity;
    for (const t of targets) {
      if (t.dead) continue;
      const pad = cfg.hitPad;
      if (tp.x >= t.x - pad && tp.x <= t.x + t.w + pad && tp.y >= t.y - t.h - pad && tp.y <= t.y + pad) {
        const d = Math.hypot(tp.x - (t.x + t.w / 2), tp.y - (t.y - t.h / 2));
        if (d < bestDist) { bestDist = d; hit = t; }
      }
    }
    if (hit) hitTarget(hit, tp); else missShot(tp.x, tp.y);
  }

  function hitTarget(t, tp) {
    const cfg = DIFFS[state.difficulty];
    t.dead = true;
    t.sinkT = 0;
    state.hits++;
    battle.streak++;
    if (battle.streak > battle.bestStreak) battle.bestStreak = battle.streak;
    battle.hitTimes.push(battle.time);
    battle.kills[t.type] = (battle.kills[t.type] || 0) + 1;
    if (t.lane === 0) battle.sniper = true;
    if (tp && tp.last) battle.lastTorpHit = true;
    const points = Math.round(SHIP_TYPES[t.type].points * cfg.pointsMul / 10) * 10;
    state.score += points;

    const cx = t.x + t.w / 2, wy = t.y;
    const cy = wy - t.h * 0.45;

    explosions.push({ x: cx, y: cy, size: Math.max(120, t.w * 1.18), t: 0, life: 1.0, delay: 0, rot: rand(-0.25, 0.25) });
    explosions.push({ x: cx + rand(-t.w * 0.25, t.w * 0.25), y: wy - t.h * 0.22, size: Math.max(80, t.w * 0.72), t: 0, life: 0.85, delay: 0.15, rot: rand(-0.5, 0.5) });
    flash = Math.min(0.32, flash + 0.22);
    shake = Math.min(13, shake + 8 + t.w * 0.015);
    texts.push({ x: cx, y: cy - 34, text: "+" + points, t: 0, life: 1.15 });

    for (let i = 0; i < 16; i++) {
      smokes.push({
        x: cx + rand(-t.w * 0.3, t.w * 0.3), y: wy - t.h * rand(0.2, 0.8),
        vx: rand(-16, 16), vy: rand(-36, -10),
        r: rand(10, 22) + t.w * 0.05, grow: rand(8, 22), t: 0, life: rand(1.6, 2.8)
      });
    }
    for (let i = 0; i < 28; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(60, 260) * (0.6 + t.w / 260);
      particles.push({
        kind: "ember", x: cx + rand(-t.w * 0.2, t.w * 0.2), y: cy + rand(-t.h * 0.2, t.h * 0.25),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 140, drag: 0.8,
        t: 0, life: rand(0.45, 1.1), size: rand(1.4, 3.2)
      });
    }
    splashes.push({ x: cx, y: wy, h: 4, w: 2, t: 0, life: 0.01 });
    smokes.push({ x: cx, y: cy, vx: rand(-8, 8), vy: rand(-52, -26), r: t.w * 0.16, grow: rand(26, 44), t: 0, life: 2.0 });
    smokes.push({ x: cx + rand(-t.w * 0.2, t.w * 0.2), y: cy - rand(0, t.h * 0.25), vx: rand(-10, 10), vy: rand(-66, -32), r: t.w * 0.12, grow: rand(22, 38), t: 0, life: 2.3 });
    for (let i = 0; i < 34; i++) {
      const a = -Math.PI / 2 + rand(-0.75, 0.75), sp = rand(120, 420);
      particles.push({
        kind: "drop", x: cx + rand(-t.w * 0.35, t.w * 0.35), y: wy + rand(-2, 4),
        vx: Math.cos(a) * sp * 0.55, vy: Math.sin(a) * sp, g: 620, drag: 0.3,
        t: 0, life: rand(0.55, 1.15), size: rand(1.2, 3.4)
      });
    }
    rings.push({ x: cx, y: wy, r0: t.w * 0.25, r1: t.w * 0.85, t: 0, life: 0.8 });
    Sfx.hit(t.w);
    updateHud();
  }

  function missShot(x, y) {
    rings.push({ x, y, r0: 8, r1: 52, t: 0, life: 0.6 });
    smokes.push({ x, y, vx: rand(-6, 6), vy: rand(-14, -5), r: 5, grow: rand(12, 22), t: 0, life: 0.75 });
    battle.streak = 0;
    Sfx.miss();
    for (let i = 0; i < 18; i++) {
      const a = -Math.PI / 2 + rand(-0.8, 0.8), sp = rand(90, 260);
      particles.push({
        kind: "drop", x: x + rand(-8, 8), y: y + rand(-2, 3),
        vx: Math.cos(a) * sp * 0.55, vy: Math.sin(a) * sp, g: 580, drag: 0.3,
        t: 0, life: rand(0.4, 0.8), size: rand(1.2, 2.8)
      });
    }
  }

  /* ================= Эффекты ================= */
  function updateEffects(dt) {
    if (flash > 0) flash = Math.max(0, flash - dt * 1.6);
    if (shake > 0) shake = Math.max(0, shake - dt * 22);
    for (let i = explosions.length - 1; i >= 0; i--) {
      const e = explosions[i];
      e.t += dt;
      if (e.t >= e.delay + e.life) explosions.splice(i, 1);
    }
    for (let i = smokes.length - 1; i >= 0; i--) {
      const s = smokes[i];
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy *= (1 - 0.35 * dt);
      if (s.t >= s.life) smokes.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.g || 0) * dt;
      p.vx *= (1 - (p.drag || 0) * dt);
      if (p.t >= p.life) particles.splice(i, 1);
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const q = texts[i];
      q.t += dt; q.y -= 26 * dt;
      if (q.t >= q.life) texts.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].t += dt;
      if (rings[i].t >= rings[i].life) rings.splice(i, 1);
    }
    for (let i = splashes.length - 1; i >= 0; i--) {
      splashes[i].t += dt;
      if (splashes[i].t >= splashes[i].life) splashes.splice(i, 1);
    }
  }

  function updateGameplay(dt) {
    const cfg = DIFFS[state.difficulty];
    battle.time += dt;
    if (fireCooldown > 0) fireCooldown -= dt;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = rand(cfg.spawnMin, cfg.spawnMax);
      spawnTarget(false);
    }

    sonarTimer -= dt;
    if (sonarTimer <= 0) {
      sonarTimer = rand(8, 13);
      Sfx.sonar();
    }

    for (let i = torpedoes.length - 1; i >= 0; i--) {
      const tp = torpedoes[i];
      tp.t += dt;
      if (tp.t >= tp.T) {
        resolveTorpedo(tp);
        torpedoes.splice(i, 1);
      }
    }

    if (state.ammo === 0 && torpedoes.length === 0) {
      if (endDelay < 0) endDelay = 1.0;
      else {
        endDelay -= dt;
        if (endDelay <= 0) finish("ammo");
      }
    }
  }

  function updateAim(dt) {
    const anyKey = keys.left || keys.right || keys.up || keys.down;
    if (anyKey) {
      pointerAim = null;
      const sp = 430 * dt;
      if (keys.left) aim.x -= sp;
      if (keys.right) aim.x += sp;
      if (keys.up) aim.y -= sp;
      if (keys.down) aim.y += sp;
    } else if (pointerAim) {
      const k = Math.min(1, dt * 17);
      aim.x += (pointerAim.x - aim.x) * k;
      aim.y += (pointerAim.y - aim.y) * k;
    }
    aim.x = clamp(aim.x, 44, W - 44);
    aim.y = clamp(aim.y, 86, 296);
  }

  function update(dt) {
    time += dt;
    updateEffects(dt);
    updateTargetsMotion(dt);
    if (state.mode === "playing") {
      updateAim(dt);
      updateGameplay(dt);
    }
  }

  /* ================= Отрисовка ================= */
  function themeFilter() {
    switch (profile.equipped.theme) {
      case "night": return "brightness(0.55) saturate(0.8) hue-rotate(190deg)";
      case "storm": return "saturate(0.3) brightness(0.72) contrast(1.08)";
      case "aurora": return "brightness(0.82) saturate(1.2) hue-rotate(140deg)";
      case "crimson": return "hue-rotate(-30deg) saturate(1.6) brightness(0.88) contrast(1.06)";
      default: return "none";
    }
  }

  function drawSky() {
    if (assets.sky && IMG.sky.naturalWidth) {
      const s = Math.max((W * 1.12) / IMG.sky.naturalWidth, (H * 1.12) / IMG.sky.naturalHeight);
      const dw = IMG.sky.naturalWidth * s, dh = IMG.sky.naturalHeight * s;
      ctx.save();
      ctx.filter = themeFilter();
      ctx.drawImage(IMG.sky, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1f4f96");
      sky.addColorStop(0.42, "#e39a4a");
      sky.addColorStop(0.62, "#ffe3ae");
      sky.addColorStop(1, "#d98a48");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      const sun = ctx.createRadialGradient(230, 230, 4, 230, 230, 150);
      sun.addColorStop(0, "rgba(255,240,200,.95)"); sun.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = sun; ctx.fillRect(60, 60, 360, 340);
      for (let i = 0; i < 22; i++) {
        const y = 250 + i * 14;
        ctx.fillStyle = "rgba(255,235,205," + (0.16 - i * 0.006) + ")";
        ctx.beginPath();
        ctx.ellipse(W * 0.5 + Math.sin(i * 1.7) * 260, y, 180 + i * 22, 16 + i * 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // лёгкое затемнение сверху и снизу для контраста
    const top = ctx.createLinearGradient(0, 0, 0, 90);
    top.addColorStop(0, "rgba(4,10,22,.32)"); top.addColorStop(1, "rgba(4,10,22,0)");
    ctx.fillStyle = top; ctx.fillRect(0, 0, W, 90);

    // тематические тонировки
    const th = profile.equipped.theme;
    if (th === "night") {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(8,20,60,.34)"); g.addColorStop(1, "rgba(4,12,40,.22)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } else if (th === "storm") {
      ctx.fillStyle = "rgba(38,48,64,.28)"; ctx.fillRect(0, 0, W, H);
    } else if (th === "crimson") {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(120,18,18,.22)"); g.addColorStop(0.55, "rgba(180,40,20,.08)"); g.addColorStop(1, "rgba(80,10,15,.18)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } else if (th === "aurora") {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const g = ctx.createLinearGradient(0, 40, W, 260);
      g.addColorStop(0, "rgba(60,255,170,0)");
      g.addColorStop(0.3, "rgba(60,255,170,.24)");
      g.addColorStop(0.65, "rgba(130,120,255,.2)");
      g.addColorStop(1, "rgba(60,255,170,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 330);
      ctx.restore();
    }
  }

  function drawWeather() {
    if (profile.equipped.theme !== "storm") return;
    ctx.save();
    ctx.strokeStyle = "rgba(200,220,235,.22)";
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 70; i++) {
      const span = W + 80;
      const x = (((i * 137.5 + 900 - time * 240) % span) + span) % span - 40;
      const y = ((i * 91.3 + time * 520) % (H + 60)) - 30;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 18);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWake(t, x, wy) {
    // инверсионный след за хвостом самолёта
    const cy = wy - t.h * 0.46;
    const back = t.dir > 0 ? -1 : 1;
    const tailX = t.dir > 0 ? x + t.w * 0.04 : x + t.w * 0.96;
    const len = t.w * 0.95;
    ctx.save();
    const g = ctx.createLinearGradient(tailX, 0, tailX + back * len, 0);
    g.addColorStop(0, "rgba(242,249,255,.42)");
    g.addColorStop(0.4, "rgba(242,249,255,.18)");
    g.addColorStop(1, "rgba(242,249,255,0)");
    ctx.fillStyle = g;
    const hh = Math.max(1.2, t.h * 0.055);
    ctx.beginPath();
    ctx.moveTo(tailX, cy - hh);
    ctx.lineTo(tailX + back * len, cy - t.h * 0.11);
    ctx.lineTo(tailX + back * len, cy + t.h * 0.05);
    ctx.lineTo(tailX, cy + hh);
    ctx.closePath();
    ctx.fill();
    // лёгкий дымок двигателя
    ctx.fillStyle = "rgba(235,240,245,.16)";
    ctx.beginPath();
    ctx.ellipse(tailX + back * t.w * 0.10, cy - t.h * 0.02, t.w * 0.10, Math.max(1.5, t.h * 0.045), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFallbackShip(t, dx, dy, dw, dh) {
    ctx.fillStyle = "#05080f";
    ctx.beginPath();
    ctx.moveTo(dx, dy + dh * 0.72);
    ctx.lineTo(dx + dw * 0.06, dy + dh);
    ctx.lineTo(dx + dw * 0.94, dy + dh);
    ctx.lineTo(dx + dw, dy + dh * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(dx + dw * 0.3, dy + dh * 0.3, dw * 0.22, dh * 0.45);
    ctx.fillRect(dx + dw * 0.46, dy + dh * 0.12, dw * 0.04, dh * 0.62);
    ctx.fillRect(dx + dw * 0.62, dy + dh * 0.42, dw * 0.14, dh * 0.32);
  }

  function drawShipSprite(t, dx, dy, dw, dh) {
    const td = SHIP_TYPES[t.type];
    const flip = t.dir > 0;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    if (assets.planes && IMG.planes.naturalWidth) {
      if (flip) {
        ctx.translate(dx + dw, dy);
        ctx.scale(-1, 1);
        ctx.drawImage(IMG.planes, td.crop.x, td.crop.y, td.crop.w, td.crop.h, 0, 0, dw, dh);
      } else {
        ctx.drawImage(IMG.planes, td.crop.x, td.crop.y, td.crop.w, td.crop.h, dx, dy, dw, dh);
      }
    } else {
      if (flip) { ctx.translate(dx + dw, dy); ctx.scale(-1, 1); drawFallbackShip(t, 0, 0, dw, dh); }
      else drawFallbackShip(t, dx, dy, dw, dh);
    }
    ctx.restore();
  }

  function drawTargets() {
    const sorted = targets.slice().sort((a, b) => a.baseY - b.baseY);
    for (const t of sorted) {
      if (!t.dead) {
        drawWake(t, t.x, t.y);
        drawShipSprite(t, t.x, t.y - t.h, t.w, t.h);
      } else {
        ctx.save();
        ctx.translate(t.x + t.w / 2, t.y + t.drop);
        ctx.rotate(t.rot);
        ctx.globalAlpha = Math.max(0, t.alpha);
        drawShipSprite(t, -t.w / 2, -t.h, t.w, t.h);
        ctx.restore();
      }
    }
  }

  function drawWorldFx() {
    // дым
    for (const s of smokes) {
      const k = s.t / s.life;
      const a = 0.5 * (1 - k) * Math.min(1, k * 8);
      if (a <= 0) continue;
      const r = s.r + s.grow * k;
      ctx.fillStyle = "rgba(26,24,28," + a.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
    }
    // круги на воде
    for (const r of rings) {
      const k = r.t / r.life;
      const rr = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - k, 2));
      ctx.strokeStyle = "rgba(215,242,255," + ((1 - k) * 0.6).toFixed(3) + ")";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, rr, rr * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // водяные столбы
    for (const s of splashes) {
      const k = s.t / s.life;
      const hh = s.h * Math.sin(Math.PI * Math.min(1, k * 1.05));
      if (hh <= 1) continue;
      const alpha = (1 - k * 0.8) * 0.62;
      const g = ctx.createLinearGradient(0, s.y, 0, s.y - hh);
      g.addColorStop(0, "rgba(225,244,255," + (alpha * 0.7).toFixed(3) + ")");
      g.addColorStop(0.55, "rgba(240,251,255," + alpha.toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,255,255,0)");
      const bw = s.w * (1 - k * 0.3), tw = s.w * 0.3;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(s.x - bw / 2, s.y);
      ctx.quadraticCurveTo(s.x - tw / 2, s.y - hh * 0.55, s.x - tw / 2, s.y - hh);
      ctx.lineTo(s.x + tw / 2, s.y - hh);
      ctx.quadraticCurveTo(s.x + tw / 2, s.y - hh * 0.55, s.x + bw / 2, s.y);
      ctx.closePath();
      ctx.fill();
    }
    // взрывы
    for (const e of explosions) {
      if (e.t < e.delay) continue;
      const k = (e.t - e.delay) / e.life;
      if (k >= 1) continue;
      const grow = 0.45 + 0.7 * (1 - Math.pow(1 - Math.min(1, k * 3), 3));
      const size = e.size * grow;
      const alpha = k < 0.18 ? k / 0.18 : Math.max(0, 1 - (k - 0.18) / 0.82) ** 1.3;
      if (assets.explosion && IMG.explosion.naturalWidth) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = Math.min(0.95, alpha);
        ctx.translate(e.x, e.y);
        ctx.rotate(e.rot + k * 0.25);
        ctx.drawImage(IMG.explosion, -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, size * 0.5);
        g.addColorStop(0, "rgba(255,250,220," + alpha.toFixed(3) + ")");
        g.addColorStop(0.35, "rgba(255,180,70," + (alpha * 0.9).toFixed(3) + ")");
        g.addColorStop(0.7, "rgba(255,90,30," + (alpha * 0.6).toFixed(3) + ")");
        g.addColorStop(1, "rgba(255,60,20,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(e.x, e.y, size * 0.5, 0, Math.PI * 2); ctx.fill();
      }
      // тёплое свечение
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const gg = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, size * 0.7);
      gg.addColorStop(0, "rgba(255,180,90," + (alpha * 0.22).toFixed(3) + ")");
      gg.addColorStop(1, "rgba(255,150,60,0)");
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(e.x, e.y, size * 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // частицы
    for (const p of particles) {
      const k = p.t / p.life;
      if (k >= 1) continue;
      if (p.kind === "ember") {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = "rgba(255,176,84," + (1 - k).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - k * 0.4), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(228,246,255," + (0.9 * (1 - k * 0.5)).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
    }
    // всплывающие очки
    for (const q of texts) {
      const k = q.t / q.life;
      const a = k < 0.15 ? k / 0.15 : Math.max(0, 1 - (k - 0.15) / 0.85);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a);
      ctx.font = "700 22px 'Inter', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,.55)";
      ctx.strokeText(q.text, q.x, q.y);
      ctx.fillStyle = "#ffd166";
      ctx.fillText(q.text, q.x, q.y);
      ctx.restore();
    }
  }

  function drawOptics() {
    // мягкая виньетка стекла
    const g = ctx.createRadialGradient(W / 2, H * 0.4, 240, W / 2, H * 0.4, 660);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.72, "rgba(0,0,0,0)");
    g.addColorStop(0.9, "rgba(0,0,0,0.26)");
    g.addColorStop(1, "rgba(0,0,0,0.6)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // дуги фонаря кабины
    ctx.save();
    const frameGrad = ctx.createLinearGradient(0, 0, 0, 340);
    frameGrad.addColorStop(0, "#1c2129");
    frameGrad.addColorStop(0.5, "#0d1016");
    frameGrad.addColorStop(1, "#05070b");
    ctx.strokeStyle = frameGrad;
    ctx.lineCap = "round";
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.moveTo(-24, 336);
    ctx.bezierCurveTo(18, 132, 90, 22, 210, -14);
    ctx.lineTo(750, -14);
    ctx.bezierCurveTo(870, 22, 942, 132, 984, 336);
    ctx.stroke();
    // блик на кромке фонаря
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,222,176,.18)";
    ctx.beginPath();
    ctx.moveTo(-2, 318);
    ctx.bezierCurveTo(38, 134, 106, 34, 216, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(962, 318);
    ctx.bezierCurveTo(922, 134, 854, 34, 744, 2);
    ctx.stroke();
    // заклёпки на арке
    ctx.fillStyle = "rgba(185,205,225,.10)";
    for (let i = 0; i < 8; i++) {
      const tt = i / 7;
      const px = 30 + tt * 150 + (i % 2 ? 4 : -2);
      const py = 268 - Math.sin(tt * 1.25) * 230;
      ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(W - px, py, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // фотореалистичная приборная панель
    if (panelReady && panelCanvas) {
      ctx.drawImage(panelCanvas, 0, H - panelH, W, panelH);
      const pg = ctx.createLinearGradient(0, H - panelH, 0, H - panelH + 16);
      pg.addColorStop(0, "rgba(0,0,0,.32)"); pg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = pg; ctx.fillRect(0, H - panelH, W, 16);
    } else {
      const py = H - 170;
      const pg = ctx.createLinearGradient(0, py, 0, H);
      pg.addColorStop(0, "#15181e"); pg.addColorStop(1, "#05070a");
      ctx.fillStyle = pg; ctx.fillRect(0, py, W, 170);
      ctx.strokeStyle = "rgba(255,255,255,.08)"; ctx.lineWidth = 2; ctx.strokeRect(0, py, W, 170);
    }

    // блик на стекле
    ctx.save();
    const gl = ctx.createLinearGradient(0, 0, W * 0.5, H * 0.6);
    gl.addColorStop(0, "rgba(255,255,255,0.06)");
    gl.addColorStop(0.4, "rgba(255,255,255,0)");
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.ellipse(W * 0.28, H * 0.2, 230, 110, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // надписи на стекле
    ctx.save();
    ctx.font = "600 12px Consolas, 'Courier New', monospace";
    ctx.fillStyle = "rgba(170,255,205,0.78)";
    ctx.shadowColor = "rgba(0,0,0,.85)";
    ctx.shadowBlur = 4;
    ctx.fillText("ИСТРЕБИТЕЛЬ · КАБИНА", 30, 34);
    ctx.textAlign = "right";
    ctx.fillText("НЕБО · " + DIFFS[state.difficulty].label.toUpperCase(), W - 30, 34);
    ctx.textAlign = "left";
    const bearing = String(Math.round((aim.x / W) * 180)).padStart(3, "0");
    const alt = Math.round(2200 + (296 - aim.y) * 9);
    const speed = 360 + Math.round(Math.sin(time * 0.7) * 6);
    ctx.fillText("КУРС " + bearing + "°   ВЫСОТА " + alt + " м   СКОРОСТЬ " + speed + " км/ч", 30, H - panelH - 12);
    ctx.restore();
  }

  function drawReticle() {
    const x = aim.x, y = aim.y;
    const cfg = DIFFS[state.difficulty];
    let over = false;
    if (state.mode === "playing") {
      for (const t of targets) {
        if (t.dead) continue;
        const pad = cfg.hitPad;
        if (x >= t.x - pad && x <= t.x + t.w + pad && y >= t.y - t.h - pad && y <= t.y + pad) { over = true; break; }
      }
    }
    const col = over ? "rgba(255,209,102,.95)" : "rgba(150,255,190,.92)";
    const grid = profile.equipped.grid;
    ctx.save();
    ctx.lineCap = "round";

    function line(x1, y1, x2, y2, w) {
      ctx.lineWidth = w + 2;
      ctx.strokeStyle = "rgba(0,0,0,.42)";
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.lineWidth = w;
      ctx.strokeStyle = col;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    function ring(r, w) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(0,0,0,.4)"; ctx.lineWidth = w + 2; ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    }
    function dot(r) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }

    if (grid === "cross") {
      line(x - 120, y, x - 22, y, 2.4);
      line(x + 22, y, x + 120, y, 2.4);
      line(x, y - 100, x, y - 22, 2.4);
      line(x, y + 22, x, y + 100, 2.4);
      const c = 74, b = 14;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        line(x + sx * c, y + sy * c, x + sx * (c - b), y + sy * c, 2);
        line(x + sx * c, y + sy * c, x + sx * c, y + sy * (c - b), 2);
      }
      ring(24, 2);
      dot(2.6);
    } else if (grid === "range") {
      line(x - 190, y, x - 26, y, 1.6);
      line(x + 26, y, x + 190, y, 1.6);
      line(x, y - 80, x, y - 26, 1.6);
      line(x, y + 26, x, y + 80, 1.6);
      for (let i = 1; i <= 8; i++) {
        const d = i * 20;
        const h = i % 4 === 0 ? 10 : 5;
        if (x + d < W - 16) line(x + d, y, x + d, y + h, 1.4);
        if (x - d > 16) line(x - d, y, x - d, y + h, 1.4);
        if (y - d > 40 && i <= 4) line(x, y - d, x + (i % 2 ? 7 : -7), y - d, 1.2);
        if (y + d < H - 26 && i <= 4) line(x, y + d, x + (i % 2 ? 7 : -7), y + d, 1.2);
      }
      ring(13, 1.8);
      dot(2.2);
    } else if (grid === "sonar") {
      ring(26, 1.8);
      ring(54, 1.2);
      ring(84, 1);
      line(x - 100, y, x - 14, y, 1.4);
      line(x + 14, y, x + 100, y, 1.4);
      line(x, y - 100, x, y - 14, 1.4);
      line(x, y + 14, x, y + 100, 1.4);
      const ang = time * 1.15;
      const g = ctx.createLinearGradient(x, y, x + Math.cos(ang) * 84, y + Math.sin(ang) * 84);
      g.addColorStop(0, col); g.addColorStop(1, "rgba(150,255,190,0)");
      ctx.strokeStyle = g; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * 84, y + Math.sin(ang) * 84); ctx.stroke();
      dot(2.8);
    } else {
      const lines = [
        [x - 150, y, x - 24, y], [x + 24, y, x + 150, y],
        [x, y - 120, x, y - 24], [x, y + 24, x, y + 120]
      ];
      ctx.strokeStyle = "rgba(0,0,0,.45)"; ctx.lineWidth = 3.5;
      for (const l of lines) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); }
      ctx.strokeStyle = col; ctx.lineWidth = 1.4;
      for (const l of lines) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); }
      for (let i = 0; i < 5; i++) {
        const d = 24 + i * 21;
        if (x + d < W - 20) { ctx.beginPath(); ctx.moveTo(x + d, y - 5); ctx.lineTo(x + d, y + 5); ctx.stroke(); }
        if (x - d > 20) { ctx.beginPath(); ctx.moveTo(x - d, y - 5); ctx.lineTo(x - d, y + 5); ctx.stroke(); }
        if (y - d > 40) { ctx.beginPath(); ctx.moveTo(x - 5, y - d); ctx.lineTo(x + 5, y - d); ctx.stroke(); }
        if (y + d < H - 30) { ctx.beginPath(); ctx.moveTo(x - 5, y + d); ctx.lineTo(x + 5, y + d); ctx.stroke(); }
      }
      ring(16, 1.5);
      dot(2.2);
    }
    ctx.restore();
  }

  function drawTorpedoMarkers() {
    for (const tp of torpedoes) {
      const k = clamp(tp.t / tp.T, 0, 1);
      const r = 30 - 10 * k;
      ctx.save();
      ctx.strokeStyle = "rgba(255,209,102,.28)";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(tp.x, tp.y, 30, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,209,102,.95)";
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(tp.x, tp.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); ctx.stroke();
      ctx.fillStyle = "rgba(255,209,102,.95)";
      ctx.beginPath(); ctx.arc(tp.x, tp.y, 2.6, 0, Math.PI * 2); ctx.fill();
      // трассеры очереди к точке прицеливания
      ctx.fillStyle = "rgba(255,228,150,.62)";
      for (let i = 0; i < 7; i++) {
        const s = (time * 1.25 + i * 0.16) % 1;
        const bx = W / 2 + (tp.x - W / 2) * s;
        const by = H + 8 + (tp.y - H - 8) * s;
        const r2 = 2 + 2.4 * (1 - s);
        ctx.globalAlpha = 0.55 * Math.sin(Math.PI * s);
        ctx.beginPath(); ctx.arc(bx, by, r2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate(rand(-shake, shake), rand(-shake, shake));

    ctx.save();
    const bx = Math.sin(time * 0.5) * 9 + Math.sin(time * 0.21 + 1) * 5;
    const by = Math.sin(time * 0.85) * 4 + Math.sin(time * 0.33) * 2;
    const rot = Math.sin(time * 0.4) * 0.01;
    ctx.translate(W / 2 + bx, H / 2 + by);
    ctx.rotate(rot);
    ctx.translate(-W / 2, -H / 2);
    drawSky();
    drawTargets();
    drawWorldFx();
    ctx.restore();

    drawWeather();
    drawOptics();
    drawReticle();
    drawTorpedoMarkers();

    if (flash > 0) {
      ctx.fillStyle = "rgba(255,236,190," + Math.min(0.55, flash).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (state.mode !== "paused") update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  /* ================= Ввод ================= */
  function pointerPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - r.left) / r.width) * W, 44, W - 44),
      y: clamp(((e.clientY - r.top) / r.height) * H, 86, 296)
    };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state.mode !== "playing") return;
    const p = pointerPos(e);
    aim.x = p.x; aim.y = p.y;
    pointerAim = p;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* не критично */ }
    e.preventDefault();
    if (e.pointerType === "mouse") fire();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (state.mode !== "playing") return;
    if (e.pointerType === "mouse" || e.buttons) {
      pointerAim = pointerPos(e);
    }
  });

  canvas.addEventListener("pointerup", () => { /* прицел остаётся на месте */ });
  canvas.addEventListener("pointercancel", () => {});

  fireBtn.addEventListener("click", fire);
  soundBtn.addEventListener("click", () => {
    Sfx.ensure();
    Sfx.toggleMute();
    if (!Sfx.isMuted()) Sfx.click();
    updateHud();
  });
  pauseBtn.addEventListener("click", togglePause);
  stopBtn.addEventListener("click", () => { if (state.mode === "playing" || state.mode === "paused") finish("stop"); });
  pauseStopBtn.addEventListener("click", () => finish("stop"));

  startBtn.addEventListener("click", () => newGame(state.difficulty));
  againBtn.addEventListener("click", () => newGame(state.difficulty));
  menuBtn.addEventListener("click", () => { Sfx.click(); showStart(); });
  resumeBtn.addEventListener("click", resumeGame);

  startCabinBtn.addEventListener("click", () => openCabin("ranks"));
  cabinBtn.addEventListener("click", () => openCabin("ranks"));
  cabinCloseBtn.addEventListener("click", closeCabin);
  cabinDoneBtn.addEventListener("click", closeCabin);
  resetBtn.addEventListener("click", resetAllProgress);
  tabBtns.forEach((b) => b.addEventListener("click", () => { Sfx.click(); setCabinTab(b.dataset.tab); }));
  cabinOverlay.addEventListener("click", (e) => {
    if (e.target === cabinOverlay) { closeCabin(); return; }
    const btn = e.target.closest("[data-action]");
    if (!btn || btn.disabled) return;
    const act = btn.dataset.action, id = btn.dataset.id;
    if (act === "buy-grid") buyItem("grid", id);
    else if (act === "equip-grid") equipItem("grid", id);
    else if (act === "buy-theme") buyItem("theme", id);
    else if (act === "equip-theme") equipItem("theme", id);
    else if (act === "buy-badge") buyItem("badge", id);
    else if (act === "buy-bundle-grid") buyBundle("grid");
    else if (act === "buy-bundle-theme") buyBundle("theme");
    else if (act === "open-chest") openChest();
  });

  diffBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      Sfx.click();
      state.difficulty = btn.dataset.diff;
      diffBtns.forEach((b) => b.classList.toggle("active", b === btn));
      if (state.mode === "idle") {
        state.ammo = DIFFS[state.difficulty].ammo;
        updateHud();
      }
    });
  });

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (!cabinOverlay.classList.contains("hidden")) {
      if (k === "escape") { e.preventDefault(); closeCabin(); }
      return;
    }
    if (k === "p" || k === "з" || k === "escape") { e.preventDefault(); togglePause(); return; }

    if (k === " " || k === "enter") {
      const active = document.activeElement;
      if (active && active.tagName === "BUTTON") return;
      if (e.repeat) { e.preventDefault(); return; }
      e.preventDefault();
      if (state.mode === "playing") fire();
      else if (state.mode === "idle") newGame(state.difficulty);
      else if (state.mode === "paused") resumeGame();
      else if (state.mode === "over") newGame(state.difficulty);
      return;
    }

    if (state.mode !== "playing") return;
    if (k === "arrowleft" || k === "a" || k === "ф") { keys.left = true; e.preventDefault(); }
    if (k === "arrowright" || k === "d" || k === "в") { keys.right = true; e.preventDefault(); }
    if (k === "arrowup" || k === "w" || k === "ц") { keys.up = true; e.preventDefault(); }
    if (k === "arrowdown" || k === "s" || k === "ы") { keys.down = true; e.preventDefault(); }
  });

  window.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (k === "arrowleft" || k === "a" || k === "ф") keys.left = false;
    if (k === "arrowright" || k === "d" || k === "в") keys.right = false;
    if (k === "arrowup" || k === "w" || k === "ц") keys.up = false;
    if (k === "arrowdown" || k === "s" || k === "ы") keys.down = false;
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.mode === "playing") pauseGame();
  });

  /* ================= Init ================= */
  loadAssets();
  state.ammo = DIFFS[state.difficulty].ammo;
  updateHud();
  requestAnimationFrame(loop);
})();
