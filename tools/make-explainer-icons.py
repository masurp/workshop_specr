#!/usr/bin/env python3
"""Draw one small pictogram per explainer and write them into
_extensions/mva/explainer-icons.lua (inline SVG, coloured through CSS classes
so that light and dark mode both work). Run from the project root:

    python3 tools/make-explainer-icons.py

Each pictogram shows the idea of its explainer in the visual language of the
workshop figures:

  orion                   stars, and the lines we draw between them
  forking-paths           one data set, decisions that branch, one path taken
  false-positives         false-positive rate per degree of freedom (Simmons
                          et al., 2011, Table 1, p < .05) against the nominal 5%
  specification-universe  all possible, valid, non-redundant, reported
  curve-builder           choices switched on and off, and the curve they give
  explosion               five binary decisions: 32 specifications, 1 justified
"""
import pathlib
import random

ROOT = pathlib.Path(__file__).resolve().parent.parent
W, H = 240, 110


def r(x):
    return f"{x:.1f}".rstrip("0").rstrip(".")


def svg(body, label):
    return (f'<svg class="mva-xicon" viewBox="0 0 {W} {H}" role="img" aria-label="{label}" '
            f'preserveAspectRatio="xMidYMid meet">{body}</svg>')


def panel(x0=26, y0=8, x1=232, y1=92, ys=()):
    """A ggplot-like panel: light ground, white grid lines."""
    out = [f'<rect class="pn" x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" rx="3"/>']
    for y in ys:
        out.append(f'<line class="gd" x1="{x0}" x2="{x1}" y1="{r(y)}" y2="{r(y)}"/>')
    return out


# ------------------------------------------------------------------ orion
def orion():
    rng = random.Random(11)
    out = []
    for _ in range(46):
        out.append(f'<circle class="star-f" cx="{r(rng.uniform(6, 234))}" '
                   f'cy="{r(rng.uniform(6, 104))}" r="{r(rng.uniform(.6, 1.4))}"/>')
    # Orion, on its side: shoulders, belt, feet
    pts = {"bet": (58, 30), "bel": (62, 80), "a1": (108, 50), "a2": (118, 55), "a3": (128, 60),
           "sai": (176, 30), "rig": (182, 84), "head": (34, 56)}
    lines = [("bet", "a1"), ("bel", "a1"), ("a3", "sai"), ("a3", "rig"),
             ("a1", "a2"), ("a2", "a3"), ("bet", "head"), ("bel", "head")]
    for a, b in lines:
        (x1, y1), (x2, y2) = pts[a], pts[b]
        out.append(f'<line class="fig" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}"/>')
    for k, (x, y) in pts.items():
        out.append(f'<circle class="star" cx="{x}" cy="{y}" r="{3.6 if k in ("bet", "rig") else 2.8}"/>')
    # a second figure through the same stars, dashed
    out.append('<polyline class="fig2" points="58,30 118,55 182,84 210,40 176,30"/>')
    return svg("".join(out), "Stars joined into the figure of Orion, and into another figure")


# ------------------------------------------------------------------ forking paths
def forking_paths():
    out = []
    x = [18, 70, 122, 174, 214]
    levels = [1, 2, 4, 8]
    nodes = [[(x[0], 55)]]
    for d in range(1, 4):
        n = levels[d]
        nodes.append([(x[d], 8 + (i + .5) * (94 / n)) for i in range(n)])
    leaves = [(x[4], 8 + (i + .5) * (94 / 16)) for i in range(16)]
    nodes.append(leaves)
    path = [0, 1, 2, 5, 10]
    for d in range(1, 5):
        for i, (cx, cy) in enumerate(nodes[d]):
            px, py = nodes[d - 1][i // 2]
            on = path[d] == i and path[d - 1] == i // 2
            out.append(f'<path class="{"br-on" if on else "br"}" '
                       f'd="M{px} {r(py)} C{r((px + cx) / 2)} {r(py)} {r((px + cx) / 2)} {r(cy)} {cx} {r(cy)}"/>')
    res = ["ns", "ns", "pos", "ns", "ns", "neg", "ns", "ns", "ns", "ns", "pos", "ns", "ns", "neg", "ns", "pos"]
    for i, (cx, cy) in enumerate(leaves):
        out.append(f'<circle class="pt {res[i]}" cx="{cx + 6}" cy="{r(cy)}" r="2.4"/>')
    for d in range(4):
        for i, (cx, cy) in enumerate(nodes[d]):
            on = path[d] == i
            out.append(f'<circle class="{"nd-on" if on else "nd"}" cx="{cx}" cy="{r(cy)}" r="{4 if d == 0 else 3}"/>')
    return svg("".join(out), "A decision tree from one data set to sixteen results, one path highlighted")


# ------------------------------------------------------------------ false positives
def false_positives():
    data = [("", 5.0), ("A", 9.5), ("B", 7.7), ("C", 11.7), ("D", 12.6), ("A–D", 60.7)]
    y0, y1, top = 92, 8, 64.0
    def y(v): return y0 - v / top * (y0 - y1)
    out = panel(ys=[y(v) for v in (20, 40, 60)])
    for v in (0, 20, 40, 60):
        out.append(f'<text class="ax" x="22" y="{r(y(v) + 3)}" text-anchor="end">{v}</text>')
    bw, gap, x = 24, 9, 38
    for lab, v in data:
        cls = "bar0" if lab == "" else "bar"
        out.append(f'<rect class="{cls}" x="{x}" y="{r(y(v))}" width="{bw}" height="{r(y0 - y(v))}"/>')
        out.append(f'<text class="ax" x="{x + bw / 2}" y="104" text-anchor="middle">{lab or "none"}</text>')
        x += bw + gap
    out.append(f'<line class="nom" x1="26" x2="232" y1="{r(y(5))}" y2="{r(y(5))}"/>')
    out.append('<line class="nom" x1="36" x2="50" y1="17" y2="17"/>')
    out.append('<text class="ax nomt" x="54" y="20">nominal 5%</text>')
    return svg("".join(out), "False-positive rates rise from 5 percent to 61 percent as degrees of freedom are combined")


# ------------------------------------------------------------------ universe
def universe():
    out = [
        '<ellipse class="u0" cx="120" cy="55" rx="112" ry="50"/>',
        '<ellipse class="u1" cx="132" cy="58" rx="80" ry="38"/>',
        '<ellipse class="u2" cx="142" cy="61" rx="50" ry="25"/>',
        '<text class="ax" x="22" y="58">all</text>',
        '<text class="ax" x="58" y="62">valid</text>',
    ]
    for cx, cy in [(130, 56), (146, 66), (160, 54), (138, 70)]:
        out.append(f'<circle class="rep" cx="{cx}" cy="{cy}" r="3.2"/>')
    out.append('<text class="ax" x="142" y="45" text-anchor="middle">non-redundant</text>')
    return svg("".join(out), "Nested sets: all possible, valid and non-redundant specifications, with a few reported ones")


# ------------------------------------------------------------------ curve builder
def curve_builder():
    est = [-.3, -.18, -.1, -.04, .01, .06, .1, .15, .2, .27, .34, .44]
    half = .12
    out = []
    # chips
    for i, on in enumerate([1, 1, 0, 1, 0, 1]):
        y = 10 + i * 15
        out.append(f'<rect class="{"chip-on" if on else "chip"}" x="4" y="{y}" width="40" height="11" rx="5.5"/>')
        out.append(f'<circle class="{"knob-on" if on else "knob"}" cx="{37 if on else 11}" cy="{y + 5.5}" r="3.6"/>')
    x0, x1, top, bottom = 62, 232, 8, 66
    def y(v): return bottom - (v + .5) / 1.05 * (bottom - top)
    out += panel(56, 4, 236, 70, ys=[y(-.25), y(.25)])
    out.append(f'<line class="zero" x1="56" x2="236" y1="{r(y(0))}" y2="{r(y(0))}"/>')
    xs = [x0 + i * (x1 - x0) / 11 for i in range(12)]
    for xx, e in zip(xs, est):
        c = "pos" if e - half > 0 else "neg" if e + half < 0 else "ns"
        out.append(f'<line class="ci {c}" x1="{r(xx)}" x2="{r(xx)}" y1="{r(y(e - half))}" y2="{r(y(e + half))}"/>')
        out.append(f'<circle class="pt {c}" cx="{r(xx)}" cy="{r(y(e))}" r="2.8"/>')
    rng = random.Random(5)
    for k in range(3):
        for xx in xs:
            yy = 78 + k * 10 + rng.randrange(2) * 4
            out.append(f'<rect class="tick" x="{r(xx - 1.3)}" y="{yy}" width="2.6" height="3.4"/>')
    return svg("".join(out), "Switches for analytical choices next to the specification curve they produce")


# ------------------------------------------------------------------ explosion
def explosion():
    out = []
    # 1, 2, 4, 8, 16, 32 specifications: one column per number of binary decisions
    x = 10
    for k in range(6):
        n = 2 ** k
        cols = max(1, 2 ** (k // 2))
        rows = n // cols
        step = 8.2
        h = rows * step
        for i in range(n):
            cx = x + (i % cols) * step
            cy = 92 - (i // cols) * step
            out.append(f'<circle class="{"just" if i == 0 else "dot"}" cx="{r(cx)}" cy="{r(cy)}" r="3.1"/>')
        out.append(f'<text class="ax" x="{r(x + (cols - 1) * step / 2)}" y="105" text-anchor="middle">{n}</text>')
        x += cols * step + 16
    out.append('<circle class="just" cx="10" cy="10" r="3.1"/>')
    out.append('<text class="ax" x="17" y="13">justified</text>')
    return svg("".join(out), "With every binary decision the number of specifications doubles, and one of them is justified")


# ------------------------------------------------------------------ exercises
def ex1():
    """Exercise I: four models estimated by hand, compared as a small curve."""
    est = [(-.01, .035), (.025, .034), (.059, .037), (.08, .036)]
    labs = ["M1", "M3", "M2", "M4"]
    x0, x1, top, bottom = 52, 222, 10, 86
    def y(v): return bottom - (v + .06) / .2 * (bottom - top)
    out = panel(40, 6, 234, 92, ys=[y(0.05), y(0.1)])
    out.append(f'<line class="zero" x1="40" x2="234" y1="{r(y(0))}" y2="{r(y(0))}"/>')
    xs = [x0 + 18 + i * (x1 - x0 - 36) / 3 for i in range(4)]
    for xx, (e, h), lab in zip(xs, est, labs):
        c = "pos" if e - h > 0 else "ns"
        out.append(f'<line class="ci {c} ci-thick" x1="{r(xx)}" x2="{r(xx)}" y1="{r(y(e - h))}" y2="{r(y(e + h))}"/>')
        out.append(f'<circle class="pt {c}" cx="{r(xx)}" cy="{r(y(e))}" r="4"/>')
        out.append(f'<text class="ax" x="{r(xx)}" y="104" text-anchor="middle">{lab}</text>')
    out.append('<text class="code" x="4" y="22">lm()</text>')
    out.append('<text class="code" x="4" y="36">lm()</text>')
    out.append('<text class="code" x="4" y="50">lm()</text>')
    out.append('<text class="code" x="4" y="64">lm()</text>')
    return svg("".join(out), "Four regression models estimated by hand and compared side by side")


def ex2():
    """Exercise II: the full specr picture, curve and choice panel."""
    rng = random.Random(9)
    est = sorted(rng.gauss(.5, .07) for _ in range(24))
    x0, x1, top, bottom = 10, 230, 6, 58
    def y(v): return bottom - (v - .25) / .5 * (bottom - top)
    out = panel(4, 2, 236, 62, ys=[y(.4), y(.6)])
    xs = [x0 + i * (x1 - x0) / 23 for i in range(24)]
    for xx, e in zip(xs, est):
        out.append(f'<line class="ci pos" x1="{r(xx)}" x2="{r(xx)}" y1="{r(y(e - .08))}" y2="{r(y(e + .08))}"/>')
        out.append(f'<circle class="pt pos" cx="{r(xx)}" cy="{r(y(e))}" r="2.4"/>')
    for k, n in enumerate([4, 2, 4]):
        for xx in xs:
            yy = 70 + k * 13 + rng.randrange(n) * (10 / n)
            out.append(f'<rect class="tick" x="{r(xx - 1.2)}" y="{r(yy)}" width="2.4" height="{r(10 / n - .6)}"/>')
    return svg("".join(out), "A specification curve with its choice panel, as plot() draws it in specr")


def ex3():
    """Exercise III: set up everything, then filter out what is not meaningful."""
    out = []
    rows = 9
    drop = {1, 3, 4, 7}
    for i in range(rows):
        yy = 6 + i * 11
        off = i in drop
        for k, w in enumerate([34, 34, 46, 40]):
            x = 8 + sum([34, 34, 46, 40][:k]) + 4 * k
            cls = "cell-off" if off else f"cell{k}"
            out.append(f'<rect class="{cls}" x="{x}" y="{yy}" width="{w}" height="8" rx="2"/>')
        if off:
            out.append(f'<line class="strike" x1="4" x2="174" y1="{yy + 4}" y2="{yy + 4}"/>')
    out.append('<text class="code" x="184" y="48">filter()</text>')
    out.append('<path class="arr" d="M180 54 H226" fill="none"/>')
    out.append('<text class="ax" x="184" y="70">5 of 9</text>')
    return svg("".join(out), "A table of specifications from which the combinations that make no sense are removed")


def main():
    icons = {"orion": orion(), "forking-paths": forking_paths(), "false-positives": false_positives(),
             "specification-universe": universe(), "curve-builder": curve_builder(), "explosion": explosion(),
             "ex1": ex1(), "ex2": ex2(), "ex3": ex3()}
    lines = ["-- Generated by tools/make-explainer-icons.py. Do not edit by hand.", "return {"]
    for k, v in icons.items():
        lines.append(f'  ["{k}"] = [==[{v}]==],')
    lines.append("}")
    target = ROOT / "_extensions" / "mva" / "explainer-icons.lua"
    target.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("wrote", target.relative_to(ROOT))


if __name__ == "__main__":
    main()
