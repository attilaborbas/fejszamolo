# Fejszámoló

Fejszámolás-gyakorló gyerekeknek: összeadás, kivonás, szorzás és osztás. Helyes válasz után jön a következő feladat.

A kinézete és a működése az iOS appot követi: ugyanazok a színek, állatfigurák, matricák, osztályok és guruló golyók. Osztály szerint egy gombbal beállítható, de a számkör, a szorzótáblák, a tízesátlépés, a hiányzó tag, a kör hossza, a válaszadás módja, a segítség és a megjelenés külön is állítható. Az elrontott feladatok gyakrabban visszatérnek, és az Eredmények lapról külön is gyakorolhatók. Egy eszközön több gyereknek is lehet profilja, külön beállításokkal és eredményekkel.

A felület magyarul, angolul, németül és spanyolul használható. Első megnyitáskor a böngésző nyelvét követi, utána a Beállításokban váltható.

Statikus oldal: nincs build, nincs függőség, nincs külső kérés. A beállítások és az eredmények csak az adott böngészőben tárolódnak (`localStorage`).

## Futtatás

Nyisd meg az `index.html` fájlt, vagy:

```sh
python3 -m http.server 8000
```

## Tesztek

```sh
node --test
```

## Hosztolás

- **GitHub Pages:** Settings → Pages → Deploy from a branch → `main`, `/ (root)`.
- **Netlify, Vercel, Cloudflare Pages:** build parancs nélkül, a kimeneti mappa a gyökér.

A `style.css` vagy bármelyik `.js` módosításakor emeld a `?v=` számot az `index.html`-ben, hogy a böngészők az új fájlt töltsék le.

## Fájlok

| Fájl | Mi van benne |
| --- | --- |
| `tasks.js` | feladatok előállítása, a beállítások alapértékei és az osztályok |
| `i18n.js` | a felület szövegei nyelvenként |
| `stickers.js` | a matricák feltételei és rajzai |
| `animals.js` | a választható állatfigurák rajzai |
| `beads.js` | a golyósor mozgása és koccanásai |
| `app.js` | játékmenet, rajzolás, mentés |
| `style.css` | kinézet, a négy megjelenés színei felül |
| `fonts/` | Nunito betűtípus (SIL Open Font License); Apple eszközön a rendszer kerekített betűje jelenik meg |
