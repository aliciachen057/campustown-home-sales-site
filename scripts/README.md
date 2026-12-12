# Scripts

`data_processing.mjs` contains reusable browser-side CSV parsing, row preparation,
price-range filtering, date derivation, summary statistics, and grouping helpers.
It preserves the original CSV fields as text and keeps both `allRows` and
`validPriceRows` available to the dashboard. Use it for future question analyses
instead of duplicating data-cleaning or statistical logic.

`dashboard.mjs` loads the source CSV using a relative path and renders Q1. The
site runs directly from the repository root on GitHub Pages; no build step or
generated dataset is required.

Run the focused processing tests with `node --test scripts/data_processing.test.mjs`.
