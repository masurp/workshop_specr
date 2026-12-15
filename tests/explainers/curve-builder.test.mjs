// Tests for explainers/curve-builder/curve.js (pure logic of the explainer
// "Build a specification curve"). Run from the repo root:
//   node --test tests/explainers/curve-builder.test.mjs
//
// Expected values are derived by hand from the small fixture below (the
// derivation is in the comment of each test), never from the code under test.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const C = require("../../explainers/curve-builder/curve.js");

// Six made-up specifications.
//      x  y  controls subsets estimate  p      class (by hand)
//  A   a  u  none     all      0.30    .001    pos
//  B   a  v  none     all     -0.20    .01     neg
//  C   b  u  age      all      0.10    .05     ns  (p exactly .05)
//  D   b  v  age      male     0       .001    ns  (estimate exactly 0)
//  E   a  u  age      male    -0.05    .40     ns
//  F   b  u  none     male     0.20    .049    pos
const mk = (id, x, y, controls, subsets, estimate, p) =>
  ({ id, x, y, controls, subsets, estimate, "conf.low": estimate - 0.1, "conf.high": estimate + 0.1, "p.value": p, n: 100 });
const A = mk("A", "a", "u", "none", "all", 0.30, 0.001);
const B = mk("B", "a", "v", "none", "all", -0.20, 0.01);
const Cc = mk("C", "b", "u", "age", "all", 0.10, 0.05);
const D = mk("D", "b", "v", "age", "male", 0, 0.001);
const E = mk("E", "a", "u", "age", "male", -0.05, 0.40);
const F = mk("F", "b", "u", "none", "male", 0.20, 0.049);
const FIX = [A, B, Cc, D, E, F];
const CHOICES = { x: ["a", "b"], y: ["u", "v"], controls: ["none", "age"], subsets: ["all", "male"] };
const ids = (specs) => specs.map((s) => s.id);

test("filter: all options on keeps all six specifications", () => {
  // Source: every row uses only options listed in CHOICES; counted by hand: 6.
  assert.deepEqual(ids(C.filterSpecs(FIX, C.allActive(CHOICES))), ["A", "B", "C", "D", "E", "F"]);
});

test("filter: switching off one option removes exactly the rows that use it", () => {
  // Source: hand count from the fixture table. Rows with x = b are C, D, F,
  // so A, B, E remain. Rows with subsets = male are D, E, F, so A, B, C remain.
  const noB = { ...C.allActive(CHOICES), x: ["a"] };
  assert.deepEqual(ids(C.filterSpecs(FIX, noB)), ["A", "B", "E"]);
  const noMale = { ...C.allActive(CHOICES), subsets: ["all"] };
  assert.deepEqual(ids(C.filterSpecs(FIX, noMale)), ["A", "B", "C"]);
});

test("filter: restrictions on several choices combine with AND", () => {
  // Source: hand count. x = a gives A, B, E; of these y = u holds for A and E.
  const act = { ...C.allActive(CHOICES), x: ["a"], y: ["u"] };
  assert.deepEqual(ids(C.filterSpecs(FIX, act)), ["A", "E"]);
  // x = a, y = v, controls = age: no row of the table has all three.
  assert.deepEqual(C.filterSpecs(FIX, { ...act, y: ["v"], controls: ["age"] }), []);
});

test("sort: ascending by estimate, input left untouched", () => {
  // Source: estimates ordered by hand: -0.20 (B), -0.05 (E), 0 (D), 0.10 (C), 0.20 (F), 0.30 (A).
  assert.deepEqual(ids(C.sortSpecs(FIX)), ["B", "E", "D", "C", "F", "A"]);
  assert.deepEqual(ids(FIX), ["A", "B", "C", "D", "E", "F"]);
});

test("sort: equal estimates keep their input order", () => {
  // Source: property of a stable sort; T1 and T2 tie at 0.1 and T1 comes first in the input.
  const t = [mk("T1", "a", "u", "none", "all", 0.1, 0.5), mk("Z", "a", "u", "none", "all", -1, 0.5),
             mk("T2", "a", "u", "none", "all", 0.1, 0.5)];
  assert.deepEqual(ids(C.sortSpecs(t)), ["Z", "T1", "T2"]);
});

test("median: odd and even counts, unsorted input, numeric order", () => {
  // Source: hand calculation.
  assert.equal(C.median([5, 1, 3]), 3);            // sorted 1 3 5, middle value
  assert.equal(C.median([4, 1, 3, 2]), 2.5);       // sorted 1 2 3 4, (2 + 3) / 2
  assert.equal(C.median([10, 9, 100]), 10);        // numeric order 9 10 100 (as text it would be 10 100 9)
  assert.equal(C.median([7]), 7);
  assert.equal(C.median([]), null);
});

test("classify: sign and significance, including the boundaries", () => {
  // Source: the rule stated in the brief and used by specr's plots:
  // significant if p < .05 (strictly), coloured by the sign of the estimate.
  assert.equal(C.classify(A), "pos");
  assert.equal(C.classify(B), "neg");
  assert.equal(C.classify(E), "ns");
  assert.equal(C.classify(Cc), "ns");   // p exactly .05 is not significant
  assert.equal(C.classify(F), "pos");   // p = .049, just below the threshold
  assert.equal(C.classify(D), "ns");    // estimate exactly 0 has no sign
  assert.equal(C.classify({ estimate: -0.3, "p.value": 0.05 }), "ns");
  assert.equal(C.classify({ estimate: -0.3, "p.value": 0.0499 }), "neg");
});

test("summarize: counts, median and shares of the six specifications", () => {
  // Source: hand count from the fixture table: pos = A, F (2); neg = B (1);
  // ns = C, D, E (3). Median of -0.20 -0.05 0 0.10 0.20 0.30 is (0 + 0.10) / 2 = 0.05.
  const s = C.summarize(FIX);
  assert.equal(s.n, 6);
  assert.equal(s.pos, 2); assert.equal(s.neg, 1); assert.equal(s.ns, 3);
  const tol = 1e-12;   // exact fractions, only binary floating point error
  assert.ok(Math.abs(s.median - 0.05) < tol);
  assert.ok(Math.abs(s.sharePos - 2 / 6) < tol);
  assert.ok(Math.abs(s.shareNeg - 1 / 6) < tol);
  assert.ok(Math.abs(s.shareNs - 3 / 6) < tol);
});

test("summarize: shares sum to 1 for every non-empty subset of the fixture", () => {
  // Source: invariant (the three classes partition the specifications).
  for (let mask = 1; mask < 64; mask++) {
    const sub = FIX.filter((_, i) => mask & (1 << i));
    const s = C.summarize(sub);
    assert.ok(Math.abs(s.sharePos + s.shareNeg + s.shareNs - 1) < 1e-12, "mask " + mask);
    assert.equal(s.pos + s.neg + s.ns, sub.length);
  }
});

test("empty selection: defined result and nothing displayed as NaN", () => {
  // Source: specification of the edge case: n 0, no median, shares 0, a dash on screen.
  const s = C.summarize([]);
  assert.deepEqual(s, { n: 0, median: null, neg: 0, ns: 0, pos: 0, shareNeg: 0, shareNs: 0, sharePos: 0 });
  assert.deepEqual(C.sortSpecs([]), []);
  const shown = [C.fmtNumber(s.median, 3), C.fmtShare(s.sharePos), C.fmtShare(s.shareNeg),
                 C.fmtShare(s.shareNs), C.fmtNumber(NaN, 3), C.fmtShare(NaN), C.fmtP(NaN)];
  assert.deepEqual(shown, ["–", "0%", "0%", "0%", "–", "–", "–"]);
});

test("formatting: decimals, minus sign, percent and p value", () => {
  // Source: hand-written strings. U+2212 is the typographic minus sign.
  assert.equal(C.fmtNumber(0.0588, 3), "0.059");
  assert.equal(C.fmtNumber(-0.1088, 3), "−0.109");
  assert.equal(C.fmtNumber(-0.0001, 3), "0.000");     // no negative zero
  assert.equal(C.fmtShare(2 / 3), "67%");
  assert.equal(C.fmtP(0.0021), ".002");
  assert.equal(C.fmtP(0.00004), "< .001");
});

test("toggle: switches an option off and on and keeps the order of the choices", () => {
  // Source: specification. Off removes the option, on puts it back in its listed place.
  const all = C.allActive(CHOICES);
  const off = C.toggleOption(all, CHOICES, "x", "a");
  assert.deepEqual(off.x, ["b"]);
  assert.deepEqual(off.y, ["u", "v"]);
  assert.deepEqual(all.x, ["a", "b"]);                // the input is not mutated
  assert.deepEqual(C.toggleOption(off, CHOICES, "x", "a").x, ["a", "b"]);
});

test("toggle: the last option of a choice cannot be switched off", () => {
  // Source: rule from the brief (at least one option per choice stays on).
  const one = { ...C.allActive(CHOICES), x: ["b"] };
  const after = C.toggleOption(one, CHOICES, "x", "b");
  assert.deepEqual(after.x, ["b"]);
  assert.equal(C.filterSpecs(FIX, after).length, 3);  // C, D, F still shown
});

const REAL = { x: ["sns_use", "tv_use", "internet_use"],
               y: ["depression", "life_satisfaction_r", "self_esteem"],
               controls: ["no covariates", "friend_satisfaction", "age", "friend_satisfaction + age"],
               subsets: ["all", "male", "female"] };

test("address: single choices, aliases, unknown values", () => {
  // Source: the documented meaning of the parameters, written out by hand.
  assert.deepEqual(C.stateFromQuery("?x=sns_use&y=depression", REAL),
    { ...REAL, x: ["sns_use"], y: ["depression"] });
  assert.deepEqual(C.stateFromQuery("?controls=none,both&subset=female&dark", REAL),
    { ...REAL, controls: ["no covariates", "friend_satisfaction + age"], subsets: ["female"] });
  assert.deepEqual(C.stateFromQuery("?controls=friend_satisfaction%20%2B%20age", REAL).controls,
    ["friend_satisfaction + age"]);
  // listed in the order of the choices, whatever the order in the address
  assert.deepEqual(C.stateFromQuery("?x=tv_use,sns_use", REAL).x, ["sns_use", "tv_use"]);
  // nothing valid for x: all of x stays on
  assert.deepEqual(C.stateFromQuery("?x=nonsense", REAL), REAL);
  assert.deepEqual(C.stateFromQuery("", REAL), REAL);
});

test("address: a preset is applied first and single choices override it", () => {
  // Source: preset definitions in the brief.
  assert.deepEqual(C.stateFromQuery("?preset=one", REAL),
    { x: ["sns_use"], y: ["depression"], controls: ["no covariates"], subsets: ["all"] });
  assert.deepEqual(C.stateFromQuery("?preset=one&subsets=male,female", REAL),
    { x: ["sns_use"], y: ["depression"], controls: ["no covariates"], subsets: ["male", "female"] });
  assert.equal(C.presetState("unknown", REAL), null);
});

test("yDomain: covers every interval, widened to the step, and includes zero", () => {
  // Source: hand calculation. Lowest bound -0.1088 goes down to -0.15, highest
  // 0.2059 up to 0.25; bounds that sit on a multiple of the step stay there.
  const near = (a, b) => Math.abs(a - b) < 1e-9;   // multiples of 0.05 in floating point
  const d1 = C.yDomain([{ "conf.low": -0.1088, "conf.high": 0.03 }, { "conf.low": 0.01, "conf.high": 0.2059 }], 0.05);
  assert.ok(near(d1[0], -0.15) && near(d1[1], 0.25), String(d1));
  const d2 = C.yDomain([{ "conf.low": -0.10, "conf.high": 0.20 }], 0.05);
  assert.ok(near(d2[0], -0.10) && near(d2[1], 0.20), String(d2));
  const d3 = C.yDomain([{ "conf.low": 0.12, "conf.high": 0.31 }], 0.05);   // all positive: starts at 0
  assert.ok(near(d3[0], 0) && near(d3[1], 0.35), String(d3));
});

test("end to end: the presets on the real data.js give the hand-derived counts", () => {
  // Source: the design. 3 x * 3 y * 4 control sets * 3 subsets = 108;
  // one x fixed: 3 * 4 * 3 = 36; one y fixed: 36; everything fixed: 1.
  const file = fileURLToPath(new URL("../../explainers/curve-builder/data.js", import.meta.url));
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(file, "utf8"), sandbox);
  const data = sandbox.window.MVA_CURVE;
  const count = (name) => C.filterSpecs(data.specs, C.presetState(name, data.choices)).length;
  assert.equal(count("all"), 108);
  assert.equal(count("sns"), 36);
  assert.equal(count("depression"), 36);
  assert.equal(count("one"), 1);
  const one = C.filterSpecs(data.specs, C.presetState("one", data.choices))[0];
  assert.deepEqual([one.x, one.y, one.controls, one.subsets], ["sns_use", "depression", "no covariates", "all"]);
  // the curve is in ascending order from end to end
  const est = C.sortSpecs(data.specs).map((s) => s.estimate);
  for (let i = 1; i < est.length; i++) assert.ok(est[i - 1] <= est[i]);
});
