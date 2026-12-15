# ============================================================================
# Data for the explainer "Build a specification curve"
# (explainers/curve-builder/).
#
# Runs the specification curve analysis from the workshop slides on the
# synthetic pairfam wave and writes one row per specification to
# explainers/curve-builder/data.js, a plain script that assigns
# window.MVA_CURVE. The explainer loads it with <script src="data.js">, so it
# also works from file:// without a server.
#
# Run from the repo root:  Rscript R/build-curve-builder.R
# ============================================================================

suppressPackageStartupMessages({
  library(dplyr)
  library(specr)
})

root <- if (requireNamespace("here", quietly = TRUE)) here::here() else "."
infile <- file.path(root, "data", "pairfam-synth.csv")
outfile <- file.path(root, "explainers", "curve-builder", "data.js")

# ---- data, prepared as in the slides ---------------------------------------
d <- read.csv(infile)[, -1]   # the first column is a row index

std_vars <- c("age", "tv_use", "internet_use", "sns_use", "self_esteem",
              "depression", "life_satisfaction_r", "friend_satisfaction")
d <- d |>
  mutate(across(all_of(std_vars),
                ~ (.x - mean(.x, na.rm = TRUE)) / sd(.x, na.rm = TRUE)))

# ---- specifications, as in the slides --------------------------------------
x_vars <- c("sns_use", "tv_use", "internet_use")
y_vars <- c("depression", "life_satisfaction_r", "self_esteem")

specs <- setup(data = d,
               x = x_vars,
               y = y_vars,
               controls = c("friend_satisfaction", "age"),
               model = "lm",
               subsets = list(gender = c("male", "female")))
results <- specr(specs)

res <- as_tibble(results)

# The order of the options is the order in which the explainer lists them.
control_sets <- c("no covariates", "friend_satisfaction", "age",
                  "friend_satisfaction + age")
subset_sets <- c("all", "male", "female")

stopifnot(
  setequal(unique(res$controls), control_sets),
  setequal(unique(res$subsets), subset_sets),
  !anyNA(res$estimate)
)

ordered <- res |>
  mutate(x = factor(x, x_vars), y = factor(y, y_vars),
         controls = factor(controls, control_sets),
         subsets = factor(subsets, subset_sets)) |>
  arrange(x, y, controls, subsets)

out <- ordered |>
  transmute(x = as.character(x), y = as.character(y),
            controls = as.character(controls), subsets = as.character(subsets),
            estimate = round(estimate, 4),
            conf.low = round(conf.low, 4),
            conf.high = round(conf.high, 4),
            p.value = round(p.value, 6),
            n = as.integer(fit_nobs))

# Rounding p to six decimals must not move any specification across .05.
stopifnot(identical(out$p.value < .05, ordered$p.value < .05))

payload <- list(
  source = "Synthetic pairfam wave (CCS Amsterdam R course material, CC BY 4.0)",
  model = "lm",
  n_data = nrow(d),
  choices = list(x = x_vars, y = y_vars,
                 controls = control_sets, subsets = subset_sets),
  specs = out
)

json <- jsonlite::toJSON(payload, dataframe = "rows", auto_unbox = TRUE,
                         digits = NA, pretty = FALSE)
# one specification per line keeps the file readable and diffs small
json <- gsub("\\},\\{", "},\n{", json)
json <- sub('"specs":\\[', '"specs":[\n', json)

writeLines(c(
  "/* Written by R/build-curve-builder.R. Do not edit by hand. */",
  paste0("window.MVA_CURVE = ", json, ";")
), outfile)

message("Wrote ", nrow(out), " specifications to ", outfile)
