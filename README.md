# Campus Housing Atlas

**Alicia Chen** · BDI 475 — Introduction to Data Analytics Applications in Business · University of Illinois Urbana-Champaign

**Live website:** https://aliciachen057.github.io/campustown-home-sales-site/

Campus Housing Atlas is an interactive exploration of completed home sales in college-town housing markets. It combines ten analytical questions with filters, maps, comparisons, and written reflections to help readers examine prices, sales activity, and housing characteristics.

## Dataset

The College-town home sales dataset contains 35,442 completed sales in 18 cities and 11 campus areas. The source data is available in CSV, Excel, SQLite, DuckDB, and Parquet formats under [`data/`](data/); the website reads the CSV. See the [data description sheet](docs/data_description_sheet.md) for field definitions, collection details, and caveats.

> College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Data collected March 2026.

## Analytical questions

1. Which city has the highest median sale price?
2. Which city's mean is furthest above its median?
3. How does the price rule change city rankings by mean sale price?
4. How did campus-area median sale prices change from 2024 to 2025?
5. Which campus areas sell fastest and slowest by median days on market?
6. How large is the property tax burden by campus area?
7. Which city has the lowest median sale price for a selected bedroom count?
8. Which city has the shortest median days on market within a selected price range?
9. How many sales were recorded each month for a selected city and year?
10. What is the median distance to campus for homes meeting a budget and bedroom requirement?

## Website features

Explore sales with campus, city, year, bedroom, price, distance, living-area, and home-feature filters. Synchronized sliders and number inputs update summary metrics, charts, an interactive city map, and a sortable city table. Compare two cities or campus areas using the same non-geographic filters, copy a shareable filter URL, and switch between light and dark themes. Q1–Q6 remain fixed; Q7–Q10 have their own controls. Written insights and data methods appear below the questions.

## Methods and limitations

Most analyses use sales from $10,000 through $5,000,000 inclusive (35,371 sales). Q2, the unrestricted side of Q3, and Q9 use all applicable prices. Cities combine city and state; campus areas use `university`. Median is the default unless another statistic is requested; ties and rankings use unrounded values.

Days on market is `contract_date` minus `list_date`, excluding missing dates but retaining zero-day sales. Sale year and month come from `sale_date`. Repeated street addresses are retained; `listing_id` is the unique key. Missing values are not automatically treated as zero, and missing home-feature values are Unknown. Price per square foot requires positive, available living area. Campus distance is straight-line, not driving distance. Property tax burden divides total eligible annual taxes by total eligible sale prices, using the same valid-price records with tax greater than zero and strictly below 10% of sale price.

Unusual prices can distort means, missing dates can bias market-time comparisons, `home_type` is unreliable, and some property characteristics are implausible. Source values were not independently verified against county records. This March 2026 dataset is not a live real estate listing service. If OpenStreetMap tiles are unavailable, an interactive local SVG map remains available.

## Using the website

Open the [live site](https://aliciachen057.github.io/campustown-home-sales-site/) and use the navigation to jump between Explore, Compare, Market Analysis, Insights, and Data & Methods. Adjust Explore filters or select a city on the map; reset filters or copy the link to share the current settings. Use the independent controls in Q7–Q10 to change those questions, and use the theme button for light or dark mode.

## Local development and tests

The site is static and needs no build step. From the repository root, serve the files over HTTP and open the displayed local address in a browser, for example:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Run the existing automated tests with Node.js:

```sh
node --test scripts/*.test.mjs
```

See the [scripts guide](scripts/README.md) for module details. The original dataset files should not be modified; derived files belong under new names, with their generation scripts in `scripts/`.

## Technologies and development

The website uses HTML, CSS, and browser JavaScript modules, with locally hosted Leaflet, Inter, and Playfair Display, plus OpenStreetMap tiles when available. Node.js provides the automated test runner. GitHub Actions publishes the repository root to GitHub Pages.

After the analytical questions and dashboard features were implemented, three separate design improvement rounds established the Campus Housing Atlas identity, refined charts and interactive controls, and added dark mode and accessibility finishing touches. GitHub Copilot was the coding agent used during development. See the [agent log](AGENT_LOG.md) and [project instructions](AGENTS.md).
