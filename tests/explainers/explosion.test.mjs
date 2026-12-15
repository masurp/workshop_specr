// Tests for explainers/explosion/count.js.
// Run: node --test tests/explainers/explosion.test.mjs
//
// Expected values come from hand arithmetic, from Del Giudice & Gangestad
// (2021), and from specr 1.1.0 itself (calls quoted below). None of them was
// produced by count.js.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const X = require("../../explainers/explosion/count.js");

test("five binary decisions give 32 specifications, one of them justified", () => {
  // Del Giudice & Gangestad (2021): "Five binary decisions expand the
  // multiverse by 32 times ... justified choices represent only 3%".
  const d = [2, 2, 2, 2, 2];
  assert.equal(X.total(d), 32);        // 2*2*2*2*2
  assert.equal(X.justified(d), 1);
  assert.equal(X.share(d), 0.03125);   // 1/32, exact in binary
  assert.equal(X.formatShare(X.share(d)), "3.1%");
});

test("a single binary decision doubles the number of specifications", () => {
  assert.equal(X.total([]), 1);        // one analysis without any decision
  assert.equal(X.total([2]), 2);
  assert.equal(X.total([3, 2]), 6);    // 3*2
  assert.equal(X.total([6, 6, 6, 6, 6, 6, 6, 6]), 1679616);  // 6^8 = 36^4 = 1296^2
});

test("an empty list of decisions is a single justified analysis", () => {
  assert.equal(X.total([]), 1);
  assert.equal(X.justified([]), 1);
  assert.equal(X.share([]), 1);
});

test("decisions marked as equivalent multiply the justified specifications", () => {
  // Hand arithmetic: 4 * 3 * 2 = 24 specifications. Only the middle decision
  // (3 options) is arbitrary: 3 justified, share 3/24 = 0.125.
  const d = [{ options: 4, equivalent: false }, { options: 3, equivalent: true }, { options: 2, equivalent: false }];
  assert.equal(X.total(d), 24);
  assert.equal(X.justified(d), 3);
  assert.equal(X.share(d), 0.125);
  // Two arbitrary decisions: 4 * 2 = 8 justified of 24.
  d[0].equivalent = true; d[1].equivalent = false; d[2].equivalent = true;
  assert.equal(X.justified(d), 8);
  // All arbitrary: every specification is justified.
  d[1].equivalent = true;
  assert.equal(X.justified(d), 24);
  assert.equal(X.share(d), 1);
  // Only a literal true marks a decision; plain numbers are never equivalent.
  assert.equal(X.justified([4, { options: 3, equivalent: "no" }, { options: 2 }]), 1);
});

test("the specr setups have the sizes specr reports", () => {
  // R 4.4, specr 1.1.0, nrow(setup(...)$specs):
  // setup(data = example_data, x = c("x1","x2","x3","x4"), y = c("y1","y2","y3","y4"), model = "lm")  -> 16
  // ... , controls = "c1"                                                                        -> 32
  // ... , model = c("lm","glm"), controls = c("c1","c2","c3","c4")                               -> 512
  // ... , additionally subsets = list(group1 = c("young","middle","old"))                        -> 2048
  assert.equal(X.total(X.PRESETS.xy), 16);
  assert.equal(X.total(X.PRESETS.control), 32);
  assert.equal(X.total(X.PRESETS.models), 512);
  assert.equal(X.total(X.PRESETS.subsets), 2048);
  assert.equal(X.total(X.PRESETS.five), 32);
  // Hand arithmetic: 1/2048 = 0.00048828125 = 0.049% to two significant digits.
  assert.equal(X.share(X.PRESETS.subsets), 1 / 2048);
  assert.equal(X.formatShare(1 / 2048), "0.049%");
  assert.ok(Object.values(X.PRESETS).every((p) => p.length <= 8));   // the tool holds eight decisions
});

test("isJustified marks exactly the justified specifications", () => {
  // Hand enumeration for 2 x 3 with no arbitrary decision: indices 0..5 are
  // (0,0) (0,1) (0,2) (1,0) (1,1) (1,2); only (0,0) uses first options only.
  const plain = [2, 3];
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => X.isJustified(plain, i)), [true, false, false, false, false, false]);
  // Second decision arbitrary: (0,0) (0,1) (0,2) are justified.
  const second = [2, { options: 3, equivalent: true }];
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => X.isJustified(second, i)), [true, true, true, false, false, false]);
  // First decision arbitrary: (0,0) and (1,0), which are indices 0 and 3.
  const first = [{ options: 2, equivalent: true }, 3];
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => X.isJustified(first, i)), [true, false, false, true, false, false]);
  // Invariant: the marked dots add up to justified().
  const d = [{ options: 4, equivalent: true }, 3, { options: 5, equivalent: true }, 2];
  let count = 0;
  for (let i = 0; i < 120; i++) if (X.isJustified(d, i)) count++;
  assert.equal(count, 20);   // 4 * 5
  assert.throws(() => X.isJustified(plain, 6), { name: "RangeError", message: /index must be an integer from 0 to 5/ });
  assert.throws(() => X.isJustified(plain, -1), { name: "RangeError" });
  assert.throws(() => X.isJustified(plain, 1.5), { name: "RangeError" });
});

test("formatShare writes percentages with sensible precision", () => {
  // Hand arithmetic.
  assert.equal(X.formatShare(1), "100%");
  assert.equal(X.formatShare(0.5), "50%");
  assert.equal(X.formatShare(0.125), "12.5%");
  assert.equal(X.formatShare(1 / 16), "6.3%");            // 6.25% rounded half up
  assert.equal(X.formatShare(1 / 512), "0.2%");           // 0.1953% to two significant digits
  assert.equal(X.formatShare(1 / 1679616), "less than 0.001%");   // 0.00006%
  assert.equal(X.formatShare(0), "0%");
  assert.throws(() => X.formatShare(1.2), { name: "RangeError", message: /between 0 and 1/ });
  assert.throws(() => X.formatShare(NaN), { name: "RangeError" });
  assert.throws(() => X.formatShare("0.5"), { name: "RangeError" });
});

test("invalid numbers of options are rejected with a RangeError", () => {
  const msg = /number of options must be a positive integer/;
  assert.throws(() => X.total([2, 0]), { name: "RangeError", message: msg });
  assert.throws(() => X.total([2.5]), { name: "RangeError", message: msg });
  assert.throws(() => X.total([-2]), { name: "RangeError", message: msg });
  assert.throws(() => X.total([NaN]), { name: "RangeError", message: msg });
  assert.throws(() => X.total(["3"]), { name: "RangeError", message: msg });
  assert.throws(() => X.total([{ options: 0, equivalent: true }]), { name: "RangeError", message: msg });
  assert.throws(() => X.justified([2, null]), { name: "RangeError", message: msg });
  assert.throws(() => X.share([Infinity]), { name: "RangeError", message: msg });
  assert.throws(() => X.total([2, 0]), { message: /Decision 2/ });   // names the offending decision
  assert.throws(() => X.total(5), { name: "TypeError", message: /must be an array/ });
  assert.throws(() => X.total(undefined), { name: "TypeError" });
});
