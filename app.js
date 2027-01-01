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

  // Архетип класса (как на PF1): выбор меняет ссылки в таблице прогрессии и добавляет особенности архетипа.
  const archDataEl = document.getElementById("archetype-data");
  const archSelect = document.getElementById("archSelect");
  const archSection = document.getElementById("arch-section");
  if (archDataEl && archSelect && archSection) {
    const data = JSON.parse(archDataEl.textContent);
    const article = document.querySelector("article.entity");
    const h1 = article?.querySelector(".entity-head h1");
    const info = document.getElementById("arch-info");
    const legend = document.getElementById("arch-legend");
    const baseTitle = document.title;
    const archEsc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const setArchParam = (slug) => {
      const url = new URL(location);
      if (slug) url.searchParams.set("arch", slug);
      else url.searchParams.delete("arch");
      if (!slug && url.hash.startsWith("#arch-")) url.hash = "";
      history.replaceState(null, "", url);
    };
    const clean = () => {
      if (!article) return;
      $$("[data-arch-injected], [data-arch-link-added]", article).forEach((n) => n.remove());
      $$(".arch-h1-suffix", h1 ?? document).forEach((n) => n.remove());
      document.title = baseTitle;
      if (info) { info.hidden = true; info.innerHTML = ""; }
      if (legend) legend.hidden = true;
    };
    const apply = (slug, opts = {}) => {
      const { updateUrl = true, scrollToHash = false } = opts;
      clean();
      const arch = data.archetypes.find((a) => a.slug === slug) || null;
      archSelect.value = arch ? arch.slug : "";
      if (!arch) {
        if (updateUrl) setArchParam("");
        return;
      }
      if (updateUrl) setArchParam(arch.slug);
      if (h1) {
        const suffix = document.createElement("span");
        suffix.className = "arch-h1-suffix";
        suffix.textContent = " · " + arch.title;
        h1.appendChild(suffix);
      }
      document.title = `${data.title} · ${arch.title} — ${data.typeOne}`;
      if (info) { info.innerHTML = arch.noteHtml; info.hidden = false; }
      if (legend) legend.hidden = false;

      if (article && data.progressionBlockId != null) {
        const table = article.querySelector(`.table-wrap[data-block-id="${data.progressionBlockId}"] table`);
        if (table) {
          let colIdx = -1;
          for (const tr of table.querySelectorAll("thead tr")) {
            let col = 0;
            for (const th of tr.children) {
              const span = Number(th.getAttribute("colspan") || 1);
              if (colIdx < 0 && /особенност|прочее/i.test(th.textContent || "")) colIdx = col;
              col += span;
            }
            if (colIdx >= 0) break;
          }
          if (colIdx < 0) colIdx = 1;
          const byLevel = new Map();
          arch.features.forEach((f) => {
            for (const lv of f.levels) {
              if (!byLevel.has(lv)) byLevel.set(lv, []);
              byLevel.get(lv).push(f);
            }
          });
          table.querySelectorAll("tbody tr").forEach((tr) => {
            const first = tr.children[0];
            const lv = parseInt((first?.textContent || "").trim(), 10);
            const list = byLevel.get(lv);
            const cell = tr.children[colIdx];
            if (!list || !cell) return;
            if ((cell.textContent || "").trim()) {
              const sep = document.createElement("span");
              sep.className = "arch-sep";
              sep.setAttribute("data-arch-link-added", "");
              sep.textContent = " · ";
              cell.appendChild(sep);
            }
            const wrap = document.createElement("span");
            wrap.className = "arch-cell-links";
            wrap.setAttribute("data-arch-link-added", "");
            list.forEach((f, i) => {
              if (i) {
                const s = document.createElement("span");
                s.className = "arch-sep";
                s.textContent = " · ";
                wrap.appendChild(s);
              }
              const a = document.createElement("a");
              a.href = "#" + f.id;
              a.className = "arch-link";
              a.textContent = f.shortTitle + (f.optional ? " (опц.)" : "");
              a.title = `Архетип «${arch.title}»${f.optional ? " (опционально)" : ""}`;
              wrap.appendChild(a);
            });
            cell.appendChild(wrap);
          });
        }
      }

      if (article) {
        const featuresEnd = document.getElementById("arch-features-end");
        const featEls = data.classFeatures.map((cf) => document.getElementById(cf.anchor));
        const inserts = arch.features.map((f, order) => {
          const lvl = f.levels.length ? Math.min(...f.levels) : Infinity;
          let idx = -1;
          data.classFeatures.forEach((cf, i) => {
            if (!cf.levels.length) return;
            if (Math.min(...cf.levels) <= lvl) idx = i;
          });
          let boundary = featuresEnd;
          let pos = data.classFeatures.length;
          if (idx >= 0 && idx + 1 < featEls.length && featEls[idx + 1]) {
            boundary = featEls[idx + 1];
            pos = idx + 1;
          } else if (idx < 0 && featEls[0]) {
            boundary = featEls[0];
            pos = 0;
          }
          return { f, order, boundary, pos };
        }).sort((a, b) => a.pos - b.pos || a.order - b.order);
        let prevPos = null;
        let prevGroup = null;
        for (const { f, boundary, pos } of inserts) {
          const sameRun = prevPos === pos && Boolean(f.group) && f.group === prevGroup;
          const node = document.createElement("section");
          node.className = "arch-feat-card";
          node.id = f.id;
          node.setAttribute("data-arch-injected", "");
          const parts = [];
          if (f.group && !sameRun) parts.push(`<p class="arch-feat-group">${f.group}</p>`);
          if (f.groupLeadHtml) parts.push(`<div class="arch-group-lead">${f.groupLeadHtml}</div>`);
          parts.push(`<h3>${f.titleHtml} <span class="arch-badge">архетип</span>${f.optional ? ' <span class="arch-badge arch-badge-opt">опционально</span>' : ""}<a class="anchor" href="#${f.id}" aria-label="Ссылка на раздел">#</a></h3>`);
          parts.push(`<p class="statline arch-statline"><strong>[${archEsc(f.levelText)}]</strong></p>`);
          parts.push(`<div class="arch-feat-body">${f.bodyHtml}</div>`);
          node.innerHTML = parts.join("\n");
          if (boundary && boundary.parentNode) boundary.parentNode.insertBefore(node, boundary);
          else article.appendChild(node);
          prevPos = pos;
          prevGroup = f.group;
        }
      }

      if (scrollToHash && location.hash.startsWith("#arch-")) {
        const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (target) target.scrollIntoView({ block: "start" });
      }
    };
    archSelect.addEventListener("change", () => apply(archSelect.value));
    window.addEventListener("popstate", () => apply(new URLSearchParams(location.search).get("arch") || "", { updateUrl: false }));
    const initialArch = new URLSearchParams(location.search).get("arch") || "";
    if (initialArch || archSelect.value) apply(initialArch, { updateUrl: Boolean(initialArch), scrollToHash: true });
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
