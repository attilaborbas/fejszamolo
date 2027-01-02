// A gyűjthető matricák: mikor jár, meddig jutott a gyerek, és hogyan néz ki. Node alatt is tesztelhető.
(function (root) {
  // Hány egymást követő napon volt gyakorlás a megadott napig (now: Date)
  function dayStreak(days, now) {
    const key = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    let n = 0;
    for (let d = new Date(now.getFullYear(), now.getMonth(), now.getDate()); days[key(d)]; d.setDate(d.getDate() - 1)) n++;
    return n;
  }

  // have(log, x): hol tart. x: { today, streak, perfect } az aktuális helyzetből
  const LIST = [
    { id: "first", kind: "first", need: 1, have: l => l.total },
    ...[50, 100, 500, 1000].map(n => ({ id: "total" + n, kind: "total", n, need: n, have: l => l.total })),
    ...[10, 25, 50].map(n => ({ id: "row" + n, kind: "row", n, need: n, have: l => l.best })),
    { id: "butterfly", kind: "butterfly", need: 50, have: (l, x) => x.today },
    ...[3, 5, 10].map(n => ({ id: "days" + n, kind: "days", n, need: n, have: (l, x) => x.streak })),
    { id: "perfect", kind: "perfect", need: 1, have: (l, x) => (x.perfect ? 1 : 0) },
    ...["+", "−", "×", "÷"].map(op => ({ id: "op" + op, kind: "op", op, need: 100, have: l => l.ops[op] ?? 0 })),
    ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => ({ id: "table" + n, kind: "table", n, need: 20, have: l => l.tables[n] ?? 0 })),
  ];

  // A naplóba írja a jó választ. clean: elsőre sikerült
  function count(log, task, clean) {
    log.total++; log.ops[task.op] = (log.ops[task.op] ?? 0) + 1;
    if (clean && "×÷".includes(task.op)) for (const n of new Set(task.op === "×" ? [task.a, task.b] : [task.b])) if (n > 1) log.tables[n] = (log.tables[n] ?? 0) + 1;
  }
  // Ennyi látszik belőle, amíg nincs meg. Az egymás utániaknál a mostani sorozat számít, nem a rekord.
  const progress = (s, log, x) => Math.min(s.need, s.kind === "row" ? log.row : s.have(log, x));
  // A legközelebbi: aminek a legnagyobb része megvan, egyformáknál amihez a legkevesebb hiányzik
  function next(log, x) {
    const far = LIST.filter(s => !log.stickers[s.id]).map(s => { const n = progress(s, log, x); return { s, part: 1 - n / s.need, left: s.need - n }; });
    return far.sort((a, b) => a.part - b.part || a.left - b.left)[0]?.s ?? null;
  }
  const fresh = (log, x) => LIST.filter(s => !log.stickers[s.id] && s.have(log, x) >= s.need);

  // Rajz: fehér szegélyű matrica, a forma mutatja a fajtáját
  const star = (n, r1, r2) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n - Math.PI / 2, r = i % 2 ? r2 : r1; return (50 + r * Math.cos(a)).toFixed(1) + " " + (50 + r * Math.sin(a)).toFixed(1); }).join("L");
  const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="#fff" stroke-width="9" stroke-linejoin="round" paint-order="stroke"/>`;
  const word = (s, size, y = 50, fill = "#fff") => `<text x="50" y="${y}" dy=".36em" text-anchor="middle" font-size="${size}" font-weight="900" fill="${fill}">${s}</text>`;
  const petals = fill => Array.from({ length: 7 }, (_, i) => { const a = 2 * Math.PI * i / 7 - Math.PI / 2; return `<circle cx="${(50 + 25 * Math.cos(a)).toFixed(1)}" cy="${(50 + 25 * Math.sin(a)).toFixed(1)}" r="16" fill="${fill}" stroke="#fff" stroke-width="9" paint-order="stroke"/>`; }).join("");
  const FLOWERS = ["", "", "#ff6f91", "#ff8a3d", "#e0a100", "#3aa655", "#1f9ed1", "#6a3df0", "#c04ddb", "#e2475f", "#2f6fe0"];
  const OPS = { "+": "#e59a00", "−": "#1b86d6", "×": "#e2475f", "÷": "#8250e0" };
  function art(s, sign = o => o) {
    const size = s.n > 999 ? 18 : 23;
    const body = {
      first: () => `<circle cx="50" cy="54" r="33" fill="#5fb63f" stroke="#fff" stroke-width="9" paint-order="stroke"/><path d="M38 24l-5-13M62 24l5-13" stroke="#3f8a2b" stroke-width="5" stroke-linecap="round"/><circle cx="39" cy="50" r="5" fill="#23331c"/><circle cx="61" cy="50" r="5" fill="#23331c"/><path d="M37 63q13 13 26 0" fill="none" stroke="#23331c" stroke-width="5" stroke-linecap="round"/>`,
      total: () => shape("M" + star(5, 44, 24) + "Z", "#f0a500").replace('stroke-width="9"', 'stroke-width="12"') + word(s.n, size, 53),
      row: () => `<circle cx="50" cy="50" r="40" fill="#ff7a2f" stroke="#fff" stroke-width="9" paint-order="stroke"/><path d="M58 13L24 54h20l-5 33 37-45H54z" fill="#ffb27d"/>` + word(s.n, 38),
      butterfly: () => `<g stroke="#fff" stroke-width="9" paint-order="stroke"><ellipse cx="29" cy="36" rx="22" ry="25" fill="#c04ddb"/><ellipse cx="71" cy="36" rx="22" ry="25" fill="#c04ddb"/><circle cx="33" cy="71" r="17" fill="#ff8ac2"/><circle cx="67" cy="71" r="17" fill="#ff8ac2"/></g><circle cx="28" cy="35" r="9" fill="#ffd65c"/><circle cx="72" cy="35" r="9" fill="#ffd65c"/><rect x="45" y="22" width="10" height="62" rx="5" fill="#3f8a2b"/><path d="M48 24l-8-14M52 24l8-14" stroke="#3f8a2b" stroke-width="4" stroke-linecap="round"/>`,
      days: () => shape("M" + star(12, 46, 35) + "Z", "#ffb300") + `<circle cx="50" cy="50" r="27" fill="#ff8f00"/>` + word(s.n, 30),
      perfect: () => shape("M12 78L8 28l24 20L50 14l18 34 24-20-4 50z", "#f0a500") + `<circle cx="50" cy="62" r="7" fill="#e2475f"/><circle cx="28" cy="64" r="5" fill="#1b86d6"/><circle cx="72" cy="64" r="5" fill="#1b86d6"/>`,
      op: () => `<rect x="10" y="10" width="80" height="80" rx="24" fill="${OPS[s.op]}" stroke="#fff" stroke-width="9" paint-order="stroke"/>` + word(sign(s.op), 62),
      table: () => petals(FLOWERS[s.n]) + `<circle cx="50" cy="50" r="21" fill="#fff"/>` + word(s.n, 28, 50, FLOWERS[s.n]),
    }[s.kind]();
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
  }

  const api = { LIST, dayStreak, count, progress, next, fresh, art };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Stickers = api;
})(typeof self !== "undefined" ? self : this);
