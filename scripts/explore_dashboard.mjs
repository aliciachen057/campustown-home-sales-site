import {
  calculateExploreResults,
  getExploreBounds,
  MAX_VALID_SALE_PRICE,
  MIN_VALID_SALE_PRICE,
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
const shareKeys = [
  "exploreCampus", "exploreCity", "exploreYear", "exploreBedrooms",
  "exploreMinPrice", "exploreMaxPrice", "exploreMinDistance",
  "exploreMaxDistance", "exploreMinArea", "exploreMaxArea",
  "exploreGarage", "exploreBasement", "exploreFireplace"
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
}

function chartWidth(id) {
  return Math.max(element(id).clientWidth, 300);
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
    role: "img",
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

function readUrlState(rows, bounds) {
  return parseExploreUrlState(window.location.search, rows, bounds);
}

function writeUrlState(filters, bounds) {
  const url = new URL(window.location.href);
  url.search = serializeExploreFilters(filters, bounds, url.search).toString();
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
  element("explore-filters").classList.toggle(
    "has-active-filters", Object.values(active).some(Boolean)
  );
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
  const left = width < 430 ? 104 : 150;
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

function renderResults(result) {
  renderMetrics(result);
  renderCityChart(result.medianPriceByCity);
  renderPriceChart(result.salePriceDistribution, result.sales);
  renderMonthChart(result.monthlySales, result.sales);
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
  let latestResults;
  function update() {
    const filters = readFilters(bounds);
    if (!validateFilters(filters, bounds)) {
      return;
    }
    latestResults = calculateExploreResults(rows, filters, bounds);
    renderResults(latestResults);
    updateActiveFields(filters, bounds);
    writeUrlState(filters, bounds);
  }

  element("explore-campus").addEventListener("change", () => {
    const currentCity = element("explore-city").value;
    updateCityOptions(rows, element("explore-campus").value, currentCity);
    update();
  });
  element("explore-city").addEventListener("change", update);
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
    update();
  });
  window.addEventListener("resize", () => {
    if (latestResults) {
      renderResults(latestResults);
    }
  }, { passive: true });

  element("explore-status").hidden = true;
  element("explore-content").hidden = false;
  element("explore").setAttribute("aria-busy", "false");
  update();
}
