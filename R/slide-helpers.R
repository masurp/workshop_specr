# Helpers for the decks in slides/.

#' Leave one section out of printed output
#'
#' `summary()` of a specr object prints more than fits on a slide. This drops
#' one block of lines so that the rest can be shown as it was printed.
#'
#' @param lines character vector, one element per printed line
#'   (e.g. from `capture.output()`).
#' @param from fixed text; the section starts at the first line that contains it.
#' @param to fixed text; the section ends just before the first line after
#'   `from` that contains it. That line is kept. `NULL` means that the section
#'   runs to the last line.
#' @return `lines` without the section. Stops if `from` or `to` is not found,
#'   so that a change in what a function prints cannot pass unnoticed.
drop_section <- function(lines, from, to) {
  stopifnot(is.character(lines), length(from) == 1, is.null(to) || length(to) == 1)
  start <- which(grepl(from, lines, fixed = TRUE))
  if (length(start) == 0) {
    stop("No line contains '", from, "'.", call. = FALSE)
  }
  start <- start[1]
  if (is.null(to)) {
    return(lines[-(start:length(lines))])
  }
  end <- which(grepl(to, lines, fixed = TRUE))
  end <- end[end > start]
  if (length(end) == 0) {
    stop("No line after '", from, "' contains '", to, "'.", call. = FALSE)
  }
  lines[-(start:(end[1] - 1))]
}
