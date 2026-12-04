// Клиентские «островки»: тема, оглавление, переключатель специализаций, поиск на лету, фильтры.
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // Тема: системная по умолчанию, выбор запоминается (NFR-7).
  const themeBtn = $("#theme-toggle");
  const saved = localStorage.getItem("starsu-theme");
  if (saved) document.documentElement.dataset.theme = saved;
  themeBtn?.addEventListener("click", () => {
    const next = (document.documentElement.dataset.theme === "dark" || (!saved && matchMedia("(prefers-color-scheme: dark)").matches)) ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("starsu-theme", next);
  });

  // Оглавление (FR-9).
  const tocBtn = $("#toc-btn"), toc = $("#toc");
  tocBtn?.addEventListener("click", () => { toc.hidden = !toc.hidden; });

  // Переключатель специализаций (FR-14): меняет ячейки с data-cell, выбор в адресе и localStorage.
  $$(".options-bar").forEach((bar) => {
    const storeKey = "starsu-option:" + bar.dataset.group;
    const variants = {};
    $$("script[data-cell-variants]").forEach((s) => Object.assign(variants, JSON.parse(s.textContent)));
    const chips = $$(".chip", bar);
    const apply = (key) => {
      chips.forEach((ch) => ch.toggleAttribute("aria-pressed", ch.dataset.option === key));
      $$("[data-cell]").forEach((td) => {
        const text = variants[td.dataset.cell]?.[bar.dataset.group + ":" + key];
        if (text === undefined) return;
        const dot = $(".opt-dot", td);
        td.textContent = text;
        if (dot) td.appendChild(dot);
      });
      localStorage.setItem(storeKey, key);
      const url = new URL(location);
      url.searchParams.set(bar.dataset.group, key);
      history.replaceState(null, "", url);
    };
    chips.forEach((ch) => ch.addEventListener("click", () => apply(ch.dataset.option)));
    const savedOpt = localStorage.getItem(storeKey) || new URLSearchParams(location.search).get(bar.dataset.group);
    if (savedOpt && chips.some((ch) => ch.dataset.option === savedOpt)) apply(savedOpt);
  });

  // Раздел: клиентская фильтрация по встроенному списку (работает и на GitHub Pages).
  const sectionData = document.getElementById("section-data");
  const list = document.getElementById("entity-list");
  if (sectionData && list) {
    const data = JSON.parse(sectionData.textContent);
    const items = data.items;
    const norm = (s) => s.toLowerCase().replace(/ё/g, "е");
    const render = () => {
      const params = new URLSearchParams(location.search);
      const q = norm((params.get("q") ?? "").trim());
      const active = data.filters.map((f) => [f.key, params.get(f.key) ?? ""].filter(Boolean));
      const shown = items.filter((it) => {
        if (q && !norm(it.title).includes(q) && !(it.meta && norm(it.meta).includes(q))) return false;
        return active.every(([key, val]) => it.values[key]?.some((v) => norm(v) === norm(val)));
      });
      list.innerHTML = shown.map((it) =>
        `<li><a href="/${data.route}/${it.slug}">${it.title}</a>${it.meta ? ` <span class="muted">${it.meta}</span>` : ""}</li>`).join("") || '<li class="muted">Ничего не найдено.</li>';
      // Синхронизируем поля формы с адресом (FR-10).
      const form = list.closest("article, main, body").querySelector(".section-filters") ?? document.querySelector(".section-filters");
      if (form) {
        const qi = form.querySelector('input[name="q"]');
        if (qi && qi.value !== (params.get("q") ?? "")) qi.value = params.get("q") ?? "";
        data.filters.forEach((f) => { const sel = form.querySelector(`select[data-filter="${f.key}"]`); if (sel && sel.value !== (params.get(f.key) ?? "")) sel.value = params.get(f.key) ?? ""; });
      }
    };
    // Правка адреса из полей формы — без перезагрузки.
    const form = document.querySelector(".section-filters");
    if (form) {
      form.addEventListener("submit", (e) => { e.preventDefault(); syncUrl(); });
      const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
      const syncUrl = debounce(() => {
        const params = new URLSearchParams();
        const qi = form.querySelector('input[name="q"]');
        if (qi && qi.value.trim()) params.set("q", qi.value.trim());
        data.filters.forEach((f) => { const sel = form.querySelector(`select[data-filter="${f.key}"]`); if (sel && sel.value) params.set(f.key, sel.value); });
        const qs = params.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
        render();
      }, 200);
      form.addEventListener("input", syncUrl);
      $$("select", form).forEach((sel) => sel.addEventListener("change", syncUrl));
    }
    window.addEventListener("popstate", render);
    render();
  }

  // Фильтры раздела на серверной вёрстке тоже сабмитятся сами.
  $$(".filter select").forEach((sel) => sel.addEventListener("change", () => sel.closest("form").requestSubmit()));

  // Поиск на лету (FR-8). На статике /api/search недоступен — тихо пропускаем.
  const input = document.querySelector('.searchbox input[name="q"], .section-filters input[name="q"]');
  const live = $("#live-results");
  if (input && live && input.closest('form[action="/search"], .searchbox')) {
    let timer, last = input.value;
    input.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const q = input.value.trim();
        if (q.length < 2) { live.innerHTML = ""; return; }
        try {
          const res = await fetch("/api/search?q=" + encodeURIComponent(q));
          if (!res.ok) return;
          const hits = await res.json();
          live.innerHTML = !hits.length ? "" : `<div class="live">${hits.map((h) =>
            `<a href="${h.url}">${h.title}</a><p class="snippet">${h.snippet}</p>`).join("")}</div>`;
        } catch { /* статический хостинг: подсказки недоступны */ }
      }, 200);
    });
  }
})();
