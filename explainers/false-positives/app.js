/* Interface of the false-positive tool. All statistics come from sim.js
   (global FPSim); this file only keeps the state, runs the studies in small
   batches so that the grid fills while they are computed, and draws. */
(function () {
  "use strict";
  var S = window.FPSim;
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(window.location.search);
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var state = {
    A: false, B: false, C: false, D: false,
    alpha: 0.05, sort: params.has("sort"),
    seed: 2011, hits: null, n: 1000, done: 0, fp: 0, job: 0
  };

  // ------------------------------------------------------- address parameters
  var on = (params.get("on") || "").toUpperCase();
  ["A", "B", "C", "D"].forEach(function (k) { state[k] = on.indexOf(k) >= 0; });
  var a = parseFloat(params.get("alpha"));
  if (a === 0.1 || a === 0.05 || a === 0.01) state.alpha = a;
  var sd = parseInt(params.get("seed"), 10);
  if (isFinite(sd)) state.seed = sd;

  // ------------------------------------------------------------------ helpers
  function fmtInt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function fmtAlpha(x) { return x === 0.1 ? ".10" : String(x).replace(/^0/, ""); }
  function opts() { return { A: state.A, B: state.B, C: state.C, D: state.D, alpha: state.alpha }; }
  function css(name) { return getComputedStyle(document.body).getPropertyValue(name).trim(); }

  // ------------------------------------------------------------------ drawing
  function drawGrid() {
    var wrap = $("wrap"), cv = $("cv");
    var r = wrap.getBoundingClientRect();
    var w = Math.max(50, r.width), h = Math.max(50, r.height);
    var dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var n = state.n;
    // the number of columns that gives the largest square tiles
    var cols = 1, cell = 0;
    for (var c = 1; c <= n; c++) {
      var s = Math.min(w / c, h / Math.ceil(n / c));
      if (s > cell) { cell = s; cols = c; }
    }
    var gap = cell > 9 ? 2 : (cell > 4 ? 1 : 0.5);
    var size = cell - gap;
    var play = css("--play"), ns = css("--ns"), empty = css("--hair");

    for (var pass = 0; pass < 3; pass++) {
      // pass 0: studies not yet run, pass 1: not significant, pass 2: false positives
      ctx.fillStyle = pass === 0 ? empty : (pass === 1 ? ns : play);
      ctx.globalAlpha = pass === 1 ? 0.55 : 1;
      for (var i = 0; i < n; i++) {
        var kind;
        if (i >= state.done) kind = 0;
        else if (state.sort) kind = i < state.fp ? 2 : 1;
        else kind = state.hits[i] ? 2 : 1;
        if (kind !== pass) continue;
        ctx.fillRect((i % cols) * cell, Math.floor(i / cols) * cell, size, size);
      }
    }
    ctx.globalAlpha = 1;
  }

  function place(mark, lab, pct, text) {
    if (pct === null) { mark.style.display = "none"; lab.style.display = "none"; return; }
    mark.style.display = ""; lab.style.display = "";
    mark.style.left = pct + "%";
    lab.textContent = text;
    if (pct > 72) { lab.style.left = ""; lab.style.right = (100 - pct) + "%"; lab.style.marginRight = "5px"; }
    else { lab.style.right = ""; lab.style.left = pct + "%"; lab.style.marginLeft = pct < 3 ? "0" : "-1px"; }
  }

  function drawNumbers(final) {
    var o = opts();
    var rate = state.done ? 100 * state.fp / state.done : null;
    var el = $("rate");
    el.textContent = rate === null ? "?" : rate.toFixed(1) + "%";
    el.className = "num big" + (rate === null ? " empty" : "");
    el.setAttribute("aria-busy", final ? "false" : "true");
    $("fill").style.width = (rate === null ? 0 : rate) + "%";

    $("cap").textContent = rate === null
      ? "No studies have been run with this setting yet."
      : fmtInt(state.fp) + " of " + fmtInt(state.done) + " studies report at least one test with p < " +
        fmtAlpha(state.alpha) + ", although no effect exists.";

    var pub = S.paperRate(o, state.alpha);
    var key = S.comboKey(o);
    if (key === "") {
      $("paper").innerHTML = "<b>" + (state.alpha * 100) + "%</b>Nominal rate for one planned test";
    } else if (pub !== null) {
      $("paper").innerHTML = "<b>" + pub.toFixed(1) + "%</b>Simmons et al. (2011), Table 1";
    } else {
      $("paper").textContent = "Simmons et al. (2011) do not report this combination.";
    }
    place($("nomMark"), $("nomLab"), state.alpha * 100, "Nominal " + (state.alpha * 100) + "%");
    place($("pubMark"), $("pubLab"), pub, pub === null ? "" : "Table 1: " + pub.toFixed(1) + "%");

    $("legFp").textContent = "At least one test with p < " + fmtAlpha(state.alpha) + " (false positive)";

    var k = S.testsPerLook(o);
    $("note").textContent =
      "Each study has " + (state.D ? "three" : "two") + " conditions and 20 observations per cell" +
      (state.B ? ", or 30 after a second look" : "") +
      ", drawn from a normal distribution without any effect of condition. " +
      (k === 1 ? "The researcher runs one t-test" : "The researcher can choose among " + k + " tests") +
      (state.B ? " at each look" : "") +
      ". Source of the design and of the published values: Simmons, Nelson and Simonsohn (2011), Psychological Science, 22(11), Table 1.";
  }

  function drawControls() {
    document.querySelectorAll("button.dof").forEach(function (b) {
      var isOn = state[b.dataset.dof];
      b.setAttribute("aria-pressed", isOn ? "true" : "false");
      b.querySelector(".state").textContent = isOn ? "on" : "off";
    });
    document.querySelectorAll("button[data-alpha]").forEach(function (b) {
      b.setAttribute("aria-pressed", parseFloat(b.dataset.alpha) === state.alpha ? "true" : "false");
    });
    $("sort").setAttribute("aria-pressed", state.sort ? "true" : "false");
  }

  // ------------------------------------------------------------------ running
  function clearResults() {
    state.job++;                       // stops a run that is still in progress
    state.hits = null; state.done = 0; state.fp = 0;
    drawControls(); drawNumbers(true); drawGrid();
  }

  // Runs n studies. The studies are the same ones that
  // FPSim.runSimulation(opts, n, seed) would return.
  function run(n, instantly) {
    var job = ++state.job;
    var o = opts();
    var rng = S.makeRng(state.seed);
    state.seed += 1;                   // the next run draws new studies
    state.n = n; state.hits = new Uint8Array(n); state.done = 0; state.fp = 0;

    function batch(limit, budget) {
      var t0 = Date.now(), c = 0;
      while (state.done < n && c < limit) {
        if (S.simulateStudy(o, rng).significant) { state.hits[state.done] = 1; state.fp++; }
        state.done++; c++;
        if (budget && (c & 15) === 0 && Date.now() - t0 > budget) break;
      }
    }
    if (instantly || reduced) {
      batch(n, 0);
      drawNumbers(true); drawGrid();
      return;
    }
    var perFrame = Math.ceil(n / 45);
    (function frame() {
      if (job !== state.job) return;
      batch(perFrame, 14);
      var finished = state.done >= n;
      drawNumbers(finished); drawGrid();
      if (!finished) window.requestAnimationFrame(frame);
    })();
  }

  // ------------------------------------------------------------------- events
  document.querySelectorAll("button.dof").forEach(function (b) {
    b.addEventListener("click", function () {
      state[b.dataset.dof] = !state[b.dataset.dof];
      clearResults();
    });
  });
  document.querySelectorAll("button[data-alpha]").forEach(function (b) {
    b.addEventListener("click", function () {
      state.alpha = parseFloat(b.dataset.alpha);
      clearResults();
    });
  });
  $("run1").addEventListener("click", function () { run(1000, false); });
  $("run10").addEventListener("click", function () { run(10000, false); });
  $("sort").addEventListener("click", function () {
    state.sort = !state.sort; drawControls(); drawGrid();
  });
  if (window.ResizeObserver) new ResizeObserver(drawGrid).observe($("wrap"));
  else window.addEventListener("resize", drawGrid);

  // --------------------------------------------------------------------- start
  drawControls(); drawNumbers(true); drawGrid();
  var auto = parseInt(params.get("run"), 10);
  if (isFinite(auto) && auto >= 1) run(Math.min(auto, 20000), true);
})();
