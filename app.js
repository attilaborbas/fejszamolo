{
  const $ = id => document.getElementById(id), T = window.Tasks;
  const memory = {};   // ha a böngésző nem enged menteni, az oldal bezárásáig innen megy minden
  const load = (key, or) => { try { return JSON.parse(localStorage.getItem(key) ?? memory[key] ?? "null") ?? or; } catch { return or; } };
  const save = (key, value) => { memory[key] = JSON.stringify(value); try { localStorage.setItem(key, memory[key]); } catch { /* marad a memory */ } };
  const drop = key => { delete memory[key]; try { localStorage.removeItem(key); } catch { /* nincs mit törölni */ } };

  // Nyelv: az eszközé, nem a profilé. Aki a nyelvválasztó előtt is játszott már, annak magyar marad.
  let lang = load("fejszamolo.lang", null);
  if (!I18n.TEXTS[lang]) lang = load("fejszamolo.profiles", null) || load("fejszamolo.settings", null) ? "hu" : I18n.detect(navigator.languages);
  save("fejszamolo.lang", lang);
  let t = I18n.TEXTS[lang];
  const sign = op => t.signs[op] ?? op;

  // Profilok: { current: "p1", list: [{ id, name, color }] }. Mindegyiknek saját beállítása és eredménye van.
  const COLORS = ["#fec394", "#8fd3ff", "#a8e6a1", "#ffd65c", "#e3b5ff", "#ff9fb0"];   // a nevük: colors az i18n.js-ben
  const keyFor = (kind, id = who.current) => `fejszamolo.${id}.${kind}`;
  let who = load("fejszamolo.profiles", null);
  if (!Array.isArray(who?.list) || !who.list.length) {
    who = { current: "p1", list: [{ id: "p1", name: "", color: COLORS[0] }] };
    for (const kind of ["settings", "log"]) { const old = load("fejszamolo." + kind, null); if (old) { save(keyFor(kind), old); drop("fejszamolo." + kind); } }   // a profilok előtti mentés
    save("fejszamolo.profiles", who);
  }
  if (!who.list.some(p => p.id === who.current)) who.current = who.list[0].id;
  const nameOf = p => (p.name && p.name !== "1. játékos" ? p.name : t.player);   // amíg nem nevezik át, a név a nyelvvel változik
  const me = () => who.list.find(p => p.id === who.current);
  const EMPTY = () => ({ days: {}, trouble: {}, row: 0, best: 0, total: 0, ops: {}, tables: {}, stickers: {} });
  const logOf = id => { const old = load(keyFor("log", id), {}), l = { ...EMPTY(), ...old }; l.total = old.total ?? Object.values(l.days).reduce((a, n) => a + n, 0); return l; };

  let s = T.clean(load(keyFor("settings"), null));
  let log = logOf(who.current);                                                            // days: { "2026-12-29": 14 }
  let task, typed, tries, missed, tried, said, cheer;                                              // az aktuális feladat
  let round;                                                                               // az aktuális kör
  let armed = false;                                                                       // törlés: második koppintásra vár

  const dayKey = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const saveLog = () => save(keyFor("log"), log);
  const solvedToday = () => log.days[dayKey()] ?? 0;
  const line = x => `${x.a} ${sign(x.op)} ${x.b} = ${x.c}`;

  // Hangok: két rövid hang a jó, egy mély a rossz válaszhoz
  let audio;
  const beep = (...notes) => { if (!s.sound) return; try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.();
    notes.forEach((hz, i) => { const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * 0.1; o.type = "triangle"; o.frequency.value = hz;
      g.gain.setValueAtTime(0.16, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.22); o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 0.24); });
  } catch { /* hang nélkül is megy */ } };

  // Kör és feladat
  const newTask = () => { task = T.next(s, log.trouble, task?.key); typed = ""; tries = 0; missed = false; tried = []; };
  const newRound = () => { clearInterval(round?.timer); round = { solved: 0, clean: 0, wrong: [], start: null, over: false }; said = null; cheer = null; newTask(); draw(); };
  const left = () => (round.start === null ? s.minutes * 60 : Math.max(0, Math.ceil(s.minutes * 60 - (Date.now() - round.start) / 1000)));
  const begin = () => { if (round.start !== null) return; round.start = Date.now();
    if (s.round === "time") round.timer = setInterval(() => { left() ? drawClock() : finish(); }, 250); };
  const finish = () => { clearInterval(round.timer); round.over = true; round.took = Math.round((Date.now() - round.start) / 1000);
    award(s.round === "count" && round.solved >= 10 && !round.wrong.length); draw(); $("result").focus({ preventScroll: true }); };

  const right = () => {
    log.days[dayKey()] = solvedToday() + 1;
    for (const d of Object.keys(log.days).sort().slice(0, -60)) delete log.days[d];
    round.solved++; Stickers.count(log, task, !tries);
    if (!tries) { round.clean++; log.row++; log.best = Math.max(log.best, log.row);
      if (log.trouble[task.key] && !--log.trouble[task.key]) delete log.trouble[task.key]; }
    said = task;
    const n = solvedToday(), ten = n % 10 === 0; cheer = n === 50 ? t.flies : ten && n < 50 ? t.grew : null;
    if (ten) { beep(523, 659, 784, 1047); confetti(); } else beep(660, 880);
    award(false); hop("happy");
    if (s.round === "count" && round.solved >= s.count) return finish();
    newTask(); draw();
  };
  const wrong = () => {
    if (!tries) { log.row = 0; round.wrong.push(task); if (task.key in log.trouble || Object.keys(log.trouble).length < 40) log.trouble[task.key] = 2; }
    tries++; missed = true; beep(240); saveLog(); draw(); hop("kind");
  };
  // Matricák: ami most járt, azt elmenti és megmutatja
  const progress = perfect => ({ today: solvedToday(), streak: Stickers.dayStreak(log.days, new Date()), perfect });
  const stickerName = x => t.sticker[x.kind](x, t[x.op]);
  let hide;
  const award = perfect => {
    const got = Stickers.fresh(log, progress(perfect)); got.forEach(x => { log.stickers[x.id] = dayKey(); }); saveLog(); if (!got.length) return;
    $("toast").innerHTML = `<div>${got.slice(0, 3).map(x => Stickers.art(x, sign)).join("")}<p>${t.newSticker}<b>${got.slice(0, 3).map(stickerName).join(", ")}</b></p></div>`;
    $("toast").classList.add("on"); clearTimeout(hide); hide = setTimeout(() => $("toast").classList.remove("on"), 3600);
  };
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const hop = kind => { const m = $("mascot"); m.classList.remove("happy", "kind"); void m.offsetWidth; m.classList.add(kind); };   // egyszer lejátszott mozdulat
  const confetti = () => { if (calm.matches) return; const c = document.createElement("div"); c.className = "confetti"; c.setAttribute("aria-hidden", "true");
    c.innerHTML = Array.from({ length: 44 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${["#ff6f91", "#ffd65c", "#6a3df0", "#5fb63f", "#1f9ed1", "#ff7a2f"][i % 6]};animation-delay:${Math.random() * 0.4}s;--x:${Math.random() * 160 - 80}px;--r:${Math.random() * 900 - 450}deg"></i>`).join("");
    document.body.append(c); setTimeout(() => c.remove(), 2800); };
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
    drawClock(); drawStats(); $("album-count").textContent = Object.keys(log.stickers).length; $("album-open").setAttribute("aria-label", t.stickersOf(Object.keys(log.stickers).length, Stickers.LIST.length));
    paint();
    $("play").hidden = round.over; $("result").hidden = !round.over;
    if (round.over) return drawResult();
    const st = $("status"), help = s.help && tries >= s.help, good = said && !typed && !tries;
    st.className = missed ? "bad" : good ? "good" : "";
    st.textContent = missed ? (help ? t.solution(task.answer) : t.retry) : good ? cheer ?? t.right(line(said)) : t[task.op];

    const field = `<span class="field${typed ? "" : " empty"}${missed ? " bad" : ""}">${typed || "?"}</span>`, part = k => (task.hide === k ? field : `<span>${task[k]}</span>`);
    $("task").innerHTML = `${part("a")}<span>${sign(task.op)}</span>${part("b")}<span>=</span>${part("c")}`;
    $("task").className = String(task.a).length + String(task.b).length + String(task.c).length > 7 ? "long" : "";

    // A megoldott golyók balra csúsznak a dróton, a többi jobbra vár
    const n = solvedToday(); $("mascot").innerHTML = Mascot.draw(n, missed ? "kind" : good ? "happy" : "think");
    const on = n && n % 10 === 0 ? 10 : n % 10;
    [...$("beads").children].forEach((b, i) => { b.className = i < on ? "on" : ""; b.style.left = (i < on ? i * 8.1 : 100 - (10 - i) * 8.1 + 0.5) + "%"; });
    $("beads").setAttribute("aria-label", t.today(n));
    $("today").textContent = t.today(n);
    $("row").textContent = log.row > 1 ? t.inRow(log.row) : log.best > 1 ? t.best(log.best) : "";

    const pad = $("pad"), pick = s.answer === "pick", kind = pick ? "pick" : "type-" + lang;
    pad.className = pick ? "pick" : "";
    if (pick) pad.innerHTML = task.choices.map(v => `<button data-pick="${v}"${tried.includes(v) ? " disabled" : ""}>${v}</button>`).join("");
    else if (pad.dataset.kind !== kind) pad.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<button data-key="${k}">${k}</button>`).join("") + `<button data-key="del" aria-label="${t.erase}">${DEL}</button><button data-key="0">0</button><button data-key="ok" class="ok" aria-label="${t.check}">${OK}</button>`;
    pad.dataset.kind = kind;
    if (!pick) pad.querySelector("[data-key=del]").disabled = !typed;
  };

  // A háttér színe a művelettől függ
  const paint = () => { const root = document.documentElement; if (task) root.dataset.op = { "+": "add", "−": "sub", "×": "mul", "÷": "div" }[task.op];
    document.querySelector("meta[name=theme-color]").content = getComputedStyle(root).getPropertyValue("--page").trim(); };
  const chips = list => `<ul class="list">${list.map(x => `<li>${x}</li>`).join("")}</ul>`;
  const drawResult = () => { const r = round, min = Math.floor(r.took / 60), sec = r.took % 60;
    $("r-title").textContent = t.result(r.solved);
    $("r-line").textContent = t.first(r.clean, min, sec);
    $("r-missed").innerHTML = r.wrong.length ? `<h2 style="font-size:20px">${t.notFirst}</h2>` + chips([...new Set(r.wrong.map(line))]) : ""; };

  const drawStats = () => {
    const now = new Date(), monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7);
    const days = t.days.map((name, i) => { const key = dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)); return { name, n: log.days[key] ?? 0, now: key === dayKey(now) }; });
    const most = Math.max(10, ...days.map(d => d.n));
    $("week").innerHTML = days.map(d => `<div><b>${d.n || ""}</b><i class="${d.n || d.now ? "on" : ""}" style="height:${d.n / most * 100}%"></i><span class="${d.now ? "now" : ""}">${d.name}</span></div>`).join("");
    const hard = Object.keys(log.trouble).filter(k => /^\d+[+−×÷]\d+$/.test(k)).slice(-12);
    $("trouble").innerHTML = hard.length ? chips(hard.map(k => k.replace(/[+−×÷]/, op => ` ${sign(op)} `))) : `<p>${t.noTrouble}</p>`;
    $("wipe").hidden = !Object.keys(log.days).length && !hard.length; $("wipe").textContent = armed ? t.wipeSure : t.wipe;
  };

  // Beállítások
  const groups = [...document.querySelectorAll("[data-key][data-options]")];
  $("langs").innerHTML = Object.entries(I18n.NAMES).map(([code, name]) => `<button data-lang="${code}" lang="${code}">${name}</button>`).join("");
  // Minden szöveg az aktuális nyelven. A HTML-ben data-t és data-t-label jelöli, mi hova kerül.
  const drawTexts = () => {
    document.documentElement.lang = lang; document.title = t.title; document.querySelector("meta[name=description]").content = t.about;
    document.querySelectorAll("[data-t]").forEach(e => { e.textContent = t[e.dataset.t]; });
    document.querySelectorAll("[data-t-label]").forEach(e => e.setAttribute("aria-label", t[e.dataset.tLabel]));
    const nameFor = (key, v) => (key === "max" ? v : typeof t[key] === "function" ? t[key](+v) : t[key + "." + v]);
    groups.forEach(g => { g.innerHTML = g.dataset.options.split(",").map(v => `<button data-value="${v}">${nameFor(g.dataset.key, v)}</button>`).join(""); });
    $("ops").innerHTML = T.OPS.map(o => `<button data-op="${o}">${sign(o)} ${t[o]}</button>`).join("");
    $("tables").innerHTML = Array.from({ length: 10 }, (_, i) => `<button data-table="${i + 1}" aria-label="${t.table(i + 1)}">${i + 1}</button>`).join("");
    [...$("langs").children].forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === lang));
  };

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const drawSettings = () => {
    document.documentElement.dataset.look = s.look; paint();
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

  const panel = $("settings"), show = on => { panel.classList.toggle("open", on); $("scrim").hidden = !on; $("open").setAttribute("aria-expanded", on); document.body.style.overflow = on ? "hidden" : ""; $(on ? "close" : "open").focus(); };
  $("open").onclick = () => show(true); $("close").onclick = $("scrim").onclick = () => show(false);
  panel.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.lang) { lang = d.lang; t = I18n.TEXTS[lang]; save("fejszamolo.lang", lang); drawTexts(); drawWho(); drawSettings(); draw(); }
    else if (d.op) change({ ops: flip(s.ops, d.op) });
    else if (d.table) change({ tables: flip(s.tables, +d.table) });
    else if (d.preset) change(T.PRESETS[d.preset]);
    else if (d.value) { const k = b.parentElement.dataset.key; change({ [k]: typeof T.DEFAULTS[k] === "number" ? +d.value : d.value }); } });
  $("max").onchange = e => change({ max: e.target.value === "" ? s.max : e.target.value });
  for (const k of ["auto", "missing", "sound"]) $(k).onchange = e => change({ [k]: e.target.checked });

  // Matricaalbum
  const album = $("album");
  $("album-open").onclick = () => { const x = progress(false);
    $("a-list").innerHTML = Stickers.LIST.map(k => { const got = log.stickers[k.id], n = Math.min(k.have(log, x), k.need); return `<li class="${got ? "got" : ""}">${Stickers.art(k, sign)}<b>${stickerName(k)}</b><small>${got || k.need === 1 ? t.stickerHow[k.kind] : `${n} / ${k.need}<br>${t.stickerHow[k.kind]}`}</small></li>`; }).join("");
    album.showModal(); };
  $("a-close").onclick = () => album.close();
  album.onclick = e => { if (e.target === album) album.close(); };

  // Profilválasztó
  const box = $("profiles"), form = $("p-form"); let editing = null, sure = false;
  const face = p => { const i = document.createElement("i"); i.className = "face"; i.style.background = p.color; i.textContent = p.name && nameOf(p) === p.name ? [...p.name][0].toUpperCase() : "1"; i.setAttribute("aria-hidden", "true"); return i; };
  const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);   // a név mindig szöveg, sosem HTML
  const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4"/></svg>';
  const drawWho = () => { $("who").replaceChildren(face(me()), el("span", nameOf(me()))); $("who").setAttribute("aria-label", t.change(nameOf(me()))); };
  const drawList = () => { editing = null; form.hidden = true; $("p-list").hidden = false; $("p-title").textContent = t.who;
    $("p-list").replaceChildren(...who.list.map(p => { const row = el("div", "", { className: "person" }), go = el("button", "", { onclick: () => { switchTo(p.id); box.close(); } }), n = logOf(p.id).days[dayKey()] ?? 0;
      const text = el("div", ""); text.append(el("span", nameOf(p)), el("small", t.today(n))); go.append(face(p), text); go.setAttribute("aria-pressed", p.id === who.current);
      const pen = el("button", "", { className: "quiet", innerHTML: PEN, onclick: () => edit(p) }); pen.setAttribute("aria-label", t.editOf(nameOf(p))); row.append(go, pen); return row; }),
      el("button", t.add, { id: "p-new", className: "main", onclick: () => edit(null), hidden: who.list.length >= 12 })); };
  const edit = p => { editing = p; sure = false; form.hidden = false; $("p-list").hidden = true; $("p-title").textContent = p ? t.edit : t.add; $("p-name").value = p ? nameOf(p) : "";
    const free = COLORS.find(c => !who.list.some(q => q.color === c)) ?? COLORS[0], color = p?.color ?? free;
    $("p-colors").innerHTML = COLORS.map((c, i) => `<input type="radio" name="color" value="${c}" aria-label="${t.colors[i]}" style="background:${c}"${c === color ? " checked" : ""}>`).join("");
    $("p-delete").hidden = !p || who.list.length < 2; $("p-delete").textContent = t.remove; $("p-name").focus(); };
  const switchTo = id => { save("fejszamolo.profiles", Object.assign(who, { current: id })); s = T.clean(load(keyFor("settings"), null)); log = logOf(id); armed = false; task = null; drawWho(); drawSettings(); newRound(); };
  form.onsubmit = e => { e.preventDefault(); const typed = $("p-name").value.trim(), name = editing && typed === t.player ? "" : typed, color = new FormData(form).get("color"); if (!typed) { $("p-name").value = ""; return $("p-name").reportValidity(); }
    if (editing) { Object.assign(editing, { name, color }); save("fejszamolo.profiles", who); drawWho(); return drawList(); }
    const id = "p" + Date.now().toString(36); who.list.push({ id, name, color }); switchTo(id); box.close(); };
  $("p-delete").onclick = () => { if (!sure) { sure = true; $("p-delete").textContent = t.removeSure; return; }
    const { id } = editing; who.list = who.list.filter(p => p.id !== id); if (id === who.current) switchTo(who.list[0].id); else save("fejszamolo.profiles", who);
    drop(keyFor("settings", id)); drop(keyFor("log", id)); drawList(); };
  $("p-back").onclick = drawList; $("p-close").onclick = () => box.close();
  $("who").onclick = () => { drawList(); box.showModal(); };
  box.onclick = e => { if (e.target === box) box.close(); };

  $("pad").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; b.dataset.pick ? choose(+b.dataset.pick) : press(b.dataset.key); });
  $("again").onclick = newRound;
  $("wipe").onclick = () => { if (armed) { log = EMPTY(); saveLog(); armed = false; draw(); } else { armed = true; drawStats(); setTimeout(() => { armed = false; drawStats(); }, 4000); } };

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && panel.classList.contains("open")) return show(false);
    if (box.open || album.open || e.ctrlKey || e.metaKey || e.altKey || panel.classList.contains("open") || e.target.matches?.("input[type=number]")) return;
    if (s.answer === "pick") return;
    const key = /^[0-9]$/.test(e.key) ? e.key : e.key === "Enter" ? "ok" : e.key === "Backspace" ? "del" : null;
    if (!key || (key === "ok" && e.target.closest?.("button, input") && !$("pad").contains(e.target))) return;   // egy kijelölt gombon az Enter a gombé
    e.preventDefault(); if (!$("pad").contains(e.target)) document.activeElement?.blur(); press(key);
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); });   // éjfél után az új nap számai

  drawTexts(); drawWho(); drawSettings(); newRound();
}
