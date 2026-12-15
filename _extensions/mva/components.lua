--[[ =========================================================================
  Shortcodes for the workshop site "Multiverse Analysis in R".

  Ported from the DSVAR/CADC course sites and cut down to what a workshop
  needs. The class names (mva-phase, mva-sess, mva-weeknav, mva-explainer,
  mva-cta) are the same ones the course sites use, so the shared stylesheet
  (assets/_mva-components.scss) applies unchanged.

    {{< route >}}        the three sessions as cards (home page)
    {{< procedure >}}    the three steps of a specification curve analysis
    {{< stepchip >}}     one step of the procedure, as a chip
    {{< programme >}}    the timetable, from schedule.yml
    {{< sessionnav >}}   previous / next session
    {{< deck >}}         button that opens a slide deck
    {{< explainer >}}    embeds explainers/<name>/index.html
    {{< explainers >}}   the explainer cards, with pictograms
    {{< exercises >}}    the exercise cards, with pictograms

  HREFS: a link written by a shortcode must be a bare output filename
  ("session-01.html"), optionally behind a `base` the page passes in. Quarto
  does not turn ".qmd" into ".html" in shortcode output.
========================================================================== ]]

-- The three sessions. Titles are the block titles of the original deck.
local SESSIONS = {
  { n = '1', title = 'A garden of forking paths',
    meta = 'Statistical fortune-telling &middot; researcher degrees of freedom &middot; Exercise I',
    href = 'session-01.html', era = '1' },
  { n = '2', title = 'Into the multiverse',
    meta = 'Specification curve analysis with specr &middot; arbitrary decisions &middot; Exercise II',
    href = 'session-02.html', era = '3' },
  { n = '3', title = 'A mass of poorly justified alternatives',
    meta = 'Pitfalls and conclusion &middot; Exercise III',
    href = 'session-03.html', era = '5' }
}

-- The three steps of a specification curve analysis (Simonsohn et al., 2020).
-- Each step has a pictogram (drawn by tools/make-procedure-icons.py) and the
-- few lines of specr code that carry it out. The code uses the variable names
-- of the pictograms: three options of x, two of y, one covariate or none.
local function F(name) return '<span class="f">' .. name .. '</span>' end
local function S(str) return '<span class="s">&quot;' .. str .. '&quot;</span>' end
local STEPS = {
  { n = '1', key = 'define',   label = 'Define',
    fn = 'setup()',
    note = 'the set of reasonable specifications',
    code = 'specs &lt;- ' .. F('setup') .. '(data = d,\n' ..
           '  x = ' .. F('c') .. '(' .. S('x1') .. ', ' .. S('x2') .. ', ' .. S('x3') .. '),\n' ..
           '  y = ' .. F('c') .. '(' .. S('y1') .. ', ' .. S('y2') .. '),\n' ..
           '  model = ' .. S('lm') .. ', controls = ' .. S('c1') .. ')' },
  { n = '2', key = 'estimate', label = 'Estimate',
    fn = 'specr()',
    note = 'all specifications, and describe the curve',
    code = 'results &lt;- ' .. F('specr') .. '(specs)\n' ..
           F('summary') .. '(results)\n' ..
           F('plot') .. '(results)' },
  { n = '3', key = 'infer',    label = 'Infer',
    fn = 'infer_curve()',
    note = 'joint tests against curves under the null',
    code = 'inference &lt;- ' .. F('infer_curve') .. '(results, specs,\n' ..
           '  n_samples = 1000)\n' ..
           F('summary') .. '(inference)\n' ..
           F('plot') .. '(inference)' }
}

-- Pictograms live in files of their own because they are generated
-- (tools/make-procedure-icons.py, tools/make-explainer-icons.py).
local function load_generated(file)
  local path = quarto and quarto.utils and quarto.utils.resolve_path
    and quarto.utils.resolve_path(file)
  if not path then
    local dir = (PANDOC_SCRIPT_FILE or ''):match('(.*[/\\])') or ''
    path = dir .. file
  end
  local ok, icons = pcall(dofile, path)
  if ok and type(icons) == 'table' then return icons end
  return {}
end
local ICONS  = load_generated('procedure-icons.lua')
local XICONS = load_generated('explainer-icons.lua')

-- The six explainers, in the order of the workshop. `short` is the text on a
-- session page, `long` the text on the explainers page.
local EXPLAINERS = {
  { key = 'orion', era = '1', session = 'Session 1 · Statistical stargazing',
    title = 'Stars and constellations',
    short = 'The same stars carry Orion and, a few clicks later, other figures.',
    long  = 'The same stars carry Orion and, a few clicks later, other figures. The figure is something we bring to the data.' },
  { key = 'forking-paths', era = '1', session = 'Session 1 · Forking paths',
    title = 'The garden of forking paths',
    short = 'One dataset, four decisions, and the single path that gets reported.',
    long  = 'One dataset and four decisions: subset, model, estimation, imputation. Walk a path through the garden and see how many other paths lead to other results.' },
  { key = 'false-positives', era = '1', session = 'Session 1 · Undisclosed flexibility',
    title = 'How flexibility creates false positives',
    short = 'Simulate how researcher degrees of freedom inflate the false-positive rate.',
    long  = 'There is no effect in the data. Switch on researcher degrees of freedom, one at a time, and watch the share of &quot;significant&quot; studies rise above 5%.' },
  { key = 'specification-universe', era = '3', session = 'Session 2 · The formal problem',
    title = 'A universe of specifications',
    short = 'All possible, valid and non-redundant specifications, and what one or two researchers report.',
    long  = 'All possible specifications, the valid ones, the non-redundant ones, and the few that end up in a paper, for one researcher and for two who disagree.' },
  { key = 'curve-builder', era = '3', session = 'Session 2 · The method',
    title = 'Build a specification curve',
    short = 'Switch analytical choices on and off and watch the curve and the choice panel change.',
    long  = 'Add and remove analytical choices and see the specification curve and its choice panel change. The same picture <code>plot()</code> draws in specr.' },
  { key = 'explosion', era = '5', session = 'Session 3 · Pitfalls',
    title = 'Combinatorial explosion',
    short = 'Count the specifications as you add choices, and see what share of them is justified.',
    long  = 'Every additional choice multiplies the number of specifications. Count them, and see how small the share of justified specifications becomes.' }
}

local function opt(kwargs, name, default)
  local v = kwargs[name]
  if v == nil then return default end
  v = pandoc.utils.stringify(v)
  if v == '' then return default end
  return v
end

local function mstr(v)
  if v == nil then return nil end
  local ok, s = pcall(pandoc.utils.stringify, v)
  if not ok or type(s) ~= 'string' then return nil end
  s = s:gsub('^%s+', ''):gsub('%s+$', '')
  if s == '' or s == 'null' then return nil end
  return s
end

local function esc(s)
  if s == nil then return nil end
  return (s:gsub('&', '&amp;'):gsub('<', '&lt;'):gsub('>', '&gt;'))
end

local function mesc(v) return esc(mstr(v)) end

local function active_set(spec)
  local set = {}
  for tok in string.gmatch(spec or '', '[^,%s]+') do
    tok = string.lower(tok)
    for i, s in ipairs(STEPS) do
      if tok == s.n or tok == s.key then set[i] = true end
    end
  end
  return set
end

--- {{< route base="sessions/" >}} -------------------------------------------
-- variant="bar" active="2": the thin strip at the top of a session page.
local function route(args, kwargs)
  local variant = opt(kwargs, 'variant', 'full')
  local base    = opt(kwargs, 'base', '')
  local act     = opt(kwargs, 'active', nil)

  if variant == 'bar' then
    local parts = {}
    for _, s in ipairs(SESSIONS) do
      local here = (act == s.n)
      table.insert(parts, table.concat({
        '<a class="mva-routebar__stop', here and ' is-here' or '', '" href="', base, s.href,
        '" style="--mva-accent:var(--mva-era-', s.era, ')">',
        '<span class="mva-routebar__n">', s.n, '</span>',
        '<span class="mva-routebar__t">', s.title, '</span></a>'
      }))
    end
    return pandoc.RawBlock('html',
      '<nav class="mva-routebar" aria-label="Sessions">' .. table.concat(parts) .. '</nav>')
  end

  local cards = {}
  for _, s in ipairs(SESSIONS) do
    table.insert(cards, table.concat({
      '<a class="mva-stop" href="', base, s.href,
      '" style="--mva-accent:var(--mva-era-', s.era, ')">',
      '<span class="mva-stop__n">', s.n, '</span>',
      '<span class="mva-stop__name">', s.title, '</span>',
      '<span class="mva-stop__meta">', s.meta, '</span>',
      '</a>'
    }))
  end
  return pandoc.RawBlock('html',
    '<div class="mva-route">' .. table.concat(cards) .. '</div>')
end

--- {{< exercises >}} --------------------------------------------------------
-- The three exercise cards, each with its pictogram.
local EXERCISES = {
  { key = 'ex1', href = 'exercise-01.html', era = '1', when = 'Exercise I · after Session 1',
    title = 'Basic mechanisms of multiverse analysis',
    text = 'From simple robustness tests to a specification curve programmed by hand, without any dedicated package. This is what happens inside <code>specr</code>.' },
  { key = 'ex2', href = 'exercise-02.html', era = '3', when = 'Exercise II · after Session 2',
    title = 'Multiverse analysis with specr',
    text = 'A complete analysis on experimental data: setting up specifications, estimating all models, visualizing and summarizing the curve, and inference on the curve.' },
  { key = 'ex3', href = 'exercise-03.html', era = '5', when = 'Exercise III · after Session 3',
    title = 'Advanced specifications',
    text = 'Specific variable and model combinations, composite and latent variables, sets of covariates, subset analyses and outlier rules.' }
}
local function exercises(args, kwargs)
  local base = opt(kwargs, 'base', 'exercises/')
  local cards = {}
  for _, e in ipairs(EXERCISES) do
    table.insert(cards, table.concat({
      '<a class="mva-toolcard mva-toolcard--pic" href="', base, e.href,
      '" style="--mva-accent:var(--mva-era-', e.era, ')">',
      '<div class="mva-toolcard__pic">', XICONS[e.key] or '', '</div>',
      '<div class="mva-toolcard__wk">', e.when, '</div>',
      '<h3>', e.title, '</h3>',
      '<p>', e.text, '</p>',
      '</a>'
    }))
  end
  return pandoc.RawBlock('html', '<div class="mva-toolgrid mva-toolgrid--3">' .. table.concat(cards) .. '</div>')
end

--- {{< explainers >}} -------------------------------------------------------
-- The explainer cards, each with its pictogram.
--   names="orion,forking-paths"  which ones, in this order (default: all six)
--   base="../"                   path from the page to the site root
--   text="short"                 the shorter description (session pages);
--                                with it the kicker reads "Explainer" and the
--                                card opens in a new tab
local function explainers(args, kwargs)
  local base = opt(kwargs, 'base', '')
  local short = opt(kwargs, 'text', 'long') == 'short'
  local want = opt(kwargs, 'names', nil)
  local list = {}
  if want then
    for tok in string.gmatch(want, '[^,%s]+') do
      for _, e in ipairs(EXPLAINERS) do if e.key == tok then table.insert(list, e) end end
    end
  else
    list = EXPLAINERS
  end
  local cards = {}
  for _, e in ipairs(list) do
    table.insert(cards, table.concat({
      '<a class="mva-toolcard mva-toolcard--pic" href="', base, 'explainers/', e.key, '/index.html"',
      short and ' target="_blank" rel="noopener"' or '',
      ' style="--mva-accent:var(--mva-era-', e.era, ')">',
      '<div class="mva-toolcard__pic">', XICONS[e.key] or '', '</div>',
      '<div class="mva-toolcard__wk">', short and 'Explainer' or e.session, '</div>',
      '<h3>', e.title, '</h3>',
      '<p>', short and e.short or e.long, '</p>',
      '</a>'
    }))
  end
  return pandoc.RawBlock('html', '<div class="mva-toolgrid">' .. table.concat(cards) .. '</div>')
end

--- {{< procedure active="1,2" >}} ------------------------------------------
-- The one device that returns on every page and in every deck: which of the
-- three steps is being worked on. Without `active`, all three are lit.
--   size="compact"  a single row per step: pictogram, number, name, function
--                   (for the top of a slide)
--   code="false"    leave out the code
--   note="false"    leave out the one-line description
--   caption="..."   a line under the device
local function procedure(args, kwargs)
  local spec = opt(kwargs, 'active', nil)
  local on = spec and active_set(spec) or { true, true, true }
  local compact = opt(kwargs, 'size', 'full') == 'compact'
  local show_code = (not compact) and opt(kwargs, 'code', 'true') ~= 'false'
  local show_note = (not compact) and opt(kwargs, 'note', 'true') ~= 'false'
  local caption = opt(kwargs, 'caption', nil)
  local parts = {}
  for i, s in ipairs(STEPS) do
    table.insert(parts, table.concat({
      '<div class="mva-proc__step', on[i] and ' is-on' or '', '">',
      '<div class="mva-proc__art">', ICONS[s.key] or '', '</div>',
      '<div class="mva-proc__head">',
      '<span class="mva-proc__n">', s.n, '</span>',
      '<span class="mva-proc__label">', s.label, '</span>',
      '<code class="mva-proc__fn">', s.fn, '</code>',
      '</div>',
      show_note and ('<span class="mva-proc__note">' .. s.note .. '</span>') or '',
      show_code and ('<pre class="mva-proc__code"><code>' .. s.code .. '</code></pre>') or '',
      '</div>'
    }))
  end
  return pandoc.RawBlock('html', table.concat({
    '<div class="mva-proc', compact and ' mva-proc--compact' or '', '">',
    table.concat(parts), '</div>',
    caption and ('<div class="mva-proc__caption">' .. esc(caption) .. '</div>') or ''
  }))
end

--- {{< stepchip step="2" >}} -------------------------------------------------
local function stepchip(args, kwargs)
  local spec = opt(kwargs, 'step', args[1] and pandoc.utils.stringify(args[1]) or '1')
  local on = active_set(spec)
  local parts = {}
  for i, s in ipairs(STEPS) do
    if on[i] then
      table.insert(parts, '<span class="mva-seqchip">Step ' .. s.n .. ' &middot; ' ..
        s.label .. '</span>')
    end
  end
  return pandoc.RawInline('html', table.concat(parts, ' '))
end

--- {{< sessionnav n="2" >}} ---------------------------------------------------
local function sessionnav(args, kwargs)
  local this = opt(kwargs, 'n', nil)
  local idx
  for i, s in ipairs(SESSIONS) do if s.n == this then idx = i end end
  if idx == nil then return pandoc.Null() end

  local function side(s, dir)
    if s == nil then return '<span></span>' end
    local isNext = (dir == 'next')
    return table.concat({
      '<a class="mva-weeknav__link mva-weeknav__', dir, '" href="', s.href,
      '" style="--mva-accent:var(--mva-era-', s.era, ')">',
      '<span class="lbl">', isNext and 'Next' or 'Previous', '</span>',
      '<span class="ttl">', isNext and '' or '&larr; ',
      'Session ', s.n, ' &middot; ', s.title,
      isNext and ' &rarr;' or '', '</span></a>'
    })
  end

  return pandoc.RawBlock('html', table.concat({
    '<nav class="mva-weeknav">',
    side(SESSIONS[idx - 1], 'prev'),
    side(SESSIONS[idx + 1], 'next'),
    '</nav>'
  }))
end

--- {{< deck file="01_garden-of-forking-paths" base="../" >}} ------------
local function deck(args, kwargs)
  local file = opt(kwargs, 'file', args[1] and pandoc.utils.stringify(args[1]) or nil)
  if file == nil then return pandoc.Null() end
  local base  = opt(kwargs, 'base', '')
  local label = opt(kwargs, 'label', 'Open the slides')
  return pandoc.RawBlock('html', table.concat({
    '<a class="mva-cta" href="', base, 'slides/', file, '.html" target="_blank" rel="noopener">',
    esc(label),
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></a>'
  }))
end

--- {{< explainer name="forking-paths" height="560" base="../" >}} ----------
-- Embeds a self-contained page from explainers/<name>/. `base` is the path
-- from the current page up to the site root ("" at top level, "../" below).
local function explainer(args, kwargs)
  local name = opt(kwargs, 'name', args[1] and pandoc.utils.stringify(args[1]) or nil)
  if name == nil then return pandoc.Null() end
  local h    = opt(kwargs, 'height', '560')
  local base = opt(kwargs, 'base', '')
  local step = opt(kwargs, 'step', nil)
  local cap  = opt(kwargs, 'caption', 'Interactive. Runs in your browser.')
  local title = opt(kwargs, 'title', name .. ', interactive explainer')
  local src = base .. 'explainers/' .. name .. '/index.html' .. (step and ('#' .. step) or '')

  return pandoc.RawBlock('html', table.concat({
    '<figure class="mva-explainer">',
    '<iframe src="', src, '" title="', title, '" loading="lazy" ',
    'style="width:100%;height:', h, 'px;border:1px solid var(--mva-hairline);',
    'border-radius:var(--mva-r-lg);background:var(--mva-surface)"></iframe>',
    '<figcaption class="mva-explainer__cap">', cap, ' ',
    '<a href="', base, 'explainers/', name, '/index.html" target="_blank" rel="noopener">Open full screen</a></figcaption>',
    '</figure>'
  }))
end

--[[ =========================================================================
  {{< programme >}}

  Reads schedule.yml, which _quarto.yml merges into project metadata via
  `metadata-files:`. The timetable is written there and nowhere else.
========================================================================== ]]

local KIND_LABEL = {
  session    = 'Session',
  exercise   = 'Exercise',
  discussion = 'Discussion',
  ['break']  = 'Break'
}

local function block_row(b)
  local kind  = mstr(b.kind) or 'session'
  local label = mesc(b.label) or KIND_LABEL[kind] or kind
  local title = mesc(b.title) or ''
  local href  = mstr(b.href)
  local note  = mesc(b.note)
  local time  = mesc(b.time)
  local dur   = mesc(b.duration)

  local when = {}
  if time then table.insert(when, time) end
  if dur  then table.insert(when, dur) end

  local titleHtml = href and ('<a href="' .. href .. '">' .. title .. '</a>') or title

  return table.concat({
    '<div class="mva-sess mva-sess--', (kind == 'session') and 'lecture' or kind, '">',
    '<div class="mva-sess__kind">', label, '</div>',
    '<div class="mva-sess__body">',
    '<div class="mva-sess__title">', titleHtml, '</div>',
    note and ('<div class="mva-sess__note">' .. note .. '</div>') or '',
    '</div>',
    '<div class="mva-sess__when">', table.concat(when, ' · '), '</div>',
    '</div>'
  })
end

local function programme(args, kwargs, meta)
  local days = meta and meta.days
  if days == nil then
    return pandoc.RawBlock('html', table.concat({
      '<div class="mva-note mva-note--trap">',
      '<div class="mva-note__label">PROGRAMME NOT LOADED</div>',
      '<p>schedule.yml did not reach page metadata. Check the ',
      '<code>metadata-files</code> entry in _quarto.yml.</p></div>'
    }))
  end

  local out = {}
  for _, d in ipairs(days) do
    local note = mesc(d.note)
    local token = mstr(d.accent)
    table.insert(out, table.concat({
      '<section class="mva-phase"',
      token and (' style="--mva-accent:var(--mva-' .. token .. ')"') or '', '>',
      '<header class="mva-phase__head">',
      '<div class="mva-phase__top">',
      '<div class="mva-phase__label">', mesc(d.label) or '', '</div>',
      '<div class="mva-phase__span">', mesc(d.span) or '', '</div>',
      '</div>',
      note and ('<p class="mva-phase__note">' .. note .. '</p>') or '',
      '</header>',
      '<div class="mva-prog">'
    }))
    if d.blocks then
      for _, b in ipairs(d.blocks) do table.insert(out, block_row(b)) end
    end
    table.insert(out, '</div></section>')
  end
  return pandoc.RawBlock('html', table.concat(out))
end

return {
  ['route']      = route,
  ['procedure']  = procedure,
  ['explainers'] = explainers,
  ['exercises']  = exercises,
  ['stepchip']   = stepchip,
  ['sessionnav'] = sessionnav,
  ['deck']       = deck,
  ['explainer']  = explainer,
  ['programme']  = programme
}
