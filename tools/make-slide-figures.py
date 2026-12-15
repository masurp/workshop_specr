#!/usr/bin/env python3
"""Draws the schematic figures of the decks as inline SVG fragments.

    python3 tools/make-slide-figures.py

Writes slides/_fig/*.html. Each file is one raw-HTML block that a deck pulls in
with {{< include _fig/name.html >}}. The drawings carry no colours of their
own: every mark has a class (fg-...) that is styled in
assets/_mva-workshop.scss, so the figures follow the theme.

Figures:
  tea-defs          six tea-leaf symbols (snake, spade, mountain, house,
                    anchor, axe) as <symbol>s, used with <use href="#tea-...">
  tea-cup           a cup seen from above, with leaves that suggest an anchor
  test-flowchart    a chart for choosing a statistical test
  solution-one      a tree with one path picked beforehand, and its one result
  solution-all      the same tree with every path taken, and the sorted results
  data-multiverse   raw data -> several data sets -> several results
  null-defs         four pictograms for resampling under the null
  sample-reported   the set of reasonable specifications, three of them reported
  sample-curve      the same set, all of them estimated
"""
import math
import pathlib
import random

OUT = pathlib.Path(__file__).resolve().parent.parent / "slides" / "_fig"


def block(svg):
    return "```{=html}\n" + svg.strip() + "\n```\n"


def curve(x1, y1, x2, y2, cls):
    mx = (x1 + x2) / 2
    return f'<path class="{cls}" d="M{x1:g} {y1:g} C{mx:g} {y1:g} {mx:g} {y2:g} {x2:g} {y2:g}"/>'


# A set of <symbol>s. It carries the class mva-fig so that the fg- classes
# inside the symbols are styled like those of a drawn figure; the inline size
# keeps it from taking up room on the slide.
DEFS = ('<svg class="mva-fig" style="position:absolute;width:0;height:0" aria-hidden="true" '
        'focusable="false"><defs>{}</defs></svg>')

# ------------------------------------------------------------------ tea leaves

TEA = {
    "snake": '<path d="M7 35c5-12 10 5 16-5s8-15 17-6"/><circle class="fg-teaf" cx="41" cy="23" r="3.2"/>',
    "spade": '<path d="M36 7L22 23"/><path class="fg-teaf" d="M22 20l6 6-9 12c-4 4-11 3-12-2-1-4 1-7 4-9z"/>',
    "mountain": '<path class="fg-teaf" d="M4 40l13-25 7 11 6-8 14 22z"/>',
    "house": '<path d="M7 24L24 9l17 15"/><path class="fg-teaf" d="M12 23v17h9V30h6v10h9V23L24 13z"/>',
    "anchor": '<circle cx="24" cy="9" r="4"/><path d="M24 13v28M15 21h18M8 28c1 9 8 13 16 13s15-4 16-13"/>',
    "axe": '<path d="M13 42L31 9"/><path class="fg-teaf" d="M28 9c9-4 15 2 15 11-6-3-12-2-19 1z"/>',
}


def tea_defs():
    symbols = "".join(
        f'<symbol id="tea-{name}" viewBox="0 0 48 48"><g class="fg-tea">{body}</g></symbol>'
        for name, body in TEA.items())
    return DEFS.format(symbols)


def tea_cup():
    """Cup from above. The leaves are specks: dense along an anchor, sparse elsewhere."""
    rnd = random.Random(7)
    specks = []

    def speck(x, y, big=False):
        r1 = rnd.uniform(2.2, 4.2) if big else rnd.uniform(1.0, 2.2)
        r2 = r1 * rnd.uniform(.4, .7)
        a = rnd.uniform(0, 180)
        op = rnd.uniform(.75, 1) if big else rnd.uniform(.35, .7)
        specks.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{r1:.1f}" ry="{r2:.1f}" '
                      f'opacity="{op:.2f}" transform="rotate({a:.0f} {x:.1f} {y:.1f})"/>')

    # the anchor, in cup coordinates (centre 110,110): ring, shaft, bar, arc
    for k in range(10):
        a = 2 * math.pi * k / 10
        speck(110 + 8 * math.cos(a), 74 + 8 * math.sin(a), True)
    for k in range(14):
        speck(110 + rnd.uniform(-2, 2), 84 + k * 4.4, True)
    for k in range(9):
        speck(92 + k * 4.5, 97 + rnd.uniform(-2, 2), True)
    for k in range(19):
        a = math.pi * (0.06 + 0.88 * k / 18)
        speck(110 - 33 * math.cos(a) + rnd.uniform(-2, 2),
              118 + 28 * math.sin(a) + rnd.uniform(-2, 2), True)
    # stray leaves
    n = 0
    while n < 70:
        x, y = rnd.uniform(50, 170), rnd.uniform(50, 170)
        if (x - 110) ** 2 + (y - 110) ** 2 < 56 ** 2:
            speck(x, y)
            n += 1
    return f'''
<svg class="mva-fig mva-fig--cup" viewBox="0 0 250 220" role="img"
     aria-label="A tea cup seen from above. The leaves left at the bottom can be read as an anchor.">
  <ellipse class="fg-shadow" cx="112" cy="116" rx="104" ry="100"/>
  <circle class="fg-saucer" cx="110" cy="110" r="102"/>
  <circle class="fg-saucer-in" cx="110" cy="110" r="84"/>
  <path class="fg-handle" d="M176 92c34-12 60 0 60 18s-26 30-60 18"/>
  <circle class="fg-cup" cx="110" cy="110" r="70"/>
  <circle class="fg-tea-ground" cx="110" cy="110" r="61"/>
  <g class="fg-teaf">{"".join(specks)}</g>
</svg>'''


# ------------------------------------------------------------------- flowchart

def flowchart():
    def node(x, y, w, h, lines, cls):
        rect = f'<rect class="{cls}" x="{x}" y="{y - h / 2:g}" width="{w}" height="{h}" rx="{h / 2 if cls == "fg-leaf" else 7:g}"/>'
        if len(lines) == 1:
            text = f'<text class="fg-t" x="{x + w / 2:g}" y="{y}" dy=".35em">{lines[0]}</text>'
        else:
            text = (f'<text class="fg-t" x="{x + w / 2:g}" y="{y - 8}" dy=".35em">{lines[0]}</text>'
                    f'<text class="fg-t" x="{x + w / 2:g}" y="{y + 8}" dy=".35em">{lines[1]}</text>')
        return rect + text

    def lab(x, y, s):
        return f'<text class="fg-lab" x="{x:g}" y="{y:g}" dy=".35em">{s}</text>'

    e, n, l = [], [], []
    # level 1 -> level 2
    e.append(curve(108, 150, 196, 62, "fg-line")); l.append(lab(152, 106, "continuous"))
    e.append(curve(108, 150, 196, 178, "fg-line")); l.append(lab(152, 166, "groups"))
    e.append('<path class="fg-line" d="M54 170 C54 262 200 262 420 262"/>'); l.append(lab(236, 262, "categorical"))
    # level 2 -> leaves
    for (y0, y1, s) in [(62, 36, "yes"), (62, 88, "no"), (178, 152, "two"), (178, 204, "more")]:
        e.append(curve(336, y0, 420, y1, "fg-line")); l.append(lab(378, (y0 + y1) / 2 + (-6 if y1 < y0 else 6), s))
    n.append(node(0, 150, 108, 40, ["Type of data?"], "fg-q"))
    n.append(node(196, 62, 140, 46, ["True independent", "variable?"], "fg-q"))
    n.append(node(196, 178, 140, 40, ["How many groups?"], "fg-q"))
    for y, s in [(36, "Regression"), (88, "Correlation"), (152, "<tspan font-style='italic'>t</tspan>-test"),
                 (204, "ANOVA"), (262, "Chi-square test")]:
        n.append(node(420, y, 124, 32, [s], "fg-leaf"))
    return f'''
<svg class="mva-fig mva-fig--flow" viewBox="-4 12 552 272" role="img"
     aria-label="A flowchart for choosing a statistical test. It starts with the type of data. Continuous data lead to the question whether there is a true independent variable: yes means regression, no means correlation. Groups lead to the number of groups: two means t-test, more means ANOVA. Categorical data lead to the chi-square test.">
  {"".join(e)}{"".join(l)}{"".join(n)}
</svg>'''


# ------------------------------------------------------------- the two solutions

L1 = [32, 88]
L2 = [18, 46, 74, 102]
L3 = [11, 25, 39, 53, 67, 81, 95, 109]
PICK = (0, 1, 2)          # indices into L1, L2, L3 of the path picked beforehand
# eight illustrative results, sorted: estimate (y, smaller = larger effect) and sign
RESULTS = [(96, "neg"), (84, "ns"), (76, "ns"), (68, "ns"), (58, "pos"), (50, "pos"), (40, "pos"), (28, "pos")]
ZERO = 72


def tree(all_on):
    base, on = ("fg-on-thin", "fg-on-thin") if all_on else ("fg-line", "fg-on")
    edges, top = [], []
    for i, y in enumerate(L1):
        (top if (not all_on and i == PICK[0]) else edges).append(
            curve(14, 60, 64, y, on if (all_on or i == PICK[0]) else base))
    for i, y in enumerate(L2):
        picked = not all_on and i == PICK[1]
        (top if picked else edges).append(curve(64, L1[i // 2], 114, y, on if (all_on or picked) else base))
    for i, y in enumerate(L3):
        picked = not all_on and i == PICK[2]
        (top if picked else edges).append(curve(114, L2[i // 2], 164, y, on if (all_on or picked) else base))
    dots = []
    for i, y in enumerate(L3):
        lit = all_on or i == PICK[2]
        dots.append(f'<circle class="{"fg-dot-on" if lit else "fg-dot"}" cx="164" cy="{y}" r="{3.6 if (lit and not all_on) else 2.6}"/>')
    root = '<circle class="fg-root" cx="14" cy="60" r="4.5"/>'
    return "".join(edges) + "".join(top) + "".join(dots) + root


def estimate(x, y, sign, half=11):
    return (f'<line class="fg-ci fg-{sign}" x1="{x:g}" y1="{y - half:g}" x2="{x:g}" y2="{y + half:g}"/>'
            f'<circle class="fg-pt fg-{sign}" cx="{x:g}" cy="{y:g}" r="3.6"/>')


def solution(all_on):
    arrow = '<path class="fg-arrow" d="M178 60h22m-6-5l6 5-6 5"/>'
    zero = f'<line class="fg-zero" x1="212" y1="{ZERO}" x2="318" y2="{ZERO}"/>'
    if all_on:
        marks = "".join(estimate(222 + i * 12.6, y, s, 9) for i, (y, s) in enumerate(RESULTS))
        label = ("A decision tree in which every path is taken. To its right, the eight results, sorted by size: "
                 "one negative, three not significant, four positive.")
    else:
        marks = estimate(265, RESULTS[5][0], RESULTS[5][1], 13)
        label = ("A decision tree with eight possible paths. One path is picked before the data are seen. "
                 "To its right, the one result this path leads to.")
    return f'''
<svg class="mva-fig mva-fig--solution" viewBox="0 0 326 120" role="img" aria-label="{label}">
  {tree(all_on)}{arrow}{zero}{marks}
</svg>'''


# -------------------------------------------------------------- data multiverse

def table_icon(x, y, cols, rows, cw, rh, gap, cell):
    """A small table; cell(c, r) gives the class of each cell."""
    out = []
    for r in range(rows):
        for c in range(cols):
            out.append(f'<rect class="{cell(c, r)}" x="{x + c * (cw + gap):g}" y="{y + r * (rh + gap):g}" '
                       f'width="{cw}" height="{rh}" rx="1.5"/>')
    return "".join(out)


def data_multiverse():
    parts = []
    heads = [(46, "RAW DATA"), (236, "DATA MULTIVERSE"), (432, "STATISTICAL MULTIVERSE")]
    parts += [f'<text class="fg-head" x="{x}" y="14">{s}</text>' for x, s in heads]
    # raw data
    parts.append(table_icon(14, 122, 4, 6, 14, 8, 3, lambda c, r: "fg-cell"))
    ys = [52, 104, 156, 208, 260]
    # what the processing did to each data set: rows dropped, column recoded
    variants = [
        lambda c, r: "fg-cell-a" if c == 3 else "fg-cell",
        lambda c, r: "fg-cell-off" if r in (1, 4) else ("fg-cell-a" if c == 3 else "fg-cell"),
        lambda c, r: "fg-cell-b" if c == 3 else "fg-cell",
        lambda c, r: "fg-cell-off" if r == 2 else ("fg-cell-b" if c == 3 else "fg-cell"),
        lambda c, r: "fg-cell-off" if r in (0, 3, 4) else ("fg-cell-a" if c == 2 else "fg-cell"),
    ]
    results = [(404, "neg"), (424, "ns"), (446, "ns"), (470, "pos"), (488, "pos")]
    parts.append(f'<line class="fg-zero" x1="436" y1="32" x2="436" y2="282"/>')
    for y, cell, (rx, sign) in zip(ys, variants, results):
        parts.append(curve(82, 152, 204, y, "fg-line"))
        parts.append(table_icon(208, y - 16, 4, 5, 12, 5, 2.4, cell))
        parts.append(f'<line class="fg-line" x1="272" y1="{y}" x2="372" y2="{y}"/>')
        parts.append(f'<line class="fg-ci fg-{sign}" x1="{rx - 20}" y1="{y}" x2="{rx + 20}" y2="{y}"/>'
                     f'<circle class="fg-pt fg-{sign}" cx="{rx}" cy="{y}" r="4.4"/>')
    parts.append('<text class="fg-lab fg-lab--plain" x="132" y="56">processing</text>'
                 '<text class="fg-lab fg-lab--plain" x="132" y="70">choices</text>')
    parts.append('<text class="fg-lab fg-lab--plain" x="322" y="38">same model</text>')
    return f'''
<svg class="mva-fig mva-fig--multiverse" viewBox="0 0 520 290" role="img"
     aria-label="One raw data set on the left. Different processing choices turn it into five different data sets, the data multiverse. The same model, estimated on each of them, gives five different results, the statistical multiverse: one negative, two not significant, two positive.">
  {"".join(parts)}
</svg>'''


# --------------------------------------------------- resampling under the null

def null_defs():
    rnd = random.Random(3)
    # 1 impose the null: the observed slope (dashed) is taken out (solid, flat)
    pts = "".join(f'<circle class="fg-dot" cx="{x}" cy="{32 + rnd.uniform(-11, 11):.1f}" r="2"/>'
                  for x in range(16, 108, 9))
    s1 = pts + '<line class="fg-dash" x1="10" y1="52" x2="110" y2="12"/><line class="fg-on" x1="10" y1="32" x2="110" y2="32"/>'
    # 2 draw rows with replacement: six rows, six draws, some rows twice
    tints = ["fg-row0", "fg-row1", "fg-row2", "fg-row3", "fg-row4", "fg-row5"]
    left = "".join(f'<rect class="{tints[i]}" x="10" y="{6 + i * 9}" width="34" height="6" rx="1.5"/>' for i in range(6))
    draw = [1, 1, 4, 0, 4, 5]
    right = "".join(f'<rect class="{tints[k]}" x="76" y="{6 + i * 9}" width="34" height="6" rx="1.5"/>'
                    for i, k in enumerate(draw))
    s2 = left + right + '<path class="fg-arrow" d="M50 32h18m-5-4l5 4-5 4"/>'
    # 3 estimate all K specifications again: a curve that hugs zero
    ys = [38, 36, 35, 33, 33, 32, 31, 30, 29, 27, 26]
    s3 = '<line class="fg-zero" x1="8" y1="32" x2="112" y2="32"/>' + "".join(
        f'<line class="fg-ci fg-ns" x1="{14 + i * 9.2:.1f}" y1="{y - 7}" x2="{14 + i * 9.2:.1f}" y2="{y + 7}"/>'
        f'<circle class="fg-pt fg-ns" cx="{14 + i * 9.2:.1f}" cy="{y}" r="2.4"/>' for i, y in enumerate(ys))
    # 4 repeat: many curves under the null
    lines = []
    for _ in range(9):
        a, b = rnd.uniform(-9, 9), rnd.uniform(5, 16)
        d = "M10 {:.1f} C40 {:.1f} 80 {:.1f} 110 {:.1f}".format(32 + b + a * .2, 32 + b * .2, 32 - b * .2, 32 - b - a * .2)
        lines.append(f'<path class="fg-null" d="{d}"/>')
    s4 = '<line class="fg-zero" x1="8" y1="32" x2="112" y2="32"/>' + "".join(lines)
    symbols = "".join(f'<symbol id="null-{k}" viewBox="0 0 120 64">{body}</symbol>'
                      for k, body in zip(["impose", "draw", "fit", "repeat"], [s1, s2, s3, s4]))
    return DEFS.format(symbols)


# ------------------------------------- the reported sample of specifications

def sample(reported):
    """The set of N = 108 reasonable specifications as a 12 x 9 grid of dots.
    reported: the indices that are lit; None lights all of them."""
    cols, rows, step = 12, 9, 22
    dots = []
    for i in range(cols * rows):
        c, r = i % cols, i // cols
        lit = reported is None or i in reported
        dots.append(f'<circle class="{"fg-dot-on" if lit else "fg-dot-off"}" cx="{12 + c * step}" cy="{12 + r * step}" r="{6 if lit else 5}"/>')
    n = cols * rows if reported is None else len(reported)
    return f'''
<svg class="mva-fig mva-fig--sample" viewBox="0 0 266 200" role="img"
     aria-label="A grid of 108 dots, one for each reasonable specification. {n} of them are highlighted.">
  {"".join(dots)}
</svg>'''


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    figures = {
        "tea-defs": tea_defs(), "tea-cup": tea_cup(), "test-flowchart": flowchart(),
        "solution-one": solution(False), "solution-all": solution(True),
        "data-multiverse": data_multiverse(), "null-defs": null_defs(),
        "sample-reported": sample({40, 41, 53}), "sample-curve": sample(None),
    }
    for name, svg in figures.items():
        (OUT / f"{name}.html").write_text(block(svg), encoding="utf-8")
        print("wrote", (OUT / f"{name}.html").relative_to(OUT.parent.parent))


if __name__ == "__main__":
    main()
