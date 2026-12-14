(function () {
  const STORAGE_KEY = "weight-tracker-v1";
  const THEME_KEY = "weight-tracker-theme";
  const TRIAL = window.WT_TRIAL || null;
  const els = {
    setupForm: document.getElementById("setup-form"),
    setupStatus: document.getElementById("setup-status"),
    entryDate: document.getElementById("entry-date"),
    entryWeight: document.getElementById("entry-weight"),
    entryNote: document.getElementById("entry-note"),
    entryStatus: document.getElementById("entry-status"),
    addBtn: document.getElementById("add-btn"),
    printBtn: document.getElementById("print-btn"),
    resetBtn: document.getElementById("reset-btn"),
    summary: document.getElementById("summary"),
    history: document.getElementById("history"),
    weightChart: document.getElementById("weight-chart"),
    bmiChart: document.getElementById("bmi-chart"),
    workspace: document.getElementById("workspace"),
    trialBanner: document.getElementById("trial-banner"),
    trialLock: document.getElementById("trial-lock"),
    ctaBanner: document.getElementById("cta-banner")
  };

  let rangeFilter = "all";

  function getTrialState() {
    if (!TRIAL || !TRIAL.days) return null;
    const key = TRIAL.key || "wt-trial-start-v1";
    let startedAt = localStorage.getItem(key);
    if (!startedAt) {
      startedAt = new Date().toISOString();
      localStorage.setItem(key, startedAt);
    }
    const start = new Date(startedAt);
    const usedDays = Math.floor((Date.now() - start.getTime()) / 86400000);
    const left = Math.max(0, TRIAL.days - usedDays);
    const endsAt = new Date(start.getTime() + TRIAL.days * 86400000);
    return {
      left: left,
      expired: left <= 0,
      endsAt: endsAt.toLocaleDateString("ru-RU"),
      codeword: TRIAL.codeword || "трекер"
    };
  }

  function renderTrial() {
    const trial = getTrialState();
    if (els.ctaBanner) els.ctaBanner.hidden = true;
    if (!trial) {
      if (els.trialBanner) els.trialBanner.hidden = true;
      if (els.trialLock) els.trialLock.hidden = true;
      return { expired: false };
    }
    if (els.trialBanner) {
      els.trialBanner.hidden = false;
      els.trialBanner.innerHTML = trial.expired
        ? "<strong>Триал завершён.</strong> Бесплатный доступ на " + TRIAL.days + " дней закончился."
        : "<strong>Триал " + TRIAL.days + " дней.</strong> Осталось <b>" + trial.left + "</b>, до " + trial.endsAt + ". Напишите в сообщения слово <b>" + trial.codeword + "</b>.";
    }
    if (trial.expired) {
      if (els.trialLock) els.trialLock.hidden = false;
      if (els.workspace) els.workspace.hidden = true;
    } else {
      if (els.trialLock) els.trialLock.hidden = true;
      if (els.workspace) els.workspace.hidden = false;
    }
    return trial;
  }

  function ensureTrialActive() {
    const trial = renderTrial();
    return !trial.expired;
  }

  function cssVar(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  function themeColors() {
    return {
      chartBg: cssVar("--chart-bg", "#121821"),
      line: cssVar("--line", "#2b3645"),
      muted: cssVar("--muted", "#9aa8b8"),
      accent: cssVar("--accent", "#6ea8ff"),
      accent2: cssVar("--accent-2", "#7bd7c7")
    };
  }

  function normalizeTheme(theme) {
    return theme === "light" || theme === "dark" || theme === "system" ? theme : "system";
  }

  function applyTheme(theme) {
    const next = normalizeTheme(theme);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
    document.querySelectorAll("[data-theme-choice]").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-theme-choice") === next);
    });
  }

  function initTheme() {
    applyTheme(localStorage.getItem(THEME_KEY) || "system");
    document.querySelectorAll("[data-theme-choice]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyTheme(btn.getAttribute("data-theme-choice"));
        renderCharts(loadState());
      });
    });
    if (window.matchMedia) {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
        if ((localStorage.getItem(THEME_KEY) || "system") === "system") renderCharts(loadState());
      });
    }
  }

  function round(n, d = 1) {
    const m = 10 ** d;
    return Math.round(n * m) / m;
  }

  function todayISO() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function formatDate(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || "";
    const p = iso.split("-");
    return p[2] + "." + p[1] + "." + p[0];
  }

  function loadState() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || { profile: null, entries: [] };
    } catch (_) {
      return { profile: null, entries: [] };
    }
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function calcBmi(weight, heightCm) {
    const h = heightCm / 100;
    return round(weight / (h * h), 1);
  }

  function bmiCategory(bmi) {
    if (bmi < 18) return { key: "criticalLow", label: "ниже 18", tone: "bad" };
    if (bmi < 19) return { key: "low", label: "ниже 19", tone: "warn" };
    if (bmi <= 25) return { key: "ok", label: "в спокойном диапазоне", tone: "good" };
    if (bmi <= 33) return { key: "high", label: "выше 25", tone: "warn" };
    return { key: "criticalHigh", label: "выше 33", tone: "bad" };
  }

  function daysBetween(a, b) {
    const d1 = new Date(a + "T00:00:00").getTime();
    const d2 = new Date(b + "T00:00:00").getTime();
    return Math.max(1, Math.round(Math.abs(d2 - d1) / 86400000));
  }

  function adviceForBmi(bmi) {
    if (bmi < 18) {
      return "Остановите самостоятельные эксперименты с питанием и обратитесь к врачу.";
    }
    if (bmi < 19) {
      return "Лучше притормозить со снижением веса: ешьте достаточно и не усиливайте дефицит калорий.";
    }
    if (bmi > 33) {
      return "Обсудите питание и образ жизни с врачом.";
    }
    if (bmi > 25) {
      return "Имеет смысл пересмотреть питание, сон, движение и повседневные привычки — без резких диет.";
    }
    return "Держите ровный ритм: регулярное питание, сон и посильная активность.";
  }

  function rapidLevel(delta, days) {
    const abs = Math.abs(delta);
    const perWeek = (abs / days) * 7;
    if (perWeek >= 1.5 || abs >= 3) return 2;
    if (perWeek >= 1 || abs >= 2) return 1;
    return 0;
  }

  function adviceForRapidChange(level, direction) {
    if (direction === "down") {
      if (level >= 2) {
        return "Вес снижается слишком быстро: вернитесь к полноценному питанию и обратитесь к врачу, если слабость или головокружение сохраняются.";
      }
      if (level >= 1) {
        return "Снижение быстрее спокойного темпа — притормозите и следите за самочувствием.";
      }
    } else {
      if (level >= 2) {
        return "Вес растёт слишком быстро: пересмотрите питание, сон и нагрузку; при сохранении такого темпа обратитесь к врачу.";
      }
      if (level >= 1) {
        return "Набор заметно быстрее обычных колебаний — пересмотрите рацион и режим дня.";
      }
    }
    return "";
  }

  function friendlyComment(entries, current) {
    const sorted = entries.slice().sort((a, b) => a.date.localeCompare(b.date));
    const prev = sorted.filter((e) => e.date < current.date).pop();
    const weekAgoDate = new Date(current.date + "T00:00:00");
    weekAgoDate.setDate(weekAgoDate.getDate() - 7);
    const weekAgoISO = weekAgoDate.toISOString().slice(0, 10);
    const weekRef = sorted.filter((e) => e.date <= weekAgoISO).pop();
    const deltaDay = prev ? round(current.weight - prev.weight, 1) : 0;
    const deltaWeek = weekRef ? round(current.weight - weekRef.weight, 1) : null;
    const cat = bmiCategory(current.bmi);
    const lines = [];
    lines.push("Индекс Кетле сейчас " + current.bmi + " — " + cat.label + ". " + adviceForBmi(current.bmi));

    if (!prev) {
      lines.push("Это первая запись. Дальше приложение сравнит динамику и подскажет, если темп станет слишком резким.");
      return lines.join(" ");
    }

    const spanDays = daysBetween(prev.date, current.date);
    const dayLevel = Math.abs(deltaDay) < 0.2 ? 0 : rapidLevel(deltaDay, spanDays);
    const dayDir = deltaDay < 0 ? "down" : "up";

    if (Math.abs(deltaDay) < 0.2) {
      lines.push("С прошлой записи вес почти не изменился.");
    } else if (deltaDay > 0) {
      lines.push("С прошлой записи +" + deltaDay + " кг.");
    } else {
      lines.push("С прошлой записи −" + Math.abs(deltaDay) + " кг.");
    }

    let weekLevel = 0;
    let weekDir = "up";
    if (deltaWeek !== null) {
      const weekDays = daysBetween(weekRef.date, current.date);
      weekLevel = Math.abs(deltaWeek) < 0.3 ? 0 : rapidLevel(deltaWeek, weekDays);
      weekDir = deltaWeek < 0 ? "down" : "up";
      if (Math.abs(deltaWeek) < 0.3) {
        lines.push("За неделю линия почти ровная.");
      } else if (deltaWeek < 0) {
        lines.push("За неделю −" + Math.abs(deltaWeek) + " кг.");
      } else {
        lines.push("За неделю +" + deltaWeek + " кг.");
      }
    }

    const bestLevel = Math.max(dayLevel, weekLevel);
    const bestDir = weekLevel >= dayLevel ? weekDir : dayDir;
    const rapid = adviceForRapidChange(bestLevel, bestDir);
    if (rapid) {
      lines.push(rapid);
    } else if (Math.abs(deltaDay) >= 0.2) {
      if (deltaDay > 0) lines.push("Небольшое колебание вверх бывает после соли, стресса или более сытного дня.");
      else lines.push("Спокойное снижение без рывка — более безопасный вариант.");
    }

    return lines.join(" ");
  }

  function filteredEntries(state) {
    const sorted = state.entries.slice().sort((a, b) => a.date.localeCompare(b.date));
    if (rangeFilter === "all") return sorted;
    const days = rangeFilter === "7" ? 7 : 30;
    const from = new Date();
    from.setDate(from.getDate() - days);
    const fromISO = from.toISOString().slice(0, 10);
    return sorted.filter((e) => e.date >= fromISO);
  }


  function renderSummary(state) {
    if (!state.profile || !state.entries.length) {
      els.summary.innerHTML = '<div class="stat"><span>Записей</span><strong>0</strong><em>Добавьте первый вес</em></div><div class="stat"><span>Индекс Кетле</span><strong>—</strong><em>Появится после первой записи</em></div><div class="stat"><span>Динамика</span><strong>—</strong><em>Нужны хотя бы 2 точки</em></div>';
      return;
    }
    const sorted = state.entries.slice().sort((a, b) => a.date.localeCompare(b.date));
    const last = sorted[sorted.length - 1];
    const first = sorted[0];
    const deltaAll = round(last.weight - first.weight, 1);
    const cat = bmiCategory(last.bmi);
    const deltaText = deltaAll === 0 ? "без изменений" : ((deltaAll > 0 ? "+" : "") + deltaAll + " кг с первой записи");
    els.summary.innerHTML = '<div class="stat"><span>Текущий вес</span><strong>' + last.weight + ' кг</strong><em>' + formatDate(last.date) + '</em></div><div class="stat"><span>Индекс Кетле</span><strong>' + last.bmi + '</strong><em class="badge ' + cat.tone + '">' + cat.label + '</em></div><div class="stat"><span>Динамика</span><strong>' + deltaText + '</strong><em>' + sorted.length + ' записей</em></div>';
  }

  function drawChart(canvas, points, color) {
    const colors = themeColors();
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const parent = canvas.parentElement;
    const cssW = Math.max(220, canvas.clientWidth || (parent ? parent.clientWidth : 640) || 640);
    const cssH = Math.max(110, canvas.clientHeight || (parent ? parent.clientHeight - 22 : 160) || 160);
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = colors.chartBg;
    ctx.fillRect(0, 0, cssW, cssH);
    if (!points.length) {
      ctx.fillStyle = colors.muted;
      ctx.font = "12px Segoe UI, Arial";
      ctx.fillText("Пока мало данных для графика", 16, 28);
      return;
    }
    const pad = { l: 40, r: 12, t: 16, b: 32 };
    const w = cssW - pad.l - pad.r;
    const h = cssH - pad.t - pad.b;
    const ys = points.map((p) => p.y);
    let minY = Math.min.apply(null, ys);
    let maxY = Math.max.apply(null, ys);
    if (minY === maxY) { minY -= 1; maxY += 1; }
    const span = maxY - minY;
    minY -= span * 0.1;
    maxY += span * 0.1;
    ctx.strokeStyle = colors.line;
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      const y = pad.t + (h / 3) * i;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(pad.l + w, y);
      ctx.stroke();
    }
    ctx.fillStyle = colors.muted;
    ctx.font = "12px Segoe UI, Arial";
    ctx.fillText(String(round(maxY, 1)), 8, pad.t + 4);
    ctx.fillText(String(round(minY, 1)), 8, pad.t + h);
    const xy = points.map((p, i) => {
      const x = pad.l + (points.length === 1 ? w / 2 : (w * i) / (points.length - 1));
      const y = pad.t + h - ((p.y - minY) / (maxY - minY)) * h;
      return { x: x, y: y, label: formatDate(p.label) };
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    xy.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    xy.forEach((p) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = colors.muted;
    const step = Math.max(1, Math.ceil(xy.length / 5));
    xy.forEach((p, i) => {
      if (i % step !== 0 && i !== xy.length - 1) return;
      const tw = ctx.measureText(p.label).width;
      ctx.fillText(p.label, Math.max(pad.l, Math.min(p.x - tw / 2, cssW - pad.r - tw)), cssH - 12);
    });
  }


  function renderCharts(state) {
    const colors = themeColors();
    const entries = filteredEntries(state);
    drawChart(els.weightChart, entries.map((e) => ({ y: e.weight, label: e.date })), colors.accent);
    drawChart(els.bmiChart, entries.map((e) => ({ y: e.bmi, label: e.date })), colors.accent2);
  }

  function renderHistory(state) {
    const entries = filteredEntries(state).slice().reverse();
    if (!entries.length) {
      els.history.innerHTML = '<p class="muted">Пока пусто. Добавьте первую запись веса.</p>';
      return;
    }
    els.history.innerHTML = '<table class="history-table"><thead><tr><th>Дата</th><th>Вес</th><th>Кетле</th><th>Комментарий</th><th></th></tr></thead><tbody>' +
      entries.map((e) => {
        const cat = bmiCategory(e.bmi);
        return '<tr><td>' + formatDate(e.date) + '</td><td>' + e.weight + ' кг</td><td><span class="badge ' + cat.tone + '">' + e.bmi + '</span></td><td class="comment">' + e.comment + (e.note ? '<br><span class="muted">' + e.note + '</span>' : '') + '</td><td><button class="danger" data-del="' + e.id + '">Удалить</button></td></tr>';
      }).join("") +
      '</tbody></table>';
  }

  function fillSetup(profile) {
    if (!profile) return;
    els.setupForm.name.value = profile.name || "";
    els.setupForm.sex.value = profile.sex || "female";
    els.setupForm.age.value = profile.age || 32;
    els.setupForm.height.value = profile.height || 168;
  }

  function renderAll() {
    if (!ensureTrialActive()) return;
    const state = loadState();
    fillSetup(state.profile);
    renderSummary(state);
    renderCharts(state);
    renderHistory(state);
  }

  function upsertEntry() {
    if (!ensureTrialActive()) return;
    const state = loadState();
    if (!state.profile) {
      els.entryStatus.textContent = "Сначала сохраните профиль.";
      return;
    }
    const date = els.entryDate.value;
    const weight = Number(els.entryWeight.value);
    const note = String(els.entryNote.value || "").trim();
    if (!date) {
      els.entryStatus.textContent = "Укажите дату.";
      return;
    }
    if (!(weight >= 30 && weight <= 300)) {
      els.entryStatus.textContent = "Вес должен быть от 30 до 300 кг.";
      return;
    }
    const bmi = calcBmi(weight, state.profile.height);
    const tempEntries = state.entries.filter((e) => e.date !== date);
    const draft = { date: date, weight: round(weight, 1), bmi: bmi, note: note };
    const comment = friendlyComment(tempEntries, draft);
    const entry = { id: date + "-" + Date.now(), date: date, weight: round(weight, 1), bmi: bmi, note: note, comment: comment };
    const byDate = new Map();
    tempEntries.forEach((e) => byDate.set(e.date, e));
    byDate.set(date, entry);
    state.entries = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
    saveState(state);
    els.entryWeight.value = "";
    els.entryNote.value = "";
    els.entryStatus.textContent = "Запись добавлена. Графики обновлены.";
    renderAll();
  }


  els.setupForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!ensureTrialActive()) return;
    const data = new FormData(els.setupForm);
    const profile = {
      name: String(data.get("name") || "").trim() || "Друг",
      sex: String(data.get("sex")),
      age: Number(data.get("age")),
      height: Number(data.get("height"))
    };
    if (!(profile.age >= 18 && profile.age <= 90)) {
      els.setupStatus.textContent = "Возраст должен быть от 18 лет.";
      return;
    }
    if (!(profile.height >= 120 && profile.height <= 230)) {
      els.setupStatus.textContent = "Проверьте рост.";
      return;
    }
    const state = loadState();
    state.profile = profile;
    state.entries = state.entries.map(function (e) {
      const bmi = calcBmi(e.weight, profile.height);
      return {
        id: e.id,
        date: e.date,
        weight: e.weight,
        bmi: bmi,
        note: e.note || "",
        comment: friendlyComment(state.entries.filter(function (x) { return x.date !== e.date; }), { date: e.date, weight: e.weight, bmi: bmi, note: e.note || "" })
      };
    });
    saveState(state);
    els.setupStatus.textContent = "Профиль сохранён. Привет, " + profile.name + "!";
    renderAll();
  });

  els.addBtn.addEventListener("click", upsertEntry);
  els.printBtn.addEventListener("click", function () { window.print(); });
  els.resetBtn.addEventListener("click", function () {
    if (!confirm("Сбросить профиль и всю историю веса?")) return;
    localStorage.removeItem(STORAGE_KEY);
    els.setupStatus.textContent = "Данные сброшены.";
    els.entryStatus.textContent = "";
    renderAll();
  });
  els.history.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-del]");
    if (!btn) return;
    const id = btn.getAttribute("data-del");
    const state = loadState();
    state.entries = state.entries.filter(function (x) { return x.id !== id; });
    saveState(state);
    els.entryStatus.textContent = "Запись удалена.";
    renderAll();
  });
  document.querySelectorAll(".chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      document.querySelectorAll(".chip").forEach(function (c) { c.classList.remove("active"); });
      chip.classList.add("active");
      rangeFilter = chip.getAttribute("data-range");
      renderAll();
    });
  });

  initTheme();
  renderTrial();
  els.entryDate.value = todayISO();
  renderAll();
  window.addEventListener("resize", function () {
    if (!ensureTrialActive()) return;
    renderCharts(loadState());
  });
})();
