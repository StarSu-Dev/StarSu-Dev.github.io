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

  // Специализация класса (подкласс): выбор показывает описание выбранной специализации.
  const specDataEl = document.getElementById("specialization-data");
  const specSelect = document.getElementById("specSelect");
  if (specDataEl && specSelect) {
    const data = JSON.parse(specDataEl.textContent);
    const article = document.querySelector("article.entity");
    const h1 = article?.querySelector(".entity-head h1");
    const info = document.getElementById("spec-info");
    const baseTitle = document.title;
    const setSpecParam = (slug) => {
      const url = new URL(location);
      if (slug) url.searchParams.set("spec", slug);
      else url.searchParams.delete("spec");
      history.replaceState(null, "", url);
    };
    const apply = (slug, opts = {}) => {
      const { updateUrl = true } = opts;
      if (h1) $$(".spec-h1-suffix", h1).forEach((n) => n.remove());
      const spec = data.specializations.find((s) => s.slug === slug) || null;
      specSelect.value = spec ? spec.slug : "";
      if (!spec) {
        document.title = baseTitle;
        if (info) { info.hidden = true; info.innerHTML = ""; }
        if (updateUrl) setSpecParam("");
        return;
      }
      if (updateUrl) setSpecParam(spec.slug);
      if (h1) {
        const suffix = document.createElement("span");
        suffix.className = "spec-h1-suffix";
        suffix.textContent = " · " + spec.title;
        h1.appendChild(suffix);
      }
      document.title = `${data.title} · ${spec.title} — Класс`;
      if (info) { info.innerHTML = spec.noteHtml; info.hidden = false; }
    };
    specSelect.addEventListener("change", () => apply(specSelect.value));
    window.addEventListener("popstate", () => apply(new URLSearchParams(location.search).get("spec") || "", { updateUrl: false }));
    const initial = new URLSearchParams(location.search).get("spec") || "";
    if (initial || specSelect.value) apply(initial, { updateUrl: Boolean(initial) });
  }

  // Раздел: клиентская фильтрация по встроенному списку (работает и на GitHub Pages).
  const sectionData = document.getElementById("section-data");
  const list = document.getElementById("entity-list");
  if (sectionData && list) {
    const data = JSON.parse(sectionData.textContent);
    const items = data.items;
    const base = data.base ?? "";
    const norm = (s) => s.toLowerCase().replace(/ё/g, "е");
    const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const itemHtml = (it) => {
      const thumb = it.img
        ? `<img class="thumb" src="${escHtml(it.img)}" alt="" loading="lazy" decoding="async">`
        : `<span class="thumb thumb-empty" aria-hidden="true">${escHtml(it.title.slice(0, 1).toUpperCase())}</span>`;
      const badge = it.sourceCode ? `<span class="source-badge" title="${escHtml(it.sourceTitle ?? it.sourceCode)}">${escHtml(it.sourceCode)}</span>` : "";
      return data.withThumbs
        ? `<li><a class="entity-card" href="${base}/${data.route}/${escHtml(it.slug)}"><span class="thumb-wrap">${thumb}${badge}</span><span class="entity-card-body"><span class="entity-name">${escHtml(it.title)}</span>${it.titleEn ? `<span class="entity-name-en muted">${escHtml(it.titleEn)}</span>` : ""}${it.meta ? `<span class="muted">${escHtml(it.meta)}</span>` : ""}</span></a></li>`
        : `<li><a href="${base}/${data.route}/${escHtml(it.slug)}">${escHtml(it.title)}</a>${it.titleEn ? ` <span class="muted">${escHtml(it.titleEn)}</span>` : ""}${it.meta ? ` <span class="muted">${escHtml(it.meta)}</span>` : ""}</li>`;
    };
    const render = () => {
      const params = new URLSearchParams(location.search);
      const q = norm((params.get("q") ?? "").trim());
      const active = data.filters.map((f) => [f.key, params.get(f.key) ?? ""].filter(Boolean));
      const shown = items.filter((it) => {
        if (q && !norm(it.title).includes(q) && !(it.meta && norm(it.meta).includes(q))) return false;
        return active.every(([key, val]) => it.values[key]?.some((v) => norm(v) === norm(val)));
      });
      list.innerHTML = shown.map(itemHtml).join("") || '<li class="muted">Ничего не найдено.</li>';
      // Синхронизируем поля формы и вкладки с адресом (FR-10).
      const form = list.closest("article, main, body").querySelector(".section-filters") ?? document.querySelector(".section-filters");
      if (form) {
        const qi = form.querySelector('input[name="q"]');
        if (qi && qi.value !== (params.get("q") ?? "")) qi.value = params.get("q") ?? "";
        data.filters.forEach((f) => {
          const val = params.get(f.key) ?? "";
          const sel = form.querySelector(`select[data-filter="${f.key}"]`);
          if (sel && sel.value !== val) sel.value = val;
          $$(`.filter-tabs[data-filter="${f.key}"] .filter-chip`).forEach((chip) => {
            if (chip.dataset.filterValue === val) chip.setAttribute("aria-current", "true");
            else chip.removeAttribute("aria-current");
          });
        });
      }
    };
    // Активный фильтр из вкладок-источников.
    const activeChip = (key) => $(`.filter-tabs[data-filter="${key}"] .filter-chip[aria-current="true"]`)?.dataset.filterValue ?? "";
    // Правка адреса из полей формы и вкладок — без перезагрузки.
    const form = document.querySelector(".section-filters");
    if (form) {
      form.addEventListener("submit", (e) => { e.preventDefault(); syncUrl(); });
      const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
      const syncUrl = debounce(() => {
        const params = new URLSearchParams();
        const qi = form.querySelector('input[name="q"]');
        if (qi && qi.value.trim()) params.set("q", qi.value.trim());
        data.filters.forEach((f) => {
          const sel = form.querySelector(`select[data-filter="${f.key}"]`);
          const val = sel ? sel.value : activeChip(f.key);
          if (val) params.set(f.key, val);
        });
        const qs = params.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
        render();
      }, 200);
      form.addEventListener("input", syncUrl);
      $$("select", form).forEach((sel) => sel.addEventListener("change", syncUrl));
    }
    $$(".filter-tabs .filter-chip").forEach((chip) => chip.addEventListener("click", (e) => {
      e.preventDefault();
      const tabs = chip.closest(".filter-tabs");
      $$(".filter-chip", tabs).forEach((c) => c.removeAttribute("aria-current"));
      chip.setAttribute("aria-current", "true");
      const params = new URLSearchParams();
      const qi = form?.querySelector('input[name="q"]');
      if (qi && qi.value.trim()) params.set("q", qi.value.trim());
      data.filters.forEach((f) => {
        const sel = form?.querySelector(`select[data-filter="${f.key}"]`);
        const val = sel ? sel.value : activeChip(f.key);
        if (val) params.set(f.key, val);
      });
      const qs = params.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
      render();
    }));
    window.addEventListener("popstate", render);
    render();
  }

  // Фильтры раздела на серверной вёрстке тоже сабмитятся сами.
  $$(".filter select").forEach((sel) => sel.addEventListener("change", () => sel.closest("form").requestSubmit()));

  // Поиск на лету (FR-8). На статике /api/search недоступен — тихо пропускаем.
  const input = document.querySelector('.searchbox input[name="q"], .section-filters input[name="q"]');
  const live = $("#live-results");
  if (input && live && location.pathname === "/search") {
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
