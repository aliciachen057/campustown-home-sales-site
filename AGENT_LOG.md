# Agent log

Add a dated entry each time you work with your AI coding agent, with the newest entry at the bottom. Each entry records what you asked the agent, what it produced, and what you checked or changed. Paste your key prompts in exactly as you typed them. Include at least one time the agent got something wrong, and how you caught it.

Copy this outline for each entry:

```markdown
## YYYY-MM-DD: What you worked on

- **Asked:** "Paste your prompt here."
- **Agent produced:** What it made or changed.
- **Checked or changed:** How you checked it, and what you fixed.
```

## 2026-11-15: Add city selector to the dashboard

- **Asked:** "Update the existing College Town Home Sales Dashboard by adding an interactive dropdown menu that allows users to select one of the 18 cities."
- **Agent produced:** Added a city dropdown and four calculated metrics to `index.html`, while preserving the existing median-price bar chart and design.
- **Checked or changed:** Verified the CSV produces 18 cities and 35,402 included sales after excluding prices under $10,000. The first JavaScript syntax check used an unsupported process-substitution path and failed; rerunning it through a temporary file passed.

## 2026-11-15: Improve dashboard summaries and responsive layout

- **Asked:** "Review and improve my existing College Town Home Sales Dashboard without removing any current features. Add summary cards for total home sales, overall median sale price, and cities included; improve the layout, spacing, colors, responsive chart and city selector; verify calculations from the CSV; continue excluding sales under $10,000; format prices as whole dollar amounts with commas; and fix errors or bugs."
- **Agent produced:** Added three data-driven summary cards, improved spacing and color treatment, made the selector and chart more usable on small screens, and replaced chart string interpolation with DOM construction.
- **Checked or changed:** Recalculated the CSV directly: 35,402 included sales, 18 cities, and a $410,000 overall median. JavaScript syntax and Git whitespace checks passed. Browser checks confirmed the desktop summary, 18 bars, mobile layout at 390px, city selection updates, and no console errors.

## 2026-12-12: Add reusable processing and Q1 city medians

- **Asked:** "For this first round, focus only on establishing a reliable data-processing foundation and completing Q1."
- **Agent produced:** Added reusable browser-side parsing, row preparation, valid-price filtering, date derivations, descriptive statistics, grouping and tie detection. Updated Q1 to use every sale priced from $10,000 through $5,000,000, inclusive, and show all city medians in descending order with tied leaders highlighted.
- **Checked or changed:** Independently recalculated the dataset with Python and SQLite: 35,442 original records; 35,371 valid-price records; 18 cities; 11 campus areas; Davis, CA leads at $889,000. Confirmed 40 prices below $10,000, 31 above $5,000,000, no missing sale prices or duplicate listing IDs, 6,180 missing list dates, 6,528 missing contract dates and 6 missing sale dates. Retained all 66 rows across 16 repeated-address groups. Added automated processing tests and documented how to run them.

## 2026-12-12: Implement Q2 through Q6

- **Asked:**

```text
Continue developing my BDI 475 College Town Home Sales final project using the current main branch.

Round 1 established the data-processing foundation and completed Q1. Review AGENTS.md, AGENT_LOG.md, docs/data_description_sheet.md, and the existing implementation before making changes.

For this round, implement Q2 through Q6. Preserve the existing Q1 functionality, reuse the data-processing functions from Round 1, and do not modify the original dataset.

General requirements

Each question must have its own clearly labeled section.

Each section must include a written answer stating exact numerical results and a chart that shows the answer.

Calculate all answers directly from the dataset rather than hardcoding them.

Q1 through Q6 must remain unaffected by visitor filters.

Identify cities using city and state together.

Identify campus areas using the university column.

Report all ties.

Use unrounded values for calculations and rankings.

Format prices as whole dollars and other results to an appropriate number of decimal places.

Apply the inclusive $10,000–$5,000,000 price rule unless explicitly instructed otherwise.

Q2: Mean versus median sale price

Using all rows, without applying the price rule, determine which city's mean sale price is furthest above its median as a percentage of the median.

Calculate the gap as:

(mean sale price − median sale price) / median sale price × 100

Show the mean and median sale price of every city. Identify the city with the largest percentage gap and provide a one- or two-sentence explanation supported by the actual data about what causes the gap.

Use a horizontal dumbbell chart to compare mean and median prices for all 18 cities. Include the percentage gaps in labels or tooltips and highlight the winning city.

Q3: Changes in city rankings

Rank all 18 cities by mean sale price twice:

Using all rows without the price rule.

Using only sales between $10,000 and $5,000,000, inclusive.

Rank 1 represents the highest mean sale price.

Identify every city that changes rank, its original rank, its new rank, and how many positions it moves up or down.

Use a slope chart to visualize the changes in rankings. Ensure city labels remain readable and provide exact ranks and mean prices through labels or tooltips.

Q4: Changes in median sale price from 2024 to 2025

For each of the 11 campus areas, calculate the percentage change in median sale price from 2024 to 2025 using the valid-price dataset.

Derive the year from sale_date.

Calculate percentage change as:

(2025 median − 2024 median) / 2024 median × 100

Identify the campus area with the largest increase and every campus area that experienced a decrease.

Use a diverging horizontal bar chart with a visible zero reference line. Provide exact percentage changes and both years' median prices.

Q5: Median days on market

Calculate the median days on market for each of the 11 campus areas using the valid-price dataset.

Days on market equals contract_date minus list_date, in days. Include only records with both dates present. Do not treat missing dates as zero, and retain legitimate zero-day sales.

Identify the slowest and fastest campus areas and their exact median days on market.

Use a horizontal bar chart, highlighting both the fastest and slowest campus areas.

Q6: Property tax burden

For each of the 11 campus areas, calculate total annual property tax as a percentage of total sale price.

Include only rows satisfying both conditions:

Sale price is between $10,000 and $5,000,000, inclusive.

tax_annual_amount is greater than zero and strictly less than 10% of the sale price.

Calculate:

(sum of tax_annual_amount / sum of sale_price) × 100

Both sums must use the same eligible records. Do not calculate the mean or median of individual property tax percentages.

Identify the campus areas with the highest and lowest tax burdens.

Use a horizontal bar chart with formatted percentages and highlight both the highest and lowest campus areas.

Chart and design requirements

Maintain consistent typography, colors, spacing, and styling with the existing website.

Use descriptive chart titles, axis labels, formatted numbers, and readable tooltips.

Highlight the answer cities or campus areas using an accent color and use quieter colors for other locations.

Ensure charts remain readable on desktop and mobile devices.

Use at least three distinct chart types across Q1–Q6: horizontal bar, dumbbell, and slope charts.

Avoid overlapping or clipped labels.

Do not substantially redesign the entire website yet.

Verification

Independently cross-check Q2–Q6 using Python or SQL. Report the complete calculated results for each question, not just the winning cities or campus areas.

Add tests covering the calculation rules, missing dates, inclusive price boundaries, tax eligibility, ranking changes, and independence from visitor filters.

Run all existing Round 1 tests to confirm there are no regressions. Test the website in a browser if possible.

Do not implement Q7–Q10 or additional dashboard features during this round.

Update AGENT_LOG.md and create a separate pull request with a descriptive title. Summarize the changes, numerical results, test results, and any limitations.
```

- **Agent produced:** Added reusable calculations for Q2-Q6, five chart sections (dumbbell, slope, diverging bar and horizontal bar charts), computed answers and tooltips, responsive chart scrolling, focused edge-case tests, and updated script documentation. Q1 remains intact, and no dataset files were changed.
- **Checked or changed:** The first Q3/Q6 fixture expectations counted an out-of-range sale and a tax exactly at 10%; failing tests exposed those incorrect expectations, which were corrected. The first browser probe also used `select.options.at()`, unsupported in that browser context; it was rerun with indexed access. All 10 processing tests and JavaScript syntax/whitespace checks passed. Independently cross-checked all Q2-Q6 results with Python; desktop (1440px) and mobile (390px) browser checks showed all 18 cities and all 11 campus areas, no page-level horizontal overflow, no console errors, and unchanged Q2-Q6 answers after changing the Q1 city selection.

## 2026-12-12: Implement Q7 through Q10

- **Asked:** "I approve the proposed Round 3 implementation plan. Please proceed with implementing Q7–Q10, including the necessary changes to the repository's data-processing functions, dashboard, charts, tests, and documentation. Preserve Q1–Q6 and the original dataset."
- **Agent produced:** Added independent Q7-Q10 calculation functions, controls, live written answers, responsive SVG charts, price/date/budget validation, histogram bins, and focused tests. Kept Q1-Q6 behavior intact while removing horizontal chart scrolling at phone and tablet widths. Updated the scripts guide; did not change any dataset file.
- **Checked or changed:** All 15 processing tests passed, including ties, missing dates/distances, zero-day sales, empty and invalid ranges, inclusive endpoints, exact bedroom matching, and Q9's price-independent counts. The first Q8 test fixture expected a city to appear even though it had no valid-price record; the failing test exposed the fixture error, so a valid-price sale with a missing date was added to exercise its no-data row. The initial histogram endpoint assertion also expected the wrong last-bin count and was corrected. Independently recomputed requested scenarios from the CSV with Python and compared them with the JavaScript calculations. Browser-tested Q7-Q10 interactions and preserved Q1/Q2/Q6 answers, including 390px, 768px and 1440px widths; all charts fit without horizontal scrolling or clipped SVG text, with no console errors.

## 2026-12-12: Add Explore the Housing Market dashboard

- **Asked:** "Continue developing my BDI 475 College Town Home Sales final project using the updated main branch." The key implementation request was: "For this round, implement the main Explore dashboard, including global filters, automatically updating key metrics, synchronized range sliders and number inputs, home feature filters, and shareable filter settings."
- **Agent produced:** Added a separate, responsive Explore dashboard with data-derived campus, city, year and bedroom selectors; inclusive standard-price filters; synchronized distance and living-area range controls; garage, basement and fireplace Yes/No/Unknown filters; live summary metrics; three exploratory charts; URL-backed state, copy-link feedback and reset. Added calculation and URL-state tests, documented the new module, and preserved the full-data Q1-Q6 and independent Q7-Q10 controls. No dataset or deferred map/comparison/table features were changed.
- **Checked or changed:** All 23 tests passed. Python independently confirmed 35,371 default valid-price sales, 4,612 Purdue-campus sales, the 72-sale Champaign/2024/two-bedroom/$100,000-$500,000 intersection, and the feature-category counts. Browser checks at 390px, 768px and 1440px found no horizontal overflow; tested dynamic city options, both directions of range synchronization (including keyboard slider input), URL restore/invalid-parameter recovery, clipboard success, empty results, reset, and unchanged Q1-Q10 answers after changing Explore filters. The initial browser run exposed a missing range-slider variable, and a later check caught Reset restoring the URL state instead of defaults; both issues were corrected and retested. No browser console errors remained.

## 2026-12-12: Add Explore map, market comparison, and results table

- **Asked:** "Continue developing my BDI 475 College Town Home Sales final project using the updated main branch." The key Round 5 request was: "implement the interactive map filter, side-by-side comparison, and sortable results table."
- **Agent produced:** Added city coordinate medians and validation, an interactive map with an offline geographic SVG fallback and Leaflet/OpenStreetMap attribution, synchronized location filters, fair city/campus comparisons, and a responsive sortable city aggregation table. Comparison state and Explore selections are included in share URLs. Updated processing tests and documentation; no source dataset or Pages workflow was changed.
- **Checked or changed:** All 27 automated tests pass. Python independently verified 18 cities and 35,371 valid-price sales; Champaign/Davis medians were $240,000/$889,000, Urbana/Lafayette medians $229,900/$260,000, and Illinois Urbana-Champaign/Purdue medians $245,000/$299,900. With 2024 and Garage=Yes filters, the comparison counts were 998/1,415 and Champaign's filtered result was 635 sales. Browser checks verified 18 map markers, map and dropdown synchronization, filter preservation, clear/reset, empty results, both comparison modes and URL restoration, table sorting (including keyboard activation), unchanged Q1-Q10 answers, and no horizontal overflow at 390px, 768px, and 1440px. The initial CDN-only map assumption was wrong in this browser environment: external DNS could not resolve unpkg.com. A local SVG map fallback was added and verified; Leaflet tiles themselves could not be browser-tested here. A final real pointer click exposed SVG pointer-capture retargeting, so marker activation now uses delegated click handling; clicking Champaign in the browser successfully selected its city and campus and updated the share URL. Re-ran all 27 tests and syntax/whitespace checks successfully.

## 2026-12-12: Design Improvement Round 1 of 3 — Campus Housing Atlas

- **Asked:** "Continue developing my BDI 475 College Town Home Sales final project using the updated main branch."
- **Agent produced:** Rebranded the site as Campus Housing Atlas with a house-and-pin SVG mark and favicon, editorial hero, responsive sticky navigation, open-source font links with fallbacks, reusable palette and spacing tokens, data-derived recorded-sale/city/campus statistics, separate Explore/Compare/Market Analysis sections, a Q1–Q10 question index, consistent answer-and-chart cards, responsive footer, metadata, and updated site documentation title. Left all analysis calculations, dataset files, Pages workflow, and README content except its title unchanged.
- **Checked or changed:** All 27 existing tests passed; dashboard JavaScript syntax and `git diff --check` passed. Browser checks at 1440px, 768px, and 390px confirmed no page overflow, working navigation/hero links and mobile menu, all ten answers/charts, 35,442 recorded sales versus 35,371 valid-price sales, 18 cities and 11 campus areas, synchronized Explore range controls, feature-filter categories, map selection, both comparison modes, table sorting, URL restoration/copy, and Q7–Q10 controls; Q1–Q6 answers stayed fixed under Explore filtering. Captured before/after screenshots. The first map-marker selector used the wrong accessible-name pattern; inspecting the rendered marker and selecting its actual `Davis, CA` label corrected the probe, and map selection passed. Browser DNS could not resolve Google Fonts or the existing Leaflet CDN, so the declared font fallback and local SVG map rendered; these resource-load errors were the only console errors, with no JavaScript exceptions. README rewriting remains deferred to Round 9 as requested.

## 2026-12-12: Design Improvement Round 2 of 3 - Refine charts, map presentation, and interactive controls

- **Asked:** "Continue developing my BDI 475 College Town Home Sales final project, Campus Housing Atlas, using the updated main branch. Rounds 1-5 completed the analytical questions and core interactive website functionality. Round 6 established Campus Housing Atlas branding, typography, navigation, color palette, page organization, and visual hierarchy. This is Round 7 overall and Design Improvement Round 2 of 3. Please refine the hero, grouped Explore filters, charts, map, market comparison, sortable table, responsive layouts, fonts, and Leaflet assets while preserving all calculations and create a separate pull request without merging."
- **Agent produced:** Refined the presentation and usability of the existing Campus Housing Atlas experience while preserving the established navy, teal, terracotta and ivory identity. Added a more compact hero, clearly grouped Explore controls, synchronized range and number inputs, units on filter fields, prominently placed matching-sales/reset/share actions, removable active-filter chips, and chart/table/map text with the Campus Housing Atlas type system. Added locally served Inter and Playfair Display assets with Open Font License files, locally served Leaflet 1.9.4 assets with its license, clearer map attribution and fallback messaging, keyboard-focusable chart marks, comparison-summary rendering, unit-bearing table headings, and design-token support for map and chart neutrals. Preserved Q1-Q6's fixed full-dataset scope, Q7-Q10's independent controls, the inclusive valid-price Explore rule, missing-value logic, shareable URL state, and all dataset files. No README, dataset file or GitHub Pages workflow was changed.
- **Checked or changed:** Added and ran regression coverage for individual active-filter removal, including paired price and range filters. The complete automated suite passes with 28 tests; JavaScript syntax checks and `git diff --check` pass. Browser verification passed at 320px, 390px, 768px and 1440px: no component or page-level horizontal overflow remained after fixing the 320px mobile-header/menu overflow and checking the chart/table regions. The 320px fix reduced the header width and brand/menu sizing, and explicitly hid closed mobile navigation links from layout. Browser checks confirmed chip removal and reset behavior, range-input synchronization and invalid-range feedback, map-city and campus synchronization, clear-map/reset, copy-link feedback, both comparison modes and URL restoration, ascending and descending sales sorting, and an empty-Davis cross-filter case. An initial comparison summary implementation passed an array as a single DOM node to `replaceChildren`; browser testing caught the render failure and it was corrected with spread elements. Later browser work also identified and corrected the 320px header overflow. OSM tile requests could not resolve in the browser environment and Leaflet's geographic basemap could not be fully verified; the interactive SVG fallback loaded and was tested for city/campus selection and URL updates. Google Fonts was replaced by successful local font assets, while tile-loader resource errors remained the only expected external-resource limitation. All ten Q1-Q10 written answers remain independently scoped and unchanged under Explore filtering.

## 2026-12-12: Design Improvement Round 3 of 3 - Dark mode, accessibility, and responsive finishing touches

- **Asked:** Add persistent light/dark themes, responsive and accessibility refinements, browser and automated verification, and a separate pull request, while preserving the original data and analytical behavior.
- **Agent produced:** Added an early, system-aware theme initializer and navigation toggle, theme tokens for charts, controls and map presentation, a skip link, visible focus treatment, and storage-failure feedback. Kept theme changes independent of filters, comparisons, question controls, and table sorting; refreshed map marker colors without rebuilding the dashboard. Improved narrow-phone input and city-label layouts, chart label spacing, comparison heading hierarchy, and status contrast. Retained local fonts, Leaflet, written answers and existing analysis rules.
- **Checked or changed:** All 30 automated tests passed, including new system-preference, saved-theme, and unavailable-storage cases; JavaScript syntax and `git diff --check` passed. Browser checks at 320px, 390px, 768px and 1440px covered both themes, open mobile navigation, page/component overflow, theme persistence after refresh, restored URL selections, preserved filter/comparison/question/sort state on theme change, keyboard focus and slider synchronization, validation, empty results, copy feedback, and fallback-map selection. The final narrow-phone CSS and chart-label position were checked in the running page without another reload. OpenStreetMap tile DNS failed; the local interactive SVG fallback and its 18 markers worked, but the live basemap and Leaflet popup appearance could not be fully verified. Console errors were limited to failed tile requests. No README, source dataset or Pages workflow was changed.

## 2026-12-12: Round 9 - Written insights and documentation

- **Asked:** Add the supplied P1 and P2 reflections, a data-derived price-rule comparison, Data & Methods, navigation links, and a final project README; preserve existing behavior and source datasets, verify the results, and open a separate pull request.
- **Agent produced:** Added visible Insights and Data & Methods sections, desktop/mobile/footer links, and a grouped horizontal bar chart using the existing Q3 means and rankings and prepared dataset counts. Rewrote the existing README in place and documented the chart in the scripts guide. Preserved the supplied reflection wording and did not modify the source datasets or publishing workflow.
- **Checked or changed:** All 30 existing automated tests passed, along with JavaScript syntax and whitespace checks. An independent Python CSV calculation matched Q3 and the supplied P1 figures: Athens $491,377 to $455,639 (rank 9 to 11), Madison $477,144 to $477,144 (10 to 9), State College $473,504 to $474,550 (11 to 10); 71 of 35,442 sales were excluded, about 0.2%. No discrepancy was found. Browser checks covered desktop and mobile navigation, the chart and counts, light and dark themes, filter independence, the documentation link, and overflow at 320px, 390px, 768px, 1051px and 1920px. The first mobile Data & Methods click was attempted with the menu closed; reopening the menu succeeded. OpenStreetMap tile DNS failed in this environment, leaving the existing local SVG fallback; external tiles could not be verified.
