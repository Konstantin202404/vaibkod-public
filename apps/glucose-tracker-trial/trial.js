(function () {
  var TRIAL = window.GT_TRIAL || null;
  var banner = document.getElementById("trial-banner");
  var lock = document.getElementById("trial-lock");

  function pad(n) {
    return String(n).length < 2 ? "0" + n : String(n);
  }

  function getTrialState() {
    if (!TRIAL || !TRIAL.days) return null;
    var key = TRIAL.key || "gt-trial-start-v1";
    var startedAt = null;
    try {
      startedAt = localStorage.getItem(key);
    } catch (e) {
      return null;
    }
    if (!startedAt) {
      startedAt = new Date().toISOString();
      try {
        localStorage.setItem(key, startedAt);
      } catch (e) {}
    }
    var start = new Date(startedAt);
    var usedDays = Math.floor((Date.now() - start.getTime()) / 86400000);
    var left = Math.max(0, TRIAL.days - usedDays);
    var endsAt = new Date(start.getTime() + TRIAL.days * 86400000);
    return {
      left: left,
      expired: left <= 0,
      endsAt: pad(endsAt.getDate()) + "." + pad(endsAt.getMonth() + 1) + "." + endsAt.getFullYear(),
      codeword: TRIAL.codeword || "глюкоза"
    };
  }

  function renderTrial() {
    var trial = getTrialState();
    if (!trial) return;
    if (banner) {
      banner.hidden = false;
      banner.innerHTML = trial.expired
        ? "<strong>Триал завершён.</strong> Бесплатный доступ на " + TRIAL.days + " дней закончился. Напишите в сообщения сообщества слово <b>" + trial.codeword + "</b>."
        : "<strong>Триал " + TRIAL.days + " дней.</strong> Осталось <b>" + trial.left + "</b>, до " + trial.endsAt + ". Напишите в сообщения сообщества слово <b>" + trial.codeword + "</b>.";
    }
    if (trial.expired && lock) {
      lock.hidden = false;
    }
  }

  renderTrial();
})();
