# Basic mechanisms of multiverse analysis
# Exercise I · after Session 1
# Multiverse Analysis in R

# Introduction ==========================================================

# Preparation ===========================================================

# Loading packages ------------------------------------------------------

library(tidyverse)
library(texreg)
library(psych)

# Getting some data -----------------------------------------------------

# Loading data
d <- read_csv("https://masurp.github.io/workshop_specr/data/pairfam-synth.csv")[-1]

# Number of participants
nrow(d)

# Overview
head(d)

# Sample characteristics
describe(d$age)

# Standardization or not? -----------------------------------------------

# Select all relevant variables
std_vars <- c("age", "tv_use", "internet_use", "sns_use",
              "self_esteem", "depression", "life_satisfaction_r", "friend_satisfaction")

# Standardize all variables in one step
d <- d %>%
  mutate(across(all_of(std_vars), function(x) (x - mean(x, na.rm = T)) / sd(x, T)))

# Robustness tests ======================================================

# The "core" analysis ---------------------------------------------------

m1 <- lm(life_satisfaction_r ~ sns_use, data = d)
summary(m1)

# Alternative specifications --------------------------------------------

# Zero-order correlation between dependent variables
d %>%
  select(self_esteem, life_satisfaction_r, depression) %>%
  cor(use = "pairwise") %>%
  round(2)

# Robustness tests
m2 <- lm(depression ~ sns_use, data = d)
m3 <- lm(life_satisfaction_r ~ sns_use + friend_satisfaction, data = d)
m4 <- lm(depression ~ sns_use + friend_satisfaction, data = d)

# Result comparison using the package `texreg`
screenreg(list(m1, m2, m3, m4), single.row = T)

# A first specification curve -------------------------------------------

# Function to extract parameters
extract_coef <- function(model) {
  t <- broom::tidy(model, conf.int = TRUE)
  t <- slice(t, 2)
  return(t)
}

# Check
extract_coef(m1)

# Plot curve
list(m1, m2, m3, m4) %>%
  map_df(extract_coef) %>%
  mutate(model = paste0("M", 1:4)) %>%
  mutate(model = fct_reorder(model, estimate)) %>%
  ggplot(aes(x = model)) +
  geom_hline(yintercept = 0, linetype = "dashed", color = "grey80") +
  geom_pointrange(aes(y = estimate, ymin = conf.low, ymax = conf.high)) +
  theme_classic() +
  labs(x = "models",
       title = "Relationship between media use and well-being",
       subtitle = "A simple specification curve analysis")

# Towards a full specification curve analysis ===========================

# Mapping across formulas -----------------------------------------------

# Create all formulas as a vector of specifications
formulas <- c("life_satisfaction_r ~ sns_use",
              "depression ~ sns_use",
              "life_satisfaction_r ~ sns_use + friend_satisfaction",
              "depression ~ sns_use + friend_satisfaction")

# Function that takes the formula, estimates the model and extracts relevant parameters
estimate_specs <- function(formula, data) {
  fit <- lm(formula, data)
  broom::tidy(fit, conf.int = TRUE) %>%
    slice(2)
}

# Estimate all models at the same time
map_df(formulas, function(x) estimate_specs(x, d)) %>%
  mutate(formula = formulas)

# Mapping across specifications -----------------------------------------

# Setting up different specifications
y        <- c("depression", "life_satisfaction_r", "self_esteem")
x        <- c("sns_use", "internet_use")
controls <- c("1", "friend_satisfaction") # adding a 1 as "none"

# Using expand.grid to create all possible combinations
setup <- expand.grid(y, x, controls) %>%
  mutate(formula = paste(Var1, "~", Var2, "+", Var3))

results <- setup$formula %>%
  map_df(function(x) estimate_specs(x, d)) %>%
  cbind(setup, .) %>%
  as_tibble

results %>%
  arrange(estimate)

# Exercise ==============================================================

# Code here
