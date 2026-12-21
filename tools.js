document.addEventListener("DOMContentLoaded", () => {
  const fmt = (n, d = 0) =>
    n.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
  const num = (id) => parseFloat(String(document.getElementById(id).value).replace(",", "."));
  const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const calcBtn = document.getElementById("calc-button");
  const calcOut = document.getElementById("calc-result");

  calcBtn.addEventListener("click", () => {
    const imp = num("calc-impressions");
    const ctr = num("calc-ctr");
    const b = num("calc-blind");
    const t = num("calc-target");

    const bad =
      [imp, ctr, b, t].some(Number.isNaN) ||
      imp < 0 || ctr < 0 || ctr > 100 || b < 0 || b > 99 || t < 0 || t > 99;
    if (bad) {
      calcOut.textContent =
        "Проверьте значения: показы не меньше 0, CTR от 0 до 100, доли не заметивших от 0 до 99.";
      return;
    }

    const bs = b / 100;
    const ts = t / 100;
    const clicks = (imp * ctr) / 100;
    const ctrSeen = ctr / (1 - bs);
    if (ctrSeen > 100) {
      calcOut.textContent =
        "При таких значениях CTR среди заметивших баннер получается больше 100%. Проверьте CTR и долю не заметивших.";
      return;
    }

    const ifAll = clicks / (1 - bs);
    const lost = ifAll - clicks;
    const atTarget = ifAll * (1 - ts);
    const gain = atTarget - clicks;
    const ctrAfter = (ctr * (1 - ts)) / (1 - bs);
    const sign = gain > 0 ? "+" : gain < 0 ? "−" : "";
    const word = gain > 0 ? "больше" : gain < 0 ? "меньше" : "без изменений";

    calcOut.innerHTML = `
      <p><b>Сейчас:</b> около ${fmt(clicks)} кликов при CTR ${fmt(ctr, 2)}%.</p>
      <p><b>CTR среди тех, кто увидел баннер:</b> ${fmt(ctrSeen, 2)}%.</p>
      <p><b>Потери из-за незамеченного баннера:</b> около ${fmt(lost)} кликов. Столько добавилось бы, если бы баннер видели все.</p>
      <p><b>Если не замечать будут ${fmt(t)}%:</b> около ${fmt(atTarget)} кликов, CTR ${fmt(ctrAfter, 2)}%. Разница: ${sign}${fmt(Math.abs(gain))} (${word}).</p>
      <p class="tool-note">Допущение: те, кто заметил баннер, кликают с одинаковой частотой до и после изменения. Это сценарная оценка, а не прогноз.</p>`;
  });

  const hypBtn = document.getElementById("hyp-button");
  const hypOut = document.getElementById("hyp-result");
  if (typeof techniques === "undefined") return;

  const byId = {};
  [...techniques, ...studies].forEach((c) => (byId[c.id] = c));
  const toArr = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

  const info = {};
  techniques.forEach((t) => {
    const rows = links.filter((l) => l.technique === t.id);
    const ss = rows.map((l) => byId[l.study]);
    const union = (g) => new Set(ss.flatMap((s) => toArr(s.tags[g])));
    info[t.id] = {
      rows,
      place: union("place"),
      device: union("device"),
      page: union("page"),
      metric: union("metric"),
      direct: rows.filter((l) => l.strength === "direct").length
    };
  });

  const LABEL = {
    page: {
      info: "информационной странице",
      shop: "странице интернет-магазина",
      landing: "лендинге",
      app: "экране мобильного приложения"
    },
    place: {
      top: "сверху страницы",
      side: "сбоку",
      inside: "внутри контента",
      bottom: "внизу страницы",
      popup: "всплывающий"
    },
    device: { desktop: "на десктопе", mobile: "на мобильном" },
    goal: { notice: "заметность баннера", memory: "запоминание баннера", click: "CTR баннера" }
  };
  const MEASURE = {
    notice: "Доля пользователей, посмотревших на баннер (айтрекинг, записи сессий или данные о видимости блока).",
    memory: "Доля узнавших баннер в опросе после сессии.",
    click: "CTR в группах A и B."
  };

  const scoreOf = (id, v) => {
    const i = info[id];
    let s = 0;
    if (i.place.has(v.place)) s += 2;
    if (i.device.has(v.device)) s += 2;
    else if (i.device.size) s -= 1;
    if (i.page.has(v.page)) s += 1;
    if (i.metric.has(v.goal)) s += 2;
    return s;
  };

  const goLink = (id, text) =>
    `<a href="#" class="assistant-link" data-goto="${id}">${text}</a>`;

  hypBtn.addEventListener("click", () => {
    const v = {
      page: document.getElementById("hyp-page").value,
      place: document.getElementById("hyp-place").value,
      device: document.getElementById("hyp-device").value,
      goal: document.getElementById("hyp-goal").value
    };

    const scored = techniques.map((t) => ({ t, s: scoreOf(t.id, v), i: info[t.id] }));

    const positive = scored
      .filter((x) => x.i.rows.some((l) => l.effect === "reduces" || l.effect === "conditional"))
      .sort((a, b) => b.s - a.s || b.i.direct - a.i.direct);
    const risky = scored
      .filter((x) => x.i.rows.some((l) => l.effect === "harms") && x.s >= 1)
      .sort((a, b) => b.s - a.s);

    if (positive.length === 0) {
      hypOut.textContent = "В базе пока нет подходящих приёмов.";
      return;
    }

    const main = positive[0];
    const alts = positive.slice(1, 3);
    const risks = risky.filter((x) => x.t.id !== main.t.id).slice(0, 2);
    const t = main.t;
    const best =
      main.i.rows.find((l) => l.strength === "direct" && l.effect !== "harms") || main.i.rows[0];
    const bestStudy = byId[best.study];

    const matched = [];
    const missing = [];
    const check = (name, set, value) => {
      if (set.has(value)) matched.push(name);
      else missing.push(name);
    };
    check("место", main.i.place, v.place);
    check("устройство", main.i.device, v.device);
    check("тип страницы", main.i.page, v.page);
    check("метрика", main.i.metric, v.goal);

    const pageHasData = studies.some((s) => toArr(s.tags.page).includes(v.page));

    let html = `
      <p class="assistant-section">Гипотеза</p>
      <div class="assistant-card">
        <p>Если на ${LABEL.page[v.page]} ${LABEL.device[v.device]} для баннера (${LABEL.place[v.place]}) применить приём «${esc(t.heading)}», то ${LABEL.goal[v.goal]} будет выше, чем у текущего баннера.</p>
        <p class="assistant-meta">Эксперимент: группа A видит текущий баннер, группа B видит вариант с приёмом. Остальные условия одинаковы.</p>
      </div>

      <p class="assistant-section">Почему так думаем</p>
      <p>${t.mechanism}</p>
      <p><b>Опора:</b> ${best.confirmed} (${esc(bystudyShort(bestStudy))})</p>
      <p class="assistant-meta">Ограничение исследования: ${best.limit || bestStudy.limits}</p>

      <p class="assistant-section">Как измерять</p>
      <p>${MEASURE[v.goal]}</p>

      <p class="assistant-section">Совпадение с условиями</p>
      <p>Совпадает: ${matched.length ? matched.join(", ") : "ничего"}.${missing.length ? ` Не подтверждено исследованиями: ${missing.join(", ")}.` : ""}</p>
      <p class="assistant-meta">Когда не работает: ${t.whenNot}</p>
      <p>${goLink(t.id, "Показать карточку приёма")}</p>`;

    if (!pageHasData) {
      html += `<p class="assistant-meta">Для выбранного типа страницы в базе нет исследований, поэтому подбор опирается на данные с других типов страниц.</p>`;
    }

    if (alts.length) {
      html += `<p class="assistant-section">Что ещё проверить</p>` +
        alts.map((x) => `<p>${esc(x.t.heading)} — ${goLink(x.t.id, "карточка")}</p>`).join("");
    }

    if (risks.length) {
      html += `<p class="assistant-section">Чего лучше избегать</p>` +
        risks.map((x) => {
          const h = x.i.rows.find((l) => l.effect === "harms");
          return `<p>${esc(x.t.heading)}: ${h.confirmed} ${goLink(x.t.id, "карточка")}</p>`;
        }).join("");
    }

    hypOut.innerHTML = html;
  });

  function bystudyShort(s) {
    return s.short;
  }

  hypOut.addEventListener("click", (e) => {
    const go = e.target.closest("[data-goto]");
    if (go) {
      e.preventDefault();
      if (typeof window.showCard === "function") window.showCard(go.dataset.goto);
    }
  });
});