document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const chat = document.getElementById("chat");
  const suggestions = document.getElementById("suggestions");
  if (!form || !chat || typeof techniques === "undefined") return;

  const all = [...techniques, ...studies];
  const byId = {};
  all.forEach((c) => (byId[c.id] = c));

  const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const textOf = {};
  all.forEach((c) => {
    const own = Object.values(c).filter((v) => typeof v === "string").join(" ");
    const rel = links
      .filter((l) => l.technique === c.id || l.study === c.id)
      .map((l) => [l.confirmed, l.conditions].join(" "))
      .join(" ");
    textOf[c.id] = (own + " " + rel).toLowerCase();
  });
  const headOf = {};
  all.forEach((c) => (headOf[c.id] = (c.heading + " " + c.short).toLowerCase()));

  const STOP_WORDS = new Set([
    "как", "что", "для", "при", "это", "или", "чтобы", "есть", "быть", "про", "какие",
    "какой", "какая", "мне", "если", "где", "когда", "чем", "его", "она", "они", "все",
    "известно", "нужно", "можно", "сделать", "делать", "хочу", "подскажи", "расскажи",
    "скажи", "сайт", "очень", "ещё", "еще", "лучше", "такое", "есть"
  ]);
  const STOP_PREFIX = ["баннер", "реклам", "исслед", "приём", "прием"];

  const SYNONYMS = [
    [/мобил|телефон|смартфон/, ["мобил", "телеф"]],
    [/ярк|контраст|цвет/, ["ярк", "эмоци"]],
    [/текст/, ["текст"]],
    [/лиц|взгляд|фото/, ["лиц", "взгляд"]],
    [/эмоци|настроен/, ["эмоци", "нейтр"]],
    [/анимац|движ|гиф|gif/, ["анимац"]],
    [/всплыв|попап|pop|окно|модальн/, ["всплыв", "окно"]],
    [/нативн|лент/, ["нативн", "лент"]],
    [/клик|ctr|конверс/, ["клик", "ctr"]],
    [/запомин|памят|вспомин|узнаван/, ["запомин", "узнаван", "вспомин"]],
    [/измер|метрик|оцен|аналит/, ["измер", "узнаван"]],
    [/место|располож|сверху|справа|колонк|размест|позици/, ["зон", "колонк", "располож"]],
    [/игр|приложен|app/, ["игр", "приложен"]],
    [/повтор|частот/, ["повтор"]],
    [/раздраж|навязч|бесит/, ["раздраж", "помех"]],
    [/тема|тематик|релевант|контекст/, ["тематич", "совпад"]],
    [/задач|цель|поиск/, ["задач", "цел"]]
  ];

  const HARM = /вред|риск|не работа|плох|избега|ошибк|мешает|хуже|опасн/;
  const GOOD = /помога|работает|улучш|повыс|снизи|эффектив|что делать|увелич|как сдела/;

  const stem = (w) => (w.length <= 4 ? w : w.slice(0, Math.max(4, w.length - 3)));

  function parse(query) {
    const q = query.toLowerCase();
    const words = q.match(/[a-zа-яё0-9]+/g) || [];
    const stems = new Set();
    words.forEach((w) => {
      if (STOP_WORDS.has(w)) return;
      if (STOP_PREFIX.some((p) => w.startsWith(p))) return;
      if (w.length < 3) return;
      stems.add(stem(w));
    });
    SYNONYMS.forEach(([re, add]) => {
      if (re.test(q)) add.forEach((s) => stems.add(s));
    });
    return { q, stems: [...stems] };
  }

  function score(c, parsed) {
    let s = 0;
    parsed.stems.forEach((st) => {
      if (headOf[c.id].includes(st)) s += 3;
      else if (textOf[c.id].includes(st)) s += 1;
    });
    if (s === 0) return 0;
    if (c.kind === "technique") {
      const rows = links.filter((l) => l.technique === c.id);
      if (HARM.test(parsed.q) && rows.some((l) => l.effect === "harms")) s += 2;
      if (GOOD.test(parsed.q) && rows.some((l) => l.effect === "reduces")) s += 1;
    }
    return s;
  }

  function verdict(rows) {
    const e = new Set(rows.map((l) => l.effect));
    const good = e.has("reduces");
    const bad = e.has("harms");
    if (good && bad) return "Данные противоречивы";
    if (e.has("none") && (good || bad || e.has("conditional"))) return "Данные неоднозначны";
    if (bad) return "Осторожно: может навредить";
    if (good) return "Есть подтверждение пользы";
    if (e.has("conditional")) return "Работает при условиях";
    if (e.has("info")) return "Важно для оценки баннеров";
    return "Данных мало";
  }

  const gotoLink = (id) =>
    `<a href="#" class="assistant-link" data-goto="${id}">Показать карточку</a>`;

  function techBlock(t) {
    const rows = links.filter((l) => l.technique === t.id);
    const direct = rows.filter((l) => l.strength === "direct").length;
    const best = rows.find((l) => l.strength === "direct") || rows[0];
    const names = rows.map((l) => esc(byId[l.study].short)).join("; ");
    return `<div class="assistant-card">
      <p class="assistant-title">${esc(t.heading)}</p>
      <p>${t.summary}</p>
      <p class="assistant-meta">${verdict(rows)} · исследований: ${rows.length}, прямых: ${direct}</p>
      ${best ? `<p><b>Опора:</b> ${best.confirmed} (${esc(byId[best.study].short)})</p>` : ""}
      <p class="assistant-meta">Источники: ${names}</p>
      <p>${gotoLink(t.id)}</p>
    </div>`;
  }

  function studyBlock(s) {
    const n = links.filter((l) => l.study === s.id).length;
    return `<div class="assistant-card">
      <p class="assistant-title">${esc(s.short)}: ${esc(s.heading)}</p>
      <p>${s.summary}</p>
      ${s.sample ? `<p class="assistant-meta">Выборка: ${s.sample}</p>` : ""}
      <p class="assistant-meta">Ограничения: ${s.limits}</p>
      <p class="assistant-meta">Проверяет приёмов: ${n}</p>
      <p>${gotoLink(s.id)}</p>
    </div>`;
  }

  const EXAMPLES = [
    "Как сделать баннер заметнее на мобильном?",
    "Помогает ли яркий контраст?",
    "Что известно про текстовые баннеры?",
    "Какие приёмы могут навредить?",
    "Стоит ли использовать всплывающие окна?"
  ];

  const exampleButtons = () =>
    `<div class="assistant-examples">${EXAMPLES.map(
      (q) => `<button type="button" class="suggestion" data-question="${esc(q)}">${esc(q)}</button>`
    ).join("")}</div>`;

  function answer(query) {
    const parsed = parse(query);

    if (/привет|здравств|что умеешь|что ты умеешь|помощь|help/.test(parsed.q) && parsed.stems.length === 0) {
      return `<p>Я отвечаю только по карточкам этой базы: ${techniques.length} приёмов и ${studies.length} исследований. Могу найти подходящие приёмы, показать, чем они подтверждены, и дать ссылку на карточку.</p>
        <p>Попробуйте спросить:</p>${exampleButtons()}`;
    }

    const scored = all
      .map((c) => ({ c, s: score(c, parsed) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s);

    const techs = scored.filter((x) => x.c.kind === "technique").slice(0, 3).map((x) => x.c);
    const studs = scored.filter((x) => x.c.kind === "research").slice(0, 2).map((x) => x.c);

    if (techs.length === 0 && studs.length === 0) {
      return `<p>В базе не нашлось карточек по этому вопросу. Я не добавляю информацию из головы, поэтому отвечаю только тем, что есть в карточках.</p>
        <p>Можно спросить, например:</p>${exampleButtons()}`;
    }

    let html = `<p>Нашёл в базе: приёмов — ${techs.length}, исследований — ${studs.length}. Показываю самые подходящие.</p>`;
    if (techs.length) html += `<p class="assistant-section">Приёмы</p>` + techs.map(techBlock).join("");
    if (studs.length) html += `<p class="assistant-section">Исследования</p>` + studs.map(studyBlock).join("");
    html += `<p class="assistant-meta">Выводы взяты из карточек, число участников и ограничения указаны там же.</p>`;
    return html;
  }

  function addMessage(kind, html) {
    const div = document.createElement("div");
    div.className = `message message-${kind}`;
    div.innerHTML = html;
    chat.appendChild(div);
    chat.scrollTop = chat.scrollHeight;
    return div;
  }

  function ask(text) {
    const q = text.trim();
    if (!q) return;
    addMessage("user", `<p>${esc(q)}</p>`);
    const wait = addMessage("bot", "<p>Ищу в базе…</p>");
    setTimeout(() => {
      wait.innerHTML = answer(q);
      chat.scrollTop = chat.scrollHeight;
    }, 350);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value;
    input.value = "";
    ask(text);
  });

  const onQuestionClick = (e) => {
    const btn = e.target.closest("[data-question]");
    if (btn) ask(btn.dataset.question);
  };
  suggestions.addEventListener("click", onQuestionClick);
  chat.addEventListener("click", (e) => {
    onQuestionClick(e);
    const go = e.target.closest("[data-goto]");
    if (go) {
      e.preventDefault();
      if (typeof window.showCard === "function") window.showCard(go.dataset.goto);
    }
  });
});