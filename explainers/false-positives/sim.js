/* ============================================================================
   False-positive simulation after Simmons, Nelson & Simonsohn (2011),
   "False-positive psychology", Psychological Science 22(11), Table 1.

   All statistics and all simulation logic of the explainer live here as pure
   functions. The random numbers come from a seeded generator that is passed
   in, so every run can be repeated. The file loads in the browser (global
   `FPSim`) and in node (`module.exports`).

   DESIGN OF ONE SIMULATED STUDY
   -----------------------------
   Every observation is drawn from a standard normal distribution. There is no
   effect of condition on anything. The baseline study has two conditions with
   20 observations per cell and one two-sample t-test (equal variances,
   two-sided) on one dependent variable.

   THE FOUR DEGREES OF FREEDOM (opts.A, opts.B, opts.C, opts.D)
   ------------------------------------------------------------
   A  Two dependent variables, correlated r = .50 in the population
      (DV2 = .5 * DV1 + sqrt(.75) * e). Every analysis is run three times:
      on DV1, on DV2 and on their average.
   B  Optional stopping. All analyses are run with 20 observations per cell.
      If none of them is significant, 10 further observations are added to
      every cell and all analyses are run once more on the 30 per cell.
   C  Gender as a covariate. Each observation is female with probability .5.
      For every comparison three models are fitted:
        (1) the plain test without gender,
        (2) y ~ condition + gender            -> test of condition,
        (3) y ~ condition * gender            -> test of condition and test
                                                 of the interaction.
      Condition is coded -1, +1 and gender is dummy coded (0 = male,
      1 = female), which is what lm() in R does by default. The condition
      term in model (3) is therefore the effect of condition among men.
      With effect-coded gender that term would be the main effect averaged
      over both genders; the simulated rate for C alone is then about 10.7%
      instead of 11.8%, further from the published 11.7%.
   D  Three conditions (low, medium, high) with 20 observations each. The
      comparisons are the three pairwise ones (each on the two cells
      involved only) and the linear trend: OLS on all three cells with
      condition coded -1, 0, 1.

   HOW THEY COMBINE
   ----------------
   The set of reported tests is the full crossing:
       dependent variables (1, or 3 with A)
     x comparisons         (1, or 3 pairs + 1 trend with D)
     x models              (1, or 4 tests from 3 models with C).
   With C and D together, the trend models are y ~ trend + gender and
   y ~ trend * gender. With B, the whole crossing is evaluated at 20 per
   cell and, only if nothing is significant, again at 30 per cell. A study
   counts as a false positive if at least one test in the crossing has
   p < alpha (strict inequality).

   Number of tests per look: 1 (none), 3 (A), 4 (C), 4 (D), 12 (A+C),
   12 (A+D), 16 (C+D), 48 (A+C+D).

   The paper describes each situation in one sentence and does not publish
   code, so two details are my reading of it: the coding of gender in C, and the
   full crossing when C or D meet other degrees of freedom. A model that
   cannot be estimated (for example because a cell contains one gender only)
   yields p = NaN, which never counts as significant.

   DEGENERATE INPUT
   ----------------
   Too few observations raise a RangeError. Non-finite data and data without
   variance return NaN for the test statistic and the p-value.
   ========================================================================= */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FPSim = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ------------------------------------------------------------ random numbers
  // mulberry32: a small 32-bit generator with a full period of 2^32.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Uniform and standard normal draws (Box-Muller, both values are used).
  function makeRng(seed) {
    var u = mulberry32(seed);
    var spare = null;
    return {
      uniform: u,
      normal: function () {
        if (spare !== null) { var s = spare; spare = null; return s; }
        var u1 = u();
        while (u1 <= 0) u1 = u();
        var u2 = u();
        var r = Math.sqrt(-2 * Math.log(u1));
        spare = r * Math.sin(2 * Math.PI * u2);
        return r * Math.cos(2 * Math.PI * u2);
      }
    };
  }

  // ---------------------------------------------------------- special functions
  // log Gamma, Lanczos approximation (g = 7, 9 terms), accurate to about 1e-15.
  var LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function lgamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
    x -= 1;
    var a = LANCZOS[0];
    var t = x + 7.5;
    for (var i = 1; i < 9; i++) a += LANCZOS[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }

  // Continued fraction of the incomplete beta function (modified Lentz).
  function betacf(x, a, b) {
    var TINY = 1e-300, EPS = 1e-16;
    var qab = a + b, qap = a + 1, qam = a - 1;
    var c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < TINY) d = TINY;
    d = 1 / d;
    var h = d;
    for (var m = 1; m <= 1000; m++) {
      var m2 = 2 * m;
      var aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
      c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
      c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
      d = 1 / d;
      var del = d * c;
      h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }

  // Regularized incomplete beta function I_x(a, b).
  function regIncBeta(x, a, b) {
    if (!(x >= 0 && x <= 1) || !(a > 0) || !(b > 0)) return NaN;
    if (x === 0) return 0;
    if (x === 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) +
      a * Math.log(x) + b * Math.log1p(-x));
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(x, a, b) / a;
    return 1 - bt * betacf(1 - x, b, a) / b;
  }

  // Two-sided tail probability of Student's t: P(|T| >= |t|), T ~ t(df).
  function tTailTwoSided(t, df) {
    if (t !== t || !(df > 0)) return NaN;
    if (!isFinite(t)) return 0;
    return regIncBeta(df / (df + t * t), df / 2, 0.5);
  }

  // Upper tail probability of F: P(X >= f), X ~ F(df1, df2).
  function fTail(f, df1, df2) {
    if (f !== f || !(f >= 0) || !(df1 > 0) || !(df2 > 0)) return NaN;
    if (!isFinite(f)) return 0;
    return regIncBeta(df2 / (df2 + df1 * f), df2 / 2, df1 / 2);
  }

  // ------------------------------------------------------------------- tests
  var NAN_T = { t: NaN, df: NaN, p: NaN };

  // Student's two-sample t-test with pooled variance, two-sided.
  function tTestTwoSample(x, y) {
    var n1 = x.length, n2 = y.length;
    if (n1 < 2 || n2 < 2) {
      throw new RangeError("tTestTwoSample needs at least 2 observations per group.");
    }
    var i, s1 = 0, s2 = 0, raw = 0;
    for (i = 0; i < n1; i++) { s1 += x[i]; raw += x[i] * x[i]; }
    for (i = 0; i < n2; i++) { s2 += y[i]; raw += y[i] * y[i]; }
    var m1 = s1 / n1, m2 = s2 / n2, ss = 0, d;
    for (i = 0; i < n1; i++) { d = x[i] - m1; ss += d * d; }
    for (i = 0; i < n2; i++) { d = y[i] - m2; ss += d * d; }
    var df = n1 + n2 - 2;
    if (!isFinite(ss) || ss <= 1e-24 * raw) return { t: NaN, df: df, p: NaN };
    var t = (m1 - m2) / Math.sqrt(ss / df * (1 / n1 + 1 / n2));
    return { t: t, df: df, p: tTailTwoSided(t, df) };
  }

  // Ordinary least squares through the normal equations (Cholesky).
  // `columns` is an array of k predictor columns of length n; an intercept is
  // a column of ones that the caller supplies. Returns coefficients, standard
  // errors, t values, two-sided p-values, residual sum of squares and df.
  function ols(columns, y) {
    var k = columns.length, n = y.length, i, j, r, s;
    for (j = 0; j < k; j++) {
      if (columns[j].length !== n) throw new RangeError("ols: every column needs the length of y.");
    }
    if (n <= k) throw new RangeError("ols needs more observations than coefficients.");
    var nan = function () { var a = new Array(k); for (var q = 0; q < k; q++) a[q] = NaN; return a; };
    var bad = { coef: nan(), se: nan(), t: nan(), p: nan(), rss: NaN, df: n - k, estimable: false };

    var A = new Array(k), b = new Array(k), yty = 0;
    for (r = 0; r < n; r++) yty += y[r] * y[r];
    for (i = 0; i < k; i++) {
      A[i] = new Array(k);
      for (j = 0; j <= i; j++) {
        s = 0;
        for (r = 0; r < n; r++) s += columns[i][r] * columns[j][r];
        A[i][j] = s;
      }
      s = 0;
      for (r = 0; r < n; r++) s += columns[i][r] * y[r];
      b[i] = s;
    }
    if (!isFinite(yty)) return bad;

    // Cholesky factor L (lower triangle), X'X = L L'.
    var L = new Array(k);
    for (i = 0; i < k; i++) {
      L[i] = new Array(k);
      for (j = 0; j <= i; j++) {
        s = A[i][j];
        for (r = 0; r < j; r++) s -= L[i][r] * L[j][r];
        if (i === j) {
          if (!(s > 1e-10 * A[i][i])) return bad;      // collinear or empty column
          L[i][i] = Math.sqrt(s);
        } else {
          L[i][j] = s / L[j][j];
        }
      }
    }
    var solve = function (rhs) {
      var z = new Array(k), out = new Array(k), a, q;
      for (a = 0; a < k; a++) {
        s = rhs[a];
        for (q = 0; q < a; q++) s -= L[a][q] * z[q];
        z[a] = s / L[a][a];
      }
      for (a = k - 1; a >= 0; a--) {
        s = z[a];
        for (q = a + 1; q < k; q++) s -= L[q][a] * out[q];
        out[a] = s / L[a][a];
      }
      return out;
    };
    var coef = solve(b);
    var rss = 0;
    for (r = 0; r < n; r++) {
      s = y[r];
      for (j = 0; j < k; j++) s -= coef[j] * columns[j][r];
      rss += s * s;
    }
    var df = n - k;
    if (!isFinite(rss) || rss <= 1e-24 * yty) { bad.coef = coef; bad.rss = rss; return bad; }
    var sigma2 = rss / df;
    var se = new Array(k), t = new Array(k), p = new Array(k), unit = new Array(k);
    for (j = 0; j < k; j++) {
      for (i = 0; i < k; i++) unit[i] = i === j ? 1 : 0;
      se[j] = Math.sqrt(sigma2 * solve(unit)[j]);
      t[j] = coef[j] / se[j];
      p[j] = tTailTwoSided(t[j], df);
    }
    return { coef: coef, se: se, t: t, p: p, rss: rss, df: df, estimable: true };
  }

  // ------------------------------------------------------------ one study
  var DEFAULTS = { A: false, B: false, C: false, D: false,
                   alpha: 0.05, n: 20, nAdd: 10, r: 0.5 };

  function withDefaults(opts) {
    var o = {}, key;
    for (key in DEFAULTS) o[key] = DEFAULTS[key];
    for (key in (opts || {})) if (opts[key] !== undefined) o[key] = opts[key];
    if (!(o.alpha > 0 && o.alpha < 1)) throw new RangeError("alpha must lie between 0 and 1.");
    if (!(Number.isInteger(o.n) && o.n >= 3)) throw new RangeError("n per cell must be an integer of at least 3.");
    if (!(Number.isInteger(o.nAdd) && o.nAdd >= 1)) throw new RangeError("nAdd must be a positive integer.");
    if (!(o.r > -1 && o.r < 1)) throw new RangeError("r must lie strictly between -1 and 1.");
    return o;
  }

  // Appends `count` observations to every cell. A cell is
  // { dv1: [...], dv2: [...], female: [...] }; dv2 and female are only filled
  // when the degrees of freedom A and C need them.
  function addObservations(cells, count, o, rng) {
    var w = Math.sqrt(1 - o.r * o.r);
    for (var c = 0; c < cells.length; c++) {
      for (var i = 0; i < count; i++) {
        var z = rng.normal();
        cells[c].dv1.push(z);
        if (o.A) cells[c].dv2.push(o.r * z + w * rng.normal());
        if (o.C) cells[c].female.push(rng.uniform() < 0.5 ? 1 : 0);
      }
    }
  }

  function modelPValues(code, gender, y, withGender, plainP, label, out) {
    out.push({ test: label, p: plainP });
    if (!withGender) return;
    var n = y.length, ones = new Array(n), prod = new Array(n), i;
    for (i = 0; i < n; i++) { ones[i] = 1; prod[i] = code[i] * gender[i]; }
    var m2 = ols([ones, code, gender], y);
    var m3 = ols([ones, code, gender, prod], y);
    out.push({ test: label + ", gender as covariate", p: m2.p[1] });
    out.push({ test: label + ", model with interaction", p: m3.p[1] });
    out.push({ test: label + ", gender interaction", p: m3.p[3] });
  }

  // All tests a researcher using the chosen degrees of freedom would look at
  // for the data at hand. Returns [{ test, p }, ...].
  function studyPValues(cells, opts) {
    var o = withDefaults(opts);
    var k = o.D ? 3 : 2;
    if (!cells || cells.length !== k) throw new RangeError("studyPValues expects " + k + " cells.");
    var NAMES = ["low", "medium", "high"];
    var out = [], c, i;
    var dvs = [{ name: "DV1", get: function (cell) { return cell.dv1; } }];
    if (o.A) {
      dvs.push({ name: "DV2", get: function (cell) { return cell.dv2; } });
      dvs.push({ name: "average", get: function (cell) {
        var a = new Array(cell.dv1.length);
        for (var q = 0; q < a.length; q++) a[q] = (cell.dv1[q] + cell.dv2[q]) / 2;
        return a;
      } });
    }
    var pairs = o.D ? [[0, 1], [0, 2], [1, 2]] : [[0, 1]];
    for (var v = 0; v < dvs.length; v++) {
      var ys = [];
      for (c = 0; c < k; c++) ys.push(dvs[v].get(cells[c]));
      for (var q = 0; q < pairs.length; q++) {
        var a = pairs[q][0], b = pairs[q][1];
        var code = [], gender = [], y = [];
        for (i = 0; i < ys[a].length; i++) { code.push(-1); y.push(ys[a][i]); if (o.C) gender.push(cells[a].female[i]); }
        for (i = 0; i < ys[b].length; i++) { code.push(1); y.push(ys[b][i]); if (o.C) gender.push(cells[b].female[i]); }
        var label = dvs[v].name + (o.D ? ": " + NAMES[a] + " vs " + NAMES[b] : ": t-test");
        modelPValues(code, gender, y, o.C, tTestTwoSample(ys[a], ys[b]).p, label, out);
      }
      if (o.D) {
        var tc = [], tg = [], ty = [], ones = [];
        for (c = 0; c < 3; c++) {
          for (i = 0; i < ys[c].length; i++) {
            tc.push(c - 1); ty.push(ys[c][i]); ones.push(1);
            if (o.C) tg.push(cells[c].female[i]);
          }
        }
        modelPValues(tc, tg, ty, o.C, ols([ones, tc], ty).p[1], dvs[v].name + ": linear trend", out);
      }
    }
    return out;
  }

  function anyBelow(tests, alpha) {
    for (var i = 0; i < tests.length; i++) if (tests[i].p < alpha) return true;
    return false;
  }

  // One study under the null hypothesis.
  // Returns { significant, looks, nPerCell, tests }.
  function simulateStudy(opts, rng) {
    var o = withDefaults(opts);
    var cells = [];
    for (var c = 0; c < (o.D ? 3 : 2); c++) cells.push({ dv1: [], dv2: [], female: [] });
    addObservations(cells, o.n, o, rng);
    var tests = studyPValues(cells, o);
    var looks = 1;
    if (o.B && !anyBelow(tests, o.alpha)) {
      addObservations(cells, o.nAdd, o, rng);
      tests = studyPValues(cells, o);
      looks = 2;
    }
    return { significant: anyBelow(tests, o.alpha), looks: looks,
             nPerCell: cells[0].dv1.length, tests: tests.length };
  }

  // `nStudies` studies from one seed. `hits[i]` is 1 if study i reported at
  // least one significant test.
  function runSimulation(opts, nStudies, seed) {
    if (!(Number.isInteger(nStudies) && nStudies >= 1)) {
      throw new RangeError("nStudies must be a positive integer.");
    }
    var o = withDefaults(opts);
    var rng = makeRng(seed === undefined ? 1 : seed);
    var hits = new Uint8Array(nStudies), count = 0;
    for (var i = 0; i < nStudies; i++) {
      if (simulateStudy(o, rng).significant) { hits[i] = 1; count++; }
    }
    return { n: nStudies, hits: hits, falsePositives: count, rate: count / nStudies };
  }

  // Number of tests the researcher can choose from at one look.
  function testsPerLook(opts) {
    var o = opts || {};
    return (o.A ? 3 : 1) * (o.D ? 4 : 1) * (o.C ? 4 : 1);
  }

  // Simmons et al. (2011), Table 1: percentage of studies with at least one
  // significant result, by significance level.
  var PAPER = {
    A:    { "0.1": 17.8, "0.05": 9.5,  "0.01": 2.2 },
    B:    { "0.1": 14.5, "0.05": 7.7,  "0.01": 1.6 },
    C:    { "0.1": 21.6, "0.05": 11.7, "0.01": 2.7 },
    D:    { "0.1": 23.2, "0.05": 12.6, "0.01": 2.8 },
    AB:   { "0.1": 26.0, "0.05": 14.4, "0.01": 3.3 },
    ABC:  { "0.1": 50.9, "0.05": 30.9, "0.01": 8.4 },
    ABCD: { "0.1": 81.5, "0.05": 60.7, "0.01": 21.5 }
  };

  function comboKey(opts) {
    return (opts.A ? "A" : "") + (opts.B ? "B" : "") + (opts.C ? "C" : "") + (opts.D ? "D" : "");
  }

  // Published percentage for a combination, or null if the table has none.
  function paperRate(opts, alpha) {
    var row = PAPER[comboKey(opts)];
    if (!row) return null;
    var v = row[String(alpha === undefined ? 0.05 : alpha)];
    return v === undefined ? null : v;
  }

  return {
    mulberry32: mulberry32, makeRng: makeRng,
    lgamma: lgamma, regIncBeta: regIncBeta, tTailTwoSided: tTailTwoSided, fTail: fTail,
    tTestTwoSample: tTestTwoSample, ols: ols,
    addObservations: addObservations, studyPValues: studyPValues,
    simulateStudy: simulateStudy, runSimulation: runSimulation,
    testsPerLook: testsPerLook, comboKey: comboKey, paperRate: paperRate, PAPER: PAPER
  };
});
