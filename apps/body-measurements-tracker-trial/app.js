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
    pSex: document.getElementById("p-sex"),
    pHeight: document.getElementById("p-height"),
    indexes: document.getElementById("indexes"),
    entryDate: document.getElementById("entry-date"),
    mWeight: document.getElementById("m-weight"),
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

  function emptyProfile() {
    return { sex: "", height: null };
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || {};
      const profile = raw.profile || {};
      return {
        entries: Array.isArray(raw.entries) ? raw.entries : [],
        profile: {
          sex: profile.sex === "male" || profile.sex === "female" ? profile.sex : "",
          height: typeof profile.height === "number" ? profile.height : null
        }
      };
    } catch (_) {
      return { entries: [], profile: emptyProfile() };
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

  function fmtNum(n, digits) {
    return Number(n).toFixed(digits).replace(".", ",");
  }

  function median(values) {
    const sorted = values.slice().sort(function (a, b) { return a - b; });
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function shiftISO(iso, days) {
    const p = iso.split("-").map(Number);
    const d = new Date(p[0], p[1] - 1, p[2] + days);
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function windowRef(state, key) {
    const sorted = sortedEntries(state);
    if (!sorted.length) return null;
    const lastDate = sorted[sorted.length - 1].date;
    const fromISO = shiftISO(lastDate, -13);
    const values = [];
    let latest = null;
    sorted.forEach(function (e) {
      if (typeof e[key] !== "number") return;
      if (e.date >= fromISO) values.push(e[key]);
      latest = e[key];
    });
    if (values.length >= 3) return { value: median(values), n: values.length, mode: "median" };
    if (latest != null) return { value: latest, n: values.length, mode: "last" };
    return null;
  }

  function renderIndexes(state) {
    const sex = state.profile.sex;
    const height = state.profile.height;
    const weight = windowRef(state, "weight");
    const waist = windowRef(state, "waist");
    const hips = windowRef(state, "hips");
    const cards = [];

    function addCard(label, value, verdict, tone, title) {
      cards.push(
        '<div class="index" title="' + title + '">' +
          '<span>' + label + '</span>' +
          '<strong>' + value + '</strong>' +
          '<em class="' + tone + '">' + verdict + '</em>' +
        '</div>'
      );
    }

    if (!height) {
      addCard("ИМТ", "—", "укажите рост", "neutral", "ИМТ = вес / рост². Норма 18,5–24,9; 25+ избыточный вес; 30+ ожирение.");
    } else if (!weight) {
      addCard("ИМТ", "—", "нужен вес", "neutral", "ИМТ = вес / рост². Норма 18,5–24,9; 25+ избыточный вес; 30+ ожирение.");
    } else {
      const hm = height / 100;
      const bmi = weight.value / (hm * hm);
      let verdict = "норма";
      let tone = "good";
      if (bmi >= 30) { verdict = "ожирение"; tone = "bad"; }
      else if (bmi >= 25) { verdict = "избыточный"; tone = "warn"; }
      else if (bmi < 18.5) { verdict = "недостаточный"; tone = "warn"; }
      addCard("ИМТ", fmtNum(bmi, 1), verdict, tone, "ИМТ = вес / рост². Норма 18,5–24,9; 25–29,9 избыточный вес; 30+ ожирение; ниже 18,5 недостаточный вес.");
    }

    if (!height) {
      addCard("Талия/рост", "—", "укажите рост", "neutral", "WHtR = талия / рост. Норма ниже 0,5.");
    } else if (!waist) {
      addCard("Талия/рост", "—", "нужен обхват талии", "neutral", "WHtR = талия / рост. Норма ниже 0,5.");
    } else {
      const r = waist.value / height;
      let verdict = "низкий";
      let tone = "good";
      if (r >= 0.6) { verdict = "высокий"; tone = "bad"; }
      else if (r >= 0.5) { verdict = "повышен"; tone = "warn"; }
      else if (r >= 0.4) { verdict = "норма"; tone = "good"; }
      addCard("Талия/рост", fmtNum(r, 2), verdict, tone, "WHtR = талия / рост. Норма 0,40–0,49; 0,50–0,59 повышен; 0,60+ высокий.");
    }

    if (!waist) {
      addCard("Талия", "—", "нет данных", "neutral", "Обхват талии. Ж: 80+ повышен, 88+ высокий; М: 94+ повышен, 102+ высокий.");
    } else if (!sex) {
      addCard("Талия", fmtCm(waist.value) + " см", "укажите пол", "neutral", "Пороги зависят от пола.");
    } else {
      let verdict;
      let tone;
      if (sex === "female") {
        if (waist.value >= 88) { verdict = "высокий"; tone = "bad"; }
        else if (waist.value >= 80) { verdict = "повышен"; tone = "warn"; }
        else { verdict = "норма"; tone = "good"; }
      } else {
        if (waist.value >= 102) { verdict = "высокий"; tone = "bad"; }
        else if (waist.value >= 94) { verdict = "повышен"; tone = "warn"; }
        else { verdict = "норма"; tone = "good"; }
      }
      addCard("Талия", fmtCm(waist.value) + " см", verdict, tone, "Обхват талии. Ж: 80+ повышен, 88+ высокий; М: 94+ повышен, 102+ высокий.");
    }

    if (!waist || !hips) {
      addCard("Талия/бёдра", "—", "нужны талия и бёдра", "neutral", "WHR = талия / бёдра. Ж: 0,85+ повышен; М: 0,90+ повышен.");
    } else if (!sex) {
      addCard("Талия/бёдра", fmtNum(waist.value / hips.value, 2), "укажите пол", "neutral", "Пороги зависят от пола.");
    } else {
      const whr = waist.value / hips.value;
      let verdict;
      let tone;
      if (sex === "female") {
        if (whr >= 0.85) { verdict = "повышен"; tone = "bad"; }
        else if (whr >= 0.80) { verdict = "умеренный"; tone = "warn"; }
        else { verdict = "низкий"; tone = "good"; }
      } else {
        if (whr >= 0.90) { verdict = "повышен"; tone = "bad"; }
        else if (whr >= 0.85) { verdict = "умеренный"; tone = "warn"; }
        else { verdict = "низкий"; tone = "good"; }
      }
      addCard("Талия/бёдра", fmtNum(whr, 2), verdict, tone, "WHR = талия / бёдра. Ж: 0,85+ повышен; М: 0,90+ повышен.");
    }

    if (!height || !waist) {
      addCard("BRI", "—", "нужны рост и талия", "neutral", "BRI — индекс округлости тела по талии и росту.");
    } else {
      const wm = waist.value / 100;
      const hm = height / 100;
      const inner = 1 - Math.pow(wm / (2 * Math.PI), 2) / Math.pow(0.5 * hm, 2);
      const bri = 364.2 - 365.5 * Math.sqrt(Math.max(0, inner));
      let verdict = "низкий";
      let tone = "good";
      if (bri >= 5.5) { verdict = "высокий"; tone = "bad"; }
      else if (bri >= 4.4) { verdict = "повышен"; tone = "warn"; }
      else if (bri >= 3.4) { verdict = "обычный"; tone = "good"; }
      addCard("BRI", fmtNum(bri, 1), verdict, tone, "BRI = 364,2 − 365,5·√(1 − (талия/2π)²/(0,5·рост)²). Ориентир: до 3,4 низкий, 3,4–4,4 обычный, 4,4–5,5 повышен, 5,5+ высокий.");
    }

    els.indexes.innerHTML = cards.join("");
  }

  function fillProfile(state) {
    els.pSex.value = state.profile.sex || "";
    els.pHeight.value = state.profile.height || "";
  }

  function saveProfile() {
    const state = loadState();
    const sexValue = els.pSex.value;
    const rawHeight = String(els.pHeight.value || "").trim();
    const heightNum = Number(rawHeight);
    let height = null;
    if (rawHeight !== "" && isFinite(heightNum) && heightNum >= 120 && heightNum <= 230) {
      height = Math.round(heightNum);
    }
    state.profile = {
      sex: sexValue === "male" || sexValue === "female" ? sexValue : "",
      height: height
    };
    saveState(state);
    renderIndexes(state);
  }

  function summaryRow(label, dotVar, values, unit) {
    const dot = '<span class="dot" style="--dot: var(' + dotVar + ')"></span>';
    if (!values.length) {
      return '<div class="zone-row empty">' + dot + '<span class="name">' + label + '</span><span class="val">—</span></div>';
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
      '<span class="name">' + label + '</span>' +
      '<span class="val">' + fmtCm(last) + unit + '</span>' +
      delta +
      '</div>';
  }

  function renderSummary(state) {
    const rows = [summaryRow("Вес", "--accent", zoneValues(state, "weight"), " кг")];
    ZONES.forEach(function (z) {
      rows.push(summaryRow(z.label, z.varName, zoneValues(state, z.key), " см"));
    });
    els.summary.innerHTML = rows.join("");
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
    const head = '<tr><th>Дата</th><th>Вес</th>' + ZONES.map(function (z) { return '<th>' + z.label + '</th>'; }).join("") + '<th>Заметка</th><th></th></tr>';
    const rows = entries.map(function (e) {
      const weightCell = typeof e.weight === "number" ? '<td>' + fmtCm(e.weight) + '</td>' : '<td class="dash">—</td>';
      const cells = ZONES.map(function (z) {
        const v = e[z.key];
        return typeof v === "number" ? '<td>' + fmtCm(v) + '</td>' : '<td class="dash">—</td>';
      }).join("");
      return '<tr><td>' + formatDate(e.date) + '</td>' + weightCell + cells +
        '<td class="muted">' + (e.note || "—") + '</td>' +
        '<td><button class="danger" data-del="' + e.id + '">Удалить</button></td></tr>';
    }).join("");
    els.history.innerHTML = '<table class="history-table"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table>';
  }

  function renderAll() {
    if (!ensureTrialActive()) return;
    const state = loadState();
    renderIndexes(state);
    renderSummary(state);
    renderCharts(state);
    renderHistory(state);
  }

  function readNumber(input, label, min, max, unit) {
    const raw = String(input.value || "").trim().replace(",", ".");
    if (raw === "") return { empty: true };
    const num = Number(raw);
    if (!isFinite(num) || num < min || num > max) {
      return { error: "Проверьте значение: «" + label + "» — от " + min + " до " + max + " " + unit + "." };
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
      { el: els.mWeight, key: "weight", label: "Вес", min: 30, max: 300, unit: "кг" },
      { el: els.mWaist, key: "waist", label: "Талия", min: 10, max: 250, unit: "см" },
      { el: els.mChest, key: "chest", label: "Грудь", min: 10, max: 250, unit: "см" },
      { el: els.mHips, key: "hips", label: "Бёдра", min: 10, max: 250, unit: "см" },
      { el: els.mArm, key: "arm", label: "Рука", min: 5, max: 100, unit: "см" },
      { el: els.mThigh, key: "thigh", label: "Бедро", min: 10, max: 120, unit: "см" }
    ];

    const entry = { id: date, date: date, note: String(els.mNote.value || "").trim() };
    let filled = 0;
    for (const f of fields) {
      const res = readNumber(f.el, f.label, f.min, f.max, f.unit);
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
      els.entryStatus.textContent = "Внесите хотя бы одно значение.";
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
      if (entry.weight == null && typeof prev.weight === "number") entry.weight = prev.weight;
      if (!entry.note) entry.note = prev.note || "";
    }
    map.set(date, entry);
    state.entries = Array.from(map.values()).sort(function (a, b) {
      return a.date.localeCompare(b.date);
    });
    saveState(state);

    [els.mWeight, els.mWaist, els.mChest, els.mHips, els.mArm, els.mThigh].forEach(function (el) { el.value = ""; });
    els.mNote.value = "";
    els.entryStatus.textContent = "Замеры сохранены: " + formatDate(date) + ".";
    renderAll();
  }

  els.addBtn.addEventListener("click", upsertEntry);
  els.pSex.addEventListener("change", saveProfile);
  els.pHeight.addEventListener("change", saveProfile);
  els.printBtn.addEventListener("click", function () { window.print(); });
  els.resetBtn.addEventListener("click", function () {
    if (!confirm("Сбросить все замеры? Профиль останется.")) return;
    const state = loadState();
    state.entries = [];
    saveState(state);
    els.entryStatus.textContent = "Замеры сброшены.";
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
  fillProfile(loadState());
  els.entryDate.value = todayISO();
  renderAll();
  window.addEventListener("resize", function () {
    if (!ensureTrialActive()) return;
    renderCharts(loadState());
  });
})();
