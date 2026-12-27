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
    const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const itemHtml = (it) => {
      const thumb = it.img
        ? `<img class="thumb" src="${escHtml(it.img)}" alt="" loading="lazy" decoding="async">`
        : `<span class="thumb thumb-empty" aria-hidden="true">${escHtml(it.title.slice(0, 1).toUpperCase())}</span>`;
      const badge = it.sourceCode ? `<span class="source-badge" title="${escHtml(it.sourceTitle ?? it.sourceCode)}">${escHtml(it.sourceCode)}</span>` : "";
      return data.withThumbs
        ? `<li><a class="entity-card" href="/${data.route}/${escHtml(it.slug)}"><span class="thumb-wrap">${thumb}${badge}</span><span class="entity-card-body"><span class="entity-name">${escHtml(it.title)}</span>${it.titleEn ? `<span class="entity-name-en muted">${escHtml(it.titleEn)}</span>` : ""}${it.meta ? `<span class="muted">${escHtml(it.meta)}</span>` : ""}</span></a></li>`
        : `<li><a href="/${data.route}/${escHtml(it.slug)}">${escHtml(it.title)}</a>${it.titleEn ? ` <span class="muted">${escHtml(it.titleEn)}</span>` : ""}${it.meta ? ` <span class="muted">${escHtml(it.meta)}</span>` : ""}</li>`;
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
  // Правки читателей: ✎ у блока и всплывающая кнопка при выделении текста.
  const editDialog = $("#edit-dialog");
  if (editDialog) {
    const form = $("#edit-form");
    const statusEl = $("#edit-status");
    const targetEl = $("#edit-target");
    const textarea = form.elements.proposedText;
    const cfgEl = $("#edit-config");
    const editCfg = cfgEl ? JSON.parse(cfgEl.textContent) : null;
    const targetsEl = $("#edit-targets");
    const editTargets = targetsEl ? JSON.parse(targetsEl.textContent) : {};
    const editMode = editCfg?.mode;
    const githubMode = editMode === "github";
    const apiMode = editMode === "api";
    const staticMode = githubMode || apiMode;
    let target = null;
    let openedAt = 0;
    // Панель форматирования текста: обёртки для поддерживаемой разметки и вставка ссылок.
    const toolbar = $("#edit-toolbar");
    const linkPanel = $("#edit-link-panel");
    const linkTargetInput = $("#edit-link-target");
    const linkLabelInput = $("#edit-link-label");
    const linkTargetLabel = $("#edit-link-target-label");
    const linkStatus = $("#edit-link-status");
    const FORMATS = {
      bold: ["**", "**"], italic: ["*", "*"], code: ["`", "`"],
      strike: ["~~", "~~"], sup: ["^", "^"], sub: ["~", "~"],
    };
    let linkRange = null;
    let linkMode = "";
    const wrapSelection = (before, after) => {
      const start = textarea.selectionStart, end = textarea.selectionEnd;
      const value = textarea.value;
      if (start >= before.length && value.slice(start - before.length, start) === before
        && value.slice(end, end + after.length) === after) {
        const inner = value.slice(start, end);
        textarea.setRangeText(inner, start - before.length, end + after.length, "end");
        textarea.focus();
        textarea.setSelectionRange(start - before.length, start - before.length + inner.length);
        return;
      }
      const selected = value.slice(start, end);
      textarea.setRangeText(before + selected + after, start, end, "end");
      textarea.focus();
      if (selected) textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
      else textarea.setSelectionRange(start + before.length, start + before.length);
    };
    const closeLinkPanel = () => {
      if (!linkPanel) return;
      linkPanel.hidden = true;
      linkStatus.textContent = "";
      linkRange = null;
    };
    const openLinkPanel = (mode) => {
      linkMode = mode;
      linkRange = { start: textarea.selectionStart, end: textarea.selectionEnd };
      const selected = textarea.value.slice(linkRange.start, linkRange.end).trim();
      linkTargetLabel.textContent = mode === "wiki" ? "Запись" : "Адрес";
      linkTargetInput.placeholder = mode === "wiki" ? "Название записи или rules/slug" : "https://example.com";
      linkTargetInput.value = "";
      linkLabelInput.value = selected;
      linkStatus.textContent = "";
      linkPanel.hidden = false;
      linkTargetInput.focus();
    };
    const insertLink = () => {
      if (!linkRange) return;
      let value = linkTargetInput.value.trim();
      const label = linkLabelInput.value.replace(/\]/g, "").trim();
      if (!value) {
        linkStatus.textContent = linkMode === "wiki" ? "Укажите запись." : "Укажите адрес.";
        linkTargetInput.focus();
        return;
      }
      let text;
      if (linkMode === "wiki") {
        value = value.replace(/[\]|]/g, "").trim();
        if (!value) { linkStatus.textContent = "Некорректная цель ссылки."; linkTargetInput.focus(); return; }
        text = label ? `[[${value}|${label}]]` : `[[${value}]]`;
      } else {
        if (!/^(https?:|mailto:|\/|#)/i.test(value)) value = "https://" + value;
        if (/\s/.test(value)) { linkStatus.textContent = "В адресе не должно быть пробелов."; linkTargetInput.focus(); return; }
        text = `[${label || value}](${value})`;
      }
      const pos = linkRange.start + text.length;
      textarea.setRangeText(text, linkRange.start, linkRange.end, "end");
      textarea.focus();
      textarea.setSelectionRange(pos, pos);
      closeLinkPanel();
    };
    $$("button[data-format]", toolbar ?? editDialog).forEach((btn) => {
      btn.addEventListener("mousedown", (e) => e.preventDefault());
      btn.addEventListener("click", () => {
        const f = FORMATS[btn.dataset.format];
        if (f) wrapSelection(f[0], f[1]);
      });
    });
    $$("button[data-link]", toolbar ?? editDialog).forEach((btn) => {
      btn.addEventListener("mousedown", (e) => e.preventDefault());
      btn.addEventListener("click", () => openLinkPanel(btn.dataset.link));
    });
    $("#edit-link-insert")?.addEventListener("click", insertLink);
    $("#edit-link-cancel")?.addEventListener("click", () => { closeLinkPanel(); textarea.focus(); });
    linkPanel?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); insertLink(); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeLinkPanel(); textarea.focus(); }
    });
    editDialog.addEventListener("cancel", (e) => {
      if (linkPanel && !linkPanel.hidden) { e.preventDefault(); closeLinkPanel(); textarea.focus(); }
    });
    const openEditor = async (kind, id) => {
      $("#edit-fallback")?.remove();
      closeLinkPanel();
      if (staticMode) {
        const text = editTargets[`${kind}:${id}`];
        if (text === undefined) { alert("Не удалось загрузить текст."); return; }
        target = { kind, id, base: text };
        openedAt = Date.now();
        form.reset();
        statusEl.textContent = "";
        statusEl.className = "muted";
        textarea.value = text;
        targetEl.textContent = (kind === "cell" ? "Ячейка таблицы" : "Блок текста") + (githubMode ? " · черновик на GitHub" : "");
        editDialog.showModal();
        textarea.focus();
        return;
      }
      try {
        const res = await fetch(`/api/target?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`);
        const data = await res.json();
        if (!res.ok) { alert(data.error ?? "Не удалось загрузить текст."); return; }
        target = { kind, id };
        openedAt = Date.now();
        form.reset();
        statusEl.textContent = "";
        statusEl.className = "muted";
        textarea.value = data.text;
        targetEl.textContent = kind === "cell" ? "Ячейка таблицы" : "Блок текста";
        editDialog.showModal();
        textarea.focus();
      } catch { alert("Сервер недоступен."); }
    };
    $$(".edit[data-kind][data-id]").forEach((btn) => btn.addEventListener("click", (e) => {
      e.preventDefault();
      openEditor(btn.dataset.kind, btn.dataset.id);
    }));
    $("#edit-cancel")?.addEventListener("click", () => editDialog.close());
    editDialog.addEventListener("close", () => { target = null; closeLinkPanel(); });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!target) return;
      const submit = form.querySelector('button[type="submit"]');
      if (staticMode) {
        if (form.elements.website.value) { statusEl.textContent = "Заявка отклонена."; statusEl.className = "err"; return; }
        if (Date.now() - openedAt < 3000) { statusEl.textContent = "Слишком быстро: заполните форму ещё раз."; statusEl.className = "err"; return; }
        const proposed = textarea.value.trim();
        if (!proposed || proposed === target.base.trim()) { statusEl.textContent = "Текст не изменён — нечего отправлять."; statusEl.className = "err"; return; }
        if (proposed.length > target.base.length * 2 + 500) { statusEl.textContent = "Изменение слишком крупное — разбейте его на части."; statusEl.className = "err"; return; }
        if ((proposed.match(/\[\[/g) || []).length > 30) { statusEl.textContent = "Слишком много ссылок в тексте."; statusEl.className = "err"; return; }
        if (apiMode) {
          if (!editCfg.apiUrl) { statusEl.textContent = "Отправка правок временно недоступна."; statusEl.className = "err"; return; }
          submit.disabled = true;
          try {
            const res = await fetch(`${editCfg.apiUrl.replace(/\/+$/, "")}/api/suggest`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                targetKind: target.kind,
                targetId: Number(target.id),
                type: form.elements.type.value,
                baseText: target.base,
                proposedText: proposed,
                comment: form.elements.comment.value.trim(),
                authorName: form.elements.authorName.value.trim(),
                contact: form.elements.contact.value.trim(),
                creditOk: form.elements.creditOk.checked,
                entityTitle: editCfg.entityTitle,
                entityPath: editCfg.entityPath,
                elapsedMs: Date.now() - openedAt,
                honeypot: form.elements.website.value,
              }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              statusEl.textContent = data.error ?? "Не удалось отправить правку.";
              statusEl.className = "err";
              return;
            }
            statusEl.className = "ok";
            statusEl.textContent = `Правка №${data.id} отправлена модератору на проверку. Спасибо!`;
          } catch {
            statusEl.textContent = "Не удалось связаться с сервером правок.";
            statusEl.className = "err";
          } finally { submit.disabled = false; }
          return;
        }
        const typeLabel = form.elements.type.selectedOptions[0]?.textContent?.trim() || form.elements.type.value;
        const pageUrl = location.origin + (editCfg.entityPath || location.pathname);
        const fence = (s) => {
          const runs = s.match(/`+/g) || [];
          const ticks = "`".repeat(Math.max(3, ...runs.map((r) => r.length + 1)));
          return `${ticks}\n${s}\n${ticks}`;
        };
        const lines = [
          `**Страница:** ${pageUrl}`,
          `**Тип правки:** ${typeLabel}`,
          `**Объект:** ${target.kind === "cell" ? "ячейка таблицы" : "блок"} \`${target.kind}:${target.id}\``,
        ];
        const comment = form.elements.comment.value.trim();
        if (comment) lines.push(`**Комментарий:** ${comment}`);
        const name = form.elements.authorName.value.trim();
        if (name) lines.push(`**Автор:** ${name}${form.elements.creditOk.checked ? " (можно указать на странице «Участники»)" : ""}`);
        const contact = form.elements.contact.value.trim();
        if (contact) lines.push(`**Контакт:** ${contact}`);
        lines.push("", "### Было", fence(target.base), "", "### Предлагается", fence(proposed));
        const body = lines.join("\n");
        const title = `Правка: ${editCfg.entityTitle} — ${typeLabel}`;
        const newIssue = `https://github.com/${editCfg.repo}/issues/new`;
        const fullUrl = `${newIssue}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
        const link = document.createElement("a");
        link.target = "_blank";
        link.rel = "noopener";
        if (fullUrl.length <= 7500) {
          window.open(fullUrl, "_blank", "noopener");
          link.href = fullUrl;
          link.textContent = "Открыть ещё раз";
          statusEl.className = "ok";
          statusEl.textContent = "Открыт черновик на GitHub — проверьте текст и нажмите «Create issue». ";
          statusEl.append(link);
        } else {
          const shortUrl = `${newIssue}?title=${encodeURIComponent(title)}`;
          window.open(shortUrl, "_blank", "noopener");
          link.href = shortUrl;
          link.textContent = "Открыть GitHub";
          let copied = false;
          try { await navigator.clipboard.writeText(body); copied = true; } catch { /* буфер недоступен */ }
          const fb = document.createElement("textarea");
          fb.id = "edit-fallback";
          fb.rows = 6;
          fb.readOnly = true;
          fb.value = body;
          statusEl.after(fb);
          statusEl.className = copied ? "ok" : "err";
          statusEl.textContent = copied
            ? "Текст правки слишком длинный для ссылки — он скопирован в буфер обмена. Вставьте его в описание обращения на GitHub. "
            : "Текст правки слишком длинный для ссылки — скопируйте его из поля ниже и вставьте в описание обращения на GitHub. ";
          statusEl.append(link);
        }
        return;
      }
      submit.disabled = true;
      try {
        const res = await fetch("/api/suggest", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            targetKind: target.kind,
            targetId: Number(target.id),
            type: form.elements.type.value,
            proposedText: textarea.value,
            comment: form.elements.comment.value,
            authorName: form.elements.authorName.value,
            contact: form.elements.contact.value,
            creditOk: form.elements.creditOk.checked,
            elapsedMs: Date.now() - openedAt,
            honeypot: form.elements.website.value,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          statusEl.textContent = data.error ?? "Не удалось отправить правку.";
          statusEl.className = "err";
          return;
        }
        statusEl.className = "ok";
        statusEl.textContent = "Правка отправлена. ";
        const link = document.createElement("a");
        link.href = "/suggestion/" + data.token;
        link.textContent = "Следить за статусом";
        statusEl.append(link);
      } catch {
        statusEl.textContent = "Не удалось связаться с сервером.";
        statusEl.className = "err";
      } finally { submit.disabled = false; }
    });

    const pop = document.createElement("button");
    pop.type = "button";
    pop.className = "sel-edit";
    pop.textContent = "✎ Предложить правку";
    pop.hidden = true;
    document.body.append(pop);
    let popTarget = null;
    const hidePop = () => { pop.hidden = true; popTarget = null; };
    const showPop = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount || !sel.toString().trim()) return hidePop();
      const node = sel.anchorNode && sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
      if (!node || !node.closest("article.entity") || node.closest("dialog")) return hidePop();
      const cell = node.closest("[data-cell-id]");
      const block = cell ? null : node.closest("[data-block-id]");
      popTarget = cell ? { kind: "cell", id: cell.dataset.cellId } : block ? { kind: "block", id: block.dataset.blockId } : null;
      if (!popTarget || !popTarget.id) return hidePop();
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      pop.hidden = false;
      const left = Math.max(8, Math.min(window.innerWidth - pop.offsetWidth - 8, rect.left + rect.width / 2 - pop.offsetWidth / 2));
      const above = rect.bottom + pop.offsetHeight + 12 > window.innerHeight;
      pop.style.left = left + "px";
      pop.style.top = Math.max(8, above ? rect.top - pop.offsetHeight - 8 : rect.bottom + 8) + "px";
    };
    let selTimer;
    const onSelection = () => { clearTimeout(selTimer); selTimer = setTimeout(showPop, 120); };
    document.addEventListener("selectionchange", onSelection);
    document.addEventListener("mouseup", onSelection);
    document.addEventListener("touchend", onSelection);
    document.addEventListener("scroll", hidePop, { passive: true });
    pop.addEventListener("pointerdown", (e) => e.preventDefault());
    pop.addEventListener("click", () => {
      const t = popTarget;
      hidePop();
      window.getSelection()?.removeAllRanges();
      if (t) openEditor(t.kind, t.id);
    });
  }
})();
