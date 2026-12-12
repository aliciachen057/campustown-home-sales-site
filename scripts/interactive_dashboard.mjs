import {
  calculateQ7Results,
  calculateQ8Results,
  calculateQ9Results,
  calculateQ10Results,
  createHistogram,
  uniqueValues
} from "./data_processing.mjs";

const svgNamespace = "http://www.w3.org/2000/svg";
const wholeDollar = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0
});
const monthNames = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(2024, index, 1)))
);
const monthAbbreviations = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(2024, index, 1)))
);
const numberFormat = new Intl.NumberFormat("en-US");
const decimalFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1
});
const activeChartRenderers = [];

function formatCurrency(value) {
  return wholeDollar.format(value);
}

function formatDays(value) {
  return `${decimalFormat.format(value)} ${value === 1 ? "day" : "days"}`;
}

function formatDistance(value) {
  return `${decimalFormat.format(value)} miles`;
}

function joinNames(names) {
  if (names.length < 2) {
    return names[0] ?? "";
  }
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function addOptions(select, values, label = (value) => String(value)) {
  select.replaceChildren(...values.map((value) => {
    const option = document.createElement("option");
    option.value = String(value);
    option.textContent = label(value);
    return option;
  }));
}

function svgElement(name, attributes = {}, text = null) {
  const element = document.createElementNS(svgNamespace, name);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  if (text !== null) {
    element.textContent = text;
  }
  return element;
}

function addTitle(element, text) {
  element.append(svgElement("title", {}, text));
  element.setAttribute("role", "img");
  element.setAttribute("tabindex", "0");
  element.setAttribute("focusable", "true");
  element.setAttribute("aria-label", text);
}

function chartWidth(containerId) {
  return Math.max(document.querySelector(`#${containerId}`).clientWidth, 300);
}

function renderSvg(containerId, width, height, label, content) {
  const svg = svgElement("svg", {
    class: "analysis-chart interactive-chart",
    viewBox: `0 0 ${width} ${height}`,
    role: "group",
    "aria-label": label
  });
  svg.append(svgElement("title", {}, label));
  content(svg);
  document.querySelector(`#${containerId}`).replaceChildren(svg);
}

function renderMessage(containerId, message) {
  const paragraph = document.createElement("p");
  paragraph.className = "chart-empty";
  paragraph.textContent = message;
  document.querySelector(`#${containerId}`).replaceChildren(paragraph);
}

function setInvalid(element, invalid) {
  element.setAttribute("aria-invalid", invalid ? "true" : "false");
}

function readNonNegativeNumber(input) {
  const value = input.value.trim();
  if (value === "") {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function mostCommonBedroomCount(rows, availableCounts) {
  const counts = new Map(availableCounts.map((bedrooms) => [bedrooms, 0]));
  rows.forEach((row) => {
    if (counts.has(row.bedrooms)) {
      counts.set(row.bedrooms, counts.get(row.bedrooms) + 1);
    }
  });
  return [...counts.entries()]
    .sort(([bedA, countA], [bedB, countB]) => countB - countA || bedA - bedB)[0]?.[0];
}

function renderQ7Chart(result) {
  const rows = [...result.cities].sort((a, b) => {
    const aValue = Number.isFinite(a.medianSalePrice) ? a.medianSalePrice : Infinity;
    const bValue = Number.isFinite(b.medianSalePrice) ? b.medianSalePrice : Infinity;
    return aValue - bValue || a.cityLabel.localeCompare(b.cityLabel);
  });
  const winners = new Set(result.winningCities.map((city) => city.cityLabel));
  const width = chartWidth("q7-chart");
  const height = rows.length * 31 + 78;
  const left = width < 520 ? 128 : 260;
  const right = width < 520 ? 132 : 225;
  const xStart = left;
  const xEnd = width - right;
  const maximum = Math.max(...rows.map((row) => row.medianSalePrice ?? 0), 1);
  const plotWidth = Math.max(xEnd - xStart, 1);
  const axisY = height - 31;

  renderSvg("q7-chart", width, height,
    `Median sale price by city for exactly ${result.selectedBedrooms} bedrooms`, (svg) => {
      svg.append(svgElement("line", {
        x1: xStart, x2: xEnd, y1: axisY, y2: axisY, class: "grid-line"
      }));
      svg.append(svgElement("text", {
        x: (xStart + xEnd) / 2, y: height - 5, "text-anchor": "middle", class: "axis-label"
      }, "Median sale price (USD)"));

      rows.forEach((row, index) => {
        const y = 22 + index * 31;
        const winner = winners.has(row.cityLabel);
        svg.append(svgElement("text", {
          x: 7, y: y + 5, "font-weight": winner ? 800 : 600
        }, row.cityLabel));
        if (Number.isFinite(row.medianSalePrice)) {
          const bar = svgElement("rect", {
            x: xStart,
            y: y - 8,
            width: Math.max((row.medianSalePrice / maximum) * plotWidth, 1),
            height: 18,
            rx: 4,
            class: winner ? "bar-highlight" : "bar-positive"
          });
          addTitle(bar,
            `${row.cityLabel}: median ${formatCurrency(row.medianSalePrice)} from ` +
            `${numberFormat.format(row.sales)} qualifying sales`);
          svg.append(bar);
        }
        svg.append(svgElement("text", {
          x: width - right + 8,
          y: y + 5,
          class: winner ? "value-label answer-label" : "value-label"
        }, Number.isFinite(row.medianSalePrice)
          ? `${formatCurrency(row.medianSalePrice)} · ${numberFormat.format(row.sales)}`
          : "No data · 0"));
      });
    });
}

function renderQ8Chart(result) {
  const rows = [...result.cities].sort((a, b) => {
    const aValue = Number.isFinite(a.medianDays) ? a.medianDays : Infinity;
    const bValue = Number.isFinite(b.medianDays) ? b.medianDays : Infinity;
    return aValue - bValue || a.cityLabel.localeCompare(b.cityLabel);
  });
  const winners = new Set(result.winningCities.map((city) => city.cityLabel));
  const width = chartWidth("q8-chart");
  const height = rows.length * 31 + 78;
  const left = width < 520 ? 128 : 260;
  const right = width < 520 ? 132 : 225;
  const xStart = left;
  const xEnd = width - right;
  const values = rows.map((row) => row.medianDays).filter(Number.isFinite);
  const minimum = Math.min(0, ...values);
  const maximum = Math.max(0, ...values);
  const range = maximum === minimum ? 1 : maximum - minimum;
  const x = (value) => xStart + ((value - minimum) / range) * Math.max(xEnd - xStart, 1);
  const zeroX = x(0);
  const axisY = height - 31;

  renderSvg("q8-chart", width, height,
    "Median days on market by city, sorted from shortest to longest", (svg) => {
      svg.append(svgElement("line", {
        x1: zeroX, x2: zeroX, y1: 10, y2: axisY, class: "zero-line"
      }));
      svg.append(svgElement("line", {
        x1: xStart, x2: xEnd, y1: axisY, y2: axisY, class: "grid-line"
      }));
      svg.append(svgElement("text", {
        x: (xStart + xEnd) / 2, y: height - 5, "text-anchor": "middle", class: "axis-label"
      }, "Median days on market (days)"));

      rows.forEach((row, index) => {
        const y = 22 + index * 31;
        const winner = winners.has(row.cityLabel);
        svg.append(svgElement("text", {
          x: 7, y: y + 5, "font-weight": winner ? 800 : 600
        }, row.cityLabel));
        if (Number.isFinite(row.medianDays)) {
          const valueX = x(row.medianDays);
          const bar = svgElement("rect", {
            x: Math.min(zeroX, valueX),
            y: y - 8,
            width: Math.max(Math.abs(valueX - zeroX), 1),
            height: 18,
            rx: 4,
            class: winner ? "bar-highlight" : "bar-positive"
          });
          addTitle(bar,
            `${row.cityLabel}: median ${formatDays(row.medianDays)} from ` +
            `${numberFormat.format(row.sales)} eligible sales with both dates`);
          svg.append(bar);
        }
        svg.append(svgElement("text", {
          x: width - right + 8,
          y: y + 5,
          class: winner ? "value-label answer-label" : "value-label"
        }, Number.isFinite(row.medianDays)
          ? `${decimalFormat.format(row.medianDays)} days · ${numberFormat.format(row.sales)}`
          : "No data · 0"));
      });
    });
}

function renderQ9Chart(result) {
  const width = chartWidth("q9-chart");
  const height = 420;
  const left = 54;
  const right = 18;
  const top = 27;
  const bottom = 116;
  const yBottom = height - bottom;
  const yTop = top;
  const maxSales = Math.max(...result.monthlySales.map((month) => month.sales), 1);
  const winners = new Set(result.busiestMonths.map((month) => month.month));
  const plotHeight = yBottom - yTop;
  const plotWidth = width - left - right;
  const slot = plotWidth / 12;

  renderSvg("q9-chart", width, height,
    `Monthly home sales for ${result.cityLabel} in ${result.year}`, (svg) => {
      [0, maxSales / 2, maxSales].forEach((value) => {
        const y = yBottom - (value / maxSales) * plotHeight;
        svg.append(svgElement("line", {
          x1: left, x2: width - right, y1: y, y2: y, class: "grid-line"
        }));
        svg.append(svgElement("text", {
          x: left - 8, y: y + 4, "text-anchor": "end", class: "axis-label"
        }, numberFormat.format(Math.round(value))));
      });
      svg.append(svgElement("text", {
        x: 14, y: (yTop + yBottom) / 2, "text-anchor": "middle",
        transform: `rotate(-90 14 ${(yTop + yBottom) / 2})`, class: "axis-label"
      }, "Sales"));
      svg.append(svgElement("text", {
        x: (left + width - right) / 2, y: height - 4,
        "text-anchor": "middle", class: "axis-label"
      }, "Month (January–December)"));

      result.monthlySales.forEach((month) => {
        const monthX = left + (month.month - 1) * slot;
        const barWidth = Math.max(slot * 0.62, 2);
        const barHeight = (month.sales / maxSales) * plotHeight;
        const winner = winners.has(month.month);
        const rect = svgElement("rect", {
          x: monthX + (slot - barWidth) / 2,
          y: yBottom - barHeight,
          width: barWidth,
          height: Math.max(barHeight, 1),
          rx: 3,
          class: winner ? "bar-highlight" : "bar-positive"
        });
        addTitle(rect, `${monthNames[month.month - 1]}: ${numberFormat.format(month.sales)} sales`);
        svg.append(rect);
        svg.append(svgElement("text", {
          x: monthX + slot / 2,
          y: Math.max(yBottom - barHeight - 7, yTop + 12),
          "text-anchor": "middle",
          class: winner ? "value-label answer-label" : "value-label"
        }, numberFormat.format(month.sales)));

        const labelY = yBottom + 14;
        const rotate = width < 700;
        const alignRight = rotate && month.month >= 11;
        svg.append(svgElement("text", {
          x: monthX + slot / 2,
          y: labelY,
          "text-anchor": rotate ? (alignRight ? "end" : "start") : "middle",
          transform: rotate
            ? `rotate(90 ${monthX + slot / 2} ${labelY})`
            : "",
          class: "axis-label"
        }, width < 700
          ? monthAbbreviations[month.month - 1]
          : monthNames[month.month - 1]));
      });
    });
}

function renderQ10Chart(result) {
  if (result.distances.length === 0) {
    renderMessage("q10-chart", result.qualifyingSales === 0
      ? "No sales meet the selected campus, budget, and bedroom conditions."
      : "Qualifying sales were found, but none have a reported campus distance.");
    return;
  }

  const bins = createHistogram(
    result.distances,
    Math.min(10, Math.max(1, Math.ceil(Math.sqrt(result.distances.length))))
  );
  const width = chartWidth("q10-chart");
  const height = 410;
  const left = 66;
  const right = 22;
  const top = 30;
  const bottom = 64;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const minimum = bins[0].start;
  const maximum = bins.at(-1).end;
  const range = maximum - minimum || 1;
  const maxFrequency = Math.max(...bins.map((bin) => bin.sales), 1);
  const x = (value) => left + ((value - minimum) / range) * plotWidth;
  const winners = [];

  renderSvg("q10-chart", width, height,
    `Distribution of ${numberFormat.format(result.distanceSales)} qualifying sale distances`, (svg) => {
      [0, maxFrequency / 2, maxFrequency].forEach((value) => {
        const y = top + plotHeight - (value / maxFrequency) * plotHeight;
        svg.append(svgElement("line", {
          x1: left, x2: width - right, y1: y, y2: y, class: "grid-line"
        }));
        svg.append(svgElement("text", {
          x: left - 9, y: y + 4, "text-anchor": "end", class: "axis-label"
        }, numberFormat.format(Math.round(value))));
      });
      svg.append(svgElement("text", {
        x: 15, y: top + plotHeight / 2, "text-anchor": "middle",
        transform: `rotate(-90 15 ${top + plotHeight / 2})`, class: "axis-label"
      }, "Sales"));
      svg.append(svgElement("text", {
        x: (left + width - right) / 2, y: height - 6,
        "text-anchor": "middle", class: "axis-label"
      }, "Distance from campus (miles)"));

      const binWidth = plotWidth / bins.length;
      bins.forEach((bin, index) => {
        const barHeight = (bin.sales / maxFrequency) * plotHeight;
        const rect = svgElement("rect", {
          x: left + index * binWidth + 1,
          y: top + plotHeight - barHeight,
          width: Math.max(binWidth - 2, 1),
          height: Math.max(barHeight, 1),
          rx: 3,
          class: "histogram-bar"
        });
        addTitle(rect,
          `${decimalFormat.format(bin.start)}–${decimalFormat.format(bin.end)} miles: ` +
          `${numberFormat.format(bin.sales)} sales`);
        svg.append(rect);
        svg.append(svgElement("text", {
          x: left + (index + 0.5) * binWidth,
          y: Math.max(top + plotHeight - barHeight - 6, top + 12),
          "text-anchor": "middle",
          class: "value-label"
        }, numberFormat.format(bin.sales)));
      });

      for (let tick = 0; tick <= 4; tick += 1) {
        const distance = minimum + (range * tick) / 4;
        svg.append(svgElement("text", {
          x: x(distance), y: height - bottom + 19,
          "text-anchor": "middle", class: "axis-label"
        }, decimalFormat.format(distance)));
      }

      const medianX = x(result.medianDistance);
      const medianLine = svgElement("line", {
        x1: medianX, x2: medianX, y1: top, y2: top + plotHeight, class: "median-line"
      });
      addTitle(medianLine, `Median distance: ${formatDistance(result.medianDistance)}`);
      svg.append(medianLine);
      const labelX = Math.min(Math.max(medianX + 6, left + 4), width - right - 110);
      const medianLabel = svgElement("text", {
        x: labelX, y: top - 8, class: "answer-label"
      }, `Median ${decimalFormat.format(result.medianDistance)} mi`);
      winners.push(medianLabel);
      winners.forEach((label) => svg.append(label));
    });
}

function initializeQ7(data) {
  const select = document.querySelector("#q7-bedrooms");
  const availableBedrooms = uniqueValues(data.validPriceRows, "bedrooms")
    .filter((value) => Number.isInteger(value) && value >= 0)
    .sort((a, b) => a - b);
  addOptions(select, availableBedrooms, (value) => `${value} bedrooms`);
  select.value = String(mostCommonBedroomCount(data.validPriceRows, availableBedrooms));
  let latestResult;

  const update = () => {
    latestResult = calculateQ7Results(data, Number(select.value));
    const winners = latestResult.winningCities;
    document.querySelector("#q7-answer").textContent = winners.length === 0
      ? `No valid-price sales with exactly ${latestResult.selectedBedrooms} bedrooms were available.`
      : `For exactly ${latestResult.selectedBedrooms} bedrooms, ` +
        `${winners.map((city) =>
          `${city.cityLabel} (${formatCurrency(city.medianSalePrice)} median, ` +
          `${numberFormat.format(city.sales)} ${city.sales === 1 ? "sale" : "sales"})`
        ).join(" and ")} ${winners.length === 1 ? "has" : "share"} the lowest median sale price.`;
    renderQ7Chart(latestResult);
  };
  select.addEventListener("change", update);
  update();
  activeChartRenderers.push(() => latestResult && renderQ7Chart(latestResult));
}

function initializeQ8(data) {
  const minimumInput = document.querySelector("#q8-minimum-price");
  const maximumInput = document.querySelector("#q8-maximum-price");
  minimumInput.value = "100000";
  maximumInput.value = "300000";
  let latestResult;

  const update = () => {
    const minimum = readNonNegativeNumber(minimumInput);
    const maximum = readNonNegativeNumber(maximumInput);
    const invalidRange = minimum === null || maximum === null || minimum > maximum;
    setInvalid(minimumInput, minimum === null || (maximum !== null && minimum > maximum));
    setInvalid(maximumInput, maximum === null || (minimum !== null && minimum > maximum));
    if (invalidRange) {
      document.querySelector("#q8-answer").textContent =
        minimum === null || maximum === null
          ? "Enter non-negative dollar amounts for both ends of the price range."
          : "The minimum sale price must be at or below the maximum sale price.";
      renderMessage("q8-chart", "Enter a valid inclusive price range to display city results.");
      latestResult = null;
      return;
    }

    latestResult = calculateQ8Results(data.validPriceRows, minimum, maximum);
    const winners = latestResult.winningCities;
    document.querySelector("#q8-answer").textContent = winners.length === 0
      ? `No eligible sales with both listing and contract dates were found from ` +
        `${formatCurrency(minimum)} to ${formatCurrency(maximum)}.`
      : `From ${formatCurrency(minimum)} to ${formatCurrency(maximum)}, ` +
        `${winners.map((city) =>
          `${city.cityLabel} (${formatDays(city.medianDays)} median, ` +
          `${numberFormat.format(city.sales)} eligible ${city.sales === 1 ? "sale" : "sales"})`
        ).join(" and ")} ${winners.length === 1 ? "has" : "share"} the shortest median time on market.`;
    renderQ8Chart(latestResult);
  };
  minimumInput.addEventListener("input", update);
  maximumInput.addEventListener("input", update);
  update();
  activeChartRenderers.push(() => latestResult && renderQ8Chart(latestResult));
}

function initializeQ9(data) {
  const citySelect = document.querySelector("#q9-city");
  const yearSelect = document.querySelector("#q9-year");
  const cities = uniqueValues(data.allRows, "cityLabel").sort((a, b) => a.localeCompare(b));
  const years = uniqueValues(data.allRows, "saleYear")
    .filter(Number.isInteger)
    .sort((a, b) => a - b);
  addOptions(citySelect, cities);
  addOptions(yearSelect, years);
  citySelect.value = cities.includes("Champaign, IL") ? "Champaign, IL" : cities[0];
  yearSelect.value = String(years.includes(2024) ? 2024 : years[0]);
  let latestResult;

  const update = () => {
    latestResult = calculateQ9Results(data.allRows, citySelect.value, Number(yearSelect.value));
    if (latestResult.totalSales === 0) {
      document.querySelector("#q9-answer").textContent =
        `No sales with a sale date were recorded for ${latestResult.cityLabel} in ${latestResult.year}.`;
      renderMessage("q9-chart", "No dated sales are available for this city and year.");
      return;
    }

    const busiestNames = latestResult.busiestMonths.map((month) =>
      monthNames[month.month - 1]);
    document.querySelector("#q9-answer").textContent =
      `${latestResult.cityLabel} had ${numberFormat.format(latestResult.busiestCount)} ` +
      `${latestResult.busiestCount === 1 ? "sale" : "sales"} in its busiest month` +
      `${busiestNames.length === 1 ? "" : "s"} (${joinNames(busiestNames)}) in ` +
      `${latestResult.year}, out of ${numberFormat.format(latestResult.totalSales)} annual sales.`;
    renderQ9Chart(latestResult);
  };
  citySelect.addEventListener("change", update);
  yearSelect.addEventListener("change", update);
  update();
  activeChartRenderers.push(() => {
    if (latestResult?.totalSales) {
      renderQ9Chart(latestResult);
    }
  });
}

function initializeQ10(data) {
  const campusSelect = document.querySelector("#q10-campus");
  const budgetInput = document.querySelector("#q10-budget");
  const bedroomsSelect = document.querySelector("#q10-bedrooms");
  const campuses = uniqueValues(data.validPriceRows, "university")
    .sort((a, b) => a.localeCompare(b));
  const bedroomCounts = uniqueValues(data.validPriceRows, "bedrooms")
    .filter((value) => Number.isInteger(value) && value >= 0)
    .sort((a, b) => a - b);
  addOptions(campusSelect, campuses);
  addOptions(bedroomsSelect, bedroomCounts, (value) => `${value} bedrooms or more`);
  campusSelect.value = campuses.includes("University of Illinois Urbana-Champaign")
    ? "University of Illinois Urbana-Champaign"
    : campuses[0];
  budgetInput.value = "400000";
  bedroomsSelect.value = String(bedroomCounts.includes(3) ? 3 : bedroomCounts[0]);
  let latestResult;

  const update = () => {
    const budget = readNonNegativeNumber(budgetInput);
    setInvalid(budgetInput, budget === null);
    if (budget === null) {
      document.querySelector("#q10-answer").textContent =
        "Enter a non-negative maximum budget to see qualifying sales.";
      renderMessage("q10-chart", "Enter a valid maximum budget to display the distance distribution.");
      latestResult = null;
      return;
    }

    latestResult = calculateQ10Results(
      data.validPriceRows,
      campusSelect.value,
      budget,
      Number(bedroomsSelect.value)
    );
    if (latestResult.qualifyingSales === 0) {
      document.querySelector("#q10-answer").textContent =
        `No sales meet the conditions for ${latestResult.university}, a maximum budget of ` +
        `${formatCurrency(budget)}, and at least ${latestResult.minimumBedrooms} bedrooms.`;
    } else if (latestResult.distanceSales === 0) {
      document.querySelector("#q10-answer").textContent =
        `${numberFormat.format(latestResult.qualifyingSales)} sales meet the conditions for ` +
        `${latestResult.university}, a maximum budget of ${formatCurrency(budget)}, and at least ` +
        `${latestResult.minimumBedrooms} bedrooms, but none has a reported distance; a median ` +
        "cannot be calculated.";
    } else {
      const missing = latestResult.missingDistanceSales > 0
        ? ` ${numberFormat.format(latestResult.missingDistanceSales)} qualifying ` +
          `${latestResult.missingDistanceSales === 1 ? "sale lacks" : "sales lack"} a reported distance.`
        : "";
      document.querySelector("#q10-answer").textContent =
        `For ${latestResult.university}, a maximum budget of ${formatCurrency(budget)}, and at ` +
        `least ${latestResult.minimumBedrooms} bedrooms, the median distance was ` +
        `${formatDistance(latestResult.medianDistance)}, calculated from ` +
        `${numberFormat.format(latestResult.distanceSales)} of ` +
        `${numberFormat.format(latestResult.qualifyingSales)} qualifying sales.${missing}`;
    }
    renderQ10Chart(latestResult);
  };
  campusSelect.addEventListener("change", update);
  budgetInput.addEventListener("input", update);
  bedroomsSelect.addEventListener("change", update);
  update();
  activeChartRenderers.push(() => latestResult && renderQ10Chart(latestResult));
}

export function initializeInteractiveQuestions(data) {
  initializeQ7(data);
  initializeQ8(data);
  initializeQ9(data);
  initializeQ10(data);
  window.addEventListener("resize", () => {
    activeChartRenderers.forEach((render) => render());
  });
}
