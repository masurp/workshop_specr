/* Step arithmetic of this explainer, kept free of the DOM so that
   tests/explainers/steps.test.mjs can load it.

     MVASteps.FULL                 the last step of the full sequence
     MVASteps.capMax(search, full) the last step this page may show:
                                   "?to=N" caps it at N (0 <= N <= full);
                                   anything else leaves it at full
     MVASteps.startStep(hash, max) the step "#N" opens, clamped to 0..max;
                                   anything that is not a number gives 0
     MVASteps.resolve(search, hash) -> { max, start } for this explainer     */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MVASteps = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";
  var FULL = 5;

  function capMax(search, full) {
    var m = /[?&]to=(\d+)(?:&|$)/.exec(String(search || ""));
    if (!m) return full;
    return Math.min(full, parseInt(m[1], 10));
  }
  function startStep(hash, max) {
    var n = parseInt(String(hash || "").replace(/^#/, ""), 10) || 0;
    return Math.max(0, Math.min(max, n));
  }
  function resolve(search, hash) {
    var max = capMax(search, FULL);
    return { max: max, start: startStep(hash, max) };
  }
  return { FULL: FULL, capMax: capMax, startStep: startStep, resolve: resolve };
});
