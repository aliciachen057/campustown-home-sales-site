# Scripts

`data_processing.mjs` contains reusable browser-side CSV parsing, row preparation,
price-range filtering, date derivation, summary statistics, and grouping helpers.
It preserves the original CSV fields as text and keeps both `allRows` and
`validPriceRows` available to the dashboard. `calculateQuestionResults` derives
Q2-Q6, while the Q7-Q10 calculation functions apply each question's own filters
without using the Q1 city selection or changing the source dataset.

`dashboard.mjs` loads the source CSV using a relative path and renders Q1-Q6.
`interactive_dashboard.mjs` provides independent controls, written results,
and responsive charts for Q7-Q10. Q7, Q8, and Q10 use valid-price sales;
Q9 uses every row with a valid `sale_date`. Missing dates and distances remain
missing in the calculations.

The site runs directly from the repository root on GitHub Pages; no build step
or generated dataset is required.

Run the focused processing tests with `node --test scripts/data_processing.test.mjs`.
