// A feladatok előállítása. Nincs benne semmi, ami az oldalhoz kötné, ezért Node alatt is tesztelhető.
(function (root) {
  const OPS = ["+", "−", "×", "÷"];
  const NAMES = { "+": "Összeadás", "−": "Kivonás", "×": "Szorzás", "÷": "Osztás" };

  const DEFAULTS = {
    ops: ["+", "−", "×"],
    max: 100,                              // az összeadás és a kivonás legnagyobb száma
    tables: [2, 3, 4, 5, 6, 7, 8, 9, 10],  // melyik szorzótáblák (szorzás és osztás)
    carry: "any",                          // tízesátlépés: any | without | with
    missing: false,                        // hiányzó tag: 5 + ? = 12
    answer: "type",                        // type | pick
    round: "endless",                      // endless | count | time
    count: 20,
    minutes: 2,
    help: 3,                               // ennyi hiba után mutatja a megoldást, 0: soha
    auto: false,
    sound: true,
    look: "day",
    v: 2,                                  // 2: a gyerekbarát külső óta
  };

  const PRESETS = {
    konnyu: { ops: ["+", "−"], max: 20, carry: "any", missing: false },
    kozepes: { ops: ["+", "−", "×"], max: 100, tables: [2, 3, 4, 5, 10], carry: "any", missing: false },
    nehez: { ops: ["+", "−", "×", "÷"], max: 1000, tables: [2, 3, 4, 5, 6, 7, 8, 9, 10], carry: "any", missing: true },
  };

  // Átlép-e tízest (vagy százast) a művelet valamelyik helyiértéken
  function carries(a, op, b) {
    let borrow = 0;
    while (a > 0 || b > 0) {
      const x = a % 10, y = b % 10;
      if (op === "+" ? x + y + borrow > 9 : x - y - borrow < 0) return true;
      a = Math.floor(a / 10); b = Math.floor(b / 10);
    }
    return false;
  }

  const solve = (a, op, b) => (op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : a / b);

  // Megfelel-e egy művelet a beállításoknak
  function fits(t, s, strict = true) {
    if (!s.ops.includes(t.op)) return false;
    if (t.op === "×") return (s.tables.includes(t.a) && t.b <= 10) || (s.tables.includes(t.b) && t.a <= 10);
    if (t.op === "÷") return s.tables.includes(t.b) && t.a % t.b === 0 && t.a / t.b <= 10;
    if (t.b < 1 || Math.max(t.a, t.a + (t.op === "+" ? t.b : 0)) > s.max || (t.op === "−" && t.b >= t.a)) return false;
    return !strict || s.carry === "any" || carries(t.a, t.op, t.b) === (s.carry === "with");
  }

  function draw(s, rnd) {
    const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1)), pick = list => list[int(0, list.length - 1)];
    const op = pick(s.ops);
    if (op === "+") { const sum = int(2, s.max), a = int(1, sum - 1); return { a, op, b: sum - a }; }
    if (op === "−") { const a = int(2, s.max); return { a, op, b: int(1, a - 1) }; }
    const n = pick(s.tables), m = int(1, 10);
    if (op === "÷") return { a: n * m, op, b: n };
    return rnd() < 0.5 ? { a: n, op, b: m } : { a: m, op, b: n };
  }

  const keyOf = t => t.a + t.op + t.b;
  function fromKey(key) {
    const m = /^(\d+)([+−×÷])(\d+)$/.exec(key);
    return m && { a: +m[1], op: m[2], b: +m[3] };
  }

  // Négy különböző válasz, köztük a jó
  function choices(t, rnd) {
    const n = t.answer, step = t.op === "×" && t.hide === "c" ? [t.a, -t.a, t.b, -t.b] : n > 12 ? [10, -10] : [];
    const near = [...new Set([...step, 1, -1, 2, -2, 3, 4].map(d => n + d))].filter(v => v > 0 && v !== n);
    const others = near.map(v => [rnd(), v]).sort((x, y) => x[0] - y[0]).slice(0, 3).map(x => x[1]);
    return [n, ...others].sort((x, y) => x - y);
  }

  // trouble: { "7×8": 2 } a korábban elrontott műveletek. Minden harmadik-negyedik feladat ezekből jön.
  function next(s, trouble = {}, last = "", rnd = Math.random) {
    const old = Object.keys(trouble).filter(k => k !== last).map(fromKey).filter(t => t && fits(t, s));
    let t = old.length && rnd() < 0.3 ? old[Math.floor(rnd() * old.length)] : null;
    for (let i = 0; !t && i < 400; i++) { const c = draw(s, rnd); if (keyOf(c) !== last && fits(c, s, i < 300)) t = c; }
    t = { ...(t || draw(s, rnd)) };
    t.key = keyOf(t);
    t.c = solve(t.a, t.op, t.b);
    t.hide = s.missing && rnd() < 0.5 ? (rnd() < 0.5 ? "a" : "b") : "c";
    t.answer = t[t.hide];
    t.choices = choices(t, rnd);
    return t;
  }

  // Mentett vagy hiányos beállításból mindig használhatót ad
  function clean(raw) {
    if (raw && !raw.v && raw.look === "night") raw = { ...raw, look: "day" };   // a régi alapértelmezett helyére az új lép
    const s = { ...DEFAULTS, ...(raw && typeof raw === "object" ? raw : {}), v: 2 }, one = (k, list) => { if (!list.includes(s[k])) s[k] = DEFAULTS[k]; };
    const num = (k, lo, hi) => { const n = Math.round(Number(s[k])); s[k] = Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : DEFAULTS[k]; };
    s.ops = OPS.filter(o => Array.isArray(s.ops) && s.ops.includes(o)); if (!s.ops.length) s.ops = [...DEFAULTS.ops];
    s.tables = Array.from({ length: 10 }, (_, i) => i + 1).filter(n => Array.isArray(s.tables) && s.tables.includes(n)); if (!s.tables.length) s.tables = [...DEFAULTS.tables];
    num("max", 5, 1000); num("count", 5, 100); num("minutes", 1, 10); num("help", 0, 5);
    one("carry", ["any", "without", "with"]); one("answer", ["type", "pick"]); one("round", ["endless", "count", "time"]); one("look", ["day", "night", "paper", "sea"]);
    for (const k of ["missing", "auto", "sound"]) s[k] = !!s[k];
    return s;
  }

  const api = { OPS, NAMES, DEFAULTS, PRESETS, carries, solve, fits, next, clean };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Tasks = api;
})(typeof self !== "undefined" ? self : this);
