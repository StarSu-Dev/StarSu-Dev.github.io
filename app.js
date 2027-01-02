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

  // Специализация класса (подкласс): выбор добавляет особенности в страницу и таблицу прогрессии.
  const specDataEl = document.getElementById("specialization-data");
  const specSelect = document.getElementById("specSelect");
  if (specDataEl && specSelect) {
    const data = JSON.parse(specDataEl.textContent);
    const article = document.querySelector("article.entity");
    const h1 = article?.querySelector(".entity-head h1");
    const info = document.getElementById("spec-info");
    const baseTitle = document.title;
    const specEsc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const classSkillsList = () => {
      if (!article) return null;
      const heading = [...article.querySelectorAll("h2")].find((h) => /классовые навыки/i.test(h.textContent || ""));
      if (!heading) return null;
      for (let el = heading.nextElementSibling; el; el = el.nextElementSibling) {
        if (el.tagName === "UL" || el.tagName === "OL") return el;
        if (/^H[1-6]$/.test(el.tagName)) break;
      }
      return null;
    };
    const setSpecParam = (slug) => {
      const url = new URL(location);
      if (slug) url.searchParams.set("spec", slug);
      else url.searchParams.delete("spec");
      if (url.hash.startsWith("#spec-")) url.hash = "";
      history.replaceState(null, "", url);
    };
    const clean = () => {
      if (article) {
        $$("[data-spec-injected], [data-spec-link-added]", article).forEach((n) => n.remove());
        $$("[data-spec-skill]", article).forEach((n) => { n.classList.remove("spec-skill"); n.removeAttribute("data-spec-skill"); });
      }
      if (h1) $$(".spec-h1-suffix", h1).forEach((n) => n.remove());
      document.title = baseTitle;
      if (info) { info.hidden = true; info.innerHTML = ""; }
    };
    const apply = (slug, opts = {}) => {
      const { updateUrl = true, scrollToHash = false } = opts;
      clean();
      const spec = data.specializations.find((s) => s.slug === slug) || null;
      specSelect.value = spec ? spec.slug : "";
      if (!spec) {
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
      if (info) {
        info.innerHTML = spec.noteHtml || "";
        info.hidden = !spec.noteHtml;
      }
      const skillList = classSkillsList();
      if (skillList) {
        const norm = (s) => String(s).toLowerCase().replace(/ё/g, "е");
        const wanted = new Set((spec.skills || []).map(norm));
        $$("li", skillList).forEach((li) => {
          const label = (li.textContent || "").split("(")[0].trim();
          if (!wanted.has(norm(label))) return;
          li.classList.add("spec-skill");
          li.setAttribute("data-spec-skill", "");
        });
      }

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
          spec.features.forEach((f) => {
            for (const lv of f.levels || []) {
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
              sep.className = "spec-sep";
              sep.setAttribute("data-spec-link-added", "");
              sep.textContent = " · ";
              cell.appendChild(sep);
            }
            const wrap = document.createElement("span");
            wrap.className = "spec-cell-links";
            wrap.setAttribute("data-spec-link-added", "");
            list.forEach((f, i) => {
              if (i) {
                const s = document.createElement("span");
                s.className = "spec-sep";
                s.textContent = " · ";
                wrap.appendChild(s);
              }
              const a = document.createElement("a");
              a.href = "#" + f.id;
              a.className = "spec-link";
              a.textContent = f.shortTitle;
              a.title = `Специализация «${spec.title}»: ${f.shortTitle}`;
              wrap.appendChild(a);
            });
            cell.appendChild(wrap);
          });
        }
      }

      if (article) {
        const featuresEnd = document.getElementById("spec-features-end");
        const featEls = data.classFeatures.map((cf) => document.getElementById(cf.anchor));
        const insertionPoint = (boundary) => {
          if (!boundary) return null;
          const featureCard = boundary.closest?.(".class-feature-card");
          if (featureCard) {
            const heading = featureCard.querySelector(":scope > h3");
            if (boundary === heading) return { parent: featureCard.parentNode, before: featureCard };
            const sub = boundary.closest(".class-subfeature");
            if (sub && featureCard.contains(sub)) return { parent: sub.parentNode, before: sub };
            return { parent: featureCard.parentNode, before: featureCard };
          }
          const card = boundary.closest?.(".exploit-card, .gift-ability, .gift-card, .field-breakthrough, .faculty-technique, .niche-ability");
          if (card) {
            const container = card.closest(".exploit-grid, .gifts-grid, .faculty-techniques, .niche-abilities");
            if (container && card.parentNode === container) return { parent: container, before: card };
            return { parent: card.parentNode, before: card };
          }
          return boundary.parentNode ? { parent: boundary.parentNode, before: boundary } : null;
        };
        const inserts = spec.features.map((f, order) => {
          const lvl = f.levels?.length ? Math.min(...f.levels) : Infinity;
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
        for (const { f, boundary } of inserts) {
          const node = document.createElement("section");
          node.className = "spec-feat-card class-feature-card";
          node.id = f.id;
          node.setAttribute("data-spec-injected", "");
          const badge = f.badge ? ` <span class="spec-badge">${specEsc(f.badge)}</span>` : "";
          node.innerHTML = `<h3>${f.titleHtml}${badge}<a class="anchor" href="#${specEsc(f.id)}" aria-label="Ссылка на раздел">#</a></h3>
<p class="statline spec-statline"><strong>[${specEsc(f.levelText)}]</strong></p>
<div class="spec-feat-body">${f.bodyHtml}</div>`;
          const point = insertionPoint(boundary);
          if (point) point.parent.insertBefore(node, point.before);
          else article.appendChild(node);
        }
      }

      if (scrollToHash && location.hash.startsWith("#spec-")) {
        const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (target) target.scrollIntoView({ block: "start" });
      }
    };
    specSelect.addEventListener("change", () => apply(specSelect.value));
    window.addEventListener("popstate", () => apply(new URLSearchParams(location.search).get("spec") || "", { updateUrl: false }));
    const initial = new URLSearchParams(location.search).get("spec") || "";
    if (initial || specSelect.value) apply(initial, { updateUrl: Boolean(initial), scrollToHash: true });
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
    const collator = new Intl.Collator("ru");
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
      const active = data.filters.map((f) => [f.key, params.get(f.key) ?? ""]).filter(([, val]) => Boolean(val));
      const shown = items.filter((it) => {
        if (q && !norm(it.title).includes(q) && !(it.meta && norm(it.meta).includes(q))) return false;
        return active.every(([key, val]) => it.values[key]?.some((v) => norm(v) === norm(val)));
      }).sort((a, b) => collator.compare(a.title, b.title));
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

  // Увеличение изображений: клик по картинке открывает полноэкранную лупу с масштабом и перетаскиванием.
  const entityArticle = document.querySelector("article.entity");
  if (entityArticle) {
    let lightbox = null;
    let lbStage = null;
    let lbImage = null;
    let lbCaption = null;
    let lbZoomLabel = null;
    let lbTrigger = null;
    let lbZoom = 1;
    let lbFitZoom = 1;
    let lbNaturalW = 0;
    let lbNaturalH = 0;
    let lbDrag = null;
    let lbDragged = false;

    const lbCaptionFor = (img) => {
      const fig = img.closest("figure");
      const figCaption = fig?.querySelector("figcaption")?.textContent?.trim();
      if (figCaption) return figCaption;
      if (img.closest(".entity-art")) {
        const title = entityArticle.querySelector(".entity-head h1")?.textContent?.trim();
        if (title) return title;
      }
      return img.alt?.trim() || "";
    };

    const lbApplySize = (focusX, focusY) => {
      if (!lbImage || !lbStage || !lbNaturalW || !lbNaturalH) return;
      const prev = lbZoom || 1;
      lbZoom = Math.min(6, Math.max(0.05, lbZoom));
      lbImage.style.width = `${Math.round(lbNaturalW * lbZoom)}px`;
      lbImage.style.height = `${Math.round(lbNaturalH * lbZoom)}px`;
      lbZoomLabel.textContent = `${Math.round(lbZoom * 100)}%`;
      const rect = lbStage.getBoundingClientRect();
      const ax = focusX ?? rect.left + rect.width / 2;
      const ay = focusY ?? rect.top + rect.height / 2;
      const relX = lbStage.scrollLeft + (ax - rect.left);
      const relY = lbStage.scrollTop + (ay - rect.top);
      const ratio = lbZoom / prev;
      requestAnimationFrame(() => {
        if (!lbStage) return;
        if (focusX != null || focusY != null) {
          lbStage.scrollLeft = Math.max(0, relX * ratio - (ax - rect.left));
          lbStage.scrollTop = Math.max(0, relY * ratio - (ay - rect.top));
        } else {
          lbStage.scrollLeft = Math.max(0, (lbStage.scrollWidth - lbStage.clientWidth) / 2);
          lbStage.scrollTop = Math.max(0, (lbStage.scrollHeight - lbStage.clientHeight) / 2);
        }
      });
    };

    const lbFit = () => {
      if (!lbStage || !lbNaturalW || !lbNaturalH) return;
      const rect = lbStage.getBoundingClientRect();
      const availW = Math.max(80, rect.width - 32);
      const availH = Math.max(80, rect.height - 32);
      lbFitZoom = Math.min(availW / lbNaturalW, availH / lbNaturalH, 1);
      lbZoom = lbFitZoom || 1;
      lbApplySize();
    };

    const lbZoomBy = (factor, clientX, clientY) => {
      lbZoom *= factor;
      lbApplySize(clientX, clientY);
    };

    const lbClose = () => {
      if (!lightbox) return;
      if (typeof lightbox.close === "function") lightbox.close();
      else {
        lightbox.removeAttribute("open");
        document.documentElement.classList.remove("lightbox-open");
      }
    };

    const lbEnsure = () => {
      if (lightbox) return;
      lightbox = document.createElement("dialog");
      lightbox.className = "lightbox";
      lightbox.setAttribute("aria-label", "Просмотр изображения");
      lightbox.innerHTML = `<div class="lightbox-inner">
<div class="lightbox-bar">
<button type="button" class="lightbox-btn" data-lb="out" aria-label="Уменьшить">−</button>
<span class="lightbox-zoom" aria-live="polite">100%</span>
<button type="button" class="lightbox-btn" data-lb="in" aria-label="Увеличить">+</button>
<button type="button" class="lightbox-btn lightbox-fit" data-lb="fit">По размеру</button>
<button type="button" class="lightbox-btn lightbox-fit" data-lb="actual">1:1</button>
<button type="button" class="lightbox-btn lightbox-close" data-lb="close" aria-label="Закрыть">×</button>
</div>
<div class="lightbox-stage" tabindex="0"><img class="lightbox-img" alt="" decoding="async"></div>
<p class="lightbox-caption"></p>
</div>`;
      document.body.appendChild(lightbox);
      lbStage = $(".lightbox-stage", lightbox);
      lbImage = $(".lightbox-img", lightbox);
      lbCaption = $(".lightbox-caption", lightbox);
      lbZoomLabel = $(".lightbox-zoom", lightbox);

      lightbox.addEventListener("click", (e) => {
        const btn = e.target.closest?.("[data-lb]");
        if (btn) {
          const action = btn.dataset.lb;
          if (action === "in") lbZoomBy(1.25);
          else if (action === "out") lbZoomBy(0.8);
          else if (action === "fit") lbFit();
          else if (action === "actual") { lbZoom = 1; lbApplySize(); }
          else if (action === "close") lbClose();
          return;
        }
        if (e.target === lightbox || e.target === lbStage) {
          if (!lbDragged) lbClose();
          return;
        }
      });
      lightbox.addEventListener("cancel", (e) => { e.preventDefault(); lbClose(); });
      lightbox.addEventListener("close", () => {
        document.documentElement.classList.remove("lightbox-open");
        const trigger = lbTrigger;
        lbTrigger = null;
        if (trigger && typeof trigger.focus === "function") trigger.focus();
      });
      lbImage.addEventListener("load", () => {
        lbNaturalW = lbImage.naturalWidth || 1;
        lbNaturalH = lbImage.naturalHeight || 1;
        lbFit();
      });
      lbImage.addEventListener("error", () => {
        if (lbCaption) {
          lbCaption.textContent = "Не удалось загрузить изображение";
          lbCaption.hidden = false;
        }
      });
      lbImage.addEventListener("click", () => {
        if (lbDragged) { lbDragged = false; return; }
        if (Math.abs(lbZoom - lbFitZoom) < 0.02) { lbZoom = Math.max(1, lbFitZoom * 2); lbApplySize(); }
        else lbFit();
      });
      lbStage.addEventListener("wheel", (e) => {
        e.preventDefault();
        lbZoomBy(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY);
      }, { passive: false });
      lbStage.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        if (lbStage.scrollWidth <= lbStage.clientWidth && lbStage.scrollHeight <= lbStage.clientHeight) return;
        lbDrag = { x: e.clientX, y: e.clientY, left: lbStage.scrollLeft, top: lbStage.scrollTop };
        lbStage.setPointerCapture?.(e.pointerId);
      });
      lbStage.addEventListener("pointermove", (e) => {
        if (!lbDrag) return;
        const dx = e.clientX - lbDrag.x;
        const dy = e.clientY - lbDrag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) lbDragged = true;
        lbStage.scrollLeft = lbDrag.left - dx;
        lbStage.scrollTop = lbDrag.top - dy;
      });
      const endDrag = () => {
        if (!lbDrag) return;
        lbDrag = null;
        setTimeout(() => { lbDragged = false; }, 0);
      };
      lbStage.addEventListener("pointerup", endDrag);
      lbStage.addEventListener("pointercancel", endDrag);
      document.addEventListener("keydown", (e) => {
        if (!lightbox.open) return;
        if (e.key === "+" || e.key === "=") { e.preventDefault(); lbZoomBy(1.25); }
        else if (e.key === "-" || e.key === "_") { e.preventDefault(); lbZoomBy(0.8); }
        else if (e.key === "0") { e.preventDefault(); lbFit(); }
        else if (e.key === "1") { e.preventDefault(); lbZoom = 1; lbApplySize(); }
        else if (e.key === "ArrowLeft") { lbStage.scrollLeft -= 60; e.preventDefault(); }
        else if (e.key === "ArrowRight") { lbStage.scrollLeft += 60; e.preventDefault(); }
        else if (e.key === "ArrowUp") { lbStage.scrollTop -= 60; e.preventDefault(); }
        else if (e.key === "ArrowDown") { lbStage.scrollTop += 60; e.preventDefault(); }
      });
    };

    const lbOpen = (img) => {
      lbEnsure();
      lbTrigger = img;
      lbNaturalW = 0;
      lbNaturalH = 0;
      lbZoom = 1;
      lbFitZoom = 1;
      lbDragged = false;
      const cap = lbCaptionFor(img);
      lbCaption.textContent = cap;
      lbCaption.hidden = !cap;
      lbImage.alt = img.alt || cap;
      lbImage.removeAttribute("style");
      lbImage.src = img.currentSrc || img.src;
      document.documentElement.classList.add("lightbox-open");
      if (typeof lightbox.showModal === "function") lightbox.showModal();
      else lightbox.setAttribute("open", "");
      if (lbImage.complete && lbImage.naturalWidth) {
        lbNaturalW = lbImage.naturalWidth;
        lbNaturalH = lbImage.naturalHeight;
        requestAnimationFrame(lbFit);
      }
      requestAnimationFrame(() => {
        const closeBtn = $(".lightbox-close", lightbox);
        closeBtn?.focus();
      });
    };

    const enhanceImages = () => {
      $$("article.entity img").forEach((img) => {
        if (img.closest(".lightbox") || img.classList.contains("thumb")) return;
        if (!img.hasAttribute("tabindex")) img.setAttribute("tabindex", "0");
        if (!img.hasAttribute("role")) img.setAttribute("role", "button");
        if (!img.hasAttribute("aria-label")) img.setAttribute("aria-label", `Увеличить изображение${img.alt ? ": " + img.alt : ""}`);
        img.classList.add("zoomable");
      });
    };
    enhanceImages();
    new MutationObserver(enhanceImages).observe(entityArticle, { childList: true, subtree: true });

    document.addEventListener("click", (e) => {
      const img = e.target.closest?.("article.entity img");
      if (!img || img.closest(".lightbox")) return;
      e.preventDefault();
      lbOpen(img);
    });
    document.addEventListener("keydown", (e) => {
      if (lightbox?.open) return;
      if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("article.entity img")) {
        e.preventDefault();
        lbOpen(e.target);
      }
    });
  }
})();
