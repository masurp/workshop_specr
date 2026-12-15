/* ============================================================================
   Pure logic of the explainer "Build a specification curve".

   No DOM in here, so that the same file runs in the browser (as the global
   MVACurve) and in node (as a CommonJS module, for tests/explainers/).

   A specification is one row of data.js:
     { x, y, controls, subsets, estimate, "conf.low", "conf.high", "p.value", n }
   A selection ("active") names the options that are switched on per choice:
     { x: [...], y: [...], controls: [...], subsets: [...] }
   ========================================================================= */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MVACurve = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var CHOICES = ["x", "y", "controls", "subsets"];
  var ALPHA = 0.05;

  /* Specifications whose option is switched on in every one of the four choices. */
  function filterSpecs(specs, active) {
    return specs.filter(function (s) {
      return CHOICES.every(function (c) {
        return (active[c] || []).indexOf(s[c]) !== -1;
      });
    });
  }

  /* Ascending by estimate, as in specr's curve. Ties keep their input order.
     Returns a new array. */
  function sortSpecs(specs) {
    return specs
      .map(function (s, i) { return { s: s, i: i }; })
      .sort(function (a, b) { return a.s.estimate - b.s.estimate || a.i - b.i; })
      .map(function (d) { return d.s; });
  }

  /* Median of an array of numbers; null for an empty array. */
  function median(values) {
    if (!values.length) return null;
    var v = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(v.length / 2);
    return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
  }

  /* "neg", "ns" or "pos": the three colours of a specr curve. Significant
     means p strictly below alpha; an estimate of exactly zero has no sign and
     counts as "ns". */
  function classify(spec, alpha) {
    var a = alpha === undefined ? ALPHA : alpha;
    if (!(spec["p.value"] < a)) return "ns";
    if (spec.estimate > 0) return "pos";
    if (spec.estimate < 0) return "neg";
    return "ns";
  }

  /* Counts and shares for the summary strip. With no specification the median
     is null and all shares are 0, never NaN. */
  function summarize(specs, alpha) {
    var count = { neg: 0, ns: 0, pos: 0 };
    specs.forEach(function (s) { count[classify(s, alpha)] += 1; });
    var n = specs.length;
    var share = function (k) { return n ? k / n : 0; };
    return {
      n: n,
      median: median(specs.map(function (s) { return s.estimate; })),
      neg: count.neg, ns: count.ns, pos: count.pos,
      shareNeg: share(count.neg), shareNs: share(count.ns), sharePos: share(count.pos)
    };
  }

  /* Every option of every choice switched on. */
  function allActive(choices) {
    var out = {};
    CHOICES.forEach(function (c) { out[c] = choices[c].slice(); });
    return out;
  }

  /* Switch one option on or off. The last option of a choice cannot be
     switched off; the selection then comes back unchanged. The result keeps
     the options in the order of `choices`. */
  function toggleOption(active, choices, choice, option) {
    var cur = active[choice];
    var on = cur.indexOf(option) !== -1;
    if (on && cur.length === 1) return active;
    var out = {};
    CHOICES.forEach(function (c) { out[c] = active[c].slice(); });
    out[choice] = choices[choice].filter(function (o) {
      return o === option ? !on : cur.indexOf(o) !== -1;
    });
    return out;
  }

  var PRESETS = {
    one: { x: ["sns_use"], y: ["depression"], controls: ["no covariates"], subsets: ["all"] },
    sns: { x: ["sns_use"] },
    depression: { y: ["depression"] },
    all: {}
  };

  /* A named preset as a full selection; null for an unknown name. */
  function presetState(name, choices) {
    if (!Object.prototype.hasOwnProperty.call(PRESETS, name)) return null;
    var out = allActive(choices);
    Object.keys(PRESETS[name]).forEach(function (c) { out[c] = PRESETS[name][c].slice(); });
    return out;
  }

  var ALIASES = { none: "no covariates", both: "friend_satisfaction + age" };
  function squash(v) { return String(v).toLowerCase().replace(/[\s+]/g, ""); }

  /* Selection described by the address, e.g. "?x=sns_use&y=depression" or
     "?preset=one". A preset is applied first, single choices then override it.
     Values are comma separated; for the controls, "none" and "both" stand for
     "no covariates" and "friend_satisfaction + age". Unknown values are
     ignored, and a choice left without a valid option keeps all of its
     options. */
  function stateFromQuery(query, choices) {
    var params = {};
    String(query || "").replace(/^\?/, "").split("&").forEach(function (part) {
      if (!part) return;
      var eq = part.indexOf("=");
      var key = eq === -1 ? part : part.slice(0, eq);
      var val = eq === -1 ? "" : part.slice(eq + 1);
      try { val = decodeURIComponent(val.replace(/\+/g, " ")); } catch (e) { /* keep raw */ }
      params[key] = val;
    });
    var state = presetState(params.preset, choices) || allActive(choices);
    CHOICES.forEach(function (c) {
      var raw = params[c] !== undefined ? params[c] : (c === "subsets" ? params.subset : undefined);
      if (raw === undefined) return;
      var wanted = raw.split(",").map(function (v) {
        var t = v.trim().toLowerCase();
        return squash(ALIASES[t] || t);
      });
      var picked = choices[c].filter(function (o) { return wanted.indexOf(squash(o)) !== -1; });
      if (picked.length) state[c] = picked;
    });
    return state;
  }

  /* A fixed y range for the curve that covers every confidence interval,
     widened to multiples of `step`, so that the axis does not move when the
     selection changes. */
  function yDomain(specs, step) {
    var lo = 0, hi = 0;
    specs.forEach(function (s) {
      if (s["conf.low"] < lo) lo = s["conf.low"];
      if (s["conf.high"] > hi) hi = s["conf.high"];
    });
    var k = 1e-9;
    return [Math.floor(lo / step + k) * step, Math.ceil(hi / step - k) * step];
  }

  /* Display helpers. A missing value is shown as an en dash, never as NaN. */
  var MISSING = "–";
  function fmtNumber(v, digits) {
    if (v === null || v === undefined || !isFinite(v)) return MISSING;
    var s = v.toFixed(digits);
    if (parseFloat(s) === 0) s = (0).toFixed(digits);   // no "-0.000"
    return s.replace("-", "−");
  }
  function fmtShare(v) {
    if (v === null || v === undefined || !isFinite(v)) return MISSING;
    return Math.round(v * 100) + "%";
  }
  function fmtP(p) {
    if (p === null || p === undefined || !isFinite(p)) return MISSING;
    if (p < 0.001) return "< .001";
    return p.toFixed(3).replace(/^0/, "");
  }

  return {
    CHOICES: CHOICES, ALPHA: ALPHA,
    filterSpecs: filterSpecs, sortSpecs: sortSpecs, median: median,
    classify: classify, summarize: summarize,
    allActive: allActive, toggleOption: toggleOption,
    presetState: presetState, stateFromQuery: stateFromQuery,
    yDomain: yDomain,
    fmtNumber: fmtNumber, fmtShare: fmtShare, fmtP: fmtP
  };
});
