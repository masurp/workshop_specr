// Tests for the browser-free logic of the three lecture explainers
// (explainers/forking-paths, explainers/specification-universe, explainers/orion).
// Run: node --test tests/explainers/steps.test.mjs
//
// The scripts are the very files the pages load with <script src>. They are
// evaluated here in a bare context that only has a `window`, as in a browser.
// Every expected value is derived from the brief of the explainers or by hand
// (see the comment on each case), never from the code under test.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../explainers");
function load(rel, global) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), "utf8"), ctx, { filename: rel });
  return ctx.window[global];
}
// plain copies, so that deepEqual does not trip over the other realm's prototypes
const plain = (x) => JSON.parse(JSON.stringify(x));
const eq = (actual, expected) => assert.deepEqual(plain(actual), expected);

// Last step of each explainer, from the brief: forking paths has steps 0..5,
// the specification universe 0..6, Orion 0..5.
const EXPLAINERS = { "forking-paths": 5, "specification-universe": 6, "orion": 5 };

for (const [name, full] of Object.entries(EXPLAINERS)) {
  const S = load(`${name}/steps.js`, "MVASteps");

  test(`${name}: the full sequence ends at step ${full}`, () => {
    assert.equal(S.FULL, full);
  });

  test(`${name}: ?to=N caps the last step`, () => {
    assert.equal(S.capMax("?to=2", 5), 2);          // brief: "?to=2" caps max at 2
    assert.equal(S.capMax("?dark&to=3", 6), 3);     // second parameter
    assert.equal(S.capMax("?to=1&dark", 6), 1);     // first parameter
    assert.equal(S.capMax("?to=0", 5), 0);          // lower boundary: only step 0
    assert.equal(S.capMax("?to=5", 5), 5);          // exactly the last step
  });

  test(`${name}: a missing, too large or malformed ?to leaves the full sequence`, () => {
    assert.equal(S.capMax("", 5), 5);
    assert.equal(S.capMax(undefined, 5), 5);
    assert.equal(S.capMax("?dark", 5), 5);
    assert.equal(S.capMax("?to=6", 5), 5);          // one past the end: a cap cannot add steps
    assert.equal(S.capMax("?to=99", 5), 5);
    assert.equal(S.capMax("?to=abc", 5), 5);
    assert.equal(S.capMax("?to=", 5), 5);
    assert.equal(S.capMax("?to=-1", 5), 5);
    assert.equal(S.capMax("?to=2x", 5), 5);         // not a number
    assert.equal(S.capMax("?goto=2", 5), 5);        // another parameter that ends in "to"
  });

  test(`${name}: #N opens step N, clamped to 0..max`, () => {
    assert.equal(S.startStep("#3", 5), 3);
    assert.equal(S.startStep("#0", 5), 0);
    assert.equal(S.startStep("#5", 5), 5);          // exactly max
    assert.equal(S.startStep("#6", 5), 5);          // one past max
    assert.equal(S.startStep("#9", 5), 5);          // brief: hash "#9" with max 5 -> 5
    assert.equal(S.startStep("#4", 2), 2);          // a capped sequence
    assert.equal(S.startStep("#-2", 5), 0);         // below the first step
  });

  test(`${name}: no hash or garbage opens step 0`, () => {
    assert.equal(S.startStep("", 5), 0);
    assert.equal(S.startStep(undefined, 5), 0);
    assert.equal(S.startStep("#", 5), 0);
    assert.equal(S.startStep("#abc", 5), 0);        // brief: garbage -> 0
    assert.equal(S.startStep("#NaN", 5), 0);
  });

  test(`${name}: resolve combines ?to and # for this explainer`, () => {
    eq((S.resolve("", "")), { max: full, start: 0 });
    eq((S.resolve("?to=2", "")), { max: 2, start: 0 });
    eq((S.resolve("?to=2", "#4")), { max: 2, start: 2 });   // the cap also binds the hash
    eq((S.resolve("?dark", "#3")), { max: full, start: 3 });
    eq((S.resolve("", "#99")), { max: full, start: full });
  });

  // House rules of the brief, checked on the page as shipped: it loads the
  // tested steps.js and the shared files by relative path and asks no other
  // host for anything.
  test(`${name}: the page loads its steps.js and nothing from another host`, () => {
    const html = fs.readFileSync(path.join(ROOT, name, "index.html"), "utf8");
    const refs = [...html.matchAll(/(?:src|href)\s*=\s*"([^"]*)"/g)].map((m) => m[1]);
    for (const need of ["steps.js", "../shared/base.css", "../shared/base.js", "../shared/stepnav.js"]) {
      assert.ok(refs.includes(need), `missing reference to ${need}`);
    }
    for (const r of refs) {
      assert.ok(!/^(?:[a-z]+:)?\/\//i.test(r), `external reference: ${r}`);
      assert.ok(fs.existsSync(path.join(ROOT, name, r)), `reference does not resolve: ${r}`);
    }
    assert.doesNotMatch(html, /\bfetch\s*\(|XMLHttpRequest|@import|url\(\s*["']?(?:https?:)?\/\//);
    assert.match(html, /MVASteps\.resolve\(location\.search, location\.hash\)/);
  });
}

// ---- the tree of the garden of forking paths --------------------------------
const T = load("forking-paths/tree.js", "MVATree");

test("forking paths: 2 x 3 x 2 x 2 decisions give 1, 2, 6, 12 and 24 nodes per level", () => {
  // by hand: 1 data set; 2 subsets; 2*3 = 6 models; 6*2 = 12 estimations; 12*2 = 24 end points
  const tree = T.build(T.LEVELS);
  eq(tree.byDepth.map((row) => row.length), [1, 2, 6, 12, 24]);
  assert.equal(tree.leaves.length, 24);
  eq(tree.leaves.map((n) => n.leaf), [...Array(24).keys()]);   // numbered top to bottom
  assert.ok(tree.byDepth[3].every((n) => n.leaf === -1));                    // inner nodes are not end points
});

test("forking paths: the labels are those of the original figure, in its order", () => {
  const tree = T.build(T.LEVELS);
  assert.equal(tree.root.label, "Data set");
  eq(tree.byDepth[1].map((n) => n.label), ["With outliers", "Without outliers"]);
  eq(tree.byDepth[2].map((n) => n.label),
    ["Linear regression", "Negative binomial", "Poisson regression",
     "Linear regression", "Negative binomial", "Poisson regression"]);
  eq(tree.byDepth[3].slice(0, 4).map((n) => n.label),
    ["Manifest indicator", "Latent variable", "Manifest indicator", "Latent variable"]);
});

test("forking paths: every node hangs under the right parent", () => {
  const tree = T.build(T.LEVELS);
  // the 4th model node (index 3) is the first one under "Without outliers"
  assert.equal(tree.byDepth[2][3].parent.label, "Without outliers");
  assert.equal(tree.byDepth[2][2].parent.label, "With outliers");
  // end points 4..7 belong to With outliers > Negative binomial (0*12 + 1*4 = 4)
  for (const i of [4, 5, 6, 7]) assert.equal(tree.leaves[i].parent.parent.label, "Negative binomial");
  assert.equal(tree.leaves[8].parent.parent.label, "Poisson regression");
  assert.equal(tree.leaves[12].parent.parent.parent.label, "Without outliers");
});

test("forking paths: a small tree by hand", () => {
  // levels a|b then x|y|z: 2 and 6 nodes; b's children are the 4th to 6th
  const tree = T.build([["a", "b"], ["x", "y", "z"]]);
  eq(tree.byDepth.map((row) => row.length), [1, 2, 6]);
  eq(tree.byDepth[1][1].children.map((n) => n.index), [3, 4, 5]);
  eq(tree.byDepth[1][1].children.map((n) => n.label), ["x", "y", "z"]);
  // no decisions at all: the data set is the only end point
  const bare = T.build([]);
  assert.equal(bare.leaves.length, 1);
  assert.equal(bare.leaves[0].label, "Data set");
});

test("forking paths: the highlighted path of the figure", () => {
  // brief: With outliers > Negative binomial > Latent variable > one end point.
  // End point number by hand: 0*12 + 1*4 + 1*2 + 0 = 6.
  const tree = T.build(T.LEVELS);
  const p = T.path(tree, T.PICK);
  eq(p.slice(0, 4).map((n) => n.label), ["Data set", "With outliers", "Negative binomial", "Latent variable"]);
  assert.equal(p.length, 5);
  assert.equal(p[4].leaf, 6);
  // the last path of all: 1*12 + 2*4 + 1*2 + 1 = 23
  assert.equal(T.path(tree, [1, 2, 1, 1])[4].leaf, 23);
  // a partial path stops at an inner node
  assert.equal(T.path(tree, [1, 0])[2].label, "Linear regression");
});

test("forking paths: an option that does not exist is an error, not a silent undefined", () => {
  const tree = T.build(T.LEVELS);
  assert.throws(() => T.path(tree, [0, 3]), { name: "RangeError", message: "decision 2 has no option 3" });
  assert.throws(() => T.path(tree, [2]), { name: "RangeError", message: "decision 1 has no option 2" });
});

test("forking paths: layout puts end points gap apart and parents midway between their children", () => {
  // top 0, gap 10, by hand: end points at 0, 10, ..., 230.
  // first estimation node (0+10)/2 = 5, second (20+30)/2 = 25;
  // first model node (5+25)/2 = 15, the next two 55 and 95;
  // With outliers (15+95)/2 = 55, Without outliers 55 + 120 = 175; data set (55+175)/2 = 115.
  const tree = T.layout(T.build(T.LEVELS), 0, 10);
  assert.equal(tree.leaves[0].y, 0);
  assert.equal(tree.leaves[23].y, 230);
  eq(tree.byDepth[3].slice(0, 2).map((n) => n.y), [5, 25]);
  eq(tree.byDepth[2].slice(0, 3).map((n) => n.y), [15, 55, 95]);
  eq(tree.byDepth[1].map((n) => n.y), [55, 175]);
  assert.equal(tree.root.y, 115);
  // a shifted start moves everything along: top 58 puts the first end point at 58
  assert.equal(T.layout(T.build(T.LEVELS), 58, 19).leaves[1].y, 77);
});

test("forking paths: illustrative results cover all 24 end points, mostly not significant, the picked one significant", () => {
  // brief: "most grey, a few coloured, the highlighted one significant"; three result kinds
  const tree = T.build(T.LEVELS);
  assert.equal(T.RESULTS.length, 24);
  assert.ok(T.RESULTS.every((r) => ["neg", "ns", "pos"].includes(r)));
  const count = (k) => T.RESULTS.filter((r) => r === k).length;
  assert.ok(count("ns") > 12, "most end points are not significant");
  assert.ok(count("neg") >= 1 && count("pos") >= 1, "both directions occur");
  assert.notEqual(T.RESULTS[T.path(tree, T.PICK)[4].leaf], "ns");
});
