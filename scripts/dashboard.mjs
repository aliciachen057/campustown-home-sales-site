import {
  findTiedHighest,
  maximum,
  median,
  minimum,
  parseCsv,
  prepareDataset,
  summarizeByGroup
} from "./data_processing.mjs";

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
    cities,
    includedSales: datasets.validPriceRows.length,
    overallMedian: median(datasets.validPriceRows.map((row) => row.salePrice))
  };
}

function renderSummary(data) {
  document.querySelector("#overall-sales").textContent =
    data.includedSales.toLocaleString("en-US");
  document.querySelector("#overall-median").textContent =
    formatCurrency(data.overallMedian);
  document.querySelector("#overall-cities").textContent =
    data.cities.length.toLocaleString("en-US");
  document.querySelector("#summary-cards").hidden = false;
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
  })
  .catch((error) => {
    const status = document.querySelector("#status");
    status.className = "status error";
    status.textContent = `Unable to load the sale data: ${error.message}`;
  });
