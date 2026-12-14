(function () {
  const STORAGE_KEY = "bp-pulse-tracker-v1";
  const THEME_KEY = "bp-pulse-tracker-theme";
  const TRIAL = window.BP_TRIAL || null;
  const SLOT_LABEL = { morning: "Утро", evening: "Вечер", extra: "Доп." };
  const RANGE_LABEL = { "7": "неделя", "30": "месяц", "90": "квартал", "365": "год" };

  const els = {
    entryDate: document.getElementById("entry-date"),
    entrySlot: document.getElementById("entry-slot"),
    entrySys: document.getElementById("entry-sys"),
    entryDia: document.getElementById("entry-dia"),
    entryHr: document.getElementById("entry-hr"),
    entryNote: document.getElementById("entry-note"),
    entryStatus: document.getElementById("entry-status"),
    dayHint: document.getElementById("day-hint"),
    addBtn: document.getElementById("add-btn"),
    printBtn: document.getElementById("print-btn"),
    resetBtn: document.getElementById("reset-btn"),
    installBtn: document.getElementById("install-btn"),
    installHint: document.getElementById("install-hint"),
    summary: document.getElementById("summary"),
    history: document.getElementById("history"),
    chart: document.getElementById("bp-chart"),
    workspace: document.getElementById("workspace"),
    trialBanner: document.getElementById("trial-banner"),
    trialLock: document.getElementById("trial-lock")
  };

  let rangeDays = 7;
  let deferredInstall = null;

  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }

  function initInstall() {
    if (els.installHint && !isStandalone()) els.installHint.hidden = false;
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferredInstall = e;
      if (els.installBtn) els.installBtn.hidden = false;
    });
    window.addEventListener("appinstalled", function () {
      deferredInstall = null;
      if (els.installBtn) els.installBtn.hidden = true;
      if (els.installHint) els.installHint.hidden = true;
    });
    if (els.installBtn) {
      els.installBtn.addEventListener("click", function () {
        if (!deferredInstall) return;
        deferredInstall.prompt();
        deferredInstall.userChoice.finally(function () {
          deferredInstall = null;
          els.installBtn.hidden = true;
        });
      });
    }
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    }
  }

  function getTrialState() {
    if (!TRIAL || !TRIAL.days) return null;
    const key = TRIAL.key || "bp-trial-start-v1";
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
      codeword: TRIAL.codeword || "давление"
    };
  }

  function renderTrial() {
    const trial = getTrialState();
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
      sys: cssVar("--sys", "#ef8a9a"),
      dia: cssVar("--dia", "#6ea8ff"),
      hr: cssVar("--hr", "#e2b36a")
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

  function round(n, d) {
    const digits = d == null ? 0 : d;
    const m = Math.pow(10, digits);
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

  function defaultSlot() {
    const h = new Date().getHours();
    return h < 15 ? "morning" : "evening";
  }

  function loadState() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || { entries: [] };
    } catch (_) {
      return { entries: [] };
    }
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function bpTone(sys, dia) {
    if (sys >= 180 || dia >= 120) return { key: "crisis", label: "очень высокое", tone: "bad" };
    if (sys >= 140 || dia >= 90) return { key: "high", label: "повышенное", tone: "bad" };
    if (sys >= 130 || dia >= 85) return { key: "elevated", label: "чуть выше обычного", tone: "warn" };
    if (sys < 90 || dia < 60) return { key: "low", label: "пониженное", tone: "warn" };
    return { key: "ok", label: "в обычном диапазоне", tone: "good" };
  }

  function hrTone(hr) {
    if (hr >= 120 || hr <= 45) return { key: "alert", label: "требует внимания", tone: "bad" };
    if (hr > 100 || hr < 50) return { key: "edge", label: "на границе", tone: "warn" };
    return { key: "ok", label: "обычный пульс", tone: "good" };
  }

  function filteredEntries(state) {
    const sorted = state.entries.slice().sort(function (a, b) {
      if (a.date === b.date) return slotOrder(a.slot) - slotOrder(b.slot);
      return a.date.localeCompare(b.date);
    });
    const from = new Date();
    from.setDate(from.getDate() - (rangeDays - 1));
    const fromISO = from.toISOString().slice(0, 10);
    return sorted.filter(function (e) { return e.date >= fromISO; });
  }

  function slotOrder(slot) {
    if (slot === "morning") return 1;
    if (slot === "evening") return 2;
    return 3;
  }

  function avg(arr) {
    if (!arr.length) return null;
    return round(arr.reduce(function (s, n) { return s + n; }, 0) / arr.length, 1);
  }

  function countByDate(entries) {
    const map = {};
    entries.forEach(function (e) {
      map[e.date] = (map[e.date] || 0) + 1;
    });
    return map;
  }

  function renderDayHint(state) {
    const date = els.entryDate.value || todayISO();
    const count = state.entries.filter(function (e) { return e.date === date; }).length;
    if (count >= 2) {
      els.dayHint.className = "hint good";
      els.dayHint.textContent = "На " + formatDate(date) + " уже есть " + count + " измерения — минимум выполнен.";
    } else if (count === 1) {
      els.dayHint.className = "hint warn";
      els.dayHint.textContent = "На " + formatDate(date) + " пока 1 измерение. Добавьте ещё одно: утро и вечер.";
    } else {
      els.dayHint.className = "hint";
      els.dayHint.textContent = "Рекомендуется минимум 2 измерения в день: утром и вечером.";
    }
  }

  function renderSummary(state) {
    const entries = filteredEntries(state);
    const period = RANGE_LABEL[String(rangeDays)] || "период";
    if (!entries.length) {
      els.summary.innerHTML =
        '<div class="stat-row"><span>Период</span><strong>' + period + '</strong></div>' +
        '<div class="stat-row"><span>Записей</span><strong>0</strong></div>' +
        '<div class="stat-row"><span>Среднее АД</span><strong>—</strong></div>' +
        '<div class="stat-row"><span>Средний пульс</span><strong>—</strong></div>' +
        '<div class="stat-row"><span>Дней с 2+ замерами</span><strong>0</strong></div>';
      return;
    }
    const sysAvg = avg(entries.map(function (e) { return e.sys; }));
    const diaAvg = avg(entries.map(function (e) { return e.dia; }));
    const hrAvg = avg(entries.map(function (e) { return e.hr; }));
    const byDate = countByDate(entries);
    const daysTracked = Object.keys(byDate).length;
    const daysComplete = Object.keys(byDate).filter(function (d) { return byDate[d] >= 2; }).length;
    const tone = bpTone(sysAvg, diaAvg);
    els.summary.innerHTML =
      '<div class="stat-row"><span>Период</span><strong>' + period + '</strong></div>' +
      '<div class="stat-row"><span>Записей</span><strong>' + entries.length + '</strong></div>' +
      '<div class="stat-row"><span>Среднее АД</span><strong>' + Math.round(sysAvg) + '/' + Math.round(diaAvg) + '</strong></div>' +
      '<div class="stat-row"><span>Оценка АД</span><strong class="badge ' + tone.tone + '">' + tone.label + '</strong></div>' +
      '<div class="stat-row"><span>Средний пульс</span><strong>' + Math.round(hrAvg) + '</strong></div>' +
      '<div class="stat-row"><span>Дней с замерами</span><strong>' + daysTracked + '</strong></div>' +
      '<div class="stat-row"><span>Дней с 2+ замерами</span><strong>' + daysComplete + '</strong></div>';
  }

  function pointLabel(entry) {
    return formatDate(entry.date) + " " + (SLOT_LABEL[entry.slot] || "");
  }

  function drawChart(canvas, entries) {
    const colors = themeColors();
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const cssW = Math.max(320, canvas.clientWidth || 980);
    const cssH = 280;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = colors.chartBg;
    ctx.fillRect(0, 0, cssW, cssH);

    if (!entries.length) {
      ctx.fillStyle = colors.muted;
      ctx.font = "13px Segoe UI, Arial";
      ctx.fillText("Пока мало данных для графика", 18, 32);
      return;
    }

    const pad = { l: 42, r: 42, t: 18, b: 40 };
    const w = cssW - pad.l - pad.r;
    const h = cssH - pad.t - pad.b;
    const bpValues = entries.reduce(function (acc, e) { return acc.concat([e.sys, e.dia]); }, []);
    const hrValues = entries.map(function (e) { return e.hr; });
    let minBp = Math.min.apply(null, bpValues);
    let maxBp = Math.max.apply(null, bpValues);
    let minHr = Math.min.apply(null, hrValues);
    let maxHr = Math.max.apply(null, hrValues);
    if (minBp === maxBp) { minBp -= 10; maxBp += 10; }
    if (minHr === maxHr) { minHr -= 10; maxHr += 10; }
    minBp = Math.floor((minBp - 5) / 5) * 5;
    maxBp = Math.ceil((maxBp + 5) / 5) * 5;
    minHr = Math.floor((minHr - 5) / 5) * 5;
    maxHr = Math.ceil((maxHr + 5) / 5) * 5;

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
    ctx.font = "11px Segoe UI, Arial";
    ctx.fillText(String(maxBp), 8, pad.t + 4);
    ctx.fillText(String(minBp), 8, pad.t + h);
    ctx.textAlign = "right";
    ctx.fillText(String(maxHr), cssW - 8, pad.t + 4);
    ctx.fillText(String(minHr), cssW - 8, pad.t + h);
    ctx.textAlign = "left";

    function xAt(i) {
      return pad.l + (entries.length === 1 ? w / 2 : (w * i) / (entries.length - 1));
    }
    function yBp(v) {
      return pad.t + h - ((v - minBp) / (maxBp - minBp)) * h;
    }
    function yHr(v) {
      return pad.t + h - ((v - minHr) / (maxHr - minHr)) * h;
    }

    function drawSeries(getter, color, yFn) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      entries.forEach(function (e, i) {
        const x = xAt(i);
        const y = yFn(getter(e));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      entries.forEach(function (e, i) {
        const x = xAt(i);
        const y = yFn(getter(e));
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    drawSeries(function (e) { return e.sys; }, colors.sys, yBp);
    drawSeries(function (e) { return e.dia; }, colors.dia, yBp);
    drawSeries(function (e) { return e.hr; }, colors.hr, yHr);

    const step = Math.max(1, Math.ceil(entries.length / 6));
    ctx.fillStyle = colors.muted;
    entries.forEach(function (e, i) {
      if (i % step !== 0 && i !== entries.length - 1) return;
      const label = formatDate(e.date);
      const tw = ctx.measureText(label).width;
      const x = Math.max(pad.l, Math.min(xAt(i) - tw / 2, cssW - pad.r - tw));
      ctx.fillText(label, x, cssH - 12);
    });
  }

  function renderCharts(state) {
    drawChart(els.chart, filteredEntries(state));
  }

  function renderHistory(state) {
    const entries = filteredEntries(state).slice().reverse();
    if (!entries.length) {
      els.history.innerHTML = '<p class="muted">Пока пусто. Добавьте утреннее и вечернее измерение.</p>';
      return;
    }
    els.history.innerHTML =
      '<table class="history-table"><thead><tr>' +
      '<th>Дата</th><th>Время</th><th>АД</th><th>Пульс</th><th>Комментарий</th><th></th>' +
      '</tr></thead><tbody>' +
      entries.map(function (e) {
        const bp = bpTone(e.sys, e.dia);
        const hr = hrTone(e.hr);
        return '<tr>' +
          '<td>' + formatDate(e.date) + '</td>' +
          '<td>' + (SLOT_LABEL[e.slot] || e.slot) + '</td>' +
          '<td><span class="badge ' + bp.tone + '">' + e.sys + '/' + e.dia + '</span></td>' +
          '<td><span class="badge ' + hr.tone + '">' + e.hr + '</span></td>' +
          '<td class="muted">' + (e.note || bp.label + '; ' + hr.label) + '</td>' +
          '<td><button class="danger" data-del="' + e.id + '">Удалить</button></td>' +
          '</tr>';
      }).join("") +
      '</tbody></table>';
  }

  function renderAll() {
    if (!ensureTrialActive()) return;
    const state = loadState();
    renderDayHint(state);
    renderSummary(state);
    renderCharts(state);
    renderHistory(state);
  }

  function upsertEntry() {
    if (!ensureTrialActive()) return;
    const date = els.entryDate.value;
    const slot = els.entrySlot.value;
    const sys = Number(els.entrySys.value);
    const dia = Number(els.entryDia.value);
    const hr = Number(els.entryHr.value);
    const note = String(els.entryNote.value || "").trim();

    if (!date) {
      els.entryStatus.textContent = "Укажите дату.";
      return;
    }
    if (!(sys >= 70 && sys <= 250)) {
      els.entryStatus.textContent = "Систолическое давление: от 70 до 250.";
      return;
    }
    if (!(dia >= 40 && dia <= 150)) {
      els.entryStatus.textContent = "Диастолическое давление: от 40 до 150.";
      return;
    }
    if (dia >= sys) {
      els.entryStatus.textContent = "Нижнее давление должно быть меньше верхнего.";
      return;
    }
    if (!(hr >= 30 && hr <= 220)) {
      els.entryStatus.textContent = "Пульс: от 30 до 220 уд/мин.";
      return;
    }

    const state = loadState();
    const id = date + "-" + slot;
    const entry = { id: id, date: date, slot: slot, sys: Math.round(sys), dia: Math.round(dia), hr: Math.round(hr), note: note };
    const map = new Map();
    state.entries.forEach(function (e) { map.set(e.id, e); });
    map.set(id, entry);
    state.entries = Array.from(map.values()).sort(function (a, b) {
      if (a.date === b.date) return slotOrder(a.slot) - slotOrder(b.slot);
      return a.date.localeCompare(b.date);
    });
    saveState(state);
    els.entrySys.value = "";
    els.entryDia.value = "";
    els.entryHr.value = "";
    els.entryNote.value = "";
    els.entryStatus.textContent = "Измерение сохранено: " + formatDate(date) + ", " + (SLOT_LABEL[slot] || slot) + ".";
    renderAll();
  }

  els.addBtn.addEventListener("click", upsertEntry);
  els.printBtn.addEventListener("click", function () { window.print(); });
  els.resetBtn.addEventListener("click", function () {
    if (!confirm("Сбросить все измерения АД и пульса?")) return;
    localStorage.removeItem(STORAGE_KEY);
    els.entryStatus.textContent = "Данные сброшены.";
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
      rangeDays = Number(chip.getAttribute("data-range")) || 7;
      renderAll();
    });
  });
  els.entryDate.addEventListener("change", function () { renderDayHint(loadState()); });

  initTheme();
  initInstall();
  renderTrial();
  els.entryDate.value = todayISO();
  els.entrySlot.value = defaultSlot();
  renderAll();
  window.addEventListener("resize", function () {
    if (!ensureTrialActive()) return;
    renderCharts(loadState());
  });
})();
