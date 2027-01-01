// Конструктор звездолётов: расчёты, проверка правил, сохранение и интерфейс.
(() => {
  const data = globalThis.STARSHIP_DATA;
  if (!data) throw new Error("STARSHIP_DATA не загружен");

  const SIZE_ORDER = ["small", "smallish", "medium", "large", "huge", "gigantic", "colossal"];
  const STORAGE_KEY = "starsu.starshipBuilder.v1";

  const clampInt = (value, min, max, fallback) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.trunc(n)));
  };

  const byId = (list, id) => list.find((item) => item.id === id);
  const sizeById = (id) => data.sizes.find((s) => s.id === id);
  const sizeIndex = (id) => SIZE_ORDER.indexOf(id);
  const formatMod = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "+0");

  function frameSlots(frame) {
    const slots = [];
    for (const arc of data.arcs) {
      const mounts = frame.mounts?.[arc.id] ?? [];
      for (const mount of mounts) {
        for (let i = 1; i <= mount.count; i++) {
          slots.push({
            key: `${arc.id}:${mount.cls}:${i}`,
            arc: arc.id,
            cls: mount.cls,
            homingOnly: i <= (mount.homingSlots ?? 0),
            index: i,
          });
        }
      }
    }
    return slots;
  }

  function compatibleReactors(frame) {
    return data.reactors.filter((r) => r.sizes.includes(frame.size));
  }

  function compatibleEngines(frame) {
    return data.engines.filter((e) => e.size === frame.size);
  }

  function compatibleDrifts(frame) {
    const idx = sizeIndex(frame.size);
    return data.drifts.filter((d) => d.maxSize === null || idx <= sizeIndex(d.maxSize));
  }

  function compatibleBays(frame) {
    const cat = sizeById(frame.size).category;
    return data.bays.filter((m) => !m.minSize || cat >= m.minSize);
  }

  function baseComputerRank(rankValue) {
    return Math.max(1, Math.floor(rankValue / 2));
  }

  function computerCost(nodes, bonus) {
    if (!(nodes > 0) || !(bonus > 0)) return 0;
    return bonus * bonus * nodes;
  }

  function defaultState() {
    return normalizeState({
      name: "Мой звездолёт",
      rank: "1",
      pilotPoints: 1,
      frame: "shuttle",
      reactor: "arc-s",
      engine: "h8",
      drift: "",
      armor: 1,
      shields: "basic10",
      ecm: 0,
      sensors: "short-standard",
      quarters: "economy",
      computerNodes: 0,
      computerBonus: 0,
      bays: {},
      weapons: {"nose:light:1": "l-laser-cannon"},
    });
  }

  function normalizeState(input) {
    const src = input && typeof input === "object" ? input : {};
    const rankEntry = data.ranks.find((r) => r.key === String(src.rank)) || data.ranks.find((r) => r.key === "1");
    const frame = byId(data.frames, src.frame) || byId(data.frames, "shuttle") || data.frames[0];
    const size = sizeById(frame.size);

    const reactors = compatibleReactors(frame);
    const reactor = reactors.find((r) => r.id === src.reactor) || reactors[0];

    const engines = compatibleEngines(frame);
    const engine = engines.find((e) => e.id === src.engine) || engines[0];

    const drifts = compatibleDrifts(frame);
    const drift = drifts.some((d) => d.id === src.drift) ? src.drift : "";

    const shield = byId(data.shields, src.shields) || byId(data.shields, "basic10") || data.shields[0];
    const sensor = byId(data.sensors, src.sensors) || byId(data.sensors, "short-standard") || data.sensors[0];
    const quarter = byId(data.quarters, src.quarters) || byId(data.quarters, "economy") || data.quarters[0];

    const armor = clampInt(src.armor, 0, 15, 1);
    const ecm = clampInt(src.ecm, 0, 15, 0);
    const pilotPoints = clampInt(src.pilotPoints, 0, 30, 1);
    const computerNodes = clampInt(src.computerNodes, 0, 3, 0);
    const computerBonus = clampInt(src.computerBonus, 0, 10, 0);

    const bays = {};
    for (const mod of data.bays) {
      if (mod.id === "cargo") continue;
      if (mod.minSize && size.category < mod.minSize) continue;
      const raw = Number(src.bays?.[mod.id] ?? 0);
      const n = Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
      if (n > 0) bays[mod.id] = Math.min(n, 99);
    }

    const sec = src.security && typeof src.security === "object" ? src.security : {};
    const security = {
      antihacking: clampInt(sec.antihacking, 0, 4, 0),
      biometrics: !!sec.biometrics,
      antiPersonnelType: sec.antiPersonnelType === "heavy" ? "heavy" : sec.antiPersonnelType === "long" ? "long" : "none",
      antiPersonnelLevel: clampInt(sec.antiPersonnelLevel, 1, 20, 1),
      selfDestruct: !!sec.selfDestruct,
      computerCountermeasures: !!sec.computerCountermeasures,
    };

    const weapons = {};
    for (const slot of frameSlots(frame)) {
      const id = src.weapons?.[slot.key];
      if (!id) continue;
      const w = byId(data.weapons, id);
      if (!w) continue;
      if (w.cls !== slot.cls) continue;
      if (slot.homingOnly && w.type !== "homing") continue;
      weapons[slot.key] = id;
    }

    const rawName = typeof src.name === "string" ? src.name.replace(/\s+/g, " ").trim().slice(0, 80) : "";
    return {
      name: rawName || "Мой звездолёт",
      rank: rankEntry.key,
      pilotPoints,
      frame: frame.id,
      reactor: reactor.id,
      engine: engine.id,
      drift,
      armor,
      shields: shield.id,
      ecm,
      sensors: sensor.id,
      quarters: quarter.id,
      computerNodes,
      computerBonus,
      bays,
      security,
      weapons,
    };
  }

  function splitShields(total) {
    const base = Math.floor(total / 4);
    let rem = total % 4;
    const q = { nose: base, port: base, starboard: base, aft: base };
    if (rem >= 1) q.nose += 1;
    if (rem >= 2) q.aft += 1;
    if (rem >= 3) q.port += 1;
    return q;
  }

  function computeStats(input) {
    const state = normalizeState(input);
    const rank = data.ranks.find((r) => r.key === state.rank) || data.ranks.find((r) => r.key === "1");
    const frame = byId(data.frames, state.frame);
    const size = sizeById(frame.size);
    const reactor = byId(data.reactors, state.reactor);
    const engine = byId(data.engines, state.engine);
    const drift = state.drift ? byId(data.drifts, state.drift) : null;
    const armor = state.armor >= 1 ? data.armor.find((a) => a.type === state.armor) : null;
    const shield = byId(data.shields, state.shields);
    const ecm = state.ecm >= 1 ? data.ecm[state.ecm - 1] : null;
    const sensor = byId(data.sensors, state.sensors);
    const quarter = byId(data.quarters, state.quarters);
    const security = state.security;

    const hpBonus = Math.floor(rank.value / 4);
    const hp = frame.hp + frame.hpStep * hpBonus;
    const crit = Math.floor(hp / 5);
    const armorBonus = armor?.bonus ?? 0;
    const armorTlPenalty = armor?.tlPenalty ?? 0;
    const armorTurnPenalty = armor?.turnPenalty ?? 0;
    const ecmBonus = ecm?.bonus ?? 0;
    const sizeMod = size.mod;
    const ac = 10 + state.pilotPoints + armorBonus + sizeMod;
    const tl = 10 + state.pilotPoints + ecmBonus + sizeMod + armorTlPenalty;
    const pilotingMod = frame.pilotMod + engine.pilotMod;
    const turnDistance = frame.turn + armorTurnPenalty;
    const computerRank = baseComputerRank(rank.value);
    const vmuCost = computerCost(state.computerNodes, state.computerBonus);

    const armorCost = armor ? armor.mult * size.category : 0;
    const driftCost = drift ? drift.mult * size.category : 0;
    const shieldQuadrants = splitShields(shield.total);

    const bpItems = [];
    const emItems = [];
    const addBp = (key, label, cost) => bpItems.push({ key, label, cost });
    const addEm = (key, label, em) => { if (em > 0) emItems.push({ key, label, em }); };

    addBp("frame", `Корпус «${frame.name}»`, frame.cost);
    addBp("reactor", `Реактор ${reactor.name}`, reactor.cost);
    addBp("engine", `Двигатели ${engine.name.replace(/^Двигатели\s+/, "")}`, engine.cost);
    addEm("engine", `Двигатели ${engine.name.replace(/^Двигатели\s+/, "")}`, engine.em);
    if (drift) addBp("drift", `Потоковый ускоритель ${drift.name} (${drift.mult} × ${size.category})`, driftCost);
    if (armor) addBp("armor", `Броня (тип ${armor.type}, ${armor.mult} × ${size.category})`, armorCost);
    if (shield.total > 0) {
      addBp("shields", `Щиты: ${shield.name}`, shield.cost);
      addEm("shields", `Щиты: ${shield.name}`, shield.em);
    }
    if (ecm) {
      addBp("ecm", `Защита (тип ${ecm.type})`, ecm.cost);
      addEm("ecm", `Защита (тип ${ecm.type})`, ecm.em);
    }
    addBp("sensors", `Сенсоры: ${sensor.name}`, sensor.cost);
    if (quarter.cost > 0) addBp("quarters", `Жилые отсеки: ${quarter.name.toLowerCase()}`, quarter.cost);
    if (vmuCost > 0) addBp("computer", `ВМУ: +${state.computerBonus}, узлов ${state.computerNodes} (${state.computerBonus}² × ${state.computerNodes})`, vmuCost);

    const bayItems = [];
    let baysUsed = 0;
    let bayCost = 0;
    let bayEm = 0;
    for (const mod of data.bays) {
      if (mod.id === "cargo") continue;
      const count = state.bays[mod.id] ?? 0;
      if (!count) continue;
      const totalBays = count * mod.bays;
      const totalCost = count * mod.cost;
      const totalEm = count * mod.em;
      baysUsed += totalBays;
      bayCost += totalCost;
      bayEm += totalEm;
      bayItems.push({ id: mod.id, name: mod.name, count, bays: totalBays, cost: totalCost, em: totalEm });
      if (totalCost > 0) addBp(`bay:${mod.id}`, `${mod.name} ×${count}`, totalCost);
      addEm(`bay:${mod.id}`, `${mod.name} ×${count}`, totalEm);
    }
    const cargoBays = Math.max(0, frame.expansion - baysUsed);

    const slots = frameSlots(frame);
    const selectedWeapons = [];
    const arcUsage = {};
    let weaponCost = 0;
    let weaponEm = 0;
    for (const slot of slots) {
      const id = state.weapons[slot.key];
      if (!id) continue;
      const weapon = byId(data.weapons, id);
      if (!weapon) continue;
      const weight = weapon.slots ?? 1;
      selectedWeapons.push({ slot, weapon });
      weaponCost += weapon.cost;
      weaponEm += weapon.em;
      const arc = data.arcs.find((a) => a.id === slot.arc);
      addBp(`weapon:${slot.key}`, `Орудие (${arc?.label ?? slot.arc}): ${weapon.name}`, weapon.cost);
      addEm(`weapon:${slot.key}`, `Орудие (${arc?.label ?? slot.arc}): ${weapon.name}`, weapon.em);
      arcUsage[slot.arc] ??= { light: 0, heavy: 0, superheavy: 0 };
      arcUsage[slot.arc][slot.cls] = (arcUsage[slot.arc][slot.cls] || 0) + weight;
    }

    const arcCapacity = {};
    for (const slot of slots) {
      arcCapacity[slot.arc] ??= { light: 0, heavy: 0, superheavy: 0 };
      arcCapacity[slot.arc][slot.cls] = (arcCapacity[slot.arc][slot.cls] || 0) + 1;
    }

    const antiPersonnelCost = security.antiPersonnelType === "long"
      ? security.antiPersonnelLevel
      : security.antiPersonnelType === "heavy"
        ? 5 + security.antiPersonnelLevel
        : 0;
    let securityCost = security.antihacking * 3
      + (security.biometrics ? 5 : 0)
      + antiPersonnelCost
      + (security.selfDestruct ? 5 * size.category : 0)
      + (security.computerCountermeasures ? computerRank : 0);
    if (security.antihacking > 0) addBp("sec:antihack", `Антихакерские системы ×${security.antihacking}`, security.antihacking * 3);
    if (security.biometrics) addBp("sec:biometrics", "Биометрические замки", 5);
    if (antiPersonnelCost > 0) {
      const label = security.antiPersonnelType === "heavy" ? "Противопехотное оружие (тяжёлое)" : "Противопехотное оружие (длинноствольное)";
      addBp("sec:antipersonnel", `${label}, уровень ${security.antiPersonnelLevel}`, antiPersonnelCost);
    }
    if (security.selfDestruct) addBp("sec:selfdestruct", `Система самоуничтожения (5 × ${size.category})`, 5 * size.category);
    if (security.computerCountermeasures) addBp("sec:countermeasures", `Средства защиты компьютеров (ранг ${computerRank})`, computerRank);

    const bpUsed = bpItems.reduce((sum, item) => sum + item.cost, 0);
    const bpTotal = rank.bp;
    const bpRemaining = bpTotal - bpUsed;

    const emProduced = reactor.em;
    const emUsed = engine.em + shield.em + (ecm?.em ?? 0) + weaponEm + bayEm;
    const emRemaining = emProduced - emUsed;

    const issues = [];
    const error = (text) => issues.push({ level: "error", text });
    const warn = (text) => issues.push({ level: "warning", text });
    const info = (text) => issues.push({ level: "info", text });

    if (bpRemaining < 0) error(`Бюджет превышен на ${-bpRemaining} ПС: потрачено ${bpUsed} из ${bpTotal}.`);
    if (emRemaining < 0) error(`Не хватает ${-emRemaining} ЕМ: системы потребляют ${emUsed} ЕМ, реактор даёт ${emProduced} ЕМ.`);
    if (drift && reactor.em < drift.minEm) {
      error(`Потоковому ускорителю «${drift.name}» нужен реактор не менее ${drift.minEm} ЕМ, а установлен на ${reactor.em} ЕМ.`);
    }
    if (baysUsed > frame.expansion) {
      error(`Отсеки расширения занимают ${baysUsed} из ${frame.expansion} доступных корпусу «${frame.name}».`);
    }
    if (frame.requiresBay === "hangar" && !(state.bays.hangar > 0)) {
      error(`Корпусу «${frame.name}» требуется хотя бы один ангар.`);
    }
    for (const arc of data.arcs) {
      const cap = arcCapacity[arc.id];
      const used = arcUsage[arc.id];
      if (!cap || !used) continue;
      for (const cls of ["light", "heavy", "superheavy"]) {
        if ((used[cls] || 0) > (cap[cls] || 0)) {
          const clsDef = data.weaponClasses[cls];
          error(`Сектор «${arc.label}»: орудия занимают ${used[cls]} ${clsDef.gen} слота из ${cap[cls]}; секторное орудие требует 2 слота.`);
        }
      }
    }
    if (security.antiPersonnelType !== "none") {
      if (size.category > 3) {
        error("Противопехотное оружие устанавливается только на звездолётах среднего или меньшего размера.");
      }
      if (security.antiPersonnelLevel > rank.value) {
        error(`Уровень противопехотного оружия (${security.antiPersonnelLevel}) превышает ранг корабля (${rank.label}).`);
      }
    }
    if ((state.computerNodes > 0) !== (state.computerBonus > 0)) {
      info("ВМУ неполный: укажите и количество узлов, и бонус, иначе он не действует и ничего не стоит.");
    }

    const selectedByArc = [];
    for (const arc of data.arcs) {
      const list = selectedWeapons.filter((entry) => entry.slot.arc === arc.id);
      if (list.length) selectedByArc.push({ arc, weapons: list.map((entry) => entry.weapon), entries: list });
    }

    return {
      state,
      rank,
      size,
      frame,
      reactor,
      engine,
      drift,
      armor,
      shield,
      ecm,
      sensor,
      quarter,
      hp,
      hpBonus,
      crit,
      threshold: frame.threshold,
      ac,
      tl,
      pilotPoints: state.pilotPoints,
      pilotingMod,
      turnDistance,
      speed: engine.speed,
      sizeMod,
      armorBonus,
      armorTlPenalty,
      armorTurnPenalty,
      ecmBonus,
      computerRank,
      computer: { nodes: state.computerNodes, bonus: state.computerBonus, cost: vmuCost },
      security: { ...security, cost: securityCost, antiPersonnelCost },
      bpTotal,
      bpUsed,
      bpRemaining,
      bpItems,
      emProduced,
      emUsed,
      emRemaining,
      emItems,
      armorCost,
      driftCost,
      bayCost,
      bayEm,
      baysUsed,
      cargoBays,
      bayItems,
      weaponCost,
      weaponEm,
      shieldQuadrants,
      slots,
      selectedWeapons,
      selectedByArc,
      arcUsage,
      arcCapacity,
      issues,
      errors: issues.filter((i) => i.level === "error"),
      warnings: issues.filter((i) => i.level === "warning"),
    };
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function encodeState(state) {
    const normalized = normalizeState(state);
    const code = utf8ToBase64(JSON.stringify(normalized));
    return code.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function decodeState(code) {
    if (typeof code !== "string" || !code) return null;
    try {
      const padded = code.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (code.length % 4)) % 4);
      const parsed = JSON.parse(base64ToUtf8(padded));
      return normalizeState(parsed);
    } catch {
      return null;
    }
  }

  const core = {
    defaultState,
    normalizeState,
    frameSlots,
    compatibleReactors,
    compatibleEngines,
    compatibleDrifts,
    compatibleBays,
    baseComputerRank,
    computerCost,
    splitShields,
    computeStats,
    encodeState,
    decodeState,
  };
  globalThis.StarshipBuilderCore = core;

  if (typeof document === "undefined") return;

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const frameById = (id) => byId(data.frames, id);
  const moduleById = (id) => byId(data.bays, id);
  const numWord = (n) => (n === 1 ? "одной" : n === 2 ? "двум" : n === 3 ? "трём" : `${n}`);

  function initUI() {
    const root = document.getElementById("starship-builder");
    if (!root) return;
    const basePath = root.dataset.base ?? "";
    let state = loadInitialState();
    let stats = computeStats(state);
    state = stats.state;
    let persistTimer = null;
    let activeCompartment = "hull";

    function loadInitialState() {
      if (location.hash.startsWith("#s=")) {
        const fromHash = decodeState(location.hash.slice(3));
        if (fromHash) return fromHash;
      }
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const fromStorage = decodeState(saved);
          if (fromStorage) return fromStorage;
        }
      } catch { /* localStorage недоступен */ }
      return defaultState();
    }

    function persistNow() {
      try { localStorage.setItem(STORAGE_KEY, encodeState(state)); } catch { /* игнорируем */ }
      try {
        history.replaceState(null, "", `${location.pathname}${location.search}#s=${encodeState(state)}`);
      } catch { /* history недоступен */ }
    }

    function schedulePersist() {
      clearTimeout(persistTimer);
      persistTimer = setTimeout(persistNow, 250);
    }

    const cssEscape = (value) => (globalThis.CSS && typeof CSS.escape === "function"
      ? CSS.escape(value)
      : String(value).replace(/["\\]/g, "\\$&"));

    function captureFocus() {
      const el = document.activeElement;
      if (!el || !root.contains(el)) return null;
      let selector = null;
      if (el.dataset.hotspot) selector = `[data-hotspot="${cssEscape(el.dataset.hotspot)}"]`;
      else if (el.dataset.tab) selector = `[data-tab="${cssEscape(el.dataset.tab)}"]`;
      else if (el.dataset.field) selector = `[data-field="${cssEscape(el.dataset.field)}"]`;
      else if (el.dataset.slot) selector = `[data-slot="${cssEscape(el.dataset.slot)}"]`;
      else if (el.dataset.action && el.dataset.bay) selector = `[data-action="${el.dataset.action}"][data-bay="${el.dataset.bay}"]`;
      if (!selector) return null;
      const pos = typeof el.selectionStart === "number" ? { start: el.selectionStart, end: el.selectionEnd } : null;
      return { selector, pos };
    }

    function restoreFocus(info) {
      if (!info) return;
      const el = root.querySelector(info.selector);
      if (!el) return;
      el.focus({ preventScroll: true });
      if (info.pos && typeof el.setSelectionRange === "function") {
        try { el.setSelectionRange(info.pos.start, info.pos.end); } catch { /* не текстовое поле */ }
      }
    }

    function maxBayCount(mod) {
      const frame = frameById(state.frame);
      const size = sizeById(frame.size);
      if (mod.minSize && size.category < mod.minSize) return 0;
      let others = 0;
      for (const [id, count] of Object.entries(state.bays)) {
        if (id === mod.id) continue;
        const other = moduleById(id);
        if (other) others += count * other.bays;
      }
      return Math.max(0, Math.floor((frame.expansion - others) / mod.bays));
    }

    function frameMountsText(frame) {
      const parts = [];
      for (const arc of data.arcs) {
        const mounts = frame.mounts?.[arc.id] ?? [];
        if (!mounts.length) continue;
        const desc = mounts.map((m) => {
          const cls = data.weaponClasses[m.cls];
          const clsWord = m.count === 1 ? cls.label : cls.gen;
          const homing = m.homingSlots
            ? (m.count === 1 ? " (самонаводящееся)" : ` (${m.homingSlots} самонаводящееся)`)
            : "";
          return `${m.count} ${clsWord}${homing}`;
        }).join(" + ");
        parts.push(`${arc.label}: ${desc}`);
      }
      return parts.join("; ");
    }

    function renderWeaponSlot(slot) {
      const current = state.weapons[slot.key] || "";
      const weapon = current ? byId(data.weapons, current) : null;
      const cls = data.weaponClasses[slot.cls];
      const compatible = data.weapons.filter((w) => w.cls === slot.cls && (!slot.homingOnly || w.type === "homing"));
      const direct = compatible.filter((w) => w.type === "direct");
      const homing = compatible.filter((w) => w.type === "homing");
      const optionsHtml = (list) => list.map((w) => {
        const text = `${w.name} — ${w.damage}, ${w.em} ЕМ, ${w.cost} ПС`;
        return `<option value="${w.id}"${w.id === current ? " selected" : ""}>${esc(text)}</option>`;
      }).join("");
      const groups = [
        direct.length ? `<optgroup label="Прямого наведения">${optionsHtml(direct)}</optgroup>` : "",
        homing.length ? `<optgroup label="Самонаводящиеся">${optionsHtml(homing)}</optgroup>` : "",
      ].join("");
      const label = `Слот ${slot.index} · ${cls.label}${slot.homingOnly ? " · только самонаводящееся" : ""}`;
      const details = weapon
        ? `<span class="builder-hint">Урон ${esc(weapon.damage)}, дальность: ${esc(weapon.range)}${weapon.speed ? `, скорость ${weapon.speed}` : ""}; ${weapon.em} ЕМ; ${weapon.cost} ПС${weapon.slots === 2 ? "; занимает 2 слота" : ""}${weapon.special && weapon.special !== "—" ? `; ${esc(weapon.special)}` : ""}.</span>`
        : "";
      return `<label class="weapon-slot"><span class="weapon-slot-title">${esc(label)}</span>
<select data-slot="${esc(slot.key)}"><option value="">— пусто —</option>${groups}</select>${details}</label>`;
    }

    const STATUS_LABELS = { ok: "В норме", warn: "Внимание", error: "Ошибка" };
    const WEAPON_COMPARTMENT_META = {
      nose: { title: "Носовой орудийный отсек", subtitle: "Носовые орудия", short: "Нос" },
      aft: { title: "Кормовой орудийный отсек", subtitle: "Кормовые орудия", short: "Корма" },
      turret: { title: "Турельный отсек", subtitle: "Турели", short: "Турели" },
      port: { title: "Орудийный отсек левого борта", subtitle: "Левый борт", short: "Левый борт" },
      starboard: { title: "Орудийный отсек правого борта", subtitle: "Правый борт", short: "Правый борт" },
    };
    const WEAPON_MARKER_POS = {
      nose: { x: 92, y: 36 },
      aft: { x: 9, y: 68 },
      turret: { x: 66, y: 15 },
      port: { x: 51, y: 15 },
      starboard: { x: 49, y: 83 },
    };

    function issuesForCompartment(id, s) {
      if (id === "hull") return s.errors.filter((e) => e.text.includes("Бюджет"));
      if (id === "reactor") return s.errors.filter((e) => e.text.includes("Не хватает"));
      if (id === "engine") return s.errors.filter((e) => e.text.includes("Потоковому"));
      if (id === "bridge") return s.issues.filter((e) => /противопехотн|ВМУ/i.test(e.text));
      if (id === "bays") return s.errors.filter((e) => e.text.includes("Отсеки") || e.text.includes("ангар"));
      if (id.startsWith("arc-")) {
        const arc = data.arcs.find((a) => `arc-${a.id}` === id);
        return arc ? s.errors.filter((e) => e.text.includes(`Сектор «${arc.label}»`)) : [];
      }
      return [];
    }

    function compartmentStatus(id, s) {
      const issues = issuesForCompartment(id, s);
      if (issues.some((i) => i.level === "error")) return "error";
      if (id === "engine" && s.emRemaining < 0) return "warn";
      if (id === "defense" && (s.emRemaining < 0 || s.bpRemaining < 0)) return "warn";
      if (issues.some((i) => i.level === "warning" || i.level === "info")) return "warn";
      return "ok";
    }

    function compartmentList(s) {
      const st = s.state;
      const frame = s.frame;
      const list = [
        { id: "hull", num: "01", title: "Корпус и стапель", subtitle: "Корпус корабля", short: "Корпус", summary: `${frame.name} · ранг ${s.rank.label}`, x: 6, y: 14 },
        { id: "reactor", num: "02", title: "Реакторный отсек", subtitle: "Энергоустановка", short: "Реактор", summary: `${s.reactor.em} ЕМ · ${s.reactor.cost} ПС`, x: 54, y: 50 },
        { id: "engine", num: "03", title: "Двигательный отсек", subtitle: "Маршевые двигатели и Поток", short: "Двигатель", summary: `${s.engine.name.replace(/^Двигатели\s+/, "")} · скорость ${s.speed}`, x: 23, y: 50 },
        { id: "defense", num: "04", title: "Защитный контур", subtitle: "Броня и щиты", short: "Броня и щиты", summary: `Броня ${s.armor ? s.armor.type : "—"} · щиты ${s.shield.total || "—"}`, x: 84, y: 82 },
        { id: "sensors", num: "05", title: "Мачта сенсоров и РЭБ", subtitle: "Наблюдение и радиоэлектронная защита", short: "Сенсоры и РЭБ", summary: `Шаг ${s.sensor.range} · РЭБ +${s.ecmBonus}`, x: 84, y: 15 },
        { id: "bridge", num: "06", title: "Рубка управления", subtitle: "Компьютер и безопасность", short: "Рубка", summary: `Комп. ранг ${s.computerRank}${s.computer.cost ? ` · ВМУ +${s.computer.bonus}` : ""}`, x: 78, y: 50 },
        { id: "quarters", num: "07", title: "Жилой отсек", subtitle: "Каюты экипажа", short: "Жилой отсек", summary: s.quarter.name, x: 34, y: 15 },
        { id: "bays", num: "08", title: "Отсек расширения", subtitle: "Трюмы, модули и груз", short: "Отсеки", summary: `Занято ${s.baysUsed}/${frame.expansion}`, x: 34, y: 83 },
      ];
      let num = 9;
      for (const arc of data.arcs) {
        const slots = s.slots.filter((slot) => slot.arc === arc.id);
        if (!slots.length) continue;
        const meta = WEAPON_COMPARTMENT_META[arc.id] || { title: `${arc.label}: орудийный отсек`, subtitle: arc.label, short: arc.label };
        const filled = slots.filter((slot) => st.weapons[slot.key]).length;
        const pos = WEAPON_MARKER_POS[arc.id] || { x: 50, y: 50 };
        list.push({
          id: `arc-${arc.id}`, num: String(num++).padStart(2, "0"), title: meta.title, subtitle: meta.subtitle, short: meta.short,
          summary: `${filled}/${slots.length} слотов`, x: pos.x, y: pos.y, arc: arc.id,
        });
      }
      return list.map((c) => ({ ...c, status: compartmentStatus(c.id, s) }));
    }

    function renderShipSvg(s, active) {
      const cat = s.size.category;
      const wide = cat >= 5;
      const mid = cat >= 3;
      const half = wide ? 104 : mid ? 82 : 62;
      const top = 260 - half;
      const bottom = 260 + half;
      const podH = 26;
      const podTop = top - 46;
      const podBottom = bottom + 20;
      const innerTop = top + 12;
      const innerBottom = bottom - 12;
      const arcIds = new Set(s.slots.map((slot) => slot.arc));
      const part = (id, extra = "") => `bp-part bp-part-${id}${active === id ? " is-active" : ""}${extra ? ` ${extra}` : ""}`;
      const hullPath = `M 270 ${(260 - half * 0.62).toFixed(1)} L 350 ${top} L 760 ${top} Q 870 ${top} 936 260 Q 870 ${bottom} 760 ${bottom} L 350 ${bottom} L 270 ${(260 + half * 0.62).toFixed(1)} Z`;
      const armorPath = `M 258 ${(260 - half * 0.62 - 8).toFixed(1)} L 344 ${top - 10} L 760 ${top - 10} Q 880 ${top - 10} 954 260 Q 880 ${bottom + 10} 760 ${bottom + 10} L 344 ${bottom + 10} L 258 ${(260 + half * 0.62 + 8).toFixed(1)} Z`;
      const wingTop = mid
        ? `M 438 ${top} L 520 ${top - 50} L 668 ${top - 50} L 728 ${top} Z`
        : `M 500 ${top} L 630 ${top - 58} L 748 ${top} Z`;
      const wingBottom = mid
        ? `M 438 ${bottom} L 520 ${bottom + 50} L 668 ${bottom + 50} L 728 ${bottom} Z`
        : `M 500 ${bottom} L 630 ${bottom + 58} L 748 ${bottom} Z`;
      const detailLines = wide
        ? `<path class="bp-detail" d="M 330 ${top + 16} H 740 M 330 ${bottom - 16} H 740 M 520 ${top} V ${bottom} M 700 ${top} V ${bottom}"/>`
        : `<path class="bp-detail" d="M 360 ${top + 14} H 740 M 520 ${top} V ${bottom}"/>`;
      const wingDetails = mid
        ? `<path class="bp-detail" d="M 470 ${top - 50} L 455 ${top - 74} L 640 ${top - 74} L 668 ${top - 50} M 470 ${bottom + 50} L 455 ${bottom + 74} L 640 ${bottom + 74} L 668 ${bottom + 50}"/>`
        : "";
      const weaponGroups = [];
      if (arcIds.has("nose")) {
        weaponGroups.push(`<g class="${part("arc-nose")}"><circle cx="868" cy="260" r="15"/><path class="bp-detail-strong" d="M 883 252 L 936 244 M 883 268 L 936 276"/><circle cx="868" cy="260" r="4.5" class="bp-detail"/></g>`);
      }
      if (arcIds.has("aft")) {
        weaponGroups.push(`<g class="${part("arc-aft")}"><circle cx="255" cy="${bottom - 18}" r="13"/><path class="bp-detail-strong" d="M 242 ${bottom - 18} L 188 ${bottom - 8}"/><circle cx="255" cy="${bottom - 18}" r="4" class="bp-detail"/></g>`);
      }
      if (arcIds.has("turret")) {
        weaponGroups.push(`<g class="${part("arc-turret")}"><circle cx="650" cy="205" r="13"/><path class="bp-detail-strong" d="M 650 192 V 150"/><circle cx="650" cy="315" r="13"/><path class="bp-detail-strong" d="M 650 328 V 370"/></g>`);
      }
      if (arcIds.has("port")) {
        weaponGroups.push(`<g class="${part("arc-port")}"><circle cx="530" cy="${top - 34}" r="13"/><path class="bp-detail-strong" d="M 530 ${top - 47} V ${top - 84}"/><circle cx="530" cy="${top - 34}" r="4" class="bp-detail"/></g>`);
      }
      if (arcIds.has("starboard")) {
        weaponGroups.push(`<g class="${part("arc-starboard")}"><circle cx="530" cy="${bottom + 34}" r="13"/><path class="bp-detail-strong" d="M 530 ${bottom + 47} V ${bottom + 84}"/><circle cx="530" cy="${bottom + 34}" r="4" class="bp-detail"/></g>`);
      }
      const engineBells = `<path d="M 160 ${podTop - 4} L 132 ${podTop + 2} L 132 ${podTop + podH - 2} L 160 ${podTop + podH + 4} Z M 160 ${podBottom - 4} L 132 ${podBottom + 2} L 132 ${podBottom + podH - 2} L 160 ${podBottom + podH + 4} Z" class="bp-detail-fill"/>`;
      const sensorMast = `<path class="bp-detail-strong" d="M 806 ${top} V ${top - 40} M 806 ${top - 40} L 786 ${top - 18} M 806 ${top - 40} L 826 ${top - 18}"/><path class="bp-detail" d="M 764 ${top - 8} Q 806 ${top - 56} 848 ${top - 8} M 778 ${top - 8} Q 806 ${top - 40} 834 ${top - 8}"/>`;
      return `<svg class="blueprint-svg" viewBox="0 0 1000 520" role="img" aria-label="Схема корабля: ${esc(s.frame.name)}">
<defs>
  <linearGradient id="bp-engine-glow" x1="1" y1="0" x2="0" y2="0">
    <stop offset="0" stop-color="#73d7ff" stop-opacity=".5"/><stop offset="1" stop-color="#73d7ff" stop-opacity="0"/>
  </linearGradient>
</defs>
<g class="bp-notes" aria-hidden="true">
  <path class="bp-axis" d="M 70 260 H 970"/>
  <path class="bp-axis" d="M 70 250 V 270 M 970 250 V 270"/>
  <path class="bp-axis" d="M 270 466 H 936 M 270 458 V 474 M 936 458 V 474"/>
  <text x="70" y="44" class="bp-annotation">ПРОЕКЦИЯ СВЕРХУ · ЛИСТ 1</text>
  <text x="70" y="496" class="bp-annotation">МАСШТАБ 1:100 · SF-1</text>
  <text x="936" y="496" text-anchor="end" class="bp-annotation">РАНГ ${esc(s.rank.label)} · ${esc(s.frame.name.toUpperCase())}</text>
  <text x="936" y="44" text-anchor="end" class="bp-annotation">НОС →</text>
  <text x="603" y="440" text-anchor="middle" class="bp-annotation">КОРПУС · ${esc(s.size.label.toUpperCase())}</text>
</g>
<g class="${part("defense", "bp-part-outline")}">
  <ellipse cx="540" cy="260" rx="430" ry="190" class="bp-detail"/>
  <path d="${armorPath}" class="bp-detail-strong"/>
</g>
<g class="${part("hull")}">
  <path d="${hullPath}"/>
  <path d="${wingTop}"/>
  <path d="${wingBottom}"/>
  ${wingDetails}
  ${detailLines}
</g>
<g class="${part("engine")}">
  <rect x="160" y="${podTop}" width="174" height="${podH}" rx="9"/>
  <rect x="160" y="${podBottom}" width="174" height="${podH}" rx="9"/>
  <rect x="226" y="238" width="74" height="44" rx="9"/>
  <rect x="184" y="${podTop + 7}" width="112" height="${podH - 14}" rx="4" class="bp-detail"/>
  <rect x="184" y="${podBottom + 7}" width="112" height="${podH - 14}" rx="4" class="bp-detail"/>
  ${engineBells}
  <path class="bp-detail" d="M 176 260 H 140 M 176 ${260 - 34} H 150 M 176 ${260 + 34} H 150"/>
  <path d="M 126 ${podTop + 1} L 92 ${podTop + 6} L 92 ${podTop + podH - 6} L 126 ${podTop + podH - 1} Z M 126 ${podBottom + 1} L 92 ${podBottom + 6} L 92 ${podBottom + podH - 6} L 126 ${podBottom + podH - 1} Z" fill="url(#bp-engine-glow)" stroke="none" class="bp-exhaust"/>
</g>
<g class="${part("quarters")}">
  <rect x="356" y="${innerTop}" width="118" height="30" rx="6"/>
  <path class="bp-detail" d="M 386 ${innerTop} V ${innerTop + 30} M 416 ${innerTop} V ${innerTop + 30} M 446 ${innerTop} V ${innerTop + 30}"/>
</g>
<g class="${part("bays")}">
  <rect x="356" y="${innerBottom - 30}" width="118" height="30" rx="6"/>
  <path class="bp-detail" d="M 362 ${innerBottom - 24} L 468 ${innerBottom - 6} M 362 ${innerBottom - 6} L 468 ${innerBottom - 24}"/>
</g>
<g class="${part("reactor")}">
  <circle cx="560" cy="260" r="42"/>
  <circle cx="560" cy="260" r="27" class="bp-detail"/>
  <circle cx="560" cy="260" r="10" class="bp-detail-fill"/>
  <path class="bp-detail" d="M 560 218 V 232 M 560 288 V 302 M 518 260 H 532 M 588 260 H 602"/>
</g>
<g class="${part("bridge")}">
  <rect x="714" y="228" width="118" height="64" rx="24"/>
  <path class="bp-detail" d="M 746 242 H 802 M 738 252 H 810 M 746 262 H 802 M 758 228 V 292 M 790 228 V 292"/>
  <path class="bp-detail-strong" d="M 832 250 L 858 238 M 832 270 L 858 282"/>
</g>
<g class="${part("sensors")}">
  ${sensorMast}
</g>
${weaponGroups.join("\n")}
</svg>`;
    }

    function renderCompartmentFields(id, s) {
      const st = s.state;
      const frame = s.frame;
      const size = s.size;
      const sec = s.security;

      if (id === "hull") {
        return `<label class="builder-field"><span>Корпус</span><select data-field="frame">${data.frames.map((f) => `<option value="${f.id}"${f.id === frame.id ? " selected" : ""}>${esc(f.name)} — ${esc(sizeById(f.size).label.toLowerCase())}, ${f.cost} ПС</option>`).join("")}</select></label>
<ul class="builder-facts">
<li><strong>Размер:</strong> ${esc(size.label)} (${formatMod(size.mod)} к КБ/ЗН)</li>
<li><strong>Манёвренность:</strong> ${esc(frame.maneuver)} (Пилотирование ${formatMod(frame.pilotMod)}, поворот ${frame.turn})</li>
<li><strong>ПЗ:</strong> ${frame.hp} (+${frame.hpStep} за каждые 4 ранга); <strong>ПП:</strong> ${frame.threshold ?? "—"}; <strong>КП:</strong> ${frame.crit}</li>
<li><strong>Экипаж:</strong> ${frame.minCrew}${frame.maxCrew !== frame.minCrew ? `–${frame.maxCrew}` : ""}; <strong>Отсеки расширения:</strong> ${frame.expansion}; <strong>Стоимость:</strong> ${frame.cost} ПС</li>
<li><strong>Орудия:</strong> ${esc(frameMountsText(frame))}</li>
</ul>`;
      }

      if (id === "reactor") {
        const reactorOpts = compatibleReactors(frame).map((r) => `<option value="${r.id}"${r.id === s.reactor.id ? " selected" : ""}>${esc(r.name)} — ${r.em} ЕМ, ${r.cost} ПС</option>`).join("");
        return `<label class="builder-field"><span>Реактор</span><select data-field="reactor">${reactorOpts}</select></label>
<p class="builder-hint">Мощность реактора: <strong>${s.reactor.em} ЕМ</strong>. Без учёта потокового ускорителя.</p>`;
      }

      if (id === "engine") {
        const engineOpts = compatibleEngines(frame).map((e) => `<option value="${e.id}"${e.id === s.engine.id ? " selected" : ""}>${esc(e.name)} — скорость ${e.speed}, Пилотирование ${formatMod(e.pilotMod)}, ${e.em} ЕМ, ${e.cost} ПС</option>`).join("");
        const driftOpts = `<option value="">Нет</option>` + compatibleDrifts(frame).map((d) => {
          const cost = d.mult * size.category;
          return `<option value="${d.id}"${d.id === s.drift?.id ? " selected" : ""}>${esc(d.name)} — рейтинг ${d.rating}, реактор ≥ ${d.minEm} ЕМ, ${d.mult} × ${size.category} = ${cost} ПС</option>`;
        }).join("");
        return `<label class="builder-field"><span>Двигатели</span><select data-field="engine">${engineOpts}</select></label>
<p class="builder-hint">Маршевые двигатели: скорость <strong>${s.speed}</strong>, расход ${s.engine.em} ЕМ, тяга ${esc(s.engine.name)}.</p>
<label class="builder-field"><span>Потоковый ускоритель</span><select data-field="drift">${driftOpts}</select></label>
<p class="builder-hint">Потоковый ускоритель не расходует ЕМ, но требует реактор мощностью не ниже указанной.</p>`;
      }

      if (id === "defense") {
        const armorOpts = `<option value="0"${st.armor === 0 ? " selected" : ""}>Без брони</option>` + data.armor.map((a) => {
          const cost = a.mult * size.category;
          const note = a.note !== "—" ? `, ${a.note}` : "";
          return `<option value="${a.type}"${st.armor === a.type ? " selected" : ""}>Броня (тип ${a.type}) — +${a.bonus} КБ${note}, ${a.mult} × ${size.category} = ${cost} ПС</option>`;
        }).join("");
        const shieldOpts = data.shields.map((sh) => `<option value="${sh.id}"${sh.id === s.shield.id ? " selected" : ""}>${esc(sh.name)}${sh.total ? ` — ${sh.total} ед. щита, ${sh.em} ЕМ, ${sh.cost} ПС` : ""}</option>`).join("");
        return `<label class="builder-field"><span>Броня</span><select data-field="armor">${armorOpts}</select></label>
<p class="builder-hint">Броня даёт бонус к КБ и может штрафовать ЗН и дистанцию поворота. Стоимость: коэффициент × категория размера (${size.category}).</p>
<label class="builder-field"><span>Щиты</span><select data-field="shields">${shieldOpts}</select></label>
<p class="builder-hint">${s.shield.total ? `Щиты: ${s.shield.total} ед.; по секторам поровну: нос ${s.shieldQuadrants.nose}, левый борт ${s.shieldQuadrants.port}, правый борт ${s.shieldQuadrants.starboard}, корма ${s.shieldQuadrants.aft}.` : "Щиты не установлены."}</p>`;
      }

      if (id === "sensors") {
        const ecmOpts = `<option value="0"${st.ecm === 0 ? " selected" : ""}>Нет</option>` + data.ecm.map((e) => `<option value="${e.type}"${st.ecm === e.type ? " selected" : ""}>Защита (тип ${e.type}) — +${e.bonus} к ЗН, ${e.em} ЕМ, ${e.cost} ПС</option>`).join("");
        const sensorOpts = data.sensors.map((sn) => `<option value="${sn.id}"${sn.id === s.sensor.id ? " selected" : ""}>${esc(sn.name)} — шаг ${sn.range} гексов, ${formatMod(sn.mod)}, ${sn.cost} ПС</option>`).join("");
        return `<label class="builder-field"><span>Средства радиоэлектронной защиты</span><select data-field="ecm">${ecmOpts}</select></label>
<label class="builder-field"><span>Сенсоры</span><select data-field="sensors">${sensorOpts}</select></label>
<p class="builder-hint">Текущие сенсоры: ${esc(s.sensor.name)}, шаг ${s.sensor.range} гексов, ${formatMod(s.sensor.mod)} к Компьютерам и Вниманию.</p>`;
      }

      if (id === "bridge") {
        const nodesOpts = [0, 1, 2, 3].map((n) => `<option value="${n}"${n === st.computerNodes ? " selected" : ""}>${n}</option>`).join("");
        const vmuHint = s.computer.cost > 0
          ? `Стоимость ВМУ: ${s.computer.bonus}² × ${s.computer.nodes} = ${s.computer.cost} ПС.`
          : "Стоимость ВМУ = бонус² × число узлов.";
        const antiDisabled = sec.antiPersonnelType === "none" ? " disabled" : "";
        const antiCost = s.security.antiPersonnelCost;
        const secRows = [
          `<label class="builder-check"><input type="checkbox" data-field="biometrics"${sec.biometrics ? " checked" : ""}><span>Биометрические замки (5 ПС)</span></label>`,
          `<label class="builder-check"><input type="checkbox" data-field="selfDestruct"${sec.selfDestruct ? " checked" : ""}><span>Система самоуничтожения (5 × ${size.category} = ${5 * size.category} ПС)</span></label>`,
          `<label class="builder-check"><input type="checkbox" data-field="computerCountermeasures"${sec.computerCountermeasures ? " checked" : ""}><span>Средства защиты компьютеров (ранг ${s.computerRank} = ${s.computerRank} ПС)</span></label>`,
        ].join("");
        return `<p class="builder-hint">Базовый ранг бортового компьютера: <strong>${s.computerRank}</strong> (половина ранга корабля, минимум 1).</p>
<div class="builder-row">
<label class="builder-field"><span>Узлы ВМУ</span><select data-field="computerNodes">${nodesOpts}</select></label>
<label class="builder-field"><span>Бонус ВМУ</span><input type="number" min="0" max="10" step="1" data-field="computerBonus" value="${st.computerBonus}"></label>
</div>
<p class="builder-hint">${vmuHint}</p>
<label class="builder-field"><span>Антихакерские системы (до 4)</span><select data-field="antihacking">${[0, 1, 2, 3, 4].map((n) => `<option value="${n}"${n === sec.antihacking ? " selected" : ""}>${n}${n ? ` — ${n * 3} ПС` : ""}</option>`).join("")}</select></label>
${secRows}
<div class="builder-row">
<label class="builder-field"><span>Противопехотное оружие</span><select data-field="antiPersonnelType"><option value="none"${sec.antiPersonnelType === "none" ? " selected" : ""}>Нет</option><option value="long"${sec.antiPersonnelType === "long" ? " selected" : ""}>Длинноствольное (уровень ПС)</option><option value="heavy"${sec.antiPersonnelType === "heavy" ? " selected" : ""}>Тяжёлое (5 + уровень ПС)</option></select></label>
<label class="builder-field"><span>Уровень оружия</span><input type="number" min="1" max="20" step="1" data-field="antiPersonnelLevel" value="${sec.antiPersonnelLevel}"${antiDisabled}></label>
</div>
<p class="builder-hint">Только для кораблей среднего размера и меньше; уровень не выше ранга корабля. ${antiCost ? `Стоимость: ${antiCost} ПС.` : ""}</p>`;
      }

      if (id === "quarters") {
        const quarterOpts = data.quarters.map((q) => `<option value="${q.id}"${q.id === s.quarter.id ? " selected" : ""}>${esc(q.name)}${q.cost ? ` — ${q.cost} ПС` : ""}</option>`).join("");
        return `<label class="builder-field"><span>Жилые отсеки</span><select data-field="quarters">${quarterOpts}</select></label>
<p class="builder-hint">Каюты для экипажа численностью ${frame.minCrew}${frame.maxCrew !== frame.minCrew ? `–${frame.maxCrew}` : ""} человек.</p>`;
      }

      if (id === "bays") {
        const bayRows = compatibleBays(frame).filter((m) => m.id !== "cargo").map((mod) => {
          const count = st.bays[mod.id] ?? 0;
          const max = maxBayCount(mod);
          const modBays = mod.bays === 1 ? "1 отсек" : `${mod.bays} отсека`;
          const note = [
            modBays,
            `${mod.cost} ПС${mod.cost ? "" : " (бесплатно)"}`,
            `${mod.em} ЕМ`,
            mod.note ? esc(mod.note) : null,
          ].filter(Boolean).join(" · ");
          return `<div class="bay-row">
<div class="bay-info"><strong>${esc(mod.name)}</strong><span class="muted">${note}</span></div>
<div class="stepper" role="group" aria-label="${esc(mod.name)}">
<button type="button" data-action="bay-dec" data-bay="${mod.id}"${count <= 0 ? " disabled" : ""} aria-label="Убрать: ${esc(mod.name)}">−</button>
<output>${count}</output>
<button type="button" data-action="bay-inc" data-bay="${mod.id}"${count >= max ? " disabled" : ""} aria-label="Добавить: ${esc(mod.name)}">+</button>
</div>
</div>`;
        }).join("");
        return `<p class="builder-hint">Отсеки расширения: занято <strong>${s.baysUsed} из ${frame.expansion}</strong>; свободно под грузовые отсеки: <strong>${s.cargoBays}</strong>.</p>
${frame.expansion === 0 ? `<p class="muted">У корпуса «${esc(frame.name)}» нет отсеков расширения.</p>` : `<div class="bay-list">${bayRows}</div>`}`;
      }

      if (id.startsWith("arc-")) {
        const arcId = id.slice(4);
        const arc = data.arcs.find((a) => a.id === arcId);
        const slots = s.slots.filter((slot) => slot.arc === arcId);
        const slotWord = slots.length === 1 ? "слот" : slots.length >= 2 && slots.length <= 4 ? "слота" : "слотов";
        const desc = arc ? `Сектор «${arc.label}»: ${slots.length} ${slotWord}` : "";
        return `<p class="builder-hint">${esc(desc)}. Секторное орудие занимает 2 слота своего сектора и класса.</p>
${slots.map(renderWeaponSlot).join("")}`;
      }

      return "";
    }

    function renderBlueprint(s) {
      const list = compartmentList(s);
      let active = list.find((c) => c.id === activeCompartment);
      if (!active) {
        activeCompartment = list[0].id;
        active = list[0];
      }
      const st = s.state;
      const bpClass = s.bpRemaining < 0 ? "over" : s.bpRemaining === 0 ? "full" : "";
      const emClass = s.emRemaining < 0 ? "over" : s.emRemaining === 0 ? "full" : "";
      const status = active.status || "ok";
      const hotspots = list.map((c) => `<button type="button" class="bp-hotspot${c.id === active.id ? " is-active" : ""}" data-compartment="${esc(c.id)}" data-hotspot="${esc(c.id)}" style="--x:${c.x}%;--y:${c.y}%" aria-pressed="${c.id === active.id}" title="${esc(`${c.title}: ${c.summary}`)}">
<span class="bp-hotspot-num">${esc(c.num)}</span><span class="bp-hotspot-text"><span class="bp-hotspot-label">${esc(c.short)}</span><span class="bp-hotspot-summary">${esc(c.summary)}</span></span><i class="bp-dot ${c.status}" aria-hidden="true"></i>
</button>`).join("");
      const tabs = list.map((c) => `<button type="button" class="bp-tab${c.id === active.id ? " is-active" : ""}" data-compartment="${esc(c.id)}" data-tab="${esc(c.id)}" aria-pressed="${c.id === active.id}">
<span class="bp-tab-num">${esc(c.num)}</span><span class="bp-tab-name">${esc(c.short)}</span><i class="bp-dot ${c.status}" aria-hidden="true"></i>
</button>`).join("");
      const idx = list.findIndex((c) => c.id === active.id);
      const prev = list[(idx - 1 + list.length) % list.length];
      const next = list[(idx + 1) % list.length];
      const issues = issuesForCompartment(active.id, s);
      return `<section class="blueprint-sheet">
<header class="blueprint-header">
  <div class="bp-title">
    <p class="bp-kicker">Чертёж SF-1 // ${esc(s.frame.name)}</p>
    <h2 id="bp-ship-name">${esc(st.name)}</h2>
    <p class="bp-subtitle">Ранг ${esc(s.rank.label)} · ${esc(s.size.label.toLowerCase())} · ${esc(s.frame.name)}</p>
  </div>
  <div class="bp-meters">
    <span class="bp-meter ${bpClass}"><small>БП</small><strong>${s.bpUsed} / ${s.bpTotal}</strong></span>
    <span class="bp-meter ${emClass}"><small>ЭМ</small><strong>${s.emUsed} / ${s.emProduced}</strong></span>
  </div>
</header>
<div class="blueprint-stage">
  ${renderShipSvg(s, active.id)}
  <div class="bp-hotspots">${hotspots}</div>
</div>
<div class="bp-compartment-tabs" role="tablist" aria-label="Отсеки корабля">${tabs}</div>
<section class="blueprint-console" aria-label="Отсек: ${esc(active.title)}">
  <header class="bp-console-head">
    <div>
      <p class="bp-console-code">ОТСЕК ${esc(active.num)} // ${esc(active.subtitle)}</p>
      <h2>${esc(active.title)}</h2>
    </div>
    <span class="bp-status ${status}"><i class="bp-dot ${status}" aria-hidden="true"></i>${STATUS_LABELS[status]}</span>
  </header>
  ${issues.length ? `<div class="bp-console-issues">${issues.map((i) => `<p class="bp-issue ${i.level}"><strong>${i.level === "error" ? "Ошибка" : i.level === "warning" ? "Внимание" : "Совет"}:</strong> ${esc(i.text)}</p>`).join("")}</div>` : ""}
  <div class="bp-console-body">${renderCompartmentFields(active.id, s)}</div>
  <footer class="bp-console-nav">
    <button type="button" data-compartment="${esc(prev.id)}">← ${esc(prev.short)}</button>
    <span>${idx + 1} / ${list.length}</span>
    <button type="button" data-compartment="${esc(next.id)}">${esc(next.short)} →</button>
  </footer>
</section>
</section>`;
    }

    function renderSummary(s) {
      const st = s.state;
      const sizeLine = `${s.size.label} ${s.frame.name.toLowerCase()}`;
      const bpPct = s.bpTotal > 0 ? Math.min(100, (s.bpUsed / s.bpTotal) * 100) : 0;
      const emPct = s.emProduced > 0 ? Math.min(100, (s.emUsed / s.emProduced) * 100) : 0;
      const bpClass = s.bpRemaining < 0 ? "over" : s.bpRemaining === 0 ? "full" : "";
      const emClass = s.emRemaining < 0 ? "over" : s.emRemaining === 0 ? "full" : "";

      const issuesHtml = s.issues.length
        ? `<div class="builder-issues">${s.issues.map((i) => `<p class="issue ${i.level}"><strong>${i.level === "error" ? "Ошибка" : i.level === "warning" ? "Внимание" : "Совет"}:</strong> ${esc(i.text)}</p>`).join("")}</div>`
        : `<p class="builder-ok">Правила соблюдены.</p>`;

      const armorText = s.armor
        ? `Броня (тип ${s.armor.type}): +${s.armor.bonus} КБ${s.armor.note !== "—" ? `; ${esc(s.armor.note)}` : ""}`
        : "Без брони";
      const shieldText = s.shield.total
        ? `${esc(s.shield.name)}: ${s.shield.total} ед. (${s.shieldQuadrants.nose}/${s.shieldQuadrants.port}/${s.shieldQuadrants.starboard}/${s.shieldQuadrants.aft}), регенерация ${esc(s.shield.regen)}`
        : "Щиты не установлены";
      const ecmText = s.ecm ? `Защита (тип ${s.ecm.type}): +${s.ecm.bonus} к ЗН` : "Защита от РЭБ не установлена";
      const sensorText = `${esc(s.sensor.name)}: шаг ${s.sensor.range} гексов, ${formatMod(s.sensor.mod)} к проверкам`;

      const computerText = `Ранг ${s.computerRank}` + (s.computer.cost > 0
        ? `; ВМУ +${s.computer.bonus} к ${numWord(s.computer.nodes)} проверкам в каждом раунде (${s.computer.cost} ПС)`
        : "; ВМУ не установлен");

      const baySummary = s.bayItems.length
        ? `${s.bayItems.map((b) => `${esc(b.name)} ×${b.count}`).join(", ")}; занято ${s.baysUsed} из ${s.frame.expansion} отсеков; свободно под груз: ${s.cargoBays}`
        : `Грузовые отсеки: ${s.cargoBays} (занято 0 из ${s.frame.expansion})`;

      const secParts = [];
      if (s.security.antihacking) secParts.push(`антихакерские системы ×${s.security.antihacking} (+${s.security.antihacking} к СЛ взлома)`);
      if (s.security.biometrics) secParts.push("биометрические замки");
      if (s.security.antiPersonnelType !== "none") {
        secParts.push(`${s.security.antiPersonnelType === "heavy" ? "тяжёлое" : "длинноствольное"} противопехотное оружие (уровень ${s.security.antiPersonnelLevel})`);
      }
      if (s.security.selfDestruct) secParts.push("система самоуничтожения");
      if (s.security.computerCountermeasures) secParts.push("средства защиты компьютеров");
      const securityText = secParts.length ? secParts.join("; ") : "нет";

      const weaponsHtml = s.selectedByArc.length
        ? s.selectedByArc.map((group) => `<div class="passport-weapons"><h4>${esc(group.arc.label)}</h4><ul>${group.entries.map(({ weapon }) => `<li>${esc(weapon.name)} <span class="muted">(${esc(weapon.damage)}${weapon.special && weapon.special !== "—" ? `; ${esc(weapon.special)}` : ""})</span></li>`).join("")}</ul></div>`).join("")
        : `<p class="muted">Орудия не установлены.</p>`;

      const modifierParts = [
        `Пилотирование ${formatMod(s.pilotingMod)} (манёвренность + двигатель)`,
        `Сенсоры ${formatMod(s.sensor.mod)} к Компьютерам и Вниманию`,
      ];
      if (s.computer.cost > 0) {
        modifierParts.push(`ВМУ +${s.computer.bonus} к ${numWord(s.computer.nodes)} проверкам в каждом раунде`);
      }
      if (s.security.antihacking) modifierParts.push(`СЛ взлома компьютера +${s.security.antihacking}`);

      const bpRows = s.bpItems.map((item) => `<li><span>${esc(item.label)}</span><span>${item.cost} ПС</span></li>`).join("");
      const emRows = s.emItems.map((item) => `<li><span>${esc(item.label)}</span><span>${item.em} ЕМ</span></li>`).join("");

      return `<div class="passport">
<div class="passport-head">
<p class="kicker">Паспорт корабля</p>
<h2>${esc(st.name)}</h2>
<p class="muted">Ранг ${esc(s.rank.label)} · ${esc(sizeLine)} · экипаж ${s.frame.minCrew}${s.frame.maxCrew !== s.frame.minCrew ? `–${s.frame.maxCrew}` : ""}</p>
</div>

<div class="builder-meter">
<div class="meter-head"><span>Бюджет ПС</span><strong class="${bpClass}">${s.bpUsed} / ${s.bpTotal}</strong></div>
<div class="meter-track"><span class="${bpClass}" style="width:${bpPct}%"></span></div>
<p class="muted">${s.bpRemaining < 0 ? `Превышение на ${-s.bpRemaining} ПС` : `Осталось ${s.bpRemaining} ПС`}</p>
</div>

<div class="builder-meter">
<div class="meter-head"><span>Энергия ЕМ</span><strong class="${emClass}">${s.emUsed} / ${s.emProduced}</strong></div>
<div class="meter-track"><span class="${emClass}" style="width:${emPct}%"></span></div>
<p class="muted">${s.emRemaining < 0 ? `Не хватает ${-s.emRemaining} ЕМ` : `Свободно ${s.emRemaining} ЕМ`}${s.drift ? ` · Поток требует реактор ≥ ${s.drift.minEm} ЕМ` : ""}</p>
</div>

${issuesHtml}

<dl class="builder-stats">
<div><dt>КБ</dt><dd>${s.ac}</dd><small>10 + пилот ${s.pilotPoints} + броня ${s.armorBonus} + размер ${formatMod(s.sizeMod)}</small></div>
<div><dt>ЗН</dt><dd>${s.tl}</dd><small>10 + пилот ${s.pilotPoints} + РЭБ ${s.ecmBonus} + размер ${formatMod(s.sizeMod)}${s.armorTlPenalty ? ` ${formatMod(s.armorTlPenalty)} от брони` : ""}</small></div>
<div><dt>ПЗ</dt><dd>${s.hp}</dd>${s.hpBonus ? `<small>${s.frame.hp} + ${s.hpBonus * s.frame.hpStep} за ${s.hpBonus} шаг${s.hpBonus === 1 ? "" : s.hpBonus < 5 ? "а" : "ов"} ранга</small>` : ""}</div>
<div><dt>КП</dt><dd>${s.crit}</dd></div>
<div><dt>ПП</dt><dd>${s.threshold ?? "—"}</dd></div>
<div><dt>Скорость</dt><dd>${s.speed}</dd></div>
</dl>
<p class="builder-hint">Манёвренность: ${esc(s.frame.maneuver)}, Пилотирование ${formatMod(s.pilotingMod)}, дистанция поворота ${s.turnDistance}${s.armorTurnPenalty ? ` (${s.frame.turn} + ${s.armorTurnPenalty} от брони)` : ""}.</p>

<h3>Системы и оснащение</h3>
<ul class="passport-list">
<li><span>Реактор:</span> ${esc(s.reactor.name)} (${s.reactor.em} ЕМ)</li>
<li><span>Двигатели:</span> ${esc(s.engine.name)} (скорость ${s.speed}, ${s.engine.em} ЕМ)</li>
<li><span>Поток:</span> ${s.drift ? `${esc(s.drift.name)} (рейтинг ${s.drift.rating})` : "нет"}</li>
<li><span>Броня:</span> ${armorText}</li>
<li><span>Щиты:</span> ${shieldText}</li>
<li><span>РЭБ:</span> ${ecmText}</li>
<li><span>Сенсоры:</span> ${sensorText}</li>
<li><span>Компьютер:</span> ${computerText}</li>
<li><span>Жилые отсеки:</span> ${esc(s.quarter.name.toLowerCase())}</li>
<li><span>Отсеки расширения:</span> ${baySummary}</li>
<li><span>Безопасность:</span> ${securityText}</li>
</ul>

<h3>Вооружение</h3>
${weaponsHtml}

<h3>Модификаторы</h3>
<ul class="passport-list compact">
${modifierParts.map((p) => `<li>${esc(p)}</li>`).join("")}
</ul>

<details class="builder-costs">
<summary>Смета ПС</summary>
<ul>${bpRows}<li class="total"><span>Итого</span><span>${s.bpUsed} / ${s.bpTotal} ПС</span></li></ul>
</details>
<details class="builder-costs">
<summary>Расход ЕМ</summary>
<ul>${emRows || `<li><span>Нет потребителей</span><span>0 ЕМ</span></li>`}<li class="total"><span>Итого</span><span>${s.emUsed} / ${s.emProduced} ЕМ</span></li></ul>
</details>
<p class="builder-hint">Правила: <a href="${basePath}/starships/sozdanie-zvezdolyotov">«Создание звездолётов»</a>, <a href="${basePath}/starships/kosmicheskiy-boy">«Космический бой»</a>.</p>
</div>`;
    }

    function renderToolbar() {
      return `<div class="builder-toolbar">
<label class="builder-name"><span>Название корабля</span><input type="text" maxlength="80" autocomplete="off" data-field="name" value="${esc(state.name)}"></label>
<label><span>Ранг корабля</span><select data-field="rank">${data.ranks.map((r) => `<option value="${r.key}"${r.key === state.rank ? " selected" : ""}>Ранг ${esc(r.label)} — ${r.bp} ПС</option>`).join("")}</select></label>
<label><span>Пункты Пилотирования</span><input type="number" min="0" max="30" step="1" data-field="pilotPoints" value="${state.pilotPoints}"></label>
<label><span>Готовый пример</span><select data-field="preset"><option value="">— выбрать —</option>${data.presets.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}</select></label>
<div class="builder-actions">
<button type="button" class="primary" data-action="share">Скопировать ссылку</button>
<button type="button" data-action="print">Печать</button>
<button type="button" data-action="reset">Сбросить</button>
</div>
</div>
<p id="builder-share-status" class="muted" aria-live="polite"></p>`;
    }

    function render() {
      const focus = captureFocus();
      root.innerHTML = `${renderToolbar()}
<div class="builder-layout">
<div class="builder-form">${renderBlueprint(stats)}</div>
<aside class="builder-summary-col"><div class="builder-summary" id="builder-summary">${renderSummary(stats)}</div></aside>
</div>`;
      restoreFocus(focus);
    }

    function updateSummaryOnly() {
      const el = root.querySelector("#builder-summary");
      if (el) el.innerHTML = renderSummary(stats);
      const nameEl = root.querySelector("#bp-ship-name");
      if (nameEl) nameEl.textContent = stats.state.name || "Мой звездолёт";
    }

    function commit() {
      stats = computeStats(state);
      state = stats.state;
      render();
      schedulePersist();
    }

    function loadPreset(id) {
      const preset = data.presets.find((p) => p.id === id);
      if (!preset) return false;
      state = normalizeState(JSON.parse(JSON.stringify(preset.state)));
      stats = computeStats(state);
      state = stats.state;
      persistNow();
      return true;
    }

    root.addEventListener("input", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.dataset.field === "name") {
        state.name = target.value;
        stats = computeStats({ ...state, name: target.value.trim() ? target.value : "" });
        updateSummaryOnly();
        schedulePersist();
      }
    });

    root.addEventListener("change", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const field = target.dataset.field;
      const slot = target.dataset.slot;
      if (slot) {
        if (target.value) state.weapons[slot] = target.value;
        else delete state.weapons[slot];
        commit();
        return;
      }
      if (!field) return;
      if (field === "preset") {
        if (target.value && loadPreset(target.value)) render();
        return;
      }
      if (field === "name") {
        state.name = target.value;
        commit();
        return;
      }
      if (field === "rank") state.rank = target.value;
      else if (field === "pilotPoints") state.pilotPoints = clampInt(target.value, 0, 30, 1);
      else if (field === "frame") state.frame = target.value;
      else if (field === "reactor") state.reactor = target.value;
      else if (field === "engine") state.engine = target.value;
      else if (field === "drift") state.drift = target.value;
      else if (field === "armor") state.armor = clampInt(target.value, 0, 15, 1);
      else if (field === "shields") state.shields = target.value;
      else if (field === "ecm") state.ecm = clampInt(target.value, 0, 15, 0);
      else if (field === "sensors") state.sensors = target.value;
      else if (field === "quarters") state.quarters = target.value;
      else if (field === "computerNodes") state.computerNodes = clampInt(target.value, 0, 3, 0);
      else if (field === "computerBonus") state.computerBonus = clampInt(target.value, 0, 10, 0);
      else if (field === "antihacking") state.security.antihacking = clampInt(target.value, 0, 4, 0);
      else if (field === "biometrics") state.security.biometrics = target.checked;
      else if (field === "selfDestruct") state.security.selfDestruct = target.checked;
      else if (field === "computerCountermeasures") state.security.computerCountermeasures = target.checked;
      else if (field === "antiPersonnelType") state.security.antiPersonnelType = target.value;
      else if (field === "antiPersonnelLevel") state.security.antiPersonnelLevel = clampInt(target.value, 1, 20, 1);
      commit();
    });

    root.addEventListener("click", async (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const compartmentTrigger = target.closest("[data-compartment]");
      if (compartmentTrigger instanceof HTMLElement && root.contains(compartmentTrigger)) {
        activeCompartment = compartmentTrigger.dataset.compartment || "hull";
        render();
        if (compartmentTrigger.dataset.hotspot) {
          const consoleEl = root.querySelector(".blueprint-console");
          if (consoleEl && window.matchMedia("(max-width: 64rem)").matches) {
            consoleEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
        return;
      }
      const action = target.dataset.action;
      if (!action) return;
      if (action === "bay-inc" || action === "bay-dec") {
        const mod = moduleById(target.dataset.bay);
        if (!mod) return;
        const current = state.bays[mod.id] ?? 0;
        if (action === "bay-inc") {
          if (current < maxBayCount(mod)) state.bays[mod.id] = current + 1;
        } else if (current <= 1) {
          delete state.bays[mod.id];
        } else {
          state.bays[mod.id] = current - 1;
        }
        commit();
        return;
      }
      if (action === "reset") {
        if (!window.confirm("Сбросить конструктор и вернуть стартовый шаттл?")) return;
        state = defaultState();
        stats = computeStats(state);
        state = stats.state;
        persistNow();
        render();
        return;
      }
      if (action === "print") {
        persistNow();
        window.print();
        return;
      }
      if (action === "share") {
        persistNow();
        const url = `${location.origin}${location.pathname}${location.search}#s=${encodeState(state)}`;
        let copied = false;
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(url);
            copied = true;
          }
        } catch { /* пробуем запасной способ */ }
        if (!copied) {
          try {
            const ta = document.createElement("textarea");
            ta.value = url;
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            copied = document.execCommand("copy");
            ta.remove();
          } catch { /* не удалось скопировать */ }
        }
        const status = root.querySelector("#builder-share-status");
        if (status) {
          status.textContent = copied
            ? "Ссылка на корабль скопирована в буфер обмена."
            : `Скопируйте адрес вручную: ${url}`;
        }
      }
    });

    window.addEventListener("hashchange", () => {
      if (!location.hash.startsWith("#s=")) return;
      const decoded = decodeState(location.hash.slice(3));
      if (!decoded) return;
      state = decoded;
      stats = computeStats(state);
      state = stats.state;
      render();
    });

    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initUI);
  else initUI();
})();
