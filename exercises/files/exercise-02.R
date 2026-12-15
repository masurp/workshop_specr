# Multiverse analysis with specr
# Exercise II · after Session 2
# Multiverse Analysis in R

# Introduction ==========================================================

# Preparation ===========================================================

library(tidyverse)
# install.packages("specr")
library(specr)
library(psych)

# Getting data ----------------------------------------------------------

d <- read.csv("https://masurp.github.io/workshop_specr/data/norm-experiment.csv",
              header = TRUE, na.strings = "NA") %>%
  as_tibble

head(d)

# Understanding the data set --------------------------------------------

# Sample description
describe(d$age)
table(d$gender) # 0 = male, 1 = female, 2 = other

# Experimental conditions
d %>%
  group_by(norm, profile) %>%
  tally

# Variables
names(d)

# Creating variables ----------------------------------------------------

alpha(d %>% select(contains("ESL_BEH")))

# Preparations
d <- d %>%
  mutate(descriptive_norm = rowMeans(d %>% select(ESL_NOR_01:ESL_NOR_04)),
         injunctive_norm = rowMeans(d %>% select(ESL_NOR_05:ESL_NOR_08)),
         subjective_norm = rowMeans(d %>% select(ESL_NOR_09:ESL_NOR_12)),
         social_norm = rowMeans(d %>% select(contains("ESL_NOR"))),
         self_disclosure_all = rowMeans(d %>% select(ESL_BEH_01:ESL_BEH_06)),
         self_disclosure_red = rowMeans(d %>% select(ESL_BEH_01:ESL_BEH_05)),
         media_literacy = rowMeans(d %>% select(contains("MLI_CRI"))),
         critical_thinking = rowMeans(d %>% select(contains("CRI_THI"))),
         gender = ifelse(gender > 1, NA, gender),
         gender = factor(gender, labels = c("male", "female")))

# Specification curve analysis ==========================================

# Setting up specifications ---------------------------------------------

specs <- setup(data = d,
               x = c("descriptive_norm", "injunctive_norm", "subjective_norm", "social_norm"),
               y = c("self_disclosure_all", "self_disclosure_red"),
               model = "lm",
               controls = c("media_literacy", "critical_thinking", "age"),
               subsets = list(gender = c("male", "female")))
summary(specs)

# Running the analysis --------------------------------------------------

results <- specr(specs)
summary(results)

# Visualizing the curve -------------------------------------------------

plot(results)

a <- plot(results, type = "curve", ribbon = T, ci = F)
b <- plot(results, type = "choices", choices = c("x", "y", "controls", "subsets"))
c <- plot(results, type = "samplesizes")

# Combine plots
plot_grid(a, b, c,
          nrow = 3, axis = "tblr",
          align = "hv",
          rel_heights = c(1, 2, .75))

plot(results, choice_labels = "left")

# Exercise ==============================================================

# Code here

# Alternative visualizations --------------------------------------------

# Box plot visualization
plot(results, type = "boxplot")

# Density distributions
library(ggridges)
results %>%
  as_tibble %>%
  ggplot(aes(x = estimate, y = x)) +
  geom_density_ridges2(aes(fill = y), alpha = .5, scale = .6) +
  theme_minimal()

# Summarization techniques ----------------------------------------------

summary(results, type = "curve")
summary(results, type = "curve", group = "x")
summary(results, type = "curve", group = c("x", "y"))
summary(results, type = "curve", group = "controls",
        stats = list(mean = mean,
                     median = median))

# Inference for specification curve analysis ============================

# Rerunning the model without subsets -----------------------------------

# Setup without subsets
specs <- setup(data = d,
               x = c("descriptive_norm", "injunctive_norm", "subjective_norm", "social_norm"),
               y = c("self_disclosure_all", "self_disclosure_red"),
               model = "lm",
               controls = c("media_literacy", "critical_thinking", "age"))
# Check
summary(specs)

# Estimate models
results <- specr(specs)

# Check
summary(results)

# Resampling under-the-null ---------------------------------------------

# To make it reproducible
set.seed(42)

# Run resampling under-the-null
inference <- infer_curve(results, specs, n_samples = 1000)

# If you used `boot_null()` before ======================================

# Inference tests -------------------------------------------------------

summary(inference)

summary(inference, direction = "greater")
summary(inference, group = "x")

# Visualizing the inference curve ---------------------------------------

plot(inference)

# Exercise ==============================================================

# Code here
