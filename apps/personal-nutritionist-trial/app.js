(function () {
  const byId = Object.fromEntries(window.PN_PRODUCTS.map((p) => [p.id, p]));
  const DAYS = 14;
  const MEALS = ["breakfast", "lunch", "snack", "dinner"];
  const MEAL_LABEL = { breakfast: "Завтрак", lunch: "Обед", snack: "Перекус", dinner: "Ужин" };

  const TRIAL_DAYS = 20;
  const TRIAL_KEY = "pn-trial-start-v1";

  const els = {
    form: document.getElementById("profile-form"),
    result: document.getElementById("result"),
    targets: document.getElementById("targets"),
    days: document.getElementById("days"),
    shopping: document.getElementById("shopping"),
    printMenuBtn: document.getElementById("print-menu-btn"),
    printShopBtn: document.getElementById("print-shop-btn"),
    saveBtn: document.getElementById("save-btn"),
    loadBtn: document.getElementById("load-btn"),
    status: document.getElementById("status"),
    sex: document.querySelector('[name="sex"]'),
    trialBanner: document.getElementById("trial-banner"),
    trialLock: document.getElementById("trial-lock"),
    ctaBanner: document.getElementById("cta-banner")
  };

  function getTrialState() {
    let startedAt = localStorage.getItem(TRIAL_KEY);
    if (!startedAt) {
      startedAt = new Date().toISOString();
      localStorage.setItem(TRIAL_KEY, startedAt);
    }
    const start = new Date(startedAt);
    const now = new Date();
    const ms = now.getTime() - start.getTime();
    const usedDays = Math.floor(ms / 86400000);
    const left = Math.max(0, TRIAL_DAYS - usedDays);
    const endsAt = new Date(start.getTime() + TRIAL_DAYS * 86400000);
    return {
      startedAt,
      left,
      expired: left <= 0,
      endsAt: endsAt.toLocaleDateString("ru-RU")
    };
  }

  function renderTrial() {
    const trial = getTrialState();
    if (els.trialBanner) {
      els.trialBanner.innerHTML = trial.expired
        ? "<strong>Триал завершён.</strong> Бесплатный доступ на 20 дней закончился."
        : `<strong>Триал-версия.</strong> Осталось <b>${trial.left}</b> из ${TRIAL_DAYS} дней. Доступ до ${trial.endsAt}.`;
    }
    if (trial.expired) {
      if (els.trialLock) els.trialLock.hidden = false;
      if (els.form) els.form.hidden = true;
      if (els.result) els.result.hidden = true;
      if (els.status) els.status.textContent = "Триал завершён. Напишите в сообщество слово «нутрициолог».";
    } else {
      if (els.trialLock) els.trialLock.hidden = true;
      if (els.form) els.form.hidden = false;
    }
    return trial;
  }

  function ensureTrialActive() {
    const trial = renderTrial();
    if (trial.expired) return false;
    return true;
  }

  function applyTheme(sex) {
    const female = sex !== "male";
    document.body.classList.toggle("theme-female", female);
    document.body.classList.toggle("theme-male", !female);
  }

  function round(n, d = 0) {
    const m = 10 ** d;
    return Math.round(n * m) / m;
  }

  function activityFactor(level) {
    return ({ low: 1.2, light: 1.375, medium: 1.55, high: 1.725 })[level] || 1.2;
  }

  function goalFactor(goal) {
    return ({ cut: 0.85, keep: 1, gain: 1.12 })[goal] || 1;
  }

  function calcTargets(profile) {
    const { sex, age, height, weight, activity, goal } = profile;
    const bmr = sex === "male"
      ? 10 * weight + 6.25 * height - 5 * age + 5
      : 10 * weight + 6.25 * height - 5 * age - 161;
    const tdee = bmr * activityFactor(activity);
    const kcal = Math.max(1400, round(tdee * goalFactor(goal)));
    const protein = round(weight * (goal === "gain" ? 1.8 : goal === "cut" ? 1.7 : 1.5));
    const fat = round(weight * 0.9);
    const carbs = Math.max(80, round((kcal - protein * 4 - fat * 9) / 4));
    return { bmr: round(bmr), tdee: round(tdee), kcal, protein, fat, carbs };
  }

  const AMOUNT_RULES = {
    egg: { mode: "count", min: 1 },
    yogurt: { mode: "pack", sizes: [125, 150] },
    cottage: { mode: "pack", sizes: [180, 200] },
    kefir: { mode: "step", step: 50, min: 150 },
    milk: { mode: "step", step: 50, min: 100 },
    tuna: { mode: "pack", sizes: [85, 170] },
    beans: { mode: "step", step: 50, min: 100 },
    peas: { mode: "step", step: 50, min: 100 },
    hummus: { mode: "pack", sizes: [50, 100, 150, 200] },
    sourcream: { mode: "step", step: 10, min: 10 },
    cheese: { mode: "step", step: 10, min: 20 },
    bread: { mode: "step", step: 10, min: 30 },
    nuts: { mode: "step", step: 5, min: 10 },
    oil: { mode: "step", step: 5, min: 5 },
    butter: { mode: "step", step: 5, min: 5 },
    apple: { mode: "step", step: 50, min: 100 },
    banana: { mode: "step", step: 50, min: 100 },
    orange: { mode: "step", step: 50, min: 100 },
    cucumber: { mode: "step", step: 50, min: 50 },
    tomato: { mode: "step", step: 50, min: 50 },
    cabbage: { mode: "step", step: 50, min: 100 },
    carrot: { mode: "step", step: 20, min: 40 },
    pepper: { mode: "step", step: 50, min: 50 },
    onion: { mode: "step", step: 20, min: 20 },
    broccoli: { mode: "step", step: 50, min: 100 },
    potato: { mode: "step", step: 50, min: 100 },
    oats: { mode: "step", step: 10, min: 40 },
    buckwheat: { mode: "step", step: 10, min: 40 },
    rice: { mode: "step", step: 10, min: 40 },
    pasta: { mode: "step", step: 10, min: 40 },
    chicken: { mode: "step", step: 10, min: 100 },
    turkey: { mode: "step", step: 10, min: 100 },
    beef: { mode: "step", step: 10, min: 100 },
    fish: { mode: "step", step: 10, min: 100 }
  };

  function nearestValue(sizes, value) {
    return sizes.reduce((best, size) => (Math.abs(size - value) < Math.abs(best - value) ? size : best), sizes[0]);
  }

  function niceAmount(productId, unit, value) {
    const rule = AMOUNT_RULES[productId] || { mode: "step", step: 10, min: 20 };
    if (unit === "шт" || rule.mode === "count") {
      return Math.max(rule.min || 1, Math.round(value));
    }
    if (rule.mode === "pack") {
      return nearestValue(rule.sizes, value);
    }
    const step = rule.step || 10;
    const min = rule.min || step;
    return Math.max(min, Math.round(value / step) * step);
  }

  function macrosFromAmount(productId, amount) {
    const p = byId[productId];
    if (!p) return { p: 0, f: 0, c: 0, kcal: 0, label: productId, amount, unit: "г", id: productId };
    if (p.unit === "шт") {
      return {
        id: productId,
        p: p.p * amount * (p.weight / 100),
        f: p.f * amount * (p.weight / 100),
        c: p.c * amount * (p.weight / 100),
        kcal: p.kcal * amount * (p.weight / 100),
        label: p.name,
        amount,
        unit: "шт",
        shop: p.shop,
        pack: p.pack
      };
    }
    const k = amount / 100;
    return {
      id: productId,
      p: p.p * k,
      f: p.f * k,
      c: p.c * k,
      kcal: p.kcal * k,
      label: p.name,
      amount,
      unit: p.unit,
      shop: p.shop,
      pack: p.pack
    };
  }

  function itemMacros(item) {
    return macrosFromAmount(item.id, item.g);
  }

  function sumRows(rows) {
    return rows.reduce((a, r) => ({
      p: a.p + r.p,
      f: a.f + r.f,
      c: a.c + r.c,
      kcal: a.kcal + r.kcal
    }), { p: 0, f: 0, c: 0, kcal: 0 });
  }

  function mealMacros(template) {
    const rows = template.items.map(itemMacros);
    return {
      title: template.title,
      cook: template.cook || "Готовьте привычным способом до готовности.",
      rows,
      totals: sumRows(rows)
    };
  }

  function scaleMeal(meal, factor) {
    const rows = meal.rows.map((r) => {
      const raw = r.amount * factor;
      const amount = niceAmount(r.id, r.unit, raw);
      return macrosFromAmount(r.id, amount);
    });
    return {
      title: meal.title,
      cook: meal.cook,
      rows,
      totals: sumRows(rows)
    };
  }

  function hashProfile(profile) {
    const raw = [profile.sex, profile.age, profile.height, profile.weight, profile.activity, profile.goal, profile.name].join("|");
    let h = 0;
    for (let i = 0; i < raw.length; i += 1) h = ((h << 5) - h + raw.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function mulberry32(seed) {
    let t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(list, rand) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function waterTarget(weight) {
    return round(Math.min(2.5, Math.max(1.5, weight * 0.03)), 1);
  }

  function mealProductIds(template) {
    return template.items.map((x) => x.id).filter((id) => !["oil", "butter", "sourcream"].includes(id));
  }

  function overlaps(a, b) {
    const setB = new Set(b);
    return a.some((id) => setB.has(id));
  }

  function pickDayMeals(pools) {
    const order = ["lunch", "dinner", "breakfast", "snack"];
    const chosen = {};
    const usedProducts = new Set();
    const usedTitles = new Set();
    const pickedIdx = {};

    function dfs(pos) {
      if (pos >= order.length) return true;
      const mealKey = order[pos];
      for (let i = 0; i < pools[mealKey].length; i += 1) {
        const meal = pools[mealKey][i];
        if (usedTitles.has(meal.title)) continue;
        const ids = mealProductIds(meal);
        if (overlaps(ids, [...usedProducts])) continue;
        chosen[mealKey] = meal;
        pickedIdx[mealKey] = i;
        usedTitles.add(meal.title);
        ids.forEach((id) => usedProducts.add(id));
        if (dfs(pos + 1)) return true;
        ids.forEach((id) => usedProducts.delete(id));
        usedTitles.delete(meal.title);
        delete chosen[mealKey];
        delete pickedIdx[mealKey];
      }
      return false;
    }

    const ok = dfs(0);
    if (!ok) {
      // absolute fallback should be rare; take first unique titles
      order.forEach((mealKey) => {
        const idx = pools[mealKey].findIndex((m) => !usedTitles.has(m.title));
        const meal = pools[mealKey][idx < 0 ? 0 : idx];
        chosen[mealKey] = meal;
        pickedIdx[mealKey] = idx < 0 ? 0 : idx;
        usedTitles.add(meal.title);
      });
    }

    // remove chosen meals from pools in reverse index order per queue
    order.forEach((mealKey) => {
      const idx = pickedIdx[mealKey];
      if (typeof idx === "number" && idx >= 0) pools[mealKey].splice(idx, 1);
    });
    return chosen;
  }

  function buildPlan(targets, profile) {
    const historyKey = "pn-history-v1";
    const history = JSON.parse(localStorage.getItem(historyKey) || "{}");
    const profileKey = [profile.sex, profile.age, profile.height, profile.weight, profile.activity, profile.goal].join(":");
    const prev = history[profileKey] || { titles: {}, cycle: 0 };
    const cycle = Number(prev.cycle || 0);
    const rand = mulberry32(hashProfile(profile) + cycle * 9973 + 13);

    const pools = {};
    MEALS.forEach((mealKey) => {
      const source = window.PN_MEAL_TEMPLATES[mealKey] || [];
      const banned = new Set(prev.titles?.[mealKey] || []);
      const fresh = shuffle(source.filter((x) => !banned.has(x.title)), rand);
      const reused = shuffle(source.filter((x) => banned.has(x.title)), rand);
      let pool = fresh.concat(reused);
      const seen = new Set();
      pool = pool.filter((x) => {
        if (seen.has(x.title)) return false;
        seen.add(x.title);
        return true;
      });
      while (pool.length < DAYS * 3) pool = pool.concat(shuffle(source, rand));
      pools[mealKey] = pool;
    });

    const usedNow = { breakfast: [], lunch: [], snack: [], dinner: [] };
    const plan = Array.from({ length: DAYS }, (_, dayIndex) => {
      const selected = pickDayMeals(pools);
      const base = {};
      MEALS.forEach((mealKey) => {
        usedNow[mealKey].push(selected[mealKey].title);
        base[mealKey] = mealMacros(selected[mealKey]);
      });
      const dayKcal = MEALS.reduce((s, k) => s + base[k].totals.kcal, 0);
      const factor = targets.kcal / Math.max(dayKcal, 1);
      const scaled = {};
      MEALS.forEach((k) => { scaled[k] = scaleMeal(base[k], factor); });
      const totals = MEALS.reduce((a, k) => ({
        p: a.p + scaled[k].totals.p,
        f: a.f + scaled[k].totals.f,
        c: a.c + scaled[k].totals.c,
        kcal: a.kcal + scaled[k].totals.kcal
      }), { p: 0, f: 0, c: 0, kcal: 0 });
      return {
        day: dayIndex + 1,
        meals: scaled,
        totals,
        waterLiters: waterTarget(profile.weight)
      };
    });

    history[profileKey] = { cycle: cycle + 1, titles: usedNow, updatedAt: new Date().toISOString() };
    localStorage.setItem(historyKey, JSON.stringify(history));
    return plan;
  }

  function shoppingList(plan) {
    const map = new Map();
    plan.forEach((day) => {
      MEALS.forEach((mealKey) => {
        day.meals[mealKey].rows.forEach((row) => {
          const key = row.id || row.label;
          const prev = map.get(key) || {
            id: row.id,
            label: row.label,
            unit: row.unit,
            amount: 0,
            shop: row.shop,
            pack: row.pack
          };
          prev.amount += row.amount;
          map.set(key, prev);
        });
      });
    });
    return [...map.values()]
      .map((x) => ({
        ...x,
        amount: niceAmount(x.id, x.unit, x.amount)
      }))
      .sort((a, b) => a.label.localeCompare(b.label, "ru"));
  }

  function renderTargets(targets, profile) {
    const water = waterTarget(profile.weight);
    els.targets.innerHTML = `
      <div class="card">
        <h2>Ваша норма</h2>
        <div class="grid-4">
          <div><span>Калории</span><strong>${targets.kcal}</strong></div>
          <div><span>Белки</span><strong>${targets.protein} г</strong></div>
          <div><span>Жиры</span><strong>${targets.fat} г</strong></div>
          <div><span>Углеводы</span><strong>${targets.carbs} г</strong></div>
        </div>
        <p class="muted">Базовый обмен ${targets.bmr} ккал · расход с активностью ${targets.tdee} ккал · цель: ${
          ({ cut: "снижение", keep: "поддержание", gain: "набор" })[profile.goal]
        }</p>
        <div class="water-note">
          <strong>Вода.</strong> Ориентир — около <b>${water} л</b> воды и других несладких напитков в день. Считайте воду, чай и супы. В жару и при тренировках можно чуть больше. Если редко хочется пить и моча светлая — обычно этого достаточно. Это ориентир, не жёсткая норма.
        </div>
      </div>`;
  }

  function renderDays(plan, targets) {
    els.days.innerHTML = plan.map((day) => `
      <article class="day card">
        <div class="day-head">
          <h3>День ${day.day}</h3>
          <div class="macros">
            <span>${round(day.totals.kcal)} ккал</span>
            <span>Б ${round(day.totals.p)} г</span>
            <span>Ж ${round(day.totals.f)} г</span>
            <span>У ${round(day.totals.c)} г</span>
          </div>
        </div>
        <p class="muted small">Цель дня: ${targets.kcal} ккал · Б ${targets.protein} · Ж ${targets.fat} · У ${targets.carbs} · вода ≈ ${day.waterLiters} л</p>
        ${MEALS.map((key) => {
          const meal = day.meals[key];
          return `
            <div class="meal">
              <div class="meal-title">
                <strong>${MEAL_LABEL[key]}: ${meal.title}</strong>
                <span>${round(meal.totals.kcal)} ккал · Б ${round(meal.totals.p)} · Ж ${round(meal.totals.f)} · У ${round(meal.totals.c)}</span>
              </div>
              <ul>${meal.rows.map((r) => `<li>${r.label} — ${round(r.amount)}${r.unit}</li>`).join("")}</ul>
              <p class="cook"><strong>Как готовить:</strong> ${meal.cook}</p>
            </div>`;
        }).join("")}
      </article>`).join("");
  }

  function renderShopping(list) {
    els.shopping.innerHTML = `
      <div class="card">
        <h2>Список покупок на 14 дней</h2>
        <p class="muted">Простые продукты из Пятёрочки, Магнита и Верного. Количества суммированы по всему плану.</p>
        <div class="shop-grid">
          ${list.map((x) => `
            <div class="shop-item">
              <strong>${x.label}</strong>
              <span>${x.amount} ${x.unit}</span>
              <em>${x.shop}</em>
              <small>${x.pack}</small>
            </div>`).join("")}
        </div>
      </div>`;
  }

  function readProfile() {
    const data = new FormData(els.form);
    return {
      name: String(data.get("name") || "").trim() || "Клиент",
      sex: String(data.get("sex")),
      age: Number(data.get("age")),
      height: Number(data.get("height")),
      weight: Number(data.get("weight")),
      activity: String(data.get("activity")),
      goal: String(data.get("goal"))
    };
  }

  function setStatus(text) {
    els.status.textContent = text;
  }

  function generate() {
    if (!ensureTrialActive()) return;
    const profile = readProfile();
    const ageInput = els.form.age;
    if (!(profile.age >= 18 && profile.age <= 90)) {
      ageInput.setCustomValidity("Возраст должен быть от 18 лет. Питание детей приложение не рассчитывает.");
      ageInput.reportValidity();
      setStatus("Возраст должен быть от 18 лет. Питание детей это приложение не рассчитывает.");
      els.result.hidden = true;
      return;
    }
    ageInput.setCustomValidity("");
    if (!(profile.height > 100 && profile.weight > 30)) {
      setStatus("Проверьте рост и вес.");
      return;
    }
    applyTheme(profile.sex);
    const targets = calcTargets(profile);
    const plan = buildPlan(targets, profile);
    const list = shoppingList(plan);
    renderTargets(targets, profile);
    renderDays(plan, targets);
    renderShopping(list);
    els.result.hidden = false;
    els.result.dataset.payload = JSON.stringify({ profile, targets, plan, list, createdAt: new Date().toISOString() });
    setStatus(`Меню на 14 дней для ${profile.name} готово. Триал активен.`);
    els.result.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function saveLocal() {
    if (!ensureTrialActive()) return;
    if (!els.result.dataset.payload) {
      setStatus("Сначала соберите меню.");
      return;
    }
    localStorage.setItem("pn-plan-v1", els.result.dataset.payload);
    setStatus("План сохранён в этом браузере.");
  }

  function loadLocal() {
    if (!ensureTrialActive()) return;
    const raw = localStorage.getItem("pn-plan-v1");
    if (!raw) {
      setStatus("Сохранённый план не найден.");
      return;
    }
    const data = JSON.parse(raw);
    els.form.name.value = data.profile.name;
    els.form.sex.value = data.profile.sex;
    els.form.age.value = data.profile.age;
    els.form.height.value = data.profile.height;
    els.form.weight.value = data.profile.weight;
    els.form.activity.value = data.profile.activity;
    els.form.goal.value = data.profile.goal;
    applyTheme(data.profile.sex);
    renderTargets(data.targets, data.profile);
    renderDays(data.plan, data.targets);
    renderShopping(data.list);
    els.result.hidden = false;
    els.result.dataset.payload = raw;
    setStatus("Загружен сохранённый план.");
  }

  function printSection(mode) {
    if (!ensureTrialActive()) return;
    if (!els.result.dataset.payload) {
      setStatus("Сначала соберите меню.");
      return;
    }
    document.body.classList.remove("print-menu", "print-shop");
    document.body.classList.add(mode);
    const cleanup = () => {
      document.body.classList.remove("print-menu", "print-shop");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  }

  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    generate();
  });
  els.sex.addEventListener("change", () => applyTheme(els.sex.value));
  els.printMenuBtn.addEventListener("click", () => printSection("print-menu"));
  els.printShopBtn.addEventListener("click", () => printSection("print-shop"));
  els.saveBtn.addEventListener("click", saveLocal);
  els.loadBtn.addEventListener("click", loadLocal);
  applyTheme(els.sex.value);
  renderTrial();
})();
