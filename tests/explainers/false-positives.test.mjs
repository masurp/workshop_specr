// Tests for explainers/false-positives/sim.js.
// Run: node --test tests/explainers/false-positives.test.mjs
//
// Expected values come from R 4.4 (pt, pf, pbeta, t.test, lm), from hand
// arithmetic, or from Simmons, Nelson & Simonsohn (2011), Table 1. None of
// them was produced by sim.js. The R call is given next to each value.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const S = require("../../explainers/false-positives/sim.js");

function close(actual, expected, tol, msg) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${msg || "value"}: got ${actual}, expected ${expected} (tolerance ${tol})`);
}
// R prints 15 significant digits; 1e-10 is far above the rounding of the
// printed value and far below any error that would matter.
const TOL = 1e-10;

test("two-sided t tail probability equals R's 2 * pt(-|t|, df)", () => {
  close(S.tTailTwoSided(2.5, 10), 0.0314468442366088, TOL);      // 2*pt(-2.5, 10)
  close(S.tTailTwoSided(-2.5, 10), 0.0314468442366088, TOL);     // symmetric in t
  close(S.tTailTwoSided(0.3, 38), 0.765812177987807, TOL);       // 2*pt(-0.3, 38)
  close(S.tTailTwoSided(2.024394164, 38), 0.0499999999905297, TOL); // 2*pt(-2.024394164, 38)
  close(S.tTailTwoSided(12, 3), 0.00124501580078934, TOL);       // 2*pt(-12, 3)
  close(S.tTailTwoSided(1, 1), 0.5, TOL);                        // 2*pt(-1, 1), Cauchy
  assert.equal(S.tTailTwoSided(0, 5), 1);                        // P(|T| >= 0) = 1
});

test("F tail probability equals R's pf(f, df1, df2, lower.tail = FALSE)", () => {
  close(S.fTail(4.2, 1, 38), 0.0473731959592631, TOL);   // pf(4.2, 1, 38, lower.tail=FALSE)
  close(S.fTail(3.1, 2, 57), 0.0527225801386773, TOL);   // pf(3.1, 2, 57, lower.tail=FALSE)
  close(S.fTail(0.5, 5, 7), 0.768584329727916, TOL);     // pf(0.5, 5, 7, lower.tail=FALSE)
  close(S.fTail(25, 3, 4), 0.0047250062426942, TOL);     // pf(25, 3, 4, lower.tail=FALSE)
  close(S.fTail(6.25, 1, 10), 0.0314468442366088, TOL);  // pf(6.25, 1, 10, lower.tail=FALSE) = 2*pt(-2.5, 10)
  assert.equal(S.fTail(0, 2, 9), 1);                     // P(F >= 0) = 1
});

test("regularized incomplete beta equals R's pbeta and its limits", () => {
  close(S.regIncBeta(0.3, 2.5, 0.5), 0.0189271240719456, TOL); // pbeta(0.3, 2.5, 0.5)
  close(S.regIncBeta(0.9, 19, 0.5), 0.0468203507664304, TOL);  // pbeta(0.9, 19, 0.5)
  close(S.regIncBeta(0.25, 1, 1), 0.25, 1e-14);                // Beta(1,1) is uniform: I_x = x
  assert.equal(S.regIncBeta(0, 2, 3), 0);
  assert.equal(S.regIncBeta(1, 2, 3), 1);
});

test("two-sample t-test equals R's t.test(x, y, var.equal = TRUE)", () => {
  // x <- c(4.1, 5.3, 6.0, 5.5, 4.8); y <- c(6.2, 7.1, 5.9, 8.0, 7.4, 6.6)
  // tt <- t.test(x, y, var.equal = TRUE); c(tt$statistic, tt$parameter, tt$p.value)
  const r = S.tTestTwoSample([4.1, 5.3, 6.0, 5.5, 4.8], [6.2, 7.1, 5.9, 8.0, 7.4, 6.6]);
  close(r.t, -3.76395886069046, TOL, "t");
  assert.equal(r.df, 9);
  close(r.p, 0.00445773650645847, TOL, "p");
});

// d <- data.frame(y = c(2.1, 3.4, 1.9, 4.2, 3.3, 5.1, 4.8, 3.9, 6.0, 5.2),
//                 cond = c(-1,-1,-1,-1,-1, 1, 1, 1, 1, 1),
//                 g = c(0, 1, 0, 1, 1, 0, 1, 0, 0, 1))
const Y = [2.1, 3.4, 1.9, 4.2, 3.3, 5.1, 4.8, 3.9, 6.0, 5.2];
const COND = [-1, -1, -1, -1, -1, 1, 1, 1, 1, 1];
const G = [0, 1, 0, 1, 1, 0, 1, 0, 0, 1];
const ONES = Y.map(() => 1);

test("OLS with a covariate equals R's lm(y ~ cond + g)", () => {
  // coef(summary(lm(y ~ cond + g, d))); sum(resid(lm(y ~ cond + g, d))^2)
  const m = S.ols([ONES, COND, G], Y);
  [3.581666666666666, 1.091666666666667, 0.816666666666667].forEach((v, i) => close(m.coef[i], v, TOL, "coef " + i));
  [0.358534827070150, 0.256096305050107, 0.512192610100214].forEach((v, i) => close(m.se[i], v, TOL, "se " + i));
  [9.98973153022562, 4.26271931745784, 1.59445226378194].forEach((v, i) => close(m.t[i], v, 1e-9, "t " + i));
  [2.15395855274655e-05, 3.73404318336544e-03, 1.54864161444419e-01].forEach((v, i) => close(m.p[i], v, TOL, "p " + i));
  close(m.rss, 4.40733333333333, TOL, "rss");
  assert.equal(m.df, 7);
});

test("OLS with an interaction equals R's lm(y ~ cond * g)", () => {
  // coef(summary(lm(y ~ cond * g, d)))
  const m = S.ols([ONES, COND, G, COND.map((c, i) => c * G[i])], Y);
  [3.5, 1.5, 0.816666666666667, -0.816666666666667].forEach((v, i) => close(m.coef[i], v, TOL, "coef " + i));
  [0.312175757713029, 0.312175757713029, 0.441483190401863, 0.441483190401863].forEach((v, i) => close(m.se[i], v, TOL, "se " + i));
  [3.00678372231191e-05, 2.98549037292559e-03, 1.13817716559033e-01, 1.13817716559033e-01].forEach((v, i) => close(m.p[i], v, TOL, "p " + i));
  assert.equal(m.df, 6);
});

test("OLS trend equals R's lm(y ~ tr) with tr = -1, 0, 1", () => {
  // d3 <- data.frame(y = c(1.2, 0.4, 2.2, 1.9, 2.5, 1.1, 3.0, 2.2, 3.9), tr = rep(c(-1,0,1), each = 3))
  // coef(summary(lm(y ~ tr, d3)))
  const y = [1.2, 0.4, 2.2, 1.9, 2.5, 1.1, 3.0, 2.2, 3.9];
  const m = S.ols([y.map(() => 1), [-1, -1, -1, 0, 0, 0, 1, 1, 1]], y);
  close(m.coef[0], 2.044444444444444, TOL); close(m.coef[1], 0.883333333333334, TOL);
  close(m.se[1], 0.318499291901566, TOL);
  close(m.p[1], 0.02755792024656422, TOL);
});

test("studyPValues: the number of tests per look follows the crossing of the design", () => {
  // Hand count: DVs (1, or 3 with A) x comparisons (1, or 3 pairs + trend with D)
  // x tests per comparison (1, or 4 with C).
  const expected = { "": 1, A: 3, C: 4, D: 4, AC: 12, AD: 12, CD: 16, ACD: 48 };
  for (const key of Object.keys(expected)) {
    const o = { A: key.includes("A"), C: key.includes("C"), D: key.includes("D") };
    const cells = [];
    for (let c = 0; c < (o.D ? 3 : 2); c++) cells.push({ dv1: [], dv2: [], female: [] });
    S.addObservations(cells, 20, { ...o, r: 0.5 }, S.makeRng(3));
    assert.equal(S.studyPValues(cells, o).length, expected[key], "combination " + key);
    assert.equal(S.testsPerLook(o), expected[key], "testsPerLook " + key);
  }
});

test("studyPValues with C reports the four tests R gives for the same data", () => {
  // Data frame d from above, split by condition.
  // t.test(d$y[d$cond==-1], d$y[d$cond==1], var.equal=TRUE)$p.value -> 0.00616968491783339
  // lm(y ~ cond + g): p of cond 3.73404318336544e-03
  // lm(y ~ cond * g): p of cond 2.98549037292559e-03, p of cond:g 1.13817716559033e-01
  const cells = [{ dv1: Y.slice(0, 5), dv2: [], female: G.slice(0, 5) },
                 { dv1: Y.slice(5), dv2: [], female: G.slice(5) }];
  const p = S.studyPValues(cells, { C: true }).map((t) => t.p);
  assert.equal(p.length, 4);
  close(p[0], 0.00616968491783339, TOL);
  close(p[1], 3.73404318336544e-03, TOL);
  close(p[2], 2.98549037292559e-03, TOL);
  close(p[3], 1.13817716559033e-01, TOL);
});

test("studyPValues with A tests DV1, DV2 and their average", () => {
  // Averages typed by hand: (4.1+5.1)/2 = 4.6, (5.3+4.3)/2 = 4.8, ... and 6.7, 6.6, 6.4, 7.5, 7.9.
  // t.test(c(4.1,5.3,6.0,5.5,4.8), c(6.2,7.1,5.9,8.0,7.4), var.equal=TRUE)$p.value -> 0.00771104291370215
  // t.test(c(5.1,4.3,7.0,6.5,3.8), c(7.2,6.1,6.9,7.0,8.4), var.equal=TRUE)$p.value -> 0.0385192153125444
  // t.test(c(4.6,4.8,6.5,6.0,4.3), c(6.7,6.6,6.4,7.5,7.9), var.equal=TRUE)$p.value -> 0.0086785336130396
  const cells = [{ dv1: [4.1, 5.3, 6.0, 5.5, 4.8], dv2: [5.1, 4.3, 7.0, 6.5, 3.8], female: [] },
                 { dv1: [6.2, 7.1, 5.9, 8.0, 7.4], dv2: [7.2, 6.1, 6.9, 7.0, 8.4], female: [] }];
  const p = S.studyPValues(cells, { A: true }).map((t) => t.p);
  close(p[0], 0.00771104291370215, TOL);
  close(p[1], 0.0385192153125444, TOL);
  close(p[2], 0.0086785336130396, TOL);
});

test("studyPValues with D tests three pairs and the linear trend", () => {
  // low <- c(1.2,.4,2.2); medium <- c(1.9,2.5,1.1); high <- c(3.0,2.2,3.9)
  // t.test(low, medium, var.equal=TRUE)$p.value -> 0.438952712560479
  // t.test(low, high,   var.equal=TRUE)$p.value -> 0.0690611332077264
  // t.test(medium, high, var.equal=TRUE)$p.value -> 0.132616685218241
  // lm(y ~ tr) on all nine: p of tr -> 0.02755792024656422
  const cells = [[1.2, 0.4, 2.2], [1.9, 2.5, 1.1], [3.0, 2.2, 3.9]].map((y) => ({ dv1: y, dv2: [], female: [] }));
  const p = S.studyPValues(cells, { D: true }).map((t) => t.p);
  close(p[0], 0.438952712560479, TOL);
  close(p[1], 0.0690611332077264, TOL);
  close(p[2], 0.132616685218241, TOL);
  close(p[3], 0.02755792024656422, TOL);
});

test("the seeded generator is repeatable and has the stated distributions", () => {
  const a = S.runSimulation({ A: true }, 300, 7), b = S.runSimulation({ A: true }, 300, 7);
  assert.deepEqual(Array.from(a.hits), Array.from(b.hits));            // same seed, same studies
  const c = S.runSimulation({ A: true }, 300, 8);
  assert.notDeepEqual(Array.from(a.hits), Array.from(c.hits));         // other seed, other studies
  assert.equal(a.falsePositives, Array.from(a.hits).reduce((s, h) => s + h, 0));
  assert.equal(a.rate, a.falsePositives / 300);

  // Known truth: N(0, 1). With 100,000 draws the standard error of the mean is
  // 0.0032 and that of the variance 0.0045; tolerances are about 4 SE.
  const rng = S.makeRng(11);
  let s = 0, ss = 0;
  for (let i = 0; i < 100000; i++) { const z = rng.normal(); s += z; ss += z * z; }
  close(s / 100000, 0, 0.013, "mean");
  close(ss / 100000, 1, 0.018, "variance");

  // Known truth: r(DV1, DV2) = .50 and P(female) = .50. 20,000 observations:
  // SE of r is (1 - r^2)/sqrt(n) = 0.0053, SE of the share 0.0035; about 4 SE.
  const cells = [{ dv1: [], dv2: [], female: [] }];
  S.addObservations(cells, 20000, { A: true, C: true, r: 0.5 }, S.makeRng(5));
  const x = cells[0].dv1, y = cells[0].dv2, n = x.length;
  assert.equal(n, 20000);
  const mx = x.reduce((u, v) => u + v, 0) / n, my = y.reduce((u, v) => u + v, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  close(sxy / Math.sqrt(sxx * syy), 0.5, 0.021, "correlation of the two DVs");
  close(syy / (n - 1), 1, 0.04, "variance of DV2");   // SE sqrt(2/n) = 0.01
  close(cells[0].female.reduce((u, v) => u + v, 0) / n, 0.5, 0.014, "share of women");
  assert.ok(cells[0].female.every((v) => v === 0 || v === 1));
});

test("optional stopping looks a second time only after a non-significant first look", () => {
  // From the design: 20 per cell at the first look, 30 at the second. A study
  // stops after one look exactly when the first look is significant, which
  // happens in 5% of studies under the null (2,000 studies: SE 0.49 points,
  // tolerance 3 SE = 1.5 points).
  const rng = S.makeRng(21);
  let one = 0;
  for (let i = 0; i < 2000; i++) {
    const st = S.simulateStudy({ B: true }, rng);
    if (st.looks === 1) { one++; assert.equal(st.nPerCell, 20); assert.equal(st.significant, true); }
    else { assert.equal(st.looks, 2); assert.equal(st.nPerCell, 30); }
  }
  close(100 * one / 2000, 5, 1.5, "share stopping at the first look");
  const plain = S.simulateStudy({}, S.makeRng(1));
  assert.equal(plain.looks, 1); assert.equal(plain.nPerCell, 20); assert.equal(plain.tests, 1);
});

// ---- Known-truth simulation against the published table -------------------
// 10,000 studies per combination, fixed seed. The paper used 15,000. The
// standard error of the difference between the two estimates is
// sqrt(p(1-p)(1/10000 + 1/15000)): 0.39 points at p = .10, 0.60 at p = .31,
// 0.63 at p = .61. Tolerances: 1.5 points (more than 3 SE) where the rule of
// the paper is unambiguous, 3.0 and 3.5 points for A+B+C and A+B+C+D, where
// the way the degrees of freedom combine is my reading of the paper.
const SEED = 2011, RUNS = 10000;
const rateOf = (o) => 100 * S.runSimulation(o, RUNS, SEED).rate;

test("without flexibility the false-positive rate is the nominal 5%", () => {
  close(rateOf({}), 5, 1.5);                      // definition of the significance level
});
test("A alone: paper 9.5%", () => { close(rateOf({ A: true }), 9.5, 1.5); });
test("B alone: paper 7.7%", () => { close(rateOf({ B: true }), 7.7, 1.5); });
test("C alone: paper 11.7%", () => { close(rateOf({ C: true }), 11.7, 1.5); });
test("D alone: paper 12.6%", () => { close(rateOf({ D: true }), 12.6, 1.5); });
test("A + B: paper 14.4%", () => { close(rateOf({ A: true, B: true }), 14.4, 1.5); });
test("A + B + C: paper 30.9%", () => { close(rateOf({ A: true, B: true, C: true }), 30.9, 3.0); });
test("A + B + C + D: paper 60.7%", () => { close(rateOf({ A: true, B: true, C: true, D: true }), 60.7, 3.5); });

test("a stricter significance level gives fewer false positives", () => {
  // Definition of the level: 1% nominal (2,000 studies: SE 0.22 points, tolerance 0.9).
  close(100 * S.runSimulation({ alpha: 0.01 }, 2000, 4).rate, 1, 0.9);
});

test("paperRate returns the published values and null elsewhere", () => {
  // Simmons et al. (2011), Table 1, column p < .05.
  const table = { A: 9.5, B: 7.7, C: 11.7, D: 12.6, AB: 14.4, ABC: 30.9, ABCD: 60.7 };
  for (const key of Object.keys(table)) {
    const o = { A: key.includes("A"), B: key.includes("B"), C: key.includes("C"), D: key.includes("D") };
    assert.equal(S.paperRate(o, 0.05), table[key], key);
    assert.equal(S.paperRate(o), table[key], key + " default level");
  }
  assert.equal(S.paperRate({}, 0.05), null);                       // baseline is not a row of the table
  assert.equal(S.paperRate({ A: true, C: true }, 0.05), null);     // combination not reported
  assert.equal(S.paperRate({ B: true, D: true }, 0.05), null);
  assert.equal(S.paperRate({ A: true }, 0.2), null);               // level not reported
});

// ---- Unhappy paths ---------------------------------------------------------
test("too few observations raise a RangeError", () => {
  assert.throws(() => S.tTestTwoSample([1], [2, 3, 4]), { name: "RangeError", message: /at least 2 observations/ });
  assert.throws(() => S.tTestTwoSample([], []), { name: "RangeError", message: /at least 2 observations/ });
  assert.throws(() => S.ols([[1, 1], [0, 1]], [3, 4]), { name: "RangeError", message: /more observations than coefficients/ });
  assert.throws(() => S.ols([[1, 1, 1], [0, 1]], [3, 4, 5]), { name: "RangeError", message: /length of y/ });
});

test("data without variance give NaN, never a p-value", () => {
  const a = S.tTestTwoSample([3, 3, 3], [3, 3, 3]);               // identical constants
  assert.ok(Number.isNaN(a.p) && Number.isNaN(a.t));
  const b = S.tTestTwoSample([0.1, 0.1, 0.1], [0.7, 0.7, 0.7]);   // R: "data are essentially constant"
  assert.ok(Number.isNaN(b.p));
  const c = S.tTestTwoSample([0, 0], [0, 0]);
  assert.ok(Number.isNaN(c.p));
  const m = S.ols([[1, 1, 1, 1], [-1, -1, 1, 1]], [5, 5, 5, 5]);  // constant outcome
  assert.ok(Number.isNaN(m.p[1]) && Number.isNaN(m.t[1]));
  assert.equal(m.estimable, false);
});

test("non-finite data give NaN, never a p-value", () => {
  assert.ok(Number.isNaN(S.tTestTwoSample([1, NaN, 3], [2, 3, 5]).p));
  assert.ok(Number.isNaN(S.tTestTwoSample([1, 2, Infinity], [2, 3, 5]).p));
  const m = S.ols([[1, 1, 1, 1], [-1, -1, 1, 1]], [1, NaN, 2, 4]);
  assert.ok(m.p.every(Number.isNaN));
  assert.ok(Number.isNaN(S.tTailTwoSided(NaN, 10)));
  assert.ok(Number.isNaN(S.tTailTwoSided(2, 0)));
  assert.ok(Number.isNaN(S.fTail(-1, 2, 10)));
  assert.ok(Number.isNaN(S.fTail(2, 0, 10)));
  assert.ok(Number.isNaN(S.regIncBeta(1.2, 2, 3)));
  assert.ok(Number.isNaN(S.regIncBeta(0.5, -1, 3)));
});

test("a model that cannot be estimated yields NaN and is never significant", () => {
  const m = S.ols([[1, 1, 1, 1, 1], [1, 2, 3, 4, 5], [2, 4, 6, 8, 10]], [1, 3, 2, 5, 4]); // collinear columns
  assert.equal(m.estimable, false);
  assert.ok(m.p.every(Number.isNaN));
  // One gender only: the plain t-test stays valid (R value from above), the
  // three tests that involve gender do not exist.
  const cells = [{ dv1: Y.slice(0, 5), dv2: [], female: [1, 1, 1, 1, 1] },
                 { dv1: Y.slice(5), dv2: [], female: [1, 1, 1, 1, 1] }];
  const p = S.studyPValues(cells, { C: true }).map((t) => t.p);
  close(p[0], 0.00616968491783339, TOL);
  assert.ok(Number.isNaN(p[1]) && Number.isNaN(p[2]) && Number.isNaN(p[3]));
});

test("invalid simulation settings are rejected", () => {
  assert.throws(() => S.runSimulation({}, 0, 1), { name: "RangeError", message: /nStudies/ });
  assert.throws(() => S.runSimulation({}, 2.5, 1), { name: "RangeError", message: /nStudies/ });
  assert.throws(() => S.runSimulation({ alpha: 0 }, 10, 1), { name: "RangeError", message: /alpha/ });
  assert.throws(() => S.runSimulation({ alpha: 1 }, 10, 1), { name: "RangeError", message: /alpha/ });
  assert.throws(() => S.runSimulation({ n: 1 }, 10, 1), { name: "RangeError", message: /n per cell/ });
  assert.throws(() => S.studyPValues([{ dv1: [1, 2], dv2: [], female: [] }], {}), { name: "RangeError", message: /expects 2 cells/ });
});
