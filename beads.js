// Tíz golyó egy dróton: helyük, sebességük és a koccanásaik. Az egység egy golyó átmérője. Node alatt is tesztelhető.
(function (root) {
  const COUNT = 10, LENGTH = 11.1, RATE = 120, WAVE = 0.9;
  const left = i => i + 0.5, right = i => LENGTH - (COUNT - i) + 0.5, all = [...Array(COUNT).keys()];

  // Nyugalmi helyzet: az első `on` golyó bal oldalon, a többi jobb oldalon
  const rest = on => all.map(i => (i < on ? left(i) : right(i)));

  // Egy kis időlépés. A visszatérési érték a legerősebb koccanás sebessége.
  function step(x, v, dt, pull) {
    const bounce = 0.35; let hit = 0;
    for (const i of all) {
      v[i] += pull[i] * dt; x[i] += v[i] * dt;
      const lo = left(i), hi = right(i);   // a már helyén álló golyók falként viselkednek
      if ((x[i] <= lo && v[i] < 0) || (x[i] >= hi && v[i] > 0)) { hit = Math.max(hit, Math.abs(v[i])); v[i] = Math.abs(v[i]) > 2 ? -bounce * v[i] : 0; }
      x[i] = Math.min(hi, Math.max(lo, x[i]));
    }
    for (let i = 0; i < COUNT - 1; i++) if (x[i + 1] - x[i] < 1 && v[i] > v[i + 1]) {
      const mean = (v[i] + v[i + 1]) / 2, speed = v[i] - v[i + 1];
      hit = Math.max(hit, speed); v[i] = mean - bounce * speed / 2; v[i + 1] = mean + bounce * speed / 2;
    }
    for (let i = 1; i < COUNT; i++) x[i] = Math.max(x[i], x[i - 1] + 1);
    for (let i = COUNT - 2; i >= 0; i--) x[i] = Math.min(x[i], x[i + 1] - 1);
    return hit;
  }

  // Egy gurulás előre kiszámolva: a képkockák és a koccanások ideje
  function run(from, on, wave = false) {
    const goal = rest(on), moving = all.filter(i => Math.abs(from[i] - goal[i]) > 0.01);
    // Az elöl gurulók kicsit gyorsabbak, így egymás után koccannak a helyükre
    const pull = all.map(i => (i < on ? -46 : 46) * (1 - 0.05 * moving.filter(k => (i < on ? k < i : k > i && k >= on)).length));
    const x = [...from], v = Array(COUNT).fill(0), frames = [[...x]], hits = [];
    while (frames.length < 1.5 * RATE) {
      const hit = Math.max(step(x, v, 0.5 / RATE, pull), step(x, v, 0.5 / RATE, pull)), time = frames.length / RATE, last = hits[hits.length - 1];
      frames.push([...x]);
      if (hit > 2.5) { const strength = Math.min(1, hit / 10); if (last && time - last.time < 0.045) last.strength = Math.max(last.strength, strength); else hits.push({ time, strength }); }
      if (x.every((n, i) => Math.abs(n - goal[i]) < 0.002) && v.every(n => Math.abs(n) < 0.5)) break;
    }
    frames.push(goal);
    const rolling = (frames.length - 1) / RATE;
    return {
      frames, hits, rolling, duration: rolling + (wave ? WAVE : 0),
      at: time => frames[Math.min(frames.length - 1, Math.max(0, Math.floor(time * RATE)))],
      // Mennyire emelkedik meg a drót az adott helyen (0...1), amikor tízesnél végigfut rajta a hullám
      lift(place, time) { const t = (time - rolling) / WAVE, width = 2.4; if (!wave || t <= 0 || t >= 1) return 0;
        const far = Math.abs(place - (-width + t * (LENGTH + 2 * width))) / width; return far < 1 ? Math.cos(far * Math.PI / 2) ** 2 : 0; },
    };
  }

  const api = { COUNT, LENGTH, rest, run };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Beads = api;
})(typeof self !== "undefined" ? self : this);
