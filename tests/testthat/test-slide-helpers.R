# Tests for R/slide-helpers.R. Expected values are written out by hand from
# the description of drop_section(): the section runs from the first line that
# contains `from` up to, but not including, the first later line that contains
# `to`. Run from the repo root:
#   Rscript -e 'testthat::test_file("tests/testthat/test-slide-helpers.R")'

library(testthat)
local_edition(3)

source(test_path("..", "..", "R", "slide-helpers.R"))

out <- c("Title", "", "Details:", "  a", "  b", "", "Summary:", "  c", "Details: again")

test_that("the section is removed and the line that ends it is kept", {
  # by hand: lines 3 to 6 go, line 7 ("Summary:") stays
  expect_equal(drop_section(out, "Details:", "Summary:"),
               c("Title", "", "Summary:", "  c", "Details: again"))
})

test_that("only the first section is removed when `from` occurs twice", {
  # by hand: the second "Details:" (last line) is after the section and stays
  expect_equal(tail(drop_section(out, "Details:", "Summary:"), 1), "Details: again")
})

test_that("`to` is searched after `from`, not from the top", {
  # by hand: "Title" is line 1 and "  a" is line 4; an earlier line that
  # contains `to` must not end the section. Here `to` = "" matches every line,
  # so the section is just the `from` line itself: line 4 goes, 8 lines stay.
  expect_equal(drop_section(out, "  a", ""), out[-4])
})

test_that("a section of one line is removed", {
  # by hand: from line 7, to line 8: only line 7 goes
  expect_equal(drop_section(out, "Summary:", "  c"), out[-7])
})

test_that("without `to`, the section runs to the last line", {
  # by hand: "Summary:" is line 7 of 9, so lines 1 to 6 remain
  expect_equal(drop_section(out, "Summary:", NULL), out[1:6])
  # by hand: from the first line on, nothing remains
  expect_equal(drop_section(out, "Title", NULL), character(0))
})

test_that("text is matched literally, not as a regular expression", {
  # by hand: "a.c" must not match "abc"; the section is line 2 only
  expect_equal(drop_section(c("abc", "a.c", "end"), "a.c", "end"), c("abc", "end"))
})

test_that("missing markers are errors that name the marker", {
  expect_error(drop_section(out, "Nothing", "Summary:"), "No line contains 'Nothing'")
  # "Title" exists, but only before "Summary:"
  expect_error(drop_section(out, "Summary:", "Title"), "No line after 'Summary:' contains 'Title'")
  expect_error(drop_section(character(0), "a", "b"), "No line contains 'a'")
})

test_that("the input is not changed and other lines keep their order", {
  before <- out
  res <- drop_section(out, "Details:", "Summary:")
  expect_identical(out, before)
  expect_equal(length(res), 5L)   # 9 lines minus the 4 of the section
})
