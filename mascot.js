// A hernyó. Minden tizedik jó válasz után nő egy szelvényt, ötvennél pillangó lesz belőle, másnap újra kis hernyóként indul.
(function (root) {
  const DARK = "#23331c", GREENS = ["#5fb63f", "#8ed14a"], SHADE = "#3f8a2b";
  const FACES = {
    think: '<circle class="eye" cx="-9" cy="-3" r="9"/><circle class="eye" cx="14" cy="-3" r="9"/><circle cx="-6" cy="-5" r="4.5"/><circle cx="17" cy="-5" r="4.5"/><path d="M-1 14q5 4 10 0"/>',
    happy: '<path d="M-17-2q8-10 16 0M7-2q8-10 16 0"/><path class="mouth" d="M-9 9q12 5 24 0q-2 15-12 15t-12-15z"/>',
    kind: '<circle class="eye" cx="-9" cy="-3" r="9"/><circle class="eye" cx="14" cy="-3" r="9"/><circle cx="-8" cy="-1" r="4.5"/><circle cx="15" cy="-1" r="4.5"/><path d="M-19-15l12-3M24-15l-12-3"/><path d="M-5 13q8 7 16 0"/>',
  };
  const head = (x, y, mood) => `<g class="head" transform="translate(${x} ${y})"><path d="M-10-27q-2-12-12-15M10-28q2-12 12-15" fill="none" stroke="${SHADE}" stroke-width="4" stroke-linecap="round"/><circle cx="-23" cy="-43" r="5" fill="#ff7a2f"/><circle cx="23" cy="-44" r="5" fill="#ff7a2f"/>
    <circle r="31" fill="${GREENS[1]}"/><path d="M-30 8a31 31 0 0 0 60 0a34 26 0 0 1-60 0z" fill="${GREENS[0]}" opacity=".55"/><circle cx="-19" cy="11" r="5" fill="#ff9b8e"/><circle cx="25" cy="11" r="5" fill="#ff9b8e"/><g class="face">${FACES[mood]}</g></g>`;

  // solved: a mai jó válaszok száma, mood: think | happy | kind
  function draw(solved, mood) {
    if (solved >= 50) return `<svg viewBox="0 0 170 120" aria-hidden="true"><g class="wings"><g stroke="#fff" stroke-width="3"><ellipse cx="42" cy="44" rx="38" ry="34" fill="#c04ddb" transform="rotate(18 42 44)"/><ellipse cx="128" cy="44" rx="38" ry="34" fill="#c04ddb" transform="rotate(-18 128 44)"/><circle cx="52" cy="90" r="23" fill="#ff8ac2"/><circle cx="118" cy="90" r="23" fill="#ff8ac2"/></g><circle cx="38" cy="42" r="14" fill="#ffd65c"/><circle cx="132" cy="42" r="14" fill="#ffd65c"/></g><rect x="75" y="70" width="20" height="46" rx="10" fill="${GREENS[0]}"/><g transform="translate(20.4 14) scale(.76)">${head(82, 48, mood)}</g></svg>`;
    const n = 2 + Math.floor(solved / 10), step = 23, w = 64 + n * step + 8;
    const parts = Array.from({ length: n }, (_, i) => { const x = 25 + i * step, y = 88 - (i % 2 ? 9 : 0); return `<g class="seg" style="animation-delay:${(n - i) * 50}ms"><path d="M${x - 7} ${y + 16}v12M${x + 7} ${y + 16}v12" stroke="${SHADE}" stroke-width="6" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="21" fill="${GREENS[(n - i) % 2 ? 0 : 1]}"/><ellipse cx="${x - 5}" cy="${y - 9}" rx="7" ry="4" fill="#fff" opacity=".35"/></g>`; }).join("");
    return `<svg viewBox="0 0 ${w} 120" aria-hidden="true">${parts}${head(w - 38, 70, mood)}</svg>`;
  }
  root.Mascot = { draw };
})(self);
