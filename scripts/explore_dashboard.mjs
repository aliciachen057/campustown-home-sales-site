import {
  aggregateExploreMapCities,
  calculateExploreMarketComparison,
  calculateExploreResults,
  filterExploreRows,
  getExploreBounds,
  MAX_VALID_SALE_PRICE,
  MIN_VALID_SALE_PRICE,
  sortExploreCityResults,
  summarizeExploreCityResults,
  uniqueValues
} from "./data_processing.mjs";

const svgNamespace = "http://www.w3.org/2000/svg";
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const wholeDollar = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0
});
const exactDollar = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
const integerFormat = new Intl.NumberFormat("en-US");
const decimalFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const rangeFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });
const comparisonCurrency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0
});
const comparisonDecimal = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2
});
const shareKeys = [
  "exploreCampus", "exploreCity", "exploreYear", "exploreBedrooms",
  "exploreMinPrice", "exploreMaxPrice", "exploreMinDistance",
  "exploreMaxDistance", "exploreMinArea", "exploreMaxArea",
  "exploreGarage", "exploreBasement", "exploreFireplace"
];
const comparisonMetrics = [
  { key: "sales", label: "Number of sales", unit: "sales" },
  { key: "medianSalePrice", label: "Median sale price", unit: "USD" },
  { key: "medianDaysOnMarket", label: "Median days on market", unit: "days" },
  { key: "medianDistance", label: "Median distance to campus", unit: "miles" },
  { key: "medianLivingArea", label: "Median living area", unit: "sq ft" },
  { key: "medianPricePerSquareFoot", label: "Median price per square foot", unit: "USD / sq ft" }
];
const resultColumns = [
  { key: "cityLabel", label: "City and state" },
  { key: "campus", label: "Campus area" },
  { key: "sales", label: "Sales" },
  { key: "medianSalePrice", label: "Median price (USD)" },
  { key: "medianDaysOnMarket", label: "Median days (days)" },
  { key: "medianDistance", label: "Median distance (mi)" },
  { key: "medianLivingArea", label: "Median living area (sq ft)" },
  { key: "medianPricePerSquareFoot", label: "Median price / sq ft (USD)" }
];

function element(id) {
  return document.querySelector(`#${id}`);
}

function addOptions(select, values, firstLabel, label = (value) => String(value)) {
  const options = [new Option(firstLabel, ""), ...values.map((value) =>
    new Option(label(value), String(value)))];
  select.replaceChildren(...options);
}

function svgElement(name, attributes = {}, text = null) {
  const node = document.createElementNS(svgNamespace, name);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
  if (text !== null) {
    node.textContent = text;
  }
  return node;
}

function appendTitle(node, text) {
  node.append(svgElement("title", {}, text));
  node.setAttribute("role", "img");
  node.setAttribute("tabindex", "0");
  node.setAttribute("focusable", "true");
  node.setAttribute("aria-label", text);
}

function chartWidth(id) {
  return Math.max(element(id).clientWidth, 300);
}

function atlasColor(token) {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(token)
    .trim();
}

function renderMessage(id, message) {
  const paragraph = document.createElement("p");
  paragraph.className = "chart-empty";
  paragraph.textContent = message;
  element(id).replaceChildren(paragraph);
}

function renderSvg(id, width, height, label, draw) {
  const svg = svgElement("svg", {
    viewBox: `0 0 ${width} ${height}`,
    role: "group",
    "aria-label": label
  });
  svg.append(svgElement("title", {}, label));
  draw(svg);
  element(id).replaceChildren(svg);
}

function money(value) {
  return Number.isInteger(value) ? wholeDollar.format(value) : exactDollar.format(value);
}

function compactMoney(value) {
  if (value >= 1000000) {
    return `$${decimalFormat.format(value / 1000000)}m`;
  }
  if (value >= 1000) {
    return `$${decimalFormat.format(value / 1000)}k`;
  }
  return wholeDollar.format(value);
}

function numericValue(input) {
  if (input.value.trim() === "") {
    return null;
  }
  const value = Number(input.value);
  return Number.isFinite(value) ? value : null;
}

function updateCityOptions(rows, campus, selectedCity = "") {
  const cities = uniqueValues(
    campus ? rows.filter((row) => row.university === campus) : rows,
    "cityLabel"
  ).sort((a, b) => a.localeCompare(b));
  addOptions(element("explore-city"), cities, "Any city");
  element("explore-city").value = cities.includes(selectedCity) ? selectedCity : "";
}

export function parseExploreUrlState(search, rows, bounds) {
  const params = new URLSearchParams(search);
  const campusValues = uniqueValues(rows, "university");
  const cityValues = uniqueValues(rows, "cityLabel");
  const yearValues = uniqueValues(rows, "saleYear").filter(Number.isInteger);
  const bedroomValues = uniqueValues(rows, "bedrooms")
    .filter((value) => Number.isInteger(value) && value >= 0);
  const campus = campusValues.includes(params.get("exploreCampus"))
    ? params.get("exploreCampus")
    : "";
  const city = cityValues.includes(params.get("exploreCity")) &&
    (!campus || rows.some((row) =>
      row.cityLabel === params.get("exploreCity") && row.university === campus))
    ? params.get("exploreCity")
    : "";
  const yearValue = Number(params.get("exploreYear"));
  const year = params.has("exploreYear") && yearValues.includes(yearValue)
    ? yearValue
    : "";
  const bedroomValue = Number(params.get("exploreBedrooms"));
  const bedrooms = params.has("exploreBedrooms") &&
    bedroomValues.includes(bedroomValue)
    ? bedroomValue
    : "";
  const featureChoice = (key) => ["any", "yes", "no", "unknown"]
    .includes(params.get(key)) ? params.get(key) : "any";
  const readNumber = (key, fallback, minimum, maximum) => {
    const raw = params.get(key);
    if (raw === null || raw.trim() === "") {
      return fallback;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= minimum && parsed <= maximum
      ? parsed
      : fallback;
  };
  let minimumPrice = readNumber(
    "exploreMinPrice", MIN_VALID_SALE_PRICE,
    MIN_VALID_SALE_PRICE, MAX_VALID_SALE_PRICE
  );
  let maximumPrice = readNumber(
    "exploreMaxPrice", MAX_VALID_SALE_PRICE,
    MIN_VALID_SALE_PRICE, MAX_VALID_SALE_PRICE
  );
  if (minimumPrice > maximumPrice) {
    minimumPrice = MIN_VALID_SALE_PRICE;
    maximumPrice = MAX_VALID_SALE_PRICE;
  }
  let minimumDistance = readNumber(
    "exploreMinDistance", bounds.distance.minimum,
    bounds.distance.minimum, bounds.distance.maximum
  );
  let maximumDistance = readNumber(
    "exploreMaxDistance", bounds.distance.maximum,
    bounds.distance.minimum, bounds.distance.maximum
  );
  if (minimumDistance > maximumDistance) {
    minimumDistance = bounds.distance.minimum;
    maximumDistance = bounds.distance.maximum;
  }
  let minimumLivingArea = readNumber(
    "exploreMinArea", bounds.livingArea.minimum,
    bounds.livingArea.minimum, bounds.livingArea.maximum
  );
  let maximumLivingArea = readNumber(
    "exploreMaxArea", bounds.livingArea.maximum,
    bounds.livingArea.minimum, bounds.livingArea.maximum
  );
  if (minimumLivingArea > maximumLivingArea) {
    minimumLivingArea = bounds.livingArea.minimum;
    maximumLivingArea = bounds.livingArea.maximum;
  }

  return {
    campus,
    city,
    year,
    bedrooms,
    minimumPrice,
    maximumPrice,
    minimumDistance,
    maximumDistance,
    minimumLivingArea,
    maximumLivingArea,
    garage: featureChoice("exploreGarage"),
    basement: featureChoice("exploreBasement"),
    fireplace: featureChoice("exploreFireplace")
  };
}

export function serializeExploreFilters(filters, bounds, search = "") {
  const params = new URLSearchParams(search);
  shareKeys.forEach((key) => params.delete(key));
  const values = {
    exploreCampus: filters.campus,
    exploreCity: filters.city,
    exploreYear: filters.year === "" || filters.year === null
      ? "" : String(filters.year),
    exploreBedrooms: filters.bedrooms === "" || filters.bedrooms === null
      ? "" : String(filters.bedrooms),
    exploreMinPrice: filters.minimumPrice === MIN_VALID_SALE_PRICE
      ? "" : String(filters.minimumPrice),
    exploreMaxPrice: filters.maximumPrice === MAX_VALID_SALE_PRICE
      ? "" : String(filters.maximumPrice),
    exploreMinDistance: filters.minimumDistance === bounds.distance.minimum
      ? "" : String(filters.minimumDistance),
    exploreMaxDistance: filters.maximumDistance === bounds.distance.maximum
      ? "" : String(filters.maximumDistance),
    exploreMinArea: filters.minimumLivingArea === bounds.livingArea.minimum
      ? "" : String(filters.minimumLivingArea),
    exploreMaxArea: filters.maximumLivingArea === bounds.livingArea.maximum
      ? "" : String(filters.maximumLivingArea),
    exploreGarage: filters.garage === "any" ? "" : filters.garage,
    exploreBasement: filters.basement === "any" ? "" : filters.basement,
    exploreFireplace: filters.fireplace === "any" ? "" : filters.fireplace
  };
  Object.entries(values).forEach(([key, value]) => {
    if (value !== "") {
      params.set(key, value);
    }
  });
  return params;
}

export function clearExploreFilter(filters, key, bounds) {
  const cleared = { ...filters };
  switch (key) {
    case "campus":
      cleared.campus = "";
      break;
    case "city":
      cleared.city = "";
      break;
    case "year":
      cleared.year = null;
      break;
    case "bedrooms":
      cleared.bedrooms = null;
      break;
    case "price":
      cleared.minimumPrice = MIN_VALID_SALE_PRICE;
      cleared.maximumPrice = MAX_VALID_SALE_PRICE;
      break;
    case "distance":
      cleared.minimumDistance = bounds.distance.minimum;
      cleared.maximumDistance = bounds.distance.maximum;
      break;
    case "livingArea":
      cleared.minimumLivingArea = bounds.livingArea.minimum;
      cleared.maximumLivingArea = bounds.livingArea.maximum;
      break;
    case "garage":
    case "basement":
    case "fireplace":
      cleared[key] = "any";
      break;
    default:
      throw new RangeError(`Unknown Explore filter: ${key}`);
  }
  return cleared;
}

export function parseExploreComparisonUrlState(search, rows) {
  const params = new URLSearchParams(search);
  const requestedMode = params.get("compareMode");
  const mode = ["city", "campus"].includes(requestedMode) ? requestedMode : "city";
  const values = uniqueValues(rows, mode === "city" ? "cityLabel" : "university")
    .sort((a, b) => a.localeCompare(b));
  const preferred = mode === "city"
    ? ["Champaign, IL", "Davis, CA"]
    : [values[0], values[1] ?? values[0]];
  const first = values.includes(params.get("compareA"))
    ? params.get("compareA")
    : preferred[0] && values.includes(preferred[0]) ? preferred[0] : values[0];
  const second = values.includes(params.get("compareB"))
    ? params.get("compareB")
    : preferred[1] && values.includes(preferred[1])
      ? preferred[1]
      : values.find((value) => value !== first) ?? first;
  return { mode, locationA: first ?? "", locationB: second ?? "" };
}

export function serializeExploreComparisonState(state, search = "") {
  const params = new URLSearchParams(search);
  params.set("compareMode", state.mode);
  params.set("compareA", state.locationA);
  params.set("compareB", state.locationB);
  return params;
}

function readUrlState(rows, bounds) {
  return parseExploreUrlState(window.location.search, rows, bounds);
}

function writeUrlState(filters, bounds, comparisonState) {
  const url = new URL(window.location.href);
  const filtersParams = serializeExploreFilters(filters, bounds, url.search);
  url.search = serializeExploreComparisonState(
    comparisonState, filtersParams.toString()
  ).toString();
  window.history.replaceState(null, "", url);
}

function setSelectValues(filters, rows) {
  element("explore-campus").value = filters.campus;
  updateCityOptions(rows, filters.campus, filters.city);
  element("explore-year").value = filters.year === "" ? "" : String(filters.year);
  element("explore-bedrooms").value =
    filters.bedrooms === "" ? "" : String(filters.bedrooms);
  ["garage", "basement", "fireplace"].forEach((feature) => {
    element(`explore-${feature}`).value = filters[feature];
  });
}

function setRangePair(prefix, minimum, maximum, bounds, step) {
  const minNumber = element(`${prefix}-minimum`);
  const maxNumber = element(`${prefix}-maximum`);
  const minSlider = element(`${prefix}-min-slider`);
  const maxSlider = element(`${prefix}-max-slider`);
  [minNumber, minSlider].forEach((input) => {
    input.min = String(bounds.minimum);
    input.max = String(bounds.maximum);
    input.step = String(step);
  });
  [maxNumber, maxSlider].forEach((input) => {
    input.min = String(bounds.minimum);
    input.max = String(bounds.maximum);
    input.step = String(step);
  });
  minNumber.value = String(minimum);
  maxNumber.value = String(maximum);
  minSlider.value = String(minimum);
  maxSlider.value = String(maximum);
  updateTrack(prefix, bounds, minimum, maximum);
}

function updateTrack(prefix, bounds, minimum, maximum) {
  const span = bounds.maximum - bounds.minimum;
  const start = span === 0 ? 0 : ((minimum - bounds.minimum) / span) * 100;
  const end = span === 0 ? 100 : ((maximum - bounds.minimum) / span) * 100;
  element(`${prefix}-sliders`).style.setProperty("--range-start", `${start}%`);
  element(`${prefix}-sliders`).style.setProperty("--range-end", `${end}%`);
}

function restoreControls(rows, bounds) {
  const filters = readUrlState(rows, bounds);
  setSelectValues(filters, rows);
  element("explore-minimum-price").value = String(filters.minimumPrice);
  element("explore-maximum-price").value = String(filters.maximumPrice);
  setRangePair("explore-distance", filters.minimumDistance,
    filters.maximumDistance, bounds.distance, 0.1);
  setRangePair("explore-living-area", filters.minimumLivingArea,
    filters.maximumLivingArea, bounds.livingArea, 1);
}

function resetControls(rows, bounds) {
  const filters = {
    campus: "",
    city: "",
    year: "",
    bedrooms: "",
    garage: "any",
    basement: "any",
    fireplace: "any"
  };
  setSelectValues(filters, rows);
  element("explore-minimum-price").value = String(MIN_VALID_SALE_PRICE);
  element("explore-maximum-price").value = String(MAX_VALID_SALE_PRICE);
  setRangePair("explore-distance", bounds.distance.minimum,
    bounds.distance.maximum, bounds.distance, 0.1);
  setRangePair("explore-living-area", bounds.livingArea.minimum,
    bounds.livingArea.maximum, bounds.livingArea, 1);
}

function readFilters(bounds) {
  const minimumPrice = numericValue(element("explore-minimum-price"));
  const maximumPrice = numericValue(element("explore-maximum-price"));
  const minimumDistance = numericValue(element("explore-distance-minimum"));
  const maximumDistance = numericValue(element("explore-distance-maximum"));
  const minimumLivingArea = numericValue(element("explore-living-area-minimum"));
  const maximumLivingArea = numericValue(element("explore-living-area-maximum"));
  return {
    campus: element("explore-campus").value,
    city: element("explore-city").value,
    year: element("explore-year").value === ""
      ? null
      : Number(element("explore-year").value),
    bedrooms: element("explore-bedrooms").value === ""
      ? null
      : Number(element("explore-bedrooms").value),
    minimumPrice,
    maximumPrice,
    minimumDistance,
    maximumDistance,
    minimumLivingArea,
    maximumLivingArea,
    garage: element("explore-garage").value,
    basement: element("explore-basement").value,
    fireplace: element("explore-fireplace").value
  };
}

function validateFilters(filters, bounds) {
  const checks = [
    [element("explore-minimum-price"),
      Number.isFinite(filters.minimumPrice) &&
      filters.minimumPrice >= MIN_VALID_SALE_PRICE &&
      filters.minimumPrice <= MAX_VALID_SALE_PRICE &&
      filters.minimumPrice <= filters.maximumPrice],
    [element("explore-maximum-price"),
      Number.isFinite(filters.maximumPrice) &&
      filters.maximumPrice >= MIN_VALID_SALE_PRICE &&
      filters.maximumPrice <= MAX_VALID_SALE_PRICE &&
      filters.minimumPrice <= filters.maximumPrice],
    [element("explore-distance-minimum"),
      Number.isFinite(filters.minimumDistance) &&
      filters.minimumDistance >= bounds.distance.minimum &&
      filters.minimumDistance <= filters.maximumDistance],
    [element("explore-distance-maximum"),
      Number.isFinite(filters.maximumDistance) &&
      filters.maximumDistance <= bounds.distance.maximum &&
      filters.minimumDistance <= filters.maximumDistance],
    [element("explore-living-area-minimum"),
      Number.isFinite(filters.minimumLivingArea) &&
      filters.minimumLivingArea >= bounds.livingArea.minimum &&
      filters.minimumLivingArea <= filters.maximumLivingArea],
    [element("explore-living-area-maximum"),
      Number.isFinite(filters.maximumLivingArea) &&
      filters.maximumLivingArea <= bounds.livingArea.maximum &&
      filters.minimumLivingArea <= filters.maximumLivingArea]
  ];
  checks.forEach(([input, valid]) => input.setAttribute("aria-invalid", String(!valid)));
  const invalid = checks.some(([, valid]) => !valid);
  element("explore-validation").textContent = invalid
    ? "Check the entered values: ranges must be valid and ordered. Results remain at the last valid filters."
    : "";
  element("explore-copy-link").disabled = invalid;
  return !invalid;
}

function syncRangeFromNumbers(prefix, bounds) {
  const min = numericValue(element(`${prefix}-minimum`));
  const max = numericValue(element(`${prefix}-maximum`));
  if (min === null || max === null || min > max ||
      min < bounds.minimum || max > bounds.maximum) {
    return;
  }
  element(`${prefix}-min-slider`).value = String(min);
  element(`${prefix}-max-slider`).value = String(max);
  updateTrack(prefix, bounds, min, max);
}

function syncNumberFromSliders(prefix, bounds, changedHandle) {
  const minSlider = element(`${prefix}-min-slider`);
  const maxSlider = element(`${prefix}-max-slider`);
  if (Number(minSlider.value) > Number(maxSlider.value)) {
    if (changedHandle === "minimum") {
      maxSlider.value = minSlider.value;
    } else {
      minSlider.value = maxSlider.value;
    }
  }
  element(`${prefix}-minimum`).value = minSlider.value;
  element(`${prefix}-maximum`).value = maxSlider.value;
  updateTrack(prefix, bounds, Number(minSlider.value), Number(maxSlider.value));
}

function updateActiveFields(filters, bounds) {
  const active = {
    campus: filters.campus !== "",
    city: filters.city !== "",
    year: filters.year !== null,
    bedrooms: filters.bedrooms !== null,
    minimumPrice: filters.minimumPrice !== MIN_VALID_SALE_PRICE,
    maximumPrice: filters.maximumPrice !== MAX_VALID_SALE_PRICE,
    distance: filters.minimumDistance !== bounds.distance.minimum ||
      filters.maximumDistance !== bounds.distance.maximum,
    livingArea: filters.minimumLivingArea !== bounds.livingArea.minimum ||
      filters.maximumLivingArea !== bounds.livingArea.maximum,
    garage: filters.garage !== "any",
    basement: filters.basement !== "any",
    fireplace: filters.fireplace !== "any"
  };
  Object.entries(active).forEach(([key, isActive]) => {
    document.querySelector(`[data-filter="${key}"]`)
      .classList.toggle("is-active", isActive);
  });
  ["garage", "basement", "fireplace"].forEach((feature) => {
    element(`explore-${feature}`).dataset.choice = filters[feature];
  });
  element("explore-filters").classList.toggle(
    "has-active-filters", Object.values(active).some(Boolean)
  );
}

function renderActiveFilters(filters, bounds) {
  const entries = [];
  if (filters.campus) {
    entries.push(["campus", `Campus: ${filters.campus}`]);
  }
  if (filters.city) {
    entries.push(["city", `City: ${filters.city}`]);
  }
  if (filters.year !== null) {
    entries.push(["year", `Sale year: ${filters.year}`]);
  }
  if (filters.bedrooms !== null) {
    entries.push(["bedrooms", `Bedrooms: ${filters.bedrooms}`]);
  }
  if (filters.minimumPrice !== MIN_VALID_SALE_PRICE ||
      filters.maximumPrice !== MAX_VALID_SALE_PRICE) {
    entries.push([
      "price",
      `Price: ${money(filters.minimumPrice)}–${money(filters.maximumPrice)}`
    ]);
  }
  if (filters.minimumDistance !== bounds.distance.minimum ||
      filters.maximumDistance !== bounds.distance.maximum) {
    entries.push([
      "distance",
      `Distance: ${rangeFormat.format(filters.minimumDistance)}–` +
        `${rangeFormat.format(filters.maximumDistance)} miles`
    ]);
  }
  if (filters.minimumLivingArea !== bounds.livingArea.minimum ||
      filters.maximumLivingArea !== bounds.livingArea.maximum) {
    entries.push([
      "livingArea",
      `Living area: ${integerFormat.format(filters.minimumLivingArea)}–` +
        `${integerFormat.format(filters.maximumLivingArea)} sq ft`
    ]);
  }
  ["garage", "basement", "fireplace"].forEach((feature) => {
    if (filters[feature] !== "any") {
      entries.push([
        feature,
        `${feature[0].toUpperCase()}${feature.slice(1)}: ` +
          (filters[feature] === "unknown"
            ? "Unknown (not reported)"
            : filters[feature] === "yes" ? "Yes" : "No")
      ]);
    }
  });

  const container = element("explore-active-filters");
  container.hidden = entries.length === 0;
  container.replaceChildren(...entries.map(([key, label]) => {
    const button = document.createElement("button");
    button.className = "filter-chip";
    button.type = "button";
    button.dataset.filterChip = key;
    button.setAttribute("aria-label", `Remove ${label} filter`);
    const text = document.createElement("span");
    text.textContent = label;
    const icon = svgElement("svg", {
      viewBox: "0 0 12 12",
      "aria-hidden": "true",
      focusable: "false"
    });
    icon.append(svgElement("path", { d: "m3 3 6 6m0-6L3 9" }));
    button.append(text, icon);
    return button;
  }));
}

function renderMetrics(result) {
  element("explore-sales").textContent = integerFormat.format(result.sales);
  element("explore-median-price").textContent =
    result.medianSalePrice === null ? "N/A" : money(result.medianSalePrice);
  element("explore-median-days").textContent =
    result.medianDaysOnMarket === null
      ? "N/A"
      : `${decimalFormat.format(result.medianDaysOnMarket)} days`;
  element("explore-median-distance").textContent =
    result.medianDistance === null
      ? "N/A"
      : `${decimalFormat.format(result.medianDistance)} miles`;
  element("explore-median-ppsf").textContent =
    result.medianPricePerSquareFoot === null
      ? "N/A"
      : `${exactDollar.format(result.medianPricePerSquareFoot)} / sq ft`;
  element("explore-result-count").textContent =
    `${integerFormat.format(result.sales)} ${result.sales === 1 ? "sale" : "sales"} match the current filters.`;
}

function renderCityChart(rows) {
  if (rows.length === 0) {
    renderMessage("explore-city-chart", "No city price results match these filters.");
    return;
  }
  const width = chartWidth("explore-city-chart");
  const left = width < 430 ? 116 : 150;
  const right = 54;
  const top = 14;
  const rowHeight = 28;
  const height = rows.length * rowHeight + 54;
  const plotRight = width - right;
  const maxPrice = Math.max(...rows.map((row) => row.medianSalePrice), 1);
  const line = svgElement("line", {
    x1: left, x2: plotRight, y1: height - 31, y2: height - 31, class: "grid-line"
  });
  renderSvg("explore-city-chart", width, height, "Median sale price by city", (svg) => {
    svg.append(line);
    rows.forEach((row, index) => {
      const y = top + index * rowHeight;
      svg.append(svgElement("text", {
        x: left - 6, y: y + 13, "text-anchor": "end"
      }, row.cityLabel));
      const bar = svgElement("rect", {
        x: left, y, width: Math.max(
          ((row.medianSalePrice / maxPrice) * (plotRight - left)), 1
        ), height: 17, rx: 3, class: index === 0 ? "bar-highlight" : "bar-positive"
      });
      appendTitle(bar,
        `${row.cityLabel}: median sale price ${money(row.medianSalePrice)} from ${integerFormat.format(row.sales)} sales`);
      svg.append(bar);
      svg.append(svgElement("text", {
        x: width - 3, y: y + 13, "text-anchor": "end", class: "axis-label"
      }, compactMoney(row.medianSalePrice)));
    });
    svg.append(svgElement("text", {
      x: (left + plotRight) / 2, y: height - 8, "text-anchor": "middle",
      class: "axis-label"
    }, "Median sale price (USD)"));
  });
}

function renderPriceChart(bins, sales) {
  if (sales === 0 || bins.length === 0) {
    renderMessage("explore-price-chart", "No sale-price distribution is available for these filters.");
    return;
  }
  const width = chartWidth("explore-price-chart");
  const height = 250;
  const left = 43;
  const right = 8;
  const top = 18;
  const bottom = 49;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maxSales = Math.max(...bins.map((bin) => bin.sales), 1);
  renderSvg("explore-price-chart", width, height, "Distribution of sale prices", (svg) => {
    [0, 0.5, 1].forEach((fraction) => {
      const y = top + plotHeight * fraction;
      svg.append(svgElement("line", {
        x1: left, x2: width - right, y1: y, y2: y, class: "grid-line"
      }));
      svg.append(svgElement("text", {
        x: left - 5, y: y + 3, "text-anchor": "end", class: "axis-label"
      }, integerFormat.format(Math.round(maxSales * (1 - fraction)))));
    });
    bins.forEach((bin, index) => {
      const slotWidth = plotWidth / bins.length;
      const barWidth = slotWidth * 0.76;
      const barHeight = (bin.sales / maxSales) * plotHeight;
      const bar = svgElement("rect", {
        x: left + index * slotWidth + (slotWidth - barWidth) / 2,
        y: top + plotHeight - barHeight,
        width: barWidth,
        height: Math.max(barHeight, 1),
        rx: 2,
        class: "bar-positive"
      });
      appendTitle(bar,
        `${money(bin.start)} to ${money(bin.end)}${index === bins.length - 1 ? " inclusive" : ""}: ${integerFormat.format(bin.sales)} sales`);
      svg.append(bar);
    });
    const min = bins[0].start;
    const max = bins.at(-1).end;
    svg.append(svgElement("text", {
      x: left, y: height - 25, class: "axis-label"
    }, compactMoney(min)));
    svg.append(svgElement("text", {
      x: width - right, y: height - 25, "text-anchor": "end", class: "axis-label"
    }, compactMoney(max)));
    svg.append(svgElement("text", {
      x: (left + width - right) / 2, y: height - 8, "text-anchor": "middle",
      class: "axis-label"
    }, "Sale price (USD)"));
    svg.append(svgElement("text", {
      x: 9, y: top + plotHeight / 2, transform: `rotate(-90 9 ${top + plotHeight / 2})`,
      "text-anchor": "middle", class: "axis-label"
    }, "Sales"));
  });
}

function renderMonthChart(monthlySales, sales) {
  if (sales === 0 || monthlySales.every((month) => month.sales === 0)) {
    renderMessage("explore-month-chart", "No matching records have a sale date to chart by month.");
    return;
  }
  const width = chartWidth("explore-month-chart");
  const height = 265;
  const left = 34;
  const right = 8;
  const top = 18;
  const bottom = 55;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maxSales = Math.max(...monthlySales.map((month) => month.sales), 1);
  renderSvg("explore-month-chart", width, height, "Monthly home sales activity", (svg) => {
    [0, 0.5, 1].forEach((fraction) => {
      const y = top + plotHeight * fraction;
      svg.append(svgElement("line", {
        x1: left, x2: width - right, y1: y, y2: y, class: "grid-line"
      }));
      svg.append(svgElement("text", {
        x: left - 5, y: y + 3, "text-anchor": "end", class: "axis-label"
      }, integerFormat.format(Math.round(maxSales * (1 - fraction)))));
    });
    monthlySales.forEach((month, index) => {
      const slotWidth = plotWidth / monthlySales.length;
      const barWidth = slotWidth * 0.66;
      const barHeight = (month.sales / maxSales) * plotHeight;
      const bar = svgElement("rect", {
        x: left + index * slotWidth + (slotWidth - barWidth) / 2,
        y: top + plotHeight - barHeight,
        width: barWidth,
        height: Math.max(barHeight, 1),
        rx: 2,
        class: "bar-positive"
      });
      appendTitle(bar, `${months[index]}: ${integerFormat.format(month.sales)} sales`);
      svg.append(bar);
      svg.append(svgElement("text", {
        x: left + index * slotWidth + slotWidth / 2,
        y: height - 29,
        "text-anchor": "middle",
        class: "axis-label"
      }, months[index]));
    });
    svg.append(svgElement("text", {
      x: 9, y: top + plotHeight / 2, transform: `rotate(-90 9 ${top + plotHeight / 2})`,
      "text-anchor": "middle", class: "axis-label"
    }, "Sales"));
    svg.append(svgElement("text", {
      x: (left + width - right) / 2, y: height - 8, "text-anchor": "middle",
      class: "axis-label"
    }, "Sale month"));
  });
}

function comparisonValue(key, value) {
  if (value === null || !Number.isFinite(value)) {
    return "N/A";
  }
  if (key === "sales") {
    return integerFormat.format(value);
  }
  if (key === "medianSalePrice") {
    return comparisonCurrency.format(value);
  }
  if (key === "medianDaysOnMarket") {
    return `${decimalFormat.format(value)} ${value === 1 ? "day" : "days"}`;
  }
  if (key === "medianDistance") {
    return `${decimalFormat.format(value)} ${value === 1 ? "mile" : "miles"}`;
  }
  if (key === "medianLivingArea") {
    return `${decimalFormat.format(value)} sq ft`;
  }
  return `${exactDollar.format(value)} / sq ft`;
}

function comparisonDifference(key, first, second, firstName, secondName) {
  if (first === null || second === null ||
      !Number.isFinite(first) || !Number.isFinite(second)) {
    return "Difference unavailable because one or both locations have no matching values.";
  }
  if (first === second) {
    return "Both locations have the same value.";
  }
  const difference = Math.abs(first - second);
  const higherName = first > second ? firstName : secondName;
  const lowerName = first > second ? secondName : firstName;
  const percent = second === 0
    ? ""
    : ` (${comparisonDecimal.format((difference / Math.abs(second)) * 100)}% relative to ${secondName})`;
  const unit = key === "sales" ? (difference === 1 ? " sale" : " sales") : "";
  return `${higherName} is higher than ${lowerName} by ${comparisonValue(key, difference)}${unit}${percent}.`;
}

function renderComparison(rows, filters, state, bounds) {
  const comparison = calculateExploreMarketComparison(
    rows, filters, state.mode, state.locationA, state.locationB, bounds
  );
  const locations = element("comparison-locations");
  locations.replaceChildren(
    ...[comparison.locationA, comparison.locationB].map((market, index) => {
      const card = document.createElement("article");
      card.className = `comparison-location${index === 1 ? " comparison-location--second" : ""}`;
      const name = document.createElement("strong");
      name.className = "comparison-location-name";
      name.textContent = market.location;
      const price = document.createElement("span");
      price.className = "comparison-location-price";
      price.textContent = comparisonValue("medianSalePrice", market.medianSalePrice);
      const detail = document.createElement("p");
      detail.className = "comparison-location-meta";
      detail.textContent = `${integerFormat.format(market.sales)} matching valid-price sales`;
      card.append(name, price, detail);
      return card;
    })
  );
  const container = element("comparison-results");
  const fragment = document.createDocumentFragment();
  comparisonMetrics.forEach(({ key, label }) => {
    const first = comparison.locationA[key];
    const second = comparison.locationB[key];
    const maximum = Math.max(
      Number.isFinite(first) ? first : 0,
      Number.isFinite(second) ? second : 0
    );
    const card = document.createElement("article");
    card.className = "comparison-metric";
    const heading = document.createElement("h3");
    heading.textContent = label;
    card.append(heading);
    [[comparison.locationA, "first"], [comparison.locationB, "second"]]
      .forEach(([market, position]) => {
        const row = document.createElement("div");
        row.className = "comparison-market";
        const valueLabel = document.createElement("div");
        valueLabel.className = "comparison-market-label";
        const name = document.createElement("span");
        name.textContent = market.location;
        const value = document.createElement("strong");
        value.textContent = comparisonValue(key, market[key]);
        valueLabel.append(name, value);
        row.append(valueLabel);
        if (Number.isFinite(market[key])) {
          const track = document.createElement("div");
          track.className = "comparison-bar-track";
          track.setAttribute("aria-hidden", "true");
          const bar = document.createElement("div");
          bar.className = `comparison-bar${position === "second" ? " comparison-bar--second" : ""}`;
          bar.style.width = maximum > 0 ? `${(market[key] / maximum) * 100}%` : "0%";
          track.append(bar);
          row.append(track);
        }
        card.append(row);
      });
    const difference = document.createElement("p");
    difference.className = "comparison-difference";
    difference.textContent = comparisonDifference(
      key, first, second, comparison.locationA.location, comparison.locationB.location
    );
    card.append(difference);
    fragment.append(card);
  });
  container.replaceChildren(fragment);
}

function makeMapPopup(city, matchingCity) {
  const popup = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = city.cityLabel;
  popup.append(title);
  const campus = document.createElement("p");
  campus.textContent = `Campus area: ${city.campuses.join(", ") || "Not reported"}`;
  popup.append(campus);
  const medianPrice = document.createElement("p");
  medianPrice.textContent = `Median sale price: ${
    matchingCity ? money(matchingCity.medianSalePrice) : "N/A"
  }`;
  popup.append(medianPrice);
  const sales = document.createElement("p");
  sales.textContent = `Matching valid-price sales: ${
    integerFormat.format(matchingCity?.sales ?? 0)
  }`;
  popup.append(sales);
  return popup;
}

const usOutlineCoordinates = [
  [48.4, -124.7], [47.8, -124.4], [46.3, -124.1], [45.5, -124.0],
  [43.8, -124.2], [42.0, -124.2], [41.5, -124.1], [40.4, -124.3],
  [39.0, -123.8], [38.0, -123.2], [37.0, -122.5], [36.0, -121.8],
  [35.0, -120.7], [34.5, -120.4], [34.0, -119.5], [33.0, -117.3],
  [32.5, -117.1], [32.5, -114.7], [32.7, -113.0], [31.8, -111.1],
  [31.3, -109.1], [31.3, -108.2], [31.8, -106.5], [31.8, -103.0],
  [29.8, -103.0], [29.0, -102.3], [28.5, -100.7], [27.8, -99.4],
  [26.5, -98.6], [26.0, -97.5], [27.5, -97.2], [29.0, -96.0],
  [29.7, -94.8], [29.6, -93.8], [29.8, -91.5], [29.1, -90.1],
  [29.3, -89.4], [30.2, -88.4], [30.2, -87.5], [30.3, -86.0],
  [30.4, -85.1], [30.3, -84.2], [29.8, -83.3], [28.9, -82.6],
  [27.7, -82.6], [26.1, -81.9], [25.2, -80.9], [24.6, -81.8],
  [25.3, -80.2], [26.3, -80.1], [27.5, -80.3], [29.5, -81.2],
  [30.7, -81.5], [31.5, -81.1], [32.3, -80.8], [33.0, -79.9],
  [34.0, -78.5], [34.8, -77.7], [35.2, -75.5], [36.5, -75.9],
  [37.9, -75.4], [38.5, -75.0], [39.7, -75.5], [40.5, -74.7],
  [41.1, -73.9], [41.3, -72.1], [41.8, -71.8], [42.2, -71.8],
  [42.7, -70.8], [43.4, -70.6], [44.2, -69.8], [45.0, -67.0],
  [47.5, -69.2], [46.0, -70.0], [45.0, -71.0], [45.0, -72.0],
  [45.0, -73.3], [44.7, -74.7], [43.5, -75.1], [43.0, -76.8],
  [43.6, -78.8], [43.5, -79.1], [42.0, -80.5], [41.8, -82.5],
  [41.7, -83.0], [41.9, -84.8], [41.7, -85.7], [41.8, -87.5],
  [42.5, -87.8], [43.5, -87.9], [45.0, -87.0], [46.0, -87.5],
  [46.0, -90.5], [47.0, -90.0], [47.4, -89.5], [47.0, -88.0],
  [46.5, -85.0], [46.5, -84.5], [45.8, -84.5], [45.6, -83.5],
  [45.9, -82.5], [45.9, -83.5], [46.0, -90.0], [47.5, -92.5],
  [49.0, -95.0], [49.0, -102.0], [49.0, -110.0], [49.0, -117.0],
  [49.0, -123.0]
];

function projectUsPoint(latitude, longitude) {
  return {
    x: 12 + ((longitude + 126) / 60) * 696,
    y: 10 + ((50 - latitude) / 26) * 360
  };
}

function initializeFallbackMap(mapElement, cities, chooseCity) {
  mapElement.classList.add("is-fallback-map");
  const projectOutline = usOutlineCoordinates.map(([latitude, longitude]) =>
    projectUsPoint(latitude, longitude)
  );
  const outlinePath = projectOutline
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`)
    .join(" ") + " Z";
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.classList.add("fallback-map-svg");
  svg.setAttribute("viewBox", "0 0 720 380");
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", "Simplified contiguous United States map with keyboard-selectable city markers");
  const defs = document.createElementNS(svgNamespace, "defs");
  const clip = document.createElementNS(svgNamespace, "clipPath");
  clip.setAttribute("id", "explore-us-land-clip");
  const clippingPath = document.createElementNS(svgNamespace, "path");
  clippingPath.setAttribute("d", outlinePath);
  clip.append(clippingPath);
  defs.append(clip);
  svg.append(defs);
  const land = document.createElementNS(svgNamespace, "path");
  land.setAttribute("d", outlinePath);
  land.classList.add("fallback-map-land");
  svg.append(land);

  const grid = document.createElementNS(svgNamespace, "g");
  grid.setAttribute("clip-path", "url(#explore-us-land-clip)");
  [-120, -110, -100, -90, -80, -70].forEach((longitude) => {
    const start = projectUsPoint(50, longitude);
    const end = projectUsPoint(24, longitude);
    const line = document.createElementNS(svgNamespace, "line");
    line.setAttribute("x1", String(start.x));
    line.setAttribute("x2", String(end.x));
    line.setAttribute("y1", String(start.y));
    line.setAttribute("y2", String(end.y));
    line.classList.add("fallback-map-grid");
    grid.append(line);
  });
  [25, 30, 35, 40, 45].forEach((latitude) => {
    const start = projectUsPoint(latitude, -126);
    const end = projectUsPoint(latitude, -66);
    const line = document.createElementNS(svgNamespace, "line");
    line.setAttribute("x1", String(start.x));
    line.setAttribute("x2", String(end.x));
    line.setAttribute("y1", String(start.y));
    line.setAttribute("y2", String(end.y));
    line.classList.add("fallback-map-grid");
    grid.append(line);
  });
  svg.append(grid);

  const actualPoints = cities.map((city) =>
    projectUsPoint(city.latitude, city.longitude)
  );
  const parents = cities.map((_, index) => index);
  const findRoot = (index) => {
    if (parents[index] !== index) {
      parents[index] = findRoot(parents[index]);
    }
    return parents[index];
  };
  const join = (first, second) => {
    const firstRoot = findRoot(first);
    const secondRoot = findRoot(second);
    if (firstRoot !== secondRoot) {
      parents[secondRoot] = firstRoot;
    }
  };
  actualPoints.forEach((point, index) => {
    actualPoints.slice(index + 1).forEach((other, offset) => {
      if (Math.hypot(point.x - other.x, point.y - other.y) < 20) {
        join(index, index + offset + 1);
      }
    });
  });
  const clusters = new Map();
  cities.forEach((_, index) => {
    const root = findRoot(index);
    if (!clusters.has(root)) {
      clusters.set(root, []);
    }
    clusters.get(root).push(index);
  });
  const displayedPoints = actualPoints.map((point) => ({ ...point }));
  clusters.forEach((indices) => {
    if (indices.length < 2) {
      return;
    }
    const center = indices.reduce((total, index) => ({
      x: total.x + actualPoints[index].x / indices.length,
      y: total.y + actualPoints[index].y / indices.length
    }), { x: 0, y: 0 });
    const radius = Math.max(30, indices.length * 7);
    indices.forEach((index, order) => {
      const angle = -Math.PI / 2 + (order * 2 * Math.PI) / indices.length;
      const displayed = {
        x: center.x + radius * Math.cos(angle),
        y: center.y + radius * Math.sin(angle)
      };
      displayedPoints[index] = displayed;
      const leader = document.createElementNS(svgNamespace, "line");
      leader.setAttribute("x1", String(actualPoints[index].x));
      leader.setAttribute("y1", String(actualPoints[index].y));
      leader.setAttribute("x2", String(displayed.x));
      leader.setAttribute("y2", String(displayed.y));
      leader.classList.add("fallback-map-leader");
      svg.append(leader);
      const anchor = document.createElementNS(svgNamespace, "circle");
      anchor.setAttribute("cx", String(actualPoints[index].x));
      anchor.setAttribute("cy", String(actualPoints[index].y));
      anchor.setAttribute("r", "2.5");
      anchor.classList.add("fallback-map-anchor");
      svg.append(anchor);
    });
  });

  const markers = new Map();
  cities.forEach((city, index) => {
    const point = displayedPoints[index];
    const marker = document.createElementNS(svgNamespace, "g");
    marker.setAttribute("transform", `translate(${point.x} ${point.y})`);
    marker.setAttribute("tabindex", "0");
    marker.setAttribute("role", "button");
    marker.setAttribute("aria-label", `Select ${city.cityLabel}`);
    marker.dataset.cityLabel = city.cityLabel;
    marker.classList.add("fallback-map-marker");
    const hitArea = document.createElementNS(svgNamespace, "circle");
    hitArea.setAttribute("r", "5.5");
    hitArea.setAttribute("pointer-events", "all");
    hitArea.classList.add("fallback-map-marker-hit-area");
    const circle = document.createElementNS(svgNamespace, "circle");
    circle.setAttribute("r", "5.5");
    circle.classList.add("fallback-map-marker-dot");
    const title = document.createElementNS(svgNamespace, "title");
    title.textContent = city.cityLabel;
    marker.append(hitArea, circle, title);
    const select = () => chooseCity(city.cityLabel);
    marker.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select();
      }
    });
    svg.append(marker);
    markers.set(city.cityLabel, {
      setStyle(style) {
        marker.classList.toggle(
          "is-selected",
          style.fillColor === atlasColor("--color-terracotta")
        );
      },
      setPopupContent(content) {
        const detail = [...content.querySelectorAll("strong, p")]
          .map((node) => node.textContent.trim())
          .filter(Boolean);
        title.textContent = detail.join(". ");
      },
      setTooltipContent(content) {
        const detail = [...content.querySelectorAll("strong, p")]
          .map((node) => node.textContent.trim())
          .filter(Boolean);
        title.textContent = detail.join(". ");
      },
      getElement() {
        return marker;
      }
    });
  });

  const attribution = document.createElementNS(svgNamespace, "text");
  attribution.setAttribute("x", "714");
  attribution.setAttribute("y", "372");
  attribution.setAttribute("text-anchor", "end");
  attribution.classList.add("fallback-map-credit");
  attribution.textContent = "Simplified U.S. outline · coordinates from source data";
  svg.append(attribution);

  const initialView = { x: 0, y: 0, width: 720, height: 380 };
  let view = { ...initialView };
  const clamp = (value, minimum, maximum) => Math.min(Math.max(value, minimum), maximum);
  function setView(next) {
    view = {
      width: clamp(next.width, 160, initialView.width),
      height: clamp(next.height, 85, initialView.height)
    };
    view.x = clamp(next.x, 0, initialView.width - view.width);
    view.y = clamp(next.y, 0, initialView.height - view.height);
    svg.setAttribute("viewBox", `${view.x} ${view.y} ${view.width} ${view.height}`);
  }
  function zoom(factor) {
    const width = clamp(view.width * factor, 160, initialView.width);
    const height = width * initialView.height / initialView.width;
    setView({
      x: view.x + (view.width - width) / 2,
      y: view.y + (view.height - height) / 2,
      width,
      height
    });
  }
  let drag = null;
  let dragged = false;
  let clickMarkerTarget = null;
  svg.addEventListener("pointerdown", (event) => {
    drag = {
      x: event.clientX,
      y: event.clientY,
      viewX: view.x,
      viewY: view.y,
      marker: event.target.closest?.(".fallback-map-marker") ?? null
    };
    clickMarkerTarget = drag.marker;
    dragged = false;
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener("pointermove", (event) => {
    if (!drag) {
      return;
    }
    const bounds = svg.getBoundingClientRect();
    const deltaX = (event.clientX - drag.x) * view.width / bounds.width;
    const deltaY = (event.clientY - drag.y) * view.height / bounds.height;
    if (Math.abs(deltaX) + Math.abs(deltaY) > 2) {
      dragged = true;
    }
    setView({
      ...view,
      x: drag.viewX - deltaX,
      y: drag.viewY - deltaY
    });
  });
  svg.addEventListener("pointerup", () => {
    drag = null;
    window.setTimeout(() => {
      dragged = false;
      clickMarkerTarget = null;
    }, 0);
  });
  svg.addEventListener("pointercancel", () => { drag = null; });
  svg.addEventListener("click", (event) => {
    if (dragged) {
      event.preventDefault();
      return;
    }
    const marker = event.target.closest?.(".fallback-map-marker") ?? clickMarkerTarget;
    if (marker?.dataset.cityLabel) {
      chooseCity(marker.dataset.cityLabel);
    }
  });
  svg.addEventListener("wheel", (event) => {
    event.preventDefault();
    zoom(event.deltaY < 0 ? 0.8 : 1.25);
  }, { passive: false });
  mapElement.replaceChildren(svg);
  return {
    cities,
    markers,
    map: null,
    available: true,
    zoomIn: () => zoom(0.8),
    zoomOut: () => zoom(1.25),
    resetView: () => setView(initialView)
  };
}

function initializeExploreMap(data, chooseCity, onTileFallback) {
  const cities = aggregateExploreMapCities(data.allRows, data.validPriceRows);
  addOptions(
    element("explore-map-city"),
    cities.map((city) => city.cityLabel),
    "No city selected"
  );
  const mapState = {
    cities,
    markers: new Map(),
    map: null,
    available: true,
    fallback: false,
    tileUnavailable: false
  };
  if (!window.L) {
    const fallback = initializeFallbackMap(
      element("explore-map"), cities, chooseCity
    );
    return Object.assign(mapState, fallback, { fallback: true });
  }

  const map = window.L.map("explore-map", {
    scrollWheelZoom: true,
    touchZoom: true,
    dragging: true,
    keyboard: true,
    zoomControl: false
  }).setView([39, -96], 4);
  const tileLayer = window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  });
  const fallbackToVectorMap = () => {
    if (mapState.fallback) {
      return;
    }
    window.clearTimeout(tileFallbackTimer);
    map.remove();
    const fallback = initializeFallbackMap(
      element("explore-map"), cities, chooseCity
    );
    mapState.markers = fallback.markers;
    mapState.map = null;
    mapState.zoomIn = fallback.zoomIn;
    mapState.zoomOut = fallback.zoomOut;
    mapState.resetView = fallback.resetView;
    mapState.fallback = true;
    mapState.tileUnavailable = true;
    onTileFallback?.();
  };
  let tileErrors = 0;
  const tileFallbackTimer = window.setTimeout(fallbackToVectorMap, 8000);
  tileLayer.on("tileerror", () => {
    tileErrors += 1;
    if (tileErrors >= 2) {
      fallbackToVectorMap();
    }
  });
  tileLayer.on("load", () => {
    if (tileErrors === 0) {
      window.clearTimeout(tileFallbackTimer);
    }
  });
  tileLayer.addTo(map);
  const markers = new Map();
  cities.forEach((city) => {
    const marker = window.L.circleMarker([city.latitude, city.longitude], {
      radius: 7,
      color: atlasColor("--color-white"),
      weight: 2,
      fillColor: atlasColor("--color-teal"),
      fillOpacity: 0.9,
      bubblingMouseEvents: false
    }).addTo(map);
    marker.bindTooltip(makeMapPopup(city, city), {
      direction: "top",
      sticky: true,
      className: "atlas-map-tooltip"
    });
    marker.bindPopup(makeMapPopup(city, city));
    marker.on("click", () => chooseCity(city.cityLabel));
    marker.on("add", () => {
      const markerElement = marker.getElement();
      if (markerElement) {
        markerElement.setAttribute("role", "button");
        markerElement.setAttribute("tabindex", "0");
        markerElement.setAttribute("aria-label", `Select ${city.cityLabel}`);
        markerElement.setAttribute("title", `Select ${city.cityLabel}`);
      }
    });
    const markerElement = marker.getElement();
    if (markerElement) {
      markerElement.setAttribute("role", "button");
      markerElement.setAttribute("tabindex", "0");
      markerElement.setAttribute("aria-label", `Select ${city.cityLabel}`);
      markerElement.setAttribute("title", `Select ${city.cityLabel}`);
      markerElement.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          chooseCity(city.cityLabel);
        }
      });
    }
    markers.set(city.cityLabel, marker);
  });
  mapState.markers = markers;
  mapState.map = map;
  mapState.zoomIn = () => map.zoomIn();
  mapState.zoomOut = () => map.zoomOut();
  mapState.resetView = () => map.setView([39, -96], 4);
  requestAnimationFrame(() => map.invalidateSize());
  return mapState;
}

function refreshExploreMap(mapState, filters, rows, bounds) {
  const matchingRows = filterExploreRows(
    rows, { ...filters, campus: "", city: "" }, bounds
  );
  const matchingByCity = new Map(
    summarizeExploreCityResults(matchingRows).map((city) => [city.cityLabel, city])
  );
  mapState.cities.forEach((city) => {
    const marker = mapState.markers.get(city.cityLabel);
    const selected = filters.city
      ? filters.city === city.cityLabel
      : Boolean(filters.campus && city.campuses.includes(filters.campus));
    const matching = matchingByCity.get(city.cityLabel) ?? null;
    if (marker) {
      marker.setStyle(selected
        ? {
          radius: 9,
          color: atlasColor("--color-terracotta-dark"),
          fillColor: atlasColor("--color-terracotta"),
          weight: 3,
          fillOpacity: 1
        }
        : {
          radius: 7,
          color: atlasColor("--color-white"),
          fillColor: atlasColor("--color-teal"),
          weight: 2,
          fillOpacity: 0.9
        });
      marker.setPopupContent(makeMapPopup(city, matching));
      marker.setTooltipContent(makeMapPopup(city, matching));
      const markerElement = marker.getElement();
      if (markerElement) {
        markerElement.setAttribute(
          "aria-label",
          `${selected ? "Selected " : ""}${city.cityLabel}. ` +
            `Campus area: ${city.campuses.join(", ") || "not reported"}. ` +
            `Median sale price: ${matching ? money(matching.medianSalePrice) : "not available"}. ` +
            `Matching valid-price sales: ${matching?.sales ?? 0}.`
        );
      }
    }
  });
  element("explore-map-city").value = filters.city || "";
  const selectedCity = mapState.cities.find((city) => city.cityLabel === filters.city);
  const selectedStats = selectedCity ? matchingByCity.get(selectedCity.cityLabel) : null;
  element("explore-map-details").textContent = selectedCity
    ? `${selectedCity.cityLabel}\nCampus area: ${selectedCity.campuses.join(", ") || "Not reported"}\nMedian sale price: ${
      selectedStats ? money(selectedStats.medianSalePrice) : "N/A"
    }\nMatching valid-price sales: ${integerFormat.format(selectedStats?.sales ?? 0)}`
    : filters.campus
      ? `Campus area: ${filters.campus}\nSelect a city marker to see its current median price and sales count.`
      : "Select a city marker to see its campus area, median sale price, and matching sales count.";
  const status = element("explore-map-status");
  let message;
  if (filters.city && !matchingByCity.has(filters.city)) {
    message = `No sales in ${filters.city} match the other active Explore filters.`;
  } else if (filters.campus && matchingRows.length === 0) {
    message = `No sales in ${filters.campus} match the other active Explore filters.`;
  } else if (filters.city) {
    message = `${filters.city} is selected; its marker and matching sales are highlighted.`;
  } else if (filters.campus) {
    message = `Cities in ${filters.campus} are selected on the map.`;
  } else {
    message = "No city or campus area is selected. Choose a map marker or city.";
  }
  const mapNotice = mapState.tileUnavailable
    ? "Map tiles did not load, so the built-in interactive map is shown. "
    : mapState.fallback
      ? "Using the built-in interactive map. "
      : "";
  status.textContent = `${mapNotice}${message}`;
}

function formatResultValue(key, value) {
  if (value === null || value === undefined || !Number.isFinite(value) &&
      typeof value !== "string") {
    return "N/A";
  }
  if (key === "cityLabel" || key === "campus") {
    return value || "N/A";
  }
  if (key === "sales") {
    return integerFormat.format(value);
  }
  if (key === "medianSalePrice") {
    return money(value);
  }
  if (key === "medianDaysOnMarket") {
    return `${decimalFormat.format(value)} days`;
  }
  if (key === "medianDistance") {
    return `${decimalFormat.format(value)} mi`;
  }
  if (key === "medianLivingArea") {
    return `${decimalFormat.format(value)} sq ft`;
  }
  return `${exactDollar.format(value)} / sq ft`;
}

function sortIconPath(direction) {
  if (direction === "asc") {
    return "M6 11V2m0 0L2.5 5.5M6 2l3.5 3.5";
  }
  if (direction === "desc") {
    return "M6 1v9m0 0L2.5 6.5M6 10l3.5-3.5";
  }
  return "M4 10V2m0 0L1.5 4.5M4 2l2.5 2.5M9 2v8m0 0L6.5 7.5M9 10l2.5-2.5";
}

function updateSortIndicators(sortState) {
  document.querySelectorAll("[data-sort-column]").forEach((header) => {
    const key = header.dataset.sortColumn;
    const active = sortState.key === key;
    header.setAttribute(
      "aria-sort",
      active ? (sortState.direction === "asc" ? "ascending" : "descending") : "none"
    );
  });
  document.querySelectorAll("[data-sort-key]").forEach((button) => {
    const key = button.dataset.sortKey;
    const active = sortState.key === key;
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute(
      "aria-label",
      `Sort by ${resultColumns.find((column) => column.key === key)?.label ?? key}` +
        (active ? `, ${sortState.direction === "asc" ? "ascending" : "descending"}` : "")
    );
    const path = button.querySelector("svg path");
    if (path) {
      path.setAttribute("d", sortIconPath(active ? sortState.direction : null));
    }
  });
}

function renderResultsTable(rows, sortState) {
  const results = sortExploreCityResults(
    summarizeExploreCityResults(rows), sortState.key, sortState.direction
  );
  const table = element("explore-results-table");
  const status = element("results-status");
  updateSortIndicators(sortState);
  if (results.length === 0) {
    table.hidden = true;
    status.textContent = "No city sales match the current Explore filters.";
    return;
  }

  table.hidden = false;
  status.textContent = `${integerFormat.format(results.length)} ${
    results.length === 1 ? "city has" : "cities have"
  } matching sales.`;
  const body = element("explore-results-body");
  body.replaceChildren(...results.map((result) => {
    const row = document.createElement("tr");
    resultColumns.forEach(({ key, label }) => {
      const cell = document.createElement("td");
      cell.dataset.label = label;
      const mobileLabel = document.createElement("span");
      mobileLabel.className = "mobile-cell-label";
      mobileLabel.textContent = label;
      const value = document.createElement("span");
      value.textContent = formatResultValue(key, result[key]);
      cell.append(mobileLabel, value);
      row.append(cell);
    });
    return row;
  }));
}

function renderResults(result) {
  renderMetrics(result);
  renderCityChart(result.medianPriceByCity);
  renderPriceChart(result.salePriceDistribution, result.sales);
  renderMonthChart(result.monthlySales, result.sales);
}

function configureComparisonControls(rows, state) {
  const isCity = state.mode === "city";
  const values = uniqueValues(rows, isCity ? "cityLabel" : "university")
    .sort((a, b) => a.localeCompare(b));
  const firstFallback = isCity && values.includes("Champaign, IL")
    ? "Champaign, IL"
    : values[0] ?? "";
  const secondFallback = isCity && values.includes("Davis, CA")
    ? "Davis, CA"
    : values.find((value) => value !== firstFallback) ?? firstFallback;
  if (!values.includes(state.locationA)) {
    state.locationA = firstFallback;
  }
  if (!values.includes(state.locationB)) {
    state.locationB = secondFallback;
  }
  element("compare-mode").value = state.mode;
  addOptions(
    element("compare-location-a"), values,
    isCity ? "Choose first city" : "Choose first campus area"
  );
  addOptions(
    element("compare-location-b"), values,
    isCity ? "Choose second city" : "Choose second campus area"
  );
  element("compare-location-a").value = state.locationA;
  element("compare-location-b").value = state.locationB;
  element("compare-location-a-label").textContent =
    isCity ? "First city" : "First campus area";
  element("compare-location-b-label").textContent =
    isCity ? "Second city" : "Second campus area";
}

export function initializeExploreDashboard(data) {
  const rows = data.validPriceRows;
  const bounds = getExploreBounds(rows);
  const campuses = uniqueValues(rows, "university").sort((a, b) => a.localeCompare(b));
  const years = uniqueValues(rows, "saleYear")
    .filter(Number.isInteger).sort((a, b) => a - b);
  const bedrooms = uniqueValues(rows, "bedrooms")
    .filter((value) => Number.isInteger(value) && value >= 0)
    .sort((a, b) => a - b);
  addOptions(element("explore-campus"), campuses, "Any campus area");
  addOptions(element("explore-year"), years, "Any sale year");
  addOptions(element("explore-bedrooms"), bedrooms, "Any bedroom count",
    (value) => `${value} bedrooms`);

  const distanceValues = rows.map((row) => row.milesToCampus).filter(Number.isFinite);
  const areaValues = rows.map((row) => row.livingAreaSqft)
    .filter((value) => Number.isFinite(value) && value > 0);
  const rangeDescriptions = [
    ["explore-distance", bounds.distance, distanceValues],
    ["explore-living-area", bounds.livingArea, areaValues]
  ];
  rangeDescriptions.forEach(([prefix, range, values]) => {
    const suffix = prefix === "explore-distance" ? "miles" : "square feet";
    const low = element(`${prefix}-min-slider`);
    const high = element(`${prefix}-max-slider`);
    low.setAttribute("aria-label", `Minimum ${suffix} slider`);
    high.setAttribute("aria-label", `Maximum ${suffix} slider`);
    low.addEventListener("input", () => {
      syncNumberFromSliders(prefix, range, "minimum");
      update();
    });
    high.addEventListener("input", () => {
      syncNumberFromSliders(prefix, range, "maximum");
      update();
    });
    element(`${prefix}-minimum`).addEventListener("input", () => {
      syncRangeFromNumbers(prefix, range);
      update();
    });
    element(`${prefix}-maximum`).addEventListener("input", () => {
      syncRangeFromNumbers(prefix, range);
      update();
    });
    setRangePair(prefix, range.minimum, range.maximum, range,
      prefix === "explore-distance" ? 0.1 : 1);
    if (values.length === 0) {
      throw new Error(`No usable values are available for the ${suffix} range.`);
    }
  });

  restoreControls(rows, bounds);
  let comparisonState = parseExploreComparisonUrlState(
    window.location.search, rows
  );
  configureComparisonControls(rows, comparisonState);
  let latestResults;
  let lastValidFilters;
  let mapState;
  let sortState = { key: "medianSalePrice", direction: "desc" };

  function update() {
    const filters = readFilters(bounds);
    if (!validateFilters(filters, bounds)) {
      return;
    }
    lastValidFilters = filters;
    latestResults = calculateExploreResults(rows, filters, bounds);
    renderResults(latestResults);
    renderResultsTable(latestResults.rows, sortState);
    renderComparison(rows, filters, comparisonState, bounds);
    refreshExploreMap(mapState, filters, rows, bounds);
    updateActiveFields(filters, bounds);
    renderActiveFilters(filters, bounds);
    writeUrlState(filters, bounds, comparisonState);
  }

  function chooseMapCity(cityLabel) {
    const city = mapState.cities.find((item) => item.cityLabel === cityLabel);
    if (!city) {
      return;
    }
    const campus = city.campuses[0] ?? "";
    element("explore-campus").value = campus;
    updateCityOptions(rows, campus, cityLabel);
    update();
  }

  function clearMapSelection() {
    element("explore-campus").value = "";
    updateCityOptions(rows, "", "");
    update();
  }

  function sortResultsBy(key) {
    sortState = {
      key,
      direction: sortState.key === key && sortState.direction === "asc"
        ? "desc"
        : "asc"
    };
    if (latestResults) {
      renderResultsTable(latestResults.rows, sortState);
    }
  }

  element("explore-active-filters").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter-chip]");
    if (!button || !lastValidFilters) {
      return;
    }
    const filters = clearExploreFilter(
      lastValidFilters, button.dataset.filterChip, bounds
    );
    setSelectValues(filters, rows);
    element("explore-minimum-price").value = String(filters.minimumPrice);
    element("explore-maximum-price").value = String(filters.maximumPrice);
    setRangePair("explore-distance", filters.minimumDistance,
      filters.maximumDistance, bounds.distance, 0.1);
    setRangePair("explore-living-area", filters.minimumLivingArea,
      filters.maximumLivingArea, bounds.livingArea, 1);
    update();
  });
  mapState = initializeExploreMap(data, chooseMapCity, update);
  element("explore-map-zoom-in").addEventListener("click", () => mapState.zoomIn());
  element("explore-map-zoom-out").addEventListener("click", () => mapState.zoomOut());
  element("explore-map-reset-view").addEventListener(
    "click", () => mapState.resetView()
  );
  document.querySelectorAll(".sort-button").forEach((button) => {
    button.addEventListener("click", () => sortResultsBy(button.dataset.sortKey));
  });
  element("explore-campus").addEventListener("change", () => {
    const currentCity = element("explore-city").value;
    updateCityOptions(rows, element("explore-campus").value, currentCity);
    update();
  });
  element("explore-city").addEventListener("change", update);
  element("explore-map-city").addEventListener("change", () => {
    const cityLabel = element("explore-map-city").value;
    if (cityLabel) {
      chooseMapCity(cityLabel);
    } else {
      clearMapSelection();
    }
  });
  element("explore-clear-map").addEventListener("click", clearMapSelection);
  element("explore-year").addEventListener("change", update);
  element("explore-bedrooms").addEventListener("change", update);
  ["garage", "basement", "fireplace"].forEach((feature) => {
    element(`explore-${feature}`).addEventListener("change", update);
  });
  ["explore-minimum-price", "explore-maximum-price"].forEach((id) => {
    element(id).addEventListener("input", update);
  });
  element("explore-reset").addEventListener("click", () => {
    resetControls(rows, bounds);
    update();
    element("explore-link-status").textContent = "";
  });
  element("compare-mode").addEventListener("change", () => {
    comparisonState.mode = element("compare-mode").value;
    configureComparisonControls(rows, comparisonState);
    update();
  });
  element("compare-location-a").addEventListener("change", () => {
    comparisonState.locationA = element("compare-location-a").value;
    update();
  });
  element("compare-location-b").addEventListener("change", () => {
    comparisonState.locationB = element("compare-location-b").value;
    update();
  });
  element("explore-copy-link").addEventListener("click", async () => {
    const feedback = element("explore-link-status");
    try {
      await navigator.clipboard.writeText(window.location.href);
      feedback.textContent = "Link copied. Share it to reopen this filtered view.";
    } catch {
      feedback.textContent = "Could not copy the link. Copy the page address from your browser.";
    }
  });
  window.addEventListener("popstate", () => {
    restoreControls(rows, bounds);
    comparisonState = parseExploreComparisonUrlState(
      window.location.search, rows
    );
    configureComparisonControls(rows, comparisonState);
    update();
  });
  window.addEventListener("atlas-theme-change", () => {
    if (lastValidFilters) refreshExploreMap(mapState, lastValidFilters, rows, bounds);
  });
  window.addEventListener("resize", () => {
    if (latestResults) {
      renderResults(latestResults);
    }
    mapState.map?.invalidateSize();
  }, { passive: true });

  element("explore-status").hidden = true;
  element("explore-content").hidden = false;
  element("explore").setAttribute("aria-busy", "false");
  update();
}
