# Fejszámoló

Fejszámolás-gyakorló gyerekeknek: összeadás, kivonás, szorzás és osztás. Helyes válasz után jön a következő feladat.

Állítható a számkör, a szorzótáblák, a tízesátlépés, a hiányzó tag, a kör hossza (végtelen, feladatszám, idő), a válaszadás módja, a segítség és a megjelenés. Az elrontott feladatok gyakrabban visszatérnek.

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

## Fájlok

| Fájl | Mi van benne |
| --- | --- |
| `tasks.js` | feladatok előállítása, beállítások alapértékei és a nehézségi szintek |
| `app.js` | játékmenet, rajzolás, mentés |
| `style.css` | kinézet, a három megjelenés színei felül |
| `fonts/` | Nunito betűtípus (SIL Open Font License) |
