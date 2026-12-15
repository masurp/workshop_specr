#!/usr/bin/env python3
"""Write the downloadable R scripts in exercises/files/ from the exercise pages.

Every R chunk of exercises/exercise-0N.qmd goes into exercises/files/exercise-0N.R,
except chunks marked `#| purl: false` (page set-up, local data loading and the
solutions). Headings become comment lines. Run from the project root:

    python3 tools/make-exercise-scripts.py
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent


def convert(text: str) -> str:
    title = re.search(r'^title:\s*"(.*)"', text, re.M).group(1).replace("`", "")
    subtitle = re.search(r'^subtitle:\s*"(.*)"', text, re.M).group(1)
    out = [f"# {title}", f"# {subtitle}", "# Multiverse Analysis in R", ""]
    body = text.split("---", 2)[2]
    in_chunk, keep, buf = False, True, []
    for line in body.splitlines():
        if not in_chunk and re.match(r"^```\{r", line):
            in_chunk, keep, buf = True, True, []
        elif in_chunk and line.startswith("```"):
            in_chunk = False
            if keep and buf:
                out.extend(buf + [""])
        elif in_chunk:
            if line.startswith("#|"):
                if re.match(r"#\|\s*purl:\s*false", line):
                    keep = False
            else:
                buf.append(line)
        elif re.match(r"^#{2,3} ", line):
            level, name = line.split(" ", 1)
            rule = "=" if level == "##" else "-"
            out.extend([f"# {name} {rule * max(4, 70 - len(name))}", ""])
    return "\n".join(out).rstrip() + "\n"


def main() -> None:
    target = ROOT / "exercises" / "files"
    target.mkdir(exist_ok=True)
    for page in sorted((ROOT / "exercises").glob("exercise-0*.qmd")):
        script = target / (page.stem + ".R")
        script.write_text(convert(page.read_text(encoding="utf-8")), encoding="utf-8")
        print("wrote", script.relative_to(ROOT))


if __name__ == "__main__":
    main()
