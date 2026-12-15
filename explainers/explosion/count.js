/* ============================================================================
   Counting the specifications of a multiverse.

   A multiverse is described by a list of decisions. Each decision is
   { options: <integer of at least 1>, equivalent: <boolean> }; a plain number
   is read as { options: number, equivalent: false }.

     total      the product of the numbers of options;
     justified  the number of specifications that consist of justified options
                only. A decision that is not marked `equivalent` has exactly
                one justified option. A decision marked `equivalent` (type E
                in Del Giudice & Gangestad, 2021) has only justified options.
                Hence justified = product of the options of the equivalent
                decisions;
     share      justified / total.

   An empty list describes a single analysis: one specification, which is
   justified. Loads in the browser (global `Explosion`) and in node.
   ========================================================================= */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Explosion = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function normalise(decisions) {
    if (!Array.isArray(decisions)) throw new TypeError("decisions must be an array.");
    return decisions.map(function (d, i) {
      var options = (d !== null && typeof d === "object") ? d.options : d;
      var equivalent = (d !== null && typeof d === "object") ? d.equivalent === true : false;
      if (typeof options !== "number" || !Number.isInteger(options) || options < 1) {
        throw new RangeError("Decision " + (i + 1) + ": the number of options must be a positive integer.");
      }
      return { options: options, equivalent: equivalent };
    });
  }

  function total(decisions) {
    return normalise(decisions).reduce(function (n, d) { return n * d.options; }, 1);
  }

  function justified(decisions) {
    return normalise(decisions).reduce(function (n, d) {
      return d.equivalent ? n * d.options : n;
    }, 1);
  }

  function share(decisions) {
    return justified(decisions) / total(decisions);
  }

  // Is specification number `index` (0-based, the last decision varies
  // fastest) justified? The justified option of a decision is its first one.
  function isJustified(decisions, index) {
    var ds = normalise(decisions);
    var n = ds.reduce(function (a, d) { return a * d.options; }, 1);
    if (!Number.isInteger(index) || index < 0 || index >= n) {
      throw new RangeError("index must be an integer from 0 to " + (n - 1) + ".");
    }
    for (var i = ds.length - 1; i >= 0; i--) {
      var digit = index % ds[i].options;
      index = (index - digit) / ds[i].options;
      if (!ds[i].equivalent && digit !== 0) return false;
    }
    return true;
  }

  // A share between 0 and 1 as a percentage with a sensible number of digits.
  function formatShare(x) {
    if (typeof x !== "number" || !(x >= 0 && x <= 1)) throw new RangeError("share must lie between 0 and 1.");
    var pct = x * 100;
    if (pct === 100 || pct === 0) return pct + "%";
    if (pct >= 10) return pct.toFixed(1).replace(/\.0$/, "") + "%";
    if (pct >= 1) return pct.toFixed(1) + "%";
    if (pct >= 0.001) return String(Number(pct.toPrecision(2))) + "%";
    return "less than 0.001%";
  }

  // The setups offered as buttons. The four specr setups were counted with
  // nrow(specr::setup(...)$specs) on specr 1.1.0 and example_data; see
  // tests/explainers/explosion.test.mjs for the calls.
  var PRESETS = {
    five: [
      { label: "Independent variable", options: 2 },
      { label: "Dependent variable", options: 2 },
      { label: "Control variables", options: 2 },
      { label: "Model", options: 2 },
      { label: "Subset", options: 2 }
    ],
    xy: [
      { label: "Independent variable", options: 4 },
      { label: "Dependent variable", options: 4 }
    ],
    control: [
      { label: "Independent variable", options: 4 },
      { label: "Dependent variable", options: 4 },
      { label: "Control c1", options: 2 }
    ],
    models: [
      { label: "Independent variable", options: 4 },
      { label: "Dependent variable", options: 4 },
      { label: "Model", options: 2 },
      { label: "Control c1", options: 2 },
      { label: "Control c2", options: 2 },
      { label: "Control c3", options: 2 },
      { label: "Control c4", options: 2 }
    ],
    subsets: [
      { label: "Independent variable", options: 4 },
      { label: "Dependent variable", options: 4 },
      { label: "Model", options: 2 },
      { label: "Control c1", options: 2 },
      { label: "Control c2", options: 2 },
      { label: "Control c3", options: 2 },
      { label: "Control c4", options: 2 },
      { label: "Subset", options: 4 }
    ]
  };

  return { total: total, justified: justified, share: share,
           isJustified: isJustified, formatShare: formatShare, PRESETS: PRESETS };
});
