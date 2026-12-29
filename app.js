{
  const $ = id => document.getElementById(id), T = window.Tasks;
  const memory = {};   // ha a böngésző nem enged menteni, az oldal bezárásáig innen megy minden
  const load = (key, or) => { try { return JSON.parse(localStorage.getItem(key) ?? memory[key] ?? "null") ?? or; } catch { return or; } };
  const save = (key, value) => { memory[key] = JSON.stringify(value); try { localStorage.setItem(key, memory[key]); } catch { /* marad a memory */ } };
  const drop = key => { delete memory[key]; try { localStorage.removeItem(key); } catch { /* nincs mit törölni */ } };

  // Profilok: { current: "p1", list: [{ id, name, color }] }. Mindegyiknek saját beállítása és eredménye van.
  const COLORS = [["#fec394", "Barack"], ["#8fd3ff", "Kék"], ["#a8e6a1", "Zöld"], ["#ffd65c", "Sárga"], ["#e3b5ff", "Lila"], ["#ff9fb0", "Rózsaszín"]];
  const keyFor = (kind, id = who.current) => `fejszamolo.${id}.${kind}`;
  let who = load("fejszamolo.profiles", null);
  if (!Array.isArray(who?.list) || !who.list.length) {
    who = { current: "p1", list: [{ id: "p1", name: "1. játékos", color: COLORS[0][0] }] };
    for (const kind of ["settings", "log"]) { const old = load("fejszamolo." + kind, null); if (old) { save(keyFor(kind), old); drop("fejszamolo." + kind); } }   // a profilok előtti mentés
    save("fejszamolo.profiles", who);
  }
  if (!who.list.some(p => p.id === who.current)) who.current = who.list[0].id;
  const me = () => who.list.find(p => p.id === who.current);
  const logOf = id => ({ days: {}, trouble: {}, row: 0, best: 0, ...load(keyFor("log", id), {}) });

  let s = T.clean(load(keyFor("settings"), null));
  let log = logOf(who.current);                                                            // days: { "2026-12-29": 14 }
  let task, typed, tries, missed, tried, said;                                              // az aktuális feladat
  let round;                                                                               // az aktuális kör
  let armed = false;                                                                       // törlés: második koppintásra vár

  const dayKey = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const saveLog = () => save(keyFor("log"), log);
  const solvedToday = () => log.days[dayKey()] ?? 0;
  const line = t => `${t.a} ${t.op} ${t.b} = ${t.c}`;

  // Hangok: két rövid hang a jó, egy mély a rossz válaszhoz
  let audio;
  const beep = (...notes) => { if (!s.sound) return; try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.();
    notes.forEach((hz, i) => { const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * 0.1; o.type = "triangle"; o.frequency.value = hz;
      g.gain.setValueAtTime(0.16, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.22); o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 0.24); });
  } catch { /* hang nélkül is megy */ } };

  // Kör és feladat
  const newTask = () => { task = T.next(s, log.trouble, task?.key); typed = ""; tries = 0; missed = false; tried = []; };
  const newRound = () => { clearInterval(round?.timer); round = { solved: 0, clean: 0, wrong: [], start: null, over: false }; said = null; newTask(); draw(); };
  const left = () => (round.start === null ? s.minutes * 60 : Math.max(0, Math.ceil(s.minutes * 60 - (Date.now() - round.start) / 1000)));
  const begin = () => { if (round.start !== null) return; round.start = Date.now();
    if (s.round === "time") round.timer = setInterval(() => { left() ? drawClock() : finish(); }, 250); };
  const finish = () => { clearInterval(round.timer); round.over = true; round.took = Math.round((Date.now() - round.start) / 1000); draw(); $("result").focus({ preventScroll: true }); };

  const right = () => {
    log.days[dayKey()] = solvedToday() + 1;
    for (const d of Object.keys(log.days).sort().slice(0, -60)) delete log.days[d];
    round.solved++;
    if (!tries) { round.clean++; log.row++; log.best = Math.max(log.best, log.row);
      if (log.trouble[task.key] && !--log.trouble[task.key]) delete log.trouble[task.key]; }
    said = line(task); beep(660, 880); saveLog();
    if (s.round === "count" && round.solved >= s.count) return finish();
    newTask(); draw();
  };
  const wrong = () => {
    if (!tries) { log.row = 0; round.wrong.push(line(task)); if (task.key in log.trouble || Object.keys(log.trouble).length < 40) log.trouble[task.key] = 2; }
    tries++; missed = true; beep(180); saveLog(); draw();
  };
  const press = key => {
    if (round.over) return;
    if (key === "ok") { if (typed && !missed) { begin(); +typed === task.answer ? right() : wrong(); } return; }
    begin();
    if (key === "del") typed = missed ? "" : typed.slice(0, -1);
    else { const old = missed || typed === "0" ? "" : typed; if (old.length < 4) typed = old + key; }
    missed = false;
    if (s.auto && key !== "del" && typed.length >= String(task.answer).length) return +typed === task.answer ? right() : wrong();
    draw();
  };
  const choose = n => { if (round.over || tried.includes(n)) return; begin(); if (n === task.answer) return right(); tried.push(n); typed = String(n); wrong(); };

  // Rajzolás
  const DEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h12v14H8l-6-7zM11.5 9.5l5 5M16.5 9.5l-5 5"/></svg>', OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 7"/></svg>';
  const drawClock = () => { const c = $("clock"); c.hidden = s.round === "endless" || round.over;
    c.textContent = s.round === "time" ? Math.floor(left() / 60) + ":" + String(left() % 60).padStart(2, "0") : round.solved + " / " + s.count; };
  $("beads").innerHTML = "<i></i>".repeat(10);

  const draw = () => {
    drawClock(); drawStats();
    $("play").hidden = round.over; $("result").hidden = !round.over;
    if (round.over) return drawResult();
    const st = $("status"), help = s.help && tries >= s.help, good = said && !typed && !tries;
    st.className = missed ? "bad" : good ? "good" : "";
    st.textContent = missed ? (help ? "A megoldás: " + task.answer : "Próbáld újra") : good ? "Helyes! " + said : T.NAMES[task.op];

    const field = `<span class="field${typed ? "" : " empty"}${missed ? " bad" : ""}">${typed || "?"}</span>`, part = k => (task.hide === k ? field : `<span>${task[k]}</span>`);
    $("task").innerHTML = `${part("a")}<span>${task.op}</span>${part("b")}<span>=</span>${part("c")}`;
    $("task").className = String(task.a).length + String(task.b).length + String(task.c).length > 7 ? "long" : "";

    // A megoldott golyók balra csúsznak a dróton, a többi jobbra vár
    const n = solvedToday(), on = n && n % 10 === 0 ? 10 : n % 10;
    [...$("beads").children].forEach((b, i) => { b.className = i < on ? "on" : ""; b.style.left = (i < on ? i * 8.1 : 100 - (10 - i) * 8.1 + 0.5) + "%"; });
    $("beads").setAttribute("aria-label", `Ma ${n} helyes válasz`);
    $("today").textContent = `Ma ${n} helyes`;
    $("row").textContent = log.row > 1 ? `Egymás után ${log.row}` : log.best > 1 ? `Rekord ${log.best}` : "";

    const pad = $("pad"), pick = s.answer === "pick", kind = pick ? "pick" : "type";
    pad.className = pick ? "pick" : "";
    if (pick) pad.innerHTML = task.choices.map(v => `<button data-pick="${v}"${tried.includes(v) ? " disabled" : ""}>${v}</button>`).join("");
    else if (pad.dataset.kind !== kind) pad.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<button data-key="${k}">${k}</button>`).join("") + `<button data-key="del" aria-label="Törlés">${DEL}</button><button data-key="0">0</button><button data-key="ok" class="ok" aria-label="Ellenőrzés">${OK}</button>`;
    pad.dataset.kind = kind;
    if (!pick) pad.querySelector("[data-key=del]").disabled = !typed;
  };

  const chips = list => `<ul class="list">${list.map(x => `<li>${x}</li>`).join("")}</ul>`;
  const drawResult = () => { const r = round, min = Math.floor(r.took / 60), sec = r.took % 60;
    $("r-title").textContent = `${r.solved} jó megoldás`;
    $("r-line").textContent = `Elsőre ${r.clean} sikerült. Idő: ${min ? min + " perc " : ""}${sec} másodperc.`;
    $("r-missed").innerHTML = r.wrong.length ? "<h2 style='font-size:20px'>Ezek nem mentek elsőre</h2>" + chips([...new Set(r.wrong)]) : ""; };

  const drawStats = () => {
    const now = new Date(), monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7);
    const days = ["H", "K", "Sze", "Cs", "P", "Szo", "V"].map((name, i) => { const key = dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)); return { name, n: log.days[key] ?? 0, now: key === dayKey(now) }; });
    const most = Math.max(10, ...days.map(d => d.n));
    $("week").innerHTML = days.map(d => `<div><b>${d.n || ""}</b><i class="${d.n || d.now ? "on" : ""}" style="height:${d.n / most * 100}%"></i><span class="${d.now ? "now" : ""}">${d.name}</span></div>`).join("");
    const hard = Object.keys(log.trouble).filter(k => /^\d+[+−×÷]\d+$/.test(k)).slice(-12);
    $("trouble").innerHTML = hard.length ? chips(hard.map(k => k.replace(/[+−×÷]/, " $& "))) : "<p>Amit a gyerek elront, az ide kerül, és gyakrabban jön elő, amíg kétszer elsőre nem sikerül.</p>";
    $("wipe").hidden = !Object.keys(log.days).length && !hard.length; $("wipe").textContent = armed ? "Biztosan törlöd?" : "Eredmények törlése";
  };

  // Beállítások
  const groups = [...document.querySelectorAll("[data-key][data-options]")];
  groups.forEach(g => { g.innerHTML = g.dataset.options.split(",").map(o => { const [v, name = v] = o.split(":"); return `<button data-value="${v}">${name}</button>`; }).join(""); });
  $("ops").innerHTML = T.OPS.map(o => `<button data-op="${o}">${o} ${T.NAMES[o]}</button>`).join("");
  $("tables").innerHTML = Array.from({ length: 10 }, (_, i) => `<button data-table="${i + 1}" aria-label="${i + 1}-es tábla">${i + 1}</button>`).join("");

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const drawSettings = () => {
    document.documentElement.dataset.look = s.look;
    document.querySelector("meta[name=theme-color]").content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    const press = (b, on) => b.setAttribute("aria-pressed", on);
    groups.forEach(g => { g.hidden = !!g.dataset.when && g.dataset.when !== s.round; [...g.children].forEach(b => press(b, b.dataset.value === String(s[g.dataset.key]))); });
    [...$("ops").children].forEach(b => press(b, s.ops.includes(b.dataset.op)));
    [...$("tables").children].forEach(b => press(b, s.tables.includes(+b.dataset.table)));
    [...$("presets").children].forEach(b => press(b, Object.entries(T.PRESETS[b.dataset.preset]).every(([k, v]) => same(s[k], v))));
    document.querySelectorAll("[data-for]").forEach(f => { f.hidden = !s.ops.some(o => f.dataset.for.includes(o)); });
    $("max").value = s.max; for (const k of ["auto", "missing", "sound"]) $(k).checked = s[k];
    $("auto").closest("label").hidden = s.answer === "pick";
  };
  // A megjelenés és a hang nem kezd új kört, minden más igen
  const change = part => { const quiet = Object.keys(part).every(k => ["look", "sound", "help", "auto"].includes(k));
    s = T.clean({ ...s, ...part }); save(keyFor("settings"), s); drawSettings(); quiet ? draw() : newRound(); };
  const flip = (list, x) => (list.includes(x) ? (list.length > 1 ? list.filter(y => y !== x) : list) : [...list, x]);   // egy mindig marad

  const panel = $("settings"), show = on => { panel.classList.toggle("open", on); $("open").setAttribute("aria-expanded", on); document.body.style.overflow = on ? "hidden" : ""; $(on ? "close" : "open").focus(); };
  $("open").onclick = () => show(true); $("close").onclick = () => show(false);
  panel.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.op) change({ ops: flip(s.ops, d.op) });
    else if (d.table) change({ tables: flip(s.tables, +d.table) });
    else if (d.preset) change(T.PRESETS[d.preset]);
    else if (d.value) { const k = b.parentElement.dataset.key; change({ [k]: typeof T.DEFAULTS[k] === "number" ? +d.value : d.value }); } });
  $("max").onchange = e => change({ max: e.target.value === "" ? s.max : e.target.value });
  for (const k of ["auto", "missing", "sound"]) $(k).onchange = e => change({ [k]: e.target.checked });

  // Profilválasztó
  const box = $("profiles"), form = $("p-form"); let editing = null, sure = false;
  const face = p => { const i = document.createElement("i"); i.className = "face"; i.style.background = p.color; i.textContent = [...p.name][0].toUpperCase(); i.setAttribute("aria-hidden", "true"); return i; };
  const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);   // a név mindig szöveg, sosem HTML
  const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4"/></svg>';
  const drawWho = () => { $("who").replaceChildren(face(me()), el("span", me().name)); $("who").setAttribute("aria-label", `${me().name}, játékos váltása`); };
  const drawList = () => { editing = null; form.hidden = true; $("p-list").hidden = false; $("p-title").textContent = "Ki játszik?";
    $("p-list").replaceChildren(...who.list.map(p => { const row = el("div", "", { className: "person" }), go = el("button", "", { onclick: () => { switchTo(p.id); box.close(); } }), n = logOf(p.id).days[dayKey()] ?? 0;
      const text = el("div", ""); text.append(el("span", p.name), el("small", `Ma ${n} helyes`)); go.append(face(p), text); go.setAttribute("aria-pressed", p.id === who.current);
      const pen = el("button", "", { className: "quiet", innerHTML: PEN, onclick: () => edit(p) }); pen.setAttribute("aria-label", `${p.name} szerkesztése`); row.append(go, pen); return row; }),
      el("button", "Új gyerek", { id: "p-new", className: "main", onclick: () => edit(null), hidden: who.list.length >= 12 })); };
  const edit = p => { editing = p; sure = false; form.hidden = false; $("p-list").hidden = true; $("p-title").textContent = p ? "Profil szerkesztése" : "Új gyerek"; $("p-name").value = p?.name ?? "";
    const free = COLORS.find(([c]) => !who.list.some(q => q.color === c)) ?? COLORS[0], color = p?.color ?? free[0];
    $("p-colors").innerHTML = COLORS.map(([c, name]) => `<input type="radio" name="color" value="${c}" aria-label="${name}" style="background:${c}"${c === color ? " checked" : ""}>`).join("");
    $("p-delete").hidden = !p || who.list.length < 2; $("p-delete").textContent = "Profil törlése"; $("p-name").focus(); };
  const switchTo = id => { save("fejszamolo.profiles", Object.assign(who, { current: id })); s = T.clean(load(keyFor("settings"), null)); log = logOf(id); armed = false; task = null; drawWho(); drawSettings(); newRound(); };
  form.onsubmit = e => { e.preventDefault(); const name = $("p-name").value.trim(), color = new FormData(form).get("color"); if (!name) { $("p-name").value = ""; return $("p-name").reportValidity(); }
    if (editing) { Object.assign(editing, { name, color }); save("fejszamolo.profiles", who); drawWho(); return drawList(); }
    const id = "p" + Date.now().toString(36); who.list.push({ id, name, color }); switchTo(id); box.close(); };
  $("p-delete").onclick = () => { if (!sure) { sure = true; $("p-delete").textContent = "Biztosan? Az eredményei is törlődnek"; return; }
    const { id } = editing; who.list = who.list.filter(p => p.id !== id); if (id === who.current) switchTo(who.list[0].id); else save("fejszamolo.profiles", who);
    drop(keyFor("settings", id)); drop(keyFor("log", id)); drawList(); };
  $("p-back").onclick = drawList; $("p-close").onclick = () => box.close();
  $("who").onclick = () => { drawList(); box.showModal(); };
  box.onclick = e => { if (e.target === box) box.close(); };

  $("pad").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; b.dataset.pick ? choose(+b.dataset.pick) : press(b.dataset.key); });
  $("again").onclick = newRound;
  $("wipe").onclick = () => { if (armed) { log = { days: {}, trouble: {}, row: 0, best: 0 }; saveLog(); armed = false; draw(); } else { armed = true; drawStats(); setTimeout(() => { armed = false; drawStats(); }, 4000); } };

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && panel.classList.contains("open")) return show(false);
    if (box.open || e.ctrlKey || e.metaKey || e.altKey || panel.classList.contains("open") || e.target.matches?.("input[type=number]")) return;
    if (s.answer === "pick") return;
    const key = /^[0-9]$/.test(e.key) ? e.key : e.key === "Enter" ? "ok" : e.key === "Backspace" ? "del" : null;
    if (!key || (key === "ok" && e.target.closest?.("button, input") && !$("pad").contains(e.target))) return;   // egy kijelölt gombon az Enter a gombé
    e.preventDefault(); if (!$("pad").contains(e.target)) document.activeElement?.blur(); press(key);
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); });   // éjfél után az új nap számai

  drawWho(); drawSettings(); newRound();
}
