/* Interface of the combinatorial-explosion tool. The counting comes from
   count.js (global Explosion); this file keeps the list of decisions, builds
   the rows and draws the field of dots. */
(function () {
  "use strict";
  var X = window.Explosion;
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(window.location.search);

  var LABELS = ["Independent variable", "Dependent variable", "Control variables", "Model",
                "Subset", "Outlier rule", "Imputation", "Transformation"];
  var MAX_DECISIONS = 8, MIN_OPT = 2, MAX_OPT = 6, MAX_DOTS = 4096;

  // The specr call behind each of the four workshop setups (shown in the note).
  var CALLS = {
    xy: "setup(data = example_data, x = c(\"x1\", \"x2\", \"x3\", \"x4\"), y = c(\"y1\", \"y2\", \"y3\", \"y4\"), model = \"lm\")",
    control: "the same call with controls = \"c1\": every model is fitted without and with the control variable",
    models: "model = c(\"lm\", \"glm\") and controls = c(\"c1\", \"c2\", \"c3\", \"c4\"): specr combines the four controls in all 16 ways, which equals four binary decisions",
    subsets: "additionally subsets = list(group1 = c(\"young\", \"middle\", \"old\")): three subsets and the full sample"
  };

  var state = { decisions: [], arbitrary: false, preset: null };

  function fmtInt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function css(name) { return getComputedStyle(document.body).getPropertyValue(name).trim(); }
  function clampOpt(n) { return Math.max(MIN_OPT, Math.min(MAX_OPT, n)); }

  function loadPreset(key) {
    if (!X.PRESETS[key]) return false;
    state.decisions = X.PRESETS[key].map(function (d) {
      return { label: d.label, options: d.options, equivalent: false };
    });
    state.preset = key;
    return true;
  }

  function nextLabel() {
    var used = state.decisions.map(function (d) { return d.label; });
    for (var i = 0; i < LABELS.length; i++) if (used.indexOf(LABELS[i]) < 0) return LABELS[i];
    return LABELS[state.decisions.length % LABELS.length];
  }

  // What the counting functions see: marks only count while the mode is on.
  function counted() {
    return state.decisions.map(function (d) {
      return { options: d.options, equivalent: state.arbitrary && d.equivalent };
    });
  }

  // ------------------------------------------------------- address parameters
  (function () {
    if (!loadPreset(params.get("preset") || "")) {
      var d = (params.get("d") || "").split(",").map(function (s) { return parseInt(s, 10); })
        .filter(function (n) { return isFinite(n); }).slice(0, MAX_DECISIONS);
      if (d.length) {
        d.forEach(function (n) {
          state.decisions.push({ label: nextLabel(), options: clampOpt(n), equivalent: false });
        });
      } else {
        state.decisions.push({ label: LABELS[0], options: 2, equivalent: false });
      }
    }
    if (params.has("arb")) state.arbitrary = true;
    (params.get("eq") || "").split(",").forEach(function (s) {
      var i = parseInt(s, 10) - 1;
      if (state.decisions[i]) { state.decisions[i].equivalent = true; state.arbitrary = true; }
    });
  })();

  // --------------------------------------------------------------------- rows
  function button(cls, text, label, key, handler) {
    var b = document.createElement("button");
    b.type = "button"; b.className = cls; b.textContent = text;
    b.setAttribute("aria-label", label); b.dataset.key = key;
    b.addEventListener("click", handler);
    return b;
  }

  function renderRows() {
    var active = document.activeElement && document.activeElement.dataset
      ? document.activeElement.dataset.key : null;
    var list = $("rows");
    list.textContent = "";
    state.decisions.forEach(function (d, i) {
      var li = document.createElement("li");
      if (state.arbitrary && d.equivalent) li.className = "eq";

      var idx = document.createElement("span");
      idx.className = "idx"; idx.textContent = i + 1; idx.setAttribute("aria-hidden", "true");
      li.appendChild(idx);

      var sel = document.createElement("select");
      sel.setAttribute("aria-label", "Name of decision " + (i + 1));
      sel.dataset.key = "sel-" + i;
      var names = LABELS.indexOf(d.label) < 0 ? [d.label].concat(LABELS) : LABELS;
      names.forEach(function (name) {
        var o = document.createElement("option");
        o.value = name; o.textContent = name; o.selected = name === d.label;
        sel.appendChild(o);
      });
      sel.addEventListener("change", function () { d.label = sel.value; state.preset = null; render(); });
      li.appendChild(sel);

      var minus = button("", "−", "One option fewer for " + d.label, "minus-" + i, function () {
        d.options = clampOpt(d.options - 1); state.preset = null; render();
      });
      minus.disabled = d.options <= MIN_OPT;
      var plus = button("", "+", "One option more for " + d.label, "plus-" + i, function () {
        d.options = clampOpt(d.options + 1); state.preset = null; render();
      });
      plus.disabled = d.options >= MAX_OPT;
      var val = document.createElement("span");
      val.className = "opt"; val.textContent = d.options;
      val.setAttribute("aria-label", d.options + " options");
      var ol = document.createElement("span");
      ol.className = "optlab"; ol.textContent = "options";
      li.appendChild(minus); li.appendChild(val); li.appendChild(plus); li.appendChild(ol);

      if (state.arbitrary) {
        var e = button("e", "Arbitrary", "All options of " + d.label + " are equally justified", "eq-" + i, function () {
          d.equivalent = !d.equivalent; render();
        });
        e.setAttribute("aria-pressed", d.equivalent ? "true" : "false");
        li.appendChild(e);
      }
      li.appendChild(button("rm", "×", "Remove " + d.label, "rm-" + i, function () {
        state.decisions.splice(i, 1); state.preset = null; render();
      }));
      list.appendChild(li);
    });
    if (!state.decisions.length) {
      var none = document.createElement("li");
      none.className = "empty"; none.style.border = "0"; none.style.background = "transparent";
      none.textContent = "No decision yet. Without a decision there is a single analysis.";
      list.appendChild(none);
    }
    if (active) {
      var again = document.querySelector('[data-key="' + active + '"]');
      if (again && !again.disabled) again.focus();
      else if (/^(minus|plus)-/.test(active)) {
        var other = document.querySelector('[data-key="' + (active.indexOf("minus") === 0 ? "plus" : "minus") + active.slice(active.indexOf("-")) + '"]');
        if (other) other.focus();
      } else $("add").focus();
    }
  }

  // ------------------------------------------------------------------ numbers
  function renderNumbers() {
    var ds = counted();
    var n = X.total(ds), j = X.justified(ds), s = X.share(ds);
    $("total").textContent = fmtInt(n);
    $("just").textContent = fmtInt(j);
    $("formula").innerHTML = ds.length
      ? '<span class="f">' + ds.map(function (d) { return d.options; }).join(" × ") +
        (ds.length > 1 ? " = " + fmtInt(n) : "") + "</span><br>" +
        (ds.length === 1 ? "one decision with " + ds[0].options + " options" : ds.length + " decisions multiplied")
      : "A single analysis without any decision.";
    var nEq = ds.filter(function (d) { return d.equivalent; }).length;
    $("share").innerHTML = '<span class="f">' + X.formatShare(s) + "</span> of all specifications<br>" +
      (nEq === 0 ? "if exactly one option per decision is justified"
                 : "if " + nEq + (nEq === 1 ? " decision is" : " decisions are") + " arbitrary and the " +
                   (ds.length - nEq === 1 ? "other has" : "others have") + " one justified option");
    if (nEq === ds.length && ds.length) {
      $("share").innerHTML = '<span class="f">100%</span> of all specifications<br>if every decision is arbitrary';
    }

    $("add").disabled = state.decisions.length >= MAX_DECISIONS;
    $("arb").setAttribute("aria-pressed", state.arbitrary ? "true" : "false");
    $("hint").textContent = state.arbitrary
      ? "A decision marked as arbitrary has options that are all equally justified, so each of them counts. Every other decision has one justified option."
      : "The count assumes that exactly one option of every decision can be justified on substantive grounds. " +
        (state.decisions.length >= MAX_DECISIONS ? "The tool holds up to eight decisions." : "");

    $("capn").textContent = n <= MAX_DOTS
      ? (n === 1 ? "The dot is the single specification." : "Each dot is one specification.")
      : "The first " + fmtInt(MAX_DOTS) + " of " + fmtInt(n) + " specifications are drawn.";

    var src = "Del Giudice and Gangestad (2021): five binary decisions expand the multiverse by 32 times, and one justifiable option per decision leaves 3% of it.";
    $("note").textContent = state.preset && CALLS[state.preset]
      ? "Counted with specr 1.1.0: " + CALLS[state.preset] + ". " + src
      : "Source: " + src;

    document.querySelectorAll("button[data-preset]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.dataset.preset === state.preset ? "true" : "false");
      b.style.borderColor = b.dataset.preset === state.preset ? "var(--accent)" : "";
      b.style.color = b.dataset.preset === state.preset ? "var(--accent)" : "";
    });
  }

  // --------------------------------------------------------------------- dots
  function drawDots() {
    var wrap = $("wrap"), cv = $("cv");
    var r = wrap.getBoundingClientRect();
    var fullW = Math.max(50, r.width), fullH = Math.max(50, r.height);
    var dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(fullW * dpr); cv.height = Math.round(fullH * dpr);
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, fullW, fullH);
    var PAD = 5;                       // room for the ring around a justified dot
    var w = fullW - 2 * PAD, h = fullH - 2 * PAD;
    ctx.translate(PAD, PAD);

    var ds = counted();
    var n = Math.min(X.total(ds), MAX_DOTS);
    var cols = 1, cell = 0, c, s;
    for (c = 1; c <= n; c++) {
      s = Math.min(w / c, h / Math.ceil(n / c));
      if (s > cell) { cell = s; cols = c; }
    }
    cell = Math.min(cell, 46);
    var rad = Math.max(0.9, cell * 0.36);
    var ox = (w - cols * cell) / 2;
    var accent = css("--accent"), grey = css("--faint");

    var just = [], i;
    ctx.fillStyle = grey; ctx.globalAlpha = 0.6;
    ctx.beginPath();
    for (i = 0; i < n; i++) {
      if (X.isJustified(ds, i)) { just.push(i); continue; }
      var x = ox + (i % cols + 0.5) * cell, y = (Math.floor(i / cols) + 0.5) * cell;
      ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, 2 * Math.PI);
    }
    ctx.fill();
    ctx.globalAlpha = 1;
    // A ring keeps a few justified dots visible among thousands of others.
    var halo = rad < 5 && just.length <= 64;
    for (var pass = halo ? 0 : 1; pass < 2; pass++) {
      ctx.fillStyle = accent;
      ctx.strokeStyle = accent; ctx.lineWidth = 1;
      for (i = 0; i < just.length; i++) {
        var jx = ox + (just[i] % cols + 0.5) * cell, jy = (Math.floor(just[i] / cols) + 0.5) * cell;
        var rr = pass === 0 ? rad + 2.5 : Math.max(rad, halo ? 2.2 : rad);
        ctx.beginPath(); ctx.arc(jx, jy, rr, 0, 2 * Math.PI);
        if (pass === 0) ctx.stroke(); else ctx.fill();
      }
    }
  }

  function render() { renderRows(); renderNumbers(); drawDots(); }

  // ------------------------------------------------------------------- events
  $("add").addEventListener("click", function () {
    if (state.decisions.length >= MAX_DECISIONS) return;
    state.decisions.push({ label: nextLabel(), options: 2, equivalent: false });
    state.preset = null; render();
  });
  $("arb").addEventListener("click", function () { state.arbitrary = !state.arbitrary; render(); });
  document.querySelectorAll("button[data-preset]").forEach(function (b) {
    b.addEventListener("click", function () { loadPreset(b.dataset.preset); render(); });
  });
  if (window.ResizeObserver) new ResizeObserver(drawDots).observe($("wrap"));
  else window.addEventListener("resize", drawDots);

  render();
})();
