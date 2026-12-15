(function () {
  const STORAGE_KEY = "body-measurements-v1";
  const THEME_KEY = "body-measurements-theme";
  const TRIAL = window.BM_TRIAL || null;

  const ZONES = [
    { key: "waist", label: "Талия", varName: "--z1" },
    { key: "chest", label: "Грудь", varName: "--z3" },
    { key: "hips", label: "Бёдра", varName: "--z2" },
    { key: "arm", label: "Рука", varName: "--z4" },
    { key: "thigh", label: "Бедро", varName: "--z5" }
  ];

  const els = {
    entryDate: document.getElementById("entry-date"),
    mWaist: document.getElementById("m-waist"),
    mChest: document.getElementById("m-chest"),
    mHips: document.getElementById("m-hips"),
    mArm: document.getElementById("m-arm"),
    mThigh: document.getElementById("m-thigh"),
    mNote: document.getElementById("m-note"),
    entryStatus: document.getElementById("entry-status"),
    addBtn: document.getElementById("add-btn"),
    printBtn: document.getElementById("print-btn"),
    resetBtn: document.getElementById("reset-btn"),
    installBtn: document.getElementById("install-btn"),
    installHint: document.getElementById("install-hint"),
    summary: document.getElementById("summary"),
    history: document.getElementById("history"),
    chart: document.getElementById("measure-chart"),
    workspace: document.getElementById("workspace"),
    trialBanner: document.getElementById("trial-banner"),
    trialLock: document.getElementById("trial-lock")
  };

  let zoneFilter = "all";
  let rangeFilter = "all";
  let deferredInstall = null;

  function cssVar(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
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
    const key = TRIAL.key || "bm-trial-start-v1";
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
      codeword: TRIAL.codeword || "обхваты"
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

  function round(n, d) {
    const digits = d == null ? 1 : d;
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

  function sortedEntries(state) {
    return state.entries.slice().sort(function (a, b) {
      return a.date.localeCompare(b.date);
    });
  }

  function filteredEntries(state) {
    const sorted = sortedEntries(state);
    if (rangeFilter === "all") return sorted;
    const days = Number(rangeFilter) || 365;
    const from = new Date();
    from.setDate(from.getDate() - (days - 1));
    const fromISO = from.toISOString().slice(0, 10);
    return sorted.filter(function (e) { return e.date >= fromISO; });
  }

  function zoneValues(state, key) {
    const out = [];
    sortedEntries(state).forEach(function (e) {
      const v = e[key];
      if (typeof v === "number" && isFinite(v)) out.push({ date: e.date, value: v });
    });
    return out;
  }

  function fmtCm(n) {
    return (Math.round(n * 10) / 10).toString().replace(".", ",");
  }

  function renderSummary(state) {
    els.summary.innerHTML = ZONES.map(function (z) {
      const values = zoneValues(state, z.key);
      const dot = '<span class="dot" style="--dot: var(' + z.varName + ')"></span>';
      if (!values.length) {
        return '<div class="zone-row empty">' + dot + '<span class="name">' + z.label + '</span><span class="val">—</span></div>';
      }
      const first = values[0].value;
      const last = values[values.length - 1].value;
      const diff = round(last - first, 1);
      let delta;
      if (values.length === 1) {
        delta = '<span class="delta">один замер</span>';
      } else if (Math.abs(diff) < 0.05) {
        delta = '<span class="delta">без изменений</span>';
      } else {
        const sign = diff > 0 ? "+" : "−";
        delta = '<span class="delta">было ' + fmtCm(first) + ' · ' + sign + fmtCm(Math.abs(diff)) + '</span>';
      }
      return '<div class="zone-row">' + dot +
        '<span class="name">' + z.label + '</span>' +
        '<span class="val">' + fmtCm(last) + ' см</span>' +
        delta +
        '</div>';
    }).join("");
  }

  function drawChart(canvas, entries) {
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const parent = canvas.parentElement;
    const cssW = Math.max(260, canvas.clientWidth || (parent ? parent.clientWidth : 900) || 900);
    const cssH = Math.max(110, canvas.clientHeight || 240);
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = cssVar("--chart-bg", "#121821");
    ctx.fillRect(0, 0, cssW, cssH);

    const series = [];
    if (zoneFilter === "all") {
      ZONES.forEach(function (z) {
        if (entries.some(function (e) { return typeof e[z.key] === "number"; })) {
          series.push({ label: z.label, color: cssVar(z.varName, "#6ea8ff"), key: z.key });
        }
      });
    } else {
      const z = ZONES.filter(function (x) { return x.key === zoneFilter; })[0];
      if (z) series.push({ label: z.label, color: cssVar(z.varName, "#6ea8ff"), key: z.key });
    }

    if (!entries.length || !series.length) {
      ctx.fillStyle = cssVar("--muted", "#9aa8b8");
      ctx.font = "12px Segoe UI, Arial";
      ctx.fillText("Пока мало данных для графика", 16, 28);
      return;
    }

    const pad = { l: 42, r: 16, t: 16, b: 30 };
    const w = cssW - pad.l - pad.r;
    const h = cssH - pad.t - pad.b;

    const ts = entries.map(function (e) { return new Date(e.date + "T00:00:00").getTime(); });
    const minT = Math.min.apply(null, ts);
    const maxT = Math.max.apply(null, ts);

    let vals = [];
    series.forEach(function (s) {
      entries.forEach(function (e) {
        if (typeof e[s.key] === "number") vals.push(e[s.key]);
      });
    });
    if (!vals.length) return;

    let minY = Math.min.apply(null, vals);
    let maxY = Math.max.apply(null, vals);
    const spanPad = Math.max(2, (maxY - minY) * 0.15);
    minY = Math.floor((minY - spanPad) * 2) / 2;
    maxY = Math.ceil((maxY + spanPad) * 2) / 2;
    if (minY < 0) minY = 0;
    if (minY === maxY) { minY -= 2; maxY += 2; }

    ctx.strokeStyle = cssVar("--line", "#2b3645");
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      const y = pad.t + (h / 3) * i;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(pad.l + w, y);
      ctx.stroke();
    }

    ctx.fillStyle = cssVar("--muted", "#9aa8b8");
    ctx.font = "11px Segoe UI, Arial";
    for (let i = 0; i < 4; i += 1) {
      const value = maxY - ((maxY - minY) / 3) * i;
      const y = pad.t + (h / 3) * i;
      ctx.fillText(fmtCm(value), 6, y + 4);
    }

    function xOf(dateISO) {
      const t = new Date(dateISO + "T00:00:00").getTime();
      if (maxT === minT) return pad.l + w / 2;
      return pad.l + ((t - minT) / (maxT - minT)) * w;
    }
    function yOf(v) {
      return pad.t + h - ((v - minY) / (maxY - minY)) * h;
    }

    series.forEach(function (s) {
      const pts = entries
        .filter(function (e) { return typeof e[s.key] === "number"; })
        .map(function (e) { return { x: xOf(e.date), y: yOf(e[s.key]) }; });
      if (!pts.length) return;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      pts.forEach(function (p, i) {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      pts.forEach(function (p) {
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    const step = Math.max(1, Math.ceil(entries.length / 6));
    ctx.fillStyle = cssVar("--muted", "#9aa8b8");
    entries.forEach(function (e, i) {
      if (i % step !== 0 && i !== entries.length - 1) return;
      const label = formatDate(e.date);
      const tw = ctx.measureText(label).width;
      const x = Math.max(pad.l, Math.min(xOf(e.date) - tw / 2, cssW - pad.r - tw));
      ctx.fillText(label, x, cssH - 10);
    });
  }

  function renderCharts(state) {
    drawChart(els.chart, sortedEntries(state));
  }

  function renderHistory(state) {
    const entries = filteredEntries(state).slice().reverse();
    if (!entries.length) {
      els.history.innerHTML = '<p class="muted">Пока пусто. Добавьте первый замер обхватов.</p>';
      return;
    }
    const head = '<tr><th>Дата</th>' + ZONES.map(function (z) { return '<th>' + z.label + '</th>'; }).join("") + '<th>Заметка</th><th></th></tr>';
    const rows = entries.map(function (e) {
      const cells = ZONES.map(function (z) {
        const v = e[z.key];
        return typeof v === "number" ? '<td>' + fmtCm(v) + '</td>' : '<td class="dash">—</td>';
      }).join("");
      return '<tr><td>' + formatDate(e.date) + '</td>' + cells +
        '<td class="muted">' + (e.note || "—") + '</td>' +
        '<td><button class="danger" data-del="' + e.id + '">Удалить</button></td></tr>';
    }).join("");
    els.history.innerHTML = '<table class="history-table"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table>';
  }

  function renderAll() {
    if (!ensureTrialActive()) return;
    const state = loadState();
    renderSummary(state);
    renderCharts(state);
    renderHistory(state);
  }

  function readZone(input, label) {
    const raw = String(input.value || "").trim().replace(",", ".");
    if (raw === "") return { empty: true };
    const num = Number(raw);
    if (!isFinite(num) || num < 5 || num > 250) {
      return { error: "Проверьте значение: «" + label + "» — от 5 до 250 см." };
    }
    return { value: round(num, 1) };
  }

  function upsertEntry() {
    if (!ensureTrialActive()) return;
    const date = els.entryDate.value;
    if (!date) {
      els.entryStatus.textContent = "Укажите дату.";
      return;
    }

    const fields = [
      { el: els.mWaist, key: "waist", label: "Талия" },
      { el: els.mChest, key: "chest", label: "Грудь" },
      { el: els.mHips, key: "hips", label: "Бёдра" },
      { el: els.mArm, key: "arm", label: "Рука" },
      { el: els.mThigh, key: "thigh", label: "Бедро" }
    ];

    const entry = { id: date, date: date, note: String(els.mNote.value || "").trim() };
    let filled = 0;
    for (const f of fields) {
      const res = readZone(f.el, f.label);
      if (res.error) {
        els.entryStatus.textContent = res.error;
        return;
      }
      if (res.value != null) {
        entry[f.key] = res.value;
        filled += 1;
      }
    }

    if (!filled) {
      els.entryStatus.textContent = "Внесите хотя бы один обхват.";
      return;
    }

    const state = loadState();
    const map = new Map();
    state.entries.forEach(function (e) { map.set(e.id, e); });
    const prev = map.get(date);
    if (prev) {
      ZONES.forEach(function (z) {
        if (entry[z.key] == null && typeof prev[z.key] === "number") entry[z.key] = prev[z.key];
      });
      if (!entry.note) entry.note = prev.note || "";
    }
    map.set(date, entry);
    state.entries = Array.from(map.values()).sort(function (a, b) {
      return a.date.localeCompare(b.date);
    });
    saveState(state);

    [els.mWaist, els.mChest, els.mHips, els.mArm, els.mThigh].forEach(function (el) { el.value = ""; });
    els.mNote.value = "";
    els.entryStatus.textContent = "Замеры сохранены: " + formatDate(date) + ".";
    renderAll();
  }

  els.addBtn.addEventListener("click", upsertEntry);
  els.printBtn.addEventListener("click", function () { window.print(); });
  els.resetBtn.addEventListener("click", function () {
    if (!confirm("Сбросить все замеры обхватов?")) return;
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

  document.querySelectorAll("[data-zone]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      chip.parentElement.querySelectorAll("[data-zone]").forEach(function (c) { c.classList.remove("active"); });
      chip.classList.add("active");
      zoneFilter = chip.getAttribute("data-zone");
      renderCharts(loadState());
    });
  });
  document.querySelectorAll("[data-range]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      chip.parentElement.querySelectorAll("[data-range]").forEach(function (c) { c.classList.remove("active"); });
      chip.classList.add("active");
      rangeFilter = chip.getAttribute("data-range");
      renderCharts(loadState());
      renderHistory(loadState());
    });
  });

  initTheme();
  initInstall();
  renderTrial();
  els.entryDate.value = todayISO();
  renderAll();
  window.addEventListener("resize", function () {
    if (!ensureTrialActive()) return;
    renderCharts(loadState());
  });
})();
