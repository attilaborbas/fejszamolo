const test = require("node:test"), assert = require("node:assert"), B = require("../beads.js"), A = require("../animals.js"), { TEXTS } = require("../i18n.js");

test("a golyók a helyükre gurulnak, és nem érnek egymásba", () => {
  for (let from = 0; from <= 10; from++) for (let to = 0; to <= 10; to++) if (from !== to) {
    const run = B.run(B.rest(from), to), last = run.frames.at(-2); assert.deepEqual(run.frames.at(-1), B.rest(to)); assert.ok(run.hits.length && run.rolling < 1.2, `${from}-${to}`);
    last.forEach((x, i) => assert.ok(Math.abs(x - B.rest(to)[i]) < 0.01));   // a végén nem ugrik
    for (const x of run.frames) { for (let i = 1; i < 10; i++) assert.ok(x[i] - x[i - 1] > 1 - 1e-6); assert.ok(x[0] > 0.5 - 1e-6 && x[9] < B.LENGTH - 0.5 + 1e-6); }
  }
});
test("menet közben is irányt válthatnak, tízesnél hullámzik a drót", () => {
  const run = B.run(B.run(B.rest(8), 9).at(0.1), 10, true); assert.deepEqual(run.frames.at(-1), B.rest(10)); assert.equal(run.lift(5, 0), 0); assert.ok(run.lift(B.LENGTH / 2, run.rolling + 0.45) > 0.9);
});
test("minden állatnak van rajza és neve", () => {
  for (const a of A.LIST) assert.match(A.art(a), /^<svg.*<\/svg>$/); assert.equal(new Set(A.LIST.map(A.art)).size, 8);
  for (const t of Object.values(TEXTS)) assert.equal(t.animals.length, A.LIST.length);
});
