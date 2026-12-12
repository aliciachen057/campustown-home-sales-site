import {
  calculateQuestionResults,
  findTiedHighest,
  maximum,
  median,
  minimum,
  parseCsv,
  prepareDataset,
  summarizeByGroup
} from "./data_processing.mjs";
import { initializeInteractiveQuestions } from "./interactive_dashboard.mjs";
import { initializeExploreDashboard } from "./explore_dashboard.mjs";

const dataUrl = "data/college_town_home_sales.csv";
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

function formatCurrency(value) {
  return Number.isInteger(value) ? wholeDollar.format(value) : exactDollar.format(value);
}

function calculateDashboardData(rows) {
  const datasets = prepareDataset(rows);
  const cities = summarizeByGroup(
    datasets.validPriceRows,
    "cityLabel",
    "salePrice",
    median
  )
    .map(({ group, value, count }) => ({
      cityLabel: group,
      medianSalePrice: value,
      sales: count,
      minimum: summarizeByGroup(
        datasets.validPriceRows.filter((row) => row.cityLabel === group),
        "cityLabel",
        "salePrice",
        minimum
      )[0]?.value ?? null,
      maximum: summarizeByGroup(
        datasets.validPriceRows.filter((row) => row.cityLabel === group),
        "cityLabel",
        "salePrice",
        maximum
      )[0]?.value ?? null
    }))
    .sort((a, b) => b.medianSalePrice - a.medianSalePrice ||
      a.cityLabel.localeCompare(b.cityLabel));

  return {
    ...datasets,
    questions: calculateQuestionResults(datasets),
    cities,
    recordedSales: datasets.allRows.length,
    cityCount: new Set(datasets.allRows.map((row) => row.cityLabel)).size,
    campusCount: new Set(datasets.allRows.map((row) => row.university)).size,
    includedSales: datasets.validPriceRows.length,
    overallMedian: median(datasets.validPriceRows.map((row) => row.salePrice))
  };
}

function renderSummary(data) {
  document.querySelector("#dataset-recorded-sales").textContent =
    data.recordedSales.toLocaleString("en-US");
  document.querySelector("#dataset-city-count").textContent =
    data.cityCount.toLocaleString("en-US");
  document.querySelector("#dataset-campus-count").textContent =
    data.campusCount.toLocaleString("en-US");
  document.querySelector("#hero-valid-sales").textContent =
    data.includedSales.toLocaleString("en-US");
  document.querySelector("#overall-sales").textContent =
    data.includedSales.toLocaleString("en-US");
  document.querySelector("#overall-median").textContent =
    formatCurrency(data.overallMedian);
  document.querySelector("#overall-cities").textContent =
    data.cities.length.toLocaleString("en-US");
  document.querySelector("#summary-cards").hidden = false;
}

function renderInsights(data) {
  const cityNames = ["Athens, GA", "Madison, WI", "State College, PA"];
  const cities = cityNames.map((name) => {
    const city = data.questions.q3.find((row) => row.cityLabel === name);
    if (!city || !Number.isFinite(city.allRowsMean) || !Number.isFinite(city.validPriceMean) ||
        city.validPriceRank === null) {
      throw new Error(`Missing price-rule comparison for ${name}`);
    }
    return city;
  });
  const maxMean = Math.max(...cities.flatMap((city) => [city.allRowsMean, city.validPriceMean]));
  const chart = document.querySelector("#insight-chart");
  chart.replaceChildren(...cities.map((city) => {
    const group = document.createElement("div");
    group.className = "insight-city";
    const heading = document.createElement("p");
    heading.className = "insight-city-heading";
    heading.textContent = `${city.cityLabel} · rank ${city.allRowsRank} → ${city.validPriceRank}`;
    group.append(heading);

    [
      { label: "Before price rule", value: city.allRowsMean, after: false },
      { label: "After price rule", value: city.validPriceMean, after: true }
    ].forEach(({ label, value, after }) => {
      const row = document.createElement("div");
      row.className = "insight-bar-row";
      row.setAttribute("role", "img");
      row.setAttribute("aria-label", `${label}: ${wholeDollar.format(value)}`);
      const track = document.createElement("div");
      track.className = "insight-bar-track";
      track.setAttribute("aria-hidden", "true");
      const bar = document.createElement("div");
      bar.className = after ? "insight-bar insight-bar--after" : "insight-bar";
      bar.style.width = `${maxMean > 0 ? (value / maxMean) * 100 : 0}%`;
      track.append(bar);
      const amount = document.createElement("span");
      amount.textContent = wholeDollar.format(value);
      row.append(track, amount);
      group.append(row);
    });
    return group;
  }));
  const excluded = data.recordedSales - data.includedSales;
  const percent = data.recordedSales > 0 ? (excluded / data.recordedSales) * 100 : 0;
  document.querySelector("#insight-counts").textContent =
    `Original sales: ${data.recordedSales.toLocaleString("en-US")} · ` +
    `Valid-price sales: ${data.includedSales.toLocaleString("en-US")} · ` +
    `Excluded: ${excluded.toLocaleString("en-US")} (${formatPercent(percent, 1)})`;
}

function renderCityPicker(results) {
  const controls = document.querySelector("#city-controls");
  const select = document.querySelector("#city-select");
  const options = [...results]
    .sort((a, b) => a.cityLabel.localeCompare(b.cityLabel))
    .map((result) => {
      const option = document.createElement("option");
      option.value = result.cityLabel;
      option.textContent = result.cityLabel;
      return option;
    });

  select.replaceChildren(...options);
  select.onchange = () => {
    const selected = results.find((result) => result.cityLabel === select.value);
    if (selected) {
      renderCityDetails(selected);
    }
  };
  controls.hidden = false;
  select.value = results[0].cityLabel;
  renderCityDetails(results[0]);
}

function renderCityDetails(result) {
  document.querySelector("#median-price").textContent =
    formatCurrency(result.medianSalePrice);
  document.querySelector("#sale-count").textContent = result.sales.toLocaleString("en-US");
  document.querySelector("#minimum-price").textContent = formatCurrency(result.minimum);
  document.querySelector("#maximum-price").textContent = formatCurrency(result.maximum);
  document.querySelector("#city-details").hidden = false;
}

function renderQ1Answer(results) {
  const highestCities = findTiedHighest(results, "medianSalePrice");
  const answer = document.querySelector("#q1-answer");
  if (highestCities.length === 0) {
    answer.textContent = "No valid-price sales were available to calculate a city median.";
    return;
  }

  const cityNames = highestCities.map((city) => city.cityLabel);
  const names = cityNames.length === 1
    ? cityNames[0]
    : `${cityNames.slice(0, -1).join(", ")} and ${cityNames.at(-1)}`;
  const verb = cityNames.length === 1 ? "has" : "share";
  answer.textContent =
    `${names} ${verb} the highest median sale price at ` +
    `${formatCurrency(highestCities[0].medianSalePrice)}.`;
}

function renderChart(results) {
  const chart = document.querySelector("#chart");
  const highestCities = new Set(
    findTiedHighest(results, "medianSalePrice").map((city) => city.cityLabel)
  );
  const maximum = results[0]?.medianSalePrice ?? 0;
  const includedSales = results.reduce((total, result) => total + result.sales, 0);

  chart.replaceChildren(...results.map((result) => {
    const row = document.createElement("div");
    row.className = "bar-row";
    row.setAttribute("role", "listitem");

    const label = document.createElement("div");
    label.className = "city-label";
    label.textContent = result.cityLabel;

    const track = document.createElement("div");
    track.className = "bar-track";
    const bar = document.createElement("div");
    bar.className = highestCities.has(result.cityLabel) ? "bar bar--highest" : "bar";
    bar.style.width = maximum > 0
      ? `${(result.medianSalePrice / maximum) * 100}%`
      : "0%";
    bar.title =
      `${result.cityLabel}: median sale price ${formatCurrency(result.medianSalePrice)} ` +
      `from ${result.sales.toLocaleString("en-US")} valid-price sales`;
    bar.tabIndex = 0;
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", bar.title);
    track.append(bar);

    const value = document.createElement("span");
    value.className = "bar-value";
    value.textContent = formatCurrency(result.medianSalePrice);

    row.append(label, track, value);
    return row;
  }));

  document.querySelector("#summary").textContent =
    `${results.length} cities · ${includedSales.toLocaleString("en-US")} valid-price sales`;
  document.querySelector("#status").hidden = true;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function formatWholeCurrency(value) {
  return wholeDollar.format(value);
}

function formatPercent(value, digits = 1) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(value) + "%";
}

function formatSignedPercent(value, digits = 1) {
  return `${value > 0 ? "+" : ""}${formatPercent(value, digits)}`;
}

function formatDays(value) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 1,
    maximumFractionDigits: 1
  }).format(value);
}

function chartContainerWidth(containerId, fallback) {
  const width = document.querySelector(`#${containerId}`).clientWidth;
  return width > 0 ? Math.max(width, 300) : fallback;
}

function svgElement(name, attributes = {}, text = null) {
  const element = document.createElementNS(SVG_NS, name);
  Object.entries(attributes).forEach(([key, value]) => {
    element.setAttribute(key, value);
  });
  if (text !== null) {
    element.textContent = text;
  }
  return element;
}

function addSvgTitle(element, text) {
  element.append(svgElement("title", {}, text));
  element.setAttribute("role", "img");
  element.setAttribute("tabindex", "0");
  element.setAttribute("focusable", "true");
  element.setAttribute("aria-label", text);
}

function renderSvg(containerId, width, height, label, content) {
  const svg = svgElement("svg", {
    class: "analysis-chart",
    viewBox: `0 0 ${width} ${height}`,
    role: "group",
    "aria-label": label
  });
  svg.append(svgElement("title", {}, label));
  content(svg);
  document.querySelector(`#${containerId}`).replaceChildren(svg);
}

function joinNames(names) {
  if (names.length < 2) {
    return names[0] ?? "No campus areas";
  }
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function getTiedLowest(rows, key) {
  const values = rows.map((row) => row[key]).filter(Number.isFinite);
  if (values.length === 0) {
    return [];
  }
  const lowest = Math.min(...values);
  return rows.filter((row) => row[key] === lowest);
}

function renderQ2(rows) {
  const sorted = [...rows].sort((a, b) =>
    b.gapPercent - a.gapPercent || a.cityLabel.localeCompare(b.cityLabel)
  );
  const winners = new Set(findTiedHighest(sorted, "gapPercent").map((row) => row.cityLabel));
  const winnerRows = sorted.filter((row) => winners.has(row.cityLabel));
  const firstWinner = winnerRows[0];
  if (firstWinner) {
    const tailExplanation =
      `The highest raw sale in ${firstWinner.cityLabel} was ` +
      `${formatWholeCurrency(firstWinner.maximumPrice)} across ` +
      `${firstWinner.sales.toLocaleString("en-US")} sales, compared with a ` +
      `${formatWholeCurrency(firstWinner.medianPrice)} median. This upper tail helps ` +
      "pull the mean upward because the mean responds to unusually high prices.";
    document.querySelector("#q2-answer").textContent =
      `${joinNames(winnerRows.map((row) => row.cityLabel))} has the largest mean-above-median ` +
      `gap at ${formatPercent(firstWinner.gapPercent)} ` +
      `(mean ${formatWholeCurrency(firstWinner.meanPrice)}; median ` +
      `${formatWholeCurrency(firstWinner.medianPrice)}). ${tailExplanation}`;
  } else {
    document.querySelector("#q2-answer").textContent =
      "No city had sale prices available for this comparison.";
  }

  const containerWidth = chartContainerWidth("q2-chart", 1120);
  const compact = containerWidth < 1000;
  const width = compact ? containerWidth : 1120;
  const rowHeight = compact ? 48 : 34;
  const top = compact ? 38 : 32;
  const height = sorted.length * rowHeight + 72;
  const xStart = compact ? 12 : 225;
  const xEnd = compact ? width - 12 : 670;
  const values = sorted.flatMap((row) => [row.meanPrice, row.medianPrice])
    .filter((value) => value > 0);
  const minLog = Math.log10(Math.min(...values));
  const maxLog = Math.log10(Math.max(...values));
  const range = maxLog === minLog ? 1 : maxLog - minLog;
  const x = (value) => xStart + ((Math.log10(Math.max(value, 1)) - minLog) / range) *
    (xEnd - xStart);
  const tickExponents = [];
  for (let exponent = Math.ceil(minLog); exponent <= Math.floor(maxLog); exponent += 1) {
    tickExponents.push(exponent);
  }

  renderSvg("q2-chart", width, height, "Mean and median sale price by city, with percentage gap", (svg) => {
    tickExponents.forEach((exponent) => {
      const position = x(10 ** exponent);
      svg.append(svgElement("line", {
        x1: position, x2: position, y1: 20, y2: height - 38, class: "grid-line"
      }));
      svg.append(svgElement("text", {
        x: position, y: height - 13, "text-anchor": "middle", class: "axis-label"
      }, formatWholeCurrency(10 ** exponent)));
    });
    svg.append(svgElement("text", {
      x: (xStart + xEnd) / 2, y: height - 6, "text-anchor": "middle", class: "axis-label"
    }, "Sale price (logarithmic scale) · percentage gap at right"));
    if (!compact) {
      svg.append(svgElement("text", {
        x: 695, y: 17, class: "axis-label"
      }, "MEAN / MEDIAN / GAP"));
    }

    sorted.forEach((row, index) => {
      const y = top + index * rowHeight + (compact ? 20 : 0);
      const winner = winners.has(row.cityLabel);
      const line = svgElement("line", {
        x1: x(row.medianPrice), x2: x(row.meanPrice), y1: y, y2: y,
        class: winner ? "dumbbell-line is-winner" : "dumbbell-line"
      });
      addSvgTitle(line,
        `${row.cityLabel}: median ${formatWholeCurrency(row.medianPrice)}, mean ` +
        `${formatWholeCurrency(row.meanPrice)}, gap ${formatPercent(row.gapPercent)}, ` +
        `maximum ${formatWholeCurrency(row.maximumPrice)}, ${row.sales} sales`);
      svg.append(line);
      svg.append(svgElement("circle", {
        cx: x(row.medianPrice), cy: y, r: 5,
        class: winner ? "median-dot is-winner" : "median-dot"
      }));
      svg.append(svgElement("circle", {
        cx: x(row.meanPrice), cy: y, r: 5,
        class: winner ? "mean-dot is-winner" : "mean-dot"
      }));
      svg.append(svgElement("text", {
        x: 8, y: compact ? y - 10 : y + 5, "font-weight": winner ? 800 : 600
      }, row.cityLabel));
      svg.append(svgElement("text", {
        x: compact ? width - 6 : 695,
        y: compact ? y - 10 : y + 5,
        "text-anchor": compact ? "end" : "start",
        class: winner ? "value-label answer-label" : "value-label"
      }, compact
        ? formatPercent(row.gapPercent)
        : `${formatWholeCurrency(row.meanPrice)} / ${formatWholeCurrency(row.medianPrice)} / ` +
          formatPercent(row.gapPercent)));
    });
  });
}

function renderQ3(rows) {
  const containerWidth = chartContainerWidth("q3-chart", 1030);
  const compact = containerWidth < 1000;
  const width = compact ? containerWidth : 1030;
  const rowCount = rows.length;
  const top = 54;
  const bottom = Math.max(top, rowCount * 32 + 22);
  const height = bottom + 42;
  const xStart = compact ? width * 0.57 : 255;
  const xEnd = compact ? width * 0.82 : 805;
  const yForRank = (rank) => rowCount <= 1
    ? (top + bottom) / 2
    : top + ((rank - 1) / (rowCount - 1)) * (bottom - top);
  const movedRows = rows.filter((row) =>
    row.validPriceRank !== null && row.allRowsRank !== row.validPriceRank
  );
  const movedDescription = movedRows.length === 0
    ? "No cities changed rank."
    : movedRows.map((row) => {
      const movement = row.allRowsRank - row.validPriceRank;
      const direction = movement > 0 ? "up" : "down";
      return `${row.cityLabel} moves ${direction} ${Math.abs(movement)} ` +
        `${Math.abs(movement) === 1 ? "position" : "positions"} ` +
        `(from #${row.allRowsRank} to #${row.validPriceRank})`;
    }).join("; ");
  document.querySelector("#q3-answer").textContent = movedDescription;

  renderSvg("q3-chart", width, height, "Slope chart of city mean-price ranks before and after the price rule", (svg) => {
    svg.append(svgElement("text", {
      x: xStart, y: 25, "text-anchor": "middle", class: "axis-label"
    }, compact ? "ALL ROWS" : "ALL ROWS · RANK"));
    svg.append(svgElement("text", {
      x: xEnd, y: 25, "text-anchor": "middle", class: "axis-label"
    }, compact ? "VALID PRICE" : "VALID PRICE · RANK"));

    rows.forEach((row) => {
      const y1 = yForRank(row.allRowsRank);
      const y2 = row.validPriceRank === null ? y1 : yForRank(row.validPriceRank);
      const changed = row.validPriceRank !== null && row.allRowsRank !== row.validPriceRank;
      const line = svgElement("line", {
        x1: xStart, y1, x2: xEnd, y2,
        class: changed ? "slope-line is-changed" : "slope-line"
      });
      const rankText = row.validPriceRank === null
        ? "no valid-price rank"
        : `valid-price rank ${row.validPriceRank}`;
      addSvgTitle(line,
        `${row.cityLabel}: all rows rank ${row.allRowsRank}, mean ` +
        `${formatWholeCurrency(row.allRowsMean)}; ${rankText}, mean ` +
        `${row.validPriceMean === null ? "not available" : formatWholeCurrency(row.validPriceMean)}`);
      svg.append(line);
      svg.append(svgElement("circle", {
        cx: xStart, cy: y1, r: 4,
        fill: changed ? "var(--color-terracotta)" : "var(--color-teal)"
      }));
      if (row.validPriceRank !== null) {
        svg.append(svgElement("circle", {
          cx: xEnd, cy: y2, r: 4,
          fill: changed ? "var(--color-terracotta)" : "var(--color-teal)"
        }));
      }
      svg.append(svgElement("text", {
        x: 8, y: y1 + 5, "font-weight": changed ? 800 : 600
      }, row.cityLabel));
      svg.append(svgElement("text", {
        x: xStart - 16, y: y1 + 5, "text-anchor": "end", class: "value-label"
      }, `#${row.allRowsRank}`));
      svg.append(svgElement("text", {
        x: xEnd + 14, y: y2 + 5, class: "value-label"
      }, row.validPriceRank === null ? "—" : `#${row.validPriceRank}`));
    });
    svg.append(svgElement("text", {
      x: 8, y: height - 8, class: "axis-label"
    }, "Hover or focus a line to read both ranks and mean prices."));
  });
}

function renderQ4(rows) {
  const sorted = [...rows]
    .sort((a, b) => {
      const aValue = Number.isFinite(a.changePercent) ? a.changePercent : -Infinity;
      const bValue = Number.isFinite(b.changePercent) ? b.changePercent : -Infinity;
      return bValue - aValue || a.university.localeCompare(b.university);
    });
  const valid = sorted.filter((row) => Number.isFinite(row.changePercent));
  const increases = findTiedHighest(valid, "changePercent");
  const decreases = valid.filter((row) => row.changePercent < 0);
  const winnerNames = new Set(increases.map((row) => row.university));
  document.querySelector("#q4-answer").textContent = valid.length === 0
    ? "No campus areas had both years of median prices available."
    : `${joinNames(increases.map((row) => row.university))} had the largest increase ` +
      `(${formatPercent(increases[0].changePercent)}). Decreases: ` +
      (decreases.length === 0
        ? "none."
        : decreases.map((row) =>
          `${row.university} ${formatPercent(row.changePercent)}`
        ).join("; ") + ".");

  const containerWidth = chartContainerWidth("q4-chart", 1120);
  const compact = containerWidth < 1000;
  const width = compact ? containerWidth : 1120;
  const rowHeight = compact ? 52 : 42;
  const top = 34;
  const height = sorted.length * rowHeight + 70;
  const zeroX = compact ? width / 2 : 695;
  const maxMagnitude = Math.max(...valid.map((row) => Math.abs(row.changePercent)), 1);
  const maxBarWidth = compact ? width / 2 - 40 : 355;

  renderSvg("q4-chart", width, height, "2024 to 2025 median sale-price changes by campus area", (svg) => {
    svg.append(svgElement("line", {
      x1: zeroX, x2: zeroX, y1: 18, y2: height - 38, class: "zero-line"
    }));
    svg.append(svgElement("text", {
      x: zeroX, y: height - 12, "text-anchor": "middle", class: "axis-label"
    }, "0% CHANGE"));
    sorted.forEach((row, index) => {
      const y = top + index * rowHeight;
      if (!Number.isFinite(row.changePercent)) {
        svg.append(svgElement("text", {
          x: 8, y: y + 5
        }, row.university));
        svg.append(svgElement("text", {
          x: zeroX + 12, y: y + 5, class: "axis-label"
        }, "No data for both years"));
        return;
      }
      const barWidth = (Math.abs(row.changePercent) / maxMagnitude) * maxBarWidth;
      const positive = row.changePercent >= 0;
      const isWinner = winnerNames.has(row.university);
      const isAnswer = isWinner || row.changePercent < 0;
      const rect = svgElement("rect", {
        x: positive ? zeroX : zeroX - barWidth,
        y: compact ? y + 12 : y - 10,
        width: Math.max(barWidth, 1),
        height: compact ? 14 : 20,
        rx: 4,
        class: isAnswer ? "bar-highlight" : positive ? "bar-positive" : "bar-negative"
      });
      addSvgTitle(rect,
        `${row.university}: 2024 median ${formatWholeCurrency(row.median2024)}, ` +
        `2025 median ${formatWholeCurrency(row.median2025)}, change ` +
        `${formatPercent(row.changePercent)}`);
      svg.append(rect);
      svg.append(svgElement("text", {
        x: 8, y: y + 5, "font-weight": isAnswer ? 800 : 600
      }, row.university));
      svg.append(svgElement("text", {
        x: compact
          ? width - 8
          : positive ? zeroX + barWidth + 8 : zeroX - barWidth - 8,
        y: compact ? y + 39 : y + 5,
        "text-anchor": compact ? "end" : positive ? "start" : "end",
        class: isAnswer ? "value-label answer-label" : "value-label"
      }, formatSignedPercent(row.changePercent)));
    });
  });
}

function renderQ5(rows) {
  const sorted = [...rows].sort((a, b) => {
    const aValue = Number.isFinite(a.medianDays) ? a.medianDays : Infinity;
    const bValue = Number.isFinite(b.medianDays) ? b.medianDays : Infinity;
    return aValue - bValue || a.university.localeCompare(b.university);
  });
  const valid = sorted.filter((row) => Number.isFinite(row.medianDays));
  const fastest = getTiedLowest(valid, "medianDays");
  const slowest = findTiedHighest(valid, "medianDays");
  const fastestNames = new Set(fastest.map((row) => row.university));
  const slowestNames = new Set(slowest.map((row) => row.university));
  document.querySelector("#q5-answer").textContent = valid.length === 0
    ? "No campus areas had valid-price sales with both listing and contract dates."
    : `Fastest: ${joinNames(fastest.map((row) => row.university))} at ` +
      `${formatDays(fastest[0].medianDays)} days. Slowest: ` +
      `${joinNames(slowest.map((row) => row.university))} at ` +
      `${formatDays(slowest[0].medianDays)} days.`;

  const containerWidth = chartContainerWidth("q5-chart", 1120);
  const compact = containerWidth < 1000;
  const width = compact ? containerWidth : 1120;
  const rowHeight = compact ? 56 : 42;
  const top = 34;
  const height = sorted.length * rowHeight + 78;
  const xStart = compact ? 8 : 360;
  const xEnd = compact ? width - 8 : 1000;
  const maxDays = Math.max(...valid.map((row) => row.medianDays), 1);
  renderSvg("q5-chart", width, height, "Median days on market by campus area", (svg) => {
    sorted.forEach((row, index) => {
      const y = top + index * rowHeight;
      const fastestArea = fastestNames.has(row.university);
      const slowestArea = slowestNames.has(row.university);
      if (Number.isFinite(row.medianDays)) {
        const bar = svgElement("rect", {
          x: xStart, y: compact ? y + 12 : y - 10,
          width: Math.max((row.medianDays / maxDays) * (xEnd - xStart), 1),
          height: compact ? 14 : 20,
          rx: 4,
          class: fastestArea || slowestArea ? "bar-highlight" : "bar-positive"
        });
        addSvgTitle(bar,
          `${row.university}: median ${formatDays(row.medianDays)} days on market from ` +
          `${row.sales.toLocaleString("en-US")} dated, valid-price sales`);
        svg.append(bar);
      }
      svg.append(svgElement("text", {
        x: 8, y: y + 5, "font-weight": fastestArea || slowestArea ? 800 : 600
      }, row.university));
      svg.append(svgElement("text", {
        x: compact ? width - 8 : xEnd + 10,
        y: compact ? y + 39 : y + 5,
        "text-anchor": compact ? "end" : "start",
        class: "value-label"
      }, Number.isFinite(row.medianDays) ? `${formatDays(row.medianDays)} days` : "No data"));
    });
    svg.append(svgElement("text", {
      x: (xStart + xEnd) / 2, y: height - 8,
      "text-anchor": "middle", class: "axis-label"
    }, "Median days on market (days)"));
  });
}

function renderQ6(rows) {
  const sorted = [...rows].sort((a, b) => {
    const aValue = Number.isFinite(a.taxBurdenPercent) ? a.taxBurdenPercent : -Infinity;
    const bValue = Number.isFinite(b.taxBurdenPercent) ? b.taxBurdenPercent : -Infinity;
    return bValue - aValue || a.university.localeCompare(b.university);
  });
  const valid = sorted.filter((row) => Number.isFinite(row.taxBurdenPercent));
  const highest = findTiedHighest(valid, "taxBurdenPercent");
  const lowest = getTiedLowest(valid, "taxBurdenPercent");
  const highestNames = new Set(highest.map((row) => row.university));
  const lowestNames = new Set(lowest.map((row) => row.university));
  document.querySelector("#q6-answer").textContent = valid.length === 0
    ? "No campus areas had eligible tax and sale-price records."
    : `Highest: ${joinNames(highest.map((row) => row.university))} at ` +
      `${formatPercent(highest[0].taxBurdenPercent, 2)}. Lowest: ` +
      `${joinNames(lowest.map((row) => row.university))} at ` +
      `${formatPercent(lowest[0].taxBurdenPercent, 2)}.`;

  const containerWidth = chartContainerWidth("q6-chart", 1120);
  const compact = containerWidth < 1000;
  const width = compact ? containerWidth : 1120;
  const rowHeight = compact ? 56 : 42;
  const top = 34;
  const height = sorted.length * rowHeight + 78;
  const xStart = compact ? 8 : 360;
  const xEnd = compact ? width - 8 : 1000;
  const maxBurden = Math.max(...valid.map((row) => row.taxBurdenPercent), 1);
  renderSvg("q6-chart", width, height, "Property-tax burden by campus area", (svg) => {
    sorted.forEach((row, index) => {
      const y = top + index * rowHeight;
      const highlighted = highestNames.has(row.university) || lowestNames.has(row.university);
      if (Number.isFinite(row.taxBurdenPercent)) {
        const bar = svgElement("rect", {
          x: xStart, y: compact ? y + 12 : y - 10,
          width: Math.max((row.taxBurdenPercent / maxBurden) * (xEnd - xStart), 1),
          height: compact ? 14 : 20,
          rx: 4,
          class: highlighted ? "bar-highlight" : "bar-positive"
        });
        addSvgTitle(bar,
          `${row.university}: tax burden ${formatPercent(row.taxBurdenPercent, 2)} from ` +
          `${formatWholeCurrency(row.totalTax)} annual tax / ` +
          `${formatWholeCurrency(row.totalSalePrice)} sale price across ${row.sales} eligible sales`);
        svg.append(bar);
      }
      svg.append(svgElement("text", {
        x: 8, y: y + 5, "font-weight": highlighted ? 800 : 600
      }, row.university));
      svg.append(svgElement("text", {
        x: compact ? width - 8 : xEnd + 10,
        y: compact ? y + 39 : y + 5,
        "text-anchor": compact ? "end" : "start",
        class: "value-label"
      }, Number.isFinite(row.taxBurdenPercent)
        ? formatPercent(row.taxBurdenPercent, 2)
        : "No eligible sales"));
    });
    svg.append(svgElement("text", {
      x: (xStart + xEnd) / 2, y: height - 8,
      "text-anchor": "middle", class: "axis-label"
    }, "Tax burden (% of sale price)"));
  });
}

fetch(dataUrl)
  .then((response) => {
    if (!response.ok) {
      throw new Error(`Could not load sale data (${response.status})`);
    }
    return response.text();
  })
  .then(parseCsv)
  .then(calculateDashboardData)
  .then((data) => {
    renderSummary(data);
    renderQ1Answer(data.cities);
    renderCityPicker(data.cities);
    renderChart(data.cities);
    renderQ2(data.questions.q2);
    renderQ3(data.questions.q3);
    renderInsights(data);
    renderQ4(data.questions.q4);
    renderQ5(data.questions.q5);
    renderQ6(data.questions.q6);
    initializeInteractiveQuestions(data);
    initializeExploreDashboard(data);
    let resizeTimer;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        renderQ2(data.questions.q2);
        renderQ3(data.questions.q3);
        renderQ4(data.questions.q4);
        renderQ5(data.questions.q5);
        renderQ6(data.questions.q6);
      }, 120);
    }, { passive: true });
  })
  .catch((error) => {
    document.querySelector("#insight-chart").textContent =
      `Unable to load city averages: ${error.message}`;
    const status = document.querySelector("#status");
    status.className = "status error";
    status.textContent = `Unable to load the sale data: ${error.message}`;
    const exploreStatus = document.querySelector("#explore-status");
    if (exploreStatus) {
      exploreStatus.className = "status error";
      exploreStatus.textContent = `Unable to load Explore data: ${error.message}`;
      document.querySelector("#explore").setAttribute("aria-busy", "false");
    }
  });
