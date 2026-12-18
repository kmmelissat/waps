---
name: anti-slop-pro-max
description: Design product UI that looks like a senior designer made it. Use for any app screen, dashboard or component.
---

# UX/UI

A set of rules for product UI, distilled from real redesigns: a generic finance dashboard iterated with a product designer until it matched best-in-class apps (Monarch, Copilot, Mercury, Origin, Rocket Money, Wise), and an existing internal video tool restyled with this skill. Each rule below exists because the generic version got it wrong.

The goal is a calm, neutral interface where the eye lands on one number and one action. Most "AI-looking" UI comes from the opposite: colour everywhere, emoji, all caps, filler copy, random sizes.

## Workflow

1. **Research before designing.** Look at 10+ leading apps in the same category before you design a screen. If the Mobbin MCP is available, search it (web or iOS to match the platform) and look at the actual screens; otherwise use what you know of the category leaders. Write down the patterns most of them share, then design from those patterns, not from memory or habit. Do the same for any specific question that comes up (how is the CTA coloured? how are category icons drawn?).
2. **Set up tokens first**: type scale, spacing, colours (with roles), radii, icon set. Every value in the UI comes from these.
3. **Build**, following the rules below.
4. **Verify in a browser** at the target width (1440px for desktop): screenshot it, and audit computed styles with a script (every font-size / line-height / spacing on the scale, no uppercase, no emoji, accent colour used once). Look at the screenshot with fresh eyes against the checklist at the end.

## Grid and type

- **4px grid.** Every line-height, padding, gap, margin, control size and radius is a multiple of 4. Only 1px hairlines (borders) are exempt.
- **Font sizes are even.** Use a small scale of about 5 steps as tokens, each with a fixed line-height on the grid. A good desktop app scale:

  | Token | Size / line-height | Role |
  |---|---|---|
  | t-12 | 12 / 16 | labels, captions, axis labels, meta (dates, accounts) |
  | t-14 | 14 / 20 | body, nav, buttons, card titles, table cells, amounts |
  | t-20 | 20 / 28 | secondary figures |
  | t-28 | 28 / 36 | page title / greeting, secondary big number |
  | t-40 | 40 / 48 | the one hero number |

  14 is the right body size for dense desktop UI even though it isn't divisible by 4; the line-height (20) still is.
- Map every text role to one step and never invent a one-off size. If you need emphasis, use weight (400 / 500 / 600) or colour, not a new size.
- **One hero.** Only one element per screen gets the biggest step. Everything else steps down.
- **One deliberate typeface** for the whole UI, loaded with only the weights you use. Plus Jakarta Sans is a good default for a friendly modern product; never fall back to Arial/system by accident. Chart and SVG text must use the same font.
- **No all caps.** No `text-transform: uppercase`, no uppercase eyebrows or section labels. Sentence case everywhere; real abbreviations (1M, YTD, USD) are fine. Hierarchy comes from size, weight and colour.
- **Money and numbers** use tabular figures and are right-aligned in lists and tables. Cents can be smaller and muted on a hero amount.
- **Tabular figures, not a mono font.** Set `font-variant-numeric: tabular-nums` on `body`, so every number (money, timecodes, counters) keeps its width and doesn't jitter while it changes. Don't add a monospace face just for numbers.
- After changing font or size, re-check dense places (tables, legends, callouts) for wrapping; fix with `white-space: nowrap` or rebalanced columns.

## Colour

Colour is a signal. If everything is coloured, nothing is.

- **Neutral by default.** Off-white page (e.g. #f7f7f5), white cards with a 1px light border (#ebebe7) and radius 12, near-black ink (#1c1c1a) with two greys for secondary and muted text. No coloured top borders or gradients on cards.
- **Separate colour roles and never mix them:**
  - **Action colour (brand/CTA):** only on the one primary button per screen. Not on the logo, avatar, links, selected states, chart lines, progress bars or callouts. Secondary actions are white/outline or grey. (Monarch, Mercury, Wise, Revolut Business all do this; Xero/Quicken spread the brand colour everywhere and lose the focal point.)
  - **Data colour:** charts use their own hue, visibly different from the CTA (e.g. azure #1d8fe1 next to an indigo CTA), so a chart never reads as clickable.
  - **Semantic colours:** green = good/income, orange = near a limit, red = over/failed. Use them only for meaning, never decoration.
  - **Category colours:** each category owns one hue pair (see Icons) and keeps it everywhere.
- **Colour the exceptions only.** In a list of budgets, most bars should be neutral and only the near/over ones coloured. If most items show a warning colour, the thresholds or data are wrong.
- **The logo is quiet.** In product UI the logo mark should be a mid grey (or a subdued version of the brand), quieter than the page title and the CTA. A solid black or brand block in the corner competes with content.
- **Hover changes colour only:** border or fill. No lift, no movement, no new shadow.
- **Visible neutral fills.** A borderless filled control (avatar, icon tile) needs a fill clearly darker than the surface under it (about #e2e2dc on #f7f7f5). A few steps off the background disappears.

### Dark theme

- **When dark is the default:** media, video, photo, design and creative tools, where colour on the content is judged against a dark surround. Everything else defaults to light. If both exist, light or dark is a per-person switch, remembered in the browser and applied before first paint (no flash).
- **Same roles, dark values.** A good dark set: page #0d0d0f, cards #161618, lines #26262a, ink #f3f3f4 / #a4a4ad / #6d6d76, action #6d64ff, data #3aa3f0. Keep semantic colours for meaning only, as in light.
- **Media surfaces don't follow the theme.** A player, canvas or editing area stays dark in light mode: give it a scoped class that re-declares the dark tokens.
- **Text on a fixed bright fill keeps a fixed dark ink** in every theme. A badge or pill whose fill doesn't change with the theme must not take a text colour that does, or it goes white on white.
- **No hard-coded colours** in component styles, only tokens, or tints made from them: `color-mix(in srgb, var(--role) 12%, var(--surface))`. A fixed grey that looks right in one theme shows as a patch in the other.

## Buttons

Four levels, so a screen keeps one focal point even with more than one important action:

| Level | Look | Use |
|---|---|---|
| Primary | action colour fill | the one main action, once per screen |
| Strong neutral | ink fill, page-coloured text | a second important action (e.g. "Post" next to a primary "Send") |
| Default | surface fill, 1px border | everything else |
| Ghost | no fill, no border | low-priority and toolbar actions |

## Icons

- **Never use emoji** as icons or decoration. They look generated and clash with the type and icon system.
- **Never hand-draw icons.** Use one established set for the whole product: Google Material Symbols, Lucide, Phosphor, or SF Symbols for Apple platforms. Configure it once (style, weight, optical size).
- **Small UI icons (nav, toolbars, buttons):** outline style, one line weight across the UI (~1.5px; Material Symbols weight 300). Nav icons sit in a 20×20 box with the glyph filling about 90% of it; icons in buttons use a 16×16 box. The active nav item can switch to the filled variant of the same icon.
- **One style per group.** Every icon in a group (nav, toolbar, list) must look the same: all outline, same weight, similar ink density. Check each glyph visually: some "outlined" icons are really solid (Material `bar_chart`), and some outline icons are so dense they read as filled (Material `settings` gear). Swap them. Borrowing a single glyph from another set (e.g. Phosphor `gear-six`) is fine only if it matches line weight, corners and size and sits in the same box.
- **Large list icons (40px tiles) are illustrative:** a pastel tile (radius 12) with a filled 24px glyph in the deep tone of the same hue, one hue per category (Rocket Money, Klarna, Cleo pattern). Example pairs: housing #f4e9de/#8a5a2b, food #ffe9dc/#c2410c, shopping #fde3ef/#be185d, transport #dff0fc/#0369a1, entertainment #daf4ef/#0f766e, utilities #fdf4cf/#a16207, income #e3f5e8/#15803d. Never use the CTA hue for a category. Where real merchant logos exist, show them and use the category tile as fallback.
- **Variable icon fonts:** request every axis value you use (e.g. Material Symbols `FILL@0..1`, the weight range you need), or filled/active states silently won't render. Verify visually.

## Layout and navigation

- **Sidebar is sticky:** `position: sticky; top: 0; height: 100vh; overflow-y: auto`, light background, icon + label rows (36px tall), active item as a soft grey fill, grouped with small sentence-case labels, secondary items (Settings, Help) pinned to the bottom. This is the default.
- **Icon rail is an accepted variant.** If the user prefers a collapsed sidebar, keep it: a narrow rail with a small label under each icon, the same icon set and one weight. The user's own layout preference wins over the pattern; show the default once, then follow their choice.
- **Header:** a personal title ("Good evening, Jordan") instead of a generic "Dashboard", and on the right: one page-wide period/filter control, search, the primary CTA, avatar. All controls the same height (40px; 36px in dense tools).
- **One page-wide control** drives every card (e.g. ‹ December 2026 ›). Don't scatter per-card filter chips.
- **Cards:** fewer and larger, 24px padding, 24px gaps. Every card header is the same: title left (14px semibold), muted "View all ›" link right.
- **Controls in one row share a height** (40px for inputs/buttons, 36px in dense tools such as editors and review pages, 28–32px for compact chips/segmented controls).

## Copy

- Every line of text must tell the user something they can't already see. Cut welcome subtitles, filler descriptions and restated context.
- Don't repeat what another control already says: if the period selector shows "December 2026", the card title is "This month", not "December so far".
- Shortest unambiguous label wins: "+$2,384" next to a change pill, not "+$2,384 since last month"; "Upcoming bills", not "Upcoming · next 14 days".
- Frame numbers as answers: "$4,170 left of $12,000", "$150 over", not raw totals the user must subtract.
- Insights are plain sentences with one bold fact: "You've spent **$310 more on shopping** than this time last month."

## Charts and data

- One chart answers one question. Replace overlapping charts (a line chart plus a separate bar chart of the same months) with one.
- **No pie charts.** Use a ranked list with thin bars (name, % share, change, amount), or a donut with the total in the centre plus a ranked table.
- Minimal styling: one line or area with a soft gradient fill (≈16% → 0), 3–4 faint gridlines, small muted axis labels (on the right for values), no dot on every point, only the latest point marked. Comparisons (average, previous period, forecast) as a dashed line. Fade past periods and keep the current one solid.
- Status tags only when they matter (Pending, Failed); don't badge every row.

## Finance dashboards

When the product handles money, these patterns are shared by nearly every leading app:

- A hero card: label → big net worth/balance (t-40, muted cents) → change pill (↑ 5.2%) → time-range segmented control (1M 3M 6M 1Y All) → minimal area chart.
- A "This month" card: money left to spend vs budget with a pace marker, then income / spending / saved, then one insight.
- Cash flow: income vs spending per month, average spending dashed.
- Spending by category as a ranked list; budgets as "$X left of $Y", neutral bars that turn orange at ~85% and red when over.
- Transactions: icon tile, merchant with category below, muted date and account, right-aligned amount. Expenses in ink; only income is green with a "+".
- A look-ahead panel (upcoming bills, next 14 days) and accounts with balances (often in the sidebar).

## Restyling an existing app

Most real work is migrating a screen that already exists, not building a new one:

- **Map the new palette onto the existing token names first** (`--bg`, `--panel`, `--text`, `--accent`…), so every screen changes at once. One shared stylesheet usually restyles most of the app; then refine screen by screen.
- **Audit by script, before and after:** count every font size, every `uppercase`, every letter-spacing and every hard-coded colour. Snap sizes to the scale with a script, but only in CSS (`font-size:` and the `font:` shorthand), never in canvas code (`ctx.font = …`). Leave tiny badge numbers and decorative glyphs alone. Remove wide letter-spacing that only existed for all caps.
- **Shared base rules get zero priority:** wrap them in `:where(…)`, so a component's own style always wins. A global `input:not(…)` rule otherwise outranks every component.
- **Search every page for more than one primary button,** not just every component. Old screens often have two.
- **Check every screen in every theme with screenshots,** including dialogs, empty states and archived items, and check the deployed site too: new shared files (a theme script, an icon module) must be in the build.

## Final checklist

Before calling a screen done, check the rendered page:

- [ ] Researched leading apps for this screen type; the design follows their shared patterns
- [ ] Every size/spacing on the 4px grid; ≤5 font sizes, all even, each with a token line-height
- [ ] One hero element; one deliberate typeface everywhere (including charts)
- [ ] No all caps, no emoji, no filler copy, no text repeating another control
- [ ] Brand colour appears exactly once (the primary CTA); charts use a different data hue
- [ ] Semantic colours only where they mean something; most list items neutral
- [ ] One icon set, one style and weight per group, no hand-drawn icons; large icons illustrative and colour-coded
- [ ] Sidebar sticky; controls in a row share one height; neutral fills visible against the page
- [ ] Logo quieter than the title and CTA
- [ ] Money in tabular figures, right-aligned; `tabular-nums` on body, no mono font just for numbers
- [ ] One primary button per screen; a second important action uses strong neutral
- [ ] Hover changes colour only, never position or shadow
- [ ] Dark and light both checked, if the product has both; media surfaces stay dark
- [ ] No hard-coded colours left in component styles (only tokens or `color-mix` of tokens)
- [ ] Text on fixed bright fills keeps a fixed dark ink in every theme
- [ ] Shared base styles wrapped in `:where()` so components can override them
- [ ] New shared files (theme, icons) included in the build
