// A választható állatfigurák, 100 × 100-as rácson. Ugyanazok a rajzok, mint az iOS appban (App/AnimalArt.swift).
(function (root) {
  const LIST = ["cat", "dog", "bear", "rabbit", "fox", "panda", "frog", "owl"];   // a nevük a mentésbe kerül, ezért nem változhat

  const DARK = "#2b2230";
  const fill = (shape, color) => `<${shape} fill="${color}" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`;
  const circle = (x, y, r) => `circle cx="${x}" cy="${y}" r="${r}"`, ellipse = (x, y, rx, ry) => `ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"`;
  const rect = (x, y, w, h, r) => `rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"`, polygon = (...points) => `polygon points="${points.join(" ")}"`;
  const mirror = body => body + `<g transform="matrix(-1 0 0 1 100 0)">${body}</g>`;
  const both = (shape, color) => mirror(fill(shape, color)), oval = (x, y, rx, ry, color) => fill(ellipse(x, y, rx, ry), color);
  const stroke = (d, color, width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  const eyes = (x, y) => both(circle(x, y, 4), DARK) + [x, 100 - x].map(side => `<${circle(side - 1.5, y - 2, 1.8)} fill="#fff"/>`).join("");
  const mouth = y => stroke(`M41 ${y + 2}Q45.5 ${y + 9} 50 ${y + 2}Q54.5 ${y + 9} 59 ${y + 2}`, DARK, 3);

  const ART = {
    cat: () => both(polygon([20, 50], [20, 14], [48, 30]), "#f08a24") + both(polygon([26, 38], [26, 23], [39, 31]), "#ffc9b0") + oval(50, 56, 34, 29, "#f08a24")
      + [42, 50, 58].map(x => stroke(`M${x} 28V36`, "#b85c0e", 4)).join("") + oval(50, 67, 15, 11, "#ffe9d6") + eyes(36, 52) + fill(polygon([45, 60], [55, 60], [50, 66]), "#d9536f") + mouth(66)
      + [62, 69].map(y => mirror(stroke(`M26 ${y}L8 ${(y + (y - 65) * 0.8).toFixed(1)}`, "#b85c0e", 2.5))).join(""),
    dog: () => oval(50, 54, 32, 32, "#c98b52") + both(ellipse(19, 47, 11, 23), "#7a4a22") + oval(64, 45, 13, 14, "#f3ddc2") + oval(50, 68, 18, 14, "#f3ddc2")
      + eyes(37, 47) + oval(50, 61, 8, 6, DARK) + mouth(67) + fill(rect(45, 74, 10, 13, 5), "#f27a93"),
    bear: () => both(circle(24, 28, 14), "#8a5a34") + both(circle(24, 28, 7), "#d9a877") + oval(50, 55, 36, 33, "#8a5a34") + oval(50, 67, 17, 14, "#e3bc92") + eyes(36, 49) + oval(50, 61, 7, 5, DARK) + mouth(66),
    rabbit: () => both(ellipse(34.5, 27, 9.5, 25), "#edeaf2") + both(ellipse(34.5, 27, 4.5, 18), "#f7a8bc") + oval(50, 63, 31, 28, "#edeaf2") + eyes(38, 58) + both(circle(29, 69, 5), "#f9c3d0")
      + oval(50, 67, 5, 4, "#e0607f") + mouth(70) + fill(rect(46, 77, 8, 8, 2), "#fff"),
    fox: () => both(polygon([14, 48], [16, 10], [46, 30]), "#d9501e") + both(polygon([22, 36], [23, 21], [36, 30]), "#3a2320") + fill(polygon([12, 44], [30, 26], [70, 26], [88, 44], [72, 72], [50, 90], [28, 72]), "#eb6a2c")
      + both(polygon([13, 47], [40, 58], [50, 90], [28, 73]), "#fff3e6") + eyes(35, 50) + oval(50, 84, 7, 6, DARK),
    panda: () => both(circle(22, 27, 14), DARK) + oval(50, 55, 37, 33, "#fff") + both(ellipse(35, 50.5, 10, 12.5), DARK) + both(circle(36, 50, 5.5), "#fff") + both(circle(37, 51, 3), DARK) + oval(50, 66, 7, 5, DARK) + mouth(70),
    frog: () => both(circle(29, 29, 17), "#4fa83a") + oval(50, 58, 40, 30, "#4fa83a") + both(circle(29, 28, 11), "#fff") + both(circle(30, 29, 6), DARK) + both(circle(44, 52, 2), "#2f7020")
      + stroke("M24 63Q50 88 76 63", "#2f5a20", 5) + both(circle(20, 62, 5), "#9ed97c"),
    owl: () => both(polygon([16, 40], [16, 10], [44, 24]), "#6b4fa3") + oval(50, 54, 36, 37, "#7d5fbd") + oval(50, 74, 21, 16, "#d9ccf2") + both(circle(34, 45, 17), "#fff") + both(circle(36, 46, 9), "#ffb300")
      + both(circle(36, 46, 5.5), DARK) + fill(polygon([43, 54], [57, 54], [50, 67]), "#f58a1f"),
  };
  const art = name => `<svg viewBox="0 0 100 100" aria-hidden="true">${(ART[name] ?? ART.cat)()}</svg>`;

  const api = { LIST, art };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Animals = api;
})(typeof self !== "undefined" ? self : this);
