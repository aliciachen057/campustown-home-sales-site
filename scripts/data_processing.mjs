export const MIN_VALID_SALE_PRICE = 10000;
export const MAX_VALID_SALE_PRICE = 5000000;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function parseOptionalNumber(value) {
  const raw = typeof value === "number" ? String(value) : value?.trim() ?? "";
  if (raw === "") {
    return null;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const content = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];
    const nextCharacter = content[index + 1];

    if (character === '"' && quoted && nextCharacter === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && nextCharacter === "\n") {
        index += 1;
      }
      row.push(field);
      if (row.some((value) => value !== "")) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (quoted) {
    throw new Error("The CSV contains an unterminated quoted field.");
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((value) => value !== "")) {
      rows.push(row);
    }
  }

  const headers = rows.shift();
  if (!headers || headers.length === 0) {
    throw new Error("The CSV does not contain a header row.");
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error("The CSV contains duplicate column names.");
  }

  return rows.map((values, index) => {
    if (values.length !== headers.length) {
      throw new Error(
        `CSV record ${index + 2} has ${values.length} fields; expected ${headers.length}.`
      );
    }
    return Object.fromEntries(headers.map((header, column) => [header, values[column]]));
  });
}

function parseIsoDate(value) {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, timestamp };
}

export function calculateDaysOnMarket(listDate, contractDate) {
  const listed = parseIsoDate(listDate);
  const contracted = parseIsoDate(contractDate);
  if (!listed || !contracted) {
    return null;
  }

  return Math.round((contracted.timestamp - listed.timestamp) / MILLISECONDS_PER_DAY);
}

export function prepareDataset(rows) {
  const allRows = rows.map((row) => {
    const saleDate = parseIsoDate(row.sale_date);
    const city = row.city?.trim() ?? "";
    const state = row.state?.trim() ?? "";

    return {
      ...row,
      salePrice: parseOptionalNumber(row.sale_price),
      annualTax: parseOptionalNumber(row.tax_annual_amount),
      bedrooms: parseOptionalNumber(row.beds),
      latitudeDegrees: parseOptionalNumber(row.latitude),
      longitudeDegrees: parseOptionalNumber(row.longitude),
      milesToCampus: parseOptionalNumber(row.miles_to_campus),
      livingAreaSqft: parseOptionalNumber(row.living_area_sqft),
      cityLabel: city && state ? `${city}, ${state}` : null,
      daysOnMarket: calculateDaysOnMarket(row.list_date, row.contract_date),
      saleYear: saleDate?.year ?? null,
      saleMonth: saleDate?.month ?? null
    };
  });

  const validPriceRows = allRows.filter((row) =>
    row.salePrice !== null &&
    row.salePrice >= MIN_VALID_SALE_PRICE &&
    row.salePrice <= MAX_VALID_SALE_PRICE
  );

  return { allRows, validPriceRows };
}

export function median(values) {
  const numbers = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (numbers.length === 0) {
    return null;
  }

  const middle = Math.floor(numbers.length / 2);
  return numbers.length % 2 === 0
    ? (numbers[middle - 1] + numbers[middle]) / 2
    : numbers[middle];
}

export function mean(values) {
  const numbers = values.filter(Number.isFinite);
  if (numbers.length === 0) {
    return null;
  }
  return numbers.reduce((total, value) => total + value, 0) / numbers.length;
}

export function minimum(values) {
  const numbers = values.filter(Number.isFinite);
  return numbers.length === 0 ? null : Math.min(...numbers);
}

export function maximum(values) {
  const numbers = values.filter(Number.isFinite);
  return numbers.length === 0 ? null : Math.max(...numbers);
}

export function summarizeByGroup(rows, groupKey, valueKey, statistic = median) {
  const groups = new Map();
  rows.forEach((row) => {
    const group = row[groupKey];
    if (group === null || group === undefined || group === "") {
      return;
    }
    if (!groups.has(group)) {
      groups.set(group, []);
    }
    groups.get(group).push(row[valueKey]);
  });

  return [...groups.entries()].map(([group, values]) => {
    const usableValues = values.filter(Number.isFinite);
    return {
      group,
      value: statistic(usableValues),
      count: usableValues.length
    };
  });
}

export function findTiedHighest(rows, valueKey) {
  const values = rows.map((row) => row[valueKey]).filter(Number.isFinite);
  if (values.length === 0) {
    return [];
  }
  const highest = values.reduce((current, value) => Math.max(current, value), -Infinity);
  return rows.filter((row) => row[valueKey] === highest);
}

export function uniqueValues(rows, key) {
  return [...new Set(rows
    .map((row) => row[key])
    .filter((value) => value !== null && value !== undefined && value !== ""))];
}

function featureValue(value) {
  const normalized = String(value ?? "").trim();
  if (normalized === "1") {
    return "yes";
  }
  if (normalized === "0") {
    return "no";
  }
  return "unknown";
}

export function getExploreBounds(rows) {
  const distances = rows.map((row) => row.milesToCampus).filter(Number.isFinite);
  const livingAreas = rows
    .map((row) => row.livingAreaSqft)
    .filter((value) => Number.isFinite(value) && value > 0);
  return {
    distance: { minimum: minimum(distances), maximum: maximum(distances) },
    livingArea: { minimum: minimum(livingAreas), maximum: maximum(livingAreas) }
  };
}

export function filterExploreRows(rows, filters, bounds = getExploreBounds(rows)) {
  const { minimumPrice, maximumPrice, minimumDistance, maximumDistance,
    minimumLivingArea, maximumLivingArea } = filters;
  if (
    !Number.isFinite(minimumPrice) ||
    !Number.isFinite(maximumPrice) ||
    minimumPrice < MIN_VALID_SALE_PRICE ||
    maximumPrice > MAX_VALID_SALE_PRICE ||
    minimumPrice > maximumPrice
  ) {
    throw new RangeError("Enter a valid inclusive price range within the standard price limits.");
  }
  if (
    !Number.isFinite(minimumDistance) ||
    !Number.isFinite(maximumDistance) ||
    minimumDistance > maximumDistance ||
    minimumDistance < bounds.distance.minimum ||
    maximumDistance > bounds.distance.maximum
  ) {
    throw new RangeError("Enter a valid inclusive campus-distance range.");
  }
  if (
    !Number.isFinite(minimumLivingArea) ||
    !Number.isFinite(maximumLivingArea) ||
    minimumLivingArea > maximumLivingArea ||
    minimumLivingArea < bounds.livingArea.minimum ||
    maximumLivingArea > bounds.livingArea.maximum
  ) {
    throw new RangeError("Enter a valid inclusive living-area range.");
  }

  const distanceActive =
    minimumDistance !== bounds.distance.minimum ||
    maximumDistance !== bounds.distance.maximum;
  const livingAreaActive =
    minimumLivingArea !== bounds.livingArea.minimum ||
    maximumLivingArea !== bounds.livingArea.maximum;

  return rows.filter((row) =>
    row.salePrice >= minimumPrice &&
    row.salePrice <= maximumPrice &&
    (!filters.campus || row.university === filters.campus) &&
    (!filters.city || row.cityLabel === filters.city) &&
    (filters.year === null || filters.year === "" || row.saleYear === filters.year) &&
    (filters.bedrooms === null || row.bedrooms === filters.bedrooms) &&
    (!distanceActive || (
      Number.isFinite(row.milesToCampus) &&
      row.milesToCampus >= minimumDistance &&
      row.milesToCampus <= maximumDistance
    )) &&
    (!livingAreaActive || (
      Number.isFinite(row.livingAreaSqft) &&
      row.livingAreaSqft > 0 &&
      row.livingAreaSqft >= minimumLivingArea &&
      row.livingAreaSqft <= maximumLivingArea
    )) &&
    ["garage", "basement", "fireplace"].every((feature) =>
      !filters[feature] || filters[feature] === "any" ||
      featureValue(row[`has_${feature}`]) === filters[feature]
    )
  );
}

export function calculateExploreResults(rows, filters, bounds = getExploreBounds(rows)) {
  const filteredRows = filterExploreRows(rows, filters, bounds);
  const pricePerSquareFoot = filteredRows
    .filter((row) =>
      Number.isFinite(row.livingAreaSqft) && row.livingAreaSqft > 0)
    .map((row) => row.salePrice / row.livingAreaSqft);
  const groupedCityPrices = new Map();
  filteredRows.forEach((row) => {
    if (!row.cityLabel) {
      return;
    }
    if (!groupedCityPrices.has(row.cityLabel)) {
      groupedCityPrices.set(row.cityLabel, []);
    }
    groupedCityPrices.get(row.cityLabel).push(row.salePrice);
  });

  const monthlySales = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    sales: 0
  }));
  filteredRows.forEach((row) => {
    if (row.saleMonth !== null) {
      monthlySales[row.saleMonth - 1].sales += 1;
    }
  });

  return {
    rows: filteredRows,
    sales: filteredRows.length,
    medianSalePrice: median(filteredRows.map((row) => row.salePrice)),
    medianDaysOnMarket: median(filteredRows
      .map((row) => row.daysOnMarket)
      .filter(Number.isFinite)),
    medianDistance: median(filteredRows
      .map((row) => row.milesToCampus)
      .filter(Number.isFinite)),
    medianPricePerSquareFoot: median(pricePerSquareFoot),
    medianPriceByCity: [...groupedCityPrices.entries()]
      .map(([cityLabel, prices]) => ({
        cityLabel,
        medianSalePrice: median(prices),
        sales: prices.length
      }))
      .sort((a, b) => b.medianSalePrice - a.medianSalePrice ||
        a.cityLabel.localeCompare(b.cityLabel)),
    salePriceDistribution: createHistogram(
      filteredRows.map((row) => row.salePrice), 12
    ),
    monthlySales
  };
}

export function aggregateExploreMapCities(allRows, validPriceRows) {
  const locations = new Map();
  allRows.forEach((row) => {
    if (!row.cityLabel) {
      return;
    }
    if (!locations.has(row.cityLabel)) {
      locations.set(row.cityLabel, { latitudes: [], longitudes: [], campuses: new Set() });
    }
    const location = locations.get(row.cityLabel);
    if (
      Number.isFinite(row.latitudeDegrees) &&
      row.latitudeDegrees >= -90 &&
      row.latitudeDegrees <= 90 &&
      Number.isFinite(row.longitudeDegrees) &&
      row.longitudeDegrees >= -180 &&
      row.longitudeDegrees <= 180
    ) {
      location.latitudes.push(row.latitudeDegrees);
      location.longitudes.push(row.longitudeDegrees);
    }
    if (row.university) {
      location.campuses.add(row.university);
    }
  });

  const sales = new Map();
  validPriceRows.forEach((row) => {
    if (!row.cityLabel) {
      return;
    }
    if (!sales.has(row.cityLabel)) {
      sales.set(row.cityLabel, []);
    }
    sales.get(row.cityLabel).push(row.salePrice);
  });

  return [...locations.entries()]
    .map(([cityLabel, location]) => {
      const prices = sales.get(cityLabel) ?? [];
      return {
        cityLabel,
        latitude: median(location.latitudes),
        longitude: median(location.longitudes),
        campuses: [...location.campuses].sort((a, b) => a.localeCompare(b)),
        sales: prices.length,
        medianSalePrice: median(prices)
      };
    })
    .filter((city) => city.latitude !== null && city.longitude !== null)
    .sort((a, b) => a.cityLabel.localeCompare(b.cityLabel));
}

function summarizeExploreMarket(rows, mode, location) {
  const matches = rows.filter((row) =>
    mode === "city" ? row.cityLabel === location : row.university === location
  );
  const livingAreas = matches
    .map((row) => row.livingAreaSqft)
    .filter((value) => Number.isFinite(value) && value > 0);
  const pricePerSquareFoot = matches
    .filter((row) => Number.isFinite(row.livingAreaSqft) && row.livingAreaSqft > 0)
    .map((row) => row.salePrice / row.livingAreaSqft);
  return {
    location,
    sales: matches.length,
    medianSalePrice: median(matches.map((row) => row.salePrice)),
    medianDaysOnMarket: median(matches
      .map((row) => row.daysOnMarket)
      .filter(Number.isFinite)),
    medianDistance: median(matches
      .map((row) => row.milesToCampus)
      .filter(Number.isFinite)),
    medianLivingArea: median(livingAreas),
    medianPricePerSquareFoot: median(pricePerSquareFoot)
  };
}

export function calculateExploreMarketComparison(
  rows, filters, mode, locationA, locationB, bounds = getExploreBounds(rows)
) {
  if (!["city", "campus"].includes(mode)) {
    throw new RangeError("Choose either city or campus comparison mode.");
  }
  const candidates = uniqueValues(rows, mode === "city" ? "cityLabel" : "university");
  if (!candidates.includes(locationA) || !candidates.includes(locationB)) {
    throw new RangeError("Choose two locations available in the selected comparison mode.");
  }

  const comparisonRows = filterExploreRows(
    rows,
    { ...filters, campus: "", city: "" },
    bounds
  );
  return {
    mode,
    locationA: summarizeExploreMarket(comparisonRows, mode, locationA),
    locationB: summarizeExploreMarket(comparisonRows, mode, locationB)
  };
}

export function summarizeExploreCityResults(rows) {
  const groups = new Map();
  rows.forEach((row) => {
    if (!row.cityLabel) {
      return;
    }
    if (!groups.has(row.cityLabel)) {
      groups.set(row.cityLabel, { rows: [], campuses: new Set() });
    }
    const group = groups.get(row.cityLabel);
    group.rows.push(row);
    if (row.university) {
      group.campuses.add(row.university);
    }
  });

  return [...groups.entries()].map(([cityLabel, group]) => {
    const sales = group.rows;
    const pricePerSquareFoot = sales
      .filter((row) => Number.isFinite(row.livingAreaSqft) && row.livingAreaSqft > 0)
      .map((row) => row.salePrice / row.livingAreaSqft);
    return {
      cityLabel,
      campus: [...group.campuses].sort((a, b) => a.localeCompare(b)).join(", "),
      sales: sales.length,
      medianSalePrice: median(sales.map((row) => row.salePrice)),
      medianDaysOnMarket: median(sales
        .map((row) => row.daysOnMarket)
        .filter(Number.isFinite)),
      medianDistance: median(sales
        .map((row) => row.milesToCampus)
        .filter(Number.isFinite)),
      medianLivingArea: median(sales
        .map((row) => row.livingAreaSqft)
        .filter((value) => Number.isFinite(value) && value > 0)),
      medianPricePerSquareFoot: median(pricePerSquareFoot)
    };
  });
}

const cityResultSortKeys = new Set([
  "cityLabel", "campus", "sales", "medianSalePrice", "medianDaysOnMarket",
  "medianDistance", "medianLivingArea", "medianPricePerSquareFoot"
]);

export function sortExploreCityResults(rows, key = "medianSalePrice", direction = "desc") {
  if (!cityResultSortKeys.has(key) || !["asc", "desc"].includes(direction)) {
    throw new RangeError("Choose a supported city-results sort and direction.");
  }
  const sign = direction === "asc" ? 1 : -1;
  return [...rows].sort((left, right) => {
    const a = left[key];
    const b = right[key];
    const aMissing = a === null || a === undefined || !Number.isFinite(a) && typeof a !== "string";
    const bMissing = b === null || b === undefined || !Number.isFinite(b) && typeof b !== "string";
    if (aMissing || bMissing) {
      return aMissing === bMissing ? left.cityLabel.localeCompare(right.cityLabel) :
        aMissing ? 1 : -1;
    }
    const compared = typeof a === "string" && typeof b === "string"
      ? a.localeCompare(b)
      : a - b;
    return compared === 0
      ? left.cityLabel.localeCompare(right.cityLabel)
      : compared * sign;
  });
}

function summarizeCityPrices(rows) {
  const groups = new Map();
  rows.forEach((row) => {
    if (!row.cityLabel || !Number.isFinite(row.salePrice)) {
      return;
    }
    if (!groups.has(row.cityLabel)) {
      groups.set(row.cityLabel, []);
    }
    groups.get(row.cityLabel).push(row.salePrice);
  });

  return [...groups.entries()].map(([cityLabel, prices]) => {
    const meanPrice = mean(prices);
    const medianPrice = median(prices);
    return {
      cityLabel,
      meanPrice,
      medianPrice,
      gapPercent: medianPrice === 0 ? null : ((meanPrice - medianPrice) / medianPrice) * 100,
      maximumPrice: maximum(prices),
      sales: prices.length
    };
  });
}

function rankCityMeans(rows) {
  return summarizeCityPrices(rows)
    .sort((a, b) => b.meanPrice - a.meanPrice || a.cityLabel.localeCompare(b.cityLabel))
    .map((city, index, cities) => ({
      ...city,
      rank: index > 0 && city.meanPrice === cities[index - 1].meanPrice
        ? cities[index - 1].rank
        : index + 1
    }));
}

function summarizeCampusYearMedians(rows) {
  const campuses = uniqueValues(rows, "university").sort((a, b) => a.localeCompare(b));
  return campuses.map((university) => {
    const campusRows = rows.filter((row) => row.university === university);
    const median2024 = median(campusRows
      .filter((row) => row.saleYear === 2024)
      .map((row) => row.salePrice));
    const median2025 = median(campusRows
      .filter((row) => row.saleYear === 2025)
      .map((row) => row.salePrice));
    return {
      university,
      median2024,
      median2025,
      changePercent: Number.isFinite(median2024) && median2024 !== 0 &&
        Number.isFinite(median2025)
        ? ((median2025 - median2024) / median2024) * 100
        : null
    };
  });
}

function summarizeCampusDaysOnMarket(rows) {
  const campuses = uniqueValues(rows, "university").sort((a, b) => a.localeCompare(b));
  return campuses.map((university) => {
    const values = rows
      .filter((row) => row.university === university)
      .map((row) => row.daysOnMarket)
      .filter(Number.isFinite);
    return { university, medianDays: median(values), sales: values.length };
  });
}

function summarizeCampusTaxBurden(rows) {
  const eligible = rows.filter((row) =>
    Number.isFinite(row.salePrice) &&
    Number.isFinite(row.annualTax) &&
    row.annualTax > 0 &&
    row.annualTax < row.salePrice * 0.1
  );
  const campuses = uniqueValues(rows, "university").sort((a, b) => a.localeCompare(b));
  return campuses.map((university) => {
    const campusRows = eligible.filter((row) => row.university === university);
    const totalTax = campusRows.reduce((total, row) => total + row.annualTax, 0);
    const totalSalePrice = campusRows.reduce((total, row) => total + row.salePrice, 0);
    return {
      university,
      totalTax,
      totalSalePrice,
      taxBurdenPercent: totalSalePrice === 0 ? null : (totalTax / totalSalePrice) * 100,
      sales: campusRows.length
    };
  });
}

export function calculateQuestionResults({ allRows, validPriceRows }) {
  const allCityRanks = rankCityMeans(allRows);
  const validPriceCityRanks = rankCityMeans(validPriceRows);
  const validRanksByCity = new Map(
    validPriceCityRanks.map((city) => [city.cityLabel, city])
  );

  return {
    q2: summarizeCityPrices(allRows),
    q3: allCityRanks.map((city) => {
      const validCity = validRanksByCity.get(city.cityLabel);
      return {
        cityLabel: city.cityLabel,
        allRowsRank: city.rank,
        validPriceRank: validCity?.rank ?? null,
        allRowsMean: city.meanPrice,
        validPriceMean: validCity?.meanPrice ?? null,
        sales: city.sales,
        validPriceSales: validCity?.sales ?? 0
      };
    }),
    q4: summarizeCampusYearMedians(validPriceRows),
    q5: summarizeCampusDaysOnMarket(validPriceRows),
    q6: summarizeCampusTaxBurden(validPriceRows)
  };
}

function assertValidBedroomCount(value, label) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative whole number.`);
  }
}

function assertValidBudget(value) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError("Enter a non-negative maximum budget.");
  }
}

export function calculateQ7Results({ allRows, validPriceRows }, selectedBedrooms) {
  assertValidBedroomCount(selectedBedrooms, "Bedroom count");
  const cityLabels = uniqueValues(allRows, "cityLabel").sort((a, b) => a.localeCompare(b));
  const cityResults = cityLabels.map((cityLabel) => {
    const prices = validPriceRows
      .filter((row) => row.cityLabel === cityLabel && row.bedrooms === selectedBedrooms)
      .map((row) => row.salePrice);
    return {
      cityLabel,
      medianSalePrice: median(prices),
      sales: prices.length
    };
  });
  const winningCities = findTiedLowest(cityResults, "medianSalePrice");

  return { selectedBedrooms, cities: cityResults, winningCities };
}

export function calculateQ8Results(validPriceRows, minimumPrice, maximumPrice) {
  if (
    !Number.isFinite(minimumPrice) ||
    !Number.isFinite(maximumPrice) ||
    minimumPrice < 0 ||
    maximumPrice < 0 ||
    minimumPrice > maximumPrice
  ) {
    throw new RangeError(
      "Enter a valid non-negative price range with the minimum at or below the maximum."
    );
  }

  const cityLabels = uniqueValues(validPriceRows, "cityLabel")
    .sort((a, b) => a.localeCompare(b));
  const cityResults = cityLabels.map((cityLabel) => {
    const days = validPriceRows
      .filter((row) =>
        row.cityLabel === cityLabel &&
        row.salePrice >= minimumPrice &&
        row.salePrice <= maximumPrice &&
        Number.isFinite(row.daysOnMarket)
      )
      .map((row) => row.daysOnMarket);
    return {
      cityLabel,
      medianDays: median(days),
      sales: days.length
    };
  });
  const winningCities = findTiedLowest(cityResults, "medianDays");

  return {
    minimumPrice,
    maximumPrice,
    cities: cityResults,
    winningCities,
    eligibleSales: cityResults.reduce((total, city) => total + city.sales, 0)
  };
}

export function calculateQ9Results(allRows, cityLabel, year) {
  if (!Number.isInteger(year)) {
    throw new RangeError("Select a valid sale year.");
  }

  const monthlySales = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    sales: 0
  }));
  allRows.forEach((row) => {
    if (row.cityLabel === cityLabel && row.saleYear === year && row.saleMonth !== null) {
      monthlySales[row.saleMonth - 1].sales += 1;
    }
  });
  const totalSales = monthlySales.reduce((total, month) => total + month.sales, 0);
  const busiestCount = totalSales === 0
    ? 0
    : Math.max(...monthlySales.map((month) => month.sales));
  const busiestMonths = totalSales === 0
    ? []
    : monthlySales.filter((month) => month.sales === busiestCount);

  return { cityLabel, year, monthlySales, totalSales, busiestCount, busiestMonths };
}

export function calculateQ10Results(validPriceRows, university, maximumBudget, minimumBedrooms) {
  assertValidBudget(maximumBudget);
  assertValidBedroomCount(minimumBedrooms, "Minimum bedroom count");
  const qualifyingRows = validPriceRows.filter((row) =>
    row.university === university &&
    row.salePrice <= maximumBudget &&
    Number.isFinite(row.bedrooms) &&
    row.bedrooms >= minimumBedrooms
  );
  const distances = qualifyingRows
    .map((row) => row.milesToCampus)
    .filter(Number.isFinite);

  return {
    university,
    maximumBudget,
    minimumBedrooms,
    qualifyingSales: qualifyingRows.length,
    medianDistance: median(distances),
    distanceSales: distances.length,
    missingDistanceSales: qualifyingRows.length - distances.length,
    distances
  };
}

export function createHistogram(values, binCount = 10) {
  const numbers = values.filter(Number.isFinite);
  if (numbers.length === 0) {
    return [];
  }
  if (!Number.isInteger(binCount) || binCount < 1) {
    throw new RangeError("Histogram bin count must be a positive whole number.");
  }

  const minimumValue = Math.min(...numbers);
  const maximumValue = Math.max(...numbers);
  const range = maximumValue - minimumValue;
  const width = range === 0 ? 1 : range / binCount;
  const start = range === 0 ? Math.max(0, minimumValue - width / 2) : minimumValue;
  const bins = Array.from({ length: range === 0 ? 1 : binCount }, (_, index) => ({
    start: start + index * width,
    end: start + (index + 1) * width,
    sales: 0
  }));

  numbers.forEach((value) => {
    const index = range === 0
      ? 0
      : Math.min(Math.floor((value - minimumValue) / width), bins.length - 1);
    bins[index].sales += 1;
  });
  return bins;
}

function findTiedLowest(rows, valueKey) {
  const values = rows.map((row) => row[valueKey]).filter(Number.isFinite);
  if (values.length === 0) {
    return [];
  }
  const lowest = Math.min(...values);
  return rows.filter((row) => row[valueKey] === lowest);
}
