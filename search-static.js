// Клиентский поиск для GitHub Pages: ищет по основам слов из search-index.json.
(() => {
  const results = document.getElementById("results");
  const input = document.getElementById("q");
  if (!results || !input) return;
  const params = new URLSearchParams(location.search);
  const q = (params.get("q") ?? "").trim();
  if (q) input.value = q;
  if (!q) { results.innerHTML = "<p>Введите запрос: поиск работает по русским и английским названиям и по тексту.</p>"; return; }

  const norm = (s) => s.toLowerCase().replace(/ё/g, "е");
  const base = new URL(".", document.currentScript.src).pathname.replace(/\/$/, "");
  fetch(base + "/search-index.json").then((r) => r.json()).then(({ dict, items }) => {
    const stem = (w) => dict[norm(w)] ?? norm(w);
    const words = q.match(/[\p{L}\p{N}]+/gu)?.slice(0, 8) ?? [];
    const stems = words.map(stem);
    const scored = [];
    for (const it of items) {
      let score = 0;
      const hay = it.ts + " " + it.bs;
      let ok = true;
      for (const s of stems) {
        const inTitle = it.ts.includes(s);
        if (!inTitle && !it.bs.includes(s)) { ok = false; break; }
        score += inTitle ? 3 : 1;
      }
      if (ok && stems.length) scored.push({ it, score, title: it.t });
    }
    scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, "ru"));
    const top = scored.slice(0, 50);
    results.innerHTML = top.length
      ? top.map(({ it }) => `<section><ul class="hits"><li><a href="${it.u}">${it.t}</a></li></ul></section>`).join("")
      : "<p>Ничего не найдено.</p>";
  }).catch(() => { results.innerHTML = "<p>Поисковый индекс недоступен.</p>"; });
})();
