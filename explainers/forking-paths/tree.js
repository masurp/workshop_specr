/* The tree behind the garden of forking paths, kept free of the DOM so that
   tests/explainers/steps.test.mjs can load it.

     MVATree.build(levels)
       levels: one array of option labels per decision, in order. Every node
       of one decision gets all options of the next one as children.
       Returns { root, byDepth, leaves }. A node is
       { id, depth, label, index, parent, children, leaf }, where index counts
       the nodes of its depth from the top and leaf is the leaf number (or -1).

     MVATree.layout(tree, top, gap)
       Sets node.y: leaves sit gap apart starting at top, every other node
       sits midway between its first and last child.

     MVATree.PICK, MVATree.RESULTS
       The highlighted path and the illustrative result of each end point.

     MVATree.path(tree, choices)
       The nodes from the root to the node reached by taking option
       choices[0] of the first decision, choices[1] of the second, and so on.
       Throws a RangeError for an option that does not exist.               */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MVATree = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  /* the decisions of the figure */
  var LEVELS = [
    ["With outliers", "Without outliers"],
    ["Linear regression", "Negative binomial", "Poisson regression"],
    ["Manifest indicator", "Latent variable"],
    ["", ""]
  ];
  /* the path the figure picks out: with outliers, negative binomial, latent variable, first option */
  var PICK = [0, 1, 1, 0];
  /* Illustrative results per end point, top to bottom. Invented for the figure:
     most are not significant, a few are, and the picked one is. */
  var RESULTS = "ns ns ns neg ns ns pos ns ns ns ns ns ns ns pos ns ns ns ns pos ns neg ns ns".split(" ");

  function build(levels) {
    var rootNode = { id: "n", depth: 0, label: "Data set", index: 0, parent: null, children: [], leaf: -1 };
    var byDepth = [[rootNode]];
    for (var d = 0; d < levels.length; d++) {
      var row = [];
      byDepth[d].forEach(function (p) {
        levels[d].forEach(function (label, k) {
          var node = { id: p.id + "-" + k, depth: d + 1, label: label, index: row.length, parent: p, children: [], leaf: -1 };
          p.children.push(node); row.push(node);
        });
      });
      byDepth.push(row);
    }
    var leaves = byDepth[byDepth.length - 1];
    leaves.forEach(function (n, i) { n.leaf = i; });
    return { root: rootNode, byDepth: byDepth, leaves: leaves };
  }

  function layout(tree, top, gap) {
    tree.leaves.forEach(function (n, i) { n.y = top + i * gap; });
    for (var d = tree.byDepth.length - 2; d >= 0; d--) {
      tree.byDepth[d].forEach(function (n) {
        n.y = (n.children[0].y + n.children[n.children.length - 1].y) / 2;
      });
    }
    return tree;
  }

  function path(tree, choices) {
    var node = tree.root, out = [node];
    choices.forEach(function (k, d) {
      if (!node.children[k]) throw new RangeError("decision " + (d + 1) + " has no option " + k);
      node = node.children[k]; out.push(node);
    });
    return out;
  }

  return { LEVELS: LEVELS, PICK: PICK, RESULTS: RESULTS, build: build, layout: layout, path: path };
});
