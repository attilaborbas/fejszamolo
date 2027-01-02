// Futtatás: node --test
const test = require("node:test"), assert = require("node:assert"), T = require("../tasks.js");
const many = (s, f, n = 4000) => { let last = ""; for (let i = 0; i < n; i++) { const t = T.next(s, {}, last); f(t, last); last = t.key; } };

for (const max of [5, 10, 20, 100, 1000]) for (const carry of ["any", "without", "with"]) for (const missing of [false, true])
  test(`helyes feladatok: max ${max}, átlépés ${carry}, hiányzó tag ${missing}`, () => {
    const s = T.clean({ ops: T.OPS, max, carry, missing });
    many(s, (t, last) => {
      assert.equal(T.solve(t.a, t.op, t.b), t.c);
      assert.equal(t.answer, t[t.hide]);
      assert.ok(Number.isInteger(t.answer) && t.answer > 0 && t.answer <= 1000);
      assert.ok(T.fits(t, s, false), t.key);
      assert.notEqual(t.key, last);
      assert.equal(new Set(t.choices).size, 4);
      assert.ok(t.choices.includes(t.answer));
      if (max >= 10 && "+−".includes(t.op) && carry !== "any") assert.equal(T.carries(t.a, t.op, t.b), carry === "with", t.key);
    });
  });

test("tízesátlépés felismerése", () => {
  for (const [a, op, b, want] of [[8, "+", 5, true], [12, "+", 5, false], [90, "+", 20, true], [13, "−", 5, true], [18, "−", 5, false], [100, "−", 1, true]])
    assert.equal(T.carries(a, op, b), want, a + op + b);
});

test("csak a kiválasztott szorzótábla jön", () => {
  many(T.clean({ ops: ["×", "÷"], tables: [7] }), t => assert.ok(t.op === "×" ? t.a === 7 || t.b === 7 : t.b === 7, t.key));
});

test("az elrontott feladat gyakrabban visszatér", () => {
  let n = 0; for (let i = 0; i < 4000; i++) if (T.next(T.clean({}), { "7×8": 1 }).key === "7×8") n++;
  assert.ok(n > 900, String(n));
});

test("hibás mentett beállítás is használható lesz", () => {
  for (const raw of [null, 3, "x", { ops: [], tables: "no", max: "abc", round: 7 }, { max: 99999, count: -3 }]) { const s = T.clean(raw); assert.ok(s.ops.length && s.tables.length && s.max >= 5 && s.max <= 10000 && s.count >= 5); }
});

test("osztályok: felismerhetők, és a kerettanterv szerinti feladatokat adnak", () => {
  for (const n of [1, 2, 3, 4]) { const s = T.clean({ ...T.grade(n), look: "sea" }); assert.equal(T.gradeOf(s), n); assert.equal(T.gradeOf(T.clean({ ...s, carry: "with" })), null);
    many(s, t => { assert.ok(s.ops.includes(t.op) && Math.max(t.a, t.b, t.c) <= [20, 100, 1000, 10000][n - 1], t.key); assert.equal(new Set(t.choices).size, 4); assert.ok(t.choices.includes(t.answer));
      const top = Math.max(t.a, t.c), unit = top <= 100 ? 1 : top <= 1000 ? 10 : 100; if ("+−".includes(t.op)) assert.ok(t.a % unit === 0 && t.b % unit === 0, t.key); }); }
  assert.equal(T.gradeOf(T.clean(null)), null);
});

test("gyakorlás csak a nehéz feladatokból", () => {
  assert.equal(T.practice({}), null); assert.equal(T.practice({ "7×8": 1 }, "7×8").key, "7×8");
  const trouble = { "7×8": 2, "13−8": 1, "42÷6": 1 }, seen = new Set(); let last = "";
  for (let i = 0; i < 200; i++) { const t = T.practice(trouble, last); assert.notEqual(t.key, last); assert.ok(t.choices.includes(t.answer)); seen.add(last = t.key); }
  assert.deepEqual([...seen].sort(), Object.keys(trouble).sort());
});

test("a szorzótáblák rövid felirata", () => {
  assert.equal(T.tablesText([2, 3, 4]), "2–4"); assert.equal(T.tablesText([2, 5, 10]), "2, 5, 10"); assert.equal(T.tablesText([9]), "9");
});
