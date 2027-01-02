const test = require("node:test"), assert = require("node:assert"), S = require("../stickers.js"), { TEXTS } = require("../i18n.js");
const log = part => ({ days: {}, trouble: {}, row: 0, best: 0, total: 0, ops: {}, tables: {}, stickers: {}, ...part }), at = { today: 0, streak: 0, perfect: false };

test("üres naplóra nem jár matrica", () => assert.deepEqual(S.fresh(log(), at), []));
test("egy matrica csak egyszer jár", () => {
  const l = log({ total: 100 }), ids = S.fresh(l, at).map(s => s.id); assert.deepEqual(ids, ["first", "total50", "total100"]);
  ids.forEach(id => { l.stickers[id] = "x"; }); assert.deepEqual(S.fresh(l, at), []);
});
test("a szorzótábla csak elsőre jó válasznál számít", () => {
  const l = log(); S.count(l, { a: 7, op: "×", b: 7 }, true); S.count(l, { a: 7, op: "×", b: 8 }, false); S.count(l, { a: 56, op: "÷", b: 7 }, true); S.count(l, { a: 7, op: "+", b: 1 }, true);
  assert.deepEqual(l.tables, { 7: 2 }); assert.equal(l.total, 4); assert.deepEqual(l.ops, { "×": 2, "÷": 1, "+": 1 });
});
test("egymást követő napok, hónapforduló és óraátállítás", () => {
  assert.equal(S.dayStreak({ "2026-10-31": 1, "2026-11-01": 2, "2026-11-02": 1 }, new Date(2026, 10, 2, 9)), 3);
  assert.equal(S.dayStreak({ "2026-10-24": 1, "2026-10-25": 1, "2026-10-26": 1 }, new Date(2026, 9, 26, 0, 5)), 3);
  assert.equal(S.dayStreak({ "2026-11-01": 2 }, new Date(2026, 10, 3)), 0);
});
test("minden matricának van neve, leírása és rajza minden nyelven", () => {
  assert.equal(new Set(S.LIST.map(s => s.id)).size, S.LIST.length);
  for (const t of Object.values(TEXTS)) for (const s of S.LIST) { assert.ok(!/undefined/.test(t.sticker[s.kind](s, t[s.op]))); assert.ok(t.stickerHow[s.kind]); assert.match(S.art(s), /^<svg.*<\/svg>$/); }
});
test("a következő matrica a legközelebbi, és az egymás utániaknál a mostani sorozat számít", () => {
  const by = id => S.LIST.find(s => s.id === id), l = log({ total: 45, row: 6, best: 24, stickers: { first: "x" } });
  assert.equal(S.next(l, at).id, "total50"); l.row = 24; l.stickers.row10 = "x"; assert.equal(S.next(l, at).id, "row25");
  l.row = 0; assert.equal(S.progress(by("row25"), l, at), 0); assert.ok(S.fresh(log({ best: 12 }), at).some(s => s.id === "row10"));
  for (const s of S.LIST) l.stickers[s.id] = "x"; assert.equal(S.next(l, at), null);
});
