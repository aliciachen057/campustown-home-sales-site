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

`explore_dashboard.mjs` adds the separate Explore dashboard. It applies its
filters only to valid-price sales, derives filter options and range bounds from
the data, updates summary metrics and charts, and stores non-default filter
settings in the page URL. Inactive distance and living-area ranges retain rows
with missing values; an active range requires a reported value. Garage,
basement and fireplace blanks are classified as Unknown.

The Explore map groups by city and state and places markers at the median
latitude and median longitude of valid coordinate pairs from all recorded
sales. Its sales statistics use valid-price records and follow the other active
Explore filters. Leaflet and OpenStreetMap tiles are used when their public
resources are reachable; a local, keyboard- and touch-operable SVG map remains
available when external map resources cannot load. The local map is a
simplified contiguous-U.S. outline with plotted dataset coordinates and
zoom/pan controls.

Market comparisons apply the same active non-geographic filters to both
locations and deliberately ignore Explore's city and campus selections.
Comparison mode and locations, along with Explore filters, are restored from
the share URL. The city-level results table aggregates the filtered valid-price
sales, calculates medians from usable values, and sorts numerically or
alphabetically with missing metrics last and ties resolved by city and state.

The site runs directly from the repository root on GitHub Pages; no build step
or generated dataset is required.

Run all processing and Explore tests with `node --test scripts/*.test.mjs`.
