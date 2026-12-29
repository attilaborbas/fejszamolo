const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), { NAMES, TEXTS, detect } = require("../i18n.js");

test("minden nyelvben ugyanazok a szövegek vannak meg", () => {
  assert.deepEqual(Object.keys(NAMES), Object.keys(TEXTS));
  for (const [lang, t] of Object.entries(TEXTS)) for (const [key, want] of Object.entries(TEXTS.hu)) {
    assert.equal(typeof t[key], typeof want, `${lang}.${key}`);
    if (Array.isArray(want)) assert.equal(t[key].length, want.length, `${lang}.${key}`);
    assert.equal(Object.keys(t).length, Object.keys(TEXTS.hu).length, lang);
  }
});

test("az oldal minden szövegkulcsa létezik", () => {
  const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  for (const [, key] of html.matchAll(/data-t(?:-label)?="([^"]+)"/g)) assert.equal(typeof TEXTS.hu[key], "string", key);
});

test("nyelvfelismerés", () => {
  assert.equal(detect(["de-AT", "en"]), "de"); assert.equal(detect(["fr-FR", "es-MX"]), "es"); assert.equal(detect(["ja"]), "en"); assert.equal(detect(undefined), "en");
});
