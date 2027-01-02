// A feladatok előállítása. Nincs benne semmi, ami az oldalhoz kötné, ezért Node alatt is tesztelhető.
(function (root) {
  const OPS = ["+", "−", "×", "÷"];

  const DEFAULTS = {
    ops: ["+", "−", "×"],
    max: 100,                              // az összeadás és a kivonás legnagyobb száma
    roundOnly: false,                      // 100 felett csak kerek számok: 1000-ig tízesek, afölött százasok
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

  // Osztályok a 2020-as kerettanterv fejszámolási követelményei szerint, ugyanúgy, mint az iOS appban
  const grade = n => ({
    ops: n === 1 ? ["+", "−"] : [...OPS], max: [20, 100, 1000, 10000][n - 1], roundOnly: n > 2, carry: "any", missing: n > 2,
    ...(n > 1 && { tables: [2, 3, 4, 5, 6, 7, 8, 9, 10] }),
  });
  const gradeOf = s => [1, 2, 3, 4].find(n => Object.entries(grade(n)).every(([k, v]) => (k === "roundOnly" && s.max <= 100) || JSON.stringify(s[k]) === JSON.stringify(v))) ?? null;

  // Egybefüggő tábláknál "2–10", különben felsorolás: "2, 5, 10"
  const tablesText = list => { const a = list[0], b = list[list.length - 1]; return list.length > 1 && b - a === list.length - 1 ? `${a}–${b}` : list.join(", "); };

  // A feladat nagyságához illő kerek egység: 100-ig 1, 1000-ig 10, afölött 100
  const unitOf = t => { const top = Math.max(t.a, solve(t.a, t.op, t.b)); return top <= 100 ? 1 : top <= 1000 ? 10 : 100; };
  const isRound = t => t.a % unitOf(t) === 0 && t.b % unitOf(t) === 0;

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
    if (s.roundOnly && !isRound(t)) return false;
    return !strict || s.carry === "any" || carries(t.a, t.op, t.b) === (s.carry === "with");
  }

  function draw(s, rnd) {
    const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1)), pick = list => list[int(0, list.length - 1)];
    const op = pick(s.ops);
    // Kerek számoknál egy legfeljebb 100-as feladatot nagyítunk fel, így minden nagyságrend sorra kerül
    const unit = s.roundOnly ? pick([1, 10, 100].filter(u => u === 1 || s.max > u * 10)) : 1, top = s.roundOnly ? Math.min(100, Math.floor(s.max / unit)) : s.max;
    if (op === "+") { const sum = int(2, top), a = int(1, sum - 1); return { a: a * unit, op, b: (sum - a) * unit }; }
    if (op === "−") { const a = int(2, top); return { a: a * unit, op, b: int(1, a - 1) * unit }; }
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
    const n = t.answer, unit = "+−".includes(t.op) && isRound(t) ? unitOf(t) : 1;   // kerek feladathoz kerek rossz válaszok
    const step = t.op === "×" && t.hide === "c" ? [t.a, -t.a, t.b, -t.b] : n > 12 * unit ? [10, -10] : [];
    const near = [...new Set([...step, 1, -1, 2, -2, 3, 4].map(d => n + d * unit))].filter(v => v > 0 && v !== n);
    const others = near.map(v => [rnd(), v]).sort((x, y) => x[0] - y[0]).slice(0, 3).map(x => x[1]);
    return [n, ...others].sort((x, y) => x - y);
  }

  // trouble: { "7×8": 2 } a korábban elrontott műveletek. Minden harmadik-negyedik feladat ezekből jön.
  function next(s, trouble = {}, last = "", rnd = Math.random) {
    const old = Object.keys(trouble).filter(k => k !== last).map(fromKey).filter(t => t && fits(t, s));
    let t = old.length && rnd() < 0.3 ? old[Math.floor(rnd() * old.length)] : null;
    for (let i = 0; !t && i < 400; i++) { const c = draw(s, rnd); if (keyOf(c) !== last && fits(c, s, i < 300)) t = c; }
    t = t || draw(s, rnd);
    return finish(t, s.missing && rnd() < 0.5 ? (rnd() < 0.5 ? "a" : "b") : "c", rnd);
  }
  function finish({ a, op, b }, hide, rnd) {
    const t = { a, op, b, c: solve(a, op, b), key: a + op + b, hide };
    t.answer = t[hide]; t.choices = choices(t, rnd);
    return t;
  }

  // Gyakorlás: csak a nehéz feladatokból, a beállításoktól függetlenül. Üres listánál null.
  function practice(trouble, last = "", rnd = Math.random) {
    const all = Object.keys(trouble).map(fromKey).filter(Boolean), other = all.filter(t => keyOf(t) !== last), from = other.length ? other : all;
    return from.length ? finish(from[Math.floor(rnd() * from.length)], "c", rnd) : null;
  }

  // Mentett vagy hiányos beállításból mindig használhatót ad
  function clean(raw) {
    if (raw && !raw.v && raw.look === "night") raw = { ...raw, look: "day" };   // a régi alapértelmezett helyére az új lép
    const s = { ...DEFAULTS, ...(raw && typeof raw === "object" ? raw : {}), v: 2 }, one = (k, list) => { if (!list.includes(s[k])) s[k] = DEFAULTS[k]; };
    const num = (k, lo, hi) => { const n = Math.round(Number(s[k])); s[k] = Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : DEFAULTS[k]; };
    s.ops = OPS.filter(o => Array.isArray(s.ops) && s.ops.includes(o)); if (!s.ops.length) s.ops = [...DEFAULTS.ops];
    s.tables = Array.from({ length: 10 }, (_, i) => i + 1).filter(n => Array.isArray(s.tables) && s.tables.includes(n)); if (!s.tables.length) s.tables = [...DEFAULTS.tables];
    num("max", 5, 10000); num("count", 5, 100); num("minutes", 1, 10); num("help", 0, 5);
    one("carry", ["any", "without", "with"]); one("answer", ["type", "pick"]); one("round", ["endless", "count", "time"]); one("look", ["day", "night", "paper", "sea"]);
    for (const k of ["missing", "auto", "sound", "roundOnly"]) s[k] = !!s[k];
    return s;
  }

  const api = { OPS, DEFAULTS, grade, gradeOf, tablesText, carries, solve, fits, next, practice, clean };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Tasks = api;
})(typeof self !== "undefined" ? self : this);
