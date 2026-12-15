# Tests for explainers/curve-builder/data.js, the file R/build-curve-builder.R
# writes. Run from the repo root:
#   Rscript -e 'testthat::test_file("tests/testthat/test-curve-builder-data.R")'
#
# The expected values do not come from specr: each checked specification is
# fitted again here with lm() and confint() on data prepared with scale(),
# which is a different route to the same standardization.

library(testthat)
local_edition(3)

repo <- function(...) test_path("..", "..", ...)

read_curve_data <- function() {
  txt <- readLines(repo("explainers", "curve-builder", "data.js"), warn = FALSE)
  txt <- paste(txt[!grepl("^/\\*", txt)], collapse = "\n")
  txt <- sub("^\\s*window\\.MVA_CURVE\\s*=\\s*", "", txt)
  txt <- sub(";\\s*$", "", txt)
  jsonlite::fromJSON(txt)
}

# Independent preparation: read the csv, drop the row index, z-standardize.
reference_data <- function() {
  d <- read.csv(repo("data", "pairfam-synth.csv"))[, -1]
  for (v in c("age", "tv_use", "internet_use", "sns_use", "self_esteem",
              "depression", "life_satisfaction_r", "friend_satisfaction")) {
    d[[v]] <- as.numeric(scale(d[[v]]))
  }
  d
}

dat <- read_curve_data()
specs <- dat$specs
ref <- reference_data()

pick <- function(x, y, controls, subsets) {
  specs[specs$x == x & specs$y == y & specs$controls == controls &
          specs$subsets == subsets, , drop = FALSE]
}

# Compares one row of data.js with a direct fit. Estimates and interval bounds
# are stored with 4 decimals, so they may differ from the fit by at most 5e-5;
# p is stored with 6 decimals (5e-7).
expect_matches_lm <- function(row, formula, data, term) {
  fit <- lm(formula, data = data)
  ci <- confint(fit)[term, ]
  expect_equal(nrow(row), 1L)
  expect_lt(abs(row$estimate - coef(fit)[[term]]), 5e-5)
  expect_lt(abs(row$conf.low - ci[[1]]), 5e-5)
  expect_lt(abs(row$conf.high - ci[[2]]), 5e-5)
  expect_lt(abs(row$p.value - summary(fit)$coefficients[term, "Pr(>|t|)"]), 5e-7)
  expect_equal(row$n, nobs(fit))
}

test_that("the file holds 3 x 3 x 4 x 3 = 108 distinct specifications", {
  # Source: hand count from the setup() call in the slides: 3 x variables,
  # 3 y variables, 4 sets of covariates (none, each alone, both), 3 subsets.
  expect_equal(nrow(specs), 108L)
  expect_equal(nrow(unique(specs[c("x", "y", "controls", "subsets")])), 108L)
  expect_setequal(specs$x, c("sns_use", "tv_use", "internet_use"))
  expect_setequal(specs$y, c("depression", "life_satisfaction_r", "self_esteem"))
  expect_setequal(specs$controls, c("no covariates", "friend_satisfaction", "age",
                                    "friend_satisfaction + age"))
  expect_setequal(specs$subsets, c("all", "male", "female"))
  # every cell of the design occurs once: 108 / 3 = 36 rows per x, 27 per control set
  expect_equal(as.vector(table(specs$x)), c(36L, 36L, 36L))
  expect_equal(as.vector(table(specs$controls)), rep(27L, 4))
  # the lists the explainer builds its chips from name the same options
  expect_setequal(dat$choices$x, unique(specs$x))
  expect_setequal(dat$choices$y, unique(specs$y))
  expect_setequal(dat$choices$controls, unique(specs$controls))
  expect_setequal(dat$choices$subsets, unique(specs$subsets))
})

test_that("no covariates, full sample: sns_use on depression", {
  # Source: direct lm() + confint() below.
  expect_matches_lm(pick("sns_use", "depression", "no covariates", "all"),
                    depression ~ sns_use, ref, "sns_use")
})

test_that("both covariates, full sample: tv_use on self_esteem", {
  # Source: direct lm() + confint() below.
  expect_matches_lm(pick("tv_use", "self_esteem", "friend_satisfaction + age", "all"),
                    self_esteem ~ tv_use + friend_satisfaction + age, ref, "tv_use")
})

test_that("one covariate, female subset: internet_use on life_satisfaction_r", {
  # Source: direct lm() + confint() on the rows with gender == "female".
  # The variables are standardized on the full sample before subsetting.
  expect_matches_lm(pick("internet_use", "life_satisfaction_r", "age", "female"),
                    life_satisfaction_r ~ internet_use + age,
                    ref[which(ref$gender == "female"), ], "internet_use")
})

test_that("one covariate, male subset: sns_use on depression", {
  # Source: direct lm() + confint() on the rows with gender == "male".
  expect_matches_lm(pick("sns_use", "depression", "friend_satisfaction", "male"),
                    depression ~ sns_use + friend_satisfaction,
                    ref[which(ref$gender == "male"), ], "sns_use")
})

test_that("values are complete, rounded as documented and internally ordered", {
  # Source: invariants of a regression result and of the documented rounding.
  num <- c("estimate", "conf.low", "conf.high", "p.value", "n")
  expect_false(anyNA(specs[num]))
  expect_true(all(specs$conf.low < specs$estimate & specs$estimate < specs$conf.high))
  expect_true(all(specs$p.value >= 0 & specs$p.value <= 1))
  for (v in c("estimate", "conf.low", "conf.high")) {
    expect_lt(max(abs(specs[[v]] - round(specs[[v]], 4))), 1e-12)
  }
  expect_lt(max(abs(specs$p.value - round(specs$p.value, 6))), 1e-12)
  # a 95% interval excludes zero exactly when p < .05
  # (rows within rounding distance of the threshold are left out)
  clear <- abs(specs$p.value - .05) > 1e-3
  excl <- specs$conf.low > 0 | specs$conf.high < 0
  expect_equal(excl[clear], (specs$p.value < .05)[clear])
})

test_that("every subset model uses fewer cases than its full-sample model", {
  # Source: invariant. Male and female rows are disjoint parts of the sample,
  # which has 3,132 rows (counted in the csv: 3,133 lines minus the header).
  expect_equal(dat$n_data, 3132L)
  key <- paste(specs$x, specs$y, specs$controls)
  n_all <- setNames(specs$n[specs$subsets == "all"], key[specs$subsets == "all"])
  for (g in c("male", "female")) {
    sub <- specs$subsets == g
    expect_equal(sum(sub), 36L)
    expect_true(all(specs$n[sub] < n_all[key[sub]]))
  }
  n_m <- setNames(specs$n[specs$subsets == "male"], key[specs$subsets == "male"])
  n_f <- setNames(specs$n[specs$subsets == "female"], key[specs$subsets == "female"])
  expect_true(all(n_m[names(n_all)] + n_f[names(n_all)] <= n_all))
  expect_true(all(specs$n > 0 & specs$n <= 3132))
})
