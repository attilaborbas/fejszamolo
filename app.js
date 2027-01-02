{
  const $ = id => document.getElementById(id), T = window.Tasks;
  const memory = {};   // ha a böngésző nem enged menteni, az oldal bezárásáig innen megy minden
  const load = (key, or) => { try { return JSON.parse(localStorage.getItem(key) ?? memory[key] ?? "null") ?? or; } catch { return or; } };
  const save = (key, value) => { memory[key] = JSON.stringify(value); try { localStorage.setItem(key, memory[key]); } catch { /* marad a memory */ } };
  const drop = key => { delete memory[key]; try { localStorage.removeItem(key); } catch { /* nincs mit törölni */ } };
  const make = (tag, className = "", text = "") => Object.assign(document.createElement(tag), { className, textContent: text });   // a név mindig szöveg, sosem HTML
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // Nyelv: az eszközé, nem a profilé. Aki a nyelvválasztó előtt is játszott már, annak magyar marad.
  let lang = load("fejszamolo.lang", null);
  if (!I18n.TEXTS[lang]) lang = load("fejszamolo.profiles", null) || load("fejszamolo.settings", null) ? "hu" : I18n.detect(navigator.languages);
  save("fejszamolo.lang", lang);
  let t = I18n.TEXTS[lang];
  const sign = op => t.signs[op] ?? op;

  // ---- Profilok: { current: "p1", list: [{ id, name, color, animal }] }. Mindegyiknek saját beállítása és eredménye van.
  const COLORS = ["#fec394", "#8fd3ff", "#a8e6a1", "#ffd65c", "#e3b5ff", "#ff9fb0"];   // a nevük: colors az i18n.js-ben
  const keyFor = (kind, id = who.current) => `fejszamolo.${id}.${kind}`;
  let who = load("fejszamolo.profiles", null);
  if (!Array.isArray(who?.list) || !who.list.length) {
    who = { current: "p1", list: [{ id: "p1", name: "", color: COLORS[0] }] };
    for (const kind of ["settings", "log"]) { const old = load("fejszamolo." + kind, null); if (old) { save(keyFor(kind), old); drop("fejszamolo." + kind); } }   // a profilok előtti mentés
    save("fejszamolo.profiles", who);
  }
  if (!who.list.some(p => p.id === who.current)) who.current = who.list[0].id;
  const unnamed = p => !p.name || p.name === "1. játékos";
  const nameOf = p => (unnamed(p) ? t.player : p.name);                                    // amíg nem nevezik át, a név a nyelvvel változik
  const animalOf = p => (Animals.LIST.includes(p.animal) ? p.animal : Animals.LIST[Math.max(0, COLORS.indexOf(p.color))]);   // régi mentésben nincs állat
  const me = () => who.list.find(p => p.id === who.current);
  const EMPTY = () => ({ days: {}, trouble: {}, row: 0, best: 0, total: 0, ops: {}, tables: {}, stickers: {} });
  const logOf = id => { const old = load(keyFor("log", id), {}), l = { ...EMPTY(), ...old }; l.total = old.total ?? Object.values(l.days).reduce((a, n) => a + n, 0); return l; };

  let s = T.clean(load(keyFor("settings"), null));
  let log = logOf(who.current);                    // days: { "2026-12-29": 14 }
  let task, typed, tries, missed, tried;           // az aktuális feladat
  let said;                                        // az előző, jól megoldott feladat
  let round;                                       // az aktuális kör
  let practicing = false;                          // csak a nehéz feladatok jönnek, amíg el nem fogynak

  const dayKey = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const saveLog = () => save(keyFor("log"), log);
  const solvedToday = () => log.days[dayKey()] ?? 0;
  const line = x => `${x.a} ${sign(x.op)} ${x.b} = ${x.c}`;
  const hard = () => Object.keys(log.trouble).filter(k => /^\d+[+−×÷]\d+$/.test(k));

  // ---- Hang és rezgés: két rövid hang a jó, egy mély a rossz válaszhoz, fás koppanás a golyókhoz
  let audio;
  const sound = () => { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); return audio; };
  const buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* rezgés nélkül is megy */ } };
  const beep = (...notes) => { if (!s.sound) return; try { const a = sound();
    notes.forEach((hz, i) => { const o = a.createOscillator(), g = a.createGain(), at = a.currentTime + i * 0.1; o.type = "triangle"; o.frequency.value = hz;
      g.gain.setValueAtTime(0.16, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.22); o.connect(g).connect(a.destination); o.start(at); o.stop(at + 0.24); });
  } catch { /* hang nélkül is megy */ } };
  const knock = strength => { buzz(8); if (!s.sound) return; try { const a = sound();
    for (const [hz, loud, fade] of [[1250, 1, 0.05], [2900, 0.5, 0.03]]) { const o = a.createOscillator(), g = a.createGain(), at = a.currentTime; o.frequency.value = hz;
      g.gain.setValueAtTime(loud * (0.04 + 0.1 * strength), at); g.gain.exponentialRampToValueAtTime(0.0005, at + fade); o.connect(g).connect(a.destination); o.start(at); o.stop(at + 0.06); }
  } catch { /* hang nélkül is megy */ } };

  // ---- Kör és feladat
  const newTask = () => { task = (practicing && T.practice(log.trouble, task?.key)) || T.next(s, log.trouble, task?.key); typed = ""; tries = 0; missed = false; tried = []; };
  const freshRound = () => { clearInterval(round?.timer); round = { solved: 0, clean: 0, wrong: [], start: null, over: false }; };
  const newRound = (practice = false) => { practicing = practice && hard().length > 0; freshRound(); said = null; newTask(); draw(); };
  const left = () => (round.start === null ? s.minutes * 60 : Math.max(0, Math.ceil(s.minutes * 60 - (Date.now() - round.start) / 1000)));
  const begin = () => { if (round.start !== null) return; round.start = Date.now();
    if (s.round === "time" && !practicing) round.timer = setInterval(() => { left() ? drawClock() : finish(); }, 250); };
  const finish = () => { clearInterval(round.timer); round.over = true; round.took = Math.round((Date.now() - round.start) / 1000); if (s.round === "time") round.took = Math.min(round.took, s.minutes * 60);
    award(s.round === "count" && round.solved >= 10 && !round.wrong.length); draw(); $("result").focus({ preventScroll: true }); };

  const right = () => {
    const before = solvedToday(), clean = !tries; log.days[dayKey()] = before + 1;
    for (const d of Object.keys(log.days).sort().slice(0, -400)) delete log.days[d];
    round.solved++; Stickers.count(log, task, clean);
    if (clean) { round.clean++; log.row++; log.best = Math.max(log.best, log.row);
      if (log.trouble[task.key] && !--log.trouble[task.key]) delete log.trouble[task.key]; }
    said = task;
    // Ha elfogytak a nehéz feladatok, ünneplés, és folytatódik a rendes játék
    const ten = (before + 1) % 10 === 0, done = practicing && !hard().length; if (done) { practicing = false; freshRound(); }
    beep(...(ten ? [523, 659, 784, 1047] : [660, 880])); if (ten || done) confetti();
    award(false);
    if (!practicing && s.round === "count" && round.solved >= s.count) { finish(); return restBeads(); }
    newTask(); draw(); farewell(); roll(before, before + 1);
  };
  const wrong = () => {
    if (!tries) { log.row = 0; round.wrong.push(task); if (task.key in log.trouble || Object.keys(log.trouble).length < 40) log.trouble[task.key] = 2; saveLog(); }
    tries++; missed = true; beep(240); buzz([20, 40, 20]); draw();
    const field = $("task").querySelector(".field"), far = field.offsetHeight * 0.09;
    if (!calm.matches) field.animate([0, -far, far, -far * 0.6, far * 0.3, 0].map(x => ({ transform: `translateX(${x}px)` })), 340);
  };
  const judge = () => (+typed === task.answer ? right() : wrong());
  const press = key => {
    if (round.over) return;
    if (key === "ok") { if (typed && !missed) { begin(); judge(); } return; }
    if (key === "del") { if (!typed) return; typed = missed ? "" : typed.slice(0, -1); missed = false; return draw(); }
    begin(); const old = missed || typed === "0" ? "" : typed; if (old.length < 5) typed = old + key;
    missed = false;
    if (s.auto && typed.length >= String(task.answer).length) return judge();
    draw();
    if (!calm.matches) $("task").querySelector(".field b:last-child")?.animate([{ transform: "translateY(25%) scale(.45)" }, { transform: "none" }], { duration: 250, easing: "cubic-bezier(.3, 1.7, .5, 1)" });
  };
  const choose = n => { if (round.over || tried.includes(n)) return; begin(); typed = String(n); if (n !== task.answer) tried.push(n); judge(); };

  // ---- Matricák: ami most járt, azt elmenti és megmutatja
  const status = perfect => ({ today: solvedToday(), streak: Stickers.dayStreak(log.days, new Date()), perfect });
  const stickerName = x => t.sticker[x.kind](x, t[x.op]);
  let hide;
  const award = perfect => {
    const got = Stickers.fresh(log, status(perfect)); got.forEach(x => { log.stickers[x.id] = dayKey(); }); saveLog(); if (!got.length) return;
    $("toast").innerHTML = `<div>${got.slice(0, 3).map(x => Stickers.art(x, sign)).join("")}<p>${t.newSticker}<b>${got.slice(0, 3).map(stickerName).join(", ")}</b></p></div>`;
    $("toast").classList.add("on"); clearTimeout(hide); hide = setTimeout(() => $("toast").classList.remove("on"), 3600);
  };
  const confetti = () => { if (calm.matches) return; const c = make("div", "confetti"); c.setAttribute("aria-hidden", "true");
    c.innerHTML = Array.from({ length: 60 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${["#ff6f91", "#ffd65c", "#6a3df0", "#5fb63f", "#1f9ed1", "#ff7a2f"][i % 6]};animation-delay:${Math.random() * 0.4}s;--x:${Math.random() * 160 - 80}px;--r:${Math.random() * 900 - 450}deg"></i>`).join("");
    document.body.append(c); setTimeout(() => c.remove(), 2800); };

  // ---- A feladat egy sorban, a legnagyobb méretben, ami elfér. A válaszmező szélessége csak a kijelzőtől függ.
  const ruler = make("span", "ruler"), widths = {}; ruler.setAttribute("aria-hidden", "true"); document.body.append(ruler);
  const width = text => widths[text] ??= (ruler.textContent = text, ruler.getBoundingClientRect().width / 100);   // 1 képpontos betűméretnél
  const drawLine = (place, x, value, color) => {
    const room = $("stage").clientWidth, box = Math.min(190, room * 0.33), answer = width(String(x.answer)) + 0.3;
    const all = ["a", "b", "c"].reduce((sum, k) => sum + (x.hide === k ? 0 : width(String(x[k]))), width(sign(x.op)) + width("=") + 0.8);
    const size = [72, 60, 48, 38, 30].find(n => n * all * 1.01 + box <= room && n * answer <= box && n * 1.4 <= $("stage").clientHeight) ?? 25;
    const small = Math.min(1, (box - 0.3 * size) / Math.max(1, width(value) * size));   // a megoldásnál hosszabb beírás összébb húzódik
    const field = `<span class="field ${color}" style="width:${box}px"><span style="font-size:${small}em">${value ? [...value].map(d => `<b>${d}</b>`).join("") : "?"}</span></span>`, part = k => (x.hide === k ? field : `<span>${x[k]}</span>`);
    place.style.fontSize = size + "px";
    place.innerHTML = `${part("a")}<span>${sign(x.op)}</span>${part("b")}<span>=</span>${part("c")}`;
  };
  const drawTask = () => { drawLine($("task"), task, typed, missed ? "bad" : typed ? "" : "empty");
    const say = k => (task.hide === k ? typed || t.unknown : task[k]); $("task").setAttribute("aria-label", `${say("a")} ${task.op} ${say("b")} = ${say("c")}`); };
  // A megoldott feladat mezője pattan egyet, a sor balra eltűnik, az új jobbról becsúszik. A beírás közben is azonnal működik.
  const farewell = () => { if (calm.matches) return; const bye = $("bye"); drawLine(bye, said, String(said.answer), "good");
    bye.getAnimations({ subtree: true }).forEach(a => a.cancel());
    bye.querySelector(".field").animate([{ transform: "scale(1.22)" }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(.3, 1.8, .5, 1)" });
    bye.animate([{ opacity: 1, transform: "none" }, { opacity: 1, transform: "none", offset: 0.5, easing: "ease-in" }, { opacity: 0, transform: "translateX(-60px)" }], { duration: 200 });
    const now = $("task"); now.getAnimations().forEach(a => a.cancel());
    now.animate([{ transform: "translateX(90px)" }, { transform: "none" }], { duration: 320, delay: 140, fill: "backwards", easing: "cubic-bezier(.3, 1.35, .5, 1)" });
    now.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: 140, fill: "backwards" }); };

  // ---- Golyósor: a mai jó válaszok balra gurulnak, és koccanva megállnak
  $("beads").innerHTML = `<svg viewBox="0 0 ${Beads.LENGTH} 1" aria-hidden="true"><path/></svg>` + "<i></i>".repeat(Beads.COUNT);
  const wire = $("beads").querySelector("path"), balls = [...$("beads").querySelectorAll("i")], onFor = n => (n && n % 10 === 0 ? 10 : n % 10);
  let run = null;
  const placeBeads = (x, on, lift = () => 0) => {
    const y = place => 0.5 - lift(place) * 0.55;
    wire.setAttribute("d", "M" + Array.from({ length: 49 }, (_, i) => { const p = i / 48 * Beads.LENGTH; return p.toFixed(3) + " " + y(p).toFixed(3); }).join("L"));
    balls.forEach((b, i) => { b.className = i < on ? "on" : ""; b.style.left = (x[i] - 0.49) / Beads.LENGTH * 100 + "%"; b.style.top = (y(x[i]) - 0.49) * 100 + "%"; });
  };
  const restBeads = () => { run = null; const on = onFor(solvedToday()); placeBeads(Beads.rest(on), on); };
  const roll = (from, to) => {
    const on = onFor(to); if (calm.matches) { restBeads(); return knock(0.6); }
    const now = performance.now(), busy = run, x = run ? run.at((now - run.start) / 1000) : Beads.rest(onFor(from));   // gyors válaszoknál onnan gurul tovább, ahol éppen tart
    run = Object.assign(Beads.run(x, on, on === 10), { start: now, on, next: 0 });
    if (!busy) requestAnimationFrame(frame);
  };
  const frame = now => { if (!run) return; const time = Math.max(0, (now - run.start) / 1000);
    placeBeads(run.at(time), run.on, place => run.lift(place, time));
    while (run.next < Math.min(4, run.hits.length) && run.hits[run.next].time <= time) { const hit = run.hits[run.next++]; if (time - hit.time < 0.1) knock(hit.strength); }
    if (time > run.duration) return restBeads();
    requestAnimationFrame(frame); };

  // ---- Rajzolás
  const DEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h9.5a2.5 2.5 0 0 1 2.5 2.5v9a2.5 2.5 0 0 1-2.5 2.5H9L2.5 12zM11.5 9.5l5 5M16.5 9.5l-5 5"/></svg>', OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 13l5 5.5L19.5 6"/></svg>';
  const PLAY = '<svg class="solid" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>', STOP = '<svg class="solid" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3"/></svg>';
  const drawClock = () => { const c = $("clock"); c.hidden = s.round === "endless" || practicing;
    c.textContent = s.round === "time" ? Math.floor((round.over ? 0 : left()) / 60) + ":" + String((round.over ? 0 : left()) % 60).padStart(2, "0") : round.solved + "/" + s.count; };

  const draw = () => {
    const got = Object.keys(log.stickers).length; $("album-count").textContent = got; $("album-open").setAttribute("aria-label", t.stickersOf(got, Stickers.LIST.length));
    drawClock(); paint();
    $("play").hidden = round.over; $("result").hidden = !round.over;
    if (round.over) return drawResult();
    const st = $("status"), good = said && !typed && !tries;
    st.className = missed ? "bad" : good ? "good" : "";
    st.textContent = missed ? (s.help && tries >= s.help ? t.solution(task.answer) : t.retry) : good ? t.right : practicing ? t.practiceLeft(hard().length) : t[task.op];
    drawTask(); if (!run) restBeads();
    $("today").textContent = solvedToday(); $("row").textContent = log.row; $("best").textContent = log.best;

    const pad = $("pad"), pick = s.answer === "pick", kind = pick ? "pick" : "type-" + lang;
    $("play").classList.toggle("four", pick);
    if (pick) pad.innerHTML = task.choices.map(v => `<button data-pick="${v}"${tried.includes(v) ? " disabled" : ""}>${v}</button>`).join("");
    else if (pad.dataset.kind !== kind) pad.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<button data-press="${k}">${k}</button>`).join("") + `<button data-press="del" aria-label="${t.erase}">${DEL}</button><button data-press="0">0</button><button data-press="ok" class="ok" aria-label="${t.check}">${OK}</button>`;
    pad.dataset.kind = kind;
    if (!pick) pad.querySelector("[data-press=del]").disabled = !typed;
  };

  // A háttér színe nappal a művelettől függ
  const paint = () => { const root = document.documentElement; root.dataset.look = s.look; if (task) root.dataset.op = { "+": "add", "−": "sub", "×": "mul", "÷": "div" }[task.op];
    document.querySelector("meta[name=theme-color]").content = getComputedStyle(root).getPropertyValue("--page").trim(); };
  const chips = list => `<ul class="list">${list.map(x => `<li>${x}</li>`).join("")}</ul>`;
  const drawResult = () => { const r = round;
    $("r-title").textContent = t.result(r.solved);
    $("r-line").textContent = t.first(r.clean, Math.floor(r.took / 60), r.took % 60);
    $("r-missed").innerHTML = r.wrong.length ? `<h3>${t.notFirst}</h3>` + chips([...new Set(r.wrong.map(line))]) : ""; };

  // ---- Lapok: alulról felcsúszó dialógusok, mint az iOS appban
  const show = id => { const d = $(id); d.showModal(); d.scrollTop = 0; };
  document.querySelectorAll("dialog").forEach(d => { d.addEventListener("click", e => { if (e.target === d || e.target.closest(".close")) d.close(); }); });
  let yes; const ask = (text, label, then) => { $("ask-text").textContent = text; $("ask-yes").textContent = label; yes = then; $("ask").showModal(); };
  $("ask-yes").onclick = () => { $("ask").close(); yes(); }; $("ask-no").onclick = () => $("ask").close();

  // Matricaalbum. Amíg egy matrica nincs meg, halvány, és gyűrű mutatja, mennyi van már belőle.
  const faceOf = (x, got, n) => `<span class="sticker${got ? " got" : ""}">${got ? "" : `<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46.25"/><circle cx="50" cy="50" r="46.25" pathLength="100" stroke-dasharray="${n / x.need * 100} 200"${n ? "" : ' class="none"'}/></svg>`}${Stickers.art(x, sign)}</span>`;
  const drawAlbum = () => { const x = status(false), next = Stickers.next(log, x), n = next && Stickers.progress(next, log, x);
    $("a-title").textContent = `${t.stickers} ${Object.keys(log.stickers).length}/${Stickers.LIST.length}`; $("a-pop").hidden = true;
    $("a-next").innerHTML = next ? `<section class="card">${faceOf(next, false, n)}<p><small>${t.nextSticker}</small><strong>${stickerName(next)}</strong><small>${t.stickerHow[next.kind]}</small><em>${n} / ${next.need}</em></p></section>` : "";
    $("a-list").innerHTML = Stickers.LIST.map(k => { const got = log.stickers[k.id], n = Stickers.progress(k, log, x), name = stickerName(k);
      return `<li><button class="card${got ? " got" : ""}" data-sticker="${k.id}" aria-label="${name.replace(/\u00ad/g, "")}${got ? "" : `, ${n} / ${k.need}`}. ${t.stickerHow[k.kind]}">${faceOf(k, got, n)}<b><span>${name}</span></b></button></li>`; }).join(""); };
  $("album-open").onclick = () => { drawAlbum(); show("album"); };
  $("a-page").addEventListener("click", e => { const pop = $("a-pop"), b = e.target.closest("[data-sticker]"), id = b?.dataset.sticker; if (!b || (!pop.hidden && pop.dataset.of === id)) { pop.hidden = true; return; }
    const k = Stickers.LIST.find(k => k.id === id), got = log.stickers[id]; pop.dataset.of = id; pop.hidden = false;
    pop.innerHTML = `<b>${stickerName(k)}</b><span>${t.stickerHow[k.kind]}</span>${!got && k.need > 1 ? `<strong>${Stickers.progress(k, log, status(false))} / ${k.need}</strong>` : ""}`;
    // A buborék a matrica fölött van, ha ott elfér, különben alatta
    const page = $("a-page").getBoundingClientRect(), at = b.getBoundingClientRect(), top = $("album").getBoundingClientRect().top + 72, mid = at.left + at.width / 2 - page.left, w = pop.offsetWidth, x = Math.min(page.width - w - 12, Math.max(12, mid - w / 2)), above = at.top - pop.offsetHeight - 12 > top;
    pop.className = above ? "above" : "below"; pop.style.left = x + "px"; pop.style.setProperty("--tip", mid - x + "px"); pop.style.top = (above ? at.top - pop.offsetHeight - 12 : at.bottom + 18) - page.top + "px"; });

  // Eredmények
  const drawStats = () => {
    const now = new Date(), monday = now.getDate() - (now.getDay() + 6) % 7;
    const days = t.days.map((name, i) => { const key = dayKey(new Date(now.getFullYear(), now.getMonth(), monday + i)); return { name, n: log.days[key] ?? 0, now: key === dayKey(now) }; }), most = Math.max(10, ...days.map(d => d.n));
    $("week").innerHTML = days.map(d => `<div role="img" aria-label="${d.name}: ${d.n}"${d.now ? ' class="now"' : ""}><b>${d.n || ""}</b><i>${d.n ? `<u style="height:${d.n / most * 100}%"></u>` : ""}</i><span>${d.name}</span></div>`).join("");
    const list = hard(); $("trouble").innerHTML = list.length ? chips(list.map(k => k.replace(/[+−×÷]/, op => ` ${sign(op)} `))) : `<p>${t.noTrouble}</p>`;
    $("practice").hidden = !list.length; $("practice").innerHTML = practicing ? STOP + t.practiceEnd : PLAY + t.practice;
  };
  $("stats-open").onclick = () => { drawStats(); show("stats"); };
  $("practice").onclick = () => { newRound(!practicing); $("stats").close(); };

  // ---- Beállítások
  const OPTIONS = { max: [10, 20, 50, 100, 200, 500, 1000, 10000], carry: ["any", "without", "with"], round: ["endless", "count", "time"], count: [10, 20, 50], minutes: [1, 2, 5], answer: ["type", "pick"], help: [1, 3, 0], lang: Object.keys(I18n.NAMES) };
  const SWITCHES = ["missing", "roundOnly", "auto", "sound"], LOOKS = ["day", "night", "paper", "sea"];
  const nameFor = (key, v) => (key === "lang" ? I18n.NAMES[v] : key === "max" ? v : typeof t[key] === "function" ? t[key](v) : t[key + "." + v]);
  const selects = [...document.querySelectorAll("select[data-key]")];
  // Minden szöveg az aktuális nyelven. A HTML-ben data-t és data-t-label jelöli, mi hova kerül.
  const drawTexts = () => {
    document.documentElement.lang = lang; document.title = t.title; document.querySelector("meta[name=description]").content = t.about;
    document.querySelectorAll("[data-t]").forEach(e => { e.textContent = t[e.dataset.t]; });
    document.querySelectorAll("[data-t-label]").forEach(e => e.setAttribute("aria-label", t[e.dataset.tLabel]));
    $("p-name").placeholder = t.name; $("p-name").setAttribute("aria-label", t.name);
    $("grades").innerHTML = [1, 2, 3, 4].map(n => `<button data-grade="${n}" aria-label="${t.grade(n)}">${n}</button>`).join("");
    $("ops").innerHTML = T.OPS.map(o => `<label class="line"><span><i>${sign(o)}</i>${t[o]}</span><input type="checkbox" role="switch" data-op="${o}"></label>`).join("");
    $("tables").innerHTML = Array.from({ length: 10 }, (_, i) => `<button data-table="${i + 1}" aria-label="${t.table(i + 1)}">${i + 1}</button>`).join("");
    $("looks").innerHTML = LOOKS.map(l => `<button data-pick-look="${l}"><i data-look="${l}"></i><span>${t["look." + l]}</span></button>`).join("");
  };
  const drawWho = () => { $("who").replaceChildren(face(me()), make("span", "", nameOf(me()))); $("who").setAttribute("aria-label", t.change(nameOf(me()))); };
  const drawSettings = () => {
    paint(); const on = (b, yes) => b.setAttribute("aria-pressed", yes), now = T.gradeOf(s);
    $("g-me").replaceChildren(face(me()), make("h3", "", nameOf(me()))); $("g-now").textContent = now ? t.grade(now) : `${t.gradeTitle}: ${t.custom}`;
    [...$("grades").children].forEach(b => on(b, +b.dataset.grade === now));
    $("ops").querySelectorAll("input").forEach(i => { i.checked = s.ops.includes(i.dataset.op); i.disabled = i.checked && s.ops.length === 1; });
    [...$("tables").children].forEach(b => on(b, s.tables.includes(+b.dataset.table)));
    [...$("looks").children].forEach(b => on(b, b.dataset.pickLook === s.look));
    selects.forEach(e => { const k = e.dataset.key, value = k === "lang" ? lang : s[k], list = OPTIONS[k].includes(value) ? OPTIONS[k] : [...OPTIONS[k], value].sort((a, b) => a - b), html = list.map(v => `<option value="${v}">${nameFor(k, v)}</option>`).join("");
      if (e.dataset.html !== html) { e.innerHTML = html; e.dataset.html = html; } e.value = value; });
    for (const k of SWITCHES) $(k).checked = s[k];
    $("round-line").hidden = s.max <= 100; $("auto").closest("label").hidden = s.answer === "pick";
    for (const [k, when] of [["count", "count"], ["minutes", "time"]]) document.querySelector(`[data-key=${k}]`).closest("label").hidden = s.round !== when;
    document.querySelectorAll("[data-for]").forEach(f => { f.hidden = !s.ops.some(o => f.dataset.for.includes(o)); });
    $("now-ops").textContent = s.ops.map(sign).join("  "); $("now-max").textContent = s.max; $("now-tables").textContent = T.tablesText(s.tables); $("now-round").textContent = t["round." + s.round]; $("now-answer").textContent = t["answer." + s.answer];
    $("wipe").hidden = JSON.stringify(log) === JSON.stringify(EMPTY());
  };
  // A megjelenés, a hang és a segítség menet közben is változhat, minden más új kört kezd
  const change = part => { const old = JSON.stringify(s), quiet = Object.keys(part).every(k => ["look", "sound", "help", "auto"].includes(k));
    s = T.clean({ ...s, ...part }); if (JSON.stringify(s) !== old) { save(keyFor("settings"), s); quiet ? draw() : newRound(); } drawSettings(); };
  const flip = (list, x) => (list.includes(x) ? (list.length > 1 ? list.filter(y => y !== x) : list) : [...list, x]);   // egy mindig marad
  const fold = open => document.querySelectorAll(".fold").forEach(b => { const on = b === open && b.getAttribute("aria-expanded") !== "true"; b.setAttribute("aria-expanded", on); b.nextElementSibling.hidden = !on; });

  $("open").onclick = () => { fold(null); drawSettings(); show("settings"); };
  $("settings").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (b.matches(".fold")) fold(b);
    else if (d.grade) change(T.grade(+d.grade));
    else if (d.table) change({ tables: flip(s.tables, +d.table) });
    else if (d.pickLook) change({ look: d.pickLook }); });
  $("settings").addEventListener("change", e => { const i = e.target, k = i.dataset.key;
    if (k === "lang") { lang = i.value; t = I18n.TEXTS[lang]; save("fejszamolo.lang", lang); drawTexts(); drawWho(); drawSettings(); draw(); }
    else if (k) change({ [k]: typeof T.DEFAULTS[k] === "number" ? +i.value : i.value });
    else if (i.dataset.op) change({ ops: flip(s.ops, i.dataset.op) });
    else if (SWITCHES.includes(i.id)) change({ [i.id]: i.checked }); });
  $("wipe").onclick = () => ask(t.wipeSure, t.wipe, () => { log = EMPTY(); saveLog(); run = null; newRound(); drawSettings(); });

  // ---- Profilválasztó
  const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 20.5l1.2-5L16 4.2a1.7 1.7 0 0 1 2.4 0l1.4 1.4a1.7 1.7 0 0 1 0 2.4L8.5 19.3z"/></svg>', CHECK = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M7 12.5l3.5 3.5 6.5-7.5"/></svg>';
  const face = p => { const i = make("i", "face"); i.style.background = p.color; i.innerHTML = Animals.art(animalOf(p)); return i; };
  const drawList = () => { $("p-new").hidden = who.list.length >= 12;
    $("p-list").replaceChildren(...who.list.map(p => { const mine = p.id === who.current, row = make("div", "card" + (mine ? " mine" : "")), go = make("button"), pen = make("button", "pen"), text = make("span");
      text.append(make("b", "", nameOf(p)), make("small", "", t.today(logOf(p.id).days[dayKey()] ?? 0))); go.append(face(p), text); if (mine) go.insertAdjacentHTML("beforeend", CHECK);
      go.setAttribute("aria-pressed", mine); go.onclick = () => { if (!mine) switchTo(p.id); $("profiles").close(); };
      pen.innerHTML = PEN; pen.setAttribute("aria-label", t.editOf(nameOf(p))); pen.onclick = () => edit(p); row.append(go, pen); return row; })); };
  const switchTo = id => { who.current = id; save("fejszamolo.profiles", who); s = T.clean(load(keyFor("settings"), null)); log = logOf(id); task = null; run = null; drawWho(); newRound(); };

  let draft, known;   // a szerkesztett profil másolata, és hogy megvan-e már a listában
  const drawForm = () => { const ready = known || $("p-name").value.trim(); $("p-save").disabled = !ready;
    $("p-face").replaceChildren(face(draft)); $("p-animals").style.setProperty("--back", draft.color);
    $("p-animals").innerHTML = Animals.LIST.map((a, i) => `<button type="button" data-animal="${a}" aria-label="${t.animals[i]}" aria-pressed="${a === animalOf(draft)}">${Animals.art(a)}</button>`).join("");
    $("p-colors").innerHTML = COLORS.map((c, i) => `<button type="button" data-color="${c}" aria-label="${t.colors[i]}" aria-pressed="${c === draft.color}" style="background:${c}">${c === draft.color ? OK : ""}</button>`).join(""); };
  const edit = p => { known = !!p; const free = (all, used) => all.find(x => !used.includes(x)) ?? all[0];
    draft = p ? { ...p } : { id: "p" + Date.now().toString(36), name: "", color: free(COLORS, who.list.map(q => q.color)), animal: free(Animals.LIST, who.list.map(animalOf)) };
    $("f-title").textContent = known ? t.edit : t.add; $("p-name").value = unnamed(draft) ? "" : draft.name; $("p-delete").hidden = !known || who.list.length < 2; drawForm(); show("person"); };
  $("p-form").addEventListener("click", e => { const b = e.target.closest("[data-animal], [data-color]"); if (!b) return; const kind = b.dataset.animal ? "animal" : "color", value = b.dataset[kind];
    if (kind === "color") draft.animal = animalOf(draft);   // a régi, állat nélküli profilnál a színcsere ne cserélje le az állatot
    draft[kind] = value; drawForm(); $("p-form").querySelector(`[data-${kind}="${value}"]`).focus(); });
  $("p-name").oninput = () => { $("p-save").disabled = !known && !$("p-name").value.trim(); };
  $("p-form").onsubmit = e => { e.preventDefault(); draft.name = $("p-name").value.trim(); if (!known && !draft.name) return;
    if (known) { Object.assign(who.list.find(p => p.id === draft.id), draft); save("fejszamolo.profiles", who); drawWho(); } else { who.list.push(draft); switchTo(draft.id); }
    drawList(); $("person").close(); };
  $("p-delete").onclick = () => ask(t.removeSure, t.remove, () => { const { id } = draft; who.list = who.list.filter(p => p.id !== id);
    if (id === who.current) switchTo(who.list[0].id); else save("fejszamolo.profiles", who);
    drop(keyFor("settings", id)); drop(keyFor("log", id)); drawList(); $("person").close(); });
  $("p-new").onclick = () => edit(null);
  $("who").onclick = () => { drawList(); show("profiles"); };

  // ---- Bevitel
  $("pad").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; b.dataset.pick ? choose(+b.dataset.pick) : press(b.dataset.press); });
  $("again").onclick = () => newRound();
  document.addEventListener("touchstart", () => {}, { passive: true });   // enélkül a Safari nem mutatja a gomb benyomását
  document.addEventListener("keydown", e => {
    if (document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey || s.answer === "pick") return;
    const key = /^[0-9]$/.test(e.key) ? e.key : e.key === "Enter" ? "ok" : e.key === "Backspace" ? "del" : null;
    if (!key || (key === "ok" && e.target.closest?.("button") && !$("pad").contains(e.target))) return;   // egy kijelölt gombon az Enter a gombé
    e.preventDefault(); if (!$("pad").contains(e.target)) document.activeElement?.blur(); press(key);
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); });   // éjfél után az új nap számai
  new ResizeObserver(() => { if (!round.over) drawTask(); }).observe($("stage"));
  document.fonts?.ready.then(() => { for (const k in widths) delete widths[k]; if (!round.over) drawTask(); });

  drawTexts(); drawWho(); newRound(); drawSettings();
}
