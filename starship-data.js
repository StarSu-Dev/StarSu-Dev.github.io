// Таблицы для конструктора звездолётов (Starfinder 1e, «Создание звездолётов»).
(() => {
  const armorMults = [1, 2, 3, 5, 7, 9, 12, 15, 18, 21, 25, 30, 35, 40, 45];
  const armor = armorMults.map((mult, i) => {
    const type = i + 1;
    const tlPenalty = type >= 15 ? -4 : type >= 12 ? -3 : type >= 9 ? -2 : type >= 5 ? -1 : 0;
    const turnPenalty = type >= 15 ? 3 : type >= 12 ? 2 : type >= 9 ? 1 : 0;
    const note = turnPenalty
      ? `${tlPenalty} к ЗН, +${turnPenalty} к дистанции поворота`
      : tlPenalty ? `${tlPenalty} к ЗН` : "—";
    return { type, bonus: type, mult, tlPenalty, turnPenalty, note };
  });

  const ecmEm = [1, 1, 2, 3, 4, 5, 7, 9, 11, 13, 16, 20, 25, 32, 45];
  const ecmCost = [2, 3, 4, 6, 8, 11, 14, 18, 22, 27, 33, 40, 50, 65, 90];
  const ecm = ecmEm.map((em, i) => ({
    type: i + 1, name: `Защита (тип ${i + 1})`, bonus: i + 1, em, cost: ecmCost[i],
  }));

  globalThis.STARSHIP_DATA = {
    ranks: [
      { key: "0.25", label: "¼", value: 0.25, bp: 25 },
      { key: "0.5", label: "½", value: 0.5, bp: 30 },
      { key: "0.75", label: "¾", value: 0.75, bp: 40 },
      { key: "1", label: "1", value: 1, bp: 55 },
      { key: "2", label: "2", value: 2, bp: 75 },
      { key: "3", label: "3", value: 3, bp: 95 },
      { key: "4", label: "4", value: 4, bp: 115 },
      { key: "5", label: "5", value: 5, bp: 135 },
      { key: "6", label: "6", value: 6, bp: 155 },
      { key: "7", label: "7", value: 7, bp: 180 },
      { key: "8", label: "8", value: 8, bp: 205 },
      { key: "9", label: "9", value: 9, bp: 230 },
      { key: "10", label: "10", value: 10, bp: 270 },
      { key: "11", label: "11", value: 11, bp: 310 },
      { key: "12", label: "12", value: 12, bp: 350 },
      { key: "13", label: "13", value: 13, bp: 400 },
      { key: "14", label: "14", value: 14, bp: 450 },
      { key: "15", label: "15", value: 15, bp: 500 },
      { key: "16", label: "16", value: 16, bp: 600 },
      { key: "17", label: "17", value: 17, bp: 700 },
      { key: "18", label: "18", value: 18, bp: 800 },
      { key: "19", label: "19", value: 19, bp: 900 },
      { key: "20", label: "20", value: 20, bp: 1000 },
    ],

    sizes: [
      { id: "small", label: "Маленький", mod: 2, category: 1 },
      { id: "smallish", label: "Небольшой", mod: 1, category: 2 },
      { id: "medium", label: "Средний", mod: 0, category: 3 },
      { id: "large", label: "Крупный", mod: -1, category: 4 },
      { id: "huge", label: "Огромный", mod: -2, category: 5 },
      { id: "gigantic", label: "Гигантский", mod: -4, category: 6 },
      { id: "colossal", label: "Колоссальный", mod: -8, category: 7 },
    ],

    frames: [
      {
        id: "racer", name: "Гонщик", size: "small", maneuver: "безупречная", pilotMod: 2, turn: 0,
        hp: 20, hpStep: 5, threshold: null, crit: 4,
        mounts: { nose: [{ cls: "light", count: 1 }], aft: [{ cls: "light", count: 1 }] },
        expansion: 0, minCrew: 1, maxCrew: 1, cost: 4,
      },
      {
        id: "interceptor", name: "Перехватчик", size: "small", maneuver: "безупречная", pilotMod: 2, turn: 0,
        hp: 30, hpStep: 5, threshold: null, crit: 6,
        mounts: { nose: [{ cls: "light", count: 2 }] },
        expansion: 0, minCrew: 1, maxCrew: 1, cost: 6,
      },
      {
        id: "fighter", name: "Истребитель", size: "small", maneuver: "хорошая", pilotMod: 1, turn: 1,
        hp: 35, hpStep: 5, threshold: null, crit: 7,
        mounts: { nose: [{ cls: "light", count: 2, homingSlots: 1 }], aft: [{ cls: "light", count: 1 }] },
        expansion: 0, minCrew: 1, maxCrew: 2, cost: 8,
      },
      {
        id: "shuttle", name: "Шаттл", size: "smallish", maneuver: "безупречная", pilotMod: 2, turn: 0,
        hp: 35, hpStep: 5, threshold: null, crit: 7,
        mounts: { nose: [{ cls: "light", count: 1 }] },
        expansion: 3, minCrew: 1, maxCrew: 4, cost: 6,
      },
      {
        id: "light_freighter", name: "Лёгкий грузовик", size: "smallish", maneuver: "хорошая", pilotMod: 1, turn: 1,
        hp: 40, hpStep: 10, threshold: null, crit: 8,
        mounts: {
          nose: [{ cls: "light", count: 2 }],
          port: [{ cls: "light", count: 1 }],
          starboard: [{ cls: "light", count: 1 }],
        },
        expansion: 3, minCrew: 1, maxCrew: 6, cost: 10,
      },
      {
        id: "explorer", name: "Исследователь", size: "medium", maneuver: "хорошая", pilotMod: 1, turn: 1,
        hp: 55, hpStep: 10, threshold: null, crit: 11,
        mounts: {
          nose: [{ cls: "light", count: 1 }],
          port: [{ cls: "light", count: 1 }],
          starboard: [{ cls: "light", count: 1 }],
          turret: [{ cls: "light", count: 1 }],
        },
        expansion: 4, minCrew: 1, maxCrew: 6, cost: 12,
      },
      {
        id: "transport", name: "Транспортник", size: "medium", maneuver: "средняя", pilotMod: 0, turn: 2,
        hp: 70, hpStep: 15, threshold: null, crit: 14,
        mounts: {
          nose: [{ cls: "heavy", count: 1 }, { cls: "light", count: 1 }],
          aft: [{ cls: "light", count: 1 }],
          turret: [{ cls: "light", count: 2 }],
        },
        expansion: 5, minCrew: 1, maxCrew: 6, cost: 15,
      },
      {
        id: "destroyer", name: "Разрушитель", size: "large", maneuver: "средняя", pilotMod: 0, turn: 2,
        hp: 150, hpStep: 20, threshold: null, crit: 30,
        mounts: {
          nose: [{ cls: "heavy", count: 2 }],
          port: [{ cls: "light", count: 1 }],
          starboard: [{ cls: "light", count: 1 }],
          aft: [{ cls: "light", count: 1 }],
          turret: [{ cls: "light", count: 1 }],
        },
        expansion: 4, minCrew: 6, maxCrew: 20, cost: 30,
      },
      {
        id: "heavy_freighter", name: "Тяжёлый грузовик", size: "large", maneuver: "средняя", pilotMod: 0, turn: 2,
        hp: 120, hpStep: 20, threshold: null, crit: 24,
        mounts: {
          nose: [{ cls: "heavy", count: 1 }, { cls: "light", count: 2 }],
          port: [{ cls: "heavy", count: 1 }],
          starboard: [{ cls: "heavy", count: 1 }],
        },
        expansion: 8, minCrew: 6, maxCrew: 20, cost: 40,
      },
      {
        id: "bulker", name: "Балкер", size: "huge", maneuver: "плохая", pilotMod: -1, turn: 3,
        hp: 160, hpStep: 20, threshold: 5, crit: 32,
        mounts: {
          nose: [{ cls: "heavy", count: 1 }],
          aft: [{ cls: "heavy", count: 1 }],
          turret: [{ cls: "light", count: 2 }],
        },
        expansion: 10, minCrew: 20, maxCrew: 50, cost: 55,
      },
      {
        id: "cruiser", name: "Крейсер", size: "huge", maneuver: "средняя", pilotMod: 0, turn: 2,
        hp: 180, hpStep: 25, threshold: 5, crit: 36,
        mounts: {
          nose: [{ cls: "superheavy", count: 1 }],
          port: [{ cls: "light", count: 1 }],
          starboard: [{ cls: "light", count: 1 }],
          turret: [{ cls: "heavy", count: 1 }],
        },
        expansion: 6, minCrew: 20, maxCrew: 100, cost: 60,
      },
      {
        id: "carrier", name: "Носитель", size: "gigantic", maneuver: "плохая", pilotMod: -1, turn: 3,
        hp: 240, hpStep: 30, threshold: 10, crit: 48,
        mounts: {
          nose: [{ cls: "superheavy", count: 1 }],
          port: [{ cls: "heavy", count: 3 }],
          starboard: [{ cls: "heavy", count: 3 }],
          turret: [{ cls: "light", count: 2 }],
        },
        expansion: 10, minCrew: 75, maxCrew: 200, cost: 120, requiresBay: "hangar",
      },
      {
        id: "battleship", name: "Линкор", size: "gigantic", maneuver: "средняя", pilotMod: 0, turn: 2,
        hp: 280, hpStep: 40, threshold: 10, crit: 56,
        mounts: {
          nose: [{ cls: "superheavy", count: 1 }, { cls: "heavy", count: 2 }],
          port: [{ cls: "heavy", count: 2 }, { cls: "light", count: 1 }],
          starboard: [{ cls: "heavy", count: 2 }, { cls: "light", count: 1 }],
          aft: [{ cls: "light", count: 1 }],
          turret: [{ cls: "heavy", count: 2 }],
        },
        expansion: 8, minCrew: 100, maxCrew: 300, cost: 150,
      },
      {
        id: "dreadnought", name: "Дредноут", size: "colossal", maneuver: "скверная", pilotMod: -2, turn: 4,
        hp: 400, hpStep: 50, threshold: 15, crit: 80,
        mounts: {
          nose: [{ cls: "superheavy", count: 2 }, { cls: "heavy", count: 2 }],
          port: [{ cls: "superheavy", count: 1 }, { cls: "heavy", count: 3 }],
          starboard: [{ cls: "superheavy", count: 1 }, { cls: "heavy", count: 3 }],
          turret: [{ cls: "light", count: 4 }],
        },
        expansion: 20, minCrew: 125, maxCrew: 500, cost: 200,
      },
    ],

    reactors: [
      { id: "micron-s", name: "«Микрон» малый", sizes: ["small"], em: 50, cost: 4 },
      { id: "micron-m", name: "«Микрон» средний", sizes: ["small"], em: 70, cost: 6 },
      { id: "micron-u", name: "«Микрон» ультра", sizes: ["small"], em: 80, cost: 8 },
      { id: "arc-s", name: "«Арка» малый", sizes: ["small", "smallish"], em: 75, cost: 7 },
      { id: "pulse-brown", name: "«Импульс» коричневый", sizes: ["small", "smallish"], em: 90, cost: 9 },
      { id: "pulse-black", name: "«Импульс» чёрный", sizes: ["small", "smallish"], em: 120, cost: 12 },
      { id: "pulse-white", name: "«Импульс» белый", sizes: ["small", "smallish"], em: 140, cost: 14 },
      { id: "pulse-gray", name: "«Импульс» серый", sizes: ["small", "smallish", "medium"], em: 100, cost: 10 },
      { id: "arc-m", name: "«Арка» средний", sizes: ["small", "smallish", "medium"], em: 130, cost: 13 },
      { id: "pulse-green", name: "«Импульс» зелёный", sizes: ["small", "smallish", "medium"], em: 150, cost: 15 },
      { id: "pulse-red", name: "«Импульс» красный", sizes: ["small", "smallish", "medium"], em: 175, cost: 17 },
      { id: "pulse-blue", name: "«Импульс» синий", sizes: ["small", "smallish", "medium"], em: 200, cost: 20 },
      { id: "arc-u", name: "«Арка» ультра", sizes: ["smallish", "medium", "large"], em: 150, cost: 15 },
      { id: "arc-max", name: "«Арка» максимум", sizes: ["smallish", "medium", "large"], em: 200, cost: 20 },
      { id: "pulse-orange", name: "«Импульс» оранжевый", sizes: ["smallish", "medium", "large"], em: 250, cost: 25 },
      { id: "pulse-rainbow", name: "«Импульс» радуга", sizes: ["smallish", "medium", "large"], em: 300, cost: 30 },
      { id: "nova-s", name: "«Нова» малый", sizes: ["medium", "large", "huge"], em: 150, cost: 15 },
      { id: "nova-m", name: "«Нова» средний", sizes: ["medium", "large", "huge"], em: 200, cost: 20 },
      { id: "nova-u", name: "«Нова» ультра", sizes: ["medium", "large", "huge"], em: 300, cost: 30 },
      { id: "gate-s", name: "«Врата» малый", sizes: ["large", "huge", "gigantic"], em: 300, cost: 30 },
      { id: "gate-m", name: "«Врата» средний", sizes: ["large", "huge", "gigantic"], em: 400, cost: 40 },
      { id: "gate-u", name: "«Врата» ультра", sizes: ["huge", "gigantic", "colossal"], em: 500, cost: 50 },
    ],

    engines: [
      { id: "m6", name: "Двигатели M6", size: "small", speed: 6, pilotMod: 1, em: 20, cost: 3 },
      { id: "m8", name: "Двигатели M8", size: "small", speed: 8, pilotMod: 0, em: 25, cost: 4 },
      { id: "m10", name: "Двигатели M10", size: "small", speed: 10, pilotMod: 0, em: 30, cost: 5 },
      { id: "m12", name: "Двигатели M12", size: "small", speed: 12, pilotMod: -1, em: 35, cost: 6 },
      { id: "m14", name: "Двигатели M14", size: "small", speed: 14, pilotMod: -2, em: 40, cost: 7 },
      { id: "h6", name: "Двигатели H6", size: "smallish", speed: 6, pilotMod: 1, em: 30, cost: 3 },
      { id: "h8", name: "Двигатели H8", size: "smallish", speed: 8, pilotMod: 0, em: 40, cost: 4 },
      { id: "h10", name: "Двигатели H10", size: "smallish", speed: 10, pilotMod: 0, em: 50, cost: 5 },
      { id: "h12", name: "Двигатели H12", size: "smallish", speed: 12, pilotMod: -1, em: 60, cost: 6 },
      { id: "c4", name: "Двигатели C4", size: "medium", speed: 4, pilotMod: 2, em: 40, cost: 2 },
      { id: "c6", name: "Двигатели C6", size: "medium", speed: 6, pilotMod: 1, em: 50, cost: 3 },
      { id: "c8", name: "Двигатели C8", size: "medium", speed: 8, pilotMod: 0, em: 60, cost: 4 },
      { id: "c10", name: "Двигатели C10", size: "medium", speed: 10, pilotMod: 0, em: 70, cost: 5 },
      { id: "c12", name: "Двигатели C12", size: "medium", speed: 12, pilotMod: -1, em: 80, cost: 6 },
      { id: "k4", name: "Двигатели K4", size: "large", speed: 4, pilotMod: 2, em: 60, cost: 4 },
      { id: "k6", name: "Двигатели K6", size: "large", speed: 6, pilotMod: 1, em: 80, cost: 6 },
      { id: "k8", name: "Двигатели K8", size: "large", speed: 8, pilotMod: 0, em: 100, cost: 8 },
      { id: "k10", name: "Двигатели K10", size: "large", speed: 10, pilotMod: 0, em: 120, cost: 10 },
      { id: "o4", name: "Двигатели O4", size: "huge", speed: 4, pilotMod: 2, em: 80, cost: 4 },
      { id: "o6", name: "Двигатели O6", size: "huge", speed: 6, pilotMod: 1, em: 120, cost: 6 },
      { id: "o8", name: "Двигатели O8", size: "huge", speed: 8, pilotMod: 0, em: 140, cost: 8 },
      { id: "o10", name: "Двигатели O10", size: "huge", speed: 10, pilotMod: 0, em: 160, cost: 10 },
      { id: "g4", name: "Двигатели Г4", size: "gigantic", speed: 4, pilotMod: 2, em: 120, cost: 8 },
      { id: "g6", name: "Двигатели Г6", size: "gigantic", speed: 6, pilotMod: 1, em: 180, cost: 12 },
      { id: "g8", name: "Двигатели Г8", size: "gigantic", speed: 8, pilotMod: 0, em: 240, cost: 16 },
      { id: "cls4", name: "Двигатели Клс4", size: "colossal", speed: 4, pilotMod: 2, em: 200, cost: 8 },
      { id: "cls6", name: "Двигатели Клс6", size: "colossal", speed: 6, pilotMod: 1, em: 300, cost: 12 },
      { id: "cls8", name: "Двигатели Клс8", size: "colossal", speed: 8, pilotMod: 0, em: 400, cost: 16 },
    ],

    drifts: [
      { id: "signal-basic", name: "«Сигнал» базовый", rating: 1, minEm: 75, maxSize: null, mult: 2 },
      { id: "signal-plus", name: "«Сигнал» плюс", rating: 2, minEm: 100, maxSize: "huge", mult: 5 },
      { id: "signal-mega", name: "«Сигнал» мега", rating: 3, minEm: 150, maxSize: "large", mult: 10 },
      { id: "signal-super", name: "«Сигнал» супер", rating: 4, minEm: 175, maxSize: "large", mult: 15 },
      { id: "signal-ultra", name: "«Сигнал» ультра", rating: 5, minEm: 200, maxSize: "medium", mult: 20 },
    ],

    armor,

    shields: [
      { id: "none", name: "Без щитов", total: 0, regen: "—", em: 0, cost: 0 },
      { id: "basic10", name: "Базовые щиты 10", total: 10, regen: "1 в минуту", em: 5, cost: 2 },
      { id: "basic20", name: "Базовые щиты 20", total: 20, regen: "1 в минуту", em: 10, cost: 3 },
      { id: "basic30", name: "Базовые щиты 30", total: 30, regen: "1 в минуту", em: 15, cost: 4 },
      { id: "basic40", name: "Базовые щиты 40", total: 40, regen: "1 в минуту", em: 15, cost: 5 },
      { id: "light50", name: "Лёгкие щиты 50", total: 50, regen: "2 в минуту", em: 20, cost: 6 },
      { id: "light60", name: "Лёгкие щиты 60", total: 60, regen: "2 в минуту", em: 20, cost: 8 },
      { id: "light70", name: "Лёгкие щиты 70", total: 70, regen: "2 в минуту", em: 25, cost: 10 },
      { id: "light80", name: "Лёгкие щиты 80", total: 80, regen: "2 в минуту", em: 30, cost: 12 },
      { id: "medium90", name: "Средние щиты 90", total: 90, regen: "4 в минуту", em: 30, cost: 13 },
      { id: "medium100", name: "Средние щиты 100", total: 100, regen: "4 в минуту", em: 30, cost: 15 },
      { id: "medium120", name: "Средние щиты 120", total: 120, regen: "4 в минуту", em: 35, cost: 17 },
      { id: "medium140", name: "Средние щиты 140", total: 140, regen: "8 в минуту", em: 40, cost: 18 },
      { id: "medium160", name: "Средние щиты 160", total: 160, regen: "8 в минуту", em: 45, cost: 20 },
      { id: "medium200", name: "Средние щиты 200", total: 200, regen: "8 в минуту", em: 50, cost: 22 },
      { id: "heavy240", name: "Тяжёлые щиты 240", total: 240, regen: "16 в минуту", em: 55, cost: 23 },
      { id: "heavy280", name: "Тяжёлые щиты 280", total: 280, regen: "16 в минуту", em: 60, cost: 25 },
      { id: "heavy320", name: "Тяжёлые щиты 320", total: 320, regen: "16 в минуту", em: 70, cost: 27 },
      { id: "heavy360", name: "Тяжёлые щиты 360", total: 360, regen: "32 в минуту", em: 80, cost: 28 },
      { id: "heavy420", name: "Тяжёлые щиты 420", total: 420, regen: "32 в минуту", em: 90, cost: 30 },
      { id: "heavy480", name: "Тяжёлые щиты 480", total: 480, regen: "32 в минуту", em: 110, cost: 32 },
      { id: "super540", name: "Превосходные щиты 540", total: 540, regen: "64 в минуту", em: 130, cost: 35 },
      { id: "super600", name: "Превосходные щиты 600", total: 600, regen: "64 в минуту", em: 160, cost: 40 },
    ],

    ecm,

    sensors: [
      { id: "degraded", name: "Уценённые", range: 5, mod: -2, cost: 1 },
      { id: "short-budget", name: "Малой дальности, бюджетные", range: 5, mod: 0, cost: 2 },
      { id: "short-standard", name: "Малой дальности, стандартные", range: 5, mod: 2, cost: 3 },
      { id: "short-improved", name: "Малой дальности, улучшенные", range: 5, mod: 4, cost: 4 },
      { id: "medium-budget", name: "Средней дальности, бюджетные", range: 10, mod: 0, cost: 3 },
      { id: "medium-standard", name: "Средней дальности, стандартные", range: 10, mod: 2, cost: 5 },
      { id: "medium-improved", name: "Средней дальности, улучшенные", range: 10, mod: 4, cost: 8 },
      { id: "long-budget", name: "Большой дальности, бюджетные", range: 20, mod: 0, cost: 6 },
      { id: "long-standard", name: "Большой дальности, стандартные", range: 20, mod: 2, cost: 10 },
      { id: "long-improved", name: "Большой дальности, улучшенные", range: 20, mod: 4, cost: 14 },
    ],

    bays: [
      { id: "cargo", name: "Грузовой отсек", em: 0, cost: 0, bays: 1, note: "До 50 тыс. фунтов груза" },
      { id: "escape_pods", name: "Аварийные капсулы", em: 2, cost: 1, bays: 1, note: "6 капсул" },
      { id: "hangar", name: "Ангар", em: 30, cost: 10, bays: 4, minSize: 6, note: "До 8 маленьких звездолётов" },
      { id: "guest", name: "Гостевые каюты", em: 1, cost: 1, bays: 1, note: "4–16 пассажиров" },
      { id: "env_chamber", name: "Камера с контролируемой средой", em: 2, cost: 1, bays: 1 },
      { id: "rec_hgl", name: "Комната отдыха (КГА)", em: 3, cost: 1, bays: 1 },
      { id: "rec_gym", name: "Комната отдыха (тренажёры)", em: 0, cost: 1, bays: 1 },
      { id: "rec_trid", name: "Комната отдыха (тридеозал)", em: 1, cost: 1, bays: 1 },
      { id: "magic_lab", name: "Магическая лаборатория", em: 1, cost: 1, bays: 1 },
      { id: "workshop", name: "Мастерская", em: 3, cost: 1, bays: 1 },
      { id: "medbay", name: "Медотсек", em: 4, cost: 8, bays: 1 },
      { id: "science_lab", name: "Научная лаборатория", em: 2, cost: 1, bays: 1 },
      { id: "synth", name: "Отсек синтезирования", em: 2, cost: 1, bays: 1 },
      { id: "smuggling", name: "Потайной отсек", em: 4, cost: 2, bays: 1, note: "20 тыс. фунтов; можно усилить за доп. ПС" },
      { id: "reactor_bay", name: "Реакторный отсек", em: 0, cost: 10, bays: 1, minSize: 3, note: "Для дополнительного реактора" },
      { id: "passenger_seats", name: "Сидячие места для пассажиров", em: 0, cost: 0, bays: 1, note: "До 16 пассажиров" },
      { id: "lifeboats", name: "Спасательные шлюпки", em: 5, cost: 3, bays: 1, note: "2 шлюпки" },
      { id: "shuttle_bay", name: "Шаттл-отсек", em: 10, cost: 4, bays: 2, minSize: 5, note: "1 звездолёт небольшого размера" },
    ],

    weapons: [
      // Лёгкие, прямого наведения
      { id: "l-gauss", name: "Гаусс-пушка", cls: "light", type: "direct", range: "Дальняя", damage: "4d4", em: 10, cost: 6, special: "—" },
      { id: "l-gyrolaser", name: "Гиролазер", cls: "light", type: "direct", range: "Близкая", damage: "1d8", em: 10, cost: 3, special: "Широкий угол" },
      { id: "l-flak", name: "Зенитная установка", cls: "light", type: "direct", range: "Близкая", damage: "3d4", em: 10, cost: 5, special: "Активная защита (+8)" },
      { id: "l-laser-net", name: "Лазерная сеть", cls: "light", type: "direct", range: "Близкая", damage: "2d6", em: 10, cost: 9, special: "Активная защита (+10)" },
      { id: "l-laser-cannon", name: "Лёгкая лазерная пушка", cls: "light", type: "direct", range: "Близкая", damage: "2d4", em: 5, cost: 2, special: "—" },
      { id: "l-plasma-cannon", name: "Лёгкая плазменная пушка", cls: "light", type: "direct", range: "Близкая", damage: "2d12", em: 10, cost: 12, special: "—" },
      { id: "l-emp", name: "Лёгкая ЭМИ-пушка", cls: "light", type: "direct", range: "Близкая", damage: "Особый", em: 10, cost: 8, special: "ЭМИ" },
      { id: "l-particle", name: "Лёгкий излучатель частиц", cls: "light", type: "direct", range: "Средняя", damage: "3d6", em: 10, cost: 10, special: "—" },
      { id: "l-rail", name: "Скорострельная пушка", cls: "light", type: "direct", range: "Близкая", damage: "6d4", em: 15, cost: 15, special: "Потрошитель" },
      // Лёгкие, самонаводящиеся
      { id: "l-micro-missiles", name: "Микроракетная батарея", cls: "light", type: "homing", range: "Дальняя", speed: 10, damage: "2d6", em: 10, cost: 3, special: "Секторное, боезапас 5", slots: 2 },
      { id: "l-cumulative-missiles", name: "Пусковая установка кумулятивных ракет", cls: "light", type: "homing", range: "Дальняя", speed: 12, damage: "4d8", em: 10, cost: 4, special: "Боезапас 5" },
      { id: "l-plasma-torpedoes", name: "Пусковая установка лёгких плазменных торпед", cls: "light", type: "homing", range: "Дальняя", speed: 14, damage: "3d8", em: 5, cost: 5, special: "Боезапас 5" },
      { id: "l-torpedoes", name: "Пусковая установка лёгких торпед", cls: "light", type: "homing", range: "Дальняя", speed: 16, damage: "2d8", em: 5, cost: 4, special: "—" },
      { id: "l-nuclear-missiles", name: "Пусковая установка тактических ядерных ракет", cls: "light", type: "homing", range: "Дальняя", speed: 10, damage: "5d8", em: 10, cost: 5, special: "Облучение (низкий уровень), боезапас 5" },
      // Тяжёлые, прямого наведения
      { id: "h-graviton", name: "Гравитационный излучатель", cls: "heavy", type: "direct", range: "Средняя", damage: "6d6", em: 40, cost: 30, special: "Луч захвата" },
      { id: "h-graser", name: "Гразер", cls: "heavy", type: "direct", range: "Близкая", damage: "7d10", em: 40, cost: 35, special: "Облучение (средний уровень)" },
      { id: "h-stable-particle", name: "Излучатель устойчивых частиц", cls: "heavy", type: "direct", range: "Дальняя", damage: "10d6", em: 40, cost: 25, special: "—" },
      { id: "h-particle", name: "Излучатель частиц", cls: "heavy", type: "direct", range: "Дальняя", damage: "8d6", em: 25, cost: 15, special: "—" },
      { id: "h-maser", name: "Мазер", cls: "heavy", type: "direct", range: "Дальняя", damage: "6d10", em: 35, cost: 22, special: "—" },
      { id: "h-plasma", name: "Плазменная пушка", cls: "heavy", type: "direct", range: "Средняя", damage: "5d12", em: 30, cost: 20, special: "—" },
      { id: "h-cutting", name: "Разрезная пушка", cls: "heavy", type: "direct", range: "Дальняя", damage: "8d6", em: 40, cost: 35, special: "Линейное" },
      { id: "h-railgun", name: "Рельсотрон", cls: "heavy", type: "direct", range: "Дальняя", damage: "8d4", em: 20, cost: 15, special: "—" },
      { id: "h-twin-laser", name: "Сдвоенный лазер", cls: "heavy", type: "direct", range: "Дальняя", damage: "5d8", em: 15, cost: 12, special: "—" },
      { id: "h-laser-cannon", name: "Тяжёлая лазерная пушка", cls: "heavy", type: "direct", range: "Средняя", damage: "4d8", em: 10, cost: 8, special: "—" },
      { id: "h-laser-net", name: "Тяжёлая лазерная сеть", cls: "heavy", type: "direct", range: "Близкая", damage: "5d6", em: 15, cost: 12, special: "Активная защита (+12)" },
      { id: "h-emp", name: "Тяжёлая ЭМИ-пушка", cls: "heavy", type: "direct", range: "Средняя", damage: "Особый", em: 30, cost: 24, special: "ЭМИ" },
      { id: "h-sector-laser", name: "Тяжёлый секторный лазер", cls: "heavy", type: "direct", range: "Близкая", damage: "6d4", em: 15, cost: 10, special: "Секторное", slots: 2 },
      // Тяжёлые, самонаводящиеся
      { id: "h-plasma-torpedoes", name: "Пусковая установка тяжёлых плазменных торпед", cls: "heavy", type: "homing", range: "Дальняя", speed: 12, damage: "5d10", em: 10, cost: 10, special: "Боезапас 5" },
      { id: "h-antimatter-missiles", name: "Пусковая установка тяжёлых ракет из антивещества", cls: "heavy", type: "homing", range: "Дальняя", speed: 8, damage: "10d10", em: 15, cost: 12, special: "Боезапас 5" },
      { id: "h-torpedoes", name: "Пусковая установка тяжёлых торпед", cls: "heavy", type: "homing", range: "Дальняя", speed: 14, damage: "5d8", em: 10, cost: 8, special: "Боезапас 5" },
      { id: "h-nuclear-missiles", name: "Пусковая установка тяжёлых ядерных ракет", cls: "heavy", type: "homing", range: "Дальняя", speed: 10, damage: "10d8", em: 15, cost: 10, special: "Облучение (средний уровень), боезапас 5" },
      // Сверхтяжёлые, прямого наведения
      { id: "sh-vortex", name: "Вихревая пушка", cls: "superheavy", type: "direct", range: "Средняя", damage: "2d12 × 10", em: 55, cost: 75, special: "Вихревое" },
      { id: "sh-graviton", name: "Гравитушка", cls: "superheavy", type: "direct", range: "Дальняя", damage: "2d6 × 10", em: 40, cost: 50, special: "Луч захвата" },
      { id: "sh-plasma", name: "Сверхтяжёлая плазменная пушка", cls: "superheavy", type: "direct", range: "Средняя", damage: "3d6 × 10", em: 45, cost: 35, special: "—" },
      { id: "sh-cutting", name: "Сверхтяжёлая разрезная пушка", cls: "superheavy", type: "direct", range: "Дальняя", damage: "3d4 × 10", em: 50, cost: 60, special: "Линейное" },
      { id: "sh-emp", name: "Сверхтяжёлая ЭМИ-пушка", cls: "superheavy", type: "direct", range: "Дальняя", damage: "Особый", em: 45, cost: 45, special: "ЭМИ" },
      { id: "sh-graser", name: "Сверхтяжёлый гразер", cls: "superheavy", type: "direct", range: "Средняя", damage: "2d8 × 10", em: 50, cost: 60, special: "Облучение (повышенный уровень)" },
      { id: "sh-stable-particle", name: "Сверхтяжёлый излучатель устойчивых частиц", cls: "superheavy", type: "direct", range: "Дальняя", damage: "2d10 × 10", em: 50, cost: 40, special: "—" },
      { id: "sh-particle", name: "Сверхтяжёлый излучатель частиц", cls: "superheavy", type: "direct", range: "Дальняя", damage: "3d4 × 10", em: 30, cost: 30, special: "—" },
      { id: "sh-laser", name: "Сверхтяжёлый лазер", cls: "superheavy", type: "direct", range: "Дальняя", damage: "2d4 × 10", em: 20, cost: 20, special: "—" },
      { id: "sh-maser", name: "Сверхтяжёлый мазер", cls: "superheavy", type: "direct", range: "Дальняя", damage: "2d8 × 10", em: 40, cost: 35, special: "—" },
      { id: "sh-mass-accelerator", name: "Ускоритель масс", cls: "superheavy", type: "direct", range: "Дальняя", damage: "2d6 × 10", em: 25, cost: 25, special: "—" },
      // Сверхтяжёлые, самонаводящиеся
      { id: "sh-quantum-missiles", name: "Пусковая установка квантовых ракет", cls: "superheavy", type: "homing", range: "Дальняя", speed: 12, damage: "2d8 × 10", em: 15, cost: 20, special: "Боезапас 5, квантовое" },
      { id: "sh-antimatter-megamissiles", name: "Пусковая установка мегаракет из антивещества", cls: "superheavy", type: "homing", range: "Дальняя", speed: 6, damage: "4d10 × 10", em: 15, cost: 25, special: "Боезапас 5" },
      { id: "sh-solar-torpedoes", name: "Пусковая установка солнечных торпед", cls: "superheavy", type: "homing", range: "Дальняя", speed: 10, damage: "2d6 × 10", em: 10, cost: 20, special: "Боезапас 5" },
      { id: "sh-hell-torpedoes", name: "Пусковая установка торпед «Преисподняя»", cls: "superheavy", type: "homing", range: "Дальняя", speed: 8, damage: "2d10 × 10", em: 10, cost: 25, special: "Боезапас 5" },
      { id: "sh-nuclear-megamissiles", name: "Пусковая установка ядерных мегаракет", cls: "superheavy", type: "homing", range: "Дальняя", speed: 8, damage: "4d8 × 10", em: 15, cost: 20, special: "Боезапас 5" },
    ],

    arcs: [
      { id: "nose", label: "Нос" },
      { id: "port", label: "Левый борт" },
      { id: "starboard", label: "Правый борт" },
      { id: "aft", label: "Корма" },
      { id: "turret", label: "Турель" },
    ],

    weaponClasses: {
      light: { label: "лёгкое", gen: "лёгких", plural: "лёгкие" },
      heavy: { label: "тяжёлое", gen: "тяжёлых", plural: "тяжёлые" },
      superheavy: { label: "сверхтяжёлое", gen: "сверхтяжёлых", plural: "сверхтяжёлые" },
    },

    quarters: [
      { id: "none", name: "Нет", cost: 0 },
      { id: "economy", name: "Эконом", cost: 0 },
      { id: "standard", name: "Стандарт", cost: 2 },
      { id: "luxury", name: "Люкс", cost: 5 },
    ],

    presets: [
      {
        id: "mutilator", name: "ККГ Мучитель (ранг 2)",
        state: {
          name: "ККГ Мучитель", rank: "2", pilotPoints: 2, frame: "fighter",
          reactor: "pulse-brown", engine: "m10", drift: "signal-basic",
          armor: 5, shields: "basic40", ecm: 5, sensors: "medium-improved",
          quarters: "economy", computerNodes: 1, computerBonus: 1, bays: {},
          weapons: {
            "nose:light:1": "l-nuclear-missiles",
            "nose:light:2": "l-plasma-cannon",
            "aft:light:1": "l-flak",
          },
        },
      },
    ],
  };
})();
