# Multiverse Analysis in R

Website, slides, exercises and interactive explainers for the workshop
*Multiverse Analysis in R: How to run and interpret specification curve
analyses with `specr`* by Philipp K. Masur (Vrije Universiteit Amsterdam).

The site is published at <https://masurp.github.io/workshop_specr/>.

The materials are written to be reused: nothing in them refers to a specific
date or venue. The timetable lives in one file and can be adapted for each run
of the workshop.

## Layout

```
_quarto.yml        site configuration (theme, navigation, what is rendered)
schedule.yml       the timetable: days, blocks, times (single source for the programme page)
index.qmd          home
programme.qmd      programme, rendered from schedule.yml
sessions/          one page per session: slides, learning goals, explainers, readings
slides/            three revealjs decks, one per session (same theme as the site)
exercises/         three exercise pages with output and solutions
exercises/files/   the same exercises as plain R scripts (generated, see below)
explainers/        self-contained interactive figures (plain HTML and JavaScript)
data/              the data sets used in slides and exercises
R/                 theme_mva() for figures, build script for the curve builder
assets/            style sheets, fonts, logos
_extensions/mva/   Quarto shortcodes used by the pages (route, procedure, deck, ...)
tests/             tests for the explainers, the data and the built site
tools/             helper scripts
```

## Rendering

Requirements: [Quarto](https://quarto.org) 1.5 or later, R 4.2 or later, and
the R packages `tidyverse`, `specr` (1.1.0 or later), `here`, `ragg`, `psych`,
`texreg`, `ggridges`, `lavaan` and `broom`.

```sh
quarto render      # builds the whole site into _site/
quarto preview     # live preview
```

`quarto render <one-file>` does not copy the explainers again. After editing an
explainer, run a full `quarto render`.

## Adapting the workshop

- **Timetable:** edit `schedule.yml`. The programme page and the session pages
  read from it.
- **Slides:** each deck in `slides/` is a Quarto document. The file
  `slides/_template.qmd` shows the available slide types.
- **Exercises:** after changing an exercise page, regenerate the R scripts
  with `python3 tools/make-exercise-scripts.py`.
- **Schematic figures in the decks** (tea leaves, flowchart, the two
  solutions, data multiverse, resampling steps): drawn by
  `python3 tools/make-slide-figures.py`, which writes `slides/_fig/`. Their
  colours are set in `assets/_mva-workshop.scss`.
- **Curve builder:** the explainer `explainers/curve-builder/` shows results
  that were computed with `specr`. To rebuild them, run
  `Rscript R/build-curve-builder.R`.

## Tests

```sh
node --test tests/explainers/*.test.mjs                  # logic of the explainers
Rscript -e 'testthat::test_dir("tests/testthat")'        # data behind the curve builder, slide helpers
python3 tests/test-site.py                               # the built site (run after quarto render)
```

The site test checks that every page and deck was built, that internal links
resolve, and that no page, deck or explainer loads anything from another
server. The last point is what the privacy statement on the site promises.

## Licence and citation

Text, slides, figures and explainers are licensed under
[CC BY 4.0](LICENSE). The code is licensed under the [MIT License](LICENSE-CODE).
Third-party data keeps its own terms; see the
[licence page](https://masurp.github.io/workshop_specr/license.html).

Please cite the materials as:

> Masur, P. K. (2026). *Multiverse analysis in R* [Workshop materials]. Vrije
> Universiteit Amsterdam. https://masurp.github.io/workshop_specr/

If you use `specr` in your research, please cite the package:

> Masur, P. K., & Scharkow, M. (2020). *specr: Conducting and visualizing
> specification curve analyses* [R package].
> https://CRAN.R-project.org/package=specr
