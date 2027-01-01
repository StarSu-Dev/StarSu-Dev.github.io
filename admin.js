(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const app = $("#admin-app");
  if (!app) return;
  const cfg = JSON.parse($("#admin-config").textContent);
  const apiUrl = (cfg.apiUrl || "").replace(/\/+$/, "");
  if (!apiUrl) {
    app.innerHTML = '<div class="admin-login"><p class="err" role="alert">Сервер правок не настроен: при сборке сайта не задан адрес сервера (STARSU_SUGGEST_API).</p></div>';
    return;
  }
  const apiMode = true;
  const api = "https://api.github.com";
  const TOKEN_KEY = "starsu-admin-token";
  const SESSION_KEY = "starsu-admin-session";
  let token = localStorage.getItem(apiMode ? SESSION_KEY : TOKEN_KEY) || "";
  let issuesCache = [];

  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function apiFetch(path, opts = {}, useAuth = true) {
    let res;
    try {
      res = await fetch(apiUrl + path, {
        ...opts,
        headers: {
          ...(opts.body ? { "Content-Type": "application/json" } : {}),
          ...(useAuth && token ? { Authorization: `Bearer ${token}` } : {}),
          ...(opts.headers || {}),
        },
      });
    } catch {
      const err = new Error("Не удалось связаться с сервером правок.");
      err.network = true;
      throw err;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Сервер правок: ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function gh(path, opts = {}) {
    const res = await fetch(api + path, {
      ...opts,
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        Authorization: `Bearer ${token}`,
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
        ...(opts.headers || {}),
      },
    });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.message || `GitHub API: ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function explainApiError(err) {
    if (err.status === 404) return "Нет доступа или не хватает прав токена (нужны Contents: Read and write и Issues: Read and write).";
    if (err.status === 403) return "Токен не имеет нужных прав или GitHub ограничил запросы.";
    if (err.status === 401) return "Токен не подошёл или истёк.";
    return err.message;
  }

  function explainError(err) {
    if (!apiMode) return explainApiError(err);
    if (err.status === 401) return err.message || "Неверный пароль или сессия истекла.";
    if (err.status === 503) return err.message || "Сервер правок не настроен.";
    if (err.status === 403) return err.message || "Доступ запрещён.";
    return err.message || "Сервер правок недоступен.";
  }

  function extractFence(body, heading) {
    const lines = body.split(/\r?\n/);
    const idx = lines.findIndex((l) => l.trim() === `### ${heading}`);
    if (idx < 0) return null;
    let i = idx + 1;
    while (i < lines.length && lines[i].trim() === "") i++;
    const open = (lines[i] || "").match(/^(`{3,})\s*$/);
    if (!open) return null;
    const fence = open[1];
    const content = [];
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j].trim() === fence) return content.join("\n");
      content.push(lines[j]);
    }
    return null;
  }

  function parseIssue(issue) {
    const body = issue.body || "";
    const meta = {};
    for (const line of body.split(/\r?\n/)) {
      const m = line.match(/^\*\*([^*]+):\*\*\s*(.*)$/);
      if (m && !(m[1] in meta)) meta[m[1]] = m[2].trim();
    }
    const obj = (meta["Объект"] || "").match(/`(block|cell):(\d+)`/);
    const base = extractFence(body, "Было");
    const proposed = extractFence(body, "Предлагается");
    if (!obj || base === null || proposed === null) return null;
    return {
      page: meta["Страница"] || "",
      type: meta["Тип правки"] || "",
      kind: obj[1],
      id: Number(obj[2]),
      base,
      proposed,
      comment: meta["Комментарий"] || "",
      author: meta["Автор"] || "",
      contact: meta["Контакт"] || "",
    };
  }

  function renderLogin(message = "") {
    app.innerHTML = `<div class="admin-login">
      ${message ? `<p class="err" role="alert">${esc(message)}</p>` : ""}
      <form id="admin-login-form" class="admin-form">
        <label>${apiMode ? "Пароль" : "Токен GitHub"}
          <input type="password" name="token" autocomplete="off" required value="${esc(token)}">
        </label>
        <div class="edit-actions"><button type="submit" class="primary">Войти</button></div>
      </form>
    </div>`;
    const form = $("#admin-login-form");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const value = form.elements.token.value.trim();
      if (!value) return;
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = "Проверка…";
      const prev = token;
      if (apiMode) {
        try {
          const data = await apiFetch("/api/admin/login", { method: "POST", body: JSON.stringify({ password: value }) }, false);
          token = data.token;
          localStorage.setItem(SESSION_KEY, token);
          await loadApiList();
        } catch (err) {
          token = prev;
          renderLogin(explainError(err));
        }
        return;
      }
      token = value;
      try {
        await gh(`/repos/${cfg.repo}`);
        localStorage.setItem(TOKEN_KEY, token);
        await renderList();
      } catch (err) {
        token = prev;
        renderLogin(explainApiError(err));
      }
    });
  }

  function notice(text, cls = "ok") {
    const el = $("#admin-notice");
    if (el) {
      el.textContent = text;
      el.className = cls;
    }
  }

  function maybeEmpty() {
    if (!app.querySelector(".suggestion-card")) {
      const p = document.createElement("p");
      p.className = "muted";
      p.textContent = "Открытых предложений правок нет.";
      app.append(p);
    }
  }

  function renderCard(issue) {
    const p = issue.__parsed;
    const title = issue.title.replace(/^Правка:\s*/, "");
    const time = (issue.created_at || "").slice(0, 16).replace("T", " ");
    const login = issue.user?.login ? `@${issue.user.login}` : "";
    if (!p) {
      return `<section class="suggestion-card" data-issue="${issue.number}">
        <h2><a href="${esc(issue.html_url)}" target="_blank" rel="noopener">№${issue.number}</a> · ${esc(title)}</h2>
        <p class="muted">${esc(time)} ${login ? `· ${esc(login)}` : ""}</p>
        <p class="err">Не удалось разобрать текст правки из обращения.</p>
        <div class="edit-actions">
          <a class="button-link" href="${esc(issue.html_url)}" target="_blank" rel="noopener">Открыть на GitHub</a>
          <button type="button" data-act="reject">Отклонить</button>
        </div>
        <p class="muted" data-status aria-live="polite"></p>
      </section>`;
    }
    const metaBits = [
      p.page ? `<a href="${esc(p.page)}" target="_blank" rel="noopener">${esc(p.page)}</a>` : null,
      `${p.kind === "cell" ? "ячейка" : "блок"} <code>${esc(p.kind)}:${esc(p.id)}</code>`,
      p.type ? esc(p.type) : null,
    ].filter(Boolean).join(" · ");
    const extra = [
      p.comment ? `<p><strong>Комментарий:</strong> ${esc(p.comment)}</p>` : "",
      p.author ? `<p class="muted"><strong>Автор:</strong> ${esc(p.author)}${p.contact ? ` · <strong>Контакт:</strong> ${esc(p.contact)}` : ""}</p>` : "",
    ].join("");
    const api = issue.__api;
    const warning = api && !api.targetExists
      ? `<p class="err">Цель правки не найдена (блок или ячейка удалены).</p>`
      : api && api.stale
        ? `<p class="err">Текст страницы изменился после подачи — принять можно только с изменениями.</p>`
        : "";
    const headingRef = issue.html_url
      ? `<a href="${esc(issue.html_url)}" target="_blank" rel="noopener">№${issue.number}</a>`
      : `№${issue.number}`;
    return `<section class="suggestion-card" data-issue="${issue.number}">
      <h2>${headingRef} · ${esc(title)}</h2>
      <p class="muted">${esc(time)} ${login ? `· ${esc(login)}` : ""} · ${metaBits}</p>
      ${warning}
      ${extra}
      <p><strong>Было:</strong></p><pre class="suggestion-text">${esc(p.base)}</pre>
      <p><strong>Предлагается:</strong></p><pre class="suggestion-text">${esc(p.proposed)}</pre>
      <div class="admin-edit" hidden>
        <label>Текст для применения<textarea rows="6" data-edit-text>${esc(p.proposed)}</textarea></label>
        <div class="edit-actions"><button type="button" class="primary" data-act="apply-edit">Применить изменения</button></div>
      </div>
      <div class="edit-actions">
        <button type="button" class="primary" data-act="accept">Принять</button>
        <button type="button" data-act="toggle-edit">Изменить и принять</button>
        <button type="button" data-act="reject">Отклонить</button>
        ${issue.html_url ? `<a class="button-link" href="${esc(issue.html_url)}" target="_blank" rel="noopener">GitHub</a>` : ""}
      </div>
      <p class="muted" data-status aria-live="polite"></p>
    </section>`;
  }

  async function queueApply(issue, p, action, finalText) {
    const payload = {
      issue: issue.number,
      action,
      kind: p.kind,
      target_id: p.id,
      base_text: p.base,
      final_text: finalText,
      created_at: new Date().toISOString(),
    };
    const filename = `${issue.number}-${Date.now()}.json`;
    const bytes = new TextEncoder().encode(JSON.stringify(payload, null, 2));
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    await gh(`/repos/${cfg.repo}/contents/starsu-app/.apply-queue/${filename}`, {
      method: "PUT",
      body: JSON.stringify({ message: `suggestion: ${action} #${issue.number}`, content: btoa(bin), branch: cfg.branch }),
    });
  }

  async function waitApply(issueNumber) {
    const started = Date.now();
    for (let i = 0; i < 24; i++) {
      await sleep(8000);
      try {
        const issue = await gh(`/repos/${cfg.repo}/issues/${issueNumber}`);
        if (issue.state === "closed") return { ok: true };
        const comments = await gh(`/repos/${cfg.repo}/issues/${issueNumber}/comments?per_page=100`);
        for (const c of comments) {
          if (Date.parse(c.created_at) < started - 5000) continue;
          if ((c.body || "").startsWith("✅")) return { ok: true };
          if ((c.body || "").startsWith("⚠️")) return { ok: false, error: c.body.replace(/^⚠️\s*/, "") };
        }
      } catch {
        // временная ошибка сети — повторим на следующей итерации
      }
    }
    return { ok: false, error: "Долго нет ответа от GitHub Actions. Проверьте вкладку Actions и обновите список." };
  }

  function bindCard(issue) {
    const card = app.querySelector(`[data-issue="${issue.number}"]`);
    if (!card) return;
    const p = issue.__parsed;
    const status = $("[data-status]", card);
    const buttons = [...card.querySelectorAll("button[data-act]")];
    let busy = false;
    const setBusy = (v) => {
      busy = v;
      buttons.forEach((b) => { b.disabled = v; });
    };
    const setStatus = (text, cls = "muted") => {
      status.textContent = text;
      status.className = cls;
    };
    card.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-act]");
      if (!btn || busy) return;
      const act = btn.dataset.act;
      const editBox = $(".admin-edit", card);
      const editArea = $("[data-edit-text]", card);
      if (act === "toggle-edit") {
        editBox.hidden = !editBox.hidden;
        btn.textContent = editBox.hidden ? "Изменить и принять" : "Скрыть редактор";
        if (!editBox.hidden) editArea.focus();
        return;
      }
      if (act === "reject") {
        if (!confirm(`Отклонить правку №${issue.number}?`)) return;
        setBusy(true);
        setStatus("Отклоняем…");
        try {
          if (apiMode) {
            await apiFetch(`/api/admin/suggestions/${issue.number}`, { method: "POST", body: JSON.stringify({ action: "reject" }) });
          } else {
            await gh(`/repos/${cfg.repo}/issues/${issue.number}/comments`, {
              method: "POST",
              body: JSON.stringify({ body: "Отклонено модератором." }),
            });
            await gh(`/repos/${cfg.repo}/issues/${issue.number}`, {
              method: "PATCH",
              body: JSON.stringify({ state: "closed", state_reason: "not_planned" }),
            });
          }
          card.remove();
          notice(`Правка №${issue.number} отклонена.`);
          maybeEmpty();
        } catch (err) {
          setStatus(explainError(err), "err");
          setBusy(false);
        }
        return;
      }
      if (!p) return;
      let finalText = p.proposed;
      if (act === "apply-edit") {
        finalText = editArea.value.trim();
        if (!finalText) return setStatus("Пустой текст.", "err");
        if (finalText === p.base.trim()) return setStatus("Текст не изменён.", "err");
      }
      const action = act === "apply-edit" ? "edit" : "accept";
      setBusy(true);
      setStatus(apiMode ? "Отправляем решение…" : "Отправляем правку на применение…");
      try {
        if (apiMode) {
          const body = action === "edit" ? { action: "edit", text: finalText } : { action: "accept" };
          const data = await apiFetch(`/api/admin/suggestions/${issue.number}`, { method: "POST", body: JSON.stringify(body) });
          card.remove();
          if (data.rebuild && data.rebuild.ok === false) {
            notice(`Правка №${issue.number} применена в базе, но сайт не пересобрался: ${data.rebuild.error || "ошибка сервера"}`, "err");
          } else if (data.publish && data.publish.ok === false) {
            notice(`Правка №${issue.number} применена${data.rebuild?.ok ? " и сайт обновлён" : ""}, но не отправлена в git: ${data.publish.error || "ошибка git push"}`, "err");
          } else if (data.rebuild?.ok) {
            notice(`Правка №${issue.number} применена — сайт обновлён.`);
          } else {
            notice(`Правка №${issue.number} применена — сайт обновится через пару минут.`);
          }
          maybeEmpty();
          return;
        }
        await queueApply(issue, p, action, finalText);
        setStatus("Применяется… GitHub Actions обновит сайт в течение пары минут.");
        const outcome = await waitApply(issue.number);
        if (outcome.ok) {
          card.remove();
          notice(`Правка №${issue.number} применена — сайт обновится через пару минут.`);
          maybeEmpty();
        } else {
          setStatus(outcome.error, "err");
          setBusy(false);
        }
      } catch (err) {
        setStatus(explainError(err), "err");
        setBusy(false);
      }
    });
  }

  function apiSuggestionToIssue(s) {
    return {
      number: s.id,
      title: `Правка: ${s.entityTitle || "Запись"} — ${s.typeLabel || s.type || ""}`,
      created_at: s.createdAt,
      html_url: null,
      __parsed: {
        page: s.pageUrl || "",
        type: s.typeLabel || s.type || "",
        kind: s.targetKind,
        id: s.targetId,
        base: s.baseText,
        proposed: s.proposedText,
        comment: s.comment || "",
        author: s.authorName || "",
        contact: s.contact || "",
      },
      __api: s,
    };
  }

  function renderIssues() {
    const scope = apiMode
      ? "сервер правок"
      : `${esc(cfg.repo)} <span class="muted">(ветка ${esc(cfg.branch)})</span>`;
    app.innerHTML = `<div class="admin-bar">
        <div><strong>Открытых правок: ${issuesCache.length}</strong> · ${scope}</div>
        <div class="edit-actions">
          <button type="button" id="admin-refresh">Обновить</button>
          <button type="button" id="admin-logout">Выйти</button>
        </div>
      </div>
      <p id="admin-notice" class="muted" aria-live="polite"></p>
      ${issuesCache.length ? issuesCache.map(renderCard).join("") : '<p class="muted">Открытых предложений правок нет.</p>'}`;
    $("#admin-refresh").addEventListener("click", renderList);
    $("#admin-logout").addEventListener("click", async () => {
      if (apiMode) {
        try { await apiFetch("/api/admin/logout", { method: "POST" }); } catch { /* сессия истечёт сама */ }
      }
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(SESSION_KEY);
      token = "";
      renderLogin();
    });
    issuesCache.forEach(bindCard);
  }

  async function loadApiList() {
    app.innerHTML = '<p class="muted">Загрузка правок…</p>';
    try {
      const data = await apiFetch("/api/admin/suggestions");
      issuesCache = (data.suggestions || []).map(apiSuggestionToIssue);
      renderIssues();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        localStorage.removeItem(SESSION_KEY);
        token = "";
        return renderLogin(explainError(err));
      }
      app.innerHTML = `<p class="err">${esc(explainError(err))}</p>
        <div class="edit-actions"><button type="button" id="admin-retry">Повторить</button></div>`;
      $("#admin-retry").addEventListener("click", loadApiList);
    }
  }

  async function renderList() {
    if (apiMode) return loadApiList();
    app.innerHTML = '<p class="muted">Загрузка правок…</p>';
    try {
      const issues = await gh(`/repos/${cfg.repo}/issues?state=open&per_page=100&sort=created&direction=desc`);
      issuesCache = issues
        .filter((i) => !i.pull_request && typeof i.title === "string" && i.title.startsWith("Правка:"))
        .map((i) => Object.assign(i, { __parsed: parseIssue(i) }));
      renderIssues();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        localStorage.removeItem(TOKEN_KEY);
        token = "";
        return renderLogin(explainApiError(err));
      }
      app.innerHTML = `<p class="err">${esc(explainApiError(err))}</p>
        <div class="edit-actions"><button type="button" id="admin-retry">Повторить</button></div>`;
      $("#admin-retry").addEventListener("click", renderList);
    }
  }

  async function boot() {
    if (!token) return renderLogin();
    if (apiMode) {
      await loadApiList();
      return;
    }
    try {
      await gh(`/repos/${cfg.repo}`);
    } catch (err) {
      localStorage.removeItem(TOKEN_KEY);
      token = "";
      return renderLogin(explainApiError(err));
    }
    renderList();
  }

  boot();
})();
