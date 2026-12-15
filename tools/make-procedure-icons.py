#!/usr/bin/env python3
"""Draw the three pictograms of the procedure device and write them into
_extensions/mva/procedure-icons.lua (inline SVG, coloured through CSS classes
so that light and dark mode both work). Run from the project root:

    python3 tools/make-procedure-icons.py

1  Define    three choices with 3, 2 and 2 options become a table of
             3 x 2 x 2 = 12 specifications (one row per specification).
2  Estimate  the 12 estimates sorted by size with their intervals, coloured
             by sign and significance, and a choice panel underneath.
3  Infer     the same observed curve above a bundle of curves under the null.
"""
import math
import pathlib
import random

ROOT = pathlib.Path(__file__).resolve().parent.parent
W, H = 220, 92


def svg(body, label):
    return (f'<svg class="mva-proc__pic" viewBox="0 0 {W} {H}" role="img" '
            f'aria-label="{label}" preserveAspectRatio="xMidYMid meet">{body}</svg>')


def r(x):
    return f"{x:.1f}".rstrip("0").rstrip(".")


# ---------------------------------------------------------------- 1 define
def define():
    out = []
    cols = [("x", 3, "a"), ("y", 2, "b"), ("c", 2, "c")]
    cx0, cw, ch, gap = 8, 15, 11, 4
    for k, (name, n, cls) in enumerate(cols):
        x = cx0 + k * (cw + 7)
        out.append(f'<text class="t" x="{r(x + cw / 2)}" y="10" text-anchor="middle">{name}</text>')
        for i in range(n):
            y = 16 + i * (ch + gap)
            out.append(f'<rect class="o-{cls}{i}" x="{x}" y="{y}" width="{cw}" height="{ch}" rx="3"/>')
    # multiplication
    out.append('<text class="t" x="37" y="78" text-anchor="middle">3 × 2 × 2</text>')
    # arrow
    out.append('<path class="ln" d="M80 46 H100 M95 41 L100 46 L95 51" fill="none"/>')
    # specification table: 12 rows, one cell per choice
    tx, ty, rh, rg = 110, 4, 5.6, 1.4
    row = 0
    for xi in range(3):
        for yi in range(2):
            for ci in range(2):
                y = ty + row * (rh + rg)
                for k, (cls, idx) in enumerate([("a", xi), ("b", yi), ("c", ci)]):
                    out.append(f'<rect class="o-{cls}{idx}" x="{tx + k * 22}" y="{r(y)}" '
                               f'width="20" height="{rh}" rx="1.4"/>')
                row += 1
    out.append(f'<text class="t" x="{tx + 76}" y="{r(ty + 6 * (rh + rg))}" '
               f'dominant-baseline="middle">12</text>')
    return svg("".join(out), "Three choices with three, two and two options give twelve specifications")


# ---------------------------------------------------------------- 2 estimate
EST = [-0.34, -0.22, -0.12, -0.05, 0.02, 0.08, 0.15, 0.22, 0.29, 0.37, 0.46, 0.58]
HALF = [0.09, 0.1, 0.13, 0.12, 0.12, 0.13, 0.12, 0.11, 0.12, 0.11, 0.12, 0.13]


def curve_geometry(top, bottom, lo=-0.5, hi=0.75):
    x0, x1 = 14, 206
    xs = [x0 + i * (x1 - x0) / (len(EST) - 1) for i in range(len(EST))]
    def y(v):
        return bottom - (v - lo) / (hi - lo) * (bottom - top)
    return xs, y


def sign_class(e, h):
    if e - h > 0:
        return "pos"
    if e + h < 0:
        return "neg"
    return "ns"


def estimate():
    out = []
    xs, y = curve_geometry(4, 52)
    out.append(f'<line class="zero" x1="6" x2="214" y1="{r(y(0))}" y2="{r(y(0))}"/>')
    for x, e, h in zip(xs, EST, HALF):
        c = sign_class(e, h)
        out.append(f'<line class="ci {c}" x1="{r(x)}" x2="{r(x)}" y1="{r(y(e - h))}" y2="{r(y(e + h))}"/>')
        out.append(f'<circle class="pt {c}" cx="{r(x)}" cy="{r(y(e))}" r="3.1"/>')
    # choice panel: which option of x, y and c each specification uses
    rng = random.Random(7)
    for k, (cls, n) in enumerate([("a", 3), ("b", 2), ("c", 2)]):
        base = 62 + k * 10
        for i, x in enumerate(xs):
            opt = rng.randrange(n)
            yy = base + opt * (8 / n)
            out.append(f'<rect class="o-{cls}0" x="{r(x - 1.6)}" y="{r(yy)}" width="3.2" height="{r(8 / n - .8)}"/>')
    return svg("".join(out), "Twelve estimates sorted by size, coloured by sign and significance, with a choice panel")


# ---------------------------------------------------------------- 3 infer
def infer():
    out = []
    xs, y = curve_geometry(4, 74, lo=-0.55, hi=0.7)
    out.append(f'<line class="zero" x1="6" x2="214" y1="{r(y(0))}" y2="{r(y(0))}"/>')
    rng = random.Random(3)
    for _ in range(14):
        vals = sorted(rng.gauss(0, 0.17) for _ in EST)
        pts = " ".join(f"{r(x)},{r(y(v))}" for x, v in zip(xs, vals))
        out.append(f'<polyline class="null" points="{pts}"/>')
    pts = " ".join(f"{r(x)},{r(y(v))}" for x, v in zip(xs, EST))
    out.append(f'<polyline class="obs" points="{pts}"/>')
    for x, e, h in zip(xs, EST, HALF):
        out.append(f'<circle class="pt {sign_class(e, h)}" cx="{r(x)}" cy="{r(y(e))}" r="2.6"/>')
    out.append('<line class="null" x1="118" x2="132" y1="86" y2="86"/>')
    out.append('<text class="t" x="136" y="89">under the null</text>')
    return svg("".join(out), "The observed curve above a bundle of curves under the null hypothesis")


def main():
    icons = {"define": define(), "estimate": estimate(), "infer": infer()}
    lines = ["-- Generated by tools/make-procedure-icons.py. Do not edit by hand.", "return {"]
    for k, v in icons.items():
        lines.append(f"  {k} = [==[{v}]==],")
    lines.append("}")
    target = ROOT / "_extensions" / "mva" / "procedure-icons.lua"
    target.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("wrote", target.relative_to(ROOT))


if __name__ == "__main__":
    main()
