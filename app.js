document.addEventListener("DOMContentLoaded", () => {
  const all = [...techniques, ...studies];
  const byId = {};
  all.forEach((c) => (byId[c.id] = c));

  const GROUPS = ["banner", "place", "page", "device", "method", "metric", "year", "trust"];
  const RANK = { high: 3, mid: 2, low: 1 };
  const EFFECT = {
    reduces: "Снижает слепоту",
    harms: "Может навредить",
    none: "Не влияет",
    info: "Важно для оценки",
    conditional: "Работает при условиях"
  
  };
  const STRENGTH = {
    direct: "Прямое доказательство",
    indirect: "Косвенное доказательство",
    theory: "Теоретическое предположение"
  };
  const TRUST = { high: "Высокий", mid: "Средний", low: "Низкий" };

  const toArr = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const plural = (n, f) => {
    const a = Math.abs(n) % 100;
    const b = a % 10;
    if (a > 10 && a < 20) return f[2];
    if (b > 1 && b < 5) return f[1];
    if (b === 1) return f[0];
    return f[2];
  };

  const state = {
    query: "",
    type: "all",
    filters: {},
    open: new Set(),
    selected: new Set()
  };
  GROUPS.forEach((g) => (state.filters[g] = new Set()));

  const tagsOf = {};
  all.forEach((c) => {
    const t = {};
    if (c.kind === "research") {
      GROUPS.forEach((g) => (t[g] = toArr(c.tags[g])));
    } else {
      const ss = links.filter((l) => l.technique === c.id).map((l) => byId[l.study]);
      GROUPS.forEach((g) => {
        if (g === "banner") {
          t[g] = toArr(c.banner);
        } else if (g === "trust") {
          const best = ss
            .map((s) => s.tags.trust)
            .sort((a, b) => RANK[b] - RANK[a])[0];
          t[g] = best ? [best] : [];
        } else {
          t[g] = [...new Set(ss.flatMap((s) => toArr(s.tags[g])))];
        }
      });
    }
    tagsOf[c.id] = t;
  });

  const searchText = {};
  all.forEach((c) => {
    searchText[c.id] = Object.values(c)
      .filter((v) => typeof v === "string")
      .join(" ")
      .toLowerCase();
  });

  const passFilters = (c) =>
    GROUPS.every((g) => {
      const sel = state.filters[g];
      if (sel.size === 0) return true;
      return tagsOf[c.id][g].some((v) => sel.has(v));
    });
  const passSearch = (c) => !state.query || searchText[c.id].includes(state.query);
  const passType = (c) => state.type === "all" || state.type === c.kind;

  const body = document.getElementById("library-body");
  const resultCount = document.getElementById("result-count");
  const emptyState = document.getElementById("empty-state");
  const searchInput = document.getElementById("search-input");
  const typeButtons = document.querySelectorAll(".filter");
  const chips = document.querySelectorAll(".chip");
  const filtersToggle = document.getElementById("filters-toggle");
  const filtersCount = document.getElementById("filters-count");

  const field = (label, value) =>
    value ? `<div class="lib-field"><dt>${label}</dt><dd>${value}</dd></div>` : "";

  const linkBlocks = (c) => {
    const rows = links.filter((l) => l.technique === c.id || l.study === c.id);
    if (rows.length === 0) return "";
    const title =
      c.kind === "technique"
        ? "Исследования по этому приёму"
        : "Приёмы, связанные с исследованием";
    const items = rows
      .map((l) => {
        const other = byId[c.kind === "technique" ? l.study : l.technique];
        return `
          <div class="lib-link lib-link-${l.effect}">
            <p class="lib-link-title"><button type="button" class="lib-goto" data-goto="${other.id}">${esc(other.short)} →</button></p>
            <p class="lib-link-tags">${EFFECT[l.effect]} · ${STRENGTH[l.strength]}</p>
            <p>${l.confirmed}</p>
            ${l.conditions ? `<p><b>Условия:</b> ${l.conditions}</p>` : ""}
            ${l.limit ? `<p><b>Ограничение:</b> ${l.limit}</p>` : ""}
          </div>`;
      })
      .join("");
    return `<div class="lib-links"><p class="lib-links-title">${title}</p>${items}</div>`;
  };

  const metaLine = (c) => {
    const rows = links.filter((l) => l.technique === c.id || l.study === c.id);
    const n = rows.length;
    if (c.kind === "technique") {
      const risk = rows.some((l) => l.effect === "harms") ? " · есть риск" : "";
      return `Исследований: ${n}${risk}`;
    }
    return `Проверяет ${n} ${plural(n, ["приём", "приёма", "приёмов"])}`;
  };

  const details = (c) => {
    if (c.kind === "technique") {
      return `<dl class="lib-fields">
        ${field("Проблема", c.problem)}
        ${field("Механизм", c.mechanism)}
        ${field("Как применять", c.how)}
        ${field("Когда не работает", c.whenNot)}
        ${field("Метрики", c.metrics)}
      </dl>${linkBlocks(c)}`;
    }
    return `<dl class="lib-fields">
      ${field("Название в статье", esc(c.title))}
      ${field("Авторы и год", `${esc(c.authors)}, ${c.year}`)}
      ${field("Метод", c.method)}
      ${field("Выборка", c.sample)}
      ${field("Что сравнивали", c.compared)}
      ${field("Результат", c.result)}
      ${field("Размер эффекта", c.effect)}
      ${field("Ограничения", c.limits)}
      ${field("Уровень доверия (наша оценка)", TRUST[c.trust])}
    </dl>
    <a class="lib-source" href="${c.url}" target="_blank" rel="noopener">Открыть источник ↗</a>
    ${linkBlocks(c)}`;
  };

  const cardHtml = (c) => {
    const open = state.open.has(c.id);
    const onMap = state.selected.has(c.id);
    const kindLabel = c.kind === "technique" ? "Приём" : "Исследование";
    return `
      <article class="lib-card lib-${c.kind} ${open ? "is-open" : ""}" data-id="${c.id}">
        <div class="lib-card-head" role="button" tabindex="0" aria-expanded="${open}">
          <span class="lib-kind">${kindLabel}${c.year ? " · " + c.year : ""}</span>
          <h3>${c.heading}</h3>
          <p>${c.summary}</p>
          <p class="lib-meta">${metaLine(c)}</p>
        </div>
        <div class="lib-card-more">${details(c)}</div>
        <div class="lib-card-foot">
          <button type="button" class="map-add ${onMap ? "is-on" : ""}" data-action="map">
            ${onMap ? "Убрать с карты" : "На карту"}
          </button>
          <span class="lib-open-hint">${open ? "Нажми на заголовок, чтобы свернуть" : "Нажми на заголовок, чтобы открыть"}</span>
        </div>
      </article>`;
  };

  function renderLibrary() {
    const visible = all.filter((c) => passSearch(c) && passFilters(c) && passType(c));

    if (state.type === "all") {
      const tech = visible.filter((c) => c.kind === "technique");
      const res = visible.filter((c) => c.kind === "research");
      const zone = (title, list, emptyText) => `
        <div class="zone">
          <h2 class="zone-title">${title} <span>${list.length}</span></h2>
          <div class="zone-stack">
            ${list.length ? list.map(cardHtml).join("") : `<p class="zone-empty">${emptyText}</p>`}
          </div>
        </div>`;
      body.className = "library-body library-split";
      body.innerHTML =
        zone("Приёмы", tech, "Нет подходящих приёмов") +
        zone("Исследования", res, "Нет подходящих исследований");
    } else {
      body.className = "library-body library-grid";
      body.innerHTML = visible.map(cardHtml).join("");
    }

    resultCount.textContent =
      visible.length === 1 ? "Найдена 1 карточка" : `Найдено карточек: ${visible.length}`;
    filtersCount.textContent = `Найдено: ${visible.length}`;
    emptyState.hidden = visible.length > 0;
  }

  const mapSvg = document.getElementById("evidence-map");
  const mapEmpty = document.getElementById("map-empty");
  const mapCount = document.getElementById("map-count");

  const wrap = (text, max, maxLines) => {
    const words = String(text).split(" ");
    const lines = [];
    let line = "";
    words.forEach((w) => {
      if ((line + " " + w).trim().length <= max) {
        line = (line + " " + w).trim();
      } else {
        lines.push(line);
        line = w;
      }
    });
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      const cut = lines.slice(0, maxLines);
      cut[maxLines - 1] = cut[maxLines - 1].replace(/.{0,2}$/, "") + "…";
      return cut;
    }
    return lines;
  };

  function renderMap() {
    const manual = [...state.selected].filter((id) => passFilters(byId[id]));
    const hidden = state.selected.size - manual.length;

    const vis = new Map();
    manual.forEach((id) => vis.set(id, false));
    manual.forEach((id) => {
      links.forEach((l) => {
        const other = l.technique === id ? l.study : l.study === id ? l.technique : null;
        if (other && !vis.has(other) && passFilters(byId[other])) vis.set(other, true);
      });
    });

    const filtersOn = GROUPS.some((g) => state.filters[g].size > 0);
    const autoMode = state.selected.size === 0 && filtersOn;
    if (autoMode) {
      const passed = new Set(all.filter(passFilters).map((c) => c.id));
      links.forEach((l) => {
        if (passed.has(l.technique) && passed.has(l.study)) {
          vis.set(l.technique, false);
          vis.set(l.study, false);
        }
      });
    }

    const counted = autoMode ? [...vis.keys()] : manual;
    const nT = counted.filter((id) => byId[id].kind === "technique").length;
    const nR = counted.length - nT;
    const parts = [];
    if (nT) parts.push(`${nT} ${plural(nT, ["приём", "приёма", "приёмов"])}`);
    if (nR) parts.push(`${nR} ${plural(nR, ["исследование", "исследования", "исследований"])}`);

    let counter = "Ничего не выбрано";
    if (autoMode) {
      counter = parts.length
        ? "Показано по фильтрам: " + parts.join(" и ")
        : "По фильтрам связей не нашлось";
    } else if (state.selected.size > 0) {
      counter = parts.length ? "Выбрано: " + parts.join(" и ") : "Выбранное скрыто фильтрами";
      if (hidden > 0 && parts.length) counter += ` · скрыто фильтрами: ${hidden}`;
    }
    mapCount.textContent = counter;

    if (vis.size === 0) {
      mapSvg.classList.add("is-hidden");
      mapEmpty.classList.remove("is-hidden");
      mapEmpty.textContent = autoMode
        ? "Под выбранные фильтры не нашлось карточек со связями. Измени фильтры."
        : state.selected.size > 0
        ? "Выбранные карточки скрыты фильтрами. Измени или сбрось фильтры."
        : "Добавь приём или исследование из библиотеки кнопкой «На карту», либо выбери фильтры.";
      mapSvg.innerHTML = "";
      return;
    }

    mapSvg.classList.remove("is-hidden");
    mapEmpty.classList.add("is-hidden");

    const ts = techniques.filter((t) => vis.has(t.id));
    const rs = studies.filter((s) => vis.has(s.id));
    const W = 960;
    const NW = 270;
    const NH = 84;
    const GAP = 18;
    const ROW = NH + GAP;
    const rows = Math.max(ts.length, rs.length);
    const H = rows * ROW - GAP + 20;
    const leftX = 10;
    const rightX = W - 10 - NW;
    const offL = 10 + ((rows - ts.length) * ROW) / 2;
    const offR = 10 + ((rows - rs.length) * ROW) / 2;

    const pos = {};
    ts.forEach((t, i) => (pos[t.id] = { x: leftX, y: offL + i * ROW }));
    rs.forEach((s, i) => (pos[s.id] = { x: rightX, y: offR + i * ROW }));

    const widths = { direct: 3.5, indirect: 2.2, theory: 1.4 };
    const edges = links
      .filter((l) => vis.has(l.technique) && vis.has(l.study))
      .map((l) => {
        const a = pos[l.technique];
        const b = pos[l.study];
        const x1 = a.x + NW;
        const y1 = a.y + NH / 2;
        const x2 = b.x;
        const y2 = b.y + NH / 2;
        return `<path class="medge medge-${l.effect}" style="stroke-width:${widths[l.strength]}"
          d="M ${x1} ${y1} C ${x1 + 120} ${y1}, ${x2 - 120} ${y2}, ${x2} ${y2}">
          <title>${esc(byId[l.technique].short)} → ${esc(byId[l.study].short)}: ${EFFECT[l.effect]}, ${STRENGTH[l.strength].toLowerCase()}</title>
        </path>`;
      })
      .join("");

    const node = (c) => {
      const p = pos[c.id];
      const auto = vis.get(c.id);
      const isTech = c.kind === "technique";
      const pad = isTech ? 26 : 14;
      const lines = isTech
        ? wrap(c.short, 28, 2)
        : [c.short, ...wrap(c.heading, 30, 1)];
      const texts = lines
        .map(
          (line, i) =>
            `<text class="mtext ${!isTech && i === 0 ? "mtext-strong" : ""}" x="${p.x + pad}" y="${p.y + 26 + i * 18}">${esc(line)}</text>`
        )
        .join("");
      return `<g class="mnode mnode-${c.kind} ${auto ? "is-auto" : ""}">
        <rect x="${p.x}" y="${p.y}" width="${NW}" height="${NH}" rx="${isTech ? 42 : 10}"/>
        ${texts}
        <text class="mlink" x="${p.x + pad}" y="${p.y + 70}" data-show="${c.id}">показать карточку</text>
      </g>`;
    };

    mapSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    mapSvg.innerHTML = edges + ts.map(node).join("") + rs.map(node).join("");
  }

  const renderAll = () => {
    renderLibrary();
    renderMap();
  };

  const updateBadge = () => {
    const count = document.querySelectorAll(".chip.is-on").length;
    filtersToggle.dataset.count = count > 0 ? count : "";
  };

  const clearFilters = () => {
    GROUPS.forEach((g) => state.filters[g].clear());
    chips.forEach((chip) => chip.classList.remove("is-on"));
    updateBadge();
  };

  const setType = (value) => {
    state.type = value;
    typeButtons.forEach((b) => b.classList.toggle("is-active", b.dataset.filter === value));
  };

  const resetAll = () => {
    state.query = "";
    searchInput.value = "";
    setType("all");
    clearFilters();
  };

  function showCard(id) {
    const c = byId[id];
    if (!(passFilters(c) && passSearch(c) && passType(c))) resetAll();
    state.open.add(id);
    document.querySelector('.tab[data-view="library"]').click();
    renderAll();
    const el = body.querySelector(`[data-id="${id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("flash");
    }
  }

  function toggleSelect(id) {
    if (state.selected.has(id)) state.selected.delete(id);
    else state.selected.add(id);
    const on = state.selected.has(id);
    body.querySelectorAll(`[data-id="${id}"] [data-action="map"]`).forEach((btn) => {
      btn.classList.toggle("is-on", on);
      btn.textContent = on ? "Убрать с карты" : "На карту";
    });
    renderMap();
  }

  body.addEventListener("click", (e) => {
    const go = e.target.closest("[data-goto]");
    if (go) {
      showCard(go.dataset.goto);
      return;
    }
    const btn = e.target.closest('[data-action="map"]');
    if (btn) {
      toggleSelect(btn.closest(".lib-card").dataset.id);
      return;
    }
    if (e.target.closest("a")) return;
    const head = e.target.closest(".lib-card-head");
    if (head) {
      const card = head.closest(".lib-card");
      const id = card.dataset.id;
      const open = card.classList.toggle("is-open");
      if (open) state.open.add(id);
      else state.open.delete(id);
      head.setAttribute("aria-expanded", open);
      const hint = card.querySelector(".lib-open-hint");
      hint.textContent = open
        ? "Нажми на заголовок, чтобы свернуть"
        : "Нажми на заголовок, чтобы открыть";
    }
  });

  body.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("lib-card-head")) {
      e.preventDefault();
      e.target.click();
    }
  });

  mapSvg.addEventListener("click", (e) => {
    const target = e.target.closest("[data-show]");
    if (target) showCard(target.dataset.show);
  });

  document.getElementById("map-clear").addEventListener("click", () => {
    state.selected.clear();
    body.querySelectorAll('[data-action="map"]').forEach((btn) => {
      btn.classList.remove("is-on");
      btn.textContent = "На карту";
    });
    renderMap();
  });

  searchInput.addEventListener("input", () => {
    state.query = searchInput.value.trim().toLowerCase();
    renderAll();
  });

  typeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      setType(button.dataset.filter);
      renderLibrary();
    });
  });

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const set = state.filters[chip.dataset.group];
      const value = chip.dataset.value;
      if (set.has(value)) {
        set.delete(value);
        chip.classList.remove("is-on");
      } else {
        set.add(value);
        chip.classList.add("is-on");
      }
      updateBadge();
      renderAll();
    });
  });

  document.getElementById("filters-reset").addEventListener("click", () => {
    clearFilters();
    renderAll();
  });
  window.showCard = showCard;
  renderAll();
});